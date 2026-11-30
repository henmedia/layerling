import { describe, expect, it } from "vitest";
import { historyTrimSteps, isOutOfMemoryError, isProjectPartTooLargeError, isProjectTooLargeError, isRetriedWithLessHistory, isStorageFullError, saveWithLessHistoryIfNeeded, serverSaveRetryDelay, trimHistoryWindow } from "@/lib/historyTrim";
import { saveFailureKind } from "@/lib/saveFailureDiagnosis";
import { localizedError } from "@/lib/userErrors";

const steps = (count: number) => Array.from({ length: count }, (_, index) => `step-${index}`);

describe("a design too big to save keeps the newest steps of its history (#475)", () => {
  it("knows the two refusals of the project format by their text", () => {
    expect(isProjectTooLargeError(new Error("Project data exceeds the 64 MB project file limit. Export with fewer history steps or simplify the project."))).toBe(true);
    expect(isProjectTooLargeError(new Error("Project has too many stored assets for the project format. Export with fewer history steps."))).toBe(true);
    expect(isProjectTooLargeError(new Error("Could not save project shapes"))).toBe(false);
    expect(isProjectTooLargeError("Project data exceeds the 64 MB project file limit")).toBe(false);
  });

  it("knows a browser that has no room left, whatever its wording", () => {
    expect(isStorageFullError({ name: "QuotaExceededError", message: "" })).toBe(true);
    expect(isStorageFullError(new Error("The current transaction exceeded its quota limitations."))).toBe(true);
    expect(isStorageFullError(new Error("Could not save project shapes"))).toBe(false);
    expect(isStorageFullError(null)).toBe(false);
  });

  it("cuts to the newest steps and moves the index with the cut", () => {
    const cut = trimHistoryWindow(steps(10), 9, 4);
    expect(cut.history).toEqual(["step-6", "step-7", "step-8", "step-9"]);
    expect(cut.historyIndex).toBe(3);
  });

  it("keeps the step the design stands at when it lies further back, so Redo stays", () => {
    const cut = trimHistoryWindow(steps(10), 2, 4);
    expect(cut.history[cut.historyIndex]).toBe("step-2");
    expect(cut.history.at(-1)).toBe("step-9");
  });

  it("leaves a short history as it is, and never goes below one step", () => {
    expect(trimHistoryWindow(steps(3), 2, 5)).toEqual({ history: steps(3), historyIndex: 2 });
    expect(trimHistoryWindow(steps(5), 4, 0).history).toEqual(["step-4"]);
  });

  it("tries half of the history first, then half of that, down to the current step alone", () => {
    expect(historyTrimSteps(42)).toEqual([21, 11, 6, 3, 2, 1]);
    expect(historyTrimSteps(2)).toEqual([1]);
    expect(historyTrimSteps(1)).toEqual([1]);
  });

  it("tells a person what to do instead of 'Could not save design shapes'", () => {
    expect(localizedError("Project data exceeds the 64 MB project file limit. Export with fewer history steps or simplify the project.")).toMatch(/too big to save/i);
    expect(localizedError("The current transaction exceeded its quota limitations.")).toMatch(/no room left/i);
  });
});

// Discussion #1652: with meshes of millions of triangles, packing the whole history ran the tab out of memory, the save
// failed every time and a reload brought back a state hours old.
describe("a design that runs out of memory while it is saved", () => {
  it("is packed again with fewer history steps, as a package too big for the format is", () => {
    expect(isOutOfMemoryError(new RangeError("Array buffer allocation failed"))).toBe(true);
    expect(isOutOfMemoryError(new RangeError("Invalid typed array length: 4294967296"))).toBe(true);
    expect(isOutOfMemoryError(new Error("Out of memory"))).toBe(true);
    expect(isOutOfMemoryError(new Error("Could not save project shapes"))).toBe(false);
    expect(isRetriedWithLessHistory(new RangeError("Array buffer allocation failed"))).toBe(true);
    expect(isRetriedWithLessHistory(new Error("Project data exceeds the 64 MB project file limit."))).toBe(true);
    expect(isRetriedWithLessHistory(new Error("The current transaction exceeded its quota limitations."))).toBe(false);
  });

  it("says why when it fails all the same", () => {
    expect(localizedError("Array buffer allocation failed")).toMatch(/run out of memory/i);
  });

  // Facebook (Dream Studios): Chrome's TextEncoder refuses a design's text too large to encode with a DOMException.
  it("knows Chrome's TextEncoder running out of memory, and packs with fewer steps then", async () => {
    const encoderError = () => new DOMException("Failed to execute 'encode' on 'TextEncoder': Failed to allocate buffer.", "UnknownError");
    expect(isOutOfMemoryError(encoderError())).toBe(true);
    expect(isRetriedWithLessHistory(encoderError())).toBe(true);
    expect(localizedError(encoderError().message)).toMatch(/run out of memory/i);
    const result = await saveWithLessHistoryIfNeeded(
      steps(30),
      29,
      async (history) => {
        if (history.length > 8) throw encoderError();
        return history.length;
      },
      async () => undefined,
    );
    expect(result).toEqual({ historyTrimmed: { kept: 8, total: 30 } });
  });

  it("writes the design again with fewer history steps when the browser refuses the whole one (#1728)", async () => {
    const quota = () => Object.assign(new Error(""), { name: "QuotaExceededError" });
    const written: number[] = [];
    const result = await saveWithLessHistoryIfNeeded(
      steps(40),
      39,
      async (history) => history.length,
      async (size) => {
        if (size > 10) throw quota();
        written.push(size);
      },
    );
    expect(written).toEqual([10]);
    expect(result).toEqual({ historyTrimmed: { kept: 10, total: 40 } });
  });

  it("saves as before when the whole history fits, and fails on errors fewer steps cannot cure (#1728)", async () => {
    expect(await saveWithLessHistoryIfNeeded(steps(5), 4, async (history) => history.length, async () => undefined)).toEqual({});
    const broken = new Error("disk gone");
    await expect(saveWithLessHistoryIfNeeded(steps(5), 4, async () => 1, async () => { throw broken; })).rejects.toBe(broken);
    const quota = Object.assign(new Error(""), { name: "QuotaExceededError" });
    await expect(saveWithLessHistoryIfNeeded(steps(5), 4, async () => 1, async () => { throw quota; })).rejects.toBe(quota);
    await expect(saveWithLessHistoryIfNeeded(steps(1), 0, async () => 1, async () => { throw quota; })).rejects.toBe(quota);
  });

  it("still packs with fewer steps when the package is too big for the format (#475)", async () => {
    const result = await saveWithLessHistoryIfNeeded(
      steps(8),
      7,
      async (history) => {
        if (history.length > 2) throw new Error("The project exceeds the 64 MB project file limit");
        return history.length;
      },
      async () => undefined,
    );
    expect(result).toEqual({ historyTrimmed: { kept: 2, total: 8 } });
  });
});

describe("a design saved to a file (Facebook, RD Evans)", () => {
  it("packs it with the newest steps that fit, as the copy in the browser does, and says how many", async () => {
    // The file save only packs here; it writes the file itself afterwards.
    const tooLarge = new Error("Project data exceeds the 64 MB project file limit. Export with fewer history steps or simplify the project.");
    const packed: { bytes?: string } = {};
    const result = await saveWithLessHistoryIfNeeded(steps(120), 119, async (history) => {
      if (history.length > 40) throw tooLarge;
      return `${history.length} steps, from ${history[0]}`;
    }, async (bytes) => {
      packed.bytes = bytes;
    });
    expect(result.historyTrimmed).toEqual({ kept: 30, total: 120 });
    expect(packed.bytes).toBe("30 steps, from step-90");
  });
});

// One mesh, one body's edges or one stored file too big for the format (29.11.2026): when it lies in an older step
// only - a mesh of millions of triangles simplified since - a smaller history lets the save through.
describe("a design with one piece too big for the project file", () => {
  const partErrors = [
    "Imported mesh is too large for a layerling project file",
    "Display edges are too large for a layerling project file",
    "part.stl exceeds the per-asset size limit",
  ];

  it("knows the refusals by their text, apart from the package being too big as a whole", () => {
    for (const text of partErrors) {
      expect(isProjectPartTooLargeError(new Error(text))).toBe(true);
      expect(isProjectTooLargeError(new Error(text))).toBe(false);
      expect(isRetriedWithLessHistory(new Error(text))).toBe(true);
      expect(saveFailureKind(new Error(text))).toBe("partTooLarge");
    }
    expect(isProjectTooLargeError(new Error("Project has too many undo states for the project format"))).toBe(true);
    expect(isProjectPartTooLargeError(new Error("Could not save project shapes"))).toBe(false);
  });

  it("is saved with fewer steps when the piece lies in an older step only", async () => {
    // Step 0 holds the huge mesh, step 1 the simplified one: every history that still reaches back to step 0 is refused.
    const history = ["huge mesh", "simplified", "moved", "coloured"];
    for (const text of partErrors) {
      const written: string[][] = [];
      const result = await saveWithLessHistoryIfNeeded(history, 3, async (kept) => {
        if (kept.includes("huge mesh")) throw new Error(text);
        return kept;
      }, async (kept) => {
        written.push(kept);
      });
      expect(result).toEqual({ historyTrimmed: { kept: 2, total: 4 } });
      expect(written).toEqual([["moved", "coloured"]]);
    }
  });

  it("fails with the refusal itself when the piece is in the design as it stands, and says so in words of its own", async () => {
    const refusal = new Error(partErrors[0]);
    await expect(saveWithLessHistoryIfNeeded(steps(6), 5, async () => { throw refusal; }, async () => undefined)).rejects.toBe(refusal);
    expect(localizedError(partErrors[0])).toMatch(/one object in this design is too big/i);
    expect(localizedError(partErrors[0])).toMatch(/deleting the history does not help/i);
    expect(localizedError(partErrors[2])).toMatch(/one object in this design is too big/i);
  });
});

describe("a write that runs out of memory", () => {
  it("is tried with fewer steps, as a write the browser has no room for is", async () => {
    const allocation = () => new DOMException("Failed to allocate memory for the value", "UnknownError");
    const written: number[] = [];
    const result = await saveWithLessHistoryIfNeeded(steps(40), 39, async (history) => history.length, async (size) => {
      if (size > 10) throw allocation();
      written.push(size);
    });
    expect(written).toEqual([10]);
    expect(result).toEqual({ historyTrimmed: { kept: 10, total: 40 } });
  });

  it("is not tried smaller for a write that failed for another reason: storage that refuses every write would cost the history for nothing (#1639)", async () => {
    const unknown = new DOMException("Internal error opening backing store for indexedDB.open.", "UnknownError");
    let writes = 0;
    await expect(saveWithLessHistoryIfNeeded(steps(40), 39, async (history) => history.length, async () => {
      writes += 1;
      throw unknown;
    })).rejects.toBe(unknown);
    expect(writes).toBe(1);
  });
});

describe("a save to the server that keeps failing", () => {
  it("waits twice as long after each failure, five minutes at most", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 30].map((failures) => serverSaveRetryDelay(5000, failures))).toEqual([5000, 10_000, 20_000, 40_000, 80_000, 160_000, 300_000, 300_000, 300_000]);
    expect(serverSaveRetryDelay(5000, 0)).toBe(5000);
  });
});
