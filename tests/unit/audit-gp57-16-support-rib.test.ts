import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-16: support_rib refuses partial point or normal", () => {
  const target = { id: "b1", name: "Box", hidden: false, hole: false, x: 0, z: 0, elevation: 0, height: 20 };

  function makeScope(onTargetFace: () => void) {
    return {
      THREE,
      mcpTargetShape: () => target,
      bodyLocked: () => false,
      isNonSolidShape: () => false,
      mcpFaceSide: () => {
        onTargetFace();
        throw new Error("reached targetFace");
      },
    };
  }

  it("refuses point without normal and normal without point instead of falling back to targetFace", async () => {
    let fellBack = false;
    const scope = makeScope(() => { fellBack = true; });
    await expect(runMcpAction("support_rib", { targetId: "b1", point: [0, 5, 0] }, scope))
      .rejects.toThrow("support_rib needs both point and normal together");
    await expect(runMcpAction("support_rib", { targetId: "b1", normal: [0, -1, 0] }, scope))
      .rejects.toThrow("support_rib needs both point and normal together");
    await expect(runMcpAction("support_rib", { targetId: "b1", point: [0, 5, 0], normal: "" }, scope))
      .rejects.toThrow("support_rib needs both point and normal together");
    expect(fellBack).toBe(false);
  });

  it("still uses targetFace when both point and normal are omitted, null or blank", async () => {
    let fellBack = 0;
    const scope = makeScope(() => { fellBack += 1; });
    await expect(runMcpAction("support_rib", { targetId: "b1" }, scope)).rejects.toThrow("reached targetFace");
    await expect(runMcpAction("support_rib", { targetId: "b1", point: null, normal: "" }, scope)).rejects.toThrow("reached targetFace");
    expect(fellBack).toBe(2);
  });
});
