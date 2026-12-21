import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type * as THREE from "three";
import {
  createSkadisGeometry,
  DEFAULT_SNAP_PEG_ARM,
  MAX_SKADIS_ARM,
  MAX_SKADIS_ARM_THICKNESS,
  MAX_SKADIS_TIP,
  MIN_SKADIS_ARM,
  MIN_SKADIS_ARM_THICKNESS,
  normalizeSkadisPart,
  SKADIS_PART_START,
  SKADIS_SLOT_HEIGHT,
  SKADIS_SLOT_WIDTH,
  skadisFixedSize,
  skadisPartWithoutHooks,
  SNAP_PEG_NOSE,
  snapPegPlan,
  snapPegSize,
  type SnapPegOptions,
} from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { mcpSkadisUpdatePatch } from "@/lib/mcpShapeSettings";
import { displayShapeName, libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { guideSectionForShape } from "@/lib/guideLinks";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { canonicalizeShape, hasFixedSize } from "@/lib/workplaneShapes";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const settings: SnapPegOptions[] = [3, 5, 5.4, 10].flatMap((skadisBoard) => [0, 0.2, 0.5, 1].map((skadisClearance) => ({ skadisBoard, skadisClearance })));
const peg = (options: SnapPegOptions = {}) => createSkadisGeometry({ ...snapPegSize(options), ...options, skadisPart: "snapPeg" });

/** The drawn body as a Manifold, so a mesh with a hole or a turned face shows, moved to (up the wall, thickness, out of the board). */
function body(geometry: THREE.BufferGeometry, options: SnapPegOptions) {
  const p = geometry.getAttribute("position").array as Float32Array;
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(p), triVerts: Uint32Array.from({ length: p.length / 3 }, (_, i) => i) });
  mesh.merge();
  const plan = snapPegPlan(options);
  return new runtime.Manifold(mesh).translate([(plan.top + plan.bottom) / 2, -plan.slab / 2, (plan.front - plan.back) / 2]);
}

/** A piece of board with one slot, 5 x 15 mm with round ends, its front at z = 0. */
function boardWithSlot(thickness: number) {
  const { CrossSection, Manifold } = runtime;
  const straight = (SKADIS_SLOT_HEIGHT - SKADIS_SLOT_WIDTH) / 2;
  const end = CrossSection.circle(SKADIS_SLOT_WIDTH / 2, 256);
  const slot = CrossSection.hull([end.translate([straight, 0]), end.translate([-straight, 0])]);
  return Manifold.extrude(CrossSection.square([80, 40], true).subtract(slot), thickness).translate([0, 0, -thickness]);
}

describe("the Nordic Snap Peg (Discussion #2921)", () => {
  it("is one closed body in the box its settings give, for every board and room", () => {
    const arms = [
      {},
      { skadisArm: MIN_SKADIS_ARM, skadisArmThickness: MAX_SKADIS_ARM_THICKNESS, skadisTip: 0 },
      { skadisArm: MIN_SKADIS_ARM, skadisArmThickness: MIN_SKADIS_ARM_THICKNESS, skadisTip: MAX_SKADIS_TIP },
      { skadisArm: MAX_SKADIS_ARM, skadisArmThickness: MIN_SKADIS_ARM_THICKNESS, skadisTip: 0.5 },
      { skadisArm: MAX_SKADIS_ARM, skadisArmThickness: MAX_SKADIS_ARM_THICKNESS, skadisTip: MAX_SKADIS_TIP },
    ];
    for (const options of settings.flatMap((setting) => arms.map((arm) => ({ ...setting, ...arm })))) {
      const geometry = peg(options);
      const size = snapPegSize(options);
      const box = geometry.boundingBox!;
      expect(box.max.x - box.min.x).toBeCloseTo(size.width, 3);
      expect(box.min.y).toBeCloseTo(0, 5);
      expect(box.max.y).toBeCloseTo(size.height, 3);
      expect(box.min.z).toBeCloseTo(-size.depth / 2, 3);
      expect(box.max.z).toBeCloseTo(size.depth / 2, 3);
      const solid = body(geometry, options);
      expect(solid.status()).toBe("NoError");
      expect(solid.decompose()).toHaveLength(1);
      expect(solid.volume()).toBeGreaterThan(0);
    }
  });

  it("sits in the slot with only its spring pressed, and its nose holds it behind the board", () => {
    for (const options of settings) {
      const plan = snapPegPlan(options);
      const board = boardWithSlot(plan.board);
      const solid = body(peg(options), options);
      // All it shares with the board is the spring's preload, a sliver at the slot's upper end.
      const seated = solid.translate([0, 0, 1e-3]).intersect(board);
      expect(seated.volume()).toBeLessThan(3);
      expect(seated.trimByPlane([-1, 0, 0], 0).volume()).toBeLessThan(0.05);
      // Pulled straight out by a millimetre more than the room, the nose runs into the board below the slot.
      const pulled = solid.translate([0, 0, plan.gap + 1]).intersect(board);
      expect(pulled.boundingBox().min[0]).toBeLessThan(-plan.half - 1);
      // Even in the middle of the slot's round end the nose reaches past it.
      expect(plan.half + SNAP_PEG_NOSE).toBeGreaterThan(SKADIS_SLOT_HEIGHT / 2 - 0.5);
    }
  });

  it("goes in raised by its nose, everything but the spring passing the slot", () => {
    for (const options of settings) {
      const plan = snapPegPlan(options);
      const board = boardWithSlot(plan.board);
      // The peg without its spring: behind the board's front nothing above the tab's upper face.
      const spring = runtime.Manifold.cube([40, 40, 40]).translate([plan.tabTop + 1e-3, -20, -40]);
      const rigid = body(peg(options), options).subtract(spring);
      for (let out = plan.back + 1; out >= 0; out -= 0.5) {
        expect(rigid.translate([SNAP_PEG_NOSE + 1e-3, 0, out]).intersect(board).volume()).toBeLessThan(0.01);
      }
    }
  });

  it("leaves the spring the room it needs, and bends it no more than plastic takes", () => {
    for (const options of settings) {
      const plan = snapPegPlan(options);
      const travel = plan.springTop - plan.half + SNAP_PEG_NOSE;
      const length = plan.root + plan.touch;
      // A beam held at its root and pushed at the point that touches the slot; past that point it stays straight.
      const bent = (z: number) => {
        const s = (plan.root - z) / length;
        return travel * (s <= 1 ? (s * s * (3 - s)) / 2 : 1 + 1.5 * (s - 1));
      };
      const along = (from: number, to: number, share: number) => from + (to - from) * share;
      for (let share = 0; share <= 1; share += 0.05) {
        const inSlot = -plan.touch * share;
        const top = along(plan.springFront, plan.springTop, share) - bent(inSlot);
        // Pressed in, the peg stands higher by its nose and the spring still passes under the slot's upper end.
        expect(top + SNAP_PEG_NOSE).toBeLessThanOrEqual(plan.half + 1e-6);
        expect(top - 1.5).toBeGreaterThan(plan.tabTop);
        const behind = along(-plan.touch, -plan.back, share);
        const under = along(plan.springTop - 1.5, plan.springEnd - 1, share) - bent(behind);
        expect(under).toBeGreaterThan(along(plan.tabTop, plan.noseTop, share));
      }
      // The end enters the slot by itself.
      expect(plan.springEnd + SNAP_PEG_NOSE).toBeLessThan(plan.half);
      // The strain at the root: 3 t d / 2 l², under the 2.5 % PLA bears for a moment.
      expect((3 * 1.5 * travel) / (2 * length * length)).toBeLessThan(0.025);
    }
  });

  it("starts from its library entry lying flat, and its box follows its settings alone", () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisSnapPeg")!;
    const shape = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "peg" } as WorkplaneShape);
    expect(shape).toMatchObject({ kind: "skadis", skadisPart: "snapPeg", skadisBoard: 5, skadisClearance: 0.2 });
    expect(displayShapeName(shape)).toBe("Nordic Snap Peg");
    const size = snapPegSize({});
    expect(shape.width).toBeCloseTo(size.width, 6);
    expect(shape.height).toBeCloseTo(4.6, 6);
    expect(shape.depth).toBeCloseTo(size.depth, 6);
    const start = SKADIS_PART_START.snapPeg;
    expect([start.width, start.height, start.holder]).toEqual([size.width, size.height, size.depth].map((value) => expect.closeTo(value, 6)));
    expect(hasFixedSize(shape)).toBe(true);
    expect(skadisPartWithoutHooks("snapPeg")).toBe(true);
    expect(normalizeSkadisPart("snapPeg")).toBe("snapPeg");
    // Pulled larger it stays as it is; a longer arm makes it longer by as much.
    expect(canonicalizeShape({ ...shape, width: 90, height: 20, depth: 200 }).depth).toBeCloseTo(size.depth, 6);
    expect(skadisFixedSize({ ...shape, skadisArm: DEFAULT_SNAP_PEG_ARM + 20 })!.depth).toBeCloseTo(size.depth + 20, 6);
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "wallSystem")?.shapes).toContain("skadisSnapPeg");
    expect(guideSectionForShape(shape)).toEqual(guideSectionForShape({ ...shape, skadisPart: undefined }));
  });

  it("takes its settings when it is made and keeps them in a file and over the AI interface", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadis")!;
    const made = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisPart: "snapPeg", skadisArm: 60, skadisArmThickness: 10, skadisTip: 0, skadisBoard: 5.4, skadisClearance: 0.1 }), id: "peg" } as WorkplaneShape);
    const wanted = { skadisPart: "snapPeg", skadisArm: 60, skadisArmThickness: 10, skadisTip: 0, skadisBoard: 5.4, skadisClearance: 0.1 };
    expect(made).toMatchObject(wanted);
    expect(made.depth).toBeCloseTo(snapPegSize(wanted as SnapPegOptions).depth, 6);
    const project = { projectId: "p", projectName: "peg", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, history: [editorHistoryEntry([made], [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 };
    const opened = await importLylProject(await exportLylProject({ ...project, shapes: [made] }));
    expect(opened.shapes[0]).toMatchObject(wanted);
    // An update of the peg clears none of its own settings.
    expect(mcpSkadisUpdatePatch(made, { skadisArm: 40 }, { skadisArm: 40 })).toEqual({});
  });
});
