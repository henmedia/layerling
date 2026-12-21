import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createGearGeometry } from "@/lib/gearGeometry";
import { createHirthGeometry } from "@/lib/hirthGeometry";
import { createPulleyGeometry, pulleyMeasures } from "@/lib/pulleyGeometry";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { SHAFT_PRESETS, shaftBore, shaftBoreArea, shaftBoreCornerAngles, shaftBoreCustomization, shaftBoreLoop, shaftBoreRadiusAt, shaftBoreRing, shaftPresetOf, type ShaftBoreFields } from "@/lib/shaftBore";

/*
 * The splined bore for a servo's output shaft (Discussion #1681): the shaft's measures come out as given, the
 * clearance is the same distance on every wall, flanks included, and every shape with a bore stays closed with it.
 */

type P2 = { x: number; z: number };
const futaba: ShaftBoreFields = { boreForm: "spline", boreFlat: 5.32, boreTeeth: 25 };

function triangles(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = flat.getAttribute("position");
  return Array.from({ length: position.count / 3 }, (_, t) => [0, 1, 2].map((k) => new THREE.Vector3(position.getX(t * 3 + k), position.getY(t * 3 + k), position.getZ(t * 3 + k))));
}

const volume = (geometry: THREE.BufferGeometry) => triangles(geometry).reduce((sum, [a, b, c]) => sum + a.dot(b.clone().cross(c)) / 6, 0);

/** Every edge, welded to 1e-5 mm, belongs to exactly two triangles, once each way. */
function isClosed(geometry: THREE.BufferGeometry) {
  const key = (p: THREE.Vector3) => p.toArray().map((value) => Math.round(value * 1e5)).join(",");
  const edges = new Map<string, number>();
  for (const tri of triangles(geometry)) {
    tri.forEach((p, i) => {
      const [a, b] = [key(p), key(tri[(i + 1) % 3])];
      if (a !== b) edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) ?? 0) + 1);
    });
  }
  return [...edges].every(([edge, count]) => count === 1 && edges.get(edge.split("|").reverse().join("|")) === 1);
}

const ringArea = (points: P2[]) => Math.abs(points.reduce((sum, p, i) => {
  const q = points[(i + 1) % points.length];
  return sum + p.x * q.z - q.x * p.z;
}, 0)) / 2;

function distanceToRing(point: P2, ring: P2[]) {
  return Math.min(...ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const d = { x: b.x - a.x, z: b.z - a.z };
    const t = Math.min(1, Math.max(0, ((point.x - a.x) * d.x + (point.z - a.z) * d.z) / (d.x * d.x + d.z * d.z)));
    return Math.hypot(point.x - a.x - t * d.x, point.z - a.z - t * d.z);
  }));
}

describe("splined bore measures (Discussion #1681)", () => {
  it("has the shaft's diameter over the splines and its root between them, a groove on +x", () => {
    const bore = shaftBore(5.92, futaba)!;
    expect(bore.radius).toBeCloseTo(2.96, 9);
    expect(bore.flat).toMatchObject({ offset: expect.closeTo(2.66, 9), spline: { teeth: 25 } });
    expect(shaftBoreRadiusAt(bore, 0)).toBeCloseTo(2.96, 9);
    expect(shaftBoreRadiusAt(bore, Math.PI / 25)).toBeCloseTo(2.66, 9);
    expect(shaftBoreRadiusAt(bore, 2 * Math.PI * (7 / 25))).toBeCloseTo(2.96, 9);
    expect(shaftBoreCornerAngles(bore)).toHaveLength(100);
  });

  it("knows the servos as presets, and only with their own number of splines", () => {
    const servos = SHAFT_PRESETS.filter((preset) => preset.form === "spline");
    expect(servos.map((preset) => preset.teeth)).toEqual([25, 24, 21]);
    for (const preset of servos) expect(shaftPresetOf(preset.diameter, { boreForm: "spline", boreFlat: preset.flat, boreTeeth: preset.teeth })).toBe(preset);
    expect(shaftPresetOf(5.92, { ...futaba, boreTeeth: 23 })).toBeUndefined();
  });

  it.each<[string, number, ShaftBoreFields, number?]>([
    ["25 splines", 5.92, futaba],
    ["25 splines with clearance", 5.92, { ...futaba, boreClearance: 0.1 }],
    ["splines down to points", 5.92, { ...futaba, boreClearance: 0.2 }],
    ["4 splines", 10, { boreForm: "spline", boreTeeth: 4 }],
    ["4 deep splines", 10, { boreForm: "spline", boreTeeth: 4, boreFlat: 1, boreClearance: 0.3 }],
    ["60 splines", 20, { boreForm: "spline", boreTeeth: 60 }],
    ["splines held back by the limit", 5.92, { ...futaba, boreClearance: 0.5 }, 6.1],
  ])("draws %s alike as ring, loop, reach and area", (_name, diameter, fields, limit) => {
    const bore = shaftBore(diameter, fields, limit)!;
    expect(bore.flat?.spline).toBeDefined();
    const ring = shaftBoreRing(bore, Math.PI / 1440);
    expect(ringArea(ring) / shaftBoreArea(bore)).toBeCloseTo(1, 5);
    for (const point of ring) expect(Math.hypot(point.x, point.z)).toBeCloseTo(shaftBoreRadiusAt(bore, Math.atan2(point.z, point.x)), 9);
    // Once round and never back.
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      expect(p.x * q.z - q.x * p.z).toBeGreaterThan(0);
    });
    const loop = shaftBoreLoop(bore);
    let at: P2 = { x: loop.x, z: loop.z };
    for (const segment of loop.segments) {
      if (segment.kind === "arc") {
        expect(segment.rx * Math.cos(segment.start)).toBeCloseTo(at.x, 9);
        expect(segment.rz * Math.sin(segment.start)).toBeCloseTo(at.z, 9);
        expect(segment.end).toBeGreaterThan(segment.start);
      }
      at = { x: segment.x, z: segment.z };
    }
    expect(at.x).toBeCloseTo(loop.x, 9);
    expect(at.z).toBeCloseTo(loop.z, 9);
  });

  it("gives the shaft the same room on every wall, flanks and points included", () => {
    for (const clearance of [0.05, 0.1, 0.15, 0.2]) {
      const shaft = shaftBoreRing(shaftBore(5.92, futaba)!, Math.PI / 2880);
      const hole = shaftBoreRing(shaftBore(5.92, { ...futaba, boreClearance: clearance })!, Math.PI / 720);
      const gaps = hole.map((point) => distanceToRing(point, shaft));
      expect(Math.min(...gaps)).toBeGreaterThan(clearance - 1e-4);
    }
  });

  it("has no arc too short for the kernel just before the ridges come to a point (Antigravity)", () => {
    for (let eps = 1e-10; eps < 1e-2; eps *= 2) {
      const loop = shaftBoreLoop(shaftBore(5.92, { ...futaba, boreClearance: 1 }, 6.053869440964 - eps)!);
      for (const segment of loop.segments) if (segment.kind === "arc") expect(segment.rx * (segment.end - segment.start)).toBeGreaterThan(9e-6);
    }
  });

  it("is a round hole where the clearance leaves nothing of the splines, or there is no depth", () => {
    expect(shaftBore(5.92, { ...futaba, boreClearance: 1 })).toEqual({ radius: expect.closeTo(3.96, 9) });
    expect(shaftBore(5.92, { ...futaba, boreFlat: 5.92 })).toEqual({ radius: 2.96 });
  });
});

describe("shapes with a splined bore (Discussion #1681)", () => {
  const gearBase = { width: 30, depth: 30, height: 6, teeth: 12, toothSize: 2.5, centerHoleSize: 5.92 };
  const bores: ShaftBoreFields[] = [futaba, { ...futaba, boreClearance: 0.1 }, { ...futaba, boreClearance: 0.2 }];

  it.each([
    ["spur gear", { gearType: "spur" as const }],
    ["involute spur gear", { gearType: "spur" as const, gearProfile: "involute" as const, gearPressureAngle: 20 }],
    ["helical gear", { gearType: "helical" as const, helixAngle: 22.5, helixQuality: 16 }],
    ["herringbone gear", { gearType: "herringbone" as const, helixAngle: 22.5, helixQuality: 16 }],
    ["bevel gear", { gearType: "bevel" as const }],
    ["worm gear", { gearType: "worm" as const }],
  ])("keeps a %s closed, with exactly the bore's material gone", (_name, extra) => {
    const full = volume(createGearGeometry({ ...gearBase, ...extra, centerHoleSize: 0 }));
    for (const fields of bores) {
      const geometry = createGearGeometry({ ...gearBase, ...extra, ...fields });
      expect(isClosed(geometry)).toBe(true);
      expect(Math.abs((full - volume(geometry)) / (6 * shaftBoreArea(shaftBore(5.92, fields)!)) - 1)).toBeLessThan(0.02);
    }
  });

  it.each([["gt2", {}], ["v", { pulleyGroove: "v" as const }], ["round", { pulleyGroove: "round" as const }]])("keeps a %s pulley closed", (_name, extra) => {
    for (const fields of bores) {
      const pulley = { teeth: 20, pulleyBeltWidth: 7, pulleyFlange: 1, pulleyHubHeight: 6, pulleyHubDiameter: 12, centerHoleSize: 5.92, ...extra };
      const shaped = createPulleyGeometry({ ...pulley, ...fields });
      expect(isClosed(shaped)).toBe(true);
      const m = pulleyMeasures({ ...pulley, ...fields });
      const round = volume(createPulleyGeometry({ ...pulley, boreClearance: fields.boreClearance }));
      const left = m.height * (Math.PI * m.boreRadius ** 2 - shaftBoreArea(m.bore!));
      expect(Math.abs(volume(shaped) - round - left)).toBeLessThan(m.height * 0.12);
    }
  });

  it.each([["round", {}], ["oval", { width: 50 }], ["saw tooth", { hirthSteepFlank: 90 }], ["seven toothed", { teeth: 7 }]])("keeps a %s Hirth joint closed, its bore's walls facing the axis", (_name, extra) => {
    for (const fields of bores) {
      const base = { width: 30, depth: 30, height: 8, teeth: 24, toothSize: 2, centerHoleSize: 5.92, ...extra, ...fields };
      const geometry = createHirthGeometry(base.width, base.height, base.depth, base);
      expect(isClosed(geometry)).toBe(true);
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      const normal = flat.getAttribute("normal");
      const limit = shaftBore(5.92, fields)!.radius + 1e-4;
      let checked = 0;
      triangles(geometry).forEach((tri, t) => {
        if (tri.some((p) => Math.hypot(p.x, p.z) > limit)) return;
        const face = new THREE.Vector3().crossVectors(tri[1].clone().sub(tri[0]), tri[2].clone().sub(tri[0])).normalize();
        if (Math.abs(face.y) > 0.5 || face.lengthSq() < 0.5) return;
        const middle = tri[0].clone().add(tri[1]).add(tri[2]);
        expect(face.x * middle.x + face.z * middle.z).toBeLessThan(1e-6);
        for (let k = 0; k < 3; k += 1) expect(face.dot(new THREE.Vector3(normal.getX(t * 3 + k), normal.getY(t * 3 + k), normal.getZ(t * 3 + k)))).toBeGreaterThan(0.9);
        checked += 1;
      });
      expect(checked).toBeGreaterThan(100);
    }
  });

  it("keeps the settings in defaults, shapes and custom ones, the number of splines whole and in range", () => {
    const saved = normalizeShapeCustomizations({ gear: { ...futaba, boreTeeth: 24.4 }, hirth: { boreForm: "spline", boreTeeth: 900 } });
    expect(saved.gear).toMatchObject({ boreForm: "spline", boreFlat: 5.32, boreTeeth: 24 });
    expect(saved.hirth?.boreTeeth).toBe(60);
    const switched = normalizeShapeCustomizations({ gear: { boreForm: "d" } }, { gear: futaba }).gear;
    expect(switched?.boreForm).toBe("d");
    expect(switched?.boreFlat).toBeUndefined();
    expect(switched?.boreTeeth).toBeUndefined();
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gear")!;
    expect(canonicalizeShape(makeShapeFromAsset(asset, undefined, futaba))).toMatchObject(futaba);
    expect(shaftBoreCustomization("gear", futaba)).toMatchObject(futaba);
  });

  it("keeps the bore through a .lyl file", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gear")!;
    const shapes = [{ ...canonicalizeShape(makeShapeFromAsset(asset, undefined, { ...futaba, boreClearance: 0.1 })), id: "a" }];
    const exported = await exportLylProject({
      projectId: "spline", projectName: "Spline", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    expect((await importLylProject(exported)).shapes[0]).toMatchObject({ ...futaba, boreClearance: 0.1 });
  });
});
