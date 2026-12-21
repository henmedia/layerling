// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { edgeTreatmentAppliedFrame, restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { shapeHasNarrow, shapeHasSideDrop, shapeHasSlope } from "@/lib/slopeAlong";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { shapeUnderSurfaceTexture } from "@/lib/surfaceTextureShape";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { EdgeTreatmentHistoryEntry, WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function makeShape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "s1",
    name: "Body",
    kind,
    color: "#f2b632",
    x: 0,
    z: 0,
    elevation: 0,
    size: 50,
    width: 50,
    depth: 40,
    height: 30,
    rotation: 0,
    ...extra,
  });
}

function makeTextured(
  under: WorkplaneShape,
  options: {
    bakedWidth?: number;
    bakedDepth?: number;
    bakedHeight?: number;
    withAppliedFrame?: boolean;
    overrides?: Partial<WorkplaneShape>;
  } = {},
): WorkplaneShape {
  const bakedWidth = options.bakedWidth ?? under.width;
  const bakedDepth = options.bakedDepth ?? under.depth;
  const bakedHeight = options.bakedHeight ?? under.height;
  const baked = canonicalizeShape({
    ...under,
    slopeEnd: undefined,
    slopeSide: undefined,
    slopeCurve: undefined,
    slopeFrom: undefined,
    sideDrop: undefined,
    sideCurve: undefined,
    narrowEnd: undefined,
    narrowSide: undefined,
    narrowCurve: undefined,
    narrowStart: undefined,
    narrowBoth: undefined,
    formulas: undefined,
    kind: "mesh",
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    width: bakedWidth,
    depth: bakedDepth,
    height: bakedHeight,
    size: Math.max(bakedWidth, bakedDepth),
    importedMesh: {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      baseWidth: bakedWidth,
      baseDepth: bakedDepth,
      baseHeight: bakedHeight,
      triangleCount: 1,
      sourceFormat: "stl",
    },
    surfaceTexture: normalizeSurfaceTexture({ pattern: "grooves" }),
  });
  const entry: EdgeTreatmentHistoryEntry = {
    id: "t1",
    createdAt: 1,
    feature: { kind: "surfaceTexture", amount: 0.4, edgeCount: 0 },
    before: under,
    ...(options.withAppliedFrame === false ? {} : { appliedFrame: edgeTreatmentAppliedFrame(baked) }),
  };
  return canonicalizeShape({
    ...baked,
    edgeTreatmentHistory: [entry],
    ...options.overrides,
  });
}

function mountInspector(shape: WorkplaneShape) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: () => {},
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
    }));
  });
  return container;
}

function openCard(panel: HTMLElement, id: string) {
  const header = panel.querySelector<HTMLButtonElement>(`[aria-controls="${id}-s1"]`);
  if (header && header.getAttribute("aria-expanded") !== "true") act(() => header.click());
  return panel.querySelector<HTMLElement>(`#${id}-s1`);
}

describe("Audit gp27-02: restoreShapeBeforeEdgeTreatment scales slope, sideDrop, and narrowEnd on resize", () => {
  it("scales slopeEnd by stretch.height when shrinking height below slopeEnd and keeps the greyed Slope card visible", () => {
    const under = makeShape("ellipse", { height: 30, slopeEnd: 18, slopeCurve: 0.5 });
    const shrunk = makeTextured(under, { overrides: { height: 12 } });

    const restored = shapeUnderSurfaceTexture(shrunk)!;
    expect(restored.height).toBeCloseTo(12, 6);
    expect(restored.slopeEnd).toBeCloseTo(7.2, 6);
    expect(shapeHasSlope(restored)).toBe(true);

    const panel = mountInspector(shrunk);
    const list = openCard(panel, "slope");
    expect(list).not.toBeNull();
    const inputs = [...list!.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")];
    expect(inputs.every((input) => input.disabled)).toBe(true);
    expect(inputs.some((input) => input.value === "7.2")).toBe(true);
  });

  it("does not create a phantom slope when stretching a flat body whose slopeEnd equals before.height", () => {
    const flat = makeShape("ellipse", { height: 30, slopeEnd: 30, slopeSide: "front" });
    const stretched = makeTextured(flat, { overrides: { height: 60 } });

    const restored = shapeUnderSurfaceTexture(stretched)!;
    expect(restored.height).toBeCloseTo(60, 6);
    expect(restored.slopeEnd).toBeCloseTo(60, 6);
    expect(shapeHasSlope(restored)).toBe(false);

    const panel = mountInspector(stretched);
    expect(panel.querySelector('[aria-controls="slope-s1"]')).toBeNull();
  });

  it("scales sideDrop by stretch.height when resized, keeping 0 flat", () => {
    const dropped = makeShape("box", { height: 30, sideDrop: 6 });
    const shrunk = shapeUnderSurfaceTexture(makeTextured(dropped, { overrides: { height: 15 } }))!;
    expect(shrunk.height).toBeCloseTo(15, 6);
    expect(shrunk.sideDrop).toBeCloseTo(3, 6);
    expect(shapeHasSideDrop(shrunk)).toBe(true);

    const tall = shapeUnderSurfaceTexture(makeTextured(dropped, { overrides: { height: 60 } }))!;
    expect(tall.height).toBeCloseTo(60, 6);
    expect(tall.sideDrop).toBeCloseTo(12, 6);
    expect(shapeHasSideDrop(tall)).toBe(true);

    const zeroDrop = makeShape("box", { height: 30, sideDrop: 0 });
    const zeroTall = shapeUnderSurfaceTexture(makeTextured(zeroDrop, { overrides: { height: 60 } }))!;
    expect(zeroTall.sideDrop).toBe(0);
    expect(shapeHasSideDrop(zeroTall)).toBe(false);
  });

  it("scales narrowEnd by stretch.x for front/back/default narrowing and leaves it unchanged on depth-only resize", () => {
    for (const narrowSide of [undefined, "back", "front"] as const) {
      const under = makeShape("box", { width: 50, depth: 40, height: 30, narrowSide, narrowEnd: 20 });
      const narrower = makeTextured(under, { overrides: { width: 15, size: 40 } });
      const restored = shapeUnderSurfaceTexture(narrower)!;
      expect(restored.width).toBeCloseTo(15, 6);
      expect(restored.narrowEnd).toBeCloseTo(6, 6);
      expect(shapeHasNarrow(restored)).toBe(true);

      const deeper = makeTextured(under, { overrides: { depth: 80, size: 80 } });
      const restoredDeep = shapeUnderSurfaceTexture(deeper)!;
      expect(restoredDeep.depth).toBeCloseTo(80, 6);
      expect(restoredDeep.narrowEnd).toBeCloseTo(20, 6);

      const flat = makeShape("box", { width: 50, depth: 40, height: 30, narrowSide, narrowEnd: 50 });
      const wider = makeTextured(flat, { overrides: { width: 100, size: 100 } });
      const restoredFlat = shapeUnderSurfaceTexture(wider)!;
      expect(restoredFlat.narrowEnd).toBeCloseTo(100, 6);
      expect(shapeHasNarrow(restoredFlat)).toBe(false);
    }

    const panel = mountInspector(
      makeTextured(makeShape("box", { width: 50, depth: 40, narrowSide: "back", narrowEnd: 20 }), { overrides: { width: 15, size: 40 } }),
    );
    const list = openCard(panel, "narrow");
    expect(list).not.toBeNull();
    const inputs = [...list!.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")];
    expect(inputs.some((input) => input.value === "6")).toBe(true);
  });

  it("scales narrowEnd by stretch.z for left/right narrowing (including narrowBoth) and leaves it unchanged on width-only resize", () => {
    for (const narrowSide of ["left", "right"] as const) {
      for (const narrowBoth of [undefined, true] as const) {
        const under = makeShape("box", { width: 50, depth: 40, height: 30, narrowSide, narrowEnd: 16, narrowBoth });
        const shallower = makeTextured(under, { overrides: { depth: 10, size: 50 } });
        const restored = shapeUnderSurfaceTexture(shallower)!;
        expect(restored.depth).toBeCloseTo(10, 6);
        expect(restored.narrowEnd).toBeCloseTo(4, 6);
        expect(shapeHasNarrow(restored)).toBe(true);

        const wider = makeTextured(under, { overrides: { width: 100, size: 100 } });
        const restoredWide = shapeUnderSurfaceTexture(wider)!;
        expect(restoredWide.width).toBeCloseTo(100, 6);
        expect(restoredWide.narrowEnd).toBeCloseTo(16, 6);

        const flat = makeShape("box", { width: 50, depth: 40, height: 30, narrowSide, narrowEnd: 40, narrowBoth });
        const deeper = makeTextured(flat, { overrides: { depth: 80, size: 80 } });
        const restoredFlat = shapeUnderSurfaceTexture(deeper)!;
        expect(restoredFlat.narrowEnd).toBeCloseTo(80, 6);
        expect(shapeHasNarrow(restoredFlat)).toBe(false);
      }
    }

    const panel = mountInspector(
      makeTextured(makeShape("box", { width: 50, depth: 40, narrowSide: "left", narrowEnd: 16 }), { overrides: { depth: 10, size: 50 } }),
    );
    const list = openCard(panel, "narrow");
    expect(list).not.toBeNull();
    const inputs = [...list!.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")];
    expect(inputs.some((input) => input.value === "4")).toBe(true);
  });

  it("normalizes narrowSide on lying-along kinds (roundRoof, wedge) and keeps cylinder narrowEnd aligned with its round footprint", () => {
    for (const kind of ["roundRoof", "wedge"] as const) {
      // Stale "left" normalizes to "back" on roundRoof/wedge, so narrowEnd runs across width (stretch.x).
      const under = makeShape(kind, { width: 50, depth: 40, height: 30, narrowSide: "left", narrowEnd: 20 });
      const resized = makeTextured(under, { overrides: { width: 25, depth: 80, size: 80 } });
      const restored = shapeUnderSurfaceTexture(resized)!;
      expect(restored.narrowEnd).toBeCloseTo(10, 6);
    }

    // Cylinder keeps depth === width after canonicalizeShape: narrowEnd must follow width (stretch.x) on left/right too.
    const cyl = makeShape("cylinder", { width: 40, depth: 40, height: 30, narrowSide: "left", narrowEnd: 20 });
    const cylUniform = shapeUnderSurfaceTexture(makeTextured(cyl, { overrides: { width: 60, depth: 60, size: 60 } }))!;
    expect(cylUniform.width).toBeCloseTo(60, 6);
    expect(cylUniform.depth).toBeCloseTo(60, 6);
    expect(cylUniform.narrowEnd).toBeCloseTo(30, 6);

    const cylWidthOnly = shapeUnderSurfaceTexture(makeTextured(cyl, { overrides: { width: 80, depth: 40, size: 80 } }))!;
    expect(cylWidthOnly.width).toBeCloseTo(80, 6);
    expect(cylWidthOnly.depth).toBeCloseTo(80, 6);
    expect(cylWidthOnly.narrowEnd).toBeCloseTo(40, 6);

    const cylDepthOnly = shapeUnderSurfaceTexture(makeTextured(cyl, { overrides: { width: 40, depth: 80, size: 80 } }))!;
    expect(cylDepthOnly.width).toBeCloseTo(40, 6);
    expect(cylDepthOnly.depth).toBeCloseTo(40, 6);
    expect(cylDepthOnly.narrowEnd).toBeCloseTo(20, 6);
    expect(shapeHasNarrow(cylDepthOnly)).toBe(true);

    const flatCyl = makeShape("cylinder", { width: 40, depth: 40, height: 30, narrowSide: "left", narrowEnd: 40 });
    const flatCylWide = shapeUnderSurfaceTexture(makeTextured(flatCyl, { overrides: { width: 80, depth: 40, size: 80 } }))!;
    expect(flatCylWide.narrowEnd).toBeCloseTo(80, 6);
    expect(shapeHasNarrow(flatCylWide)).toBe(false);
  });

  it("maps axes properly when the body was rotated 90 degrees before texturing", () => {
    // Before rotation: width=50, depth=30, height=20. Turned 90 deg about Y, baked mesh stands 30 wide x 50 deep x 20 high.
    const under = makeShape("box", { width: 50, depth: 30, height: 20, rotation: 90, slopeEnd: 10, sideDrop: 4, narrowSide: "back", narrowEnd: 25 });
    const resized = makeTextured(under, {
      bakedWidth: 30,
      bakedDepth: 50,
      bakedHeight: 20,
      // Shrinking baked depth 50 -> 20 shrinks before.width (stretch.x = 0.4); height 20 -> 10 gives stretch.height = 0.5.
      overrides: { width: 30, depth: 20, height: 10, size: 30 },
    });

    const restored = shapeUnderSurfaceTexture(resized)!;
    expect(restored.width).toBeCloseTo(20, 6);
    expect(restored.depth).toBeCloseTo(30, 6);
    expect(restored.height).toBeCloseTo(10, 6);
    expect(restored.slopeEnd).toBeCloseTo(5, 6);
    expect(restored.sideDrop).toBeCloseTo(2, 6);
    expect(restored.narrowEnd).toBeCloseTo(10, 6);
  });

  it("scales slopeEnd/sideDrop on tube/ring without touching stray narrowEnd, and preserves 0-width narrow points", () => {
    const tube = makeShape("tube", { width: 30, depth: 30, height: 40, bevel: 3, slopeEnd: 20, sideDrop: 4, narrowEnd: 12 });
    const resizedTube = makeTextured(tube, { overrides: { width: 60, depth: 60, height: 20, size: 60 } });
    const restoredTube = shapeUnderSurfaceTexture(resizedTube)!;
    expect(restoredTube.slopeEnd).toBeCloseTo(10, 6);
    expect(restoredTube.sideDrop).toBeCloseTo(2, 6);
    expect(restoredTube.narrowEnd).toBe(12);

    const pointed = makeShape("box", { width: 50, depth: 40, height: 30, narrowSide: "back", narrowEnd: 0 });
    const restoredPoint = shapeUnderSurfaceTexture(makeTextured(pointed, { overrides: { width: 100, size: 100 } }))!;
    expect(restoredPoint.narrowEnd).toBe(0);
    expect(shapeHasNarrow(restoredPoint)).toBe(true);
  });

  it("keeps unresized bodies, missing-frame entries, plain bodies, and non-slope kinds identical to main (control cases)", () => {
    const sloped = makeShape("ellipse", { width: 50, depth: 40, height: 30, slopeEnd: 18, sideDrop: 5, narrowSide: "left", narrowEnd: 16 });
    // Unresized (moved + rotated after texturing, same dimensions)
    const moved = makeTextured(sloped, { overrides: { x: 25, z: -10, elevation: 5, rotation: 30 } });
    const restoredMoved = shapeUnderSurfaceTexture(moved)!;
    expect(restoredMoved.slopeEnd).toBe(18);
    expect(restoredMoved.sideDrop).toBe(5);
    expect(restoredMoved.narrowEnd).toBe(16);

    // Missing appliedFrame (legacy history entry)
    const legacy = makeTextured(sloped, { withAppliedFrame: false, overrides: { height: 12 } });
    const restoredLegacy = shapeUnderSurfaceTexture(legacy)!;
    expect(restoredLegacy.height).toBe(30);
    expect(restoredLegacy.slopeEnd).toBe(18);
    expect(restoredLegacy.sideDrop).toBe(5);
    expect(restoredLegacy.narrowEnd).toBe(16);

    // Plain body without slope/sideDrop/narrow fields: resized must not introduce extra keys
    const plain = makeShape("box", { width: 50, depth: 40, height: 30 });
    const resizedPlain = makeTextured(plain, { overrides: { width: 80, depth: 60, height: 15, size: 80 } });
    const restoredPlain = shapeUnderSurfaceTexture(resizedPlain)!;
    expect(restoredPlain.width).toBeCloseTo(80, 6);
    expect(restoredPlain.depth).toBeCloseTo(60, 6);
    expect(restoredPlain.height).toBeCloseTo(15, 6);
    expect("slopeEnd" in restoredPlain).toBe(false);
    expect("sideDrop" in restoredPlain).toBe(false);
    expect("narrowEnd" in restoredPlain).toBe(false);

    // Non-slope kind (sphere) and rounded box with legacy radius > 0
    const sphere = makeShape("sphere", { width: 30, depth: 30, height: 30, slopeEnd: 15, sideDrop: 4, narrowEnd: 10 });
    const resizedSphere = makeTextured(sphere, { overrides: { width: 60, depth: 60, height: 60, size: 60 } });
    const restoredSphere = restoreShapeBeforeEdgeTreatment(resizedSphere, resizedSphere.edgeTreatmentHistory![0]);
    expect(restoredSphere.slopeEnd).toBe(15);
    expect(restoredSphere.sideDrop).toBe(4);
    expect(restoredSphere.narrowEnd).toBe(10);

    const legacyRoundBox = makeShape("box", { width: 30, depth: 30, height: 30, radius: 3, slopeEnd: 15 });
    const resizedRoundBox = makeTextured(legacyRoundBox, { overrides: { height: 60 } });
    const restoredRoundBox = restoreShapeBeforeEdgeTreatment(resizedRoundBox, resizedRoundBox.edgeTreatmentHistory![0]);
    expect(restoredRoundBox.slopeEnd).toBe(15);
  });
});
