import { transformMesh } from "@/lib/editorMeshCore";
import { HOUSE_ROOF_KEYS, HOUSE_ROOF_MAX_HOUSE, HOUSE_ROOF_MIN_HOUSE, houseRoofHouse, houseRoofNaturalHeight, houseRoofSettings, type HouseRoofFields } from "@/lib/houseRoof";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Where the middle of the roof's underside stands in the design. */
function footOf(shape: WorkplaneShape) {
  return transformMesh({ name: "point", vertices: [[0, 0, 0]], faces: [] }, shape).vertices[0];
}

/** The house measured outside its walls: its length along the ridge and its width across. */
export type HouseRoofHouseChange = { length?: number; width?: number };

/**
 * A change to the house roof's settings or to the house under it (Discussion #2924) with the box made to fit: the ground
 * plan is the house and the overhang all round, the height what the pitch gives. The middle of the underside stays
 * where it was, also when the roof is turned, so the roof stays on its walls.
 */
export function houseRoofSettingsPatch(shape: WorkplaneShape, change: HouseRoofFields, house: HouseRoofHouseChange = {}): Partial<WorkplaneShape> {
  const settings = houseRoofSettings({ ...shape, ...change });
  const before = { width: shapeWidth(shape), depth: shapeDepth(shape) };
  const own = houseRoofHouse(shape, before);
  const overhang = 2 * settings.houseRoofOverhang;
  const side = (value: number) => Math.min(HOUSE_ROOF_MAX_HOUSE, Math.max(HOUSE_ROOF_MIN_HOUSE, value));
  // A ground plan nobody changes is kept to the last digit.
  const sameOverhang = settings.houseRoofOverhang === houseRoofSettings(shape).houseRoofOverhang;
  const width = house.length === undefined && sameOverhang ? before.width : (house.length === undefined ? own.length : side(house.length)) + overhang;
  const depth = house.width === undefined && sameOverhang ? before.depth : (house.width === undefined ? own.width : side(house.width)) + overhang;
  return fittedAt(shape, { ...change, width, depth, height: houseRoofNaturalHeight(settings, width, depth), size: resizedShapeSize(width, depth) });
}

/** The patch with the roof moved so that the middle of its underside stays where it was. */
function fittedAt(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const was = footOf(shape);
  const now = footOf({ ...shape, ...patch });
  return { ...patch, x: shape.x + was[0] - now[0], z: shape.z + was[2] - now[2], elevation: (shape.elevation ?? 0) + was[1] - now[1] };
}

/**
 * update_object's change to the house roof: the box follows the settings as in the panel. A size asked for as well is
 * kept as asked; with a width or depth alone the height still follows the pitch, and with a height the pitch follows it.
 */
export function houseRoofUpdatePatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const change = Object.fromEntries(HOUSE_ROOF_KEYS.filter((key) => key in patch).map((key) => [key, patch[key]])) as HouseRoofFields;
  const fitted = houseRoofSettingsPatch(shape, change);
  const width = patch.width ?? patch.size ?? fitted.width!;
  const depth = patch.depth ?? patch.size ?? fitted.depth!;
  const height = patch.height ?? houseRoofNaturalHeight({ ...shape, ...change }, width, depth);
  return { ...fittedAt(shape, { ...change, width, depth, height, size: resizedShapeSize(width, depth) }), ...patch };
}
