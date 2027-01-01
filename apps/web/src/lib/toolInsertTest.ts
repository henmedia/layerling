import { GRIDFINITY_BIN_RADIUS } from "@/lib/gridfinityGeometry";
import type { TracePoint } from "@/lib/pictureTrace";
import {
  boxOfRings,
  normalizeToolInsertSettings,
  pocketContains,
  pocketRingPoints,
  type PocketBox,
  type PocketOutline,
  type PocketRing,
  type ToolInsertGrip,
  type ToolInsertPlan,
  type ToolInsertSettings,
} from "@/lib/toolInsert";
import { toolInsertLayout, type ToolInsertLabelPlace } from "@/lib/toolInsertLabels";

/*
 * The test print of a tool insert (Discussion #2427): thin pieces that print in minutes, to see whether the tools and the
 * insert itself fit before the real one is printed. The pockets come as a plate with their outlines cut right through, so
 * a tool either goes into its opening or does not; for all pockets it is as large as the insert, for some of them only as
 * large as these need. The outside edge comes as a narrow frame of the insert's width and depth, to lay in the box or
 * drawer. Both are measured by the very plan the insert is made by, so what fits here fits there.
 */

/** What is printed: the pockets, the insert's outside edge, or both. */
export type ToolInsertTestPart = "pockets" | "edge" | "both";
export const TOOL_INSERT_TEST_PARTS: readonly ToolInsertTestPart[] = ["pockets", "edge", "both"];

export type ToolInsertTest = {
  part: ToolInsertTestPart;
  /** How thick the pieces are, in mm. */
  thickness: number;
  /** The pockets to try, as their places among the outline's rings; none stands for all of them. */
  pockets: readonly number[];
  /** Whether the plate has the grip recesses, and the labels. */
  grips: boolean;
  labels: boolean;
};

export const MIN_TOOL_INSERT_TEST_THICKNESS = 0.4;
export const MAX_TOOL_INSERT_TEST_THICKNESS = 5;
export const TOOL_INSERT_TEST_DEFAULTS: ToolInsertTest = { part: "pockets", thickness: 1, pockets: [], grips: true, labels: false };
/** How wide the frame of the outside edge is, in mm: enough to lift it off the plate in one piece. */
const TEST_FRAME_WIDTH = 4;
/** A plate for some of the pockets has corners rounded no more than this, in mm, so a thin rim is not cut through there. */
const MAX_PART_PLATE_RADIUS = 1;
/** The gap between the plate and the frame, in mm. */
export const TOOL_INSERT_TEST_GAP = 8;

const hundredth = (value: number) => Math.round(value * 100) / 100;

/** A test print's settings as they are used: every value within its limits. */
export function normalizeToolInsertTest(input: Partial<ToolInsertTest> | null | undefined): ToolInsertTest {
  const thickness = typeof input?.thickness === "number" && Number.isFinite(input.thickness) ? input.thickness : TOOL_INSERT_TEST_DEFAULTS.thickness;
  return {
    part: TOOL_INSERT_TEST_PARTS.find((part) => part === input?.part) ?? TOOL_INSERT_TEST_DEFAULTS.part,
    thickness: hundredth(Math.min(MAX_TOOL_INSERT_TEST_THICKNESS, Math.max(MIN_TOOL_INSERT_TEST_THICKNESS, thickness))),
    pockets: [...new Set((input?.pockets ?? []).filter((index) => Number.isInteger(index) && index >= 0))],
    grips: input?.grips !== false,
    labels: input?.labels === true,
  };
}

/** The plate with the pockets: its size, where its middle lies in the picture, and what is cut into it. */
export type ToolInsertTestPlate = { width: number; depth: number; radius: number; centre: TracePoint; rings: PocketRing[]; grips: ToolInsertGrip[]; labels: ToolInsertLabelPlace[] };
/** The frame of the outside edge: the insert's size, and how wide the frame is. */
export type ToolInsertTestFrame = { width: number; depth: number; radius: number; rail: number };
export type ToolInsertTestPlan = {
  plate: ToolInsertTestPlate | null;
  frame: ToolInsertTestFrame | null;
  /** The plan of the insert itself: its problem is the test print's too. */
  insert: ToolInsertPlan;
  /** The insert has labels, which need room as well. */
  labelled: boolean;
};

/** Whether a grip recess reaches into a pocket. */
function gripMeetsRing(grip: TracePoint, radius: number, ring: PocketRing) {
  if (pocketContains(ring, grip)) return true;
  const points = pocketRingPoints(ring);
  return points.some((a, index) => {
    const b = points[(index + 1) % points.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = dx * dx + dy * dy;
    const share = length > 0 ? Math.min(1, Math.max(0, ((grip.x - a.x) * dx + (grip.y - a.y) * dy) / length)) : 0;
    return Math.hypot(grip.x - a.x - share * dx, grip.y - a.y - share * dy) < radius;
  });
}

const around = (spot: TracePoint, halfWidth: number, halfDepth: number): PocketBox => ({ minX: spot.x - halfWidth, minY: spot.y - halfDepth, maxX: spot.x + halfWidth, maxY: spot.y + halfDepth });

/**
 * The pieces of a test print. A plate for some of the pockets is their box, with the grip recesses that reach into them
 * and their labels, and the insert's rim round it, but never more than the insert itself has there.
 */
export function toolInsertTestPlan(outline: PocketOutline, input: ToolInsertSettings, wanted: Partial<ToolInsertTest>): ToolInsertTestPlan {
  const settings = normalizeToolInsertSettings(input);
  const test = normalizeToolInsertTest(wanted);
  const { labels, plan } = toolInsertLayout(outline, settings);
  const radius = plan.cells ? GRIDFINITY_BIN_RADIUS : Math.min(settings.cornerRadius, plan.width / 2, plan.depth / 2);
  const gripRadius = settings.gripDiameter / 2;
  const chosen = new Set(test.pockets.filter((index) => index < outline.rings.length));
  const all = !chosen.size || chosen.size === outline.rings.length;
  const whole = around(plan.centre, plan.width / 2, plan.depth / 2);
  let plate: ToolInsertTestPlate | null = null;
  if (test.part !== "edge") {
    const rings = all ? outline.rings : outline.rings.filter((_, index) => chosen.has(index));
    const grips = test.grips ? settings.grips.filter((grip) => (all
      ? Math.abs(grip.x - plan.centre.x) < plan.width / 2 + gripRadius && Math.abs(grip.y - plan.centre.y) < plan.depth / 2 + gripRadius
      : rings.some((ring) => gripMeetsRing(grip, gripRadius, ring)))) : [];
    const cut = test.labels ? labels.filter((place) => all || chosen.has(place.pocket)) : [];
    const common = { rings, grips, labels: cut };
    const needed = boxOfRings(rings);
    if (all || !needed) {
      plate = { ...common, width: plan.width, depth: plan.depth, radius, centre: plan.centre };
    } else {
      const boxes = [needed, ...grips.map((grip) => around(grip, gripRadius, gripRadius)), ...cut.map((place) => around(place, place.width / 2, place.depth / 2))];
      const minX = Math.max(whole.minX, Math.min(...boxes.map((box) => box.minX)) - settings.rim);
      const minY = Math.max(whole.minY, Math.min(...boxes.map((box) => box.minY)) - settings.rim);
      const maxX = Math.min(whole.maxX, Math.max(...boxes.map((box) => box.maxX)) + settings.rim);
      const maxY = Math.min(whole.maxY, Math.max(...boxes.map((box) => box.maxY)) + settings.rim);
      plate = { ...common, width: hundredth(maxX - minX), depth: hundredth(maxY - minY), radius: Math.min(radius, MAX_PART_PLATE_RADIUS), centre: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 } };
    }
  }
  const frame = test.part === "pockets" ? null : { width: plan.width, depth: plan.depth, radius, rail: Math.min(TEST_FRAME_WIDTH, plan.width / 4, plan.depth / 4) };
  return { plate, frame, insert: plan, labelled: labels.length > 0 };
}

/**
 * The MCP tool's `testPrint`: true for the defaults, or its settings, the pockets by their numbers as `order` has them.
 * What is out of range is refused with a sentence, not set right in silence.
 */
export function mcpToolInsertTest(input: unknown, order: readonly number[]): ToolInsertTest {
  if (input === true) return TOOL_INSERT_TEST_DEFAULTS;
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("testPrint must be true or an object with part, thickness, pockets, grips and labels");
  // A field sent as null counts as left out, as the tool's own do.
  const { part, thickness, pockets, grips, labels } = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== null)) as Record<string, unknown>;
  if (part !== undefined && !(TOOL_INSERT_TEST_PARTS as readonly unknown[]).includes(part)) throw new Error("testPrint.part must be pockets, edge or both");
  if (thickness !== undefined && !(typeof thickness === "number" && thickness >= MIN_TOOL_INSERT_TEST_THICKNESS && thickness <= MAX_TOOL_INSERT_TEST_THICKNESS)) {
    throw new Error(`testPrint.thickness must be ${MIN_TOOL_INSERT_TEST_THICKNESS} to ${MAX_TOOL_INSERT_TEST_THICKNESS}`);
  }
  if (pockets !== undefined && !(Array.isArray(pockets) && pockets.length > 0 && pockets.every((number) => Number.isInteger(number) && number >= 1 && number <= order.length))) {
    throw new Error(`testPrint.pockets must be a list of pocket numbers, 1 to ${order.length}; leave it out for all of them`);
  }
  for (const [key, value] of [["grips", grips], ["labels", labels]] as const) if (value !== undefined && typeof value !== "boolean") throw new Error(`testPrint.${key} must be true or false`);
  return normalizeToolInsertTest({
    part: part as ToolInsertTestPart | undefined,
    thickness: thickness as number | undefined,
    pockets: ((pockets ?? []) as number[]).map((number) => order[number - 1]),
    grips: grips as boolean | undefined,
    labels: labels as boolean | undefined,
  });
}
