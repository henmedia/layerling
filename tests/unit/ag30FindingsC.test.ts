import { pathToFileURL } from "node:url";
import path from "node:path";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { previewSplitConnectors, shapeToManifoldSolid, splitShapeIfCrossed, splitShapesByPlane, splitShapesIntoPieces, withSplitConnectorRooms } from "@/lib/editorBooleans";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { articulateSolid, automaticFlexiJoints, flexiMinimumSpacing } from "@/lib/flexiJoints";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { splitConnectorRoom } from "@/lib/manifoldSplit";
import { normalizeSplitConnectorOptions, splitConnectorDefaults, type SplitConnectorOptions } from "@/lib/splitConnectors";
import { buildSupportRib, DEFAULT_SUPPORT_RIB, type SupportRibFace } from "@/lib/supportRib";
import type { WorkplaneShape } from "@/types/layerling";

let kernel: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

function box(id: string, height: number): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#2f9bd8", x: 0, z: 0, elevation: 0, size: 30, width: 30, depth: 30, height, rotation: 0, locked: false, hidden: false } as WorkplaneShape;
}

const level = (position: number) => ({ axis: "y" as const, normal: [0, 1, 0] as [number, number, number], position });
const cutWith = (connectors?: SplitConnectorOptions) => (targets: WorkplaneShape[], plane: ReturnType<typeof level>) => splitShapesByPlane(targets, plane, () => true, splitShapeIfCrossed, connectors);
const dowels = () => normalizeSplitConnectorOptions({ kind: "dowels", count: 2 }, splitConnectorDefaults(null));

async function volumeOf(shape: WorkplaneShape) {
  const runtime = await getManifoldRuntime();
  const created: Parameters<typeof shapeToManifoldSolid>[2] = [];
  const solid = shapeToManifoldSolid(runtime, shape, created);
  const volume = solid?.volume() ?? 0;
  created.forEach((each) => each.delete());
  return volume;
}

// Finding 6: a cut into several pieces bored its connectors through the next plane.
describe("connectors of a split into several pieces (round 30, 6)", () => {
  it("gives each cut half the way to its neighbours", () => {
    expect(splitConnectorRoom(10, [5, 10, 15])).toEqual({ above: 2.5, below: 2.5 });
    expect(splitConnectorRoom(5, [5, 10, 15])).toEqual({ above: 2.5, below: Infinity });
    expect(splitConnectorRoom(30, [30])).toEqual({ above: Infinity, below: Infinity });
    expect(withSplitConnectorRooms([level(30)])).toEqual([level(30)]);
    expect(withSplitConnectorRooms([level(30), level(60)]).map((plane) => plane.connectorRoom)).toEqual([{ above: 15, below: Infinity }, { above: Infinity, below: 15 }]);
  });

  it("leaves the dowels out of 5 mm slices instead of boring through the next piece", async () => {
    const outcome = await splitShapesIntoPieces([box("Box", 20)], [5, 10, 15].map(level), cutWith(dowels()));
    if (outcome.status !== "done") throw new Error(outcome.status);
    expect(outcome.connectors?.placed).toBe(0);
    const pieces = outcome.replacements.get("Box")!;
    expect(pieces).toHaveLength(4);
    // The middle pieces are whole: no hole runs through them.
    for (const piece of pieces.slice(1, 3)) expect(await volumeOf(piece)).toBeCloseTo(30 * 30 * 5, 0);
  });

  it("does not bore the first cut's holes through a thin piece above a thick one", async () => {
    const outcome = await splitShapesIntoPieces([box("Box", 30)], [12, 17].map(level), cutWith(dowels()));
    if (outcome.status !== "done") throw new Error(outcome.status);
    const pieces = outcome.replacements.get("Box")!;
    expect(await volumeOf(pieces[1])).toBeCloseTo(30 * 30 * 5, 0);
  });

  it("still places them where the slices are thick enough, and the preview counts what the split makes", async () => {
    for (const [height, planes] of [[90, [30, 60]], [20, [5, 10, 15]], [40, [12, 26]], [30, [12, 17]]] as const) {
      const options = dowels();
      const outcome = await splitShapesIntoPieces([box("Box", height)], planes.map(level), cutWith(options));
      if (outcome.status !== "done") throw new Error(outcome.status);
      let previewed = 0;
      for (const plane of withSplitConnectorRooms(planes.map(level))) previewed += (await previewSplitConnectors([box("Box", height)], plane, options)).tally.placed;
      expect(previewed).toBe(outcome.connectors?.placed ?? 0);
      if (height === 90) expect(previewed).toBe(4);
    }
  });
});

// Finding 7: side flexi joints on a wide body.
describe("side flexi joints on a wide body (round 30, 7)", () => {
  const plan = (v: number, halfWidth: number, swing = Math.PI / 4) => ({ v, ring: 8, swing, halfWidth });

  it("keeps the two V cuts apart across the whole width", () => {
    const wide = flexiMinimumSpacing(plan(0, 40), plan(0, 40), 0.4);
    // 2 * 40 * tan(22.5 deg) is 33.1 mm of V alone.
    expect(wide).toBeGreaterThan(33.1 + 0.5);
    expect(flexiMinimumSpacing(plan(0, 8.5), plan(0, 8.5), 0.4)).toBeCloseTo(2 * 8 + 0.8 + 0.5, 6);
    expect(automaticFlexiJoints(100, 80, 0.4, 45)).toBeLessThan(3);
    // A narrow body keeps the count it had.
    expect(automaticFlexiJoints(100, 20)).toBe(3);
  });

  it("refuses joints whose V cuts would cross on a 100 x 80 plate, and keeps the links whole where they fit", () => {
    const plate = kernel.Manifold.cube([100, 8, 80]);
    try {
      const close = articulateSolid(kernel, plate, { clearance: 0.4, swing: 45, joints: 3, axis: "x" });
      expect("error" in close && close.error.code).toBe("tooClose");
      const apart = articulateSolid(kernel, plate, { clearance: 0.4, swing: 45, joints: 2, axis: "x", start: 30, end: 30 });
      if ("error" in apart) throw new Error(apart.error.code);
      expect(apart.links).toHaveLength(3);
      const middle = apart.links[1].boundingBox();
      expect(middle.max[2] - middle.min[2]).toBeGreaterThan(79.9);
      apart.links.forEach((link) => link.delete());
    } finally {
      plate.delete();
    }
  });

  it("refuses a joint where the cut runs through two arms side by side", () => {
    const parts = [kernel.Manifold.cube([10, 8, 60]), kernel.Manifold.cube([100, 8, 20]), kernel.Manifold.cube([100, 8, 20]).translate([0, 0, 40])];
    const body = kernel.Manifold.union(parts);
    try {
      const result = articulateSolid(kernel, body, { clearance: 0.4, swing: 30, joints: 1, axis: "x" });
      expect("error" in result && result.error).toEqual({ code: "foldTwoParts", joint: 1 });
    } finally {
      [...parts, body].forEach((each) => each.delete());
    }
  });
});

// Finding 9: the bridges of a rib under a flat face.
describe("support rib bridges under a 15 degree face (round 30, 9)", () => {
  const angle = (15 * Math.PI) / 180;
  const face: SupportRibFace = { point: { x: 0, y: 5, z: 0 }, normal: { x: Math.sin(angle), y: -Math.cos(angle), z: 0 }, angle: 15, low: 0, high: 10 };

  it("reaches into the rib up to the top of each bridge's layer", () => {
    for (const layerHeight of [0.2, 0.35]) {
      const built = buildSupportRib(kernel, face, { ...DEFAULT_SUPPORT_RIB, layerHeight });
      if (!built.ok) throw new Error(built.reason);
      expect(built.plan.bridges.length).toBeGreaterThan(0);
      // The triangles as a solid again, its points welded.
      const keys = new Map<string, number>();
      const vertices: number[] = [];
      const triangles: number[] = [];
      for (let o = 0; o < built.positions.length; o += 3) {
        const key = [0, 1, 2].map((axis) => built.positions[o + axis].toFixed(5)).join(",");
        let index = keys.get(key);
        if (index === undefined) {
          index = vertices.length / 3;
          keys.set(key, index);
          vertices.push(built.positions[o], built.positions[o + 1], built.positions[o + 2]);
        }
        triangles.push(index);
      }
      const welded = new kernel.Manifold(new kernel.Mesh({ numProp: 3, vertProperties: new Float32Array(vertices), triVerts: new Uint32Array(triangles) }));
      // Up (y) turned to z, which slice cuts across.
      const solid = welded.rotate([90, 0, 0]);
      welded.delete();
      try {
        for (const bottom of built.plan.bridges) {
          // Near the top of the bridge's layer the bridge and the rib are still one piece.
          const section = solid.slice(bottom + 0.9 * layerHeight);
          const pieces = section.decompose();
          expect(pieces.length).toBe(1);
          pieces.forEach((piece) => piece.delete());
          section.delete();
        }
      } finally {
        solid.delete();
      }
    }
  });
});
