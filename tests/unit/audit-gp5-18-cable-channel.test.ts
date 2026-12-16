import { describe, expect, it } from "vitest";
import { cableEndNear, cableGrid, findCableChannel, levelCableEnd, type CableEnd } from "@/lib/cableChannel";

function boxTriangles(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number[] {
  const quad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => [
    ...a, ...b, ...c, ...a, ...c, ...d,
  ];
  return [
    ...quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]),
    ...quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]),
    ...quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]),
    ...quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]),
    ...quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]),
    ...quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]),
  ];
}

describe("Audit gp5-18: cableChannel damaged meshes and disconnected A* reuse", () => {
  it("ignores non-finite triangles in cableGrid, cableEndNear, and levelCableEnd, and returns null when no finite triangles exist", () => {
    const valid = boxTriangles(0, 0, 0, 60, 40, 40);
    const infFirst = new Float32Array([0, Number.POSITIVE_INFINITY, 0, 10, 0, 0, 0, 0, 10, ...valid]);
    const nanFirst = new Float32Array([0, Number.NaN, 0, 10, 0, 0, 0, 0, 10, ...valid]);
    const onlyInf = new Float32Array([0, Number.POSITIVE_INFINITY, 0, 10, 0, 0, 0, 0, 10]);

    expect(cableGrid(onlyInf)).toBeNull();

    const gridFromInf = cableGrid(infFirst);
    expect(gridFromInf).not.toBeNull();
    expect(Number.isFinite(gridFromInf!.step)).toBe(true);
    expect(gridFromInf!.n.every((dim) => Number.isFinite(dim) && dim > 2)).toBe(true);

    const entry: CableEnd = { point: [0, 20, 20], normal: [-1, 0, 0] };
    const exit: CableEnd = { point: [60, 20, 20], normal: [1, 0, 0] };
    const found = findCableChannel(gridFromInf!, entry, exit, { diameter: 4, minWall: 1.5 });
    expect(found.ok).toBe(true);

    // Leading NaN/Inf triangle must not poison cableEndNear or levelCableEnd.
    for (const damaged of [infFirst, nanFirst]) {
      const near = cableEndNear(damaged, [0, 20, 20]);
      expect(near).not.toBeNull();
      expect(near!.point.every(Number.isFinite)).toBe(true);
      expect(near!.normal.every(Number.isFinite)).toBe(true);
      expect(near!.point[0]).toBeCloseTo(0, 5);

      const levelled = levelCableEnd(damaged, { point: [0, 25, 20], normal: [-1, 0, 0] }, exit);
      expect(levelled.point.every(Number.isFinite)).toBe(true);
      expect(levelled.normal.every(Number.isFinite)).toBe(true);
      expect(levelled.point[1]).toBeCloseTo(25, 5);
    }
  });

  it("still finds a channel or returns noWay identically on disconnected thick blocks", () => {
    const twoBlocks = new Float32Array([
      ...boxTriangles(0, 0, 0, 60, 40, 40),
      ...boxTriangles(64, 0, 0, 124, 40, 40),
    ]);
    const grid = cableGrid(twoBlocks)!;
    expect(grid).not.toBeNull();
    const entry: CableEnd = { point: [0, 20, 20], normal: [-1, 0, 0] };
    const exit: CableEnd = { point: [124, 20, 20], normal: [1, 0, 0] };
    expect(findCableChannel(grid, entry, exit, { diameter: 5, minWall: 1.5, shape: "round" })).toEqual({ ok: false, error: "noWay" });
    expect(findCableChannel(grid, entry, exit, { diameter: 4, width: 12, minWall: 1.5, shape: "slot" })).toEqual({ ok: false, error: "noWay" });

    // A channel within one block still succeeds cleanly.
    const sameBlockExit: CableEnd = { point: [60, 20, 20], normal: [1, 0, 0] };
    const ok = findCableChannel(grid, entry, sameBlockExit, { diameter: 5, minWall: 1.5, shape: "round" });
    expect(ok.ok).toBe(true);
  });
});
