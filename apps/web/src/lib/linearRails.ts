import { crossOutline, roundOutline, type LinearSection, type SectionPoint } from "@/lib/linearRailMesh";
import type { LinearCarriageSettings, LinearCarriageType, LinearRailSettings, LinearRailSize } from "@/types/layerling";

export type { LinearCarriageSettings, LinearCarriageType, LinearRailSettings, LinearRailSize };

/**
 * Miniature linear rails and their carriages, true to size, to build machine parts around. Every measure is in mm, in
 * the rail's frame: x along the rail from its middle, y up from the face the rail is screwed down with, z across it.
 *
 * The measures are those of the table every maker of the MGN type prints (HIWIN's: H, H1, W, B, C, L1, L, L max, WR, HR, D,
 * h, d, P). What the table leaves out - the outlines across the rail (`rail`, `block`, `cap`), how the ends divide into
 * cap and seal, the screw heads - is measured off the MGN9H and MGN12H in the Voron Trident's published CAD assembly.
 */
/** An outline across the rail, upwards: height and half width. Twice the same height is a step. */
type Outline = [y: number, half: number][];
export type LinearRailSpec = {
  size: LinearRailSize;
  /** The rail's section: WR and HR. */
  width: number;
  height: number;
  /** A screw's way through the rail: Ø d, its head's Ø D sunk by h. */
  hole: number;
  head: number;
  headDepth: number;
  /** From one hole to the next: P. */
  pitch: number;
  /** The carriage: its top above the rail's mounting face (H), the gap under it (H1), its width (W). */
  top: number;
  under: number;
  carriageWidth: number;
  /** Its four threaded holes: the thread, and how far apart across the rail (B); along it (C) goes with the type. */
  thread: number;
  /** What an M3 thread is tapped into, so a screw bites in a printed carriage too, and how deep it goes. */
  threadCore: number;
  threadDepth: number;
  threadAcross: number;
  screwHole: number;
  /** From the top down to the middle of the oil hole: H2; its Ø Gn. */
  oilHoleDown: number;
  oilHole: number;
  /** The end caps' screw heads: their Ø, and where they are. */
  capScrew: number;
  /** The slot in such a head: from tip to tip, and how wide. */
  capSlot: { span: number; width: number };
  capScrewAt: { y: number; z: number };
  /** How long the plastic cap and the seal in front of it are, at each end. */
  capLength: number;
  sealLength: number;
  /** The rail's outline with its ball grooves, those of the steel block and of its end caps. */
  rail: Outline;
  block: Outline;
  cap: Outline;
  /** The fine line along the long block's reference side, where that side has one. */
  line?: Outline;
  /** The step in the block's top between the two strips parts are screwed onto: its floor and its walls. */
  step: Outline;
  /** The wedge that slides in the ball groove: the groove's middle, how far it reaches in, half its height at the tip. */
  wedge: { y: number; depth: number; tip: number };
  /** The length in the table, the greatest one with screw heads, that of the steel block, the threaded holes' distance: L, L max, L1, C. */
  types: Record<LinearCarriageType, { length: number; longest: number; block: number; threadAlong: number }>;
};

export const LINEAR_RAILS: Record<LinearRailSize, LinearRailSpec> = {
  mgn9: {
    size: "mgn9", width: 9, height: 6.5, hole: 3.5, head: 6, headDepth: 3.5, pitch: 20,
    top: 10, under: 2, carriageWidth: 20, thread: 3, threadCore: 2.5, threadDepth: 3, threadAcross: 15, screwHole: 3.4, oilHoleDown: 1.8, oilHole: 1.4,
    capScrew: 2.6, capSlot: { span: 1.3, width: 0.3 }, capScrewAt: { y: 7.92, z: 5.74 }, capLength: 4.1, sealLength: 0.9,
    rail: [
      [0, 4.3], [0.2, 4.5], [3.705, 4.5], [3.8, 4.164], [4.05, 3.84], [4.45, 3.632], [4.45, 3.15],
      [4.95, 3.15], [4.95, 3.632], [5.35, 3.84], [5.6, 4.164], [5.695, 4.5], [6.3, 4.5], [6.5, 4.3],
    ],
    block: [[2, 9.7], [2.3, 10], [9.7, 10], [10, 9.7]],
    cap: [[2, 9.6], [2.4, 10], [8.7, 10], [9.7, 9]],
    step: [[9.7, 4.5], [10, 4.8]],
    wedge: { y: 4.7, depth: 0.6, tip: 0.1 },
    types: { c: { length: 28.9, longest: 29.9, block: 18.9, threadAlong: 10 }, h: { length: 39.9, longest: 40.9, block: 29.9, threadAlong: 16 } },
  },
  mgn12: {
    size: "mgn12", width: 12, height: 8, hole: 3.5, head: 6, headDepth: 4.5, pitch: 25,
    top: 13, under: 3, carriageWidth: 27, thread: 3, threadCore: 2.5, threadDepth: 3.5, threadAcross: 20, screwHole: 3.4, oilHoleDown: 2.5, oilHole: 2,
    capScrew: 4, capSlot: { span: 1.9, width: 0.36 }, capScrewAt: { y: 10, z: 6.9 }, capLength: 5, sealLength: 1.5,
    rail: [
      [0, 5.5], [0.5, 6], [4.142, 6], [4.373, 5.845], [4.6, 5.502], [4.873, 5.267], [5.01, 5.074], [5.01, 4.728], [5.274, 4.5],
      [5.726, 4.5], [5.99, 4.728], [5.99, 5.095], [6.123, 5.285], [6.37, 5.504], [6.594, 5.845], [6.825, 6], [7.5, 6], [8, 5.5],
    ],
    block: [[3, 12.9], [3.6, 13.5], [12.4, 13.5], [13, 12.9]],
    cap: [[3, 12.6], [3.6, 13.2], [11.4, 13.2], [12.6, 12]],
    line: [[7, 13.5], [7.25, 13.3], [7.55, 13.3], [7.8, 13.5]],
    step: [[12.6, 6], [13, 6.4]],
    wedge: { y: 5.48, depth: 0.8, tip: 0.15 },
    types: { c: { length: 34.7, longest: 35.1, block: 21.7, threadAlong: 15 }, h: { length: 45.4, longest: 45.8, block: 32.4, threadAlong: 20 } },
  },
};

export const LINEAR_RAIL_ORDER: LinearRailSize[] = ["mgn9", "mgn12"];
export const LINEAR_CARRIAGE_TYPES: LinearCarriageType[] = ["c", "h"];
export const DEFAULT_LINEAR_RAIL: LinearRailSettings = { size: "mgn12", length: 200, clearance: 0 };
export const DEFAULT_LINEAR_CARRIAGE: LinearCarriageSettings = { size: "mgn12", type: "h", clearance: 0 };

export const LINEAR_RAIL_LABELS: Record<LinearRailSize, string> = { mgn9: "MGN9", mgn12: "MGN12" };
/** The names the two are stored under; the panel and the object list show them in the language. */
export const linearRailName = (size: LinearRailSize) => `${LINEAR_RAIL_LABELS[size]} rail`;
export const linearCarriageLabel = (size: LinearRailSize, type: LinearCarriageType) => `${LINEAR_RAIL_LABELS[size]}${type.toUpperCase()}`;
export const linearCarriageName = (size: LinearRailSize, type: LinearCarriageType) => `${linearCarriageLabel(size, type)} carriage`;

export const MIN_LINEAR_RAIL_LENGTH = 50;
/** The slider's end; a longer rail is typed. */
export const SLIDER_LINEAR_RAIL_LENGTH = 550;
export const MAX_LINEAR_RAIL_LENGTH = 1500;
export const LINEAR_RAIL_LENGTH_STEP = 10;
export const MAX_LINEAR_CLEARANCE = 2;
export const MAX_LINEAR_REACH = 50;
/** The gap between a carriage and the rail it slides on, for printing both. At the greatest the wedges still hold it. */
export const LINEAR_SLOT_GAP = 0.2;
export const MIN_LINEAR_SLOT_GAP = 0.05;
export const MAX_LINEAR_SLOT_GAP = 0.5;
/** The nearest a rail's outermost hole comes to its end when nobody says where it is: the least the makers allow. */
const LEAST_END = 5;
/** With the first hole measured by hand, the last one may come as near as its screw's head lets it. */
const LEAST_WALL = 0.5;

const round3 = (value: number) => Math.round(value * 1000) / 1000;
const within = (value: unknown, min: number, max: number, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? round3(Math.min(max, Math.max(min, value))) : fallback);

/** From where to where the first hole may be moved: its head stays inside the rail, and one pitch on is the next hole. */
export function linearFirstHoleRange(size: LinearRailSize): { min: number; max: number } {
  const spec = LINEAR_RAILS[size];
  return { min: spec.head / 2 + LEAST_WALL, max: spec.pitch };
}

/** The screw holes along a rail, counted from its end: evenly, the same rest at both ends unless the first is told. */
export function linearRailHoles({ size, length, firstHole }: Pick<LinearRailSettings, "size" | "length" | "firstHole">): number[] {
  const spec = LINEAR_RAILS[size];
  const free = 1e-6;
  if (firstHole !== undefined) {
    const last = length - linearFirstHoleRange(size).min;
    const count = Math.max(1, Math.floor((last - firstHole) / spec.pitch + free) + 1);
    return Array.from({ length: count }, (_, index) => round3(firstHole + index * spec.pitch));
  }
  const gaps = Math.max(0, Math.floor((length - 2 * LEAST_END) / spec.pitch + free));
  const end = (length - gaps * spec.pitch) / 2;
  return Array.from({ length: gaps + 1 }, (_, index) => round3(end + index * spec.pitch));
}

/** A rail's settings made safe: a known size, everything in range; what is 0 or as it is anyway is left out. */
export function normalizeLinearRailSettings(input: unknown): LinearRailSettings | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Partial<Record<keyof LinearRailSettings, unknown>>;
  if (!LINEAR_RAIL_ORDER.includes(raw.size as LinearRailSize)) return null;
  const size = raw.size as LinearRailSize;
  const settings: LinearRailSettings = {
    size,
    length: within(raw.length, MIN_LINEAR_RAIL_LENGTH, MAX_LINEAR_RAIL_LENGTH, DEFAULT_LINEAR_RAIL.length),
    clearance: within(raw.clearance, 0, MAX_LINEAR_CLEARANCE, 0),
  };
  if (raw.firstHole !== undefined && raw.firstHole !== null) {
    const range = linearFirstHoleRange(size);
    const first = within(raw.firstHole, range.min, range.max, Number.NaN);
    if (Number.isFinite(first)) settings.firstHole = first;
  }
  const reach = within(raw.holeReach, 0, MAX_LINEAR_REACH, 0);
  if (reach > 0) settings.holeReach = reach;
  if (raw.cut === true) settings.cut = true;
  return settings;
}

/** A carriage's settings made safe, the rail it sits on included. */
export function normalizeLinearCarriageSettings(input: unknown): LinearCarriageSettings | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Partial<Record<keyof LinearCarriageSettings, unknown>>;
  if (!LINEAR_RAIL_ORDER.includes(raw.size as LinearRailSize) || !LINEAR_CARRIAGE_TYPES.includes(raw.type as LinearCarriageType)) return null;
  const settings: LinearCarriageSettings = {
    size: raw.size as LinearRailSize,
    type: raw.type as LinearCarriageType,
    clearance: within(raw.clearance, 0, MAX_LINEAR_CLEARANCE, 0),
  };
  const reach = within(raw.holeReach, 0, MAX_LINEAR_REACH, 0);
  if (reach > 0) settings.holeReach = reach;
  const gap = within(raw.slotGap, MIN_LINEAR_SLOT_GAP, MAX_LINEAR_SLOT_GAP, LINEAR_SLOT_GAP);
  if (gap !== LINEAR_SLOT_GAP) settings.slotGap = gap;
  if (raw.cut === true) settings.cut = true;
  const rail = raw.rail as Partial<Record<"of" | "at", unknown>> | null | undefined;
  if (rail && typeof rail === "object" && typeof rail.of === "string" && rail.of) {
    settings.rail = { of: rail.of, at: within(rail.at, 0, MAX_LINEAR_RAIL_LENGTH, 0) };
  }
  return settings;
}

/** The narrowest a wedge's tip gets, half its height: a sharp edge does not print. */
const LEAST_TIP = 0.05;
/** How thick the plate is that shows the floor between the two mounting strips in a colour of its own. */
const FLOOR_PLATE = 0.2;
/** How far a screw's hole reaches into the room for its head. Outwards holes end flush: a group's size counts them too. */
const INTO_HEAD = 0.5;
/** Between bodies that only touch. */
const APART = 0.01;
/** What is left of a cap screw's head under its slot. */
const UNDER_SLOT = 0.05;
export type LinearSolidRole = "rail" | "block" | "web" | "cap" | "seal" | "screw" | "reach";

/**
 * One body, in the frame above. A box fills its bounds; a cylinder stands in them along `axis`. A wedge is half its box, cut from edge to edge along the rail: the half with the corner
 * its `corner` names, towards +z or -z and up or down.
 */
export type LinearSolid = {
  name: string;
  role: LinearSolidRole;
  form: "box" | "cylinder" | "wedge";
  /** What it is a layer of, together with all others that say the same. Without it, it is a body by itself. */
  body?: string;
  /** Taken out of that body, not added to it. */
  cut?: true;
  /** On one layer of a body with holes: its whole surface, holes and all. */
  section?: LinearSection;
  x0: number; x1: number; y0: number; y1: number; z0: number; z1: number;
  axis?: "x" | "y";
  corner?: { z: 1 | -1; y: 1 | -1 };
};

type Bounds = [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];
const box = (name: string, role: LinearSolidRole, [x0, x1, y0, y1, z0, z1]: Bounds): LinearSolid => ({ name, role, form: "box", x0, x1, y0, y1, z0, z1 });
const wedge = (name: string, role: LinearSolidRole, bounds: Bounds, z: 1 | -1, y: 1 | -1): LinearSolid => ({ ...box(name, role, bounds), form: "wedge", corner: { z, y } });
const upright = (name: string, role: LinearSolidRole, x: number, z: number, diameter: number, y0: number, y1: number): LinearSolid => ({
  ...box(name, role, [x - diameter / 2, x + diameter / 2, y0, y1, z - diameter / 2, z + diameter / 2]), form: "cylinder", axis: "y",
});

const holeIn = (body: string, solid: LinearSolid): LinearSolid => ({ ...solid, body, cut: true });

/** An outline's half width at `y`, from the piece above it (`side` 1) or below it (-1) where it has a step there. */
function halfAt(outline: Outline, y: number, side: 1 | -1): number {
  for (let index = 1; index < outline.length; index += 1) {
    const [y0, half0] = outline[index - 1];
    const [y1, half1] = outline[index];
    if (y1 > y0 && (side > 0 ? y >= y0 - 1e-9 && y < y1 - 1e-9 : y > y0 + 1e-9 && y <= y1 + 1e-9)) return half0 + ((half1 - half0) * (y - y0)) / (y1 - y0);
  }
  return y < outline[0][0] ? outline[0][1] : outline[outline.length - 1][1];
}

/** One side of an outline between two heights, upwards. */
const sideOf = (outline: Outline, bottom: number, top: number): SectionPoint[] => [
  [halfAt(outline, bottom, 1), bottom],
  ...outline.filter(([y]) => y > bottom + 1e-9 && y < top - 1e-9).map(([y, half]): SectionPoint => [half, y]),
  [halfAt(outline, top, -1), top],
];
const mirrored = (points: SectionPoint[]) => points.map(([z, y]): SectionPoint => [-z, y]);

/** The whole outline across the rail: `inner` is the slot from below up to `roof`, `step` the one from above. */
function loopOf([bottom, top]: [number, number], outer: Outline, { back = outer, inner, step }: { back?: Outline; inner?: Outline; step?: SectionPoint[] } = {}): SectionPoint[] {
  const slot = inner ? sideOf(inner, inner[0][0], inner[inner.length - 1][0]) : [];
  return [
    ...sideOf(outer, bottom, top),
    ...(step ? [...step, ...mirrored(step).reverse()] : []),
    ...mirrored(sideOf(back, bottom, top)).reverse(),
    ...mirrored(slot), ...[...slot].reverse(),
  ];
}

/**
 * A body with this outline from x0 to x1, in layers: each a box with a wedge at every slanting side. With `inner` it is
 * open between those half widths, in two legs; without it goes from one side to the other. `outerBack` is the outline on
 * the side of -z where it is another.
 */
function layers(name: string, role: LinearSolidRole, [x0, x1]: [number, number], [bottom, top]: [number, number], outer: Outline, inner?: Outline, outerBack = outer): LinearSolid[] {
  const body = `${name}:${x0}`;
  const heights = [...new Set([bottom, top, ...[...outer, ...outerBack, ...(inner ?? [])].map(([y]) => y).filter((y) => y > bottom + 1e-9 && y < top - 1e-9)])].sort((a, b) => a - b);
  return heights.slice(1).flatMap((y1, index) => {
    const y0 = heights[index];
    const [in0, in1] = inner ? [halfAt(inner, y0, 1), halfAt(inner, y1, -1)] : [0, 0];
    const [near, far] = [Math.min(in0, in1), Math.max(in0, in1)];
    const sides = ([1, -1] as const).map((side) => {
      const outline = side > 0 ? outer : outerBack;
      const [out0, out1] = [halfAt(outline, y0, 1), halfAt(outline, y1, -1)];
      const bounds = (from: number, to: number): Bounds => [x0, x1, y0, y1, side > 0 ? from : -to, side > 0 ? to : -from];
      return { side, out0, out1, low: Math.min(out0, out1), high: Math.max(out0, out1), bounds };
    });
    const parts = [
      ...(inner ? sides.map(({ low, bounds }) => box(name, role, bounds(far, low))) : [box(name, role, [x0, x1, y0, y1, -sides[1].low, sides[0].low])]),
      ...sides.flatMap(({ side, out0, out1, low, high, bounds }) => (high - low > 1e-6 ? [wedge(name, role, bounds(low, high), side === 1 ? -1 : 1, out0 > out1 ? -1 : 1)] : [])),
      ...sides.flatMap(({ side, bounds }) => (far - near > 1e-6 ? [wedge(name, role, bounds(near, far), side, in0 < in1 ? -1 : 1)] : [])),
    ];
    return parts.map((part) => ({ ...part, body }));
  });
}

/**
 * A rail. As a body it is true to size, with its screw holes and the room for their heads. To cut with (`cut`) it is the room it
 * needs: its box without the grooves, larger by the clearance at the sides, the ends and the top; the face it is screwed
 * down with stays. Its screw holes reach on behind that face, through the wall it is screwed to.
 */
export function linearRailSolids(input: LinearRailSettings): LinearSolid[] {
  const settings = normalizeLinearRailSettings(input) ?? DEFAULT_LINEAR_RAIL;
  const spec = LINEAR_RAILS[settings.size];
  const half = settings.length / 2;
  const w = spec.width / 2;
  const holes = linearRailHoles(settings).map((at) => at - half);
  const reach = settings.holeReach ?? 0;
  // On a solid rail these start a hair below it: on the very rim of its holes the two bodies would share that edge.
  const behind = reach > 0 ? holes.map((x, index) => upright(`Screw hole ${index + 1}`, "reach", x, 0, spec.hole, -reach, settings.cut ? 0 : -APART)) : [];
  if (settings.cut) {
    const c = settings.clearance;
    return [box("Rail", "rail", [-half - c, half + c, 0, spec.height + c, -w - c, w + c]), ...behind];
  }
  const ledge = spec.height - spec.headDepth;
  const body = layers("Rail", "rail", [-half, half], [0, spec.height], spec.rail);
  return [
    { ...body[0], section: {
      x0: -half, x1: half, outline: loopOf([0, spec.height], spec.rail),
      upright: holes.map((x) => ({ x, z: 0, steps: [{ diameter: spec.head, from: spec.height, to: ledge }, { diameter: spec.hole, from: ledge, to: 0 }] })),
    } },
    ...body.slice(1),
    ...holes.flatMap((x, index) => [
      holeIn(body[0].body!, upright(`Screw head ${index + 1}`, "rail", x, 0, spec.head, ledge, spec.height)),
      holeIn(body[0].body!, upright(`Screw hole ${index + 1}`, "rail", x, 0, spec.hole, 0, ledge + INTO_HEAD)),
    ]),
    ...behind,
  ];
}

/**
 * A carriage, its middle over x = 0, at the height it has on its rail. As a body it is open below for the rail, with a
 * wedge all along each side that sits in the rail's ball groove: it is slid on from the end and cannot be lifted off. To
 * cut with (`cut`) it is the room it needs, screw heads and all: one box over the rail as well, larger by the clearance at the sides, the ends and
 * below; the face parts are screwed onto stays. Its four holes reach up through the part on it.
 */
export function linearCarriageSolids(input: LinearCarriageSettings): LinearSolid[] {
  const settings = normalizeLinearCarriageSettings(input) ?? DEFAULT_LINEAR_CARRIAGE;
  const spec = LINEAR_RAILS[settings.size];
  const type = spec.types[settings.type];
  const end = type.length / 2;
  const longest = type.longest / 2;
  const w = spec.carriageWidth / 2;
  const reach = settings.holeReach ?? 0;
  const at = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => [(x * type.threadAlong) / 2, (z * spec.threadAcross) / 2]);
  if (settings.cut) {
    const c = settings.clearance;
    return [
      box("Carriage", "block", [-longest - c, longest + c, spec.under - c, spec.top, -w - c, w + c]),
      ...(reach > 0 ? at.map(([x, z], index) => upright(`Screw hole ${index + 1}`, "reach", x, z, spec.screwHole, spec.top, spec.top + reach)) : []),
    ];
  }
  const block = type.block / 2;
  const gap = settings.slotGap ?? LINEAR_SLOT_GAP;
  const slot = spec.width / 2 + gap;
  const roof = spec.height + gap;
  const { y: middle } = spec.wedge;
  // The wedge is drawn for the usual gap; another one moves its three faces by the difference. Its sides slant by 45
  // degrees, so both parts print without supports: `edge` is where they would meet.
  const wider = gap - LINEAR_SLOT_GAP;
  const edge = spec.width / 2 - spec.wedge.depth - spec.wedge.tip + Math.SQRT2 * wider;
  const tip = Math.max(LEAST_TIP, spec.wedge.tip - (Math.SQRT2 - 1) * wider);
  const reachIn = edge + tip;
  const foot = slot - edge;
  const inner: Outline = [[spec.under, slot], [middle - foot, slot], [middle - tip, reachIn], [middle + tip, reachIn], [middle + foot, slot], [roof, slot]];
  const [floor, wall] = spec.step[0];
  // The long block has its reference side marked by a line.
  const marked = settings.type === "h" && spec.line ? [spec.block[0], spec.block[1], ...spec.line, ...spec.block.slice(2)] : spec.block;
  const blockLayers = [
    ...layers("Block", "block", [-block, block], [spec.under, roof], marked, inner, spec.block),
    ...layers("Block", "block", [-block, block], [roof, floor - FLOOR_PLATE], spec.block),
    ...layers("Block", "block", [-block, block], [floor - FLOOR_PLATE, floor], spec.block, [[0, wall], [spec.top, wall]]),
    ...layers("Block", "block", [-block, block], [floor, spec.top], spec.block, spec.step),
  ];
  const solids: LinearSolid[] = [
    { ...blockLayers[0], section: {
      x0: -block, x1: block,
      outline: loopOf([spec.under, spec.top], marked, { back: spec.block, inner, step: [[spec.step[1][1], spec.top], [wall, floor], [wall, floor - FLOOR_PLATE]] }),
      upright: at.map(([x, z]) => ({ x, z, steps: [{ diameter: spec.threadCore, from: spec.top, to: spec.top - spec.threadDepth }] })),
    } },
    ...blockLayers.slice(1),
    ...at.map(([x, z], index) => holeIn(blockLayers[0].body!, upright(`Threaded hole ${index + 1}`, "block", x, z, spec.threadCore, spec.top - spec.threadDepth, spec.top))),
    box("Block middle", "web", [-block, block, floor - FLOOR_PLATE, floor, -wall, wall]),
    ...(reach > 0 ? at.map(([x, z], index) => upright(`Screw hole ${index + 1}`, "reach", x, z, spec.screwHole, spec.top, spec.top + reach)) : []),
  ];
  const capTop = spec.cap[spec.cap.length - 1][0];
  const seal = end - spec.sealLength;
  const oilAt = spec.top - spec.oilHoleDown;
  for (const x of [1, -1] as const) {
    const from = (near: number, far: number): [number, number] => (x > 0 ? [near, far] : [-far, -near]);
    const along = (name: string, role: LinearSolidRole, y: number, z: number, diameter: number, near: number, far: number): LinearSolid => ({
      ...box(name, role, [...from(near, far), y - diameter / 2, y + diameter / 2, z - diameter / 2, z + diameter / 2]), form: "cylinder", axis: "x",
    });
    for (const [name, role, near, far] of [["End cap", "cap", block, seal], ["End seal", "seal", seal, end]] as const) {
      const ends = [...layers(name, role, from(near, far), [spec.under, roof], spec.cap, inner), ...layers(name, role, from(near, far), [roof, capTop], spec.cap)];
      const [x0, x1] = from(near, far);
      const section: LinearSection = { x0, x1, outline: loopOf([spec.under, capTop], spec.cap, { inner }), ends: [{ side: x, outline: roundOutline(0, oilAt, spec.oilHole) }] };
      solids.push({ ...ends[0], section }, ...ends.slice(1), holeIn(ends[0].body!, along("Oil hole", role, oilAt, 0, spec.oilHole, near, far)));
    }
    // The screw heads stand out: with them a carriage is as long as the table's greatest length.
    for (const side of [1, -1]) {
      const { y, z } = { y: spec.capScrewAt.y, z: side * spec.capScrewAt.z };
      const { span, width } = spec.capSlot;
      const depth = longest - end - UNDER_SLOT;
      const body = `Cap screw:${x}:${side}`;
      const [x0, x1] = from(end, longest);
      solids.push({
        ...along("Cap screw", "screw", y, z, spec.capScrew, end, longest), body,
        section: { x0, x1, outline: roundOutline(z, y, spec.capScrew), ends: [{ side: x, outline: crossOutline(z, y, span, width), depth }] },
      });
      for (const [dy, dz] of [[width, span], [span, width]]) {
        solids.push(holeIn(body, box("Cap screw", "screw", [...from(longest - depth, longest), y - dy / 2, y + dy / 2, z - dz / 2, z + dz / 2])));
      }
    }
  }
  return solids;
}

/** The box round every body, in the frame. */
export function linearSolidsExtent(all: readonly LinearSolid[]) {
  const solids = all.filter((solid) => !solid.cut);
  return {
    x0: Math.min(...solids.map((solid) => solid.x0)), x1: Math.max(...solids.map((solid) => solid.x1)),
    y0: Math.min(...solids.map((solid) => solid.y0)), y1: Math.max(...solids.map((solid) => solid.y1)),
    z0: Math.min(...solids.map((solid) => solid.z0)), z1: Math.max(...solids.map((solid) => solid.z1)),
  };
}
