import { describe, expect, it } from "vitest";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-60: reject non-number threadStartAngle and v2.1 numeric settings in editor MCP", () => {
  const target = { id: "t1", name: "Thread", kind: "thread", locked: false, shapeLocked: false, hidden: false, x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 20, size: 10, rotation: 0, rotationX: 0, rotationZ: 0 };

  it("refuses text or non-finite threadStartAngle in create_shape and update_object", async () => {
    const createScope = {
      checkShapeSettingWords: () => {},
      mcpCheckRange: () => {},
    };
    const updateScope = {
      findShape: () => target,
      mcpTargetShape: () => target,
      shapeWithParametricSource: (s: unknown) => s,
      holdsShapeLock: () => false,
      findShapeLockedPart: () => null,
      displayShapeName: (s: { name: string }) => s.name,
      checkShapeSettingWords: () => {},
    };

    for (const bad of ["45", "ninety", Number.NaN, Number.POSITIVE_INFINITY]) {
      await expect(runMcpAction("create_shape", { kind: "thread", threadStartAngle: bad }, createScope)).rejects.toThrow("threadStartAngle must be a finite number");
      await expect(runMcpAction("update_object", { id: "t1", threadStartAngle: bad }, updateScope)).rejects.toThrow("threadStartAngle must be a finite number");
    }

    for (const key of ["gridfinityMagnetDiameter", "gridfinityMagnetHeight", "gridfinityMagnetGap", "screwHoleBridge"]) {
      await expect(runMcpAction("create_shape", { kind: "gridfinity", [key]: "6" }, createScope)).rejects.toThrow(`${key} must be a finite number`);
      await expect(runMcpAction("update_object", { id: "t1", [key]: "6" }, updateScope)).rejects.toThrow(`${key} must be a finite number`);
    }
  });
});
