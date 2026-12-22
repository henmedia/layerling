import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { facetedSolid } from "@/lib/facetedSolid";

describe("Audit gp33-01: facetedSolid fault propagation, open rims, empty meshes, and handle cleanup", () => {
  it("rethrows WebAssembly memory faults from merged-face building without calling the faulted kernel again", () => {
    const positions = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0];
    const indices = [0, 1, 2, 0, 2, 3];
    let makeFaceCalls = 0;
    const released: ShapeHandle[] = [];
    const kernel = {
      makeLineEdge: () => 1 as ShapeHandle,
      makeWire: () => 2 as ShapeHandle,
      makeFace: () => {
        makeFaceCalls += 1;
        if (makeFaceCalls === 1) throw new Error("makeFace: memory access out of bounds");
        return 3 as ShapeHandle;
      },
      addHolesInFace: () => 4 as ShapeHandle,
      sewAndSolidify: () => 5 as ShapeHandle,
      getShapeType: () => "shell",
      isValid: () => false,
      getVolume: () => 0,
      makeCompound: () => 6 as ShapeHandle,
      release: (handle: ShapeHandle) => released.push(handle),
    } as unknown as OcctKernel;

    expect(() => facetedSolid(kernel, positions, indices)).toThrow(/memory access out of bounds/);
    expect(makeFaceCalls).toBe(1);
    expect(released).toEqual([]);
  });

  it("throws instead of returning an empty compound when all triangles are zero-area slivers", () => {
    let makeCompoundCalls = 0;
    const kernel = {
      makeCompound: () => {
        makeCompoundCalls += 1;
        return 99 as ShapeHandle;
      },
      release: () => {},
    } as unknown as OcctKernel;

    // Collinear zero-area sliver triangle
    const positions = [0, 0, 0, 1, 0, 0, 2, 0, 0];
    const indices = [0, 1, 2];
    expect(() => facetedSolid(kernel, positions, indices)).toThrow("a letter did not close into a solid");
    expect(makeCompoundCalls).toBe(0);
  });

  it("falls back to per-triangle faces when a skipped sliver leaves an unclosed rim chain instead of synthesizing a jump edge", () => {
    // Two coplanar triangles forming a square (0,1,2) + (0,2,3), plus a degenerate sliver (0,3,4)
    // and an adjacent coplanar triangle (0,3,5) -> wait: construct an explicit open rim where
    // half-edge 2->3 has no outgoing edge from 3 on the patch because edge (3,0) is shared with a
    // second triangle only on one side: specifically two triangles (0,1,2) and (2,3,4) touching at vertex 2
    // would be simple=false; instead use a 2-triangle quad (0,1,2) and (0,2,3) plus a third coplanar
    // triangle (2,1,4) that shares opposite half-edge 1->2? Wait: (0,1,2) has 1->2, (2,1,4) has 2->1!
    // Remove (2,1,4) and instead have a duplicated directed half-edge (0,1,2) and (0,1,3):
    // owner("0>1") is overwritten by triangle 1! For triangle 0, edge 1->2 has no opposite;
    // for triangle 0, edge 2->0 has no opposite; for triangle 0, edge 0->1 has no opposite (1>0 absent).
    // Even simpler: a 2-triangle coplanar fan where an opposite triangle has reversed winding:
    // T0=(0,1,2) [0>1,1>2,2>0], T1=(0,2,3) [0>2,2>3,3>0] -> merged rim is 0->1->2->3->0.
    // Now add T2=(3,2,4) [3>2,2>4,4>3]: T1's 2->3 matches T2's 3->2, so T1 & T2 are in the same patch.
    // Now make T2 a zero-area sliver on (3,2,4) where 4=(0.5, 0.5, 0) on segment 3-2 -> skipped!
    // Still closed! When does `next` become an open chain?
    // When a patch contains a half-edge `u->v` whose opposite `v->u` belongs to a *different* coplanar
    // triangle whose `owner` entry was overwritten by a duplicate half-edge, OR when `v` has out-degree 0
    // in `next` because its outgoing edge was paired with another triangle in the patch while its incoming
    // edge was not! Example: T0=(0,1,2), T1=(0,2,3), T2=(3,0,2) [reversed duplicate of T1's 0>2 and 3>0!].
    // T0=(0,1,2) normal +Z; T1=(0,2,3) normal +Z; T2=(0,2,4) with 4=(0.5,1,0) -> normal +Z!
    // T0 has 0>1, 1>2, 2>0; T1 has 0>2, 2>3, 3>0; T2 has 0>2 (overwrites owner["0>2"]=2!), 2>4, 4>0.
    // Now T0's edge 2>0 finds owner["0>2"]=2 (T2), so T0 joins T2 in patch; T1's edge 0>2 has opposite 2>0 in T0 so T1 joins patch too!
    // On the rim: T0 has 0>1, 1>2; T1 has 2>3, 3>0; T2 has 0>2 (wait: opposite 2>0 is in T0!), 2>4, 4>0.
    // Wait: vertex 0 has 0>1 (in T0) and 4>0 (in T2) -> 3->0 and 4->0 both go into 0, while 2 has 2>3 and 2>4 (simple=false).
    // What gives simple=true AND an open chain?
    // T0=(0,1,2) normal +Z, T1=(0,2,3) normal +Z, T2=(2,0,3) -> T2 has normal -Z (not flat!),
    // AND T2 has directed edge 2>0 which OVERWRITES owner["2>0"]=2 (T2, NOT in patch!).
    // Then when building the rim for patch {T0, T1}:
    // - T0 edges: 0>1 (rim), 1>2 (rim), 2>0 (opposite 0>2 is T1 in patch -> NOT rim!)
    // - T1 edges: 0>2 (opposite 2>0 is T2, NOT in patch -> RIM!!), 2>3 (rim), 3>0 (rim)
    // Wait: vertex 0 gets 0>1 AND 0>2 (simple=false).
    // Flip which edge T2 overwrites: T2=(0,2,3) won't work; let T2 have edge 0>2 with -Z normal: T2=(0,2,5) with 5 below? No, 0,2,5 is a different plane!
    // T0=(0,1,2), T1=(0,2,3), T2=(0,2,5) where 5=(0,0,-1) (non-coplanar, NOT in patch, overwrites owner["0>2"]=2!).
    // Rim of patch {T0, T1}:
    // - T0 edges: 0>1 (rim), 1>2 (rim), 2>0 (owner["0>2"] is T2, NOT in patch -> RIM!)
    // - T1 edges: 0>2 (owner["2>0"] is T0, IN patch -> skipped!), 2>3 (rim), 3>0 (rim)
    //Wait: vertex 2 gets 2>0 and 2>3 (simple=false).
    // Instead, just drop T1's 2>3 by putting T3=(3,2,5) (non-coplanar, NOT in patch)? Still 2->0.
    // What if T0=(0,1,2), T1=(2,1,3) (opposite of 1>2 is 2>1, normal -Z -> not in patch).
    // Wait: with T0=(0,1,2) and T1=(0,2,3) and T2=(0,1,5) [overwrites owner["0>1"]=2]:
    // No duplicate vertex in `next`:
    //   Take T0=(0,1,2) [0>1, 1>2, 2>0], T1=(0,2,3) [0>2, 2>3, 3>0] in patch {0,1}.
    //   Now add T2=(1,0,5) [1>0, 0>5, 5>1] -> non-coplanar, opposite of T0's 0>1! Doesn't affect rim (0>1 is still rim).
    //   Now add T2=(3,0,5) -> non-coplanar, opposite of 0>3.
    //   How can `next` have NO duplicate keys (`simple === true`) and STILL have an open chain (`vertex !== start`)?
    //   Whenever sum(out-degree) === sum(in-degree) is violated! Every triangle adds +1 to in/out of each vertex.
    //   Removing an edge (a->b) because owner[b>a] is in the patch, WITHOUT removing (b->a) because owner[a>b] was overwritten by a non-patch triangle T_ext!
    //   Let T_ext share `a->b` (non-coplanar):
    //   - T0 has `a->b`: owner[b>a] = T1 (in patch) -> `a->b` is SKIPPED from `next`!
    //   - T1 has `b->a`: owner[a>b] = T_ext (NOT in patch!) -> `b->a` IS ADDED to `next`!
    //   Wait: then vertex `a` has 1 in (`b->a`) + 1 in (outer) = 2 in, and 1 out (outer) -> `simple` is STILL `true` (every vertex has <= 1 OUT-edge in `next`!),
    //   while vertex `b` has 2 OUT-edges -> only `b` fails `simple` UNLESS `b`'s other out-edge was ALSO skipped!
    //   Check: if `b` has NO other rim out-edge (e.g. `b` is an interior vertex of the patch!), then `b` has 1 out-edge (`b->a`), and `a` has 1 out-edge (outer),
    //   so EVERY vertex has <= 1 out-edge (`simple === true`!) AND `b` has IN-DEGREE 0 -> OPEN CHAIN starting at `b`!!
    // Construct that exact mesh: 3 coplanar triangles meeting at interior vertex 0, with T_ext overwriting edge 1>0:
    //   0=(0,0,0), 1=(1,0,0), 2=(0,1,0), 3=(-1,-1,0), 4=(0,0,-1)
    //   T0=(0,1,2) [0>1, 1>2, 2>0] (+Z)
    //   T1=(0,2,3) [0>2, 2>3, 3>0] (+Z)
    //   T2=(0,3,1) [0>3, 3>1, 1>0] (+Z)
    //   T_ext=(1,0,4) [1>0, 0>4, 4>1] (vertical, NOT coplanar, overwrites owner["1>0"] = 3!)
    // Trace patch {T0, T1, T2}:
    //   - T0's 0>1: owner["1>0"] = T_ext (NOT in patch!) -> ADDED to `next`: 0 -> 1!
    //   - T2's 1>0: owner["0>1"] = T0 (IN patch!) -> skipped!
    //   - All other interior edges (0>2/2>0, 0>3/3>0) cancel cleanly!
    //   - Outer edges: 1->2, 2->3, 3->1!
    //   Now `next` = { 0->1, 1->2, 2->3, 3->1 }!
    //   Every key in `next` is UNIQUE (`simple === true`!)!
    //   Starting at `start = 0`: loop traces 0 -> 1 -> 2 -> 3 -> (1 already deleted!) -> ends at `vertex = 1 !== 0`!
    //   Old code pushes `[0, 1, 2, 3]` and wires a fake jump edge `3 -> 0` (cutting straight across the interior)!
    const positions = [
      0, 0, 0, // 0
      1, 0, 0, // 1
      0, 1, 0, // 2
      -1, -1, 0, // 3
      0, 0, -1, // 4
    ];
    const indices = [
      0, 1, 2,
      0, 2, 3,
      0, 3, 1,
      1, 0, 4,
    ];
    const wireLengths: number[] = [];
    let nextHandle = 1;
    const kernel = {
      makeLineEdge: () => nextHandle++ as ShapeHandle,
      makeWire: (edges: ShapeHandle[]) => {
        wireLengths.push(edges.length);
        return nextHandle++ as ShapeHandle;
      },
      makeFace: () => nextHandle++ as ShapeHandle,
      addHolesInFace: () => nextHandle++ as ShapeHandle,
      sewAndSolidify: () => nextHandle++ as ShapeHandle,
      getShapeType: () => "solid",
      isValid: () => true,
      getVolume: () => 1,
      makeCompound: () => nextHandle++ as ShapeHandle,
      release: () => {},
    } as unknown as OcctKernel;

    facetedSolid(kernel, positions, indices);
    // Every wire must be a 3-edge triangle (fallback), never the bogus 4-edge lasso [0,1,2,3] with jump edge 3->0.
    expect(wireLengths).not.toContain(4);
    expect(wireLengths.filter((n) => n === 3).length).toBe(4);
  });

  it("releases all intermediate edge, wire, and face handles while returning only the solid handle", () => {
    const positions = [
      0, 0, 0,
      1, 0, 0,
      0, 1, 0,
      0, 0, 1,
    ];
    const indices = [
      0, 2, 1,
      0, 1, 3,
      1, 2, 3,
      2, 0, 3,
    ];
    const live = new Set<number>();
    let seq = 1;
    const alloc = () => {
      const id = seq++;
      live.add(id);
      return id as ShapeHandle;
    };
    const kernel = {
      makeLineEdge: alloc,
      makeWire: alloc,
      makeFace: alloc,
      addHolesInFace: alloc,
      sewAndSolidify: alloc,
      getShapeType: () => "solid",
      isValid: () => true,
      getVolume: () => 1 / 6,
      makeCompound: alloc,
      release: (h: ShapeHandle) => live.delete(h as unknown as number),
    } as unknown as OcctKernel;

    const result = facetedSolid(kernel, positions, indices);
    expect([...live]).toEqual([result]);
  });
});
