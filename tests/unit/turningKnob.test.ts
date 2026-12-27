import { specialFieldsForShape } from "@/components/workplane/WorkspaceSettingsModal";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { roundGearMeasures, roundInternalMeasures, roundToothArcs } from "@/lib/gearGeometry";
import { roundKnurlWave } from "@/lib/knurlGeometry";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { makeShapeFromAsset, shapeAssetDefaultDimensions, shapeAssetSpecialDefaults, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { stepSourceForShape } from "@/lib/stepExport";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import {
  createTurningKnobGeometry,
  solveStarNotch,
  starClearances,
  starTipRadiusBounds,
  TURNING_KNOB_COLLAR_LEDGE,
  TURNING_KNOB_METRIC_HEX_SIZES,
  TURNING_KNOB_MIN_FLOOR,
  TURNING_KNOB_MIN_STAR_NECK,
  TURNING_KNOB_MIN_STAR_TIP_GAP,
  TURNING_KNOB_MIN_WALL,
  TURNING_KNOB_OPENING_RING,
  turningKnobAxisKeepPatch,
  turningKnobFieldsOf,
  turningKnobGripSwitchPatch,
  turningKnobOutlineLoop,
  turningKnobPlan,
  turningKnobResolvedPatch,
  turningKnobScaledPatch,
  turningKnobSizedPatch,
  type TurningKnobCenter,
  type TurningKnobFields,
  type TurningKnobGrip,
} from "@/lib/turningKnob";
import { meshYawDegrees, mirrorSign } from "@/lib/workplaneShapes";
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

  // An edge from u to v is the number u * nextId + v: far quicker than text over the many triangles of the random knobs.
  const directed = new Map<number, number>();
  const undirected = new Map<number, number>();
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
      const dKey = u * nextId + v;
      directed.set(dKey, (directed.get(dKey) ?? 0) + 1);
      const uKey = u < v ? u * nextId + v : v * nextId + u;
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
    const v = key % nextId;
    const u = (key - v) / nextId;
    if (count !== 1 || directed.get(v * nextId + u) !== 1) flippedEdges += 1;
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

      // Exact bounding box filled to within 0.002 mm (outermost +/-x, +/-z spots are exact vertices)
      const boxW = check.box.max.x - check.box.min.x;
      const boxD = check.box.max.z - check.box.min.z;
      const boxH = check.box.max.y - check.box.min.y;
      expect(Math.abs(boxW - plan.width)).toBeLessThan(0.002);
      expect(Math.abs(boxD - plan.depth)).toBeLessThan(0.002);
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

/** Mulberry32 deterministic PRNG for reproducible random tests. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Verifies loop segment continuity and returns sampled 2D vertices for self-intersection testing. */
function sampleAndVerifyLoop(loop: ReturnType<typeof turningKnobOutlineLoop>): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  let cx = loop.x;
  let cz = loop.z;
  for (const seg of loop.segments) {
    if (seg.kind === "line") {
      pts.push([cx, cz]);
      cx = seg.x;
      cz = seg.z;
    } else if (seg.kind === "arc") {
      const sx = seg.cx + seg.rx * Math.cos(seg.start);
      const sz = seg.cz + seg.rz * Math.sin(seg.start);
      expect(Math.hypot(sx - cx, sz - cz)).toBeLessThan(1e-3);
      const ex = seg.cx + seg.rx * Math.cos(seg.end);
      const ez = seg.cz + seg.rz * Math.sin(seg.end);
      expect(Math.hypot(ex - seg.x, ez - seg.z)).toBeLessThan(1e-3);
      const steps = Math.max(2, Math.ceil(Math.abs(seg.end - seg.start) / (Math.PI / 8)));
      for (let s = 0; s < steps; s += 1) {
        const a = seg.start + ((seg.end - seg.start) * s) / steps;
        pts.push([seg.cx + seg.rx * Math.cos(a), seg.cz + seg.rz * Math.sin(a)]);
      }
      cx = seg.x;
      cz = seg.z;
    }
  }
  expect(Math.hypot(cx - loop.x, cz - loop.z)).toBeLessThan(1e-3);
  return pts;
}

/** Returns true if a closed 2D polygon has any non-adjacent edges that intersect. */
function polygonSelfIntersects(pts: Array<[number, number]>): boolean {
  const n = pts.length;
  const cross = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx;
  const segsHit = (p1: [number, number], p2: [number, number], p3: [number, number], p4: [number, number]) => {
    const rX = p2[0] - p1[0];
    const rZ = p2[1] - p1[1];
    const sX = p4[0] - p3[0];
    const sZ = p4[1] - p3[1];
    const denom = cross(rX, rZ, sX, sZ);
    if (Math.abs(denom) < 1e-12) return false;
    const qpX = p3[0] - p1[0];
    const qpZ = p3[1] - p1[1];
    const t = cross(qpX, qpZ, sX, sZ) / denom;
    const u = cross(qpX, qpZ, rX, rZ) / denom;
    return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6;
  };
  // Sorted by their left end, each edge meets only those that begin before it ends: every pair that can touch is still compared.
  const edges = pts.map((a, index) => {
    const b = pts[(index + 1) % n];
    return { index, a, b, minX: Math.min(a[0], b[0]), maxX: Math.max(a[0], b[0]), minZ: Math.min(a[1], b[1]), maxZ: Math.max(a[1], b[1]) };
  }).sort((one, other) => one.minX - other.minX);
  for (let i = 0; i < n; i += 1) {
    const one = edges[i];
    for (let j = i + 1; j < n && edges[j].minX <= one.maxX; j += 1) {
      const other = edges[j];
      if (one.maxZ < other.minZ || one.minZ > other.maxZ) continue;
      const apart = Math.abs(one.index - other.index);
      if (apart === 1 || apart === n - 1) continue;
      if (segsHit(one.a, one.b, other.a, other.b)) return true;
    }
  }
  return false;
}

/** Checks that every horizontal triangle on the bottom (y = 0) and top (y = totalHeight) faces points outward. */
function checkFlatCapNormals(geometry: THREE.BufferGeometry, totalHeight: number) {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const n = new THREE.Vector3();
  let flipped = 0;
  for (let t = 0; t < triCount; t += 1) {
    a.fromBufferAttribute(pos, idx ? idx.getX(t * 3) : t * 3);
    b.fromBufferAttribute(pos, idx ? idx.getX(t * 3 + 1) : t * 3 + 1);
    c.fromBufferAttribute(pos, idx ? idx.getX(t * 3 + 2) : t * 3 + 2);
    const onBottom = Math.abs(a.y) < 1e-4 && Math.abs(b.y) < 1e-4 && Math.abs(c.y) < 1e-4;
    const onTop = Math.abs(a.y - totalHeight) < 1e-4 && Math.abs(b.y - totalHeight) < 1e-4 && Math.abs(c.y - totalHeight) < 1e-4;
    if (!onBottom && !onTop) continue;
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    n.crossVectors(ab, ac);
    if (Math.abs(n.y) < 1e-4) continue;
    if (onBottom && n.y > 0) flipped += 1;
    if (onTop && n.y < 0) flipped += 1;
  }
  return flipped;
}

describe("turningKnob round 2 regressions (collar ledge, openings, star clearances, roundWave, box fill)", () => {
  it("enforces collar ledge and keeps full top chamfer on default wing, pointer M12, wing M12, star M20", () => {
    const defWing = turningKnobPlan({ turningKnobGrip: "wing" });
    expect(defWing.hubDiameter).toBe(24);
    expect(defWing.collarDiameter).toBe(20);
    expect(defWing.chamfer).toBe(1);
    expect(defWing.gripTopChamfer).toBe(1);
    expect(defWing.collarDiameter + 2 * (defWing.gripTopChamfer + TURNING_KNOB_COLLAR_LEDGE)).toBeLessThanOrEqual(defWing.gripNarrowestDiameter + 1e-4);

    for (const fields of [
      { turningKnobGrip: "pointer" as const, turningKnobHexSize: "M12" as const },
      { turningKnobGrip: "wing" as const, turningKnobHexSize: "M12" as const },
      { turningKnobGrip: "star" as const, turningKnobHexSize: "M20" as const },
    ]) {
      const p = turningKnobPlan(fields);
      expect(p.chamfer).toBe(1);
      expect(p.gripTopChamfer).toBe(1);
      expect(p.collarDiameter + 2 * (p.gripTopChamfer + TURNING_KNOB_COLLAR_LEDGE)).toBeLessThanOrEqual(p.gripNarrowestDiameter + 1e-4);
      const check = checkClosedManifold(createTurningKnobGeometry(fields));
      expect(check.openEdges).toBe(0);
      expect(check.flippedEdges).toBe(0);
    }

    // Widening collar stops at narrowest grip - 2 * (chamfer + 0.3 mm)
    const wideCollar = turningKnobPlan({ turningKnobGrip: "wing", turningKnobCollarDiameter: 30 });
    expect(wideCollar.hubDiameter).toBe(24);
    expect(wideCollar.collarDiameter).toBeCloseTo(24 - 2 * (1 + TURNING_KNOB_COLLAR_LEDGE), 3);
  });

  it("keeps a >= 0.4 mm flat ring between chamfer and opening when there is no collar", () => {
    const fields: TurningKnobFields = {
      turningKnobGrip: "star",
      turningKnobCollarHeight: 0,
      turningKnobCenter: "hex",
      turningKnobHexSize: "M20",
      turningKnobDiameter: 45.5,
      turningKnobChamfer: 5.48,
    };
    const p = turningKnobPlan(fields);
    const flatRing = (p.gripNarrowestDiameter - p.hexPocketAcrossCorners) / 2 - p.chamfer;
    expect(flatRing).toBeGreaterThanOrEqual(TURNING_KNOB_OPENING_RING - 1e-3);
    const check = checkClosedManifold(createTurningKnobGeometry(fields));
    expect(check.openEdges).toBe(0);
    expect(check.flippedEdges).toBe(0);
  });

  it("rejects self-crossing star outlines and enforces tip gap >= 0.5 mm and neck >= 2 mm", () => {
    expect(solveStarNotch(25.34, 3.0, 5, 11.1)).toBeNull();
    expect(solveStarNotch(40 / 2, 40 / 2 - 8.5, 8, 1.17)).toBeNull();

    const starCases: TurningKnobFields[] = [
      { turningKnobGrip: "star", turningKnobDiameter: 50.68, turningKnobLobes: 5, turningKnobNotchDepth: 22.34, turningKnobTipRadius: 11.1, turningKnobCenter: "none" },
      { turningKnobGrip: "star", turningKnobDiameter: 31.47, turningKnobLobes: 12, turningKnobNotchDepth: 7.49, turningKnobTipRadius: 1.43, turningKnobChamfer: 1.28, turningKnobCenter: "none" },
      { turningKnobGrip: "star", turningKnobDiameter: 21.87, turningKnobLobes: 9, turningKnobNotchDepth: 7.74, turningKnobTipRadius: 3.1, turningKnobCenter: "none" },
      { turningKnobGrip: "star", turningKnobDiameter: 23.22, turningKnobLobes: 6, turningKnobNotchDepth: 6.93, turningKnobTipRadius: 1.98, turningKnobChamfer: 1.2, turningKnobCenter: "none" },
      { turningKnobGrip: "star", turningKnobDiameter: 40, turningKnobLobes: 8, turningKnobNotchDepth: 8.5, turningKnobTipRadius: 1.17, turningKnobCenter: "none" },
    ];
    for (const fields of starCases) {
      const p = turningKnobPlan(fields);
      expect(p.star).not.toBeNull();
      const clr = starClearances(p.star!, 0);
      expect(clr.tipGap).toBeGreaterThanOrEqual(TURNING_KNOB_MIN_STAR_TIP_GAP - 1e-3);
      expect(clr.neck).toBeGreaterThanOrEqual(TURNING_KNOB_MIN_STAR_NECK - 1e-3);
      expect(polygonSelfIntersects(sampleAndVerifyLoop(turningKnobOutlineLoop(p, 0)))).toBe(false);
      if (p.chamfer > 0) {
        expect(polygonSelfIntersects(sampleAndVerifyLoop(turningKnobOutlineLoop(p, p.chamfer)))).toBe(false);
      }
      const check = checkClosedManifold(createTurningKnobGeometry(fields));
      expect(check.openEdges).toBe(0);
      expect(check.flippedEdges).toBe(0);
    }
  });

  it("fixes roundWave for wide shallow flutes without changing existing gears or knurls", () => {
    // Existing gears and knurls stay exact and tangent
    const gear = roundGearMeasures(26.4, 26.4, { teeth: 12, gearBacklash: 0.2 });
    const gearArcs = roundToothArcs(gear, 0);
    const gearTouchErr = Math.hypot(
      gearArcs.tooth.x + gearArcs.tooth.radius * Math.cos(gearArcs.tooth.end) - (gearArcs.gap.x + gearArcs.gap.radius * Math.cos(gearArcs.gap.start)),
      gearArcs.tooth.z + gearArcs.tooth.radius * Math.sin(gearArcs.tooth.end) - (gearArcs.gap.z + gearArcs.gap.radius * Math.sin(gearArcs.gap.start)),
    );
    expect(gearTouchErr).toBeLessThan(1e-6);
    expect(gear.toothRadius).toBeLessThanOrEqual(gear.tipRadius - gear.rootRadius);

    const internal = roundInternalMeasures(40, 40, { teeth: 16, gearBacklash: 0.2, gearRim: 3 });
    expect(internal.toothRadius).toBeLessThanOrEqual(internal.tipRadius - internal.rootRadius);

    const stdKnurl = roundKnurlWave(20, 30, 0.6);
    expect(stdKnurl.toothRadius).toBeLessThanOrEqual(0.6);

    // A knurl whose shallow grooves already closed keeps its narrow ridges, so saved designs stay as they are.
    const saved = roundKnurlWave(75, 28, 0.8);
    expect(saved.toothRadius).toBeCloseTo(0.8, 6);
    expect(saved.gapRadius).toBeCloseTo(14.316, 2);
    // One that fell apart is repaired, also as a plain knurl.
    expect(roundKnurlWave(60, 12, 1).toothRadius).toBeGreaterThan(2);

    // Wide shallow flutes: D 60 / 12 / 1 and D 120 / 24 / 1 form even, tangent waves
    for (const [d, n, depth] of [[60, 12, 1], [120, 24, 1]] as const) {
      const wave = roundKnurlWave(d, n, depth, true);
      const arcs = roundToothArcs(wave, 0);
      const tx = arcs.tooth.x + arcs.tooth.radius * Math.cos(arcs.tooth.end);
      const tz = arcs.tooth.z + arcs.tooth.radius * Math.sin(arcs.tooth.end);
      const gx = arcs.gap.x + arcs.gap.radius * Math.cos(arcs.gap.start);
      const gz = arcs.gap.z + arcs.gap.radius * Math.sin(arcs.gap.start);
      expect(Math.hypot(tx - gx, tz - gz)).toBeLessThan(1e-6);
      // Even wave: tooth arc crosses midRadius at the exact half-thickness angle pi / (2 * n)
      const midR = d / 2 - depth / 2;
      const expectedHalf = Math.PI / (2 * n);
      const towards = wave.toothRadius / (wave.toothRadius + wave.gapRadius);
      const touchX = wave.toothCentre + (wave.gapCentre * Math.cos(Math.PI / n) - wave.toothCentre) * towards;
      const touchZ = wave.gapCentre * Math.sin(Math.PI / n) * towards;
      const actualHalf = Math.hypot(touchX, touchZ) <= midR
        ? Math.acos((midR ** 2 + wave.toothCentre ** 2 - wave.toothRadius ** 2) / (2 * midR * wave.toothCentre))
        : Math.PI / n - Math.acos((midR ** 2 + wave.gapCentre ** 2 - wave.gapRadius ** 2) / (2 * midR * wave.gapCentre));
      expect(actualHalf).toBeCloseTo(expectedHalf, 4);
      expect(wave.toothRadius).toBeGreaterThan(depth * 2);
      const check = checkClosedManifold(createTurningKnobGeometry({
        turningKnobGrip: "fluted",
        turningKnobDiameter: d,
        turningKnobFlutes: n,
        turningKnobFluteDepth: depth,
      }));
      expect(check.openEdges).toBe(0);
      expect(check.flippedEdges).toBe(0);
    }
  });

  it("closes pointer and wing at their limits without a collar and fills exact box depth on wing hub 53.68", () => {
    const limitCases: TurningKnobFields[] = [
      { turningKnobGrip: "pointer", turningKnobLength: 94.4, turningKnobHubDiameter: 10.76, turningKnobArmWidth: 10.26, turningKnobArmTipWidth: 10.26, turningKnobChamfer: 4.98, turningKnobCollarHeight: 0, turningKnobCenter: "insert" },
      { turningKnobGrip: "pointer", turningKnobLength: 136.5, turningKnobHubDiameter: 13.43, turningKnobArmWidth: 12.93, turningKnobArmTipWidth: 12.93, turningKnobChamfer: 1.53, turningKnobCollarHeight: 0, turningKnobCenter: "round", centerHoleSize: 11.03 },
      { turningKnobGrip: "wing", turningKnobLength: 34.8, turningKnobHubDiameter: 15.58, turningKnobArmWidth: 15.08, turningKnobArmTipWidth: 7, turningKnobChamfer: 3.35, turningKnobCollarHeight: 0, turningKnobCenter: "shaft", centerHoleSize: 13.18 },
    ];
    for (const fields of limitCases) {
      const check = checkClosedManifold(createTurningKnobGeometry(fields));
      expect(check.openEdges).toBe(0);
      expect(check.nonManifoldEdges).toBe(0);
      expect(check.flippedEdges).toBe(0);
    }

    // Point 6: wing with hub 53.68 fills its exact 53.68 depth
    const wingGeom = createTurningKnobGeometry({ turningKnobGrip: "wing", turningKnobHubDiameter: 53.68, turningKnobLength: 120 });
    wingGeom.computeBoundingBox();
    const box = wingGeom.boundingBox!;
    expect(box.max.z - box.min.z).toBeCloseTo(53.68, 3);
    wingGeom.dispose();
  });

  it("points 7, 8, 9: saved defaults derive pocket depth and pointer length, width/depth set size on create, pocket room moves standard depth", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "turningKnob")!;
    const special = shapeAssetSpecialDefaults("turningKnob");

    // Point 7: M12 gets M12 pocket depth (11.2, not M6's 5.6); pointer starts 36 long (not 48)
    const m12FromDefaults = makeShapeFromAsset(asset, undefined, { ...special, turningKnobHexSize: "M12" });
    expect(m12FromDefaults.turningKnobPocketDepth).toBeCloseTo(11.2, 2);

    const pointerFromDefaults = makeShapeFromAsset(asset, undefined, { ...special, turningKnobGrip: "pointer" });
    expect(pointerFromDefaults.turningKnobLength).toBeCloseTo(36, 2);

    // Point 8: width / depth on create (MCP)
    const star60 = makeShapeFromAsset(asset, undefined, { width: 60 });
    expect(star60.turningKnobDiameter).toBeCloseTo(60, 2);
    expect(star60.width).toBeCloseTo(60, 2);

    const starExplicitWins = makeShapeFromAsset(asset, undefined, { width: 60, turningKnobDiameter: 50 });
    expect(starExplicitWins.turningKnobDiameter).toBeCloseTo(50, 2);

    const wingSized = makeShapeFromAsset(asset, undefined, { turningKnobGrip: "wing", width: 64, depth: 28 });
    expect(wingSized.turningKnobLength).toBeCloseTo(64, 2);
    expect(wingSized.turningKnobHubDiameter).toBeCloseTo(28, 2);

    const wingExplicitWins = makeShapeFromAsset(asset, undefined, { turningKnobGrip: "wing", width: 64, turningKnobLength: 56, depth: 28, turningKnobHubDiameter: 26 });
    expect(wingExplicitWins.turningKnobLength).toBeCloseTo(56, 2);
    expect(wingExplicitWins.turningKnobHubDiameter).toBeCloseTo(26, 2);

    // Point 9: changing pocket room moves standard pocket depth along, keeps user-typed depth
    const standardM6 = makeShapeFromAsset(asset, undefined, { turningKnobHexSize: "M6", turningKnobPocketRoom: 0.4 });
    expect(standardM6.turningKnobPocketDepth).toBeCloseTo(5.6, 2);
    const roomIncreased = turningKnobResolvedPatch(standardM6, { turningKnobPocketRoom: 0.8 });
    expect(roomIncreased.turningKnobPocketDepth).toBeCloseTo(6.0, 2);

    const customDepthM6 = { ...standardM6, turningKnobPocketDepth: 7.5 };
    const roomChangedCustom = turningKnobResolvedPatch(customDepthM6, { turningKnobPocketRoom: 0.8 });
    expect(roomChangedCustom.turningKnobPocketDepth).toBeCloseTo(7.5, 2);
  });

  it("seeded random fuzz (300 knobs): valid non-crossing loops, closed manifold, outward flat caps, exact box, idempotent plan", () => {
    const rand = mulberry32(311602);
    const grips: TurningKnobGrip[] = ["star", "wing", "pointer", "fluted"];
    const centers: TurningKnobCenter[] = ["hex", "insert", "shaft", "round", "none"];
    const hexSizes = [...TURNING_KNOB_METRIC_HEX_SIZES, "custom" as const];
    const insertSizes = ["M2", "M3", "M4", "M5", "M6", "M8", "custom"];
    const boreForms = ["round", "d", "doubleD", "spline"] as const;
    const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];

    for (let i = 0; i < 300; i += 1) {
      const grip = grips[i % grips.length];
      const center = centers[Math.floor(i / grips.length) % centers.length];
      const fields: TurningKnobFields = {
        turningKnobGrip: grip,
        turningKnobCenter: center,
        turningKnobDiameter: 16 + rand() * 110,
        turningKnobLobes: 3 + Math.floor(rand() * 10),
        turningKnobNotchDepth: 0.5 + rand() * 16,
        turningKnobTipRadius: 0.5 + rand() * 14,
        turningKnobLength: 24 + rand() * 120,
        turningKnobHubDiameter: 8 + rand() * 50,
        turningKnobArmWidth: 3 + rand() * 25,
        turningKnobArmTipWidth: 2 + rand() * 18,
        turningKnobFlutes: 12 + Math.floor(rand() * 49),
        turningKnobFluteDepth: 0.2 + rand() * 4,
        turningKnobCollarHeight: rand() < 0.3 ? 0 : 0.5 + rand() * 12,
        turningKnobCollarDiameter: 6 + rand() * 60,
        turningKnobChamfer: rand() < 0.2 ? 0 : rand() * 6,
        height: 6 + rand() * 35,
        turningKnobHexSize: pick(hexSizes),
        turningKnobHexAcrossFlats: 5 + rand() * 25,
        turningKnobHexHoleDiameter: 2 + rand() * 14,
        turningKnobPocketDepth: 2 + rand() * 14,
        turningKnobPocketSide: rand() < 0.5 ? "grip" : "collar",
        turningKnobPocketRoom: rand() * 1.5,
        turningKnobInsertSize: pick(insertSizes),
        turningKnobInsertDiameter: 3 + rand() * 12,
        turningKnobInsertLength: 3 + rand() * 12,
        centerHoleSize: 3 + rand() * 14,
        boreForm: pick(boreForms),
        boreFlat: 2 + rand() * 10,
        boreTeeth: 6 + Math.floor(rand() * 20),
        boreClearance: rand() * 0.4,
        boreRotation: rand() * 360,
        turningKnobHoleDepth: rand() < 0.5 ? 0 : 2 + rand() * 15,
      };

      const plan = turningKnobPlan(fields);
      const outerPts = sampleAndVerifyLoop(turningKnobOutlineLoop(plan, 0));
      expect(polygonSelfIntersects(outerPts)).toBe(false);
      if (plan.chamfer > 1e-6) {
        const insetPts = sampleAndVerifyLoop(turningKnobOutlineLoop(plan, plan.chamfer));
        expect(polygonSelfIntersects(insetPts)).toBe(false);
      }

      const geom = createTurningKnobGeometry(fields);
      const check = checkClosedManifold(geom);
      expect(check.openEdges).toBe(0);
      expect(check.nonManifoldEdges).toBe(0);
      expect(check.flippedEdges).toBe(0);
      expect(check.signedVolume).toBeGreaterThan(0);
      const flatFlipped = checkFlatCapNormals(geom, plan.totalHeight);
      expect(flatFlipped, `i=${i} grip=${grip} center=${center} plan=${JSON.stringify({ d: plan.diameter, l: plan.length, h: plan.hubDiameter, c: plan.chamfer, ch: plan.collarHeight, cd: plan.collarDiameter, th: plan.totalHeight })}`).toBe(0);

      const boxW = check.box.max.x - check.box.min.x;
      const boxD = check.box.max.z - check.box.min.z;
      const boxH = check.box.max.y - check.box.min.y;
      expect(Math.abs(boxW - plan.width)).toBeLessThan(0.002);
      expect(Math.abs(boxD - plan.depth)).toBeLessThan(0.002);
      expect(Math.abs(boxH - plan.totalHeight)).toBeLessThan(0.001);
      geom.dispose();

      // Plan of the resolved fields equals the plan (idempotent)
      const resolvedShape = makeKnobShape(fields);
      const resolvedPatch = turningKnobResolvedPatch(resolvedShape, {});
      const replan = turningKnobPlan(turningKnobFieldsOf({ ...resolvedShape, ...resolvedPatch }));
      expect(replan.width).toBeCloseTo(plan.width, 3);
      expect(replan.depth).toBeCloseTo(plan.depth, 3);
      expect(replan.totalHeight).toBeCloseTo(plan.totalHeight, 3);
      expect(replan.collarDiameter).toBeCloseTo(plan.collarDiameter, 3);
      expect(replan.chamfer).toBeCloseTo(plan.chamfer, 3);
      expect(replan.gripNarrowestDiameter).toBeCloseTo(plan.gripNarrowestDiameter, 3);
    }
  }, 15_000);
});

describe("turning knob start values in the settings (Discussion #3116)", () => {
  const keysFor = (turningKnobGrip: TurningKnobGrip) =>
    specialFieldsForShape("turningKnob", shapeAssetDefaultDimensions("turningKnob"), { turningKnobGrip }).map((field) => field.key as string);

  it("offers each grip the measures it has", () => {
    for (const grip of ["wing", "pointer"] as const) {
      expect(keysFor(grip), grip).toEqual(expect.arrayContaining(["turningKnobLength", "turningKnobHubDiameter"]));
      expect(keysFor(grip), grip).not.toContain("turningKnobDiameter");
    }
    expect(keysFor("star")).toEqual(expect.arrayContaining(["turningKnobDiameter", "turningKnobLobes"]));
    expect(keysFor("fluted")).toEqual(expect.arrayContaining(["turningKnobDiameter", "turningKnobFlutes"]));
    expect(keysFor("fluted")).not.toContain("turningKnobLobes");
  });
});
