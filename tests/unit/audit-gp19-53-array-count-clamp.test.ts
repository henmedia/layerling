import { describe, expect, it } from "vitest";
import { ARRAY_MAX_COUNT, ARRAY_MIN_COUNT, arrayGroupsCopies, arrayPieceCount, clampArrayCount } from "@/lib/shapeArray";

describe("audit-gp19-53: arrayPieceCount clamps row and default counts like arrayCopies", () => {
  it("clamps out-of-range and non-finite row counts to ARRAY_MIN_COUNT..ARRAY_MAX_COUNT", () => {
    expect(arrayPieceCount({ mode: "row", count: 1 })).toBe(ARRAY_MIN_COUNT);
    expect(arrayPieceCount({ mode: "row", count: 0 })).toBe(ARRAY_MIN_COUNT);
    expect(arrayPieceCount({ mode: "row", count: -5 })).toBe(ARRAY_MIN_COUNT);
    expect(arrayPieceCount({ mode: "row", count: 500 })).toBe(ARRAY_MAX_COUNT);
    expect(arrayPieceCount({ mode: "row", count: Number.NaN })).toBe(ARRAY_MIN_COUNT);
    expect(arrayPieceCount({ mode: "row", count: 5.6 })).toBe(6);
  });

  it("clamps omitted-mode counts consistently with arrayLayerCount", () => {
    expect(arrayPieceCount({ count: 1 })).toBe(ARRAY_MIN_COUNT);
    expect(arrayPieceCount({ count: 500 })).toBe(ARRAY_MAX_COUNT);
    expect(arrayPieceCount({ count: Number.NaN })).toBe(ARRAY_MIN_COUNT);
    expect(arrayGroupsCopies({ mode: "row", count: 500 })).toBe(true);
    expect(arrayGroupsCopies({ mode: "row", count: 1 })).toBe(false);
  });

  it("keeps every valid count (2..100) unchanged", () => {
    for (let count = ARRAY_MIN_COUNT; count <= ARRAY_MAX_COUNT; count += 1) {
      expect(arrayPieceCount({ mode: "row", count })).toBe(count);
      expect(arrayPieceCount({ count })).toBe(count);
      expect(clampArrayCount(count)).toBe(count);
    }
  });
});
