import { beforeAll, describe, expect, it } from "vitest";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { loadTextFonts } from "@/lib/textFonts";
import { textLetterSize } from "@/lib/nameTag";
import { MAX_TOOL_INSERT_LABEL_LENGTH, MAX_TOOL_INSERT_LABELS, normalizeToolInsertSettings, pocketContains, pocketsWithout, TOOL_INSERT_DEFAULTS, type PocketOutline, type PocketRing, type ToolInsertLabel, type ToolInsertSettings } from "@/lib/toolInsert";
import { labelOfPocket, labelPathData, mcpToolInsertLabels, mcpToolInsertPockets, numberedPockets, pocketSpot, TOOL_INSERT_LABEL_GAP, toolInsertLabelPlaces, toolInsertLayout, withPocketLabel } from "@/lib/toolInsertLabels";

/*
 * Discussion #3084: a tool insert's pockets can have labels engraved beside them. Here: what a label keeps, where it
 * stands, how the tray grows for it, and the MCP tool's parameters. The labels cut into the insert are in
 * tests/e2e/toolInsert.e2e.ts, the window's fields in tests/unit/toolInsertLabelsPanel.test.ts.
 */

const ring = (points: [number, number][]): PocketRing => ({ nodes: points.map(([x, y]) => ({ x, y, corner: true })) });
const bar = (x: number, y: number, width: number, depth: number) => ring([[x, y], [x + width, y], [x + width, y + depth], [x, y + depth]]);
/** A wide pocket at the left and a long upright one at its right, listed the other way round. */
const upright = bar(80, 10, 10, 60);
const wide = bar(10, 10, 50, 20);
const outline: PocketOutline = { rings: [upright, wide], box: { minX: 10, minY: 10, maxX: 90, maxY: 70 } };
const labels = (...list: Partial<ToolInsertLabel>[]) => list.map((entry, index) => ({ id: `label-${index + 1}`, x: 35, y: 20, text: "Pliers", ...entry }));
const settings = (patch: Partial<ToolInsertSettings>) => normalizeToolInsertSettings({ ...TOOL_INSERT_DEFAULTS, ...patch });

beforeAll(async () => {
  await loadTextFonts();
});

describe("the labels an insert keeps", () => {
  it("are none unless set, and those with a place and a text", () => {
    expect(normalizeToolInsertSettings({})).toMatchObject({ labels: [], labelSize: 5, labelDepth: 0.6 });
    const kept = settings({ labels: [{ id: "", x: 1.234567, y: 2, text: "Saw\nblade" }, { id: "b", x: Number.NaN, y: 2, text: "A" }, { id: "c", x: 1, y: 2, text: "  " }, null as unknown as ToolInsertLabel, { id: "d", x: 1, y: 2, text: "B", turned: "yes" as unknown as boolean, offset: { x: 1, y: Number.NaN } }] }).labels;
    // The spot is kept as it is: rounded, it could fall outside a narrow pocket.
    expect(kept).toEqual([{ id: "label-1", x: 1.234567, y: 2, text: "Saw blade" }, { id: "d", x: 1, y: 2, text: "B" }]);
  });

  it("stay within their limits, the limits themselves taken as they are", () => {
    expect(settings({ labelSize: 3, labelDepth: 0.2 })).toMatchObject({ labelSize: 3, labelDepth: 0.2 });
    expect(settings({ labelSize: 30, labelDepth: 5 })).toMatchObject({ labelSize: 30, labelDepth: 5 });
    expect(settings({ labelSize: 1, labelDepth: 0 })).toMatchObject({ labelSize: 3, labelDepth: 0.2 });
    expect(settings({ labels: Array.from({ length: MAX_TOOL_INSERT_LABELS + 5 }, () => labels({})[0]) }).labels).toHaveLength(MAX_TOOL_INSERT_LABELS);
    // Never cut within a character of two units.
    expect(settings({ labels: labels({ text: `${"a".repeat(MAX_TOOL_INSERT_LABEL_LENGTH - 1)}😀` }) }).labels[0].text).toBe("a".repeat(MAX_TOOL_INSERT_LABEL_LENGTH - 1));
    expect(settings({ labels: labels({ offset: { x: 9999, y: -9999 } }) }).labels[0].offset).toEqual({ x: 600, y: -600 });
  });
});

describe("a pocket's number and spot", () => {
  it("counts the pockets from left to right", () => {
    expect(numberedPockets(outline.rings)).toEqual([1, 0]);
  });

  it("finds a spot inside the pocket, also where the middle of its box lies outside", () => {
    expect(pocketSpot(wide)).toEqual({ x: 35, y: 20 });
    const corner = ring([[0, 0], [8, 0], [8, 52], [60, 52], [60, 60], [0, 60]]);
    expect(pocketContains(corner, { x: 30, y: 30 })).toBe(false);
    expect(pocketContains(corner, pocketSpot(corner))).toBe(true);
  });
});

describe("where a label stands", () => {
  it("is in front of its pocket on its middle, its capitals as tall as set", () => {
    const [place, ...rest] = toolInsertLabelPlaces(outline, settings({ labels: labels({ text: "HAMMER" }), labelSize: 6, chamfer: 1 }));
    expect(rest).toHaveLength(0);
    expect(place.pocket).toBe(1);
    expect(place.x).toBeCloseTo(35, 6);
    expect(place.y - place.depth / 2).toBeCloseTo(30 + 1 + TOOL_INSERT_LABEL_GAP, 6);
    expect(textLetterSize(place.shape)).toBeCloseTo(6, 3);
    expect(place.clash).toBe(false);
    expect(labelPathData(place)).toMatch(/^M/);
  });

  it("is at the pocket's right when turned, as tall as its text is long", () => {
    const flat = toolInsertLabelPlaces(outline, settings({ labels: labels({ x: 85, y: 40 }) }))[0];
    const [place] = toolInsertLabelPlaces(outline, settings({ labels: labels({ x: 85, y: 40, turned: true }) }));
    expect(place.x - place.width / 2).toBeCloseTo(90 + TOOL_INSERT_LABEL_GAP, 6);
    expect(place.y).toBeCloseTo(40, 6);
    expect([place.width, place.depth]).toEqual([flat.depth, flat.width]);
  });

  it("goes along with its pocket when it was moved, and waits while its pocket is taken out", () => {
    const moved = settings({ labels: labels({ offset: { x: 0, y: -20 } }) });
    expect(toolInsertLabelPlaces(outline, moved)[0]).toMatchObject({ x: 35, y: 0 });
    // The pocket found again with more room at one side only: its middle has moved, and the label with it.
    expect(toolInsertLabelPlaces({ rings: [bar(10, 10, 54, 20)] }, moved)[0]).toMatchObject({ x: 37, y: 0 });
    expect(toolInsertLabelPlaces(pocketsWithout(outline, [{ x: 35, y: 20 }]), moved)).toHaveLength(0);
  });

  it("says when it runs into a pocket, a grip recess or another label", () => {
    const clashes = (patch: Partial<ToolInsertSettings>) => toolInsertLabelPlaces(outline, settings(patch)).map((place) => place.clash);
    expect(clashes({ labels: labels({}) })).toEqual([false]);
    // Across the upright pocket's long side, no corner of which lies in the label.
    expect(clashes({ labels: labels({ offset: { x: 50, y: 20 } }) })).toEqual([true]);
    // Wholly inside a pocket.
    expect(clashes({ labels: labels({ text: "A", offset: { x: 0, y: 0 } }) })).toEqual([true]);
    expect(clashes({ labels: labels({}), grips: [{ id: "g", x: 35, y: 30 }] })).toEqual([true]);
    expect(clashes({ labels: labels({}, { x: 85, y: 40, offset: { x: -50, y: -5 } }) })).toEqual([true, true]);
  });

  it("makes the tray larger, and counts for a size typed in", () => {
    const plain = toolInsertLayout(outline, settings({}));
    expect([plain.plan.width, plain.plan.depth]).toEqual([88, 68]);
    const below = toolInsertLayout(outline, settings({ labels: labels({ x: 85, y: 40, text: "PIN" }) }));
    const [place] = below.labels;
    expect(below.plan.depth).toBeCloseTo(68 + TOOL_INSERT_LABEL_GAP + place.depth, 1);
    expect(below.plan.centre.y).toBeGreaterThan(plain.plan.centre.y);
    const typed = { fixedSize: true, width: 88, depth: 68 };
    expect(toolInsertLayout(outline, settings(typed)).plan.problem).toBeNull();
    expect(toolInsertLayout(outline, settings({ ...typed, labels: labels({ x: 85, y: 40, text: "PIN" }) })).plan.problem).toBe("tooSmall");
  });
});

describe("a label typed in the window", () => {
  it("is made, changed, turned and taken away", () => {
    let current = settings({});
    current = { ...current, ...withPocketLabel(current, wide, { text: "S" }, "label-1") };
    expect(current.labels).toEqual([{ id: "label-1", x: 35, y: 20, text: "S" }]);
    current = { ...current, ...withPocketLabel(current, wide, { text: "Saw" }, "label-2") };
    current = { ...current, ...withPocketLabel(current, wide, { offset: { x: 5, y: 30 } }, "label-2") };
    expect(labelOfPocket(wide, current.labels)).toEqual({ id: "label-1", x: 35, y: 20, text: "Saw", offset: { x: 5, y: 30 } });
    expect(labelOfPocket(upright, current.labels)).toBeUndefined();
    // Turned, it goes back to its own place.
    current = { ...current, ...withPocketLabel(current, wide, { turned: true }, "label-2") };
    expect(current.labels).toEqual([{ id: "label-1", x: 35, y: 20, text: "Saw", turned: true }]);
    expect(withPocketLabel(current, wide, { text: "" }, "label-2").labels).toEqual([]);
  });
});

describe("the MCP tool's labels", () => {
  const order = numberedPockets(outline.rings);
  const read = (input: unknown) => mcpToolInsertLabels(input, outline.rings, order);

  it("find their pocket by its number", () => {
    const made = read([{ pocket: 1, text: "Pliers" }, { pocket: 2, text: "Driver", turned: true }]);
    expect(labelOfPocket(wide, made)?.text).toBe("Pliers");
    expect(labelOfPocket(upright, made)).toMatchObject({ text: "Driver", turned: true });
    expect(read([{ pocket: 1, text: "A", x: -600, z: 600 }])[0].offset).toEqual({ x: -600, y: 600 });
    expect(read([{ pocket: 1, text: "x".repeat(MAX_TOOL_INSERT_LABEL_LENGTH) }])[0].text).toHaveLength(MAX_TOOL_INSERT_LABEL_LENGTH);
  });

  it("are refused with a reason when something is wrong with them", () => {
    expect(() => read("Pliers")).toThrow(/labels must be/);
    expect(() => read([{ pocket: 1, text: " " }])).toThrow(/labels must be/);
    expect(() => read([{ pocket: 0, text: "A" }])).toThrow(/1 to 2/);
    expect(() => read([{ pocket: 3, text: "A" }])).toThrow(/1 to 2/);
    expect(() => read([{ pocket: 1, text: "A" }, { pocket: 1, text: "B" }])).toThrow(/two labels/);
    expect(() => read([{ pocket: 1, text: "A", x: 4 }])).toThrow(/go together/);
    expect(() => read([{ pocket: 1, text: "A", turned: 1 }])).toThrow(/turned/);
    expect(() => read([{ pocket: 1, text: "x".repeat(MAX_TOOL_INSERT_LABEL_LENGTH + 1) }])).toThrow(/at most 40/);
  });

  it("come back with the pockets' places", () => {
    const answer = mcpToolInsertPockets(outline, settings({ labels: read([{ pocket: 2, text: "Pin", x: -40, z: 0 }]) }), order);
    expect(answer).toHaveLength(2);
    expect(answer[0]).toMatchObject({ pocket: 1, width: 50, depth: 20 });
    expect(answer[0]).not.toHaveProperty("label");
    expect(answer[1]).toMatchObject({ pocket: 2, width: 10, depth: 60, label: "Pin", labelOverlaps: false });
  });

  it("are in the tool's schema within the window's limits", () => {
    const tool = (tools as { name: string; description: string; inputSchema: { properties: Record<string, Record<string, unknown>> } }[]).find((entry) => entry.name === "layerling_create_tool_insert")!;
    const { labels: list, labelSize, labelDepth } = tool.inputSchema.properties;
    expect(list).toMatchObject({ type: "array", maxItems: MAX_TOOL_INSERT_LABELS, items: { required: ["pocket", "text"] } });
    expect(labelSize).toMatchObject({ minimum: 3, maximum: 30 });
    expect(labelDepth).toMatchObject({ minimum: 0.2, maximum: 5 });
    expect(tool.description).toMatch(/pocketPlaces/);
  });
});
