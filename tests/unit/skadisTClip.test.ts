import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { canonicalizeShape, hasFixedSize } from "@/lib/workplaneShapes";
import {
  createSkadisGeometry,
  normalizeSkadisPart,
  SKADIS_BOARD_THICKNESS,
  SKADIS_SLOT_HEIGHT,
  SKADIS_SLOT_WIDTH,
  skadisFixedSize,
  skadisNeedsKernel,
  skadisPartWithoutHooks,
  T_CLIP_FLUSH_WIDTH,
  T_CLIP_FOOT_LENGTH,
  T_CLIP_HEAD_WIDTH,
  T_CLIP_SEAT_DIAMETER,
  T_CLIP_SEAT_SLOT_DEPTH,
  T_CLIP_SEAT_SLOT_LENGTH,
  T_CLIP_SEAT_SLOT_WIDTH,
  T_CLIP_SEAT_THICKNESS,
  T_CLIP_STEM_WIDTH,
  T_CLIP_THICKNESS,
  tClipBoard,
  tClipHalfOutline,
  tClipIsFlush,
  tClipLength,
  tClipStemLength,
} from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { displayShapeName, libraryShapeAssets, makeShapeFromAsset, shapeAssetLabel } from "@/lib/shapeCatalog";
import { guideSectionForShape } from "@/lib/guideLinks";

/** Directed half-edges without a partner on a 1e-4 mm grid: holes in the surface. */
function openEdges(geometry: THREE.BufferGeometry) {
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

function signedVolume(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute("position").array as Float32Array;
  let volume = 0;
  for (let at = 0; at < p.length; at += 9) {
    const a = new THREE.Vector3(p[at], p[at + 1], p[at + 2]);
    const b = new THREE.Vector3(p[at + 3], p[at + 4], p[at + 5]);
    const c = new THREE.Vector3(p[at + 6], p[at + 7], p[at + 8]);
    volume += a.dot(b.cross(c)) / 6;
  }
  return volume;
}

/** Where the body crosses the line at height y in the plane z: the smallest and largest x of its section there. */
function spanAt(geometry: THREE.BufferGeometry, z: number, y: number) {
  const p = geometry.getAttribute("position").array as Float32Array;
  const xs: number[] = [];
  for (let at = 0; at < p.length; at += 9) {
    const corners = [0, 3, 6].map((o) => new THREE.Vector3(p[at + o], p[at + o + 1], p[at + o + 2]));
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < 3; i += 1) {
      const a = corners[i];
      const b = corners[(i + 1) % 3];
      if ((a.z - z) * (b.z - z) < 0) points.push(a.clone().lerp(b, (z - a.z) / (b.z - a.z)));
    }
    if (points.length !== 2) continue;
    const [a, b] = points;
    if ((a.y - y) * (b.y - y) <= 0 && Math.abs(b.y - a.y) > 1e-9) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
  }
  return { min: Math.min(...xs), max: Math.max(...xs) };
}

function ringArea(ring: Array<[number, number]>) {
  return Math.abs(ring.reduce((sum, [x, y], i) => {
    const [nx, ny] = ring[(i + 1) % ring.length];
    return sum + x * ny - nx * y;
  }, 0)) / 2;
}

const outlineArea = (flush: boolean, board: number) => {
  const half = tClipHalfOutline(flush, board);
  return ringArea([...half, ...half.slice().reverse().map(([x, s]) => [-x, s] as [number, number])]);
};

describe("T-Clip and seat for the Nordic board (Discussion #2482)", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("has the measures of the published clips: 18.6 mm standard and 14.7 mm flush for a 5 mm board, 0.43 mm more for a painted one", () => {
    expect(tClipLength(false, 5)).toBeCloseTo(18.6, 2);
    expect(tClipLength(true, 5)).toBeCloseTo(14.7, 2);
    // The painted board's clips are 19.05 and 15.19 mm long.
    expect(tClipLength(false, 5.43)).toBeCloseTo(19.03, 1);
    expect(tClipLength(true, 5.43)).toBeCloseTo(15.13, 1);
    expect(T_CLIP_HEAD_WIDTH).toBeCloseTo(28.27);
    expect(T_CLIP_FLUSH_WIDTH).toBeCloseTo(19.95);
    expect(T_CLIP_THICKNESS).toBe(4.8);
  });

  it("goes through seat and board: the foot passes both slots upright and lies across them turned", () => {
    // Upright: the foot's length and the clip's thickness pass the board's 5 x 15 mm slot and the seat's.
    expect(T_CLIP_FOOT_LENGTH).toBeLessThan(SKADIS_SLOT_HEIGHT);
    expect(T_CLIP_FOOT_LENGTH).toBeLessThan(T_CLIP_SEAT_SLOT_LENGTH);
    expect(T_CLIP_THICKNESS).toBeLessThan(SKADIS_SLOT_WIDTH);
    expect(T_CLIP_STEM_WIDTH).toBeLessThanOrEqual(SKADIS_SLOT_WIDTH);
    expect(T_CLIP_STEM_WIDTH).toBeLessThan(T_CLIP_SEAT_SLOT_WIDTH);
    // Turned a quarter: the foot reaches well past the slot's 5 mm width behind the board.
    expect(T_CLIP_FOOT_LENGTH / 2 - SKADIS_SLOT_WIDTH / 2).toBeGreaterThan(4);
    // The stem is the board and the seat's slot, 0.2 mm shorter so that it pulls the seat tight.
    expect(tClipStemLength(SKADIS_BOARD_THICKNESS)).toBeCloseTo(SKADIS_BOARD_THICKNESS + T_CLIP_SEAT_SLOT_DEPTH - 0.2);
    // The bar is as wide as the seat's hole, so it turns in it.
    expect(T_CLIP_HEAD_WIDTH).toBeLessThanOrEqual(T_CLIP_SEAT_DIAMETER);
  });

  it("reads back the same length from a stored depth, so saving and loading the clip changes nothing", () => {
    for (const flush of [false, true]) {
      for (let step = 0; step <= 400; step += 1) {
        const depth = 12 + step * 0.0371 + 0.000000000000005;
        const once = tClipLength(flush, tClipBoard(flush, depth));
        expect(tClipLength(flush, tClipBoard(flush, once))).toBe(once);
      }
      const stored = 18.600000000000005;
      const once = tClipLength(flush, tClipBoard(flush, stored));
      expect(tClipLength(flush, tClipBoard(flush, once))).toBe(once);
    }
  });

  it("tells standard from flush by the width and the board by the length, held to 3 to 10 mm", () => {
    expect(tClipIsFlush(T_CLIP_FLUSH_WIDTH)).toBe(true);
    expect(tClipIsFlush(T_CLIP_HEAD_WIDTH)).toBe(false);
    expect(tClipIsFlush(24.2)).toBe(false);
    expect(tClipIsFlush(24)).toBe(true);
    expect(tClipIsFlush(undefined)).toBe(false);
    for (const flush of [false, true]) {
      for (const board of [3, 5, 5.4, 10]) expect(tClipBoard(flush, tClipLength(flush, board))).toBeCloseTo(board, 9);
      expect(tClipBoard(flush, 1)).toBe(3);
      expect(tClipBoard(flush, 100)).toBe(10);
      expect(tClipBoard(flush, Number.NaN)).toBe(5);
      expect(tClipBoard(flush, undefined)).toBe(5);
    }
    expect(skadisFixedSize({ skadisPart: "tClip", width: 99, height: 99, depth: 1 })).toEqual({ width: T_CLIP_HEAD_WIDTH, height: T_CLIP_THICKNESS, depth: tClipLength(false, 3) });
    expect(skadisFixedSize({ skadisPart: "tClip", width: 20, height: 1, depth: 15.1 })).toEqual({ width: T_CLIP_FLUSH_WIDTH, height: T_CLIP_THICKNESS, depth: tClipLength(true, 5.4) });
    expect(skadisFixedSize({ skadisPart: "tClipSeat", width: 5, height: 5, depth: 50 })).toEqual({ width: T_CLIP_SEAT_DIAMETER, height: T_CLIP_SEAT_DIAMETER, depth: T_CLIP_SEAT_THICKNESS });
  });

  it("builds both clips as closed bodies lying flat, the foot at the back", () => {
    for (const flush of [false, true]) {
      for (const board of [3, 5, 5.4, 10]) {
        const length = tClipLength(flush, board);
        const width = flush ? T_CLIP_FLUSH_WIDTH : T_CLIP_HEAD_WIDTH;
        const geometry = createSkadisGeometry({ width, height: T_CLIP_THICKNESS, depth: length, skadisPart: "tClip" });
        expect(openEdges(geometry), `${flush} ${board}`).toBe(0);
        const box = geometry.boundingBox!;
        expect(box.max.x - box.min.x).toBeCloseTo(width, 2);
        expect(box.min.y).toBeCloseTo(0, 4);
        expect(box.max.y).toBeCloseTo(T_CLIP_THICKNESS, 4);
        expect(box.min.z).toBeCloseTo(-length / 2, 4);
        expect(box.max.z).toBeCloseTo(length / 2, 4);
        // The rounded foot ends and stem edges take a little off the flat outline's prism.
        const prism = outlineArea(flush, board) * T_CLIP_THICKNESS;
        const volume = signedVolume(geometry);
        expect(volume).toBeLessThan(prism - 5);
        expect(volume).toBeGreaterThan(prism * 0.9);
        // The foot is at -z: it is narrower than the head.
        expect(spanAt(geometry, -length / 2 + 3, 2.4).max).toBeCloseTo(T_CLIP_FOOT_LENGTH / 2, 2);
      }
    }
  });

  it("rounds the foot's ends across its thickness, so it turns behind the board", () => {
    const length = tClipLength(false, 5);
    const geometry = createSkadisGeometry({ width: T_CLIP_HEAD_WIDTH, height: T_CLIP_THICKNESS, depth: length, skadisPart: "tClip" });
    const z = -length / 2 + 3;
    expect(spanAt(geometry, z, 2.4).max).toBeCloseTo(7.4, 2);
    // 0.2 mm above the plate the half circle of radius 2.4 has come in to 5 + sqrt(2.4² - 2.2²).
    const edge = 5 + Math.sqrt(2.4 ** 2 - 2.2 ** 2);
    expect(spanAt(geometry, z, 0.2).max).toBeCloseTo(edge, 1);
    expect(-spanAt(geometry, z, 4.6).min).toBeCloseTo(edge, 1);
  });

  it("rounds two opposite edges of the stem, so it turns one way in the slot and stops", () => {
    const length = tClipLength(false, 5);
    const geometry = createSkadisGeometry({ width: T_CLIP_HEAD_WIDTH, height: T_CLIP_THICKNESS, depth: length, skadisPart: "tClip" });
    // The stem's middle: 5 mm for the foot and half the 7.1 mm stem from the foot's end.
    const z = -length / 2 + 5 + 3.55;
    const cut = -2.5 + 2.4 - Math.sqrt(2.4 ** 2 - 2.2 ** 2);
    const low = spanAt(geometry, z, 0.2);
    const high = spanAt(geometry, z, 4.6);
    // Near the plate one side is square and the other round; at the top the other way round.
    expect(low.min).toBeCloseTo(-2.5, 2);
    expect(low.max).toBeCloseTo(-cut, 1);
    expect(high.min).toBeCloseTo(cut, 1);
    expect(high.max).toBeCloseTo(2.5, 2);
  });

  it("builds the seat as a closed disc with the slot through its back and the cone to its front", () => {
    const geometry = createSkadisGeometry({ width: 1, height: 1, depth: 1, skadisPart: "tClipSeat" });
    expect(openEdges(geometry)).toBe(0);
    const box = geometry.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(T_CLIP_SEAT_DIAMETER, 1);
    expect(box.min.y).toBeCloseTo(0, 1);
    expect(box.max.y).toBeCloseTo(T_CLIP_SEAT_DIAMETER, 1);
    expect(box.min.z).toBeCloseTo(-T_CLIP_SEAT_THICKNESS / 2, 4);
    expect(box.max.z).toBeCloseTo(T_CLIP_SEAT_THICKNESS / 2, 4);
    const r = T_CLIP_SEAT_DIAMETER / 2;
    const slot = T_CLIP_SEAT_SLOT_WIDTH * (T_CLIP_SEAT_SLOT_LENGTH - T_CLIP_SEAT_SLOT_WIDTH) + Math.PI * (T_CLIP_SEAT_SLOT_WIDTH / 2) ** 2;
    const coneHeight = T_CLIP_SEAT_THICKNESS - T_CLIP_SEAT_SLOT_DEPTH;
    const cone = (Math.PI * coneHeight / 3) * (8.13 ** 2 + 8.13 * 10.65 + 10.65 ** 2);
    const expected = Math.PI * r * r * T_CLIP_SEAT_THICKNESS - slot * T_CLIP_SEAT_SLOT_DEPTH - cone;
    expect(signedVolume(geometry) / expected).toBeCloseTo(1, 2);
    // Behind, at the back face, only the slot is open: 2.6 mm to the side of the middle is seat.
    expect(spanAt(geometry, -T_CLIP_SEAT_THICKNESS / 2 + 1, r).max).toBeCloseTo(r, 1);
    // At the front the cone is 21.3 mm wide.
    const front = spanAt(geometry, T_CLIP_SEAT_THICKNESS / 2 - 0.01, r + 9);
    expect(front.max).toBeCloseTo(Math.sqrt(r * r - 81), 1);
  });

  it("is a part without hooks in one size, built by Manifold, and comes from the library after openGrid's snap", () => {
    expect(normalizeSkadisPart("tClip")).toBe("tClip");
    expect(normalizeSkadisPart("tClipSeat")).toBe("tClipSeat");
    expect(skadisPartWithoutHooks("tClip")).toBe(true);
    expect(skadisPartWithoutHooks("tClipSeat")).toBe(true);
    expect(skadisNeedsKernel("tClip")).toBe(true);
    const base = { id: "s", name: "S", kind: "skadis", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0 };
    const clip = canonicalizeShape({ ...base, skadisPart: "tClip", width: 21, depth: 30, height: 9, size: 30 } as WorkplaneShape);
    expect([clip.width, clip.height, clip.depth]).toEqual([T_CLIP_FLUSH_WIDTH, T_CLIP_THICKNESS, tClipLength(true, 10)]);
    expect(hasFixedSize(clip)).toBe(true);
    const seat = canonicalizeShape({ ...base, skadisPart: "tClipSeat", width: 50, depth: 9, height: 9, size: 50 } as WorkplaneShape);
    expect([seat.width, seat.height, seat.depth]).toEqual([T_CLIP_SEAT_DIAMETER, T_CLIP_SEAT_DIAMETER, T_CLIP_SEAT_THICKNESS]);
    expect(hasFixedSize(seat)).toBe(true);
    const make = (id: string) => makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === id)!, { x: 0, z: 0 });
    const made = make("skadisTClip");
    expect(made).toMatchObject({ kind: "skadis", skadisPart: "tClip", width: T_CLIP_HEAD_WIDTH, height: T_CLIP_THICKNESS });
    expect(made.depth).toBeCloseTo(tClipLength(false, 5), 6);
    expect(made.skadisFillet).toBeUndefined();
    const madeSeat = make("skadisTClipSeat");
    expect(madeSeat).toMatchObject({ kind: "skadis", skadisPart: "tClipSeat", width: T_CLIP_SEAT_DIAMETER, height: T_CLIP_SEAT_DIAMETER, depth: T_CLIP_SEAT_THICKNESS });
    const ids = libraryShapeAssets.map((asset) => asset.id);
    expect(ids.indexOf("skadisTClip")).toBe(ids.indexOf("skadisOpenGridConnector") + 1);
    expect(ids.indexOf("skadisTClipSeat")).toBe(ids.indexOf("skadisTClip") + 1);
    for (const shape of [made, madeSeat]) {
      expect(guideSectionForShape(shape)).toBe("skadis");
      expect(displayShapeName(shape)).toBe(shapeAssetLabel(libraryShapeAssets.find((asset) => asset.name === shape.name)!));
    }
  });
});
