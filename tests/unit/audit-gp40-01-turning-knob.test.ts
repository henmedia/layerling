import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  createTurningKnobGeometry,
  turningKnobFieldsOf,
  turningKnobMcpUpdatePatch,
  turningKnobOutlineLoop,
  turningKnobPlan,
  TURNING_KNOB_COLLAR_LEDGE,
  TURNING_KNOB_MAX_POCKET_DEPTH,
  TURNING_KNOB_MIN_WALL,
  validateTurningKnobMcpParams,
  type TurningKnobFields,
  type TurningKnobGrip,
} from "@/lib/turningKnob";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { withOwnSizeScaled } from "@/lib/alignSize";
import { keptProportionsPatch } from "@/lib/scaleByPercent";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import {
  patchWithUniformHeightScale,
  resizeShapeFromFrameHandle,
  scaleSelectionItems,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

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
  const directed = new Map<number, number>();
  const undirected = new Map<number, number>();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  let signedVolume = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), cross = new THREE.Vector3();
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
  let openEdges = 0, nonManifoldEdges = 0, flippedEdges = 0;
  for (const [, count] of undirected) {
    if (count === 1) openEdges += 1;
    else if (count !== 2) nonManifoldEdges += 1;
  }
  for (const [key, count] of directed) {
    const v = key % nextId;
    const u = (key - v) / nextId;
    if (count !== 1 || directed.get(v * nextId + u) !== 1) flippedEdges += 1;
  }
  return { openEdges, nonManifoldEdges, flippedEdges, signedVolume };
}

describe("audit gp40-01: turningKnob geometry limits", () => {
  it("caps fluted chamfer inside the ridge neck when deep flutes sweep past 180 degrees", () => {
    const cases: TurningKnobFields[] = [
      {
        turningKnobGrip: "fluted",
        turningKnobDiameter: 300,
        turningKnobFlutes: 14,
        turningKnobFluteDepth: 34,
        turningKnobCollarHeight: 20,
        turningKnobChamfer: 40,
        height: 110,
        turningKnobCenter: "shaft",
        centerHoleSize: 100,
        boreForm: "doubleD",
        boreFlat: 86,
        turningKnobHoleDepth: 108,
      },
      {
        turningKnobGrip: "fluted",
        turningKnobDiameter: 97.8,
        turningKnobFlutes: 12,
        turningKnobFluteDepth: 35,
        turningKnobCollarHeight: 0.1,
        turningKnobChamfer: 33,
        height: 138,
        turningKnobCenter: "insert",
        turningKnobInsertSize: "1/4-20",
      },
    ];
    for (const fields of cases) {
      const plan = turningKnobPlan(fields);
      expect(plan.chamfer).toBeGreaterThan(0);
      expect(turningKnobOutlineLoop(plan, plan.chamfer).segments.length).toBeGreaterThan(0);
      const geom = createTurningKnobGeometry(fields);
      const check = checkClosedManifold(geom);
      geom.dispose();
      expect(check.openEdges).toBe(0);
      expect(check.nonManifoldEdges).toBe(0);
      expect(check.flippedEdges).toBe(0);
      expect(check.signedVolume).toBeGreaterThan(0);
    }
  });

  it("never crashes when large centre + collar + huge chamfer push star root past max diameter", () => {
    for (const lobes of [3, 6, 12]) {
      const fields: TurningKnobFields = {
        turningKnobGrip: "star",
        turningKnobLobes: lobes,
        turningKnobCenter: "hex",
        turningKnobHexSize: "custom",
        turningKnobHexAcrossFlats: 100,
        turningKnobPocketRoom: 1.5,
        turningKnobCollarHeight: 3,
        turningKnobChamfer: 90,
        height: 200,
      };
      const plan = turningKnobPlan(fields);
      expect(plan.star).not.toBeNull();
      expect(plan.limits.minDiameter).toBeLessThanOrEqual(plan.limits.maxDiameter);
      expect(plan.collarDiameter).toBeGreaterThanOrEqual(plan.centerMaxDiameter + 2 * TURNING_KNOB_MIN_WALL - 1e-3);
      expect(plan.collarDiameter + 2 * (plan.gripTopChamfer + TURNING_KNOB_COLLAR_LEDGE)).toBeLessThanOrEqual(plan.gripNarrowestDiameter + 1e-3);
      const geom = createTurningKnobGeometry(fields);
      const check = checkClosedManifold(geom);
      geom.dispose();
      expect(check.openEdges).toBe(0);
      expect(check.nonManifoldEdges).toBe(0);
      expect(check.flippedEdges).toBe(0);
      expect(check.signedVolume).toBeGreaterThan(0);
    }
  });
});

function makeKnob(fields: TurningKnobFields = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((a) => a.kind === "turningKnob")!;
  return makeShapeFromAsset(asset, undefined, fields as Record<string, unknown>);
}

describe("audit gp40-01: turningKnob proportional resize, align and canonical box", () => {
  const grips: TurningKnobGrip[] = ["star", "wing", "pointer", "fluted"];

  it("scales height once (not twice) on Shift+corner drag, Alt+Shift+corner drag, multi-select Shift drag, and typed proportional scale", () => {
    for (const grip of grips) {
      const knob = makeKnob({ turningKnobGrip: grip, turningKnobCenter: "hex", turningKnobHexSize: "M6", height: 15, turningKnobCollarHeight: 3 });
      const frame = selectionFrameForShapes([knob], [knob.id])!;
      const anchor = new THREE.Vector3(-frame.width / 2, 0, -frame.depth / 2);
      const startPt = new THREE.Vector3(frame.width / 2, 0, frame.depth / 2);
      const endPt = anchor.clone().add(startPt.clone().sub(anchor).multiplyScalar(1.5));
      const drag: TransformDragState = {
        id: knob.id,
        ids: [knob.id],
        kind: "scale",
        handleKey: "corner-px-pz",
        rotationAxis: "y",
        pointerId: 1,
        startShape: knob,
        items: [{
          id: knob.id,
          startShape: knob,
          startCenter: frame.center.clone(),
          startFrameCenter: frame.center.clone(),
          startBounds: {
            min: new THREE.Vector3(-frame.width / 2, 0, -frame.depth / 2),
            max: new THREE.Vector3(frame.width / 2, frame.height, frame.depth / 2),
          },
        }],
        selectionFrame: frame,
        startScreenAngle: 0,
        startClientX: 0,
        startClientY: 0,
        scalePlaneY: 0,
        scaleSigns: { x: 1, z: 1 },
        scaleAnchorPoint: anchor,
        scaleStartPoint: startPt,
      };

      // 1. Single Shift+corner drag (1.5x): height must be 22.5, not 33.75; bottom stays at 0.
      const shiftCorner = resizeShapeFromFrameHandle(drag, endPt, "corner-px-pz", true, false, 0, 500)!;
      expect(shiftCorner.height).toBeCloseTo(22.5, 2);
      expect(shiftCorner.turningKnobCollarHeight).toBeCloseTo(4.5, 2);
      expect(shiftCorner.elevation ?? 0).toBeCloseTo(0, 2);

      // 2. Single Alt+Shift+corner drag (centred 1.5x): height 22.5, centre stays at y = 7.5.
      const altShiftCorner = resizeShapeFromFrameHandle(drag, startPt.clone().multiplyScalar(1.5), "corner-px-pz", true, true, 0, 500)!;
      expect(altShiftCorner.height).toBeCloseTo(22.5, 2);
      expect((altShiftCorner.elevation ?? 0) + altShiftCorner.height! / 2).toBeCloseTo(7.5, 2);

      // 3. Multi-select Shift+corner drag (two knobs, 1.5x): both scale height once to 22.5.
      const second = { ...knob, id: `${knob.id}-2`, x: 80 };
      const multiFrame = selectionFrameForShapes([knob, second], [knob.id, second.id])!;
      const multiItems = [knob, second].map((s) => {
        const sf = selectionFrameForShapes([s], [s.id])!;
        return {
          id: s.id,
          startShape: s,
          startCenter: sf.center.clone(),
          startFrameCenter: sf.center.clone(),
          startBounds: {
            min: new THREE.Vector3(s.x - sf.width / 2, 0, s.z - sf.depth / 2),
            max: new THREE.Vector3(s.x + sf.width / 2, sf.height, s.z + sf.depth / 2),
          },
        };
      });
      const multiPatches = scaleSelectionItems(
        multiFrame,
        multiItems,
        { size: multiFrame.width * 1.5, scale: 1.5 },
        { size: multiFrame.depth * 1.5, scale: 1.5 },
        1.5,
        multiFrame.center.clone(),
        0,
        0,
        500,
      );
      expect(multiPatches[0].patch.height).toBeCloseTo(22.5, 2);
      expect(multiPatches[1].patch.height).toBeCloseTo(22.5, 2);

      // 4. Typed dimension with Keep proportions (factor 1.5 via keptProportionsPatch + patchWithUniformHeightScale).
      const typedFollowers = keptProportionsPatch(knob, 1.5);
      const typedPatch = patchWithUniformHeightScale(knob, { ...typedFollowers, width: knob.width * 1.5 }, 1.5, 0, 0);
      expect(typedPatch.height).toBeCloseTo(22.5, 2);
      expect(typedPatch.elevation ?? 0).toBeCloseTo(0, 2);
    }
  });

  it("keeps turningKnob box aligned with its clamped plan on alignSize shrink and canonicalizeShape", () => {
    for (const grip of grips) {
      const knob = makeKnob({ turningKnobGrip: grip, turningKnobCenter: "hex", turningKnobHexSize: "M6" });
      const shrunk = withOwnSizeScaled(knob, "width", 0.1);
      const shrunkPlan = turningKnobPlan(turningKnobFieldsOf(shrunk));
      expect(shrunk.width).toBeCloseTo(shrunkPlan.width, 3);
      expect(shrunk.depth).toBeCloseTo(shrunkPlan.depth, 3);
      expect(shrunk.height).toBeCloseTo(shrunkPlan.totalHeight, 3);
    }

    const mismatched: WorkplaneShape = {
      ...makeKnob({ turningKnobGrip: "star", turningKnobDiameter: 40 }),
      width: 10,
      depth: 10,
      height: 2,
      turningKnobDiameter: 5,
    };
    const canonical = canonicalizeShape(mismatched);
    const plan = turningKnobPlan(turningKnobFieldsOf(canonical));
    expect(canonical.width).toBeCloseTo(plan.width, 4);
    expect(canonical.depth).toBeCloseTo(plan.depth, 4);
    expect(canonical.height).toBeCloseTo(plan.totalHeight, 4);
  });
});

describe("audit gp40-01: turningKnob MCP sizing, enum validation, limits and summary", () => {
  it("maps box width/depth in MCP updates to diameter or length/hub and lets explicit knob dimensions win", () => {
    const star = makeKnob({ turningKnobGrip: "star", turningKnobDiameter: 40 });
    const starWider = turningKnobMcpUpdatePatch(star, { width: 60 }, { width: 60 });
    expect(starWider.turningKnobDiameter).toBeCloseTo(60, 2);
    expect(starWider.width).toBeCloseTo(60, 2);

    const starExplicit = turningKnobMcpUpdatePatch(star, { width: 60, turningKnobDiameter: 50 }, { width: 60, turningKnobDiameter: 50 });
    expect(starExplicit.turningKnobDiameter).toBeCloseTo(50, 2);

    const wing = makeKnob({ turningKnobGrip: "wing", turningKnobLength: 48, turningKnobHubDiameter: 24 });
    const wingSized = turningKnobMcpUpdatePatch(wing, { width: 64, depth: 28 }, { width: 64, depth: 28 });
    expect(wingSized.turningKnobLength).toBeCloseTo(64, 2);
    expect(wingSized.turningKnobHubDiameter).toBeCloseTo(28, 2);
    expect(wingSized.width).toBeCloseTo(64, 2);
    expect(wingSized.depth).toBeCloseTo(28, 2);

    const switchAndSize = turningKnobMcpUpdatePatch(
      star,
      { turningKnobGrip: "wing", width: 64, depth: 28 },
      { turningKnobGrip: "wing", width: 64, depth: 28 },
    );
    expect(switchAndSize.turningKnobGrip).toBe("wing");
    expect(switchAndSize.turningKnobLength).toBeCloseTo(64, 2);
    expect(switchAndSize.turningKnobHubDiameter).toBeCloseTo(28, 2);
  });

  it("refuses unknown enum names in MCP turningKnob params instead of silently coercing", () => {
    expect(() => validateTurningKnobMcpParams({ turningKnobGrip: "oval" })).toThrow(/turningKnobGrip/);
    expect(() => validateTurningKnobMcpParams({ turningKnobCenter: "thread" })).toThrow(/turningKnobCenter/);
    expect(() => validateTurningKnobMcpParams({ turningKnobHexSize: "M99" })).toThrow(/turningKnobHexSize/);
    expect(() => validateTurningKnobMcpParams({ turningKnobPocketSide: "top" })).toThrow(/turningKnobPocketSide/);
    expect(() => validateTurningKnobMcpParams({ turningKnobInsertSize: "M99" })).toThrow(/turningKnobInsertSize/);
    expect(() => validateTurningKnobMcpParams({
      turningKnobGrip: "fluted",
      turningKnobCenter: "hex",
      turningKnobHexSize: "M8",
      turningKnobPocketSide: "collar",
      turningKnobInsertSize: "M4",
    })).not.toThrow();
  });

  it("aligns workplaneSettings chamfer/fluteDepth caps with turningKnobPlan and reports active-only resolved settings in mcpShapeSummary", () => {
    const custom = normalizeShapeCustomizations({
      turningKnob: { turningKnobFluteDepth: 30, turningKnobChamfer: 35, turningKnobPocketDepth: TURNING_KNOB_MAX_POCKET_DEPTH },
    }).turningKnob!;
    expect(custom.turningKnobFluteDepth).toBe(30);
    expect(custom.turningKnobChamfer).toBe(35);

    const starHex = makeKnob({ turningKnobGrip: "star", turningKnobCenter: "hex", turningKnobHexSize: "M6" });
    const summary = mcpShapeSummary(starHex);
    expect(summary.settings).toBeDefined();
    expect(summary.settings!.turningKnobGrip).toBe("star");
    expect(summary.settings!.turningKnobDiameter).toBe(40);
    expect(summary.settings!.turningKnobHexSize).toBe("M6");
    // Inactive grip and centre keys are omitted from read_scene.
    expect(summary.settings!.turningKnobLength).toBeUndefined();
    expect(summary.settings!.turningKnobFlutes).toBeUndefined();
    expect(summary.settings!.turningKnobInsertSize).toBeUndefined();
    expect(summary.settings!.centerHoleSize).toBeUndefined();

    // Round-tripping summary.settings through makeShapeFromAsset reproduces the exact same plan.
    const rebuilt = makeKnob({ ...(summary.settings as TurningKnobFields), height: starHex.height });
    expect(turningKnobPlan(turningKnobFieldsOf(rebuilt))).toEqual(turningKnobPlan(turningKnobFieldsOf(starHex)));
  });
});
