import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { previewSplitConnectors, splitShapeByPlane, splitShapeIfCrossed, splitShapesByPlane, splitShapesIntoPieces, withSplitConnectorRooms } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { connectorSpotsWithout, normalizeSplitConnectorOptions, SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorOptions } from "@/lib/splitConnectors";

/*
 * Connectors placed by hand with the real kernel (Discussion #2695): the dowels, plugs and dovetail tongues go where the
 * spots were set, the preview promises what the split makes, a spot too near the edge gets nothing and is counted, two
 * bodies under one plane count a spot once, and a cut into several pieces gives each spot to the plane nearest it.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let runtime: ManifoldToplevel;

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => {
    loaded.setup();
    rememberManifoldRuntime(loaded);
    return loaded;
  });
  runtime = (await kernel.runtime) as ManifoldToplevel;
});

type Vec3 = [number, number, number];

const box = (width: number, depth: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "box", name: "Box", kind: "box", color: "#d41721",
  x: 0, z: 0, elevation: 0, size: Math.max(width, depth), width, depth, height, rotation: 0, ...extra,
} as WorkplaneShape);

function solidOf(shape: WorkplaneShape, created: ManifoldSolid[]) {
  const mesh = meshForShape(shape);
  const made = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(mesh.vertices.flat()), triVerts: new Uint32Array(mesh.faces.flat()), tolerance: 1e-4 });
  made.merge();
  const solid = runtime.Manifold.ofMesh(made);
  created.push(solid);
  return solid;
}

/** How much of a 1 mm cube round `centre` is material of the solid, 0 to 1. */
function filled(solid: ManifoldSolid, centre: Vec3, created: ManifoldSolid[]) {
  const cube = runtime.Manifold.cube([1, 1, 1], true).translate(centre);
  const inside = solid.intersect(cube);
  created.push(cube, inside);
  return inside.volume() / cube.volume();
}

const dispose = (values: { delete?: () => void }[]) => Array.from(new Set(values)).forEach((value) => value.delete?.());
const options = (patch: Partial<SplitConnectorOptions>) => normalizeSplitConnectorOptions({ ...SPLIT_CONNECTOR_DEFAULTS, ...patch });
const level = (position: number) => ({ axis: "y" as const, normal: [0, 1, 0] as Vec3, position });

describe("connectors placed by hand", () => {
  const shape = box(60, 30, 40);
  const plane = level(20);

  it("drills the dowel holes at the spots, as the preview promised", async () => {
    // Two spots towards the left end, one of them a little off the plane: it is dropped onto it.
    const dowels = options({ kind: "dowels", spots: [[-20, 20, 0], [-8, 23, 5]] });
    const preview = await previewSplitConnectors([shape], plane, dowels);
    expect(preview.points).toEqual([[-20, 20, 0], [-8, 20, 5]]);
    expect(preview.tally).toEqual({ placed: 2, faces: 1, tooSmall: 0, tooThin: 0, spotsOnFace: 2, spotsWithoutRoom: 0 });
    const result = await splitShapeByPlane(shape, plane, dowels);
    expect(result.connectors).toEqual(preview.tally);
    const created: ManifoldSolid[] = [];
    const [upper, lower, pins] = result.parts!.map((part) => solidOf(part, created));
    expect(pins.decompose().length).toBe(2);
    // Holes in both halves at the spots, and none where the even spread would have put them.
    for (const [x, z] of [[-20, 0], [-8, 5]]) {
      expect(filled(upper, [x, 21, z], created)).toBeLessThan(0.01);
      expect(filled(lower, [x, 19, z], created)).toBeLessThan(0.01);
    }
    expect(filled(upper, [20, 21, 0], created)).toBeCloseTo(1, 6);
    dispose(created);
  });

  it("stands a plug's peg and runs a dovetail's tongue through the spot", async () => {
    const plugs = await previewSplitConnectors([shape], plane, options({ kind: "plugs", spots: [[15, 20, -5]] }));
    expect(plugs.points).toEqual([[15, 20, -5]]);
    const dovetail = await previewSplitConnectors([shape], plane, options({ kind: "dovetail", spots: [[0, 20, 6]] }));
    expect(dovetail.tally.placed).toBe(1);
    // The tongue runs the long way, along x, through z 6: its foot's corners lie 3 mm either side of that.
    const zs = dovetail.tongues![0].foot.map((corner) => corner[2]);
    expect(Math.min(...zs)).toBeCloseTo(3, 3);
    expect(Math.max(...zs)).toBeCloseTo(9, 3);
  });

  it("gives nothing to a spot without room and says so, the others go ahead", async () => {
    const dowels = options({ kind: "dowels", spots: [[-29, 20, 0], [0, 20, 0], [200, 20, 0]] });
    const preview = await previewSplitConnectors([shape], plane, dowels);
    expect(preview.points).toEqual([[0, 20, 0]]);
    expect(connectorSpotsWithout(preview.tally, dowels.spots.length)).toBe(2);
  });

  it("counts a spot once when two bodies lie under the plane", async () => {
    const left = box(20, 20, 40, { id: "left", x: -30 });
    const right = box(20, 20, 40, { id: "right", x: 30 });
    const dowels = options({ kind: "dowels", spots: [[-30, 20, 0]] });
    const outcome = await splitShapesByPlane([left, right], plane, () => true, splitShapeIfCrossed, dowels);
    if (outcome.status !== "done") throw new Error(outcome.status);
    // The left body gets its dowel at the spot; the right one, without a spot, keeps the even spread.
    expect(outcome.connectors?.spotsOnFace).toBe(1);
    expect(connectorSpotsWithout(outcome.connectors!, 1)).toBe(0);
    const preview = await previewSplitConnectors([left, right], plane, dowels);
    expect(preview.points.filter(([x]) => x < 0)).toEqual([[-30, 20, 0]]);
    expect(preview.points.filter(([x]) => x > 0).length).toBeGreaterThan(0);
  });

  it("gives each spot to the nearest of several planes, in the preview and the split", async () => {
    const tall = box(30, 30, 90);
    const dowels = options({ kind: "dowels", spots: [[-6, 33, 0], [6, 52, 0]] });
    const planes = withSplitConnectorRooms([level(30), level(60)]);
    const previews = await Promise.all(planes.map((each) => previewSplitConnectors([tall], each, dowels)));
    expect(previews.map((preview) => preview.points)).toEqual([[[-6, 30, 0]], [[6, 60, 0]]]);
    const outcome = await splitShapesIntoPieces([tall], [level(30), level(60)], (targets, next) => splitShapesByPlane(targets, next, () => true, splitShapeIfCrossed, dowels));
    if (outcome.status !== "done") throw new Error(outcome.status);
    expect(outcome.connectors).toMatchObject({ placed: 2, spotsOnFace: 2, spotsWithoutRoom: 0 });
  });
});
