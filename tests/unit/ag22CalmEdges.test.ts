import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ALL_EDGE_LINES_SEGMENT_LIMIT, calmEdgesGeometry, getEdgesGeometry } from "@/components/workplane/viewportShapeObjects";
import { fastCalmEdgesGeometry, fastEdgesGeometry } from "@/lib/fastEdgesGeometry";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 22, point 16: a body with a texture of small faces had its edges worked out up to three times
 * over (25, 45 and 70 degrees), corners, normals and edge table each time. fastCalmEdgesGeometry works them out once
 * and must draw the very lines the old steps chose, piece for piece.
 */

const THRESHOLDS = [25, 45, 70];

/** What calmEdgesGeometry did before: threshold after threshold until the lines are few enough. */
function stepwise(geometry: THREE.BufferGeometry, limit: number) {
  let edges = fastEdgesGeometry(geometry, THRESHOLDS[0]);
  let threshold = THRESHOLDS[0];
  for (const next of THRESHOLDS.slice(1)) {
    if (edges.getAttribute("position").count / 2 <= limit) break;
    edges = fastEdgesGeometry(geometry, next);
    threshold = next;
  }
  return { edges, threshold };
}

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function geometries(): [string, THREE.BufferGeometry][] {
  const list: [string, THREE.BufferGeometry][] = [
    ["box", new THREE.BoxGeometry(10, 10, 10)],
    ["sphere", new THREE.SphereGeometry(5, 64, 48)],
    ["sphere non-indexed", new THREE.SphereGeometry(5, 40, 30).toNonIndexed()],
    ["torus knot", new THREE.TorusKnotGeometry(10, 3, 400, 24)],
    ["torus knot coarse", new THREE.TorusKnotGeometry(10, 3, 120, 6)],
    ["cylinder", new THREE.CylinderGeometry(5, 5, 20, 200, 30)],
    ["icosahedron", new THREE.IcosahedronGeometry(5, 12)],
    ["lathe", new THREE.LatheGeometry(Array.from({ length: 60 }, (_, i) => new THREE.Vector2(3 + (i % 2) * 0.6, i * 0.3)), 120)],
  ];
  // Knurl-like noise on a sphere and a cylinder, with some triangles squashed to nothing.
  for (let seed = 1; seed <= 12; seed += 1) {
    const next = random(seed);
    const base = seed % 2 ? new THREE.SphereGeometry(5, 30 + seed * 4, 20 + seed * 3) : new THREE.CylinderGeometry(4, 5, 12, 40 + seed * 10, 10 + seed);
    const geometry = seed % 3 ? base : base.toNonIndexed();
    const position = geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let index = 0; index < position.count; index += 1) {
      const amount = next() < 0.05 ? 0 : 1 + (next() - 0.5) * 0.08 * (seed % 4);
      position.setXYZ(index, position.getX(index) * amount, position.getY(index), position.getZ(index) * amount);
    }
    list.push([`noisy ${seed}`, geometry]);
  }
  return list;
}

describe("fastCalmEdgesGeometry", () => {
  it("draws the lines the threshold steps drew, piece for piece", () => {
    for (const [name, geometry] of geometries()) {
      for (const limit of [0, 50, 400, ALL_EDGE_LINES_SEGMENT_LIMIT, 5000, 1e9]) {
        const old = stepwise(geometry, limit);
        const found = fastCalmEdgesGeometry(geometry, THRESHOLDS, limit)!;
        expect(found, name).not.toBeNull();
        expect(found.threshold, `${name} at ${limit}`).toBe(old.threshold);
        const a = old.edges.getAttribute("position").array as Float32Array;
        const b = found.edges.getAttribute("position").array as Float32Array;
        expect(b.length, `${name} at ${limit}`).toBe(a.length);
        expect(Buffer.from(b.buffer, b.byteOffset, b.byteLength).equals(Buffer.from(a.buffer, a.byteOffset, a.byteLength)), `${name} at ${limit}`).toBe(true);
        expect(found.edges.parameters.thresholdAngle).toBe(old.edges.parameters.thresholdAngle);
      }
    }
  });

  it("leaves geometry three.js must read to the steps", () => {
    const geometry = new THREE.BufferGeometry();
    const interleaved = new THREE.InterleavedBuffer(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3);
    geometry.setAttribute("position", new THREE.InterleavedBufferAttribute(interleaved, 3, 0));
    expect(fastCalmEdgesGeometry(geometry, THRESHOLDS, 10)).toBeNull();
  });
});

/** A knurled cylinder: every other column of corners stands out, so its sides fold at every facet. */
function knurl() {
  const geometry = new THREE.CylinderGeometry(5, 5, 20, 160, 40);
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const z = position.getZ(index);
    const turn = Math.round(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * 160);
    const row = Math.round((position.getY(index) + 10) * 2);
    const out = (turn + row) % 2 ? 1.12 : 1;
    position.setXYZ(index, x * out, position.getY(index), z * out);
  }
  return geometry;
}

describe("calmEdgesGeometry", () => {
  const shape = { id: "s", name: "s", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 } as unknown as WorkplaneShape;

  it("gives the lines of the old steps and the same object the next time", () => {
    const geometry = knurl();
    const old = stepwise(geometry, ALL_EDGE_LINES_SEGMENT_LIMIT);
    expect(old.threshold).toBeGreaterThan(25);
    const first = calmEdgesGeometry(shape, geometry);
    expect(Array.from(first.getAttribute("position").array)).toEqual(Array.from(old.edges.getAttribute("position").array));
    expect(calmEdgesGeometry(shape, geometry)).toBe(first);
    // Kept under its threshold as well, as the steps kept it.
    expect(getEdgesGeometry(shape, geometry, old.threshold)).toBe(first);
    expect(first.userData.cached).toBe(true);
  });

  it("takes a threshold worked out before as it is", () => {
    const geometry = new THREE.SphereGeometry(5, 16, 12);
    const at25 = getEdgesGeometry(shape, geometry, 25);
    expect(calmEdgesGeometry(shape, geometry)).toBe(at25);

    const dense = knurl();
    const dense25 = getEdgesGeometry(shape, dense, 25);
    const calm = calmEdgesGeometry(shape, dense);
    expect(calm).not.toBe(dense25);
    expect(Array.from(calm.getAttribute("position").array)).toEqual(Array.from(stepwise(dense, ALL_EDGE_LINES_SEGMENT_LIMIT).edges.getAttribute("position").array));
  });
});
