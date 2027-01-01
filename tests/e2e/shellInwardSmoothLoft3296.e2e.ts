import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { kernelGaveUpHollowing } from "@/lib/meshHollow";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "../fixtures/smooth-loft-sideways-3296.brep.gz");

/** Mesh points of `shape`, roughly `count` samples. */
function meshPoints(cad: OcctKernel, shape: ShapeHandle, count: number) {
  const copy = cad.copy(shape);
  try {
    const { positions } = cad.tessellate(copy, { linearDeflection: 0.15, angularDeflection: 0.3 });
    const step = Math.max(1, Math.floor(positions.length / 3 / count)) * 3;
    const points: Array<{ x: number; y: number; z: number }> = [];
    for (let i = 0; i < positions.length; i += step) {
      points.push({ x: positions[i], y: positions[i + 1], z: positions[i + 2] });
    }
    return points;
  } finally {
    cad.release(copy);
  }
}

/** Lowest and highest Y of a shape's mesh. */
function meshYRange(cad: OcctKernel, shape: ShapeHandle) {
  const copy = cad.copy(shape);
  try {
    const { positions } = cad.tessellate(copy, { linearDeflection: 0.1, angularDeflection: 0.25 });
    let ymin = Infinity;
    let ymax = -Infinity;
    for (let i = 1; i < positions.length; i += 3) {
      if (positions[i] < ymin) ymin = positions[i];
      if (positions[i] > ymax) ymax = positions[i];
    }
    return { ymin, ymax };
  } finally {
    cad.release(copy);
  }
}

/** Distance from a point to the nearest skin of `shell`. */
function distanceToSkin(cad: OcctKernel, shell: ShapeHandle, { x, y, z }: { x: number; y: number; z: number }) {
  const vertex = cad.makeVertex(x, y, z);
  try {
    return cad.distanceBetween(shell, vertex);
  } finally {
    cad.release(vertex);
  }
}

/** Planar face heights of `solid` whose Y sits strictly inside `(low, high)` (cavity floor/ceiling). */
function interiorHorizontalPlaneYs(cad: OcctKernel, solid: ShapeHandle, low: number, high: number) {
  const faces = cad.getSubShapes(solid, "face");
  const ys: number[] = [];
  try {
    for (const face of faces) {
      if (cad.surfaceType(face) !== "plane") continue;
      const box = cad.getBoundingBox(face, false);
      if (box.ymax - box.ymin > 0.05) continue;
      const y = (box.ymin + box.ymax) / 2;
      if (y > low && y < high) ys.push(y);
    }
    return ys;
  } finally {
    faces.forEach((f) => cad.release(f));
  }
}

/** A stepped body with free B-spline walls and an interior horizontal step at y = 20. */
function makeSteppedFreeWallBody(cad: OcctKernel): ShapeHandle {
  const makeWireAt = (y: number, halfW: number, depth: number, wave: number) => {
    const wall = cad.makeBSplineEdge(
      [-halfW, y, depth, -halfW * 0.4, y, depth + wave, halfW * 0.4, y, depth - wave, halfW, y, depth],
      [], [0, 1], [4, 4], 3,
    );
    const l1 = cad.makeLineEdge({ x: halfW, y, z: depth }, { x: halfW, y, z: -depth });
    const l2 = cad.makeLineEdge({ x: halfW, y, z: -depth }, { x: -halfW, y, z: -depth });
    const l3 = cad.makeLineEdge({ x: -halfW, y, z: -depth }, { x: -halfW, y, z: depth });
    return cad.makeWire([wall, l1, l2, l3]);
  };
  const lower = cad.loft([makeWireAt(0, 30, 22, 6), makeWireAt(20, 26, 20, 5)], true, false);
  const upper = cad.loft([makeWireAt(20, 18, 14, 4), makeWireAt(45, 14, 12, 3)], true, false);
  return cad.fuse(lower, upper);
}

describe("hollowing a smooth loft inward (Issue #3296)", () => {
  let cad: OcctKernel;
  const loft = () => cad.fromBREP(gunzipSync(readFileSync(FIXTURE)).toString("utf8"));

  beforeAll(async () => {
    cad = await initOffsetSidewaysKernel();
  });

  it("hollows the loft with the bottom open (round, 3 mm wall and ceiling)", () => {
    const body = loft();
    const bodyVolume = cad.getVolume(body);
    const [outerShell] = cad.getSubShapes(body, "shell");
    const hollow = shellSolid(cad, body, 3, ["bottom"], "round");
    expect(cad.isValid(hollow)).toBe(true);
    expect(cad.subShapeCount(hollow, "solid")).toBe(1);
    expect(cad.subShapeCount(hollow, "shell")).toBe(1);
    const volume = cad.getVolume(hollow);
    expect(volume).toBeGreaterThan(0);
    expect(volume).toBeLessThan(bodyVolume);
    // Inner wall points in the middle band sit 3 mm from the original outer skin.
    const innerMiddle = meshPoints(cad, hollow, 80)
      .filter(({ y }) => y > 20 && y < 165)
      .map((point) => distanceToSkin(cad, outerShell, point))
      .filter((dist) => dist > 0.5);
    expect(innerMiddle.length).toBeGreaterThan(8);
    for (const dist of innerMiddle) expect(Math.abs(dist - 3)).toBeLessThan(0.05);
    // Ceiling sits at y = 182 (3 mm below top at 185); bottom at y = 0 is open.
    const capYs = interiorHorizontalPlaneYs(cad, hollow, 1, 184);
    expect(capYs.some((y) => Math.abs(y - 182) < 0.05)).toBe(true);
    expect(cad.containsPoint(hollow, { x: 0, y: 1.5, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 92.5, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 181, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 183.5, z: 3 }, 1e-4)).toBe(true);
  }, 180_000);

  it("hollows the loft with both top and bottom open (round, 3 mm wall)", () => {
    const body = loft();
    const bodyVolume = cad.getVolume(body);
    const [outerShell] = cad.getSubShapes(body, "shell");
    const hollow = shellSolid(cad, body, 3, ["bottom", "top"], "round");
    expect(cad.isValid(hollow)).toBe(true);
    expect(cad.subShapeCount(hollow, "solid")).toBe(1);
    expect(cad.subShapeCount(hollow, "shell")).toBe(1);
    const volume = cad.getVolume(hollow);
    expect(volume).toBeGreaterThan(0);
    expect(volume).toBeLessThan(bodyVolume);
    const innerMiddle = meshPoints(cad, hollow, 80)
      .filter(({ y }) => y > 20 && y < 165)
      .map((point) => distanceToSkin(cad, outerShell, point))
      .filter((dist) => dist > 0.5);
    expect(innerMiddle.length).toBeGreaterThan(8);
    for (const dist of innerMiddle) expect(Math.abs(dist - 3)).toBeLessThan(0.05);
    expect(cad.containsPoint(hollow, { x: 0, y: 1.5, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 92.5, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 183.5, z: 3 }, 1e-4)).toBe(false);
  }, 180_000);

  it("hollows the loft closed on all sides with a real enclosed cavity (2 shells, floor at 3 mm, ceiling at 182 mm)", () => {
    const body = loft();
    const bodyVolume = cad.getVolume(body);
    const [outerShell] = cad.getSubShapes(body, "shell");
    const hollow = shellSolid(cad, body, 3, "none", "round");
    expect(cad.isValid(hollow)).toBe(true);
    expect(cad.subShapeCount(hollow, "solid")).toBe(1);
    expect(cad.subShapeCount(hollow, "shell")).toBe(2);
    const volume = cad.getVolume(hollow);
    expect(volume).toBeGreaterThan(0);
    expect(volume).toBeLessThan(bodyVolume);
    // Identify the inner cavity shell (its Y span is strictly inside [0, 185]).
    const shells = cad.getSubShapes(hollow, "shell").map((sh) => ({ sh, ...meshYRange(cad, sh) }));
    const inner = shells.find((s) => s.ymin > 1 && s.ymax < 184);
    expect(inner).toBeDefined();
    expect(inner!.ymin).toBeCloseTo(3, 2);
    expect(inner!.ymax).toBeCloseTo(182, 2);
    const innerMiddle = meshPoints(cad, inner!.sh, 40).filter(({ y }) => y > 20 && y < 165);
    expect(innerMiddle.length).toBeGreaterThan(8);
    for (const point of innerMiddle) {
      expect(Math.abs(distanceToSkin(cad, outerShell, point) - 3)).toBeLessThan(0.05);
    }
    expect(cad.containsPoint(hollow, { x: 0, y: 1.5, z: 3 }, 1e-4)).toBe(true);
    expect(cad.containsPoint(hollow, { x: 0, y: 4, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 92.5, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 181, z: 3 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(hollow, { x: 0, y: 183.5, z: 3 }, 1e-4)).toBe(true);
  }, 180_000);

  it("refuses sharp edges cleanly so the editor can fall back to the mesh instead of hanging", () => {
    const body = loft();
    let caught: unknown = null;
    try {
      shellSolid(cad, body, 3, ["bottom"], "sharp");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(kernelGaveUpHollowing(caught, false)).toBe(true);
  }, 180_000);

  it("keeps a full wall under the interior step of a stepped body with free walls", () => {
    const stepped = makeSteppedFreeWallBody(cad);
    const steppedVol = cad.getVolume(stepped);
    const open = shellSolid(cad, stepped, 2, ["bottom"], "round");
    expect(cad.isValid(open)).toBe(true);
    expect(cad.subShapeCount(open, "solid")).toBe(1);
    expect(cad.subShapeCount(open, "shell")).toBe(1);
    expect(cad.getVolume(open)).toBeLessThan(steppedVol);
    // Point 1 mm below the y = 20 step ledge must remain solid material (not hollowed away).
    expect(cad.containsPoint(open, { x: 0, y: 19, z: 17 }, 1e-4)).toBe(true);
    expect(cad.containsPoint(open, { x: 0, y: 19, z: -17 }, 1e-4)).toBe(true);
    expect(cad.containsPoint(open, { x: 0, y: 15, z: 0 }, 1e-4)).toBe(false);
    expect(cad.containsPoint(open, { x: 0, y: 44, z: 0 }, 1e-4)).toBe(true);

    const closed = shellSolid(cad, stepped, 2, "none", "round");
    expect(cad.isValid(closed)).toBe(true);
    expect(cad.subShapeCount(closed, "solid")).toBe(1);
    expect(cad.subShapeCount(closed, "shell")).toBe(2);
    expect(cad.getVolume(closed)).toBeLessThan(steppedVol);
    expect(cad.containsPoint(closed, { x: 0, y: 19, z: -17 }, 1e-4)).toBe(true);
    expect(cad.containsPoint(closed, { x: 0, y: 15, z: 0 }, 1e-4)).toBe(false);
  }, 120_000);
});
