import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_DRILL_JIG, drillSizes, DRILL_USES, planDrillJig } from "@/lib/drillJig";
import { MCP_JIG_PROBLEMS, mcpDrillJigReport, mcpJigNotAsked, readMcpDrillJig } from "@/lib/drillJigMcp";
import { readHolePatternFace } from "@/lib/holePatternShapes";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_SPOT_PATTERN, SPOT_PATTERN_LIMITS } from "@/lib/spotPattern";
import { mcpSpotsRefusal, mcpSpotsReport, readMcpSpots } from "@/lib/spotPatternMcp";
import { spotNumbers, spotPatternState } from "@/lib/spotReport";
import { THREAD_INSERT_SIZES } from "@/lib/threadInsert";
// @ts-expect-error the MCP server is a plain .mjs module
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

/*
 * Several spots at once and the drilling jig over the AI bridge (Discussion #3241): what a command may say, what is
 * refused with the reason instead of being bent, and what comes back for every spot.
 */
const m3 = THREAD_INSERT_SIZES.find((size) => size.name === "M3")!;
beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});
function topOf(width: number, depth: number, height = 20, x = 0, z = 0) {
  const geometry = new THREE.BoxGeometry(width, height, depth).toNonIndexed();
  geometry.translate(0, height / 2, 0);
  const read = readHolePatternFace(Float64Array.from(geometry.getAttribute("position").array as Float32Array), { x, y: height, z }, { x: 0, y: 1, z: 0 });
  if (!read.ok) throw new Error(read.reason);
  return read.face;
}
const pattern = (value: unknown) => readMcpSpots(value, "thread_insert")?.pattern;

describe("spots of thread_insert, magnet_pocket and drilling_jig", () => {
  it("reads each arrangement in its own words into the window's settings", () => {
    expect([readMcpSpots(undefined, "x"), readMcpSpots(null, "x")]).toEqual([null, null]);
    expect(pattern({})).toEqual(DEFAULT_SPOT_PATTERN);
    expect(pattern({ arrangement: "row", count: 5, spacing: 12, angle: 30, from: "start" })).toMatchObject({ arrangement: "row", rowCount: 5, rowBy: "spacing", rowSpacing: 12, rowAngle: 30, rowFrom: "start" });
    expect(pattern({ arrangement: "row", margin: 7 })).toMatchObject({ rowBy: "edges", rowMargin: 7, rowAngle: null });
    expect(pattern({ arrangement: "circle", count: 6, diameter: 40, start: -90, span: 180, center: "face" })).toMatchObject({ circleCount: 6, circleDiameter: 40, circleStart: -90, circleSpan: 180, circleCenter: "face" });
    expect(pattern({ arrangement: "circle" })).toMatchObject({ circleDiameter: null, circleCenter: null });
    expect(pattern({ arrangement: "edge", spacing: 25, distance: 6, corners: false, start: 10 })).toMatchObject({ edgeBy: "spacing", edgeSpacing: 25, edgeDistance: 6, edgeCorners: false, edgeStart: 10 });
    expect(readMcpSpots({ faces: ["left"], measureFrom: "topRight", leaveOut: true }, "x")).toMatchObject({ corner: "topRight", faces: ["left"], pattern: { side: "faces", leaveOut: true } });
    // Null is the same as not given.
    expect(pattern({ arrangement: "row", count: null, spacing: null })).toMatchObject({ rowCount: 3, rowBy: "edges" });
  });

  it("refuses what is out of range or does not belong to the arrangement", () => {
    const refusals: [unknown, RegExp][] = [
      ["row", /must be an object/],
      [[], /must be an object/],
      [{ arrangement: "spiral" }, /one of single, corners, row, circle, edge/],
      [{ arrangement: "row", count: 1 }, /whole number from 2 to 50/],
      [{ arrangement: "row", count: 2.5 }, /whole number/],
      [{ arrangement: "row", count: "3" }, /whole number/],
      [{ arrangement: "row", diameter: 40 }, /spots.diameter does not go with arrangement row/],
      [{ count: 3 }, /does not go with arrangement single/],
      [{ arrangement: "row", margin: 5, spacing: 5 }, /not both/],
      [{ arrangement: "row", from: "start" }, /goes with spacing/],
      [{ arrangement: "edge", count: 5, spacing: 5 }, /not both/],
      [{ arrangement: "circle", span: 0 }, /from 1 to 360/],
      [{ side: "faces" }, /needs faces/],
      [{ side: "opposite", faces: ["left"] }, /goes with side faces only/],
      [{ faces: "left" }, /must be a list/],
      [{ faces: Array.from({ length: 13 }, () => "left") }, /at most 12/],
      [{ leaveOut: "yes" }, /true or false/],
    ];
    for (const [given, message] of refusals) expect(() => readMcpSpots(given, "thread_insert"), JSON.stringify(given)).toThrow(message);
  });

  it("answers with every spot, its trouble, and why nothing is made", () => {
    const read = readMcpSpots({ arrangement: "row", count: 3, spacing: 20, angle: 0 }, "thread_insert")!;
    const state = spotPatternState(topOf(50, 30), read.corner, read.pattern, m3, []);
    const report = mcpSpotsReport(state);
    expect(report).toMatchObject({ arrangement: "row", angle: 0, spacing: 20, count: 3, fit: 3 });
    expect(report.places.map((place) => place.point)).toEqual([[-20, 20, 0], [0, 20, 0], [20, 20, 0]]);
    expect(report.places.every((place) => place.allowed && place.normal[1] === 1)).toBe(true);
    expect(state.make).toHaveLength(3);
    const wide = spotPatternState(topOf(50, 30), read.corner, { ...read.pattern, rowSpacing: 24 }, m3, []);
    expect(mcpSpotsReport(wide).places.map((place) => place.trouble ?? null)).toEqual(["too thin a wall beside the hole", null, "too thin a wall beside the hole"]);
    expect(wide.make).toBeNull();
    expect(mcpSpotsRefusal(wide)).toMatch(/^2 of 3 spots do not fit \(spot 1, 3: too thin a wall/);
    expect(spotPatternState(topOf(50, 30), read.corner, { ...read.pattern, rowSpacing: 24, leaveOut: true }, m3, []).make).toHaveLength(1);
  });

  it("says in a check already why an arrangement has no spots, and offers to leave out only what is left", () => {
    const wall = new THREE.CylinderGeometry(20, 20, 60, 128).toNonIndexed();
    const turn = Math.PI / 128;
    const read = readHolePatternFace(Float64Array.from(wall.getAttribute("position").array as Float32Array), { x: 20 * Math.cos(turn) * Math.sin(turn), y: 0, z: 20 * Math.cos(turn) ** 2 }, { x: Math.sin(turn), y: 0, z: Math.cos(turn) });
    if (!read.ok) throw new Error(read.reason);
    const round = readMcpSpots({ arrangement: "row", angle: 0 }, "thread_insert")!;
    expect(mcpSpotsReport(spotPatternState(read.face, round.corner, round.pattern, m3, []))).toMatchObject({ count: 0, places: [], problem: expect.stringContaining("goes all the way round") });
    const none = readMcpSpots({ arrangement: "row", count: 2, spacing: 60, leaveOut: true }, "thread_insert")!;
    expect(mcpSpotsRefusal(spotPatternState(topOf(50, 30), none.corner, none.pattern, m3, []))).not.toContain("leaveOut");
  });

  it("numbers spots in short", () => {
    expect([spotNumbers([1, 2, 3, 4, 7, 9]), spotNumbers([1, 2]), spotNumbers([5])]).toEqual(["1–4, 7, 9", "1, 2", "5"]);
  });
});

describe("drilling_jig", () => {
  it("reads the settings and their short forms", () => {
    expect(readMcpDrillJig({})).toEqual({ settings: DEFAULT_DRILL_JIG, holes: null, dryRun: false });
    expect(readMcpDrillJig({ drillFor: "tap", size: "M5", holes: true, dryRun: true })).toMatchObject({ settings: { use: "tap", size: "M5", drill: 4.2 }, holes: true, dryRun: true });
    expect(readMcpDrillJig({ drill: 7.5 }).settings).toMatchObject({ use: "own", size: "", drill: 7.5 });
    // A drill beside a size is one of one's own: the label no longer names that size.
    expect(readMcpDrillJig({ drillFor: "clear", size: "M4", drill: 4.8 }).settings).toMatchObject({ use: "own", size: "", drill: 4.8 });
    expect(readMcpDrillJig({ bushing: true }).settings).toMatchObject({ bushing: true, bushingDiameter: null });
    expect(readMcpDrillJig({ bushing: 8 }).settings).toMatchObject({ bushing: true, bushingDiameter: 8 });
    expect(readMcpDrillJig({ screwHoles: 5 }).settings).toMatchObject({ screws: true, screwDiameter: 5 });
    expect(readMcpDrillJig({ corner: "topRight" }).settings).toMatchObject({ stop: "two", sideAcross: "right", sideUp: "top" });
    expect(readMcpDrillJig({ side: "left" }).settings).toMatchObject({ stop: "one", oneSide: "left" });
    expect(readMcpDrillJig({ holes: 4.5 }).holes).toBe(4.5);
    expect(readMcpDrillJig({ mirror: true }).settings.mirror).toBe(true);
    // The short inserts take the same hole.
    expect(readMcpDrillJig({ drillFor: "insert", size: "M3 short" }).settings).toMatchObject({ use: "insert", size: "M3", drill: 4 });
  });

  it("refuses with the reason", () => {
    const refusals: [Record<string, unknown>, RegExp][] = [
      [{ drillFor: "laser" }, /one of clear, tap, insert, wood, own/],
      [{ size: "M7" }, /one of M2, .* for drillFor clear/],
      [{ drillFor: "own" }, /drill must be given with drillFor own/],
      [{ size: "M4", drill: 4.8 }, /left out with a drill of your own/],
      [{ drill: 0 }, /from 0.5 to 30/],
      [{ thickness: 1 }, /from 3 to 60/],
      [{ stop: "glue" }, /one of none, one, two, pin, rim/],
      [{ stop: "pin", corner: "topLeft" }, /unless stop is two/],
      [{ stop: "two", side: "left" }, /unless stop is one/],
      [{ holes: "all" }, /true, or the diameter/],
      [{ label: "M3" }, /true or false/],
      [{ bushing: "steel" }, /from 1 to 50/],
    ];
    for (const [given, message] of refusals) expect(() => readMcpDrillJig(given), JSON.stringify(given)).toThrow(message);
  });

  it("tells where the guides are, what the jig is and what the face would take instead", () => {
    const { settings } = readMcpDrillJig({});
    const plan = planDrillJig(topOf(60, 40), [{ u: 0, v: 0 }], settings, null);
    if ("problem" in plan) throw new Error(plan.problem);
    const report = mcpDrillJigReport(plan, settings, [{ origin: { x: 0, y: 20, z: 0 }, normal: { x: 0, y: 1, z: 0 } }], []);
    expect(report).toMatchObject({ form: "plate", drill: 3.4, guideDiameter: 3.6, stop: "two", offeredStops: ["none", "one", "two"], printedUpsideDown: true, guides: [{ point: [0, 20, 0], normal: [0, 1, 0] }] });
    expect(mcpJigNotAsked(settings, plan)).toBeNull();
    const asked = readMcpDrillJig({ stop: "rim" }).settings;
    const other = planDrillJig(topOf(60, 40), [{ u: 0, v: 0 }], asked, null);
    if ("problem" in other) throw new Error(other.problem);
    expect(mcpJigNotAsked(asked, other)).toBe("this face takes no stop rim; it offers none, one, two");
    expect(Object.keys(MCP_JIG_PROBLEMS).sort()).toEqual(["blocked", "close", "noSpots", "tooLarge", "tooSteep"]);
  });

  it("is offered with the same sizes and limits as the program takes", () => {
    const tool = tools.find((entry: { name: string }) => entry.name === "layerling_drilling_jig");
    const fields = tool.inputSchema.properties;
    expect(fields.drillFor.enum).toEqual([...DRILL_USES]);
    for (const use of ["clear", "wood"] as const) for (const { name } of drillSizes(use)) expect(fields.size.description, name).toContain(name);
    const spots = fields.spots.properties;
    expect([spots.span.minimum, spots.span.maximum]).toEqual([SPOT_PATTERN_LIMITS.circleSpan.min, SPOT_PATTERN_LIMITS.circleSpan.max]);
    for (const name of ["layerling_thread_insert", "layerling_magnet_pocket"]) {
      expect(tools.find((entry: { name: string }) => entry.name === name).inputSchema.properties.spots.properties).toEqual(fields.spots.properties);
    }
    // Everything the schema offers is read by the program.
    for (const [name, field] of Object.entries(fields) as [string, { minimum?: number; maximum?: number }][]) {
      if (field.minimum === undefined || field.maximum === undefined) continue;
      expect(() => readMcpDrillJig({ [name]: field.minimum }), name).not.toThrow();
      expect(() => readMcpDrillJig({ [name]: field.maximum! + 1 }), name).toThrow(name);
    }
  });
});
