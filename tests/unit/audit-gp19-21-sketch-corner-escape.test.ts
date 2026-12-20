// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace } from "@/components/SketchWorkspace";
import { escapeWasHandled } from "@/lib/escapeHandled";
import type { SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.PointerEvent ??= class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? "mouse";
    }
  };
  const matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse() { return matrix; } };
  const element = Element.prototype as unknown as Record<string, unknown>;
  element.hasPointerCapture ??= () => false;
  element.setPointerCapture ??= () => undefined;
  element.releasePointerCapture ??= () => undefined;
  const proto = SVGElement.prototype as unknown as Record<string, unknown>;
  proto.getScreenCTM ??= () => matrix;
  proto.createSVGPoint ??= () => ({ x: 0, y: 0, matrixTransform(this: { x: number; y: number }) { return { x: this.x, y: this.y }; } });
  Object.defineProperty(proto, "points", { value: { appendItem() {} }, configurable: true });
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
});

describe("Audit gp19-21: SketchWorkspace corner fillet/chamfer dialog Escape handling", () => {
  const profile = {
    points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 20, z: 0 }, { id: "c", x: 20, z: 20 }],
    segments: [{ id: "s1", startId: "a", endId: "b", kind: "line" }, { id: "s2", startId: "b", endId: "c", kind: "line" }],
  } as unknown as SketchProfile;

  let cleanup: (() => void) | null = null;
  afterEach(() => {
    cleanup?.();
    cleanup = null;
  });

  function mount(cornerDialog: "fillet" | "chamfer" | null = "fillet") {
    const onCornerDialogChange = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const props = {
      profile,
      referenceShapes: [],
      tool: "select" as const,
      activePointId: null,
      selected: { kind: "point", id: "b" },
      cornerDialog,
      onCornerDialogChange,
      onApplyFillet: vi.fn(),
      onApplyChamfer: vi.fn(),
      measurement: null,
      pendingMeasurementStart: null,
      onAddPrimitive: vi.fn(),
      onSelectMany: vi.fn(),
      onSelectImage: vi.fn(),
      onDeleteImage: vi.fn(),
      onMovePoint: vi.fn(),
      onInsertPoint: vi.fn(),
      onSetPointMode: vi.fn(),
      onClearMeasurement: vi.fn(),
      onMeasureTool: vi.fn(),
      onPointPress: vi.fn(),
      onSelectSegment: vi.fn(),
      onToggleSelect: vi.fn(),
      onDeletePoint: vi.fn(),
      onDeleteSegment: vi.fn(),
    };
    act(() => root.render(h(SketchWorkspace, props as never)));
    onCornerDialogChange.mockClear();
    cleanup = () => {
      act(() => root.unmount());
      host.remove();
    };
    return { host, onCornerDialogChange };
  }

  it("closes only the corner dialog and marks Escape handled when focus is on a dialog button", () => {
    const { host, onCornerDialogChange } = mount("fillet");
    const submit = host.querySelector<HTMLButtonElement>(".sketch-corner-submit");
    expect(submit).not.toBeNull();
    submit!.focus();

    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { submit!.dispatchEvent(event); });

    expect(onCornerDialogChange).toHaveBeenCalledWith(null);
    expect(escapeWasHandled(event)).toBe(true);
  });

  it("ignores Escape while IME is composing inside the corner input", () => {
    const { host, onCornerDialogChange } = mount("fillet");
    const input = host.querySelector<HTMLInputElement>(".sketch-corner-input");
    expect(input).not.toBeNull();
    input!.focus();

    const event = new KeyboardEvent("keydown", { key: "Escape", isComposing: true, bubbles: true, cancelable: true });
    act(() => { input!.dispatchEvent(event); });

    expect(onCornerDialogChange).not.toHaveBeenCalled();
  });

  it("marks Escape handled when pressed inside the corner input", () => {
    const { host, onCornerDialogChange } = mount("chamfer");
    const input = host.querySelector<HTMLInputElement>(".sketch-corner-input");
    expect(input).not.toBeNull();
    input!.focus();

    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { input!.dispatchEvent(event); });

    expect(onCornerDialogChange).toHaveBeenCalledWith(null);
    expect(escapeWasHandled(event)).toBe(true);
  });
});
