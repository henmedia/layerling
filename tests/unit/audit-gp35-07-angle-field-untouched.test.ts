// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TransformOverlay } from "@/components/workplane/TransformOverlay";
import type { EditingRotation, TransformOverlayState } from "@/components/workplane/transformOverlayTypes";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const noop = () => {};
const spare = new Proxy({}, { get: () => noop }) as Record<string, () => void>;

const wheel = { x: 400, y: 300, radius: 94 };
const plane = { a: 94, b: 0, c: 0, d: 94, x: 400, y: 300 };
const box = {
  id: "shape-1", width: 800, height: 600, guides: [],
  handles: [],
  rotateHandles: [{ key: "rotate-bottom", className: "screen-bottom axis-z", x: 300, y: 500, arc: "", heads: "", room: 116 }],
  slideHandles: [], dimensions: {}, alwaysVisibleDimensionKeys: [], pinnedDimensionKeys: [], boreMark: null,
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

function mountRotationHarness(initial: string, onCommitValue: (value: string, tickTurn?: number) => void) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  let externalAngle = Number(initial);

  function Harness() {
    const editedRef = useRef(false);
    const [editing, setEditing] = useState<EditingRotation>({
      axis: "y",
      handleKey: "rotate-bottom",
      x: 300,
      y: 300,
      value: initial,
      original: initial,
    });
    return createElement(TransformOverlay, {
      box, measureKey: null, editingDimension: null, editingCorner: null, editingRotation: editing, rotationReadout: null,
      showRotationWheel: true, hideSelectionChrome: false, hideDimensionMarks: false, rotationWheelAxis: "y", pinnedRotationWheelView: null,
      onBeginCameraDrag: spare.a, onCameraWheel: spare.a, onBeginTransform: spare.a, onMoveTransform: spare.a, onFinishTransform: spare.a,
      onHoverMeasure: spare.a, onPinMeasure: spare.a, onBeginDimensionEdit: spare.a, onBeginLiftEdit: spare.a, onBeginCornerEdit: spare.a,
      onEditingCornerChange: spare.a, onCommitCornerEdit: spare.a, onCancelCornerEdit: spare.a,
      onEditingDimensionChange: spare.a, onCommitDimensionEdit: spare.a, onTabDimensionEdit: spare.a, onCancelDimensionEdit: spare.a,
      onBeginRotationEdit: spare.a,
      onEditingRotationChange: (value: string) => {
        editedRef.current = true;
        setEditing((cur) => (cur ? { ...cur, value } : cur));
      },
      onCommitRotationEdit: () => {
        const edited = editedRef.current;
        editedRef.current = false;
        if (editing && edited) {
          externalAngle = Number(editing.value);
          onCommitValue(editing.value);
        }
        setEditing(null);
      },
      onTurnToTick: (tickTurn: number) => {
        editedRef.current = false;
        externalAngle += tickTurn;
        onCommitValue(String(externalAngle), tickTurn);
        setEditing(null);
      },
      onCancelRotationEdit: () => {
        editedRef.current = false;
        setEditing(null);
      },
    });
  }

  act(() => root.render(createElement(Harness)));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return {
    host,
    turnExternally: (deg: number) => { externalAngle = deg; },
    currentAngle: () => externalAngle,
  };
}

describe("Audit gp35-07 / gp35-53: rotation angle field edit-flag rule", () => {
  it("writes nothing when untouched after an external turn, writes typed same-text (including '0' over '0' via input), and still commits wheel ticks", () => {
    // 1. Untouched after external turn: 10 -> externally 50 -> Enter writes nothing.
    const commit1 = vi.fn();
    const h1 = mountRotationHarness("10", commit1);
    h1.turnExternally(50);
    const input1 = h1.host.querySelector<HTMLInputElement>(".rotation-edit input")!;
    act(() => { input1.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(commit1).not.toHaveBeenCalled();
    expect(h1.currentAngle()).toBe(50);

    // 2. Typing "0" over selected "0" via input event after external turn to 45 -> must fire onEditingRotationChange and commit "0".
    const commit2 = vi.fn();
    const h2 = mountRotationHarness("0", commit2);
    h2.turnExternally(45);
    const input2 = h2.host.querySelector<HTMLInputElement>(".rotation-edit input")!;
    setInput(input2, "0");
    act(() => { input2.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
    expect(commit2).toHaveBeenCalledTimes(1);
    expect(commit2).toHaveBeenCalledWith("0");
    expect(h2.currentAngle()).toBe(0);

    // 3. Editing 10 -> 20 -> 10 after external turn to 50 -> must commit "10".
    const commit3 = vi.fn();
    const h3 = mountRotationHarness("10", commit3);
    h3.turnExternally(50);
    const input3 = h3.host.querySelector<HTMLInputElement>(".rotation-edit input")!;
    setInput(input3, "20");
    setInput(input3, "10");
    act(() => input3.blur());
    expect(commit3).toHaveBeenCalledTimes(1);
    expect(commit3).toHaveBeenCalledWith("10");
    expect(h3.currentAngle()).toBe(10);

    // 4. Wheel tick click still commits even when input was never edited.
    const commit4 = vi.fn();
    const h4 = mountRotationHarness("10", commit4);
    const tick = h4.host.querySelector<SVGElement>(".rotation-tick-target")!;
    expect(tick).toBeTruthy();
    act(() => { tick.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
    expect(commit4).toHaveBeenCalledTimes(1);
    expect(typeof commit4.mock.calls[0][1]).toBe("number");
  });

  it("wires rotationEditedRef in WorkplaneViewport instead of comparing edit.value against edit.original", () => {
    const view = readFileSync(resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const part = (from: string, to: string) => {
      const start = view.indexOf(from);
      expect(start, from).toBeGreaterThan(-1);
      const end = view.indexOf(to, start + from.length);
      expect(end, to).toBeGreaterThan(start);
      return view.slice(start, end);
    };
    expect(view).toContain("const rotationEditedRef = useRef(false);");
    const begin = part("const beginRotationEdit = useCallback(", "const commitRotationEdit");
    expect(begin).toContain("rotationEditedRef.current = false;");
    const commit = part("const commitRotationEdit = useCallback(", "useEffect(");
    expect(commit).toContain("const edited = rotationEditedRef.current;");
    expect(commit).toContain("rotationEditedRef.current = false;");
    expect(commit).toContain("const untouched = tickTurn === undefined && !edited;");
    expect(commit).not.toContain("edit.value.trim() === edit.original?.trim()");
    const cancel = part("const cancelRotationEdit = useCallback(", "const pickShape");
    expect(cancel).toContain("rotationEditedRef.current = false;");
    const prop = part("onEditingRotationChange={", "onCommitRotationEdit={");
    expect(prop).toContain("rotationEditedRef.current = true;");
  });
});
