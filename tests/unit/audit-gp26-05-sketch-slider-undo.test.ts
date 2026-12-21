// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace, type SketchSelection, type SketchTool } from "@/components/SketchWorkspace";
import { continuesKeyRun, type KeyRun } from "@/lib/editorHistory";
import type { SketchImage, SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ONE_PIXEL_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (typeof SVGSVGElement !== "undefined") {
    if (!SVGSVGElement.prototype.createSVGPoint) {
      SVGSVGElement.prototype.createSVGPoint = function () {
        return { x: 0, y: 0, matrixTransform() { return { x: this.x, y: this.y }; } } as unknown as DOMPoint;
      };
    }
    if (!SVGSVGElement.prototype.getScreenCTM) {
      SVGSVGElement.prototype.getScreenCTM = function () {
        return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return this; } } as unknown as DOMMatrix;
      };
    }
  }
});

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function setRange(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function setText(input: HTMLInputElement, value: string) {
  act(() => { input.focus(); });
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => { input.blur(); });
}

function mountSelectedImage(onUpdateImage: ReturnType<typeof vi.fn>) {
  const image: SketchImage = {
    id: "img-1",
    name: "photo.png",
    dataUrl: ONE_PIXEL_PNG,
    pixelWidth: 400,
    pixelHeight: 200,
    x: 0,
    z: 0,
    width: 80,
    depth: 40,
    opacity: 0.55,
    lockAspect: true,
  };
  const profile: SketchProfile = { points: [], segments: [], images: [image] };
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(createElement(SketchWorkspace, {
      profile,
      referenceShapes: [],
      tool: "select" as SketchTool,
      activePointId: null,
      selected: { kind: "image", id: "img-1" } as SketchSelection,
      measurement: null,
      pendingMeasurementStart: null,
      onPlanePoint: vi.fn(),
      onAddPrimitive: vi.fn(),
      onPointPress: vi.fn(),
      onSelectSegment: vi.fn(),
      onSelectMany: vi.fn(),
      onToggleSelect: vi.fn(),
      onSelectImage: vi.fn(),
      onUpdateImage,
      onDeleteImage: vi.fn(),
      onDeletePoint: vi.fn(),
      onDeleteSegment: vi.fn(),
      onMovePoint: vi.fn(),
      onTransformPoints: vi.fn(),
      onMoveHandle: vi.fn(),
      onInsertPoint: vi.fn(),
      onSetPointMode: vi.fn(),
      onClearMeasurement: vi.fn(),
      onMeasureTool: vi.fn(),
    }));
  });
  return host;
}

describe("audit gp26-05: sketch image slider drag undo coalescing (#2914)", () => {
  it("coalesces a brightness slider drag into one keyRunKey, separates a second drag, and keeps typed edits separate", () => {
    const onUpdateImage = vi.fn();
    const el = mountSelectedImage(onUpdateImage);
    const brightnessRange = el.querySelector<HTMLInputElement>('.sketch-image-range input[type="range"][min="-100"][max="100"]');
    expect(brightnessRange).not.toBeNull();

    // First drag: 3 steps share one keyRunKey.
    act(() => { brightnessRange!.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
    setRange(brightnessRange!, "10");
    setRange(brightnessRange!, "20");
    setRange(brightnessRange!, "30");

    expect(onUpdateImage).toHaveBeenCalledTimes(3);
    const key1 = onUpdateImage.mock.calls[0]?.[3];
    const key2 = onUpdateImage.mock.calls[1]?.[3];
    const key3 = onUpdateImage.mock.calls[2]?.[3];
    expect(typeof key1).toBe("string");
    expect(key1).not.toBe("");
    expect(key2).toBe(key1);
    expect(key3).toBe(key1);

    // Second drag: starts a new keyRunKey so it becomes its own undo step.
    act(() => { brightnessRange!.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
    setRange(brightnessRange!, "40");
    const secondDragKey = onUpdateImage.mock.calls[3]?.[3];
    expect(typeof secondDragKey).toBe("string");
    expect(secondDragKey).not.toBe(key1);

    // Typed edit in the number input: no keyRunKey (its own undo step).
    const brightnessText = brightnessRange!.closest("label")!.querySelector<HTMLInputElement>('input[type="text"]')!;
    setText(brightnessText, "-25");
    expect(onUpdateImage).toHaveBeenCalledTimes(5);
    expect(onUpdateImage.mock.calls[4]?.[1]).toEqual({ brightness: -0.25 });
    expect(onUpdateImage.mock.calls[4]?.[3]).toBeUndefined();
  });

  it("coalesces a 150-step contrast drag to 1 history entry and handles undo mid-drag safely", () => {
    const onUpdateImage = vi.fn();
    const el = mountSelectedImage(onUpdateImage);
    const contrastRange = el.querySelector<HTMLInputElement>('.sketch-image-range input[type="range"][min="10"][max="400"]');
    expect(contrastRange).not.toBeNull();

    act(() => { contrastRange!.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
    let history: Array<{ contrast: number }> = [{ contrast: 1 }];
    let keyRun: KeyRun | null = null;
    let now = 10_000;

    for (let pct = 101; pct <= 250; pct += 1) {
      setRange(contrastRange!, String(pct));
      const call = onUpdateImage.mock.calls.at(-1)!;
      const runKey = call[3] as string | undefined;
      const entry = { contrast: (call[1] as Partial<SketchImage>).contrast ?? 1 };
      now += 16;
      const latest = history.at(-1);
      const replace = runKey !== undefined && history.length > 1 && continuesKeyRun(keyRun, runKey, now, latest, true);
      history = replace ? [...history.slice(0, -1), entry] : [...history, entry];
      keyRun = runKey !== undefined ? { key: runKey, at: now, entry } : null;
    }
    expect(history).toHaveLength(2);
    expect(history[1]!.contrast).toBeCloseTo(2.5, 6);

    // Simulate Undo mid-drag (clears keyRun and pops back to initial state), then another slider tick.
    history = history.slice(0, -1);
    keyRun = null;
    setRange(contrastRange!, "251");
    const afterUndoCall = onUpdateImage.mock.calls.at(-1)!;
    const afterUndoKey = afterUndoCall[3] as string | undefined;
    expect(continuesKeyRun(keyRun, afterUndoKey ?? "", now + 16, history.at(-1), true)).toBe(false);
  });
});
