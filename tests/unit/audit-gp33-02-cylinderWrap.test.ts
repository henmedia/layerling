import Module, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { meshWrapBounds, wrapMeshAroundCylinder, type CylinderWrapInput } from "@/lib/cylinderWrap";
import { positionsWithoutFlatShells, solidWrapBender, wrapMeshWithKernel } from "@/lib/cylinderWrapSolid";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await Module();
  runtime.setup();
});

function boxMesh(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): CylinderWrapInput {
  const solid = runtime.Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);
  const mesh = solid.getMesh();
  const vertices: CylinderWrapInput["vertices"] = [];
  for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) {
    vertices.push([mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]]);
  }
  const faces: CylinderWrapInput["faces"] = [];
  for (let i = 0; i < mesh.triVerts.length; i += 3) {
    faces.push([mesh.triVerts[i], mesh.triVerts[i + 1], mesh.triVerts[i + 2]]);
  }
  solid.delete();
  return { vertices, faces };
}

describe("Audit gp33-02: cylinderWrap & cylinderWrapSolid", () => {
  it("rethrows WebAssembly memory faults instead of swallowing them in solidWrapBender", () => {
    const box = boxMesh(0, 30, 0, 2, 0, 10);
    for (const fault of [
      new WebAssembly.RuntimeError("memory access out of bounds"),
      new Error("unreachable"),
      new Error("out of memory"),
      new Error("std::bad_alloc"),
    ]) {
      const deleted: number[] = [];
      const fakeManifold = {
        ...runtime.Manifold,
        ofMesh: () => ({
          status: () => "NoError",
          isEmpty: () => false,
          // As drawn, and with too many faces to be asked about: nothing here to read again.
          volume: () => 600,
          numTri: () => 5_000,
          decompose: () => { throw fault; },
          delete: () => { deleted.push(1); },
        }),
      };
      const faultyRuntime = { ...runtime, Manifold: fakeManifold } as unknown as ManifoldToplevel;
      expect(() => wrapMeshAroundCylinder(box, { diameter: 60 }, solidWrapBender(faultyRuntime))).toThrow(fault);
      expect(deleted.length).toBe(1);
    }

    // Secondary trap during cleanup must not mask the original WebAssembly memory fault.
    const origFault = new WebAssembly.RuntimeError("memory access out of bounds");
    const trapCleanupRuntime = {
      ...runtime,
      Manifold: {
        ...runtime.Manifold,
        ofMesh: () => ({
          status: () => "NoError",
          isEmpty: () => false,
          // As drawn, and with too many faces to be asked about: nothing here to read again.
          volume: () => 600,
          numTri: () => 5_000,
          decompose: () => { throw origFault; },
          delete: () => { throw new WebAssembly.RuntimeError("unreachable"); },
        }),
      },
    } as unknown as ManifoldToplevel;
    expect(() => wrapMeshAroundCylinder(box, { diameter: 60 }, solidWrapBender(trapCleanupRuntime))).toThrow(origFault);

    // Non-fatal kernel errors still fall back cleanly to cutAcrossArc and free handles.
    const deleted: number[] = [];
    const nonFatalRuntime = {
      ...runtime,
      Manifold: {
        ...runtime.Manifold,
        ofMesh: () => ({
          status: () => "NoError",
          isEmpty: () => false,
          // As drawn, and with too many faces to be asked about: nothing here to read again.
          volume: () => 600,
          numTri: () => 5_000,
          decompose: () => { throw new Error("Manifold geometry rejected"); },
          delete: () => { deleted.push(1); },
        }),
      },
    } as unknown as ManifoldToplevel;
    const fallback = wrapMeshAroundCylinder(box, { diameter: 60 }, solidWrapBender(nonFatalRuntime));
    const plain = wrapMeshAroundCylinder(box, { diameter: 60 });
    expect(fallback).toEqual(plain);
    expect(deleted.length).toBe(1);
  });

  it("wraps with the plain cut when the kernel's memory gives out, and says that the kernel is lost", () => {
    const box: CylinderWrapInput = {
      vertices: [[-10, 0, -5], [10, 0, -5], [10, 0, 5], [-10, 0, 5], [-10, 2, -5], [10, 2, -5], [10, 2, 5], [-10, 2, 5]],
      faces: [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 5, 1], [0, 4, 5], [1, 6, 2], [1, 5, 6], [2, 7, 3], [2, 6, 7], [3, 4, 0], [3, 7, 4]],
    };
    const options = { diameter: 40 };
    const broken = {
      Mesh: class { merge() { return false; } },
      Manifold: { ofMesh: () => { throw new WebAssembly.RuntimeError("memory access out of bounds"); } },
    } as unknown as ManifoldToplevel;
    let lost = 0;
    const result = wrapMeshWithKernel(box, options, broken, () => { lost += 1; });
    expect(lost).toBe(1);
    expect(result).toEqual(wrapMeshAroundCylinder(box, options));
    expect("positions" in result && result.positions.length).toBeGreaterThan(0);
    // Without a kernel nothing is lost, and with a sound one the kernel does it.
    expect(wrapMeshWithKernel(box, options, null, () => { lost += 1; })).toEqual(result);
    expect(wrapMeshWithKernel(box, options, runtime, () => { lost += 1; })).toEqual(wrapMeshAroundCylinder(box, options, solidWrapBender(runtime)));
    expect(lost).toBe(1);
  });

  it("drops flat shells touching a real shell at a pinch vertex and measures reach on all three corners", () => {
    const cube = runtime.Manifold.cube([10, 10, 10]).getMesh();
    const count = cube.vertProperties.length / cube.numProp;
    const v0 = [cube.vertProperties[0], cube.vertProperties[1], cube.vertProperties[2]];

    // 1. Flat shell touching a real shell via mergeFromVert/mergeToVert (as Manifold emits for a pinch vertex).
    const viaMerge = {
      numProp: 3,
      vertProperties: [...cube.vertProperties, ...v0, v0[0] + 1, v0[1], v0[2], v0[0], v0[1] + 1, v0[2]],
      triVerts: [...cube.triVerts, count, count + 1, count + 2, count, count + 2, count + 1],
      mergeFromVert: [count],
      mergeToVert: [0],
    };
    expect(positionsWithoutFlatShells(viaMerge).length / 9).toBe(cube.triVerts.length / 3);

    // 2. Flat shell touching a real shell directly on a shared vertex index.
    const viaSharedCorner = {
      numProp: 3,
      vertProperties: [...cube.vertProperties, v0[0] + 1, v0[1], v0[2], v0[0], v0[1] + 1, v0[2]],
      triVerts: [...cube.triVerts, 0, count, count + 1, 0, count + 1, count],
    };
    expect(positionsWithoutFlatShells(viaSharedCorner).length / 9).toBe(cube.triVerts.length / 3);

    // 3. Flat shell far from the origin where only corners b/c lie at x = 1000 (reach * 2^-23 ≈ 1.19e-4 mm > FLAT_SHELL_THICKNESS = 1e-5 mm).
    // Tetrahedron (0,0,0), (0,0,1.2e-4), (1000,0,0), (1000,1,0): volume = 0.02, area ≈ 1000, thickness ≈ 4e-5 mm < 1.19e-4 mm.
    // Every triangle has corner `a` at a0 or a1 (coord <= 1.2e-4), so reading reach from corner `a` alone misses x = 1000.
    const a0 = count, a1 = count + 1, b1 = count + 2, c1 = count + 3;
    const reachMesh = {
      numProp: 3,
      vertProperties: [
        ...cube.vertProperties,
        0, 0, 0,
        0, 0, 1.2e-4,
        1000, 0, 0,
        1000, 1, 0,
      ],
      triVerts: [
        ...cube.triVerts,
        a0, b1, c1,
        a1, c1, b1,
        a0, a1, b1,
        a1, a0, c1,
      ],
    };
    expect(positionsWithoutFlatShells(reachMesh).length / 9).toBe(cube.triVerts.length / 3);
  });

  it("merges face-touching solids without leaving an internal double skin while keeping disjoint and hollow bodies unchanged", () => {
    const b1 = boxMesh(0, 40, 0, 2, 0, 10);
    const b2 = boxMesh(0, 40, 2, 4, 0, 10);
    const stacked: CylinderWrapInput = {
      vertices: [...b1.vertices, ...b2.vertices],
      faces: [...b1.faces, ...b2.faces.map(([a, b, c]) => [a + b1.vertices.length, b + b1.vertices.length, c + b1.vertices.length] as [number, number, number])],
    };
    const result = wrapMeshAroundCylinder(stacked, { diameter: 80 }, solidWrapBender(runtime));
    if ("error" in result) throw new Error(result.error);
    const key = (at: number) => `${result.positions[at].toFixed(6)},${result.positions[at + 1].toFixed(6)},${result.positions[at + 2].toFixed(6)}`;
    const edgeCount = new Map<string, number>();
    for (let i = 0; i < result.positions.length; i += 9) {
      const c = [key(i), key(i + 3), key(i + 6)];
      for (let k = 0; k < 3; k += 1) {
        const edge = c[k] < c[(k + 1) % 3] ? `${c[k]}|${c[(k + 1) % 3]}` : `${c[(k + 1) % 3]}|${c[k]}`;
        edgeCount.set(edge, (edgeCount.get(edge) ?? 0) + 1);
      }
    }
    const nonManifold = [...edgeCount.values()].filter((v) => v !== 2).length;
    expect(nonManifold).toBe(0);
  });

  it("subtracts fullCircle seam overlap even when the wrapped body has three or fewer strips", () => {
    const a = boxMesh(0, 0.004, 0, 2, 0, 10);
    const b = boxMesh(99.5, 100, 0, 2, 0, 10);
    const twoEnds: CylinderWrapInput = {
      vertices: [...a.vertices, ...b.vertices],
      faces: [...a.faces, ...b.faces.map(([i, j, k]) => [i + a.vertices.length, j + a.vertices.length, k + a.vertices.length] as [number, number, number])],
    };
    const solid = wrapMeshAroundCylinder(twoEnds, { diameter: 0, fullCircle: true }, solidWrapBender(runtime));
    const plain = wrapMeshAroundCylinder(twoEnds, { diameter: 0, fullCircle: true });
    if ("error" in solid || "error" in plain) throw new Error("wrap failed");
    // Must not fall back to the unjoined triangle cut.
    expect(solid.positions).not.toEqual(plain.positions);
    const mesh = new runtime.Mesh({
      numProp: 3,
      vertProperties: Float32Array.from(solid.positions),
      triVerts: Uint32Array.from({ length: solid.positions.length / 3 }, (_, index) => index),
    });
    mesh.merge();
    const out = runtime.Manifold.ofMesh(mesh);
    expect(out.status()).toBe("NoError");
    expect(out.decompose().length).toBe(1);
    out.delete();
  });

  it("wraps a finely gridded mesh fullCircle via the fast 2-half path within seconds and closes into a single genus-1 ring", () => {
    const columns = 120, rows = 60, cell = 0.5, thickness = 1;
    const vertices: CylinderWrapInput["vertices"] = [];
    const faces: CylinderWrapInput["faces"] = [];
    const at = (level: number, i: number, j: number) => level * (columns + 1) * (rows + 1) + j * (columns + 1) + i;
    for (const y of [0, 1]) for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= columns; i += 1) {
      vertices.push([i * cell, y ? thickness + 0.2 * Math.sin(i * 0.3) * Math.cos(j * 0.2) : 0, j * cell]);
    }
    const quad = (a: number, b: number, c: number, d: number) => faces.push([a, b, c], [a, c, d]);
    for (let j = 0; j < rows; j += 1) for (let i = 0; i < columns; i += 1) {
      quad(at(0, i, j), at(0, i + 1, j), at(0, i + 1, j + 1), at(0, i, j + 1));
      quad(at(1, i, j), at(1, i, j + 1), at(1, i + 1, j + 1), at(1, i + 1, j));
    }
    for (let i = 0; i < columns; i += 1) {
      quad(at(0, i, 0), at(1, i, 0), at(1, i + 1, 0), at(0, i + 1, 0));
      quad(at(0, i + 1, rows), at(1, i + 1, rows), at(1, i, rows), at(0, i, rows));
    }
    for (let j = 0; j < rows; j += 1) {
      quad(at(0, 0, j + 1), at(1, 0, j + 1), at(1, 0, j), at(0, 0, j));
      quad(at(0, columns, j), at(1, columns, j), at(1, columns, j + 1), at(0, columns, j + 1));
    }
    let splitCalls = 0;
    const origOfMesh = runtime.Manifold.ofMesh.bind(runtime.Manifold);
    const trackedManifold = new Proxy(runtime.Manifold, {
      get(target, prop) {
        if (prop === "ofMesh") {
          return (...args: Parameters<typeof origOfMesh>) => {
            const solid = origOfMesh(...args);
            const origSplit = solid.splitByPlane.bind(solid);
            solid.splitByPlane = ((...sArgs: Parameters<typeof origSplit>) => {
              splitCalls += 1;
              return origSplit(...sArgs);
            }) as typeof solid.splitByPlane;
            return solid;
          };
        }
        return Reflect.get(target, prop, target);
      },
    });
    const trackedRuntime = { ...runtime, Manifold: trackedManifold } as unknown as ManifoldToplevel;
    const ring = wrapMeshAroundCylinder({ vertices, faces }, { diameter: 0, fullCircle: true }, solidWrapBender(trackedRuntime));
    if ("error" in ring) throw new Error(ring.error);
    // Uses the 2-half fast path (1 split at x = 0) instead of 180 strip splits.
    expect(splitCalls).toBe(1);
    const mesh = new runtime.Mesh({
      numProp: 3,
      vertProperties: Float32Array.from(ring.positions),
      triVerts: Uint32Array.from({ length: ring.positions.length / 3 }, (_, index) => index),
    });
    mesh.merge();
    const out = runtime.Manifold.ofMesh(mesh);
    expect(out.status()).toBe("NoError");
    expect(out.genus()).toBe(1);
    const parts = out.decompose();
    expect(parts.length).toBe(1);
    parts.forEach((p) => p.delete());
    out.delete();
  }, 30_000);

  it("rejects meshes with non-finite Y or Z coordinates in meshWrapBounds instead of producing NaN output", () => {
    const nanY: CylinderWrapInput = { vertices: [[0, Number.NaN, 0], [10, 0, 0], [0, 0, 10]], faces: [[0, 1, 2]] };
    const infZ: CylinderWrapInput = { vertices: [[0, 0, Infinity], [10, 0, 0], [0, 10, 0]], faces: [[0, 1, 2]] };
    expect(meshWrapBounds(nanY)).toBeNull();
    expect(meshWrapBounds(infZ)).toBeNull();
    expect(wrapMeshAroundCylinder(nanY, { diameter: 40 })).toEqual({ error: "empty" });
    expect(wrapMeshAroundCylinder(infZ, { diameter: 40 })).toEqual({ error: "empty" });
  });
});
