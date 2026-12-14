/*
 * The framing square's frame and arms: what its store (cornerRulerStore.ts) needs to keep a square with a design.
 * Kept apart from the measurements at its arms (rulerDimensions.ts), which need every shape's size, so the start
 * page, which sets a new design's square, does not load the shapes for it.
 */

/** The three numbers a framing square gives a body: along its two arms and in height. */
export type CornerRulerAxis = "x" | "z" | "elevation";

export const CORNER_RULER_AXES: readonly CornerRulerAxis[] = ["x", "z", "elevation"];

export type CornerRulerVector = { x: number; y: number; z: number };

/**
 * The plane a framing square lies in: its two arms and the direction its
 * height counts in. On the plate that is the plate itself, on a face
 * workplane the face (#105).
 */
export type CornerRulerFrame = {
  xAxis: CornerRulerVector;
  zAxis: CornerRulerVector;
  normal: CornerRulerVector;
};

export const fromVector = (value: CornerRulerVector): CornerRulerVector => ({
  x: Math.abs(value.x) < 1e-12 ? 0 : value.x,
  y: Math.abs(value.y) < 1e-12 ? 0 : value.y,
  z: Math.abs(value.z) < 1e-12 ? 0 : value.z,
});

/** The frame turned by a quarter turn about its normal, as a click on the handle does. */
export function rotateCornerRulerFrame(frame: CornerRulerFrame): CornerRulerFrame {
  // In plain numbers, as three.js turns a vector about an axis (Vector3.normalize and applyAxisAngle as of 0.184):
  // the start page sets a new design's square and does not load three.js for it. A test holds the two together.
  const scale = 1 / (Math.sqrt(frame.normal.x * frame.normal.x + frame.normal.y * frame.normal.y + frame.normal.z * frame.normal.z) || 1);
  const normal = { x: frame.normal.x * scale, y: frame.normal.y * scale, z: frame.normal.z * scale };
  const half = Math.PI / 2 / 2;
  const sine = Math.sin(half);
  const qx = normal.x * sine;
  const qy = normal.y * sine;
  const qz = normal.z * sine;
  const qw = Math.cos(half);
  const turned = (v: CornerRulerVector): CornerRulerVector => {
    const tx = 2 * (qy * v.z - qz * v.y);
    const ty = 2 * (qz * v.x - qx * v.z);
    const tz = 2 * (qx * v.y - qy * v.x);
    return {
      x: v.x + qw * tx + qy * tz - qz * ty,
      y: v.y + qw * ty + qz * tx - qx * tz,
      z: v.z + qw * tz + qx * ty - qy * tx,
    };
  };
  return {
    xAxis: fromVector(turned(frame.xAxis)),
    zAxis: fromVector(turned(frame.zAxis)),
    normal: fromVector(normal),
  };
}

/**
 * The frame a framing square starts with on a workplane: the workplane's own
 * axes, turned a quarter as on the plate, where it has always started at 90 degrees.
 */
export function cornerRulerFrameForWorkplane(workplane: { xAxis: CornerRulerVector; zAxis: CornerRulerVector; normal: CornerRulerVector }): CornerRulerFrame {
  return rotateCornerRulerFrame({ xAxis: workplane.xAxis, zAxis: workplane.zAxis, normal: workplane.normal });
}

/** An arm dragged at its end stays this long at least and this long at most, in whole millimetres (Discussion #1469). */
export const CORNER_RULER_MIN_ARM = 10;
export const CORNER_RULER_MAX_ARM = 5000;

/** How long the third arm, the one standing up from the corner along the square's normal, is to begin with (Discussion #1649). */
export const CORNER_RULER_DEFAULT_ARM_ELEVATION = 50;

/** Which arms a framing square shows when it says nothing: the two in its plane, not the third (Discussion #1649). */
export const CORNER_RULER_ARMS_DEFAULT: Record<CornerRulerAxis, boolean> = { x: true, z: true, elevation: false };

/** Which of its three arms a framing square shows: the two in its plane unless switched off, the third only when switched on. */
export function cornerRulerArmsShown(arms?: Partial<Record<CornerRulerAxis, boolean>>): Record<CornerRulerAxis, boolean> {
  return {
    x: typeof arms?.x === "boolean" ? arms.x : CORNER_RULER_ARMS_DEFAULT.x,
    z: typeof arms?.z === "boolean" ? arms.z : CORNER_RULER_ARMS_DEFAULT.z,
    elevation: typeof arms?.elevation === "boolean" ? arms.elevation : CORNER_RULER_ARMS_DEFAULT.elevation,
  };
}

/**
 * What is kept of the arms a square shows: only those that differ from the start, undefined when none does. Arms
 * with none shown are no square's: they keep nothing, so the square shows its two arms again.
 */
export function keptCornerRulerArms(arms: Partial<Record<CornerRulerAxis, boolean>> | undefined): Partial<Record<CornerRulerAxis, boolean>> | undefined {
  const shown = cornerRulerArmsShown(arms);
  if (!CORNER_RULER_AXES.some((entry) => shown[entry])) return undefined;
  const result: Partial<Record<CornerRulerAxis, boolean>> = {};
  CORNER_RULER_AXES.forEach((entry) => { if (shown[entry] !== CORNER_RULER_ARMS_DEFAULT[entry]) result[entry] = shown[entry]; });
  return Object.keys(result).length ? result : undefined;
}

/**
 * Both arms as long as the build plate: the arm that runs more along the plate's width (x) gets the width, the other
 * its depth, so a square turned a quarter still spans the plate (Discussion #1469).
 */
export function cornerRulerPlateArms(frame: CornerRulerFrame, width: number, depth: number) {
  const alongWidth = (axis: CornerRulerVector) => Math.abs(axis.x) >= Math.abs(axis.z);
  return {
    armLengthX: Math.round(alongWidth(frame.xAxis) ? width : depth),
    armLengthZ: Math.round(alongWidth(frame.zAxis) ? width : depth),
  };
}
