import type { Manifold } from "manifold-3d";
import { convexHull, outerLoop, outlineBox, roundOutline, type Point2 } from "@/lib/holePattern";
import { HOLE_OVERSHOOT, isRoundWallFace, type PerforableFace, type RoundWallFace } from "@/lib/holePatternShapes";
import { metricClearanceHoleDiameter } from "@/lib/screwHoleSizes";
import { askJigBody, insideLoop, type JigBody, type JigLoops, type JigSolids } from "@/lib/drillJigBody";
import { THREAD_INSERT_SIZES } from "@/lib/threadInsert";
import { insideLoops, placeOnWall, spotWorkplane, type FacePlace, type ThreadInsertFace } from "@/lib/threadInsertGeometry";

/*
 * The drilling jig (Discussion #3241): a plate of its own that lies on a workpiece and guides the drill, so holes land in
 * wood or metal where they are in the design. It is laid out from the spots of the thread insert's tool (spotPattern.ts)
 * or from the round holes a face already has, whoever made them.
 *
 * On a flat face it is a plate that stops against one or two edges of the workpiece, or is centred by a pin in a round
 * opening or by a rim round the outside. On a round wall it is a saddle over a row of holes along the wall, or a sleeve
 * round it where the holes point different ways.
 *
 * This file is numbers only: what is drilled how wide, and where every part of the jig lies in the jig's own frame -
 * `a` to the right and `b` down as the face is looked at, `y` up out of it, 0 on the workpiece. drillJigShapes.ts makes
 * the bodies.
 */

/** What a hole is drilled for: a screw goes through it, a thread is cut into it, an insert goes in, a wood screw bites in it. */
export const DRILL_USES = ["clear", "tap", "insert", "wood", "own"] as const;
export type DrillUse = (typeof DRILL_USES)[number];
export type DrillSize = { name: string; drill: number };

const INCH = 25.4;
const inches = (value: number) => Math.round(value * INCH * 100) / 100;

/**
 * Screws and the drills for them, in mm: the core hole for a coarse thread (nominal diameter less the pitch, as DIN 336
 * and ISO 2306 list it), and the hole a screw goes through (ISO 273, medium).
 */
const METRIC_SCREWS = [
  { name: "M2", tap: 1.6 },
  { name: "M2.5", tap: 2.05 },
  { name: "M3", tap: 2.5 },
  { name: "M4", tap: 3.3 },
  { name: "M5", tap: 4.2 },
  { name: "M6", tap: 5 },
  { name: "M8", tap: 6.8 },
] as const;

/** Inch screws with a coarse thread: the usual tap drills (#43, #36, #29, #25, #7, F) and free fits (#30, #25, #16, #7, H, Q), in inches. */
const INCH_SCREWS = [
  { name: "#4-40", tap: 0.089, clear: 0.1285 },
  { name: "#6-32", tap: 0.1065, clear: 0.1495 },
  { name: "#8-32", tap: 0.136, clear: 0.177 },
  { name: "#10-24", tap: 0.1495, clear: 0.201 },
  { name: "1/4-20", tap: 0.201, clear: 0.266 },
  { name: "5/16-18", tap: 0.257, clear: 0.332 },
] as const;

/** Wood screws by diameter in mm, and by number: the hole drilled for them in soft wood; hard wood takes half a millimetre more. */
const WOOD_SCREWS = [
  { name: "3 mm", drill: 2 },
  { name: "3.5 mm", drill: 2 },
  { name: "4 mm", drill: 2.5 },
  { name: "4.5 mm", drill: 3 },
  { name: "5 mm", drill: 3 },
  { name: "6 mm", drill: 4 },
  { name: "#6", drill: inches(5 / 64) },
  { name: "#8", drill: inches(3 / 32) },
  { name: "#10", drill: inches(7 / 64) },
] as const;

/** The sizes offered for a use, smallest first, each with its drill in mm; none for a drill of one's own. */
export function drillSizes(use: DrillUse): DrillSize[] {
  if (use === "clear") return [...METRIC_SCREWS.map(({ name }) => ({ name, drill: metricClearanceHoleDiameter(name) })), ...INCH_SCREWS.map(({ name, clear }) => ({ name, drill: inches(clear) }))];
  if (use === "tap") return [...METRIC_SCREWS.map(({ name, tap }) => ({ name, drill: tap })), ...INCH_SCREWS.map(({ name, tap }) => ({ name, drill: inches(tap) }))];
  if (use === "insert") return THREAD_INSERT_SIZES.filter(({ name }) => !name.includes("short")).map(({ name, d3 }) => ({ name, drill: d3 }));
  if (use === "wood") return WOOD_SCREWS.map((size) => ({ ...size }));
  return [];
}

/** Metal drill bushings to DIN 179 (without a collar): the widest drill each outside diameter is made for, and the lengths it comes in. */
export const DRILL_BUSHINGS = [
  { drill: 1, outside: 3, lengths: [6, 9] },
  { drill: 1.8, outside: 4, lengths: [6, 9] },
  { drill: 2.6, outside: 5, lengths: [6, 9] },
  { drill: 3.3, outside: 6, lengths: [8, 12, 16] },
  { drill: 4, outside: 7, lengths: [8, 12, 16] },
  { drill: 5, outside: 8, lengths: [8, 12, 16] },
  { drill: 6, outside: 10, lengths: [10, 16, 20] },
  { drill: 8, outside: 12, lengths: [10, 16, 20] },
  { drill: 10, outside: 15, lengths: [12, 20, 25] },
  { drill: 12, outside: 18, lengths: [12, 20, 25] },
  { drill: 15, outside: 22, lengths: [16, 28, 36] },
  { drill: 18, outside: 26, lengths: [16, 28, 36] },
  { drill: 22, outside: 30, lengths: [20, 36, 45] },
  { drill: 26, outside: 35, lengths: [20, 36, 45] },
  { drill: 30, outside: 42, lengths: [25, 45, 56] },
] as const;

/** The bushing made for this drill, or null for one wider than they go. */
export function drillBushing(drill: number) {
  return DRILL_BUSHINGS.find((row) => drill <= row.drill + 1e-6) ?? null;
}

/** How the jig finds its place: against one edge or two, by a pin in a round opening, by a rim round the outside, or by eye. */
export const JIG_STOPS = ["none", "one", "two", "pin", "rim"] as const;
export type JigStop = (typeof JIG_STOPS)[number];
export const JIG_SIDES = ["left", "right", "top", "bottom"] as const;
export type JigSide = (typeof JIG_SIDES)[number];

export type DrillJigSettings = {
  use: DrillUse;
  /** The size's name in the list of its use; empty for a drill of one's own. */
  size: string;
  /** The drill's diameter in mm. */
  drill: number;
  /** Room between drill and guide, and round a pin, a rim or a round workpiece, in mm on each side. */
  play: number;
  /** The guide holes take metal bushings of this outside diameter (null: as DIN 179 has it for the drill). */
  bushing: boolean;
  bushingDiameter: number | null;
  /** How thick the plate is, and so how long the drill is guided. */
  thickness: number;
  /** How much plate there is round the outermost holes. */
  border: number;
  /** Null: what suits the face - a pin or a rim on a round one, else the two edges nearest to the holes. */
  stop: JigStop | null;
  /** The edge for one stop; for two, the edge beside it. Null: the nearest. */
  sideAcross: "left" | "right" | null;
  sideUp: "top" | "bottom" | null;
  /** With one stop: whether it is the one across or the one up; null takes the nearer. */
  oneSide: JigSide | null;
  /** How far the stops, the pin or the rim reach over the workpiece's edge, at most: no further than it is thick. */
  stopDepth: number;
  /** For the side of the workpiece this part goes against: seen from there its holes lie the other way round. A plate only. */
  mirror: boolean;
  /** Lines through the middle of the holes, to lay the jig on lines drawn on the workpiece. */
  marks: boolean;
  /** Screw size and drill engraved. */
  label: boolean;
  /** Two holes to screw or clamp the jig down. */
  screws: boolean;
  screwDiameter: number;
};

export const DEFAULT_DRILL_JIG: DrillJigSettings = {
  use: "clear",
  size: "M3",
  drill: 3.4,
  play: 0.1,
  bushing: false,
  bushingDiameter: null,
  thickness: 10,
  border: 8,
  stop: null,
  sideAcross: null,
  sideUp: null,
  oneSide: null,
  stopDepth: 8,
  mirror: false,
  marks: true,
  label: true,
  screws: false,
  screwDiameter: 4.5,
};

export const DRILL_JIG_LIMITS = {
  drill: { min: 0.5, max: 30 },
  play: { min: 0, max: 1 },
  bushingDiameter: { min: 1, max: 50 },
  thickness: { min: 3, max: 60 },
  border: { min: 3, max: 60 },
  stopDepth: { min: 2, max: 60 },
  screwDiameter: { min: 2, max: 12 },
} as const;

const oneOf = <T extends string>(value: unknown, among: readonly T[], fallback: T): T => (among.includes(value as T) ? value as T : fallback);
const orNull = <T extends string>(value: unknown, among: readonly T[]): T | null => (among.includes(value as T) ? value as T : null);

/** The settings held within what the jig takes. A size sets its drill; a drill that is not the size's is one of one's own. */
export function normalizeDrillJig(input: Partial<DrillJigSettings>): DrillJigSettings {
  const d = DEFAULT_DRILL_JIG;
  const held = (field: keyof typeof DRILL_JIG_LIMITS, value: unknown, fallback: number) => {
    const { min, max } = DRILL_JIG_LIMITS[field];
    return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  };
  const use = oneOf(input.use, DRILL_USES, d.use);
  const sizes = drillSizes(use);
  // Neither a size nor a drill given: the size the window begins with.
  const wanted = input.size ?? (input.drill === undefined && use === d.use ? d.size : undefined);
  const size = sizes.find((entry) => entry.name === wanted) ?? null;
  const drill = held("drill", input.drill, size?.drill ?? d.drill);
  const own = use === "own" || !size || Math.abs(size.drill - drill) > 1e-6;
  return {
    use: own ? "own" : use,
    size: own ? "" : size.name,
    drill,
    play: held("play", input.play, d.play),
    bushing: input.bushing === true,
    bushingDiameter: typeof input.bushingDiameter === "number" && Number.isFinite(input.bushingDiameter) ? held("bushingDiameter", input.bushingDiameter, 0) : null,
    thickness: held("thickness", input.thickness, d.thickness),
    border: held("border", input.border, d.border),
    stop: orNull(input.stop, JIG_STOPS),
    sideAcross: orNull(input.sideAcross, ["left", "right"]),
    sideUp: orNull(input.sideUp, ["top", "bottom"]),
    oneSide: orNull(input.oneSide, JIG_SIDES),
    stopDepth: held("stopDepth", input.stopDepth, d.stopDepth),
    mirror: input.mirror === true,
    marks: input.marks !== false,
    label: input.label !== false,
    screws: input.screws === true,
    screwDiameter: held("screwDiameter", input.screwDiameter, d.screwDiameter),
  };
}

/** A use and size chosen from the lists: with it comes its drill. */
export function drillJigWithSize(settings: DrillJigSettings, use: DrillUse, name?: string): DrillJigSettings {
  if (use === "own") return { ...settings, use, size: "" };
  const sizes = drillSizes(use);
  const size = sizes.find((entry) => entry.name === (name ?? settings.size)) ?? sizes.find((entry) => entry.name === "M3") ?? sizes[0];
  return { ...settings, use, size: size.name, drill: size.drill };
}

/** The outside diameter a bushing takes in the plate: as set, else the one DIN 179 has for the drill, never narrower than the drill and a sleeve of half a millimetre. */
export function jigBushingDiameter(settings: Pick<DrillJigSettings, "drill" | "bushingDiameter">) {
  return Math.max(settings.bushingDiameter ?? drillBushing(settings.drill)?.outside ?? Math.ceil(settings.drill * 1.5), settings.drill + 1);
}

/** The guide hole's diameter: the drill and its play, or the bushing's outside, which is pressed in. */
export function jigGuideDiameter(settings: Pick<DrillJigSettings, "drill" | "play" | "bushing" | "bushingDiameter">) {
  return settings.bushing ? jigBushingDiameter(settings) : settings.drill + 2 * settings.play;
}

/** What is engraved: the screw's size and the drill. `drill` is the diameter as the reader writes it. */
export function jigLabelText(settings: Pick<DrillJigSettings, "use" | "size">, drill: string) {
  return settings.use === "own" || settings.use === "wood" || !settings.size ? `Ø ${drill}` : `${settings.size}  Ø ${drill}`;
}

/* ---- The holes a face already has ---- */

/** A round hole in a face: where its middle lies from the picked spot, and how wide it is. */
export type FaceHole = { at: FacePlace; diameter: number };
/** Openings wider than this are no drilled holes but the bore of a ring or a window. */
const MAX_FACE_HOLE = 40.05;

/** The round holes a face has, whoever made them: a hole pattern, thread inserts made earlier, holes set by hand, an imported part. */
export function holesInFace(face: ThreadInsertFace): FaceHole[] {
  if (isRoundWallFace(face)) return holesInWall(face);
  const loops = face.outline.loops.filter((loop) => loop.length >= 3);
  if (!loops.length) return [];
  const outer = outerLoop(loops);
  return loops.flatMap((loop) => {
    const circle = loop === outer ? null : roundOutline(loop);
    return circle && circle.radius * 2 <= MAX_FACE_HOLE ? [{ at: { u: circle.u, v: circle.v }, diameter: Math.round(circle.radius * 2000) / 1000 }] : [];
  });
}

/** The round holes in a round wall: an edge of its own on the wall laid flat, as wide along the axis as its chord is round it. */
function holesInWall(face: RoundWallFace): FaceHole[] {
  const { round } = face;
  const { edges, circumference, radius } = round.outline;
  const turned = (u: number) => ((u % circumference) + circumference) % circumference;
  // The same corner comes from several facets, a rounding apart: to a thousandth, counted from no round number, it is one place.
  const key = (point: Point2) => {
    const u = turned(point.u);
    return `${Math.round((u > circumference - 1e-3 ? 0 : u) * 1000 + 0.2718)}:${Math.round(point.v * 1000 + 0.2718)}`;
  };
  const links = new Map<string, { point: Point2; to: string[] }>();
  const link = (from: Point2, to: Point2) => {
    const entry = links.get(key(from)) ?? { point: from, to: [] };
    entry.to.push(key(to));
    links.set(key(from), entry);
  };
  for (const [a, b] of edges) {
    link(a, b);
    link(b, a);
  }
  const spot = placeOnWall(round, face.workplane.origin);
  const seen = new Set<string>();
  const holes: FaceHole[] = [];
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const waiting = [start];
    seen.add(start);
    // Counted on from the first point the short way round, so a hole across the seam stays in one piece.
    const first = links.get(start)!.point;
    let lowU = 0, highU = 0, lowV = Infinity, highV = -Infinity;
    const line: Point2[] = [];
    while (waiting.length) {
      const { point, to } = links.get(waiting.pop()!)!;
      const raw = turned(point.u - first.u);
      const u = raw > circumference / 2 ? raw - circumference : raw;
      lowU = Math.min(lowU, u);
      highU = Math.max(highU, u);
      lowV = Math.min(lowV, point.v);
      highV = Math.max(highV, point.v);
      line.push({ u, v: point.v });
      for (const next of to) if (!seen.has(next)) {
        seen.add(next);
        waiting.push(next);
      }
    }
    const diameter = highV - lowV;
    const chord = 2 * radius * Math.sin(Math.min(Math.PI / 2, (highU - lowU) / (2 * radius)));
    if (!(diameter > 0.2) || diameter > MAX_FACE_HOLE || Math.abs(chord - diameter) > 0.04 * diameter + 0.02) continue;
    // As wide as high is a square window too, and the edge of a wall that does not close: round is what counts, seen straight on.
    const middle = { u: (lowU + highU) / 2, v: (lowV + highV) / 2 };
    const round = line.length >= 8 && line.every((point) => {
      const reach = Math.hypot(radius * Math.sin((point.u - middle.u) / radius), point.v - middle.v) / (diameter / 2);
      return reach > 0.9 && reach < 1.1;
    });
    if (!round) continue;
    const u = first.u + (lowU + highU) / 2 - spot.u;
    holes.push({ at: { u: u - circumference * Math.round(u / circumference), v: (lowV + highV) / 2 - spot.v }, diameter: Math.round(diameter * 1000) / 1000 });
  }
  return holes;
}

/** The holes by how wide they are, the ones there are most of first: a flange's screw holes before its one bore. */
export function holeSizesInFace(holes: readonly FaceHole[]): { diameter: number; holes: FaceHole[] }[] {
  const groups: { diameter: number; holes: FaceHole[] }[] = [];
  for (const hole of [...holes].sort((a, b) => a.diameter - b.diameter)) {
    const last = groups[groups.length - 1];
    if (last && hole.diameter - last.diameter < 0.15) last.holes.push(hole);
    else groups.push({ diameter: hole.diameter, holes: [hole] });
  }
  return groups.sort((a, b) => b.holes.length - a.holes.length || a.diameter - b.diameter);
}

/* ---- Where everything lies ---- */

/** One body the jig is made of, in the jig's frame. */
export type JigPart =
  /** A block from a to a and b to b, its upright corners rounded (back left, back right, front right, front left). */
  | { kind: "block"; hole: boolean; name: JigPartName; a: [number, number]; b: [number, number]; y: [number, number]; corners?: [number, number, number, number]; turn?: number }
  /**
   * A cylinder standing on the workpiece. The chamfers widen a hole's ends and narrow a pin's. With `around` it stands
   * that far round a round workpiece instead (radians to the right), as does a text.
   */
  | { kind: "round"; hole: boolean; name: JigPartName; a: number; b: number; radius: number; y: [number, number]; top?: number; bottom?: number; around?: number }
  /** A cylinder along b, its axis `y` high: a round workpiece, or the sleeve on it. */
  | { kind: "lying"; hole: boolean; name: JigPartName; y: number; radius: number; b: [number, number] }
  | { kind: "text"; hole: true; name: JigPartName; a: number; b: number; y: [number, number]; size: number; turned: boolean; around?: number };
export type JigPartName = "plate" | "stop" | "pin" | "rim" | "guide" | "mark" | "screw" | "label" | "relief" | "bore";

export type JigProblem = "noSpots" | "close" | "blocked" | "tooSteep" | "tooLarge";
export type JigForm = "plate" | "saddle" | "sleeve";
export type JigPlan = {
  form: JigForm;
  parts: JigPart[];
  /** The radius of a round workpiece, its axis that far below the frame; 0 on a flat face. */
  round: number;
  /** The jig's frame on the workpiece: `a` along right, `b` along down, `y` along out. */
  frame: { at: FacePlace; turn: number };
  /** What was chosen where the settings leave it open, and what the face offers. */
  stop: JigStop;
  sides: JigSide[];
  offered: { stops: JigStop[]; sides: JigSide[] };
  /** Overall size, stops included. */
  size: { width: number; depth: number; height: number };
  /** How far the stops, the pin or the rim reach: as set, or as far as the workpiece is thick; 0 without them. */
  stopDepth: number;
  /** Lies with its top down to print, so its stops stand up. */
  turnOver: boolean;
  /** The label or the screw holes found no room. */
  noLabel?: boolean;
  noScrews?: boolean;
};

const STOP_WALL = 5;
/** The slope at a guide hole's ends, so the drill finds its way in and burrs have room. */
const GUIDE_CHAMFER = 0.6;
/** What stays between two guide holes, and between a guide hole and anything else cut into the plate. */
const GUIDE_WALL = 1.2;
const LINE_WIDTH = 0.8;
const LINE_DEPTH = 0.5;
const LABEL_DEPTH = 0.5;
/** The letters' heights that are tried, the first that finds room wins; below the last a nozzle draws no letters. */
const LABEL_SIZES = [4.5, 4, 3.5] as const;
const PIN_WALL = 4;
/** The largest jig that is made, in mm: past it a face is no workpiece to lay a printed plate on. */
export const MAX_JIG_SIZE = 600;
const round2 = (value: number) => Math.round(value * 100) / 100;

type Circle = { a: number; b: number; radius: number };
type Area = { kind: "rect"; a: [number, number]; b: [number, number] } | ({ kind: "disc" } & Circle);

/** How far a point lies inside an area's edge; below 0 outside. */
function insideBy(area: Area, a: number, b: number) {
  if (area.kind === "disc") return area.radius - Math.hypot(a - area.a, b - area.b);
  return Math.min(a - area.a[0], area.a[1] - a, b - area.b[0], area.b[1] - b);
}
const areaBox = (area: Area) => (area.kind === "disc"
  ? { a: [area.a - area.radius, area.a + area.radius] as [number, number], b: [area.b - area.radius, area.b + area.radius] as [number, number] }
  : { a: area.a, b: area.b });

/** Where a text of this width and height goes on the plate, clear of holes and lines: the free place nearest to the middle, lying or standing; null for none. */
function roomForLabel(area: Area, width: number, height: number, keep: readonly Circle[], lines: { a: number | null; b: number | null }, middle: { a: number; b: number }) {
  const box = areaBox(area);
  let best: { a: number; b: number; turned: boolean; far: number } | null = null;
  for (const turned of [false, true]) {
    const halfA = (turned ? height : width) / 2 + 1.2;
    const halfB = (turned ? width : height) / 2 + 1.2;
    const spanA = box.a[1] - box.a[0] - 2 * halfA;
    const spanB = box.b[1] - box.b[0] - 2 * halfB;
    if (spanA < 0 || spanB < 0) continue;
    const steps = (span: number) => Math.min(80, Math.max(1, Math.ceil(span)));
    for (let i = 0; i <= steps(spanA); i += 1) {
      for (let k = 0; k <= steps(spanB); k += 1) {
        const a = box.a[0] + halfA + (spanA * i) / steps(spanA);
        const b = box.b[0] + halfB + (spanB * k) / steps(spanB);
        if (lines.a !== null && Math.abs(a - lines.a) < halfA + LINE_WIDTH / 2) continue;
        if (lines.b !== null && Math.abs(b - lines.b) < halfB + LINE_WIDTH / 2) continue;
        if (area.kind === "disc" && [[-1, -1], [1, -1], [1, 1], [-1, 1]].some(([x, y]) => insideBy(area, a + x * halfA, b + y * halfB) < 0)) continue;
        if (keep.some((hole) => Math.hypot(Math.max(0, Math.abs(hole.a - a) - halfA), Math.max(0, Math.abs(hole.b - b) - halfB)) < hole.radius + 0.4)) continue;
        // Lying text is easier to read: standing it has to be a good deal nearer. Below the holes wins over above them.
        const far = Math.hypot(a - middle.a, b - middle.b) * (turned ? 1.5 : 1) + (turned ? 4 : 0) - (b > middle.b ? 0.01 : 0);
        if (!best || far < best.far) best = { a, b, turned, far };
      }
    }
  }
  return best;
}

/** Two places for screws, as far apart as the plate lets them be, clear of the guide holes; null where there are none. */
function roomForScrews(area: Area, over: (a: number, b: number) => boolean, radius: number, keep: readonly Circle[]): [Circle, Circle] | null {
  const box = areaBox(area);
  const edge = radius + 2.5;
  const free: Circle[] = [];
  const steps = 36;
  for (let i = 0; i <= steps; i += 1) {
    for (let k = 0; k <= steps; k += 1) {
      const a = box.a[0] + edge + ((box.a[1] - box.a[0] - 2 * edge) * i) / steps;
      const b = box.b[0] + edge + ((box.b[1] - box.b[0] - 2 * edge) * k) / steps;
      if (insideBy(area, a, b) < edge - 1e-6 || !over(a, b)) continue;
      if (keep.some((hole) => Math.hypot(hole.a - a, hole.b - b) < hole.radius + radius + 2.5)) continue;
      free.push({ a, b, radius });
    }
  }
  let best: [Circle, Circle] | null = null;
  let far = 4 * radius;
  for (const p of free) for (const q of free) {
    const apart = Math.hypot(p.a - q.a, p.b - q.b);
    if (apart > far + 1e-6) {
      far = apart;
      best = [p, q];
    }
  }
  return best;
}

export type JigText = {
  /** The words that are engraved, and how wide they are per millimetre of their letters' height. */
  text: string;
  wide: number;
};

/** The sides of a face that are straight enough to stop against, in the jig's frame: how far out each lies, or null. */
function straightSides(outer: readonly Point2[]): Record<JigSide, number | null> {
  const as = outer.map((point) => point.u);
  const bs = outer.map((point) => point.v);
  const low = { a: Math.min(...as), b: Math.min(...bs) };
  const high = { a: Math.max(...as), b: Math.max(...bs) };
  const along = (axis: "u" | "v", at: number) => outer.reduce((sum, point, index) => {
    const next = outer[(index + 1) % outer.length];
    const on = Math.abs(point[axis] - at) < 0.02 && Math.abs(next[axis] - at) < 0.02;
    return on ? sum + Math.hypot(next.u - point.u, next.v - point.v) : sum;
  }, 0);
  const side = (axis: "u" | "v", at: number, length: number) => (along(axis, at) >= Math.max(3, Math.min(10, length * 0.2)) ? at : null);
  return {
    left: side("u", low.a, high.b - low.b),
    right: side("u", high.a, high.b - low.b),
    top: side("v", low.b, high.a - low.a),
    bottom: side("v", high.b, high.a - low.a),
  };
}

/** The jig for these spots of one face, or why there is none. `label` measures the words engraved in it; null leaves them out. */
export function planDrillJig(face: ThreadInsertFace, places: readonly FacePlace[], settings: DrillJigSettings, label: JigText | null, middleOf?: FacePlace): JigPlan | { problem: JigProblem } {
  if (!places.length) return { problem: "noSpots" };
  return isRoundWallFace(face) ? planOnWall(face, places, settings, label) : planOnFlat(face, places, settings, label, middleOf);
}

/** What the jig is laid against, in its own frame: the workpiece over the stops' depth, and what of it stands up beside the face. */
type Around = {
  outer: Point2[];
  openings: Point2[][];
  /** Other parts of the body beside the stops, and all that stands higher than the face. */
  beside: JigLoops[];
  above: JigLoops[];
};

/** What the kernel last told of a body beside and above a flat face: a spot that is moved on the face only shifts it. */
let lastSeen: { body: Float64Array; frame: PerforableFace["workplane"]; deep: number; thickness: number; seen: { beside: JigLoops[]; above: JigLoops[] } } | null = null;

const sameWay = (p: { x: number; y: number; z: number }, q: { x: number; y: number; z: number }) => p.x === q.x && p.y === q.y && p.z === q.z;

function seenRound(face: PerforableFace, deep: number, thickness: number) {
  const { body, workplane: frame } = face;
  const { origin, xAxis: x, zAxis: z, normal: n } = frame;
  if (lastSeen && lastSeen.body === body && lastSeen.deep === deep && lastSeen.thickness === thickness && sameWay(lastSeen.frame.xAxis, x) && sameWay(lastSeen.frame.zAxis, z) && sameWay(lastSeen.frame.normal, n)) {
    const from = lastSeen.frame.origin;
    const by = { x: from.x - origin.x, y: from.y - origin.y, z: from.z - origin.z };
    if (Math.abs(by.x * n.x + by.y * n.y + by.z * n.z) < 1e-6) {
      const du = by.x * x.x + by.y * x.y + by.z * x.z;
      const dv = by.x * z.x + by.y * z.y + by.z * z.z;
      const moved = (loop: readonly Point2[]) => loop.map((point) => ({ u: point.u + du, v: point.v + dv }));
      const all = (pieces: readonly JigLoops[]) => pieces.map((piece) => ({ outer: moved(piece.outer), openings: piece.openings.map(moved) }));
      return { beside: all(lastSeen.seen.beside), above: all(lastSeen.seen.above) };
    }
  }
  const seen = askJigBody(body, { origin, a: x, b: z, y: n }, (asked) => ({ beside: asked.seen(-deep, -0.02), above: asked.seen(0.02, thickness + 0.5) }));
  lastSeen = seen && body ? { body, frame, deep, thickness, seen } : null;
  return seen;
}

/** The outline of the workpiece where the stops, a pin or a rim touch it: past chamfers and rounded edges, which the face alone does not tell. */
function aroundFlat(face: PerforableFace, loops: Point2[][], deep: number, thickness: number): Around {
  const outer = loops.length ? outerLoop(loops) : [];
  const alone: Around = { outer, openings: loops.filter((loop) => loop !== outer), beside: [], above: [] };
  if (!outer.length) return alone;
  const seen = seenRound(face, deep, thickness);
  if (!seen) return alone;
  // The piece the face belongs to is the one its outline lies on, a hair inside it.
  const middle = { u: outer.reduce((sum, point) => sum + point.u, 0) / outer.length, v: outer.reduce((sum, point) => sum + point.v, 0) / outer.length };
  const on = outer.map((point) => ({ u: point.u + (middle.u - point.u) * 1e-3, v: point.v + (middle.v - point.v) * 1e-3 }));
  const own = seen.beside.find((piece) => on.some((point) => insideLoop(piece.outer, point.u, point.v)));
  if (!own) return { ...alone, above: seen.above };
  return { ...own, beside: seen.beside.filter((piece) => piece !== own), above: seen.above };
}

/** Whether a piece of the workpiece reaches into an area by more than a hair. An area in the middle of an opening is clear of it. */
function meets({ outer, openings }: JigLoops, area: Area) {
  const loops = [outer, ...openings];
  const box = areaBox(area);
  if (loops.reduce((inside, loop) => inside !== insideLoop(loop, (box.a[0] + box.a[1]) / 2, (box.b[0] + box.b[1]) / 2), false)) return true;
  return loops.some((loop) => reachesInto(loop, area));
}

function reachesInto(loop: readonly Point2[], area: Area) {
  const room = 0.05;
  if (loop.some((point) => insideBy(area, point.u, point.v) > room)) return true;
  // An edge may pass through with both its ends outside.
  return loop.some((p, index) => {
    const q = loop[(index + 1) % loop.length];
    const [da, db] = [q.u - p.u, q.v - p.v];
    if (area.kind === "disc") {
      const along = Math.max(0, Math.min(1, ((area.a - p.u) * da + (area.b - p.v) * db) / (da * da + db * db || 1)));
      return insideBy(area, p.u + along * da, p.v + along * db) > room;
    }
    let [low, high] = [0, 1];
    for (const [from, by, least, most] of [[p.u, da, area.a[0] + room, area.a[1] - room], [p.v, db, area.b[0] + room, area.b[1] - room]]) {
      if (Math.abs(by) < 1e-12) {
        if (from <= least || from >= most) return false;
        continue;
      }
      const [s, t] = [(least - from) / by, (most - from) / by];
      low = Math.max(low, Math.min(s, t));
      high = Math.min(high, Math.max(s, t));
    }
    return high - low > 1e-9;
  });
}

/** How far a point is from the nearest of some lines. */
const farFrom = (loops: readonly (readonly Point2[])[], a: number, b: number) => loops.reduce((nearest, loop) => loop.reduce((least, p, index) => {
  const q = loop[(index + 1) % loop.length];
  const [du, dv] = [q.u - p.u, q.v - p.v];
  const along = Math.max(0, Math.min(1, ((a - p.u) * du + (b - p.v) * dv) / (du * du + dv * dv || 1)));
  return Math.min(least, Math.hypot(p.u + along * du - a, p.v + along * dv - b));
}, nearest), Infinity);

/** One way to lay the plate: where it lies, by what it finds its place, and what is cut out of it for parts of the workpiece that stand up through it. */
type Lay = { stop: JigStop; sides: JigSide[]; area: Area; room: JigPart[]; clear: Circle[]; standing: JigLoops[] };

function planOnFlat(face: PerforableFace, places: readonly FacePlace[], settings: DrillJigSettings, label: JigText | null, middleOf?: FacePlace): JigPlan | { problem: JigProblem } {
  const T = settings.thickness;
  // No deeper than the workpiece is thick: what it lies on is in the way there.
  const deep = face.thickness > 0 ? Math.min(settings.stopDepth, Math.max(1, face.thickness - 0.2)) : settings.stopDepth;
  const around = aroundFlat(face, face.outline.loops.filter((loop) => loop.length >= 3), deep, T);
  // The jig lies along the sides of the workpiece, however that is turned in the face's frame.
  const hull = convexHull(around.outer);
  const turn = hull.length >= 3 && !roundOutline(hull) ? outlineBox(hull)?.angle ?? 0 : 0;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const into = (point: Point2) => ({ a: point.u * cos + point.v * sin, b: -point.u * sin + point.v * cos });
  const turned = (loop: readonly Point2[]) => loop.map((point) => { const { a, b } = into(point); return { u: a, v: b }; });
  const outer = turned(around.outer);
  const openings = around.openings.map(turned);
  const piece = ({ outer: line, openings: inner }: JigLoops): JigLoops => ({ outer: turned(line), openings: inner.map(turned) });
  const beside = around.beside.map(piece);
  const above = around.above.map(piece);
  const material = face.outline.loops.map(turned);
  const holes = places.map(into);
  const radius = jigGuideDiameter(settings) / 2;
  if (holesTooClose(holes, radius)) return { problem: "close" };
  const middle = middleOf ? into(middleOf) : middleOfSpots(holes);
  const border = radius + settings.border;

  /** The walls round a tray's floor, where all the holes are on the floor; else what stands up has the plate go round it. */
  const pitOf = (up: JigLoops) => up.openings.find((loop) => holes.every((hole) => insideLoop(loop, hole.a, hole.b)));
  /**
   * Fits the plate round what stands up from the workpiece: an opening for a boss or a neck inside it, an edge drawn back
   * from an upright beside it, and within the walls of a tray. Null where the guide holes would lose their own wall.
   */
  const fitted = (stop: JigStop, sides: JigSide[], from: Area): Lay | null => {
    let area = from;
    const { play } = settings;
    const least = radius + GUIDE_WALL;
    const inside: JigLoops[] = [];
    const drawnBack = (box: { a: [number, number]; b: [number, number] }) => {
      if (area.kind !== "rect") return false;
      const rect = area;
      // The edge without a stop that has to give way least, as long as the guide holes keep their wall.
      const cuts = ([
        { side: "left", at: box.a[1], lost: box.a[1] - rect.a[0], fits: holes.every((hole) => hole.a - box.a[1] >= least) },
        { side: "right", at: box.a[0], lost: rect.a[1] - box.a[0], fits: holes.every((hole) => box.a[0] - hole.a >= least) },
        { side: "top", at: box.b[1], lost: box.b[1] - rect.b[0], fits: holes.every((hole) => hole.b - box.b[1] >= least) },
        { side: "bottom", at: box.b[0], lost: rect.b[1] - box.b[0], fits: holes.every((hole) => box.b[0] - hole.b >= least) },
      ] as const).filter((cut) => cut.fits && !sides.includes(cut.side)).sort((p, q) => p.lost - q.lost);
      if (!cuts.length) return false;
      const { side, at } = cuts[0];
      area = {
        kind: "rect",
        a: side === "left" ? [at, rect.a[1]] : side === "right" ? [rect.a[0], at] : rect.a,
        b: side === "top" ? [at, rect.b[1]] : side === "bottom" ? [rect.b[0], at] : rect.b,
      };
      return true;
    };
    const boxOf = (loop: readonly Point2[], by: number): { a: [number, number]; b: [number, number] } => {
      const us = loop.map((point) => point.u);
      const vs = loop.map((point) => point.v);
      return { a: [Math.min(...us) - by, Math.max(...us) + by], b: [Math.min(...vs) - by, Math.max(...vs) + by] };
    };
    for (const up of above) {
      if (!meets(up, area)) continue;
      const pit = pitOf(up);
      const box = boxOf(up.outer, play);
      if (pit) {
        if (area.kind === "disc") area = { ...area, radius: Math.min(area.radius, farFrom([pit], area.a, area.b) - play) };
        else {
          // Walls all round leave a stop nowhere to go. Rounded corners between them take a little more off.
          if (sides.length) return null;
          const rect = area;
          const within = [0, 1, 2, 4, 7].map((inset): Area => {
            const free = boxOf(pit, -play - inset);
            return { kind: "rect", a: [Math.max(rect.a[0], free.a[0]), Math.min(rect.a[1], free.a[1])], b: [Math.max(rect.b[0], free.b[0]), Math.min(rect.b[1], free.b[1])] };
          });
          area = within.find((next) => !meets(up, next)) ?? within[within.length - 1];
        }
        if (holes.some((hole) => insideBy(area, hole.a, hole.b) < least) || meets(up, area)) return null;
      } else if (Math.min(...box.a.flatMap((a) => box.b.map((b) => insideBy(area, a, b)))) >= 0) inside.push(up);
      else if (!drawnBack(box)) return null;
    }
    const room: JigPart[] = [];
    const clear: Circle[] = [];
    const y: [number, number] = [-HOLE_OVERSHOOT, T + HOLE_OVERSHOOT];
    for (const up of inside) {
      if (!meets(up, area)) continue;
      const circle = roundOutline(convexHull(up.outer));
      const box = boxOf(up.outer, play);
      const across = circle ? circle.radius + play : Math.hypot(box.a[1] - box.a[0], box.b[1] - box.b[0]) / 2;
      const [a, b] = circle ? [circle.u, circle.v] : [(box.a[0] + box.a[1]) / 2, (box.b[0] + box.b[1]) / 2];
      const away = (hole: { a: number; b: number }) => (circle
        ? Math.hypot(hole.a - a, hole.b - b) - across
        : Math.hypot(Math.max(box.a[0] - hole.a, 0, hole.a - box.a[1]), Math.max(box.b[0] - hole.b, 0, hole.b - box.b[1])));
      const edge = circle ? insideBy(area, a, b) - across : Math.min(...box.a.flatMap((at) => box.b.map((bt) => insideBy(area, at, bt))));
      if (holes.some((hole) => away(hole) < least) || edge < 3) return null;
      room.push(circle ? { kind: "round", hole: true, name: "bore", a, b, radius: across, y } : { kind: "block", hole: true, name: "bore", a: box.a, b: box.b, y });
      clear.push({ a, b, radius: across });
    }
    return { stop, sides, area, room, clear, standing: above.filter((up) => !inside.includes(up)) };
  };

  // What the workpiece offers to find the place by.
  const straight: Record<JigSide, number | null> = outer.length ? straightSides(outer) : { left: null, right: null, top: null, bottom: null };
  const span = (axis: "a" | "b"): [number, number] => [Math.min(...holes.map((hole) => hole[axis])) - border, Math.max(...holes.map((hole) => hole[axis])) + border];
  const plate = (sides: JigSide[]): Lay | null => {
    const edge = (side: JigSide) => (sides.includes(side) ? straight[side] : null);
    const [a, b] = [span("a"), span("b")];
    const lay = fitted(sides.length === 2 ? "two" : sides.length ? "one" : "none", sides, {
      kind: "rect",
      // Against a stop the plate begins at the workpiece's edge; its wall stands outside of that.
      a: [edge("left") !== null ? edge("left")! - STOP_WALL : a[0], edge("right") !== null ? edge("right")! + STOP_WALL : a[1]],
      b: [edge("top") !== null ? edge("top")! - STOP_WALL : b[0], edge("bottom") !== null ? edge("bottom")! + STOP_WALL : b[1]],
    });
    if (!lay || lay.area.kind !== "rect") return null;
    const rect = lay.area;
    return sides.some((side) => beside.some((loop) => meets(loop, stopArea(side, straight[side]!, rect)))) ? null : lay;
  };
  const alone = JIG_SIDES.flatMap((side) => (straight[side] !== null ? plate([side]) ?? [] : []));
  const sides = alone.map((lay) => lay.sides[0]);
  const reach = (side: JigSide) => Math.min(...holes.map((hole) => Math.abs((side === "left" || side === "right" ? hole.a : hole.b) - straight[side]!)));
  /** The side asked for first, then the nearest; of two as near the one named first here. */
  const inTurn = (first: readonly JigSide[], wantedSide: JigSide | null) => first.filter((side) => sides.includes(side)).sort((p, q) => {
    if ((p === wantedSide) !== (q === wantedSide)) return p === wantedSide ? -1 : 1;
    const nearer = reach(p) - reach(q);
    return Math.abs(nearer) > 1e-6 ? nearer : first.indexOf(p) - first.indexOf(q);
  });
  const pairs = inTurn(["left", "right"], settings.sideAcross).flatMap((across) => inTurn(["bottom", "top"], settings.sideUp).map((upright) => [across, upright]));
  const two = pairs.reduce<Lay | null>((found, pair) => found ?? plate(pair), null);
  const one = alone.find((lay) => lay.sides[0] === inTurn(JIG_SIDES, settings.oneSide)[0]) ?? null;
  const none = plate([]);

  const farthest = (centre: { a: number; b: number }) => Math.max(...holes.map((hole) => Math.hypot(hole.a - centre.a, hole.b - centre.b))) + border;
  // The round opening nearest to the middle of the holes, but none that is drilled itself, and not the bore of a neck.
  const opening = openings.flatMap((loop) => roundOutline(loop) ?? [])
    .filter((circle) => !above.some((up) => insideLoop(up.outer, circle.u, circle.v) && !pitOf(up)))
    .filter((circle) => circle.radius - settings.play >= 2 && holes.every((hole) => Math.hypot(hole.a - circle.u, hole.b - circle.v) > circle.radius))
    .sort((p, q) => Math.hypot(p.u - middle.a, p.v - middle.b) - Math.hypot(q.u - middle.a, q.v - middle.b))[0] ?? null;
  const pin = opening && fitted("pin", [], { kind: "disc", a: opening.u, b: opening.v, radius: Math.max(farthest({ a: opening.u, b: opening.v }), opening.radius - settings.play + 2) });
  const disc = outer.length ? roundOutline(outer) : null;
  const rimArea: Area | null = disc && { kind: "disc", a: disc.u, b: disc.v, radius: Math.max(farthest({ a: disc.u, b: disc.v }), disc.radius + settings.play + PIN_WALL) };
  const rim = rimArea && !beside.some((loop) => meets(loop, rimArea)) ? fitted("rim", [], rimArea) : null;

  const lays: Record<JigStop, Lay | null> = { none, one, two, pin, rim };
  const offered = JIG_STOPS.filter((stop) => lays[stop]);
  const small = (lay: Lay | null) => {
    if (!lay) return false;
    const box = areaBox(lay.area);
    return Math.max(box.a[1] - box.a[0], box.b[1] - box.b[0]) <= MAX_JIG_SIZE;
  };
  // A pin or a rim only where the outside is round too: elsewhere the jig could turn about it, and edges hold it.
  const order: JigStop[] = disc ? ["pin", "rim", "none"] : ["two", "one", "pin", "none"];
  const wanted = settings.stop && lays[settings.stop] ? settings.stop : order.find((stop) => small(lays[stop])) ?? order.find((stop) => lays[stop]) ?? null;
  const lay = wanted && lays[wanted];
  if (!wanted || !lay) return { problem: "blocked" };
  const chosen = lay.sides;
  let { area } = lay;

  const parts: JigPart[] = [...lay.room];
  if (wanted === "pin") {
    const wide = opening!.radius - settings.play;
    const centre = { a: opening!.u, b: opening!.v };
    parts.push({ kind: "round", hole: false, name: "pin", ...centre, radius: wide, y: [-deep, 0.5], bottom: Math.min(1, wide / 3, deep / 3) });
    // A wide pin is a ring: it centres as well and takes a quarter of the plastic.
    if (wide > 3 * PIN_WALL) parts.push({ kind: "round", hole: true, name: "pin", ...centre, radius: wide - PIN_WALL, y: [-deep - HOLE_OVERSHOOT, 0] });
  } else if (wanted === "rim") {
    const centre = { a: disc!.u, b: disc!.v };
    parts.push({ kind: "round", hole: true, name: "bore", ...centre, radius: disc!.radius + settings.play, y: [-deep - HOLE_OVERSHOOT, 0], bottom: Math.min(0.6, deep / 3) + HOLE_OVERSHOOT });
  }

  const cut: Circle[] = [...lay.clear, ...holes.map((hole) => ({ ...hole, radius: radius + GUIDE_CHAMFER }))];
  /** Room added on a side without a stop, the lower one first: under the holes is where a label is looked for. Not where the workpiece stands up. */
  const grow = (by: number, upright: boolean, sidesFirst: readonly JigSide[] = ["bottom", "top", "right", "left"]) => {
    const tries: Area[] = [];
    const now = area;
    if (now.kind === "disc") tries.push({ ...now, radius: now.radius + by });
    else {
      const free = sidesFirst.filter((side) => !chosen.includes(side));
      const fit = free.filter((side) => upright === (side === "top" || side === "bottom"));
      for (const side of [...fit, ...free.filter((other) => !fit.includes(other))]) {
        tries.push({
          kind: "rect",
          a: side === "right" ? [now.a[0], now.a[1] + by] : side === "left" ? [now.a[0] - by, now.a[1]] : now.a,
          b: side === "bottom" ? [now.b[0], now.b[1] + by] : side === "top" ? [now.b[0] - by, now.b[1]] : now.b,
        });
      }
    }
    area = tries.find((next) => !lay.standing.some((loop) => meets(loop, next)) && !chosen.some((side) => next.kind === "rect" && beside.some((loop) => meets(loop, stopArea(side, straight[side]!, next))))) ?? area;
  };

  let noScrews = false;
  if (settings.screws) {
    const screw = settings.screwDiameter / 2;
    /** Where the workpiece lies under the plate: only there a screw holds, a little in from its edges and from the holes it has. */
    const over = (a: number, b: number) => !outer.length || ([[outer, ...openings], material].every((loops) => insideLoops(loops, a, b) && farFrom(loops, a, b) >= screw + 2));
    let found = roomForScrews(area, over, screw, cut);
    for (let tries = 0; !found && tries < 4; tries += 1) {
      const wide = area.kind === "rect" && area.a[1] - area.a[0] >= area.b[1] - area.b[0];
      grow(2 * screw + 5, !wide);
      if (area.kind === "rect") grow(2 * screw + 5, !wide, ["left", "top", "right", "bottom"]);
      found = roomForScrews(area, over, screw, cut);
    }
    if (found) {
      cut.push(...found);
      parts.push(...found.map((hole): JigPart => ({ kind: "round", hole: true, name: "screw", a: hole.a, b: hole.b, radius: hole.radius, y: [-HOLE_OVERSHOOT, T + HOLE_OVERSHOOT] })));
    } else {
      noScrews = true;
      area = lay.area;
    }
  }

  // Lines through the middle of the holes: a pencil cross on the workpiece shows in the notches at the plate's edge.
  const marked = settings.marks && wanted !== "rim";
  const lines = marked ? { a: middle.a, b: middle.b } : { a: null, b: null };
  let noLabel = false;
  if (label) {
    const before = area;
    let found: { a: number; b: number; turned: boolean } | null = null;
    let size: number = LABEL_SIZES[0];
    for (let tries = 0; !found && tries < 3; tries += 1) {
      for (const height of LABEL_SIZES) {
        found = roomForLabel(area, label.wide * height, height, cut, lines, middle);
        size = height;
        if (found) break;
      }
      if (!found) grow(LABEL_SIZES[0] + 4, true);
    }
    if (found) parts.push({ kind: "text", hole: true, name: "label", a: found.a, b: found.b, y: [T - LABEL_DEPTH, T + HOLE_OVERSHOOT], size, turned: found.turned });
    else {
      noLabel = true;
      area = before;
    }
  }

  if (area.kind === "rect") {
    const rect = area;
    const roundCorner = (across: "left" | "right", upright: "top" | "bottom") => (chosen.includes(across) || chosen.includes(upright) ? 0 : Math.min(3, (rect.a[1] - rect.a[0]) / 4, (rect.b[1] - rect.b[0]) / 4));
    parts.unshift({ kind: "block", hole: false, name: "plate", a: rect.a, b: rect.b, y: [0, T], corners: [roundCorner("left", "top"), roundCorner("right", "top"), roundCorner("right", "bottom"), roundCorner("left", "bottom")] });
    for (const side of chosen) {
      const wall = stopArea(side, straight[side]!, rect);
      parts.push({ kind: "block", hole: false, name: "stop", a: wall.a, b: wall.b, y: [-deep, 0.5] });
    }
    // Where the two stops meet, a corner of the workpiece that is not quite sharp, or a chip, must not hold the jig off.
    if (chosen.length === 2) {
      const [a, b] = [straight[chosen[0]]!, straight[chosen[1]]!];
      parts.push({ kind: "block", hole: true, name: "relief", a: [a - 1.2, a + 1.2], b: [b - 1.2, b + 1.2], y: [-deep - HOLE_OVERSHOOT, 0], turn: 45 });
    }
  } else {
    const whole = { a: area.a, b: area.b, radius: area.radius };
    if (wanted === "rim") parts.unshift({ kind: "round", hole: false, name: "rim", ...whole, y: [-deep, 0.5] });
    parts.unshift({ kind: "round", hole: false, name: "plate", ...whole, y: [0, T] });
  }
  if (marked) parts.push(...markLines(area, middle, T, chosen));
  parts.push(...holes.map((hole): JigPart => ({ kind: "round", hole: true, name: "guide", a: hole.a, b: hole.b, radius, y: [-HOLE_OVERSHOOT, T + HOLE_OVERSHOOT], top: GUIDE_CHAMFER + HOLE_OVERSHOOT, bottom: settings.bushing ? 0 : GUIDE_CHAMFER + HOLE_OVERSHOOT })));

  const box = areaBox(area);
  const size = { width: round2(box.a[1] - box.a[0]), depth: round2(box.b[1] - box.b[0]), height: round2(T + (wanted === "none" ? 0 : deep)) };
  if (Math.max(size.width, size.depth) > MAX_JIG_SIZE) return { problem: "tooLarge" };
  return { form: "plate", parts, round: 0, frame: { at: { u: 0, v: 0 }, turn }, stop: wanted, sides: chosen, offered: { stops: offered, sides }, size, stopDepth: wanted === "none" ? 0 : deep, turnOver: wanted !== "none", ...(noLabel ? { noLabel } : {}), ...(noScrews ? { noScrews } : {}) };
}

/** Where the wall of a stop stands: outside of the workpiece's edge, along the whole plate. */
function stopArea(side: JigSide, at: number, plate: { a: [number, number]; b: [number, number] }): { kind: "rect"; a: [number, number]; b: [number, number] } {
  const wall: [number, number] = side === "left" || side === "top" ? [at - STOP_WALL, at] : [at, at + STOP_WALL];
  return side === "left" || side === "right" ? { kind: "rect", a: wall, b: plate.b } : { kind: "rect", a: plate.a, b: wall };
}

/** Lines on the plate's top through the middle of the holes, and a notch where each reaches the plate's rim. */
function markLines(area: Area, middle: { a: number; b: number }, thickness: number, chosen: readonly JigSide[]): JigPart[] {
  const box = areaBox(area);
  const disc = area.kind === "disc" ? area : null;
  const endsA = disc ? chordEnds(disc.radius, disc.a, middle.b - disc.b) : box.a;
  const endsB = disc ? chordEnds(disc.radius, disc.b, middle.a - disc.a) : box.b;
  const top: [number, number] = [thickness - LINE_DEPTH, thickness + HOLE_OVERSHOOT];
  const parts: JigPart[] = [
    { kind: "block", hole: true, name: "mark", a: [endsA[0] - 1, endsA[1] + 1], b: [middle.b - LINE_WIDTH / 2, middle.b + LINE_WIDTH / 2], y: top },
    { kind: "block", hole: true, name: "mark", a: [middle.a - LINE_WIDTH / 2, middle.a + LINE_WIDTH / 2], b: [endsB[0] - 1, endsB[1] + 1], y: top },
  ];
  const notch = (side: JigSide, a: number, b: number) => {
    // A square stood on its corner cuts a notch that points at the middle; against a stop there is no rim to see past.
    if (!chosen.includes(side)) parts.push({ kind: "block", hole: true, name: "mark", a: [a - 0.9, a + 0.9], b: [b - 0.9, b + 0.9], y: [-HOLE_OVERSHOOT, thickness + HOLE_OVERSHOOT], turn: 45 });
  };
  notch("left", endsA[0], middle.b);
  notch("right", endsA[1], middle.b);
  notch("top", middle.a, endsB[0]);
  notch("bottom", middle.a, endsB[1]);
  return parts;
}

const chordEnds = (radius: number, centre: number, off: number): [number, number] => {
  const half = Math.sqrt(Math.max(0, radius * radius - off * off));
  return [centre - half, centre + half];
};

function middleOfSpots(holes: readonly { a: number; b: number }[]) {
  const as = holes.map((hole) => hole.a);
  const bs = holes.map((hole) => hole.b);
  return { a: (Math.min(...as) + Math.max(...as)) / 2, b: (Math.min(...bs) + Math.max(...bs)) / 2 };
}

function holesTooClose(holes: readonly { a: number; b: number }[], radius: number) {
  return holes.some((p, index) => holes.slice(index + 1).some((q) => Math.hypot(p.a - q.a, p.b - q.b) < 2 * radius + GUIDE_WALL - 1e-6));
}

/* ---- On a round wall ---- */

/** The ends of a wall along its axis, from the picked spot. */
function wallEnds(face: RoundWallFace): { low: number; high: number } | null {
  const vs = face.round.outline.edges.flatMap(([a, b]) => [a.v, b.v]);
  if (!vs.length) return null;
  const { v } = placeOnWall(face.round, face.workplane.origin);
  return { low: Math.min(...vs) - v, high: Math.max(...vs) - v };
}

function planOnWall(face: RoundWallFace, places: readonly FacePlace[], settings: DrillJigSettings, label: JigText | null): JigPlan | { problem: JigProblem } {
  const { round } = face;
  const R = round.radius;
  const radius = jigGuideDiameter(settings) / 2;
  if (!round.outside || radius + 1 >= R) return { problem: "tooSteep" };
  const first = places[0].u / R;
  const sameWay = places.every((place) => Math.abs(Math.sin((place.u / R - first) / 2)) < 0.005);
  const frame = { at: { u: sameWay ? places[0].u : 0, v: 0 }, turn: Math.PI };
  const plan = sameWay ? planSaddle : planSleeve;
  const { origin, xAxis, zAxis, normal } = spotWorkplane(face, frame.at);
  const back = ({ x, y, z }: { x: number; y: number; z: number }) => ({ x: -x, y: -y, z: -z });
  return askJigBody(face.body, { origin, a: back(xAxis), b: back(zAxis), y: normal }, (body) => plan(face, places, settings, label, frame, body))
    ?? plan(face, places, settings, label, frame, null);
}

/** As much of the workpiece in a jig on a round wall counts as touching it, in cubic millimetres: facets of a round wall beside true circles. */
const TOUCHES = 1;
/** Past the end of a round wall a chamfer or a rounding goes on this far at most; anything longer is no end to stop against. */
const END_ROUNDING = 6;

type WallSide = "top" | "bottom";
/** The jig on a wall for one side it stops against, or none: what it is made of, its reach along the wall, and whether the workpiece leaves it room. */
type WallLay = { side: WallSide | null; b: [number, number]; ends: Record<WallSide, number | null> };

/**
 * The ways a jig fits on a wall, by the side it stops against. `beyond` is where a stop meets the workpiece past the
 * wall's end, `solid` the jig without its holes: it may not touch the workpiece, and is drawn back from what stands beside it.
 */
function wallLays(
  face: RoundWallFace,
  bs: readonly number[],
  settings: DrillJigSettings,
  body: JigBody | null,
  beyond: (solids: JigSolids, b: [number, number]) => Manifold,
  solid: (solids: JigSolids, lay: WallLay) => Manifold,
) {
  const radius = jigGuideDiameter(settings) / 2;
  const border = radius + settings.border;
  const ends = wallEnds(face);
  // On a wall `b` runs down the axis, so its lower end is the jig's bottom side.
  const straight: Record<WallSide, number | null> = { bottom: ends ? -ends.low : null, top: ends ? -ends.high : null };
  const [low, high] = [Math.min(...bs), Math.max(...bs)];
  if (body) {
    for (const side of ["top", "bottom"] as const) {
      const at = straight[side];
      if (at === null) continue;
      const more = body.within((solids) => beyond(solids, side === "bottom" ? [at + 0.01, at + 500] : [at - 500, at - 0.01]));
      const end = !more ? at : side === "bottom" ? more.b[1] : more.b[0];
      straight[side] = Math.abs(end - at) <= END_ROUNDING ? end : null;
    }
  }
  const fit = (side: WallSide | null, from: [number, number]): WallLay | null => {
    let b = from;
    for (let tries = 0; tries < 4; tries += 1) {
      const lay: WallLay = { side, b, ends: straight };
      const met = body?.within((solids) => solid(solids, lay));
      if (!met || met.volume <= TOUCHES) return lay;
      const least = radius + GUIDE_WALL;
      if (side !== "top" && met.b[1] + 0.3 <= low - least) b = [met.b[1] + 0.3, b[1]];
      else if (side !== "bottom" && met.b[0] - 0.3 >= high + least) b = [b[0], met.b[0] - 0.3];
      else return null;
    }
    return null;
  };
  const range = (side: WallSide | null): [number, number] => [side === "top" ? straight.top! - STOP_WALL : low - border, side === "bottom" ? straight.bottom! + STOP_WALL : high + border];
  const lays = (["bottom", "top"] as const).flatMap((side) => (straight[side] !== null ? fit(side, range(side)) ?? [] : []));
  const none = fit(null, range(null));
  const near = (lay: WallLay) => Math.min(...bs.map((b) => Math.abs(b - straight[lay.side!]!)));
  const asked = settings.oneSide === "top" || settings.oneSide === "bottom" ? settings.oneSide : settings.sideUp;
  const one = lays.find((lay) => lay.side === asked) ?? (lays.length === 2 && near(lays[1]) < near(lays[0]) ? lays[1] : lays[0]) ?? null;
  const lay = settings.stop === "none" ? none ?? one : one ?? none;
  const sides: JigSide[] = lays.map((entry) => entry.side!).reverse();
  const offered: JigStop[] = [...(none ? ["none" as const] : []), ...(lays.length ? ["one" as const] : [])];
  return { lay, offered: { stops: offered, sides }, fit };
}

/** Where the wall is hollowed out of the jig: up to the workpiece's end where it stops against that, else right through. */
const boreOf = ({ side, b, ends }: WallLay): [number, number] => [side === "top" ? ends.top! : b[0] - 1, side === "bottom" ? ends.bottom! : b[1] + 1];

type WallPlanner = (face: RoundWallFace, places: readonly FacePlace[], settings: DrillJigSettings, label: JigText | null, frame: JigPlan["frame"], body: JigBody | null) => JigPlan | { problem: JigProblem };

/** Holes in a row along the wall: a block with the wall's round hollowed out of it. */
const planSaddle: WallPlanner = (face, places, settings, label, frame, body) => {
  const R = face.round.radius;
  const radius = jigGuideDiameter(settings) / 2;
  const T = settings.thickness;
  const inner = R + settings.play;
  const holes = places.map((place) => ({ a: 0, b: -place.v }));
  const bs = holes.map((hole) => hole.b);
  if (holesTooClose(holes, radius)) return { problem: "close" };
  /** Legs as far round as the wall goes there: on a rounded corner they are shorter than on a pipe. */
  const widest = Math.min(R * Math.sin((50 * Math.PI) / 180), Math.max(20, radius + settings.border));
  const tried = [1, 0.75, 0.55, 0.4].map((part) => widest * part).filter((legs, index) => index === 0 || (body !== null && legs >= radius + 2)).map((legs) => {
    const half = legs + (legs === widest ? 4 : 0);
    const drop = R - Math.sqrt(Math.max(0, R * R - legs * legs));
    const across: [number, number] = [-half, half];
    return {
      half,
      drop,
      ...wallLays(face, bs, settings, body,
        (solids, b) => solids.block(across, b, [-drop, T]),
        (solids, lay) => solids.less(solids.block(across, lay.b, [-drop, T]), solids.lying(inner, boreOf(lay), -R))),
    };
  });
  const { half, drop, lay, offered, fit } = tried.find((entry) => entry.lay) ?? tried[0];
  if (!lay) return { problem: "blocked" };
  let { b } = lay;
  const cut: Circle[] = holes.map((hole) => ({ ...hole, radius: radius + GUIDE_CHAMFER }));
  const parts: JigPart[] = [];
  const middle = middleOfSpots(holes);
  let noLabel = false;
  // No screws: beside the wall's crown they would slip off it. A saddle is held by a strap or a clamp.
  const lines = settings.marks ? { a: 0, b: middle.b } : { a: null, b: null };
  if (label) {
    let found: { a: number; b: number; turned: boolean } | null = null;
    let size: number = LABEL_SIZES[0];
    for (let tries = 0; !found && tries < 3; tries += 1) {
      for (const height of LABEL_SIZES) {
        found = roomForLabel({ kind: "rect", a: [-half, half], b }, label.wide * height, height, cut, lines, middle);
        size = height;
        if (found) break;
      }
      if (found) break;
      const more = label.wide * 4 + 4;
      const longer = ([[b[0] - more, b[1]], [b[0], b[1] + more]] as [number, number][])
        .filter((_, index) => lay.side !== (index === 0 ? "top" : "bottom"))
        .map((next) => fit(lay.side, next)).find((next) => next && next.b[1] - next.b[0] > b[1] - b[0] + more - 1e-6);
      if (!longer) break;
      b = longer.b;
    }
    if (found) parts.push({ kind: "text", hole: true, name: "label", a: found.a, b: found.b, y: [T - LABEL_DEPTH, T + HOLE_OVERSHOOT], size, turned: found.turned });
    else {
      noLabel = true;
      b = lay.b;
    }
  }
  const area: Area = { kind: "rect", a: [-half, half], b };
  parts.unshift(
    { kind: "block", hole: false, name: "plate", a: area.a, b, y: [-drop, T] },
    { kind: "lying", hole: true, name: "bore", y: -R, radius: inner, b: boreOf({ ...lay, b }) },
  );
  if (settings.marks) parts.push(...markLines(area, middle, T, ["left", "right", ...(lay.side ? [lay.side] : [])]));
  parts.push(...holes.map((hole): JigPart => ({ kind: "round", hole: true, name: "guide", ...hole, radius, y: [-(R - Math.sqrt(R * R - radius * radius)) - 1, T + HOLE_OVERSHOOT], top: GUIDE_CHAMFER + HOLE_OVERSHOOT })));
  const size = { width: round2(2 * half), depth: round2(b[1] - b[0]), height: round2(T + drop) };
  if (Math.max(size.width, size.depth) > MAX_JIG_SIZE) return { problem: "tooLarge" };
  return { form: "saddle", parts, round: R, frame, stop: lay.side ? "one" : "none", sides: lay.side ? [lay.side] : [], offered, size, stopDepth: 0, turnOver: true, ...(noLabel ? { noLabel } : {}), ...(settings.screws ? { noScrews: true } : {}) };
};

/** Holes that point different ways: a sleeve that slips over the end of the wall. */
const planSleeve: WallPlanner = (face, places, settings, label, frame, body) => {
  const R = face.round.radius;
  const radius = jigGuideDiameter(settings) / 2;
  const T = settings.thickness;
  const inner = R + settings.play;
  const turnOf = (place: FacePlace) => place.u / R;
  const chord = (p: FacePlace, q: FacePlace) => Math.hypot(2 * inner * Math.sin((turnOf(p) - turnOf(q)) / 2), p.v - q.v);
  if (places.some((p, index) => places.slice(index + 1).some((q) => chord(p, q) < 2 * radius + GUIDE_WALL - 1e-6))) return { problem: "close" };
  const outside = inner + T;
  // The stop is a ring against the end face; what sticks out of the workpiece's middle there passes through it.
  const ring = R > 6 ? R - Math.min(4, R / 3) : 0;
  const { lay, offered, fit } = wallLays(face, places.map((place) => -place.v), settings, body,
    (solids, b) => (ring ? solids.less(solids.lying(R, b, -R), solids.lying(ring, [b[0] - 1, b[1] + 1], -R)) : solids.lying(R, b, -R)),
    (solids, at) => solids.less(solids.lying(outside, at.b, -R), solids.lying(inner, boreOf(at), -R), ...(at.side && ring ? [solids.lying(ring, [at.b[0] - 1, at.b[1] + 1], -R)] : [])));
  if (!lay) return { problem: "blocked" };
  let { b: span } = lay;
  const parts: JigPart[] = [];
  let noLabel = false;
  let labelAt: { turn: number; b: number; size: number } | null = null;
  if (label) {
    // Along the axis, in the widest gap between two holes: that way the round outside is all but flat under the letters.
    const turns = places.map((place) => (((turnOf(place) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI))).sort((p, q) => p - q);
    const gaps = turns.map((value, index) => ({ from: value, wide: (index + 1 < turns.length ? turns[index + 1] : turns[0] + 2 * Math.PI) - value }));
    const gap = gaps.reduce((best, entry) => (entry.wide > best.wide + 1e-6 ? entry : best));
    for (const size of LABEL_SIZES.filter((height) => gap.wide * outside > height + 2 * (radius + GUIDE_CHAMFER) + 3)) {
      const missing = Math.max(0, label.wide * size + 4 - (span[1] - span[0]));
      const longer = missing ? fit(lay.side, lay.side === "top" ? [span[0], span[1] + missing] : [span[0] - missing, span[1]]) : lay;
      if (!longer || longer.b[1] - longer.b[0] < label.wide * size + 4 - 1e-6) continue;
      span = longer.b;
      labelAt = { turn: gap.from + gap.wide / 2, b: (span[0] + span[1]) / 2, size };
      break;
    }
    noLabel = !labelAt;
  }
  const size = { width: round2(2 * outside), depth: round2(span[1] - span[0]), height: round2(2 * outside) };
  if (Math.max(size.width, size.depth) > MAX_JIG_SIZE) return { problem: "tooLarge" };
  parts.push({ kind: "lying", hole: false, name: "plate", y: -R, radius: outside, b: span });
  parts.push({ kind: "lying", hole: true, name: "bore", y: -R, radius: inner, b: boreOf({ ...lay, b: span }) });
  if (lay.side && ring) parts.push({ kind: "lying", hole: true, name: "bore", y: -R, radius: ring, b: [span[0] - 1, span[1] + 1] });
  const guideFrom = -(R - Math.sqrt(R * R - radius * radius)) - 1;
  const top = settings.play + T;
  parts.push(...places.map((place): JigPart => ({ kind: "round", hole: true, name: "guide", a: 0, b: -place.v, radius, y: [guideFrom, top + HOLE_OVERSHOOT], top: GUIDE_CHAMFER + HOLE_OVERSHOOT, around: turnOf(place) })));
  if (labelAt) parts.push({ kind: "text", hole: true, name: "label", a: 0, b: labelAt.b, y: [top - LABEL_DEPTH, top + HOLE_OVERSHOOT], size: labelAt.size, turned: true, around: labelAt.turn });
  return {
    form: "sleeve",
    parts,
    round: R,
    frame,
    stop: lay.side ? "one" : "none",
    sides: lay.side ? [lay.side] : [],
    offered,
    size,
    stopDepth: 0,
    turnOver: false,
    ...(noLabel ? { noLabel } : {}),
    ...(settings.screws ? { noScrews: true } : {}),
  };
};
