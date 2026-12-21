import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createGearGeometry } from "@/lib/gearGeometry";
import { createHirthGeometry, hirthMeasures } from "@/lib/hirthGeometry";
import { createPulleyGeometry, pulleyMeasures } from "@/lib/pulleyGeometry";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { halfToothBoreRotation, normalizeBoreRotation, SHAFT_PRESETS, shaftBore, shaftBoreArea, shaftBoreCornerAngles, shaftBoreLoop, shaftBoreRadiusAt, shaftBoreRing, shaftPresetOf } from "@/lib/shaftBore";

/*
 * The bore for a motor shaft (Discussion #2436): a D with one flat, a double D with two, the clearance on every
 * side. The meshes of the pulley, the gears and the Hirth joint stay closed with it, and hold exactly the
 * material the flats leave in the bore; a design without the new settings is drawn as before.
 */

type Tri = [number, number, number][];

function triangles(geometry: THREE.BufferGeometry): Tri[] {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = flat.getAttribute("position");
  const result: Tri[] = [];
  for (let index = 0; index < position.count; index += 3) {
    result.push([0, 1, 2].map((offset) => [position.getX(index + offset), position.getY(index + offset), position.getZ(index + offset)] as [number, number, number]));
  }
  return result;
}

function volume(geometry: THREE.BufferGeometry) {
  return triangles(geometry).reduce((total, [a, b, c]) => total + (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6, 0);
}

/** Every edge, welded to 1e-5 mm, belongs to exactly two triangles, once each way. */
function isClosed(geometry: THREE.BufferGeometry) {
  const key = (p: [number, number, number]) => p.map((value) => Math.round(value * 1e5)).join(",");
  const edges = new Map<string, number>();
  for (const tri of triangles(geometry)) {
    for (let index = 0; index < 3; index += 1) {
      const a = key(tri[index]);
      const b = key(tri[(index + 1) % 3]);
      if (a === b) continue;
      edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) ?? 0) + 1);
    }
  }
  return [...edges].every(([edge, count]) => {
    const [a, b] = edge.split("|");
    return count === 1 && edges.get(`${b}|${a}`) === 1;
  });
}

/** The area of a ring of points (shoelace), as the mesh draws the bore. */
function ringArea(points: Array<{ x: number; z: number }>) {
  return Math.abs(points.reduce((sum, p, i) => {
    const q = points[(i + 1) % points.length];
    return sum + p.x * q.z - q.x * p.z;
  }, 0)) / 2;
}

describe("shaft bore measures (Discussion #2436)", () => {
  it("is round without settings, and with no centre hole there is none", () => {
    expect(shaftBore(5, {})).toEqual({ radius: 2.5 });
    expect(shaftBore(0, { boreForm: "d", boreClearance: 0.2 })).toBeNull();
  });

  it("puts a D's flat where the data sheet's width across it says, and a double D's flats half of it from the axis", () => {
    expect(shaftBore(5, { boreForm: "d", boreFlat: 4.5 })).toEqual({ radius: 2.5, flat: { offset: 2, double: false } });
    expect(shaftBore(5, { boreForm: "doubleD", boreFlat: 3 })).toEqual({ radius: 2.5, flat: { offset: 1.5, double: true } });
  });

  it("adds the clearance on every side, flats included, and stays within the shape's limit", () => {
    const bore = shaftBore(5, { boreForm: "d", boreFlat: 4.5, boreClearance: 0.15 });
    expect(bore?.radius).toBeCloseTo(2.65, 9);
    expect(bore?.flat?.offset).toBeCloseTo(2.15, 9);
    expect(shaftBore(5, { boreClearance: 0.5 }, 5.4)?.radius).toBeCloseTo(2.7, 9);
    // Where the limit holds the round part back, the flat gets no more room than it did (Antigravity).
    expect(shaftBore(10, { boreForm: "d", boreFlat: 9.2, boreClearance: 1 }, 10)).toEqual({ radius: 5, flat: { offset: expect.closeTo(4.2, 9), double: false } });
    expect(shaftBore(10, { boreForm: "d", boreFlat: 9.2, boreClearance: 1 }, 10.4)?.flat?.offset).toBeCloseTo(4.4, 9);
  });

  it("holds the width across the flat where the bore makes sense; a flat across the whole shaft is round", () => {
    expect(shaftBore(5, { boreForm: "d", boreFlat: 1 })?.flat?.offset).toBeCloseTo(0, 9);
    expect(shaftBore(5, { boreForm: "d", boreFlat: 9 })).toEqual({ radius: 2.5 });
    expect(shaftBore(5, { boreForm: "doubleD", boreFlat: 0.1 })?.flat?.offset).toBeCloseTo(0.5, 9);
  });

  it("knows the motors' shafts as presets and finds them again", () => {
    for (const preset of SHAFT_PRESETS) expect(shaftPresetOf(preset.diameter, { boreForm: preset.form, boreFlat: preset.flat, boreTeeth: preset.teeth })).toBe(preset);
    expect(shaftPresetOf(5, { boreForm: "d", boreFlat: 4.4 })).toBeUndefined();
    expect(shaftPresetOf(5, {})).toBeUndefined();
  });

  it.each([
    ["D", { boreForm: "d" as const, boreFlat: 4.5 }],
    ["double D", { boreForm: "doubleD" as const, boreFlat: 3 }],
    ["D with clearance", { boreForm: "d" as const, boreFlat: 4.5, boreClearance: 0.2 }],
  ])("draws a %s with its corners exact and the area it has", (_name, fields) => {
    const bore = shaftBore(5, fields)!;
    const ring = shaftBoreRing(bore, Math.PI / 720);
    expect(ringArea(ring)).toBeCloseTo(shaftBoreArea(bore), 3);
    for (const angle of shaftBoreCornerAngles(bore)) {
      const corner = { x: bore.radius * Math.cos(angle), z: bore.radius * Math.sin(angle) };
      expect(ring.some((point) => Math.hypot(point.x - corner.x, point.z - corner.z) < 1e-9)).toBe(true);
    }
    // Every point lies on the wall it says, the flat on +x.
    for (const point of ring) expect(Math.hypot(point.x, point.z)).toBeCloseTo(shaftBoreRadiusAt(bore, Math.atan2(point.z, point.x)), 9);
    expect(Math.max(...ring.map((point) => point.x))).toBeCloseTo(bore.flat!.offset, 9);
  });

  it("gives the kernel a closed loop of arcs and flats", () => {
    const bore = shaftBore(5, { boreForm: "doubleD", boreFlat: 3 })!;
    const loop = shaftBoreLoop(bore);
    let at = { x: loop.x, z: loop.z };
    for (const segment of loop.segments) {
      if (segment.kind === "arc") {
        expect(Math.abs(segment.end - segment.start)).toBeLessThanOrEqual(Math.PI + 1e-9);
        expect(segment.cx + segment.rx * Math.cos(segment.start)).toBeCloseTo(at.x, 9);
        expect(segment.cz + segment.rz * Math.sin(segment.start)).toBeCloseTo(at.z, 9);
      }
      at = { x: segment.x, z: segment.z };
    }
    expect(at.x).toBeCloseTo(loop.x, 9);
    expect(at.z).toBeCloseTo(loop.z, 9);
    expect(loop.segments.filter((segment) => segment.kind === "line")).toHaveLength(2);
  });
});

describe("meshes with a shaft bore (Discussion #2436)", () => {
  const pulley = { teeth: 20, pulleyBeltWidth: 7, pulleyFlange: 1, pulleyFlangeRise: 1.5, pulleyHubHeight: 6, pulleyHubDiameter: 12, centerHoleSize: 5 };
  const gearBase = { width: 30, depth: 30, height: 6, teeth: 12, toothSize: 2.5, centerHoleSize: 6 };

  it.each([
    ["D", { boreForm: "d" as const, boreFlat: 4.5 }],
    ["double D", { boreForm: "doubleD" as const, boreFlat: 3 }],
    ["D with clearance", { boreForm: "d" as const, boreFlat: 4.5, boreClearance: 0.15 }],
  ])("keeps the pulley closed with a %s and its flats' material", (_name, fields) => {
    const round = createPulleyGeometry({ ...pulley, boreClearance: fields.boreClearance });
    const shaped = createPulleyGeometry({ ...pulley, ...fields });
    expect(isClosed(shaped)).toBe(true);
    const m = pulleyMeasures({ ...pulley, ...fields });
    // Both bores are drawn as rings of 48 steps round: the difference is the flats' material, as drawn.
    const roundPolygon = (48 / 2) * Math.sin((2 * Math.PI) / 48) * m.boreRadius ** 2;
    const drawn = ringArea(shaftBoreRing(m.bore!, (2 * Math.PI) / 48));
    expect(volume(shaped) - volume(round)).toBeCloseTo(m.height * (roundPolygon - drawn), 3);
    // And that is the flats' true material to within the circle's steps.
    expect((volume(shaped) - volume(round)) / (m.height * (Math.PI * m.boreRadius ** 2 - shaftBoreArea(m.bore!)))).toBeGreaterThan(0.9);
  });

  it.each([
    ["spur gear", { gearType: "spur" as const }],
    ["involute spur gear", { gearType: "spur" as const, gearProfile: "involute" as const, gearPressureAngle: 20 }],
    ["helical gear", { gearType: "helical" as const, helixAngle: 22.5, helixQuality: 16 }],
    ["herringbone gear", { gearType: "herringbone" as const, helixAngle: 22.5, helixQuality: 16 }],
    ["bevel gear", { gearType: "bevel" as const }],
    ["involute helical gear", { gearType: "helical" as const, gearProfile: "involute" as const, gearPressureAngle: 20, helixAngle: 20 }],
  ])("keeps a %s closed with a D bore, straight up and with the flats' material", (_name, extra) => {
    for (const fields of [{ boreForm: "d" as const, boreFlat: 5.4 }, { boreForm: "doubleD" as const, boreFlat: 4 }]) {
      const shaped = createGearGeometry({ ...gearBase, ...extra, ...fields });
      expect(isClosed(shaped)).toBe(true);
      const bore = shaftBore(6, fields)!;
      // The flat stands straight up: the bore's points reach +x no further than the flat, at every height.
      const tris = triangles(shaped).flat().filter((p) => Math.hypot(p[0], p[2]) < bore.radius + 1e-6);
      expect(Math.max(...tris.map((p) => p[0]))).toBeCloseTo(bore.flat!.offset, 6);
      const noBore = volume(createGearGeometry({ ...gearBase, ...extra, centerHoleSize: 0 }));
      expect(noBore - volume(shaped)).toBeCloseTo(gearBase.height * shaftBoreArea(bore), 0);
    }
  });

  it.each([
    ["round joint", {}],
    ["oval joint", { width: 50, depth: 30 }],
    ["joint with saw teeth", { hirthSteepFlank: 90 }],
  ])("keeps a %s closed with a D bore", (_name, extra) => {
    const base = { width: 40, depth: 40, height: 10, teeth: 24, toothSize: 2.6, centerHoleSize: 10, ...extra };
    for (const fields of [{ boreForm: "d" as const, boreFlat: 8 }, { boreForm: "doubleD" as const, boreFlat: 6 }]) {
      const geometry = createHirthGeometry(base.width, base.height, base.depth, { ...base, ...fields });
      expect(isClosed(geometry)).toBe(true);
      const m = hirthMeasures({ ...base, ...fields }, base.width, base.depth);
      const position = geometry.getAttribute("position");
      let reach = -Infinity;
      for (let i = 0; i < position.count; i += 1) if (Math.hypot(position.getX(i), position.getZ(i)) < m.boreRadius + 1e-6) reach = Math.max(reach, position.getX(i));
      expect(reach).toBeCloseTo(m.bore!.flat!.offset, 6);
      expect(volume(geometry)).toBeGreaterThan(volume(createHirthGeometry(base.width, base.height, base.depth, base)));
    }
  });

  it("keeps a Hirth joint closed with a D cut down to the axis, the deepest the properties allow (Antigravity)", () => {
    for (const extra of [{}, { width: 50, depth: 30 }, { hirthSteepFlank: 90 }, { teeth: 7 }, { teeth: 31 }]) {
      const base = { width: 40, depth: 40, height: 10, teeth: 24, toothSize: 2.6, centerHoleSize: 10, ...extra };
      expect(hirthMeasures({ ...base, boreForm: "d", boreFlat: 5 }, base.width, base.depth).bore!.flat!.offset).toBe(0);
      expect(isClosed(createHirthGeometry(base.width, base.height, base.depth, { ...base, boreForm: "d", boreFlat: 5 }))).toBe(true);
    }
  });

  it("lights a Hirth joint's bore wall as round on the round part and flat on the flats, right up to the corners (Antigravity)", () => {
    for (const fields of [{ boreForm: "d" as const, boreFlat: 4.5 }, { boreForm: "doubleD" as const, boreFlat: 3 }, { boreForm: "d" as const, boreFlat: 2.5 }]) {
      const base = { width: 30, depth: 30, height: 8, teeth: 24, toothSize: 2, centerHoleSize: 5, ...fields };
      const geometry = createHirthGeometry(base.width, base.height, base.depth, base);
      const m = hirthMeasures(base, base.width, base.depth);
      const flat = m.bore!.flat!;
      const position = geometry.getAttribute("position");
      const normal = geometry.getAttribute("normal");
      let checked = 0;
      for (let i = 0; i < position.count; i += 3) {
        const points = [0, 1, 2].map((k) => new THREE.Vector3(position.getX(i + k), position.getY(i + k), position.getZ(i + k)));
        if (points.some((p) => Math.hypot(p.x, p.z) > m.bore!.radius + 1e-4)) continue;
        const face = new THREE.Vector3().crossVectors(points[1].clone().sub(points[0]), points[2].clone().sub(points[0]));
        if (face.lengthSq() < 1e-16 || Math.abs(face.normalize().y) > 1e-4) continue;
        const side = points.every((p) => p.x >= flat.offset - 1e-4) ? 1 : flat.double && points.every((p) => p.x <= -flat.offset + 1e-4) ? -1 : 0;
        points.forEach((p, k) => {
          const expected = side ? new THREE.Vector3(-side, 0, 0) : new THREE.Vector3(-p.x, 0, -p.z).normalize();
          const n = new THREE.Vector3(normal.getX(i + k), normal.getY(i + k), normal.getZ(i + k));
          expect(n.angleTo(expected)).toBeLessThan(0.01);
          checked += 1;
        });
      }
      expect(checked).toBeGreaterThan(100);
    }
  });

  it("draws a design without the new settings as before", () => {
    const round = createPulleyGeometry(pulley).getAttribute("position").array;
    const said = createPulleyGeometry({ ...pulley, boreForm: "round", boreClearance: 0 }).getAttribute("position").array;
    expect(Array.from(said)).toEqual(Array.from(round));
    const gear = createGearGeometry({ ...gearBase, gearType: "helical", helixAngle: 20 }).getAttribute("position").array;
    const gearSaid = createGearGeometry({ ...gearBase, gearType: "helical", helixAngle: 20, boreForm: "round" }).getAttribute("position").array;
    expect(Array.from(gearSaid)).toEqual(Array.from(gear));
  });
});

describe("shaft bore settings in designs and defaults (Discussion #2436)", () => {
  it("keeps saved defaults within range and a round bore as nothing", () => {
    const saved = normalizeShapeCustomizations({
      pulley: { boreForm: "d", boreFlat: 4.5, boreClearance: 5 },
      gear: { boreForm: "round", boreClearance: -1 },
      hirth: { boreForm: "square" as never, boreFlat: 0 },
    });
    expect(saved.pulley).toMatchObject({ boreForm: "d", boreFlat: 4.5, boreClearance: 1 });
    expect(saved.gear?.boreForm).toBeUndefined();
    expect(saved.gear?.boreClearance).toBe(0);
    expect(saved.hirth?.boreForm).toBeUndefined();
    // A new form without a width starts from its own, not from the old form's width (Antigravity).
    const switched = normalizeShapeCustomizations({ pulley: { boreForm: "doubleD" } }, { pulley: { boreForm: "d", boreFlat: 4.5 } });
    expect(switched.pulley?.boreForm).toBe("doubleD");
    expect(switched.pulley?.boreFlat).toBeUndefined();
    const kept = normalizeShapeCustomizations({ pulley: { boreClearance: 0.1 } }, { pulley: { boreForm: "d", boreFlat: 4.5 } });
    expect(kept.pulley).toMatchObject({ boreForm: "d", boreFlat: 4.5 });
  });

  it("makes a pulley from its defaults with the bore, and keeps it through a .lyl file", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "pulley")!;
    const shape = canonicalizeShape(makeShapeFromAsset(asset, undefined, { boreForm: "doubleD", boreFlat: 3, boreClearance: 0.1 }));
    expect(shape).toMatchObject({ boreForm: "doubleD", boreFlat: 3, boreClearance: 0.1 });
    const round = canonicalizeShape(makeShapeFromAsset(asset));
    expect(round.boreForm).toBeUndefined();
    expect(round.boreClearance).toBeUndefined();
    const shapes = [{ ...shape, id: "a" }];
    const exported = await exportLylProject({
      projectId: "bore", projectName: "Bore", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(exported);
    expect(restored.shapes[0]).toMatchObject({ boreForm: "doubleD", boreFlat: 3, boreClearance: 0.1 });
  });
});

describe("shaft bore rotation (Discussion #2891)", () => {
  it("normalises rotation degrees into (-180, 180] and computes half-tooth offsets", () => {
    expect(normalizeBoreRotation(undefined)).toBe(0);
    expect(normalizeBoreRotation(0)).toBe(0);
    expect(normalizeBoreRotation(360)).toBe(0);
    expect(normalizeBoreRotation(-360)).toBe(0);
    expect(normalizeBoreRotation(7.5)).toBe(7.5);
    expect(normalizeBoreRotation(-7.5)).toBe(-7.5);
    expect(normalizeBoreRotation(270)).toBe(-90);
    expect(normalizeBoreRotation(-180)).toBe(180);
    expect(normalizeBoreRotation(180)).toBe(180);
    expect(halfToothBoreRotation(24)).toBe(7.5);
    expect(halfToothBoreRotation(12)).toBe(15);
    expect(halfToothBoreRotation(20)).toBe(9);
    expect(halfToothBoreRotation(0)).toBe(0);
  });

  it("at 0 degrees matches the unrotated output exactly and omits rotation", () => {
    for (const fields of [
      { boreForm: "d" as const, boreFlat: 4.5 },
      { boreForm: "doubleD" as const, boreFlat: 3 },
      { boreForm: "spline" as const, boreFlat: 5.32, boreTeeth: 25 },
    ]) {
      const a = shaftBore(5.92, fields)!;
      const b = shaftBore(5.92, { ...fields, boreRotation: 0 })!;
      expect(b).toEqual(a);
      expect(b.flat?.rotation).toBeUndefined();
      expect(shaftBoreRing(b, Math.PI / 180)).toEqual(shaftBoreRing(a, Math.PI / 180));
      expect(shaftBoreLoop(b)).toEqual(shaftBoreLoop(a));
      expect(shaftBoreCornerAngles(b)).toEqual(shaftBoreCornerAngles(a));
    }
  });

  it("rotates D, double D and spline bores cleanly: 180 deg mirrors D to -x, area stays unchanged, ring and loop agree", () => {
    const d0 = shaftBore(5, { boreForm: "d", boreFlat: 4.5 })!;
    const d180 = shaftBore(5, { boreForm: "d", boreFlat: 4.5, boreRotation: 180 })!;
    expect(shaftBoreArea(d180)).toBeCloseTo(shaftBoreArea(d0), 9);
    expect(shaftBoreRadiusAt(d180, Math.PI)).toBeCloseTo(d0.flat!.offset, 9);
    expect(shaftBoreRadiusAt(d180, 0)).toBeCloseTo(d0.radius, 9);
    const ring180 = shaftBoreRing(d180, Math.PI / 360);
    expect(Math.min(...ring180.map((p) => p.x))).toBeCloseTo(-d0.flat!.offset, 9);
    expect(Math.max(...ring180.map((p) => p.x))).toBeCloseTo(d0.radius, 4);
    expect(ringArea(ring180)).toBeCloseTo(shaftBoreArea(d0), 3);

    const d90 = shaftBore(5, { boreForm: "d", boreFlat: 4.5, boreRotation: 90 })!;
    expect(shaftBoreRadiusAt(d90, Math.PI / 2)).toBeCloseTo(d0.flat!.offset, 9);
    const ring90 = shaftBoreRing(d90, Math.PI / 360);
    expect(Math.max(...ring90.map((p) => p.z))).toBeCloseTo(d0.flat!.offset, 9);

    for (const fields of [
      { boreForm: "d" as const, boreFlat: 4.5, boreRotation: 7.5 },
      { boreForm: "doubleD" as const, boreFlat: 3, boreRotation: -37.5 },
      { boreForm: "spline" as const, boreFlat: 5.32, boreTeeth: 25, boreRotation: 11.25 },
    ]) {
      const bore = shaftBore(5.92, fields)!;
      const unrotated = shaftBore(5.92, { ...fields, boreRotation: 0 })!;
      expect(shaftBoreArea(bore)).toBeCloseTo(shaftBoreArea(unrotated), 9);
      const ring = shaftBoreRing(bore, Math.PI / 360);
      expect(ringArea(ring)).toBeCloseTo(shaftBoreArea(bore), 2);
      for (const point of ring) {
        expect(Math.hypot(point.x, point.z)).toBeCloseTo(shaftBoreRadiusAt(bore, Math.atan2(point.z, point.x)), 7);
      }
      const corners = shaftBoreCornerAngles(bore);
      expect(corners.length).toBe(shaftBoreCornerAngles(unrotated).length);
      for (let i = 1; i < corners.length; i += 1) expect(corners[i]).toBeGreaterThanOrEqual(corners[i - 1]);
      for (const angle of corners) {
        expect(angle).toBeGreaterThanOrEqual(0);
        expect(angle).toBeLessThan(2 * Math.PI);
      }
      // Loop is closed, arcs are <= pi, and start/end match endpoints.
      const loop = shaftBoreLoop(bore);
      let at = { x: loop.x, z: loop.z };
      for (const seg of loop.segments) {
        if (seg.kind === "arc") {
          expect(Math.abs(seg.end - seg.start)).toBeLessThanOrEqual(Math.PI + 1e-9);
          expect(seg.cx + seg.rx * Math.cos(seg.start)).toBeCloseTo(at.x, 9);
          expect(seg.cz + seg.rz * Math.sin(seg.start)).toBeCloseTo(at.z, 9);
          expect(seg.cx + seg.rx * Math.cos(seg.end)).toBeCloseTo(seg.x, 9);
          expect(seg.cz + seg.rz * Math.sin(seg.end)).toBeCloseTo(seg.z, 9);
        }
        at = { x: seg.x, z: seg.z };
      }
      expect(at.x).toBeCloseTo(loop.x, 9);
      expect(at.z).toBeCloseTo(loop.z, 9);
    }
  });

  it("rotates the flat of a Z24 gear by 7.5 degrees without moving the tooth outline", () => {
    const base = { width: 30, depth: 30, height: 6, teeth: 24, gearProfile: "involute" as const, gearPressureAngle: 20, centerHoleSize: 5, boreForm: "d" as const, boreFlat: 4.5 };
    const g0 = createGearGeometry(base);
    const gHalf = createGearGeometry({ ...base, boreRotation: halfToothBoreRotation(24) });
    expect(isClosed(gHalf)).toBe(true);
    expect(volume(gHalf)).toBeCloseTo(volume(g0), 2);

    const bore = shaftBore(5, { boreForm: "d", boreFlat: 4.5, boreRotation: 7.5 })!;
    const rot = (7.5 * Math.PI) / 180;
    const borePts = triangles(gHalf).flat().filter((p) => Math.hypot(p[0], p[2]) < bore.radius + 1e-6);
    // Projection along the rotated flat normal reaches exactly flat.offset.
    expect(Math.max(...borePts.map((p) => p[0] * Math.cos(rot) + p[2] * Math.sin(rot)))).toBeCloseTo(bore.flat!.offset, 6);
    // Along +x, the flat has moved away so points reach past flat.offset.
    expect(Math.max(...borePts.map((p) => p[0]))).toBeGreaterThan(bore.flat!.offset + 1e-2);

    // Unique outer tooth vertices (well outside the bore) are identical to the unrotated gear.
    const outerKey = (geom: THREE.BufferGeometry) => {
      const pos = geom.getAttribute("position");
      const pts = new Set<string>();
      for (let i = 0; i < pos.count; i += 1) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        if (Math.hypot(x, z) > bore.radius + 1) pts.add(`${x.toFixed(5)},${y.toFixed(5)},${z.toFixed(5)}`);
      }
      return [...pts].sort();
    };
    expect(outerKey(gHalf)).toEqual(outerKey(g0));
  });

  it("keeps a Hirth joint closed and lights its rotated flat wall along the rotated normal", () => {
    const base = { width: 30, depth: 30, height: 8, teeth: 24, toothSize: 2, centerHoleSize: 5, boreForm: "d" as const, boreFlat: 4.5, boreRotation: 45 };
    const geometry = createHirthGeometry(base.width, base.height, base.depth, base);
    expect(isClosed(geometry)).toBe(true);
    const m = hirthMeasures(base, base.width, base.depth);
    const rot = Math.PI / 4;
    const expectedFlatNormal = new THREE.Vector3(-Math.cos(rot), 0, -Math.sin(rot));
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    let flatVertices = 0;
    for (let i = 0; i < position.count; i += 3) {
      const pts = [0, 1, 2].map((k) => new THREE.Vector3(position.getX(i + k), position.getY(i + k), position.getZ(i + k)));
      if (pts.some((p) => Math.hypot(p.x, p.z) > m.bore!.radius + 1e-4)) continue;
      const onFlat = pts.every((p) => p.x * Math.cos(rot) + p.z * Math.sin(rot) >= m.bore!.flat!.offset - 1e-4);
      if (!onFlat) continue;
      for (let k = 0; k < 3; k += 1) {
        const n = new THREE.Vector3(normal.getX(i + k), normal.getY(i + k), normal.getZ(i + k));
        expect(n.angleTo(expectedFlatNormal)).toBeLessThan(0.01);
        flatVertices += 1;
      }
    }
    expect(flatVertices).toBeGreaterThan(0);
  });

  it("keeps boreRotation through shape defaults and .lyl save/load round trip", async () => {
    const saved = normalizeShapeCustomizations({
      gear: { boreForm: "d", boreFlat: 4.5, boreRotation: 367.5 },
      pulley: { boreForm: "d", boreFlat: 4.5, boreRotation: 0 },
    });
    expect(saved.gear).toMatchObject({ boreForm: "d", boreFlat: 4.5, boreRotation: 7.5 });
    expect(saved.pulley?.boreRotation).toBeUndefined();

    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gear")!;
    const shape = canonicalizeShape(makeShapeFromAsset(asset, undefined, { boreForm: "d", boreFlat: 4.5, boreRotation: 7.5 }));
    expect(shape).toMatchObject({ boreForm: "d", boreFlat: 4.5, boreRotation: 7.5 });
    const shapes = [{ ...shape, id: "g1" }];
    const exported = await exportLylProject({
      projectId: "bore-rot", projectName: "Bore Rot", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(exported);
    expect(restored.shapes[0]).toMatchObject({ boreForm: "d", boreFlat: 4.5, boreRotation: 7.5 });
  });
});
