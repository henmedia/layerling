// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { defaultCutOutHost } from "@/lib/cutOutHost";
import {
  buildGroupedShapeFromSelection,
  buildIntersectionShapeFromSelection,
  cutterReachesBody,
  exportSolidVolume,
  shapeToManifoldSolid,
} from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { cloneWorkplaneShapeTreeWithFreshIds, withHoleMode } from "@/lib/workplaneShapes";

/**
 * Cut out with three or more solids (Discussion #3098): a cabin log lying across two others gets
 * both notches in one step, as one group holding the host and one hole per part, leaving both parts
 * unchanged.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<Awaited<ReturnType<typeof manifoldModule>>> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((rt) => {
    rt.setup();
    rememberManifoldRuntime(rt);
    return rt;
  });
  runtime = await kernel.runtime;
});

function logCylinder(
  id: string,
  { x = 0, z = 0, elevation = 0, diameter = 20, length = 100, rotationX = 0, rotationZ = 0 } = {},
): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "cylinder",
    color: "#b87333",
    x,
    z,
    elevation,
    size: diameter,
    width: diameter,
    depth: diameter,
    height: length,
    rotation: 0,
    rotationX,
    rotationZ,
  } as WorkplaneShape;
}

describe("Cut out with three solids (cabin log across two others)", () => {
  const makeLogs = () => {
    // Two parallel bottom logs along Z (rotated 90° around X), separated along X.
    // With height=100, elevation=0 -> centerY=50, so after rotationX=90 they span Y in [40, 60].
    const leftLog = logCylinder("leftLog", { x: -25, z: 0, elevation: 0, diameter: 20, length: 100, rotationX: 90 });
    const rightLog = logCylinder("rightLog", { x: 25, z: 0, elevation: 0, diameter: 20, length: 100, rotationX: 90 });
    // Top log along X (rotated 90° around Z), elevated by +10 so its centerY=60 -> Y in [50, 70],
    // overlapping the upper half of both bottom logs.
    const topLog = logCylinder("topLog", { x: 0, z: 0, elevation: 10, diameter: 20, length: 100, rotationZ: 90 });
    return { leftLog, rightLog, topLog };
  };

  it("cuts both notches in one step with exact volume, clean manifold, and parts unchanged", async () => {
    const { leftLog, rightLog, topLog } = makeLogs();
    const leftSnapshot = JSON.stringify(leftLog);
    const rightSnapshot = JSON.stringify(rightLog);

    expect(defaultCutOutHost([leftLog, rightLog, topLog])?.id).toBe("topLog");

    const holes = [leftLog, rightLog].map((part) => withHoleMode(cloneWorkplaneShapeTreeWithFreshIds(part, "cutout"), true));
    for (const hole of holes) {
      expect(cutterReachesBody(topLog, hole)).toBe(true);
    }

    const result = await buildGroupedShapeFromSelection([topLog, ...holes], 1_000_000);
    expect(result.group).toBeTruthy();
    expect(result.openGapEdges ?? 0).toBe(0);

    const notched = result.group!;
    // One group holding the host plus one hole per part (so ungrouping gives each notch on its own).
    expect(notched.groupedShapes).toHaveLength(3);
    expect(notched.groupedShapes!.filter((child) => child.hole)).toHaveLength(2);

    // Volume equals host minus both overlaps (the two bottom logs do not overlap each other).
    const hostVol = (await exportSolidVolume([topLog])).volumeMm3;
    const overlapLeft = await buildIntersectionShapeFromSelection(
      [cloneWorkplaneShapeTreeWithFreshIds(topLog, "ov1"), cloneWorkplaneShapeTreeWithFreshIds(leftLog, "ov1")],
      1_000_000,
    );
    const overlapRight = await buildIntersectionShapeFromSelection(
      [cloneWorkplaneShapeTreeWithFreshIds(topLog, "ov2"), cloneWorkplaneShapeTreeWithFreshIds(rightLog, "ov2")],
      1_000_000,
    );
    expect(overlapLeft.empty).toBe(false);
    expect(overlapRight.empty).toBe(false);

    const leftOverlapVol = (await exportSolidVolume([overlapLeft.group!])).volumeMm3;
    const rightOverlapVol = (await exportSolidVolume([overlapRight.group!])).volumeMm3;
    const notchedVol = (await exportSolidVolume([notched])).volumeMm3;

    expect(leftOverlapVol).toBeGreaterThan(1000);
    expect(rightOverlapVol).toBeGreaterThan(1000);
    expect(Math.abs(notchedVol - (hostVol - leftOverlapVol - rightOverlapVol))).toBeLessThan(hostVol * 1e-4);

    // Clean manifold check.
    const solid = shapeToManifoldSolid(runtime, notched, []);
    expect(solid).not.toBeNull();
    expect(solid!.status()).toBe("NoError");
    expect(solid!.volume()).toBeGreaterThan(0);
    solid!.delete();

    // Both parts stayed unchanged.
    expect(JSON.stringify(leftLog)).toBe(leftSnapshot);
    expect(JSON.stringify(rightLog)).toBe(rightSnapshot);
  });

  it("cuts both notches with 0.2 mm clearance leaving 0.2 mm room around each part", async () => {
    const { leftLog, rightLog, topLog } = makeLogs();
    const clearance = 0.2;
    const growCylinder = (part: WorkplaneShape): WorkplaneShape => ({
      ...cloneWorkplaneShapeTreeWithFreshIds(part, "cutout"),
      width: (part.width ?? part.size) + 2 * clearance,
      depth: (part.depth ?? part.size) + 2 * clearance,
      size: part.size + 2 * clearance,
      height: part.height + 2 * clearance,
      elevation: (part.elevation ?? 0) - clearance,
    });

    const grownParts = [leftLog, rightLog].map(growCylinder);
    const holes = grownParts.map((part) => withHoleMode(part, true));
    const result = await buildGroupedShapeFromSelection([topLog, ...holes], 1_000_000);
    expect(result.group).toBeTruthy();
    expect(result.openGapEdges ?? 0).toBe(0);

    const notched = result.group!;
    expect(notched.groupedShapes).toHaveLength(3);

    // Volume matches host minus both grown overlaps.
    const hostVol = (await exportSolidVolume([topLog])).volumeMm3;
    const ov1 = await buildIntersectionShapeFromSelection(
      [cloneWorkplaneShapeTreeWithFreshIds(topLog, "ovc1"), cloneWorkplaneShapeTreeWithFreshIds(grownParts[0], "ovc1")],
      1_000_000,
    );
    const ov2 = await buildIntersectionShapeFromSelection(
      [cloneWorkplaneShapeTreeWithFreshIds(topLog, "ovc2"), cloneWorkplaneShapeTreeWithFreshIds(grownParts[1], "ovc2")],
      1_000_000,
    );
    const expectedVol = hostVol - (await exportSolidVolume([ov1.group!])).volumeMm3 - (await exportSolidVolume([ov2.group!])).volumeMm3;
    const notchedVol = (await exportSolidVolume([notched])).volumeMm3;
    expect(Math.abs(notchedVol - expectedVol)).toBeLessThan(hostVol * 1e-4);

    // Clean manifold and ~0.2 mm clearance gap to both original parts.
    const notchedSolid = shapeToManifoldSolid(runtime, notched, [])!;
    const leftSolid = shapeToManifoldSolid(runtime, leftLog, [])!;
    const rightSolid = shapeToManifoldSolid(runtime, rightLog, [])!;
    expect(notchedSolid.status()).toBe("NoError");
    const gapLeft = leftSolid.minGap(notchedSolid, 2);
    const gapRight = rightSolid.minGap(notchedSolid, 2);
    expect(gapLeft).toBeGreaterThan(clearance - 0.02);
    expect(gapLeft).toBeLessThan(clearance + 0.02);
    expect(gapRight).toBeGreaterThan(clearance - 0.02);
    expect(gapRight).toBeLessThan(clearance + 0.02);
    [notchedSolid, leftSolid, rightSolid].forEach((s) => s.delete());
  });
});
