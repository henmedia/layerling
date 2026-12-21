// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { BRICK_TYPES, brickNaturalSize, brickSettings, type BrickFields } from "@/lib/brick";
import { brickSettingsPatch, brickUpdatePatch } from "@/lib/brickEdit";
import { brickSizedPatch } from "@/lib/brickResize";
import { transformMesh } from "@/lib/editorMeshCore";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, shapeDepth, shapeWidth, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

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

function brickShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "brick")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: "brick-1",
    x: 0,
    z: 0,
    elevation: 0,
    ...overrides,
  } as WorkplaneShape);
}

/** A legacy brick saved stretched from before PR #2906 (no brickV2, box sizes not whole studs). */
function legacyStretchedBrick(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const base = brickShape({ brickV2: undefined, ...overrides });
  return canonicalizeShape({
    ...base,
    width: 45,
    depth: 25,
    height: 18,
    size: 45,
    ...overrides,
  } as WorkplaneShape);
}

function footPoint(shape: WorkplaneShape): [number, number, number] {
  return transformMesh({ name: "p", vertices: [[0, 0, 0]], faces: [] }, shape).vertices[0];
}

function mountInspector(shape: WorkplaneShape, onUpdate: (patch: Partial<WorkplaneShape>) => void) {
  if (root) act(() => root?.unmount());
  container?.remove();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate,
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
    }));
  });
  return container;
}

function selectInInspector(panel: HTMLElement, labelText: string): HTMLSelectElement {
  for (const label of panel.querySelectorAll<HTMLElement>("label.select-property")) {
    const title = label.querySelector("span")?.textContent?.trim();
    if (title === labelText) {
      const select = label.querySelector<HTMLSelectElement>("select");
      if (select) return select;
    }
  }
  throw new Error(`Select property not found: ${labelText}`);
}

function numberInputInInspector(panel: HTMLElement, labelText: string): HTMLInputElement {
  for (const label of panel.querySelectorAll<HTMLElement>("label.range-property")) {
    const title = label.querySelector(".range-property-name")?.textContent?.trim();
    if (title === labelText) {
      const input = label.querySelector<HTMLInputElement>("input[type='text'], input.range-property-number");
      if (input) return input;
    }
  }
  throw new Error(`Range property not found: ${labelText}`);
}

function toggleInInspector(panel: HTMLElement, labelText: string): HTMLInputElement {
  for (const label of panel.querySelectorAll<HTMLElement>("label.check-property")) {
    if (label.textContent?.includes(labelText)) {
      const input = label.querySelector<HTMLInputElement>("input[type='checkbox']");
      if (input) return input;
    }
  }
  throw new Error(`Toggle property not found: ${labelText}`);
}

function setReactSelect(select: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
  act(() => {
    setter.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function setReactInput(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    input.focus();
  });
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  act(() => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    input.blur();
  });
}

describe("Audit gp27-07: legacy stretched bricks keep stretched size on unrelated edits and go to whole studs on user size changes", () => {
  it("keeps stretched size on unrelated brickSettingsPatch edits and snaps to whole studs on size edits", () => {
    const stretched = legacyStretchedBrick(); // 4x2x3 natural 31.8 x 15.8 x 11.4, stretched to 45 x 25 x 18

    // Unrelated edits keep stretched dimensions (and stretch ratio when studs change height).
    for (const unrelated of [
      { brickHollow: false },
      { brickPlay: 0.15 },
      { brickStuds: "center" as const },
      { brickType: "slope" as const },
    ] as BrickFields[]) {
      const after = canonicalizeShape({ ...stretched, ...brickSettingsPatch(stretched, unrelated) });
      expect(shapeWidth(after), JSON.stringify(unrelated)).toBeCloseTo(45, 6);
      expect(shapeDepth(after), JSON.stringify(unrelated)).toBeCloseTo(25, 6);
      expect(after.height, JSON.stringify(unrelated)).toBeCloseTo(18, 6);
    }

    // Removing studs removes only the scaled stud height while keeping the stretched width, depth and body ratio; restoring studs returns 18 mm.
    const noStuds = canonicalizeShape({ ...stretched, ...brickSettingsPatch(stretched, { brickStuds: "none" }) });
    expect(shapeWidth(noStuds)).toBeCloseTo(45, 6);
    expect(shapeDepth(noStuds)).toBeCloseTo(25, 6);
    expect(noStuds.height).toBeCloseTo((9.6 / 11.4) * 18, 6);
    const studsBack = canonicalizeShape({ ...noStuds, ...brickSettingsPatch(noStuds, { brickStuds: "all" }) });
    expect(studsBack.height).toBeCloseTo(18, 6);

    // Corner brick arm width is not a box-size change and keeps stretched dimensions.
    const stretchedCorner = legacyStretchedBrick({ brickType: "corner", brickLength: 4, brickWidth: 4, brickArm: 1, width: 45, depth: 45, height: 18, size: 45 });
    const widerArm = canonicalizeShape({ ...stretchedCorner, ...brickSettingsPatch(stretchedCorner, { brickArm: 2 }) });
    expect(shapeWidth(widerArm)).toBeCloseTo(45, 6);
    expect(shapeDepth(widerArm)).toBeCloseTo(45, 6);
    expect(widerArm.height).toBeCloseTo(18, 6);

    // Re-sending the same size values (or values that clamp to the same value) changes nothing.
    for (const same of [
      { brickLength: 4 },
      { brickWidth: 2 },
      { brickPlates: 3 },
      { brickScale: "normal" as const },
    ] as BrickFields[]) {
      const unchanged = canonicalizeShape({ ...stretched, ...brickSettingsPatch(stretched, same) });
      expect(workplaneShapesEqual(stretched, unchanged), JSON.stringify(same)).toBe(true);
    }
    const maxGear = legacyStretchedBrick({ brickType: "gear", brickLength: 6, brickWidth: 6, width: 60, depth: 60, height: 15, size: 60 });
    const clampedSameGear = canonicalizeShape({ ...maxGear, ...brickSettingsPatch(maxGear, { brickLength: 10 }) });
    expect(shapeWidth(clampedSameGear)).toBeCloseTo(60, 6);
    expect(shapeDepth(clampedSameGear)).toBeCloseTo(60, 6);
    expect(clampedSameGear.height).toBeCloseTo(15, 6);
    // An out-of-range value that clamps to a different stud count is a real size change and snaps to whole studs.
    const clampedDiff = canonicalizeShape({ ...stretched, ...brickSettingsPatch(stretched, { brickLength: 99 }) });
    expect(clampedDiff.brickLength).toBe(48);
    expect(shapeWidth(clampedDiff)).toBeCloseTo(brickNaturalSize({ brickLength: 48 }).width, 6);
    expect(shapeDepth(clampedDiff)).toBeCloseTo(brickNaturalSize({ brickLength: 48 }).depth, 6);
    expect(clampedDiff.height).toBeCloseTo(brickNaturalSize({ brickLength: 48 }).height, 6);

    // Explicit user size changes go to whole studs and plates.
    for (const sizeChange of [
      { brickLength: 5 },
      { brickWidth: 3 },
      { brickPlates: 4 },
      { brickLength: 6, brickWidth: 2 },
      { brickScale: "large" as const },
    ] as BrickFields[]) {
      const after = canonicalizeShape({ ...stretched, ...brickSettingsPatch(stretched, sizeChange) });
      const own = brickNaturalSize(after);
      expect(shapeWidth(after), JSON.stringify(sizeChange)).toBeCloseTo(own.width, 6);
      expect(shapeDepth(after), JSON.stringify(sizeChange)).toBeCloseTo(own.depth, 6);
      expect(after.height, JSON.stringify(sizeChange)).toBeCloseTo(own.height, 6);
    }

    // Turned and tilted legacy stretched brick keeps the middle of its underside fixed on both unrelated and size edits.
    const tilted = legacyStretchedBrick({ x: 10, z: 5, elevation: 3, rotation: 90, rotationX: 30, rotationZ: 15 });
    const tiltedHollow = canonicalizeShape({ ...tilted, ...brickSettingsPatch(tilted, { brickHollow: false }) });
    expect(shapeWidth(tiltedHollow)).toBeCloseTo(45, 6);
    footPoint(tiltedHollow).forEach((v, i) => expect(v).toBeCloseTo(footPoint(tilted)[i], 6));
    const tiltedResized = canonicalizeShape({ ...tilted, ...brickSettingsPatch(tilted, { brickLength: 6, brickPlates: 1 }) });
    const tiltedOwn = brickNaturalSize({ brickLength: 6, brickWidth: 2, brickPlates: 1 });
    expect(shapeWidth(tiltedResized)).toBeCloseTo(tiltedOwn.width, 6);
    expect(shapeDepth(tiltedResized)).toBeCloseTo(tiltedOwn.depth, 6);
    expect(tiltedResized.height).toBeCloseTo(tiltedOwn.height, 6);
    footPoint(tiltedResized).forEach((v, i) => expect(v).toBeCloseTo(footPoint(tilted)[i], 6));
  });

  it("keeps stretched size on unrelated brickUpdatePatch (MCP) edits and snaps only on size changes", () => {
    const stretched = legacyStretchedBrick();

    // Unrelated brick settings via MCP must not snap a stretched brick to whole studs.
    for (const unrelated of [
      { brickHollow: false },
      { color: "#2266cc", brickHollow: false },
      { brickPlay: 0.1 },
      { brickStuds: "center" as const },
      { brickType: "slope" as const },
      { brickLength: 4 },
      { brickWidth: 2 },
      { brickPlates: 3 },
      { brickScale: "normal" as const },
      { width: 0 },
      { size: -10 },
    ] as Partial<WorkplaneShape>[]) {
      const after = canonicalizeShape({ ...stretched, ...brickUpdatePatch(stretched, unrelated) });
      expect(shapeWidth(after), JSON.stringify(unrelated)).toBeCloseTo(45, 6);
      expect(shapeDepth(after), JSON.stringify(unrelated)).toBeCloseTo(25, 6);
      expect(after.height, JSON.stringify(unrelated)).toBeCloseTo(18, 6);
    }

    const noStuds = canonicalizeShape({ ...stretched, ...brickUpdatePatch(stretched, { brickStuds: "none" }) });
    expect(shapeWidth(noStuds)).toBeCloseTo(45, 6);
    expect(shapeDepth(noStuds)).toBeCloseTo(25, 6);
    expect(noStuds.height).toBeCloseTo((9.6 / 11.4) * 18, 6);

    // Explicit size changes (setting or box size) snap to whole studs.
    for (const sizeChange of [
      { brickLength: 5 },
      { brickWidth: 3 },
      { brickPlates: 4 },
      { brickScale: "large" as const },
      { width: 50 },
      { height: 20 },
      { size: 48 },
      { width: 31.8 },
    ] as Partial<WorkplaneShape>[]) {
      const after = canonicalizeShape({ ...stretched, ...brickUpdatePatch(stretched, sizeChange) });
      const own = brickNaturalSize(after);
      expect(shapeWidth(after), JSON.stringify(sizeChange)).toBeCloseTo(own.width, 6);
      expect(shapeDepth(after), JSON.stringify(sizeChange)).toBeCloseTo(own.depth, 6);
      expect(after.height, JSON.stringify(sizeChange)).toBeCloseTo(own.height, 6);
    }

    // Tilted stretched brick resized via MCP keeps its actual underside centre in place.
    const tilted = legacyStretchedBrick({ x: 8, z: -4, elevation: 5, rotation: 45, rotationX: 25, rotationZ: 10 });
    const tiltedAfter = canonicalizeShape({ ...tilted, ...brickUpdatePatch(tilted, { width: 50 }) });
    footPoint(tiltedAfter).forEach((v, i) => expect(v).toBeCloseTo(footPoint(tilted)[i], 6));

    // brickSizedPatch leaves non-size patches untouched and snaps size patches.
    expect(brickSizedPatch(stretched, { color: "#123456", brickHollow: false })).toEqual({ color: "#123456", brickHollow: false });
    const resized = { ...stretched, ...brickSizedPatch(stretched, { width: 48 }) };
    expect(shapeWidth(resized)).toBeCloseTo(brickNaturalSize(resized).width, 6);
  });

  it("handles ShapeInspector controls on a legacy stretched brick: colour/studs/hollow keep stretch, length/width/plates/common size/scale snap to whole studs", () => {
    const stretched = legacyStretchedBrick();
    let lastPatch: Partial<WorkplaneShape> | null = null;
    const panel = mountInspector(stretched, (patch) => {
      lastPatch = patch;
    });

    // Colour swatch click keeps stretched size (does not write width/depth/height).
    const solidBtn = panel.querySelector<HTMLButtonElement>("button.solid-choice")!;
    act(() => solidBtn.click());
    const swatch = panel.querySelector<HTMLButtonElement>(".color-grid button")!;
    lastPatch = null;
    act(() => swatch.click());
    expect(lastPatch).not.toBeNull();
    const recolored = canonicalizeShape({ ...stretched, ...lastPatch! });
    expect(shapeWidth(recolored)).toBeCloseTo(45, 6);
    expect(shapeDepth(recolored)).toBeCloseTo(25, 6);
    expect(recolored.height).toBeCloseTo(18, 6);

    // Hollow toggle keeps stretched size.
    lastPatch = null;
    const hollowToggle = toggleInInspector(panel, "Hollow underneath with tubes");
    act(() => hollowToggle.click());
    expect(lastPatch).not.toBeNull();
    const solidBrick = canonicalizeShape({ ...stretched, ...lastPatch! });
    expect(solidBrick.brickHollow).toBe(false);
    expect(shapeWidth(solidBrick)).toBeCloseTo(45, 6);
    expect(shapeDepth(solidBrick)).toBeCloseTo(25, 6);
    expect(solidBrick.height).toBeCloseTo(18, 6);

    // Stud style select ("center" and "none") keeps stretched footprint / ratio.
    const studsSelect = selectInInspector(panel, "Studs on top");
    lastPatch = null;
    setReactSelect(studsSelect, "center");
    const centerStuds = canonicalizeShape({ ...stretched, ...lastPatch! });
    expect(centerStuds.brickStuds).toBe("center");
    expect(shapeWidth(centerStuds)).toBeCloseTo(45, 6);
    expect(shapeDepth(centerStuds)).toBeCloseTo(25, 6);
    expect(centerStuds.height).toBeCloseTo(18, 6);

    lastPatch = null;
    setReactSelect(studsSelect, "none");
    const flatTop = canonicalizeShape({ ...stretched, ...lastPatch! });
    expect(flatTop.brickStuds).toBe("none");
    expect(shapeWidth(flatTop)).toBeCloseTo(45, 6);
    expect(shapeDepth(flatTop)).toBeCloseTo(25, 6);
    expect(flatTop.height).toBeCloseTo((9.6 / 11.4) * 18, 6);

    // Length change goes to whole studs.
    const lengthInput = numberInputInInspector(panel, "Length (studs)");
    lastPatch = null;
    setReactInput(lengthInput, "5");
    const longer = canonicalizeShape({ ...stretched, ...lastPatch! });
    expect(longer.brickLength).toBe(5);
    expect(shapeWidth(longer)).toBeCloseTo(39.8, 6);
    expect(shapeDepth(longer)).toBeCloseTo(15.8, 6);
    expect(longer.height).toBeCloseTo(11.4, 6);

    // Width change goes to whole studs.
    const widthInput = numberInputInInspector(panel, "Width (studs)");
    lastPatch = null;
    setReactInput(widthInput, "3");
    const wider = canonicalizeShape({ ...stretched, ...lastPatch! });
    expect(wider.brickWidth).toBe(3);
    expect(shapeWidth(wider)).toBeCloseTo(31.8, 6);
    expect(shapeDepth(wider)).toBeCloseTo(23.8, 6);
    expect(wider.height).toBeCloseTo(11.4, 6);

    // Plates change goes to whole plates.
    const platesInput = numberInputInInspector(panel, "Height (plates)");
    lastPatch = null;
    setReactInput(platesInput, "4");
    const taller = canonicalizeShape({ ...stretched, ...lastPatch! });
    expect(taller.brickPlates).toBe(4);
    expect(shapeWidth(taller)).toBeCloseTo(31.8, 6);
    expect(shapeDepth(taller)).toBeCloseTo(15.8, 6);
    expect(taller.height).toBeCloseTo(14.6, 6);

    // Common size select goes to whole studs.
    const commonSelect = selectInInspector(panel, "Common size");
    lastPatch = null;
    setReactSelect(commonSelect, "6x2");
    const common = canonicalizeShape({ ...stretched, ...lastPatch! });
    expect(common.brickLength).toBe(6);
    expect(common.brickWidth).toBe(2);
    expect(shapeWidth(common)).toBeCloseTo(47.8, 6);
    expect(shapeDepth(common)).toBeCloseTo(15.8, 6);
    expect(common.height).toBeCloseTo(11.4, 6);

    // Scale select goes to whole studs.
    const scaleSelect = selectInInspector(panel, "Size");
    lastPatch = null;
    setReactSelect(scaleSelect, "large");
    const large = canonicalizeShape({ ...stretched, ...lastPatch! });
    expect(large.brickScale).toBe("large");
    expect(shapeWidth(large)).toBeCloseTo(63.6, 6);
    expect(shapeDepth(large)).toBeCloseTo(31.6, 6);
    expect(large.height).toBeCloseTo(22.8, 6);
  });

  it("opens saved legacy stretched bricks identically and leaves all unstretched bricks across all 22 types bit-identical", async () => {
    const stretched = legacyStretchedBrick({ x: 12, z: -8, elevation: 3.2 });
    const bytes = await exportLylProject({
      projectId: "gp27-07",
      projectName: "Stretched brick",
      createdAt: 1,
      modifiedAt: 2,
      shapes: [stretched],
      history: [editorHistoryEntry([stretched], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const reopened = (await importLylProject(bytes)).shapes[0];
    expect(workplaneShapesEqual(stretched, reopened)).toBe(true);
    expect(shapeWidth(reopened)).toBeCloseTo(45, 6);
    expect(shapeDepth(reopened)).toBeCloseTo(25, 6);
    expect(reopened.height).toBeCloseTo(18, 6);

    // Unstretched bricks across all 22 types keep exact natural dimensions on every setting change.
    const edits: BrickFields[] = [
      { brickHollow: false },
      { brickStuds: "none" },
      { brickPlay: 0.1 },
      { brickLength: 5 },
      { brickWidth: 3 },
      { brickPlates: 4 },
      { brickScale: "mini" },
    ];
    let checked = 0;
    for (const brickType of BRICK_TYPES) {
      const settings = brickSettings({ brickType, brickLength: 4, brickWidth: 2, brickPlates: 3 });
      const own = brickNaturalSize(settings);
      const unstretched = brickShape({ ...settings, width: own.width, depth: own.depth, height: own.height, size: Math.max(own.width, own.depth) });
      for (const edit of edits) {
        const fromPanel = brickSettingsPatch(unstretched, edit);
        const fromMcp = brickUpdatePatch(unstretched, edit);
        const expected = brickNaturalSize(brickSettings({ ...unstretched, ...edit }));
        expect(fromPanel.width).toBe(expected.width);
        expect(fromPanel.depth).toBe(expected.depth);
        expect(fromPanel.height).toBe(expected.height);
        expect(fromMcp.width).toBe(expected.width);
        expect(fromMcp.depth).toBe(expected.depth);
        expect(fromMcp.height).toBe(expected.height);
        checked += 1;
      }
    }
    expect(checked).toBe(BRICK_TYPES.length * edits.length);
  });
});
