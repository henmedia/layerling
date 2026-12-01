import { describe, expect, it, vi } from "vitest";
import { selectionSizeFields, selectionTakesSizes } from "@/lib/selectionSizes";
import type { WorkplaneShape } from "@/types/layerling";

const part = (id: string, extra: Partial<WorkplaneShape> = {}) => ({ id, kind: "cylinder", name: id, x: 0, z: 0, width: 3, depth: 3, height: 10, size: 3, color: "#f00", ...extra }) as WorkplaneShape;

const range = (id: string, value: number, onChange: (value: number) => void = () => {}, extra: Record<string, unknown> = {}) => ({ id, label: id, value, min: 0.1, max: 160, onChange, ...extra });

describe("sizes of several parts of one kind (#2293)", () => {
  it("takes two or more parts of one kind, and nothing else", () => {
    expect(selectionTakesSizes([part("a"), part("b", { hole: true })])).toBe(true);
    expect(selectionTakesSizes([part("a")])).toBe(false);
    expect(selectionTakesSizes([part("a"), part("b", { kind: "box" })])).toBe(false);
    expect(selectionTakesSizes([part("a"), part("b", { groupedShapes: [part("c")] })])).toBe(false);
  });

  it("offers the sizes every part has, and no other fields", () => {
    const fields = selectionSizeFields([
      [range("sides", 64), range("diameter", 3), range("height", 10)],
      [range("sides", 64), range("diameter", 3), range("height", 8)],
    ]);
    expect(fields.map((field) => [field.id, field.mixed])).toEqual([["diameter", false], ["height", true]]);
  });

  it("gives every part the value through its own field", () => {
    const first = vi.fn();
    const second = vi.fn();
    const [field] = selectionSizeFields([[range("diameter", 3, first)], [range("diameter", 5, second)]]);
    if (field.type !== "range") throw new Error("a range");
    field.apply(3.4);
    expect(first).toHaveBeenLastCalledWith(3.4);
    expect(second).toHaveBeenLastCalledWith(3.4);
    // A percentage is of each part's own size, not of the first one's.
    field.applyPercent(120);
    expect(first.mock.lastCall?.[0]).toBeCloseTo(3.6);
    expect(second.mock.lastCall?.[0]).toBeCloseTo(6);
  });

  it("leaves out a measure that runs another way on one of the parts", () => {
    const fields = selectionSizeFields([
      [{ ...range("width", 20), label: "Width" }, range("diameter", 3)],
      [{ ...range("width", 20), label: "Height" }, range("diameter", 3)],
    ]);
    expect(fields.map((field) => field.id)).toEqual(["diameter"]);
  });

  it("keeps the limits every part can take", () => {
    const [field] = selectionSizeFields([
      [range("screwHoleShaft", 3, () => {}, { max: 5.7 })],
      [range("screwHoleShaft", 3, () => {}, { max: 3.8, min: 0.2 })],
    ]);
    expect(field).toMatchObject({ min: 0.2, max: 3.8 });
  });

  it("offers a screw size list with the sizes all parts know", () => {
    const first = vi.fn();
    const second = vi.fn();
    const select = (value: string, sizes: string[], onChange: (value: string) => void) => ({ type: "select" as const, id: "screwHoleSize", label: "Screw size", value, options: sizes.map((size) => ({ value: size, label: size })), onChange });
    const [field] = selectionSizeFields([[select("M3", ["M3", "M4", "M5"], first)], [select("M4", ["M3", "M4"], second)]]);
    if (field.type !== "select") throw new Error("a list");
    expect(field.mixed).toBe(true);
    expect(field.options.map((option) => option.value)).toEqual(["M3", "M4"]);
    field.apply("M4");
    expect(first).toHaveBeenCalledWith("M4");
    expect(second).toHaveBeenCalledWith("M4");
  });
});
