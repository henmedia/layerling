import manifoldModule, { type CrossSection, type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { lightLettersProblemText, sameLightOutline } from "@/lib/editorLightLetters";
import {
  LIGHT_LETTERS_DEFAULTS,
  lightHeightInForm,
  lightLettersStart,
  lightOutlineMeasure,
  mcpLightLettersSettings,
  normalizeLightLettersRecord,
  normalizeLightLettersSettings,
  normalizeLightOutline,
  type LightLettersSettings,
  type LightOutline,
  type LightRing,
} from "@/lib/lightLetters";
import { extractLightTextLines, lightLettersPlan, type LightLettersPlan, type LightPart } from "@/lib/lightLettersPlan";
import { lineLength } from "@/lib/lightLettersPath";
import { isClosedLine, strokeLines, tubeWay, type TubeSettings } from "@/lib/lightLettersTube";
import { mostLengthShown, setLengthUnit } from "@/lib/measurementUnits";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/*
 * Channels for an LED tube (Discussion #3276): the way the tube takes through letters, along outlines and along open lines,
 * bent no tighter than it can be, cut where it has to be, and the channel round it. Seen from above, by the real 2D kernel;
 * the bodies are in tests/e2e/lightLettersTube.e2e.ts.
 */

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  await loadTextFonts();
});

const set = (patch: Partial<LightLettersSettings> = {}): LightLettersSettings => ({ ...LIGHT_LETTERS_DEFAULTS, ...lightLettersStart("channel"), ...patch });
const planOf = (patch: Partial<LightLettersSettings> = {}, outline?: LightOutline) => lightLettersPlan(runtime, set(patch), outline);
const drawn = (patch: Partial<LightLettersSettings>, lines: LightRing[]) => planOf({ source: "outline", way: "outline", ...patch }, normalizeLightOutline({ rings: [], lines })!);
const section = (rings: LightRing[]) => new runtime.CrossSection((rings.length ? rings : [[[0, 0], [0, 0], [0, 0]]]) as [number, number][][], "EvenOdd");
/** A part's added layers less its cuts at one level, as an area. */
function slice(part: LightPart, level: number): CrossSection {
  let area = section([]);
  for (const layer of part.layers) {
    if (level <= layer.from || level >= layer.to) continue;
    area = layer.op === "add" ? area.add(section(layer.rings)) : area.subtract(section(layer.rings));
  }
  return area;
}
const tube = (patch: Partial<TubeSettings> = {}): TubeSettings => ({ width: 6, bend: 10, corners: "round", endRoom: 5, cutStep: 0, ...patch });
/** The least radius of a line: of the circle through a point and the two a bit before and after it. */
function leastRadius(line: LightRing, step = 2) {
  const points: LightRing = [];
  for (let index = 1; index < line.length; index += 1) {
    const [a, b] = [line[index - 1], line[index]];
    const count = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25));
    for (let at = 0; at < count; at += 1) points.push([a[0] + ((b[0] - a[0]) * at) / count, a[1] + ((b[1] - a[1]) * at) / count]);
  }
  const reach = Math.round(step / 0.25);
  let least = Infinity;
  for (let index = reach; index < points.length - reach; index += 1) {
    const [p, q, r] = [points[index - reach], points[index], points[index + reach]];
    const cross = Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    const sides = Math.hypot(q[0] - p[0], q[1] - p[1]) * Math.hypot(r[0] - q[0], r[1] - q[1]) * Math.hypot(r[0] - p[0], r[1] - p[1]);
    if (cross > 1e-9) least = Math.min(least, sides / (2 * cross));
  }
  return least;
}
const corner: LightRing = [[0, 0], [100, 0], [100, 80]];
const circle = (radius: number): LightRing => Array.from({ length: 181 }, (_, index) => {
  const turn = ((index % 180) / 90) * Math.PI;
  return [radius * Math.cos(turn), radius * Math.sin(turn)];
});
const lengths = (plan: LightLettersPlan) => plan.tubes.map((piece) => piece.length);

describe("the way of an LED tube", () => {
  it("goes down the middle of a stroke, from end to end", () => {
    const lines = strokeLines([[[0, 0], [120, 0], [120, 12], [0, 12]]]);
    expect(lines).toHaveLength(1);
    for (const [x, z] of lines[0]) {
      expect(Math.abs(z - 6), `beside x ${x}`).toBeLessThan(0.6);
      expect(x).toBeGreaterThan(-0.1);
      expect(x).toBeLessThan(120.1);
    }
    expect(lineLength(lines[0])).toBeGreaterThan(107);
  });

  it.each(["Multilanguage", "Sans", "Serif", "Rounded", "Monospace", "Script"])("goes to the end of every arm in %s, thinner than its stem or not, and never outside the letter", (font) => {
    for (const letter of "EFLJTCnu") {
      const rings = extractLightTextLines({ ...LIGHT_LETTERS_DEFAULTS, text: letter, font, height: 100 }).flatMap(({ glyphs }) => glyphs.flatMap((glyph) => glyph.rings));
      const lines = strokeLines(rings);
      const span = (of: readonly LightRing[], axis: 0 | 1) => Math.max(...of.flat().map((point) => point[axis])) - Math.min(...of.flat().map((point) => point[axis]));
      // Short of the edge by about half a stroke at either end.
      if (letter !== "J") expect(span(lines, 0), `${letter} across`).toBeGreaterThan(0.45 * span(rings, 0));
      expect(span(lines, 1), `${letter} up`).toBeGreaterThan(0.6 * span(rings, 1));
      const thread = section(rings);
      for (const line of lines) for (let index = 1; index < line.length; index += 1) for (const share of [0.25, 0.5, 0.75]) {
        const [x, z] = [0, 1].map((axis) => line[index - 1][axis] + share * (line[index][axis] - line[index - 1][axis]));
        expect(thread.intersect(section([[[x - 0.05, z - 0.05], [x + 0.05, z - 0.05], [x + 0.05, z + 0.05], [x - 0.05, z + 0.05]]])).area(), `${letter} at ${x}, ${z}`).toBeGreaterThan(0);
      }
    }
  });

  it("round a ring is one closed line", () => {
    const ring = (radius: number) => circle(radius).slice(0, -1);
    const lines = strokeLines([ring(50), ring(38).reverse()]);
    expect(lines).toHaveLength(1);
    expect(isClosedLine(lines[0])).toBe(true);
    expect(lineLength(lines[0])).toBeGreaterThan(2 * Math.PI * 43);
    expect(lineLength(lines[0])).toBeLessThan(2 * Math.PI * 45);
  });

  it("is rounded in a corner as tightly as the tube bends, and no tighter", () => {
    for (const bend of [10, 25, 40]) {
      const way = tubeWay([corner], tube({ bend }));
      expect(way.pieces, `${bend}`).toHaveLength(1);
      expect(way.tight, `${bend}`).toEqual([]);
      expect(leastRadius(way.lines[0], 0.4 * bend), `${bend}`).toBeGreaterThan(0.97 * bend);
      // The arc saves (4 - pi) / 2 of its radius on the way round the corner.
      expect(way.pieces[0].length, `${bend}`).toBeCloseTo(180 - 10 - (2 - Math.PI / 2) * bend, 0);
    }
  });

  it("cut in the corner keeps it sharp, in two pieces that leave room for their wires", () => {
    const way = tubeWay([corner], tube({ corners: "cut" }));
    expect(way.pieces).toHaveLength(2);
    expect(way.ends).toHaveLength(4);
    expect(way.tight).toEqual([]);
    for (const piece of way.pieces) expect(leastRadius(piece.line)).toBe(Infinity);
    const total = way.pieces[0].length + way.pieces[1].length;
    expect(total).toBeLessThan(180 - 4 * 5 + 0.1);
    expect(total).toBeGreaterThan(180 - 4 * 5 - 2 * 6);
  });

  it("cut at a flat tip, as an A has, is cut once, with both sides straight to one point", () => {
    const tip: LightRing = [[-30, 90], [-5, 0], [5, 0], [30, 90]];
    const way = tubeWay([tip], tube({ corners: "cut" }));
    expect(way.pieces).toHaveLength(2);
    expect(way.tight).toEqual([]);
    expect(way.pieces[0].length).toBeCloseTo(way.pieces[1].length, 0);
    const top = way.lines[0].reduce((best, point) => (point[1] < best[1] ? point : best));
    expect(Math.abs(top[0])).toBeLessThan(0.5);
    expect(top[1]).toBeGreaterThan(-6.1);
  });

  it("leaves out a line without a length, such as a dot in a drawing", () => {
    const dot: LightRing = [[5, 5], [5, 5], [5, 5]];
    const line: LightRing = [[0, 0], [90, 0]];
    for (const corners of ["round", "cut"] as const) {
      for (const bend of [0, 10]) {
        expect(tubeWay([dot], tube({ corners, bend })).lines).toEqual([]);
        expect(tubeWay([dot, line], tube({ corners, bend })).pieces).toHaveLength(1);
      }
    }
  });

  it("is red where the sides of a corner are too short for the bend", () => {
    const notch: LightRing = [[0, 0], [30, 0], [30, 30], [55, 30], [55, 0], [85, 0]];
    expect(tubeWay([notch], tube({ bend: 10 })).tight).toEqual([]);
    expect(tubeWay([notch], tube({ bend: 40 })).tight.length).toBeGreaterThan(0);
  });

  it("is red at every kink that is left: two sides beside each other are not straight on", () => {
    // An N: no room for an arc in either of its corners, nor for one round both.
    const letter: LightRing = [[0, 40], [0, 0], [16, 40], [16, 0]];
    for (const bend of [12, 25]) {
      const way = tubeWay([letter], tube({ bend }));
      const loose = way.tight.length + way.crowded.length;
      if (!loose) expect(Math.min(...way.pieces.map(({ line }) => leastRadius(line)))).toBeGreaterThan(0.8 * bend);
    }
    expect(tubeWay([letter], tube({ bend: 25 })).tight.length).toBeGreaterThan(0);
  });

  it("goes round a corner made of several small bends in one arc", () => {
    const bevelled: LightRing = [[0, 0], [60, 0], [64, 1.5], [66.5, 4], [68, 8], [68, 70]];
    const way = tubeWay([bevelled], tube({ bend: 20 }));
    expect(way.tight).toEqual([]);
    expect(leastRadius(way.pieces[0].line)).toBeGreaterThan(17);
  });

  it("ends before a hook shorter than the tube is wide", () => {
    const way = tubeWay([[[0, 0], [80, 0], [80, 3]]], tube({ bend: 20 }));
    expect(way.tight).toEqual([]);
    expect(way.pieces).toHaveLength(1);
  });

  it.each([20, 30, 45, 90])("cut at a sharp corner of %d degrees has a piece in both sides, and none is missing", (degrees) => {
    const turn = (degrees * Math.PI) / 180;
    const way = tubeWay([[[100, 0], [0, 0], [100 * Math.cos(turn), 100 * Math.sin(turn)]]], tube({ corners: "cut" }));
    expect(way.pieces).toHaveLength(2);
    expect(Math.min(...way.pieces.map(({ length }) => length))).toBeGreaterThan(70);
    expect(way.short).toBe(0);
  });

  it("is made of whole lengths between the marks the tube can be cut at", () => {
    for (const cutStep of [25, 33.3]) {
      for (const piece of tubeWay([corner], tube({ cutStep })).pieces) expect(piece.length / cutStep).toBeCloseTo(Math.round(piece.length / cutStep), 6);
    }
  });

  it("runs through where strokes meet, one piece beside the other and never two in one place", () => {
    const way = tubeWay([[[-60, 0], [60, 0]], [[0, 0], [0, 90]]], tube());
    expect(way.crowded).toEqual([]);
    expect(way.pieces).toHaveLength(2);
    const [across, down] = way.pieces[0].length > way.pieces[1].length ? way.pieces : [...way.pieces].reverse();
    expect(across.length).toBeCloseTo(110, 0);
    // The stem ends beside the bar, half a tube away from its middle.
    expect(Math.min(...down.line.map(([, z]) => z))).toBeGreaterThanOrEqual(3);
  });
});

describe("the channel round an LED tube", () => {
  it("is as wide as the tube and its room, its walls as thick and as high as asked", () => {
    const plan = drawn({ height: 120, grip: 0, clearance: 0.2, wall: 1.6, back: 2, tube: 6, tubeHeight: 12, proud: 4 }, [[[0, 0], [120, 0]]]);
    expect(plan.problem).toBeNull();
    const [channel] = plan.parts;
    expect(plan.parts.map(({ role }) => role)).toEqual(["channel"]);
    // 12 mm of tube, 4 of them out of the channel, on a floor of 2.
    expect(channel.top - channel.bottom).toBeCloseTo(10, 6);
    const cut = slice(channel, 6).intersect(section([[[-5, -20], [5, -20], [5, 20], [-5, 20]]]));
    const walls = cut.decompose().map((wall) => wall.bounds()).sort((a, b) => a.min[1] - b.min[1]);
    expect(walls).toHaveLength(2);
    expect(walls[1].min[1] - walls[0].max[1]).toBeCloseTo(6.4, 3);
    for (const wall of walls) expect(wall.max[1] - wall.min[1]).toBeCloseTo(1.6, 3);
  });

  it("presses ribs into the tube as deep as the grip says", () => {
    const at = (grip: number) => slice(drawn({ height: 120, grip, clearance: 0.2 }, [[[0, 0], [120, 0]]]).parts[0], 7).area();
    expect(at(0.3)).toBeGreaterThan(at(0) + 0.5);
  });

  it("has a hole at every end of a piece, at the first one only, or none", () => {
    const holes = (cable: LightLettersSettings["cable"]) => drawn({ height: 100, cable }, [corner]).picture.holes.length;
    expect([holes("every"), holes("first"), holes("none")]).toEqual([2, 1, 0]);
  });

  it("with only bars for a floor is open below, and still one piece", () => {
    const floor = (channelFloor: LightLettersSettings["channelFloor"]) => slice(drawn({ height: 150, channelFloor, cable: "none", grip: 0 }, [[...circle(75)]]).parts[0], 1);
    const [full, bars] = [floor("full"), floor("bars")];
    expect(bars.area()).toBeLessThan(0.75 * full.area());
    expect(full.decompose()).toHaveLength(1);
    expect(bars.decompose()).toHaveLength(1);
  });

  it("refuses a tube that would fall out, and names the most it can stand out", () => {
    const plan = drawn({ tubeHeight: 12, proud: 12 }, [corner]);
    expect(plan.problem).toBe("proud");
    expect(drawn({ tubeHeight: 12, proud: plan.leastDepth }, [corner]).problem).toBeNull();
    expect(drawn({ tubeHeight: 12, proud: plan.leastDepth + 0.5 }, [corner]).problem).toBe("proud");
  });

  it("names the thickest a bar can be behind a channel, which has no housing and no strip", () => {
    const thick = { text: "I", base: "bar", tubeHeight: 12, proud: 0, baseThickness: 15 } as const;
    const plan = planOf(thick);
    expect(plan.problem).toBe("bar");
    expect(plan.leastDepth).toBeCloseTo(14, 6);
    expect(planOf({ ...thick, baseThickness: plan.leastDepth }).problem).toBeNull();
    // Too little of the tube in the channel comes first, and is no fault of the bar.
    expect(planOf({ ...thick, proud: 12 }).problem).toBe("proud");
  });

  it("names what it can be at most so that it works typed in, in inches too", () => {
    setLengthUnit({ units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" });
    try {
      const settings = set({ source: "outline", way: "outline", proud: 12 });
      const text = lightLettersProblemText(drawn(settings, [corner]), settings)!;
      const most = Number(/(\d+\.\d+) in/.exec(text)![1]) * 25.4;
      expect(drawn({ ...settings, proud: most }, [corner]).problem).toBeNull();
    } finally {
      setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
    }
    for (const inchFormat of ["fraction", "decimal"] as const) for (const most of [4, 8, 9.999, 12]) {
      const shown = mostLengthShown(most, { units: "Imperial", scale: "1:1 (inches)", inchFormat });
      expect(shown).toBeLessThanOrEqual(most + 1e-4);
      expect(shown).toBeGreaterThan(most - 0.4);
    }
    expect(mostLengthShown(4, DEFAULT_WORKPLANE_WORKSPACE)).toBeCloseTo(4, 9);
  });

  it("leads a cable from letter to letter, never an opening for a strip it has not", () => {
    const openings = (through: LightLettersSettings["through"]) => planOf({ text: "HI", through, strip: 20 }).picture.openings;
    expect(openings("cable").length).toBeGreaterThan(0);
    expect(openings("strip")).toEqual(openings("cable"));
  });

  it("stands its ribs on the floor that is left between the bars", () => {
    const [part] = drawn({ height: 150, channelFloor: "bars", cable: "every", clearance: 1, grip: 0.5 }, [[[0, 0], [150, 0]]]).parts;
    const [below, above] = [slice(part, 1), slice(part, 3.5)];
    expect(above.subtract(below).area()).toBeLessThan(0.01);
  });

  it("makes a channel for every letter, with no cover and no strip, and says which pieces to cut", () => {
    const plan = planOf({ text: "ON" });
    expect(plan.problem).toBeNull();
    expect(plan.parts.every(({ role }) => role === "channel")).toBe(true);
    expect(plan.parts.map(({ label }) => label)).toEqual(["O", "N"]);
    expect(plan.picture.strip).toEqual([]);
    expect(plan.letters.map(({ fit }) => fit)).toEqual(["all", "all"]);
    expect([...new Set(plan.tubes.map(({ label }) => label))]).toEqual(["O", "N"]);
    expect(plan.stripLength).toBeCloseTo(lengths(plan).reduce((sum, length) => sum + length, 0), 3);
  });

  it("names the height from which on the tube goes everywhere, and from there on it does", () => {
    const [letter] = planOf({ text: "E", way: "outline" }).letters;
    expect(letter.fit).not.toBe("all");
    expect(letter.fitHeight).toBeGreaterThan(100);
    expect(planOf({ text: "E", way: "outline", height: Math.ceil(letter.fitHeight!) }).letters[0].fit).toBe("all");
    expect(planOf({ text: "E", way: "outline", height: Math.floor(letter.fitHeight! * 0.9) }).letters[0].fit).not.toBe("all");
  });

  it.each([
    ["OPEN", "Rounded", 100, 10], ["OPEN", "Rounded", 150, 10], ["OPEN", "Rounded", 200, 10], ["OPEN", "Rounded", 300, 10],
  ] as const)("fits in %s in %s at %d mm", (text, font, height, bend) => {
    const plan = planOf({ text, font, height, bend });
    expect(plan.letters.map(({ fit }) => fit)).toEqual(["all", "all", "all", "all"]);
    expect(plan.withoutTube).toEqual([]);
  });

  it.each([["OPEN", "Sans", 50, 12], ["MNW", "Rounded", 50, 10], ["MNW", "Rounded", 50, 12], ["WAVE", "Serif", 60, 15], ["S2", "Sans", 45, 14]] as const)("fits at the height it names for %s in %s at %d mm, bent to %d", (text, font, height, bend) => {
    const tight = planOf({ text, font, height, bend }).letters.filter(({ fit }) => fit !== "all");
    expect(tight.length).toBeGreaterThan(0);
    const named = Math.max(...tight.map(({ fitHeight }) => fitHeight!));
    expect(planOf({ text, font, height: named, bend }).letters.filter(({ fit }) => fit !== "all")).toEqual([]);
  });

  it("joins channels that touch, such as outlines close together, in one piece", () => {
    const plan = planOf({ text: "OPEN", way: "outline" });
    expect(plan.parts.map(({ label }) => label)).toEqual(["OPEN"]);
    expect(planOf({ text: "OPEN", way: "outline", spacing: 30 }).parts.map(({ label }) => label)).toEqual(["O", "P", "E", "N"]);
  });

  it("is the same round a closed line that crosses itself as round its two halves", () => {
    const eight = (from: number, to: number): LightRing => Array.from({ length: to - from + 1 }, (_, index) => {
      const turn = ((from + index) / 90) * Math.PI;
      return [70 * Math.sin(turn), 35 * Math.sin(2 * turn)];
    });
    const area = (lines: LightRing[]) => slice(drawn({ height: 140, cable: "none", grip: 0, bend: 0 }, lines).parts[0], 1).area();
    expect(area([eight(0, 180)]) / area([eight(0, 90), eight(90, 180)])).toBeCloseTo(1, 2);
  });

  it("follows an open line, which a housing cannot", () => {
    const lines = [corner];
    expect(drawn({ height: 100 }, lines).tubes).toHaveLength(1);
    expect(planOf({ form: "box", source: "outline" }, normalizeLightOutline({ rings: [], lines })!).problem).toBe("lines");
  });

  it("is as large as asked along the longer side of its line, a straight one too", () => {
    for (const [line, height] of [[corner, 200], [[[0, 0], [37, 0]], 90], [[[0, 0], [0, 12]], 300]] as [LightRing, number][]) {
      const points = drawn({ height, corners: "cut", endRoom: 0, bend: 0 }, [line]).picture.letters.flat();
      const reach = (axis: 0 | 1) => Math.max(...points.map((point) => point[axis])) - Math.min(...points.map((point) => point[axis]));
      // The line is as long as asked, the channel goes round its ends: half the tube, its room and a wall on each side.
      expect(Math.max(reach(0), reach(1))).toBeCloseTo(height + 6 + 2 * (0.2 + 1.6), 0);
    }
  });
});

describe("the settings of a channel", () => {
  it("start with a hole at every end, and as it hangs, unless something else is chosen", () => {
    expect(mcpLightLettersSettings({ form: "channel" }, LIGHT_LETTERS_DEFAULTS, () => null)).toMatchObject({ form: "channel", cable: "every", through: "none", layout: "assembled" });
    // Down the middle of letters, along the outline of a shape.
    expect(mcpLightLettersSettings({ form: "channel" }, LIGHT_LETTERS_DEFAULTS, () => null).way).toBe("middle");
    expect(mcpLightLettersSettings({ form: "channel" }, { ...LIGHT_LETTERS_DEFAULTS, source: "outline" }, () => null).way).toBe("outline");
    expect(mcpLightLettersSettings({ form: "channel", way: "middle" }, { ...LIGHT_LETTERS_DEFAULTS, source: "outline" }, () => null).way).toBe("middle");
    expect(mcpLightLettersSettings({ form: "channel", cable: "none", layout: "print" }, LIGHT_LETTERS_DEFAULTS, () => null)).toMatchObject({ cable: "none", layout: "print" });
    // One that is a channel already keeps what was chosen for it.
    expect(mcpLightLettersSettings({ form: "channel", proud: 2 }, set({ cable: "first" }), () => null)).toMatchObject({ cable: "first", proud: 2 });
  });

  it("an older sign without them stays a housing", () => {
    const { form, tube: width, ...older } = LIGHT_LETTERS_DEFAULTS;
    expect([form, width]).toEqual(["box", 6]);
    expect(normalizeLightLettersSettings(older)).toEqual(LIGHT_LETTERS_DEFAULTS);
  });

  it("are kept with the lines they were drawn with, moved round their middle once and never again", () => {
    const kept = normalizeLightLettersRecord({ settings: set({ source: "outline" }), outline: { rings: [], lines: [corner] } })!;
    expect(kept.outline!.lines).toEqual([[[-50, -40], [50, -40], [50, 40]]]);
    expect(normalizeLightLettersRecord(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
    expect(lightOutlineMeasure(kept.outline!, "channel")).toBe(100);
    expect(lightOutlineMeasure(kept.outline!, "box")).toBe(0);
    for (const lines of [[], [[[0, 0]]], [[[0, 0], [NaN, 1]]], [[[3, 3], [3, 3]]], "x"]) expect(normalizeLightOutline({ rings: [], lines }), JSON.stringify(lines)).toBeNull();
  });

  it("stays as large when its form changes, though a channel along a wide line is measured by its longer side", () => {
    const outline: LightOutline = { rings: [[[-50, -10], [50, -10], [50, 10], [-50, 10]]], lines: [[[-50, -10], [50, 10]]] };
    expect(lightHeightInForm(outline, 20, "box", "channel")).toBe(100);
    expect(lightHeightInForm(outline, 100, "channel", "box")).toBe(20);
    expect(lightHeightInForm({ rings: outline.rings }, 33, "box", "channel")).toBe(33);
    expect(lightHeightInForm({ rings: [], lines: outline.lines }, 33, "channel", "box")).toBe(33);
    expect(lightHeightInForm(null, 33, "box", "channel")).toBe(33);
  });

  it("tells a sketch drawn another way from the same one read again", () => {
    const rings: LightRing[] = [[[-5, -5], [5, -5], [5, 5], [-5, 5]]];
    const line: LightRing = [[-5, -5], [5, 5]];
    expect(sameLightOutline({ rings, lines: [line] }, { rings, lines: [[...line].reverse()] })).toBe(true);
    expect(sameLightOutline({ rings: [], lines: [line] }, { rings: [], lines: [line] })).toBe(true);
    expect(sameLightOutline({ rings, lines: [line] }, { rings, lines: [[[-5, -5], [5, -5], [5, 5]]] })).toBe(false);
    expect(sameLightOutline({ rings, lines: [line] }, { rings })).toBe(false);
  });
});

describe("the height named for a tube, with the outlines extracted ahead as the editor does", () => {
  it("is taken from outlines as fine as those at that height", () => {
    const at = (height: number) => extractLightTextLines({ ...LIGHT_LETTERS_DEFAULTS, form: "channel", font: "Script", text: "OPEN", height }).flatMap(({ glyphs }) => glyphs.flatMap((glyph) => glyph.rings.map((ring) => ring.length)));
    expect(at(50)).toEqual(at(182));
  });
});
