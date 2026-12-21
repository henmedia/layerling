// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SelectionInspector, ShapeInspector } from "@/components/workplane/ShapeInspector";
import { rebuildShapes, setShapeColorPreview } from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { onShapeColorPreview, previewShapeColor } from "@/lib/colorPreviewEvents";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { SOLID_COLORS } from "@/lib/solidColors";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class TestPointerEvent extends MouseEvent {
  pointerType: string;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerType = init.pointerType ?? "mouse";
  }
}

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  if (typeof window.PointerEvent === "undefined") {
    Object.defineProperty(window, "PointerEvent", { value: TestPointerEvent, configurable: true });
  }
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let offPreview: (() => void) | null = null;

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  act(() => root?.unmount());
  offPreview?.();
  offPreview = null;
  previewShapeColor(null);
  container?.remove();
  container = null;
  root = null;
});

const boxAsset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;

function makeBox(id: string, color: string, fields: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    ...makeShapeFromAsset(boxAsset, { x: 0, z: 0 }),
    id,
    name: id,
    color,
    ...fields,
  } as WorkplaneShape);
}

function viewState(): ThreeState {
  return {
    scene: new THREE.Scene(),
    shapeLayer: new THREE.Group(),
    helperLayer: new THREE.Group(),
    flushHatchLayer: new THREE.Group(),
    shapeRecords: new Map(),
    sectionPlane: null,
    sectionCapGroup: null,
    officialShapeLayerActive: false,
    needsRender: false,
  } as unknown as ThreeState;
}

function surfaceColorHex(state: ThreeState, id: string): string {
  const object = state.shapeRecords.get(id)!.object;
  let found: THREE.Mesh | null = null;
  object.traverse((child) => {
    if (!found && child instanceof THREE.Mesh && child.userData.shapeSurface) found = child;
  });
  const material = Array.isArray(found!.material) ? found!.material[0] : found!.material;
  return `#${(material as THREE.MeshStandardMaterial).color.getHexString()}`;
}

function firePointer(element: Element, type: "pointerenter" | "pointerleave", pointerType: "mouse" | "pen" | "touch" = "mouse", buttons = 0) {
  const Ctor = typeof window.PointerEvent === "function" ? window.PointerEvent : TestPointerEvent;
  const domType = type === "pointerenter" ? "pointerover" : "pointerout";
  const event = new Ctor(domType, { bubbles: true, cancelable: true, pointerType, buttons });
  if ((event as PointerEvent).pointerType !== pointerType) {
    Object.defineProperty(event, "pointerType", { value: pointerType });
  }
  if (event.buttons !== buttons) {
    Object.defineProperty(event, "buttons", { value: buttons });
  }
  act(() => {
    element.dispatchEvent(event);
  });
}

describe("audit gp26-02: inspector colour preview fixes", () => {
  it("disables SelectionInspector solid/hole and colour card controls on shapeLocked while keeping Transparent enabled", () => {
    localStorage.setItem("layerling.keptColors", JSON.stringify(["#123456"]));
    localStorage.setItem("layerling.recentColors", JSON.stringify(["#abcdef"]));

    const box1 = makeBox("sel-1", "#3b82f6");
    const box2 = makeBox("sel-2", "#22c55e", { x: 30 });
    const state = viewState();
    let currentShapes = [box1, box2];
    rebuildShapes(state, currentShapes, [box1.id, box2.id]);
    offPreview = onShapeColorPreview((preview) => setShapeColorPreview(state, preview, currentShapes));

    const onSetColor = vi.fn();
    const onUpdateShapes = vi.fn();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    const renderSel = (shapes: WorkplaneShape[]) => {
      currentShapes = shapes;
      act(() => {
        root!.render(createElement(SelectionInspector, {
          shapes,
          onSetHole: () => {},
          onSetColor,
          onUpdateShapes,
          onToggleLocked: () => {},
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          snap: DEFAULT_SNAP_GRID,
          snapOpen: false,
          onSnapChange: () => {},
          onSnapOpenChange: () => {},
        }));
      });
    };

    // Open the colour card while unlocked, then lock one body's shape (e.g. via Ctrl+Shift+L).
    renderSel([box1, box2]);
    act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());
    expect(container.querySelector(".color-card")).not.toBeNull();

    const lockedSelection = [box1, { ...box2, shapeLocked: true }];
    rebuildShapes(state, lockedSelection, [box1.id, box2.id]);
    renderSel(lockedSelection);

    // Solid and hole buttons are disabled (matching single ShapeInspector and setSelectionColor/setSelectionHoleMode refusal).
    expect(container.querySelector<HTMLButtonElement>("button.solid-choice")!.disabled).toBe(true);
    expect(container.querySelector<HTMLButtonElement>("button.hole-choice")!.disabled).toBe(true);

    // Transparent remains enabled because shapeLocked still allows display-only transparency.
    const transparentToggle = container.querySelector<HTMLInputElement>(".shape-state-card input[type='checkbox']")!;
    expect(transparentToggle.disabled).toBe(false);

    // Inside the open colour card, HexColorField, palette swatches, custom colour and kept/recent swatches are all disabled.
    expect(container.querySelector<HTMLInputElement>(".color-hex-input")!.disabled).toBe(true);
    expect(container.querySelector<HTMLInputElement>(".custom-color input[type='color']")!.disabled).toBe(true);
    const paletteButtons = Array.from(container.querySelectorAll<HTMLButtonElement>(".color-card > .color-grid > button"));
    expect(paletteButtons.length).toBe(SOLID_COLORS.length);
    expect(paletteButtons.every((btn) => btn.disabled)).toBe(true);
    const keepButtons = Array.from(container.querySelectorAll<HTMLButtonElement>(".color-recent .color-grid button"));
    expect(keepButtons.length).toBeGreaterThan(0);
    expect(keepButtons.every((btn) => btn.disabled)).toBe(true);

    // Hovering or clicking a disabled swatch neither previews nor mutates recentColors.
    const hoverColor = SOLID_COLORS.find((color) => color.toLowerCase() !== "#3b82f6" && color.toLowerCase() !== "#22c55e")!;
    const swatch = paletteButtons.find((btn) => btn.title.toLowerCase() === hoverColor.toLowerCase())!;
    firePointer(swatch, "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, box1.id)).toBe("#3b82f6");
    expect(surfaceColorHex(state, box2.id)).toBe("#22c55e");
    act(() => swatch.click());
    expect(onSetColor).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem("layerling.recentColors") ?? "[]")).toEqual(["#abcdef"]);
  });

  it("clears hover preview when leaving the colour card by keyboard (focus outside, Escape, HexColorField focus) or activating FinishRows/Pin", () => {
    localStorage.setItem("layerling.keptColors", JSON.stringify(["#3b82f6", "#123456"]));
    const shape = makeBox("kb-1", "#3b82f6");
    const state = viewState();
    rebuildShapes(state, [shape], [shape.id]);
    offPreview = onShapeColorPreview((preview) => setShapeColorPreview(state, preview, [shape]));

    container = document.createElement("div");
    document.body.appendChild(container);
    const outsideButton = document.createElement("button");
    outsideButton.textContent = "outside";
    document.body.appendChild(outsideButton);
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
    act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());

    const hoverColor = SOLID_COLORS.find((color) => color.toLowerCase() !== "#3b82f6")!;
    const swatch = Array.from(container.querySelectorAll<HTMLButtonElement>(".color-card > .color-grid > button"))
      .find((btn) => btn.title.toLowerCase() === hoverColor.toLowerCase())!;

    // 1) Moving keyboard focus outside the colour card (e.g. Tab or opening a modal/command search) clears preview.
    firePointer(swatch, "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, shape.id)).toBe(hoverColor.toLowerCase());
    act(() => outsideButton.focus());
    expect(surfaceColorHex(state, shape.id)).toBe("#3b82f6");

    // 2) Focusing HexColorField inside the colour card clears swatch hover preview so typing sees the real colour.
    firePointer(swatch, "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, shape.id)).toBe(hoverColor.toLowerCase());
    const hexInput = container.querySelector<HTMLInputElement>(".color-hex-input")!;
    act(() => hexInput.focus());
    expect(surfaceColorHex(state, shape.id)).toBe("#3b82f6");

    // 3) Pressing Escape (e.g. closing another panel while selection and colour card stay open) clears preview.
    firePointer(swatch, "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, shape.id)).toBe(hoverColor.toLowerCase());
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(surfaceColorHex(state, shape.id)).toBe("#3b82f6");

    // 4) Triggering a no-op FinishRows choice (e.g. via keyboard while pointer rests on a swatch) clears preview.
    firePointer(swatch, "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, shape.id)).toBe(hoverColor.toLowerCase());
    const standardFinishBtn = container.querySelector<HTMLButtonElement>(".finish-choice[data-finish='standard']")!;
    act(() => standardFinishBtn.click());
    expect(surfaceColorHex(state, shape.id)).toBe("#3b82f6");

    // 5) Unpinning a kept colour (which shifts/removes kept swatch buttons under a stationary pointer) clears preview.
    const keptSwatch = Array.from(container.querySelectorAll<HTMLButtonElement>(".color-kept .color-grid button"))
      .find((btn) => btn.title.toLowerCase() === "#123456")!;
    firePointer(keptSwatch, "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, shape.id)).toBe("#123456");
    const pinButton = container.querySelector<HTMLButtonElement>(".color-keep-button")!;
    act(() => pinButton.click());
    expect(surfaceColorHex(state, shape.id)).toBe("#3b82f6");

    outsideButton.remove();
  });

  it("emits previewShapeColor(null) on shapes and workspaceSettingsKey changes in WorkplaneViewport so hoveredRef stays in sync", () => {
    const viewport = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
    const hookStart = viewport.indexOf("const off = onShapeColorPreview(");
    const wsKeyEnd = viewport.indexOf("}, [workspaceSettingsKey]);", hookStart);
    expect(hookStart).toBeGreaterThan(-1);
    expect(wsKeyEnd).toBeGreaterThan(hookStart);
    const wsEffectStart = viewport.lastIndexOf("useEffect(", wsKeyEnd);
    const wsKeyBlock = viewport.slice(wsEffectStart, wsKeyEnd);
    expect(wsKeyBlock).toContain("previewShapeColor(null)");

    const shapesGuard = viewport.indexOf("if (prevShapesForColorPreviewRef.current !== shapes) {");
    const shapesEnd = viewport.indexOf("}", shapesGuard);
    expect(shapesGuard).toBeGreaterThan(-1);
    expect(shapesEnd).toBeGreaterThan(shapesGuard);
    const shapesBlock = viewport.slice(shapesGuard, shapesEnd);
    expect(shapesBlock).toContain("previewShapeColor(null)");
  });

  it("re-entering the same swatch previews again after an external previewShapeColor(null) reset", () => {
    const shape = makeBox("sync-1", "#3b82f6");
    const state = viewState();
    rebuildShapes(state, [shape], [shape.id]);
    offPreview = onShapeColorPreview((preview) => setShapeColorPreview(state, preview, [shape]));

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
    act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());

    const hoverColor = SOLID_COLORS.find((color) => color.toLowerCase() !== "#3b82f6")!;
    const swatch = Array.from(container.querySelectorAll<HTMLButtonElement>(".color-card > .color-grid > button"))
      .find((btn) => btn.title.toLowerCase() === hoverColor.toLowerCase())!;

    firePointer(swatch, "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, shape.id)).toBe(hoverColor.toLowerCase());

    // Emulating a shapes update (e.g. T key) that resets colour preview via previewShapeColor(null).
    act(() => previewShapeColor(null));
    expect(surfaceColorHex(state, shape.id)).toBe("#3b82f6");

    // Re-entering the same swatch works immediately because hoveredRef was reset too.
    firePointer(swatch, "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, shape.id)).toBe(hoverColor.toLowerCase());
  });

  it("leaves zero window, document, or preview listeners behind across 50 open/hover/close cycles in ShapeInspector and SelectionInspector", () => {
    const winCounts = new Map<string, number>();
    const docCounts = new Map<string, number>();
    const origWinAdd = window.addEventListener.bind(window);
    const origWinRemove = window.removeEventListener.bind(window);
    const origDocAdd = document.addEventListener.bind(document);
    const origDocRemove = document.removeEventListener.bind(document);

    const winAddSpy = vi.spyOn(window, "addEventListener").mockImplementation((type, listener, options) => {
      winCounts.set(type, (winCounts.get(type) ?? 0) + 1);
      return origWinAdd(type, listener, options);
    });
    const winRemoveSpy = vi.spyOn(window, "removeEventListener").mockImplementation((type, listener, options) => {
      winCounts.set(type, (winCounts.get(type) ?? 0) - 1);
      return origWinRemove(type, listener, options);
    });
    const docAddSpy = vi.spyOn(document, "addEventListener").mockImplementation((type, listener, options) => {
      docCounts.set(type, (docCounts.get(type) ?? 0) + 1);
      return origDocAdd(type, listener, options);
    });
    const docRemoveSpy = vi.spyOn(document, "removeEventListener").mockImplementation((type, listener, options) => {
      docCounts.set(type, (docCounts.get(type) ?? 0) - 1);
      return origDocRemove(type, listener, options);
    });

    try {
      const box1 = makeBox("leak-1", "#3b82f6");
      const box2 = makeBox("leak-2", "#22c55e", { x: 30 });
      container = document.createElement("div");
      document.body.appendChild(container);
      root = createRoot(container);

      act(() => {
        root!.render(createElement(ShapeInspector, {
          shape: box1,
          snap: DEFAULT_SNAP_GRID,
          snapOpen: false,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onUpdate: () => {},
          onSnapChange: () => {},
          onSnapOpenChange: () => {},
        }));
      });
      const baseBlur = winCounts.get("blur") ?? 0;
      const baseKeydown = winCounts.get("keydown") ?? 0;
      const baseVis = docCounts.get("visibilitychange") ?? 0;
      const baseFocusIn = docCounts.get("focusin") ?? 0;

      for (let cycle = 0; cycle < 25; cycle += 1) {
        act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());
        const buttons = container.querySelectorAll<HTMLButtonElement>(".color-card > .color-grid > button");
        for (let i = 0; i < 6; i += 1) {
          firePointer(buttons[i], "pointerenter", "mouse", 0);
        }
        act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());
      }
      expect(winCounts.get("blur") ?? 0).toBe(baseBlur);
      expect(winCounts.get("keydown") ?? 0).toBe(baseKeydown);
      expect(docCounts.get("visibilitychange") ?? 0).toBe(baseVis);
      expect(docCounts.get("focusin") ?? 0).toBe(baseFocusIn);

      act(() => {
        root!.render(createElement(SelectionInspector, {
          shapes: [box1, box2],
          onSetHole: () => {},
          onSetColor: () => {},
          onToggleLocked: () => {},
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          snap: DEFAULT_SNAP_GRID,
          snapOpen: false,
          onSnapChange: () => {},
          onSnapOpenChange: () => {},
        }));
      });
      const selBlur = winCounts.get("blur") ?? 0;
      const selKeydown = winCounts.get("keydown") ?? 0;
      const selVis = docCounts.get("visibilitychange") ?? 0;
      const selFocusIn = docCounts.get("focusin") ?? 0;

      for (let cycle = 0; cycle < 25; cycle += 1) {
        act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());
        const buttons = container.querySelectorAll<HTMLButtonElement>(".color-card > .color-grid > button");
        for (let i = 0; i < 6; i += 1) {
          firePointer(buttons[i], "pointerenter", "mouse", 0);
        }
        act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());
      }
      expect(winCounts.get("blur") ?? 0).toBe(selBlur);
      expect(winCounts.get("keydown") ?? 0).toBe(selKeydown);
      expect(docCounts.get("visibilitychange") ?? 0).toBe(selVis);
      expect(docCounts.get("focusin") ?? 0).toBe(selFocusIn);

      // Unmounting leaves zero colour-preview listeners registered.
      act(() => root!.unmount());
      root = null;
      expect(winCounts.get("blur") ?? 0).toBe(0);
      expect(winCounts.get("keydown") ?? 0).toBe(0);
      expect(docCounts.get("visibilitychange") ?? 0).toBe(0);
      expect(docCounts.get("focusin") ?? 0).toBe(0);
    } finally {
      winAddSpy.mockRestore();
      winRemoveSpy.mockRestore();
      docAddSpy.mockRestore();
      docRemoveSpy.mockRestore();
    }
  });
});
