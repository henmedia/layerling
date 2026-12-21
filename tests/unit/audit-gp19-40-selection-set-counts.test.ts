import { describe, expect, it } from "vitest";
import { selectionSetCounts, selectionSetIds, type SelectionSet } from "@/lib/selectionSets";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("Audit gp19-40: selectionSetCounts matches selectionSetIds exactly", () => {
  it("produces identical counts across 300 seeded cases with derived -ungroup-, -group-child-, and -bore- ids", () => {
    const rand = mulberry32(19403);
    const suffixes = ["", "-ungroup-a1", "-ungroup-b2", "-group-child-c3", "-bore-d4"];
    const bases = Array.from({ length: 15 }, (_, i) => `box-${i}`);

    for (let trial = 0; trial < 300; trial += 1) {
      const shapeSet = new Set<string>();
      const shapeCount = Math.floor(rand() * 25);
      for (let i = 0; i < shapeCount; i += 1) {
        const base = bases[Math.floor(rand() * bases.length)];
        const suffix = suffixes[Math.floor(rand() * suffixes.length)];
        shapeSet.add(`${base}${suffix}`);
      }
      const shapes = [...shapeSet].map((id) => ({ id }));

      const setCount = Math.floor(rand() * 8);
      const sets: SelectionSet[] = [];
      for (let s = 0; s < setCount; s += 1) {
        const ids: string[] = [];
        const idCount = Math.floor(rand() * 12);
        for (let j = 0; j < idCount; j += 1) {
          const base = bases[Math.floor(rand() * bases.length)];
          const suffix = suffixes[Math.floor(rand() * suffixes.length)];
          ids.push(`${base}${suffix}`);
        }
        sets.push({ name: `Set ${s}`, ids });
      }

      const expected = sets.map((set) => selectionSetIds(set, shapes).length);
      const actual = selectionSetCounts(sets, shapes);
      expect(actual).toEqual(expected);
    }
  });
});
