import { describe, expect, it } from "vitest";
import { cadSketchRegions, orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { sweepPlan } from "@/lib/cadSketchSweep";
import {
  MCP_SKETCH_MAX_CIRCLES,
  MCP_SKETCH_MAX_COORD,
  MCP_SKETCH_MAX_POINTS,
  MCP_SKETCH_MAX_SEGMENTS,
  parseMcpSketchProfile,
} from "@/lib/mcpSketchProfile";
// @ts-expect-error .mjs tool manifest has no .d.ts
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

function makeCounterId() {
  let n = 0;
  return (prefix: string) => `${prefix}-${++n}`;
}

describe("parseMcpSketchProfile (#2802)", () => {
  it("builds a closed polygon with fresh internal IDs and prunes unused points", () => {
    const profile = parseMcpSketchProfile(
      {
        points: [
          { id: "p0", x: 0, z: 0 },
          { id: "p1", x: 40, z: 0 },
          { id: "p2", x: 40, z: 10 },
          { id: "p3", x: 10, z: 10 },
          { id: "p4", x: 10, z: 30 },
          { id: "p5", x: 0, z: 30 },
          { id: "orphan", x: 500, z: 500 },
        ],
        segments: [
          { id: "s0", startId: "p0", endId: "p1", kind: "line" },
          { id: "s1", startId: "p1", endId: "p2", kind: "line" },
          { id: "s2", startId: "p2", endId: "p3", kind: "line" },
          { id: "s3", startId: "p3", endId: "p4", kind: "line" },
          { id: "s4", startId: "p4", endId: "p5", kind: "line" },
          { id: "s5", startId: "p5", endId: "p0", kind: "line" },
        ],
      },
      { makeId: makeCounterId() },
    );

    expect(profile.points).toHaveLength(6);
    expect(profile.segments).toHaveLength(6);
    // Caller IDs must not leak into internal IDs.
    expect(profile.points.every((p) => !["p0", "p1", "p2", "p3", "p4", "p5", "orphan"].includes(p.id))).toBe(true);
    expect(profile.segments.every((s) => !["s0", "s1", "s2", "s3", "s4", "s5"].includes(s.id))).toBe(true);

    const regions = cadSketchRegions(profile);
    expect(regions).toHaveLength(1);
    expect(regions[0].holes).toHaveLength(0);
  });

  it("supports Bezier segments with handleIn and handleOut", () => {
    const profile = parseMcpSketchProfile(
      {
        points: [
          { id: "a", x: 0, z: 0, handleOut: { x: 0, z: -15 }, handleIn: { x: 0, z: 15 }, mode: "smooth" },
          { id: "b", x: 30, z: 0, handleIn: { x: 30, z: -15 }, handleOut: { x: 30, z: 15 }, mode: "smooth" },
        ],
        segments: [
          { startId: "a", endId: "b", kind: "bezier" },
          { startId: "b", endId: "a", kind: "bezier" },
        ],
      },
      { makeId: makeCounterId() },
    );

    expect(profile.segments.every((s) => s.kind === "bezier")).toBe(true);
    const regions = cadSketchRegions(profile);
    expect(regions).toHaveLength(1);
  });

  it("builds three-point arcs via sketchArc.ts and closes them cleanly with lines", () => {
    // D-shape: straight vertical side at x = 0 from z = -10 to z = 10, closed by a 180-degree arc through (10, 0).
    const profile = parseMcpSketchProfile({
      points: [
        { id: "top", x: 0, z: -10 },
        { id: "bot", x: 0, z: 10 },
      ],
      segments: [
        { id: "straight", startId: "bot", endId: "top", kind: "line" },
        { id: "arch", startId: "top", endId: "bot", kind: "arc", through: { x: 10, z: 0 } },
      ],
    });

    // A 180-degree arc is split into two 90-degree Bezier pieces, plus the 1 line segment = 3 segments total.
    expect(profile.segments).toHaveLength(3);
    expect(profile.segments.filter((s) => s.kind === "bezier")).toHaveLength(2);
    expect(profile.segments.filter((s) => s.kind === "line")).toHaveLength(1);

    const paths = orderedCadSketchPaths(profile);
    expect(paths).toHaveLength(1);
    expect(paths[0].closed).toBe(true);

    const regions = cadSketchRegions(profile);
    expect(regions).toHaveLength(1);
  });

  it("builds circles via sketchPrimitives.ts as outer contours and holes", () => {
    // Outer rectangle 40x20 with a centered circular hole of radius 5.
    const profile = parseMcpSketchProfile(
      {
        points: [
          { id: "a", x: 0, z: 0 },
          { id: "b", x: 40, z: 0 },
          { id: "c", x: 40, z: 20 },
          { id: "d", x: 0, z: 20 },
        ],
        segments: [
          { startId: "a", endId: "b" },
          { startId: "b", endId: "c" },
          { startId: "c", endId: "d" },
          { startId: "d", endId: "a" },
        ],
        circles: [{ x: 20, z: 10, radius: 5 }],
      },
      { makeId: makeCounterId() },
    );

    // 4 rectangle points + 4 circle points; 4 line segments + 4 bezier segments.
    expect(profile.points).toHaveLength(8);
    expect(profile.segments).toHaveLength(8);

    const regions = cadSketchRegions(profile);
    expect(regions).toHaveLength(1);
    expect(regions[0].holes).toHaveLength(1);
  });

  it("allows circle-only profiles (standalone washer from two concentric circles)", () => {
    const profile = parseMcpSketchProfile({
      circles: [
        { x: 10, z: -5, radius: 12 },
        { x: 10, z: -5, radius: 4 },
      ],
    });

    expect(profile.points).toHaveLength(8);
    expect(profile.segments).toHaveLength(8);
    const regions = cadSketchRegions(profile);
    expect(regions).toHaveLength(1);
    expect(regions[0].holes).toHaveLength(1);
  });

  it("supports construction segments for sweep paths alongside a closed cross-section", () => {
    const profile = parseMcpSketchProfile({
      points: [
        { id: "p0", x: 0, z: 0 },
        { id: "p1", x: 0, z: 30 },
        { id: "p2", x: 20, z: 50 },
      ],
      segments: [
        { startId: "p0", endId: "p1", kind: "line", construction: true },
        { startId: "p1", endId: "p2", kind: "line", construction: true },
      ],
      circles: [{ x: 0, z: 0, radius: 3 }],
    });

    const plan = sweepPlan(profile);
    expect("problem" in plan).toBe(false);
  });

  it("allows open outlines when allowOpen is true (stroke mode), and rejects them otherwise", () => {
    const openInput = {
      points: [
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 20, z: 0 },
        { id: "c", x: 20, z: 15 },
      ],
      segments: [
        { startId: "a", endId: "b", kind: "line" as const },
        { startId: "b", endId: "c", kind: "line" as const },
      ],
    };

    expect(() => parseMcpSketchProfile(openInput)).toThrow(/open outline/i);
    const stroked = parseMcpSketchProfile(openInput, { allowOpen: true });
    expect(stroked.segments).toHaveLength(2);
  });

  it("rejects closed outlines that also have a stray dangling open segment when allowOpen is false", () => {
    expect(() =>
      parseMcpSketchProfile({
        points: [
          { id: "a", x: 0, z: 0 },
          { id: "b", x: 10, z: 0 },
          { id: "c", x: 10, z: 10 },
          { id: "d", x: 0, z: 10 },
          { id: "e", x: 25, z: 25 },
          { id: "f", x: 35, z: 25 },
        ],
        segments: [
          { startId: "a", endId: "b" },
          { startId: "b", endId: "c" },
          { startId: "c", endId: "d" },
          { startId: "d", endId: "a" },
          { startId: "e", endId: "f" },
        ],
      }),
    ).toThrow(/open outline/i);
  });

  it("rejects empty, malformed, unknown IDs, duplicate IDs, non-finite numbers, collinear arcs, and oversized inputs", () => {
    expect(() => parseMcpSketchProfile(null)).toThrow(/must be an object/i);
    expect(() => parseMcpSketchProfile({})).toThrow(/at least one segment or circle/i);
    expect(() => parseMcpSketchProfile({ points: [{ id: "a", x: 0, z: 0 }], segments: [] })).toThrow(
      /at least one segment or circle/i,
    );
    expect(() =>
      parseMcpSketchProfile({ segments: [{ startId: "a", endId: "b" }] }),
    ).toThrow(/requires sketchProfile\.points/i);

    // Duplicate point IDs
    expect(() =>
      parseMcpSketchProfile({
        points: [
          { id: "a", x: 0, z: 0 },
          { id: "a", x: 10, z: 0 },
        ],
        segments: [{ startId: "a", endId: "a" }],
      }),
    ).toThrow(/duplicate point id/i);

    // Duplicate segment IDs
    expect(() =>
      parseMcpSketchProfile({
        points: [
          { id: "a", x: 0, z: 0 },
          { id: "b", x: 10, z: 0 },
          { id: "c", x: 5, z: 10 },
        ],
        segments: [
          { id: "dup", startId: "a", endId: "b" },
          { id: "dup", startId: "b", endId: "c" },
          { id: "s3", startId: "c", endId: "a" },
        ],
      }),
    ).toThrow(/duplicate segment id/i);

    // Unknown point ID
    expect(() =>
      parseMcpSketchProfile({
        points: [{ id: "a", x: 0, z: 0 }],
        segments: [{ startId: "a", endId: "missing" }],
      }),
    ).toThrow(/unknown endId/i);

    // Self-connecting segment
    expect(() =>
      parseMcpSketchProfile({
        points: [{ id: "a", x: 0, z: 0 }],
        segments: [{ startId: "a", endId: "a" }],
      }),
    ).toThrow(/connect point "a" to itself/i);

    // Non-finite numbers
    expect(() =>
      parseMcpSketchProfile({
        points: [
          { id: "a", x: Number.NaN, z: 0 },
          { id: "b", x: 10, z: 0 },
        ],
        segments: [{ startId: "a", endId: "b" }],
      }),
    ).toThrow(/finite number/i);

    expect(() =>
      parseMcpSketchProfile({
        circles: [{ x: 0, z: 0, radius: Number.POSITIVE_INFINITY }],
      }),
    ).toThrow(/finite number/i);

    expect(() =>
      parseMcpSketchProfile({
        circles: [{ x: 0, z: 0, radius: -5 }],
      }),
    ).toThrow(/greater than 0/i);

    expect(() =>
      parseMcpSketchProfile({
        circles: [{ x: MCP_SKETCH_MAX_COORD + 1, z: 0, radius: 5 }],
      }),
    ).toThrow(/between/i);

    // Collinear arc
    expect(() =>
      parseMcpSketchProfile({
        points: [
          { id: "a", x: 0, z: 0 },
          { id: "b", x: 10, z: 0 },
        ],
        segments: [
          { startId: "a", endId: "b", kind: "arc", through: { x: 5, z: 0 } },
        ],
      }),
    ).toThrow(/collinear or coincide/i);

    // through on non-arc
    expect(() =>
      parseMcpSketchProfile({
        points: [
          { id: "a", x: 0, z: 0 },
          { id: "b", x: 10, z: 0 },
        ],
        segments: [
          { startId: "a", endId: "b", kind: "line", through: { x: 5, z: 5 } },
        ],
      }),
    ).toThrow(/only allowed when kind is "arc"/i);

    // Oversized counts
    const tooManyPoints = Array.from({ length: MCP_SKETCH_MAX_POINTS + 1 }, (_, i) => ({ id: `p${i}`, x: i, z: 0 }));
    expect(() => parseMcpSketchProfile({ points: tooManyPoints, segments: [] })).toThrow(/exceeding the limit/i);

    const tooManySegments = Array.from({ length: MCP_SKETCH_MAX_SEGMENTS + 1 }, () => ({ startId: "a", endId: "b" }));
    expect(() => parseMcpSketchProfile({ points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 1, z: 0 }], segments: tooManySegments })).toThrow(/exceeding the limit/i);

    const tooManyCircles = Array.from({ length: MCP_SKETCH_MAX_CIRCLES + 1 }, () => ({ x: 0, z: 0, radius: 1 }));
    expect(() => parseMcpSketchProfile({ circles: tooManyCircles })).toThrow(/exceeding the limit/i);

    // Zero-area collinear triangle
    expect(() =>
      parseMcpSketchProfile({
        points: [
          { id: "a", x: 0, z: 0 },
          { id: "b", x: 10, z: 0 },
          { id: "c", x: 20, z: 0 },
        ],
        segments: [
          { startId: "a", endId: "b" },
          { startId: "b", endId: "c" },
          { startId: "c", endId: "a" },
        ],
      }),
    ).toThrow(/non-zero area/i);

    // Ambiguous junction (two rectangles sharing an internal diagonal/chord)
    expect(() =>
      parseMcpSketchProfile({
        points: [
          { id: "a", x: 0, z: 0 },
          { id: "b", x: 20, z: 0 },
          { id: "c", x: 20, z: 10 },
          { id: "d", x: 0, z: 10 },
        ],
        segments: [
          { startId: "a", endId: "b" },
          { startId: "b", endId: "c" },
          { startId: "c", endId: "d" },
          { startId: "d", endId: "a" },
          { startId: "a", endId: "c" },
        ],
      }),
    ).toThrow(/ambiguous junctions/i);
  });

  it("exposes sketchProfile in both layerling_create_shape and layerling_update_object tool schemas", () => {
    const createTool = tools.find((entry: { name: string }) => entry.name === "layerling_create_shape");
    const updateTool = tools.find((entry: { name: string }) => entry.name === "layerling_update_object");
    expect(createTool?.inputSchema?.properties?.sketchProfile).toBeDefined();
    expect(updateTool?.inputSchema?.properties?.sketchProfile).toBeDefined();

    const schema = createTool.inputSchema.properties.sketchProfile;
    expect(schema.properties.points).toBeDefined();
    expect(schema.properties.segments.items.properties.kind.enum).toEqual(["line", "bezier", "arc"]);
    expect(schema.properties.segments.items.properties.through).toBeDefined();
    expect(schema.properties.circles).toBeDefined();
  });
});
