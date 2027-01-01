import { sliceStartSafe } from "@/lib/exportNames";
import { bedOverhangs, shapeBedFootprint, type BedFootprint, type BedOverhang } from "@/lib/printBed";
import { isNonSolidShape, normalizeDegrees } from "@/lib/workplaneShapes";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";
import { MAX_BUILD_PLATES, MAX_PLATE_NAME_LENGTH, normalizePlateNames, normalizePlatesPerRow } from "@/lib/buildPlateNames";

export { MAX_BUILD_PLATES, normalizePlateNames };

/*
 * Several build plates in one design (Discussion #456). The plates lie side by side along X, each as large
 * as the workplane, with a gap between them: plate 1 stays where the one plate always was, centred on the
 * origin, and the next ones follow to the right, all in one row or, with `platesPerRow`, in rows of that many,
 * each row in front of the one before (Discussion #2073). A body belongs to the plate under the middle of its
 * footprint, so nothing in a body says which plate it is on: the bodies keep their world positions, a
 * design from before stays one plate, and an older layerling opens a design with plates and shows the
 * bodies side by side. The plates themselves are only their names, kept with the design's workplane.
 */

/** The gap between two plates, in millimetres. */
export const PLATE_GAP = 20;
/** How far apart "Arrange on plates" sets the bodies and keeps them from the plate's edge. */
export const PLATE_PACK_MARGIN = 5;

export type PlateWorkspace = Pick<WorkplaneWorkspaceSettings, "width" | "depth"> & { plates?: readonly string[]; platesPerRow?: number };

export function plateCount(workspace: PlateWorkspace): number {
  return Math.max(1, Math.min(MAX_BUILD_PLATES, workspace.plates?.length ?? 1));
}

/** A plate's own name, or "" when it has none (the editor then shows "Plate 2"). */
export function plateName(workspace: PlateWorkspace, index: number): string {
  return workspace.plates?.[index] ?? "";
}

/**
 * What the first plate says in its near left corner: the design's name - and once the plate has a name of its
 * own (Discussion #1860) "Plate 1: Lid" as the further plates say theirs, with the design's name in small above
 * it; before, the first plate said the design's name only.
 */
export function firstPlateCornerLabel(workspace: PlateWorkspace, projectName: string, plateLabel: (index: number) => string): { title: string; subtitle: string } {
  if (!plateName(workspace, 0)) return { title: projectName, subtitle: "" };
  return { title: plateLabel(0), subtitle: projectName.trim() };
}

/** From the middle of one plate to the middle of the next. */
export function platePitch(workspace: PlateWorkspace): number {
  return workspace.width + PLATE_GAP;
}

/** From the middle of one row of plates to the middle of the next. */
export function plateRowPitch(workspace: PlateWorkspace): number {
  return workspace.depth + PLATE_GAP;
}

/** How many plates stand in a row: as many as the design can hold unless it names a number. */
export function platesPerRow(workspace: PlateWorkspace): number {
  return normalizePlatesPerRow(workspace.platesPerRow) ?? MAX_BUILD_PLATES;
}

/** The middle of plate `index` (0 is the first) on X. */
export function plateCenterX(workspace: PlateWorkspace, index: number): number {
  return (index % platesPerRow(workspace)) * platePitch(workspace);
}

/** The middle of plate `index` on Z: 0 in the first row, each further row in front of it (larger Z). */
export function plateCenterZ(workspace: PlateWorkspace, index: number): number {
  return Math.floor(index / platesPerRow(workspace)) * plateRowPitch(workspace);
}

/** The Z of every row of plates, the first row's 0 among them. */
export function plateRowsZ(workspace: PlateWorkspace): number[] {
  const rows = Math.ceil(plateCount(workspace) / platesPerRow(workspace));
  return Array.from({ length: rows }, (_, row) => row * plateRowPitch(workspace));
}

/** The plate under a point: the nearest one, also from the gap or from beyond the last. */
export function plateIndexAt(workspace: PlateWorkspace, x: number, z = 0): number {
  const count = plateCount(workspace);
  if (count <= 1) return 0;
  const perRow = platesPerRow(workspace);
  const lastRow = Math.ceil(count / perRow) - 1;
  const row = Math.max(0, Math.min(lastRow, Math.round(z / plateRowPitch(workspace))));
  const column = Math.max(0, Math.min(perRow - 1, Math.round(x / platePitch(workspace))));
  const index = row * perRow + column;
  if (index < count) return index;
  // Beside the last plate of a row that is not full, or of the only one: the nearest of all plates.
  let nearest = 0;
  let best = Number.POSITIVE_INFINITY;
  for (let plate = 0; plate < count; plate += 1) {
    const distance = Math.hypot(x - plateCenterX(workspace, plate), z - plateCenterZ(workspace, plate));
    if (distance < best - 1e-9) {
      best = distance;
      nearest = plate;
    }
  }
  return nearest;
}

/** The plate a body stands on: the one under the middle of its footprint. */
export function plateOfShape(workspace: PlateWorkspace, shape: WorkplaneShape): number {
  if (plateCount(workspace) <= 1) return 0;
  const footprint = shapeBedFootprint(shape);
  return plateIndexAt(workspace, (footprint.minX + footprint.maxX) / 2, (footprint.minZ + footprint.maxZ) / 2);
}

/** How far a body's plate lies from the first one, on X: what the inspector takes off its X. */
export function plateOffsetOfShape(workspace: PlateWorkspace, shape: WorkplaneShape): number {
  return plateCenterX(workspace, plateOfShape(workspace, shape));
}

/** The same on Z: 0 for a body on a plate of the first row. */
export function plateOffsetZOfShape(workspace: PlateWorkspace, shape: WorkplaneShape): number {
  return plateCenterZ(workspace, plateOfShape(workspace, shape));
}

/** The bodies of plate `index`, moved onto the first plate's spot: what a file of that plate alone holds. */
export function shapesOnPlateFrame(workspace: PlateWorkspace, shapes: readonly WorkplaneShape[], index: number): WorkplaneShape[] {
  return shapesOnPlate(workspace, shapes, index).map((shape) => shapeMovedBetweenPlates(workspace, shape, index, 0));
}

/** The middles of the plates (x, z) for the layer check when the design has more than one, else null (round 23). */
export function layerCheckPlateCenters(workspace: PlateWorkspace): Array<[number, number]> | null {
  const count = plateCount(workspace);
  return count > 1 ? Array.from({ length: count }, (_, index) => [plateCenterX(workspace, index), plateCenterZ(workspace, index)]) : null;
}

export function shapesOnPlate(workspace: PlateWorkspace, shapes: readonly WorkplaneShape[], index: number): WorkplaneShape[] {
  return shapes.filter((shape) => plateOfShape(workspace, shape) === index);
}

/**
 * Which plates count as hidden (Discussion #3339): a plate is hidden when at least one shape stands on it
 * and every shape on it is hidden. Empty or partially hidden plates are not hidden.
 */
export function hiddenPlates(workspace: PlateWorkspace, shapes: readonly WorkplaneShape[]): boolean[] {
  const count = plateCount(workspace);
  if (!shapes.some((shape) => shape.hidden)) return Array.from({ length: count }, () => false);
  const total = Array.from({ length: count }, () => 0);
  const hidden = Array.from({ length: count }, () => 0);
  for (const shape of shapes) {
    const plate = plateOfShape(workspace, shape);
    total[plate] += 1;
    if (shape.hidden) hidden[plate] += 1;
  }
  return total.map((n, index) => n > 0 && hidden[index] === n);
}

/** Whether plate `index` has at least one shape and every shape on it is hidden. */
export function isPlateHidden(workspace: PlateWorkspace, shapes: readonly WorkplaneShape[], index: number): boolean {
  const count = plateCount(workspace);
  if (index < 0 || index >= count) return false;
  let total = 0;
  for (const shape of shapes) {
    if (plateOfShape(workspace, shape) !== index) continue;
    if (!shape.hidden) return false;
    total += 1;
  }
  return total > 0;
}

/**
 * Which plate surfaces (grid, edge, label) disappear in the 3D view (Discussion #3339):
 * hidden plates vanish only when the design has more than one plate. With a single plate the
 * surface always stays, so hiding the only body with Ctrl+H does not make the workplane vanish.
 */
export function hiddenPlateSurfaces(workspace: PlateWorkspace, shapes: readonly WorkplaneShape[]): boolean[] {
  if (plateCount(workspace) <= 1) return [false];
  return hiddenPlates(workspace, shapes);
}

export type PlateHideResult = {
  shapes: WorkplaneShape[];
  selectedIds: string[];
  /** Whether the plate's shapes were hidden (true) or shown (false). */
  hidden: boolean;
  /** How many shapes actually changed their `hidden` flag. */
  changed: number;
  /** True when no shape stands on the target plate. */
  empty: boolean;
};

/**
 * Hides or shows every shape on plate `index` in one undo step (Discussion #3339).
 * Without `forceHidden`, hides all shapes on the plate unless every shape on it is already hidden,
 * in which case it shows all of them (including ones previously hidden individually).
 * Hidden shapes are removed from the selection.
 */
export function plateHiddenToggled(
  workspace: PlateWorkspace,
  shapes: readonly WorkplaneShape[],
  selectedIds: readonly string[],
  index: number,
  forceHidden?: boolean,
): PlateHideResult {
  const count = plateCount(workspace);
  if (index < 0 || index >= count) {
    return { shapes: [...shapes], selectedIds: [...selectedIds], hidden: false, changed: 0, empty: true };
  }
  const onPlate = shapesOnPlate(workspace, shapes, index);
  if (onPlate.length === 0) {
    return { shapes: [...shapes], selectedIds: [...selectedIds], hidden: false, changed: 0, empty: true };
  }
  const allHidden = onPlate.every((shape) => Boolean(shape.hidden));
  const hide = forceHidden ?? !allHidden;
  const targets = new Set(onPlate.map((shape) => shape.id));
  let changed = 0;
  const nextShapes = shapes.map((shape) => {
    if (!targets.has(shape.id) || Boolean(shape.hidden) === hide) return shape;
    changed += 1;
    return { ...shape, hidden: hide };
  });
  const nextSelectedIds = hide ? selectedIds.filter((id) => !targets.has(id)) : [...selectedIds];
  return { shapes: nextShapes, selectedIds: nextSelectedIds, hidden: hide, changed, empty: false };
}

export type OtherPlatesHideResult = {
  shapes: WorkplaneShape[];
  selectedIds: string[];
  /** True when the other plates were hidden (isolating `active`), false when they were shown again. */
  hidden: boolean;
  /** How many shapes actually changed their `hidden` flag. */
  changed: number;
  /** True when no shapes stand on any other plate (and `active` did not need unhiding). */
  noOthers: boolean;
};

/**
 * Shift+click on the plate eye (Discussion #3339): hides all shapes on every other plate while leaving
 * `active` as it is — unless `active` itself is completely hidden, in which case `active` is shown too.
 * When every shape on all other plates is already hidden (and `active` is not hidden), brings the other
 * plates back (unless `forceHide` is true). Hidden shapes are removed from the selection.
 */
export function otherPlatesHiddenToggled(
  workspace: PlateWorkspace,
  shapes: readonly WorkplaneShape[],
  selectedIds: readonly string[],
  active: number,
  forceHide = false,
): OtherPlatesHideResult {
  const count = plateCount(workspace);
  if (active < 0 || active >= count) {
    return { shapes: [...shapes], selectedIds: [...selectedIds], hidden: false, changed: 0, noOthers: true };
  }
  const activeIds = new Set<string>();
  const otherIds = new Set<string>();
  let activeHiddenCount = 0;
  let otherHiddenCount = 0;
  for (const shape of shapes) {
    if (plateOfShape(workspace, shape) === active) {
      activeIds.add(shape.id);
      if (shape.hidden) activeHiddenCount += 1;
    } else {
      otherIds.add(shape.id);
      if (shape.hidden) otherHiddenCount += 1;
    }
  }
  const activeHidden = activeIds.size > 0 && activeHiddenCount === activeIds.size;
  const allOthersHidden = otherIds.size > 0 && otherHiddenCount === otherIds.size;
  if (otherIds.size === 0 && !activeHidden) {
    return { shapes: [...shapes], selectedIds: [...selectedIds], hidden: false, changed: 0, noOthers: true };
  }
  const hideOthers = forceHide || !allOthersHidden || activeHidden;
  let changed = 0;
  const nextShapes = shapes.map((shape) => {
    if (otherIds.has(shape.id)) {
      if (Boolean(shape.hidden) === hideOthers) return shape;
      changed += 1;
      return { ...shape, hidden: hideOthers };
    }
    if (hideOthers && activeHidden && activeIds.has(shape.id)) {
      if (!shape.hidden) return shape;
      changed += 1;
      return { ...shape, hidden: false };
    }
    return shape;
  });
  const nextSelectedIds = hideOthers ? selectedIds.filter((id) => !otherIds.has(id)) : [...selectedIds];
  return { shapes: nextShapes, selectedIds: nextSelectedIds, hidden: hideOthers, changed, noOthers: false };
}

/** How far all plates reach on X, from the first one's left edge to the last one's right edge. */
export function platesExtentX(workspace: PlateWorkspace): { minX: number; maxX: number } {
  const half = workspace.width / 2;
  return { minX: -half, maxX: (Math.min(plateCount(workspace), platesPerRow(workspace)) - 1) * platePitch(workspace) + half };
}

/** How far all plates reach on Z, from the first row's back edge to the last row's front edge. */
export function platesExtentZ(workspace: PlateWorkspace): { minZ: number; maxZ: number } {
  const half = workspace.depth / 2;
  return { minZ: -half, maxZ: plateCenterZ(workspace, plateCount(workspace) - 1) + half };
}

/**
 * A point on the plate floor kept within reach of all plates, not only the first (Discussion #2323): a note or a
 * measuring point set beside the bodies on plate 2 was pulled back to the first plate's right edge.
 */
export function clampToPlates(workspace: PlateWorkspace, x: number, z: number): { x: number; z: number } {
  const { minX, maxX } = platesExtentX(workspace);
  const { minZ, maxZ } = platesExtentZ(workspace);
  return { x: Math.min(maxX, Math.max(minX, x)), z: Math.min(maxZ, Math.max(minZ, z)) };
}

/** Whether the floor point lies on one of the plates, not in a gap between them or beyond them. */
export function isPointOnAnyPlate(workspace: PlateWorkspace, x: number, z: number): boolean {
  const index = plateIndexAt(workspace, x, z);
  return Math.abs(x - plateCenterX(workspace, index)) <= workspace.width / 2
    && Math.abs(z - plateCenterZ(workspace, index)) <= workspace.depth / 2;
}

/** The plate under the middle of all the bodies together; 0 with one plate or no bodies. */
export function plateOfShapes(workspace: PlateWorkspace, shapes: readonly WorkplaneShape[]): number {
  if (plateCount(workspace) <= 1 || shapes.length === 0) return 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const shape of shapes) {
    const footprint = shapeBedFootprint(shape);
    minX = Math.min(minX, footprint.minX);
    maxX = Math.max(maxX, footprint.maxX);
    minZ = Math.min(minZ, footprint.minZ);
    maxZ = Math.max(maxZ, footprint.maxZ);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minZ)) return 0;
  return plateIndexAt(workspace, (minX + maxX) / 2, (minZ + maxZ) / 2);
}

/**
 * The middle of the plate the bodies stand on, on X and Z: where a circle pattern turns round when no centre is given,
 * as the Pattern window starts (the origin, the first plate's middle, with one plate).
 */
export function plateMiddleOfShapes(workspace: PlateWorkspace, shapes: readonly WorkplaneShape[]): { x: number; z: number } {
  const index = plateOfShapes(workspace, shapes);
  return { x: plateCenterX(workspace, index), z: plateCenterZ(workspace, index) };
}

/** What the plates `from` to `to` cover together, on X and Z. */
export function platesBounds(workspace: PlateWorkspace, from: number, to: number) {
  const bounds = { minX: Number.POSITIVE_INFINITY, maxX: Number.NEGATIVE_INFINITY, minZ: Number.POSITIVE_INFINITY, maxZ: Number.NEGATIVE_INFINITY };
  for (let index = from; index <= to; index += 1) {
    const x = plateCenterX(workspace, index);
    const z = plateCenterZ(workspace, index);
    bounds.minX = Math.min(bounds.minX, x - workspace.width / 2);
    bounds.maxX = Math.max(bounds.maxX, x + workspace.width / 2);
    bounds.minZ = Math.min(bounds.minZ, z - workspace.depth / 2);
    bounds.maxZ = Math.max(bounds.maxZ, z + workspace.depth / 2);
  }
  return bounds;
}

/** A body moved by `dx` and `dz`; the parts of a group sit relative to it and move along. */
export function shapeMovedBy(shape: WorkplaneShape, dx: number, dz: number): WorkplaneShape {
  const clean = (value: number) => (Math.abs(value) < 1e-9 ? 0 : Math.round(value * 1e6) / 1e6);
  return {
    ...shape,
    ...(Math.abs(dx) < 1e-9 ? {} : { x: clean(shape.x + dx) }),
    ...(Math.abs(dz) < 1e-9 ? {} : { z: clean(shape.z + dz) }),
  };
}

/**
 * Copied bodies moved from the plate they stand on - the one under the middle of all of them - to the same spot on
 * the first plate. That is how a copy goes onto the clipboard, so pasting can put it on the plate you are on, in this
 * design or another one (Discussion #2124), as an import does (#1514).
 */
export function shapesOntoFirstPlate(workspace: PlateWorkspace, shapes: WorkplaneShape[]): WorkplaneShape[] {
  const index = plateOfShapes(workspace, shapes);
  if (index <= 0) return shapes;
  const dx = plateCenterX(workspace, index);
  const dz = plateCenterZ(workspace, index);
  return shapes.map((shape) => shapeMovedBy(shape, -dx, -dz));
}

/** A body moved from plate `from` to the same spot on plate `to`, the plates of `after` when they are laid out anew. */
function shapeMovedBetweenPlates(workspace: PlateWorkspace, shape: WorkplaneShape, from: number, to: number, after = workspace): WorkplaneShape {
  const dx = plateCenterX(after, to) - plateCenterX(workspace, from);
  const dz = plateCenterZ(after, to) - plateCenterZ(workspace, from);
  return Math.abs(dx) < 1e-9 && Math.abs(dz) < 1e-9 ? shape : shapeMovedBy(shape, dx, dz);
}

/**
 * The bodies that do not fit their plate, each measured against the plate it stands on: past its edges, or
 * taller than the build height counted from the lowest body on the same plate, as a slicer sets each plate
 * down on its own. The overhangs name the bodies as they are, not moved.
 */
export function plateOverhangs(
  shapes: readonly WorkplaneShape[],
  workspace: PlateWorkspace,
  printer: { width: number; depth: number; height?: number; round?: boolean },
): BedOverhang[] {
  const count = plateCount(workspace);
  if (count <= 1) return bedOverhangs(shapes, printer.width, printer.depth, printer.height, printer.round);
  const byPlate = new Map<number, WorkplaneShape[]>();
  for (const shape of shapes) {
    const index = plateOfShape(workspace, shape);
    const onPlate = byPlate.get(index);
    if (onPlate) onPlate.push(shape);
    else byPlate.set(index, [shape]);
  }
  const result: BedOverhang[] = [];
  for (const [index, onPlate] of [...byPlate.entries()].sort((a, b) => a[0] - b[0])) {
    const ox = plateCenterX(workspace, index);
    const oz = plateCenterZ(workspace, index);
    for (const overhang of bedOverhangs(onPlate, printer.width, printer.depth, printer.height, printer.round, ox, oz)) {
      result.push(overhang);
    }
  }
  return result;
}

/** One more plate at the end, or null when the design holds as many as it can. */
export function platesWithAdded(workspace: PlateWorkspace, name = ""): string[] | null {
  const count = plateCount(workspace);
  if (count >= MAX_BUILD_PLATES) return null;
  const names = Array.from({ length: count }, (_, index) => plateName(workspace, index));
  return [...names, sliceStartSafe(name.trim(), MAX_PLATE_NAME_LENGTH)];
}

export function platesRenamed(workspace: PlateWorkspace, index: number, name: string): string[] {
  const names = Array.from({ length: plateCount(workspace) }, (_, i) => plateName(workspace, i));
  if (index >= 0 && index < names.length) names[index] = sliceStartSafe(name.trim(), MAX_PLATE_NAME_LENGTH);
  return names;
}

/** A plate's place in the row after the plates were reordered: `order[newIndex] = oldIndex`. */
function reorderedShapes(workspace: PlateWorkspace, shapes: readonly WorkplaneShape[], order: readonly number[]): WorkplaneShape[] {
  const newIndexOf = new Map(order.map((oldIndex, newIndex) => [oldIndex, newIndex]));
  return shapes.map((shape) => {
    const from = plateOfShape(workspace, shape);
    const to = newIndexOf.get(from);
    return to === undefined ? shape : shapeMovedBetweenPlates(workspace, shape, from, to);
  });
}

/** Plate `from` moved to the place of plate `to`, its bodies with it; the plates between move up one. */
export function platesMoved(workspace: PlateWorkspace, shapes: readonly WorkplaneShape[], from: number, to: number) {
  const count = plateCount(workspace);
  const order = Array.from({ length: count }, (_, index) => index);
  if (from < 0 || from >= count || to < 0 || to >= count || from === to) return { plates: [...(workspace.plates ?? [""])], shapes: [...shapes] };
  const [moved] = order.splice(from, 1);
  order.splice(to, 0, moved);
  const names = order.map((oldIndex) => plateName(workspace, oldIndex));
  return { plates: names, shapes: reorderedShapes(workspace, shapes, order) };
}

/**
 * The design without plate `index`. Its bodies either go onto the first remaining plate at the same spot
 * (`"move"`) or are removed (`"delete"`); the plates after it move up one, with their bodies. The first plate
 * can go as well while there are others: the next one then lies at the origin.
 */
export function platesRemoved(workspace: PlateWorkspace, shapes: readonly WorkplaneShape[], index: number, bodies: "move" | "delete") {
  const count = plateCount(workspace);
  if (count <= 1 || index < 0 || index >= count) return { plates: workspace.plates ? [...workspace.plates] : undefined, shapes: [...shapes], removedIds: [] as string[] };
  const names = Array.from({ length: count }, (_, i) => plateName(workspace, i)).filter((_, i) => i !== index);
  const target = index === 0 ? 1 : 0;
  const removedIds: string[] = [];
  const kept: WorkplaneShape[] = [];
  for (const shape of shapes) {
    const from = plateOfShape(workspace, shape);
    if (from === index) {
      if (bodies === "delete") {
        removedIds.push(shape.id);
        continue;
      }
      // The first remaining plate: plate 1, or plate 2 when plate 1 itself goes; it then lies at the origin.
      const newIndex = target > index ? target - 1 : target;
      kept.push(shapeMovedBetweenPlates(workspace, shape, from, newIndex));
      continue;
    }
    const newIndex = from > index ? from - 1 : from;
    kept.push(shapeMovedBetweenPlates(workspace, shape, from, newIndex));
  }
  return { plates: normalizePlateNames(names), shapes: kept, removedIds };
}

/** The bodies `ids` put onto plate `target` at the same spot on it. */
export function shapesMovedToPlate(workspace: PlateWorkspace, shapes: readonly WorkplaneShape[], ids: ReadonlySet<string>, target: number): WorkplaneShape[] {
  const index = Math.max(0, Math.min(plateCount(workspace) - 1, target));
  return shapes.map((shape) => {
    if (!ids.has(shape.id)) return shape;
    return shapeMovedBetweenPlates(workspace, shape, plateOfShape(workspace, shape), index);
  });
}

/** Whether the plates the design has lie where they did: the same size and the same rows. */
export function platesLieAlike(before: PlateWorkspace, after: PlateWorkspace): boolean {
  return Array.from({ length: plateCount(before) }, (_, index) => index)
    .every((index) => plateCenterX(before, index) === plateCenterX(after, index) && plateCenterZ(before, index) === plateCenterZ(after, index));
}

/**
 * Whether changing the workspace from `before` to `after` changes the build-plate layout for the undo history:
 * only when multiple plates are present and at least one plate's centre moves (a visible row or size change),
 * so no-op `platesPerRow` updates do not record empty undo steps.
 */
export function plateLayoutChangesHistory(before: PlateWorkspace, after: PlateWorkspace): boolean {
  return plateCount(before) > 1 && plateCount(after) > 1 && !platesLieAlike(before, after);
}

/**
 * When the plates change size (another printer) or stand in other rows, the middles of the plates move: the
 * bodies on the plates after the first move with theirs, so each keeps its spot on its own plate.
 */
export function shapesAfterPlateResize(before: PlateWorkspace, after: PlateWorkspace, shapes: readonly WorkplaneShape[]): WorkplaneShape[] {
  if (plateCount(before) <= 1 || platesLieAlike(before, after)) return [...shapes];
  return shapes.map((shape) => {
    const index = plateOfShape(before, shape);
    return index === 0 ? shape : shapeMovedBetweenPlates(before, shape, index, index, after);
  });
}

/**
 * Whether Arrange on plates packs a body as a part of its own: not a locked one (Lock), not a hidden one (it is not
 * printed) and not a loose hole (it goes with the body it cuts). Rulers, notes and pictures are no bodies at all.
 */
export function packedOnItsOwn(shape: WorkplaneShape) {
  return !isNonSolidShape(shape) && !shape.locked && !shape.hidden && !shape.hole;
}

export type PlatePacking = {
  /** The bodies set down, each moved so its footprint lies where it was packed. */
  shapes: WorkplaneShape[];
  /** How many plates the design needs afterwards: at least as many as it had. */
  plateCount: number;
  /** Bodies that did not fit: larger than a plate, or past the last plate the design can hold. They stay where they were. */
  leftOver: string[];
  /** Those of `leftOver` that would fit a plate but found no room left on the plates they could go to. */
  noRoom: string[];
};

/**
 * "Arrange on plates": the bodies `ids` laid out row by row from the plates' back left corner, the largest
 * first, PLATE_PACK_MARGIN apart and from the edges, onto the plates in turn and onto new ones while the
 * design can hold more. A round plate packs into the square inside its circle. The bodies keep their
 * turn and height; only where they stand on the plate changes. With `onto` only those plates are filled,
 * in that order, and with `bed` only the printer's bed in the middle of each plate (Discussion #2242).
 * A hidden body is not printed and stays where it is; a loose hole is no part of its own: it goes with the chosen
 * body it lies over most, else it stays (round 30). A body left over stays where it is, and the others are packed
 * round it, as round a locked one.
 */
export function packOntoPlates(
  workspace: PlateWorkspace,
  shapes: readonly WorkplaneShape[],
  ids: ReadonlySet<string>,
  options: { round?: boolean; margin?: number; onto?: readonly number[]; bed?: { width: number; depth: number } } = {},
): PlatePacking {
  const margin = options.margin ?? PLATE_PACK_MARGIN;
  const area = options.bed ?? workspace;
  const usableWidth = options.round ? area.width * Math.SQRT1_2 : area.width;
  const usableDepth = options.round ? area.width * Math.SQRT1_2 : area.depth;
  const solid = shapes.filter((shape) => ids.has(shape.id) && !isNonSolidShape(shape));
  // A locked body holds still (Lock), and so does every body that is not being arranged: each stays where it
  // is, and the others are packed round it, not on top of it (round 23).
  const chosen = solid.filter(packedOnItsOwn);
  const looseHoles = solid.filter((shape) => shape.hole && !shape.locked && !shape.hidden);
  const baseHeld = shapes
    .filter((shape) => !isNonSolidShape(shape) && !shape.hidden && (!ids.has(shape.id) || shape.locked))
    .map((shape) => shapeBedFootprint(shape));
  const overlap = (a: BedFootprint, b: BedFootprint) => Math.max(0, Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX)) * Math.max(0, Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ));
  const own = chosen.map((shape) => ({ shape, footprint: shapeBedFootprint(shape) }));
  // A loose hole travels with the chosen body it lies over most, and the room it takes past that body's edge is
  // packed with it: left out, a neighbour was packed into it and cut on export.
  const hostOf = new Map<string, string>();
  const holeFootprints = new Map<string, BedFootprint>();
  for (const hole of looseHoles) {
    const footprint = shapeBedFootprint(hole);
    holeFootprints.set(hole.id, footprint);
    let best: { id: string; area: number } | null = null;
    for (const item of own) {
      const area = overlap(footprint, item.footprint);
      if (area > 0 && (!best || area > best.area)) best = { id: item.shape.id, area };
    }
    if (best) hostOf.set(hole.id, best.id);
    else baseHeld.push(footprint);
  }
  const sized = own.map(({ shape, footprint: bodyFootprint }) => {
    const footprint = { ...bodyFootprint };
    for (const [holeId, host] of hostOf) {
      if (host !== shape.id) continue;
      const hole = holeFootprints.get(holeId) as BedFootprint;
      footprint.minX = Math.min(footprint.minX, hole.minX);
      footprint.maxX = Math.max(footprint.maxX, hole.maxX);
      footprint.minZ = Math.min(footprint.minZ, hole.minZ);
      footprint.maxZ = Math.max(footprint.maxZ, hole.maxZ);
    }
    return { shape, footprint, width: footprint.maxX - footprint.minX, depth: footprint.maxZ - footprint.minZ };
  });
  // Deepest first, then widest: rows fill evenly and a long part does not end up alone on a plate.
  sized.sort((a, b) => b.depth - a.depth || b.width - a.width || a.shape.id.localeCompare(b.shape.id));
  const tooLarge = new Set(sized.filter((item) => item.width > usableWidth - 2 * margin + 1e-6 || item.depth > usableDepth - 2 * margin + 1e-6).map((item) => item.shape.id));
  // What stays where it is: too large for a plate, or without room; the others are packed round it.
  const stays = new Set(tooLarge);
  const order = options.onto ?? Array.from({ length: MAX_BUILD_PLATES }, (_, index) => index);
  // One pass of the packing round `held`. A body that finds no room stays where it is, so a body packed before it may
  // now stand on it: then the packing runs again with it held as well (round 30).
  const pack = (held: readonly BedFootprint[]) => {
    const placed = new Map<string, { dx: number; dz: number }>();
    const noRoom: string[] = [];
    let step = 0;
    let plate = order[0];
    let cursorX = margin;
    let rowTop = margin;
    let rowDepth = 0;
    let usedPlates = plateCount(workspace);
    for (const item of sized) {
      if (stays.has(item.shape.id)) continue;
      let left = 0;
      let back = 0;
      const before = { step, plate, cursorX, rowTop, rowDepth };
      for (;;) {
        if (cursorX + item.width > usableWidth - margin + 1e-6) {
          cursorX = margin;
          // At least 1 mm on: with no gap and nothing in the row, a body in the way would hold it here for ever.
          rowTop += Math.max(rowDepth + margin, 1);
          rowDepth = 0;
        }
        if (rowTop + item.depth > usableDepth - margin + 1e-6) {
          step += 1;
          plate = order[step];
          cursorX = margin;
          rowTop = margin;
          rowDepth = 0;
        }
        if (step >= order.length) break;
        // From the plate's back left corner (smallest X and Z), in the frame of plate `plate`.
        const plateLeft = plateCenterX(workspace, plate) - usableWidth / 2;
        left = plateLeft + cursorX;
        back = plateCenterZ(workspace, plate) - usableDepth / 2 + rowTop;
        // Past a locked body in the way, keeping the gap to it; then the row, or the plate, may run out.
        let past = -Infinity;
        for (const footprint of held) {
          if (left < footprint.maxX + margin - 1e-6 && left + item.width > footprint.minX - margin + 1e-6
            && back < footprint.maxZ + margin - 1e-6 && back + item.depth > footprint.minZ - margin + 1e-6) {
            past = Math.max(past, footprint.maxX + margin);
          }
        }
        if (past === -Infinity) break;
        cursorX = past - plateLeft;
      }
      if (step >= order.length) {
        // No room left for this one: the smaller ones after it go on where the packing stood.
        ({ step, plate, cursorX, rowTop, rowDepth } = before);
        noRoom.push(item.shape.id);
        continue;
      }
      placed.set(item.shape.id, { dx: left - item.footprint.minX, dz: back - item.footprint.minZ });
      cursorX += item.width + margin;
      rowDepth = Math.max(rowDepth, item.depth);
      usedPlates = Math.max(usedPlates, plate + 1);
    }
    return { placed, noRoom, usedPlates };
  };
  const heldWith = () => [...baseHeld, ...sized.filter((item) => stays.has(item.shape.id)).map((item) => item.footprint)];
  let packing = pack(heldWith());
  // Each pass holds at least one more body, so this ends.
  while (packing.noRoom.some((id) => !stays.has(id))) {
    for (const id of packing.noRoom) stays.add(id);
    packing = pack(heldWith());
  }
  const { placed, usedPlates } = packing;
  const leftOver = sized.filter((item) => stays.has(item.shape.id)).map((item) => item.shape.id);
  const noRoom = leftOver.filter((id) => !tooLarge.has(id));
  // A loose hole goes with the chosen body it lies over most; if that host stayed, the hole stays with it
  // (and its room is already held in that host's footprint).
  for (const hole of looseHoles) {
    const hostId = hostOf.get(hole.id);
    const hostMove = hostId ? placed.get(hostId) : undefined;
    if (hostMove) placed.set(hole.id, hostMove);
  }
  const clean = (value: number) => (Math.abs(value) < 1e-9 ? 0 : Math.round(value * 1e6) / 1e6);
  return {
    shapes: shapes.map((shape) => {
      const move = placed.get(shape.id);
      return move ? { ...shape, x: clean(shape.x + move.dx), z: clean(shape.z + move.dz) } : shape;
    }),
    plateCount: Math.min(MAX_BUILD_PLATES, usedPlates),
    leftOver,
    noRoom,
  };
}

/**
 * The plates no solid body stands on, as if the design had all it can hold: a body past its last plate stands where a
 * new one would go. Rulers, notes and pictures take no plate, as Arrange on plates packs over them.
 */
function platesFree(workspace: PlateWorkspace, shapes: readonly WorkplaneShape[]): number[] {
  const all = { ...workspace, plates: Array<string>(MAX_BUILD_PLATES).fill("") };
  const taken = new Set(shapes.filter((shape) => !isNonSolidShape(shape)).map((shape) => plateOfShape(all, shape)));
  return Array.from({ length: MAX_BUILD_PLATES }, (_, index) => index).filter((index) => !taken.has(index));
}

/**
 * How many plates bodies of their own could still take beside `shapes` (Split to fit the printer, Discussion #2242),
 * or null where the plates, the workplane's size, are smaller than `bed`.
 */
export function freePlates(workspace: PlateWorkspace, shapes: readonly WorkplaneShape[], bed: { width: number; depth: number }): number | null {
  return workspace.width < bed.width - 1e-6 || workspace.depth < bed.depth - 1e-6 ? null : platesFree(workspace, shapes).length;
}

/**
 * The bodies `ids`, each in the middle of a plate of its own (Discussion #2242): the plates nothing stands on, in order,
 * then new ones at the end. A body is turned to the nearest quarter, and a quarter more where it fits `bed` only that
 * way. The bodies moved, the names of the plates the design then has and the plates the bodies took, or null when it
 * cannot hold a plate for each body or one fits the bed neither way.
 */
export function shapesOntoOwnPlates(
  workspace: PlateWorkspace,
  shapes: readonly WorkplaneShape[],
  ids: readonly string[],
  bed: { width: number; depth: number; round?: boolean },
): { shapes: WorkplaneShape[]; plates: string[]; used: number[] } | null {
  const own = new Set(ids);
  const used = platesFree(workspace, shapes.filter((shape) => !own.has(shape.id))).slice(0, ids.length);
  if (used.length < ids.length) return null;
  const plates = Array.from({ length: Math.max(plateCount(workspace), used[used.length - 1] + 1) }, (_, index) => plateName(workspace, index));
  const after = { ...workspace, plates };
  const placed = new Map<string, WorkplaneShape>();
  for (const [index, id] of ids.entries()) {
    const shape = shapes.find((candidate) => candidate.id === id);
    if (!shape) return null;
    // In the middle of the first plate, the first of the two turns that fits the bed; a hidden body is measured as shown.
    const quarter = Math.round(shape.rotation / 90) * 90;
    const centred = [quarter, quarter + 90].map((rotation) => {
      const turned = { ...shape, rotation: normalizeDegrees(rotation) };
      const footprint = shapeBedFootprint(turned);
      return shapeMovedBy(turned, -(footprint.minX + footprint.maxX) / 2, -(footprint.minZ + footprint.maxZ) / 2);
    }).find((candidate) => bedOverhangs([{ ...candidate, hidden: false }], bed.width, bed.depth, undefined, bed.round, 0, 0, false).length === 0);
    if (!centred) return null;
    placed.set(id, shapeMovedBy(centred, plateCenterX(after, used[index]), plateCenterZ(after, used[index])));
  }
  return { shapes: shapes.map((shape) => placed.get(shape.id) ?? shape), plates, used };
}

/**
 * The bodies `pieces` each on a plate of its own (shapesOntoOwnPlates), and their `parts` (keys, clips, strips) packed
 * on the bed round them, onto the same plates, then onto the plates nothing else stands on, new ones among them; a part
 * too long to pack as it lies is packed turned a quarter, or else takes a plate of its own. Null when the design cannot
 * hold the plates: no part is left where it was.
 */
export function piecesOntoOwnPlates(
  workspace: PlateWorkspace,
  shapes: readonly WorkplaneShape[],
  pieces: readonly string[],
  parts: readonly string[],
  bed: { width: number; depth: number; round?: boolean },
): { shapes: WorkplaneShape[]; plates: string[] } | null {
  const partIds = new Set(parts);
  // The parts still lie where the plate was: they take no plate.
  const own = shapesOntoOwnPlates(workspace, shapes.filter((shape) => !partIds.has(shape.id)), pieces, bed);
  if (!own) return null;
  const withPlates = { ...workspace, plates: own.plates };
  const onto = [...own.used, ...platesFree(withPlates, own.shapes)];
  const moved = new Map(own.shapes.map((shape) => [shape.id, shape]));
  const names = (count: number) => Array.from({ length: count }, (_, index) => plateName(withPlates, index));
  // The parts of a plate turned at an angle are squared as the pieces are.
  const squared = (shape: WorkplaneShape) => (partIds.has(shape.id) ? { ...shape, rotation: normalizeDegrees(Math.round(shape.rotation / 90) * 90) } : shape);
  let packed = packOntoPlates(withPlates, shapes.map((shape) => moved.get(shape.id) ?? squared(shape)), partIds, { round: bed.round, onto, bed });
  if (packed.leftOver.length) {
    const left = new Set(packed.leftOver);
    const turned = packed.shapes.map((shape) => (left.has(shape.id) ? { ...shape, rotation: normalizeDegrees(shape.rotation + 90) } : shape));
    packed = packOntoPlates({ ...workspace, plates: names(packed.plateCount) }, turned, left, { round: bed.round, onto, bed });
  }
  if (!packed.leftOver.length) return { shapes: packed.shapes, plates: names(packed.plateCount) };
  return shapesOntoOwnPlates({ ...workspace, plates: names(packed.plateCount) }, packed.shapes, packed.leftOver, bed);
}

/**
 * The warning's "Move onto the plate" (Discussion #2622): each body is packed onto its own plate, or a later one where
 * that is full, rather than all onto one. The gap shrinks for a body that only just fits the plate, for that one alone.
 */
export function packBackOntoPlates(
  workspace: PlateWorkspace,
  shapes: readonly WorkplaneShape[],
  ids: ReadonlySet<string>,
  options: { round?: boolean } = {},
): PlatePacking {
  const width = options.round ? workspace.width * Math.SQRT1_2 : workspace.width;
  const depth = options.round ? workspace.width * Math.SQRT1_2 : workspace.depth;
  const chosen = shapes.filter((shape) => ids.has(shape.id) && packedOnItsOwn(shape));
  const looseHoles = shapes.filter((shape) => ids.has(shape.id) && !isNonSolidShape(shape) && shape.hole && !shape.locked && !shape.hidden);
  const overlap = (a: BedFootprint, b: BedFootprint) => Math.max(0, Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX)) * Math.max(0, Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ));
  const bodyFootprints = new Map(chosen.map((shape) => [shape.id, shapeBedFootprint(shape)]));
  const hostFootprints = new Map(chosen.map((shape) => [shape.id, { ...bodyFootprints.get(shape.id)! }]));
  const holesOfHost = new Map<string, string[]>();
  for (const hole of looseHoles) {
    const holeFootprint = shapeBedFootprint(hole);
    let best: { id: string; area: number } | null = null;
    for (const shape of chosen) {
      const area = overlap(holeFootprint, bodyFootprints.get(shape.id)!);
      if (area > 0 && (!best || area > best.area)) best = { id: shape.id, area };
    }
    if (best) {
      const list = holesOfHost.get(best.id);
      if (list) list.push(hole.id);
      else holesOfHost.set(best.id, [hole.id]);
      const combined = hostFootprints.get(best.id)!;
      combined.minX = Math.min(combined.minX, holeFootprint.minX);
      combined.maxX = Math.max(combined.maxX, holeFootprint.maxX);
      combined.minZ = Math.min(combined.minZ, holeFootprint.minZ);
      combined.maxZ = Math.max(combined.maxZ, holeFootprint.maxZ);
    }
  }
  // The widest gap a body can keep to the plate's edges: the usual one, less for one that only just fits.
  const gapFor = (shape: WorkplaneShape) => {
    const footprint = hostFootprints.get(shape.id) ?? shapeBedFootprint(shape);
    return Math.max(0, Math.min(PLATE_PACK_MARGIN, (width - (footprint.maxX - footprint.minX)) / 2, (depth - (footprint.maxZ - footprint.minZ)) / 2));
  };
  const home = new Map(chosen.map((shape) => [shape.id, plateOfShape(workspace, shape)]));
  let result: PlatePacking = { shapes: [...shapes], plateCount: plateCount(workspace), leftOver: [], noRoom: [] };
  for (const plate of [...new Set(home.values())].sort((a, b) => a - b)) {
    const own = chosen.filter((shape) => home.get(shape.id) === plate);
    const onto = Array.from({ length: MAX_BUILD_PLATES - plate }, (_, index) => plate + index);
    // Those with the usual gap together, then each tight one by itself with its own.
    const batches = [own.filter((shape) => gapFor(shape) >= PLATE_PACK_MARGIN), ...own.filter((shape) => gapFor(shape) < PLATE_PACK_MARGIN).map((shape) => [shape])];
    for (const batch of batches) {
      if (!batch.length) continue;
      const grown = { ...workspace, plates: Array.from({ length: result.plateCount }, (_, index) => workspace.plates?.[index] ?? "") };
      const batchIds = new Set(batch.flatMap((shape) => [shape.id, ...(holesOfHost.get(shape.id) ?? [])]));
      const packed = packOntoPlates(grown, result.shapes, batchIds, { round: options.round, onto, margin: gapFor(batch[0]) });
      result = {
        shapes: packed.shapes,
        plateCount: Math.max(result.plateCount, packed.plateCount),
        leftOver: [...result.leftOver, ...packed.leftOver],
        noRoom: [...result.noRoom, ...packed.noRoom],
      };
    }
  }
  return result;
}
