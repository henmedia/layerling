import { describe, expect, it, vi } from "vitest";
import { cad } from "./exactBodyChecks";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

function part(id: string, changes: Partial<WorkplaneShape> = {}) {
  const shape = makeShapeFromAsset(toolbarShapeAssets.find((a) => a.id === id)!);
  const result = cadModifierEnclosureForShape({ ...shape, ...changes });
  if (!result) throw new Error("Missing exact body for " + id);
  return result;
}

describe("Lifetime of exact CAD construction handles", () => {
  it.each(["pictureFrame", "patties", "skadis", "archPart"])("keeps just the result of %s, including on repeated builds", (id) => {
    const mark = cad.checkpoint();
    try {
      const earlier = cad.makeBox(1, 2, 3);
      const before = cad.shapeCount;
      const input = part(id);
      const first = enclosurePartSolid(cad, input);
      expect(cad.shapeCount - before).toBe(1);
      const second = enclosurePartSolid(cad, input);
      expect(cad.shapeCount - before).toBe(2);
      cad.release(first);
      expect(cad.isValid(second)).toBe(true);
      expect(cad.getVolume(second)).toBeGreaterThan(0);
      cad.release(second);
      expect(cad.shapeCount).toBe(before);
      expect(cad.getVolume(earlier)).toBeCloseTo(6, 9);
    } finally {
      cad.releaseSince(mark);
    }
  });

  it.each(["round", "octagon"] as const)("keeps just the result of the %s slot back, including on repeated builds", (slot) => {
    const mark = cad.checkpoint();
    try {
      const asset = libraryShapeAssets.find((entry) => entry.id === "skadisRail")!;
      const shape = { ...makeShapeFromAsset(asset), hole: false, skadisRailSlot: slot };
      const input = cadModifierEnclosureForShape(shape);
      if (!input) throw new Error("Missing exact body for the slot back");
      const before = cad.shapeCount;
      const first = enclosurePartSolid(cad, input);
      expect(cad.shapeCount - before).toBe(1);
      const second = enclosurePartSolid(cad, input);
      expect(cad.shapeCount - before).toBe(2);
      cad.release(first);
      expect(cad.isValid(second)).toBe(true);
      cad.release(second);
      expect(cad.shapeCount).toBe(before);
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("keeps just the result of the slot peg, including on repeated builds", () => {
    const mark = cad.checkpoint();
    try {
      const asset = libraryShapeAssets.find((entry) => entry.id === "skadisRailPeg")!;
      const input = cadModifierEnclosureForShape({ ...makeShapeFromAsset(asset), hole: false });
      if (!input) throw new Error("Missing exact body for the slot peg");
      const before = cad.shapeCount;
      const first = enclosurePartSolid(cad, input);
      expect(cad.shapeCount - before).toBe(1);
      const second = enclosurePartSolid(cad, input);
      expect(cad.shapeCount - before).toBe(2);
      cad.release(first);
      expect(cad.isValid(second)).toBe(true);
      cad.release(second);
      expect(cad.shapeCount).toBe(before);
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("releases the bay window's nested polyhedra and the drill of a transformed chimney", () => {
    const mark = cad.checkpoint();
    try {
      for (const archPartModel of ["erker", "schornstein"]) {
        const before = cad.shapeCount;
        const solid = enclosurePartSolid(cad, part("archPart", { archPartModel }));
        expect(cad.shapeCount - before, archPartModel).toBe(1);
        expect(cad.isValid(solid)).toBe(true);
        cad.release(solid);
      }
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("keeps a compound and a frame with two hangers usable without their temporary handles", () => {
    const mark = cad.checkpoint();
    try {
      for (const input of [
        part("patties", { patties: { mode: "pieces", count: 3 } }),
        part("pictureFrame", { pictureFrame: { hangers: "two" } }),
      ]) {
        const before = cad.shapeCount;
        const result = enclosurePartSolid(cad, input);
        expect(cad.shapeCount - before, input.kind).toBe(1);
        expect(cad.toBREPBinary(result).byteLength).toBeGreaterThan(0);
        cad.release(result);
      }
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("releases partially built wires on an ordinary construction failure", () => {
    const input = part("pictureFrame");
    const mark = cad.checkpoint();
    const before = cad.shapeCount;
    const spy = vi.spyOn(cad, "makeFace").mockImplementationOnce(() => { throw new Error("face failed"); });
    try {
      expect(() => enclosurePartSolid(cad, input)).toThrow("face failed");
      expect(cad.shapeCount).toBe(before);
    } finally {
      spy.mockRestore();
      cad.releaseSince(mark);
    }
  });
});
