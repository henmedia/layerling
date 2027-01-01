import type { ShellOpenWall } from "@/lib/openWallCells";
import type { ShellDividers, ShellGrid } from "@/lib/shellGridLimits";
import { SHELL_DIVIDER_THICKNESS, SHELL_SCOOP_RADIUS, shellGridMagnetHole } from "@/lib/shellGridLimits";
import type { ShellStackFoot } from "@/lib/shellStackLimits";
import { SHELL_INSERT_KNOB_SIZE, SHELL_INSERT_PLAY } from "@/lib/shellInsert";
import { clampShellRailSize } from "@/lib/shellRailLimits";

type Hollowed = {
  thickness: number;
  floor: number | null;
  clearance: number | null;
  stack: number;
  stackFoot: ShellStackFoot | null;
  grid: ShellGrid | null;
  dividers: ShellDividers | null;
  shelf?: { width: number; height: number; count?: number; spacing?: number };
  openWall: ShellOpenWall | null;
};

/** The numbers the Hollow tool worked with, under the names the AI bridge takes them by; lists by how many entries counted. */
export function mcpHollowUsed({ thickness, floor, clearance, stack, stackFoot, grid, dividers, shelf, openWall }: Hollowed): Record<string, number | undefined> {
  const manual = dividers?.manual === true;
  const magnet = grid?.magnets ? shellGridMagnetHole(grid.magnet) : null;
  return {
    thickness,
    floor: floor ?? thickness,
    ...(clearance !== null ? { clearance } : {}),
    ...(stack > 0 ? { stack } : {}),
    ...(stackFoot?.grip ? { stackGrip: stackFoot.grip, stackGripDepth: stackFoot.gripDepth, stackGripHeight: stackFoot.gripHeight, stackGripAt: stackFoot.gripAt ?? 0 } : {}),
    ...(grid ? { gridCells: grid.cells } : {}),
    ...(magnet ? { gridMagnetDiameter: magnet.diameter, gridMagnetHeight: magnet.height, gridMagnetGap: magnet.gap } : {}),
    ...(shelf ? { shelf: shelf.width, shelfHeight: shelf.height, shelfCount: shelf.count ?? 1, shelfSpacing: shelf.spacing } : {}),
    ...(dividers && !manual ? { dividersX: dividers.x, dividersZ: dividers.z } : {}),
    ...(dividers ? { dividerThickness: dividers.thickness ?? SHELL_DIVIDER_THICKNESS, dividerWalls: dividers.walls?.length ?? 0, scoops: dividers.scoops?.length ?? 0, pockets: dividers.pockets?.length ?? 0 } : {}),
    ...(dividers?.height !== undefined ? { dividerHeight: Math.max(3, dividers.height) } : {}),
    ...(dividers?.scoops ? { scoopRadius: dividers.scoopRadius ?? SHELL_SCOOP_RADIUS } : {}),
    ...(dividers?.pocketFill !== undefined ? { pocketFill: dividers.pocketFill } : {}),
    ...(dividers?.insert ? { insertPlay: dividers.insertPlay ?? SHELL_INSERT_PLAY } : {}),
    ...(dividers?.insertKnob ? { insertKnobSize: dividers.insertKnobSize ?? SHELL_INSERT_KNOB_SIZE } : {}),
    ...(dividers?.insertRails ? { insertRailSize: clampShellRailSize(dividers.insertRailSize) } : {}),
    ...(openWall ? { openWallCell: openWall.cell, openWallWeb: openWall.web, openWallSeed: openWall.seed } : {}),
  };
}
