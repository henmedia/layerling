import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { previewSplitConnectors, splitShapeByPlane, withConnectorsNote } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { normalizeSplitConnectorOptions, snapFinMeasures, SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorOptions } from "@/lib/splitConnectors";

/*
 * Split's snap fins with the real kernel: both halves come out as one closed body each, the fins stand on the half on
 * the minus side and their slots go into the other, put together the halves do not touch anywhere, and pulled apart the
 * bumps run into the slot's walls - that is what holds. For a standing cut, a lying one, a tilted one and a thin plate.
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
    expect(preview.snaps).toEqual({ snapDepth: 8, upright: true });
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
    // 45 degrees is -0.707; the rim of a bump or a dimple, half a millimetre high, leans a few degrees further.
    expect(steepest(minus, (x) => x > 0.01)).toBeGreaterThan(-0.77);
    expect(steepest(plus, (x) => x > 0.01 && x < 9)).toBeGreaterThan(-0.77);
  });

  it("fits without touching when put together, and the bumps catch when pulled apart", async () => {
    const created: ManifoldSolid[] = [];
    try {
      const { plus, minus } = await halvesOf(shape, plane, snaps, created);
      const together = plus.intersect(minus);
      created.push(together);
      expect(together.volume()).toBeLessThan(1e-4);
      // Pulled a millimetre apart, the four bumps stand in the slots' walls.
      const pulled = minus.translate([-1, 0, 0]);
      created.push(pulled);
      const caught = plus.intersect(pulled);
      created.push(caught);
      expect(caught.volume()).toBeGreaterThan(0.05);
      expect(caught.decompose().length).toBe(4);
      // Without the hold there is nothing to catch on: fins with the smallest bumps still clear the walls sideways.
      const slid = minus.translate([0, 0, 0.1]);
      created.push(slid);
      const side = plus.intersect(slid);
      created.push(side);
      expect(side.volume()).toBeLessThan(0.2);
    } finally {
      dispose(created);
    }
  });

  it("keeps a clearance of 0 exact: the fins fill the slot's width and the bumps still fit their dimples", async () => {
    const tight = options({ kind: "snaps", clearance: 0 });
    const created: ManifoldSolid[] = [];
    try {
      const { plus, minus } = await halvesOf(shape, plane, tight, created);
      const together = plus.intersect(minus);
      created.push(together);
      expect(together.volume()).toBeLessThan(1e-3);
    } finally {
      dispose(created);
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
      const together = plus.intersect(minus);
      created.push(together);
      expect(together.volume()).toBeLessThan(1e-4);
    } finally {
      dispose(created);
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
      expect(together.volume()).toBeLessThan(1e-4);
    } finally {
      dispose(created);
    }
  });

  it("are made shorter for a face too low for them as set, and left out of one too low for any", async () => {
    // A plate 17 mm thick cut upright: 8 mm fins need about 21 mm, 6 mm ones about 17.
    const low = box(60, 40, 17);
    const plane = { axis: "x" as const, normal: [1, 0, 0] as Vec3, position: 0 };
    const preview = await previewSplitConnectors([low], plane, snaps);
    expect(preview.tally.placed).toBeGreaterThan(0);
    expect(preview.snaps?.snapDepth).toBeLessThan(8);
    const created: ManifoldSolid[] = [];
    try {
      const { minus } = await halvesOf(low, plane, snaps, created);
      expect(minus.boundingBox().max[0]).toBeCloseTo(preview.snaps!.snapDepth, 2);
    } finally {
      dispose(created);
    }
    const thin = box(60, 40, 6);
    const none = await previewSplitConnectors([thin], plane, snaps);
    expect(none.tally).toEqual({ placed: 0, faces: 1, tooSmall: 1, tooThin: 0 });
    const result = await splitShapeByPlane(thin, plane, snaps);
    expect(result.parts).toHaveLength(2);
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
  });
});
