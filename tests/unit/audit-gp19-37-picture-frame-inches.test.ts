// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, type WorkplaneWorkspaceSettings } from "@/lib/workplaneSettings";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const INCH_DEC: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" };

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

function makeFrame(settings: PictureFrameSettings = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "pictureFrame")!;
  const shape = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }) as WorkplaneShape;
  const merged = { ...shape.pictureFrame, ...settings };
  return { ...shape, pictureFrame: merged, ...pictureFrameNaturalSize(merged) };
}

function mount(shape: WorkplaneShape, workspace: WorkplaneWorkspaceSettings, onUpdate: (patch: Partial<WorkplaneShape>) => void) {
  if (root) act(() => root?.unmount());
  container?.remove();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return container;
}

function fieldByLabel(panel: HTMLElement, labelText: string): HTMLInputElement {
  for (const label of panel.querySelectorAll<HTMLElement>("label.range-property")) {
    if (label.querySelector(".range-property-name")?.textContent?.trim() === labelText) {
      const input = label.querySelector<HTMLInputElement>("input[type='text'], input.range-property-number");
      if (input) return input;
    }
  }
  throw new Error(`Missing field: ${labelText}`);
}

function typeAndEnter(input: HTMLInputElement, value: string) {
  act(() => { input.focus(); });
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  act(() => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    input.blur();
  });
}

describe("Audit gp19-37: pictureFrame step-1 length fields preserve exact inch conversions", () => {
  it("does not round inch-entered photo sizes, mat border, corner radius, or edge spacing to integer mm", () => {
    const initial: PictureFrameSettings = {
      outline: "rounded",
      mat: true,
      edge: "waves",
      artWidth: 127,
      artHeight: 152.4,
      matBorder: 25.4,
      cornerRadius: 12.7,
      edgePitch: 19.05,
    };
    const cases: Array<[string, string, keyof PictureFrameSettings, number]> = [
      ["Picture width", "7", "artWidth", 177.8],
      ["Picture height", "5", "artHeight", 127],
      ["Mat border", "1.5", "matBorder", 38.1],
      ["Corner radius", "0.25", "cornerRadius", 6.35],
      ["Edge spacing", "1", "edgePitch", 25.4],
    ];
    for (const [label, typed, key, expectedMm] of cases) {
      const patches: Partial<WorkplaneShape>[] = [];
      const panel = mount(makeFrame(initial), INCH_DEC, (patch) => patches.push(patch));
      typeAndEnter(fieldByLabel(panel, label), typed);
      expect(patches.at(-1)?.pictureFrame?.[key], label).toBeCloseTo(expectedMm, 6);
    }
  });

  it("keeps whole-millimetre metric edits unchanged", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount(makeFrame({ artWidth: 130 }), DEFAULT_WORKPLANE_WORKSPACE, (patch) => patches.push(patch));
    typeAndEnter(fieldByLabel(panel, "Picture width"), "210");
    expect(patches.at(-1)?.pictureFrame?.artWidth).toBe(210);
  });
});
