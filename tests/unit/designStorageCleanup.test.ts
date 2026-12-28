import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { designStorageValues, PER_DESIGN_STORAGE_PREFIXES, removeDesignStorage, writeDesignStorageValues } from "@/lib/designStorageCleanup";

// Deleting a design left its view, saved views, named selections and measurements in the browser for good.
describe("removeDesignStorage", () => {
  it("removes every per-design key of the deleted designs and nothing else", () => {
    const removed: string[] = [];
    removeDesignStorage(["a", "", "b"], { removeItem: (key) => void removed.push(key) });
    expect(removed).toHaveLength(PER_DESIGN_STORAGE_PREFIXES.length * 2);
    expect(removed).toContain("layerling.selectionSets.a");
    expect(removed).toContain("layerling.savedViews.b");
    expect(removed.every((key) => key.endsWith(".a") || key.endsWith(".b"))).toBe(true);
  });

  it("goes on when the browser refuses a key", () => {
    let calls = 0;
    removeDesignStorage(["a"], {
      removeItem: () => {
        calls += 1;
        throw new Error("denied");
      },
    });
    expect(calls).toBe(PER_DESIGN_STORAGE_PREFIXES.length);
  });

  it("puts back what stood beside a design in a full storage: first what makes room, and what is refused holds up nothing", () => {
    const held = new Map<string, string>();
    let room = Infinity;
    const storage = {
      getItem: (key: string) => held.get(key) ?? null,
      setItem: (key: string, value: string) => {
        const used = [...held].reduce((sum, [name, text]) => sum + (name === key ? 0 : text.length), 0);
        if (key.includes("savedViews") || used + value.length > room) throw new DOMException("full", "QuotaExceededError");
        held.set(key, value);
      },
      removeItem: (key: string) => void held.delete(key),
    };
    held.set("layerling.designView.a", "a long view of the design");
    held.set("layerling.savedViews.a", "views");
    held.set("layerling.selectionSets.a", "sets");
    const before = designStorageValues("a", storage);
    held.set("layerling.designView.a", "");
    held.set("layerling.savedViews.a", "other");
    held.delete("layerling.selectionSets.a");
    held.set("layerling.tapeMeasurements.a", "a long tape that was not there before");
    room = [...held.values()].join("").length;
    writeDesignStorageValues(before, { written: designStorageValues("a", storage) }, storage);
    expect(Object.fromEntries(held)).toEqual({ "layerling.designView.a": "a long view of the design", "layerling.savedViews.a": "other", "layerling.selectionSets.a": "sets" });
  });

  // A new store that keeps something beside a design must be added to the list, or its leftovers stay.
  it("knows every per-design storage prefix of the source", () => {
    const sources = ["designView.ts", "selectionSets.ts", "cornerRulerStore.ts", "tapeStore.ts", "drawingInfo.ts", "designDescription.ts", "presentationText.ts", "serverDesignParts.ts", "../components/WorkplaneViewport.tsx"]
      .map((name) => readFileSync(`apps/web/src/lib/${name}`, "utf8")).join("\n");
    const used = [...sources.matchAll(/_PREFIX = "(layerling\.[A-Za-z]+\.)"/g)].map((match) => match[1]);
    expect(used.length).toBeGreaterThanOrEqual(PER_DESIGN_STORAGE_PREFIXES.length);
    expect([...used].sort()).toEqual([...PER_DESIGN_STORAGE_PREFIXES].sort());
  });
});
