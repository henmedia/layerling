import { transformMesh } from "@/lib/editorMeshCore";
import {
  isWheelChoice,
  isWheelKind,
  isWheelSwitch,
  isWheelText,
  parseTyreDesignation,
  WHEEL_CHOICES,
  WHEEL_KEYS,
  WHEEL_LIMITS,
  WHEEL_SIZE_KEYS,
  wheelChangeWithDetails,
  wheelChangeWithSizes,
  wheelCompanionFields,
  wheelKeysOf,
  wheelLargestScale,
  wheelPresetFields,
  wheelSettings,
  wheelSettingsOf,
  wheelStartFields,
  type WheelFields,
  type WheelKey,
  type WheelKind,
  type WheelNumberKey,
} from "@/lib/modelWheel";
import { rimPlan, TYRE_EXACT_MAX_BLOCKS, TYRE_EXACT_MAX_LETTERS, tyreMeshOnly, tyrePlan, wheelMiddleHeight, wheelNaturalSize, type RimWarning, type TyreWarning } from "@/lib/modelWheelPlan";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Changing a tyre or a rim (modelWheel.ts, Discussion #2875) from its panel and over the AI bridge, and laying the other
 * part of the wheel into it.
 */

/** Where a point of the part's own frame stands in the design. */
function worldPoint(shape: WorkplaneShape, point: [number, number, number]) {
  return transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];
}

const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);

/**
 * A change to a tyre's or a rim's settings with all that follows from it: a preset named in it sets every setting it has
 * (also the one the part has already, which takes its own changes back), a designation or a scale the sizes it gives
 * and the details that grow and shrink with them, and the box is made to fit, stretched as much as the old box stretched the
 * old part and moved so that the middle of its underside stays where it was, also when the part is turned or stands.
 */
export function wheelSettingsPatch(shape: WorkplaneShape, change: WheelFields): Partial<WorkplaneShape> {
  if (!isWheelKind(shape.kind)) return { ...change };
  const kind = shape.kind;
  const preset = change.wheelPreset !== undefined ? wheelPresetFields(wheelSettings(change).wheelPreset, kind) : {};
  const full = { ...preset, ...wheelChangeWithDetails(kind, { ...shape, ...preset }, change) };
  const before = wheelNaturalSize(kind, shape);
  const after = wheelNaturalSize(kind, { ...shape, ...full });
  const width = after.width * ratio(shapeWidth(shape), before.width);
  const depth = after.depth * ratio(shapeDepth(shape), before.depth);
  const height = after.height * ratio(shape.height, before.height);
  const sized = { ...shape, ...full, width, depth, height, size: resizedShapeSize(width, depth) };
  const was = worldPoint(shape, [0, 0, 0]);
  const now = worldPoint(sized, [0, 0, 0]);
  return {
    ...full,
    width,
    depth,
    height,
    size: sized.size,
    x: shape.x + was[0] - now[0],
    z: shape.z + was[2] - now[2],
    elevation: (shape.elevation ?? 0) + was[1] - now[1],
  };
}

/** update_object's change to a tyre or a rim: with settings alone the box and the place follow as in the panel; a size asked for as well stays as asked. */
export function wheelUpdatePatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const change = Object.fromEntries(WHEEL_KEYS.filter((key) => key in patch).map((key) => [key, patch[key]])) as WheelFields;
  const followed = wheelSettingsPatch(shape, change);
  if ("width" in patch || "depth" in patch || "height" in patch || "size" in patch) {
    const settings = Object.fromEntries(Object.entries(followed).filter(([key]) => (WHEEL_KEYS as readonly string[]).includes(key)));
    return { ...settings, ...patch };
  }
  return { ...followed, ...patch };
}

/**
 * The other part of the wheel, laid into this one: the rim for a tyre, the tyre for a rim. It has this part's sizes, so
 * the two fit, and its own settings from the same preset with the details brought to those sizes; it lies or stands as
 * this one does and is stretched as this one is, the middle of its width where this one's is, round the same axle.
 */
export function wheelCompanion(shape: WorkplaneShape): Omit<WorkplaneShape, "id" | "name"> | null {
  if (!isWheelKind(shape.kind)) return null;
  const kind: WheelKind = shape.kind === "tyre" ? "rim" : "tyre";
  const fields = wheelSettingsOf(kind, wheelCompanionFields(shape.kind, shape));
  const natural = wheelNaturalSize(kind, fields);
  const own = wheelNaturalSize(shape.kind, shape);
  // A part whose box was pulled larger or smaller gets its other part stretched alike, so the two still fit.
  const stretch = [ratio(shapeWidth(shape), own.width), ratio(shape.height, own.height), ratio(shapeDepth(shape), own.depth)];
  const size = { width: natural.width * stretch[0], height: natural.height * stretch[1], depth: natural.depth * stretch[2] };
  const middle = worldPoint(shape, [0, wheelMiddleHeight(shape.kind, shape) * stretch[1], 0]);
  const turned = {
    rotation: shape.rotation ?? 0,
    ...(shape.rotationX ? { rotationX: shape.rotationX } : {}),
    ...(shape.rotationZ ? { rotationZ: shape.rotationZ } : {}),
    ...(shape.mirrorX ? { mirrorX: true } : {}),
    ...(shape.mirrorY ? { mirrorY: true } : {}),
    ...(shape.mirrorZ ? { mirrorZ: true } : {}),
  };
  const laid = { ...fields, ...turned, kind, color: kind === "tyre" ? "#5b6068" : "#c3c9d1", x: 0, z: 0, elevation: 0, width: size.width, depth: size.depth, height: size.height, size: resizedShapeSize(size.width, size.depth), bevel: 0, segments: 1 } as Omit<WorkplaneShape, "id" | "name">;
  const now = worldPoint({ ...laid, id: "wheel", name: "wheel" } as WorkplaneShape, [0, wheelMiddleHeight(kind, fields) * stretch[1], 0]);
  return { ...laid, x: middle[0] - now[0], z: middle[2] - now[2], elevation: middle[1] - now[1] };
}

/**
 * A tyre's or a rim's settings as the AI bridge sends them: a choice it does not know, a switch that is no true or
 * false, a text that is none, a number outside its limits and a designation that cannot be read are refused, where the
 * panel would not let them be typed either.
 */
export function validateWheelMcpParams(kind: WheelKind, params: Record<string, unknown>, current?: WheelFields): void {
  const own = new Set<string>(wheelKeysOf(kind));
  for (const key of WHEEL_KEYS as readonly WheelKey[]) {
    const value = params[key];
    if (value === undefined || value === null) continue;
    if (!own.has(key)) throw new Error(`${key} is a setting of a ${kind === "tyre" ? "rim" : "tyre"}, not of a ${kind}`);
    if (isWheelChoice(key)) {
      if (!(WHEEL_CHOICES[key] as readonly unknown[]).includes(value)) throw new Error(`${key} must be one of ${WHEEL_CHOICES[key].join(", ")}`);
    } else if (isWheelSwitch(key)) {
      if (typeof value !== "boolean") throw new Error(`${key} must be true or false`);
    } else if (isWheelText(key)) {
      if (typeof value !== "string") throw new Error(`${key} must be a text`);
    } else {
      const { min, max } = WHEEL_LIMITS[key as WheelNumberKey];
      if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw new Error(`${key} must be a number from ${min} to ${max}`);
    }
  }
  if (typeof params.wheelDesignation === "string" && params.wheelDesignation.trim() && !parseTyreDesignation(params.wheelDesignation)) {
    throw new Error("wheelDesignation is no tyre size this reads: write it like 205/55 R16, 31x10.5 R15, 7.50-16 or 1300x530-533, or leave it empty and give the sizes in mm");
  }
  // A scale at which the wheel would be smaller than can be built is refused: held at the smallest size it would no
  // longer be at the scale it says. Sizes given in mm with the scale are taken as given.
  if (typeof params.wheelScale === "number" && !WHEEL_SIZE_KEYS.some((key) => typeof params[key] === "number")) {
    const named = Object.fromEntries(["wheelPreset", "wheelDesignation"].filter((key) => params[key] !== undefined && params[key] !== null).map((key) => [key, params[key]])) as WheelFields;
    // A preset named with the scale sets the sizes, as wheelSettingsPatch does, so the scale is held against its wheel.
    const start = current && named.wheelPreset !== undefined ? { ...current, ...wheelPresetFields(wheelSettings(named).wheelPreset, kind) } : current;
    // A designation named with it gives the sizes alone: the scale the old wheel had says nothing about the new one.
    const designated = typeof named.wheelDesignation === "string" && parseTyreDesignation(named.wheelDesignation) !== null;
    const before = start && !designated ? { ...start, ...wheelChangeWithSizes(start, named) } : wheelStartFields(kind, named);
    const largest = wheelLargestScale(before);
    if (params.wheelScale > largest + 1e-9) {
      throw new Error(`wheelScale ${params.wheelScale} would make this ${kind} smaller than can be built (at least ${WHEEL_LIMITS.wheelDiameter.min} mm across, ${WHEEL_LIMITS.wheelWidth.min} mm wide, on a rim of ${WHEEL_LIMITS.wheelRim.min} mm): the largest scale for it is 1:${largest}. For a smaller wheel give the sizes in mm`);
    }
  }
}

const TYRE_NOTES: Record<TyreWarning, string> = {
  rimTooLarge: "wheelRim is too large for wheelDiameter: the tyre is built on a smaller rim and does not fit its own",
  widened: "wheelWidth is narrower than the rim's edges: the tyre is built as wide as they are",
  noHollow: "tyreWall leaves no hollow: the tyre is solid",
  sidewallOverhang: "lying flat, the tyre rests on a narrow ring and its lower sidewall hangs over by more than 45 degrees: print it with supports there, or lower tyreSidewall",
  hollowOverhang: "the hollow has a ceiling that needs supports; they come out through the opening for the rim",
  tooManyBlocks: "the tread would have more than 1600 blocks and is left smooth: lower tyreTreadCount or tyreTreadRows",
  textShortened: "tyreTextSize is more than the sidewall has room for: the letters are smaller",
  sidewallFull: "the sidewall has no room for all of its rings, ribs and writing: some are left out (ask for fewer rings, smaller letters or a lower tyreRelief, which near the bead would reach into the rim's edge; or the tyre is too small for them)",
};

const RIM_NOTES: Record<RimWarning, string> = {
  spokesTooWide: "the spokes leave no window between them: the face is closed, and rimSpokeSplit has nothing to split",
  boltsOutside: "the bolt circle does not lie on the hub or on a closed part of the face, or the bolts are too small to build: they are left out",
  axleTooLarge: "the axle's seat is wider than the hub has room for and is left out: raise rimHub or lower rimAxleSize",
  boreTooLarge: "the centre hole would leave the hub no wall (0.2 mm at least) and is left out: raise rimHub or lower rimBore",
  needsSupports: "needs supports under its face; front down it prints without any only with rimDish 0, rimCone 0 and no bolt heads, cap or ring",
};

/**
 * What a tyre or a rim is built differently from its settings, and how it prints, in words for an assistant: the same
 * the panel says under its rows. Read with the scene, so a setting that was left out is not taken for done.
 */
export function wheelNotes(shape: WorkplaneShape): string[] {
  if (!isWheelKind(shape.kind) || shape.importedMesh || shape.cadBrep) return [];
  if (shape.kind === "rim") return rimPlan(shape).warnings.map((warning) => RIM_NOTES[warning]);
  const plan = tyrePlan(shape);
  return [...plan.warnings.map((warning) => TYRE_NOTES[warning]), ...(tyreMeshOnly(plan) ? [`more than ${TYRE_EXACT_MAX_BLOCKS} tread blocks or ${TYRE_EXACT_MAX_LETTERS} letters: built as a fine mesh, with no exact body for a STEP file`] : [])];
}
