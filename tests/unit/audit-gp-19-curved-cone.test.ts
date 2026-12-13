import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createCurvedConeGeometry, CURVED_CONE_RINGS, curvedConeRings, curvedConeSection } from "@/lib/curvedCone";

function meshVolume(geometry: THREE.BufferGeometry): number {
  const pos = geometry.getAttribute("position");
  let sum = 0;
  for (let i = 0; i < pos.count; i += 3) {
    const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
    const bx = pos.getX(i + 1), by = pos.getY(i + 1), bz = pos.getZ(i + 1);
    const cx = pos.getX(i + 2), cy = pos.getY(i + 2), cz = pos.getZ(i + 2);
    sum += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return Math.abs(sum) / 6;
}

function meshBounds(geometry: THREE.BufferGeometry) {
  geometry.computeBoundingBox();
  const b = geometry.boundingBox!;
  return { minX: b.min.x, minY: b.min.y, minZ: b.min.z, maxX: b.max.x, maxY: b.max.y, maxZ: b.max.z };
}

/** Reference geometry with the old fixed CURVED_CONE_RINGS = 48 rings. */
function referenceFixedRingsGeometry(width: number, height: number, depth: number, top: number, bend: number, sides: number) {
  const section = curvedConeSection(width, Math.max(0.001, height), top, bend);
  const around = Math.max(3, Math.round(sides));
  const stretch = depth / Math.max(0.001, width);
  const positions: number[] = [];
  const pt = (s: number) => {
    const a = (1 - s) * (1 - s), b = 2 * (1 - s) * s, c = s * s;
    return { r: a * section.base + b * section.control.x + c * section.top, y: b * section.control.z + c * section.height };
  };
  const at = (r: number, y: number, step: number) => {
    const angle = (step / around) * Math.PI * 2;
    return [Math.cos(angle) * r, y, Math.sin(angle) * r * stretch] as const;
  };
  for (let ring = 0; ring < CURVED_CONE_RINGS; ring += 1) {
    const p0 = pt(ring / CURVED_CONE_RINGS);
    const p1 = pt((ring + 1) / CURVED_CONE_RINGS);
    for (let step = 0; step < around; step += 1) {
      const a = at(p0.r, p0.y, step), b = at(p0.r, p0.y, step + 1), c = at(p1.r, p1.y, step + 1), d = at(p1.r, p1.y, step);
      if (p0.r > 1e-9) positions.push(...a, ...c, ...b);
      if (p1.r > 1e-9) positions.push(...a, ...d, ...c);
    }
  }
  for (let step = 0; step < around; step += 1) {
    positions.push(0, 0, 0, ...at(section.base, 0, step), ...at(section.base, 0, step + 1));
    if (section.top > 1e-9) positions.push(0, section.height, 0, ...at(section.top, section.height, step + 1), ...at(section.top, section.height, step));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

describe("audit-gp-19 curved cone ring count", () => {
  it("uses 1 ring for straight cones and cylinders (any bend), matching old 48-ring volume and bounds", () => {
    const cases = [
      { label: "straight frustum", width: 30, height: 30, depth: 30, top: 0.5, bend: 0, sides: 64, expectedTris: 256 },
      { label: "straight pointed cone", width: 30, height: 30, depth: 30, top: 0, bend: 0, sides: 64, expectedTris: 128 },
      { label: "cylinder bend -0.8", width: 30, height: 30, depth: 30, top: 1, bend: -0.8, sides: 64, expectedTris: 256 },
      { label: "cylinder bend +1", width: 30, height: 30, depth: 20, top: 1, bend: 1, sides: 64, expectedTris: 256 },
      { label: "cylinder bend -1", width: 30, height: 30, depth: 30, top: 1, bend: -1, sides: 64, expectedTris: 256 },
    ];
    for (const c of cases) {
      const section = curvedConeSection(c.width, c.height, c.top, c.bend);
      expect(curvedConeRings(section, c.depth / c.width), c.label).toBe(1);

      const next = createCurvedConeGeometry(c.width, c.height, c.depth, c.top, c.bend, c.sides);
      const old = referenceFixedRingsGeometry(c.width, c.height, c.depth, c.top, c.bend, c.sides);
      expect(next.getAttribute("position").count / 3, c.label).toBe(c.expectedTris);
      const oldVol = meshVolume(old);
      const nextVol = meshVolume(next);
      expect(Math.abs(nextVol - oldVol) / oldVol, c.label).toBeLessThan(1e-6);
      const nb = meshBounds(next);
      const ob = meshBounds(old);
      expect(nb.minX).toBeCloseTo(ob.minX, 6);
      expect(nb.maxX).toBeCloseTo(ob.maxX, 6);
      expect(nb.minY).toBeCloseTo(ob.minY, 6);
      expect(nb.maxY).toBeCloseTo(ob.maxY, 6);
      expect(nb.minZ).toBeCloseTo(ob.minZ, 6);
      expect(nb.maxZ).toBeCloseTo(ob.maxZ, 6);
      // All normals must be finite unit vectors.
      const norms = next.getAttribute("normal");
      for (let i = 0; i < norms.count; i += 1) {
        const len = Math.hypot(norms.getX(i), norms.getY(i), norms.getZ(i));
        expect(len).toBeCloseTo(1, 5);
      }
      next.dispose();
      old.dispose();
    }
  });

  it("reduces rings for gently curved cones while keeping the same body (volume within 0.05%, identical bounds)", () => {
    const cases = [
      { width: 30, height: 30, depth: 30, top: 0.25, bend: -0.05 },
      { width: 30, height: 30, depth: 30, top: 0.25, bend: 0.1 },
      { width: 30, height: 30, depth: 20, top: 0.25, bend: -0.8 },
      { width: 30, height: 30, depth: 30, top: 0, bend: 0.8 },
      { width: 30, height: 30, depth: 30, top: 0.25, bend: -1 },
    ];
    for (const c of cases) {
      const section = curvedConeSection(c.width, c.height, c.top, c.bend);
      const rings = curvedConeRings(section, c.depth / c.width);
      expect(rings).toBeGreaterThanOrEqual(2);
      expect(rings).toBeLessThanOrEqual(CURVED_CONE_RINGS);
      if (Math.abs(c.bend) <= 0.1) expect(rings).toBeLessThan(CURVED_CONE_RINGS / 2);

      const next = createCurvedConeGeometry(c.width, c.height, c.depth, c.top, c.bend, 64);
      const old = referenceFixedRingsGeometry(c.width, c.height, c.depth, c.top, c.bend, 64);
      const oldVol = meshVolume(old);
      const nextVol = meshVolume(next);
      expect(Math.abs(nextVol - oldVol) / oldVol).toBeLessThan(0.0005);
      const nb = meshBounds(next);
      const ob = meshBounds(old);
      expect(nb.minX).toBeCloseTo(ob.minX, 5);
      expect(nb.maxX).toBeCloseTo(ob.maxX, 5);
      expect(nb.minY).toBeCloseTo(ob.minY, 5);
      expect(nb.maxY).toBeCloseTo(ob.maxY, 5);
      expect(nb.minZ).toBeCloseTo(ob.minZ, 5);
      expect(nb.maxZ).toBeCloseTo(ob.maxZ, 5);
      next.dispose();
      old.dispose();
    }
  });
});
