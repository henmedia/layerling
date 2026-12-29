import type { ArchSolidPlan } from "@/lib/archPartSolid";
import * as THREE from "three";
import type { ManifoldToplevel } from "manifold-3d";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";
import {
  buildScene,
  CATEGORIES,
  circleLoop,
  MeshBuilder,
  MODELS,
  orientPartForPrintBed,
  type ArchPartCategory,
  type ArchPartModel,
  type ArchPartParams,
  type ArchPartScene,
  type Color,
  type Loop,
} from "@/lib/archParts/engine";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { freeManifold, loadedManifoldRuntime, manifoldRevision, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { composePreservingCavities } from "@/lib/manifoldSkin";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Architectural parts as a shape of the editor (kind "archPart"): the 62 doors, windows, shop fronts, dormers, chimneys,
 * gargoyles and signs of the catalogue (lib/archParts/engine.ts), each with its settings in the inspector.
 *
 * How a part lies (archPartPose):
 * - "mount" (the default): its back, the face glued onto the wall or the roof, is its underside, and the top of the
 *   facade points to the back (-z). Cruise (C) then sets it onto a wall upright, a dormer onto a roof face with its
 *   front down the slope; and a wall part lies on the plate as it prints, flat and without supports.
 * - "print": as the generator lays it for printing where that differs from its back (a hanging sign on its side, a roof
 *   chimney upside down on its cap, the cottage's outside chimney upright on its foot); for every other part it is the
 *   mount pose.
 *
 * With the wall: the part is glued on, the wall stays whole. Two things join it to the house:
 * - A wall or roof with a surface texture (bricks, stones, boards, half-timbering) keeps the texture away from under
 *   the part, the outlines grown by the glue clearance (archPartTextureRegions): the bricks end cleanly at the arch,
 *   the jambs' teeth and the sill, and the part sits on a smooth bed.
 * - The cutout (archPartCutout, a hole made with "Add the cutout"): the openings behind the panes for a light inside,
 *   the opening under a dormer, the flue of a hollow chimney down through the roof - grouped with the wall or roof.
 *
 * The generator builds a part from many small closed pieces that overlap; with the kernel (Manifold) loaded they are
 * joined into one closed body, before that they are drawn as they are and the part is built again when it arrives.
 */

export type ArchPartPose = "mount" | "print";
export const ARCH_PART_POSES: readonly ArchPartPose[] = ["mount", "print"];
export const ARCH_PART_MODELS: readonly ArchPartModel[] = MODELS;
export const ARCH_PART_CATEGORIES: readonly ArchPartCategory[] = CATEGORIES;
export const ARCH_PART_DEFAULT_MODEL = "rundbogenfenster";
/** The brick arch set over a recess (Discussion #2676), whose cutout is the recess's arched top. */
export const ARCH_PART_RECESS_ARCH = "ziegelbogen_rollschicht";

/**
 * The library's entries, one per style of the catalogue (shapeCatalog.ts): each puts in a part of its style, and the
 * panel then offers every part of every style. "archPart" is the classic one, the kind's own entry.
 */
export const ARCH_PART_LIBRARY_ENTRIES: readonly { id: string; category: string; model: string; color: string }[] = [
  { id: "archPart-cottage", category: "cottage", model: "cottage_vordach_eingang", color: "#b98a5a" },
  { id: "archPart-brick", category: "klinker_stadthaus", model: "klinker_stichbogen_t_fenster", color: "#a9543f" },
  { id: "archPart-victorian", category: "viktorianisch", model: "viktorian_zwillingsbogen", color: "#6f7f8f" },
  { id: "archPart-industrial", category: "industrie", model: "fabrik_rundbogen_strahlen", color: "#8a5a44" },
  { id: "archPart-western", category: "western", model: "saloon_schwingtuer", color: "#9b7448" },
  { id: "archPart-gothic", category: "gotik", model: "spitzbogenfenster", color: "#8d8a83" },
  { id: "archPart-signs", category: "schilder", model: "nasenschild_zunft", color: "#7d5b3a" },
  { id: "archPart", category: "klassisch", model: ARCH_PART_DEFAULT_MODEL, color: "#c8b8a0" },
  { id: "archPart-roof", category: "dach", model: "satteldachgaube", color: "#8f4f3f" },
];

/**
 * How many parts a library entry's style has (Issue #2510): a tile stands for its whole style, and without the number
 * the nine tiles read as nine parts rather than the 62 they are. 0 for an id that is no building part's entry.
 */
export function archPartEntryPartCount(assetId: string): number {
  return archPartEntryParts().get(assetId)?.length ?? 0;
}

let entryParts: ReadonlyMap<string, readonly ArchPartModel[]> | null = null;
/** Each library entry's parts, gathered once (the tiles ask on every render of the toolbar). */
function archPartEntryParts(): ReadonlyMap<string, readonly ArchPartModel[]> {
  if (entryParts) return entryParts;
  const byCategory = new Map<string, ArchPartModel[]>();
  for (const model of MODELS) {
    const list = byCategory.get(model.cat);
    if (list) list.push(model);
    else byCategory.set(model.cat, [model]);
  }
  entryParts = new Map(ARCH_PART_LIBRARY_ENTRIES.map((entry) => [entry.id, byCategory.get(entry.category) ?? []]));
  return entryParts;
}

/**
 * The names of the parts behind a library entry, German and English: the shape search finds a style's tile by a part in
 * it ("Kran", "Hoist", "Wimperg") as well as by the words of its style.
 */
export function archPartEntryPartNames(assetId: string): string[] {
  return (archPartEntryParts().get(assetId) ?? []).flatMap((model) => [model.name, model.enName]);
}

/** The model a library entry puts in (the kind's own entry: the round-arched window). */
export function archPartEntryModel(assetId: string): string {
  return ARCH_PART_LIBRARY_ENTRIES.find((entry) => entry.id === assetId)?.model ?? ARCH_PART_DEFAULT_MODEL;
}

/** A model's name, hint and labels in the interface's language: the catalogue has them in German and English. */
export function archPartModelText(model: ArchPartModel, language: string) {
  const german = language === "de";
  return {
    name: german ? model.name : model.enName,
    hint: german ? model.hint : model.enHint,
    panes: german ? model.panesLabel : model.enPanes,
    bed: german ? model.bedNote : model.enBed,
    width: (german ? model.widthLabel : model.enWidth) ?? null,
  };
}

/** The settings' limits, as the catalogue's sliders had them. */
export const ARCH_PART_LIMITS = {
  width: [2, 400],
  height: [2, 400],
  relief: [0.4, 12],
  panes: [0, 5],
  arch: [12, 100],
  smokeDia: [3.5, 10],
  /** The upper end is that of the largest part; a part takes up to archPartBarWidthMax. */
  barWidth: [0.4, 34],
  roofAngle: [25, 58],
  wall: [0.8, 30],
  clearance: [0, 2],
  /** The number behind "1:" of a model scale. */
  scale: [10, 500],
} as const satisfies Record<string, readonly [number, number]>;

export const ARCH_PART_DEFAULTS = { smokeDia: 5, clearance: 0.2, brickDepth: 1.4 } as const;
export const ARCH_PART_MAX_TEXT = 24;

/**
 * The model scale the catalogue's own sizes fit (Discussion #2855): O, 1:45. A door of the catalogue is about
 * 25 x 46 mm with its frame, which is 1.1 x 2.1 m there. A part without a scale of its own is at this one.
 */
export const ARCH_PART_DRAWN_SCALE = 45;

/** The model railway scales the part's settings offer by name; any other is typed in as the number behind "1:". */
export const ARCH_PART_SCALES = [
  { id: "O", ratio: 45 },
  { id: "H0", ratio: 87 },
  { id: "TT", ratio: 120 },
  { id: "N", ratio: 160 },
] as const;

/**
 * A scale as a part keeps it: the number behind "1:" within its limits, or undefined for the scale the catalogue is
 * drawn at and for nonsense, so a part at 1:45 is saved as it always was.
 */
export function normalizeArchPartScale(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  const [lo, hi] = ARCH_PART_LIMITS.scale;
  const scale = Math.round(Math.min(hi, Math.max(lo, value)) * 100) / 100;
  return scale === ARCH_PART_DRAWN_SCALE ? undefined : scale;
}

/** The scale a part is at: its own, else the one the catalogue is drawn at. */
export function archPartScale(fields: Pick<WorkplaneShape, "archPartScale">): number {
  return normalizeArchPartScale(fields.archPartScale) ?? ARCH_PART_DRAWN_SCALE;
}

/** A size scaled by a factor and kept to a hundredth of a millimetre; a factor of 1 leaves it as it is. */
function scaledSize(value: number, factor: number) {
  return factor === 1 ? value : Math.round(value * factor * 100) / 100;
}

/** The fields of a shape the part is built from. */
export type ArchPartFields = Pick<
  WorkplaneShape,
  | "archPartModel"
  | "archPartWidth"
  | "archPartHeight"
  | "archPartRelief"
  | "archPartScale"
  | "archPartPanes"
  | "archPartArch"
  | "archPartOpenPanes"
  | "archPartLightHole"
  | "archPartHollow"
  | "archPartPotUpright"
  | "archPartSmokeDia"
  | "archPartBarWidth"
  | "archPartText"
  | "archPartTextBothSides"
  | "archPartRoofAngle"
  | "archPartWall"
  | "archPartClearance"
  | "archPartBevel"
  | "archPartPose"
  | "archPartCutout"
>;

export const ARCH_PART_FIELD_KEYS = [
  "archPartModel",
  "archPartWidth",
  "archPartHeight",
  "archPartRelief",
  "archPartScale",
  "archPartPanes",
  "archPartArch",
  "archPartOpenPanes",
  "archPartLightHole",
  "archPartHollow",
  "archPartPotUpright",
  "archPartSmokeDia",
  "archPartBarWidth",
  "archPartText",
  "archPartTextBothSides",
  "archPartRoofAngle",
  "archPartWall",
  "archPartClearance",
  "archPartBevel",
  "archPartPose",
  "archPartCutout",
  "archPartSmoothTexture",
] as const satisfies readonly (keyof WorkplaneShape)[];

/** The model of the catalogue by its id; an unknown or missing id is the round-arched window. */
export function archPartModelOf(id: string | undefined): ArchPartModel {
  return MODELS.find((model) => model.id === id) ?? MODELS.find((model) => model.id === ARCH_PART_DEFAULT_MODEL)!;
}

function clampTo(value: number | undefined, [lo, hi]: readonly [number, number], fallback: number) {
  const number = typeof value === "number" && Number.isFinite(value) ? value : fallback;
  return Math.min(hi, Math.max(lo, number));
}

/** A sign's text on one line, at most ARCH_PART_MAX_TEXT characters (letters the block font lacks are left out). */
export function normalizeArchPartText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return value.replace(/[\r\n\t]+/g, " ").slice(0, ARCH_PART_MAX_TEXT);
}

/** The generator's settings for a shape: its own where given and usable, else the model's defaults. */
export function archPartParams(fields: ArchPartFields): ArchPartParams {
  const model = archPartModelOf(fields.archPartModel);
  const d = model.defaults;
  // At another scale the part's own sizes start smaller or larger by that much; a size set by hand is taken as it is.
  const factor = ARCH_PART_DRAWN_SCALE / archPartScale(fields);
  const w = clampTo(fields.archPartWidth, ARCH_PART_LIMITS.width, scaledSize(d.w, factor));
  const h = clampTo(fields.archPartHeight, ARCH_PART_LIMITS.height, scaledSize(d.h, factor));
  return {
    w,
    h,
    wall: clampTo(fields.archPartWall, ARCH_PART_LIMITS.wall, d.wall),
    relief: clampTo(fields.archPartRelief, ARCH_PART_LIMITS.relief, scaledSize(d.relief, factor)),
    panes: Math.round(clampTo(fields.archPartPanes, ARCH_PART_LIMITS.panes, d.panes)),
    arch: clampTo(fields.archPartArch, ARCH_PART_LIMITS.arch, d.arch),
    windowEmpty: fields.archPartOpenPanes !== false,
    lightHole: fields.archPartLightHole !== false,
    chimneyHollow: fields.archPartHollow !== false,
    chimneyPotUpright: fields.archPartPotUpright === true,
    smokeDia: clampTo(fields.archPartSmokeDia, ARCH_PART_LIMITS.smokeDia, ARCH_PART_DEFAULTS.smokeDia),
    barWidth: archPartBarWidth(fields.archPartBarWidth, { w, h }),
    signText: normalizeArchPartText(fields.archPartText) ?? model.defaultText,
    signBothSides: model.mount === "wallSign" && fields.archPartTextBothSides === true,
    roofAngle: clampTo(fields.archPartRoofAngle, ARCH_PART_LIMITS.roofAngle, d.roofAngle),
    clearance: clampTo(fields.archPartClearance, ARCH_PART_LIMITS.clearance, ARCH_PART_DEFAULTS.clearance),
    brickDepth: ARCH_PART_DEFAULTS.brickDepth,
    bevel45: fields.archPartBevel !== false,
  };
}

/** The three sizes that make a part larger or smaller as a whole: the scale and "Keep proportions" change them together. */
const ARCH_PART_SIZE_FIELDS = [
  ["archPartWidth", "width"],
  ["archPartHeight", "height"],
  ["archPartRelief", "relief"],
] as const;

/**
 * The fields that bring a part to another scale (Discussion #2855): the scale itself, and each size set by hand scaled
 * along within its limits. A size the part has from its catalogue entry stays unset and follows the scale by itself.
 */
export function archPartScalePatch(fields: ArchPartFields, scale: unknown): Partial<ArchPartFields> {
  const next = normalizeArchPartScale(scale);
  const factor = archPartScale(fields) / (next ?? ARCH_PART_DRAWN_SCALE);
  const patch: Partial<ArchPartFields> = { archPartScale: next };
  for (const [key, limit] of ARCH_PART_SIZE_FIELDS) {
    const own = fields[key];
    if (typeof own === "number" && Number.isFinite(own)) patch[key] = clampTo(scaledSize(own, factor), ARCH_PART_LIMITS[limit], own);
  }
  return patch;
}

/**
 * A new width or height with the proportions kept (Discussion #2855): the other of the two and the relief change by
 * the same factor. The factor stops where the width or the height would leave its limits, so the two keep their
 * ratio; the relief, whose limits are much narrower, is only held within them. Any other change is passed on as it is.
 */
export function archPartProportionPatch(fields: ArchPartFields, patch: Partial<ArchPartFields>): Partial<ArchPartFields> {
  const changed = (["archPartWidth", "archPartHeight"] as const).filter((key) => typeof patch[key] === "number");
  if (changed.length !== 1) return patch;
  const params = archPartParams(fields);
  const [wLo, wHi] = ARCH_PART_LIMITS.width;
  const [hLo, hHi] = ARCH_PART_LIMITS.height;
  const asked = changed[0] === "archPartWidth" ? (patch.archPartWidth as number) / params.w : (patch.archPartHeight as number) / params.h;
  if (!Number.isFinite(asked) || asked <= 0) return patch;
  const factor = Math.min(wHi / params.w, hHi / params.h, Math.max(wLo / params.w, hLo / params.h, asked));
  return {
    ...patch,
    archPartWidth: clampTo(scaledSize(params.w, factor), ARCH_PART_LIMITS.width, params.w),
    archPartHeight: clampTo(scaledSize(params.h, factor), ARCH_PART_LIMITS.height, params.h),
    archPartRelief: clampTo(scaledSize(params.relief, factor), ARCH_PART_LIMITS.relief, params.relief),
  };
}

/**
 * The widest bars a part takes: 3 mm, and on a large part twice the width its bars have by themselves, which is already
 * beyond 3 mm from a smaller side of about 71 mm on. Under 15 mm it is a fifth of the smaller side (never under 1 mm):
 * wider bars stood out of the frame on some parts.
 */
export function archPartBarWidthMax(params: Pick<ArchPartParams, "w" | "h">): number {
  const large = 2 * archPartAutoBarWidth(params);
  if (large > 3) return Math.min(ARCH_PART_LIMITS.barWidth[1], Math.ceil(large));
  return Math.min(3, Math.max(1, Math.min(params.w, params.h) / 5));
}

/**
 * A bar width of the part's own within its limits, or undefined for bars sized to the part. 0 or nonsense means "sized to
 * the part" too, so clearing the field gives the automatic bars back.
 */
export function archPartBarWidth(value: number | undefined, size: Pick<ArchPartParams, "w" | "h">): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  return clampTo(value, [ARCH_PART_LIMITS.barWidth[0], archPartBarWidthMax(size)], value);
}

/**
 * The bar width the generator uses when the part has none of its own: the frame is a tenth of the smaller side (at least
 * 1.4 mm) and the bars 42 % of it, at least 0.75 mm. It is what the setting shows until it is changed.
 */
export function archPartAutoBarWidth(params: Pick<ArchPartParams, "w" | "h">): number {
  const frame = Math.max(1.4, Math.min(params.w, params.h) * 0.1);
  return Math.max(0.75, frame * 0.42);
}

/**
 * The parts whose muntins, glazing bars or lead cames follow the bar width (tests/unit/archPart.test.ts builds every
 * part with two widths and checks this list against what changes).
 */
export const ARCH_PART_BAR_MODELS: ReadonlySet<string> = new Set([
  "cottage_rautenblei_steinpfosten", "cottage_stable_door", "cottage_vordach_eingang",
  "cottage_bruchstein_sprossenfenster", "cottage_rundbogen_klein", "cottage_reetgaube_eyebrow",
  "klinker_stichbogen_t_fenster", "klinker_stichbogen_oberlichttuer", "stichbogen_bretterlaeden_gitter",
  "franz_bogenfenster_schlussstein", "bistro_glastuer_schlussstein", "hotel_bogensprossenfenster",
  "symmetrische_ladenfront", "rechteckfenster_bretterlaeden", "engl_ladenfront", "viktorian_zwillingsbogen",
  "arkadenbogen", "schiebefenster_georgian", "viktorian_kastenerker", "fabrik_rundbogen_strahlen",
  "fabrik_nebentuer_faecher", "fabrikfenster_stichbogen", "industrietor_schiebe", "sheddach_oberlicht",
  "western_falsefront", "western_verandatuere", "western_sprossenfenster", "spitzbogenfenster",
  "gotik_zwillingslanzette", "gotik_rosette", "rundbogenfenster", "sprossenfenster_laeden", "blumenkastenfenster",
  "rundfenster", "oberlichttuer", "stadthaustuer_quader_oberlicht", "erker", "satteldachgaube", "spitzgaube", "rundgaube", "schleppgaube",
]);

/** Whether the bar width changes the part as it is set: the town house door has bars only in a divided skylight. */
export function archPartShowsBarWidth(model: ArchPartModel, panes: number): boolean {
  return ARCH_PART_BAR_MODELS.has(model.id) && (model.id !== "stadthaustuer_quader_oberlicht" || panes >= 2);
}

/** Which of the settings mean something for this model. */
export function archPartOffers(model: ArchPartModel) {
  return {
    arch: Boolean(model.hasArch),
    panes: true,
    /** Muntins or glazing bars whose width can be set. */
    bars: ARCH_PART_BAR_MODELS.has(model.id),
    glass: Boolean(model.hasGlass),
    lightHole: Boolean(model.hasGlass),
    chimney: Boolean(model.isChimney),
    text: Boolean(model.hasSign),
    /** A hanging sign, seen from both ways along the street: its text on both sides of the board. */
    textBothSides: model.mount === "wallSign",
    roof: model.mount === "roof",
    /**
     * A cutout to make: a light behind its panes, an opening under a dormer, a flue down through the roof, or the
     * arched top of the recess under the brick arch.
     */
    cutout: Boolean(model.hasGlass) || model.mount === "roof" || model.id === ARCH_PART_RECESS_ARCH,
    /** Whether the print pose differs from the mount pose. */
    printPose: model.mount === "wallSign" || Boolean(model.isChimney) || model.id === "cottage_aussenkamin",
  };
}

type Vec3 = [number, number, number];

/** How the generator's frame (x along the facade, y up, z out of the wall) turns into the pose's, before it is centred. */
function poseMap(model: ArchPartModel, params: ArchPartParams, pose: ArchPartPose): ((x: number, y: number, z: number) => Vec3) | null {
  if (pose === "print" && archPartOffers(model).printPose) return null;
  // Mount: turned about x until the plane glued on lies flat, its outside up - for a wall by a right angle, for a roof
  // by its pitch. The top of the facade (or the ridge's way) then points to the back.
  const angle = model.mount === "roof" ? (params.roofAngle * Math.PI) / 180 : Math.PI / 2;
  const c = Math.cos(angle), s = Math.sin(angle);
  return (x, y, z) => [x, y * c + z * s, -y * s + z * c];
}

/** A part as built, in the editor's frame at its own (natural) size: centred on x and z, from y = 0 up. */
export type ArchPartBuild = {
  model: ArchPartModel;
  params: ArchPartParams;
  pose: ArchPartPose;
  scene: ArchPartScene;
  /** Nine numbers per triangle. */
  positions: Float32Array;
  /**
   * The same triangles in the generator's frame, and the matrix that turns and moves them into this one; null in a pose
   * the generator turned itself (print).
   */
  upright: { positions: Float32Array; placement: THREE.Matrix4 } | null;
  /** The closed piece each triangle belongs to (-1: loose triangles). */
  pieces: Int32Array;
  /** Per triangle, its colour in the catalogue (r, g, b from 0 to 1). */
  colors: Float32Array;
  natural: { width: number; height: number; depth: number };
  /** A point of the generator's frame in this one; null in a pose the generator turned itself (print). */
  toLocal: ((x: number, y: number, z: number) => Vec3) | null;
  /** The print pose needs the same transform for its CAD sections, without clipping at the mount. */
  printPoint?: (x: number, y: number, z: number) => Vec3;
};

const buildCache = new Map<string, ArchPartBuild>();
const BUILD_CACHE_SIZE = 24;
const BUILD_CACHE_BYTES = 96 * 1024 * 1024;
const JOINED_CACHE_BYTES = 96 * 1024 * 1024;

function archBuildBytes(build: ArchPartBuild) {
  return build.positions.byteLength
    + (build.upright?.positions.byteLength ?? 0)
    + build.pieces.byteLength
    + build.colors.byteLength
    + build.scene.part.stlTris.length * 72;
}

function buildKey(fields: ArchPartFields) {
  return JSON.stringify([archPartModelOf(fields.archPartModel).id, archPartParams(fields), fields.archPartPose === "print" ? "print" : "mount"]);
}

/** The box of triangles (nine numbers each) as far as they reach above `floor`, cut off there; a unit box for none. */
function boundsAbove(positions: Float32Array, floor: number) {
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const take = (x: number, y: number, z: number) => {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  };
  for (let t = 0; t < positions.length; t += 9) {
    for (let k = 0; k < 3; k += 1) {
      const a = t + k * 3, b = t + ((k + 1) % 3) * 3;
      const ya = positions[a + 1], yb = positions[b + 1];
      if (ya >= floor) take(positions[a], ya, positions[a + 2]);
      // Where an edge crosses the floor.
      if ((ya < floor) !== (yb < floor)) {
        const f = (floor - ya) / (yb - ya);
        take(positions[a] + (positions[b] - positions[a]) * f, floor, positions[a + 2] + (positions[b + 2] - positions[a + 2]) * f);
      }
    }
  }
  return minX <= maxX ? { minX, minY, minZ, maxX, maxY, maxZ } : { minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 1, maxZ: 1 };
}

/** The generator's triangles as they are, nine numbers each. */
function uprightPositions(tris: readonly number[][]) {
  const out = new Float32Array(tris.length * 9);
  tris.forEach((t, index) => out.set(t.slice(0, 9), index * 9));
  return out;
}

/** The generator's frame into the editor's as a matrix: `map` turns it about its origin, then it is centred on x and z. */
function placementOf(map: (x: number, y: number, z: number) => Vec3, cx: number, cz: number) {
  const axis = (v: Vec3) => new THREE.Vector3(...v);
  return new THREE.Matrix4().makeBasis(axis(map(1, 0, 0)), axis(map(0, 1, 0)), axis(map(0, 0, 1))).setPosition(-cx, 0, -cz);
}

/** The part for these settings (kept for the last few, the view and the export ask for the same one). */
export function archPartBuild(fields: ArchPartFields): ArchPartBuild {
  const key = buildKey(fields);
  const known = buildCache.get(key);
  if (known) {
    buildCache.delete(key);
    buildCache.set(key, known);
    return known;
  }
  const model = archPartModelOf(fields.archPartModel);
  const params = archPartParams(fields);
  const pose: ArchPartPose = fields.archPartPose === "print" ? "print" : "mount";
  const scene = buildScene(model, params, true, false, true);
  const map = poseMap(model, params, pose);
  const source = map ? scene.part : orientPartForPrintBed(scene.part, model, params);
  const tris = source.stlTris;
  const positions = new Float32Array(tris.length * 9);
  tris.forEach((t, index) => {
    for (let k = 0; k < 3; k += 1) {
      const [x, y, z] = map ? map(t[k * 3], t[k * 3 + 1], t[k * 3 + 2]) : [t[k * 3], t[k * 3 + 1], t[k * 3 + 2]];
      positions[index * 9 + k * 3] = x;
      positions[index * 9 + k * 3 + 1] = y;
      positions[index * 9 + k * 3 + 2] = z;
    }
  });
  const { minX, minY, minZ, maxX, maxY, maxZ } = boundsAbove(positions, map ? 0 : -Infinity);
  // Centred on x and z, standing on y = 0: as the editor builds every shape. In the mount pose y = 0 is the plane glued
  // on, whatever reaches below it (a dormer's cheeks run on into the roof) is cut off there once the kernel joins it.
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const baseY = map ? 0 : minY;
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] -= cx;
    positions[i + 1] -= baseY;
    positions[i + 2] -= cz;
  }
  const colors = new Float32Array(tris.length * 3);
  source.stlColors.forEach((color: Color, index: number) => {
    colors[index * 3] = color[0];
    colors[index * 3 + 1] = color[1];
    colors[index * 3 + 2] = color[2];
  });
  const print = source.posePoint;
  const build: ArchPartBuild = {
    model,
    params,
    pose,
    scene,
    positions,
    upright: map ? { positions: uprightPositions(tris), placement: placementOf(map, cx, cz) } : null,
    pieces: Int32Array.from(source.stlPieces),
    colors,
    natural: { width: Math.max(0.01, maxX - minX), height: Math.max(0.01, maxY - baseY), depth: Math.max(0.01, maxZ - minZ) },
    printPoint: print ? (x,y,z) => {
      const [px,py,pz] = print(x,y,z);
      return [px - cx, py - baseY, pz - cz];
    } : undefined,
    toLocal: map
      ? (x, y, z) => {
          const [px, py, pz] = map(x, y, z);
          return [px - cx, py - baseY, pz - cz];
        }
      : null,
  };
  buildCache.set(key, build);
  trimByteLru(buildCache, BUILD_CACHE_SIZE, BUILD_CACHE_BYTES, archBuildBytes);
  return build;
}

/** The part's own size in the editor's frame: what its box is when it is made or its settings change. */
export function archPartNaturalSize(fields: ArchPartFields) {
  return fields.archPartCutout ? archPartCutoutBuild(fields).natural : archPartBuild(fields).natural;
}

type Sized = { width?: number; depth?: number; height: number; size?: number };

/** How much the box stretches the part's natural size, per axis (1 when the box is the natural size). */
function stretchOf(natural: { width: number; height: number; depth: number }, box: Sized): Vec3 {
  const width = box.width ?? box.size ?? natural.width;
  const depth = box.depth ?? box.size ?? natural.depth;
  const ratio = (value: number, own: number) => (Number.isFinite(value) && value > 0 ? value / own : 1);
  return [ratio(width, natural.width), ratio(box.height, natural.height), ratio(depth, natural.depth)];
}

/* ------------------------------------------------------------------ */
/* One closed body from the pieces                                     */
/* ------------------------------------------------------------------ */

const weldKey = (x: number, y: number, z: number) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;

/** Triangles (nine numbers each) welded into points and corners, and whether every edge has exactly two triangles. */
function welded(positions: ArrayLike<number>, triangles: readonly number[]) {
  const index = new Map<string, number>();
  const points: number[] = [];
  const corners: number[] = [];
  for (const t of triangles) {
    for (let k = 0; k < 3; k += 1) {
      const x = positions[t * 9 + k * 3], y = positions[t * 9 + k * 3 + 1], z = positions[t * 9 + k * 3 + 2];
      const key = weldKey(x, y, z);
      let at = index.get(key);
      if (at === undefined) {
        at = points.length / 3;
        index.set(key, at);
        points.push(x, y, z);
      }
      corners.push(at);
    }
  }
  const edges = new Map<string, number>();
  for (let i = 0; i < corners.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = corners[i + k], b = corners[i + ((k + 1) % 3)];
      // Directed: a closed, consistently wound shell has every edge once each way.
      const key = `${a}>${b}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  let closed = corners.length > 0;
  for (const [key, count] of edges) {
    const [a, b] = key.split(">");
    if (count !== 1 || edges.get(`${b}>${a}`) !== 1) {
      closed = false;
      break;
    }
  }
  return { points, corners, closed };
}

/** The triangles in groups that share edges (loose triangles that make closed shells together). */
function connectedGroups(positions: ArrayLike<number>, triangles: readonly number[]) {
  const parent = triangles.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const byEdge = new Map<string, number>();
  triangles.forEach((t, i) => {
    const keys = [0, 1, 2].map((k) => weldKey(positions[t * 9 + k * 3], positions[t * 9 + k * 3 + 1], positions[t * 9 + k * 3 + 2]));
    for (let k = 0; k < 3; k += 1) {
      const a = keys[k], b = keys[(k + 1) % 3];
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      const other = byEdge.get(key);
      if (other === undefined) byEdge.set(key, i);
      else parent[find(i)] = find(other);
    }
  });
  const groups = new Map<number, number[]>();
  triangles.forEach((t, i) => {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root)!.push(t);
  });
  return [...groups.values()];
}

type Shells = { closed: { points: number[]; corners: number[] }[]; open: number[] };

/** The part's triangles sorted into closed shells (to be joined) and the rest (drawn as they are). */
function shellsOf(positions: ArrayLike<number>, pieces: ArrayLike<number>): Shells {
  const byPiece = new Map<number, number[]>();
  for (let t = 0; t < pieces.length; t += 1) {
    const piece = pieces[t];
    if (!byPiece.has(piece)) byPiece.set(piece, []);
    byPiece.get(piece)!.push(t);
  }
  const closed: Shells["closed"] = [];
  const rest: number[] = [];
  // Appended in a loop: spread into push, a piece of more than about 130,000 triangles overflows the call stack (V8).
  const append = (into: number[], items: readonly number[]) => {
    for (let index = 0; index < items.length; index += 1) into.push(items[index]);
  };
  for (const [piece, triangles] of byPiece) {
    if (piece < 0) {
      append(rest, triangles);
      continue;
    }
    const shell = welded(positions, triangles);
    if (shell.closed) closed.push(shell);
    else append(rest, triangles);
  }
  const open: number[] = [];
  // Loose triangles and pieces left open may still close together (a pyramid roof drawn face by face).
  for (const group of connectedGroups(positions, rest)) {
    const shell = welded(positions, group);
    if (shell.closed) closed.push(shell);
    else append(open, group);
  }
  return { closed, open };
}

/** How far (mm) each closed piece of a part grows on its inner sides where pieces only touch (see unionArchPartShells). */
const ARCH_PART_TOUCH_OVERLAP = 1e-3;
/**
 * How far (mm) the faces of the pieces move out instead where the body grown that way would lose something: well above
 * the rounding to 32 bits, and too little to show.
 */
const ARCH_PART_FACE_MOVE = 1e-4;
/** How thin (mm) a needle in the joined body is folded away before the body is kept (see unionArchPartShells). */
const ARCH_PART_NEEDLE = 1e-5;

/**
 * The points of a closed shell with every face moved outwards by `by`, each corner to where its moved faces meet. The
 * faces keep their directions: stretched along its box instead, a slanted face tilts a little against the one it rests
 * on, the two cross at a hair's angle, and the join can leave triangles too thin to be read in again (#2899).
 */
function shellGrownOutwards({ points, corners }: { points: ArrayLike<number>; corners: ArrayLike<number> }, by: number): number[] {
  const normals: Vec3[][] = Array.from({ length: points.length / 3 }, () => []);
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [corners[i] * 3, corners[i + 1] * 3, corners[i + 2] * 3];
    const [ux, uy, uz] = [points[b] - points[a], points[b + 1] - points[a + 1], points[b + 2] - points[a + 2]];
    const [vx, vy, vz] = [points[c] - points[a], points[c + 1] - points[a + 1], points[c + 2] - points[a + 2]];
    const n: Vec3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(...n);
    if (length < 1e-9) continue;
    const unit: Vec3 = [n[0] / length, n[1] / length, n[2] / length];
    for (const at of [a, b, c]) {
      const known = normals[at / 3];
      // The triangles of one flat face count once.
      if (!known.some((m) => m[0] * unit[0] + m[1] * unit[1] + m[2] * unit[2] > 1 - 1e-6)) known.push(unit);
    }
  }
  const out = Array.from(points);
  normals.forEach((faces, at) => {
    if (!faces.length) return;
    // The move d with n·d = by for every face n here, by least squares; the small term on the diagonal keeps d short
    // where one or two faces leave a direction free.
    const m = new THREE.Matrix3();
    const sums = [1e-6, 0, 0, 0, 1e-6, 0, 0, 0, 1e-6];
    const right = new THREE.Vector3();
    for (const n of faces) {
      for (let r = 0; r < 3; r += 1) for (let c = 0; c < 3; c += 1) sums[r * 3 + c] += n[r] * n[c];
      right.add(new THREE.Vector3(n[0], n[1], n[2]).multiplyScalar(by));
    }
    const move = right.applyMatrix3(m.fromArray(sums).invert());
    // At a needle's tip the faces meet far out.
    move.clampLength(0, by * 8);
    out[at * 3] += move.x;
    out[at * 3 + 1] += move.y;
    out[at * 3 + 2] += move.z;
  });
  return out;
}

/**
 * The joined body: `positions` its triangles, nine numbers each, as the view draws them; `points` and `corners` the same
 * body as the kernel made it, its triangles sharing their points; `open` the triangles of the pieces left open.
 */
type JoinedArchPart = { positions: Float32Array; points: Float32Array; corners: Uint32Array; open: number[] };

/** A body as the kernel made it: its points, three numbers each, and its triangles' corners, three per triangle. */
export type ArchPartBody = Pick<JoinedArchPart, "points" | "corners">;

/**
 * How older versions joined a part's pieces: up to 1.210.0 `plain`, simply put together; in 1.211.0 `overlapped`, those
 * that only touch grown into each other by a hair (#2899).
 */
export type FormerArchPartJoin = "plain" | "overlapped";

/**
 * The closed shells joined into one body by Manifold, cut off below y = 0 with `trim`; null when it refuses them. Where
 * pieces only touch (a dormer's roof resting on its walls), they are joined again with each shell grown by
 * ARCH_PART_TOUCH_OVERLAP only on sides strictly inside the plain body's outer box, so that the body is one piece
 * (#2899) without shifting its outer dimensions.
 *
 * `upright` is the same part as the generator drew it. Turned to a roof's pitch, the faces its pieces share lie a
 * millionth of a millimetre apart in 32 bits, and the join can leave needles there which fold over when the body is
 * read in again: a dormer grouped with its roof got a dent in its gable (#2899). A part that would lose something that
 * way is joined in other ways (see joinShells), at last upright and turned afterwards. One that does not keeps the mesh
 * it always had, triangle for triangle: saved designs keep the numbers of its edges.
 */
export function unionArchPartShells(runtime: ManifoldToplevel, positions: ArrayLike<number>, pieces: ArrayLike<number>, trim = false, upright: ArchPartBuild["upright"] = null): JoinedArchPart | null {
  const turned = joinShells(runtime, positions, pieces, trim);
  if (!upright || (turned && turned.lost === 0)) return turned;
  const straight = joinShells(runtime, upright.positions, pieces, trim, upright.placement);
  return straight && (!turned || straight.lost < turned.lost) ? straight : turned;
}

/** The points and corners of a kernel's solid. */
function bodyOf(solid: ReturnType<ManifoldToplevel["Manifold"]["union"]>): ArchPartBody {
  const mesh = solid.getMesh();
  const points = new Float32Array(mesh.numVert * 3);
  for (let v = 0; v < mesh.numVert; v += 1) {
    for (let k = 0; k < 3; k += 1) points[v * 3 + k] = mesh.vertProperties[v * mesh.numProp + k];
  }
  const corners = Uint32Array.from(mesh.triVerts);
  (mesh as unknown as { delete?: () => void }).delete?.();
  return { points, corners };
}

/**
 * One way of joining for unionArchPartShells; `placement` turns and moves the joined body, `lost` is the volume (mm³) it
 * loses when it is read in again. With `only` nothing is chosen: the bodies of archPartSteadyBodies, or the one an
 * older version joined, are put into `bodies`.
 */
function joinShells(runtime: ManifoldToplevel, positions: ArrayLike<number>, pieces: ArrayLike<number>, trim: boolean, placement?: THREE.Matrix4, only?: "steady" | FormerArchPartJoin, bodies?: ArchPartBody[]): (JoinedArchPart & { lost: number }) | null {
  const { closed, open } = shellsOf(positions, pieces);
  const made: { delete(): void }[] = [];
  const collapse = (raw: ReturnType<ManifoldToplevel["Manifold"]["union"]>) => {
    let joined = raw;
    // Bricks that only touch along a line (rings of different counts) leave shells without volume; they are dropped.
    const parts = joined.decompose();
    made.push(...parts);
    const solid = parts.filter((piece) => Math.abs(piece.volume()) > 1e-6);
    if (parts.length > 1 && solid.length && solid.length < parts.length) {
      joined = composePreservingCavities(runtime, solid);
      made.push(joined);
    }
    return { joined, count: solid.length };
  };
  try {
    /** The kernel's solid of a shell; null for one it refuses, which is drawn as it is. */
    const solidOf = (shell: { points: ArrayLike<number>; corners: ArrayLike<number> }) => {
      const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(shell.points), triVerts: Uint32Array.from(shell.corners), tolerance: 1e-5 });
      mesh.merge();
      try {
        const solid = runtime.Manifold.ofMesh(mesh);
        made.push(solid);
        return solid.status() === "NoError" && !solid.isEmpty() ? solid : null;
      } catch {
        return null;
      } finally {
        (mesh as unknown as { delete?: () => void }).delete?.();
      }
    };
    const solids = closed.map(solidOf).filter((solid) => solid !== null);
    if (!solids.length) return null;
    const placed = (solid: (typeof solids)[number]) => {
      if (!placement) return solid;
      const moved = solid.transform(placement.elements as unknown as Parameters<typeof solid.transform>[0]);
      made.push(moved);
      return moved;
    };
    const union = runtime.Manifold.union(solids);
    made.push(union);
    const trimmed = (solid: (typeof solids)[number]) => {
      if (!trim) return solid;
      const cut = solid.trimByPlane([0, 1, 0], 0);
      made.push(cut);
      return cut;
    };
    const plain = collapse(trimmed(placed(union)));
    // What is lost when the body is read into the kernel again, as grouping, export and saved designs do: a triangle
    // too thin for 32 bits is folded over there, and the fold can leave a dent in a face.
    const lostOnReading = (solid: typeof plain.joined) => {
      const own = solid.getMesh();
      // Only points and corners, as archPartIndexedBody hands them out: what else the kernel noted is not kept there.
      const bare = new runtime.Mesh({ numProp: own.numProp, vertProperties: own.vertProperties, triVerts: own.triVerts });
      try {
        const again = runtime.Manifold.ofMesh(bare);
        made.push(again);
        if (again.status() !== "NoError") return Infinity;
        return Math.max(0, Math.abs(again.volume() - solid.volume()) - solid.surfaceArea() * 2e-6);
      } finally {
        for (const mesh of [own, bare]) (mesh as unknown as { delete?: () => void }).delete?.();
      }
    };
    /** The same body without the faces of no thickness and the needles its pieces' joints left. */
    const tidied = (solid: typeof plain.joined) => {
      const whole = solid.asOriginal();
      made.push(whole);
      const tidy = whole.simplify(ARCH_PART_NEEDLE);
      made.push(tidy);
      return tidy.status() === "NoError" && Math.abs(tidy.volume() - solid.volume()) < 1e-3 ? tidy : null;
    };
    // Pieces that only touch stay apart in the kernel; joined with other parts later they meet along faces of no
    // thickness, where the kernel lays its triangles awry. Grown by a thousandth of a millimetre only on sides strictly
    // inside the plain body's outer box, they overlap and become one piece without moving the part's outer dimensions.
    const stretchedBody = () => {
      const outer = plain.joined.boundingBox();
      const grownSolids: typeof solids = [];
      for (const solid of solids) {
        const piece = trimmed(solid);
        if (piece.isEmpty()) continue;
        const b = piece.boundingBox();
        const lo = b.min.map((v, k) => (v > outer.min[k] + 1e-6 ? v - ARCH_PART_TOUCH_OVERLAP : v));
        const hi = b.max.map((v, k) => (v < outer.max[k] - 1e-6 ? v + ARCH_PART_TOUCH_OVERLAP : v));
        if (lo.every((v, k) => v === b.min[k]) && hi.every((v, k) => v === b.max[k])) {
          grownSolids.push(piece);
          continue;
        }
        const s = lo.map((v, k) => (b.max[k] - b.min[k] > 1e-9 ? (hi[k] - v) / (b.max[k] - b.min[k]) : 1));
        const t = lo.map((v, k) => v - b.min[k] * s[k]);
        const moved = piece.transform([s[0], 0, 0, 0, 0, s[1], 0, 0, 0, 0, s[2], 0, t[0], t[1], t[2], 1]);
        made.push(moved);
        grownSolids.push(moved);
      }
      if (!grownSolids.length) return null;
      const grownUnion = runtime.Manifold.union(grownSolids);
      made.push(grownUnion);
      const grown = collapse(grownUnion);
      return grown.count < plain.count ? grown.joined : null;
    };
    /** The pieces joined with each face moved out by a hair: one piece as well, and no face tilts against another. */
    const movedBody = () => {
      const grownSolids = closed.map((shell) => solidOf({ points: shellGrownOutwards(shell, ARCH_PART_FACE_MOVE), corners: shell.corners })).filter((solid) => solid !== null);
      if (grownSolids.length !== solids.length) return null;
      const grownUnion = runtime.Manifold.union(grownSolids);
      made.push(grownUnion);
      const grown = collapse(trimmed(placed(grownUnion)));
      if (grown.count > plain.count || !grown.count) return null;
      // Back to the outer box of the plain body, all of it alike: no face is tilted against another.
      const from = grown.joined.boundingBox(), to = plain.joined.boundingBox();
      const scale = [0, 1, 2].map((k) => (from.max[k] - from.min[k] > 1e-9 ? (to.max[k] - to.min[k]) / (from.max[k] - from.min[k]) : 1));
      const move = [0, 1, 2].map((k) => to.min[k] - from.min[k] * scale[k]);
      const fitted = grown.joined.transform([scale[0], 0, 0, 0, 0, scale[1], 0, 0, 0, 0, scale[2], 0, move[0], move[1], move[2], 1]);
      made.push(fitted);
      return { joined: fitted, count: grown.count };
    };
    if (only === "steady") {
      const moved = movedBody();
      for (const body of moved ? [tidied(moved.joined), moved.joined] : []) if (body) bodies?.push(bodyOf(body));
      return null;
    }
    const first = (only !== "plain" && !placement && plain.count > 1 && stretchedBody()) || plain.joined;
    if (only) {
      bodies?.push(bodyOf(first));
      return null;
    }
    let joined = first;
    let lost = Infinity;
    /** Takes the first body that reads in again unchanged, or else the one that loses least. */
    const consider = (body: typeof first | null) => {
      if (!body || lost === 0) return;
      const loses = lostOnReading(body);
      if (loses < lost) {
        joined = body;
        lost = loses;
      }
    };
    if (!placement) consider(first);
    if (lost > 0) {
      // Tidied first: the body as it is may keep edges of no length, which the edge tool's kernel refuses in a mesh.
      const attempt = (body: typeof first) => {
        consider(tidied(body));
        if (placement || body !== first) consider(body);
      };
      // Where the part is one piece already, the moved faces are only built if tidying is not enough.
      if (plain.count <= 1) attempt(first);
      const moved = lost > 0 ? movedBody() : null;
      const inOnePiece = moved !== null && moved.count < plain.count;
      if (plain.count > 1 && !inOnePiece) attempt(first);
      // Never back to more pieces than the first body has.
      if (moved && lost > 0 && (inOnePiece || first === plain.joined)) attempt(moved.joined);
    }
    const { points, corners } = bodyOf(joined);
    const out = new Float32Array(corners.length * 3);
    for (let i = 0; i < corners.length; i += 1) for (let k = 0; k < 3; k += 1) out[i * 3 + k] = points[corners[i] * 3 + k];
    return { positions: out, points, corners, open, lost };
  } catch {
    return null;
  } finally {
    made.forEach((value) => freeManifold(value));
  }
}

/** Triangles stretched by the box (nine numbers each). */
function stretched(positions: ArrayLike<number>, [sx, sy, sz]: Vec3) {
  const out = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 3) {
    out[i] = positions[i] * sx;
    out[i + 1] = positions[i + 1] * sy;
    out[i + 2] = positions[i + 2] * sz;
  }
  return out;
}

/** Only the triangles named, nine numbers each. */
function picked(positions: ArrayLike<number>, triangles: readonly number[]) {
  const out = new Float32Array(triangles.length * 9);
  triangles.forEach((t, i) => {
    for (let k = 0; k < 9; k += 1) out[i * 9 + k] = positions[t * 9 + k];
  });
  return out;
}

let joinedCache = new WeakMap<ManifoldToplevel, Map<string, JoinedArchPart | null>>();

export function clearArchPartCaches() {
  buildCache.clear();
  joinedCache = new WeakMap();
}
registerSessionCacheCleanup(clearArchPartCaches);

function joinedArchPartBytes(entry: JoinedArchPart | null) {
  if (!entry) return 0;
  return entry.positions.byteLength + entry.points.byteLength + entry.corners.byteLength + entry.open.length * 8;
}

/** What a body is joined from: its triangles in the editor's frame, and in the generator's where there is one (see unionArchPartShells). */
type JoinSource = { positions: Float32Array; upright: ArchPartBuild["upright"]; pieces: Int32Array; trim: boolean; key?: string };

/** The pieces joined by the kernel (kept for the last few under the source's key); null before it has loaded or when it refuses them. */
function joinedBody({ positions, upright, pieces, trim, key }: JoinSource): JoinedArchPart | null {
  const runtime = loadedManifoldRuntime();
  if (!runtime) {
    try {
      requestManifoldRuntime();
    } catch {
      // Where the kernel cannot be fetched (a unit test), the pieces stay as they are.
    }
    return null;
  }
  const join = () => unionArchPartShells(runtime, positions, pieces, trim, upright);
  if (key === undefined) return join();
  let byKey = joinedCache.get(runtime);
  if (!byKey) {
    byKey = new Map();
    joinedCache.set(runtime, byKey);
  }
  const cached = byKey.get(key);
  if (cached !== undefined) {
    byKey.delete(key);
    byKey.set(key, cached);
    return cached;
  }
  const joined = join();
  byKey.set(key, joined);
  trimByteLru(byKey, BUILD_CACHE_SIZE, JOINED_CACHE_BYTES, joinedArchPartBytes);
  return joined;
}

function joinedPositions(source: JoinSource, joinOpen: boolean) {
  const joined = joinedBody(source);
  if (!joined) return source.positions;
  if (!joinOpen || !joined.open.length) return joined.positions;
  const open = picked(source.positions, joined.open);
  const out = new Float32Array(joined.positions.length + open.length);
  out.set(joined.positions);
  out.set(open, joined.positions.length);
  return out;
}

/** What the part (or its cutout) is joined from, the key it is kept under, and how its box stretches it. */
function joinSource(shape: ArchPartFields & Sized): JoinSource & { stretch: Vec3 } {
  if (shape.archPartCutout) {
    const cutout = archPartCutoutBuild(shape);
    const key = `cutout|${buildKey({ ...shape, archPartCutout: undefined, archPartPose: "mount" })}`;
    return { positions: cutout.positions, upright: null, pieces: cutout.pieces, trim: false, key, stretch: stretchOf(cutout.natural, shape) };
  }
  const build = archPartBuild(shape);
  // In the mount pose the plane glued on is y = 0: what runs on below it goes.
  const trim = build.toLocal !== null;
  return { positions: build.positions, upright: build.upright, pieces: build.pieces, trim, key: `part|${buildKey(shape)}|${trim ? 1 : 0}`, stretch: stretchOf(build.natural, shape) };
}

/**
 * The part's body as the kernel joined it, its triangles sharing their points (`corners`, three per triangle, into
 * `points`, three numbers each), without the pieces left open, and how its box stretches it per axis; null before the
 * kernel has loaded. The points are the kernel's own, not stretched: moved or scaled in 32 bits they would fold the
 * hair-thin triangles of the union over, and the kernel would mend those when it reads them in.
 *
 * A tool that builds a solid of the part takes this rather than its triangles: welding the triangles again by where
 * their points lie also glues together points the kernel kept apart (along those hair-thin triangles), and the kernel
 * then mends that by laying a triangle across an opening, a stray pane in a dormer's window grouped with its roof
 * (#2899).
 */
export function archPartIndexedBody(shape: ArchPartFields & Sized): { points: Float32Array; corners: Uint32Array; stretch: Vec3 } | null {
  const source = joinSource(shape);
  const joined = joinedBody(source);
  if (!joined || !joined.corners.length) return null;
  return { points: joined.points, corners: joined.corners, stretch: source.stretch };
}

const steadyCache = new WeakMap<Float32Array, ArchPartBody[]>();

/**
 * The part joined with each face of its pieces moved out by a hair (ARCH_PART_FACE_MOVE), first without its needles and
 * then as it is, in the frame of archPartIndexedBody: for a place where that one loses a piece. The usual join
 * leaves hair-thin triangles; turned onto a roof, the kernel's cleaning can fold one over and take the face beside it
 * along (a pointed dormer at 44 degrees lost a corner of its gable when it was grouped). Moved out, the pieces cross one
 * another instead of only meeting. Kept as long as the usual body is; empty where the kernel makes none.
 */
export function archPartSteadyBodies(shape: ArchPartFields & Sized): readonly ArchPartBody[] {
  const source = joinSource(shape);
  const joined = joinedBody(source);
  const runtime = loadedManifoldRuntime();
  if (!joined || !runtime) return [];
  let bodies = steadyCache.get(joined.points);
  if (!bodies) {
    bodies = [];
    joinShells(runtime, source.positions, source.pieces, source.trim, undefined, "steady", bodies);
    steadyCache.set(joined.points, bodies);
  }
  return bodies;
}

/**
 * The part's triangles as an older version joined them, where the part is joined another way today (#2899); null where
 * it still has that mesh, or before the kernel has loaded. An edge treatment stored then numbered that mesh's edges.
 */
export function archPartFormerTriangles(shape: ArchPartFields & Sized, join: FormerArchPartJoin): Float32Array | null {
  const source = joinSource(shape);
  const joined = joinedBody(source);
  const runtime = loadedManifoldRuntime();
  if (!joined || !runtime) return null;
  const bodies: ArchPartBody[] = [];
  joinShells(runtime, source.positions, source.pieces, source.trim, undefined, join, bodies);
  if (!bodies.length) return null;
  const { points, corners } = bodies[0];
  const former = new Float32Array(corners.length * 3);
  for (let i = 0; i < corners.length; i += 1) for (let k = 0; k < 3; k += 1) former[i * 3 + k] = points[corners[i] * 3 + k];
  if (former.length === joined.positions.length && former.every((value, index) => value === joined.positions[index])) return null;
  return stretched(former, source.stretch);
}

/**
 * The part's triangles at the size of its box, nine numbers each: one closed body once the kernel has loaded.
 * `withOpen` adds the few pieces that are not closed (a flat lid on a chimney pot) for the view; a solid for the export
 * and the booleans leaves them out.
 */
export function archPartTriangles(shape: ArchPartFields & Sized, withOpen = true): Float32Array {
  const source = joinSource(shape);
  return stretched(joinedPositions(source, withOpen), source.stretch);
}

/** A piece of a part as "Separate parts" takes it out: all of the part in one colour of the catalogue. */
export type ArchPartPiece = {
  /** The catalogue's colour as #rrggbb. */
  color: string;
  /** Nine numbers per triangle, in the frame and at the size of the part's box (as archPartTriangles). */
  positions: Float32Array;
};

const hexOfColor = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((value) => Math.round(Math.min(1, Math.max(0, value)) * 255).toString(16).padStart(2, "0")).join("")}`;

/** The part's triangles sorted by their colour in the catalogue, in the order the colours first appear. */
function trianglesByColor(build: ArchPartBuild) {
  const groups = new Map<string, number[]>();
  for (let t = 0; t < build.pieces.length; t += 1) {
    const key = hexOfColor(build.colors[t * 3], build.colors[t * 3 + 1], build.colors[t * 3 + 2]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(t);
  }
  return groups;
}

/**
 * How many pieces "Separate parts" takes the part into: one per colour of the catalogue (the frame, the door leaf, the
 * panes, the glass, the sign, its letters). The cutout is one piece.
 */
export function archPartPieceCount(fields: ArchPartFields) {
  if (fields.archPartCutout) return 1;
  // Before the kernel has loaded the pieces cannot be made closed: one piece, and ask for the kernel.
  if (!loadedManifoldRuntime()) {
    try {
      requestManifoldRuntime();
    } catch {
      // Where the kernel cannot be fetched (a unit test), it stays one piece.
    }
    return 1;
  }
  return trianglesByColor(archPartBuild(fields)).size;
}

/**
 * The part taken apart into its pieces (Discussion #2465): the generator paints each piece of a part in the colour of
 * what it is - frame, door leaf, panel, muntins, glass, sign, letters - so every colour becomes a body of its own, its
 * pieces joined by the kernel. The pieces overlap where they were glued into one another, as they did in the joined
 * part, so laid together they are the part again; each can then be painted, textured, hinged or printed in its own
 * filament. Empty for a cutout, a part of one colour, or while the kernel has not loaded (the pieces would not be closed
 * bodies yet).
 */
export function archPartPieces(shape: ArchPartFields & Sized): ArchPartPiece[] {
  if (shape.archPartCutout) return [];
  if (!loadedManifoldRuntime()) {
    try {
      // Asked for, so that whoever keeps the pieces hears that it is only missing (madeWhole).
      requestManifoldRuntime();
    } catch {
      // Where the kernel cannot be fetched (a unit test), there are no pieces.
    }
    return [];
  }
  const build = archPartBuild(shape);
  const groups = trianglesByColor(build);
  if (groups.size < 2) return [];
  const stretch = stretchOf(build.natural, shape);
  const pieces: ArchPartPiece[] = [];
  for (const [color, triangles] of groups) {
    const positions = picked(build.positions, triangles);
    const upright = build.upright && { positions: picked(build.upright.positions, triangles), placement: build.upright.placement };
    const pieceOf = Int32Array.from(triangles, (t) => build.pieces[t]);
    // In the mount pose what runs on below the plane glued on goes, as for the joined part.
    const joined = joinedPositions({ positions, upright, pieces: pieceOf, trim: build.toLocal !== null }, false);
    if (joined.length >= 9) pieces.push({ color, positions: stretched(joined, stretch) });
  }
  return pieces.length > 1 ? pieces : [];
}

/** Whether the kernel joins the part when it is built now (for cache keys, see manifoldRevision). */
export function archPartKernelRevision() {
  return manifoldRevision();
}

/** The part as the view draws it (and the mesh the editor's other tools take, see editorMeshCore). */
export function createArchPartGeometry(shape: ArchPartFields & Sized, withOpen = true, triangles = archPartTriangles(shape, withOpen)): THREE.BufferGeometry {
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(triangles, 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

/* ------------------------------------------------------------------ */
/* The cutout                                                          */
/* ------------------------------------------------------------------ */

/** A prism standing on a loop of the facade (x, y), from z0 to z1 in the generator's frame. */
function addLoopPrism(mb: MeshBuilder, loop: Loop, z0: number, z1: number, color: Color) {
  mb.addExtrudedZ(loop, z0, z1, color, true, 0.99);
}

/**
 * A cylinder standing upright in the generator's frame round (cx, cz), cut at the planes y = -z tan(a) + bottom and
 * + top: the flue of a chimney through a roof of pitch a, from under its inside to just above its outside.
 */
function addRoofFlue(mb: MeshBuilder, cx: number, cz: number, r: number, tanA: number, bottom: number, top: number, color: Color) {
  const ring = circleLoop(cx, cz, r, 32);
  const y = (z: number, off: number) => -z * tanA + off;
  const n = ring.length;
  // The ring runs from +x towards +z, clockwise seen from above: the walls are wound against it to face out.
  const pts = ring;
  for (let i = 0; i < n; i += 1) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n];
    mb.addQuad([ax, y(az, bottom), az], [ax, y(az, top), az], [bx, y(bz, top), bz], [bx, y(bz, bottom), bz], color);
  }
  for (let i = 1; i < n - 1; i += 1) {
    const [ax, az] = pts[0], [bx, bz] = pts[i], [ccx, ccz] = pts[i + 1];
    mb.addTri(ax, y(az, top), az, ccx, y(ccz, top), ccz, bx, y(bz, top), bz, color);
    mb.addTri(ax, y(az, bottom), az, bx, y(bz, bottom), bz, ccx, y(ccz, bottom), ccz, color);
  }
}

/** The cutout of a part in the generator's frame: what goes through the wall or the roof behind it. */
function cutoutMesh(model: ArchPartModel, params: ArchPartParams, scene: ArchPartScene) {
  const mb = new MeshBuilder();
  mb.prisms = new Map();
  const color: Color = [0.98, 0.52, 0.16];
  // Just past the face glued on, so the cut opens the wall's face; the part sits on that face and is not touched.
  const over = 0.05;
  if (model.id === ARCH_PART_RECESS_ARCH) {
    // The recess's arched top under the brick arch (Discussion #2676): the opening from the springing line up, as deep
    // as the wall setting, which here is the recess's depth; a hair lower, so it joins the recess's own hole below.
    for (const loop of scene.holeList) addLoopPrism(mb, loop.map(([x, y]) => [x, y <= 1e-9 ? -0.05 : y]), -params.wall, over, color);
    return mb;
  }
  if (model.mount !== "roof") {
    if (params.lightHole && model.hasGlass) for (const loop of scene.lightList) addLoopPrism(mb, loop, -params.wall - 1, over, color);
    return mb;
  }
  const radA = (params.roofAngle * Math.PI) / 180, tanA = Math.tan(radA), cosA = Math.cos(radA);
  const vThick = params.wall / Math.max(0.35, cosA);
  if (scene.roofSmokeTube) {
    addRoofFlue(mb, scene.roofSmokeTube.cx, scene.roofSmokeTube.cz, scene.roofSmokeTube.r, tanA, -vThick - 1, over, color);
  } else if (params.lightHole && scene.roofHoleBox) {
    const [hx0, hx1, hzFar, hzNear] = scene.roofHoleBox;
    mb.addExtrudedX([[hzNear, -hzNear * tanA - vThick - 1], [hzFar, -hzFar * tanA - vThick - 1], [hzFar, -hzFar * tanA + over], [hzNear, -hzNear * tanA + over]], hx0, hx1, color);
  }
  return mb;
}

/** Whether this part has a cutout to make with these settings. */
export function archPartHasCutout(fields: ArchPartFields) {
  const build = archPartBuild({ ...fields, archPartCutout: undefined, archPartPose: "mount" });
  return cutoutMesh(build.model, build.params, build.scene).stlTris.length > 0;
}

/**
 * The cutout as a build of its own, in the mount pose: its triangles centred on x and z from y = 0 up, as any shape,
 * and where its box lies in the part's (`offset`: its middle less the part's, at their natural sizes).
 */
export function archPartCutoutBuild(fields: ArchPartFields) {
  const part = archPartBuild({ ...fields, archPartCutout: undefined, archPartPose: "mount" });
  const mesh = cutoutMesh(part.model, part.params, part.scene);
  const toLocal = part.toLocal!;
  const tris = mesh.stlTris;
  const raw = new Float32Array(tris.length * 9);
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  tris.forEach((t, index) => {
    for (let k = 0; k < 3; k += 1) {
      const [x, y, z] = toLocal(t[k * 3], t[k * 3 + 1], t[k * 3 + 2]);
      raw.set([x, y, z], index * 9 + k * 3);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
  });
  if (!tris.length) {
    minX = minY = minZ = -0.5;
    maxX = maxY = maxZ = 0.5;
  }
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  for (let i = 0; i < raw.length; i += 3) {
    raw[i] -= cx;
    raw[i + 1] -= minY;
    raw[i + 2] -= cz;
  }
  const natural = { width: Math.max(0.01, maxX - minX), height: Math.max(0.01, maxY - minY), depth: Math.max(0.01, maxZ - minZ) };
  return {
    positions: raw,
    prisms: mesh.prisms,
    pieces: Int32Array.from(mesh.stlPieces),
    natural,
    /** Its box's middle less the part's box's middle, in the part's frame at natural size. */
    offset: [cx, minY + natural.height / 2 - part.natural.height / 2, cz] as Vec3,
    partNatural: part.natural,
  };
}

/* ------------------------------------------------------------------ */
/* With a texture                                                      */
/* ------------------------------------------------------------------ */

/**
 * The outlines the part keeps a wall's texture away from, in its own frame at the size of its box: one convex loop of
 * points per outline, on its underside (the plane it is glued on), grown by the clearance. Empty in the print pose
 * and for a cutout.
 */
export function archPartOutlines(shape: ArchPartFields & Sized): Vec3[][] {
  if (shape.archPartCutout || shape.archPartPose === "print") return [];
  const build = archPartBuild(shape);
  if (!build.toLocal) return [];
  const toLocal = build.toLocal;
  const [sx, sy, sz] = stretchOf(build.natural, shape);
  const radA = (build.params.roofAngle * Math.PI) / 180, tanA = Math.tan(radA);
  return build.scene.obstacles.map((obstacle) =>
    obstacle.pts.map(([a, b]) => {
      // A wall part's outlines lie on its face (x, y, 0); a roof part's on the roof's plane, b being how far back.
      const [x, y, z] = build.model.mount === "roof" ? toLocal(a, b * tanA, -b) : toLocal(a, b, 0);
      return [x * sx, y * sy, z * sz] as Vec3;
    }),
  );
}

/** Maximum distinct prism ids sent to `archPartSolid` so exact prepare stays under ~4 s and faster than mesh sewing. */
export const ARCH_SOLID_MAX_IDS = 250;
function polygonArea2D(pts: readonly [number, number][]) {
  let a = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const j = (i + 1) % pts.length;
    a += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
  }
  return a * 0.5;
}

/** 0 = disjoint, 1 = strict interior crossing, 2 = touch or collinear overlap. */
function segCross2D(a: readonly [number, number], b: readonly [number, number], c: readonly [number, number], d: readonly [number, number]) {
  const rx = b[0] - a[0], ry = b[1] - a[1];
  const sx = d[0] - c[0], sy = d[1] - c[1];
  const denom = rx * sy - ry * sx;
  const qpx = c[0] - a[0], qpy = c[1] - a[1];
  if (Math.abs(denom) < 1e-12) {
    if (Math.abs(qpx * ry - qpy * rx) > 1e-9) return 0;
    const r2 = rx * rx + ry * ry;
    if (r2 < 1e-14) return 0;
    const t0 = (qpx * rx + qpy * ry) / r2;
    const t1 = ((d[0] - a[0]) * rx + (d[1] - a[1]) * ry) / r2;
    return Math.max(t0, t1) > 1e-7 && Math.min(t0, t1) < 1 - 1e-7 ? 2 : 0;
  }
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * ry - qpy * rx) / denom;
  if (t > 1e-7 && t < 1 - 1e-7 && u > 1e-7 && u < 1 - 1e-7) return 1;
  if (t >= -1e-7 && t <= 1 + 1e-7 && u >= -1e-7 && u <= 1 + 1e-7) return 2;
  return 0;
}

/** Whether a 2D prism outline has non-zero area and no self-intersections other than a splittable bowtie quad. */
function isUsableOutline2D(raw: readonly (readonly number[])[], allowBowtieQuad: boolean): boolean {
  const pts: [number, number][] = [];
  for (const p of raw) {
    if (p.length < 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return false;
    const prev = pts[pts.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 1e-7) pts.push([p[0], p[1]]);
  }
  while (pts.length > 1 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) <= 1e-7) pts.pop();
  if (pts.length < 3 || Math.abs(polygonArea2D(pts)) < 1e-7) return false;
  let strictCrossings = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    for (let j = i + 2; j < pts.length; j += 1) {
      if (i === 0 && j === pts.length - 1) continue;
      const hit = segCross2D(a, b, pts[j], pts[(j + 1) % pts.length]);
      if (hit === 2) return false;
      if (hit === 1) strictCrossings += 1;
    }
  }
  if (strictCrossings === 0) return true;
  return allowBowtieQuad && raw.length === 4 && pts.length === 4 && strictCrossings === 1;
}

/** Send only closed prisms in the editor's frame. If even one piece has no profile the entire part keeps its mesh. */
export function archSolidPlan(shape: WorkplaneShape): ArchSolidPlan | null {
  const cut = shape.archPartCutout ? archPartCutoutBuild(shape) : null;
  const build = archPartBuild(cut ? { ...shape, archPartPose: "mount", archPartCutout: undefined } : shape);
  const { scene } = build;
  const toLocal = build.toLocal ?? build.printPoint;
  const { pieces, natural } = cut ?? build;
  const known = cut ? cut.prisms : scene.part.prisms;
  if (!toLocal || !known || !pieces.length) return null;
  // Keep the worker responsive on a long custom inscription or a very dense brick course.
  const ids = new Set(pieces);
  if (ids.size > ARCH_SOLID_MAX_IDS) return null;
  const [sx, sy, sz] = stretchOf(natural, shape);
  const [cx, cy, cz] = cut?.offset ?? [0, 0, 0];
  const prisms: ArchSolidPlan["prisms"] = [];
  let trim = false;
  let points = 0;
  const extras = cut ? undefined : scene.part.loosePrisms;
  if (ids.has(-1) && !extras?.length) return null;
  const recipe = Array.from(ids).flatMap((id) => (id === -1 ? (extras ?? []) : [known.get(id)]));
  const local = (a: number, b: number, c: number) => {
    const [x, y, z] = toLocal(a, b, c);

    return { x: (x - cx) * sx, y: (y - (cut ? cy + (build.natural.height - natural.height) / 2 : 0)) * sy, z: (z - cz) * sz };
  };
  for (const piece of recipe) {
    if (!piece) return null;
    const { points: outline, axis, from, to } = piece;
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from + 1e-7) return null;
    if (!isUsableOutline2D(outline, !piece.top && !piece.bore)) return null;
    if (piece.top) {
      if (piece.top.length === 1) {
        if (piece.top[0].length < 2 || !Number.isFinite(piece.top[0][0]) || !Number.isFinite(piece.top[0][1])) return null;
      } else if (piece.top.length !== outline.length || !isUsableOutline2D(piece.top, false)) {
        return null;
      }
    }
    points += outline.length;
    if (points > 1100) return null;
    const at = ([a, b]: number[], h: number) => (axis === "z" ? local(a, b, h) : axis === "y" ? local(a, h, b) : local(h, b, a));
    const base = outline.map((p) => at(p, from));
    const top = at(outline[0], to);
    const vector = { x: top.x - base[0].x, y: top.y - base[0].y, z: top.z - base[0].z };
    if (!cut && build.toLocal && base.some((p) => Math.min(p.y, p.y + vector.y) < -1e-6)) trim = true;
    if (piece.bore) {
      const { x, z, radius } = piece.bore;
      if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius <= 1e-7) return null;
      const ys = axis === "y" ? [from, to] : outline.map((p) => p[1]);
      const y = Math.min(...ys) - 1;
      const height = Math.max(...ys) + 1 - y;
      if (!Number.isFinite(height) || height <= 1e-7) return null;
      const origin = local(x, y, z),
        i = local(x + 1, y, z),
        j = local(x, y, z - 1),
        k = local(x, y + 1, z);
      const matrix = (["x", "y", "z"] as const).flatMap((a) => [i[a] - origin[a], j[a] - origin[a], k[a] - origin[a], origin[a]]);
      prisms.push({ base, vector, bore: { radius, height, matrix } });
    } else prisms.push({ base, vector, top: piece.top?.map((p) => at(p, to)) });
  }
  return { prisms, trim };
}
