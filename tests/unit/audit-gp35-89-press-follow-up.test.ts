// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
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

const setVisibility = (state: DocumentVisibilityState) => {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
};

afterEach(() => {
  setVisibility("visible");
  vi.restoreAllMocks();
});

describe("Audit gp35-89: whenPointerLifts settles on blur/visibilitychange and cleans up on unmount", () => {
  it("still settles once on matching pointerup and removes blur/visibility listeners too", () => {
    const done = vi.fn();
    const removeWindow = vi.spyOn(window, "removeEventListener");
    const removeDoc = vi.spyOn(document, "removeEventListener");
    const cleanup = whenPointerLifts(10, done);

    lift("pointerup", 99);
    expect(done).not.toHaveBeenCalled();

    lift("pointerup", 10);
    expect(done).toHaveBeenCalledTimes(1);
    expect(removeWindow).toHaveBeenCalledWith("blur", expect.any(Function));
    expect(removeDoc).toHaveBeenCalledWith("visibilitychange", expect.any(Function));

    window.dispatchEvent(new Event("blur"));
    setVisibility("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    cleanup();
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("settles once on window blur and removes its listeners", () => {
    const done = vi.fn();
    const removeWindow = vi.spyOn(window, "removeEventListener");
    const removeDoc = vi.spyOn(document, "removeEventListener");
    whenPointerLifts(11, done);

    window.dispatchEvent(new Event("blur"));
    expect(done).toHaveBeenCalledTimes(1);

    lift("pointerup", 11);
    lift("pointercancel", 11);
    setVisibility("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(done).toHaveBeenCalledTimes(1);
    expect(removeWindow).toHaveBeenCalledWith("pointerup", expect.any(Function), true);
    expect(removeWindow).toHaveBeenCalledWith("pointercancel", expect.any(Function), true);
    expect(removeWindow).toHaveBeenCalledWith("blur", expect.any(Function));
    expect(removeDoc).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
  });

  it("ignores visibilitychange while visible and settles once when hidden", () => {
    const done = vi.fn();
    setVisibility("visible");
    whenPointerLifts(12, done);

    document.dispatchEvent(new Event("visibilitychange"));
    expect(done).not.toHaveBeenCalled();

    setVisibility("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(done).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event("blur"));
    lift("pointerup", 12);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("returns a cleanup that removes all listeners without calling done", () => {
    const done = vi.fn();
    const cleanup = whenPointerLifts(13, done);
    expect(typeof cleanup).toBe("function");

    cleanup();
    lift("pointerup", 13);
    lift("pointercancel", 13);
    window.dispatchEvent(new Event("blur"));
    setVisibility("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(done).not.toHaveBeenCalled();
  });

  it("stores and calls the whenPointerLifts cleanup in WorkplaneViewport on unmount", () => {
    const timer = between(
      viewport,
      "const timer = window.setTimeout(() => {\n      if (longPressRef.current?.pointerId !== pointerId) return;",
      "}, LONG_PRESS_MS);",
    );
    expect(timer).toContain("longPressLiftCleanupRef.current = whenPointerLifts(pointerId, () => {");
    const unmountEffect = between(viewport, "useEffect(() =>", "// A finger that lifts on an element that has gone from the page");
    expect(unmountEffect).toContain("cancelLongPress()");
    expect(unmountEffect).toContain("longPressLiftCleanupRef.current?.()");
    // cancelLongPress runs on blur inside clearTouches before whenPointerLifts' blur listener, so it must not cancel the lift waiter.
    const cancelFn = between(viewport, "const cancelLongPress = useCallback(() => {", "const beginLongPress = useCallback(");
    expect(cancelFn).not.toContain("longPressLiftCleanupRef");
  });
});
