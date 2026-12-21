// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import * as surfaceTextureShape from "@/lib/surfaceTextureShape";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  vi.restoreAllMocks();
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

const ellipse = (extra: Partial<WorkplaneShape> = {}): WorkplaneShape =>
  canonicalizeShape({
    id: "e1",
    name: "Ellipse",
    kind: "ellipse",
    color: "#f2b632",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 50,
    depth: 40,
    height: 30,
    rotation: 0,
    ...extra,
  });

const textured = (under: WorkplaneShape, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  ...under,
  slopeEnd: undefined,
  sideDrop: undefined,
  narrowEnd: undefined,
  formulas: undefined,
  kind: "mesh",
  importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], baseWidth: 50, baseDepth: 40, baseHeight: 30, triangleCount: 1, sourceFormat: "stl" },
  surfaceTexture: normalizeSurfaceTexture({ pattern: "grooves" }),
  edgeTreatmentHistory: [{ id: "t1", createdAt: 1, feature: { kind: "surfaceTexture" } as never, before: under }],
  ...extra,
});

function renderInspector(shape: WorkplaneShape, snapOpen = false) {
  if (!container || !root) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  }
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape,
      snap: DEFAULT_SNAP_GRID,
      snapOpen,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: () => {},
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
    }));
  });
  return container;
}

describe("audit gp26-05: textured inspector slope/narrow base lookup (#2918)", () => {
  it("skips shapeUnderSurfaceTexture for a plain textured primitive without slope, sideDrop, or narrow fields", () => {
    const spy = vi.spyOn(surfaceTextureShape, "shapeUnderSurfaceTexture");
    const plainTextured = textured(ellipse());
    renderInspector(plainTextured, false);
    renderInspector(plainTextured, true);
    renderInspector(plainTextured, false);
    expect(spy).toHaveBeenCalledTimes(0);
    expect(container!.querySelector('[aria-controls="slope-e1"]')).toBeNull();
    expect(container!.querySelector('[aria-controls="narrow-e1"]')).toBeNull();
  });

  it("memoizes shapeUnderSurfaceTexture across inspector re-renders when shape is unchanged", () => {
    const spy = vi.spyOn(surfaceTextureShape, "shapeUnderSurfaceTexture");
    const slopedTextured = textured(ellipse({ slopeEnd: 18, formulas: { slopeEnd: "30 - 12" } }));
    renderInspector(slopedTextured, false);
    renderInspector(slopedTextured, true);
    renderInspector(slopedTextured, false);
    const header = container!.querySelector<HTMLButtonElement>('[aria-controls="slope-e1"]');
    expect(header).not.toBeNull();
    act(() => header!.click());
    expect(spy).toHaveBeenCalledTimes(1);
    const list = container!.querySelector<HTMLElement>("#slope-e1");
    expect(list).not.toBeNull();
    expect(list!.querySelector("[data-formula]")).not.toBeNull();
    const inputs = [...list!.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")];
    expect(inputs.some((input) => input.value === "18")).toBe(true);
    expect(inputs.every((input) => input.disabled)).toBe(true);
  });

  it("still shows greyed cards for sideDrop, narrowing, and multi-layer textured bodies", () => {
    const multiLayer = textured(
      ellipse({ sideDrop: 6, narrowEnd: 20 }),
      { surfaceTextureLayers: [normalizeSurfaceTexture({ pattern: "knurl", faces: ["top"] })] },
    );
    renderInspector(multiLayer);
    const openCard = (id: string) => {
      const header = container!.querySelector<HTMLButtonElement>(`[aria-controls="${id}-e1"]`);
      expect(header).not.toBeNull();
      if (header!.getAttribute("aria-expanded") !== "true") act(() => header!.click());
    };
    openCard("slope");
    openCard("narrow");
    const slopeInputs = [...container!.querySelectorAll<HTMLInputElement | HTMLSelectElement>("#slope-e1 input, #slope-e1 select")];
    const narrowInputs = [...container!.querySelectorAll<HTMLInputElement | HTMLSelectElement>("#narrow-e1 input, #narrow-e1 select")];
    expect(slopeInputs.length).toBeGreaterThan(0);
    expect(narrowInputs.length).toBeGreaterThan(0);
    expect(slopeInputs.every((input) => input.disabled)).toBe(true);
    expect(narrowInputs.every((input) => input.disabled)).toBe(true);
    expect(slopeInputs.some((input) => input.value === "6")).toBe(true);
    expect(narrowInputs.some((input) => input.value === "20")).toBe(true);
  });
});
