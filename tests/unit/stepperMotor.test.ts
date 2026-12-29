import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
// @ts-expect-error the tool list is a plain .mjs module
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { groupMarksOf } from "@/lib/groupMarks";
import { exportLylProject, importLylProject, type LylProjectDocumentV1 } from "@/lib/lylProject";
import { displayShapeName, hasOwnShapeName, libraryShapeAssets, makeShapeFromAsset, stepperMotorAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import {
  DEFAULT_STEPPER_MOTOR, MAX_STEPPER_CLEARANCE, MAX_STEPPER_CONNECTOR_CLEARANCE, MAX_STEPPER_REACH, MAX_STEPPER_SHAFT, MIN_STEPPER_SHAFT,
  normalizeStepperMotorSettings, STEPPER_MOTOR_ORDER, STEPPER_MOTORS, stepperMotorSolids, stepperSolidsExtent, type StepperMotorSettings, type StepperSolid,
} from "@/lib/stepperMotors";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const ALL: StepperMotorSettings = { motor: "nema17x48", clearance: 0.3, shaftLength: 30, pilotReach: 4, screwReach: 5, connectorReach: 6, connectorClearance: 1 };

function body(id: string, stepperMotor: StepperMotorSettings = ALL): WorkplaneShape {
  const box = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.id === "box")!);
  return canonicalizeShape({ ...box, id, name: "Motor", stepperMotor });
}

async function exported(shapes: WorkplaneShape[]) {
  return exportLylProject({
    projectId: "motor", projectName: "Motor", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes,
    history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  });
}

async function withDefinition(patch: Record<string, unknown>) {
  const files = unzipSync(await exported([body("motor")]));
  const document = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
  document.states.forEach((state) => state.nodes.forEach((node) => Object.assign(node.definition, patch)));
  files["project.json"] = strToU8(JSON.stringify(document));
  return zipSync(files);
}

const byName = (solids: StepperSolid[], name: string) => solids.find((solid) => solid.name === name)!;
const width = (solid: StepperSolid) => solid.x1 - solid.x0;

describe("the stepper motor's measures", () => {
  it("are the NEMA 17 drawings'", () => {
    expect(STEPPER_MOTOR_ORDER.map((type) => STEPPER_MOTORS[type].length)).toEqual([20, 34, 40, 48, 60]);
    expect(STEPPER_MOTOR_ORDER.map((type) => STEPPER_MOTORS[type].shaftLength)).toEqual([20, 22, 22, 22, 25]);
    for (const type of STEPPER_MOTOR_ORDER) {
      expect(STEPPER_MOTORS[type]).toMatchObject({ type, width: 42.3, holeSpacing: 31, pilot: 22, pilotHeight: 2, shaft: 5, shaftFlat: 4.5, thread: 3 });
      expect(STEPPER_MOTORS[type].outlet.kind).toBe(type === "nema17x20" ? "cable" : "socket");
    }
  });

  it("put the connector where each motor's own drawing has it", () => {
    const places = (["nema17x34", "nema17x40", "nema17x48", "nema17x60"] as const).map((motor) => {
      const socket = byName(stepperMotorSolids({ motor, clearance: 0 }), "Connector");
      return [socket.bottom, socket.top, Math.round((-21.15 - socket.y0) * 100) / 100];
    });
    expect(places).toEqual([[4.25, 10, 5], [4.1, 9.9, 5], [3.3, 9, 5], [4.65, 10.4, 6.7]]);
  });

  it("stand on the rear cap with the shaft up", () => {
    for (const motor of STEPPER_MOTOR_ORDER) {
      const spec = STEPPER_MOTORS[motor];
      const extent = stepperSolidsExtent(stepperMotorSolids({ motor, clearance: 0 }));
      expect(extent.bottom).toBeCloseTo(0, 9);
      expect(extent.top).toBeCloseTo(spec.length + spec.shaftLength, 6);
      expect(extent.maxY).toBeCloseTo(21.15, 6);
      expect(extent.minY).toBeCloseTo(-21.15 - spec.outlet.depth - (spec.outlet.kind === "socket" ? 0.1 : 0), 6);
    }
  });
});

describe("what the settings do", () => {
  it("keeps the mounting face and the screw holes where they are, whatever is set", () => {
    for (const motor of STEPPER_MOTOR_ORDER) {
      const solids = stepperMotorSolids({ ...ALL, motor });
      const holes = solids.filter((solid) => solid.name.startsWith("Screw hole"));
      expect(holes.map((hole) => [(hole.x0 + hole.x1) / 2, (hole.y0 + hole.y1) / 2])).toEqual([[-15.5, -15.5], [15.5, -15.5], [-15.5, 15.5], [15.5, 15.5]]);
      for (const hole of holes) {
        expect(width(hole)).toBeCloseTo(3.4, 6);
        expect([hole.bottom, hole.top]).toEqual([STEPPER_MOTORS[motor].length, STEPPER_MOTORS[motor].length + 5]);
      }
      expect(byName(solids, "Front cap").top).toBe(STEPPER_MOTORS[motor].length);
    }
  });

  it("takes the connector out through a wall with a clearance of its own, the body left alone", () => {
    const before = stepperMotorSolids({ motor: "nema17x40", clearance: 0 });
    const solids = stepperMotorSolids({ motor: "nema17x40", clearance: 0, connectorReach: 6, connectorClearance: 1 });
    expect(byName(solids, "Connector opening")).toMatchObject({ role: "reach", x0: -8, x1: 8, });
    expect(byName(solids, "Connector opening").bottom).toBeCloseTo(3.1, 6);
    expect(byName(solids, "Connector opening").top).toBeCloseTo(10.9, 6);
    expect(byName(solids, "Connector opening").y0).toBeCloseTo(-32.15, 6);
    for (const name of ["Rear cap", "Motor body", "Front cap", "Pilot", "Shaft"]) expect(byName(solids, name)).toEqual(byName(before, name));
    // Nothing drawn on the socket once it opens out.
    expect(byName(solids, "Connector mouth")).toBeUndefined();
    expect(byName(before, "Connector mouth")).toBeDefined();
  });

  it("keeps the bracket under the connector above the rear cap and behind the connector's end (PR #3160)", () => {
    for (const motor of STEPPER_MOTOR_ORDER) for (const clearance of [0, 0.3, 2]) for (const connectorClearance of [0, 0.5, 1, 5]) {
      const solids = stepperMotorSolids({ motor, clearance, connectorClearance });
      const bracket = byName(solids, "Connector bracket");
      if (!bracket) continue;
      expect(bracket.bottom).toBeCloseTo(-clearance, 9);
      expect(bracket.y0).toBeGreaterThanOrEqual(byName(solids, "Connector").y0 - 1e-9);
    }
    expect(byName(stepperMotorSolids({ motor: "nema17x48", clearance: 0, connectorClearance: 5 }), "Connector bracket")).toBeUndefined();
  });

  it("makes the shaft round with clearance, so it turns in its hole", () => {
    expect(byName(stepperMotorSolids({ motor: "nema17x40", clearance: 0 }), "Shaft")).toMatchObject({ form: "dshaft", flat: 4.5, bottom: 43, top: 62 });
    const loose = byName(stepperMotorSolids({ motor: "nema17x40", clearance: 0.25 }), "Shaft");
    expect(loose.form).toBe("cylinder");
    expect(width(loose)).toBeCloseTo(5.5, 6);
  });

  it("never lets two bodies overlap, nor leaves an empty one, in any corner of the settings", () => {
    const overlap = (a: StepperSolid, b: StepperSolid) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1e-6 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1e-6 && Math.min(a.top, b.top) - Math.max(a.bottom, b.bottom) > 1e-6;
    for (const motor of STEPPER_MOTOR_ORDER) for (const clearance of [0, 0.3, 2]) for (const shaftLength of [5, undefined, 100]) for (const reach of [0, 4, 50]) for (const connectorClearance of [0, 0.5, 5]) {
      const solids = stepperMotorSolids({ motor, clearance, shaftLength, pilotReach: reach, screwReach: reach, connectorReach: reach, connectorClearance });
      solids.forEach((a, i) => {
        expect(Math.min(a.x1 - a.x0, a.y1 - a.y0, a.top - a.bottom), `${motor} ${a.name}`).toBeGreaterThan(0.009);
        solids.slice(i + 1).forEach((b) => expect(overlap(a, b), `${motor} ${clearance} ${shaftLength} ${reach} ${connectorClearance}: ${a.name} / ${b.name}`).toBe(false));
      });
    }
  });

  it("are read safely, what is 0 or the motor's own left out", () => {
    expect(normalizeStepperMotorSettings({ motor: "nema17x40", shaftLength: 22, pilotReach: 0 })).toEqual({ motor: "nema17x40", clearance: 0 });
    expect(normalizeStepperMotorSettings({ motor: "nema17x40", clearance: 9, shaftLength: 1, screwReach: 99, connectorClearance: 9 })).toEqual({ motor: "nema17x40", clearance: MAX_STEPPER_CLEARANCE, shaftLength: MIN_STEPPER_SHAFT, screwReach: MAX_STEPPER_REACH, connectorClearance: MAX_STEPPER_CONNECTOR_CLEARANCE });
    expect(normalizeStepperMotorSettings({ motor: "nema23" })).toBeNull();
    expect(normalizeStepperMotorSettings(null)).toBeNull();
  });
});

describe("saving, the library and the MCP", () => {
  it("keeps the settings through a file and Done in Edit Bundle, and refuses values out of range", async () => {
    const motor = body("motor");
    const restored = (await importLylProject(await exported([motor]))).shapes[0];
    expect(restored.stepperMotor).toEqual(ALL);
    expect(workplaneShapesEqual(restored, motor)).toBe(true);
    expect(workplaneShapesEqual(motor, { ...motor, stepperMotor: { ...ALL, connectorReach: 7 } })).toBe(false);
    expect(groupMarksOf(motor).stepperMotor).toEqual(ALL);
    await expect(importLylProject(await withDefinition({ stepperMotor: { motor: "nema23", clearance: 0 } }))).rejects.toThrow(/stepperMotor\.motor/);
    await expect(importLylProject(await withDefinition({ stepperMotor: { ...ALL, connectorReach: 51 } }))).rejects.toThrow(/stepperMotor\.connectorReach/);
    await expect(importLylProject(await withDefinition({ stepperMotor: { ...ALL, shaftLength: "9" } }))).rejects.toThrow(/stepperMotor\.shaftLength/);
  });

  it("is in the library among the machine parts, and shows its name in the language", () => {
    expect(libraryShapeAssets.map((asset) => asset.id)).toContain(stepperMotorAsset.id);
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "machineParts")!.shapes).toContain("stepperMotor");
    expect(displayShapeName({ ...body("motor"), name: "NEMA 17 motor, 40 mm" })).toBe("NEMA 17, 40 mm long");
    // Somebody's own "Pin 1" still counts as a name given by hand (PR #3160).
    expect(hasOwnShapeName({ ...body("pin"), name: "Pin 1" })).toBe(true);
  });

  it("has a tool with the card's choices and limits", () => {
    const { properties } = (tools as Array<{ name: string; inputSchema: { properties: Record<string, { enum?: string[] }> } }>).find((entry) => entry.name === "layerling_create_stepper_motor")!.inputSchema;
    expect(properties.motor.enum).toEqual(STEPPER_MOTOR_ORDER);
    expect(DEFAULT_STEPPER_MOTOR).toBe("nema17x40");
    expect(properties.clearance).toMatchObject({ minimum: 0, maximum: MAX_STEPPER_CLEARANCE });
    expect(properties.shaftLength).toMatchObject({ minimum: MIN_STEPPER_SHAFT, maximum: MAX_STEPPER_SHAFT });
    for (const key of ["pilotReach", "screwReach", "connectorReach"]) expect(properties[key]).toMatchObject({ minimum: 0, maximum: MAX_STEPPER_REACH });
    expect(properties.connectorClearance).toMatchObject({ minimum: 0, maximum: MAX_STEPPER_CONNECTOR_CLEARANCE });
  });
});
