import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createGearGeometry, gearShaftBore } from "@/lib/gearGeometry";
import { createHirthGeometry, hirthMeasures } from "@/lib/hirthGeometry";
import { createPulleyGeometry, pulleyMeasures } from "@/lib/pulleyGeometry";
import { createTurningKnobGeometry, turningKnobPlan } from "@/lib/turningKnob";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { normalizeBoreFlat, normalizeBoreKeyWidth, shaftBore, shaftBoreArea, shaftBoreCornerAngles, shaftBoreCustomization, shaftBoreLoop, shaftBoreRadiusAt, shaftBoreReach, shaftBoreRing, shaftDiameterLimit, type ShaftBoreFields } from "@/lib/shaftBore";

/*
 * The bore with a keyway: the slot's measures are DIN 6885-1's for the diameter until others are given, the slot
 * reaches past the round part and is held within every body all the same, and every shape with a bore stays closed.
 */

type P2 = { x: number; z: number };
const keyed: ShaftBoreFields = { boreForm: "keyway" };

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

describe("keyway measures", () => {
  it.each([[6, 2, 1], [8, 2, 1], [8.1, 3, 1.4], [10, 3, 1.4], [12, 4, 1.8], [14, 5, 2.3], [20, 6, 2.8], [25, 8, 3.3], [35, 10, 3.3], [50, 14, 3.8], [110, 28, 6.4]])("a %s mm shaft has the standard's key", (diameter, width, depth) => {
    expect(normalizeBoreKeyWidth(undefined, diameter)).toBe(width);
    expect(normalizeBoreFlat(undefined, diameter, "keyway")).toBe(depth);
    const bore = shaftBore(diameter, keyed)!;
    expect(bore.radius).toBeCloseTo(diameter / 2, 9);
    expect(bore.flat!.offset).toBeCloseTo(diameter / 2 + depth, 9);
    expect(bore.flat!.keyway!.half).toBeCloseTo(width / 2, 9);
  });

  it("keeps its own measures within the bore, for small shafts too", () => {
    for (const diameter of [0.5, 1, 3, 5, 5.99, 12, 200]) {
      for (const boreKeyWidth of [undefined, 0.001, 1e6]) for (const boreFlat of [undefined, 0.001, 1e6]) for (const boreClearance of [0, 1]) {
        const bore = shaftBore(diameter, { ...keyed, boreKeyWidth, boreFlat, boreClearance })!;
        expect(bore.flat!.keyway!.half).toBeLessThan(bore.radius);
        expect(bore.flat!.offset).toBeGreaterThan(bore.radius);
      }
    }
  });

  it.each([[{}], [{ boreRotation: 90 }], [{ boreRotation: -37.5, boreClearance: 0.2 }], [{ boreKeyWidth: 6, boreFlat: 1.5 }]])("the ring, the loop and the wall's distance say the same: %o", (extra) => {
    const bore = shaftBore(12, { ...keyed, ...extra })!;
    const ring = shaftBoreRing(bore, 0.01);
    expect(ringArea(ring) / shaftBoreArea(bore)).toBeCloseTo(1, 4);
    for (const p of ring) expect(shaftBoreRadiusAt(bore, Math.atan2(p.z, p.x))).toBeCloseTo(Math.hypot(p.x, p.z), 6);
    expect(Math.max(...ring.map((p) => Math.hypot(p.x, p.z)))).toBeCloseTo(shaftBoreReach(bore), 9);
    const loop = shaftBoreLoop(bore);
    const last = loop.segments[loop.segments.length - 1];
    expect(Math.hypot(last.x - loop.x, last.z - loop.z)).toBeLessThan(1e-9);
    expect(loop.segments.filter((segment) => segment.kind === "line")).toHaveLength(3);
    const angles = shaftBoreCornerAngles(bore);
    expect(angles).toHaveLength(4);
    expect([...angles].sort((a, b) => a - b)).toEqual(angles);
    for (const angle of angles) {
      const r = shaftBoreRadiusAt(bore, angle);
      expect([bore.radius, shaftBoreReach(bore)].some((value) => Math.abs(value - r) < 1e-6)).toBe(true);
    }
  });

  it("the widest shaft leaves the slot within the limit, with clearance", () => {
    for (const max of [3, 7.5, 13, 21, 60, 150]) for (const boreClearance of [0, 0.2]) {
      const widest = shaftDiameterLimit(max, { ...keyed, boreClearance });
      expect(2 * shaftBoreReach(shaftBore(widest, { ...keyed, boreClearance }))).toBeLessThanOrEqual(max + 1e-9);
      expect(2 * shaftBoreReach(shaftBore(widest + 0.01, { ...keyed, boreClearance }))).toBeGreaterThan(max);
    }
    expect(shaftDiameterLimit(10, { boreForm: "d" })).toBe(10);
  });
});

describe("shapes with a keyway", () => {
  const bores: ShaftBoreFields[] = [keyed, { ...keyed, boreClearance: 0.2 }, { ...keyed, boreKeyWidth: 3, boreFlat: 2, boreRotation: 47 }];

  it.each([
    ["spur gear", { gearType: "spur" as const }],
    ["involute spur gear", { gearType: "spur" as const, gearProfile: "involute" as const, gearPressureAngle: 20 }],
    ["helical gear", { gearType: "helical" as const, helixAngle: 22.5, helixQuality: 16 }],
    ["herringbone gear", { gearType: "herringbone" as const, helixAngle: 22.5, helixQuality: 16 }],
    ["bevel gear", { gearType: "bevel" as const }],
    ["worm gear", { gearType: "worm" as const }],
  ])("keeps a %s closed, with the keyway's material gone, and at the widest bore", (_name, extra) => {
    const gear = { width: 40, depth: 40, height: 6, teeth: 12, toothSize: 2.5, centerHoleSize: 8, ...extra };
    const full = volume(createGearGeometry({ ...gear, centerHoleSize: 0 }));
    for (const fields of bores) {
      const geometry = createGearGeometry({ ...gear, ...fields });
      expect(isClosed(geometry)).toBe(true);
      const bore = gearShaftBore({ ...gear, ...fields }, 40, 40, gear)!;
      expect(bore.flat?.keyway).toBeDefined();
      expect(Math.abs((full - volume(geometry)) / (6 * shaftBoreArea(bore)) - 1)).toBeLessThan(0.02);
      expect(isClosed(createGearGeometry({ ...gear, ...fields, centerHoleSize: 1000 }))).toBe(true);
    }
  });

  it.each([["gt2", {}], ["htd5", { pulleyGroove: "htd5" as const }], ["v", { pulleyGroove: "v" as const }], ["round", { pulleyGroove: "round" as const }]])("keeps a %s pulley closed and a wall round the slot", (_name, extra) => {
    for (const fields of bores) for (const centerHoleSize of [8, 1000]) {
      const pulley = { teeth: 40, pulleyBeltWidth: 7, pulleyFlange: 1, pulleyHubHeight: 6, pulleyHubDiameter: 12, pulleyThrustRing: true, ...extra, ...fields, centerHoleSize };
      const m = pulleyMeasures(pulley);
      expect(isClosed(createPulleyGeometry(pulley))).toBe(true);
      expect(shaftBoreReach(m.bore)).toBeLessThan(Math.min(m.rootRadius, m.hubRadius) - 0.39);
      if (m.thrustRingRadius) expect(m.thrustRingRadius).toBeGreaterThan(shaftBoreReach(m.bore) + 0.39);
      if (centerHoleSize === 8) expect(m.shaftDiameter).toBeCloseTo(8, 6);
      else expect(m.shaftDiameter).toBeCloseTo(m.shaftLimit, 6);
    }
  });

  it.each([["round", {}], ["oval", { width: 50 }], ["saw tooth", { hirthSteepFlank: 90 }], ["seven toothed", { teeth: 7 }]])("keeps a %s Hirth joint closed", (_name, extra) => {
    for (const fields of bores) for (const centerHoleSize of [8, 1000]) {
      const base = { width: 30, depth: 30, height: 8, teeth: 24, toothSize: 2, centerHoleSize, ...extra, ...fields };
      expect(isClosed(createHirthGeometry(base.width, base.height, base.depth, base))).toBe(true);
      expect(shaftBoreReach(hirthMeasures(base, base.width, base.depth).bore)).toBeLessThan(15);
    }
  });

  it("keeps a turning knob closed, its collar round the slot", () => {
    for (const fields of bores) {
      const knob = { turningKnobGrip: "star" as const, turningKnobCenter: "shaft" as const, centerHoleSize: 12, turningKnobCollarDiameter: 1, ...fields };
      const plan = turningKnobPlan(knob);
      expect(plan.collarDiameter / 2).toBeGreaterThan(shaftBoreReach(plan.shaftBore));
      expect(isClosed(createTurningKnobGeometry(knob))).toBe(true);
    }
  });

  it("keeps the settings in defaults, shapes, custom ones and a .lyl file", async () => {
    const fields: ShaftBoreFields = { boreForm: "keyway", boreFlat: 2, boreKeyWidth: 3 };
    expect(normalizeShapeCustomizations({ gear: fields }).gear).toMatchObject(fields);
    expect(normalizeShapeCustomizations({ gear: { boreForm: "d" } }, { gear: fields }).gear?.boreKeyWidth).toBeUndefined();
    expect(shaftBoreCustomization("pulley", fields)).toMatchObject(fields);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gear")!;
    const shapes = [{ ...canonicalizeShape(makeShapeFromAsset(asset, undefined, fields)), id: "a" }];
    expect(shapes[0]).toMatchObject(fields);
    const exported = await exportLylProject({
      projectId: "keyway", projectName: "Keyway", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    expect((await importLylProject(exported)).shapes[0]).toMatchObject(fields);
  });
});
