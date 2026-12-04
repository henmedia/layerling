import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { cadModifierPrimitiveForAnalyticShape } from "@/lib/cadBakeMetadata";
import { createTorusGeometry } from "@/components/workplane/viewportShapeObjects";
import { normalizeTorusAngle, normalizeTorusWall, torusCavityRadius } from "@/lib/torusShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The torus as a swim ring: its tube's cut can run only part of the way round its middle (the angle,
 * centred on its bottom, the gap opening at the top; 180 is the lower half) and the tube can be hollow.
 */

function torusShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "torus-shape",
    name: "Torus",
    kind: "torus",
    color: "#0098c7",
    x: 0,
    z: 0,
    elevation: 0,
    size: 60,
    width: 60,
    depth: 60,
    height: 20,
    torusTubeRatio: 20 / 60,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

function geometryOf(shape: WorkplaneShape) {
  return createTorusGeometry(shape.width ?? 0, shape.height, shape.depth ?? 0, shape);
}

/** The volume the triangles enclose; positive when they all face outward. */
function signedVolume(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let volume = 0;
  for (let index = 0; index < position.count; index += 3) {
    a.fromBufferAttribute(position, index);
    b.fromBufferAttribute(position, index + 1);
    c.fromBufferAttribute(position, index + 2);
    volume += a.dot(b.clone().cross(c)) / 6;
  }
  return volume;
}

/** Every edge of a closed surface is met once each way. */
function openEdges(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const key = (index: number) => [position.getX(index), position.getY(index), position.getZ(index)].map((v) => Math.round(v * 1000)).join(",");
  const edges = new Map<string, number>();
  for (let index = 0; index < position.count; index += 3) {
    for (let corner = 0; corner < 3; corner += 1) {
      const from = key(index + corner);
      const to = key(index + ((corner + 1) % 3));
      if (from === to) continue;
      const reverse = `${to}|${from}`;
      if (edges.has(reverse)) {
        const left = edges.get(reverse)! - 1;
        if (left === 0) edges.delete(reverse);
        else edges.set(reverse, left);
      } else {
        edges.set(`${from}|${to}`, (edges.get(`${from}|${to}`) ?? 0) + 1);
      }
    }
  }
  return edges.size;
}

/** A ring torus of 60 mm with a 20 mm tube: ring 20, tube 10. */
const R = 20;
const r = 10;
const wholeVolume = (tube: number) => 2 * Math.PI * Math.PI * R * tube * tube;
/** The tube's cut centred on its bottom by `angle`, closed by a chord: Pappus with its centroid. */
function sectionVolume(tube: number, angle: number) {
  const sweep = (angle * Math.PI) / 180;
  // Circular segment about the tube's middle, centred on the bottom (-pi/2).
  const area = (tube * tube * (sweep - Math.sin(sweep))) / 2;
  // Its centroid lies on the bisector at 4 r sin^3(s/2) / (3 (s - sin s)) from the middle.
  const reach = (4 * tube * Math.sin(sweep / 2) ** 3) / (3 * (sweep - Math.sin(sweep)));
  const bisector = -Math.PI / 2;
  return 2 * Math.PI * (R + reach * Math.cos(bisector)) * area;
}
/** A band of the wall centred on the bottom by `angle`. */
function bandVolume(outer: number, inner: number, angle: number) {
  const sweep = (angle * Math.PI) / 180;
  const area = ((outer * outer - inner * inner) * sweep) / 2;
  const reach = (4 * Math.sin(sweep / 2) * (outer ** 3 - inner ** 3)) / (3 * sweep * (outer * outer - inner * inner));
  return 2 * Math.PI * (R + reach * Math.cos(-Math.PI / 2)) * area;
}

describe("torus tube angle and hollow (swim ring)", () => {
  it("leaves a torus without the new settings exactly as it was", () => {
    const shape = torusShape();
    expect(signedVolume(geometryOf(shape)) / wholeVolume(r)).toBeCloseTo(1, 1);
    const part = cadModifierPrimitiveForAnalyticShape(shape) as Record<string, unknown>;
    expect(part).toMatchObject({ kind: "torus", majorRadius: R, minorRadius: r });
    expect(part.sectionAngle).toBeUndefined();
    expect(part.cavityRadius).toBeUndefined();
  });

  it.each([1, 45, 90, 180, 270, 359])("closes a %s degree cut with a chord", (angle) => {
    const geometry = geometryOf(torusShape({ torusAngle: angle }));
    expect(openEdges(geometry)).toBe(0);
    expect(signedVolume(geometry) / sectionVolume(r, angle)).toBeCloseTo(1, 1);
  });

  it("keeps the lower half at 180 degrees, flat on top and on the floor of the frame", () => {
    const geometry = geometryOf(torusShape({ torusAngle: 180 }));
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    // The frame runs from -r to r: the round bottom lies on -r, the flat top at the tube's middle (0).
    expect(box.min.y).toBeCloseTo(-r, 3);
    expect(box.max.y).toBeCloseTo(0, 2);
    expect(box.max.x).toBeCloseTo(R + r, 0);
  });

  it("opens the gap at the top: a quarter stays at the bottom, evenly under the ring", () => {
    const geometry = geometryOf(torusShape({ torusAngle: 90 }));
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    // 45 degrees each side of the bottom: as far in as out, the flat top r cos 45 below the middle.
    const side = r * Math.SQRT1_2;
    expect(box.min.x).toBeCloseTo(-(R + side), 1);
    expect(box.max.x).toBeCloseTo(R + side, 1);
    expect(box.min.y).toBeCloseTo(-r, 3);
    expect(box.max.y).toBeCloseTo(-side, 2);
  });

  it("shrinks from the top as the angle goes down from 360", () => {
    const geometry = geometryOf(torusShape({ torusAngle: 300 }));
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    // 150 degrees each side of the bottom: the top loses its cap down to r cos 30 above the middle, the bottom stays.
    expect(box.min.y).toBeCloseTo(-r, 3);
    expect(box.max.y).toBeCloseTo(r * Math.cos(Math.PI / 6), 2);
  });

  it("hollows the tube by the wall, whole and in part", () => {
    const whole = geometryOf(torusShape({ torusHollow: true, torusWall: 2 }));
    expect(openEdges(whole)).toBe(0);
    expect(signedVolume(whole) / (wholeVolume(r) - wholeVolume(8))).toBeCloseTo(1, 1);
    const half = geometryOf(torusShape({ torusHollow: true, torusWall: 2, torusAngle: 180 }));
    expect(openEdges(half)).toBe(0);
    expect(signedVolume(half) / bandVolume(r, 8, 180)).toBeCloseTo(1, 1);
  });

  it("ignores the wall while the tube is solid", () => {
    const solid = geometryOf(torusShape({ torusWall: 2 }));
    expect(signedVolume(solid) / wholeVolume(r)).toBeCloseTo(1, 1);
  });

  it("keeps part of a spindle torus closed, hollow too", () => {
    for (const settings of [{ torusAngle: 200 }, { torusAngle: 120, torusHollow: true, torusWall: 3 }, { torusHollow: true, torusWall: 3 }]) {
      const geometry = geometryOf(torusShape({ torusTubeRatio: 0.8, height: 48, ...settings }));
      expect(openEdges(geometry)).toBe(0);
      expect(signedVolume(geometry)).toBeGreaterThan(0);
    }
  });

  it("keeps the wall and the angle within what the tube allows", () => {
    expect(normalizeTorusAngle(0)).toBe(1);
    expect(normalizeTorusAngle(400)).toBe(360);
    expect(normalizeTorusAngle(undefined)).toBe(360);
    expect(normalizeTorusWall(undefined, 10)).toBe(1);
    expect(normalizeTorusWall(50, 10)).toBeCloseTo(9.9);
    expect(torusCavityRadius(10, false, 2)).toBe(0);
    expect(torusCavityRadius(10, true, 2)).toBeCloseTo(8);
    expect(torusCavityRadius(10, true, undefined)).toBeCloseTo(9);
  });

  it("hands the exact body the angle and the hollow, and keeps them through canonicalizing", () => {
    const shape = canonicalizeShape(torusShape({ torusAngle: 180, torusHollow: true, torusWall: 2 }));
    expect(shape.torusAngle).toBe(180);
    expect(shape.torusHollow).toBe(true);
    expect(shape.torusWall).toBe(2);
    expect(cadModifierPrimitiveForAnalyticShape(shape)).toMatchObject({ kind: "torus", majorRadius: R, minorRadius: r, sectionAngle: 180, cavityRadius: 8 });
  });

  it.each([
    [360, 90, false],
    [180, 90, false],
    [180, 270, true],
    [360, 45, true],
    [90, 200, false],
  ])("closes a tube angle %s with a ring angle %s (hollow %s) with flat ends", (angle, ring, hollow) => {
    const geometry = geometryOf(torusShape({ torusAngle: angle, torusRingAngle: ring, torusHollow: hollow || undefined, torusWall: 2 }));
    expect(openEdges(geometry)).toBe(0);
    const full = hollow ? (angle >= 360 ? wholeVolume(r) - wholeVolume(8) : bandVolume(r, 8, angle)) : angle >= 360 ? wholeVolume(r) : sectionVolume(r, angle);
    expect(signedVolume(geometry) / ((full * ring) / 360)).toBeCloseTo(1, 1);
  });

  it("runs the ring from twelve o'clock clockwise seen from above, like the sector", () => {
    const geometry = geometryOf(torusShape({ torusRingAngle: 90 }));
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    expect(box.min.x).toBeCloseTo(0, 3);
    expect(box.max.x).toBeCloseTo(R + r, 0);
    expect(box.max.z).toBeCloseTo(0, 3);
    expect(box.min.z).toBeCloseTo(-(R + r), 0);
  });

  it("keeps a piece of a spindle ring closed, also where its hollow reaches the axis", () => {
    for (const settings of [{ torusRingAngle: 100 }, { torusRingAngle: 100, torusHollow: true, torusWall: 3 }, { torusRingAngle: 100, torusAngle: 200, torusHollow: true, torusWall: 3 }]) {
      const geometry = geometryOf(torusShape({ torusTubeRatio: 0.8, height: 48, ...settings }));
      expect(openEdges(geometry)).toBe(0);
      expect(signedVolume(geometry)).toBeGreaterThan(0);
    }
  });

  it("hands the exact body the ring angle", () => {
    expect(cadModifierPrimitiveForAnalyticShape(torusShape({ torusRingAngle: 90 }))).toMatchObject({ kind: "torus", ringAngle: 90 });
  });
});
