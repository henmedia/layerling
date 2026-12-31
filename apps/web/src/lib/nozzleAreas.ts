import { printerPresetById } from "@/lib/printBed";

/**
 * Plates of printers with two nozzles, where a strip along a side is reached by one of them only (Discussion #3280).
 * Widths in mm from the left and the right edge, as Bambu Studio's machine profiles give them (extruder_printable_area):
 * `left` is the strip only the left nozzle reaches, `right` the one only the right nozzle reaches.
 */
const NOZZLE_AREAS: Record<string, { left: number; right: number }> = {
  "bambu-lab-h2d": { left: 25, right: 25 },
  "bambu-lab-h2d-pro": { left: 25, right: 25 },
  "bambu-lab-h2c": { left: 25, right: 5 },
  "bambu-lab-x2d": { left: 20.5, right: 0 },
};

export type NozzleStrip = { side: "left" | "right"; width: number; x: number };

/** The strips of the chosen printer's plate, their middles measured from the plate's; none on a plate set to another size. */
export function nozzleStrips(workspace: { printer: string; width: number; depth: number }): NozzleStrip[] {
  const printer = printerPresetById(workspace.printer);
  if (!printer || printer.width !== workspace.width || printer.depth !== workspace.depth) return [];
  const areas = NOZZLE_AREAS[printer.id];
  if (!areas) return [];
  return (["left", "right"] as const)
    .filter((side) => areas[side] > 0)
    .map((side) => ({ side, width: areas[side], x: (side === "left" ? -1 : 1) * (workspace.width - areas[side]) / 2 }));
}
