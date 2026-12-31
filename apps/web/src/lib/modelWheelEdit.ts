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
  wheelChangeWithDetails,
  wheelCompanionFields,
  wheelKeysOf,
  wheelPresetFields,
  wheelSettings,
  wheelSettingsOf,
  type WheelFields,
  type WheelKey,
  type WheelKind,
  type WheelNumberKey,
} from "@/lib/modelWheel";
import { wheelMiddleHeight, wheelNaturalSize } from "@/lib/modelWheelPlan";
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
 * the two fit, and its own settings from the same preset; it lies or stands as this one does, the middle of its width
 * where this one's is, round the same axle.
 */
export function wheelCompanion(shape: WorkplaneShape): Omit<WorkplaneShape, "id" | "name"> | null {
  if (!isWheelKind(shape.kind)) return null;
  const kind: WheelKind = shape.kind === "tyre" ? "rim" : "tyre";
  const fields = wheelSettingsOf(kind, wheelCompanionFields(shape.kind, shape));
  const size = wheelNaturalSize(kind, fields);
  const own = wheelNaturalSize(shape.kind, shape);
  // This part's middle, stretched with its box; the other part comes at its true size.
  const middle = worldPoint(shape, [0, wheelMiddleHeight(shape.kind, shape) * ratio(shape.height, own.height), 0]);
  const turned = {
    rotation: shape.rotation ?? 0,
    ...(shape.rotationX ? { rotationX: shape.rotationX } : {}),
    ...(shape.rotationZ ? { rotationZ: shape.rotationZ } : {}),
    ...(shape.mirrorX ? { mirrorX: true } : {}),
    ...(shape.mirrorY ? { mirrorY: true } : {}),
    ...(shape.mirrorZ ? { mirrorZ: true } : {}),
  };
  const laid = { ...fields, ...turned, kind, color: kind === "tyre" ? "#5b6068" : "#c3c9d1", x: 0, z: 0, elevation: 0, width: size.width, depth: size.depth, height: size.height, size: resizedShapeSize(size.width, size.depth), bevel: 0, segments: 1 } as Omit<WorkplaneShape, "id" | "name">;
  const now = worldPoint({ ...laid, id: "wheel", name: "wheel" } as WorkplaneShape, [0, wheelMiddleHeight(kind, fields), 0]);
  return { ...laid, x: middle[0] - now[0], z: middle[2] - now[2], elevation: middle[1] - now[1] };
}

/**
 * A tyre's or a rim's settings as the AI bridge sends them: a choice it does not know, a switch that is no true or
 * false, a text that is none, a number outside its limits and a designation that cannot be read are refused, where the
 * panel would not let them be typed either.
 */
export function validateWheelMcpParams(kind: WheelKind, params: Record<string, unknown>): void {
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
}
