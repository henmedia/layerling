// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clickIfWiggle, endedNearStart, noteDragOver, noteDragStart, WIGGLE_CLICK_MS } from "@/lib/wiggleClick";

describe("audit gp26-06: wiggleClick cleanup and Escape cancellation (#2920)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Ensure a clean baseline if a previous test left state behind.
    endedNearStart({ clientX: 0, clientY: 0 });
  });

  afterEach(() => {
    endedNearStart({ clientX: 0, clientY: 0 });
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("removes the capture dragover listener and clears state if the dragged tile unmounts without dragend", () => {
    const addSpy = vi.spyOn(window, "addEventListener");
    const removeSpy = vi.spyOn(window, "removeEventListener");

    noteDragStart({ clientX: 100, clientY: 100 }, 1000);
    const addedDragover = addSpy.mock.calls.filter(([type, , capture]) => type === "dragover" && capture === true);
    expect(addedDragover.length).toBeGreaterThanOrEqual(1);

    // Tile unmounts mid-drag: no dragend fires. Past WIGGLE_CLICK_MS + grace, listeners must be detached.
    vi.advanceTimersByTime(WIGGLE_CLICK_MS + 100);
    const removedDragover = removeSpy.mock.calls.filter(([type, , capture]) => type === "dragover" && capture === true);
    expect(removedDragover.length).toBeGreaterThanOrEqual(1);
    expect(endedNearStart({ clientX: 102, clientY: 102 }, 1100)).toBe(false);
  });

  it("also detaches listeners immediately when a pointerdown occurs after an unmounted drag", () => {
    const removeSpy = vi.spyOn(window, "removeEventListener");

    noteDragStart({ clientX: 100, clientY: 100 }, 1000);
    window.dispatchEvent(new Event("pointerdown"));

    const removedDragover = removeSpy.mock.calls.filter(([type, , capture]) => type === "dragover" && capture === true);
    expect(removedDragover.length).toBeGreaterThanOrEqual(1);
    expect(endedNearStart({ clientX: 102, clientY: 102 }, 1100)).toBe(false);
  });

  it("detaches the capture dragover listener as soon as the drag strays beyond WIGGLE_CLICK_PX", () => {
    const removeSpy = vi.spyOn(window, "removeEventListener");

    noteDragStart({ clientX: 100, clientY: 100 }, 1000);
    noteDragOver({ clientX: 300, clientY: 100 });

    const removedDragover = removeSpy.mock.calls.filter(([type, , capture]) => type === "dragover" && capture === true);
    expect(removedDragover.length).toBeGreaterThanOrEqual(1);
    expect(endedNearStart({ clientX: 100, clientY: 100 }, 1100)).toBe(false);
  });

  it("does not click when Escape cancels a quick drag within WIGGLE_CLICK_PX and WIGGLE_CLICK_MS", () => {
    let clicks = 0;
    noteDragStart({ clientX: 100, clientY: 100 }, 1000);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    clickIfWiggle({
      clientX: 104,
      clientY: 103,
      dataTransfer: { dropEffect: "none" },
      currentTarget: { click: () => { clicks += 1; } },
    });
    expect(clicks).toBe(0);
  });

  it("still clicks a normal short shaky drag that neither strayed nor was cancelled", () => {
    let clicks = 0;
    noteDragStart({ clientX: 100, clientY: 100 }, 1000);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
    noteDragOver({ clientX: 105, clientY: 102 });

    expect(endedNearStart({ clientX: 106, clientY: 103 }, 1200)).toBe(true);
    noteDragStart({ clientX: 100, clientY: 100 });
    clickIfWiggle({
      clientX: 106,
      clientY: 103,
      dataTransfer: { dropEffect: "none" },
      currentTarget: { click: () => { clicks += 1; } },
    });
    expect(clicks).toBe(1);
  });
});
