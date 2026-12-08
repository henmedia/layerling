import { describe, expect, it } from "vitest";
import { readSketchCornerSize, rememberSketchCornerSize, SKETCH_CORNER_DEFAULT_MM, SKETCH_CORNER_STORAGE_KEY } from "@/lib/sketchCornerMemory";

function fakeStorage(start?: string) {
  const values = new Map<string, string>(start === undefined ? [] : [[SKETCH_CORNER_STORAGE_KEY, start]]);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

describe("the size the corner tools of a sketch start with", () => {
  it("is the built-in size before anything was applied", () => {
    expect(readSketchCornerSize("fillet", fakeStorage())).toBe(SKETCH_CORNER_DEFAULT_MM);
    expect(readSketchCornerSize("chamfer", null)).toBe(SKETCH_CORNER_DEFAULT_MM);
  });

  it("keeps the last size, apart for rounding and chamfering", () => {
    const storage = fakeStorage();
    rememberSketchCornerSize("chamfer", 3.175, storage);
    expect(readSketchCornerSize("chamfer", storage)).toBe(3.175);
    expect(readSketchCornerSize("fillet", storage)).toBe(SKETCH_CORNER_DEFAULT_MM);
    rememberSketchCornerSize("fillet", 12, storage);
    expect(readSketchCornerSize("fillet", storage)).toBe(12);
    expect(readSketchCornerSize("chamfer", storage)).toBe(3.175);
  });

  it("ignores what is not a size above zero, kept or given", () => {
    for (const start of ["nonsense", "null", "[1]", '{"chamfer":"4"}', '{"chamfer":-4}', '{"chamfer":0}']) {
      expect(readSketchCornerSize("chamfer", fakeStorage(start))).toBe(SKETCH_CORNER_DEFAULT_MM);
    }
    const storage = fakeStorage();
    rememberSketchCornerSize("chamfer", 5, storage);
    rememberSketchCornerSize("chamfer", Number.NaN, storage);
    rememberSketchCornerSize("chamfer", 0, storage);
    expect(readSketchCornerSize("chamfer", storage)).toBe(5);
  });

  it("goes on when the storage refuses to be written", () => {
    const storage = { getItem: () => null, setItem: () => { throw new Error("full"); } };
    expect(() => rememberSketchCornerSize("fillet", 4, storage)).not.toThrow();
  });
});
