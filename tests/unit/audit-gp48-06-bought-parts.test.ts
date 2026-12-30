import { describe, expect, it } from "vitest";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { SBC_BOARD_ORDER, SBC_BOARDS, sbcBoardSolids, sbcHoleDiameter, sbcPartAtEdge } from "@/lib/sbcBoards";
import { FAN_ORDER, FANS, fanSolids } from "@/lib/fans";
import { STEPPER_MOTOR_ORDER, STEPPER_MOTORS, stepperMotorSolids } from "@/lib/stepperMotors";
import { LINEAR_RAIL_ORDER, LINEAR_RAILS, linearRailHoles } from "@/lib/linearRails";
import { BEARING_PRESETS } from "@/lib/bearingGeometry";
import { PULLEY_BEARING_SPECS } from "@/lib/pulleyGeometry";
import { VESA_SPACINGS, DEFAULT_VESA_HOLE, vesaDefaultSize, vesaHoleCenters, vesaMinSize } from "@/lib/vesaPlate";
import { PORT_PRESET_ORDER, PORT_PRESETS, portContourPoints, portScrewHoles } from "@/lib/portGeometry";
import { MAGNET_POCKET_SIZES, MAGNET_POCKET_EXTRA_DEPTH, magnetPocketWidest } from "@/lib/magnetPocket";
import {
  GRIDFINITY_GRID,
  GRIDFINITY_HEIGHT_UNIT,
  GRIDFINITY_MAGNET_DIAMETER,
  GRIDFINITY_MAGNET_DEPTH,
  GRIDFINITY_MAGNET_OFFSET,
  gridfinityPlan,
} from "@/lib/gridfinityGeometry";
import {
  SKADIS_SLOT_WIDTH,
  SKADIS_SLOT_HEIGHT,
  SKADIS_BOARD_STEP,
  SKADIS_PITCH,
  SKADIS_BOARD_THICKNESS,
  OPEN_GRID_PITCH,
  OPEN_GRID_FULL,
  OPEN_GRID_LITE,
  OPEN_GRID_SNAP_SIZE,
  OPEN_GRID_SNAP_FULL,
  OPEN_GRID_SNAP_LITE,
} from "@/lib/skadisGeometry";
import { brickMeasures } from "@/lib/brick";
import { PROFILE_BAR_OMEGA_WIDTH, PROFILE_BAR_OMEGA_HEIGHTS, profileBarSlottedPatch, profileBarInsertPatch } from "@/lib/profileBar";

type McpTool = {
  name: string;
  description: string;
  inputSchema?: { properties?: Record<string, { enum?: string[]; description?: string }> };
};

const mcpTool = (name: string) => (tools as McpTool[]).find((entry) => entry.name === name)!;

describe("audit gp48-06: bought-part dimensions and MCP descriptions", () => {
  it("keeps layerling_create_sbc_board MCP description and enum aligned with SBC_BOARDS", () => {
    const tool = mcpTool("layerling_create_sbc_board");
    expect(tool.inputSchema?.properties?.board?.enum).toEqual(SBC_BOARD_ORDER);
    expect(tool.description).toContain("four small ESP32 boards");
    expect(tool.description).toContain("lensUp");
    expect(tool.description).not.toContain("three small ESP32 boards");
    for (const id of SBC_BOARD_ORDER) {
      expect(tool.description).toContain(id);
    }
  });

  it("keeps layerling_create_fan MCP description and enum aligned with FANS (including 25.4 mm axials)", () => {
    const tool = mcpTool("layerling_create_fan");
    expect(tool.inputSchema?.properties?.fan?.enum).toEqual(FAN_ORDER);
    expect(tool.description).toContain("25.4 mm");
    expect(tool.description).toContain("49.7 x 50 x 20");
    for (const id of ["axial6025", "axial8025", "axial9225", "axial12025"] as const) {
      expect(FANS[id].height).toBe(25.4);
    }
    expect(FANS.blower5020.width).toBe(49.7);
    expect(FANS.blower5020.depth).toBe(50);
    expect(FANS.blower5020.height).toBe(20);
  });

  it("verifies all 27 SBC boards have valid holes, edge connectors, and positive-height solids", () => {
    expect(SBC_BOARD_ORDER.length).toBe(27);
    for (const id of SBC_BOARD_ORDER) {
      const board = SBC_BOARDS[id];
      for (let i = 0; i < board.holes.length; i += 1) {
        const [x1, y1] = board.holes[i];
        const r1 = sbcHoleDiameter(board, board.holes[i]) / 2;
        for (let j = i + 1; j < board.holes.length; j += 1) {
          const [x2, y2] = board.holes[j];
          const r2 = sbcHoleDiameter(board, board.holes[j]) / 2;
          expect(Math.hypot(x2 - x1, y2 - y1)).toBeGreaterThan(r1 + r2);
        }
      }
      for (const part of board.parts) {
        if (part.kind === "connector") {
          expect(sbcPartAtEdge(board, part), `${id} connector ${part.name}`).toBe(true);
        }
      }
      const solids = sbcBoardSolids(board, 0.3, 6, { ribbonUp: true, gpioUp: true, lensUp: true, buttonReach: 8 });
      for (const solid of solids) {
        expect(solid.x1, `${id} ${solid.name}`).toBeGreaterThan(solid.x0);
        expect(solid.y1, `${id} ${solid.name}`).toBeGreaterThan(solid.y0);
        expect(solid.top, `${id} ${solid.name}`).toBeGreaterThan(solid.bottom);
      }
    }
  });

  it("verifies all 16 fans, 5 NEMA 17 steppers, and MGN9/MGN12 linear rails match standard dimensions", () => {
    expect(FAN_ORDER.length).toBe(16);
    for (const id of FAN_ORDER) {
      const solids = fanSolids({ fan: id, clearance: 0.3, inletReach: 5, outletReach: 5, screwReach: 5 });
      for (const solid of solids) {
        expect(solid.top, `${id} ${solid.name}`).toBeGreaterThan(solid.bottom);
      }
    }
    const [h1, h2] = FANS.blower5015.screwHoles;
    expect(Math.hypot(h2[0] - h1[0], h2[1] - h1[1])).toBeCloseTo(57, 1);

    expect(STEPPER_MOTOR_ORDER.length).toBe(5);
    for (const id of STEPPER_MOTOR_ORDER) {
      const spec = STEPPER_MOTORS[id];
      expect(spec.width).toBe(42.3);
      expect(spec.holeSpacing).toBe(31);
      expect(spec.pilot).toBe(22);
      expect(spec.pilotHeight).toBe(2);
      expect(spec.shaft).toBe(5);
      expect(spec.shaftFlat).toBe(4.5);
      // Max connector clearance must never leave a zero/negative-height bracket solid.
      const solids = stepperMotorSolids({ motor: id, clearance: 0, connectorClearance: 5, connectorReach: 10 });
      for (const solid of solids) {
        expect(solid.top - solid.bottom, `${id} ${solid.name}`).toBeGreaterThan(0.01);
      }
    }

    expect(LINEAR_RAIL_ORDER).toEqual(["mgn9", "mgn12"]);
    expect(LINEAR_RAILS.mgn9).toMatchObject({ width: 9, height: 6.5, hole: 3.5, pitch: 20, top: 10, under: 2, carriageWidth: 20, thread: 3, threadAcross: 15 });
    expect(LINEAR_RAILS.mgn12).toMatchObject({ width: 12, height: 8, hole: 3.5, pitch: 25, top: 13, under: 3, carriageWidth: 27, thread: 3, threadAcross: 20 });
    expect(linearRailHoles({ size: "mgn12", length: 200 })).toHaveLength(8);
  });

  it("verifies bearings, VESA plates, ports, magnets, Gridfinity, openGrid, Skadis, bricks, and DIN/slotted bars", () => {
    // Bearings match pulley seats (ISO 15)
    for (const preset of BEARING_PRESETS) {
      const seat = PULLEY_BEARING_SPECS.find((entry) => entry.id === preset.id)!;
      expect(seat).toBeDefined();
      expect(seat.bore).toBe(preset.bore);
      expect(seat.od).toBe(preset.outerDiameter);
      expect(seat.width).toBe(preset.width);
    }

    // VESA MIS-D
    expect(VESA_SPACINGS).toEqual([75, 100]);
    expect(DEFAULT_VESA_HOLE).toBe(4.5);
    expect(vesaDefaultSize(75)).toEqual({ width: 95, depth: 95 });
    expect(vesaDefaultSize(100)).toEqual({ width: 120, depth: 120 });
    expect(vesaHoleCenters(75)).toHaveLength(4);
    expect(vesaMinSize(75, 4.5)).toBe(83.5);

    // Ports: all 26 presets produce valid contours and screw holes stay clear of the opening
    expect(PORT_PRESET_ORDER.length).toBe(26);
    for (const preset of PORT_PRESET_ORDER) {
      const spec = PORT_PRESETS[preset];
      const pts = portContourPoints(spec.width, spec.height, spec.corner, undefined, spec.profile);
      expect(pts.length).toBeGreaterThanOrEqual(4);
      const holes = portScrewHoles(preset, 0);
      if (holes?.spacing) {
        expect(holes.spacing / 2 - holes.diameter / 2).toBeGreaterThan(spec.width / 2);
      }
      if (holes?.above) {
        expect(holes.above - holes.diameter / 2).toBeGreaterThan(spec.height / 2);
      }
    }

    // Magnets
    expect(MAGNET_POCKET_SIZES.length).toBe(14);
    expect(MAGNET_POCKET_EXTRA_DEPTH).toBe(0.2);
    expect(magnetPocketWidest("hex", 6)).toBeCloseTo(6 / Math.cos(Math.PI / 6), 6);

    // Gridfinity full + half-grid magnet alignment
    expect([GRIDFINITY_GRID, GRIDFINITY_HEIGHT_UNIT, GRIDFINITY_MAGNET_DIAMETER, GRIDFINITY_MAGNET_DEPTH, GRIDFINITY_MAGNET_OFFSET]).toEqual([42, 7, 6.5, 2.4, 13]);
    const plate = gridfinityPlan({ width: 84, depth: 84, height: 8.6, gridfinityType: "baseplate", gridfinityMagnets: true });
    const halfBin = gridfinityPlan({ width: 41.5, depth: 41.5, height: 25.4, gridfinityType: "bin", gridfinityMagnets: true, gridfinityHalfGrid: true });
    const cellMags = plate.magnetHoles.filter((m) => m.x < 0 && m.z < 0);
    for (const hm of halfBin.magnetHoles) {
      const shifted = { x: hm.x - 21, z: hm.z - 21 };
      expect(Math.min(...cellMags.map((pm) => Math.hypot(pm.x - shifted.x, pm.z - shifted.z)))).toBeLessThan(1e-6);
    }

    // Skadis + openGrid
    expect([SKADIS_SLOT_WIDTH, SKADIS_SLOT_HEIGHT, SKADIS_BOARD_STEP, SKADIS_PITCH, SKADIS_BOARD_THICKNESS]).toEqual([5, 15, 20, 40, 5]);
    expect([OPEN_GRID_PITCH, OPEN_GRID_FULL, OPEN_GRID_LITE, OPEN_GRID_SNAP_SIZE, OPEN_GRID_SNAP_FULL, OPEN_GRID_SNAP_LITE]).toEqual([28, 6.8, 4, 24.8, 6.8, 3.4]);

    // Building brick normal scale
    const brick = brickMeasures({ brickScale: "normal", brickPlay: 0 });
    expect(brick.pitch).toBe(8);
    expect(brick.plate).toBe(3.2);
    expect(brick.stud).toBe(4.8);
    expect(brick.gap).toBe(0.1);

    // DIN rail + slotted extrusions
    expect(PROFILE_BAR_OMEGA_WIDTH).toBe(35);
    expect(PROFILE_BAR_OMEGA_HEIGHTS).toEqual([7.5, 15]);
    expect(profileBarSlottedPatch(20).profileBarSlot).toBe(6.2);
    expect(profileBarInsertPatch(30, 0.2).width).toBe(16.1);
    expect(profileBarInsertPatch(40, 0.2).width).toBe(19.6);
  });
});
