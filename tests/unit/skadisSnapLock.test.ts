import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type Manifold as Body, type ManifoldToplevel } from "manifold-3d";
import type * as THREE from "three";
import {
  createSkadisGeometry,
  DEFAULT_SKADIS_PLATE,
  MIN_SKADIS_HEIGHT,
  MIN_SKADIS_SNAP_HEIGHT,
  MIN_SKADIS_SNAP_PLATE,
  MIN_SKADIS_SNAP_WIDTH,
  MIN_SKADIS_WIDTH,
  SKADIS_HOOK_STYLES,
  SKADIS_PITCH,
  SKADIS_SLOT_HEIGHT,
  SKADIS_SLOT_WIDTH,
  skadisArmReach,
  skadisCadHook,
  skadisDepthForPlate,
  skadisHasSnapLock,
  skadisHookDepth,
  skadisLayout,
  skadisNeedsKernel,
  skadisPlateThickness,
  skadisSnapLockPlan,
  type SkadisSnapLockPlan,
  type SkadisGeometryOptions,
} from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { builtDraft } from "@/components/workplane/viewportResize";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { mcpSkadisUpdatePatch } from "@/lib/mcpShapeSettings";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

// The hook's snap lock (Discussion #2921): a tongue in the plate whose catch clicks into the slot over the tab.
let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const BOARD = 5;
const LIP_DROP = 6;
/** How much nearer than its measure the lip comes to the board: the overlap that joins it to the tab, and a hair. */
const HAIR = 0.02;
type Options = Partial<SkadisGeometryOptions> & { plate?: number };
const hook = ({ plate = DEFAULT_SKADIS_PLATE, ...options }: Options = {}): SkadisGeometryOptions => {
  const reach = skadisArmReach({ skadisHookStyle: options.skadisHookStyle, skadisArm: options.skadisArm });
  return { width: 30, height: 30, depth: skadisDepthForPlate(plate, options.skadisClearance, reach, true), skadisClearance: 0.2, skadisFillet: 1, skadisSnapLock: true, ...options } as SkadisGeometryOptions;
};

function solid(geometry: THREE.BufferGeometry): Body {
  const p = geometry.getAttribute("position").array as Float32Array;
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(p), triVerts: Uint32Array.from({ length: p.length / 3 }, (_, i) => i) });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

/** The hook as it hangs: its plate's back at z = 0 and the lower end of the top slot at y = 0. */
function hung(options: SkadisGeometryOptions) {
  const lock = skadisSnapLockPlan(options)!;
  const bottom = skadisLayout(options.width, options.height, options.skadisClearance, true).tabBottom - lock.seat;
  return { lock, bottom, body: solid(createSkadisGeometry(options)).translate([0, -bottom, -lock.plateBack]) };
}

/** A piece of board, its front at z = 0, with the slots 5 x 15 mm over the hook's columns, and one row above and two below. */
function board(columns: number[]) {
  const { CrossSection, Manifold } = runtime;
  const straight = (SKADIS_SLOT_HEIGHT - SKADIS_SLOT_WIDTH) / 2;
  const end = CrossSection.circle(SKADIS_SLOT_WIDTH / 2, 128);
  const slot = CrossSection.hull([end.translate([0, straight]), end.translate([0, -straight])]).translate([0, SKADIS_SLOT_HEIGHT / 2]);
  const grid = [-2, -1, 0, 1].flatMap((row) => columns.map((x) => slot.translate([x, row * SKADIS_PITCH])));
  return Manifold.extrude(CrossSection.square([400, 400], true).subtract(CrossSection.union(grid)), BOARD).translate([0, 0, -BOARD]);
}

/** The hook with its tongues bent out of the way: without the catches behind the plate. */
function withoutCatches({ lock, bottom, body }: ReturnType<typeof hung>) {
  const boxes = lock.tongues.map(({ x }) => runtime.Manifold.cube([6, lock.height - lock.split, 10]).translate([x - 3, lock.split - bottom, -10]));
  return body.subtract(runtime.Manifold.union(boxes));
}

/**
 * The tongue as a beam held at its root and pushed at the catch by `bend` mm: the force per mm at 2000 N/mm² for legs
 * `legs` mm wide in all, and the greatest strain along it, which their width does not change.
 */
function tongueBeam(lock: SkadisSnapLockPlan, bend: number, tongue = lock.tongues[0]) {
  const legs = tongue.left.leg + tongue.right.leg - 2 * tongue.inner;
  const length = lock.catchBottom + 0.8 - lock.root;
  const steps = 1000;
  const thickness = (up: number) => lock.tongueFront - lock.plateBack + (lock.rootFront - lock.tongueFront) * Math.max(0, 1 - up / (lock.catchBottom - lock.root));
  let give = 0;
  let strain = 0;
  for (let step = 0; step < steps; step += 1) {
    const arm = ((step + 0.5) / steps) * length;
    const thick = thickness(length - arm);
    give += ((12 * arm * arm) / (legs * thick ** 3)) * (length / steps);
    strain = Math.max(strain, (6 * arm) / (legs * thick ** 2));
  }
  return { stiffness: 2000 / give, strain: (strain * bend) / give };
}

const settings: Options[] = [
  {}, { width: MIN_SKADIS_SNAP_WIDTH, height: MIN_SKADIS_SNAP_HEIGHT }, { width: 51, height: 30 }, { width: 80, height: 90 }, { width: 130, height: 60, plate: 10 },
  { width: 16 }, { width: 20, skadisFillet: 0 }, { skadisRound: 1 }, { skadisClearance: 0 }, { skadisClearance: 0.5 }, { skadisClearance: 1 },
];

describe("the Nordic Hook's snap lock (Discussion #2921)", () => {
  it("is off unless asked for, and only parts with its hooks have it", () => {
    expect(skadisHasSnapLock({})).toBe(false);
    expect(skadisHasSnapLock({ skadisSnapLock: true })).toBe(true);
    expect(skadisHasSnapLock({ skadisSnapLock: true, skadisPart: "board" })).toBe(false);
    expect(skadisSnapLockPlan({ ...hook(), skadisSnapLock: undefined })).toBeNull();
    // A hook without it is the very same body as before, and stays exact.
    const plain = { ...hook(), skadisSnapLock: undefined };
    const off = { ...hook(), skadisSnapLock: false };
    expect(Array.from(createSkadisGeometry(off).getAttribute("position").array)).toEqual(Array.from(createSkadisGeometry(plain).getAttribute("position").array));
    expect(skadisCadHook(off)).not.toBeNull();
    expect(skadisCadHook(hook())?.lock?.tongues.length).toBeGreaterThan(0);
    expect(skadisNeedsKernel("hook", 0, 0.2, "standard", true)).toBe(true);
    expect(skadisNeedsKernel("hook", 0, 0.2, "standard")).toBe(false);
  });

  it("is one closed body in the shape's own box, with every setting", () => {
    for (const options of [...settings, ...SKADIS_HOOK_STYLES.map((skadisHookStyle) => ({ skadisHookStyle })), { skadisHookStyle: "j" as const, skadisArmThickness: 20, height: 60, skadisRound: 1 }]) {
      const shape = hook(options);
      const body = solid(createSkadisGeometry(shape));
      const label = JSON.stringify(options);
      expect(body.status(), label).toBe("NoError");
      expect(body.decompose().length, label).toBe(1);
      const box = body.boundingBox();
      expect(box.max[0] - box.min[0], label).toBeCloseTo(shape.width, 3);
      expect(box.min[1], label).toBeCloseTo(0, 3);
      expect(box.max[1], label).toBeCloseTo(shape.height, 3);
      expect(box.max[2] - box.min[2], label).toBeCloseTo(shape.depth!, 3);
    }
  });

  it("hangs in the slots and cannot be lifted out while the tongue is straight", () => {
    for (const options of settings) {
      const shape = hook(options);
      const gap = shape.skadisClearance!;
      const at = hung(shape);
      const columns = at.lock.tongues.map((tongue) => tongue.x);
      const wall = board(columns);
      const label = JSON.stringify(options);
      // Wherever the plate stands between touching the board and as far off as the lip lets it, it hangs freely.
      for (const off of [0.001, gap, 2 * gap - HAIR].filter((value) => value > 0)) {
        // Without room beside it (0 mm) the tab's sides lie on the slot's, which the test's round ends cut by a hair.
        expect(at.body.translate([0, 0.001, off]).intersect(wall).volume(), `${label} off ${off}`).toBeLessThan(gap === 0 ? 1 : 1e-3);
      }
      // Lifted by 1 mm it already meets the slot's upper end, and at every step until the lip would be free.
      for (const off of [gap, 2 * gap - HAIR]) {
        for (const lift of [1, 3, LIP_DROP]) {
          expect(at.body.translate([0, lift, off]).intersect(wall).volume() / columns.length, `${label} lift ${lift} off ${off}`).toBeGreaterThan(0.5);
        }
      }
    }
  });

  it("goes in and comes out as the plain hook does once the tongue is bent, and has the room to bend", () => {
    for (const options of settings) {
      const shape = hook(options);
      const gap = shape.skadisClearance!;
      const at = hung(shape);
      const wall = board(at.lock.tongues.map((tongue) => tongue.x));
      const free = withoutCatches(at);
      const label = JSON.stringify(options);
      const raised = LIP_DROP + 0.01;
      // Without room beside it (0 mm) the tab is as wide as the slot and does not pass its round ends; nor does the plain hook.
      if (gap === 0) continue;
      const allowed = 0.01;
      for (let off = 2 * gap - HAIR; off <= 12; off += 2) expect(free.translate([0, raised, off]).intersect(wall).volume(), `${label} in ${off}`).toBeLessThan(allowed);
      for (let lift = raised; lift >= 0; lift -= 1) expect(free.translate([0, Math.max(lift, 0.001), 2 * gap - HAIR]).intersect(wall).volume(), `${label} down ${lift}`).toBeLessThan(allowed);
      // With the plate as far off as the lip needs, the catch bends the tongue by its grip; the room takes more than that.
      const { tongueFront, roomFront, catchReach } = at.lock;
      const bend = catchReach - 2 * gap;
      expect(bend, label).toBeGreaterThanOrEqual(1);
      expect(roomFront - tongueFront, label).toBeGreaterThan(bend + 0.3);
      // Held off the board that far, only the catch's sloped faces are in the slot, so a firm lift presses it out.
      const tops = [0.05, 0.6, 1.15].map((depth) => at.body.slice(-(2 * gap + depth)).bounds().max[1]);
      expect(tops[0], label).toBeLessThan(SKADIS_SLOT_HEIGHT);
      expect(tops[0], label).toBeGreaterThan(SKADIS_SLOT_HEIGHT - 0.6);
      expect(tops[0] - tops[1], label).toBeGreaterThan(0.2);
      expect(tops[1] - tops[2], label).toBeGreaterThan(0.2);
      // Bent as far as the room lets it, the strain at the root stays below 1.5 percent.
      expect(tongueBeam(at.lock, roomFront - tongueFront).strain, label).toBeLessThan(0.015);
    }
  });

  it("has a tongue stiff enough to hold, in a plate no thicker than before", () => {
    // 1.2 mm thick from top to root it was too soft in PLA and in PETG: about 1.3 N per mm.
    expect(MIN_SKADIS_SNAP_PLATE).toBeCloseTo(4, 9);
    for (const options of settings) {
      const { lock, bottom, body } = hung(hook(options));
      const label = JSON.stringify(options);
      for (const tongue of lock.tongues) {
        const { stiffness } = tongueBeam(lock, 1, tongue);
        const legs = tongue.left.leg + tongue.right.leg - 2 * tongue.inner;
        // With both legs at their full width it was 5 N per mm, which held in PETG but let go in PLA; it still gives to a fingernail.
        expect(stiffness, label).toBeGreaterThan(legs > 8.3 ? 6 : 4);
        expect(stiffness, label).toBeLessThan(8);
      }
      // Bent by the catch's grip alone, as it clicks in and as a fingernail pulls it out, it stays near 1 percent for PLA.
      expect(tongueBeam(lock, lock.catchReach - 2 * hook(options).skadisClearance!).strain, label).toBeLessThan(0.0105);
      // The body has the legs the plan speaks of: thick at the root, thin at the catch, with room in front all the way.
      for (const { x, inner } of lock.tongues) {
        const leg = (y: number) => {
          const pieces = body.intersect(runtime.Manifold.cube([1, 0.02, 20]).translate([x + inner + 0.6, y - bottom, -1])).decompose();
          return pieces.map((piece) => piece.boundingBox()).sort((a, b) => a.min[2] - b.min[2])[0].max[2];
        };
        const middle = (lock.root + lock.catchBottom) / 2;
        expect(leg(lock.root + 0.3), label).toBeGreaterThan(2.2);
        expect(leg(middle), label).toBeCloseTo(1.75, 1);
        expect(leg(lock.catchBottom + 0.1), label).toBeCloseTo(1.2, 2);
        // As wide as the cuts beside the legs, so the room does not close in the print.
        expect(lock.roomFront - lock.rootFront, label).toBeGreaterThan(0.59);
      }
    }
  });

  it("gives the legs their full width where the plate has room, with a rim beside them from 20 mm on", () => {
    const sides = (width: number) => skadisSnapLockPlan(hook({ width }))!.tongues[0].right;
    const full = sides(30);
    expect(full.leg - 3.1).toBeCloseTo(4.2, 9);
    expect(full.cut - full.leg).toBeCloseTo(0.6, 9);
    expect(sides(20)).toEqual(full);
    // Narrower, the legs reach the plate's edge.
    expect(sides(14).leg).toBeCloseTo(7, 9);
    expect(sides(MIN_SKADIS_SNAP_WIDTH).leg).toBeCloseTo(MIN_SKADIS_SNAP_WIDTH / 2, 9);
  });

  it("bevels the back of the tongue's top edge for a fingernail, and only the tongue's", () => {
    for (const options of settings) {
      const { lock, bottom, body } = hung(hook(options));
      const label = JSON.stringify(options);
      const top = lock.height - bottom;
      for (const { x, left } of lock.tongues) {
        const behind = (down: number) => body.intersect(runtime.Manifold.cube([1, 0.02, 1.2]).translate([x - 0.5, top - down, 0])).boundingBox().min[2];
        expect(behind(0.03), label).toBeCloseTo(0.7, 1);
        expect(behind(0.9), label).toBeCloseTo(0.35, 1);
        expect(behind(1.9), label).toBeCloseTo(0, 3);
        // The plate beside the cuts keeps its edge.
        if (left.cut - left.leg > 0.9 || x - left.cut - 1 < -hook(options).width / 2) continue;
        const beside = runtime.Manifold.cube([0.5, 1, 0.5]).translate([x - left.cut - 0.6, top - 1.5, 0.01]);
        expect(body.intersect(beside).volume(), label).toBeCloseTo(beside.volume(), 3);
      }
    }
  });

  it("cuts every tongue free down to its root, and leaves the tab on the plate", () => {
    for (const options of [...settings, { skadisHookStyle: "shelf" as const, skadisTip: 0 }, { skadisHookStyle: "fork" as const }]) {
      const shape = hook(options);
      const { lock, bottom, body } = hung(shape);
      const label = JSON.stringify(options);
      const above = body.splitByPlane([0, 1, 0], lock.root - bottom + 1)[0].decompose();
      // Each tongue is a piece of its own: two legs joined by the catch's bridge.
      const tongues = above.filter((piece) => piece.boundingBox().max[2] < lock.rootFront - lock.plateBack + 0.01);
      expect(tongues.length, label).toBe(lock.tongues.length);
      for (const tongue of tongues) {
        const box = tongue.boundingBox();
        expect(box.max[1], label).toBeCloseTo(shape.height - bottom, 3);
        expect(box.max[0] - box.min[0], label).toBeGreaterThan(10.9);
        expect(box.min[2], label).toBeCloseTo(-lock.catchReach, 3);
      }
      // The rest, tabs and lips among it, is one piece.
      expect(above.length, label).toBe(lock.tongues.length + 1);
    }
  });

  it("keeps the plate's front closed, for what stands on it", () => {
    for (const options of settings) {
      const shape = hook(options);
      const { lock, bottom, body } = hung(shape);
      const front = shape.depth! / 2 - lock.plateBack;
      const face = runtime.Manifold.cube([shape.width, shape.height, 0.9]).translate([-shape.width / 2, -bottom, front - 0.9]);
      expect(body.intersect(face).volume(), JSON.stringify(options)).toBeCloseTo(face.volume(), 1);
    }
  });

  it("puts a hook only where its tongue has room, lower on the plate", () => {
    expect(skadisLayout(30, 30, 0.2, true).tabTop).toBe(19);
    expect(skadisLayout(30, 30, 0.2).tabTop).toBe(28);
    expect(skadisLayout(50.9, 30, 0.2, true).columns).toEqual([0]);
    expect(skadisLayout(51, 30, 0.2, true).columns).toEqual([-20, 20]);
    expect(skadisLayout(80, 90, 0.2, true).pegRows).toHaveLength(1);
  });

  it("never makes the box smaller than the tongue needs, whatever sets it", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "skadis")!;
    const base = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "hook" } as WorkplaneShape;
    expect(base.skadisSnapLock).toBeUndefined();
    const small = canonicalizeShape({ ...base, width: 6, height: 14, depth: skadisDepthForPlate(1, 0.2), skadisSnapLock: true });
    expect([small.width, small.height]).toEqual([MIN_SKADIS_SNAP_WIDTH, MIN_SKADIS_SNAP_HEIGHT]);
    expect(skadisPlateThickness(small.depth!, 0.2)).toBeCloseTo(MIN_SKADIS_SNAP_PLATE, 6);
    // The plain hook is left as it was, and a large one with the lock too.
    const plain = canonicalizeShape({ ...base, width: 6, height: 14, depth: skadisDepthForPlate(1, 0.2) });
    expect([plain.width, plain.height, plain.depth]).toEqual([6, 14, skadisDepthForPlate(1, 0.2)]);
    expect(plain.width).toBeGreaterThanOrEqual(MIN_SKADIS_WIDTH);
    expect(plain.height).toBeGreaterThanOrEqual(MIN_SKADIS_HEIGHT);
    const large = canonicalizeShape({ ...base, width: 80, height: 50, skadisSnapLock: true });
    expect([large.width, large.height, large.depth]).toEqual([80, 50, base.depth]);
    // A size handle stops there as well.
    expect(builtDraft(large, { height: 10 }).height).toBe(MIN_SKADIS_SNAP_HEIGHT);
    // The hook's depth counts the arm of a style, too.
    const arm = canonicalizeShape({ ...base, skadisSnapLock: true, skadisHookStyle: "j", skadisArm: 40, depth: 20 });
    expect(arm.depth).toBeCloseTo(MIN_SKADIS_SNAP_PLATE + skadisHookDepth(0.2) + 40, 6);
  });

  it("is kept in saved designs, defaults and copies, and refuses nonsense", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "skadis")!;
    const shape = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisSnapLock: true }), id: "hook" } as WorkplaneShape);
    expect(shape.skadisSnapLock).toBe(true);
    const board = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
    expect(makeShapeFromAsset(board, { x: 0, z: 0 }, { skadisSnapLock: true }).skadisSnapLock).toBeUndefined();
    const reopened = async (skadisSnapLock: unknown) => {
      const shapes = [{ ...shape, skadisSnapLock } as WorkplaneShape];
      return importLylProject(await exportLylProject({ projectId: "p", projectName: "hook", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 }));
    };
    expect((await reopened(true)).shapes[0].skadisSnapLock).toBe(true);
    expect((await reopened(undefined)).shapes[0].skadisSnapLock).toBeUndefined();
    await expect(reopened("yes")).rejects.toThrow(/skadisSnapLock must be true or false/);
    expect(normalizeShapeCustomizations({ skadis: { skadisSnapLock: true } }).skadis?.skadisSnapLock).toBe(true);
    expect(normalizeShapeCustomizations({ skadis: { skadisSnapLock: "yes" } as never }).skadis?.skadisSnapLock).toBeUndefined();
    expect(shapeDefaultsFromShape(shape)?.skadisSnapLock).toBe(true);
    expect(shapeDefaultsFromShape({ ...shape, skadisSnapLock: undefined })?.skadisSnapLock).toBeUndefined();
  });

  it("is switched on and off over MCP, not on a part without hooks", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "skadis")!;
    const target = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "hook", skadisSnapLock: true } as WorkplaneShape;
    expect(mcpSkadisUpdatePatch(target, { skadisSnapLock: false }, { skadisSnapLock: false })).toStrictEqual({ skadisSnapLock: undefined });
    expect(mcpSkadisUpdatePatch(target, { skadisSnapLock: true }, { skadisSnapLock: true })).toStrictEqual({});
    const board = { ...target, skadisPart: "board", skadisSnapLock: undefined } as WorkplaneShape;
    expect(mcpSkadisUpdatePatch(board, { skadisSnapLock: true }, { skadisSnapLock: true })).toMatchObject({ skadisSnapLock: undefined });
    expect("skadisSnapLock" in mcpSkadisUpdatePatch(board, { skadisSnapLock: true }, { skadisSnapLock: true })).toBe(true);
  });
});
