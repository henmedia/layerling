import { normalizeCornerRelief } from "@/lib/cornerRelief";
import { normalizeDovetailClearance } from "@/lib/dovetailGeometry";
import { normalizeDrillPointAngle } from "@/lib/drillPoint";
import { normalizeProfileBarClearance } from "@/lib/profileBar";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Shapes built larger as a hole than as a solid, by a clearance of their own, so that the solid slides into the hole:
 * the dovetail and the profile bar. The frame (width, depth, height) stays that of the solid (#3258).
 */
export type HoleRoomKind = "dovetail" | "profileBar";

/** The clearance a shape gets on each side as a hole, whether it is one now or not; null for a shape without one of its own. */
export function holeRoomOf(shape: WorkplaneShape): { kind: HoleRoomKind; room: number } | null {
  // Once made a mesh (a fillet, a texture), it stays as it is.
  if (shape.importedMesh) return null;
  if (shape.kind === "dovetail") return { kind: "dovetail", room: normalizeDovetailClearance(shape.dovetailClearance) };
  if (shape.kind === "profileBar") return { kind: "profileBar", room: normalizeProfileBarClearance(shape.profileBarClearance) };
  return null;
}

/**
 * Whether a shape, or a part at any depth of a group, changes its extent when it is made a hole or a solid: by its
 * clearance, as a screw boss (its pocket alone), or by a corner relief or a drill point, which only a hole has.
 */
export function changesExtentAsHole(shape: WorkplaneShape): boolean {
  if (shape.importedMesh) return false;
  if (shape.groupedShapes?.length) return shape.groupedShapes.some(changesExtentAsHole);
  if (shape.kind === "screwBoss") return true;
  if (shape.kind === "box") return normalizeCornerRelief(shape.cornerRelief) !== undefined;
  if (shape.kind === "cylinder" || shape.kind === "counterbore" || shape.kind === "countersink") return normalizeDrillPointAngle(shape.drillPointAngle) !== undefined;
  return (holeRoomOf(shape)?.room ?? 0) > 0;
}

/**
 * The kinds that grow when these shapes become holes, their visible parts included, and the smallest and largest
 * clearance; null where none does. What is a hole already, a hole in a solid bundle too, has grown before.
 */
export function holeRoomSummary(shapes: readonly WorkplaneShape[]): { kinds: HoleRoomKind[]; min: number; max: number } | null {
  const kinds = new Set<HoleRoomKind>();
  let min = Infinity;
  let max = 0;
  const visit = (shape: WorkplaneShape) => {
    if (shape.hole || shape.hidden || shape.importedMesh) return;
    if (shape.groupedShapes?.length) {
      shape.groupedShapes.forEach(visit);
      return;
    }
    const own = holeRoomOf(shape);
    if (!own || own.room <= 0) return;
    kinds.add(own.kind);
    min = Math.min(min, own.room);
    max = Math.max(max, own.room);
  };
  shapes.forEach(visit);
  return kinds.size ? { kinds: [...kinds], min, max } : null;
}
