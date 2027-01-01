/**
 * Paint (Modify group, Surface): parts of a body's surface in colours of their own, for printing in
 * several colours, as the paint tools of the slicers do it, only kept with the design. The body stays
 * one body of one shape; what it carries is a list of strokes, each a region and a colour, and the
 * regions are found again on the body's mesh whenever it is built (paintMesh.ts), so they move,
 * turn and stretch with it and survive a change of its size.
 *
 * - "fill" spreads from the point clicked over the surface until it meets an edge sharper than
 *   `angle`: a flat face, the wall of a cylinder, the floor of a pocket or the inside of a hole.
 * - "circle" is a round patch `diameter` across, centred on the point clicked and laid onto the
 *   surface along its normal there.
 * - "brush" is a line painted with the button held (Discussion #1778): round patches `diameter` across
 *   along the way the pointer took over the surface, each laid along the surface's normal where it was,
 *   and with a pen as wide as it was pressed (`diameters`).
 * - "height" is a band round the body (a headband, a stripe): every face between two levels `band` apart,
 *   centred on the level clicked, measured along the print's up direction (`normal`).
 * - With `ball`, a circle and a brush paint as a ball does: everything of the surface inside it, round
 *   corners and edges too, not only what lies along the surface where it was put.
 * - "gaps" paints nothing of its own: patches of one colour smaller than `area` take the colour round them,
 *   so specks left by earlier strokes go and the printer has fewer colour changes.
 * - "lasso" is a shape drawn on the screen: the surface inside it that the eye saw, not the back of
 *   the body behind it. The magnetic lasso makes one too: its outline is laid along the body's edges
 *   and the borders of its paint as the view shows them (paintMagnet.ts), then it is a lasso like any.
 * - "smooth" paints nothing of its own either: the borders between the colours laid so far, where they run in steps
 *   or waves, are made smooth lines (paintSmooth.ts, Discussion #3232). All of them, or with a `path` only those
 *   within half the `diameter` of it: where the tool's brush went.
 *
 * With the tool's mirror on, a stroke made in the view is laid on the other side of the body too, across the middle of
 * its box along its own axes (paintMirror.ts). The mirrored strokes are strokes like any: nothing tells them apart later.
 *
 * - "faces" is not made in the view: it is the paint of a 3MF from a slicer (Bambu Studio, OrcaSlicer,
 *   PrusaSlicer), read on import (slicerPaint.ts). The import splits the painted triangles the way the slicer did, so
 *   the paint lies on whole faces of the body's mesh, and the stroke names those faces by their place in the mesh
 *   (`faces`, `faceCount`). It holds only on the mesh it was read with: resized, mirrored or turned, that mesh keeps its
 *   faces in their order; a body built anew from it takes the paint over by where the faces lie (rebasePaintStrokes).
 *
 * A stroke without a colour is the eraser: its region goes back to the body's own colour. The
 * strokes are laid in order, a later one over an earlier one. This file holds the data and its
 * checks, with no geometry; paintMesh.ts lays the strokes onto a mesh.
 */
import { normalizeHexColor } from "@/lib/coloredImport";
import { groupShowsPartColors } from "@/lib/groupColors";
import { isNonSolidShape } from "@/lib/workplaneShapes";
import { PAINT_SMOOTH_DEFAULT_ANGLE, PAINT_SMOOTH_DEFAULT_STRENGTH, PAINT_SMOOTH_MAX_ANGLE, PAINT_SMOOTH_MAX_STRENGTH, PAINT_SMOOTH_MIN_ANGLE, PAINT_SMOOTH_MIN_STRENGTH } from "@/lib/paintSmooth";
import { PAINT_MAX_FACE_COUNT, PAINT_MAX_STROKES } from "@/lib/slicerPaint";
import type { WorkplaneShape } from "@/types/layerling";

export type PaintMode = "fill" | "circle" | "brush" | "height" | "lasso" | "gaps" | "faces" | "smooth";
/** What the panel offers: the stroke kinds made in the view, and the magnetic lasso, which makes lasso strokes. */
export type PaintToolMode = Exclude<PaintMode, "gaps" | "faces"> | "magnet";
/** The body's own axes a stroke can be mirrored across: its width, its height and its depth. */
export type PaintMirrorAxis = "x" | "y" | "z";
export const PAINT_MIRROR_AXES: readonly PaintMirrorAxis[] = ["x", "y", "z"];
export type PaintVec3 = [number, number, number];

/**
 * One stroke of paint, in the body's own frame: its mesh as built before it is placed, standing on
 * y = 0 and centred over x = z = 0, in millimetres at the size the body had when the stroke was made
 * (`size`). When the body is resized, the stroke is stretched with it by the new size over `size`.
 */
export type PaintStroke = {
  mode: PaintMode;
  /** "#rrggbb"; left out, the stroke erases: its region goes back to the body's own colour. */
  color?: string;
  /** Width, height and depth of the body when the stroke was made, in mm. */
  size: PaintVec3;
  /** fill, circle and height: the point clicked on the surface. */
  point?: PaintVec3;
  /** fill and circle: the surface's outward normal there, of length 1; height: the print's up direction. */
  normal?: PaintVec3;
  /** circle and brush: paint everything inside the ball (or the balls along the line), round edges too. */
  ball?: boolean;
  /** height: how tall the band is, in mm. */
  band?: number;
  /** gaps: patches of one colour smaller than this many mm² take the colour round them. */
  area?: number;
  /**
   * fill: how sharp an edge, in degrees between the faces, stops the fill. smooth: a corner of a border that turns by
   * this many degrees or more stays a corner, and a border along an edge of the body that sharp stays on it.
   */
  angle?: number;
  /** smooth: steps and waves of a border up to about this long, in mm, are evened out. */
  strength?: number;
  /**
   * smooth, once it was taken over to a body built anew from one that had been resized or turned since (a fillet, a
   * hollow, a group built again): what takes the body's frame at `size` to the frame the borders are smoothed in, the
   * nine numbers of a matrix row by row. Its lengths stay those of the stroke as it was made, and the borders are
   * smoothed as they were then, also on a body made longer one way alone. Left out, the frames are one.
   */
  metric?: number[];
  /**
   * circle: how wide the patch is, in mm; brush: how wide the line is where no pen pressure says otherwise; smooth
   * with a path: how wide the brush was.
   */
  diameter?: number;
  /**
   * brush: the points the line runs through on the surface, in order. lasso drawn over several bodies at once: a point on
   * each of the body's surfaces that the others left in sight; the surfaces with none are not painted. Left out, no other
   * body hid any. smooth: where the brush went; left out, every border of the body is smoothed.
   */
  path?: PaintVec3[];
  /** brush and lasso: the surface's outward normal at each point of `path`, of length 1. */
  normals?: PaintVec3[];
  /** brush, drawn with a pen: how wide the line is at each point of `path`, in mm. */
  diameters?: number[];
  /**
   * lasso: where the eye was. For a view in perspective the eye itself, and the outline lies on the
   * plane one millimetre in front of it; for a flat (orthographic) view a point on the line of sight
   * through the middle of the screen, and the outline is in millimetres across the view.
   */
  origin?: PaintVec3;
  /** lasso: the screen's right, up and the direction the eye looked in, each of length 1. */
  right?: PaintVec3;
  up?: PaintVec3;
  forward?: PaintVec3;
  /** lasso: whether the view was in perspective. */
  perspective?: boolean;
  /** lasso: the shape drawn, as [right, up] pairs (see origin). */
  outline?: Array<[number, number]>;
  /**
   * faces: the faces it paints, as runs of faces one after another in the body's mesh: the first face of a run and
   * how many follow it, [first, count, first, count, ...], the runs in order and apart.
   */
  faces?: number[];
  /** faces: how many faces the body's mesh has; on a mesh of another number of faces the stroke finds nothing. */
  faceCount?: number;
};

/** What the paint panel works with: the mode, the colour and the eraser, the angle of a fill and a circle's size. */
export type PaintToolSettings = {
  mode: PaintToolMode;
  /** "#rrggbb" the strokes paint in. */
  color: string;
  /** The strokes take the paint off again instead. */
  erase: boolean;
  /** fill: degrees between two faces from which their edge stops the fill. */
  angle: number;
  /** circle and brush: diameter in mm. */
  diameter: number;
  /** brush: a pen's pressure sets the width, from a fifth of the diameter for a light touch to all of it. */
  pressure: boolean;
  /** lasso and magnetic lasso: how much the outline is smoothed before it is laid, 0 to 100 (outlineSmooth.ts). */
  smooth: number;
  /** circle and brush: paint as a ball, round edges too. */
  ball: boolean;
  /** height: the band's height in mm. */
  band: number;
  /** height: where its lower edge lies, in mm above the lowest point of the painted bodies (Discussion #3216); below 0 where it starts under them. */
  bandFrom: number;
  /** Fill gaps: patches smaller than this many mm² go. */
  gapArea: number;
  /** smooth: steps and waves of a border up to about this long, in mm, are evened out. */
  smoothStrength: number;
  /** smooth: corners of a border and edges of the body at least this sharp, in degrees, stay. */
  smoothAngle: number;
  /** The body's own axes the strokes are mirrored across, each on or off. */
  mirrorX: boolean;
  mirrorY: boolean;
  mirrorZ: boolean;
};

export const PAINT_DEFAULT_ANGLE = 30;
export const PAINT_MIN_ANGLE = 1;
export const PAINT_MAX_ANGLE = 90;
export const PAINT_DEFAULT_DIAMETER = 10;
export const PAINT_MIN_DIAMETER = 0.2;
export const PAINT_MAX_DIAMETER = 1000;
/** A body carries this many strokes at most; "Clear all" makes room again. */
export { PAINT_MAX_STROKES };
/** A brush line is kept with this many points at most; a longer one is thinned out evenly. */
export const PAINT_MAX_PATH_POINTS = 400;
export const PAINT_DEFAULT_BAND = 5;
export const PAINT_MIN_BAND = 0.2;
export const PAINT_MAX_BAND = 1000;
/** A band's lower edge lies at most this far above the bodies' lowest point, in mm; below it by no more than the tallest band. */
export const PAINT_MAX_BAND_FROM = 10000;
export const PAINT_DEFAULT_GAP_AREA = 4;
export const PAINT_MIN_GAP_AREA = 0.1;
export const PAINT_MAX_GAP_AREA = 500;
/** How much a lasso's outline is smoothed to begin with, 0 to 100: a shaky hand's steps go, its corners stay. */
export const PAINT_DEFAULT_SMOOTH = 40;
/** A pen pressed as lightly as it reports still paints this share of the diameter. */
export const PAINT_MIN_PRESSURE_SHARE = 0.2;
/** A lasso is kept with this many points at most; a longer one is thinned out evenly. */
export const PAINT_MAX_OUTLINE_POINTS = 400;
export { PAINT_SMOOTH_DEFAULT_ANGLE, PAINT_SMOOTH_DEFAULT_STRENGTH, PAINT_SMOOTH_MAX_ANGLE, PAINT_SMOOTH_MAX_STRENGTH, PAINT_SMOOTH_MIN_ANGLE, PAINT_SMOOTH_MIN_STRENGTH };
/** The colour a first stroke starts with when the design offers nothing else: a red that stands out on the default blue. */
export const PAINT_DEFAULT_COLOR = "#e03131";

export const DEFAULT_PAINT_TOOL: PaintToolSettings = {
  mode: "fill",
  color: PAINT_DEFAULT_COLOR,
  erase: false,
  angle: PAINT_DEFAULT_ANGLE,
  diameter: PAINT_DEFAULT_DIAMETER,
  pressure: true,
  smooth: PAINT_DEFAULT_SMOOTH,
  ball: false,
  band: PAINT_DEFAULT_BAND,
  bandFrom: 0,
  gapArea: PAINT_DEFAULT_GAP_AREA,
  smoothStrength: PAINT_SMOOTH_DEFAULT_STRENGTH,
  smoothAngle: PAINT_SMOOTH_DEFAULT_ANGLE,
  mirrorX: false,
  mirrorY: false,
  mirrorZ: false,
};

const TOOL_MODES: readonly PaintToolMode[] = ["fill", "circle", "brush", "height", "lasso", "magnet", "smooth"];
const STROKE_MODES: readonly PaintMode[] = ["fill", "circle", "brush", "height", "lasso", "gaps", "faces", "smooth"];

/** The axes the tool mirrors across, as a list. */
export function paintMirrorAxes(settings: Pick<PaintToolSettings, "mirrorX" | "mirrorY" | "mirrorZ">): PaintMirrorAxis[] {
  return PAINT_MIRROR_AXES.filter((axis) => (axis === "x" ? settings.mirrorX : axis === "y" ? settings.mirrorY : settings.mirrorZ));
}

/**
 * Whether a stroke's edge runs through the faces, so the geometry kernel cuts it into the mesh: a circle, a brush line, a
 * band and a lasso. A fill and faces read from a file paint whole faces, gaps paints nothing of its own, and smooth
 * lays its lines into the mesh without the kernel.
 */
export function paintStrokeCuts(stroke: Pick<PaintStroke, "mode">) {
  return stroke.mode !== "fill" && stroke.mode !== "gaps" && stroke.mode !== "faces" && stroke.mode !== "smooth";
}

/**
 * The runs of a stroke of faces as they are kept: whole numbers, each run inside the mesh's `faceCount` faces and after
 * the one before it, runs that touch joined. Null when no run is left.
 */
function faceRuns(value: unknown, faceCount: number): number[] | null {
  if (!Array.isArray(value)) return null;
  const runs: number[] = [];
  for (let at = 0; at + 1 < value.length; at += 2) {
    const first = value[at];
    const count = value[at + 1];
    if (!Number.isInteger(first) || !Number.isInteger(count) || first < 0 || count < 1 || first + count > faceCount) continue;
    const end = runs.length ? runs[runs.length - 2] + runs[runs.length - 1] : 0;
    if (runs.length && first < end) continue;
    if (runs.length && first === end) runs[runs.length - 1] += count;
    else runs.push(first, count);
  }
  return runs.length ? runs : null;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** Keeps every setting of the panel inside what the tool offers. */
export function normalizePaintTool(settings: Partial<PaintToolSettings>): PaintToolSettings {
  return {
    mode: TOOL_MODES.find((mode) => mode === settings.mode) ?? "fill",
    color: normalizeHexColor(settings.color) ?? DEFAULT_PAINT_TOOL.color,
    erase: settings.erase === true,
    angle: clamp(finite(settings.angle) ? settings.angle : PAINT_DEFAULT_ANGLE, PAINT_MIN_ANGLE, PAINT_MAX_ANGLE),
    diameter: clamp(finite(settings.diameter) ? settings.diameter : PAINT_DEFAULT_DIAMETER, PAINT_MIN_DIAMETER, PAINT_MAX_DIAMETER),
    pressure: settings.pressure !== false,
    smooth: Math.round(clamp(finite(settings.smooth) ? settings.smooth : PAINT_DEFAULT_SMOOTH, 0, 100)),
    ball: settings.ball === true,
    band: clamp(finite(settings.band) ? settings.band : PAINT_DEFAULT_BAND, PAINT_MIN_BAND, PAINT_MAX_BAND),
    bandFrom: clamp(finite(settings.bandFrom) ? settings.bandFrom : 0, -PAINT_MAX_BAND, PAINT_MAX_BAND_FROM),
    gapArea: clamp(finite(settings.gapArea) ? settings.gapArea : PAINT_DEFAULT_GAP_AREA, PAINT_MIN_GAP_AREA, PAINT_MAX_GAP_AREA),
    smoothStrength: clamp(finite(settings.smoothStrength) ? settings.smoothStrength : PAINT_SMOOTH_DEFAULT_STRENGTH, PAINT_SMOOTH_MIN_STRENGTH, PAINT_SMOOTH_MAX_STRENGTH),
    smoothAngle: clamp(finite(settings.smoothAngle) ? settings.smoothAngle : PAINT_SMOOTH_DEFAULT_ANGLE, PAINT_SMOOTH_MIN_ANGLE, PAINT_SMOOTH_MAX_ANGLE),
    mirrorX: settings.mirrorX === true,
    mirrorY: settings.mirrorY === true,
    mirrorZ: settings.mirrorZ === true,
  };
}

/** The angles the mouse wheel goes through: by one degree where a small one tells much, in larger steps up to 90. */
const ANGLE_STOPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90];

/** A fill's angle one notch of the wheel on: the next larger (`direction` 1) or smaller (-1) of those it goes through. */
export function steppedFillAngle(angle: number, direction: 1 | -1) {
  if (direction > 0) return ANGLE_STOPS.find((stop) => stop > angle + 1e-6) ?? PAINT_MAX_ANGLE;
  return ANGLE_STOPS.findLast((stop) => stop < angle - 1e-6) ?? PAINT_MIN_ANGLE;
}

/** How wide a pen pressed this hard (0 to 1, as the browser reports it) paints with `diameter` set. */
export function pressureDiameter(diameter: number, pressure: number) {
  const share = PAINT_MIN_PRESSURE_SHARE + (1 - PAINT_MIN_PRESSURE_SHARE) * clamp(finite(pressure) ? pressure : 1, 0, 1);
  return clamp(diameter * share, PAINT_MIN_DIAMETER, PAINT_MAX_DIAMETER);
}

function vec3(value: unknown): PaintVec3 | null {
  return Array.isArray(value) && value.length === 3 && value.every(finite) ? [value[0], value[1], value[2]] : null;
}

function unit(value: unknown): PaintVec3 | null {
  const vector = vec3(value);
  if (!vector) return null;
  const length = Math.hypot(...vector);
  return length > 1e-9 ? [vector[0] / length, vector[1] / length, vector[2] / length] : null;
}

/** A drawn outline with at most `limit` points, every n-th kept so the shape stays as drawn. */
export function thinnedOutline(points: ReadonlyArray<[number, number]>, limit = PAINT_MAX_OUTLINE_POINTS): Array<[number, number]> {
  if (points.length <= limit) return points.map(([x, y]) => [x, y]);
  const step = points.length / limit;
  return Array.from({ length: limit }, (_, index) => {
    const [x, y] = points[Math.floor(index * step)];
    return [x, y];
  });
}

/**
 * A stroke as it is kept, or null when it cannot be one: read from a saved design or from an MCP call,
 * so everything is checked. Numbers are rounded to what a print can show, which keeps the file short.
 */
/** A smoothing stroke's metric as it is kept: nine numbers of a matrix that can be turned back, null for none or for one that changes nothing. */
function smoothMetric(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length !== 9 || !value.every(finite)) return null;
  const m = (value as number[]).map((entry) => Number(entry.toFixed(6)));
  const determinant = m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
  if (!(Math.abs(determinant) > 1e-9)) return null;
  return m.every((entry, index) => Math.abs(entry - (index % 4 === 0 ? 1 : 0)) < 1e-6) ? null : m;
}

export function normalizePaintStroke(value: unknown): PaintStroke | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const mode = STROKE_MODES.find((entry) => entry === raw.mode) ?? null;
  const size = vec3(raw.size);
  const round = (entry: number, digits = 4) => Number(entry.toFixed(digits));
  const roundVec = (entry: PaintVec3, digits = 4): PaintVec3 => [round(entry[0], digits), round(entry[1], digits), round(entry[2], digits)];
  const roundedSize = size ? roundVec(size) : null;
  if (!mode || !roundedSize || roundedSize.some((entry) => entry <= 0)) return null;
  const color = raw.color === undefined || raw.color === null ? undefined : normalizeHexColor(String(raw.color));
  if (raw.color !== undefined && raw.color !== null && !color) return null;
  const stroke: PaintStroke = { mode, ...(color ? { color } : {}), size: roundedSize };
  if (mode === "faces") {
    const faceCount = raw.faceCount;
    if (!Number.isInteger(faceCount) || (faceCount as number) < 1 || (faceCount as number) > PAINT_MAX_FACE_COUNT) return null;
    const faces = faceRuns(raw.faces, faceCount as number);
    if (!faces) return null;
    stroke.faces = faces;
    stroke.faceCount = faceCount as number;
    return stroke;
  }
  if (mode === "gaps") {
    // It paints nothing itself, so it has no colour.
    delete stroke.color;
    stroke.area = round(clamp(finite(raw.area) ? raw.area : PAINT_DEFAULT_GAP_AREA, PAINT_MIN_GAP_AREA, PAINT_MAX_GAP_AREA), 3);
    return stroke;
  }
  if (mode === "smooth") {
    // Nor does this one.
    delete stroke.color;
    stroke.strength = round(clamp(finite(raw.strength) ? raw.strength : PAINT_SMOOTH_DEFAULT_STRENGTH, PAINT_SMOOTH_MIN_STRENGTH, PAINT_SMOOTH_MAX_STRENGTH), 3);
    stroke.angle = round(clamp(finite(raw.angle) ? raw.angle : PAINT_SMOOTH_DEFAULT_ANGLE, PAINT_SMOOTH_MIN_ANGLE, PAINT_SMOOTH_MAX_ANGLE), 2);
    // Where the brush went; a path with no point that can be one is none, and the stroke would smooth everything: it is no stroke.
    if (raw.path !== undefined && raw.path !== null) {
      const points = (Array.isArray(raw.path) ? raw.path : []).map(vec3).filter((point): point is PaintVec3 => point !== null);
      if (!points.length) return null;
      const kept = thinnedOutline(points.map((_, index) => [index, 0] as [number, number]), PAINT_MAX_PATH_POINTS).map(([index]) => points[index]);
      if (kept[kept.length - 1] !== points[points.length - 1]) kept[kept.length - 1] = points[points.length - 1];
      stroke.path = kept.map((entry) => roundVec(entry));
      stroke.diameter = round(clamp(finite(raw.diameter) ? raw.diameter : PAINT_DEFAULT_DIAMETER, PAINT_MIN_DIAMETER, PAINT_MAX_DIAMETER));
    }
    const metric = smoothMetric(raw.metric);
    if (metric) stroke.metric = metric;
    return stroke;
  }
  if (mode === "fill" || mode === "circle" || mode === "height") {
    const point = vec3(raw.point);
    const normal = unit(raw.normal);
    if (!point || !normal) return null;
    stroke.point = roundVec(point);
    stroke.normal = roundVec(normal, 6);
    if (mode === "fill") stroke.angle = round(clamp(finite(raw.angle) ? raw.angle : PAINT_DEFAULT_ANGLE, PAINT_MIN_ANGLE, PAINT_MAX_ANGLE), 2);
    else if (mode === "height") stroke.band = round(clamp(finite(raw.band) ? raw.band : PAINT_DEFAULT_BAND, PAINT_MIN_BAND, PAINT_MAX_BAND));
    else stroke.diameter = round(clamp(finite(raw.diameter) ? raw.diameter : PAINT_DEFAULT_DIAMETER, PAINT_MIN_DIAMETER, PAINT_MAX_DIAMETER));
    if (mode === "circle" && raw.ball === true) stroke.ball = true;
    return stroke;
  }
  if (mode === "brush") {
    const rawPath = Array.isArray(raw.path) ? raw.path : [];
    const rawNormals = Array.isArray(raw.normals) ? raw.normals : [];
    const rawDiameters = Array.isArray(raw.diameters) && raw.diameters.length === rawPath.length ? raw.diameters : null;
    const points: Array<{ point: PaintVec3; normal: PaintVec3; diameter: number | null }> = [];
    rawPath.forEach((entry, index) => {
      const point = vec3(entry);
      const normal = unit(rawNormals[index]);
      if (!point || !normal) return;
      const width = rawDiameters?.[index];
      points.push({ point, normal, diameter: finite(width) ? clamp(width, PAINT_MIN_DIAMETER, PAINT_MAX_DIAMETER) : null });
    });
    if (!points.length) return null;
    const kept = thinnedOutline(points.map((_, index) => [index, 0] as [number, number]), PAINT_MAX_PATH_POINTS).map(([index]) => points[index]);
    // The last point stays, so a thinned line still ends where it was drawn to.
    if (kept[kept.length - 1] !== points[points.length - 1]) kept[kept.length - 1] = points[points.length - 1];
    stroke.diameter = round(clamp(finite(raw.diameter) ? raw.diameter : PAINT_DEFAULT_DIAMETER, PAINT_MIN_DIAMETER, PAINT_MAX_DIAMETER));
    stroke.path = kept.map((entry) => roundVec(entry.point));
    stroke.normals = kept.map((entry) => roundVec(entry.normal, 6));
    if (kept.some((entry) => entry.diameter !== null)) stroke.diameters = kept.map((entry) => round(entry.diameter ?? stroke.diameter!));
    if (raw.ball === true) stroke.ball = true;
    return stroke;
  }
  const origin = vec3(raw.origin);
  const right = unit(raw.right);
  const up = unit(raw.up);
  const forward = unit(raw.forward);
  const outline = Array.isArray(raw.outline)
    ? raw.outline.filter((point): point is [number, number] => Array.isArray(point) && point.length === 2 && finite(point[0]) && finite(point[1]))
    : [];
  if (!origin || !right || !up || !forward || outline.length < 3) return null;
  stroke.origin = roundVec(origin);
  stroke.right = roundVec(right, 6);
  stroke.up = roundVec(up, 6);
  stroke.forward = roundVec(forward, 6);
  stroke.perspective = raw.perspective === true;
  // A point on the plane in front of the eye is a fraction of a millimetre; across a flat view it is millimetres.
  const digits = stroke.perspective ? 6 : 4;
  stroke.outline = thinnedOutline(outline).map(([x, y]) => [round(x, digits), round(y, digits)]);
  if (Array.isArray(raw.path) && raw.path.length && raw.path.length <= PAINT_MAX_PATH_POINTS && Array.isArray(raw.normals)) {
    const normals = raw.normals;
    const kept = raw.path.flatMap((entry, index) => {
      const point = vec3(entry);
      const normal = unit(normals[index]);
      return point && normal ? [{ point: roundVec(point), normal: roundVec(normal, 6) }] : [];
    });
    if (kept.length) {
      stroke.path = kept.map((entry) => entry.point);
      stroke.normals = kept.map((entry) => entry.normal);
    }
  }
  return stroke;
}

/**
 * The strokes of a saved design or an MCP call, those that can be strokes: at most PAINT_MAX_STROKES face strokes and
 * at most PAINT_MAX_STROKES hand strokes (the last of each, matching PAINT_MAX_STORED_STROKES so withPaintSince keeping
 * part colours beside 499 hand strokes does not drop the oldest).
 */
export function normalizePaintStrokes(value: unknown): PaintStroke[] {
  if (!Array.isArray(value)) return [];
  const valid = value.map(normalizePaintStroke).filter((stroke): stroke is PaintStroke => stroke !== null);
  let faceCount = 0;
  for (const stroke of valid) if (stroke.mode === "faces") faceCount += 1;
  let faceDrop = Math.max(0, faceCount - PAINT_MAX_STROKES);
  let handDrop = Math.max(0, valid.length - faceCount - PAINT_MAX_STROKES);
  if (!faceDrop && !handDrop) return valid;
  return valid.filter((stroke) => {
    if (stroke.mode === "faces") {
      if (faceDrop > 0) {
        faceDrop -= 1;
        return false;
      }
      return true;
    }
    if (handDrop > 0) {
      handDrop -= 1;
      return false;
    }
    return true;
  });
}

/**
 * Whether a body can be painted: one solid body of its own, or a group cut into one body (a body with its
 * holes cut, an intersection, a hull) in one colour. A hole, a sketch or a picture cannot, nor a bundle or a
 * group of separate parts (their parts are painted on their own) or a group showing its parts' colours.
 */
export function canPaintShape(shape: WorkplaneShape) {
  if (shape.hole || isNonSolidShape(shape) || shape.kind === "ruler") return false;
  if (!shape.groupedShapes?.length) return true;
  return Boolean(shape.importedMesh) && shape.groupOperation !== "bundle" && !groupShowsPartColors(shape);
}

/** The bodies of a selection that the paint tool takes, all at once (Discussion #3096): those it can paint, in view and not locked. */
export function paintableBodies(shapes: readonly WorkplaneShape[]) {
  return shapes.filter((shape) => !shape.hidden && !shape.locked && canPaintShape(shape));
}

/**
 * The colours of a design to paint with: those of its solid bodies and of their paint, the parts of groups
 * included, in the order they come, at most `limit` of them.
 */
export function designPaintColors(shapes: readonly WorkplaneShape[], limit = 21): string[] {
  const colors: string[] = [];
  const visit = (list: readonly WorkplaneShape[]) => list.forEach((shape) => {
    if (shape.hole || isNonSolidShape(shape)) return;
    [shape.color, ...paintColors(shape)].forEach((color) => {
      const hex = normalizeHexColor(color);
      if (hex && !colors.includes(hex)) colors.push(hex);
    });
    if (shape.groupedShapes?.length) visit(shape.groupedShapes);
  });
  visit(shapes);
  return colors.slice(0, limit);
}

/** How far apart two colours are, 0 to about 441: the distance of their red, green and blue. */
function colorDistance(a: string, b: string) {
  const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const [left, right] = [channels(a), channels(b)];
  return Math.hypot(left[0] - right[0], left[1] - right[1], left[2] - right[2]);
}

/**
 * The colour the tool starts with on a body: the one painted with last (`last`), unless it is hardly the body's own;
 * else the first colour of the design that stands apart from the body's; else white on a dark or strong body, near
 * black on a light one, as a pattern part starts (surfaceTextureShape.ts).
 */
export function paintStartColor(bodyColor: string, designColors: readonly string[], last: string | null) {
  const body = normalizeHexColor(bodyColor) ?? "#000000";
  const apart = (color: string | null | undefined) => {
    const hex = normalizeHexColor(color);
    return hex && colorDistance(hex, body) > 80 ? hex : null;
  };
  if (apart(last)) return apart(last)!;
  const fromDesign = designColors.map(apart).find(Boolean);
  if (fromDesign) return fromDesign;
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(body.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#111111" : "#ffffff";
}

/** The colours a body's paint shows, in the order they were first used; the eraser gives none. */
export function paintColors(shape: Pick<WorkplaneShape, "paint">): string[] {
  const colors: string[] = [];
  const seen = new Set<string>();
  shape.paint?.forEach((stroke) => {
    if (!stroke.color) return;
    const key = stroke.color.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      colors.push(key);
    }
  });
  return colors;
}
