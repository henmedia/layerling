import { printerPresetById } from "@/lib/printBed";

export type NozzleStrip = { side: "left" | "right"; width: number; x: number };

/**
 * The strips of the chosen printer's plate that only one of its two nozzles reaches (Discussion #3280), as its slicer
 * profile gives them, their middles measured from the plate's; none on a plate set to another size.
 */
export function nozzleStrips(workspace: { printer: string; width: number; depth: number }): NozzleStrip[] {
  const printer = printerPresetById(workspace.printer);
  if (!printer || printer.width !== workspace.width || printer.depth !== workspace.depth) return [];
  const areas = printer.nozzleAreas;
  if (!areas) return [];
  return (["left", "right"] as const)
    .filter((side) => areas[side] > 0)
    .map((side) => ({ side, width: areas[side], x: (side === "left" ? -1 : 1) * (workspace.width - areas[side]) / 2 }));
}
