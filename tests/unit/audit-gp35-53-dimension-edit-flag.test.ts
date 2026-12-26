// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TransformOverlay } from "@/components/workplane/TransformOverlay";
import type { EditingCorner, EditingDimension, TransformOverlayState } from "@/components/workplane/transformOverlayTypes";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = () => {};
const spare = new Proxy({}, { get: () => noop }) as Record<string, () => void>;

const wheel = { x: 400, y: 300, radius: 94 };
const plane = { a: 1, b: 0, c: 0, d: 1, x: 400, y: 300 };
const box = {
  id: "shape-1", width: 800, height: 600, guides: [],
  handles: [], rotateHandles: [], slideHandles: [],
  dimensions: {}, alwaysVisibleDimensionKeys: [], pinnedDimensionKeys: [], boreMark: null,
  rotationWheel: wheel, rotationWheels: { x: wheel, y: wheel, z: wheel },
  rotationPlaneCenters: { x: { x: 400, y: 300 }, y: { x: 400, y: 300 }, z: { x: 400, y: 300 } },
  rotationPlanes: { x: plane, y: plane, z: plane }, pivotMarker: null,
} as unknown as TransformOverlayState;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function setInput(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function mountOverlay(editingDimension: EditingDimension, editingCorner: EditingCorner) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const onEditingDimensionChange = vi.fn();
  const onEditingCornerChange = vi.fn();
  act(() => root.render(createElement(TransformOverlay, {
    box, measureKey: null, editingDimension, editingCorner, editingRotation: null, rotationReadout: null,
    showRotationWheel: false, hideSelectionChrome: false, hideDimensionMarks: false, rotationWheelAxis: "y", pinnedRotationWheelView: null,
    onBeginCameraDrag: spare.a, onCameraWheel: spare.a, onBeginTransform: spare.a, onMoveTransform: spare.a, onFinishTransform: spare.a,
    onHoverMeasure: spare.a, onPinMeasure: spare.a, onBeginDimensionEdit: spare.a, onBeginLiftEdit: spare.a, onBeginCornerEdit: spare.a,
    onEditingCornerChange, onCommitCornerEdit: spare.a, onCancelCornerEdit: spare.a,
    onEditingDimensionChange, onCommitDimensionEdit: spare.a, onTabDimensionEdit: spare.a, onCancelDimensionEdit: spare.a,
    onBeginRotationEdit: spare.a, onEditingRotationChange: spare.a, onCommitRotationEdit: spare.a, onCancelRotationEdit: spare.a,
  })));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return { host, onEditingDimensionChange, onEditingCornerChange };
}

describe("Audit gp35-53: dimension and corner fields follow the edit-flag rule", () => {
  it("fires onEditingDimensionChange and onEditingCornerChange on same-text input ('20' over '20')", () => {
    const dim = mountOverlay(
      { key: "width", axis: "width", x: 100, y: 100, value: "20", original: "20" },
      null,
    );
    const dimInput = dim.host.querySelector<HTMLInputElement>("input.dimension-input")!;
    setInput(dimInput, "20");
    expect(dim.onEditingDimensionChange).toHaveBeenCalledTimes(1);
    expect(dim.onEditingDimensionChange).toHaveBeenCalledWith("20");

    const corner = mountOverlay(
      null,
      {
        entries: [
          { key: "w", axis: "width", x: 100, y: 100, value: "20", original: "20" },
          { key: "d", axis: "depth", x: 200, y: 100, value: "30", original: "30" },
        ],
      },
    );
    const inputs = corner.host.querySelectorAll<HTMLInputElement>("input[data-corner-input]");
    expect(inputs).toHaveLength(2);
    setInput(inputs[0], "20");
    expect(corner.onEditingCornerChange).toHaveBeenCalledTimes(1);
    expect(corner.onEditingCornerChange).toHaveBeenCalledWith("width", "20");
  });

  it("gates commitDimensionEdit and commitCornerEdit on edit flags rather than string equality with original", () => {
    const view = readFileSync(resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const part = (from: string, to: string) => {
      const start = view.indexOf(from);
      expect(start, from).toBeGreaterThan(-1);
      const end = view.indexOf(to, start + from.length);
      expect(end, to).toBeGreaterThan(start);
      return view.slice(start, end);
    };

    expect(view).toContain("const dimensionEditedRef = useRef(false);");
    expect(view).toContain("const cornerEditedRef = useRef<Set<\"width\" | \"depth\">>(new Set());");

    const beginDim = part("const beginDimensionEdit = useCallback(", "const beginLiftEdit");
    expect(beginDim).toContain("dimensionEditedRef.current = false;");
    const beginLift = part("const beginLiftEdit = useCallback(", "// The patch a typed width");
    expect(beginLift).toContain("dimensionEditedRef.current = false;");
    const commitDim = part("const commitDimensionEdit = useCallback(", "const tabDimensionTimerRef");
    expect(commitDim).toContain("const edited = dimensionEditedRef.current;");
    expect(commitDim).toContain("dimensionEditedRef.current = false;");
    expect(commitDim).toContain("if (!edited) {");
    expect(commitDim).not.toContain("edit.value.trim() === edit.original.trim()");

    const beginCorner = part("const beginCornerEdit = useCallback(", "const commitCornerEdit");
    expect(beginCorner).toContain("cornerEditedRef.current.clear();");
    const commitCorner = part("const commitCornerEdit = useCallback(", "useEffect(");
    expect(commitCorner).toContain("cornerEditedRef.current");
    expect(commitCorner).not.toContain("entry.value.trim() !== entry.original");
    expect(commitCorner).not.toContain("entry.value.trim() === entry.original");

    const cancelCorner = part("const cancelCornerEdit = useCallback(", "const cancelDimensionEdit");
    expect(cancelCorner).toContain("cornerEditedRef.current.clear();");
    const cancelDim = part("const cancelDimensionEdit = useCallback(", "const beginRulerDimensionEdit");
    expect(cancelDim).toContain("dimensionEditedRef.current = false;");
  });
});
