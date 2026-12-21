import fs from "node:fs";
import path from "node:path";
import { zipSync } from "fflate";
import { afterEach, describe, expect, it } from "vitest";

const OrigDate = globalThis.Date;

function withShiftedDate<T>(offsetMs: number, fn: () => T): T {
  const base = OrigDate.now();
  const fakeNow = () => base + offsetMs;
  class FakeDate extends OrigDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(fakeNow());
      else super(...(args as [number]));
    }
    static now() {
      return fakeNow();
    }
  }
  globalThis.Date = FakeDate as DateConstructor;
  try {
    return fn();
  } finally {
    globalThis.Date = OrigDate;
  }
}

afterEach(() => {
  globalThis.Date = OrigDate;
});

describe("audit gp19-16: multi-plate ZIP export determinism", () => {
  it("pins ZIP entry mtime in One file per plate export so repeat exports are byte-identical", () => {
    const editor = fs.readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const marker = 'if (!plateRun && buildPlates.exportPlate === "each"';
    const start = editor.indexOf(marker);
    expect(start).toBeGreaterThan(-1);
    const block = editor.slice(start, editor.indexOf("setTopPanel(null);", start));
    expect(block).toContain("zipSync(files, { level: 0, mtime: new Date(1980, 0, 1) })");

    // Counter-proof against fflate itself: without mtime bytes drift, with pinned mtime bytes match.
    const files = { "Plate 1.stl": new Uint8Array([1, 2, 3, 4]), "Plate 2.stl": new Uint8Array([5, 6, 7, 8]) };
    const unpinnedA = withShiftedDate(0, () => zipSync(files, { level: 0 }));
    const unpinnedB = withShiftedDate(10_000, () => zipSync(files, { level: 0 }));
    expect(unpinnedB).not.toEqual(unpinnedA);

    const pinnedA = withShiftedDate(0, () => zipSync(files, { level: 0, mtime: new Date(1980, 0, 1) }));
    const pinnedB = withShiftedDate(10_000, () => zipSync(files, { level: 0, mtime: new Date(1980, 0, 1) }));
    expect(pinnedB).toEqual(pinnedA);
  });
});
