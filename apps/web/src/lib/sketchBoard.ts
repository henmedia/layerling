import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/** The plate never grows past this many workplanes, so a stray far point cannot fill the view with grid lines. */
export const MAX_BOARD_FACTOR = 10;

/** Fewest CSS pixels between adjacent minor grid lines before they are left out so a zoomed-out large plate stays clear and fast. */
export const SKETCH_MINOR_GRID_MIN_PX = 2.5;

export type SketchBoardExtent = { minX: number; maxX: number; minZ: number; maxZ: number };

export type SketchReferenceBoardFootprint = {
  fillD: string | null;
  outlineD: string | null;
  world?: boolean;
};

export type SketchReferenceBoardPicture = {
  transform: string;
  width: number;
  depth: number;
};

export type SketchReferenceBoardShape = Pick<WorkplaneShape, "id" | "x" | "z" | "width" | "depth" | "rotation" | "hidden" | "imagePlate">;

const NUMBER_PATTERN = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;

function pathExtent(d: string, turnDegrees = 0, cx = 0, cz = 0): SketchBoardExtent | null {
  const numbers = d.match(NUMBER_PATTERN);
  if (!numbers || numbers.length < 2) return null;
  const angle = Number.isFinite(turnDegrees) && turnDegrees ? (turnDegrees * Math.PI) / 180 : 0;
  const canTurn = Boolean(angle && Number.isFinite(cx) && Number.isFinite(cz));
  const cos = canTurn ? Math.cos(angle) : 1;
  const sin = canTurn ? Math.sin(angle) : 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let index = 0; index + 1 < numbers.length; index += 2) {
    const rawX = Number(numbers[index]);
    const rawZ = Number(numbers[index + 1]);
    if (!Number.isFinite(rawX) || !Number.isFinite(rawZ)) continue;
    let x = rawX;
    let z = rawZ;
    if (canTurn) {
      const dx = rawX - cx;
      const dz = rawZ - cz;
      x = cx + dx * cos - dz * sin;
      z = cz + dx * sin + dz * cos;
    }
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return minX <= maxX && minZ <= maxZ ? { minX, maxX, minZ, maxZ } : null;
}

function pictureExtent(picture: SketchReferenceBoardPicture): SketchBoardExtent | null {
  const match = picture.transform.match(/matrix\(([^)]+)\)/i);
  const values = match ? (match[1].match(NUMBER_PATTERN) ?? []).map(Number) : [];
  if (values.length < 6 || values.some((value) => !Number.isFinite(value))) return null;
  if (!Number.isFinite(picture.width) || !Number.isFinite(picture.depth)) return null;
  const [a, b, c, d, e, f] = values;
  const halfW = Math.abs(picture.width) / 2;
  const halfD = Math.abs(picture.depth) / 2;
  const rx = Math.abs(a) * halfW + Math.abs(c) * halfD;
  const rz = Math.abs(b) * halfW + Math.abs(d) * halfD;
  return { minX: e - rx, maxX: e + rx, minZ: f - rz, maxZ: f + rz };
}

function shapeFallbackExtent(shape: SketchReferenceBoardShape, round: boolean): SketchBoardExtent | null {
  const { x, z, width, depth } = shape;
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(width) || !Number.isFinite(depth)) return null;
  const halfW = Math.abs(width) / 2;
  const halfD = Math.abs(depth) / 2;
  const turn = Number.isFinite(shape.rotation) ? -(shape.rotation ?? 0) : 0;
  const angle = (turn * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rx = round ? Math.hypot(halfW * cos, halfD * sin) : Math.abs(halfW * cos) + Math.abs(halfD * sin);
  const rz = round ? Math.hypot(halfW * sin, halfD * cos) : Math.abs(halfW * sin) + Math.abs(halfD * cos);
  return { minX: x - rx, maxX: x + rx, minZ: z - rz, maxZ: z + rz };
}

/**
 * The extents in the sketch plane of the reference bodies that are actually drawn behind the sketch (#3223):
 * skipped when bodies are hidden (`partsHidden`) or the individual shape is `hidden`. Reuses pre-computed slices,
 * pictures and footprints so no second mesh pass is needed.
 */
export function sketchReferenceExtents<T extends SketchReferenceBoardShape>(
  shapes: readonly T[],
  options?: {
    partsHidden?: boolean;
    slices?: Readonly<Record<string, string>>;
    pictures?: Readonly<Record<string, SketchReferenceBoardPicture>>;
    footprintOf?: (shape: T) => SketchReferenceBoardFootprint | null;
    isRound?: (shape: T) => boolean;
  },
): SketchBoardExtent[] {
  if (options?.partsHidden) return [];
  const extents: SketchBoardExtent[] = [];
  for (const shape of shapes) {
    if (shape.hidden) continue;
    const picture = options?.pictures?.[shape.id];
    if (picture && shape.imagePlate?.dataUrl) {
      const box = pictureExtent(picture);
      if (box) extents.push(box);
      continue;
    }
    const slice = options?.slices?.[shape.id];
    if (slice) {
      const box = pathExtent(slice);
      if (box) extents.push(box);
      continue;
    }
    const footprint = options?.footprintOf?.(shape) ?? null;
    const path = footprint?.outlineD || footprint?.fillD;
    if (path) {
      const box = footprint?.world
        ? pathExtent(path)
        : pathExtent(path, -(shape.rotation ?? 0), shape.x, shape.z);
      if (box) extents.push(box);
      continue;
    }
    const box = shapeFallbackExtent(shape, Boolean(options?.isRound?.(shape)));
    if (box) extents.push(box);
  }
  return extents;
}

/**
 * How large the sketch plate is drawn (#1177, #3223): the workplane at least, grown to hold every point, curve
 * handle, picture and visible reference body with a margin, in whole steps of `step`, about the origin. A profile
 * moved off the workplane, for the wide radius of a revolve, or a large body behind the sketch then still lies on
 * the grid and can be reached and framed.
 */
export function sketchBoardSize(
  workspace: { width: number; depth: number },
  profile: Pick<SketchProfile, "points" | "images">,
  step: number,
  referenceExtents?: Iterable<SketchBoardExtent>,
) {
  let halfWidth = workspace.width / 2;
  let halfDepth = workspace.depth / 2;
  const margin = Math.max(step, Math.min(workspace.width, workspace.depth) / 10);
  const hold = (x: number, z: number, radius = 0) => {
    if (!Number.isFinite(radius)) return;
    if (Number.isFinite(x)) halfWidth = Math.max(halfWidth, Math.abs(x) + radius + margin);
    if (Number.isFinite(z)) halfDepth = Math.max(halfDepth, Math.abs(z) + radius + margin);
  };
  for (const point of profile.points) {
    hold(point.x, point.z);
    if (point.handleIn) hold(point.handleIn.x, point.handleIn.z);
    if (point.handleOut) hold(point.handleOut.x, point.handleOut.z);
  }
  // A picture may be turned: its half diagonal holds it at any angle.
  for (const image of profile.images ?? []) hold(image.x, image.z, Math.hypot(image.width, image.depth) / 2);
  for (const box of referenceExtents ?? []) {
    hold(box.minX, box.minZ);
    hold(box.maxX, box.maxZ);
  }
  const whole = (half: number, workplaneHalf: number) => {
    if (half <= workplaneHalf) return workplaneHalf;
    const rounded = step > 0 ? Math.ceil(half / step) * step : half;
    return Math.min(rounded, workplaneHalf * MAX_BOARD_FACTOR);
  };
  return { width: 2 * whole(halfWidth, workspace.width / 2), depth: 2 * whole(halfDepth, workspace.depth / 2) };
}

/** As far out as the plate may grow: a typed position may take a profile there in one go. */
export function sketchFarthestReach(workspace: { width: number; depth: number }) {
  return { halfWidth: (workspace.width / 2) * MAX_BOARD_FACTOR, halfDepth: (workspace.depth / 2) * MAX_BOARD_FACTOR };
}

/**
 * How far the view may zoom out (#3223): always far enough for the plate at its largest (`MAX_BOARD_FACTOR`
 * workplanes) to fit on screen, even with nothing behind the sketch yet.
 */
export function sketchMinZoom(workspace: { width: number; depth: number }, board: { width: number; depth: number }, workplaneMinZoom: number) {
  return workplaneMinZoom * Math.min(1 / MAX_BOARD_FACTOR, workspace.width / board.width, workspace.depth / board.depth);
}

/**
 * Spacing between drawn grid lines in millimetres: every line in the normal view, whatever the screen's size, as far
 * out as `fullGridZoom`. Further out, lines closer than `SKETCH_MINOR_GRID_MIN_PX` are left out: first the minor ones,
 * then every second major one, and so on, so a large plate stays readable and fast. Snapping does not change.
 */
export function sketchGridDisplayStep(gridStep: number, majorInterval: number, screenUnit: number, zoom: number, fullGridZoom: number) {
  if (!(gridStep > 0) || !(majorInterval > 1) || !(screenUnit > 0) || !(zoom < fullGridZoom)) return gridStep;
  if (gridStep / screenUnit >= SKETCH_MINOR_GRID_MIN_PX) return gridStep;
  let step = gridStep * majorInterval;
  while (step / screenUnit < SKETCH_MINOR_GRID_MIN_PX) step *= 2;
  return step;
}

/**
 * How far from the origin the pointer may set or drag a point: a workplane past the plate's edge, so one drag
 * can carry a profile out beyond it, and the plate grows to meet it once it is let go.
 */
export function sketchPointerReach(workspace: { width: number; depth: number }, board: { width: number; depth: number }) {
  return { halfWidth: (board.width + workspace.width) / 2, halfDepth: (board.depth + workspace.depth) / 2 };
}
