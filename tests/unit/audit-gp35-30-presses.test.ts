// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { whenPointerLifts } from "@/lib/pressFollowUp";

const viewport = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");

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
    const keys = between(viewport, "isLetterPressed(event, \"w\")", "} else if (key === \"f\" && (event.ctrlKey");
    expect(viewport).toContain("const dragging = Boolean(transformRef.current || dragRef.current || marqueeRef.current);");
    expect(viewport).toContain("} else if (!editsHeld && !dragging && event.altKey && !event.ctrlKey && !event.metaKey && isLetterPressed(event, \"w\")) {");
    expect(keys).toContain("} else if (!editsHeld && !dragging && key === \"w\"");
  });
});
