import * as THREE from "three";
import { extrudeOutlineGeometry, type OutlinePoint } from "@/lib/outlineExtrusion";
import type { ProfileBarPiece } from "@/lib/profileBar";
import type { ShapeCustomization, WorkplaneShape } from "@/types/layerling";

/**
 * The corrugated sheet (Discussion #2824): roofing and siding for model buildings, halls and sheds, as a sheet of one
 * thickness with a wave, trapezoidal ribs, ribs with two low stiffeners between them, or standing seams, and the two
 * sheets most metal buildings in North America have, the R panel and the Ag panel (Discussion #3159).
 *
 * It lies in the box like the profile bar: the section stands in the front view (x across, z up from 0) and is pushed
 * along the depth, so width and height are the section and the depth is how long the sheet is, along its corrugations.
 *
 * A whole number of corrugations always fits across the width, the pitch asked for is brought to the nearest that does.
 * So both edges end in the middle of a valley, flat and as thick as the sheet, and a second sheet beside the first
 * carries the pattern on.
 *
 * One outline, straight lines and true arcs, gives both the display mesh here and the exact CAD body
 * (cadProfileExtrusion.ts). The wave is drawn with arcs of a circle that run into each other, the way sheet is rolled:
 * its two sides are arcs about the same middle, so it is equally thick everywhere and every face is a true cylinder.
 */
export const CORRUGATED_TYPES = ["wave", "trapezoid", "rib", "rPanel", "agPanel", "seam"] as const;
export type CorrugatedType = (typeof CORRUGATED_TYPES)[number];

export const DEFAULT_CORRUGATED_TYPE: CorrugatedType = "wave";
export const DEFAULT_CORRUGATED_SIZE = { width: 60, depth: 60, height: 3 } as const;
export const MIN_CORRUGATED_THICKNESS = 0.2;
export const MIN_CORRUGATED_PITCH = 0.5;
/** More corrugations than this take the CAD kernel long and are finer than a nozzle on any sheet that fits a printer. */
export const MAX_CORRUGATIONS = 300;

/**
 * The pitch a new sheet starts with, by its height: real sheets have about these proportions. The R panel's ribs are
 * 1 1/4 inches high and 12 apart, the Ag panel's 3/4 of an inch high and 9 apart, whoever makes them.
 */
const PITCH_BY_HEIGHT: Record<CorrugatedType, number> = { wave: 2.5, trapezoid: 20 / 3, rib: 20 / 3, rPanel: 12 / 1.25, agPanel: 9 / 0.75, seam: 5 };
/** How much of the height the sheet's own thickness may take, so a corrugation is left. */
const THICKNESS_SHARE = 0.8;
/** How near to the point where two walls meet, or a flat is used up, the thickness may come. */
const ROOM_SHARE = 0.9;

export type CorrugatedFields = Pick<WorkplaneShape, "corrugatedType" | "corrugatedThickness" | "corrugatedPitch">;
export type CorrugatedSection = CorrugatedFields & { width: number; height: number };

export type CorrugatedLayout = {
  type: CorrugatedType;
  width: number;
  height: number;
  /** The thickness the sheet is built with: the one stored, within what the section takes. */
  thickness: number;
  /** The pitch asked for, within the sheet's width. */
  pitch: number;
  /** How many corrugations lie side by side, and the pitch that gives them. */
  count: number;
  builtPitch: number;
  limits: { thickness: number; pitch: number };
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function tenth(value: number) {
  return Math.round(value * 10) / 10;
}

export function normalizeCorrugatedType(value: unknown): CorrugatedType {
  return (CORRUGATED_TYPES as readonly unknown[]).includes(value) ? (value as CorrugatedType) : DEFAULT_CORRUGATED_TYPE;
}

/** What a request or the saved defaults name, no smaller than the smallest a sheet is built with: a project file refuses a measure below 0. */
export function heldCorrugatedMeasures(fields: CorrugatedFields): Pick<CorrugatedFields, "corrugatedThickness" | "corrugatedPitch"> {
  return {
    ...(fields.corrugatedThickness === undefined ? {} : { corrugatedThickness: Math.max(MIN_CORRUGATED_THICKNESS, fields.corrugatedThickness) }),
    ...(fields.corrugatedPitch === undefined ? {} : { corrugatedPitch: Math.max(MIN_CORRUGATED_PITCH, fields.corrugatedPitch) }),
  };
}

/** The measures a sheet of this type and height starts with: 0.8 mm is two lines of a 0.4 mm nozzle, a low sheet gets one. */
export function corrugatedStartFields(type: CorrugatedType, height: number) {
  return {
    corrugatedType: type,
    corrugatedThickness: tenth(clamp(height * 0.27, 0.4, 0.8)),
    corrugatedPitch: Math.max(MIN_CORRUGATED_PITCH, tenth(height * PITCH_BY_HEIGHT[type])),
  };
}

/** The types drawn as a line of straight pieces. */
type RibType = Exclude<CorrugatedType, "wave" | "seam">;

/**
 * One corrugation of the straight-lined types as the corners of its middle line: x as a share of the pitch, z as a share
 * of the way from the valley to the crest. The first and the last corner have the flat of the valley beside them.
 *
 * The R panel and the Ag panel follow the makers' section drawings: on the R panel a rib about 3 1/8 inches wide at its
 * foot and 1 at its top, on the Ag panel one 1 7/8 inches wide at its foot whose narrow top stands on two shoulders.
 */
const RIB_CORNERS: Record<RibType, ReadonlyArray<readonly [number, number]>> = {
  trapezoid: [[0.28, 0], [0.4, 1], [0.6, 1], [0.72, 0]],
  rib: [
    [0.09, 0], [0.13, 0.2], [0.18, 0.2], [0.22, 0],
    [0.37, 0], [0.43, 1], [0.57, 1], [0.63, 0],
    [0.78, 0], [0.82, 0.2], [0.87, 0.2], [0.91, 0],
  ],
  rPanel: [
    [0.087, 0], [0.105, 0.11], [0.179, 0.11], [0.197, 0],
    [0.369, 0], [0.458, 1], [0.542, 1], [0.631, 0],
    [0.803, 0], [0.821, 0.11], [0.895, 0.11], [0.913, 0],
  ],
  agPanel: [
    [0.102, 0], [0.116, 0.17], [0.184, 0.17], [0.198, 0],
    [0.398, 0], [0.454, 0.83], [0.467, 0.83], [0.478, 1], [0.522, 1], [0.533, 0.83], [0.546, 0.83], [0.602, 0],
    [0.802, 0], [0.816, 0.17], [0.884, 0.17], [0.898, 0],
  ],
};

/**
 * The thickest sheet these ribs can be folded from. At a fold one side of the sheet gets shorter and the other longer,
 * each by half the thickness times the tangent of half the angle. Between two folds of one way both take from the same
 * side, between two opposite ones (a slope, or the shoulder of an Ag panel's rib) they even out; every piece must be
 * left some of its length. The angles are taken at the full height, which the ribs of a sheet with a thickness never
 * quite reach.
 */
function ribThicknessLimit(type: RibType, pitch: number, height: number) {
  const corners = RIB_CORNERS[type];
  const count = corners.length;
  // The last corner's flat runs on to the first one of the next corrugation.
  const across = corners.map(([x], i) => (corners[(i + 1) % count][0] + (i + 1 === count ? 1 : 0) - x) * pitch);
  const angles = corners.map(([, z], i) => Math.atan2((corners[(i + 1) % count][1] - z) * height, across[i]));
  const folds = angles.map((angle, i) => Math.tan((angle - angles[(i - 1 + count) % count]) / 2));
  let limit = Infinity;
  for (let i = 0; i < count; i += 1) {
    const taken = Math.abs(folds[i] + folds[(i + 1) % count]);
    if (taken > 1e-9) limit = Math.min(limit, (2 * across[i]) / taken);
  }
  return limit;
}

/** The section's measures within what its box takes, and the largest of each. The stored values are left as they are. */
export function corrugatedLayout(shape: CorrugatedSection): CorrugatedLayout {
  const type = normalizeCorrugatedType(shape.corrugatedType);
  const width = Math.max(0.01, finiteOr(shape.width, DEFAULT_CORRUGATED_SIZE.width));
  const height = Math.max(0.01, finiteOr(shape.height, DEFAULT_CORRUGATED_SIZE.height));
  const start = corrugatedStartFields(type, height);
  const pitch = clamp(finiteOr(shape.corrugatedPitch, start.corrugatedPitch), Math.min(MIN_CORRUGATED_PITCH, width), width);
  // Half way between two counts a rounding error must not decide, or a sheet scaled all round could lose a corrugation.
  const count = clamp(Math.round(width / pitch + 1e-6), 1, MAX_CORRUGATIONS);
  const builtPitch = width / count;
  // On a wave as steep as it gets half a pitch lies between two walls, and a seam is the sheet folded double.
  const room = type === "wave" ? builtPitch / 2 : type === "seam" ? builtPitch / 4 : ribThicknessLimit(type, builtPitch, height);
  const maxThickness = Math.min(height * THICKNESS_SHARE, room * ROOM_SHARE);
  const thickness = clamp(finiteOr(shape.corrugatedThickness, start.corrugatedThickness), Math.min(MIN_CORRUGATED_THICKNESS, maxThickness), maxThickness);
  return { type, width, height, thickness, pitch, count, builtPitch, limits: { thickness: maxThickness, pitch: width } };
}

/** The wave: under and over each valley and crest one arc, joined where the wave turns, or by an upright wall where it is steep. */
function waveOutline({ width, height, thickness, count, builtPitch }: CorrugatedLayout): ProfileBarPiece[] {
  const half = thickness / 2;
  const across = builtPitch / 4;
  const up = (height - thickness) / 2;
  const steep = up >= across;
  const radius = steep ? across : (across * across + up * up) / (2 * up);
  const sweep = steep ? Math.PI / 2 : 2 * Math.atan2(up, across);
  const left = -width / 2;
  const down = -Math.PI / 2;
  const valley = (index: number, r: number, from: number, to: number): ProfileBarPiece => ({
    kind: "arc", cx: left + index * builtPitch, cz: half + radius, r,
    // The sheet's two edges stand in the middle of a valley.
    start: down + (index === 0 ? Math.max(0, from) : index === count ? Math.min(0, from) : from),
    end: down + (index === 0 ? Math.max(0, to) : index === count ? Math.min(0, to) : to),
  });
  const crest = (index: number, r: number, from: number, to: number): ProfileBarPiece => ({
    kind: "arc", cx: left + (index + 0.5) * builtPitch, cz: height - half - radius, r, start: Math.PI / 2 + from, end: Math.PI / 2 + to,
  });
  const below: ProfileBarPiece[] = [valley(0, radius + half, -sweep, sweep)];
  for (let i = 0; i < count; i += 1) below.push(crest(i, radius - half, sweep, -sweep), valley(i + 1, radius + half, -sweep, sweep));
  const above: ProfileBarPiece[] = [valley(count, radius - half, sweep, -sweep)];
  for (let i = count - 1; i >= 0; i -= 1) above.push(crest(i, radius + half, -sweep, sweep), valley(i, radius - half, sweep, -sweep));
  return [...below, ...above];
}

/** Trapezoidal ribs: the middle line moved out by half the thickness to both sides, square to each of its pieces. */
function ribOutline({ type, width, height, thickness, count, builtPitch }: CorrugatedLayout): ProfileBarPiece[] {
  const half = thickness / 2;
  const left = -width / 2;
  const line = [{ x: left, z: half }];
  for (let i = 0; i < count; i += 1) {
    for (const [x, z] of RIB_CORNERS[type as RibType]) line.push({ x: left + (i + x) * builtPitch, z: half + z * (height - thickness) });
  }
  line.push({ x: width / 2, z: half });
  const angles = line.slice(1).map((point, index) => Math.atan2(point.z - line[index].z, point.x - line[index].x));
  const side = (sign: number) => line.map((point, index): ProfileBarPiece => {
    const before = angles[Math.max(0, index - 1)];
    const after = angles[Math.min(angles.length - 1, index)];
    const middle = (before + after) / 2;
    const reach = (sign * half) / Math.cos((after - before) / 2);
    return { kind: "point", x: point.x - Math.sin(middle) * reach, z: point.z + Math.cos(middle) * reach };
  });
  return [...side(-1), ...side(1).reverse()];
}

/** Standing seams: a flat sheet, in the middle of each pitch the seam where two sheets are folded together, twice as thick. */
function seamOutline({ width, height, thickness, count, builtPitch }: CorrugatedLayout): ProfileBarPiece[] {
  const points = [{ x: -width / 2, z: 0 }, { x: width / 2, z: 0 }, { x: width / 2, z: thickness }];
  for (let i = count - 1; i >= 0; i -= 1) {
    const middle = -width / 2 + (i + 0.5) * builtPitch;
    points.push({ x: middle + thickness, z: thickness }, { x: middle + thickness, z: height }, { x: middle - thickness, z: height }, { x: middle - thickness, z: thickness });
  }
  points.push({ x: -width / 2, z: thickness });
  return points.map((point) => ({ kind: "point", ...point }));
}

/** The outline once round, counter-clockwise in the front view. */
export function corrugatedOutline(shape: CorrugatedSection): ProfileBarPiece[] {
  const layout = corrugatedLayout(shape);
  return layout.type === "wave" ? waveOutline(layout) : layout.type === "seam" ? seamOutline(layout) : ribOutline(layout);
}

/** The section as points (x across, y up), arcs walked in steps of at most 15 degrees that stay within 0.005 mm of the circle. */
export function corrugatedLoop(shape: CorrugatedSection): OutlinePoint[] {
  const points: OutlinePoint[] = [];
  const add = (x: number, y: number) => {
    const last = points[points.length - 1];
    // One arc ends where the next begins: twice the same corner would leave a wall without width.
    if (!last || Math.hypot(last.x - x, last.y - y) > 1e-7) points.push({ x, y });
  };
  for (const piece of corrugatedOutline(shape)) {
    if (piece.kind === "point") {
      add(piece.x, piece.z);
      continue;
    }
    const sweep = piece.end - piece.start;
    const step = Math.min(Math.PI / 12, 2 * Math.acos(clamp(1 - 0.005 / piece.r, 0, 1)));
    // An even number, so a whole crest or valley has a corner in its middle and the sheet is as high as its box.
    const steps = 2 * Math.max(1, Math.ceil(Math.abs(sweep) / Math.max(step, 1e-4) / 2 - 1e-9));
    for (let i = 0; i <= steps; i += 1) {
      const angle = piece.start + (sweep * i) / steps;
      add(piece.cx + piece.r * Math.cos(angle), piece.cz + piece.r * Math.sin(angle));
    }
  }
  return points;
}

/** The sheet as a closed mesh: the section x across and y up from 0, its length along z about the middle. */
export function createCorrugatedSheetGeometry(shape: CorrugatedSection & { depth: number }): THREE.BufferGeometry {
  const depth = Math.max(0.01, finiteOr(shape.depth, DEFAULT_CORRUGATED_SIZE.depth));
  const geometry = extrudeOutlineGeometry([corrugatedLoop(shape)], depth);
  // (x, e, section y) -> (x, section y, depth / 2 - e), the frame the exact body is laid in too.
  geometry.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, depth / 2, 0, 0, 0, 1));
  geometry.computeBoundingBox();
  return geometry;
}

/** What changing the type does: the sheet keeps its size and its thickness, the pitch starts anew, as a wave is much narrower than a rib. */
export function corrugatedTypePatch(shape: CorrugatedSection, type: CorrugatedType): Partial<WorkplaneShape> {
  if (normalizeCorrugatedType(shape.corrugatedType) === type) return {};
  return { corrugatedType: type, corrugatedPitch: corrugatedStartFields(type, shape.height).corrugatedPitch };
}

/** The saved defaults of the sheet for a sheet of this type: a pitch saved for another type says nothing about this one's. */
export function corrugatedDefaultsForType(saved: ShapeCustomization | undefined, type: CorrugatedType): ShapeCustomization {
  const kept = { ...saved, corrugatedType: type };
  return normalizeCorrugatedType(saved?.corrugatedType) === type ? kept : { ...kept, corrugatedPitch: undefined };
}

/** The measures of a sheet that is stretched: it keeps its corrugations, each as much wider as the sheet is. Made only longer, its section stays as it was asked for. */
export function corrugatedScaledPatch(shape: CorrugatedSection, scaleX: number, scaleY: number): Partial<WorkplaneShape> {
  if (Math.abs(scaleX - 1) <= 1e-6 && Math.abs(scaleY - 1) <= 1e-6) return {};
  const layout = corrugatedLayout(shape);
  return { corrugatedThickness: layout.thickness * Math.sqrt(Math.max(1e-6, scaleX * scaleY)), corrugatedPitch: layout.builtPitch * scaleX };
}

/**
 * Whether the sheet `next` is the body `shape` is drawn as once it is stretched to the size of `next`. Only a sheet
 * stretched alike both ways is: otherwise its flats and its slopes are drawn unequally thick, which no sheet is.
 */
export function corrugatedIsStretched(shape: CorrugatedSection, next: CorrugatedSection): boolean {
  const scaleX = next.width / shape.width;
  const scaleY = next.height / shape.height;
  const drawn = corrugatedLayout(shape);
  const built = corrugatedLayout(next);
  const near = 1e-3 * Math.max(MIN_CORRUGATED_THICKNESS, built.thickness);
  return drawn.type === built.type && drawn.count === built.count
    && Math.abs(drawn.thickness * scaleX - built.thickness) <= near && Math.abs(drawn.thickness * scaleY - built.thickness) <= near;
}
