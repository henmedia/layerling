import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { readMcpDrillJig } from "@/lib/drillJigMcp";
import { readMcpSpots } from "@/lib/spotPatternMcp";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-21: mcpFaceSpot keeps point with targetFace in drilling_jig", () => {
  const target = { id: "b1", name: "Box", hidden: false, hole: false, x: 0, z: 0, elevation: 0, height: 20 };

  it("uses caller point with targetFace normal and skips recentering, while still refusing normal without point", async () => {
    let seenPoint: THREE.Vector3 | null = null;
    let seenNormal: THREE.Vector3 | null = null;
    let recentered = false;
    const scope = {
      THREE,
      LAY_FLAT_SIDES: { top: [0, 1, 0], front: [0, 0, 1] },
      mcpTargetShape: () => target,
      bodyLocked: () => false,
      isNonSolidShape: () => false,
      readMcpSpots,
      readMcpDrillJig,
      mcpFaceSide: (value: unknown, fallback: string) => (typeof value === "string" ? value : fallback),
      quaternionForShape: () => new THREE.Quaternion(),
      nearestFaceNormal: (_shape: unknown, dir: THREE.Vector3) => dir.clone(),
      madeToKeep: <T,>(fn: () => T) => fn(),
      meshForShape: () => ({}),
      meshReachAlong: () => 20,
      projectInfoRef: { current: { projectId: "p1" } },
      historyJumpRef: { current: 0 },
      geometryAbortRef: { current: null },
      faceReadPositionsOffThread: async () => new Float32Array(0),
      readHolePatternFace: (_tris: unknown, point: THREE.Vector3, normal: THREE.Vector3) => {
        seenPoint = point;
        seenNormal = normal;
        return { ok: true, face: { kind: "flat" } };
      },
      threadInsertSurfaceCenter: () => {
        recentered = true;
        return null;
      },
      holesInFace: () => {
        throw new Error("reached holesInFace");
      },
      holeSizesInFace: () => [],
    };

    await expect(runMcpAction("drilling_jig", { targetId: "b1", targetFace: "front", point: [4, 12, 10] }, scope, ["mcpFaceSpot"]))
      .rejects.toThrow("reached holesInFace");
    expect(seenPoint!.toArray()).toEqual([4, 12, 10]);
    expect(seenNormal!.toArray()).toEqual([0, 0, 1]);
    expect(recentered).toBe(false);

    await expect(runMcpAction("drilling_jig", { targetId: "b1", normal: [0, 0, 1] }, scope, ["mcpFaceSpot", "mcpNormalMeansFace"]))
      .rejects.toThrow("drilling_jig needs point together with normal");
  });
});
