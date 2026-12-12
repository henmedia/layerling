import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { libraryShapeAssets, makeShapeFromAsset, ropePulleyAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";
import {
  createPulleyGeometry,
  GT2_GROOVE_DEPTH,
  MAX_PULLEY_TEETH,
  MIN_PULLEY_TEETH,
  pulleyArcPoint,
  pulleyFootprint,
  pulleyFromSize,
  pulleyMeasures,
  pulleyOutsideDiameter,
  pulleySizedPatch,
  pulleyToothArcs,
} from "@/lib/pulleyGeometry";

type Geometry = ReturnType<typeof createPulleyGeometry>;

function triangles(geometry: Geometry) {
  const position = geometry.getAttribute("position");
  const result: Array<[number, number, number][]> = [];
  for (let index = 0; index < position.count; index += 3) {
    result.push([0, 1, 2].map((offset) => [position.getX(index + offset), position.getY(index + offset), position.getZ(index + offset)] as [number, number, number]));
  }
  return result;
}

function signedVolume(geometry: Geometry) {
  return triangles(geometry).reduce((total, [a, b, c]) => total + (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6, 0);
}

/** Every edge, welded to 1e-5 mm, belongs to exactly two triangles, once each way. */
function isClosed(geometry: Geometry) {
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

describe("GT2 pulley geometry (Discussion #1319)", () => {
  it("has the GT2 outside diameter: the pitch circle less twice 0.254 mm", () => {
    expect(pulleyOutsideDiameter(20)).toBeCloseTo(12.224, 3);
    expect(pulleyOutsideDiameter(16)).toBeCloseTo(9.678, 3);
    expect(pulleyOutsideDiameter(60)).toBeCloseTo(37.689, 3);
  });

  it("joins every arc of the outline smoothly to the next, and keeps a land between the grooves", () => {
    for (const teeth of [MIN_PULLEY_TEETH, 20, 36, MAX_PULLEY_TEETH]) {
      const measures = pulleyMeasures({ teeth });
      const arcs = pulleyToothArcs(measures);
      expect(arcs).toHaveLength(teeth * 6);
      arcs.forEach((arc, index) => {
        const next = arcs[(index + 1) % arcs.length];
        const end = pulleyArcPoint(arc, arc.end);
        const start = pulleyArcPoint(next, next.start);
        expect(Math.hypot(end.x - start.x, end.z - start.z)).toBeLessThan(1e-9);
        // The same direction on both sides of the joint: the tangents are parallel and point the same way.
        const turn = (a: typeof arc, angle: number) => {
          const sign = Math.sign(a.end - a.start);
          return { x: -Math.sin(angle) * sign, z: Math.cos(angle) * sign };
        };
        const t1 = turn(arc, arc.end);
        const t2 = turn(next, next.start);
        expect(t1.x * t2.x + t1.z * t2.z).toBeGreaterThan(1 - 1e-9);
      });
      // Every sixth arc is the land on the outside circle; it must not run backwards.
      for (let index = 5; index < arcs.length; index += 6) {
        expect(arcs[index].radius).toBeCloseTo(measures.outsideRadius, 12);
        expect(arcs[index].end - arcs[index].start).toBeGreaterThan(0);
      }
    }
  });

  it("cuts each groove 0.75 mm deep, its tip 0.555 mm round", () => {
    const measures = pulleyMeasures({ teeth: 20 });
    const points = pulleyToothArcs(measures).flatMap((arc) => Array.from({ length: 9 }, (_, step) => pulleyArcPoint(arc, arc.start + ((arc.end - arc.start) * step) / 8)));
    const radii = points.map((point) => Math.hypot(point.x, point.z));
    expect(Math.max(...radii)).toBeCloseTo(measures.outsideRadius, 9);
    expect(Math.min(...radii)).toBeCloseTo(measures.outsideRadius - GT2_GROOVE_DEPTH, 6);
  });

  it("stacks flange, teeth, flange and hub, and sizes the box from them", () => {
    const shape = { teeth: 20, pulleyBeltWidth: 7, pulleyFlange: 1, pulleyFlangeRise: 1.5, pulleyHubHeight: 6, pulleyHubDiameter: 12, centerHoleSize: 5 };
    const footprint = pulleyFootprint(shape);
    expect(footprint.height).toBeCloseTo(15, 9);
    expect(footprint.width).toBeCloseTo(12.224 + 3, 3);
    const points = triangles(createPulleyGeometry(shape)).flat();
    expect(Math.min(...points.map((p) => p[1]))).toBeCloseTo(0, 6);
    expect(Math.max(...points.map((p) => p[1]))).toBeCloseTo(15, 5);
    expect(Math.max(...points.map((p) => Math.hypot(p[0], p[2])))).toBeCloseTo(footprint.width / 2, 5);
  });

  it("is closed and faces outwards with and without flanges, hub and bore", () => {
    const cases = [
      { teeth: 20 },
      { teeth: 20, pulleyFlange: 0 },
      { teeth: 20, pulleyHubHeight: 0 },
      { teeth: 20, pulleyFlange: 0, pulleyHubHeight: 0, centerHoleSize: 0 },
      { teeth: 16, pulleyHubDiameter: 50 },
      { teeth: 60, centerHoleSize: 8 },
    ];
    for (const shape of cases) {
      const geometry = createPulleyGeometry(shape);
      expect(isClosed(geometry)).toBe(true);
      expect(signedVolume(geometry)).toBeGreaterThan(0);
    }
  });

  it("holds about the volume of its discs and its band, less the bore", () => {
    const shape = { teeth: 30, pulleyBeltWidth: 7, pulleyFlange: 1, pulleyFlangeRise: 1.5, pulleyHubHeight: 6, pulleyHubDiameter: 14, centerHoleSize: 6 };
    const m = pulleyMeasures(shape);
    const disc = (r: number, h: number) => Math.PI * r * r * h;
    // The band lies between its root and outside circles; the grooves take a bit under half the ring.
    const low = 2 * disc(m.flangeRadius, 1) + disc(m.hubRadius, 6) + disc(m.rootRadius, 7) - disc(m.boreRadius, m.height);
    const high = 2 * disc(m.flangeRadius, 1) + disc(m.hubRadius, 6) + disc(m.outsideRadius, 7) - disc(m.boreRadius, m.height);
    const volume = signedVolume(createPulleyGeometry(shape));
    expect(volume).toBeGreaterThan(low);
    expect(volume).toBeLessThan(high);
  });

  it("keeps the bore inside the teeth and the hub, and the hub inside the flange", () => {
    const m = pulleyMeasures({ teeth: 12, centerHoleSize: 40, pulleyHubDiameter: 80 });
    expect(m.hubRadius).toBeCloseTo(m.flangeRadius, 9);
    expect(m.boreRadius).toBeLessThan(m.rootRadius);
    const bare = pulleyMeasures({ teeth: 12, pulleyFlange: 0, pulleyHubDiameter: 80 });
    expect(bare.hubRadius).toBeLessThan(bare.rootRadius);
  });

  it("turns a dragged width into teeth and a dragged height into the belt width", () => {
    const shape = { teeth: 20, pulleyBeltWidth: 7, pulleyFlange: 1, pulleyFlangeRise: 1.5, pulleyHubHeight: 6 };
    const wider = pulleyFromSize(shape, { width: pulleyFootprint({ ...shape, teeth: 40 }).width + 0.2 });
    expect(wider.teeth).toBe(40);
    expect(wider.pulleyBeltWidth).toBe(7);
    const taller = pulleyFromSize(shape, { height: 20 });
    expect(taller.teeth).toBe(20);
    expect(taller.pulleyBeltWidth).toBeCloseTo(12, 9);
    expect(pulleyFromSize(shape, { width: 1 }).teeth).toBe(MIN_PULLEY_TEETH);
  });

  it("comes from the library with the box its measures give, and keeps it whatever size is asked", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "pulley");
    expect(asset).toBeDefined();
    const shape = canonicalizeShape(makeShapeFromAsset(asset!));
    expect(shape).toMatchObject({ teeth: 20, pulleyBeltWidth: 7, pulleyFlange: 1, pulleyHubHeight: 6, centerHoleSize: 5 });
    expect(shape).toMatchObject(pulleyFootprint(shape));
    // Asked for 40 mm across, it takes the teeth that come nearest.
    const wide = canonicalizeShape(makeShapeFromAsset(asset!, undefined, { width: 40 }));
    expect(Math.abs(wide.width - 40)).toBeLessThan(0.7);
    expect(wide.teeth).toBeGreaterThan(20);
  });

  it("turns a dragged or typed size into teeth and belt width, and leaves other shapes alone", () => {
    const shape = canonicalizeShape(makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "pulley")!));
    const patch = pulleySizedPatch(shape, { width: 30, depth: 30 });
    expect(patch.teeth).toBe(Math.round((Math.PI * (30 - 3 + 0.508)) / 2));
    expect(patch.width).toBeCloseTo(pulleyFootprint({ ...shape, teeth: patch.teeth }).width, 9);
    expect(pulleySizedPatch(shape, { height: 25 }).pulleyBeltWidth).toBeCloseTo(17, 9);
    const box = { ...shape, kind: "box" } as WorkplaneShape;
    expect(pulleySizedPatch(box, { width: 30 })).toEqual({ width: 30 });
  });

  it("keeps its measures in saved defaults, AI commands and a saved design file", async () => {
    const defaults = normalizeShapeCustomizations({ pulley: { teeth: 3, pulleyBeltWidth: 500, pulleyFlange: 0, pulleyHubHeight: 4, pulleyHubDiameter: 10 } }).pulley ?? {};
    expect(defaults).toMatchObject({ teeth: MIN_PULLEY_TEETH, pulleyBeltWidth: 100, pulleyFlange: 0, pulleyHubHeight: 4, pulleyHubDiameter: 10 });
    const base = { name: "GT2 Pulley", kind: "pulley", color: "#8a96a3", x: 0, z: 0, elevation: 0, size: 1, width: 1, depth: 1, height: 1, rotation: 0 };
    const shapes = [
      canonicalizeShape({ ...base, id: "a", teeth: 36, pulleyBeltWidth: 11, pulleyFlange: 0, pulleyHubHeight: 0, centerHoleSize: 8 } as WorkplaneShape),
      canonicalizeShape({ ...base, id: "b", x: 40, teeth: 16, pulleyFlangeRise: 2.5, pulleyHubHeight: 8, pulleyHubDiameter: 13 } as WorkplaneShape),
    ];
    const exported = await exportLylProject({
      projectId: "pulley", projectName: "Pulley", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(exported);
    const byId = new Map(restored.shapes.map((entry) => [entry.id, entry]));
    expect(byId.get("a")).toMatchObject({ teeth: 36, pulleyBeltWidth: 11, pulleyFlange: 0, pulleyHubHeight: 0, centerHoleSize: 8, height: 11 });
    expect(byId.get("b")).toMatchObject({ teeth: 16, pulleyFlangeRise: 2.5, pulleyHubHeight: 8, pulleyHubDiameter: 13 });
  });
});

describe("V-groove, round rope groove, thrust ring and bearing seat (Discussion #2603)", () => {
  it("builds a V-groove pulley sized by groove-bottom diameter, clamping narrow width to angle and depth", () => {
    const v = pulleyMeasures({ pulleyGroove: "v", pulleyDiameter: 24, pulleyGrooveAngle: 40, pulleyGrooveDepth: 4, pulleyGrooveWidth: 4, pulleyFlange: 1, pulleyHubHeight: 0, centerHoleSize: 5 });
    expect(v.groove).toBe("v");
    expect(v.rootRadius).toBeCloseTo(12, 9);
    expect(v.outsideRadius).toBeCloseTo(16, 9);
    expect(v.flangeRadius).toBeCloseTo(16, 9);
    expect(v.diameter).toBeCloseTo(32, 9);
    expect(v.height).toBeCloseTo(6, 9);
    expect(v.grooveBottomWidth).toBeGreaterThan(0.5);

    // Narrow top width is widened to the minimum 2 * depth * tan(angle / 2) so flanks never cross.
    const sharp = pulleyMeasures({ pulleyGroove: "v", pulleyDiameter: 24, pulleyGrooveAngle: 60, pulleyGrooveDepth: 5, pulleyGrooveWidth: 1, pulleyFlange: 1, pulleyHubHeight: 0 });
    expect(sharp.grooveWidth).toBeCloseTo(2 * 5 * Math.tan(Math.PI / 6), 6);
    expect(sharp.grooveBottomWidth).toBeCloseTo(0, 6);
  });

  it("builds a round rope groove with radius d/2 + clearance and flanges rising above the rope", () => {
    const r = pulleyMeasures({ pulleyGroove: "round", pulleyDiameter: 24, pulleyRopeDiameter: 4, pulleyFlange: 1.5, pulleyHubHeight: 0, centerHoleSize: 5 });
    expect(r.groove).toBe("round");
    expect(r.rootRadius).toBeCloseTo(12, 9);
    expect(r.ropeGrooveRadius).toBeCloseTo(2.2, 9);
    expect(r.outsideRadius).toBeCloseTo(14.2, 9);
    // Default flange rise is 0.5 * d = 2.0 mm, giving total radial groove depth 4.2 mm > 4 mm rope.
    expect(r.flangeRadius - r.rootRadius).toBeCloseTo(4.2, 9);
    expect(r.height).toBeCloseTo(2 * 1.5 + 4.4, 9);
  });

  it("is closed with positive signed volume across V-groove, round groove, thrust rings, bearings and D-shafts", () => {
    const cases: Array<Partial<WorkplaneShape>> = [
      { pulleyGroove: "v", pulleyDiameter: 24, pulleyGrooveAngle: 40, pulleyGrooveDepth: 4, pulleyGrooveWidth: 4, pulleyFlange: 1, pulleyHubHeight: 0, centerHoleSize: 5 },
      { pulleyGroove: "v", pulleyDiameter: 24, pulleyGrooveAngle: 60, pulleyGrooveDepth: 5, pulleyGrooveWidth: 1, pulleyFlange: 0, pulleyHubHeight: 0, centerHoleSize: 0 },
      { pulleyGroove: "v", pulleyDiameter: 30, pulleyGrooveAngle: 35, pulleyGrooveDepth: 5, pulleyGrooveWidth: 6, pulleyFlange: 1.5, pulleyHubHeight: 5, pulleyHubDiameter: 16, centerHoleSize: 5, boreForm: "d", boreFlat: 4.5 },
      { pulleyGroove: "round", pulleyDiameter: 24, pulleyRopeDiameter: 4, pulleyFlange: 1.5, pulleyHubHeight: 0, centerHoleSize: 5 },
      { pulleyGroove: "round", pulleyDiameter: 24, pulleyRopeDiameter: 4, pulleyFlange: 0, pulleyHubHeight: 0, centerHoleSize: 0 },
      { pulleyGroove: "round", pulleyDiameter: 28, pulleyRopeDiameter: 5, pulleyFlange: 1.5, pulleyHubHeight: 4, pulleyHubDiameter: 16, centerHoleSize: 5, boreForm: "doubleD", boreFlat: 3 },
      // Thrust rings on all 3 groove types
      { teeth: 20, pulleyThrustRing: true, pulleyThrustRingHeight: 0.6, pulleyThrustRingDiameter: 10 },
      { teeth: 20, pulleyFlange: 0, pulleyHubHeight: 0, pulleyThrustRing: true, pulleyThrustRingHeight: 0.6 },
      { pulleyGroove: "v", pulleyDiameter: 24, pulleyHubHeight: 0, pulleyThrustRing: true, pulleyThrustRingHeight: 0.8, pulleyThrustRingDiameter: 12 },
      { pulleyGroove: "round", pulleyDiameter: 24, pulleyRopeDiameter: 4, pulleyHubHeight: 0, pulleyThrustRing: true, pulleyThrustRingHeight: 0.6, pulleyThrustRingDiameter: 11 },
      // Bearing seats (single & double) on all 3 groove types
      { teeth: 36, pulleyBeltWidth: 12, pulleyFlange: 1.5, pulleyHubHeight: 0, pulleyBearing: "623", pulleyBearingCount: 1, boreClearance: 0.1 },
      { teeth: 36, pulleyBeltWidth: 12, pulleyFlange: 1.5, pulleyHubHeight: 0, pulleyBearing: "623", pulleyBearingCount: 2, boreClearance: 0.1 },
      { pulleyGroove: "v", pulleyDiameter: 28, pulleyGrooveDepth: 4, pulleyGrooveWidth: 12, pulleyFlange: 2, pulleyHubHeight: 0, pulleyBearing: "608", pulleyBearingCount: 2, boreClearance: 0.1 },
      { pulleyGroove: "round", pulleyDiameter: 24, pulleyRopeDiameter: 6, pulleyFlange: 2, pulleyHubHeight: 0, pulleyBearing: "625", pulleyBearingCount: 1 },
      { pulleyGroove: "round", pulleyDiameter: 36, pulleyRopeDiameter: 12, pulleyFlange: 3, pulleyHubHeight: 0, pulleyBearing: "6001", pulleyBearingCount: 2, boreClearance: 0.15 },
    ];
    for (const shape of cases) {
      const geometry = createPulleyGeometry(shape);
      expect(isClosed(geometry)).toBe(true);
      expect(signedVolume(geometry)).toBeGreaterThan(0);
    }
  });

  it("clamps thrust ring diameter between hole wall and end face, and adds 2 * ring height to total height", () => {
    const base = pulleyMeasures({ pulleyGroove: "round", pulleyDiameter: 24, pulleyRopeDiameter: 4, pulleyFlange: 1.5, pulleyHubHeight: 0, centerHoleSize: 5 });
    const ringed = pulleyMeasures({ pulleyGroove: "round", pulleyDiameter: 24, pulleyRopeDiameter: 4, pulleyFlange: 1.5, pulleyHubHeight: 0, centerHoleSize: 5, pulleyThrustRing: true, pulleyThrustRingHeight: 0.8, pulleyThrustRingDiameter: 100 });
    expect(ringed.height).toBeCloseTo(base.height + 1.6, 9);
    expect(ringed.thrustRingRadius).toBeCloseTo(base.flangeRadius, 9);
    const tiny = pulleyMeasures({ pulleyGroove: "round", pulleyDiameter: 24, pulleyRopeDiameter: 4, pulleyFlange: 1.5, pulleyHubHeight: 0, centerHoleSize: 5, pulleyThrustRing: true, pulleyThrustRingDiameter: 1 });
    expect(2 * tiny.thrustRingRadius).toBeCloseTo(5 + 1.6, 6);
  });

  it("suppresses the thrust ring whenever a bearing is selected, and restores it on shaft bore", () => {
    const stored = { pulleyGroove: "round" as const, pulleyDiameter: 24, pulleyRopeDiameter: 6, pulleyFlange: 2, pulleyHubHeight: 0, centerHoleSize: 5, pulleyThrustRing: true, pulleyThrustRingHeight: 0.8, pulleyThrustRingDiameter: 12 };
    const shaft = pulleyMeasures({ ...stored, pulleyBearing: "none" });
    expect(shaft.thrustRingHeight).toBeCloseTo(0.8, 9);

    const withBearing = pulleyMeasures({ ...stored, pulleyBearing: "608" });
    expect(withBearing.bearing).not.toBeNull();
    expect(withBearing.thrustRingHeight).toBe(0);
    expect(withBearing.thrustRingRadius).toBe(0);
    expect(withBearing.height).toBeCloseTo(shaft.height - 1.6, 9);

    // Even if the selected bearing does not fit, no thrust ring is built while a bearing is selected.
    const tooSmall = pulleyMeasures({ ...stored, pulleyDiameter: 16, pulleyBearing: "608" });
    expect(tooSmall.bearingFit).toBe("tooWide");
    expect(tooSmall.thrustRingHeight).toBe(0);

    // Switching back to shaft bore restores the stored thrust ring.
    const back = pulleyMeasures({ ...stored, pulleyBearing: undefined });
    expect(back.thrustRingHeight).toBeCloseTo(0.8, 9);
    expect(back.height).toBeCloseTo(shaft.height, 9);
  });

  it("does not silently grow the pulley when a bearing does not fit, and reports why", () => {
    // 608 has 22 mm OD -> needs >= 23.6 mm root diameter; 16 mm pulley must stay 16 mm root and report tooWide.
    const small = pulleyMeasures({ pulleyGroove: "round", pulleyDiameter: 16, pulleyRopeDiameter: 4, pulleyFlange: 1.5, pulleyHubHeight: 0, pulleyBearing: "608" });
    expect(small.rootRadius).toBeCloseTo(8, 9);
    expect(small.bearing).toBeNull();
    expect(small.bearingFit).toBe("tooWide");

    // 608 is 7 mm wide -> 6 mm tall pulley must stay 6 mm and report tooThin.
    const thin = pulleyMeasures({ pulleyGroove: "v", pulleyDiameter: 26, pulleyGrooveDepth: 4, pulleyGrooveWidth: 4, pulleyFlange: 1, pulleyHubHeight: 0, pulleyBearing: "608" });
    expect(thin.height).toBeCloseTo(6, 9);
    expect(thin.bearing).toBeNull();
    expect(thin.bearingFit).toBe("tooThin");

    // 2x 623 (width 4 each + 1 mm shoulder = 9 mm) in an 8 mm pulley falls back to 1 bearing.
    const oneOnly = pulleyMeasures({ pulleyGroove: "v", pulleyDiameter: 24, pulleyGrooveDepth: 4, pulleyGrooveWidth: 6, pulleyFlange: 1, pulleyHubHeight: 0, pulleyBearing: "623", pulleyBearingCount: 2 });
    expect(oneOnly.bearingFit).toBe("ok");
    expect(oneOnly.bearingDoubleFits).toBe(false);
    expect(oneOnly.bearing?.bothEnds).toBe(false);
  });

  it("resizes V-groove and round rope pulleys via pulleyFromSize and pulleySizedPatch", () => {
    const v = canonicalizeShape(makeShapeFromAsset(ropePulleyAsset, undefined, { pulleyGroove: "v", pulleyDiameter: 24, pulleyGrooveDepth: 4, pulleyGrooveWidth: 4, pulleyFlange: 1, pulleyHubHeight: 0 }));
    const vWide = pulleySizedPatch(v, { width: 40, depth: 40 });
    expect(vWide.pulleyDiameter).toBeCloseTo(32, 6);
    expect(vWide.width).toBeCloseTo(40, 6);

    const rope = canonicalizeShape(makeShapeFromAsset(ropePulleyAsset));
    expect(libraryShapeAssets.some((entry) => entry.id === "ropePulley")).toBe(true);
    expect(rope.pulleyGroove).toBe("round");
    const rWide = pulleySizedPatch(rope, { width: 42, depth: 42 });
    expect(rWide.width).toBeCloseTo(42, 6);
    expect(rWide.pulleyDiameter).toBeGreaterThan(24);
  });

  it("persists new pulley fields in .lyl round trip and shape defaults", async () => {
    const defaults = normalizeShapeCustomizations({
      pulley: { pulleyGroove: "v", pulleyDiameter: 30, pulleyGrooveAngle: 35, pulleyGrooveDepth: 5, pulleyGrooveWidth: 6, pulleyThrustRing: true, pulleyThrustRingHeight: 0.8, pulleyBearing: "625", pulleyBearingCount: 2 },
    }).pulley ?? {};
    expect(defaults).toMatchObject({ pulleyGroove: "v", pulleyDiameter: 30, pulleyGrooveAngle: 35, pulleyGrooveDepth: 5, pulleyGrooveWidth: 6, pulleyThrustRing: true, pulleyThrustRingHeight: 0.8, pulleyBearing: "625", pulleyBearingCount: 2 });

    const rope = canonicalizeShape(makeShapeFromAsset(ropePulleyAsset, undefined, { pulleyBearing: "623", pulleyThrustRing: true, pulleyThrustRingHeight: 0.7, pulleyThrustRingDiameter: 14, boreClearance: 0.1 }));
    const exported = await exportLylProject({
      projectId: "rope", projectName: "Rope", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: [rope], history: [editorHistoryEntry([rope], [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(exported);
    expect(restored.shapes[0]).toMatchObject({ pulleyGroove: "round", pulleyBearing: "623", pulleyThrustRing: true, pulleyThrustRingHeight: 0.7, pulleyThrustRingDiameter: 14, boreClearance: 0.1 });
  });
});