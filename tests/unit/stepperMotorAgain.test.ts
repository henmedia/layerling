import { describe, expect, it, vi } from "vitest";
import { regeneratedStepperMotorShape, stepperMotorShape } from "@/lib/editorStepperMotor";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { STEPPER_MOTORS } from "@/lib/stepperMotors";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A stepper motor made again with other settings (PR #3160): its mounting face stays, and one that stands on the plate
 * stays standing on it. The slabs with cut corners come from the CAD worker; a box of their size does here, and with a
 * clearance the shaft is a plain cylinder, so no kernel is needed.
 */
vi.mock("@/lib/editorSketchCad", () => ({
  cadShapeFromSketchProfile: async (profile: { points: { x: number; z: number }[] }, height: number) => {
    const size = Math.max(...profile.points.map((point) => point.x)) * 2;
    return makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.id === "box")!, { x: 0, z: 0 }, { width: size, depth: size, height });
  },
}));

const LIMIT = 250_000;
/** The front cap's top in the world, for an upright motor. */
const face = (motor: WorkplaneShape) => {
  const cap = motor.groupedShapes!.find((part) => part.name === "Front cap")!;
  const drawn = Math.max(...motor.groupedShapes!.map((part) => (part.elevation ?? 0) + part.height));
  return (motor.elevation ?? 0) + (((cap.elevation ?? 0) + cap.height) * motor.height) / drawn;
};

describe("a stepper motor made again", () => {
  it("stays on the plate when a longer motor takes its place, with a clearance too", async () => {
    const placed = await stepperMotorShape({ motor: "nema17x40", clearance: 0.3 }, LIMIT);
    expect(placed.elevation).toBe(0);
    const longer = await regeneratedStepperMotorShape(placed, { motor: "nema17x60", clearance: 0.3 }, LIMIT);
    expect(longer.elevation).toBeCloseTo(0, 6);
    // Off the plate the mounting face stays instead, and the motor grows down.
    const hung = await regeneratedStepperMotorShape({ ...placed, elevation: 50 }, { motor: "nema17x60", clearance: 0.3 }, LIMIT);
    expect(hung.elevation).toBeCloseTo(50 + STEPPER_MOTORS.nema17x40.length - STEPPER_MOTORS.nema17x60.length, 6);
  });

  it("keeps the mounting face of a stretched motor where the stretching took it", async () => {
    const placed = await stepperMotorShape({ motor: "nema17x40", clearance: 0.3 }, LIMIT);
    const stretched = { ...placed, elevation: 10, width: placed.width * 2, height: placed.height * 2, depth: placed.depth * 2 };
    const again = await regeneratedStepperMotorShape(stretched, { motor: "nema17x40", clearance: 0.3, screwReach: 4 }, LIMIT);
    expect(face(again)).toBeCloseTo(10 + (0.3 + STEPPER_MOTORS.nema17x40.length) * 2, 4);
  });
});
