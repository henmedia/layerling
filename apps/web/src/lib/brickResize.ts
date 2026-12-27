import { BRICK_GEAR_MAX_SIZE, BRICK_GEAR_MIN_SIZE, BRICK_LIMITS, BRICK_PIN_MAX_LENGTH, brickBodyHeight, brickMeasures, brickNaturalSize, brickPlatesLimits, brickSettings, normalizeBrickPitch, type BrickFields, type BrickSettings } from "@/lib/brick";
import type { WorkplaneShape } from "@/types/layerling";

type BrickBox = { width: number; depth: number; height: number };
type BrickSizeKey = "brickLength" | "brickWidth" | "brickPlates";

const AXES = ["width", "depth", "height"] as const;
// Each side tries its own setting first (studs along, studs across, plates up) before falling back to a shared one
// (a round/cone/gear/wheel part's diameter is its length). Checking the axis's own setting first
// prevents width/length stud-presence transitions on slopes, ridges and axle-hole bricks from hijacking height.
const AXIS_KEYS: Record<(typeof AXES)[number], readonly BrickSizeKey[]> = {
  width: ["brickLength"],
  depth: ["brickWidth", "brickLength"],
  height: ["brickPlates", "brickLength"],
};

function differs(a: number, b: number) {
  return Math.abs(a - b) > 1e-6;
}

/** Valid integer range of a size setting for this brick type, matching brickSettings clamping. */
function keyBounds(settings: BrickSettings, key: BrickSizeKey): { min: number; max: number } {
  const base = BRICK_LIMITS[key];
  if (key === "brickLength") {
    if (settings.brickType === "gear") return { min: BRICK_GEAR_MIN_SIZE, max: BRICK_GEAR_MAX_SIZE };
    if (settings.brickType === "pin") return { min: base.min, max: BRICK_PIN_MAX_LENGTH };
    if (settings.brickType === "crank") return { min: 2, max: base.max };
  }
  if (key === "brickPlates") return brickPlatesLimits(settings.brickType);
  if (key === "brickWidth" && settings.brickType === "steps") return { min: 2, max: base.max };
  return base;
}

/** One side of brickNaturalSize, skipping gear tooth-outline trig when only height is queried. */
function naturalSide(settings: BrickSettings, axis: (typeof AXES)[number]): number {
  if (axis === "height" && settings.brickType === "gear") return brickBodyHeight(settings);
  return brickNaturalSize(settings)[axis];
}

/** Whether changing one setting by a step changes the part's size along a side. */
function sets(settings: BrickSettings, key: BrickSizeKey, axis: (typeof AXES)[number]) {
  const { min, max } = keyBounds(settings, key);
  const own = naturalSide(settings, axis);
  return [settings[key] + 1, settings[key] - 1].some((value) => value >= min && value <= max && differs(naturalSide(brickSettings({ ...settings, [key]: value }), axis), own));
}

/** Whether a brick is of the free scale: a resize then keeps its studs and plates and changes how large they are. */
export function brickResizesFreely(fields: BrickFields): boolean {
  return fields.brickScale === "free";
}

/**
 * The distance between studs that makes a brick of the free scale as large as a box asks (Discussion #3095). A brick has
 * one scale, so the side that changes the most sets it and the other two follow. The part grows with that distance but
 * for the fit, which stays in mm, so a few rounds of scaling by what is still missing come to the size asked for.
 */
function freePitchFromSize(settings: BrickSettings, wanted: Partial<BrickBox>): number {
  let pitch = brickMeasures(settings).pitch;
  const own = brickNaturalSize(settings);
  const change = (axis: (typeof AXES)[number]) => Math.abs(Math.log((wanted[axis] as number) / own[axis]));
  const [axis] = AXES
    .filter((side) => {
      const value = wanted[side];
      return typeof value === "number" && Number.isFinite(value) && value > 0 && differs(value, own[side]);
    })
    .sort((a, b) => change(b) - change(a));
  if (!axis) return pitch;
  const target = wanted[axis] as number;
  for (let round = 0; round < 12; round += 1) {
    const size = naturalSide({ ...settings, brickPitch: pitch }, axis);
    if (!differs(size, target)) break;
    pitch = normalizeBrickPitch((pitch * target) / size);
  }
  return pitch;
}

/**
 * The settings of the part nearest to a box: each side asked for takes the whole studs or plates whose size comes
 * closest to it, horizontal sides first (the one that changes the most first, so width/depth stud changes settle before
 * plates are picked). A side no setting makes (a wheel's width) stays as it is. A brick of the free scale keeps its
 * studs and plates and takes the distance between studs that fits.
 */
export function brickFromSize(fields: BrickFields, wanted: Partial<BrickBox>): BrickFields {
  let settings = brickSettings(fields);
  if (brickResizesFreely(settings)) {
    return { brickLength: settings.brickLength, brickWidth: settings.brickWidth, brickPlates: settings.brickPlates, brickArm: settings.brickArm, brickPitch: freePitchFromSize(settings, wanted) };
  }
  const own = brickNaturalSize(settings);
  const horizontal = (["width", "depth"] as const)
    .filter((axis) => {
      const value = wanted[axis];
      return typeof value === "number" && Number.isFinite(value) && value > 0 && differs(value, own[axis]);
    })
    .sort((a, b) => Math.abs(Math.log((wanted[b] as number) / own[b])) - Math.abs(Math.log((wanted[a] as number) / own[a])));
  const heightWanted = wanted.height;
  const asked: (typeof AXES)[number][] = [...horizontal];
  if (typeof heightWanted === "number" && Number.isFinite(heightWanted) && heightWanted > 0) asked.push("height");
  const used = new Set<BrickSizeKey>();
  for (const axis of asked) {
    const target = wanted[axis] as number;
    if (axis === "height" && !differs(target, naturalSide(settings, "height"))) continue;
    const key = AXIS_KEYS[axis].find((candidate) => !used.has(candidate) && sets(settings, candidate, axis));
    if (!key) continue;
    used.add(key);
    const { min, max } = keyBounds(settings, key);
    let best = settings[key];
    let bestOff = Math.abs(naturalSide(settings, axis) - target);
    for (let value = min; value <= max; value += 1) {
      const off = Math.abs(naturalSide(brickSettings({ ...settings, [key]: value }), axis) - target);
      if (off < bestOff - 1e-9) {
        best = value;
        bestOff = off;
      }
    }
    settings = brickSettings({ ...settings, [key]: best });
  }
  return { brickLength: settings.brickLength, brickWidth: settings.brickWidth, brickPlates: settings.brickPlates, brickArm: settings.brickArm };
}

/**
 * A building brick is never stretched by a resize: a box dragged, scaled or typed for it becomes the whole studs and
 * plates nearest to it (at the free scale: a larger or smaller brick of the same studs), and the box the part they make. The place in `patch` is kept; the resize rounds the sides
 * before it places the part where it can, so the side not dragged stays where it was.
 */
export function brickSizedPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (shape.kind !== "brick" || shape.importedMesh || shape.cadBrep || shape.groupedShapes?.length) return patch;
  if (patch.width === undefined && patch.depth === undefined && patch.height === undefined) return patch;
  const settings = brickFromSize({ ...shape, ...patch }, { width: patch.width, depth: patch.depth, height: patch.height });
  const box = brickNaturalSize({ ...shape, ...patch, ...settings });
  return { ...patch, ...settings, width: box.width, depth: box.depth, height: box.height, size: Math.max(box.width, box.depth) };
}

/** The size along one side the part takes for a size asked for there, for a resize to place the part by. */
export function brickSizeAlong(shape: WorkplaneShape, axis: (typeof AXES)[number], value: number) {
  return brickNaturalSize({ ...shape, ...brickFromSize(shape, { [axis]: value }) })[axis];
}
