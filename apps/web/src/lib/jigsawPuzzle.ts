import type { ManifoldToplevel, Mat4 } from "manifold-3d";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { quickVolume } from "@/lib/cadQuickVolume";
import { disposeManifold, groupOpensAsDrawn, paddedCutterShape, restoreGroupedChildren, shapeToManifoldSolid, targetsToManifoldSolid } from "@/lib/editorBooleans";
import { getManifoldRuntime, type ManifoldSolid } from "@/lib/editorMeshCore";
import { groupShowsPartColors } from "@/lib/groupColors";
import { groupShowsPartPaint } from "@/lib/groupPaint";
import { t } from "@/lib/i18n";
import { arcPoint, doubleArea, jigsawTabHeight, offsetLoop, pathPoints, type JigsawPoint, type JigsawSegment } from "@/lib/jigsawCurves";
import {
  layoutJigsaw,
  MAX_JIGSAW_COUNT,
  MAX_JIGSAW_PIECES,
  MAX_JIGSAW_PLAY,
  MAX_JIGSAW_TAB_SIZE,
  MIN_JIGSAW_COUNT,
  MIN_JIGSAW_PIECE,
  MIN_JIGSAW_PLAY,
  MIN_JIGSAW_TAB_SIZE,
  smallestJigsawHead,
  type JigsawLayout,
  type JigsawLayoutError,
  type JigsawLayoutOptions,
} from "@/lib/jigsawLayout";
import { jigsawLabelLoops } from "@/lib/jigsawNumbers";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { createLocalId } from "@/lib/localIds";
import { noteManifoldFault } from "@/lib/manifoldHandle";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { paintedSourceSolid, withFaceColors } from "@/lib/pieceOfPaintedBody";
import { isProgramLoadErrorMessage } from "@/lib/programLoadError";
import { displayShapeName } from "@/lib/shapeCatalog";
import { localizedErrorDetail } from "@/lib/userErrors";
import { canonicalizeShape, isNonSolidShape, meshYawDegrees, shapeHasShapeDeform } from "@/lib/workplaneShapes";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/**
 * Jigsaw puzzle: any flat body - a plate, a heart, a name sign, an imported outline, a plate with a picture painted on
 * it or with raised letters - cut into jigsaw pieces square to its flat side. Where the cuts go is worked out in the
 * plane of the plate (jigsawLayout.ts); here the body is laid into that plane, cut, and the pieces are laid back.
 *
 * Every piece is a body of its own that keeps the colours it was cut from. Its mesh comes from Manifold, and beside it
 * lies the exact body the CAD kernel cut from the same body along the same lines and arcs, wherever the body has one,
 * so a piece goes into the STEP file with flat and round walls and takes a fillet like any other exact body.
 */

export type JigsawOptions = JigsawLayoutOptions & {
  /** The pieces laid apart instead of in place, in mm between them; 0 leaves them in place. */
  spread: number;
  /** A number engraved in the underside of every piece. */
  numbers: boolean;
  /** A tray the puzzle lies in, beside it. */
  tray: boolean;
  /** The cuts drawn into the tray's floor, as a help. */
  trayLines: boolean;
};

export const JIGSAW_DEFAULTS: JigsawOptions = {
  columns: 5,
  rows: 4,
  play: 0.2,
  tabSize: 0.3,
  tabShape: "round",
  irregular: 0.5,
  seed: 1,
  spread: 0,
  numbers: false,
  tray: false,
  trayLines: true,
};
export const MAX_JIGSAW_SPREAD = 50;
export const MAX_JIGSAW_SEED = 9999;
/** From this many pieces on, making them takes a while. */
export const MANY_JIGSAW_PIECES = 120;
/** How long a piece of a puzzle opened anew is, about, in mm. */
const USUAL_PIECE = 28;
/** The tray: how much room is round the puzzle, how wide its rim is, how thick its floor, and how high the rim stands at most. */
const TRAY_ROOM = 0.4;
const TRAY_RIM = 4;
const TRAY_FLOOR = 1.6;
const TRAY_WALL = 5;
/** The lines in the tray's floor. */
const TRAY_LINE_WIDTH = 0.8;
/** The same where a small tab's rounds are too narrow for that. */
const TRAY_LINE_NARROW = 0.6;
const TRAY_LINE_DEPTH = 0.4;
/** A tray with the cuts of more pieces than this in its floor has thousands of faces: it stays a mesh, as the kernel would need half a minute for it. */
const TRAY_EXACT_PIECES = 60;
/** How deep a number is engraved at most, and as a share of a thin plate. */
const NUMBER_DEPTH = 0.4;
/** How long the exact pieces may take altogether, in ms: past it the rest stay meshes. */
const EXACT_BUDGET_MS = 90_000;

type Vec3 = [number, number, number];
/** The plane of the plate: across, up along the plate, and out of it, as directions in the scene, right-handed. */
export type JigsawFrame = { u: Vec3; v: Vec3; w: Vec3 };
/** The body seen from above in that plane, for the preview: its outline with its holes, and from where to where it reaches out of the plane. */
export type JigsawOutline = { frame: JigsawFrame; polygons: JigsawPoint[][]; low: number; high: number; width: number; height: number; hollow?: boolean };

type LengthWorkspace = Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> & { inchFormat?: WorkplaneWorkspaceSettings["inchFormat"] };
const DEFAULT_WORKSPACE: LengthWorkspace = { units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 1 };

function finiteNumber(value: unknown) {
  if (value === undefined || value === null || value === "" || typeof value === "boolean") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The options with a missing, mistyped or out-of-range value replaced by the nearest allowed one, and no more pieces than there may be. */
export function normalizeJigsawOptions(value?: Partial<Record<keyof JigsawOptions, unknown>> | null, base: JigsawOptions = JIGSAW_DEFAULTS): JigsawOptions {
  const number = (key: keyof JigsawOptions, min: number, max: number) => {
    const given = finiteNumber(value?.[key]);
    return clamp(given ?? (base[key] as number), min, max);
  };
  const flag = (key: keyof JigsawOptions) => (typeof value?.[key] === "boolean" ? (value[key] as boolean) : (base[key] as boolean));
  const shape = typeof value?.tabShape === "string" ? value.tabShape.trim().toLowerCase() : "";
  const columns = Math.round(number("columns", MIN_JIGSAW_COUNT, MAX_JIGSAW_COUNT));
  return {
    columns,
    rows: Math.min(Math.floor(MAX_JIGSAW_PIECES / columns), Math.round(number("rows", MIN_JIGSAW_COUNT, MAX_JIGSAW_COUNT))),
    play: number("play", MIN_JIGSAW_PLAY, MAX_JIGSAW_PLAY),
    tabSize: number("tabSize", MIN_JIGSAW_TAB_SIZE, MAX_JIGSAW_TAB_SIZE),
    tabShape: shape === "round" || shape === "wide" || shape === "angular" ? shape : base.tabShape,
    irregular: number("irregular", 0, 1),
    seed: Math.round(number("seed", 1, MAX_JIGSAW_SEED)),
    spread: number("spread", 0, MAX_JIGSAW_SPREAD),
    numbers: flag("numbers"),
    tray: flag("tray"),
    trayLines: flag("trayLines"),
  };
}

/** Validates jigsaw_puzzle parameters passed through the AI bridge (MCP), refusing wrong types or out-of-range values. */
export function validateJigsawMcpParams(params: Record<string, unknown>): void {
  const intRange = (key: string, min: number, max: number) => {
    const value = params[key];
    if (value === undefined) return undefined;
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
      throw new Error(`${key} must be a whole number from ${min} to ${max}`);
    }
    return value;
  };
  const numRange = (key: string, min: number, max: number) => {
    const value = params[key];
    if (value === undefined) return;
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
      throw new Error(`${key} must be a number from ${min} to ${max}`);
    }
  };
  const columns = intRange("columns", MIN_JIGSAW_COUNT, MAX_JIGSAW_COUNT);
  const rows = intRange("rows", MIN_JIGSAW_COUNT, MAX_JIGSAW_COUNT);
  if (columns !== undefined && rows !== undefined && columns * rows > MAX_JIGSAW_PIECES) {
    throw new Error(`columns x rows must be at most ${MAX_JIGSAW_PIECES}`);
  }
  numRange("play", MIN_JIGSAW_PLAY, MAX_JIGSAW_PLAY);
  numRange("tabSize", MIN_JIGSAW_TAB_SIZE, MAX_JIGSAW_TAB_SIZE);
  numRange("irregular", 0, 1);
  intRange("seed", 1, MAX_JIGSAW_SEED);
  numRange("spread", 0, MAX_JIGSAW_SPREAD);
  if (params.tabShape !== undefined && params.tabShape !== "round" && params.tabShape !== "wide" && params.tabShape !== "angular") {
    throw new Error("tabShape must be round, wide or angular");
  }
  for (const key of ["numbers", "tray", "trayLines"] as const) {
    if (params[key] !== undefined && typeof params[key] !== "boolean") {
      throw new Error(`${key} must be true or false`);
    }
  }
}

/** How many pieces a body `width` across and `height` up gets when none are asked for: about 28 mm each, at least two along its long side. */
export function automaticJigsawCounts(width: number, height: number) {
  const [long, short] = [Math.max(width, height), Math.min(width, height)];
  const size = clamp(USUAL_PIECE, MIN_JIGSAW_PIECE, Math.max(MIN_JIGSAW_PIECE, Math.max(long / 2.5, short / 4)));
  const count = (length: number, least: number) => clamp(Math.round(length / size), least, 12);
  const [along, across] = [count(long, 2), count(short, 1)];
  return width >= height ? { columns: along, rows: across } : { columns: across, rows: along };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crossed = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scaled = (a: Vec3, by: number): Vec3 => [a[0] * by || 0, a[1] * by || 0, a[2] * by || 0];
function unit(a: Vec3): Vec3 {
  const size = Math.hypot(...a) || 1;
  // Square to the scene but for float noise: exactly square.
  const exact = a.map((value) => (Math.abs(value / size) > 1 - 1e-9 ? Math.sign(value) : Math.abs(value / size) < 1e-9 ? 0 : value / size)) as Vec3;
  return exact;
}

/** A shape's own three axes in the scene. */
function shapeAxes(shape: WorkplaneShape): Vec3[] {
  const [a, b, c] = [shape.rotationX ?? 0, meshYawDegrees(shape), shape.rotationZ ?? 0].map((degrees) => (degrees * Math.PI) / 180);
  const [sa, ca, sb, cb, sc, cc] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)];
  // The columns of Rx · Ry · Rz, the order the editor turns in.
  return ([[cb * cc, ca * sc + sa * sb * cc, sa * sc - ca * sb * cc], [-cb * sc, ca * cc - sa * sb * sc, sa * cc + ca * sb * sc], [sb, -sa * cb, ca * cb]] as Vec3[]).map(unit);
}

/**
 * The plane a body is flat in, read from its faces: the way most of its surface looks, with a body that lies on the
 * plate cut from above unless another side is far larger, as on a plate that stands. In that plane, "across" follows
 * the straight sides of the body where it has any, then the axes it was turned by, and points to the right.
 */
export function jigsawFrame(mesh: { vertProperties: Float32Array; triVerts: Uint32Array; numProp: number }, axes: readonly Vec3[]): JigsawFrame {
  const sides = new Map<string, { area: number; largest: number; normal: Vec3 }>();
  const corner = (index: number): Vec3 => {
    const at = mesh.triVerts[index] * mesh.numProp;
    return [mesh.vertProperties[at], mesh.vertProperties[at + 1], mesh.vertProperties[at + 2]];
  };
  const canonical = (n: Vec3): Vec3 => (n[1] > 1e-6 || (Math.abs(n[1]) <= 1e-6 && (n[2] > 1e-6 || (Math.abs(n[2]) <= 1e-6 && n[0] > 0))) ? n : scaled(n, -1));
  for (let index = 0; index + 2 < mesh.triVerts.length; index += 3) {
    const [a, b, c] = [corner(index), corner(index + 1), corner(index + 2)];
    const normal = crossed([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    const area = Math.hypot(...normal) / 2;
    if (!(area > 1e-9)) continue;
    const n = canonical(scaled(normal, 1 / (2 * area)));
    const key = n.map((value) => Math.round(value * 50) || 0).join(",");
    const side = sides.get(key);
    if (!side) sides.set(key, { area, largest: area, normal: n });
    else {
      side.area += area;
      if (area > side.largest) {
        side.largest = area;
        side.normal = n;
      }
    }
  }
  const all = [...sides.values()].sort((one, two) => two.area - one.area);
  const nearest = (n: Vec3) => axes.flatMap((axis) => [axis, scaled(axis, -1)]).find((axis) => dot(axis, n) > 1 - 1e-6) ?? n;
  const upright = all.filter((side) => side.normal[1] > 0.999).reduce((sum, side) => sum + side.area, 0);
  let w: Vec3 = !all.length || upright >= 0.4 * all[0].area ? [0, 1, 0] : unit(nearest(all[0].normal));
  // Seen from above, or from the front where the plate stands.
  if (Math.abs(w[1]) > 0.3 ? w[1] < 0 : Math.abs(w[2]) > 1e-6 ? w[2] < 0 : w[0] < 0) w = scaled(w, -1);
  const right: Vec3 = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : unit(crossed([0, 1, 0], w));
  const walls = all.filter((side) => Math.abs(dot(side.normal, w)) < 1e-3);
  const wallArea = walls.reduce((sum, side) => sum + side.area, 0);
  let along: Vec3 | null = null;
  const straight = walls[0];
  if (straight && straight.area + (walls.find((side) => Math.abs(dot(side.normal, straight.normal)) < 1e-3)?.area ?? 0) >= 0.4 * wallArea) along = nearest(straight.normal);
  along ??= axes.find((axis) => Math.abs(dot(axis, w)) < 1e-6) ?? right;
  // Exactly square to the plane.
  const flat = unit([0, 1, 2].map((k) => along![k] - w[k] * dot(along!, w)) as Vec3);
  const across = crossed(w, flat);
  const u = [flat, scaled(flat, -1), across, scaled(across, -1)].reduce((best, next) => (dot(next, right) > dot(best, right) + 1e-6 ? next : best));
  return { u: unit(u), v: unit(crossed(w, u)), w };
}

/** Scene to plate: the frame's directions as rows (column-major). */
const intoPlate = ({ u, v, w }: JigsawFrame): Mat4 => [u[0], v[0], w[0], 0, u[1], v[1], w[1], 0, u[2], v[2], w[2], 0, 0, 0, 0, 1];
/** Plate to scene. */
const intoScene = ({ u, v, w }: JigsawFrame): Mat4 => [...u, 0, ...v, 0, ...w, 0, 0, 0, 0, 1];
/** The same turns for the CAD kernel: three rows of four. */
const rowsIntoPlate = ({ u, v, w }: JigsawFrame) => [...u, 0, ...v, 0, ...w, 0];
const rowsIntoScene = ({ u, v, w }: JigsawFrame) => [0, 1, 2].flatMap((k) => [u[k], v[k], w[k], 0]);

/** A way in the scene, told in the plane of the plate. */
const alongPlate = ({ u, v, w }: JigsawFrame, way: Vec3): Vec3 => [dot(way, u), dot(way, v), dot(way, w)];
const UP: Vec3 = [0, 1, 0];

/** The solids and holes of a selection that take part; a hidden body is left out, as the export leaves it out. */
function shownTargets(targets: readonly WorkplaneShape[]) {
  return targets.filter((shape) => !shape.hidden && !isNonSolidShape(shape));
}

type Made = { delete?: () => void };

/** The body laid into the plane of the plate, and its outline there. */
function layInPlate(body: ManifoldSolid, solids: readonly WorkplaneShape[], created: Made[], given?: JigsawFrame) {
  const mesh = body.getMesh();
  let frame = given;
  try {
    // The axes of the largest body turn the grid where no straight side does.
    const largest = [...solids].sort((one, two) => two.width * two.depth * two.height - one.width * one.depth * one.height)[0];
    frame ??= jigsawFrame(mesh, largest ? shapeAxes(largest) : []);
  } finally {
    (mesh as Made).delete?.();
  }
  const local = body.transform(intoPlate(frame));
  created.push(local);
  const box = local.boundingBox();
  const outline = local.project();
  created.push(outline);
  return { frame, local, outline, box };
}

export type JigsawOutlineResult = { outline: JigsawOutline } | { outline: null; error: string };

/** Whether the manifold holds an enclosed hollow cavity (an inward-wound shell with negative volume). */
function hasClosedCavity(body: ManifoldSolid, created: Made[]): boolean {
  const parts = keepAll(body.decompose(), created);
  return parts.some((part) => part.volume() < -1e-3);
}

/** What a selection looks like from above, for the preview in the panel; the pieces are cut from the same outline. */
export async function jigsawOutline(targets: readonly WorkplaneShape[]): Promise<JigsawOutlineResult> {
  const shown = shownTargets(targets);
  const solids = shown.filter((shape) => !shape.hole);
  if (!solids.length) return { outline: null, error: t("jigsaw.error.needsBody") };
  const created: Made[] = [];
  try {
    const runtime = await getManifoldRuntime();
    const body = targetsToManifoldSolid(runtime, shown, created as ManifoldSolid[]);
    if (!body) return { outline: null, error: t("jigsaw.error.notClosed") };
    const hollow = hasClosedCavity(body, created);
    const { frame, outline, box } = layInPlate(body, solids, created);
    const simple = outline.simplify(0.002);
    created.push(simple);
    const polygons = simple.toPolygons() as JigsawPoint[][];
    if (!polygons.length) return { outline: null, error: t("jigsaw.error.notClosed") };
    return { outline: { frame, polygons, low: box.min[2], high: box.max[2], width: box.max[0] - box.min[0], height: box.max[1] - box.min[1], ...(hollow ? { hollow: true } : {}) } };
  } catch (error) {
    noteManifoldFault(error);
    return { outline: null, error: jigsawKernelMessage(error) };
  } finally {
    Array.from(new Set(created)).forEach((value) => disposeManifold(value as ManifoldSolid));
  }
}

/** The cuts over an outline taken before, for the preview: quick enough to follow a slider. */
export function previewJigsaw(runtime: ManifoldToplevel, outline: JigsawOutline, options: JigsawLayoutOptions): JigsawLayout | { error: JigsawLayoutError } {
  const section = runtime.CrossSection.ofPolygons(outline.polygons);
  try {
    return layoutJigsaw(runtime, section, options);
  } finally {
    section.delete();
  }
}

/** Why a layout did not come about, in the panel's words. */
export function jigsawLayoutMessage(error: JigsawLayoutError, options: JigsawLayoutOptions, workspace: LengthWorkspace = DEFAULT_WORKSPACE) {
  if (error === "tooSmall") {
    const least = Math.max(MIN_JIGSAW_PIECE, smallestJigsawHead(options.tabShape, options.play) / MAX_JIGSAW_TAB_SIZE);
    return t("jigsaw.error.tooSmall", { size: formatLengthWithUnit(Math.ceil(least * 10) / 10, workspace) });
  }
  return t(error === "onePiece" ? "jigsaw.error.onePiece" : "jigsaw.error.failed");
}

function jigsawKernelMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (message && isProgramLoadErrorMessage(message)) return localizedErrorDetail(message);
  return message ? t("jigsaw.error.kernel", { message: localizedErrorDetail(message) }) : t("jigsaw.error.failed");
}

/** A solid with the colour of each run of its faces by the run's id, and the colour a cut through it shows. */
type ColoredSolid = { solid: ManifoldSolid; color: string; runs: Map<number, string> };

/** A solid whose faces are one run, in one colour. */
function inOneColor(solid: ManifoldSolid, color: string, runs: Map<number, string>, created: Made[]) {
  const whole = solid.asOriginal();
  created.push(whole);
  runs.set(whole.originalID(), color);
  return whole;
}

/**
 * Whether a group that shows its parts' colours can be taken apart into them for the cut, every group in it too. One that
 * was filleted, hollowed, textured or stretched as a whole is no longer the sum of its parts: it brings its colours along
 * as paint instead (coloredGroupAsPaintedBody), as a split does it.
 */
export function jigsawOpensGroup(shape: WorkplaneShape): boolean {
  if (!shape.groupedShapes?.length || !groupShowsPartColors(shape)) return true;
  const plain = shape.groupOperation === undefined || shape.groupOperation === "group" || shape.groupOperation === "bundle";
  if (!plain || shape.paint?.length || shape.edgeTreatments?.length || shape.cadBrep || shape.surfaceTexture || shapeHasShapeDeform(shape) || !groupOpensAsDrawn(shape)) return false;
  return shape.groupedShapes.every((part) => part.hole || jigsawOpensGroup(part));
}

/** Solids in their colours with holes taken out, each cut showing the colour of the solid it runs through. Null where a hole makes no body. */
function cutInColors(runtime: ManifoldToplevel, solids: ColoredSolid[], holes: readonly WorkplaneShape[], created: Made[]): ColoredSolid[] | null {
  if (!holes.length || !solids.length) return solids;
  const cutters = holes.map((hole) => shapeToManifoldSolid(runtime, paddedCutterShape(hole), created as ManifoldSolid[]));
  if (cutters.some((cutter) => !cutter || cutter.status() !== "NoError")) return null;
  const together = runtime.Manifold.union(cutters as ManifoldSolid[]);
  created.push(together);
  return solids.map(({ solid, color, runs }) => {
    const all = new Map(runs);
    const cut = solid.subtract(inOneColor(together, color, all, created));
    created.push(cut);
    return { solid: cut, color, runs: all };
  });
}

/**
 * The solids of a selection in their colours: a painted body with its paint, a group that shows its parts' colours as
 * those parts with the group's holes taken out of each. A hole in a bundle cuts what is beside the bundle, not its own
 * solids. Null where the colours cannot be told apart that way.
 */
function coloredSolids(runtime: ManifoldToplevel, shapes: readonly WorkplaneShape[], created: Made[]): ColoredSolid[] | null {
  const sets: { solids: ColoredSolid[]; loose: WorkplaneShape[] }[] = [];
  for (const shape of shapes.filter((entry) => !entry.hole)) {
    if (shape.groupedShapes?.length && groupShowsPartColors(shape)) {
      if (!jigsawOpensGroup(shape)) return null;
      // A group without Multicolor chosen for it does not show the paint on its parts.
      const paint = groupShowsPartPaint(shape);
      const parts = shownTargets(restoreGroupedChildren(shape)).map((part) => (paint || !part.paint?.length ? part : { ...part, paint: undefined }));
      const loose = shape.groupOperation === "bundle" ? parts.filter((part) => part.hole) : [];
      const inner = coloredSolids(runtime, loose.length ? parts.filter((part) => !part.hole) : parts, created);
      if (!inner) return null;
      sets.push({ solids: inner, loose });
      continue;
    }
    const solid = shapeToManifoldSolid(runtime, shape, created as ManifoldSolid[]);
    if (!solid || solid.status() !== "NoError" || solid.numTri() < 1) return null;
    // Without a painted mesh, as where all the paint was rubbed out again, the body has its own colour.
    const painted = paintedSourceSolid(runtime, shape, solid, created as ManifoldSolid[]);
    const runs = new Map<number, string>(painted?.source.runs);
    sets.push({ solids: [{ solid: painted ? painted.solid : inOneColor(solid, shape.color, runs, created), color: shape.color, runs }], loose: [] });
  }
  const holes = shapes.filter((entry) => entry.hole);
  const cut = sets.map((set) => cutInColors(runtime, set.solids, [...holes, ...sets.flatMap((other) => (other === set ? [] : other.loose))], created));
  return cut.every((solids) => solids !== null) ? cut.flat() : null;
}

const insidePolygon = (polygon: readonly JigsawPoint[], x: number, y: number) => {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [a, b] = [polygon[i], polygon[j]];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
};
const insidePolygons = (polygons: readonly (readonly JigsawPoint[])[], x: number, y: number) => polygons.reduce((inside, polygon) => inside !== insidePolygon(polygon, x, y), false);

/** Which piece of the layout a solid in the plane of the plate is: the one its widest level face lies in. */
function pieceOfSolid(solid: ManifoldSolid, layout: JigsawLayout): number {
  const mesh = solid.getMesh();
  try {
    let widest = 0;
    let middle: JigsawPoint | null = null;
    for (let index = 0; index + 2 < mesh.triVerts.length; index += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => mesh.triVerts[index + k] * mesh.numProp);
      const at = mesh.vertProperties;
      const area = Math.abs((at[b] - at[a]) * (at[c + 1] - at[a + 1]) - (at[c] - at[a]) * (at[b + 1] - at[a + 1]));
      if (area <= widest) continue;
      widest = area;
      middle = [(at[a] + at[b] + at[c]) / 3, (at[a + 1] + at[b + 1] + at[c + 1]) / 3];
    }
    if (!middle) return -1;
    return layout.pieces.findIndex((piece) => insidePolygons(piece.polygons, middle![0], middle![1]));
  } finally {
    (mesh as Made).delete?.();
  }
}

/** How far each piece moves to lie apart from the others, in the plane of the plate. */
export function jigsawSpread(runtime: ManifoldToplevel, layout: JigsawLayout, options: Pick<JigsawOptions, "spread" | "tabShape">): JigsawPoint[] {
  const still = layout.pieces.map((): JigsawPoint => [0, 0]);
  if (!(options.spread > 0)) return still;
  const boxes = layout.pieces.map(({ polygons }) => {
    const xs = polygons[0].map((p) => p[0]);
    const ys = polygons[0].map((p) => p[1]);
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  });
  const tab = jigsawTabHeight(options.tabShape, layout.tabWidth.max);
  const { width, height } = layout.cell;
  const made: Made[] = [];
  try {
    const sections = layout.pieces.map(({ polygons }) => runtime.CrossSection.ofPolygons(polygons));
    made.push(...sections);
    const total = layout.pieces.reduce((sum, piece) => sum + piece.area, 0);
    // Drawn apart from the middle, as the picture stays readable; further where pieces reach round one another.
    for (const more of [1, 1.6, 2.4]) {
      const reach = more * tab + options.spread;
      const moves = boxes.map((box): JigsawPoint => [((box.x0 + box.x1) / 2) * (reach / width), ((box.y0 + box.y1) / 2) * (reach / height)]);
      const grown = sections.map((section, i) => {
        const moved = section.translate(moves[i]);
        const wider = moved.offset(options.spread / 2 - 0.01, "Miter");
        made.push(moved, wider);
        return wider;
      });
      const together = runtime.CrossSection.union(grown);
      made.push(together);
      const apart = grown.reduce((sum, section) => sum + section.area(), 0);
      if (apart - together.area() < 1e-4 * total) return centred(moves, boxes);
    }
  } finally {
    made.forEach((value) => value.delete?.());
  }
  // Some piece goes round another: laid out in rows, one beside the other.
  const wide = Math.sqrt(layout.pieces.length) * (width + 2 * tab + options.spread);
  let [x, y, row] = [0, 0, 0];
  const moves = boxes.map((box): JigsawPoint => {
    if (x > 0 && x + box.x1 - box.x0 > wide) {
      x = 0;
      y -= row + options.spread;
      row = 0;
    }
    const move: JigsawPoint = [x - box.x0, y - box.y1];
    x += box.x1 - box.x0 + options.spread;
    row = Math.max(row, box.y1 - box.y0);
    return move;
  });
  return centred(moves, boxes);
}

/** The moves with their middle taken off, so the pieces lie round the place the body had. */
function centred(moves: JigsawPoint[], boxes: readonly { x0: number; y0: number; x1: number; y1: number }[]): JigsawPoint[] {
  const span = (axis: 0 | 1, low: (box: (typeof boxes)[number]) => number, high: (box: (typeof boxes)[number]) => number) => {
    const before = [Math.min(...boxes.map(low)), Math.max(...boxes.map(high))];
    const after = [Math.min(...boxes.map((box, i) => low(box) + moves[i][axis])), Math.max(...boxes.map((box, i) => high(box) + moves[i][axis]))];
    return (after[0] + after[1] - before[0] - before[1]) / 2;
  };
  const off: JigsawPoint = [span(0, (box) => box.x0, (box) => box.x1), span(1, (box) => box.y0, (box) => box.y1)];
  return moves.map(([x, y]) => [x - off[0], y - off[1]]);
}

/** A closed loop of lines and arcs stood up from `low` to `high` as an exact body of flat and round walls; its other loops are holes. */
export function jigsawPrism(kernel: OcctKernel, loops: readonly (readonly JigsawSegment[])[], low: number, high: number, own: (handle: ShapeHandle) => ShapeHandle): ShapeHandle {
  const at = (p: JigsawPoint) => ({ x: p[0], y: p[1], z: low });
  const wire = (loop: readonly JigsawSegment[]) => own(kernel.makeWire(loop.map((segment) => own(segment.kind === "line"
    ? kernel.makeLineEdge(at(segment.a), at(segment.b))
    : kernel.makeArcEdge(at(segment.a), at(arcPoint(segment, 0.5)), at(segment.b))))));
  let face = own(kernel.makeFace(wire(loops[0])));
  if (loops.length > 1) face = own(kernel.addHolesInFace(face, loops.slice(1).map(wire)));
  return own(kernel.extrude(face, 0, 0, high - low));
}

/** Points joined by straight lines, as a loop for jigsawPrism. */
const straightLoop = (points: readonly JigsawPoint[]): JigsawSegment[] => points.map((a, i) => ({ kind: "line", a, b: points[(i + 1) % points.length] }));

export type JigsawShapesResult =
  | {
    pieces: WorkplaneShape[];
    tray: WorkplaneShape | null;
    /** How many of the pieces are exact CAD bodies. */
    exact: number;
    /** How many pieces the grid would have made; more than there are where small ones were joined. */
    cells: number;
    /** The pieces too small for their number. */
    unnumbered: number;
    /** The size of a cell of the grid, in mm. */
    cell: { width: number; height: number };
    /** True when the source body had a closed internal cavity whose inner puzzle pieces split into two loose skins. */
    hollow?: boolean;
  }
  | { pieces: null; error: string };

/** What a kernel does with the exact bodies of a selection: stepExport.ts hands them over, so that this file loads without the CAD kernel. */
type ExactPieces = { breps: (string | null)[] };

/**
 * The exact pieces, cut by the CAD kernel from the exact bodies of the selection along the same outlines: BREP text per
 * piece, null for one that did not come out as its mesh did.
 */
function cutExactPieces(
  kernel: OcctKernel,
  bodies: readonly ShapeHandle[],
  plan: { frame: JigsawFrame; layout: JigsawLayout; low: number; high: number; moves: readonly Vec3[]; volumes: readonly number[]; labels: readonly (JigsawPoint[][] | null)[]; depth: number },
  transform: (kernel: OcctKernel, shape: ShapeHandle, rows: number[]) => ShapeHandle,
): ExactPieces {
  const { frame, layout, low, high } = plan;
  const breps: (string | null)[] = layout.pieces.map(() => null);
  const until = performance.now() + EXACT_BUDGET_MS;
  const start = kernel.checkpoint();
  try {
    const laid = bodies.map((body) => transform(kernel, body, rowsIntoPlate(frame)));
    const boxes = laid.map((body) => kernel.getBoundingBox(body));
    const middle = (piece: JigsawLayout["pieces"][number]) => {
      const xs = piece.polygons[0].map((p) => p[0]);
      const ys = piece.polygons[0].map((p) => p[1]);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    };
    layout.regions.forEach((region, index) => {
      const here = layout.pieces.map((piece, i) => ({ i, box: middle(piece), piece })).filter(({ piece }) => piece.region === index);
      if (!here.length || performance.now() > until) return;
      const mark = kernel.checkpoint();
      const made: ShapeHandle[] = [];
      const own = (handle: ShapeHandle) => {
        made.push(handle);
        return handle;
      };
      try {
        const prism = jigsawPrism(kernel, region.loops, low - 1, high + 1, own);
        const parts = new Map<number, ShapeHandle[]>();
        laid.forEach((body, k) => {
          const box = boxes[k];
          if (here.every(({ box: [x0, y0, x1, y1] }) => box.xmax < x0 || box.xmin > x1 || box.ymax < y0 || box.ymin > y1)) return;
          for (const solid of kernel.getSubShapes(own(kernel.common(body, prism)), "solid")) {
            own(solid);
            // Two pieces out of one region lie on either side of a gap: each part goes to the one its box fits.
            const at = kernel.getBoundingBox(solid);
            const off = ([x0, y0, x1, y1]: number[]) => Math.max(0, x0 - at.xmin) + Math.max(0, y0 - at.ymin) + Math.max(0, at.xmax - x1) + Math.max(0, at.ymax - y1);
            const piece = here.reduce((best, next) => (off(next.box) < off(best.box) ? next : best)).i;
            parts.set(piece, [...(parts.get(piece) ?? []), solid]);
          }
        });
        parts.forEach((solids, i) => {
          let piece = solids.length === 1 ? solids[0] : own(kernel.fuseAll(solids));
          const label = plan.labels[i];
          if (label) {
            const cutters = label.filter((loop) => doubleArea(loop) > 0).map((outer) => {
              const holes = label.filter((loop) => doubleArea(loop) < 0 && insidePolygon(outer, loop[0][0], loop[0][1]));
              return jigsawPrism(kernel, [outer, ...holes].map(straightLoop), low - 1, low + plan.depth, own);
            });
            piece = own(kernel.cutAll(piece, cutters));
          }
          const volume = quickVolume(kernel, piece);
          // As large as its mesh but for what chords take off the round walls, and sound.
          if (!(Math.abs(volume - plan.volumes[i]) <= 0.01 * plan.volumes[i] + 0.05) || !kernel.isValid(piece)) return;
          const [x, y, z] = plan.moves[i];
          const moved = x || y || z ? own(kernel.translate(piece, x, y, z)) : piece;
          breps[i] = kernel.toBREP(own(transform(kernel, moved, rowsIntoScene(frame))));
        });
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
        // This piece stays its mesh.
      } finally {
        kernel.releaseSince(mark);
      }
    });
  } finally {
    kernel.releaseSince(start);
  }
  return { breps };
}

function worldPositions(solid: ManifoldSolid) {
  const mesh = solid.getMesh();
  const positions: number[] = [];
  for (let index = 0; index < mesh.triVerts.length; index += 1) {
    const at = mesh.triVerts[index] * mesh.numProp;
    positions.push(mesh.vertProperties[at], mesh.vertProperties[at + 1], mesh.vertProperties[at + 2]);
  }
  const ids = Array.from(mesh.runOriginalID);
  const starts = Array.from(mesh.runIndex);
  (mesh as Made).delete?.();
  return { positions, ids, starts };
}

/**
 * The selected bodies cut into the pieces of a jigsaw puzzle: the solids joined, the holes among them cut away, then cut
 * along the lines of `options`. `outline` is the one the preview showed, so the pieces come out as they were shown.
 * `exactTargets` are the same bodies as they are in the design, where `targets` holds one made over for its colours.
 */
export async function jigsawShapes(targets: readonly WorkplaneShape[], options: JigsawOptions, outline?: JigsawOutline | null, workspace?: LengthWorkspace, exactTargets?: readonly WorkplaneShape[]): Promise<JigsawShapesResult> {
  const shown = shownTargets(targets);
  const solids = shown.filter((shape) => !shape.hole);
  if (!solids.length) return { pieces: null, error: t("jigsaw.error.needsBody") };
  const created: Made[] = [];
  const keep = <T extends Made>(value: T) => {
    created.push(value);
    return value;
  };
  try {
    const runtime = await getManifoldRuntime();
    const body = targetsToManifoldSolid(runtime, shown, created as ManifoldSolid[]);
    if (!body) return { pieces: null, error: t("jigsaw.error.notClosed") };
    const hollow = outline?.hollow ?? hasClosedCavity(body, created);
    const { frame, local, outline: seen, box } = layInPlate(body, solids, created, outline?.frame);
    const section = outline ? keep(runtime.CrossSection.ofPolygons(outline.polygons)) : keep(runtime.CrossSection.ofPolygons(keep(seen.simplify(0.002)).toPolygons() as JigsawPoint[][]));
    const layout = layoutJigsaw(runtime, section, options);
    if ("error" in layout) return { pieces: null, error: jigsawLayoutMessage(layout.error, options, workspace) };
    const [low, high] = [box.min[2], box.max[2]];
    const cutters = keep(keep(keep(runtime.CrossSection.ofPolygons(layout.regions.flatMap((region) => region.loops.map((loop) => pathPoints(loop).slice(1))))).extrude(high - low + 2)).translate([0, 0, low - 1]));

    // In their colours where there are several, or paint: each solid is cut on its own, so a cut shows the colour of what it runs through.
    const volume = local.volume();
    let colors: Map<number, string> | null = null;
    let cut: ManifoldSolid | null = null;
    const several = new Set(solids.map((shape) => shape.color)).size > 1 || solids.some((shape) => shape.paint?.length || (shape.groupedShapes?.length && groupShowsPartColors(shape)));
    const colored = several ? coloredSolids(runtime, shown, created) : null;
    if (colored?.length) {
      const runs = new Map<number, string>();
      // Where two of them reach into one another the smaller keeps the place, as the view draws flush bodies (flushOrder.ts):
      // letters let into a plate stay to be seen, and a cut shows a clean line between the two.
      const bySize = [...colored].sort((one, two) => Math.abs(one.solid.volume()) - Math.abs(two.solid.volume()));
      const parts: { laid: ManifoldSolid; piece: ManifoldSolid }[] = [];
      // What is taken away is the bodies before it as they were, not what is left of them: a cut remembers all it was
      // made with, and twenty in a row filled the memory.
      const before: ManifoldSolid[] = [];
      for (const part of bySize) {
        const own = keep(part.solid.transform(intoPlate(frame)));
        const laid = before.length ? keep(own.subtract(inOneColor(before.length > 1 ? keep(runtime.Manifold.union(before)) : before[0], part.color, runs, created))) : own;
        before.push(own);
        part.runs.forEach((color, id) => runs.set(id, color));
        if (laid.numTri() > 0) parts.push({ laid, piece: keep(laid.intersect(inOneColor(cutters, part.color, runs, created))) });
      }
      const whole = parts.length > 1 ? keep(runtime.Manifold.union(parts.map((part) => part.laid))) : parts[0].laid;
      if (Math.abs(whole.volume() - volume) <= Math.max(0.01, 1e-4 * Math.abs(volume))) {
        colors = runs;
        cut = parts.length > 1 ? keep(runtime.Manifold.union(parts.map((part) => part.piece))) : parts[0].piece;
      }
    }
    cut ??= keep(local.intersect(cutters));
    if (cut.status() !== "NoError") return { pieces: null, error: t("jigsaw.error.failed") };

    const partsOf: ManifoldSolid[][] = layout.pieces.map(() => []);
    for (const part of cut.decompose()) {
      keep(part);
      if (Math.abs(part.volume()) < 1e-3) continue;
      const at = pieceOfSolid(part, layout);
      if (at >= 0) partsOf[at].push(part);
    }
    if (partsOf.some((parts) => !parts.length)) return { pieces: null, error: t("jigsaw.error.failed") };
    // A cavity inside a piece comes apart as a body of its own, turned inside out, and joined to the piece again it would
    // be gone: a piece of several parts is cut out of the whole once more, along its own outline a hair wider.
    let bodies = partsOf.map((parts, i) => (parts.length === 1
      ? parts[0]
      : keep(cut!.intersect(keep(keep(keep(keep(runtime.CrossSection.ofPolygons(layout.pieces[i].polygons)).offset(options.play / 4, "Miter")).extrude(high - low + 2)).translate([0, 0, low - 1]))))));

    // The numbers, seen the right way round from below.
    const depth = Math.min(NUMBER_DEPTH, 0.3 * (high - low));
    let labels: (JigsawPoint[][] | null)[] = layout.pieces.map(() => null);
    if (options.numbers) {
      const base = keep(local.slice(low + depth / 2));
      const foot = keep(local.slice(low + Math.min(0.01, depth / 4)));
      // Over the figures the body goes on: a number in the thin floor of a pocket would go right through it.
      const roof = keep(local.slice(low + depth + 0.19));
      const level = keep(keep(base.intersect(foot)).intersect(roof));
      labels = layout.pieces.map((piece, i) => jigsawLabelLoops(runtime, piece.polygons, level, i + 1));
      bodies = bodies.map((piece, i) => {
        const label = labels[i];
        if (!label) return piece;
        const engraving = keep(keep(keep(runtime.CrossSection.ofPolygons(label)).extrude(depth + 1)).translate([0, 0, low - 1]));
        let own = engraving;
        if (colors) {
          const color = colored!.reduce((best, next) => (next.solid.volume() > best.solid.volume() ? next : best)).color;
          own = inOneColor(engraving, color, colors, created);
        }
        const engraved = keep(piece.subtract(own));
        // Engraved right through somewhere, or into parts: left plain.
        const count = keepAll(engraved.decompose(), created).filter((part) => Math.abs(part.volume()) > 1e-3).length;
        if (count !== partsOf[i].length) {
          labels[i] = null;
          return piece;
        }
        return engraved;
      });
    }

    // The pieces of a standing plate drawn apart stand as low as the plate did, not half of them below the workplane.
    const floor = body.boundingBox().min[1];
    let moves = jigsawSpread(runtime, layout, options).map(([x, y]): Vec3 => [x, y, 0]);
    const up = alongPlate(frame, UP);
    if (options.spread > 0 && (up[0] || up[1])) {
      const lift = floor - Math.min(...bodies.map((piece, i) => keep(keep(piece.translate(moves[i])).transform(intoScene(frame))).boundingBox().min[1]));
      moves = moves.map((move): Vec3 => [move[0] + up[0] * lift, move[1] + up[1] * lift, move[2] + up[2] * lift]);
    }
    const volumes = bodies.map((piece) => piece.volume());
    let breps: (string | null)[] = layout.pieces.map(() => null);
    try {
      const { withExactBodies } = await import("@/lib/stepExport");
      const { applyCadTransform } = await import("@/lib/cadModifierRuntime");
      const exact = await withExactBodies(shownTargets(exactTargets ?? targets), Math.abs(volume), (kernel, handles) => cutExactPieces(kernel, handles, { frame, layout, low, high, moves, volumes, labels, depth }, applyCadTransform));
      if (exact) breps = exact.breps;
    } catch {
      // Without the CAD kernel, or where it gave up, the pieces are meshes.
    }

    const source = solids.reduce((best, next) => (next.width * next.depth * next.height > best.width * best.depth * best.height ? next : best));
    const base = colored?.length && colors ? colored.reduce((best, next) => (next.solid.volume() > best.solid.volume() ? next : best)).color : source.color;
    const name = displayShapeName(source);
    const pieces: WorkplaneShape[] = [];
    for (const [i, piece] of bodies.entries()) {
      const placed = keep((options.spread > 0 ? keep(piece.translate(moves[i])) : piece).transform(intoScene(frame)));
      const { positions, ids, starts } = worldPositions(placed);
      let shape = splitShapeFromWorldPositions({ ...source, color: base }, positions, createLocalId(`${source.id}-jigsaw-${i + 1}`), t("jigsaw.pieceName", { name, number: i + 1 }));
      if (!shape) return { pieces: null, error: t("jigsaw.error.failed") };
      shape = { ...shape, hidden: false };
      if (breps[i]) {
        shape = { ...shape, cadBrep: breps[i]!, cadBrepFrame: { x: shape.x, z: shape.z, elevation: shape.elevation ?? 0, width: shape.width, depth: shape.depth, height: shape.height } };
      }
      if (colors) {
        const faces: string[] = new Array(positions.length / 9).fill(base);
        ids.forEach((id, run) => faces.fill(colors!.get(id) ?? base, starts[run] / 3, starts[run + 1] / 3));
        shape = withFaceColors(shape, faces);
      }
      pieces.push(canonicalizeShape(shape));
    }
    const tray = options.tray ? await trayShape(runtime, section, layout, { frame, low, high, moves, floor, lines: options.trayLines, source, name }, created) : null;
    return {
      pieces,
      tray,
      exact: breps.filter(Boolean).length,
      cells: layout.cells,
      unnumbered: options.numbers ? labels.filter((label) => !label).length : 0,
      cell: layout.cell,
      ...(hollow ? { hollow: true } : {}),
    };
  } catch (error) {
    noteManifoldFault(error);
    return { pieces: null, error: jigsawKernelMessage(error) };
  } finally {
    Array.from(new Set(created)).forEach((value) => disposeManifold(value as ManifoldSolid));
  }
}

function keepAll<T extends Made>(values: T[], created: Made[]) {
  created.push(...values);
  return values;
}

/**
 * The tray: the body's outline with room round it as a recess, its rim as high as the pieces, laid beside the puzzle.
 * With `lines` the cuts are drawn into its floor, so every piece shows where it goes.
 */
async function trayShape(
  runtime: ManifoldToplevel,
  section: InstanceType<ManifoldToplevel["CrossSection"]>,
  layout: JigsawLayout,
  { frame, low, high, moves, floor, lines, source, name }: { frame: JigsawFrame; low: number; high: number; moves: readonly Vec3[]; floor: number; lines: boolean; source: WorkplaneShape; name: string },
  created: Made[],
): Promise<WorkplaneShape | null> {
  const keep = <T extends Made>(value: T) => {
    created.push(value);
    return value;
  };
  // A hole in the body stays floor: only the outside of it is taken. A tray for several bodies has a recess for each.
  const outside = keep(runtime.CrossSection.ofPolygons((section.toPolygons() as JigsawPoint[][]).filter((polygon) => doubleArea(polygon) > 0)));
  const recess = keep(keep(outside.offset(TRAY_ROOM, "Round", 2, 96)).simplify(0.005));
  const rim = keep(keep(outside.offset(TRAY_ROOM + TRAY_RIM, "Round", 2, 96)).simplify(0.005));
  // Between two arms of a body there may be no room for two rims: what is left between them is filled.
  const block = keep(runtime.CrossSection.ofPolygons((rim.toPolygons() as JigsawPoint[][]).filter((polygon) => doubleArea(polygon) > 0)));
  const wall = Math.min(TRAY_WALL, high - low);
  const solid = keep(block.extrude(TRAY_FLOOR + wall));
  const plain = keep(solid.subtract(keep(keep(recess.extrude(wall + 1)).translate([0, 0, TRAY_FLOOR]))));
  if (plain.status() !== "NoError" || plain.numTri() < 1) return null;
  // The lines run where the cuts do, wide enough to print, and stop short of the rim.
  let drawn: JigsawSegment[][][] = [];
  let half = 0;
  for (const width of lines ? [TRAY_LINE_WIDTH, TRAY_LINE_NARROW] : []) {
    half = width / 2;
    const between = layout.regions.map((region) => region.middle.map((loop) => offsetLoop(loop, half)));
    if (!between.every((loops) => loops.every((loop) => loop !== null))) continue;
    drawn = between as JigsawSegment[][][];
    break;
  }
  const field = drawn.length ? keep(keep(section.offset(-half, "Miter")).simplify(0.01)) : null;
  let tray = plain;
  let grooved = false;
  if (field && !field.isEmpty()) {
    const pieces = keep(runtime.CrossSection.ofPolygons(drawn.flatMap((loops) => loops.map((loop) => pathPoints(loop).slice(1)))));
    const grooves = keep(field.subtract(pieces));
    if (!grooves.isEmpty()) {
      tray = keep(plain.subtract(keep(keep(grooves.extrude(TRAY_LINE_DEPTH + 1)).translate([0, 0, TRAY_FLOOR - TRAY_LINE_DEPTH]))));
      grooved = true;
    }
  }
  if (tray.status() !== "NoError" || tray.numTri() < 1) return null;
  // Beside the puzzle on the level, whichever way the plate stands, and as low as the plate did.
  const [level, up] = [alongPlate(frame, frame.w[1] > 0.999 || frame.w[1] < -0.999 ? frame.u : unit(crossed(UP, frame.w))), alongPlate(frame, UP)];
  const reach = (way: Vec3, points: readonly JigsawPoint[], z: number) => points.map(([x, y]) => dot(way, [x, y, z]));
  const right = Math.max(...layout.pieces.map((piece, i) => Math.max(...reach(level, piece.polygons[0], 0)) + dot(level, moves[i])));
  const edge = (block.toPolygons() as JigsawPoint[][]).flat();
  const aside = right + 10 - Math.min(...reach(level, edge, 0));
  const lift = floor - Math.min(...reach(up, edge, low), ...reach(up, edge, low + TRAY_FLOOR + wall));
  const move: Vec3 = [aside * level[0] + lift * up[0], aside * level[1] + lift * up[1], low + aside * level[2] + lift * up[2]];
  const placed = keep(keep(tray.translate(move)).transform(intoScene(frame)));
  const { positions } = worldPositions(placed);
  const shape = splitShapeFromWorldPositions({ ...source, finish: undefined, transparent: undefined }, positions, createLocalId(`${source.id}-jigsaw-tray`), t("jigsaw.trayName", { name }));
  if (!shape) return null;
  let brep: string | null = null;
  if (!grooved || layout.pieces.length <= TRAY_EXACT_PIECES) try {
    const { exactMeshBrep } = await import("@/lib/stepExport");
    const { applyCadTransform } = await import("@/lib/cadModifierRuntime");
    brep = await exactMeshBrep(keepAll(plain.decompose(), created).map((part) => worldPositions(part).positions), Math.abs(tray.volume()), (kernel, exact) => {
      let made = exact;
      if (grooved) {
        const own = (handle: ShapeHandle) => handle;
        const outlines = (field!.toPolygons() as JigsawPoint[][]);
        const strips = outlines.filter((loop) => doubleArea(loop) > 0).map((outer) => jigsawPrism(kernel, [outer, ...outlines.filter((loop) => doubleArea(loop) < 0 && insidePolygon(outer, loop[0][0], loop[0][1]))].map(straightLoop), TRAY_FLOOR - TRAY_LINE_DEPTH, TRAY_FLOOR + 1, own));
        const cut = kernel.cutAll(strips.length > 1 ? kernel.makeCompound(strips) : strips[0], drawn.map((loops) => jigsawPrism(kernel, loops, TRAY_FLOOR - TRAY_LINE_DEPTH - 1, TRAY_FLOOR + 2, own)));
        made = kernel.cut(exact, cut);
      }
      return applyCadTransform(kernel, kernel.translate(made, move[0], move[1], move[2]), rowsIntoScene(frame));
    });
  } catch {
    // It stays a mesh, which the STEP file makes exact where it can.
  }
  return canonicalizeShape({
    ...shape,
    hidden: false,
    ...(brep ? { cadBrep: brep, cadBrepFrame: { x: shape.x, z: shape.z, elevation: shape.elevation ?? 0, width: shape.width, depth: shape.depth, height: shape.height } } : {}),
  });
}
