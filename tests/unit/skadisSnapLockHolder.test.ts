import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type Manifold as Body, type ManifoldToplevel } from "manifold-3d";
import type * as THREE from "three";
import {
  createSkadisGeometry,
  MIN_SKADIS_SNAP_HEIGHT,
  MIN_SKADIS_SNAP_PLATE,
  MIN_SKADIS_SNAP_WIDTH,
  SKADIS_PITCH,
  SKADIS_SLOT_HEIGHT,
  SKADIS_SLOT_WIDTH,
  skadisCupPlateWidth,
  skadisDepthForHolder,
  skadisDividerPlan,
  skadisHasSnapLock,
  skadisLayout,
  skadisNotches,
  skadisSnapLockPlan,
  type SkadisGeometryOptions,
} from "@/lib/skadisGeometry";
import { rememberManifoldRuntime, setManifoldLoader } from "@/lib/manifoldHandle";
import { mcpSkadisSnapLockPatch, mcpSkadisUpdatePatch } from "@/lib/mcpShapeSettings";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// The snap lock on the Nordic Box and the Nordic Cup (Discussion #2921): the hook's tongue in their back.
let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const BOARD = 5;
const LIP_DROP = 6;
const HAIR = 0.02;
type Options = Partial<SkadisGeometryOptions> & { holder?: number };
const part = (skadisPart: "bin" | "cup", { holder = 50, ...options }: Options = {}): SkadisGeometryOptions =>
  ({ width: 60, height: 50, depth: skadisDepthForHolder(holder, options.skadisClearance), skadisClearance: 0.2, skadisFillet: 1, skadisPart, skadisSnapLock: true, ...options }) as SkadisGeometryOptions;

function solid(geometry: THREE.BufferGeometry): Body {
  const p = geometry.getAttribute("position").array as Float32Array;
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(p), triVerts: Uint32Array.from({ length: p.length / 3 }, (_, i) => i) });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

/** The part as it hangs: its back at z = 0 and the lower end of the top slot at y = 0. */
function hung(options: SkadisGeometryOptions) {
  const lock = skadisSnapLockPlan(options)!;
  const bottom = skadisLayout(options.width, options.height, options.skadisClearance, true).tabBottom - lock.seat;
  return { lock, bottom, body: solid(createSkadisGeometry(options)).translate([0, -bottom, -lock.plateBack]) };
}

/** A piece of board, its front at z = 0, with slots 5 x 15 mm over the part's columns. */
function board(columns: number[]) {
  const { CrossSection, Manifold } = runtime;
  const straight = (SKADIS_SLOT_HEIGHT - SKADIS_SLOT_WIDTH) / 2;
  const end = CrossSection.circle(SKADIS_SLOT_WIDTH / 2, 128);
  const slot = CrossSection.hull([end.translate([0, straight]), end.translate([0, -straight])]).translate([0, SKADIS_SLOT_HEIGHT / 2]);
  const grid = [-3, -2, -1, 0, 1].flatMap((row) => columns.map((x) => slot.translate([x, row * SKADIS_PITCH])));
  return Manifold.extrude(CrossSection.square([500, 500], true).subtract(CrossSection.union(grid)), BOARD).translate([0, 0, -BOARD]);
}

const cases: Array<["bin" | "cup", Options]> = [
  ["bin", {}],
  ["bin", { width: MIN_SKADIS_SNAP_WIDTH, height: MIN_SKADIS_SNAP_HEIGHT, holder: 12, skadisCornerRadius: 0 }],
  ["bin", { width: 51, height: 30, skadisWall: 0.8 }],
  ["bin", { width: 90, height: 95, skadisHookEveryRow: true, skadisWall: 6 }],
  ["bin", { skadisWall: 4, skadisDividersX: 2, skadisDividersZ: 1 }],
  ["bin", { width: 80, skadisLabel: true, skadisNotchLeft: true, skadisNotchRight: true }],
  ["bin", { skadisRound: 1, skadisClearance: 0.5 }],
  // Hooks placed by hand: a tongue only over the hook in the top row.
  ["bin", { width: 100, height: 95, skadisHookMarks: "H-/PH" }],
  ["cup", { width: 100, holder: 60, height: 95, skadisHookMarks: "-H/PP" }],
  ["cup", { holder: 60, height: 90 }],
  ["cup", { width: 30, holder: 30, height: 40 }],
  ["cup", { width: 12, holder: 12, height: 30, skadisWall: 1 }],
  ["cup", { width: 54, holder: 54, skadisFloor: 0 }],
  ["cup", { width: 100, holder: 30, height: 95, skadisHookEveryRow: true, skadisNotchLeft: true, skadisNotchFront: true }],
];

describe("the snap lock on the Nordic Box and Cup (Discussion #2921)", () => {
  it("is off unless asked for, and only on the parts with the hook's hooks", () => {
    for (const skadisPart of ["bin", "cup"] as const) {
      expect(skadisHasSnapLock({ skadisPart })).toBe(false);
      expect(skadisHasSnapLock({ skadisPart, skadisSnapLock: true })).toBe(true);
      const plain = createSkadisGeometry(part(skadisPart, { skadisSnapLock: undefined }));
      const off = createSkadisGeometry(part(skadisPart, { skadisSnapLock: false }));
      expect(Array.from(off.getAttribute("position").array)).toEqual(Array.from(plain.getAttribute("position").array));
    }
    for (const skadisPart of ["board", "label", "rail", "snapPeg", "joiner"] as const) expect(skadisHasSnapLock({ skadisPart, skadisSnapLock: true })).toBe(false);
  });

  it("is one closed body in the shape's own box, with every setting", () => {
    for (const [kind, options] of cases) {
      const shape = part(kind, options);
      const body = solid(createSkadisGeometry(shape));
      const label = `${kind} ${JSON.stringify(options)}`;
      expect(body.status(), label).toBe("NoError");
      expect(body.decompose().length, label).toBe(1);
      const box = body.boundingBox();
      expect(box.max[0] - box.min[0], label).toBeCloseTo(shape.width, 2);
      expect(box.min[1], label).toBeCloseTo(0, 3);
      expect(box.max[1], label).toBeCloseTo(shape.height, 3);
      expect(box.max[2] - box.min[2], label).toBeCloseTo(shape.depth!, 2);
    }
  });

  it("hangs in the slots, holds when it is lifted, and goes in once the tongue is bent", () => {
    for (const [kind, options] of cases) {
      const shape = part(kind, options);
      const gap = shape.skadisClearance!;
      const { lock, bottom, body } = hung(shape);
      const columns = lock.tongues.map((tongue) => tongue.x);
      const wall = board(skadisLayout(shape.width, shape.height, gap, true).columns);
      const label = `${kind} ${JSON.stringify(options)}`;
      for (const off of [0.001, gap, 2 * gap - HAIR]) expect(body.translate([0, 0.001, off]).intersect(wall).volume(), `${label} off ${off}`).toBeLessThan(1e-3);
      for (const lift of [1, 3, LIP_DROP]) expect(body.translate([0, lift, 2 * gap - HAIR]).intersect(wall).volume() / columns.length, `${label} lift ${lift}`).toBeGreaterThan(0.5);
      const boxes = columns.map((x) => runtime.Manifold.cube([6, lock.height - lock.split, 10]).translate([x - 3, lock.split - bottom, -10]));
      const free = body.subtract(runtime.Manifold.union(boxes));
      const raised = LIP_DROP + 0.01;
      for (let off = 2 * gap - HAIR; off <= 12; off += 3) expect(free.translate([0, raised, off]).intersect(wall).volume(), `${label} in ${off}`).toBeLessThan(0.01);
      for (let lift = raised; lift >= 0; lift -= 1.5) expect(free.translate([0, Math.max(lift, 0.001), 2 * gap - HAIR]).intersect(wall).volume(), `${label} down ${lift}`).toBeLessThan(0.01);
    }
  });

  it("cuts every tongue free down to its root and keeps the back closed towards the inside", () => {
    for (const [kind, options] of cases) {
      const shape = part(kind, options);
      const { lock, bottom, body } = hung(shape);
      const label = `${kind} ${JSON.stringify(options)}`;
      const above = body.splitByPlane([0, 1, 0], lock.root - bottom + 1)[0].decompose();
      const tongues = above.filter((piece) => piece.boundingBox().max[2] < lock.tongueFront - lock.plateBack + 0.01);
      expect(tongues.length, label).toBe(lock.tongues.length);
      for (const tongue of tongues) expect(tongue.boundingBox().min[2], label).toBeCloseTo(-lock.catchReach, 3);
      for (const { x } of lock.tongues) {
        const skin = runtime.Manifold.cube([10, shape.height, 1]).translate([x - 5, -bottom, MIN_SKADIS_SNAP_PLATE - 1.05]);
        expect(body.intersect(skin).volume(), label).toBeCloseTo(skin.volume(), 1);
      }
    }
  });

  it("thickens only the back: the size outside stays, and what stands inside follows", () => {
    const shape = part("bin", { width: 60, holder: 50, skadisWall: 2, skadisDividersX: 1, skadisNotchLeft: true });
    const plain = { ...shape, skadisSnapLock: undefined };
    expect(skadisDividerPlan(shape)!.z0 - skadisDividerPlan(plain)!.z0).toBeCloseTo(2, 9);
    expect(skadisDividerPlan(shape)!.z1).toBeCloseTo(skadisDividerPlan(plain)!.z1, 9);
    expect(skadisDividerPlan(shape)!.x0).toBeCloseTo(skadisDividerPlan(plain)!.x0, 9);
    expect(skadisNotches(shape)[0].centre - skadisNotches(plain)[0].centre).toBeCloseTo(1, 9);
    // A wall that is thick enough already stays as it is.
    expect(skadisDividerPlan({ ...shape, skadisWall: 5 })!.z0).toBeCloseTo(skadisDividerPlan({ ...plain, skadisWall: 5 })!.z0, 9);
    // A loose insert stays a body of its own.
    expect(solid(createSkadisGeometry({ ...shape, skadisDividerInsert: true })).decompose()).toHaveLength(2);
  });

  it("keeps the cuts beside a cup's tongues out of its round wall", () => {
    // Without a rim the outer cut would run past the back and notch the cup.
    for (const width of [12, 18, 25, 40, 50, 51, 58, 60, 100]) {
      const half = skadisCupPlateWidth(width, 0.2, true) / 2;
      const shape = part("cup", { width, holder: Math.max(12, width) });
      for (const { x, left, right } of skadisSnapLockPlan(shape)!.tongues) {
        if (half < width / 2 - 1e-9) expect(Math.max(x + right.cut, left.cut - x), `${width}`).toBeLessThanOrEqual(half);
      }
    }
    expect(skadisCupPlateWidth(60, 0.2)).toBeCloseTo(49.6, 6);
  });

  it("draws the plain cup as before while the kernel loads", () => {
    // Asked for, but never there: the plain body is what is drawn.
    setManifoldLoader(() => new Promise(() => {}));
    rememberManifoldRuntime(null as never);
    try {
      const across = (options: Options) => {
        const shape = part("cup", options);
        const plateBack = shape.depth! / 2 - 50;
        const z = createSkadisGeometry(shape).getAttribute("position").array.filter((_, i) => i % 3 === 2);
        return [...new Set(Array.from(z, (value) => Math.round((value - plateBack) * 1000) / 1000))];
      };
      expect(across({ skadisSnapLock: undefined })).toContain(2);
      expect(across({ skadisSnapLock: undefined })).not.toContain(3);
      expect(across({})).toContain(MIN_SKADIS_SNAP_PLATE);
    } finally {
      rememberManifoldRuntime(runtime);
    }
  });

  const make = (id: string, customization: Record<string, unknown> = {}) =>
    ({ ...makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.id === id)!, { x: 0, z: 0 }, customization), id: "part", elevation: 0 }) as WorkplaneShape;

  it("starts, stays and is raised to the size the tongue needs", () => {
    for (const id of ["skadisBin", "skadisCup"]) {
      expect(make(id).skadisSnapLock).toBeUndefined();
      const made = make(id, { skadisSnapLock: true, width: 7, height: 14 });
      expect([made.skadisSnapLock, made.width, made.height]).toEqual([true, MIN_SKADIS_SNAP_WIDTH, MIN_SKADIS_SNAP_HEIGHT]);
      const small = canonicalizeShape({ ...make(id), width: 7, height: 14, skadisSnapLock: true });
      expect([small.width, small.height]).toEqual([MIN_SKADIS_SNAP_WIDTH, MIN_SKADIS_SNAP_HEIGHT]);
      const plain = canonicalizeShape({ ...make(id), width: 7, height: 14 });
      expect([plain.width, plain.height]).toEqual([7, 14]);
      // At its usual size the switch leaves the outside alone.
      const usual = canonicalizeShape({ ...make(id), skadisSnapLock: true });
      expect([usual.width, usual.height, usual.depth]).toEqual([make(id).width, make(id).height, make(id).depth]);
    }
  });

  it("is switched over MCP, kept from hook to box and cup, and cleared on other parts", () => {
    const bin = { ...make("skadisBin"), height: 20 };
    const patch = { skadisSnapLock: true };
    expect(mcpSkadisUpdatePatch(bin, patch, patch)).toStrictEqual({});
    expect(mcpSkadisSnapLockPatch(bin, patch)).toMatchObject({ height: MIN_SKADIS_SNAP_HEIGHT });
    const locked = { ...bin, skadisSnapLock: true };
    expect(mcpSkadisUpdatePatch(locked, { skadisSnapLock: false }, { skadisSnapLock: false })).toStrictEqual({ skadisSnapLock: undefined });
    expect("skadisSnapLock" in mcpSkadisUpdatePatch(locked, { skadisPart: "cup" }, { skadisPart: "cup" })).toBe(false);
    const board = mcpSkadisUpdatePatch(locked, { skadisPart: "board" }, { skadisPart: "board" });
    expect("skadisSnapLock" in board && board.skadisSnapLock).toBeUndefined();
  });

  it("is saved with the design", async () => {
    const shape = canonicalizeShape(make("skadisCup", { skadisSnapLock: true }));
    const back = await importLylProject(await exportLylProject({ projectId: "p", projectName: "cup", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes: [shape], history: [editorHistoryEntry([shape], [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 }));
    expect(back.shapes[0]).toMatchObject({ skadisPart: "cup", skadisSnapLock: true });
  });
});
