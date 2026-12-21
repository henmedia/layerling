// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveWithLessHistoryIfNeeded } from "@/lib/historyTrim";
import { retryQuotaWrite } from "@/lib/saveFailureDiagnosis";

describe("Audit gp25-02 (a): retryQuotaWrite for direct saveProjectShapes callers and batch restoreBackup guard", () => {
  const quota = new DOMException("", "QuotaExceededError");
  const bytes = new Uint8Array(128);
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

  it("calls onRetryFailed after a persistent quota retry fails so batch callers stop waiting 350 ms per design", async () => {
    const onRetryFailed = vi.fn();
    let allowQuotaRetry = true;
    const write = vi.fn(async () => {
      throw quota;
    });
    const report = vi.fn();

    const start = Date.now();
    let totalFailed = 0;
    for (let i = 0; i < 20; i += 1) {
      const runner = allowQuotaRetry
        ? retryQuotaWrite(write, () => false, report, {
            onRetryFailed: () => {
              onRetryFailed();
              allowQuotaRetry = false;
            },
          })
        : write;
      const attempt = saveWithLessHistoryIfNeeded(["s0", "s1"], 1, async (h) => new Uint8Array(h.length), runner);
      const handled = attempt.catch(() => {
        totalFailed += 1;
      });
      await vi.runAllTimersAsync();
      await handled;
    }
    const elapsedMs = Date.now() - start;

    expect(totalFailed).toBe(20);
    expect(onRetryFailed).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledTimes(1);
    // 20 designs with 2-step history: design #1 writes full (fail) + retry full (fail, 350 ms) + trimmed (fail) = 3 writes;
    // designs #2..#20 skip the 350 ms retry: 19 * (full + trimmed) = 38 writes -> 41 total, only 350 ms waited instead of 7000 ms.
    expect(write).toHaveBeenCalledTimes(41);
    expect(elapsedMs).toBe(350);
  });

  it("still recovers a single transient QuotaExceededError inside a 20-design batch without losing history", async () => {
    const onRetryFailed = vi.fn();
    let allowQuotaRetry = true;
    let transientFired = false;
    const results: Array<{ historyTrimmed?: { kept: number; total: number } }> = [];

    for (let i = 0; i < 20; i += 1) {
      const write = vi.fn(async () => {
        if (i === 5 && !transientFired) {
          transientFired = true;
          throw quota;
        }
      });
      const runner = allowQuotaRetry
        ? retryQuotaWrite(write, () => false, vi.fn(), {
            onRetryFailed: () => {
              onRetryFailed();
              allowQuotaRetry = false;
            },
          })
        : write;
      const pending = saveWithLessHistoryIfNeeded(["s0", "s1", "s2"], 2, async () => bytes, runner);
      await vi.runAllTimersAsync();
      results.push(await pending);
    }

    expect(onRetryFailed).not.toHaveBeenCalled();
    expect(allowQuotaRetry).toBe(true);
    expect(results).toHaveLength(20);
    expect(results.every((r) => !r.historyTrimmed)).toBe(true);
  });

  it("does not invoke onRetryFailed when a retry fails after being superseded or on non-quota errors", async () => {
    const onRetryFailed = vi.fn();
    const otherError = new Error("Offline");
    const writeOther = vi.fn(async () => {
      throw otherError;
    });
    await expect(retryQuotaWrite(writeOther, () => false, vi.fn(), { onRetryFailed })(bytes)).rejects.toBe(otherError);
    expect(onRetryFailed).not.toHaveBeenCalled();

    let stale = false;
    const writeSuperseded = vi.fn(async () => {
      throw quota;
    }).mockImplementationOnce(async () => {
      throw quota;
    }).mockImplementationOnce(async () => {
      stale = true;
      throw quota;
    });
    const pending = retryQuotaWrite(writeSuperseded, () => stale, vi.fn(), { onRetryFailed })(bytes);
    const rejected = expect(pending).rejects.toThrow("superseded");
    await vi.runAllTimersAsync();
    await rejected;
    expect(onRetryFailed).not.toHaveBeenCalled();
  });

  it("enables retryQuotaWrite for direct saveProjectShapes callers and guards batch restoreBackup in page.tsx", () => {
    const pageSource = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const saveStart = pageSource.indexOf("async function saveProjectShapes(");
    const saveEnd = pageSource.indexOf("async function writeProjectPackage(", saveStart);
    expect(saveStart).toBeGreaterThan(-1);
    expect(saveEnd).toBeGreaterThan(saveStart);
    const saveBody = pageSource.slice(saveStart, saveEnd);

    // Direct callers without `superseded` must not bypass retryQuotaWrite.
    expect(saveBody).not.toMatch(/superseded\s*\?\s*retryQuotaWrite/);
    expect(saveBody).toContain("retryQuotaWrite(");
    expect(saveBody).toContain("superseded ?? (() => false)");

    // restoreBackup must pass the batch quota-retry guard to every saveProjectShapes call it makes.
    const restoreStart = pageSource.indexOf("const restoreBackup = useCallback(");
    const restoreEnd = pageSource.indexOf("const importFilesFromDashboard = useCallback(", restoreStart);
    expect(restoreStart).toBeGreaterThan(-1);
    expect(restoreEnd).toBeGreaterThan(restoreStart);
    const restoreBody = pageSource.slice(restoreStart, restoreEnd);
    const restoreCalls = [...restoreBody.matchAll(/await saveProjectShapes\(([^;]+)\);/g)];
    expect(restoreCalls).toHaveLength(3);
    for (const [, args] of restoreCalls) {
      expect(args).toContain("restoreSaveOptions()");
    }
    expect(restoreBody).toContain("onQuotaRetryFailed");
  });
});
