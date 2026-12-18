import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createKeyholeGeometry, DEFAULT_KEYHOLE_DEPTH, DEFAULT_KEYHOLE_HEAD, DEFAULT_KEYHOLE_LENGTH, DEFAULT_KEYHOLE_LIP, DEFAULT_KEYHOLE_SHANK, keyholeMeasures, normalizeKeyholeLip, normalizeKeyholeShank } from "@/lib/keyholeShape";
import { PICTURE_FRAME_KEYHOLE } from "@/lib/pictureFrame/frameHangers";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";

type Box = { width: number; depth: number; height: number; keyholeShank?: number; keyholeLip?: number };

function triangles(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const index = geometry.index;
  const count = index ? index.count : position.count;
  const point = (i: number) => {
    const k = index ? index.getX(i) : i;
    return [position.getX(k), position.getY(k), position.getZ(k)];
  };
  const list: number[][][] = [];
  for (let i = 0; i < count; i += 3) list.push([point(i), point(i + 1), point(i + 2)]);
  return list;
}

function signedVolume(geometry: THREE.BufferGeometry) {
  let volume = 0;
  for (const [a, b, c] of triangles(geometry)) {
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return volume;
}

/** Every directed edge must be met once by its reverse: the body is closed and its faces agree on which way is out. */
function openEdges(geometry: THREE.BufferGeometry) {
  const key = (p: number[]) => p.map((v) => v.toFixed(5)).join(",");
  const edges = new Map<string, number>();
  for (const tri of triangles(geometry)) {
    for (let i = 0; i < 3; i += 1) {
      const a = key(tri[i]);
      const b = key(tri[(i + 1) % 3]);
      edges.set(`${a}>${b}`, (edges.get(`${a}>${b}`) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const [edge, count] of edges) {
    const [a, b] = edge.split(">");
    if (count !== 1 || edges.get(`${b}>${a}`) !== 1) open += 1;
  }
  return open;
}

/** The volume the keyhole should have: the opening (head hole and shank slot) under the lip, the chamber above it. */
function expectedVolume(box: Box) {
  const m = keyholeMeasures(box);
  const r = m.head / 2;
  const s = m.shank / 2;
  const meet = Math.sqrt(r * r - s * s);
  const opening = Math.PI * r * r + 2 * s * m.travel + (Math.PI * s * s) / 2 - (s * meet + r * r * Math.asin(s / r));
  const chamber = Math.PI * r * r + m.head * m.travel;
  return opening * m.lip + chamber * m.chamber;
}

describe("keyhole shape (Discussion #2788)", () => {
  it("starts as the picture frame's keyhole", () => {
    expect(DEFAULT_KEYHOLE_HEAD).toBe(PICTURE_FRAME_KEYHOLE.head);
    expect(DEFAULT_KEYHOLE_SHANK).toBe(PICTURE_FRAME_KEYHOLE.shank);
    expect(DEFAULT_KEYHOLE_LIP).toBe(PICTURE_FRAME_KEYHOLE.lip);
    const m = keyholeMeasures({ width: DEFAULT_KEYHOLE_HEAD, depth: DEFAULT_KEYHOLE_LENGTH, height: DEFAULT_KEYHOLE_DEPTH });
    expect(m.travel).toBeCloseTo(PICTURE_FRAME_KEYHOLE.travel, 9);
    expect(m.chamber).toBeCloseTo(PICTURE_FRAME_KEYHOLE.chamber, 9);
  });

  it.each<Box>([
    { width: 8.5, depth: 14.5, height: 5.5 },
    { width: 10, depth: 30, height: 8, keyholeShank: 5, keyholeLip: 3 },
    { width: 6, depth: 8, height: 4, keyholeShank: 3 },
    // The slot ends inside the head hole: the opening is the round hole alone.
    { width: 8, depth: 9, height: 4, keyholeShank: 2 },
    // No travel at all: a plain round pocket.
    { width: 8, depth: 8, height: 4 },
  ])("is a closed body that fills its box: %o", (box) => {
    const geometry = createKeyholeGeometry(box);
    expect(openEdges(geometry)).toBe(0);
    expect(signedVolume(geometry)).toBeGreaterThan(0);
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox!;
    expect(bounds.min.y).toBeCloseTo(0, 6);
    expect(bounds.max.y).toBeCloseTo(box.height, 6);
    expect(bounds.max.x - bounds.min.x).toBeCloseTo(box.width, 6);
    expect(bounds.max.z - bounds.min.z).toBeCloseTo(box.depth, 6);
    expect((bounds.max.z + bounds.min.z) / 2).toBeCloseTo(0, 6);
  });

  it("has the volume of the opening under the lip and the chamber above it", () => {
    const box = { width: 8.5, depth: 14.5, height: 5.5, sides: 256 };
    expect(signedVolume(createKeyholeGeometry(box))).toBeCloseTo(expectedVolume(box), 0);
  });

  it("opens at the bottom with the narrow slot, and the chamber above is as wide as the head", () => {
    const geometry = createKeyholeGeometry({ width: 8.5, depth: 14.5, height: 5.5 });
    // Points of the far end (the slot's end, towards -z) at the bottom and under the ceiling.
    const position = geometry.getAttribute("position");
    let bottomFar = 0;
    let topFar = 0;
    for (let i = 0; i < position.count; i += 1) {
      const y = position.getY(i);
      const z = position.getZ(i);
      if (Math.abs(y) < 1e-6) bottomFar = Math.min(bottomFar, z);
      if (Math.abs(y - 5.5) < 1e-6) topFar = Math.min(topFar, z);
    }
    // The chamber reaches the box's far end; the slot stops a head's radius minus the shank's short of it.
    expect(topFar).toBeCloseTo(-14.5 / 2, 6);
    expect(bottomFar).toBeCloseTo(-14.5 / 2 + (8.5 - 4.5) / 2, 6);
  });

  it("keeps the slot narrower than the head hole and the lip thinner than the pocket", () => {
    expect(normalizeKeyholeShank(20, 8)).toBeCloseTo(7.8, 9);
    expect(normalizeKeyholeShank(Number.NaN, 8.5)).toBe(DEFAULT_KEYHOLE_SHANK);
    expect(normalizeKeyholeLip(9, 5)).toBeCloseTo(4.8, 9);
    expect(normalizeKeyholeLip(0, 5)).toBe(0.2);
  });

  it("comes from the library as a hole with the frame's measures", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "keyhole");
    expect(asset?.hole).toBe(true);
    const shape = makeShapeFromAsset(asset!, { x: 0, z: 0 });
    expect(shape.kind).toBe("keyhole");
    expect(shape.width).toBe(DEFAULT_KEYHOLE_HEAD);
    expect(shape.depth).toBe(DEFAULT_KEYHOLE_LENGTH);
    expect(shape.height).toBe(DEFAULT_KEYHOLE_DEPTH);
    expect(shape.keyholeShank).toBe(DEFAULT_KEYHOLE_SHANK);
    expect(shape.keyholeLip).toBe(DEFAULT_KEYHOLE_LIP);
  });

  it("keeps the slot narrower than the head hole and the lip thinner than the pocket also for tiny boxes", () => {
    for (const size of [0.01, 0.03, 0.05, 0.1, 0.2]) {
      expect(normalizeKeyholeShank(10, size)).toBeLessThan(size);
      expect(normalizeKeyholeLip(10, size)).toBeLessThan(size);
    }
  });
});
