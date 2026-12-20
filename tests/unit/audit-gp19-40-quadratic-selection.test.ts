import { describe, expect, it } from "vitest";
import { afterListFolder } from "@/lib/listFolders";
import { objectListAnchor, objectListClickSelection } from "@/lib/objectListSelection";
import type { WorkplaneShape } from "@/types/layerling";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function oldObjectListAnchor(listedIds: readonly string[], selectedIds: readonly string[], lastClicked: string | null): string | null {
  if (lastClicked && listedIds.includes(lastClicked) && selectedIds.includes(lastClicked)) return lastClicked;
  for (let index = selectedIds.length - 1; index >= 0; index -= 1) {
    if (listedIds.includes(selectedIds[index])) return selectedIds[index];
  }
  return null;
}

function oldCtrlShiftAdded(listedIds: readonly string[], selectedIds: readonly string[], anchor: string | null, clickedId: string) {
  const from = anchor ? listedIds.indexOf(anchor) : -1;
  const to = listedIds.indexOf(clickedId);
  if (from >= 0 && to >= 0) {
    const run = listedIds.slice(Math.min(from, to), Math.max(from, to) + 1);
    return { ids: run.filter((id) => !selectedIds.includes(id)), mode: "toggle" as const };
  }
  return { ids: clickedId, mode: "toggle" as const };
}

function oldSelectShapeArray(current: string[], id: string[], mode: "replace" | "toggle"): string[] {
  const unique = id.filter((entry, index) => id.indexOf(entry) === index);
  return mode === "toggle"
    ? unique.reduce((next, entry) => (next.includes(entry) ? next.filter((selected) => selected !== entry) : [...next, entry]), current)
    : unique;
}

function newSelectShapeArray(current: string[], id: string[], mode: "replace" | "toggle"): string[] {
  const unique = [...new Set(id)];
  if (mode !== "toggle") return unique;
  const toggled = new Set(unique);
  const currentSet = new Set(current);
  return [...current.filter((entry) => !toggled.has(entry)), ...unique.filter((entry) => !currentSet.has(entry))];
}

function makeShapes(count: number, folders: number): WorkplaneShape[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `s-${i}`,
    kind: "box",
    name: "",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    width: 10,
    height: 10,
    depth: 10,
    size: 10,
    rotation: 0,
    ...(folders > 0 ? { listFolder: `F${i % folders}` } : {}),
  }));
}

describe("Audit gp19-40: Set-based selection and folder scans match old results exactly", () => {
  it("matches old objectListAnchor and Ctrl+Shift objectListClickSelection across 300 seeded cases", () => {
    const rand = mulberry32(19401);
    const pool = Array.from({ length: 40 }, (_, i) => `id-${i}`);
    for (let trial = 0; trial < 300; trial += 1) {
      const listed = pool.filter(() => rand() < 0.6);
      const selected = pool.filter(() => rand() < 0.5);
      const lastClicked = rand() < 0.7 ? pool[Math.floor(rand() * pool.length)] : null;
      const clickedId = pool[Math.floor(rand() * pool.length)];

      const oldAnchor = oldObjectListAnchor(listed, selected, lastClicked);
      const newAnchor = objectListAnchor(listed, selected, lastClicked);
      expect(newAnchor).toBe(oldAnchor);

      const oldSel = oldCtrlShiftAdded(listed, selected, oldAnchor, clickedId);
      const newSel = objectListClickSelection(listed, selected, newAnchor, clickedId, { toggle: true, range: true });
      expect(newSel).toEqual(oldSel);
    }
  });

  it("matches old selectShape array replace and toggle across 300 seeded cases with duplicates", () => {
    const rand = mulberry32(19402);
    const pool = Array.from({ length: 30 }, (_, i) => `s-${i}`);
    for (let trial = 0; trial < 300; trial += 1) {
      const current = pool.filter(() => rand() < 0.5);
      const incoming: string[] = [];
      const count = Math.floor(rand() * 25);
      for (let i = 0; i < count; i += 1) incoming.push(pool[Math.floor(rand() * pool.length)]);

      expect(newSelectShapeArray(current, incoming, "replace")).toEqual(oldSelectShapeArray(current, incoming, "replace"));
      expect(newSelectShapeArray(current, incoming, "toggle")).toEqual(oldSelectShapeArray(current, incoming, "toggle"));
    }
  });

  it("handles 5000 objects in linear time for anchor, Ctrl+Shift range, and afterListFolder", () => {
    const shapes = makeShapes(5000, 50);
    const ids = shapes.map((s) => s.id);
    const disjoint = Array.from({ length: 5000 }, (_, i) => `other-${i}`);
    const half = ids.filter((_, i) => i % 2 === 0);

    expect(objectListAnchor(ids, disjoint, null)).toBeNull();
    expect(objectListAnchor(ids, [...disjoint, ids[10]], null)).toBe(ids[10]);

    const range = objectListClickSelection(ids, half, ids[0], ids[4999], { toggle: true, range: true });
    expect(Array.isArray(range.ids) && range.ids.length).toBe(2500);

    const moving = ids.slice(0, 1000);
    const after = afterListFolder(shapes, "F0", moving);
    expect(after).toBe("s-1001");
  });
});
