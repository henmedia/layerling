import { afterEach, describe, expect, it } from "vitest";
import { exportMeshesTo3mf, exportMeshesTo3mfAsync } from "@/lib/threemfExport";

const cube = {
  name: "Box",
  color: "#2f9bd8",
  vertices: [
    [0, 0, 0], [10, 0, 0], [10, 10, 0], [0, 10, 0],
    [0, 0, 10], [10, 0, 10], [10, 10, 10], [0, 10, 10],
  ] as const,
  faces: [
    [0, 2, 1], [0, 3, 2],
    [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4],
    [2, 3, 7], [2, 7, 6],
    [0, 4, 7], [0, 7, 3],
    [1, 2, 6], [1, 6, 5],
  ] as const,
};

const OrigDate = globalThis.Date;

function withShiftedDate<T>(offsetMs: number, fn: () => Promise<T> | T): Promise<T> | T {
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
  const restore = () => {
    globalThis.Date = OrigDate;
  };
  try {
    const out = fn();
    if (out && typeof (out as Promise<T>).finally === "function") {
      return (out as Promise<T>).finally(restore);
    }
    restore();
    return out;
  } catch (error) {
    restore();
    throw error;
  }
}

afterEach(() => {
  globalThis.Date = OrigDate;
});

describe("3MF export byte-for-byte determinism across clock changes", () => {
  it("produces identical bytes for exportMeshesTo3mf when the wall clock advances", () => {
    const first = withShiftedDate(0, () => exportMeshesTo3mf([cube], { title: "Box" })) as Uint8Array;
    const later = withShiftedDate(10_000, () => exportMeshesTo3mf([cube], { title: "Box" })) as Uint8Array;
    expect(later).toEqual(first);
  });

  it("produces identical bytes for exportMeshesTo3mfAsync when the wall clock advances", async () => {
    const first = await withShiftedDate(0, () => exportMeshesTo3mfAsync([cube], { title: "Box" }));
    const later = await withShiftedDate(10_000, () => exportMeshesTo3mfAsync([cube], { title: "Box" }));
    expect(later).toEqual(first);
  });
});
