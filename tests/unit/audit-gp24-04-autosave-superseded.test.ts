// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveWithLessHistoryIfNeeded } from "@/lib/historyTrim";
import { INPUT_PAUSE_MS, noteUserInput, waitForInputPause } from "@/lib/inputPause";
import { retryQuotaWrite } from "@/lib/saveFailureDiagnosis";

describe("Audit gp24-04: superseded autosaves and pagehide/visibility flushes", () => {
  const quota = new DOMException("", "QuotaExceededError");
  const tooLarge = new Error("Project data exceeds the 64 MB project file limit.");
  const bytes = new Uint8Array(64);
  let visibility = "visible";

  beforeEach(() => {
    vi.useFakeTimers();
    visibility = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibility,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("stops immediately without packing smaller histories when superseded during a too-large pack", async () => {
    let stale = false;
    const pack = vi.fn(async () => {
      stale = true;
      throw tooLarge;
    });
    const write = vi.fn(async () => {});

    await expect(
      saveWithLessHistoryIfNeeded(
        ["s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7"],
        7,
        pack,
        retryQuotaWrite(write, () => stale, vi.fn()),
        () => stale,
      ),
    ).rejects.toThrow();

    expect(pack).toHaveBeenCalledTimes(1);
    expect(write).not.toHaveBeenCalled();
  });

  it("still trims history identically when not superseded", async () => {
    const written: string[][] = [];
    const result = await saveWithLessHistoryIfNeeded(
      ["s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7"],
      7,
      async (kept) => {
        if (kept.length > 2) throw tooLarge;
        return kept;
      },
      async (kept) => {
        written.push(kept);
      },
      () => false,
    );
    expect(result).toEqual({ historyTrimmed: { kept: 2, total: 8 } });
    expect(written).toEqual([["s6", "s7"]]);
  });

  it("finishes the retry wait immediately on pagehide even while visibilityState is still visible", async () => {
    const write = vi.fn(async () => {}).mockRejectedValueOnce(quota);
    const save = retryQuotaWrite(write, () => false, vi.fn())(bytes);
    await vi.advanceTimersByTimeAsync(1);
    expect(write).toHaveBeenCalledTimes(1);

    // Reload/navigation can fire pagehide while visibilityState is still "visible".
    window.dispatchEvent(new Event("pagehide"));
    await save;
    expect(write).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("resolves waitForInputPause immediately on pagehide even while visibilityState is still visible", async () => {
    vi.advanceTimersByTime(60_000);
    noteUserInput();
    let done = false;
    const pending = waitForInputPause().then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(100);
    expect(done).toBe(false);

    window.dispatchEvent(new Event("pagehide"));
    await pending;
    expect(done).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("still waits the full INPUT_PAUSE_MS when no pagehide or visibilitychange occurs", async () => {
    vi.advanceTimersByTime(60_000);
    noteUserInput();
    let done = false;
    void waitForInputPause().then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(INPUT_PAUSE_MS - 50);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(done).toBe(true);
  });

  it("wires superseded into saveWithLessHistoryIfNeeded and flushes requestIdleCallback on hide/pagehide in page.tsx", () => {
    const pageSource = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const saveStart = pageSource.indexOf("async function saveProjectShapes(");
    const saveEnd = pageSource.indexOf("async function writeProjectPackage(", saveStart);
    expect(saveStart).toBeGreaterThan(-1);
    expect(saveEnd).toBeGreaterThan(saveStart);
    const saveBody = pageSource.slice(saveStart, saveEnd);
    expect(saveBody).toMatch(/saveWithLessHistoryIfNeeded\([\s\S]*superseded\s*,?\s*\)/);

    const idleStart = pageSource.indexOf("function saveProjectShapesWhenIdle(");
    const idleEnd = pageSource.indexOf("async function deleteProjectShapes(", idleStart);
    expect(idleStart).toBeGreaterThan(-1);
    expect(idleEnd).toBeGreaterThan(idleStart);
    const idleBody = pageSource.slice(idleStart, idleEnd);
    expect(idleBody).toContain("cancelIdleCallback");
    expect(idleBody).toContain('"visibilitychange"');
    expect(idleBody).toContain('"pagehide"');
  });
});
