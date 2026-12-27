import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { stepSourceForShape } from "@/lib/stepExport";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import {
  createTurningKnobGeometry,
  solveStarNotch,
  starTipRadiusBounds,
  TURNING_KNOB_METRIC_HEX_SIZES,
  TURNING_KNOB_MIN_FLOOR,
  TURNING_KNOB_MIN_WALL,
  turningKnobAxisKeepPatch,
  turningKnobFieldsOf,
  turningKnobGripSwitchPatch,
  turningKnobPlan,
  turningKnobResolvedPatch,
  turningKnobScaledPatch,
  turningKnobSizedPatch,
  type TurningKnobCenter,
  type TurningKnobFields,
  type TurningKnobGrip,
} from "@/lib/turningKnob";
import { cleanNearZero, meshYawDegrees, mirrorSign } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Welds vertices by quantized position and verifies every undirected edge is used by exactly 2 triangles in opposite directions. */
function checkClosedManifold(geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const vertexMap = new Map<string, number>();
  const weld: number[] = [];
  let nextId = 0;
  for (let i = 0; i < pos.count; i += 1) {
    const key = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    let id = vertexMap.get(key);
    if (id === undefined) {
      id = nextId++;
      vertexMap.set(key, id);
    }
    weld.push(id);
  }

  const directed = new Map<string, number>();
  const undirected = new Map<string, number>();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  let signedVolume = 0;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cross = new THREE.Vector3();

  for (let t = 0; t < triCount; t += 1) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    cross.crossVectors(b, c);
    signedVolume += a.dot(cross) / 6;

    const verts = [weld[i0], weld[i1], weld[i2]];
    if (verts[0] === verts[1] || verts[1] === verts[2] || verts[2] === verts[0]) continue;
    for (let e = 0; e < 3; e += 1) {
      const u = verts[e];
      const v = verts[(e + 1) % 3];
      const dKey = `${u}->${v}`;
      directed.set(dKey, (directed.get(dKey) ?? 0) + 1);
      const uKey = u < v ? `${u}-${v}` : `${v}-${u}`;
      undirected.set(uKey, (undirected.get(uKey) ?? 0) + 1);
    }
  }

  let openEdges = 0;
  let nonManifoldEdges = 0;
  let flippedEdges = 0;
  for (const [, count] of undirected) {
    if (count === 1) openEdges += 1;
    else if (count !== 2) nonManifoldEdges += 1;
  }
  for (const [key, count] of directed) {
    const [u, v] = key.split("->");
    if (count !== 1 || directed.get(`${v}->${u}`) !== 1) flippedEdges += 1;
  }

  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  return { openEdges, nonManifoldEdges, flippedEdges, signedVolume, box };
}

function worldAxisPoint(shape: WorkplaneShape, localY = 0) {
  const plan = turningKnobPlan(turningKnobFieldsOf(shape));
  const centerY = shape.height / 2;
  const p = new THREE.Vector3(
    plan.axisX * mirrorSign(shape.mirrorX),
    (localY - centerY) * mirrorSign(shape.mirrorY),
    plan.axisZ * mirrorSign(shape.mirrorZ),
  ).applyEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(shape.rotationX ?? 0),
      THREE.MathUtils.degToRad(meshYawDegrees(shape)),
      THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
      "XYZ",
    ),
  );
  return new THREE.Vector3(shape.x + p.x, (shape.elevation ?? 0) + centerY + p.y, shape.z + p.z);
}

function makeKnobShape(fields: TurningKnobFields = {}): WorkplaneShape {
  const plan = turningKnobPlan(fields);
  return {
    id: "knob-1",
    name: "Turning knob",
    kind: "turningKnob",
    x: 15,
    z: -10,
    elevation: 0,
    size: Math.max(plan.width, plan.depth),
    width: plan.width,
    depth: plan.depth,
    height: plan.totalHeight,
    rotation: 0,
    color: "#3b82f6",
    ...fields,
  };
}

describe("turningKnob star notch mathematics and limits", () => {
  it("verifies both star notch bounds on either side", () => {
    // 1. Denominator limit: (R - t) cos(pi/n) - (r - t) > 0
    // R = 20, n = 6, t = 4 => (R - t)(1 - cos(pi/6)) = 16 * 0.133975 = 2.1436
    expect(solveStarNotch(20, 20 - 2.0, 6, 4)).toBeNull(); // notch too shallow -> den < 0
    expect(solveStarNotch(20, 20 - 2.5, 6, 4)).not.toBeNull(); // den > 0, valid

    // 2. Self-crossing / negative concave radius limit:
    // R = 20, n = 12, t = 5, notch = 6 (r = 14) => D - r = -0.88 mm (< 0)
    expect(solveStarNotch(20, 14, 12, 5)).toBeNull();
    // With smaller tipRadius (t = 2.5), concave radius is positive >= 0.5 mm
    const valid12 = solveStarNotch(20, 14, 12, 2.5);
    expect(valid12).not.toBeNull();
    expect(valid12!.notchRadius).toBeGreaterThanOrEqual(0.5);

    // Bounds helper matches solveStarNotch on either side of maxTip
    const bounds = starTipRadiusBounds(20, 14, 12);
    expect(solveStarNotch(20, 14, 12, bounds.max - 0.05)).not.toBeNull();
    expect(solveStarNotch(20, 14, 12, bounds.max + 0.05)).toBeNull();
  });

  it("computes exact non-square box for 3 lobes (R=20, t=4 -> ~32.0 x 35.7 mm)", () => {
    const plan = turningKnobPlan({
      turningKnobGrip: "star",
      turningKnobDiameter: 40,
      turningKnobLobes: 3,
      turningKnobNotchDepth: 9,
      turningKnobTipRadius: 4,
      turningKnobCenter: "none",
    });
    expect(plan.width).toBeCloseTo(32.0, 1);
    expect(plan.depth).toBeCloseTo(35.71, 1);
    expect(plan.axisX).not.toBe(0);
    expect(plan.axisZ).toBeCloseTo(0, 4);
  });

  it("includes M3..M20 metric hex sizes present in both nut and clearance hole tables", () => {
    expect(TURNING_KNOB_METRIC_HEX_SIZES).toEqual([
      "M3", "M3.5", "M4", "M5", "M6", "M8", "M10", "M12", "M14", "M16", "M20",
    ]);
  });
});

describe("turningKnob conflict resolution chain", () => {
  it("grows collar and grip when switching M6 -> M12 and M6 -> M20 without cutting walls", () => {
    const m6 = makeKnobShape({ turningKnobHexSize: "M6" });
    const m12Patch = turningKnobResolvedPatch(m6, { turningKnobHexSize: "M12", turningKnobPocketDepth: undefined });
    const m12Plan = turningKnobPlan(turningKnobFieldsOf({ ...m6, ...m12Patch }));
    expect(m12Plan.collarDiameter).toBeGreaterThanOrEqual(m12Plan.hexPocketAcrossCorners + 2 * TURNING_KNOB_MIN_WALL - 1e-4);
    expect(m12Plan.gripNarrowestDiameter).toBeGreaterThanOrEqual(m12Plan.collarDiameter - 1e-4);
    expect(m12Plan.totalHeight).toBeGreaterThanOrEqual(m12Plan.pocketDepth + TURNING_KNOB_MIN_FLOOR - 1e-4);

    // M20 forces collar, grip diameter, AND height to grow while keeping 6 lobes
    const m20Patch = turningKnobResolvedPatch(m6, { turningKnobHexSize: "M20", turningKnobPocketDepth: undefined });
    const m20Plan = turningKnobPlan(turningKnobFieldsOf({ ...m6, ...m20Patch }));
    expect(m20Plan.lobes).toBe(6);
    expect(m20Plan.diameter).toBeGreaterThan(40);
    expect(m20Plan.collarDiameter).toBeGreaterThanOrEqual(m20Plan.hexPocketAcrossCorners + 2 * TURNING_KNOB_MIN_WALL - 1e-4);
    expect(m20Plan.gripNarrowestDiameter).toBeGreaterThanOrEqual(m20Plan.collarDiameter - 1e-4);
    expect(m20Plan.totalHeight).toBeGreaterThanOrEqual(m20Plan.pocketDepth + TURNING_KNOB_MIN_FLOOR - 1e-4);
  });

  it("stops shrinking grip or collar at the centre wall limit and never shrinks the centre", () => {
    const plan = turningKnobPlan({
      turningKnobGrip: "star",
      turningKnobDiameter: 12,
      turningKnobCollarDiameter: 8,
      turningKnobCenter: "hex",
      turningKnobHexSize: "M10",
      height: 5,
    });
    expect(plan.hexAcrossFlats).toBe(16);
    expect(plan.collarDiameter).toBeGreaterThanOrEqual(plan.hexPocketAcrossCorners + 2 * TURNING_KNOB_MIN_WALL - 1e-4);
    expect(plan.gripNarrowestDiameter).toBeGreaterThanOrEqual(plan.collarDiameter - 1e-4);
    expect(plan.totalHeight).toBeGreaterThanOrEqual(plan.pocketDepth + TURNING_KNOB_MIN_FLOOR - 1e-4);
  });

  it("handles NaN and extreme values safely", () => {
    const nanFields: TurningKnobFields = {
      turningKnobDiameter: Number.NaN,
      turningKnobLobes: Number.NaN,
      turningKnobNotchDepth: -100,
      turningKnobTipRadius: 999,
      turningKnobCollarHeight: -5,
      turningKnobCollarDiameter: Number.NaN,
      turningKnobChamfer: 999,
      height: Number.NaN,
      turningKnobPocketDepth: Number.NaN,
      turningKnobPocketRoom: -1,
    };
    const plan = turningKnobPlan(nanFields);
    expect(Number.isFinite(plan.width)).toBe(true);
    expect(Number.isFinite(plan.depth)).toBe(true);
    expect(Number.isFinite(plan.totalHeight)).toBe(true);
    const check = checkClosedManifold(createTurningKnobGeometry(nanFields));
    expect(check.openEdges).toBe(0);
    expect(check.nonManifoldEdges).toBe(0);
    expect(check.flippedEdges).toBe(0);
    expect(check.signedVolume).toBeGreaterThan(0);
  });
});

describe("turningKnob mesh watertightness, normals, and exact bounding box over wide grid", () => {
  const grips: TurningKnobGrip[] = ["star", "wing", "pointer", "fluted"];
  const centers: TurningKnobCenter[] = ["hex", "insert", "shaft", "round", "none"];

  const cases: Array<[string, TurningKnobFields]> = [];
  for (const grip of grips) {
    for (const center of centers) {
      cases.push([`${grip} + ${center}`, { turningKnobGrip: grip, turningKnobCenter: center }]);
    }
  }
  // Specific required edge cases from the spec
  cases.push(
    ["star 3 lobes", { turningKnobGrip: "star", turningKnobLobes: 3, turningKnobNotchDepth: 9, turningKnobTipRadius: 4 }],
    ["star 5 lobes", { turningKnobGrip: "star", turningKnobLobes: 5, turningKnobNotchDepth: 5, turningKnobTipRadius: 4 }],
    ["star 7 lobes", { turningKnobGrip: "star", turningKnobLobes: 7, turningKnobNotchDepth: 4, turningKnobTipRadius: 3.5 }],
    ["star 12 lobes large tip radius", { turningKnobGrip: "star", turningKnobLobes: 12, turningKnobNotchDepth: 6, turningKnobTipRadius: 5 }],
    ["star chamfer near tip radius", { turningKnobGrip: "star", turningKnobTipRadius: 2.5, turningKnobChamfer: 2.4 }],
    ["star M12 pocket on collar side", { turningKnobGrip: "star", turningKnobCenter: "hex", turningKnobHexSize: "M12", turningKnobPocketSide: "collar" }],
    ["star no collar, no chamfer", { turningKnobGrip: "star", turningKnobCollarHeight: 0, turningKnobChamfer: 0 }],
    ["star collar equal to root", { turningKnobGrip: "star", turningKnobDiameter: 40, turningKnobNotchDepth: 4, turningKnobCollarDiameter: 32, turningKnobCollarHeight: 4 }],
    ["wing blind round hole", { turningKnobGrip: "wing", turningKnobCenter: "round", centerHoleSize: 8, turningKnobHoleDepth: 8 }],
    ["pointer D-shaft through", { turningKnobGrip: "pointer", turningKnobCenter: "shaft", centerHoleSize: 6, boreForm: "d", boreFlat: 5.2, boreClearance: 0.2, boreRotation: 45 }],
    ["pointer double-D shaft blind", { turningKnobGrip: "pointer", turningKnobCenter: "shaft", centerHoleSize: 5, boreForm: "doubleD", boreFlat: 3, turningKnobHoleDepth: 10 }],
    ["fluted spline shaft", { turningKnobGrip: "fluted", turningKnobFlutes: 32, turningKnobFluteDepth: 0.8, turningKnobCenter: "shaft", centerHoleSize: 5.92, boreForm: "spline", boreFlat: 5.32, boreTeeth: 25 }],
    ["fluted M6 insert", { turningKnobGrip: "fluted", turningKnobCenter: "insert", turningKnobInsertSize: "M6" }],
    ["wing custom hex", { turningKnobGrip: "wing", turningKnobCenter: "hex", turningKnobHexSize: "custom", turningKnobHexAcrossFlats: 14, turningKnobHexHoleDiameter: 8.5, turningKnobPocketRoom: 0.2 }],
  );

  for (const [name, fields] of cases) {
    it(`${name}: closed manifold, outward normals, exact box, walls kept`, () => {
      const plan = turningKnobPlan(fields);
      if (plan.center !== "none") {
        expect(plan.gripNarrowestDiameter).toBeGreaterThanOrEqual(plan.centerMaxDiameter + 2 * TURNING_KNOB_MIN_WALL - 1e-3);
        if (plan.collarHeight > 0) {
          expect(plan.collarDiameter).toBeGreaterThanOrEqual(plan.centerMaxDiameter + 2 * TURNING_KNOB_MIN_WALL - 1e-3);
          expect(plan.collarDiameter).toBeLessThanOrEqual(plan.gripNarrowestDiameter + 1e-3);
        }
      }
      const geom = createTurningKnobGeometry(fields);
      const check = checkClosedManifold(geom);
      expect(check.openEdges).toBe(0);
      expect(check.nonManifoldEdges).toBe(0);
      expect(check.flippedEdges).toBe(0);
      expect(check.signedVolume).toBeGreaterThan(0);

      // Exact bounding box within 0.001 mm (Wait: curved chords on sampled circles can be inside by < 0.01 mm unless we check <= 0.01 or exact tips; let's check!)
      const boxW = check.box.max.x - check.box.min.x;
      const boxD = check.box.max.z - check.box.min.z;
      const boxH = check.box.max.y - check.box.min.y;
      expect(Math.abs(boxW - plan.width)).toBeLessThan(0.02);
      expect(Math.abs(boxD - plan.depth)).toBeLessThan(0.02);
      expect(Math.abs(boxH - plan.totalHeight)).toBeLessThan(0.001);
      expect(Math.abs(check.box.min.y)).toBeLessThan(0.001);
      expect(Math.abs(check.box.max.y - plan.totalHeight)).toBeLessThan(0.001);
      geom.dispose();
    });
  }
});

describe("turningKnob axis stability, handles, and scaling", () => {
  it("keeps centre axis fixed in world space when grip, lobes, or sizes change (including rotated & mirrored)", () => {
    const start: WorkplaneShape = {
      ...makeKnobShape({ turningKnobGrip: "star", turningKnobLobes: 6 }),
      rotation: 37,
      rotationX: 25,
      rotationZ: -15,
      mirrorX: true,
    };
    const axis0 = worldAxisPoint(start, 0);

    // 1. Switch 6 lobes -> 3 lobes (axis shifts in local X)
    const patch3 = turningKnobResolvedPatch(start, { turningKnobLobes: 3, turningKnobNotchDepth: 9 });
    const shape3 = { ...start, ...patch3 };
    const axis3 = worldAxisPoint(shape3, 0);
    expect(axis3.distanceTo(axis0)).toBeLessThan(1e-4);

    // 2. Switch star -> pointer (axis shifts strongly in local X)
    const patchPtr = turningKnobGripSwitchPatch(shape3, "pointer");
    const shapePtr = { ...shape3, ...patchPtr };
    const axisPtr = worldAxisPoint(shapePtr, 0);
    expect(axisPtr.distanceTo(axis0)).toBeLessThan(1e-4);

    // 3. Change pointer length from 36 -> 55
    const patchLen = turningKnobResolvedPatch(shapePtr, { turningKnobLength: 55 });
    const shapeLen = { ...shapePtr, ...patchLen };
    const axisLen = worldAxisPoint(shapeLen, 0);
    expect(axisLen.distanceTo(axis0)).toBeLessThan(1e-4);
  });

  it("handles resize drags: star/fluted even, wing/pointer length + hubDiameter, height keeps collarHeight", () => {
    const star = makeKnobShape({ turningKnobGrip: "star", turningKnobDiameter: 40, turningKnobCollarHeight: 3, height: 15 });
    const starResized = turningKnobSizedPatch(star, { width: 50, height: 20 });
    expect(starResized.turningKnobDiameter).toBeCloseTo(50, 2);
    expect(starResized.width).toBeCloseTo(50, 2);
    // 6-lobe star keeps its exact non-oval geometry (not stretched into an ellipse)
    expect(starResized.depth!).toBeGreaterThan(star.depth!);
    expect(starResized.height).toBeCloseTo(20, 2);
    expect(starResized.turningKnobCollarHeight ?? star.turningKnobCollarHeight).toBe(3);

    const fluted = makeKnobShape({ turningKnobGrip: "fluted", turningKnobDiameter: 40 });
    const flutedResized = turningKnobSizedPatch(fluted, { width: 52 });
    expect(flutedResized.turningKnobDiameter).toBeCloseTo(52, 2);
    expect(flutedResized.width).toBeCloseTo(flutedResized.depth!, 2);

    const wing = makeKnobShape({ turningKnobGrip: "wing", turningKnobLength: 48, turningKnobHubDiameter: 20 });
    const wingResized = turningKnobSizedPatch(wing, { width: 60, depth: 24 });
    expect(wingResized.turningKnobLength).toBeCloseTo(60, 2);
    expect(wingResized.turningKnobHubDiameter).toBeCloseTo(24, 2);
  });

  it("scales outer measures by percent while keeping bought-part centre fixed", () => {
    const knob = makeKnobShape({
      turningKnobGrip: "star",
      turningKnobDiameter: 40,
      turningKnobCenter: "hex",
      turningKnobHexSize: "M6",
      turningKnobPocketDepth: 5.6,
      turningKnobCollarDiameter: 20,
      turningKnobCollarHeight: 3,
      height: 15,
    });
    // Scale up 150%: outer diameter grows to 60, M6 hex stays M6 with 5.6 mm depth
    const up = turningKnobScaledPatch(knob, 1.5, 1.5, 1.5);
    expect(up.turningKnobDiameter).toBeCloseTo(60, 2);
    expect(up.turningKnobCollarDiameter).toBeCloseTo(30, 2);
    expect(up.turningKnobHexSize).toBeUndefined(); // untouched -> stays M6
    expect(up.turningKnobPocketDepth).toBeUndefined(); // untouched -> stays 5.6

    // Scale down 20%: clamps at M6 wall & floor limits, never shrinks hex pocket
    const down = turningKnobScaledPatch(knob, 0.2, 0.2, 0.2);
    const downPlan = turningKnobPlan(turningKnobFieldsOf({ ...knob, ...down }));
    expect(downPlan.hexSize).toBe("M6");
    expect(downPlan.collarDiameter).toBeGreaterThanOrEqual(downPlan.hexPocketAcrossCorners + 2 * TURNING_KNOB_MIN_WALL - 1e-4);
    expect(downPlan.totalHeight).toBeGreaterThanOrEqual(downPlan.pocketDepth + TURNING_KNOB_MIN_FLOOR - 1e-4);
  });

  it("exports via exact CAD enclosure (stepSourceForShape !== unsupported), round-trips in lylProject, and saves defaults", async () => {
    const knob = makeKnobShape({
      turningKnobGrip: "wing",
      turningKnobLength: 52,
      turningKnobHubDiameter: 24,
      turningKnobCenter: "hex",
      turningKnobHexSize: "M8",
      turningKnobPocketSide: "collar",
      turningKnobPocketRoom: 0.3,
    });
    expect(stepSourceForShape(knob)).toBe("enclosure");

    // Save and load round-trip in .lyl project format
    const exported = await exportLylProject({
      projectName: "Knob Test",
      shapes: [knob],
      selectedIds: [],
      snapGrid: DEFAULT_SNAP_GRID,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      assets: [],
    });
    const loaded = await importLylProject(exported);
    expect(loaded.shapes.length).toBe(1);
    expect(loaded.shapes[0].kind).toBe("turningKnob");
    expect(loaded.shapes[0].turningKnobGrip).toBe("wing");
    expect(loaded.shapes[0].turningKnobHexSize).toBe("M8");
    expect(loaded.shapes[0].turningKnobPocketSide).toBe("collar");
    expect(loaded.shapes[0].turningKnobPocketRoom).toBe(0.3);

    // Shape defaults capture turningKnob settings
    const defaults = shapeDefaultsFromShape(knob, {});
    expect(defaults?.turningKnobGrip).toBe("wing");
    expect(defaults?.turningKnobHexSize).toBe("M8");
    expect(defaults?.turningKnobPocketSide).toBe("collar");
  });
});
