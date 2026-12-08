import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { rotateCornerRulerFrame, type CornerRulerFrame } from "@/lib/cornerRulerFrame";
import { normalizePlacementWorkplane, placementWorkplaneFromSurface, type PlacementPoint, type PlacementWorkplane } from "@/lib/placementWorkplaneFrame";

/*
 * The workplane's frame and the framing square's turn are worked out in plain numbers, so the start page does not load
 * three.js. They were worked out with three.js before, and their numbers go into fingerprints and stored designs: the
 * functions below are the ones that stood in placementWorkplane.ts and rulerDimensions.ts, and the plain ones must give
 * the same numbers to the last bit.
 */

const EPSILON = 1e-8;
const vector = (point: PlacementPoint) => new THREE.Vector3(point.x, point.y, point.z);
const point = (value: THREE.Vector3): PlacementPoint => ({
  x: value.x === 0 ? 0 : value.x,
  y: value.y === 0 ? 0 : value.y,
  z: value.z === 0 ? 0 : value.z,
});

function fromSurfaceWithThree(origin: PlacementPoint, surfaceNormal: PlacementPoint, tangentHint: PlacementPoint, reverse = false, upright = false): PlacementWorkplane {
  const normal = vector(surfaceNormal).normalize();
  if (reverse) normal.negate();
  if (upright && Math.abs(normal.y) < 0.999) {
    const zAxis = new THREE.Vector3(0, 1, 0).projectOnPlane(normal).normalize().negate();
    const xAxis = normal.clone().cross(zAxis).normalize();
    return { origin: { x: origin.x, y: origin.y, z: origin.z }, normal: point(normal), xAxis: point(xAxis), zAxis: point(zAxis) };
  }
  let xAxis = vector(tangentHint).projectOnPlane(normal);
  if (xAxis.lengthSq() < EPSILON) {
    const candidates = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)];
    xAxis = candidates.reduce((best, candidate) => {
      const projected = candidate.clone().projectOnPlane(normal);
      return projected.lengthSq() > best.lengthSq() ? projected : best;
    }, new THREE.Vector3());
  }
  xAxis.normalize();
  const zAxis = xAxis.clone().cross(normal).normalize();
  return { origin: { x: origin.x, y: origin.y, z: origin.z }, normal: point(normal), xAxis: point(xAxis), zAxis: point(zAxis) };
}

function orthonormalWithThree(normal: PlacementPoint, xAxis: PlacementPoint, zAxis: PlacementPoint) {
  const n = vector(normal);
  const x = vector(xAxis);
  const z = vector(zAxis);
  const tolerance = 1e-9;
  return Math.abs(n.lengthSq() - 1) < tolerance
    && Math.abs(x.lengthSq() - 1) < tolerance
    && Math.abs(n.dot(x)) < tolerance
    && x.clone().cross(n).distanceToSquared(z) < tolerance;
}

function normalizeWithThree(value: PlacementWorkplane): PlacementWorkplane {
  if (vector(value.normal).lengthSq() < EPSILON || vector(value.xAxis).lengthSq() < EPSILON) {
    return { origin: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 } };
  }
  if (orthonormalWithThree(value.normal, value.xAxis, value.zAxis)) {
    return { origin: value.origin, normal: { ...value.normal }, xAxis: { ...value.xAxis }, zAxis: { ...value.zAxis } };
  }
  return fromSurfaceWithThree(value.origin, value.normal, value.xAxis);
}

function rotateWithThree(frame: CornerRulerFrame): CornerRulerFrame {
  const toVector = (value: PlacementPoint) => new THREE.Vector3(value.x, value.y, value.z);
  const fromVector = (value: THREE.Vector3): PlacementPoint => ({
    x: Math.abs(value.x) < 1e-12 ? 0 : value.x,
    y: Math.abs(value.y) < 1e-12 ? 0 : value.y,
    z: Math.abs(value.z) < 1e-12 ? 0 : value.z,
  });
  const normal = toVector(frame.normal).normalize();
  return {
    xAxis: fromVector(toVector(frame.xAxis).applyAxisAngle(normal, Math.PI / 2)),
    zAxis: fromVector(toVector(frame.zAxis).applyAxisAngle(normal, Math.PI / 2)),
    normal: fromVector(normal),
  };
}

/** A fixed row of numbers that look random, so a failure can be found again. */
function numbers(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every number the same bit for bit: 0 and -0 differ, so does a last digit. */
function sameBits(actual: Record<string, PlacementPoint>, expected: Record<string, PlacementPoint>) {
  for (const key of Object.keys(expected)) {
    for (const axis of ["x", "y", "z"] as const) {
      if (!Object.is(actual[key][axis], expected[key][axis])) return `${key}.${axis}: ${actual[key][axis]} is not ${expected[key][axis]}`;
    }
  }
  return null;
}

describe("the workplane's frame in plain numbers", () => {
  const next = numbers(20261207);
  const any = (): PlacementPoint => ({ x: (next() - 0.5) * 200, y: (next() - 0.5) * 200, z: (next() - 0.5) * 200 });
  const special: PlacementPoint[] = [
    { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 },
    { x: 0, y: 0, z: 0 }, { x: 1e-5, y: 1, z: 0 }, { x: 0.6, y: 0.8, z: 0 }, { x: Math.SQRT1_2, y: Math.SQRT1_2, z: 0 }, { x: 1, y: 1, z: 1 },
  ];

  it("makes a workplane from a face as three.js did, to the last bit", () => {
    const cases: [PlacementPoint, PlacementPoint, PlacementPoint, boolean, boolean][] = [];
    for (const normal of special) for (const tangent of special) for (const reverse of [false, true]) for (const upright of [false, true]) cases.push([any(), normal, tangent, reverse, upright]);
    for (let index = 0; index < 4000; index += 1) cases.push([any(), any(), any(), next() < 0.5, next() < 0.5]);
    const wrong = cases.map((entry) => sameBits(placementWorkplaneFromSurface(...entry), fromSurfaceWithThree(...entry))).filter(Boolean);
    expect(wrong).toEqual([]);
  });

  it("brings a stored workplane into form as three.js did: a valid frame kept as it is, any other made anew", () => {
    const stored: PlacementWorkplane[] = [];
    for (let index = 0; index < 2000; index += 1) {
      // A frame as it was stored, and the same one with a little more or less off in its last digits.
      const made = fromSurfaceWithThree(any(), any(), any(), next() < 0.5, next() < 0.5);
      stored.push(made);
      const off = 10 ** -(4 + Math.floor(next() * 9));
      stored.push({ ...made, zAxis: { x: made.zAxis.x + off, y: made.zAxis.y, z: made.zAxis.z } });
      stored.push({ ...made, xAxis: { x: made.xAxis.x, y: made.xAxis.y + off, z: made.xAxis.z } });
      stored.push({ origin: any(), normal: any(), xAxis: any(), zAxis: any() });
    }
    for (const normal of special) for (const xAxis of special) stored.push({ origin: any(), normal, xAxis, zAxis: any() });
    const wrong = stored.map((entry) => sameBits(normalizePlacementWorkplane(entry), normalizeWithThree(entry))).filter(Boolean);
    expect(wrong).toEqual([]);
  });

  it("turns a framing square's frame a quarter as three.js did", () => {
    const frames: CornerRulerFrame[] = [{ xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 }, normal: { x: 0, y: 1, z: 0 } }];
    for (let index = 0; index < 2000; index += 1) {
      const made = fromSurfaceWithThree(any(), any(), any(), next() < 0.5, next() < 0.5);
      frames.push({ xAxis: made.xAxis, zAxis: made.zAxis, normal: made.normal });
      frames.push({ xAxis: any(), zAxis: any(), normal: any() });
    }
    // Four quarter turns in a row, as four clicks on the handle make them.
    const wrong = frames.map((frame) => {
      let plain = frame;
      let three = frame;
      for (let turn = 0; turn < 4; turn += 1) {
        plain = rotateCornerRulerFrame(plain);
        three = rotateWithThree(three);
        const difference = sameBits(plain, three);
        if (difference) return difference;
      }
      return null;
    }).filter(Boolean);
    expect(wrong).toEqual([]);
  });
});
