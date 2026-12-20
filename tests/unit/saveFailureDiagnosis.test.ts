import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveWithLessHistoryIfNeeded } from "@/lib/historyTrim";
import { retryQuotaWrite, describeSaveError, formatBytes, saveFailureKind, storageWriteRefused, storageProbeText } from "@/lib/saveFailureDiagnosis";
import { designsSettled, type DesignSaveState } from "@/lib/leaveGuard";

// #1639: a Chrome on a Mac refused every save with an error that carried no text, and the note said only
// "Could not save design shapes:". The kind gives the reason, the detail line keeps the error's own name.
describe("save failure diagnosis (#1639)", () => {
  it("names a storage error without a text by its kind and keeps its name", () => {
    const quota = new Error("");
    quota.name = "QuotaExceededError";
    expect(saveFailureKind(quota)).toBe("storageFull");
    expect(describeSaveError(quota)).toBe("QuotaExceededError (Error): (no message)");
  });

  it("tells memory, size and other failures apart", () => {
    expect(saveFailureKind(new RangeError(""))).toBe("outOfMemory");
    expect(saveFailureKind(new Error("Project exceeds the 64 MB project file limit"))).toBe("tooLarge");
    expect(saveFailureKind(new Error("Could not save project shapes"))).toBe("other");
    expect(saveFailureKind(undefined)).toBe("other");
  });

  it("describes errors that are no Error, and a cause", () => {
    expect(describeSaveError(null)).toBe("(no error given)");
    expect(describeSaveError("broken")).toBe("broken");
    const outer = new Error("Write failed", { cause: new TypeError("bad value") });
    expect(describeSaveError(outer)).toBe("Error: Write failed · cause TypeError: bad value");
  });

  it("puts the storage figures and the test writes in one line", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(60 * 1024 ** 3)).toBe("60 GB");
    expect(
      storageProbeText({ usage: 30 * 1024 ** 3, quota: 60 * 1024 ** 3, indexedDb: 29 * 1024 ** 3, persisted: false, indexedDbWrite: "ok", localStorageWrite: "ok" }),
    ).toBe("storage 30 GB of 60 GB used (50 %) · IndexedDB 29 GB · persistent no · test write IndexedDB ok · localStorage ok");
    expect(storageProbeText({ indexedDbWrite: "failed, QuotaExceededError: (no message)", localStorageWrite: "ok" })).toBe(
      "storage size unknown · test write IndexedDB failed, QuotaExceededError: (no message) · localStorage ok",
    );
  });
});

describe("Save and reload waits for the save (#1639)", () => {
  const run = async (states: DesignSaveState[]) => {
    let call = 0;
    let slept = 0;
    const read = () => states[Math.min(call++, states.length - 1)];
    const settled = await designsSettled(read, async (ms) => {
      slept += ms;
    }, 800, 2000);
    return { settled, slept };
  };

  it("reloads once the save has gone through", async () => {
    const result = await run([{ saving: true, unsaved: false }, { saving: true, unsaved: false }, { saving: false, unsaved: false }]);
    expect(result.settled).toBe(true);
    expect(result.slept).toBe(1200);
  });

  it("does not reload while a design could not be stored", async () => {
    expect((await run([{ saving: false, unsaved: true }])).settled).toBe(false);
  });

  it("gives up waiting after the longest wait and does not reload", async () => {
    const result = await run([{ saving: true, unsaved: false }]);
    expect(result.settled).toBe(false);
    expect(result.slept).toBe(2000);
  });
});

describe("a refused test write despite estimated free space (#2565)", () => {
  const MB = 1024 * 1024;
  const failed = "failed, QuotaExceededError (DOMException): (no message)";
  it("flags the case when a tiny write fails with most of the room free", () => {
    expect(storageWriteRefused({ usage: 285 * MB, quota: 10240 * MB, indexedDbWrite: failed, localStorageWrite: "ok" })).toBe(true);
  });
  it("does not infer a refusal when the room is nearly used up or the write goes through", () => {
    expect(storageWriteRefused({ usage: 9800 * MB, quota: 10240 * MB, indexedDbWrite: failed, localStorageWrite: "ok" })).toBe(false);
    expect(storageWriteRefused({ usage: 40 * MB, quota: 120 * MB, indexedDbWrite: failed, localStorageWrite: "ok" })).toBe(false);
    expect(storageWriteRefused({ usage: 285 * MB, quota: 10240 * MB, indexedDbWrite: "ok", localStorageWrite: "ok" })).toBe(false);
    expect(storageWriteRefused({ indexedDbWrite: failed, localStorageWrite: "ok" })).toBe(false);
  });
});

describe("one IndexedDB retry per autosave (#2565)", () => {
  const quota = new DOMException("", "QuotaExceededError");
  const bytes = new Uint8Array(123);
  let tab: EventTarget & { visibilityState: string };
  beforeEach(() => {
    vi.useFakeTimers();
    tab = Object.assign(new EventTarget(), { visibilityState: "visible" });
    vi.stubGlobal("document", tab);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("keeps all undo steps and reuses the same bytes after a transient refusal", async () => {
    const write = vi.fn(async (_bytes: Uint8Array) => {}).mockRejectedValueOnce(quota);
    const pack = vi.fn(async () => bytes);
    const report = vi.fn();
    const save = saveWithLessHistoryIfNeeded([1, 2], 1, pack, retryQuotaWrite(write, () => false, report));
    await vi.advanceTimersByTimeAsync(349);
    expect(write).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1);
    expect(await save).toEqual({});
    expect(pack).toHaveBeenCalledOnce();
    expect(write.mock.calls[1][0]).toBe(bytes);
    expect(report).toHaveBeenCalledWith(expect.stringMatching(/123 bytes.*QuotaExceededError.*succeeded/));
  });

  it("only retries once across smaller histories and propagates persistent failure", async () => {
    const write = vi.fn(async (_bytes: Uint8Array) => { throw quota; });
    const report = vi.fn();
    const save = saveWithLessHistoryIfNeeded([1, 2], 1, async (history) => new Uint8Array(history.length), retryQuotaWrite(write, () => false, report));
    const result = expect(save).rejects.toBe(quota);
    await vi.runAllTimersAsync();
    await result;
    expect(write.mock.calls.map(([data]) => data.length)).toEqual([2, 2, 1]);
    expect(report).toHaveBeenCalledOnce();
    expect(report).toHaveBeenCalledWith(expect.stringContaining("failed: QuotaExceededError"));
  });

  it("stops a stale save before retrying or cutting history", async () => {
    let stale = false;
    const write = vi.fn(async () => { throw quota; });
    const save = saveWithLessHistoryIfNeeded([1, 2], 1, async () => bytes, retryQuotaWrite(write, () => stale, vi.fn()));
    const result = expect(save).rejects.toThrow("superseded");
    await vi.advanceTimersByTimeAsync(1);
    stale = true;
    await vi.runAllTimersAsync();
    await result;
    expect(write).toHaveBeenCalledOnce();
  });

  it("stops without packing a smaller history when a newer state comes in during the second try", async () => {
    let stale = false;
    const write = vi.fn(async () => { throw quota; }).mockImplementationOnce(async () => { throw quota; })
      .mockImplementationOnce(async () => { stale = true; throw quota; });
    const pack = vi.fn(async () => bytes);
    const report = vi.fn();
    const save = saveWithLessHistoryIfNeeded([1, 2], 1, pack, retryQuotaWrite(write, () => stale, report));
    const result = expect(save).rejects.toThrow("superseded");
    await vi.runAllTimersAsync();
    await result;
    expect(write).toHaveBeenCalledTimes(2);
    expect(pack).toHaveBeenCalledOnce();
    expect(report).toHaveBeenCalledWith(expect.stringContaining("failed: QuotaExceededError"));
  });

  it("does not wait for a throttled timer when the tab becomes hidden", async () => {
    const write = vi.fn(async () => {}).mockRejectedValueOnce(quota);
    const save = retryQuotaWrite(write, () => false, vi.fn())(bytes);
    await vi.advanceTimersByTimeAsync(1);
    tab.visibilityState = "hidden";
    tab.dispatchEvent(new Event("visibilitychange"));
    await save;
    expect(write).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("skips the delay and retry for other errors or a tab already hidden", async () => {
    const write = vi.fn(async () => { throw quota; }).mockRejectedValueOnce(new Error("offline"));
    const save = retryQuotaWrite(write, () => false, vi.fn());
    await expect(save(bytes)).rejects.toThrow("offline");
    tab.visibilityState = "hidden";
    await expect(save(bytes)).rejects.toBe(quota);
    expect(write).toHaveBeenCalledTimes(2);
  });
});
