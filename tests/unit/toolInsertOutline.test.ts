import { describe, expect, it } from "vitest";
import { boxOfRings, MAX_KEPT_POCKETS, MAX_TOOL_INSERT_SIZE, pocketContains, pocketRingPoints, type PocketOutline, type PocketRing } from "@/lib/toolInsert";
import {
  clashingPockets,
  correctedOutline,
  correctedWithout,
  labelsOfChangedCorrections,
  labelsOfChangedPocket,
  MAX_GIVEN_OUTLINE_POINTS,
  mcpToolInsertOutlines,
  outlineSpotAt,
  outlineWithoutPoint,
  outlineWithPointAdded,
  outlineWithPointAt,
  scaledCorrections,
  withPocketCorrection,
} from "@/lib/toolInsertOutline";
import { numberedPockets } from "@/lib/toolInsertLabels";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

/* The pockets of a tool insert corrected by hand, point by point (Discussion #2427). */

const rect = (x: number, y: number, width: number, height: number): PocketRing => ({ nodes: [[x, y], [x + width, y], [x + width, y + height], [x, y + height]].map(([px, py]) => ({ x: px, y: py, corner: true })) });
/** A round of four smooth points. */
const round = (x: number, y: number, radius: number): PocketRing => {
  const k = radius * 0.5523;
  const node = (dx: number, dy: number) => ({ x: x + dx * radius, y: y + dy * radius, corner: false, handleIn: { x: x + dx * radius + dy * k, y: y + dy * radius - dx * k }, handleOut: { x: x + dx * radius - dy * k, y: y + dy * radius + dx * k } });
  return { nodes: [node(1, 0), node(0, 1), node(-1, 0), node(0, -1)] };
};
const outlineOf = (...rings: PocketRing[]): PocketOutline => ({ rings, box: boxOfRings(rings) });
const area = (ring: PocketRing) => {
  const points = pocketRingPoints(ring);
  return Math.abs(points.reduce((sum, a, index) => {
    const b = points[(index + 1) % points.length];
    return sum + (a.x * b.y - b.x * a.y) / 2;
  }, 0));
};

describe("taking hold of an outline", () => {
  it("takes a point before the line, the nearest one, and nothing out of reach", () => {
    const ring = rect(10, 10, 40, 20);
    expect(outlineSpotAt([ring], { x: 11, y: 11 }, 3)).toMatchObject({ index: 0, share: null, x: 10, y: 10 });
    expect(outlineSpotAt([ring], { x: 30, y: 11 }, 3)).toMatchObject({ index: 0, share: 0.5, x: 30, y: 10 });
    // On the closing side, from the last point to the first.
    expect(outlineSpotAt([ring], { x: 9, y: 25 }, 3)).toMatchObject({ index: 3, share: 0.25, x: 10, y: 25 });
    expect(outlineSpotAt([ring], { x: 30, y: 20 }, 3)).toBeNull();
    expect(outlineSpotAt([], { x: 0, y: 0 }, 3)).toBeNull();
  });

  it("finds the spot on a curve", () => {
    const spot = outlineSpotAt([round(50, 50, 20)], { x: 50 + 15, y: 50 + 15 }, 3)!;
    expect(spot.index).toBe(0);
    expect(spot.share).toBeCloseTo(0.5, 2);
    expect(Math.hypot(spot.x - 50, spot.y - 50)).toBeCloseTo(20, 1);
  });
});

describe("changing an outline", () => {
  it("adds a point without changing the line, on a curve and on a straight side", () => {
    const ring = round(50, 50, 20);
    const more = outlineWithPointAdded(ring, 3, 0.3);
    expect(more.nodes).toHaveLength(5);
    expect(area(more)).toBeCloseTo(area(ring), 0);
    // On the same circle, and smooth.
    expect(Math.hypot(more.nodes[4].x - 50, more.nodes[4].y - 50)).toBeCloseTo(20, 1);
    expect(more.nodes[4].corner).toBe(false);
    pocketRingPoints(more).forEach((point) => expect(Math.hypot(point.x - 50, point.y - 50)).toBeCloseTo(20, 1));
    const straight = outlineWithPointAdded(rect(0, 0, 10, 10), 0, 0.5);
    expect(straight.nodes[1]).toEqual({ x: 5, y: 0, corner: true });
    // The outline handed in stays as it was.
    expect(ring).toEqual(round(50, 50, 20));
  });

  it("moves a point and lets the curves beside it go along, without a bulge where a side is pulled out far", () => {
    const ring = round(50, 50, 20);
    expect(outlineWithPointAt(ring, 0, { x: 70, y: 50 }).nodes[0].corner).toBe(false);
    pocketRingPoints(outlineWithPointAt(ring, 0, { x: 70, y: 50 })).forEach((point) => expect(Math.hypot(point.x - 50, point.y - 50)).toBeCloseTo(20, 1));
    const pulled = outlineWithPointAt(ring, 0, { x: 170, y: 50.004 });
    expect(pulled.nodes[0]).toMatchObject({ x: 170, y: 50, corner: true });
    // The curve beside it stood 20 - 20 / √2 mm off its straight side at most, and does so now.
    const [from, to] = [pulled.nodes[0], pulled.nodes[1]];
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const off = pocketRingPoints(pulled).slice(1, 16).map((point) => Math.abs((to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x)) / length);
    expect(Math.max(...off)).toBeCloseTo(20 - 20 / Math.SQRT2, 1);
    // The far side of the round is as it was.
    expect(pulled.nodes[2]).toEqual(ring.nodes[2]);
    // Two points on one spot, and away from it again.
    const onto = outlineWithPointAt(ring, 0, ring.nodes[1]);
    expect(onto.nodes.every((node) => [node.x, node.y, node.handleIn!.x, node.handleOut!.y].every(Number.isFinite))).toBe(true);
  });

  it("takes a point out down to three", () => {
    const three = outlineWithoutPoint(rect(0, 0, 10, 10), 0)!;
    expect(three.nodes.map(({ x, y }) => [x, y])).toEqual([[10, 0], [10, 10], [0, 10]]);
    expect(outlineWithoutPoint(three, 0)).toBeNull();
  });

  it("gives back nearly the same curve when a point just added is taken out", () => {
    const ring = round(50, 50, 20);
    const back = outlineWithoutPoint(outlineWithPointAdded(ring, 0, 0.5), 1)!;
    back.nodes.forEach((node, index) => {
      expect(node.x).toBeCloseTo(ring.nodes[index].x, 6);
      expect(node.handleOut!.x).toBeCloseTo(ring.nodes[index].handleOut!.x, 1);
    });
  });
});

describe("the corrected pockets in the picture", () => {
  const found = rect(10, 10, 40, 20);
  const other = rect(70, 10, 20, 20);
  const ring = outlineWithPointAt(found, 1, { x: 60, y: 10 });
  const corrections = withPocketCorrection([], found, ring);

  it("puts a corrected pocket in the found one's place, and changes the same correction again", () => {
    expect(correctedOutline(outlineOf(found, other), corrections).rings).toEqual([ring, other]);
    expect(correctedOutline(outlineOf(found, other), corrections).box).toMatchObject({ minX: 10, maxX: 90 });
    const again = outlineWithPointAt(ring, 1, { x: 55, y: 8 });
    expect(withPocketCorrection(corrections, ring, again)).toEqual([{ found, ring: again }]);
    const untouched = outlineOf(found);
    expect(correctedOutline(untouched, [])).toBe(untouched);
  });

  it("stays when the pockets are found again larger, in parts, or no more", () => {
    // Grown so far that the other pocket's outline reaches over this one's found edge: that one stays.
    const larger = [rect(6, 6, 48, 28), rect(49, 6, 45, 28)];
    expect(correctedOutline(outlineOf(...larger), corrections).rings).toEqual([ring, larger[1]]);
    expect(correctedOutline(outlineOf(rect(12, 12, 8, 8), rect(40, 12, 8, 8), other), corrections).rings).toEqual([ring, other]);
    expect(correctedOutline(outlineOf(other), corrections).rings).toEqual([other, ring]);
    expect(correctedOutline({ rings: [], box: null }, corrections).rings).toEqual([ring]);
  });

  it("goes along with another scale", () => {
    const [scaled] = scaledCorrections([{ found: round(10, 10, 5), ring: round(10, 10, 6) }], 2, 2);
    expect(scaled.found.nodes[0]).toMatchObject({ x: 30, y: 20 });
    expect(area(scaled.ring)).toBeCloseTo(4 * area(round(10, 10, 6)), 3);
  });

  it("keeps a label with its pocket when its spot falls outside, there and back", () => {
    const label = { id: "label-1", x: 12, y: 20, text: "Pliers" };
    const far = { id: "label-2", x: 80, y: 20, text: "Saw" };
    const cut = { nodes: rect(30, 10, 20, 20).nodes };
    const moved = labelsOfChangedPocket([label, far], found, cut);
    expect(pocketContains(cut, moved[0])).toBe(true);
    expect(moved[0].text).toBe("Pliers");
    expect(moved[1]).toBe(far);
    const back = labelsOfChangedCorrections(moved, [{ found, ring: cut }], []);
    expect(pocketContains(found, back[0])).toBe(true);
    // Taking the reset back again.
    const forth = labelsOfChangedCorrections([label], [], [{ found, ring: cut }]);
    expect(pocketContains(cut, forth[0])).toBe(true);
  });
});

describe("outlines that cannot be cut", () => {
  const found = rect(10, 10, 40, 20);
  const other = rect(70, 10, 20, 20);
  const clash = (ring: PocketRing, ...others: PocketRing[]) => clashingPockets([ring, ...others], [{ found, ring }]).rings;

  it("lets a sound outline pass and never looks at pockets as they were found", () => {
    expect(clash(outlineWithPointAt(found, 1, { x: 60, y: 5 }), other)).toEqual([]);
    expect(clash(round(30, 20, 9), other)).toEqual([]);
    expect(clashingPockets([found, rect(20, 15, 40, 20)], [])).toEqual({ rings: [], spots: [] });
  });

  it("finds one that crosses itself, folds flat, runs into another pocket or lies in it", () => {
    const crossed = outlineWithPointAt(found, 0, { x: 60, y: 25 });
    expect(clash(crossed, other)).toEqual([crossed]);
    // Marked where the two sides meet.
    const { spots } = clashingPockets([crossed], [{ found, ring: crossed }]);
    expect(spots).toHaveLength(1);
    expect(spots[0].x).toBe(50);
    expect(spots[0].y).toBeCloseTo(26, 6);
    const flat: PocketRing = { nodes: [{ x: 10, y: 10, corner: true }, { x: 50, y: 10, corner: true }, { x: 30, y: 10, corner: true }] };
    expect(clash(flat)).toEqual([flat]);
    const spike: PocketRing = { nodes: [...found.nodes.slice(0, 2), { x: 60, y: 10, corner: true }, { x: 50, y: 10, corner: true }, ...found.nodes.slice(2)] };
    expect(clash(spike)).toEqual([spike]);
    const into = outlineWithPointAt(found, 1, { x: 75, y: 15 });
    expect(clash(into, other)).toEqual([into, other]);
    const within = rect(75, 15, 5, 5);
    expect(clash(within, other)).toEqual([within, other]);
    const round_ = rect(60, 0, 40, 40);
    expect(clash(round_, other)).toEqual([round_, other]);
  });
});

describe("the MCP tool's outlines", () => {
  const rings = [rect(70, 10, 20, 20), rect(10, 10, 40, 20)];
  const order = numberedPockets(rings);
  const points = [{ x: -20, z: -10 }, { x: 25, z: -10 }, { x: 0, z: 10 }];

  it("gives the pocket with that number the outline, from the middle of the pocket as found", () => {
    const [entry] = mcpToolInsertOutlines([{ pocket: 1, points }], rings, order);
    expect(entry.found).toBe(rings[1]);
    expect(entry.ring.nodes.map(({ x, y }) => [x, y])).toEqual([[10, 10], [55, 10], [30, 30]]);
    // The pocket stays where it was among the others, so its number still counts.
    expect(correctedOutline(outlineOf(...rings), [entry]).rings).toEqual([rings[0], entry.ring]);
    expect(mcpToolInsertOutlines([], rings, order)).toEqual([]);
    expect(mcpToolInsertOutlines([{ pocket: 2, points: [{ x: -600, z: 600 }, ...points] }], rings, order)).toHaveLength(1);
  });

  it("refuses what is not as it must be with a sentence", () => {
    const refuse = (input: unknown, message: RegExp) => expect(() => mcpToolInsertOutlines(input, rings, order)).toThrow(message);
    refuse({}, /outlines must be/);
    refuse([null], /outlines must be/);
    refuse([{ pocket: 3, points }], /1 to 2/);
    refuse([{ pocket: 1, points }, { pocket: 1, points }], /two outlines/);
    refuse([{ pocket: 1, points: points.slice(1) }], /3 to 500/);
    refuse([{ pocket: 1, points: Array.from({ length: MAX_GIVEN_OUTLINE_POINTS + 1 }, () => points[0]) }], /3 to 500/);
    refuse([{ pocket: 1, points: [...points, { x: 601, z: 0 }] }], /-600 to 600/);
    refuse([{ pocket: 1, points: [...points, { x: Number.NaN, z: 0 }] }], /-600 to 600/);
    refuse([{ pocket: 1, points: [...points, null] }], /-600 to 600/);
  });

  it("are in the tool's schema with the limits the editor checks", () => {
    const tool = (tools as { name: string; description: string; inputSchema: { properties: Record<string, unknown> } }[]).find((entry) => entry.name === "layerling_create_tool_insert")!;
    const reach = { minimum: -MAX_TOOL_INSERT_SIZE, maximum: MAX_TOOL_INSERT_SIZE };
    expect(tool.inputSchema.properties.outlines).toMatchObject({
      maxItems: MAX_KEPT_POCKETS,
      items: { required: ["pocket", "points"], properties: { points: { minItems: 3, maxItems: MAX_GIVEN_OUTLINE_POINTS, items: { properties: { x: reach, z: reach } } } } },
    });
    expect(tool.description).toMatch(/`outlines`/);
  });
});

describe("a corrected pocket and the pockets taken out", () => {
  it("stays when it is stretched over a spot taken out, and goes when it was taken out itself", () => {
    const found = rect(0, 0, 40, 20);
    const speck = rect(60, 0, 10, 10);
    const entry = { found, ring: rect(0, 0, 80, 20) };
    const corrected = correctedOutline(outlineOf(found, speck), [entry]);
    expect(correctedWithout(corrected, [entry], [{ x: 65, y: 5 }]).rings).toEqual([entry.ring]);
    expect(correctedWithout(corrected, [entry], [{ x: 10, y: 10 }]).rings).toEqual([speck]);
  });
});

describe("the outlines given to the MCP tool", () => {
  it("refuses more points than a kept insert takes, and outlines where nothing was found", () => {
    const rings = Array.from({ length: 41 }, (_, index) => rect(index * 20, 0, 10, 10));
    const points = Array.from({ length: MAX_GIVEN_OUTLINE_POINTS }, (_, index) => ({ x: Math.cos(index) * 5, z: Math.sin(index) * 5 }));
    const input = rings.map((_, index) => ({ pocket: index + 1, points }));
    expect(() => mcpToolInsertOutlines(input, rings, numberedPockets(rings))).toThrow(/at most 20000 points/);
    expect(() => mcpToolInsertOutlines(input.slice(0, 1), [], [])).toThrow(/No tool was found/);
  });
});
