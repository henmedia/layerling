import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import type { OcctKernel, ShapeHandle } from "occt-wasm";

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "../../fixtures/smooth-loft-sideways-3296.brep.gz");

export function loadSmoothLoft3296(cad: OcctKernel): ShapeHandle {
  return cad.fromBREP(gunzipSync(readFileSync(FIXTURE)).toString("utf8"));
}

/** Mesh points of `shape`, roughly `count` samples. */
export function meshPoints(cad: OcctKernel, shape: ShapeHandle, count: number) {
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
export function meshYRange(cad: OcctKernel, shape: ShapeHandle) {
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
export function distanceToSkin(cad: OcctKernel, shell: ShapeHandle, { x, y, z }: { x: number; y: number; z: number }) {
  const vertex = cad.makeVertex(x, y, z);
  try {
    return cad.distanceBetween(shell, vertex);
  } finally {
    cad.release(vertex);
  }
}

/** Planar face heights of `solid` whose Y sits strictly inside `(low, high)` (cavity floor/ceiling). */
export function interiorHorizontalPlaneYs(cad: OcctKernel, solid: ShapeHandle, low: number, high: number) {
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
export function makeSteppedFreeWallBody(cad: OcctKernel): ShapeHandle {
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
