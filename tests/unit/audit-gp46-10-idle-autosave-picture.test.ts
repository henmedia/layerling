// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INPUT_PAUSE_MAX_MS, INPUT_PAUSE_MS, noteUserInput, scheduleWhenIdle, waitForInputPause, watchUserInput } from "@/lib/inputPause";

describe("Audit gp46-10: autosave picture waits for page idle and is never lost on closing", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.advanceTimersByTime(60_000);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("defers idle work while clicks arrive and runs once the page is quiet and idle", async () => {
    const idleQueue: Array<() => void> = [];
    const ric = vi.fn((cb: IdleRequestCallback) => {
      idleQueue.push(() => cb({ didTimeout: false, timeRemaining: () => 50 }));
      return idleQueue.length;
    });
    const cic = vi.fn();
    vi.stubGlobal("requestIdleCallback", ric);
    vi.stubGlobal("cancelIdleCallback", cic);

    let runs = 0;
    noteUserInput();
    const cancel = scheduleWhenIdle(() => {
      runs += 1;
    });

    // Still inside the click quiet window: neither run nor idle scheduled yet.
    await vi.advanceTimersByTimeAsync(INPUT_PAUSE_MS - 100);
    expect(runs).toBe(0);
    expect(ric).toHaveBeenCalledTimes(0);

    // Another click restarts the quiet window.
    window.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    window.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    await vi.advanceTimersByTimeAsync(INPUT_PAUSE_MS - 100);
    expect(runs).toBe(0);
    expect(ric).toHaveBeenCalledTimes(0);

    // Once quiet, requestIdleCallback is scheduled.
    await vi.advanceTimersByTimeAsync(150);
    expect(ric).toHaveBeenCalledTimes(1);
    expect(runs).toBe(0);

    // If a click arrives before the idle callback fires, it yields instead of running inside the click.
    noteUserInput();
    idleQueue.shift()!();
    expect(runs).toBe(0);

    // After the new quiet window + idle callback, it runs once.
    await vi.advanceTimersByTimeAsync(INPUT_PAUSE_MS + 50);
    expect(ric).toHaveBeenCalledTimes(2);
    idleQueue.shift()!();
    expect(runs).toBe(1);
    cancel();
  });

  it("holds off while a pointer button stays pressed down and cleans up cleanly on cancel", async () => {
    const ric = vi.fn();
    const cic = vi.fn();
    vi.stubGlobal("requestIdleCallback", ric);
    vi.stubGlobal("cancelIdleCallback", cic);

    let runs = 0;
    const cancel = scheduleWhenIdle(() => {
      runs += 1;
    });
    // Pointer held down stationary past INPUT_PAUSE_MS.
    const down = new Event("pointerdown") as Event & { pointerId: number };
    down.pointerId = 7;
    window.dispatchEvent(down);
    await vi.advanceTimersByTimeAsync(INPUT_PAUSE_MS + 500);
    expect(runs).toBe(0);
    expect(ric).toHaveBeenCalledTimes(0);

    cancel();
    const up = new Event("pointerup") as Event & { pointerId: number };
    up.pointerId = 7;
    window.dispatchEvent(up);
    await vi.advanceTimersByTimeAsync(INPUT_PAUSE_MAX_MS + 1000);
    expect(runs).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("wires idle scheduling into LayerlingEditor autosave captures while flushing immediately on close", () => {
    const editor = readFileSync(path.resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const thumbStart = editor.indexOf("const scheduleCapture = () => {");
    const thumbEnd = editor.indexOf("const captureTimer = window.setTimeout(", thumbStart);
    expect(thumbStart).toBeGreaterThan(-1);
    expect(thumbEnd).toBeGreaterThan(thumbStart);
    const thumbBlock = editor.slice(thumbStart, thumbEnd);
    expect(thumbBlock).toContain("scheduleWhenIdle(");
    expect(thumbBlock).toContain("projectInteractionActiveRef.current");

    // The save to the server does not wait: changes are safe sooner.
    const retryStart = editor.indexOf("const scheduleServerSaveRetry = useCallback(");
    const retryEnd = editor.indexOf("const saveToServerNow = useCallback(", retryStart);
    expect(editor.slice(retryStart, retryEnd)).not.toContain("scheduleWhenIdle(");

    // Closing flushes immediately without waiting for idle.
    const leaveStart = editor.indexOf("const leaveEditor = useCallback(");
    const leaveEnd = editor.indexOf("const leaveToDashboard = useCallback(", leaveStart);
    const leaveBlock = editor.slice(leaveStart, leaveEnd);
    expect(leaveBlock).toContain("clearServerSaveSchedule();");
    expect(leaveBlock).toContain("flushProjectSnapshot({ evenIfUnchanged: true });");
  });

  it("does not hold a save back for a button whose release was lost", async () => {
    vi.useFakeTimers();
    try {
      watchUserInput();
      window.dispatchEvent(Object.assign(new Event("pointerdown"), { pointerId: 77 }));
      let saved = false;
      void waitForInputPause(400, 6000).then(() => { saved = true; });
      await vi.advanceTimersByTimeAsync(1000);
      expect(saved).toBe(true);
    } finally {
      window.dispatchEvent(Object.assign(new Event("pointerup"), { pointerId: 77 }));
      vi.useRealTimers();
    }
  });
});
