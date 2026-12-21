import { BRICK_LIMITS, brickNaturalSize, brickSettings, type BrickFields, type BrickSettings } from "@/lib/brick";
import type { WorkplaneShape } from "@/types/layerling";

type BrickBox = { width: number; depth: number; height: number };
type BrickSizeKey = "brickLength" | "brickWidth" | "brickPlates";

const AXES = ["width", "depth", "height"] as const;
// Each side tries its own setting first (studs along, studs across, plates up) before falling back to a shared one
// (a round/cone/gear/wheel part's diameter or a pin's height is its length). Checking the axis's own setting first
// prevents width/length stud-presence transitions on slopes, ridges and axle-hole bricks from hijacking height.
const AXIS_KEYS: Record<(typeof AXES)[number], readonly BrickSizeKey[]> = {
  width: ["brickLength"],
  depth: ["brickWidth", "brickLength"],
  height: ["brickPlates", "brickLength"],
};

function differs(a: number, b: number) {
  return Math.abs(a - b) > 1e-6;
}

/** Whether changing one setting by a step changes the part's size along a side. */
function sets(settings: BrickSettings, key: BrickSizeKey, axis: (typeof AXES)[number]) {
  const { min, max } = BRICK_LIMITS[key];
  const own = brickNaturalSize(settings)[axis];
  return [settings[key] + 1, settings[key] - 1].some((value) => value >= min && value <= max && differs(brickNaturalSize({ ...settings, [key]: value })[axis], own));
}

/**
 * The settings of the part nearest to a box: each side asked for takes the whole studs or plates whose size comes
 * closest to it, horizontal sides first (the one that changes the most first, so width/depth stud changes settle before
 * plates are picked). A side no setting makes (an axle's thickness) stays as it is.
 */
export function brickFromSize(fields: BrickFields, wanted: Partial<BrickBox>): BrickFields {
  let settings = brickSettings(fields);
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
    if (axis === "height" && !differs(target, brickNaturalSize(settings).height)) continue;
    const key = AXIS_KEYS[axis].find((candidate) => !used.has(candidate) && sets(settings, candidate, axis));
    if (!key) continue;
    used.add(key);
    let best = settings[key];
    let bestOff = Math.abs(brickNaturalSize(settings)[axis] - target);
    for (let value = BRICK_LIMITS[key].min; value <= BRICK_LIMITS[key].max; value += 1) {
      const off = Math.abs(brickNaturalSize({ ...settings, [key]: value })[axis] - target);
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
 * plates nearest to it, and the box the part they make. The place in `patch` is kept; the resize rounds the sides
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
