import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type * as THREE from "three";
import {
  createSkadisGeometry,
  DEFAULT_SKADIS_BOARD,
  DEFAULT_SKADIS_CLEARANCE,
  DEFAULT_SKADIS_SPACER,
  normalizeSkadisOpenEdges,
  SKADIS_BOSS_DIAMETER,
  SKADIS_CLOSED_EDGES,
  skadisBoardLayout,
  skadisBoardPieces,
  skadisOpenBoardSize,
  skadisOpenEdgesValue,
  type SkadisOpenEdges,
} from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";

/*
 * Open edges on the Nordic Board (Discussion #1427): an edge that runs through a column or row of slots, so that boards
 * set edge to edge make one wall whose slots carry on across the seams as on a single board.
 */

const edges = (list: string): SkadisOpenEdges => normalizeSkadisOpenEdges(list);
type Slot = { x: number; y: number };

/** The slots of a board placed with its lower left corner at (x0, y0), the half slots on its edges included. */
function placed(width: number, height: number, open: SkadisOpenEdges, x0: number, y0: number): Slot[] {
  return skadisBoardLayout(width, height, 0, false, open).slots.map(({ x, y }) => ({ x: Math.round((x + width / 2 + x0) * 1000) / 1000, y: Math.round((y + y0) * 1000) / 1000 }));
}

/** Whether all these slots lie on one Skådis grid: 20 mm steps, each column's slots 40 apart, the next column's between. */
function oneGrid(slots: Slot[]) {
  const [first] = slots;
  return slots.every(({ x, y }) => {
    const i = (x - first.x) / 20;
    const k = (y - first.y) / 20;
    return Math.abs(i - Math.round(i)) < 1e-6 && Math.abs(k - Math.round(k)) < 1e-6 && Math.abs(Math.round(i) + Math.round(k)) % 2 === 0;
  });
}

describe("Nordic Board with open edges (Discussion #1427)", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("reads and writes the setting as a list of edges", () => {
    expect(normalizeSkadisOpenEdges(undefined)).toEqual(SKADIS_CLOSED_EDGES);
    expect(normalizeSkadisOpenEdges("top, LEFT,sideways")).toEqual({ left: true, right: false, top: true, bottom: false });
    expect(skadisOpenEdgesValue(edges("bottom,top,right,left"))).toBe("left,right,top,bottom");
    expect(skadisOpenEdgesValue(SKADIS_CLOSED_EDGES)).toBeUndefined();
    expect(skadisOpenBoardSize(200)).toBe(200);
    expect(skadisOpenBoardSize(190)).toBe(200);
    expect(skadisOpenBoardSize(170)).toBe(160);
    expect(skadisOpenBoardSize(5)).toBe(40);
  });

  it("leaves a board closed all round as it was", () => {
    expect(skadisBoardLayout(200, 200, 0, true, SKADIS_CLOSED_EDGES)).toEqual(skadisBoardLayout(200, 200, 0, true));
  });

  it("puts half slots on an open edge, at the places every open edge has them", () => {
    const layout = skadisBoardLayout(160, 200, 0, false, edges("left"));
    const onEdge = layout.slots.filter(({ x }) => Math.abs(x + 80) < 1e-6);
    expect(onEdge.length).toBeGreaterThan(0);
    // The edge column starts with a slot on the first place, as on every open edge.
    const right = skadisBoardLayout(160, 200, 0, false, edges("right")).slots.filter(({ x }) => Math.abs(x - 80) < 1e-6);
    expect(right.map(({ y }) => y)).toEqual(onEdge.map(({ y }) => y));
    // The closed edges keep their border: no slot comes nearer than 7.5 mm to them.
    expect(Math.max(...layout.slots.map(({ x }) => x)) + 2.5).toBeLessThanOrEqual(80 - 7.5 + 1e-6);
  });

  it("carries the grid on across the seam of an edge board and its neighbour", () => {
    const left = placed(160, 200, edges("right"), 0, 0);
    const right = placed(240, 200, edges("left"), 160, 0);
    const seam = (slots: Slot[]) => slots.filter(({ x }) => Math.abs(x - 160) < 1e-6).map(({ y }) => y);
    expect(seam(left).length).toBeGreaterThan(0);
    expect(seam(left)).toEqual(seam(right));
    expect(oneGrid([...left, ...right])).toBe(true);
  });

  it("tiles boards open all round into one grid, both ways", () => {
    const all = edges("left,right,top,bottom");
    const slots: Slot[] = [];
    for (const [x0, y0] of [[0, 0], [160, 0], [0, 120], [160, 120]]) slots.push(...placed(160, 120, all, x0, y0));
    expect(oneGrid(slots)).toBe(true);
    // A board in the middle of a wall: a closed edge board above an open one, sharing the seam's slots.
    const top = placed(160, 120, edges("left,right,bottom"), 0, 240);
    expect(oneGrid([...slots, ...top])).toBe(true);
    const seam = (list: Slot[]) => list.filter(({ y }) => Math.abs(y - 240) < 1e-6).map(({ x }) => x).sort((a, b) => a - b);
    expect(seam(top)).toEqual([...new Set(seam(slots))].filter((x) => x <= 160));
  });

  it("keeps the screw holes on whole columns and places, inside the open edges", () => {
    const layout = skadisBoardLayout(160, 160, DEFAULT_SKADIS_CLEARANCE, true, edges("left,right,top,bottom"));
    expect(layout.screws.length).toBeGreaterThan(0);
    for (const { x, y } of layout.screws) {
      expect(80 - Math.abs(x)).toBeGreaterThanOrEqual(SKADIS_BOSS_DIAMETER / 2);
      expect(Math.min(y, 160 - y)).toBeGreaterThanOrEqual(SKADIS_BOSS_DIAMETER / 2);
      expect(layout.slots.some((slot) => Math.abs(slot.x - x) < 1e-6 && Math.abs(slot.y - y) < 1e-6)).toBe(false);
    }
  });

  it("keeps the full size of a board split along one direction only (Antigravity round 1)", () => {
    const depth = DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_SPACER;
    for (const [width, height, open] of [[480, 160, "left,right"], [160, 480, "top,bottom"], [300, 160, "right,top"]] as const) {
      const geometry = createSkadisGeometry({ width, height, depth, skadisPart: "board", skadisClearance: DEFAULT_SKADIS_CLEARANCE, skadisCornerRadius: 10, skadisOpenEdges: open, skadisSplitBed: 256 });
      geometry.computeBoundingBox();
      const box = geometry.boundingBox!;
      expect(box.max.x - box.min.x).toBeCloseTo(width, 3);
      expect(box.max.y - box.min.y).toBeCloseTo(height, 3);
    }
  });

  it("builds a closed body exactly as large as the board, its corners square at the open edges", () => {
    const depth = DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_SPACER;
    const geometry = createSkadisGeometry({ width: 160, height: 120, depth, skadisPart: "board", skadisClearance: DEFAULT_SKADIS_CLEARANCE, skadisCornerRadius: 10, skadisOpenEdges: "left,bottom" });
    expect(openMeshEdges(geometry)).toBe(0);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(160, 3);
    expect(box.max.y - box.min.y).toBeCloseTo(120, 3);
    const p = geometry.getAttribute("position").array as Float32Array;
    const has = (x: number, y: number) => {
      for (let at = 0; at < p.length; at += 3) if (Math.abs(p[at] - x) < 1e-3 && Math.abs(p[at + 1] - y) < 1e-3) return true;
      return false;
    };
    // Square where an open edge meets the corner, rounded where both edges are closed.
    expect(has(-80, 120)).toBe(true);
    expect(has(80, 0)).toBe(true);
    expect(has(80, 120)).toBe(false);
  });

  it("still splits an open board for the print bed", () => {
    const split = skadisBoardPieces(480, 160, 256, DEFAULT_SKADIS_CLEARANCE, true, 0, edges("left,right"));
    expect(split.pieces.length).toBe(2);
    expect(split.joints.length).toBeGreaterThan(0);
  });

  it("makes a board with open edges from the library and the MCP, and only a board", () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
    const board = makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisOpenEdges: "top,left" });
    expect(board.skadisOpenEdges).toBe("left,top");
    const hook = makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.id === "skadis")!, { x: 0, z: 0 }, { skadisOpenEdges: "left" });
    expect(hook.skadisOpenEdges).toBeUndefined();
    // The MCP's settings go through the shape settings first, which keep the edges in their order.
    expect(normalizeShapeCustomizations({ skadis: { skadisOpenEdges: "top, right,nowhere" } }).skadis?.skadisOpenEdges).toBe("right,top");
    expect(normalizeShapeCustomizations({ skadis: { skadisOpenEdges: "nowhere" } }).skadis?.skadisOpenEdges).toBeUndefined();
  });
});

function openMeshEdges(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute("position").array as Float32Array;
  const key = (at: number) => `${Math.round(p[at] * 1e4)},${Math.round(p[at + 1] * 1e4)},${Math.round(p[at + 2] * 1e4)}`;
  const count = new Map<string, number>();
  for (let at = 0; at < p.length; at += 9) {
    const corners = [key(at), key(at + 3), key(at + 6)];
    if (new Set(corners).size < 3) continue;
    for (let i = 0; i < 3; i += 1) {
      const edge = `${corners[i]}|${corners[(i + 1) % 3]}`;
      count.set(edge, (count.get(edge) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const [edge, n] of count) {
    const [from, to] = edge.split("|");
    if ((count.get(`${to}|${from}`) ?? 0) !== n) open += 1;
  }
  return open;
}
