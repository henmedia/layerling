import { describe, expect, it } from "vitest";
import { saveWithLessHistoryIfNeeded } from "@/lib/historyTrim";

const tooLarge = () => new Error("Project data exceeds the 64 MB project file limit. Export with fewer history steps or simplify the project.");

describe("Audit gp17-07: saveWithLessHistoryIfNeeded when historyIndex is before the redo tail", () => {
  it("drops the undone redo tail when an undone step makes the package too large to save", async () => {
    // User had 3 small steps, then created a huge step 3, then pressed Undo (historyIndex = 2).
    const history = ["small-0", "small-1", "small-2", "huge-redo-3"];
    const written: Array<{ history: string[]; index: number }> = [];
    const result = await saveWithLessHistoryIfNeeded(
      history,
      2,
      async (kept, index) => {
        if (kept.includes("huge-redo-3")) throw tooLarge();
        return { history: kept, index };
      },
      async (packed) => {
        written.push(packed);
      },
    );
    expect(result).toEqual({ historyTrimmed: { kept: 3, total: 4 } });
    expect(written).toEqual([{ history: ["small-0", "small-1", "small-2"], index: 2 }]);
  });

  it("trims further down to the current step alone when both redo tail and older undo steps exceed the limit", async () => {
    const history = ["huge-old-0", "small-1", "small-2", "huge-redo-3"];
    const written: Array<{ history: string[]; index: number }> = [];
    const result = await saveWithLessHistoryIfNeeded(
      history,
      2,
      async (kept, index) => {
        if (kept.includes("huge-redo-3") || kept.includes("huge-old-0")) throw tooLarge();
        return { history: kept, index };
      },
      async (packed) => {
        written.push(packed);
      },
    );
    expect(result).toEqual({ historyTrimmed: { kept: 2, total: 4 } });
    expect(written).toEqual([{ history: ["small-1", "small-2"], index: 1 }]);
  });

  it("does not pack the exact same trimmed slice multiple times when historyIndex is near the start", async () => {
    const history = Array.from({ length: 20 }, (_, i) => `step-${i}`);
    const seenSlices: string[] = [];
    const written: Array<{ history: string[]; index: number }> = [];
    const result = await saveWithLessHistoryIfNeeded(
      history,
      1,
      async (kept, index) => {
        const key = `${kept[0]}..${kept[kept.length - 1]}@${index}`;
        seenSlices.push(key);
        if (kept.length > 2) throw tooLarge();
        return { history: kept, index };
      },
      async (packed) => {
        written.push(packed);
      },
    );
    expect(new Set(seenSlices).size).toBe(seenSlices.length);
    expect(result).toEqual({ historyTrimmed: { kept: 2, total: 20 } });
    expect(written).toEqual([{ history: ["step-0", "step-1"], index: 1 }]);
  });

  it("still keeps the redo tail when trimming older steps alone is enough to fit", async () => {
    const history = ["huge-old-0", "small-1", "small-2", "small-redo-3"];
    const written: Array<{ history: string[]; index: number }> = [];
    const result = await saveWithLessHistoryIfNeeded(
      history,
      2,
      async (kept, index) => {
        if (kept.includes("huge-old-0")) throw tooLarge();
        return { history: kept, index };
      },
      async (packed) => {
        written.push(packed);
      },
    );
    expect(result).toEqual({ historyTrimmed: { kept: 2, total: 4 } });
    expect(written).toEqual([{ history: ["small-2", "small-redo-3"], index: 0 }]);
  });
});
