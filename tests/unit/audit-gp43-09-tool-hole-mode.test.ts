import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { fanShape, regeneratedFanShape } from "@/lib/editorFan";
import { foldingHandleShape, regeneratedFoldingHandleShape } from "@/lib/editorFoldingHandle";
import { regeneratedStepperMotorShape, stepperMotorShape } from "@/lib/editorStepperMotor";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { withHoleMode } from "@/lib/workplaneShapes";

vi.mock("@/lib/editorSketchCad", () => ({
  cadShapeFromSketchProfile: async (profile: { points: { x: number; z: number }[] }, height: number) => {
    const size = Math.max(1, ...profile.points.map((point) => Math.abs(point.x))) * 2;
    return makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.id === "box")!, { x: 0, z: 0 }, { width: size, depth: size, height });
  },
}));

const LIMIT = 250_000;

describe("Audit gp43-09: hole mode propagates to grouped children of tool shapes on asHole and regeneration", () => {
  it("keeps all grouped children as holes when regenerating a hole stepper motor", async () => {
    const placed = withHoleMode(await stepperMotorShape({ motor: "nema17x40", clearance: 0.3 }, LIMIT), true);
    expect(placed.hole).toBe(true);
    expect(placed.groupedShapes?.length).toBeGreaterThan(0);
    expect(placed.groupedShapes!.every((part) => part.hole)).toBe(true);

    const again = await regeneratedStepperMotorShape(placed, { motor: "nema17x40", clearance: 0.3, screwReach: 6 }, LIMIT);
    expect(again.hole).toBe(true);
    expect(again.groupedShapes!.every((part) => part.hole)).toBe(true);
  });

  it("keeps all grouped children as holes when regenerating a hole fan", async () => {
    const placed = withHoleMode(await fanShape({ fan: "axial4010", clearance: 0.2 }), true);
    expect(placed.hole).toBe(true);
    expect(placed.groupedShapes!.every((part) => part.hole)).toBe(true);

    const again = await regeneratedFanShape(placed, { fan: "axial4010", clearance: 0.4, screwReach: 5 });
    expect(again.hole).toBe(true);
    expect(again.groupedShapes!.every((part) => part.hole)).toBe(true);
  });

  it("keeps all grouped children as holes when regenerating a hole folding handle", () => {
    const placed = withHoleMode(foldingHandleShape({ mount: "screw", length: 80, depth: 30, grip: 12, wall: 4, play: 0.3 }), true);
    expect(placed.hole).toBe(true);
    expect(placed.groupedShapes!.every((part) => part.hole)).toBe(true);

    const again = regeneratedFoldingHandleShape(placed, { mount: "screw", length: 100, depth: 30, grip: 12, wall: 4, play: 0.3 });
    expect(again.hole).toBe(true);
    expect(again.groupedShapes!.every((part) => part.hole)).toBe(true);
  });

  it("applies withHoleMode for MCP asHole on create_qr_code, create_sbc_board, create_fan, and create_stepper_motor", () => {
    const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    for (const action of ["create_qr_code", "create_sbc_board", "create_fan", "create_stepper_motor"]) {
      const start = editorSource.indexOf(`if (command.action === "${action}")`);
      expect(start, action).toBeGreaterThan(-1);
      const next = editorSource.indexOf("if (command.action === ", start + 1);
      const block = editorSource.slice(start, next > start ? next : start + 4000);
      expect(block, `${action} must use withHoleMode when params.asHole is true`).toContain("withHoleMode(");
      expect(block, `${action} must not set shallow { hole: true } on a grouped tool shape`).not.toContain("params.asHole === true ? { hole: true }");
    }
  });
});
