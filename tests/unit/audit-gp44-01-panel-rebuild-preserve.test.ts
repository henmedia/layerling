import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { flushSketchSolid } from "@/lib/flushSketch";
import { ICON_TAG_LAYERS, iconLayersOf } from "@/lib/iconTag";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { NAME_TAG_LAYERS } from "@/lib/nameTag";
import { shapePivotWorld } from "@/lib/rotationPivot";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { cloneSketchProfile } from "@/lib/sketchSmoothHandles";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { SketchPoint, SketchProfile, SketchSegment, WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

vi.mock("@/lib/editorMeshCore", async (original) => {
  const actual = await original<typeof import("@/lib/editorMeshCore")>();
  return { ...actual, getManifoldRuntime: async () => runtime };
});

vi.mock("@/lib/editorSketchCad", async (original) => {
  const actual = await original<typeof import("@/lib/editorSketchCad")>();
  return {
    ...actual,
    cadShapeFromSketchProfile: vi.fn(async (profile: SketchProfile, height: number) => {
      if (profile.flush?.pocket || profile.back) {
        flushSketchSolid(runtime, profile, height);
      }
      const xs = profile.points.map((p) => p.x);
      const zs = profile.points.map((p) => p.z);
      const grow = profile.stroke?.width ?? 0;
      const width = Math.max(1, (xs.length ? Math.max(...xs) - Math.min(...xs) : 20) + 2 * grow);
      const depth = Math.max(1, (zs.length ? Math.max(...zs) - Math.min(...zs) : 20) + 2 * grow);
      return canonicalizeShape({
        id: "built-sketch",
        name: "Sketch",
        kind: "mesh",
        color: "#d41721",
        x: 0,
        z: 0,
        elevation: 0,
        width,
        depth,
        height,
        size: Math.max(width, depth),
        rotation: 0,
        sketchProfile: cloneSketchProfile(profile),
        sketchOperation: "extrude",
      });
    }),
  };
});

import { energyChainShape, regeneratedEnergyChainShape } from "@/lib/editorEnergyChain";
import { fanShape, regeneratedFanShape } from "@/lib/editorFan";
import { foldingHandleShape, regeneratedFoldingHandleShape } from "@/lib/editorFoldingHandle";
import { frenchCleatShape, regeneratedFrenchCleatShape } from "@/lib/editorFrenchCleat";
import { qrCodeShape, regeneratedQrCodeShape } from "@/lib/editorQrCode";
import { regeneratedSbcBoardShape, sbcBoardShape } from "@/lib/editorSbcBoard";
import { regeneratedStepperMotorShape, stepperMotorShape } from "@/lib/editorStepperMotor";
import {
  iconFreeKeyring,
  iconFreeKeyringPlace,
  iconLayerStack,
  iconTagArea,
  layeredIconShape,
  layeredTextShape,
  nameTagSource,
  textLayerStack,
} from "@/lib/editorTextTags";
import { regeneratedToolInsertShape, toolInsertShape } from "@/lib/editorToolInsert";
import { gridfinityLabelWithText, gridfinitySwapLabelShapes } from "@/lib/gridfinitySwapLabelShapes";

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

function squareProfile(size: number): SketchProfile {
  const half = size / 2;
  const points: SketchPoint[] = [
    { id: "a", x: -half, z: -half },
    { id: "b", x: half, z: -half },
    { id: "c", x: half, z: half },
    { id: "d", x: -half, z: half },
  ];
  const segments: SketchSegment[] = points.map((p, i) => ({
    id: `s${i}`,
    kind: "line",
    startId: p.id,
    endId: points[(i + 1) % points.length].id,
  }));
  return { points, segments };
}

function makeDecorated(base: WorkplaneShape, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    ...base,
    name: "My Custom Part",
    nameTyped: true,
    color: "#cc5522",
    locked: true,
    shapeLocked: true,
    transparent: true,
    mirrorX: true,
    mirrorY: true,
    mirrorZ: true,
    rotation: 30,
    rotationPivot: [0.25, -0.1, 0.3],
    ...extra,
  });
}

function expectWorldPivotClose(before: WorkplaneShape, after: WorkplaneShape) {
  const pBefore = shapePivotWorld(before);
  const pAfter = shapePivotWorld(after);
  expect(pBefore).not.toBeNull();
  expect(pAfter).not.toBeNull();
  expect(pAfter!.x).toBeCloseTo(pBefore!.x, 3);
  expect(pAfter!.y).toBeCloseTo(pBefore!.y, 3);
  expect(pAfter!.z).toBeCloseTo(pBefore!.z, 3);
}

function effectiveMirrors(shape: WorkplaneShape) {
  if (shape.groupedShapes?.length) {
    const child = restoreGroupedChildren(shape)[0];
    return {
      mirrorX: Boolean(child.mirrorX),
      mirrorY: Boolean(child.mirrorY),
      mirrorZ: Boolean(child.mirrorZ),
    };
  }
  return {
    mirrorX: Boolean(shape.mirrorX),
    mirrorY: Boolean(shape.mirrorY),
    mirrorZ: Boolean(shape.mirrorZ),
  };
}

describe("Audit gp44-01: mirrored icon tags keep mirror flags, layer placement, and reuse", () => {
  it.each<[string, Partial<WorkplaneShape>]>([
    ["mirrorX", { mirrorX: true }],
    ["mirrorY", { mirrorY: true }],
    ["mirrorZ", { mirrorZ: true }],
    ["mirrorX + mirrorY + mirrorZ + rotation", { mirrorX: true, mirrorY: true, mirrorZ: true, rotation: 30 }],
  ])("preserves %s across iconLayerStack -> layeredIconShape rebuild with keyring and back fill", async (_label, mirrorPatch) => {
    const area = await iconTagArea(squareProfile(20), 20, 20);
    const keyring = { side: "left" as const, diameter: 4 };
    const back = { text: "HI", size: 4, depth: 0.4, fill: "#123456" };
    const built = await layeredIconShape(
      area,
      ICON_TAG_LAYERS,
      { x: 10, z: -5, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 },
      [],
      "icon-1",
      { locked: false, hidden: false, name: "Badge" },
      keyring,
      null,
      back,
    );
    const mirrored = canonicalizeShape({ ...built, ...mirrorPatch });
    const placedBefore = restoreGroupedChildren(mirrored);
    const stack = iconLayerStack(mirrored)!;
    expect(stack).not.toBeNull();
    expect(Boolean(stack.place.mirrorX)).toBe(Boolean(mirrorPatch.mirrorX));
    expect(Boolean(stack.place.mirrorY)).toBe(Boolean(mirrorPatch.mirrorY));
    expect(Boolean(stack.place.mirrorZ)).toBe(Boolean(mirrorPatch.mirrorZ));

    const rebuilt = await layeredIconShape(
      area,
      stack.layers,
      stack.place,
      stack.ids,
      mirrored.id,
      mirrored,
      stack.keyring,
      stack.flush,
      stack.back,
      placedBefore,
    );
    const placedAfter = restoreGroupedChildren(rebuilt);
    expect(placedAfter).toHaveLength(placedBefore.length);
    for (let i = 0; i < placedBefore.length; i += 1) {
      expect(Boolean(placedAfter[i].mirrorX)).toBe(Boolean(placedBefore[i].mirrorX));
      expect(Boolean(placedAfter[i].mirrorY)).toBe(Boolean(placedBefore[i].mirrorY));
      expect(Boolean(placedAfter[i].mirrorZ)).toBe(Boolean(placedBefore[i].mirrorZ));
      expect(placedAfter[i].x).toBeCloseTo(placedBefore[i].x, 2);
      expect(placedAfter[i].z).toBeCloseTo(placedBefore[i].z, 2);
      expect(placedAfter[i].elevation ?? 0).toBeCloseTo(placedBefore[i].elevation ?? 0, 2);
    }

    // Re-reading the rebuilt bundle gives the same layer stack, order and mirror flags.
    const reread = iconLayersOf(placedAfter)!;
    expect(reread.layers.map((l) => l.height)).toEqual(ICON_TAG_LAYERS.map((l) => l.height));
    expect(Boolean(reread.place.mirrorX)).toBe(Boolean(mirrorPatch.mirrorX));
    expect(Boolean(reread.place.mirrorY)).toBe(Boolean(mirrorPatch.mirrorY));
    expect(Boolean(reread.place.mirrorZ)).toBe(Boolean(mirrorPatch.mirrorZ));
  });

  it("round-trips iconFreeKeyring / iconFreeKeyringPlace on a mirrored rotated icon tag", async () => {
    const area = await iconTagArea(squareProfile(20), 20, 20);
    const place = { x: 12, z: -8, elevation: 0, rotation: 35, rotationX: 0, rotationZ: 0, mirrorX: true, mirrorZ: true };
    const tab = { hole: { x: 28, z: -4 }, direction: { x: -0.8, z: 0.6 }, length: 10, diameter: 4 };
    const free = iconFreeKeyring(area, place, tab)!;
    expect(free).not.toBeNull();
    const back = iconFreeKeyringPlace(area, place, { side: "left", diameter: 4, free })!;
    expect(back).not.toBeNull();
    expect(back.hole.x).toBeCloseTo(tab.hole.x, 3);
    expect(back.hole.z).toBeCloseTo(tab.hole.z, 3);
    expect(back.direction.x).toBeCloseTo(tab.direction.x, 3);
    expect(back.direction.z).toBeCloseTo(tab.direction.z, 3);
  });
});

describe("Audit gp44-01: every rebuild-from-panel path preserves mirrors, pivot, lock, colour, name, and transparency", () => {
  type PanelCase = {
    label: string;
    checkColor: boolean;
    run: () => Promise<{ before: WorkplaneShape; after: WorkplaneShape }>;
  };

  const CASES: PanelCase[] = [
    {
      label: "iconTag (layeredIconShape)",
      checkColor: false,
      run: async () => {
        const area = await iconTagArea(squareProfile(20), 20, 20);
        const built = await layeredIconShape(area, ICON_TAG_LAYERS, { x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 }, [], "icon-t", { locked: false, hidden: false, name: "Icon" });
        const before = makeDecorated(built);
        const stack = iconLayerStack(before)!;
        const resizedArea = await iconTagArea(stack.source, stack.width, 24);
        const after = await layeredIconShape(resizedArea, stack.layers, stack.place, stack.ids, before.id, before, stack.keyring, stack.flush, stack.back, restoreGroupedChildren(before));
        return { before, after };
      },
    },
    {
      label: "nameTag (layeredTextShape)",
      checkColor: false,
      run: async () => {
        const baseText: WorkplaneShape = canonicalizeShape({
          id: "txt-1", name: "Name", kind: "text", color: "#ffffff",
          x: 0, z: 0, elevation: 0, rotation: 0, width: 40, depth: 14, height: 1.2, size: 40, text: "Hi", font: "Sans",
        });
        const built = layeredTextShape(baseText, NAME_TAG_LAYERS, [], "tag-t", { locked: false, hidden: false, name: "Hi" });
        const before = makeDecorated(built);
        const stack = textLayerStack(before)!;
        const after = layeredTextShape(nameTagSource(stack.source, { text: "Hello" }), stack.layers, stack.ids, before.id, before, stack.source.text, stack.keyring, stack.flush, stack.back, stack.keyring2);
        return { before, after };
      },
    },
    {
      label: "gridfinitySwapLabel (gridfinityLabelWithText)",
      checkColor: false,
      run: async () => {
        const binAsset = [...toolbarShapeAssets, ...libraryShapeAssets].find((a) => a.kind === "gridfinity")!;
        const bin = canonicalizeShape({
          ...makeShapeFromAsset(binAsset, 0, 0),
          id: "bin-1",
          gridfinityLabelFront: true,
          gridfinityLabelFrontText: "Bolt",
          gridfinityLabelSwap: true,
        });
        const plate = canonicalizeShape({
          id: "plate-raw", name: "Plate", kind: "box", color: bin.color,
          x: 0, z: 0, elevation: 0, rotation: 0, width: 30, depth: 2, height: 10, size: 30,
        });
        const labels = gridfinitySwapLabelShapes(bin, { minX: -20, maxZ: 20, minY: 0 }, [plate], "Label", () => `lbl-${Math.random().toString(36).slice(2, 6)}`);
        const before = makeDecorated(labels[0]);
        const after = gridfinityLabelWithText(before, bin, [plate], "Nut", () => `lbl2-${Math.random().toString(36).slice(2, 6)}`)!;
        return { before, after };
      },
    },
    {
      label: "foldingHandle (regeneratedFoldingHandleShape)",
      checkColor: true,
      run: async () => {
        const built = foldingHandleShape({ width: 60, height: 30, bar: 8, clearance: 0.4, mount: "base" });
        const before = makeDecorated(built, { multicolor: false });
        const after = regeneratedFoldingHandleShape(before, { width: 70, height: 30, bar: 8, clearance: 0.4, mount: "base" });
        return { before, after };
      },
    },
    {
      label: "frenchCleat (regeneratedFrenchCleatShape)",
      checkColor: true,
      run: async () => {
        const built = await frenchCleatShape({ length: 80, height: 40, thickness: 8, angle: 45, clearance: 0.3, parts: "both", holes: 2, holeDiameter: 4, countersink: true });
        const before = makeDecorated(built, { multicolor: false });
        const after = await regeneratedFrenchCleatShape(before, { length: 90, height: 40, thickness: 8, angle: 45, clearance: 0.3, parts: "both", holes: 2, holeDiameter: 4, countersink: true });
        return { before, after };
      },
    },
    {
      label: "fan (regeneratedFanShape)",
      checkColor: true,
      run: async () => {
        const built = await fanShape({ fan: "40x10", role: "part", clearance: 0.2, reach: 10, screws: true, grill: false });
        const before = makeDecorated(built, { multicolor: false });
        const after = await regeneratedFanShape(before, { fan: "40x10", role: "part", clearance: 0.4, reach: 12, screws: true, grill: false });
        return { before, after };
      },
    },
    {
      label: "sbcBoard (regeneratedSbcBoardShape)",
      checkColor: true,
      run: async () => {
        const built = await sbcBoardShape({ board: "zero2w", role: "part", clearance: 0.3, reach: 10, screws: true, gpio: false, ribbonUp: false, ribbonSide: false, vents: false }, 250_000);
        const before = makeDecorated(built, { multicolor: false });
        const after = await regeneratedSbcBoardShape(before, { board: "zero2w", role: "part", clearance: 0.5, reach: 12, screws: true, gpio: false, ribbonUp: false, ribbonSide: false, vents: false }, 250_000);
        return { before, after };
      },
    },
    {
      label: "stepperMotor (regeneratedStepperMotorShape)",
      checkColor: true,
      run: async () => {
        const built = await stepperMotorShape({ motor: "nema17", role: "part", clearance: 0.2, reach: 10, shaftClearance: 0.5, screws: true, connector: true }, 250_000);
        const before = makeDecorated(built, { multicolor: false });
        const after = await regeneratedStepperMotorShape(before, { motor: "nema17", role: "part", clearance: 0.4, reach: 12, shaftClearance: 0.5, screws: true, connector: true }, 250_000);
        return { before, after };
      },
    },
    {
      label: "energyChain (regeneratedEnergyChainShape)",
      checkColor: true,
      run: async () => {
        const built = await energyChainShape({ size: "10x15", links: 2, ends: "both", pinPlay: 0.2, windows: false });
        const before = makeDecorated(built, { multicolor: false });
        const after = await regeneratedEnergyChainShape(before, { size: "10x15", links: 3, ends: "both", pinPlay: 0.2, windows: false });
        return { before, after };
      },
    },
    {
      label: "qrCode (regeneratedQrCodeShape)",
      checkColor: true,
      run: async () => {
        const built = await qrCodeShape({ text: "https://layerling.com", style: "code", errorCorrection: "M", codeHeight: 1.2, plateThickness: 2, margin: 2, rounded: false }, 40, 250_000);
        const before = makeDecorated(built, { multicolor: false });
        const after = await regeneratedQrCodeShape(before, { text: "https://layerling.com/2", style: "code", errorCorrection: "M", codeHeight: 1.2, plateThickness: 2, margin: 2, rounded: false }, 250_000);
        return { before, after };
      },
    },
    {
      label: "toolInsert (regeneratedToolInsertShape)",
      checkColor: true,
      run: async () => {
        const outline = {
          rings: [{ nodes: [{ x: -10, y: -5 }, { x: 10, y: -5 }, { x: 10, y: 5 }, { x: -10, y: 5 }] }],
          box: { minX: -10, maxX: 10, minY: -5, maxY: 5 },
        };
        const baseSettings = { wall: 4, floor: 2, pocketDepth: 8, clearance: 0.5, bevel: 0, gripRadius: 0, grips: [], labels: [], labelDepth: 0.6, cornerRadius: 2 };
        const built = await toolInsertShape(outline, baseSettings, 250_000);
        const before = makeDecorated(built, { multicolor: false });
        const after = await regeneratedToolInsertShape(before, outline, { ...baseSettings, wall: 5 }, 250_000);
        return { before, after };
      },
    },
  ];

  it.each(CASES)("$label preserves mirrors, pivot, lock, colour, name, and transparency", async ({ checkColor, run }) => {
    const { before, after } = await run();
    expect(after.id).toBe(before.id);
    expect(after.name).toBe("My Custom Part");
    expect(Boolean(after.locked)).toBe(true);
    expect(Boolean(after.shapeLocked)).toBe(true);
    expect(Boolean(after.transparent)).toBe(true);
    if (checkColor) expect(after.color).toBe("#cc5522");
    expect(effectiveMirrors(after)).toEqual(effectiveMirrors(before));
    expectWorldPivotClose(before, after);
    expect(shapeWidth(after)).toBeGreaterThan(0);
    expect(shapeDepth(after)).toBeGreaterThan(0);
  }, 30_000);
});
