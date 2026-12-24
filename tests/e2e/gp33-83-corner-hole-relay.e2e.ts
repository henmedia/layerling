import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { OcctKernel } from "occt-wasm";
import type { CadModifierEdge, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { buildExtrudedSketchSolid } from "@/lib/cadSketchExtrude";
import { shapeFromCadMesh } from "@/lib/editorSketchCad";
import { matchingEdgeIds, sameNumberedEdgeIds } from "@/lib/edgeMatching";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { pathWire } from "@/lib/sketchCadWire";
import { sketchEdgesRenumbered, sketchHoleFilled } from "@/lib/sketchHoleFilled";
import type { SketchPoint, SketchProfile, WorkplaneShape } from "@/types/layerling";

/*
 * A body of 1.212.0 with a hole that shares a corner with its outline had the hole added (4260 instead of 3740 mm3).
 * Finished again the hole is cut: 20 edges as before, but the hole's own in another order. A chamfer laid again by the
 * old number came to lie on another edge, and the editor said it had been laid again.
 */
function occtDir() {
  return dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
}
vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir()).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(occtDir(), "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init();
  await import("@/workers/cadModifier.worker");
});

let requestId = 0;
async function edgesOf(shape: WorkplaneShape): Promise<CadModifierEdge[]> {
  requestId += 1;
  replies.length = 0;
  await self.onmessage!({ data: { type: "prepare", parts: [{ brep: shape.cadBrep!, hole: false }], sharpAngle: 25, requestId } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === requestId);
  if (reply?.type !== "ready") throw new Error("not ready");
  return reply.edges;
}

const HEIGHT = 10;
type Corners = Array<[number, number]>;
const square: Corners = [[0, 0], [40, 0], [40, 10], [0, 10]];
const triangle: Corners = [[0, 0], [12, 2], [10, 6]];

function sketch(outlines: Corners[], start: number): SketchProfile {
  const points: SketchPoint[] = [];
  const segments = outlines.flatMap((corners, outline) => {
    const ids = corners.map(([x, z], index) => {
      const there = points.find((point) => point.x === x && point.z === z);
      if (!there) points.push({ id: `${outline}-${index}`, x, z });
      return there?.id ?? `${outline}-${index}`;
    });
    return ids.map((id, index) => ({ id: `s${outline}-${index}`, startId: id, endId: ids[(index + 1) % ids.length], kind: "line" as const }));
  });
  return { points, segments: [...segments.slice(start), ...segments.slice(0, start)] };
}

const blank = { id: "b", name: "B", kind: "mesh", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0, size: 1, width: 1, depth: 1, height: 1 } as WorkplaneShape;
function shapeOf(profile: SketchProfile, before: boolean): WorkplaneShape {
  const regions = cadSketchRegions(profile);
  // `before`: as the sketch worker built every body up to 1.212.0.
  const solid = !before ? buildExtrudedSketchSolid(cad, regions, HEIGHT) : cad.makeCompound(regions.map((region) => {
    let face = cad.makeFace(pathWire(cad, region.outer));
    if (region.holes.length > 0) face = cad.addHolesInFace(face, region.holes.map((hole) => pathWire(cad, hole)));
    return cad.extrude(face, 0, HEIGHT, 0);
  }));
  const brep = cad.toBREP(solid);
  const mesh = cad.tessellate(solid, { linearDeflection: 0.05, angularDeflection: 0.2 });
  const shape = shapeFromCadMesh({ ...blank }, new Float32Array(mesh.positions), new Float32Array(mesh.normals), new Uint32Array(mesh.indices), brep)!;
  return { ...shape, sketchProfile: profile, sketchOperation: "extrude" };
}

const ends = (edge: CadModifierEdge) => {
  const points = [edge.points.slice(0, 3), edge.points.slice(-3)].map((point) => point.map((value) => Math.round(value * 100) / 100 + 0).join(","));
  return points.sort().join(" to ");
};
const pick = (edges: CadModifierEdge[]) => edges.filter((edge) => edge.selectable).map((edge) => edge.id);

/** Where an edge picked on `old` is laid again on `now`, as the editor does after Finish sketch. */
async function relaid(old: WorkplaneShape, now: WorkplaneShape) {
  const [before, after] = [await edgesOf(old), await edgesOf(now)];
  const renumbered = sketchEdgesRenumbered(old, now);
  return {
    before, after, renumbered,
    find: (id: number) => (renumbered ? null : sameNumberedEdgeIds(before, [id], after, pick(after), pick(before))) ?? matchingEdgeIds(before, [id], after, pick(after), true),
  };
}

describe("an edge treatment on a body whose corner hole was added, sketch finished again (gp33-83)", () => {
  it.each([[1], [2], [3]])("drawn from line %i on: laid on the edge it lay on, or on none", async (start) => {
    const profile = sketch([square, triangle], start);
    const [old, now] = [shapeOf(profile, true), shapeOf(profile, false)];
    expect(cad.getVolume(cad.fromBREP(old.cadBrep!))).toBeCloseTo(4260, 3);
    expect(cad.getVolume(cad.fromBREP(now.cadBrep!))).toBeCloseTo(3740, 3);
    const { before, after, renumbered, find } = await relaid(old, now);
    expect(after).toHaveLength(before.length);
    expect(renumbered).toBe(true);
    // The old numbers do lie elsewhere now.
    expect(before.filter((edge) => ends(edge) !== ends(after.find((other) => other.id === edge.id)!)).length).toBeGreaterThan(0);
    let found = 0;
    for (const id of pick(before)) {
      const ids = find(id);
      if (!ids) continue;
      found += 1;
      expect(ids.map((other) => ends(after.find((edge) => edge.id === other)!)), `edge ${id}`).toEqual([ends(before.find((edge) => edge.id === id)!)]);
    }
    expect(found).toBe(pick(before).length);
  });

  it("with the hole's corner dragged in the same edit: on the edge that went along, or on none", async () => {
    const [old, near, far] = [shapeOf(sketch([square, triangle], 1), true), shapeOf(sketch([square, [[0, 0], [14, 2], [10, 6]]], 1), false), shapeOf(sketch([square, [[0, 0], [32, 2], [10, 6]]], 1), false)];
    const at = (edges: CadModifierEdge[], x: number, z: number) => edges.find((edge) => ends(edge) === [`${x},0,${z}`, `${x},10,${z}`].sort().join(" to "))!.id;
    const dragged = await relaid(old, near);
    expect(dragged.find(at(dragged.before, 12, 2))).toEqual([at(dragged.after, 14, 2)]);
    expect(dragged.find(at(dragged.before, 10, 6))).toEqual([at(dragged.after, 10, 6)]);
    const away = await relaid(old, far);
    expect(away.find(at(away.before, 12, 2))).toBeNull();
    expect(away.find(at(away.before, 40, 10))).toEqual([at(away.after, 40, 10)]);
  });

  it.each<[string, boolean, Corners[], Corners[]]>([
    ["a hole cut in 1.212.0, a point dragged past the other", true, [square, [[0, 0], [10, 6], [12, 2]]], [square, [[0, 0], [14, 1], [12, 2]]]],
    ["the same hole, built now", false, [square, [[0, 0], [10, 6], [12, 2]]], [square, [[0, 0], [14, 1], [12, 2]]]],
    ["a hole cut now, a point dragged past the other", false, [square, triangle], [square, [[0, 0], [4, 8], [10, 6]]]],
    ["two holes in one corner, one dragged across the other", false, [square, [[0, 0], [20, 1], [20, 3]], [[0, 0], [4, 6], [2, 7]]], [square, [[0, 0], [1.5, 9], [0.5, 9]], [[0, 0], [4, 6], [2, 7]]]],
    ["a hole dragged into another as an island", false, [square, [[0, 0], [30, 1], [30, 8]], [[0, 0], [4, 7], [1, 8]]], [square, [[0, 0], [30, 1], [30, 8]], [[0, 0], [20, 2], [20, 4]]]],
  ])("%s: on the edge that went along, or on none", async (_name, before1212, drawn, edited) => {
    const wrong: string[] = [];
    let laid = 0;
    for (let start = 0; start < drawn.flat().length; start += 1) {
      const [profile, next] = [sketch(drawn, start), sketch(edited, start)];
      const regions = cadSketchRegions(profile);
      // What 1.212.0 gave no body for has none to be laid again on.
      if (before1212 && !cad.isValid(cad.makeCompound(regions.map((region) => cad.extrude(region.holes.length ? cad.addHolesInFace(cad.makeFace(pathWire(cad, region.outer)), region.holes.map((hole) => pathWire(cad, hole))) : cad.makeFace(pathWire(cad, region.outer)), 0, HEIGHT, 0))))) continue;
      const { before, after, find } = await relaid(shapeOf(profile, before1212), shapeOf(next, false));
      const round = (value: number) => Math.round(value * 100) / 100 + 0;
      const wentTo = (edge: CadModifierEdge) => [edge.points.slice(0, 3), edge.points.slice(-3)].map(([x, y, z]) => {
        const point = profile.points.find((other) => Math.abs(other.x - x) < 1e-3 && Math.abs(other.z - z) < 1e-3)!;
        const now = next.points.find((other) => other.id === point.id)!;
        return [now.x, y, now.z].map(round).join(",");
      }).sort().join(" to ");
      for (const id of pick(before)) {
        const old = before.find((edge) => edge.id === id)!;
        for (const other of find(id) ?? []) {
          const at = ends(after.find((edge) => edge.id === other)!);
          laid += 1;
          if (at !== wentTo(old)) wrong.push(`from line ${start}, edge ${id}: ${ends(old)} laid on ${at} instead of ${wentTo(old)}`);
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(laid).toBeGreaterThan(40);
  });

  it("a body whose hole is cut keeps its numbers, so an edge dragged far takes its treatment along as before", async () => {
    const drawings: Array<[Corners[], Corners[]]> = [
      [[square, triangle], [square, [[0, 0], [32, 2], [10, 6]]]],
      [[square], [[[0, 0], [70, 0], [40, 10], [0, 10]]]],
      [[square, [[5, 3], [12, 3], [12, 7]]], [square, [[5, 3], [30, 3], [12, 7]]]],
    ];
    for (const [drawn, edited] of drawings) {
      const old = shapeOf(sketch(drawn, 1), false);
      const { before, renumbered, find } = await relaid(old, shapeOf(sketch(edited, 1), false));
      expect(renumbered).toBe(false);
      for (const id of pick(before)) expect(find(id)).toEqual([id]);
    }
  });

  it("knows a filled hole by the body's mesh, whatever is around it and however it was stretched", () => {
    const profile = sketch([square, triangle], 1);
    const old = shapeOf(profile, true);
    expect(sketchHoleFilled({ ...old, width: 90, height: 3, rotation: 30, mirrorX: true })).toBe(true);
    expect(sketchHoleFilled({ ...old, importedMesh: undefined })).toBe(true);
    expect(sketchHoleFilled({ ...old, sketchOperation: "revolve" })).toBe(false);
    expect(sketchHoleFilled({ ...old, sketchProfile: undefined })).toBe(false);
    // A loose island in the hole covers part of it, and holes cut and filled in one corner each.
    const big: Corners = [[0, 0], [30, 1], [30, 8]];
    expect(sketchHoleFilled(shapeOf(sketch([square, big, [[20, 2], [26, 2], [26, 5]]], 1), false))).toBe(false);
    for (const inCorner of [[[0, 0], [20, 2], [20, 4]] as Corners, [[0, 0], [20, 4], [20, 2]] as Corners]) {
      expect(sketchHoleFilled(shapeOf(sketch([square, big, inCorner], 1), false))).toBe(false);
      expect(sketchHoleFilled(shapeOf(sketch([square, big, inCorner], 1), true))).toBe(true);
    }
    // The hole drawn the other way round was cut in 1.212.0 as well.
    expect(sketchHoleFilled(shapeOf(sketch([square, [triangle[0], triangle[2], triangle[1]]], 1), true))).toBe(false);
  });

  it("knows a filled hole that is but a sliver, too", () => {
    const plate: Corners = [[0, 0], [40, 0], [40, 20], [0, 20]];
    // No point of a coarse grid lies in these.
    for (const sliver of [[[0, 0], [20, 10], [19.4, 10]], [[0, 0], [20, 10], [19.8, 10]], [[0, 0], [20, 10], [30, 10.2], [20, 10.2]], [[0, 0], [7, 18], [6.95, 18]]] as Corners[]) {
      for (const outline of [sliver, [sliver[0], ...sliver.slice(1).reverse()]] as Corners[]) {
        const profile = sketch([plate, outline], 1);
        const [old, now] = [shapeOf(profile, true), shapeOf(profile, false)];
        const filled = cad.getVolume(cad.fromBREP(old.cadBrep!)) > cad.getVolume(cad.fromBREP(now.cadBrep!)) + 0.1;
        expect([sketchHoleFilled(old), sketchHoleFilled(now)], JSON.stringify(outline)).toEqual([filled, false]);
      }
    }
  });

  it("a round outline with a hole of any size in one of its points, in both ways of drawing the hole", () => {
    const r = 20, k = r * 0.5522847498;
    const round: SketchPoint[] = [
      { id: "a", x: r, z: 0, handleIn: { x: r, z: -k }, handleOut: { x: r, z: k } },
      { id: "b", x: 0, z: r, handleIn: { x: k, z: r }, handleOut: { x: -k, z: r } },
      { id: "c", x: -r, z: 0, handleIn: { x: -r, z: k }, handleOut: { x: -r, z: -k } },
      { id: "d", x: 0, z: -r, handleIn: { x: -k, z: -r }, handleOut: { x: k, z: -r } },
    ];
    const line = (id: string, startId: string, endId: string, kind: "line" | "bezier") => ({ id, startId, endId, kind });
    for (const size of [0.2, 1, 6, 25]) {
      const filled = [false, true].map((other) => {
        const [first, second] = other ? ["f", "e"] : ["e", "f"];
        const profile: SketchProfile = {
          points: [...round, { id: "e", x: r - size, z: -size / 4 }, { id: "f", x: r - size, z: size / 4 }],
          // From the second point on, so the walk passes the shared one on its way.
          segments: [line("2", "b", "c", "bezier"), line("3", "c", "d", "bezier"), line("4", "d", "a", "bezier"), line("5", "a", first, "line"), line("6", first, second, "line"), line("7", second, "a", "line"), line("1", "a", "b", "bezier")],
        };
        const [old, now] = [shapeOf(profile, true), shapeOf(profile, false)];
        const volume = (shape: WorkplaneShape) => cad.getVolume(cad.fromBREP(shape.cadBrep!));
        const hole = size * size / 4 * HEIGHT;
        const added = volume(old) > volume(now) + hole;
        expect(sketchHoleFilled(now), `${size} mm, now`).toBe(false);
        expect(sketchHoleFilled(old), `${size} mm, ${other}`).toBe(added);
        expect(sketchHoleFilled({ ...old, width: 90, size: 90 }), `${size} mm, stretched`).toBe(added);
        return added;
      });
      // One of the two ways had the hole added.
      expect(filled.filter(Boolean), `${size} mm`).toHaveLength(1);
    }
  });

  it("the editor asks for it on the body the first treatment was laid on, and leaves the numbers alone then", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const relay = source.slice(source.indexOf("const relaySketchEdgeTreatments = useCallback("), source.indexOf("sketchEdgeRelayRef.current = (shapeId, entries)"));
    expect(relay).toContain("const renumbered = sketchEdgesRenumbered(entries[0].before, built);");
    expect(relay).toContain("relaidEdgeTreatment(rebuilt, entry, true, true, undefined, renumbered)");
    expect(source).toContain("(sameEdges && !renumbered ? sameNumberedEdgeIds(");
  });
});
