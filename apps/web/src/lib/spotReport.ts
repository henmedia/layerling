import { isRoundWallFace } from "@/lib/holePatternShapes";
import {
  apartWanted,
  checkSpots,
  faceBox,
  planSpots,
  resolveSpotPattern,
  spotArrangementsOn,
  spotsToMake,
  type CheckedSpot,
  type ResolvedSpotPattern,
  type SpotArrangement,
  type SpotLayoutProblem,
  type SpotPattern,
  type SpotTrouble,
} from "@/lib/spotPattern";
import type { ThreadInsertSpec } from "@/lib/threadInsert";
import type { FacePlace, SpotCorner, ThreadInsertFace } from "@/lib/threadInsertGeometry";

/*
 * The spots of a tool window as its fields, its marks on the part and its button need them (spotPattern.ts), worked out
 * once for the face, the size and the settings: which spots there are, how many fit, and why the others do not.
 */

/** Which spots have a trouble ("1-3, 7", counted as they are numbered on the part), and the worst of what they have and want, in mm. */
export type SpotTroubleGroup = { spots: string; has: number; wants: number };
export type SpotReport = {
  count: number;
  fit: number;
  problem?: SpotLayoutProblem;
  troubles: Partial<Record<SpotTrouble, SpotTroubleGroup>>;
};

export type SpotPatternState = {
  pattern: SpotPattern;
  /** The arrangement as it is on this face: one that needs a flat face is a single spot on a round wall. */
  arrangement: SpotArrangement;
  arrangements: SpotArrangement[];
  wall: boolean;
  /** How far the face reaches, for the sliders. */
  reach: number;
  resolved: ResolvedSpotPattern;
  /** The same with every number left to the tool. */
  suggested: ResolvedSpotPattern;
  side: SpotPattern["side"];
  sides: SpotPattern["side"][];
  otherFaces: number;
  noOpposite: boolean;
  onCorners: boolean;
  /** The line along the edge has corners to put spots on. */
  hasCorners: boolean;
  /** The middle of a circle, from the picked spot. */
  middle?: FacePlace;
  /** More than the one picked spot: the report speaks for all of them. */
  several: boolean;
  report: SpotReport;
  spots: CheckedSpot[];
  /** The spots a hole is made at, or null while one that does not fit stops them all. */
  make: CheckedSpot[] | null;
};

/** Numbers as a short list, runs of three and more drawn together: "1–4, 7, 9". */
export function spotNumbers(numbers: readonly number[]) {
  const parts: string[] = [];
  for (let i = 0; i < numbers.length;) {
    let end = i;
    while (end + 1 < numbers.length && numbers[end + 1] === numbers[end] + 1) end += 1;
    if (end - i >= 2) parts.push(`${numbers[i]}–${numbers[end]}`);
    else for (let k = i; k <= end; k += 1) parts.push(String(numbers[k]));
    i = end + 1;
  }
  return parts.join(", ");
}

function reportOf(spots: readonly CheckedSpot[], spec: ThreadInsertSpec, problem?: SpotLayoutProblem): SpotReport {
  const troubles: SpotReport["troubles"] = {};
  const names = [...new Set(spots.flatMap((spot) => (spot.trouble ? [spot.trouble] : [])))];
  for (const name of names) {
    const among = spots.flatMap((spot, index) => (spot.trouble === name ? [{ spot, number: index + 1 }] : []));
    const worst = among.reduce((least, { spot }) => {
      const has = name === "depth" ? spot.result.materialDepth : spot.result.wall;
      const wants = name === "depth" ? spot.result.requiredDepth : name === "close" ? apartWanted(spec) : spot.result.requiredWall;
      return has < least.has ? { has, wants } : least;
    }, { has: Infinity, wants: 0 });
    troubles[name] = { spots: spotNumbers(among.map(({ number }) => number)), has: Math.max(0, worst.has), wants: worst.wants };
  }
  return { count: spots.length, fit: spots.filter((spot) => !spot.trouble).length, ...(problem ? { problem } : {}), troubles };
}

/** Everything a window shows of the spots on the picked face. `oneFace` leaves out the other sides: a drilling jig lies on one. */
export function spotPatternState(
  face: ThreadInsertFace,
  corner: SpotCorner,
  pattern: SpotPattern,
  spec: ThreadInsertSpec,
  others: readonly ThreadInsertFace[],
  options: { oneFace?: boolean } = {},
): SpotPatternState {
  const wall = isRoundWallFace(face);
  const arrangements = spotArrangementsOn(face);
  const arrangement = arrangements.includes(pattern.arrangement) ? pattern.arrangement : "single";
  const sides: SpotPattern["side"][] = options.oneFace ? ["none"] : wall ? ["none", "opposite"] : ["none", "opposite", "faces"];
  const side = sides.includes(pattern.side) ? pattern.side : "none";
  const used = { ...pattern, arrangement, side };
  const plan = planSpots(face, corner, used, spec, others);
  const spots = checkSpots(plan, spec, used);
  const box = faceBox(face);
  const several = arrangement !== "single" || side !== "none";
  const ends = wall ? face.round.outline.edges.flatMap(([a, b]) => [a.v, b.v]) : [];
  return {
    pattern,
    arrangement,
    arrangements,
    wall,
    reach: wall ? Math.max(...ends, 0) - Math.min(...ends, 0) : Math.hypot(box.width, box.height),
    resolved: resolveSpotPattern(face, used, spec),
    suggested: resolveSpotPattern(face, { ...used, rowMargin: null, rowSpacing: null, circleDiameter: null, edgeDistance: null }, spec),
    side,
    sides,
    otherFaces: side === "faces" ? others.length : 0,
    noOpposite: plan.noOpposite === true,
    onCorners: plan.layout.onCorners === true,
    hasCorners: (plan.layout.corners ?? 0) >= 2,
    ...(plan.layout.middle ? { middle: plan.layout.middle } : {}),
    several,
    report: reportOf(spots, spec, plan.layout.problem ?? plan.otherProblem),
    spots,
    // Without a side opposite, or room on another face, holes asked for are missing: made only where leaving out is allowed.
    make: (plan.noOpposite || plan.otherProblem) && !pattern.leaveOut ? null : spotsToMake(spots, several && pattern.leaveOut),
  };
}
