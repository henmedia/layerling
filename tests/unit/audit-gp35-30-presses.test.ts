// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { isSecondPress, whenPointerLifts } from "@/lib/pressFollowUp";

const viewport = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
const sketch = readFileSync("apps/web/src/components/SketchWorkspace.tsx", "utf8");

function between(source: string, from: string, to: string) {
  const start = source.indexOf(from);
  expect(start, from).toBeGreaterThan(-1);
  const end = source.indexOf(to, start + from.length);
  expect(end, to).toBeGreaterThan(start);
  return source.slice(start, end);
}

const lift = (type: string, pointerId: number) => {
  const event = new Event(type) as Event & { pointerId: number };
  event.pointerId = pointerId;
  window.dispatchEvent(event);
};

describe("Audit gp35-30: the camera after a long press on a body", () => {
  it.each(["pointerup", "pointercancel"])("comes back once, when that finger ends with %s", (type) => {
    const done = vi.fn();
    whenPointerLifts(7, done);
    lift(type, 8);
    expect(done).not.toHaveBeenCalled();
    lift(type, 7);
    lift("pointerup", 7);
    lift("pointercancel", 7);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("is switched on by the long press that dropped the drag, not before the finger lifts", () => {
    const timer = between(viewport, "const timer = window.setTimeout(() => {\n      if (longPressRef.current?.pointerId !== pointerId) return;", "}, LONG_PRESS_MS);");
    const wait = between(timer, "whenPointerLifts(pointerId, () => {", "});");
    expect(wait).toContain("controls.enabled = true");
    expect(timer.split("controls.enabled = true")).toHaveLength(2);
    // Asked before the drag is dropped, or there is none left to ask about.
    expect(timer.indexOf("const heldCamera = ")).toBeLessThan(timer.indexOf("cancelGestureForCameraRef.current()"));
  });
});

describe("Audit gp35-30: W while something is dragged", () => {
  it("neither opens the workplane tool nor puts the workplane back", () => {
    const guard = between(viewport, "const editsHeld = editorEditKeysHeld();", "if (event.key === \"Escape\"");
    expect(guard).toContain("const dragging = Boolean(");
    expect(guard).toContain("transformRef.current || dragRef.current || marqueeRef.current");
    const keys = between(viewport, "isLetterPressed(event, \"w\")", "} else if (key === \"f\" && (event.ctrlKey");
    expect(viewport).toContain("} else if (!editsHeld && !dragging && event.altKey && !event.ctrlKey && !event.metaKey && isLetterPressed(event, \"w\")) {");
    expect(keys).toContain("} else if (!editsHeld && !dragging && key === \"w\"");
  });
});

describe("Audit gp35-30: a double click closes the magnetic lasso", () => {
  it("is told by the time and place of the presses: pointerdown carries no click count", () => {
    const first = { x: 100, y: 100, at: 1000 };
    expect(isSecondPress(null, first, 6)).toBe(false);
    expect(isSecondPress(first, { x: 103, y: 101, at: 1200 }, 6)).toBe(true);
    // Too late, or another spot: two clicks.
    expect(isSecondPress(first, { x: 100, y: 100, at: 1450 }, 6)).toBe(false);
    expect(isSecondPress(first, { x: 107, y: 100, at: 1100 }, 6)).toBe(false);
  });

  it("is asked for by both lassos, and by neither through event.detail", () => {
    const paint = between(viewport, "if (paint.mode === \"magnet\") {", "if (paint.mode === \"lasso\") {");
    const trace = between(sketch, "// Trace's Cut away and magnetic lasso:", "// Trace's Pick areas:");
    for (const block of [paint, trace]) {
      expect(block).toContain("isSecondPress(");
      expect(block).not.toContain("event.detail");
    }
  });
});

describe("Audit gp35-30: the slicer scheme beside the painted body", () => {
  it("turns the view with the brush and the circle too, and a click still says that it met nothing", () => {
    const brush = between(viewport, "if (paint.mode === \"brush\" || paint.mode === \"circle\") {", "capturePointer(event.currentTarget");
    expect(brush).toContain("if (!turnInTool(missed)) missed();");
    expect(brush).toContain("if (paint.mode === \"circle\") onPaintPickRef.current?.(null);");
  });
});

describe("Audit gp35-30: the pointer leaves the view", () => {
  it("takes the hover marks of the section measure and the protractor with it", () => {
    const leave = between(viewport, "const handlePointerLeave = useCallback(", "const finishDrag = useCallback(");
    expect(leave).toContain("sectionMeasureRef.current = { ...sectionMeasureRef.current, hover: null };");
    expect(leave).toContain("storeProtractorModel({ ...protractorModelRef.current, hoverPoint: null, hoverFace: null });");
  });
});
