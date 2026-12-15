import { gridfinityCompartments, gridfinityDividerPositionPatch, gridfinityDividerPositions, gridfinityDividerPositionsEqual, gridfinityPartPositionPatch, gridfinityPartPositions, gridfinityPartWalls, gridfinityPlan, type GridfinityAxis, type GridfinityShapeFields } from "@/lib/gridfinityGeometry";
import { bodyLocked } from "@/lib/shapeLock";
import { shapeOverallFootprintDimensions } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A Gridfinity bin's dividers dragged in the view (Discussion #1799), as Hollow's dividers by hand are: a grip on each
 * divider from wall to wall and on each wall between the parts of a split compartment, and every compartment's size
 * between the faces round it. All in the bin's own frame: x across and z deep from the middle, y up from the bottom of
 * its feet.
 */

type FlatPoint = { x: number; z: number };

/** One divider from wall to wall: where it runs, its place as the Position field shows it, and where its grip stands. */
type GridfinityDividerGrip = { axis: GridfinityAxis; index: number; position: number; from: FlatPoint; to: FlatPoint; grip: FlatPoint };

/** One wall between the parts of a split compartment: as a divider's, with its place from the compartment's left or back face, and its compartment. */
type GridfinityPartGrip = GridfinityDividerGrip & { compartment: GridfinityCompartmentAt };

/** A compartment by its column and row. */
export type GridfinityCompartmentAt = { column: number; row: number };

type GridfinityDividerGrips = {
  /** The dividers' top, where the grips stand: lower than the bin's when the dividers are set lower (#1560). */
  top: number;
  dividers: GridfinityDividerGrip[];
  /** The walls between the parts of the compartments split further. */
  parts: GridfinityPartGrip[];
  compartments: { width: number; depth: number; centre: FlatPoint }[];
};

/** How far a dragged divider moves in one step, in mm, as a dragged wall in Hollow; Alt gives 0.1. */
const GRIDFINITY_DIVIDER_DRAG_STEP = 0.5;

const known = new WeakMap<WorkplaneShape, GridfinityDividerGrips | null>();

/** The fields the Compartments card works the dividers out from (its depth is the footprint's), so both agree. */
function fieldsOf(shape: WorkplaneShape): GridfinityShapeFields {
  return { ...shape, depth: shapeOverallFootprintDimensions(shape).depth };
}

/** A grip stands in the middle of the longest stretch between the walls that meet its divider, never on a crossing; of stretches as long, the one nearest the middle. */
function gripAlong(from: number, to: number, crossings: number[], thickness: number) {
  const ends = [from, ...crossings.sort((a, b) => a - b).flatMap((at) => [at - thickness / 2, at + thickness / 2]), to];
  const middle = (from + to) / 2;
  let best = { length: -1, at: middle };
  for (let i = 0; i < ends.length; i += 2) {
    const length = ends[i + 1] - ends[i];
    const at = (ends[i] + ends[i + 1]) / 2;
    if (length > best.length + 1e-6 || (Math.abs(length - best.length) <= 1e-6 && Math.abs(at - middle) < Math.abs(best.at - middle) - 1e-6)) best = { length, at };
  }
  return best.at;
}

/** The dividers, grips and compartments of a bin or tray as the view draws them; null without dividers, and for a bin hidden, locked or of locked shape. */
export function gridfinityDividerGrips(shape: WorkplaneShape): GridfinityDividerGrips | null {
  const cached = known.get(shape);
  if (cached !== undefined) return cached;
  const grips = shape.kind === "gridfinity" && !shape.hidden && !bodyLocked(shape) ? gripsOf(fieldsOf(shape)) : null;
  known.set(shape, grips);
  return grips;
}

function gripsOf(fields: GridfinityShapeFields): GridfinityDividerGrips | null {
  const compartments = gridfinityCompartments(fields);
  if (!compartments) return null;
  const plan = gridfinityPlan(fields);
  // The mesh is built round the bin without a solid overhang and moved by it, as the body is, and by its wall labels' wedges.
  const dx = (plan.overhang?.offset.x ?? 0) + plan.offset.x;
  const dz = (plan.overhang?.offset.z ?? 0) + plan.offset.z;
  const { cells, thickness, xs, zs } = compartments;
  // The cells run from the back left to the front right, so the first and the last hold the inside's edges.
  const { x0: left, z0: back } = cells[0];
  const { x1: right, z1: front } = cells[cells.length - 1];

  // The walls between parts: one between each two parts of a compartment, across all of it, its grip clear of the
  // compartment's walls the other way.
  const parts: GridfinityPartGrip[] = [];
  const split = new Map<string, typeof cells>();
  for (const cell of cells) {
    if (cell.parts.x === 1 && cell.parts.z === 1) continue;
    const key = `${cell.column},${cell.row}`;
    const own = split.get(key);
    if (own) own.push(cell);
    else split.set(key, [cell]);
  }
  split.forEach((own) => {
    const { start: x0, end: x1, walls: across } = gridfinityPartWalls(own, thickness, "x");
    const { start: z0, end: z1, walls: deep } = gridfinityPartWalls(own, thickness, "z");
    const compartment = { column: own[0].column, row: own[0].row };
    // gripAlong sorts what it is given: a copy each way, the same for every wall that way.
    const acrossGrip = gripAlong(z0, z1, [...deep], thickness);
    const deepGrip = gripAlong(x0, x1, [...across], thickness);
    across.forEach((x, index) => parts.push({ axis: "x", compartment, index, position: x - x0, from: { x, z: z0 }, to: { x, z: z1 }, grip: { x, z: acrossGrip } }));
    deep.forEach((z, index) => parts.push({ axis: "z", compartment, index, position: z - z0, from: { x: x0, z }, to: { x: x1, z }, grip: { x: deepGrip, z } }));
  });

  // What meets a divider: every divider the other way, and every wall between parts that ends on it.
  const meets = (at: number, low: number, high: number) => low <= at + thickness && high >= at - thickness;
  const dividers: GridfinityDividerGrip[] = [
    ...xs.map((x, index) => {
      const crossings = [...zs, ...parts.filter((part) => part.from.z === part.to.z && meets(x, part.from.x, part.to.x)).map((part) => part.from.z)];
      return { axis: "x" as const, index, position: x - left, from: { x, z: back }, to: { x, z: front }, grip: { x, z: gripAlong(back, front, crossings, thickness) } };
    }),
    ...zs.map((z, index) => {
      const crossings = [...xs, ...parts.filter((part) => part.from.x === part.to.x && meets(z, part.from.z, part.to.z)).map((part) => part.from.x)];
      return { axis: "z" as const, index, position: z - back, from: { x: left, z }, to: { x: right, z }, grip: { x: gripAlong(left, right, crossings, thickness), z } };
    }),
  ];
  const moved = (point: FlatPoint) => ({ x: point.x + dx, z: point.z + dz });
  return {
    top: compartments.top,
    dividers: dividers.map((divider) => ({ ...divider, from: moved(divider.from), to: moved(divider.to), grip: moved(divider.grip) })),
    parts: parts.map((part) => ({ ...part, from: moved(part.from), to: moved(part.to), grip: moved(part.grip) })),
    compartments: cells.map((cell) => ({ width: cell.x1 - cell.x0, depth: cell.z1 - cell.z0, centre: moved(cell.centre) })),
  };
}

/** Where a dragged divider began: its place, and its axis's list as the bin kept it then, none while evenly spaced. */
export type GridfinityDividerStart = { position: number; kept: readonly number[] | undefined };

/**
 * What a divider dragged `offset` mm from `start` writes: its place on steps of `step` from the inside of the wall,
 * held 6 mm from its neighbours, or, back within half a step, the list its axis had, so a drag out and back changes
 * nothing. Null while the bin already has that.
 */
export function gridfinityDividerDragged(shape: WorkplaneShape, axis: GridfinityAxis, index: number, start: GridfinityDividerStart, offset: number, step = GRIDFINITY_DIVIDER_DRAG_STEP): Pick<GridfinityShapeFields, "gridfinityDividerPositionsX" | "gridfinityDividerPositionsZ"> | null {
  if (Math.abs(offset) < step / 2) {
    const kept = start.kept ? [...start.kept] : undefined;
    if (gridfinityDividerPositionsEqual(axis === "x" ? shape.gridfinityDividerPositionsX : shape.gridfinityDividerPositionsZ, kept)) return null;
    return axis === "x" ? { gridfinityDividerPositionsX: kept } : { gridfinityDividerPositionsZ: kept };
  }
  const fields = fieldsOf(shape);
  const patch = gridfinityDividerPositionPatch(fields, axis, index, stepped(start.position + offset, step));
  const next = axis === "x" ? patch.gridfinityDividerPositionsX : patch.gridfinityDividerPositionsZ;
  return next && Math.abs(next[index] - gridfinityDividerPositions(fields, axis)[index]) >= 1e-9 ? patch : null;
}

/** A place on steps of `step` from where it is measured, in whole tenths, so a step lands on 32.3 and not on 32.300000000000004. */
function stepped(position: number, step: number) {
  const tenths = Math.round(step * 10);
  return (Math.round((position * 10) / tenths) * tenths) / 10;
}

/**
 * What a wall between a compartment's parts dragged `offset` mm from `start` writes (#1799), as gridfinityDividerDragged
 * does for a divider: its place on steps of `step` from the compartment's face, held 6 mm from its neighbours, or, back
 * within half a step, the list its compartment had that way. Null while the bin already has that.
 */
export function gridfinityPartDragged(shape: WorkplaneShape, axis: GridfinityAxis, index: number, compartment: GridfinityCompartmentAt, start: GridfinityDividerStart, offset: number, step = GRIDFINITY_DIVIDER_DRAG_STEP): Pick<GridfinityShapeFields, "gridfinityCompartmentSplits"> | null {
  const { column, row } = compartment;
  const key = axis === "x" ? "positionsX" : "positionsZ";
  const splits = shape.gridfinityCompartmentSplits ?? [];
  // The split may be gone (the MCP) before the drag is ended.
  const at = splits.findIndex((split) => split.column === column && split.row === row);
  if (at < 0) return null;
  if (Math.abs(offset) < step / 2) {
    if (gridfinityDividerPositionsEqual(splits[at][key], start.kept)) return null;
    const kept = start.kept && [...start.kept];
    const back = axis === "x" ? { ...splits[at], positionsX: kept } : { ...splits[at], positionsZ: kept };
    return { gridfinityCompartmentSplits: splits.map((split, i) => (i === at ? back : split)) };
  }
  const fields = fieldsOf(shape);
  const patch = gridfinityPartPositionPatch(fields, column, row, axis, index, stepped(start.position + offset, step));
  const next = patch.gridfinityCompartmentSplits?.[at][key];
  return next && Math.abs(next[index] - gridfinityPartPositions(fields, column, row, axis)[index]) >= 1e-9 ? patch : null;
}
