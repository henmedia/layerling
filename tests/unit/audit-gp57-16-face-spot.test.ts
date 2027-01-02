import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { readMcpDrillJig } from "@/lib/drillJigMcp";
import { readMcpSpots } from "@/lib/spotPatternMcp";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-16: perforate_face, thread_insert, magnet_pocket and drilling_jig refuse partial point/normal", () => {
  const target = { id: "b1", name: "Box", hidden: false, hole: false, x: 0, z: 0, elevation: 0, height: 20 };

  function makeScope(onTargetFace: () => void) {
    return {
      THREE,
      LAY_FLAT_SIDES: {},
      mcpTargetShape: () => target,
      bodyLocked: () => false,
      isNonSolidShape: () => false,
      readMcpSpots,
      readMcpDrillJig,
      mcpFaceSide: () => {
        onTargetFace();
        throw new Error("reached targetFace");
      },
    };
  }

  it.each(["perforate_face", "thread_insert", "magnet_pocket", "drilling_jig"] as const)(
    "%s refuses point without normal and normal without point",
    async (action) => {
      let fellBack = false;
      const scope = makeScope(() => { fellBack = true; });
      const extra = action === "drilling_jig" ? ["mcpFaceSpot"] : [];
      await expect(runMcpAction(action, { targetId: "b1", point: [0, 20, 0] }, scope, extra))
        .rejects.toThrow(`${action} needs both point and normal together`);
      await expect(runMcpAction(action, { targetId: "b1", normal: [0, 1, 0] }, scope, extra))
        .rejects.toThrow(`${action} needs both point and normal together`);
      expect(fellBack).toBe(false);

      await expect(runMcpAction(action, { targetId: "b1", point: null, normal: null }, scope, extra))
        .rejects.toThrow("reached targetFace");
      expect(fellBack).toBe(true);
    },
  );
});
