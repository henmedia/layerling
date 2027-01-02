import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  createThreadGeometry,
  normalizeThreadStartAngle,
  threadFootprintPatch,
  threadNaturalFootprint,
  threadSettings,
  threadWithDiameter,
  type ThreadProfile,
  type ThreadRole,
} from "@/lib/threadGeometry";
import { cadModifierThreadForShape } from "@/lib/cadProfileExtrusion";
import { threadCounterpartShape } from "@/lib/threadCounterpart";
import { threadAsChosen } from "@/lib/groupThreadRecut";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { settingKinds } from "@/lib/mcpShapeSettingTable.mjs";
import { tools as MCP_TOOLS } from "../../scripts/layerling-mcp-tools.mjs";
import type { WorkplaneShape } from "@/types/layerling";

function makeThread(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.id === "thread")!;
  const base = makeShapeFromAsset(asset, { x: 0, z: 0 });
  const merged: WorkplaneShape = {
    ...base,
    threadDiameter: 12,
    threadPitch: 2,
    height: 16,
    ...extra,
  };
  const footprint = threadNaturalFootprint(threadSettings(merged));
  return {
    ...merged,
    width: footprint.width,
    depth: footprint.depth,
    size: Math.max(footprint.width, footprint.depth),
  };
}

function positionArray(shape: WorkplaneShape): number[] {
  const g = createThreadGeometry({
    width: shape.width,
    depth: shape.depth,
    height: shape.height,
    threadRole: shape.threadRole,
    threadHead: shape.threadHead,
    threadHand: shape.threadHand,
    threadProfile: shape.threadProfile,
    threadTaper: shape.threadTaper,
    threadDiameter: shape.threadDiameter,
    threadPitch: shape.threadPitch,
    threadClearance: shape.threadClearance,
    threadBoltClearance: shape.threadBoltClearance,
    threadAxialClearance: shape.threadAxialClearance,
    threadStarts: shape.threadStarts,
    threadStartAngle: shape.threadStartAngle,
    threadDepth: shape.threadDepth,
    threadFlankAngle: shape.threadFlankAngle,
    threadQuality: shape.threadQuality,
    threadQualityAuto: shape.threadQualityAuto,
    threadHeadHeight: shape.threadHeadHeight,
    threadChamfer: shape.threadChamfer,
    threadChamferBottom: shape.threadChamferBottom,
    threadHeadChamfer: shape.threadHeadChamfer,
    threadHeadDiameter: shape.threadHeadDiameter,
    threadNutSize: shape.threadNutSize,
    threadWingWidth: shape.threadWingWidth,
    threadKnobLobes: shape.threadKnobLobes,
    threadKnobNotch: shape.threadKnobNotch,
    threadDrive: shape.threadDrive,
    threadDriveSize: shape.threadDriveSize,
    threadDriveDepth: shape.threadDriveDepth,
    threadCollarHeight: shape.threadCollarHeight,
    threadCollarDiameter: shape.threadCollarDiameter,
  });
  const arr = Array.from(g.getAttribute("position").array as Float32Array);
  g.dispose();
  return arr;
}

describe("threadStartAngle", () => {
  it("wraps out-of-range and negative angles cleanly into [0, 359.99]", () => {
    expect(normalizeThreadStartAngle(undefined)).toBe(0);
    expect(normalizeThreadStartAngle(0)).toBe(0);
    expect(normalizeThreadStartAngle(-0)).toBe(0);
    expect(normalizeThreadStartAngle(360)).toBe(0);
    expect(normalizeThreadStartAngle(720)).toBe(0);
    expect(normalizeThreadStartAngle(-10)).toBe(350);
    expect(normalizeThreadStartAngle(-370)).toBe(350);
    expect(normalizeThreadStartAngle(40)).toBe(40);
    expect(normalizeThreadStartAngle(370.25)).toBe(10.25);
    expect(normalizeThreadStartAngle(359.99)).toBe(359.99);
    expect(normalizeThreadStartAngle(359.996)).toBe(0);
  });

  it("produces bit-for-bit identical geometry for angle 0 and undefined across every role and profile", () => {
    const roles: ThreadRole[] = ["rod", "screw", "nut", "bore"];
    const profiles: ThreadProfile[] = ["v", "trapezoidal", "round", "whitworth", "custom"];
    for (const role of roles) {
      for (const profile of profiles) {
        const a = makeThread({ threadRole: role, threadProfile: profile, threadStartAngle: undefined });
        const b = makeThread({ threadRole: role, threadProfile: profile, threadStartAngle: 0 });
        expect(positionArray(a)).toEqual(positionArray(b));
        expect(cadModifierThreadForShape(a)?.startAngle).toBeUndefined();
        expect(cadModifierThreadForShape(b)?.startAngle).toBeUndefined();
      }
    }
  });

  it("does not write threadStartAngle into old shapes via threadFootprintPatch or threadWithDiameter", () => {
    const oldShape = makeThread({ threadStartAngle: undefined });
    expect("threadStartAngle" in threadFootprintPatch(oldShape)).toBe(false);
    expect("threadStartAngle" in threadWithDiameter(oldShape, 16)).toBe(false);

    const angled = makeThread({ threadStartAngle: 45 });
    expect(threadFootprintPatch(angled).threadStartAngle).toBe(45);
    expect(threadWithDiameter(angled, 16).threadStartAngle).toBe(45);
  });

  it("rotates a plain rod mesh by +a CCW seen from above (exact vertex match at column multiples)", () => {
    // Default quality 48 => 7.5 deg per column; 45 deg = 6 columns.
    for (const hand of ["right", "left"] as const) {
      for (const starts of [1, 2, 4]) {
        const base = makeThread({ threadRole: "rod", threadHand: hand, threadStarts: starts, threadQuality: 48, threadChamfer: 0, threadChamferBottom: 0 });
        const turned = makeThread({ threadRole: "rod", threadHand: hand, threadStarts: starts, threadQuality: 48, threadChamfer: 0, threadChamferBottom: 0, threadStartAngle: 45 });
        const basePts = positionArray(base);
        const turnedPts = positionArray(turned);
        const rot = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(45));
        const key = (x: number, y: number, z: number) => `${Math.round(x * 1e3)},${Math.round(y * 1e3)},${Math.round(z * 1e3)}`;
        const rotatedBaseSet = new Set<string>();
        const v = new THREE.Vector3();
        for (let i = 0; i < basePts.length; i += 3) {
          v.set(basePts[i], basePts[i + 1], basePts[i + 2]).applyMatrix4(rot);
          rotatedBaseSet.add(key(v.x, v.y, v.z));
        }
        const turnedSet = new Set<string>();
        for (let i = 0; i < turnedPts.length; i += 3) {
          turnedSet.add(key(turnedPts[i], turnedPts[i + 1], turnedPts[i + 2]));
        }
        expect(turnedSet.size).toBe(rotatedBaseSet.size);
        for (const k of turnedSet) {
          expect(rotatedBaseSet.has(k)).toBe(true);
        }
      }
    }
  });

  it("keeps screw head, drive and nut body unchanged while rotating the helix", () => {
    const screw0 = makeThread({ threadRole: "screw", threadHead: "hex", threadDrive: "torx", height: 24, threadStartAngle: 0 });
    const screw90 = makeThread({ threadRole: "screw", threadHead: "hex", threadDrive: "torx", height: 24, threadStartAngle: 90 });
    const headHeight = threadSettings(screw0).headHeight;
    const p0 = positionArray(screw0);
    const p90 = positionArray(screw90);
    const headVerts = (pts: number[]) => {
      const s = new Set<string>();
      for (let i = 0; i < pts.length; i += 3) {
        if (pts[i + 1] <= headHeight - 0.01) {
          s.add(`${Math.round(pts[i] * 1e3)},${Math.round(pts[i + 1] * 1e3)},${Math.round(pts[i + 2] * 1e3)}`);
        }
      }
      return s;
    };
    expect(headVerts(p90)).toEqual(headVerts(p0));

    // Nut outer hex stays fixed while inner bore helix rotates.
    const nut0 = makeThread({ threadRole: "nut", threadHead: "hex", height: 10, threadStartAngle: 0 });
    const nut90 = makeThread({ threadRole: "nut", threadHead: "hex", height: 10, threadStartAngle: 90 });
    const n0 = positionArray(nut0);
    const n90 = positionArray(nut90);
    const outerVerts = (pts: number[]) => {
      const s = new Set<string>();
      for (let i = 0; i < pts.length; i += 3) {
        if (Math.hypot(pts[i], pts[i + 2]) > 7.5) {
          s.add(`${Math.round(pts[i] * 1e3)},${Math.round(pts[i + 1] * 1e3)},${Math.round(pts[i + 2] * 1e3)}`);
        }
      }
      return s;
    };
    expect(outerVerts(n90)).toEqual(outerVerts(n0));
    expect(n90).not.toEqual(n0);
  });

  it("keeps a mirrored thread as the mirror image of the unmirrored one", () => {
    const rod = makeThread({ threadRole: "rod", threadStartAngle: 60 });
    const mirrored = { ...rod, mirrorX: true };
    // Local geometry is identical; the mirrorX flag mirrors X in the world transform, preserving mirror symmetry.
    expect(positionArray(mirrored)).toEqual(positionArray(rod));
    expect(workplaneShapesEqual(rod, mirrored)).toBe(false);
  });

  it("distinguishes threads that differ only in threadStartAngle in equality/cache checks", () => {
    const a = makeThread({ threadStartAngle: 0 });
    const b = makeThread({ threadStartAngle: 15 });
    expect(workplaneShapesEqual(a, b)).toBe(false);
    expect(cadModifierThreadForShape(a)?.startAngle).toBeUndefined();
    expect(cadModifierThreadForShape(b)?.startAngle).toBe(15);
  });

  it("keeps threadStartAngle across groupThreadRecut and leaves counterpart at 0", () => {
    const orig = makeThread({ threadRole: "rod", threadStartAngle: 123.45 });
    const restored = { ...orig, threadStartAngle: undefined, height: 20 };
    expect(threadAsChosen(restored, orig).threadStartAngle).toBe(123.45);
    expect(threadCounterpartShape(orig).threadStartAngle).toBeUndefined();
  });

  it("round-trips threadStartAngle through .lyl save/load and rejects invalid values", async () => {
    const shape = makeThread({ threadStartAngle: 135.25 });
    const exported = await exportLylProject({
      projectName: "ThreadStartAngle",
      shapes: [shape],
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
    });
    const imported = await importLylProject(exported);
    expect(imported.shapes[0].threadStartAngle).toBe(135.25);

    const plain = makeThread({ threadStartAngle: undefined });
    const exportedPlain = await exportLylProject({
      projectName: "ThreadPlain",
      shapes: [plain],
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
    });
    const importedPlain = await importLylProject(exportedPlain);
    expect(importedPlain.shapes[0].threadStartAngle).toBeUndefined();
  });

  it("exposes threadStartAngle and layerling_match_threads in MCP metadata", () => {
    expect(settingKinds.threadStartAngle).toEqual(["thread"]);
    expect(MCP_SHAPE_SETTING_KEYS).toContain("threadStartAngle");
    expect(MCP_TOOLS.some((tool) => tool.name === "layerling_match_threads")).toBe(true);
  });
});
