import { t } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages.en";
import type { ShellEdges } from "@/types/layerling";

/** What a hollowing on the grid (lib/meshHollow.ts) does not make. In a file of its own, without the geometry behind it. */

/** Followed by what was asked for and the grid cannot make, by the names of notOnGrid. */
export const HOLLOW_GRID_PLAIN_ONLY = "The CAD kernel cannot hollow this body, and as a mesh it only gets plain walls inward with rounded inner edges; leave out";

/** The grid's own refusal, in the kernel's words: it was tried already, and trying it again takes as long for the same answer. */
export class HollowGridRefusal extends Error {}

/** What was asked for that a hollowing on the grid does not make, as the MCP tool names it. */
export function notOnGrid(edges: ShellEdges, extras: { stack?: number; grid?: unknown; dividers?: unknown; shelf?: { width: number }; floor?: number | null; outward?: boolean }) {
  return [
    ["outward", extras.outward],
    ["sharp edges", edges === "sharp" && !extras.outward],
    ["floor", typeof extras.floor === "number"],
    ["stack", extras.stack],
    ["gridCells", extras.grid],
    ["dividers", extras.dividers],
    ["shelf", extras.shelf?.width],
  ].filter(([, asked]) => asked).map(([name]) => name as string);
}

const LABELS: Record<string, readonly MessageKey[]> = {
  outward: ["shell.direction.outward"],
  "sharp edges": ["shell.edges", "shell.edges.sharp"],
  floor: ["shell.floorOwn"],
  stack: ["shell.stack"],
  gridCells: ["shell.grid"],
  dividers: ["shell.dividers"],
  shelf: ["shell.shelf"],
};

/** The settings after HOLLOW_GRID_PLAIN_ONLY by the names the Hollow panel has for them, in the person's language. */
export function hollowGridSettings(raw: string) {
  const names = raw.slice(raw.indexOf(HOLLOW_GRID_PLAIN_ONLY) + HOLLOW_GRID_PLAIN_ONLY.length + 2).split(", ");
  return names.map((name) => LABELS[name]?.map((key) => t(key)).join(" - ") ?? name).join(", ");
}
