/**
 * The sides of a tapered body as angles (Discussion #3292): the bottom is measured, the sides lean so many degrees, and
 * the top follows, also when the height is changed later. 0 is upright, above 0 the body gets wider towards the top.
 *
 * The body is drawn from its sizes at the top and the bottom alone. An angle that was typed is kept beside them and only
 * looked at when a size changes. It counts while the top still is where the angle puts it: whatever sets the top in
 * another way, or bakes the taper into a mesh, needs to know nothing of it.
 */
import { shapeDepth, shapeSupportsTaper, shapeTaperDimensions, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

export const MAX_TAPER_ANGLE = 80;
/** The smallest end (mm) an angle leaves, as the fields of the Taper card. */
export const MIN_TAPER_END = 0.01;
/** Sizes are rounded on their way through a sketch or a file by less than this (mm). */
const SAME_SIZE = 0.005;
const CHANGED = 1e-6;

type Axis = "width" | "depth";
type EndFields = { angle: "taperAngleWidth" | "taperAngleDepth"; top: "taperTopWidth" | "taperTopDepth"; bottom: "taperBottomWidth" | "taperBottomDepth" };
const FIELDS: Record<Axis, EndFields> = {
  width: { angle: "taperAngleWidth", top: "taperTopWidth", bottom: "taperBottomWidth" },
  depth: { angle: "taperAngleDepth", top: "taperTopDepth", bottom: "taperBottomDepth" },
};
const AXES: readonly Axis[] = ["width", "depth"];

const radians = (degrees: number) => (degrees * Math.PI) / 180;

function ends(shape: WorkplaneShape, axis: Axis) {
  const taper = shapeTaperDimensions(shape);
  return axis === "width"
    ? { top: taper.topWidth, bottom: taper.bottomWidth, base: shapeWidth(shape) }
    : { top: taper.topDepth, bottom: taper.bottomDepth, base: shapeDepth(shape) };
}

/** An angle as it is stored: within its limits, undefined for an upright side or anything but a number. */
export function normalizeTaperAngle(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const angle = Math.min(MAX_TAPER_ANGLE, Math.max(-MAX_TAPER_ANGLE, value));
  return Math.abs(angle) < 1e-9 ? undefined : angle;
}

/** The top a side at this angle gives over this bottom; sides that would meet below the top end in a narrow edge. */
export function taperTopForAngle(bottom: number, height: number, angle: number) {
  return Math.max(MIN_TAPER_END, bottom + 2 * height * Math.tan(radians(angle)));
}

/** The angle two sizes and a height give, in degrees. */
export function taperAngleOf(top: number, bottom: number, height: number) {
  return (Math.atan2((top - bottom) / 2, Math.max(1e-6, height)) * 180) / Math.PI;
}

/** Whether the body is too narrow for its sides at this angle: they lean outward from a bottom that is as small as it gets. */
function tooNarrowFor(top: number, bottom: number, height: number, angle: number) {
  return angle > 0 && bottom <= MIN_TAPER_END + SAME_SIZE && top < taperTopForAngle(bottom, height, angle) - SAME_SIZE;
}

/** The typed angle of a side while the body still has it, or would if it had the room; else undefined. */
export function heldTaperAngle(shape: WorkplaneShape, axis: Axis): number | undefined {
  const angle = normalizeTaperAngle(shape[FIELDS[axis].angle]);
  if (angle === undefined || !shapeSupportsTaper(shape.kind)) return undefined;
  const { top, bottom } = ends(shape, axis);
  // Upright, though the angle would lean it by next to nothing: its taper went into a mesh, or was taken away.
  if (top === bottom && bottom > MIN_TAPER_END + SAME_SIZE) return undefined;
  return Math.abs(top - taperTopForAngle(bottom, shape.height, angle)) <= SAME_SIZE || tooNarrowFor(top, bottom, shape.height, angle) ? angle : undefined;
}

/** The angle the Taper card shows: the typed one, else what the sides have, to a hundredth of a degree. */
export function shownTaperAngle(shape: WorkplaneShape, axis: Axis) {
  const { top, bottom } = ends(shape, axis);
  const held = heldTaperAngle(shape, axis);
  if (held !== undefined && Math.abs(taperAngleOf(top, bottom, shape.height) - held) < 0.05) return held;
  return Math.round(taperAngleOf(top, bottom, shape.height) * 100) / 100 + 0;
}

/** The steepest inward lean the body has room for: the sides meet at the top. */
export function minTaperAngle(shape: WorkplaneShape, axis: Axis) {
  const { bottom } = ends(shape, axis);
  return Math.max(-MAX_TAPER_ANGLE, Math.min(0, Math.ceil(taperAngleOf(MIN_TAPER_END, bottom, shape.height) * 100) / 100));
}

/** Writes both ends of one axis in millimetres. */
function setEnds(patch: Partial<WorkplaneShape>, axis: Axis, top: number, bottom: number) {
  patch[FIELDS[axis].top] = top;
  patch[FIELDS[axis].bottom] = bottom;
}

/**
 * A change to a body with the ends of its taper as the angles of its sides want them.
 * - An angle in the change sets the top over the bottom; 0 makes the sides upright.
 * - A new height or bottom keeps the bottom, and the top follows.
 * - A new width or length, typed or pulled, is that of the wider end, and the other end follows as far as there is room.
 * - A new top is a top typed: the angle is gone.
 */
export function withTaperAngles(shape: WorkplaneShape, change: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const typed = AXES.some((axis) => FIELDS[axis].angle in change);
  if (!typed && shape.taperAngleWidth === undefined && shape.taperAngleDepth === undefined) return change;
  if (!shapeSupportsTaper(change.kind ?? shape.kind)) return change;
  const patch: Partial<WorkplaneShape> = { ...change };
  const next: WorkplaneShape = { ...shape, ...change };
  let set = false;
  for (const axis of AXES) {
    const fields = FIELDS[axis];
    const after = ends(next, axis);
    if (fields.angle in change) {
      const angle = normalizeTaperAngle(change[fields.angle]);
      patch[fields.angle] = angle;
      // Undefined lets the angle go and leaves the sizes; 0 is a side set upright.
      if (angle === undefined && typeof change[fields.angle] !== "number") continue;
      setEnds(patch, axis, taperTopForAngle(after.bottom, next.height, angle ?? 0), after.bottom);
      set = true;
      continue;
    }
    const angle = heldTaperAngle(shape, axis);
    if (angle === undefined) continue;
    const before = ends(shape, axis);
    const resized = Math.abs(after.base - before.base) > CHANGED;
    if (!resized && Math.abs(after.top - before.top) > CHANGED) {
      patch[fields.angle] = undefined;
      continue;
    }
    if (!resized && Math.abs(after.bottom - before.bottom) <= CHANGED && Math.abs(next.height - shape.height) <= CHANGED) continue;
    if (resized && angle > 0) {
      const top = Math.max(after.top, after.bottom);
      setEnds(patch, axis, top, Math.max(MIN_TAPER_END, top - 2 * next.height * Math.tan(radians(angle))));
    } else if (!resized && Math.abs(after.bottom - before.bottom) <= CHANGED && tooNarrowFor(before.top, before.bottom, shape.height, angle)) {
      // Made too narrow for its angle before: it is no wider for a new height, only as steep as it has room for.
      setEnds(patch, axis, Math.min(before.top, taperTopForAngle(before.bottom, next.height, angle)), before.bottom);
    } else {
      const bottom = resized ? Math.max(after.top, after.bottom) : after.bottom;
      setEnds(patch, axis, taperTopForAngle(bottom, next.height, angle), bottom);
    }
    set = true;
  }
  if (set) {
    // Straight again: no ends of its own, so that they cannot stay behind when the body is made wider. The other side's
    // are written as they are now, not left to an old scale.
    for (const axis of AXES) {
      const now = ends({ ...shape, ...patch }, axis);
      const straight = Math.abs(now.top - now.base) <= CHANGED && Math.abs(now.bottom - now.base) <= CHANGED;
      patch[FIELDS[axis].top] = straight ? undefined : now.top;
      patch[FIELDS[axis].bottom] = straight ? undefined : now.bottom;
    }
    if (next.taperTopScale !== undefined) patch.taperTopScale = undefined;
    if (next.taperBottomScale !== undefined) patch.taperBottomScale = undefined;
  }
  return patch;
}

/** The taper fields for a body made again from `source`, with its angles, and the top where they put it over the new height. */
export function withTaperAnglesKept<T extends Partial<WorkplaneShape>>(kept: T, made: WorkplaneShape, source: WorkplaneShape): T {
  const angles: Partial<WorkplaneShape> = {};
  for (const axis of AXES) {
    const angle = heldTaperAngle(source, axis);
    if (angle !== undefined) angles[FIELDS[axis].angle] = angle;
  }
  return Object.keys(angles).length ? { ...kept, ...withTaperAngles({ ...made, ...kept }, angles) } : kept;
}

/**
 * The angles an AI's call asks for (taperAngleWidth, taperAngleDepth). A top given with them loses to a new angle, but a
 * new top beside the angle the body has, as in a settings block read and given back, lets that angle go. A new bottom
 * keeps the angle.
 */
export function taperAngleRequest(shape: WorkplaneShape, params: Record<string, unknown>): Partial<WorkplaneShape> {
  const patch: Partial<WorkplaneShape> = {};
  if (!shapeSupportsTaper(shape.kind)) return patch;
  for (const axis of AXES) {
    const fields = FIELDS[axis];
    const given = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
    const held = heldTaperAngle(shape, axis);
    const asked = params[fields.angle];
    const top = params[fields.top];
    const now = ends(shape, axis);
    const setUpright = given(asked) && normalizeTaperAngle(asked) === undefined && (given(top) || given(params[fields.bottom]) || Math.abs(now.top - now.bottom) > CHANGED);
    if (given(asked) && (setUpright || normalizeTaperAngle(asked) !== held)) patch[fields.angle] = asked;
    else if (held === undefined) continue;
    else if (given(top) && Math.abs(top - now.top) > SAME_SIZE) patch[fields.angle] = undefined;
    else if (given(params[fields.bottom])) patch[fields.angle] = held;
  }
  return patch;
}
