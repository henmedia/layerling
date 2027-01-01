import { GRIDFINITY_BASEPLATE_HEIGHT, gridfinityMagnetHole, gridfinityShapePatch, type GridfinityShapeFields } from "@/lib/gridfinityGeometry";
import { magnetHoleHintValues } from "@/lib/magnetPocket";

/** What the baseplate's hints name: its magnet hole, and with it the floor and the plate's height, in mm. */
export function gridfinityPlateMagnetHintValues(shape: GridfinityShapeFields) {
  const { height } = gridfinityShapePatch(shape, { magnets: true });
  return { ...magnetHoleHintValues(gridfinityMagnetHole(shape, "baseplate")), floor: Math.round((height - GRIDFINITY_BASEPLATE_HEIGHT) * 100) / 100, height };
}
