// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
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
    shapeRecords: new Map(),
    sectionPlane: null,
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
  // React maps onPointerEnter/onPointerLeave onto bubbling pointerover/pointerout events.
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

describe("colour card hover preview e2e (Discussion #2917)", () => {
  it("previews palette, kept and recent colours on hover, restores on leave, makes no undo step, and applies on click", () => {
    localStorage.setItem("layerling.keptColors", JSON.stringify(["#123456"]));
    localStorage.setItem("layerling.recentColors", JSON.stringify(["#abcdef"]));

    const shape = makeBox("box-1", "#3b82f6");
    const state = viewState();
    rebuildShapes(state, [shape], [shape.id]);
    offPreview = onShapeColorPreview((preview) => setShapeColorPreview(state, preview, [shape]));

    const patches: Partial<WorkplaneShape>[] = [];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    const renderSingle = (current: WorkplaneShape) => {
      act(() => {
        root!.render(createElement(ShapeInspector, {
          shape: current,
          snap: DEFAULT_SNAP_GRID,
          snapOpen: false,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onUpdate: (patch: Partial<WorkplaneShape>) => patches.push(patch),
          onSnapChange: () => {},
          onSnapOpenChange: () => {},
        }));
      });
    };

    renderSingle(shape);
    act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());
    patches.length = 0;

    const paletteButtons = container.querySelectorAll<HTMLButtonElement>(".color-card > .color-grid > button");
    expect(paletteButtons.length).toBe(SOLID_COLORS.length);

    // Pick a palette swatch with a different colour than the box's current blue.
    const targetColor = SOLID_COLORS.find((color) => color.toLowerCase() !== "#3b82f6")!;
    const targetButton = Array.from(paletteButtons).find((btn) => btn.title.toLowerCase() === targetColor.toLowerCase())!;

    // Touch does not trigger hover preview.
    firePointer(targetButton, "pointerenter", "touch", 0);
    expect(surfaceColorHex(state, shape.id)).toBe("#3b82f6");
    expect(patches).toHaveLength(0);

    // Mouse hover previews without updating shapes / undo history.
    firePointer(targetButton, "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, shape.id)).toBe(targetColor.toLowerCase());
    expect(patches).toHaveLength(0);
    expect(state.shapeRecords.get(shape.id)!.shape.color).toBe("#3b82f6");

    // Leaving restores the original colour.
    firePointer(targetButton, "pointerleave", "mouse", 0);
    expect(surfaceColorHex(state, shape.id)).toBe("#3b82f6");

    // Kept and recent swatches under ColorKeepRows preview too (also with a hovering pen).
    const keptButton = container.querySelector<HTMLButtonElement>(".color-kept .color-grid button")!;
    firePointer(keptButton, "pointerenter", "pen", 0);
    expect(surfaceColorHex(state, shape.id)).toBe("#123456");
    firePointer(keptButton, "pointerleave", "pen", 0);
    expect(surfaceColorHex(state, shape.id)).toBe("#3b82f6");

    const recentButton = container.querySelector<HTMLButtonElement>(".color-recent:not(.color-kept) .color-grid button")!;
    firePointer(recentButton, "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, shape.id)).toBe("#abcdef");

    // Closing the colour card clears preview even without a pointerleave event.
    act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());
    expect(surfaceColorHex(state, shape.id)).toBe("#3b82f6");

    // Reopen, hover, then click: applies colour once and closes the card.
    act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());
    patches.length = 0;
    const reopenTarget = Array.from(container.querySelectorAll<HTMLButtonElement>(".color-card > .color-grid > button"))
      .find((btn) => btn.title.toLowerCase() === targetColor.toLowerCase())!;
    firePointer(reopenTarget, "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, shape.id)).toBe(targetColor.toLowerCase());
    act(() => reopenTarget.click());
    expect(patches).toEqual([{ color: targetColor, hole: false }]);
    expect(container.querySelector(".color-card")).toBeNull();
  });

  it("clears hover preview without pointerleave on hole toggle, minimize, window blur and selection change", () => {
    const boxA = makeBox("box-a", "#3b82f6");
    const boxB = makeBox("box-b", "#22c55e", { x: 30 });
    const state = viewState();
    rebuildShapes(state, [boxA, boxB], [boxA.id]);
    offPreview = onShapeColorPreview((preview) => setShapeColorPreview(state, preview, [boxA, boxB]));

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    const renderShape = (current: WorkplaneShape) => {
      act(() => {
        root!.render(createElement(ShapeInspector, {
          shape: current,
          snap: DEFAULT_SNAP_GRID,
          snapOpen: false,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onUpdate: () => {},
          onSnapChange: () => {},
          onSnapOpenChange: () => {},
        }));
      });
    };

    renderShape(boxA);
    act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());
    const hoverColor = SOLID_COLORS.find((color) => color.toLowerCase() !== "#3b82f6")!;
    const hoverButton = () => Array.from(container!.querySelectorAll<HTMLButtonElement>(".color-card > .color-grid > button"))
      .find((btn) => btn.title.toLowerCase() === hoverColor.toLowerCase())!;

    // Window blur clears preview without pointerleave.
    firePointer(hoverButton(), "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, boxA.id)).toBe(hoverColor.toLowerCase());
    act(() => window.dispatchEvent(new Event("blur")));
    expect(surfaceColorHex(state, boxA.id)).toBe("#3b82f6");

    // Minimizing the inspector panel clears preview without pointerleave.
    firePointer(hoverButton(), "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, boxA.id)).toBe(hoverColor.toLowerCase());
    act(() => container!.querySelector<HTMLButtonElement>(".shape-inspector-header .inspector-header-icon")!.click());
    expect(surfaceColorHex(state, boxA.id)).toBe("#3b82f6");
    // Expand again.
    act(() => container!.querySelector<HTMLButtonElement>(".shape-inspector-header .inspector-header-icon")!.click());

    // Switching the shape to hole (as H does) clears preview without pointerleave.
    firePointer(hoverButton(), "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, boxA.id)).toBe(hoverColor.toLowerCase());
    renderShape({ ...boxA, hole: true });
    expect(surfaceColorHex(state, boxA.id)).toBe("#3b82f6");

    // Restoring solid, hovering, then changing selection clears preview without pointerleave.
    renderShape(boxA);
    firePointer(hoverButton(), "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, boxA.id)).toBe(hoverColor.toLowerCase());
    renderShape(boxB);
    expect(surfaceColorHex(state, boxA.id)).toBe("#3b82f6");
  });

  it("previews all selected bodies in multi-selection and refuses preview when any selected body is shape-locked", () => {
    const box1 = makeBox("m-1", "#3b82f6");
    const box2 = makeBox("m-2", "#22c55e", { x: 30 });
    const state = viewState();
    let currentShapes = [box1, box2];
    rebuildShapes(state, currentShapes, [box1.id, box2.id]);
    offPreview = onShapeColorPreview((preview) => setShapeColorPreview(state, preview, currentShapes));

    const picked: string[] = [];
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    const renderSelection = (shapes: WorkplaneShape[]) => {
      currentShapes = shapes;
      act(() => {
        root!.render(createElement(SelectionInspector, {
          shapes,
          onSetHole: () => {},
          onSetColor: (color: string) => picked.push(color),
          onToggleLocked: () => {},
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          snap: DEFAULT_SNAP_GRID,
          snapOpen: false,
          onSnapChange: () => {},
          onSnapOpenChange: () => {},
        }));
      });
    };

    renderSelection([box1, box2]);
    act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());

    const hoverColor = SOLID_COLORS.find((color) => color.toLowerCase() !== "#3b82f6" && color.toLowerCase() !== "#22c55e")!;
    const swatch = Array.from(container.querySelectorAll<HTMLButtonElement>(".color-card > .color-grid > button"))
      .find((btn) => btn.title.toLowerCase() === hoverColor.toLowerCase())!;

    firePointer(swatch, "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, box1.id)).toBe(hoverColor.toLowerCase());
    expect(surfaceColorHex(state, box2.id)).toBe(hoverColor.toLowerCase());
    expect(picked).toHaveLength(0);

    firePointer(swatch, "pointerleave", "mouse", 0);
    expect(surfaceColorHex(state, box1.id)).toBe("#3b82f6");
    expect(surfaceColorHex(state, box2.id)).toBe("#22c55e");

    // Click applies and closes card.
    act(() => swatch.click());
    expect(picked).toEqual([hoverColor]);
    expect(container.querySelector(".color-card")).toBeNull();

    // When one body is shape-locked, controls disable and hovering an open card previews nothing (matching click refusal).
    act(() => container!.querySelector<HTMLButtonElement>("button.solid-choice")!.click());
    const lockedSelection = [box1, { ...box2, shapeLocked: true }];
    rebuildShapes(state, lockedSelection, [box1.id, box2.id]);
    renderSelection(lockedSelection);
    expect(container!.querySelector<HTMLButtonElement>("button.solid-choice")!.disabled).toBe(true);
    const swatchLocked = Array.from(container.querySelectorAll<HTMLButtonElement>(".color-card > .color-grid > button"))
      .find((btn) => btn.title.toLowerCase() === hoverColor.toLowerCase())!;
    expect(swatchLocked.disabled).toBe(true);
    firePointer(swatchLocked, "pointerenter", "mouse", 0);
    expect(surfaceColorHex(state, box1.id)).toBe("#3b82f6");
    expect(surfaceColorHex(state, box2.id)).toBe("#22c55e");
  });
});
