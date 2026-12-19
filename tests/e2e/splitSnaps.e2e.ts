import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { previewSplitConnectors, splitShapeByPlane, splitShapeIfCrossed, splitShapesByPlane, splitShapesIntoPieces, withConnectorsNote, withSplitConnectorRooms } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { planSplitConnectors, type ManifoldSolid } from "@/lib/manifoldSplit";
import { CONNECTOR_WALL, MAX_SNAP_DEPTH, MAX_SNAP_HOLD, MAX_SNAP_THICKNESS, MIN_SNAP_DEPTH, MIN_SNAP_HOLD, MIN_SNAP_THICKNESS, normalizeSplitConnectorOptions, snapFinMeasures, splitFramePoint, SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorOptions } from "@/lib/splitConnectors";

/*
 * Split's snap fins with the real kernel: both halves come out as one closed body each, the fins stand on the half on
 * the minus side and their slots go into the other. Put together the halves meet only where each bump rests on its
 * dimple's slope - the light press that draws them shut - and pulled apart the bumps run into the slot's walls: that is
 * what holds. For a standing cut, a leaning one, a lying one, a tilted one, a thin plate, several pieces and every
 * corner of the settings.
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
  const made = new runtime.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(mesh.vertices.flat()),
    triVerts: new Uint32Array(mesh.faces.flat()),
    tolerance: 1e-4,
  });
  made.merge();
  const solid = runtime.Manifold.ofMesh(made);
  created.push(solid);
  return solid;
}

const dispose = (values: { delete?: () => void }[]) => Array.from(new Set(values)).forEach((value) => value.delete?.());
const options = (patch: Partial<SplitConnectorOptions>) => normalizeSplitConnectorOptions({ ...SPLIT_CONNECTOR_DEFAULTS, ...patch });
const snaps = options({ kind: "snaps" });

/** How much of the two halves lies in each other with the minus half moved by `shift`, past `from` along x: at the bumps, away from the cut faces. */
function bumpOverlap(plus: ManifoldSolid, minus: ManifoldSolid, shift: Vec3, created: ManifoldSolid[], from = 1) {
  const moved = minus.translate(shift);
  const both = plus.intersect(moved);
  const past = both.trimByPlane([1, 0, 0], from);
  created.push(moved, both, past);
  return past;
}

/**
 * How much of the minus half's fins still lies in the plus half with every fin bent in by `bend`: each fin past the
 * plane moved towards its partner across the fins (along z here), as far at its bump as it bends there.
 */
function leftWhenBent(plus: ManifoldSolid, minus: ManifoldSolid, bend: number, created: ManifoldSolid[]) {
  const past = minus.trimByPlane([1, 0, 0], 1);
  created.push(past);
  const fins = past.decompose();
  created.push(...fins);
  expect(fins.length % 2).toBe(0);
  const middle = (fin: ManifoldSolid) => (fin.boundingBox().min[2] + fin.boundingBox().max[2]) / 2;
  // Sorted by where they lie they pair up two and two.
  let left = 0;
  [...fins].sort((a, b) => middle(a) - middle(b)).forEach((fin, index) => {
    const bent = fin.translate([0, 0, index % 2 === 0 ? bend : -bend]);
    const still = plus.intersect(bent);
    created.push(bent, still);
    left += still.volume();
  });
  return left;
}

/** The two halves of a split as solids: the one on the plus side, then the one on the minus side. */
async function halvesOf(shape: WorkplaneShape, plane: { axis: "x" | "y" | "z"; normal: Vec3; position: number }, connectors: SplitConnectorOptions, created: ManifoldSolid[]) {
  const result = await splitShapeByPlane(shape, plane, connectors);
  expect(result.parts).toHaveLength(2);
  const [plus, minus] = result.parts!.map((part) => solidOf(part, created));
  return { result, plus, minus };
}

describe("snap fins in a box cut upright", () => {
  // 60 wide (x), 30 deep (z), 40 high (y): the cut face stands, 30 by 40.
  const shape = box(60, 30, 40);
  const plane = { axis: "x" as const, normal: [1, 0, 0] as Vec3, position: 0 };

  it("makes two closed halves of one body each, with as many snaps as the preview promised", async () => {
    const preview = await previewSplitConnectors([shape], plane, snaps);
    expect(preview.tally).toEqual({ placed: 2, faces: 1, tooSmall: 0, tooThin: 0 });
    expect(preview.snaps).toEqual({ upright: true });
    expect(preview.tongues!.every((tongue) => tongue.pressed)).toBe(true);
    expect(preview.tongues).toHaveLength(2);
    const created: ManifoldSolid[] = [];
    try {
      const { result, plus, minus } = await halvesOf(shape, plane, snaps, created);
      expect(result.connectors).toEqual(preview.tally);
      for (const solid of [plus, minus]) {
        expect(solid.status()).toBe("NoError");
        expect(solid.decompose().length).toBe(1);
      }
      // The half on the minus side gained its fins, the other lost its slots.
      const half = 30 * 30 * 40;
      expect(minus.volume()).toBeGreaterThan(half + 100);
      expect(plus.volume()).toBeLessThan(half - 100);
      // Nothing but the fins stands past the plane, and they reach just their length.
      expect(minus.boundingBox().max[0]).toBeCloseTo(8, 2);
    } finally {
      dispose(created);
    }
  });

  it("stands the fins up the face: each is long upwards and thin across", async () => {
    const created: ManifoldSolid[] = [];
    try {
      const { minus } = await halvesOf(shape, plane, snaps, created);
      const past = minus.trimByPlane([1, 0, 0], 0.6);
      created.push(past);
      const fins = past.decompose();
      created.push(...fins);
      // Two snaps of two fins each.
      expect(fins).toHaveLength(4);
      const measures = snapFinMeasures(snaps);
      for (const fin of fins) {
        const { min, max } = fin.boundingBox();
        expect(max[1] - min[1]).toBeGreaterThan(measures.foot - 3);
        expect(max[2] - min[2]).toBeLessThan(measures.thickness + measures.bumpHeight + 0.01);
        expect(max[2] - min[2]).toBeGreaterThan(measures.thickness + measures.bumpHeight - 0.05);
      }
    } finally {
      dispose(created);
    }
  });

  it("prints without supports on the standing face: no face of fin or slot hangs over further than 45 degrees", async () => {
    const result = await splitShapeByPlane(shape, plane, snaps);
    const steepest = (part: WorkplaneShape, keep: (x: number) => boolean) => {
      const mesh = meshForShape(part);
      let lowest = 0;
      for (const [a, b, c] of mesh.faces) {
        const [p, q, r] = [mesh.vertices[a], mesh.vertices[b], mesh.vertices[c]];
        if (!keep((p[0] + q[0] + r[0]) / 3)) continue;
        const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
        const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const length = Math.hypot(...normal);
        if (length > 1e-9) lowest = Math.min(lowest, normal[1] / length);
      }
      return lowest;
    };
    const [plus, minus] = result.parts!;
    // The fins past the plane, and the slots' walls inside the other half (not its own underside on the plate).
    // 45 degrees is -0.707, the slope of fin and slot; bumps and dimples are flatter.
    expect(steepest(minus, (x) => x > 0.01)).toBeGreaterThan(-0.715);
    expect(steepest(plus, (x) => x > 0.01 && x < 9)).toBeGreaterThan(-0.715);
  });

  it("rests each bump on its dimple's edge when put together, and catches when pulled apart", async () => {
    const created: ManifoldSolid[] = [];
    try {
      const { plus, minus } = await halvesOf(shape, plane, snaps, created);
      // The cut faces themselves do not run into each other, and neither do fins and slots but for the bumps.
      const together = plus.intersect(minus);
      created.push(together);
      const seated = bumpOverlap(plus, minus, [0, 0, 0], created, 0.01);
      expect(together.volume()).toBeCloseTo(seated.volume(), 4);
      // What the halves share as drawn is what the fins give way by: four bumps, each standing in its dimple's edge
      // towards the mouth - at the bumps' depth, nowhere else.
      const { bumpAt, bumpRadius, seat } = snapFinMeasures(snaps);
      expect(seated.volume()).toBeGreaterThan(0.01);
      expect(seated.boundingBox().min[0]).toBeGreaterThan(bumpAt - bumpRadius - 0.01);
      expect(seated.boundingBox().max[0]).toBeLessThan(bumpAt + seat);
      // Opened by 0.1 mm the bumps stand in further: the press works against opening the seam.
      expect(bumpOverlap(plus, minus, [-0.1, 0, 0], created).volume()).toBeGreaterThan(1.2 * seated.volume());
      // Pulled a millimetre apart, the four bumps stand in the slots' walls with all their hold: that is the catch.
      const caught = bumpOverlap(plus, minus, [-1, 0, 0], created);
      expect(caught.volume()).toBeGreaterThan(2 * seated.volume());
      const catches = caught.decompose();
      created.push(...catches);
      expect(catches.filter((each) => each.volume() > 0.01)).toHaveLength(4);
    } finally {
      dispose(created);
    }
  });

  it("leaves the fins bent by the preload when seated: bent in that far they are free, less and they still press", async () => {
    const created: ManifoldSolid[] = [];
    try {
      const { plus, minus } = await halvesOf(shape, plane, snaps, created);
      const { preload, hold } = snapFinMeasures(snaps);
      expect(preload).toBeCloseTo(0.15, 6);
      expect(leftWhenBent(plus, minus, preload + 0.02, created)).toBeLessThan(1e-5);
      expect(leftWhenBent(plus, minus, preload - 0.03, created)).toBeGreaterThan(1e-4);
      // And pulled apart it takes the whole hold to pass the wall.
      const pulled = minus.translate([-1, 0, 0]);
      created.push(pulled);
      expect(leftWhenBent(plus, pulled, hold - 0.03, created)).toBeGreaterThan(1e-4);
      expect(leftWhenBent(plus, pulled, hold + 0.02, created)).toBeLessThan(1e-5);
    } finally {
      dispose(created);
    }
  });

  it("makes sound halves that seat and catch at every corner of the settings", async () => {
    for (const snapDepth of [MIN_SNAP_DEPTH, MAX_SNAP_DEPTH]) for (const snapThickness of [MIN_SNAP_THICKNESS, MAX_SNAP_THICKNESS]) for (const snapHold of [MIN_SNAP_HOLD, MAX_SNAP_HOLD]) for (const clearance of [0, 0.5]) {
      const each = options({ kind: "snaps", snapDepth, snapThickness, snapHold, clearance, count: 1 });
      const { preload, hold, gap } = snapFinMeasures(each);
      const created: ManifoldSolid[] = [];
      try {
        const { result, plus, minus } = await halvesOf(box(60, 30, 44), plane, each, created);
        expect(result.connectors?.placed).toBe(1);
        for (const solid of [plus, minus]) {
          expect(solid.status()).toBe("NoError");
          expect(solid.decompose().length).toBe(1);
        }
        // Nothing of the halves in each other but the bumps, near the fins' tips.
        const together = plus.intersect(minus);
        created.push(together);
        const seated = bumpOverlap(plus, minus, [0, 0, 0], created, snapDepth - 4);
        expect(together.volume() - seated.volume()).toBeLessThan(1e-4);
        // Seated, the fins are bent by the preload and no more; pulled apart it takes the whole hold to pass.
        expect(leftWhenBent(plus, minus, preload + 0.02, created)).toBeLessThan(1e-5);
        expect(leftWhenBent(plus, minus, preload - 0.04, created)).toBeGreaterThan(1e-5);
        const pulled = minus.translate([-1, 0, 0]);
        created.push(pulled);
        expect(leftWhenBent(plus, pulled, hold - 0.04, created)).toBeGreaterThan(1e-5);
        expect(leftWhenBent(plus, pulled, hold + 0.02, created)).toBeLessThan(1e-5);
        // The two fins of the pair stand the gap apart at their tips.
        const tips = minus.trimByPlane([1, 0, 0], snapDepth - 0.5);
        created.push(tips);
        const [one, other] = tips.decompose().sort((a, b) => a.boundingBox().min[2] - b.boundingBox().min[2]);
        created.push(one, other);
        expect(other.boundingBox().min[2] - one.boundingBox().max[2]).toBeCloseTo(gap, 2);
      } finally {
        dispose(created);
      }
    }
  });

  it("puts the fins on the other half when the plane is turned round", async () => {
    const turned = { axis: "x" as const, normal: [-1, 0, 0] as Vec3, position: 0 };
    const created: ManifoldSolid[] = [];
    try {
      const { plus, minus } = await halvesOf(shape, turned, snaps, created);
      // The minus side of the turned plane is x > 0: its half now reaches back past the plane by the fins' length.
      expect(minus.boundingBox().min[0]).toBeCloseTo(-8, 2);
      expect(plus.boundingBox().max[0]).toBeCloseTo(0, 2);
    } finally {
      dispose(created);
    }
  });

  it("says in the status line how the halves go together", () => {
    expect(withConnectorsNote("Split.", "snaps", { placed: 2, faces: 1, tooSmall: 0, tooThin: 0 })).toContain("2 pairs of snap fins");
    expect(withConnectorsNote("Split.", "snaps", { placed: 0, faces: 1, tooSmall: 1, tooThin: 0 })).toContain("No snap fins fit");
  });
});

describe("snap fins on other cuts", () => {
  it("run the long way of a cut face that lies, and the preview says it lies", async () => {
    // Cut level through a box 60 by 24: the face lies, its long way is x.
    const shape = box(60, 24, 40);
    const plane = { axis: "y" as const, normal: [0, 1, 0] as Vec3, position: 20 };
    const preview = await previewSplitConnectors([shape], plane, snaps);
    expect(preview.tally.placed).toBe(2);
    expect(preview.snaps?.upright).toBe(false);
    const created: ManifoldSolid[] = [];
    try {
      const { plus, minus } = await halvesOf(shape, plane, snaps, created);
      const past = minus.trimByPlane([0, 1, 0], 20.6);
      created.push(past);
      const fins = past.decompose();
      created.push(...fins);
      expect(fins).toHaveLength(4);
      for (const fin of fins) {
        const { min, max } = fin.boundingBox();
        expect(max[0] - min[0]).toBeGreaterThan(max[2] - min[2] + 5);
      }
      // Only the bumps press on their dimples: what the halves share lies at the bumps' height above the cut.
      const together = plus.intersect(minus);
      created.push(together);
      expect(together.volume()).toBeGreaterThan(0.01);
      expect(together.volume()).toBeLessThan(0.5);
      const { bumpAt, bumpRadius } = snapFinMeasures(snaps);
      // (Above the cut by a hair: the cut faces themselves share a film of no thickness.)
      const above = together.trimByPlane([0, 1, 0], 20.01);
      created.push(above);
      expect(above.volume()).toBeCloseTo(together.volume(), 4);
      expect(above.boundingBox().min[1]).toBeGreaterThan(20 + bumpAt - bumpRadius - 0.3);
      expect(above.boundingBox().max[1]).toBeLessThan(20 + bumpAt + bumpRadius + 0.3);
    } finally {
      dispose(created);
    }
  });

  it("run up a face that leans, either way; past about 10 degrees the preview says it is not upright", async () => {
    const shape = box(60, 30, 40);
    const leaning = (degrees: number) => ({ axis: "x" as const, normal: [Math.cos((degrees * Math.PI) / 180), -Math.sin((degrees * Math.PI) / 180), 0] as Vec3, position: 0 });
    /** The steepest overhang among the faces of a half that lie past the plane (the fins) or just behind it within `reach` (the slots). */
    const steepest = (part: WorkplaneShape, degrees: number, from: number, to: number) => {
      const mesh = meshForShape(part);
      const [nx, ny] = [Math.cos((degrees * Math.PI) / 180), -Math.sin((degrees * Math.PI) / 180)];
      let lowest = 0;
      for (const [a, b, c] of mesh.faces) {
        const [p, q, r] = [mesh.vertices[a], mesh.vertices[b], mesh.vertices[c]];
        // By the triangle's middle: a slot's roof runs all the way to its floor.
        const out = (p[0] + q[0] + r[0]) / 3 * nx + (p[1] + q[1] + r[1]) / 3 * ny;
        if (out < from || out > to) continue;
        const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
        const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const length = Math.hypot(...normal);
        if (length > 1e-9) lowest = Math.min(lowest, normal[1] / length);
      }
      return (Math.asin(-lowest) * 180) / Math.PI;
    };
    for (const degrees of [8, -8, 20, -20]) {
      const preview = await previewSplitConnectors([shape], leaning(degrees), snaps);
      expect(preview.tally.placed).toBeGreaterThan(0);
      expect(preview.snaps?.upright).toBe(Math.abs(degrees) < 10);
      const [plus, minus] = (await splitShapeByPlane(shape, leaning(degrees), snaps)).parts!;
      // The fins run up the face: no face of them, nor of the slots, hangs over by more than 45 degrees and the lean.
      // Across the face they would lie nearly flat: 70 degrees and more.
      const fins = steepest(minus, degrees, 0.01, 99);
      const slots = steepest(plus, degrees, 0.01, snapFinMeasures(snaps).slotDepth + 0.1);
      expect(fins).toBeLessThan(45 + Math.abs(degrees) + 1);
      expect(slots).toBeLessThan(45 + Math.abs(degrees) + 1);
      // The lean lands on one of the two: the fins' underside when the face leans over them, the slots' roof otherwise.
      expect(Math.max(fins, slots)).toBeGreaterThan(45 + Math.abs(degrees) - 1);
    }
  });

  it("work on a tilted plane", async () => {
    const shape = box(60, 30, 40);
    const tilt = Math.PI / 9;
    const plane = { axis: "x" as const, normal: [Math.cos(tilt), 0, Math.sin(tilt)] as Vec3, position: 0 };
    const created: ManifoldSolid[] = [];
    try {
      const { result, plus, minus } = await halvesOf(shape, plane, snaps, created);
      expect(result.connectors?.placed).toBeGreaterThan(0);
      for (const solid of [plus, minus]) {
        expect(solid.status()).toBe("NoError");
        expect(solid.decompose().length).toBe(1);
      }
      const together = plus.intersect(minus);
      created.push(together);
      expect(together.volume()).toBeLessThan(0.5);
    } finally {
      dispose(created);
    }
  });

  it("are never made shorter to fit: a face too low for them as set gets none, and says so", async () => {
    // A plate 17 mm thick cut upright: 8 mm fins need 21 mm. Shorter fins would fit, and would break when pressed in.
    const plane = { axis: "x" as const, normal: [1, 0, 0] as Vec3, position: 0 };
    const none = await previewSplitConnectors([box(60, 40, 17)], plane, snaps);
    expect(none.tally).toEqual({ placed: 0, faces: 1, tooSmall: 1, tooThin: 0 });
    const result = await splitShapeByPlane(box(60, 40, 17), plane, snaps);
    expect(result.parts).toHaveLength(2);
    // Just high enough, they come at their full length.
    const created: ManifoldSolid[] = [];
    try {
      const { result: fits, minus } = await halvesOf(box(60, 40, 21.5), plane, snaps, created);
      expect(fits.connectors?.placed).toBeGreaterThan(0);
      expect(minus.boundingBox().max[0]).toBeCloseTo(8, 2);
    } finally {
      dispose(created);
    }
  });

  it("keep a whole wall beside the dimples: a hollow that close to the slot gets no snap", async () => {
    // The deepest hold: its dimples reach 0.55 mm past the slot's walls.
    const deep = options({ kind: "snaps", snapHold: MAX_SNAP_HOLD, count: 1 });
    const measures = snapFinMeasures(deep);
    // The wall a connector's hole keeps beside it in its half (manifoldSplit.ts).
    const HOLE_SIDE_WALL = CONNECTOR_WALL / 2;
    const created: ManifoldSolid[] = [];
    try {
      const half = (from: number, to: number) => {
        const solid = runtime.Manifold.cube([to - from, 40, 30]).translate([from, 0, -15]);
        created.push(solid);
        return solid;
      };
      const plain = planSplitConnectors(runtime, half(0, 30), half(-30, 0), [1, 0, 0], 0, deep, created);
      expect(plain.points).toHaveLength(1);
      const [, y, z] = splitFramePoint(plain.frame, plain.points[0], 0);
      // A hollow beside the slot, at the dimple's depth, `skin` from the slot's wall.
      const hollowed = (skin: number) => {
        const near = z + measures.slotWidth / 2 + skin;
        const hollow = runtime.Manifold.cube([4, 6, 3]).translate([measures.bumpAt - 2, y - 3, near]);
        const solid = half(0, 30).subtract(hollow);
        created.push(hollow, solid);
        return { solid, near };
      };
      // With room for the dimple and the wall, the snap stays where it was.
      const roomy = planSplitConnectors(runtime, hollowed(measures.dimpleReach + HOLE_SIDE_WALL + 0.1).solid, half(-30, 0), [1, 0, 0], 0, deep, created);
      expect(roomy.points).toEqual(plain.points);
      // A wall the slot alone would keep, but not its dimple: no snap there.
      const { solid, near } = hollowed(HOLE_SIDE_WALL + 0.1);
      const tight = planSplitConnectors(runtime, solid, half(-30, 0), [1, 0, 0], 0, deep, created);
      // Wherever a snap is put instead, its slot and dimples keep off the hollow (which spans 6 mm along the fins).
      for (const point of tight.points) {
        const at = splitFramePoint(tight.frame, point, 0);
        // The room check lets a hundredth of the room's volume lie outside the half, as for every connector: against a
        // hollow this small that is a third of a millimetre, so a quarter of one is left beside the dimple at the least.
        const reach = measures.slotWidth / 2 + measures.dimpleReach + 0.25;
        const beside = at[2] + reach <= near || at[2] - reach >= near + 3;
        // Or beyond it along the fins: the slot narrows with its depth, and the hollow starts 4.4 mm in.
        const beyond = Math.abs(at[1] - y) >= measures.slotLength / 2 - (measures.bumpAt - 2) + 3 + HOLE_SIDE_WALL;
        expect(beside || beyond).toBe(true);
      }
      expect(tight.points).not.toEqual(plain.points);
    } finally {
      dispose(created);
    }
  });

  it("keep a dimple out of a small hollow right beside the slot, which the slot's own room would let pass", async () => {
    for (const snapHold of [0.25, MAX_SNAP_HOLD]) {
      const each = options({ kind: "snaps", snapHold, count: 1 });
      const measures = snapFinMeasures(each);
      const created: ManifoldSolid[] = [];
      try {
        const half = (from: number, to: number) => {
          const solid = runtime.Manifold.cube([to - from, 40, 30]).translate([from, 0, -15]);
          created.push(solid);
          return solid;
        };
        const plain = planSplitConnectors(runtime, half(0, 30), half(-30, 0), [1, 0, 0], 0, each, created);
        expect(plain.points).toHaveLength(1);
        const [, y, z] = splitFramePoint(plain.frame, plain.points[0], 0);
        // A hollow 2 mm each way at the dimple's depth, `skin` from the slot's wall: far less than a hundredth of the slot's room.
        const beside = (skin: number) => {
          const hollow = runtime.Manifold.cube([2, 2, 2]).translate([measures.bumpAt + measures.seat - 1, y - 1, z + measures.slotWidth / 2 + skin]);
          const solid = half(0, 30).subtract(hollow);
          created.push(hollow, solid);
          return planSplitConnectors(runtime, solid, half(-30, 0), [1, 0, 0], 0, each, created);
        };
        const kept = (plan: typeof plain) => plan.points.some((point) => Math.hypot(point[0] - plain.points[0][0], point[1] - plain.points[0][1]) < 0.5);
        // Touching the wall, or behind less than the dimple and a thin skin: no snap is left at that spot.
        expect(kept(beside(0))).toBe(false);
        expect(kept(beside(measures.dimpleReach + 0.1))).toBe(false);
        // Behind the dimple and its whole wall the snap stays.
        expect(kept(beside(measures.dimpleReach + CONNECTOR_WALL / 2 + 0.05))).toBe(true);
      } finally {
        dispose(created);
      }
    }
  });

  it("join every piece of a cut into several, each cut with its own fins", async () => {
    // A bar 90 long cut twice across: three pieces, 30 each, room enough for the 8.3 mm slots.
    const bar = box(90, 30, 40, { id: "bar" });
    const across = (position: number) => ({ axis: "x" as const, normal: [1, 0, 0] as Vec3, position });
    const planes = withSplitConnectorRooms([across(-15), across(15)]);
    const previews = await Promise.all(planes.map((each) => previewSplitConnectors([bar], each, snaps)));
    expect(previews.map((preview) => preview.tally.placed)).toEqual([2, 2]);
    const outcome = await splitShapesIntoPieces([bar], [across(-15), across(15)], (targets, next) => splitShapesByPlane(targets, next, () => true, splitShapeIfCrossed, snaps));
    if (outcome.status !== "done") throw new Error(outcome.status);
    expect(outcome.pieceCount).toBe(3);
    expect(outcome.connectors).toMatchObject({ placed: 4, tooSmall: 0, tooThin: 0 });
    const created: ManifoldSolid[] = [];
    try {
      const pieces = [...outcome.replacements.values()].flat().map((piece) => solidOf(piece, created));
      expect(pieces).toHaveLength(3);
      for (const piece of pieces) {
        expect(piece.status()).toBe("NoError");
        expect(piece.decompose().length).toBe(1);
      }
      // Neighbours meet only where their bumps press on the dimples; the two end pieces not at all.
      const byPlace = [...pieces].sort((a, b) => a.boundingBox().min[0] - b.boundingBox().min[0]);
      const shared = (one: number, other: number) => {
        const both = byPlace[one].intersect(byPlace[other]);
        created.push(both);
        return both.volume();
      };
      for (const [one, other] of [[0, 1], [1, 2]]) {
        expect(shared(one, other)).toBeGreaterThan(0.01);
        expect(shared(one, other)).toBeLessThan(0.5);
      }
      expect(shared(0, 2)).toBeLessThan(1e-6);
    } finally {
      dispose(created);
    }
  });

  it("are left out where the other half is too short for the slot", async () => {
    // The plus half is only 5 mm long: no room for a slot 8 mm deep and a skin.
    const shape = box(60, 30, 40);
    const plane = { axis: "x" as const, normal: [1, 0, 0] as Vec3, position: 25 };
    const preview = await previewSplitConnectors([shape], plane, snaps);
    expect(preview.tally.placed).toBe(0);
    expect(preview.tally.tooThin).toBeGreaterThan(0);
  });

  it("go where their spots were set by hand", async () => {
    const shape = box(60, 30, 40);
    const plane = { axis: "x" as const, normal: [1, 0, 0] as Vec3, position: 0 };
    const spotted = options({ kind: "snaps", spots: [[0, 20, 6]] });
    const preview = await previewSplitConnectors([shape], plane, spotted);
    expect(preview.tally.placed).toBe(1);
    expect(preview.points[0][1]).toBeCloseTo(20, 3);
    expect(preview.points[0][2]).toBeCloseTo(6, 3);
    // A spot too near the edge gets nothing and is not moved.
    const edge = await previewSplitConnectors([shape], plane, options({ kind: "snaps", spots: [[0, 20, 14]] }));
    expect(edge.tally.placed).toBe(0);
    // With the plane turned round the spot still gets its snap, the fins now on the other half.
    const turned = { axis: "x" as const, normal: [-1, 0, 0] as Vec3, position: 0 };
    const back = await previewSplitConnectors([shape], turned, spotted);
    expect(back.tally.placed).toBe(1);
    expect(back.points[0][1]).toBeCloseTo(20, 3);
    expect(back.points[0][2]).toBeCloseTo(6, 3);
  });
});
