import { eggHasHalves, eggSegments } from "@/lib/eggPlan";
import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import { tubeProfilesOf } from "@/lib/tubeProfile";
import { roundSideCount } from "@/lib/roundSideCount";
import { MIN_AUTOMATIC_SIDES } from "@/lib/roundness";
import { MAX_SECTOR_ANGLE, normalizeSectorAngle, SECTOR_SEGMENTS_PER_TURN, normalizeSectorSides } from "@/lib/sectorGeometry";
import { sphereTessellation } from "@/lib/sphereTessellation";
import { MAX_TORUS_ANGLE, normalizeTorusAngle } from "@/lib/torusShape";
import { torusTessellation } from "@/lib/torusTessellation";
import { extrudeTwistPivot, shapeDepth, shapeTaperDimensions, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const SAME = 1e-3;

/** How many corners go round the body, for the kinds that are round about their upright axis; 0 for every other. */
function cornersAround(shape: WorkplaneShape, width: number, depth: number) {
  switch (shape.kind) {
    case "cylinder":
      return shapeCylinderSlice(shape) === undefined ? roundSideCount(shape.sides, width, depth) : 0;
    case "cone":
    case "curvedCone":
    case "head":
    case "ellipse":
    case "tube":
    case "ring": {
      const { profile, innerProfile } = tubeProfilesOf(shape);
      if (profile !== "round" || (innerProfile !== "round" && innerProfile !== "none")) return 0;
      return roundSideCount(shape.sides, width, depth);
    }
    // A slot as wide as it is long is a circle of two half ends, each cut as slotGeometry cuts them.
    case "slot":
      return Math.max(4, Math.round(roundSideCount(shape.sides, width, depth) / 2)) * 2;
    case "egg":
      return eggHasHalves(shape) ? 0 : eggSegments(width / 2);
    case "polygon":
      return shape.sides ?? 6;
    case "sector":
      return normalizeSectorAngle(shape.sectorAngle) < MAX_SECTOR_ANGLE ? 0 : normalizeSectorSides(shape.sides) ?? SECTOR_SEGMENTS_PER_TURN;
    case "sphere":
      return sphereTessellation(shape.steps).widthSegments;
    case "halfSphere":
    case "paraboloid":
      return Math.max(8, Math.round(shape.steps ?? 32) * 2);
    // Its ring angle cuts a piece out of the round; its tube angle only opens the cross-section, all the way round.
    case "torus":
      return normalizeTorusAngle(shape.torusRingAngle) < MAX_TORUS_ANGLE ? 0 : torusTessellation(shape, width, depth, shape.height).ringSides;
    default:
      return 0;
  }
}

/**
 * A twist that is set and cannot be seen (#2495): every slice of the body is a circle about the line it turns about,
 * so turning the slices changes nothing. An oval, a few corners, a part cut out of the round or a rotation pivot off
 * the middle all let the twist show.
 */
export function twistUnseen(shape: WorkplaneShape) {
  if (Math.abs(shape.extrudeTwist ?? 0) <= 1e-6) return false;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const taper = shapeTaperDimensions(shape);
  if (Math.abs(width - depth) > SAME || Math.abs(taper.bottomWidth - taper.bottomDepth) > SAME || Math.abs(taper.topWidth - taper.topDepth) > SAME) return false;
  const pivot = extrudeTwistPivot(shape, width, depth);
  if (pivot && Math.hypot(pivot.x, pivot.z) > SAME) return false;
  return cornersAround(shape, width, depth) >= MIN_AUTOMATIC_SIDES;
}
