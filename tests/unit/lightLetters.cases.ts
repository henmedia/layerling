// The tests of lightLetters.part1.test.ts to part4.test.ts, which share them out via partOfTests.ts.
import manifoldModule, { type CrossSection, type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 21, 60, 61]);
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import {
  LIGHT_LETTER_LIMITS,
  isStoredLightLetters,
  LIGHT_LETTERS_DEFAULTS,
  lightLettersText,
  lightOutlineHeight,
  lightOutlineSize,
  MAX_LIGHT_LETTERS_LINES,
  MAX_LIGHT_LETTERS_TEXT,
  mcpLightLettersSettings,
  normalizeLightLettersRecord,
  normalizeLightLettersSettings,
  normalizeLightOutline,
  type LightLetterNumber,
  type LightLettersSettings,
  type LightOutline,
  type LightRing,
} from "@/lib/lightLetters";
import { insideRings, LIGHT_LIP_WALL, lightLettersPlan, lightLipHeight, MAX_LIGHT_LETTER_PIECES, type LightLettersPlan, type LightPart } from "@/lib/lightLettersPlan";
import { letterPath, lineLength } from "@/lib/lightLettersPath";
import { loadTextFonts, registerCustomFont, resetCustomFontsForTests } from "@/lib/textFonts";

/*
 * Light letters worked out seen from above, by the real 2D kernel: the walls as thick as asked, the covers with their
 * clearance, the openings from letter to letter, the holes, and what the window says about the LED strip. The bodies made
 * of these plans are in tests/e2e/lightLetters.part*.e2e.ts.
 */

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  await loadTextFonts();
});

const set = (patch: Partial<LightLettersSettings> = {}): LightLettersSettings => ({ ...LIGHT_LETTERS_DEFAULTS, ...patch });
const planOf = (patch: Partial<LightLettersSettings> = {}, outline?: LightOutline) => lightLettersPlan(runtime, set(patch), outline);
const section = (rings: LightRing[]) => new runtime.CrossSection((rings.length ? rings : [[[0, 0], [0, 0], [0, 0]]]) as [number, number][][], "EvenOdd");
const grown = (area: CrossSection, by: number) => area.offset(by, "Round", 2, 96);
/** How much of `a` lies outside `b`, in mm². */
const outside = (a: CrossSection, b: CrossSection) => a.subtract(b).area();
const partsOf = (plan: LightLettersPlan, role: LightPart["role"]) => plan.parts.filter((part) => part.role === role);
/** A part's added layers less its cuts at one level, as an area. */
function slice(part: LightPart, level: number): CrossSection {
  let area = section([]);
  for (const layer of part.layers) {
    if (level <= layer.from || level >= layer.to) continue;
    area = layer.op === "add" ? area.add(section(layer.rings)) : area.subtract(section(layer.rings));
  }
  return area;
}
const square = (x: number, z: number, side: number): LightRing => [[x, z], [x + side, z], [x + side, z + side], [x, z + side]];
const boxMiddle = (rings: LightRing[]) => rings.flat().reduce((sum, [x]) => sum + x, 0) / rings.flat().length;
const heart: LightOutline = { rings: [Array.from({ length: 200 }, (_, index): [number, number] => {
  const t = (index / 200) * 2 * Math.PI;
  return [16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];
})] };

describe("the settings of light letters", () => {
  it("take every number of their range as it is, both ends included, and hold anything beyond at the end", () => {
    for (const [key, { min, max }] of Object.entries(LIGHT_LETTER_LIMITS)) {
      const read = (value: unknown) => normalizeLightLettersSettings({ [key]: value })[key as LightLetterNumber];
      expect([read(min), read(max), read(min - 1), read(max + 1)], key).toEqual([min, max, min, max]);
      for (const wrong of [NaN, Infinity, "12", null, undefined, {}]) expect(read(wrong), `${key} ${String(wrong)}`).toBe(LIGHT_LETTERS_DEFAULTS[key as LightLetterNumber]);
    }
  });

  it("stay the same when they are read once more, and a wrong choice gives the usual one", () => {
    const given = set({ text: "Bar\nCafé", height: 63.27, cover: "in", base: "bar", lit: false });
    expect(normalizeLightLettersSettings(given)).toEqual(given);
    expect(normalizeLightLettersSettings({ cover: "glued", base: 3, layout: null, lit: "no", font: "" })).toEqual(LIGHT_LETTERS_DEFAULTS);
    expect(normalizeLightLettersSettings(null)).toEqual(LIGHT_LETTERS_DEFAULTS);
  });

  it("keep a text to its lines and letters", () => {
    expect(lightLettersText("a\r\nb\rc")).toBe("a\nb\nc");
    expect(lightLettersText("x".repeat(500))).toHaveLength(MAX_LIGHT_LETTERS_TEXT);
    expect(lightLettersText(Array.from({ length: 20 }, () => "a").join("\n")).split("\n")).toHaveLength(MAX_LIGHT_LETTERS_LINES);
    // A letter beyond the first 65,536 is never cut in half.
    expect([...lightLettersText("😀".repeat(200))].every((letter) => letter === "😀")).toBe(true);
  });

  it("are kept with their outline, moved round its middle once and never again", () => {
    const outline = normalizeLightOutline({ rings: [square(10, 20, 30)] })!;
    expect(lightOutlineSize(outline)).toEqual({ width: 30, height: 30 });
    expect(outline.rings[0][0]).toEqual([-15, -15]);
    const kept = { settings: set({ source: "outline" }), outline };
    expect(normalizeLightLettersRecord(structuredClone(kept))).toEqual(kept);
    expect(normalizeLightLettersRecord({ settings: set({ source: "outline" }) })).toBeNull();
    expect(normalizeLightLettersRecord({ settings: set() })).toEqual({ settings: set() });
    for (const broken of [null, {}, [], { settings: 3 }]) expect(normalizeLightLettersRecord(broken)).toBeNull();
    for (const rings of [[], [[[0, 0], [1, 1]]], [[[0, 0], [1, NaN], [2, 2]]], [[[0, 0], [5, 0], [9, 0]]], "x"]) expect(normalizeLightOutline({ rings })).toBeNull();
    expect(normalizeLightOutline({ rings: [Array.from({ length: 20_001 }, (_, index) => [index, index % 7])] })).toBeNull();
  });
});

describe("the plan of a sign", () => {
  it("makes a housing and a cover for every letter, the wall as thick as asked", () => {
    for (const wall of [0.8, 1.6, 3]) {
      const plan = planOf({ wall });
      expect(plan.problem).toBeNull();
      expect(plan.letters.map(({ label }) => label)).toEqual(["O", "P", "E", "N"]);
      expect(partsOf(plan, "housing")).toHaveLength(4);
      expect(partsOf(plan, "cover")).toHaveLength(4);
      const letters = section(plan.picture.letters);
      const room = section(plan.picture.room);
      expect(outside(room, grown(letters, -(wall - 0.02))), `wall ${wall}`).toBeLessThan(0.01);
      // And not thicker: what a wall a tenth thicker leaves lies in the room, but for the tips of its corners.
      expect(outside(grown(letters, -(wall + 0.1)), room), `wall ${wall}`).toBeLessThan(0.5);
    }
  });

  it("is closed at the back and open at the front", () => {
    const [o] = partsOf(planOf({ back: 3, cable: "none" }), "housing");
    const solid = slice(o, 1.5).area();
    expect(slice(o, 2.9).area()).toBeCloseTo(solid, 6);
    expect(slice(o, 3.1).area()).toBeLessThan(0.4 * solid);
    expect(slice(o, 24.9).area()).toBeLessThan(0.4 * solid);
  });

  it.each(["on", "in", "fused"] as const)("gives a cover %s the wall its clearance all round, and ribs that press into the wall by the grip", (cover) => {
    for (const clearance of [0, 0.2, 1]) {
      const plan = planOf({ text: "Rä8", cover, clearance, grip: 0.2, wall: 2, cable: "none", through: "none" });
      const lip = lightLipHeight(set({ cover }), 2);
      plan.letters.forEach((_, index) => {
        const inner = plan.parts.find((part) => part.letter === index && part.role === (cover === "fused" ? "back" : "cover"))!;
        const outer = plan.parts.find((part) => part.letter === index && part.role === (cover === "fused" ? "wall" : "housing"))!;
        // The level where the two stand in each other: the free end of the lip, without its ribs, and further in, with them.
        const [bare, ribbed] = cover === "on" ? [25 - lip + 0.5, 25 - lip + 1.5] : cover === "in" ? [23.9, 24.6] : [2 + lip - 0.5, 2 + lip - 1.5];
        const wall = slice(outer, bare);
        expect(grown(slice(inner, bare), clearance - 0.02).intersect(wall).area(), `${cover} ${clearance}`).toBeLessThan(0.05);
        expect(grown(slice(inner, bare), clearance + 0.1).intersect(wall).area()).toBeGreaterThan(1);
        const pressed = slice(inner, ribbed).intersect(slice(outer, ribbed));
        expect(pressed.decompose().length, "ribs").toBeGreaterThanOrEqual(2);
        expect(grown(slice(outer, ribbed), -0.23).intersect(slice(inner, ribbed)).area(), "no deeper than the grip").toBeLessThan(0.05);
      });
    }
    const plain = planOf({ cover, grip: 0, wall: 2, through: "none", cable: "none" });
    const inner = plain.parts.find((part) => part.role === (cover === "fused" ? "back" : "cover"))!;
    expect(inner.layers.length).toBeLessThanOrEqual(2 + Number(cover === "fused"));
  });

  it("says from which wall on a cover in the wall has a ledge to lie on", () => {
    expect(planOf({ text: "I", cover: "in" }).ledgeWall).toBeNull();
    expect(planOf({ text: "I", cover: "on", wall: 0.8 }).ledgeWall).toBeNull();
    expect(planOf({ text: "I", cover: "in", wall: 0.8, clearance: 0.2 }).ledgeWall).toBeCloseTo(1.2, 6);
    expect(planOf({ text: "I", cover: "in", wall: 1.2, clearance: 0.2 }).ledgeWall).toBeNull();
    expect(planOf({ text: "I", cover: "in", wall: 1.6, clearance: 0.8 }).ledgeWall).toBeCloseTo(2.4, 6);
  });

  it("lets the light through the middle of the lip", () => {
    const [cover] = partsOf(planOf({ text: "I" }), "cover");
    const ring = slice(cover, 24);
    const { min, max } = ring.bounds();
    expect(ring.area()).toBeLessThan(0.6 * (max[0] - min[0]) * (max[1] - min[1]));
    expect(outside(ring, grown(ring, -(LIGHT_LIP_WALL / 2 + 0.05)))).toBeGreaterThan(0.95 * ring.area());
  });

  it("keeps the dots with their letters: joined at the back, light coming over", () => {
    for (const text of ["i", "ä", "Ö", "é", ":", "%", "!", "="]) {
      const plan = planOf({ text, height: 160 });
      const [housing] = partsOf(plan, "housing");
      expect(plan.letters, text).toHaveLength(1);
      expect(slice(housing, 1).decompose().length, text).toBe(1);
      expect(slice(housing, 20).decompose().length, text).toBeGreaterThan(1);
      const pieces = section(plan.picture.letters).decompose().length;
      expect(plan.picture.openings.length, text).toBe(pieces - 1);
    }
  });

  it("leads from every letter to the next through both walls, and through no other", () => {
    const plan = planOf({ text: "TYPE AVON", through: "cable" });
    expect(plan.withoutThrough).toEqual([]);
    expect(plan.picture.openings).toHaveLength(plan.letters.length - 1);
    for (const opening of plan.picture.openings) {
      const cut = section([opening]);
      // Each opening ends in the rooms on both of its sides: with the rooms it makes one space.
      expect(section(plan.picture.room).add(cut).decompose().length).toBe(section(plan.picture.room).decompose().length - 1);
      expect(cut.intersect(section(plan.picture.letters)).subtract(section(plan.picture.room)).decompose()).toHaveLength(2);
    }
    // Lines are not joined to one another.
    expect(planOf({ text: "AB\nCD" }).picture.openings).toHaveLength(2);
    expect(planOf({ text: "HILL", through: "none" }).picture.openings).toHaveLength(0);
  });

  it("leaves nothing of a loose back's rim beside an opening that is too thin to print", () => {
    const plan = planOf({ text: "Köln", height: 80, cover: "fused", guide: "none", cable: "none" });
    const level = Math.min(...partsOf(plan, "wall").map(({ bottom }) => bottom)) + 1;
    for (const back of partsOf(plan, "back")) {
      const rim = slice(back, level);
      // What a round nozzle 0.6 mm wide cannot fill: the sharp corners at most.
      const lost = rim.subtract(grown(grown(rim, -0.3), 0.32)).decompose().map((piece) => piece.area());
      expect(Math.max(0, ...lost), back.label).toBeLessThan(0.3);
    }
  });

  it("keeps an opening in a flat housing below the cover, and names the letters where none fits", () => {
    const flat = planOf({ text: "AB", depth: 8, stripHeight: 1, cable: "none", through: "cable", cover: "on" });
    expect(flat.problem).toBeNull();
    for (const part of partsOf(flat, "housing")) for (const layer of part.layers) if (layer.op === "cut" && layer.from === 2) expect(layer.to === 9 || layer.to <= 8 - 1.5 - 0.8 + 1e-9).toBe(true);
    expect(flat.picture.openings).toHaveLength(1);
    expect(flat.withoutThrough).toEqual([]);
    const dots = planOf({ text: "..", height: 60, through: "strip", strip: 20, wall: 0.8, cable: "none" });
    expect(dots.picture.openings).toEqual([]);
    expect(dots.withoutThrough).toEqual(["."]);
  });

  it("puts lines under each other with room between their tails and accents", () => {
    const plan = planOf({ text: "gypsy\nÄÖÜ" });
    const [first, second] = [0, 1].map((line) => plan.parts.filter((part) => part.role === "housing" && plan.letters[part.letter].line === line));
    expect(Math.min(...second.map(({ box }) => box.minZ)) - Math.max(...first.map(({ box }) => box.maxZ))).toBeGreaterThan(5);
    const left = planOf({ text: "WWW\nI", align: "left" });
    const right = planOf({ text: "WWW\nI", align: "right" });
    const small = (made: LightLettersPlan) => made.parts.find((part) => part.label === "I")!.box;
    expect(small(left).minX).toBeCloseTo(left.box.minX, 3);
    expect(small(right).maxX).toBeCloseTo(right.box.maxX, 3);
  });

  it("leaves the words of a line apart and empty lines out", () => {
    expect(planOf({ text: "\n  A  B \n\n" }).letters.map(({ label, line }) => [label, line])).toEqual([["A", 0], ["B", 0]]);
    expect(planOf({ text: "  \n " }).problem).toBe("empty");
    expect(planOf({ source: "outline" }).problem).toBe("empty");
  });
});

describe("the LED strip", () => {
  it("fits everywhere, in some strokes or nowhere, and from the height the plan names on it does", () => {
    const wide = planOf({ text: "E", strip: 8 });
    expect(wide.letters[0]).toMatchObject({ fit: "all", solid: false });
    expect(wide.picture.narrow).toEqual([]);
    const none = planOf({ text: "I", strip: 20 }).letters[0];
    expect(none.fit).toBe("none");
    for (const text of ["E", "S", "%", "W", "g"]) {
      const { fitHeight } = planOf({ text, strip: 14, height: 60 }).letters[0];
      expect(fitHeight, text).toBeGreaterThan(60);
      expect(planOf({ text, strip: 14, height: fitHeight! }).letters[0].fit, text).toBe("all");
      expect(planOf({ text, strip: 14, height: fitHeight! * 0.95 }).letters[0].fit, text).not.toBe("all");
    }
  });

  it.each([["Script", "A&k"], ["Rounded", "SWg"], ["Monospace", "&"]])("fits at the very height that is named, in the %s font too", (font, text) => {
    for (const letter of text) {
      for (const strip of [8, 10, 12]) {
        const { fit, fitHeight } = planOf({ text: letter, font, strip }).letters[0];
        if (fit !== "all" && fitHeight !== null) expect(planOf({ text: letter, font, strip, height: fitHeight }).letters[0].fit, `${letter} ${strip} ${fitHeight}`).toBe("all");
      }
    }
  });

  it("marks the strokes that are too narrow, and not the corners", () => {
    const plan = planOf({ text: "%", height: 100, strip: 10 });
    expect(plan.letters[0].fit).toBe("some");
    const narrow = section(plan.picture.narrow);
    expect(narrow.area()).toBeGreaterThan(100);
    expect(outside(narrow, section(plan.picture.room))).toBeLessThan(0.1);
    expect(planOf({ text: "AVWMN", height: 150 }).picture.narrow).toEqual([]);
  });

  it("on edge along the wall fits thinner strokes, but needs a deeper housing", () => {
    expect(planOf({ text: "S", height: 40, strip: 8 }).letters[0].fit).not.toBe("all");
    expect(planOf({ text: "S", height: 40, strip: 8, stripPlace: "wall" }).letters[0].fit).toBe("all");
    const flat = planOf({ strip: 12, stripPlace: "wall", depth: 12 });
    expect(flat.problem).toBe("shallow");
    expect(planOf({ strip: 12, stripPlace: "wall", depth: flat.leastDepth }).problem).toBeNull();
    expect(planOf({ strip: 12, stripPlace: "wall", depth: flat.leastDepth - 0.5 }).problem).toBe("shallow");
  });

  it("is as long as the way through the strokes", () => {
    const bar = letterPath([square(0, 0, 0).map((_, index): [number, number] => [[0, 100, 100, 0][index], [0, 0, 12, 12][index]])], [[[4, 4], [96, 4], [96, 8], [4, 8]]], 8);
    expect(bar).toHaveLength(1);
    expect(lineLength(bar[0])).toBeGreaterThan(80);
    expect(lineLength(bar[0])).toBeLessThan(100);
    const one = planOf({ text: "I" }).stripLength;
    expect(planOf({ text: "III" }).stripLength).toBeCloseTo(3 * one, -1);
    // Round an O the way is closed and about as long as the middle of its stroke.
    const ring = planOf({ text: "O" });
    expect(ring.picture.strip).toHaveLength(1);
    expect(ring.picture.strip[0][0]).toEqual(ring.picture.strip[0].at(-1));
    const { picture } = planOf({ text: "Sag" });
    for (const line of picture.strip) for (const [x, z] of line) expect(insideRings(picture.room, x, z)).toBe(true);
  });

  it("runs in rows where a shape is wider than one row lights, clear of one another and of the wall", () => {
    const { picture, lightRoom, stripLength } = planOf({ source: "outline", height: 150 }, heart);
    const apart = 1.5 * lightRoom;
    const points = picture.strip.flatMap((line) => line.slice(1).flatMap(([x, z], index): [number, number][] => {
      const [fromX, fromZ] = line[index];
      const steps = Math.ceil(Math.hypot(x - fromX, z - fromZ));
      return Array.from({ length: steps + 1 }, (_, step): [number, number] => [fromX + ((x - fromX) * step) / steps, fromZ + ((z - fromZ) * step) / steps]);
    }));
    const lit = (reach: number) => runtime.CrossSection.union(points.map(([x, z]) => runtime.CrossSection.circle(reach, 24).translate([x, z])));
    // Nothing but the tip is further from a row than two rows light between them.
    const dark = section(picture.room).subtract(lit(0.8 * apart));
    for (const piece of dark.decompose()) expect(piece.bounds().min[1]).toBeGreaterThan(50);
    expect(outside(lit(4), section(picture.room))).toBeLessThan(0.1);
    expect(picture.strip.length).toBeGreaterThan(1);
    expect(stripLength).toBeGreaterThan(400);
    // A shape one row lights has it down the middle, and a deeper housing lights wider ones.
    expect(planOf({ source: "outline", height: 150, depth: 60 }, heart).stripLength).toBeLessThan(250);
    expect(planOf({ text: "I", height: 300 }).stripLength).toBeGreaterThan(1.8 * 300);
  });

  it("says how far the LEDs are from the cover", () => {
    expect(planOf({ depth: 25, back: 2, stripHeight: 2.5 }).lightRoom).toBeCloseTo(20.5, 6);
    expect(planOf({ depth: 25, back: 2, stripHeight: 2.5, cover: "in", coverThickness: 1.5 }).lightRoom).toBeCloseTo(19, 6);
    expect(planOf({ depth: 25, stripHeight: 2.5, base: "plate", baseThickness: 5 }).lightRoom).toBeCloseTo(17.5, 6);
  });

  it.each(["mark", "rails"] as const)("shows its place by a %s that stays clear of the walls", (guide) => {
    const plan = planOf({ text: "OK", guide, cable: "none" });
    const plain = planOf({ text: "OK", cable: "none" });
    const level = guide === "mark" ? 1.8 : 2.5;
    partsOf(plan, "housing").forEach((part, index) => {
      const change = guide === "mark" ? slice(partsOf(plain, "housing")[index], level).subtract(slice(part, level)) : slice(part, level).subtract(slice(partsOf(plain, "housing")[index], level));
      expect(change.area(), part.label).toBeGreaterThan(50);
      expect(outside(change, grown(section(plan.picture.room), -0.45))).toBeLessThan(0.1);
    });
  });
});

describe("what the sign hangs on and what joins it", () => {
  it.each(["screws", "keyholes"] as const)("has %s in the back of every letter with room, clear of walls and cable", (mount) => {
    const plan = planOf({ text: "HOME", height: 140, mount, cable: "every" });
    expect(plan.withoutMount).toEqual([]);
    expect(plan.withoutCable).toEqual([]);
    const holes = section(plan.picture.holes);
    expect(outside(holes, grown(section(plan.picture.room), -0.4))).toBeLessThan(0.05);
    partsOf(plan, "housing").forEach((part) => {
      const cut = section(part.layers[0].rings).subtract(slice(part, 1)).decompose();
      // One or two to hang it, and the cable's.
      expect(cut.length, part.label).toBeGreaterThanOrEqual(2);
      expect(cut.length, part.label).toBeLessThanOrEqual(3);
      if (mount === "keyholes") {
        // The wide end takes a head twice the screw; the slot runs from it towards the top.
        const widest = Math.max(...cut.map((hole) => hole.area()));
        expect(widest).toBeGreaterThan(Math.PI * 4.5 ** 2);
      }
    });
  });

  it("names the letters without room for a hole", () => {
    const plan = planOf({ text: "Ii", height: 40, mount: "keyholes", screw: 8, cable: "every", cableDiameter: 12 });
    expect(plan.withoutMount).toEqual(["I", "i"]);
    expect(plan.withoutCable).toEqual(["I", "i"]);
  });

  it("puts the cable into the first letter of each line, into all, or nowhere", () => {
    const holes = (cable: LightLettersSettings["cable"]) => planOf({ text: "ABC\nDE", cable }).picture.holes.length;
    expect([holes("none"), holes("first"), holes("every")]).toEqual([0, 2, 5]);
  });

  it.each(["bar", "contour", "plate"] as const)("joins all letters to one body by a %s", (base) => {
    for (const text of ["OPEN", "it's 5°", "Hi\nyou"]) {
      const plan = planOf({ text, base, height: 120 });
      const housings = partsOf(plan, "housing");
      expect(housings, text).toHaveLength(1);
      expect(slice(housings[0], 0.8).decompose().length, text).toBe(1);
      expect(partsOf(plan, "cover").length, text).toBe(plan.letters.length);
    }
    const fused = planOf({ text: "Hi", base, cover: "fused" });
    expect(partsOf(fused, "back")).toHaveLength(1);
    expect(slice(partsOf(fused, "back")[0], 0.8).decompose()).toHaveLength(1);
  });

  it("needs a housing at least as deep as the bar behind it is thick", () => {
    expect(planOf({ text: "Hij", base: "bar", baseThickness: 12, depth: 12 }).problem).toBeNull();
    expect(planOf({ text: "Hij", base: "bar", baseThickness: 20, depth: 12 })).toMatchObject({ problem: "shallow", leastDepth: 20 });
    expect(planOf({ text: "Hij", base: "bar", baseThickness: 20, depth: 20, cover: "in", coverThickness: 2 })).toMatchObject({ problem: "shallow", leastDepth: 22 });
  });

  it("starts a line of Hebrew or Arabic at its right", () => {
    const hole = (text: string) => boxMiddle(planOf({ text, cable: "first", mount: "none" }).picture.holes);
    expect(hole("abcd")).toBeLessThan(-50);
    // The built-in font draws these as question marks, in the places the letters have.
    expect(hole("\u05E9\u05DC\u05D5\u05DD")).toBeGreaterThan(50);
    expect(partsOf(planOf({ text: "\u05E9\u05DC\u05D5\u05DD", base: "bar" }), "housing")).toHaveLength(1);
    expect(planOf({ text: "\u05E9\u05DC\u05D5\u05DD" }).withoutThrough).toEqual([]);
  });

  it("takes a thin upright letter for a letter beside Arabic, and a dot for a dot", () => {
    // Letters of a font of one's own, drawn as plain blocks: a stem, a wide one, an Arabic one with a dot over it.
    const block = (x: number, z: number, width: number, height: number) => `m ${x} ${z} l ${x + width} ${z} l ${x + width} ${z + height} l ${x} ${z + height} l ${x} ${z}`;
    const glyph = (width: number, ...blocks: string[]) => ({ ha: width + 200, x_min: 0, x_max: width, o: blocks.join(" ") });
    const beh = glyph(600, block(0, 0, 600, 400), block(250, 500, 100, 100));
    registerCustomFont({ id: "custom:00000000000000b7", name: "Blocks", data: { familyName: "Blocks", resolution: 1000, ascender: 1000, descender: -200, boundingBox: { yMin: -200, yMax: 1000, xMin: 0, xMax: 1500 }, underlinePosition: 0, underlineThickness: 0, glyphs: { " ": { ha: 300, o: "" }, "?": glyph(300, block(0, 0, 300, 700)), H: glyph(500, block(0, 0, 500, 700)), I: glyph(150, block(0, 0, 150, 700)), W: glyph(1400, block(0, 0, 1400, 700)), "\u0628": beh, "\uFE8F": beh } } } as unknown as Parameters<typeof registerCustomFont>[0], true);
    try {
      const plan = planOf({ text: "IW \u0628", font: "custom:00000000000000b7" });
      expect(plan.letters).toHaveLength(3);
      const widths = plan.letters.map((_, index) => plan.parts.find((part) => part.letter === index)!.box).map((box) => Math.round((box.maxX - box.minX) / 10));
      expect(widths[0]).toBeLessThan(widths[2]);
      expect(widths[2]).toBeLessThan(widths[1]);
    } finally {
      resetCustomFontsForTests();
    }
  });

  it("lets a plate reach past the letters by its margin, and a bar not at all", () => {
    const letters = planOf({ text: "OPEN" }).box;
    const plate = planOf({ text: "OPEN", base: "plate", margin: 12 }).box;
    expect(letters.minX - plate.minX).toBeCloseTo(12, 1);
    expect(plate.maxZ - letters.maxZ).toBeCloseTo(12, 1);
    const bar = planOf({ text: "OPEN", base: "bar" });
    expect(bar.box.maxX - bar.box.minX).toBeCloseTo(letters.maxX - letters.minX, 2);
  });
});

describe("places chosen by hand", () => {
  const spot = (kind: "cable" | "mount" | "standScrew" | "standCable", letter: number, x: number, y: number) => ({ kind, letter, x, y });

  it("put the cable where it is wanted, and out through a wall it is dragged onto", () => {
    const inside = planOf({ text: "HI", places: [spot("cable", 1, 0.5, 0.5)] });
    expect(inside.picture.handles.filter(({ kind }) => kind === "cable")).toEqual([expect.objectContaining({ letter: 1 })]);
    const { box } = { box: inside.picture.boxes[1] };
    expect(boxMiddle(inside.picture.holes)).toBeCloseTo((box.minX + box.maxX) / 2, 1);
    const below = planOf({ text: "HI", places: [spot("cable", 1, 0.5, 1)], through: "none" });
    expect(below.picture.holes).toEqual([]);
    expect(below.picture.openings).toHaveLength(1);
    const housing = partsOf(below, "housing")[1];
    // Through the wall above the back, not through the back.
    const wall = section([[[box.minX + 6, box.maxZ - 1], [box.maxX - 6, box.maxZ - 1], [box.maxX - 6, box.maxZ - 0.4], [box.minX + 6, box.maxZ - 0.4]]]);
    expect(slice(housing, 1).intersect(wall).area()).toBeCloseTo(wall.area(), 1);
    expect(slice(housing, 4).intersect(wall).area()).toBeLessThan(wall.area() - 1);
  });

  it("put the holes to hang it on where they are wanted, and nowhere else", () => {
    const plan = planOf({ text: "HOME", height: 140, mount: "screws", places: [spot("mount", 0, 0.12, 0.3), spot("mount", 3, 0.12, 0.8)], cable: "none" });
    expect(plan.picture.handles.map(({ letter }) => letter)).toEqual([0, 3]);
    expect(plan.picture.holes).toHaveLength(2);
    // A place where no screw fits goes to the nearest one where it does.
    const outside = planOf({ text: "I", height: 140, mount: "keyholes", places: [spot("mount", 0, 0, 0)], cable: "none" });
    expect(outside.withoutMount).toEqual([]);
    expect(outside.picture.holes.length).toBeGreaterThan(0);
    // On a plate they go beside the letters too.
    const beside = planOf({ text: "I", base: "plate", margin: 40, mount: "screws", places: [spot("mount", 0, 0.5, 0.5)], cable: "none" });
    expect(beside.picture.handles).toHaveLength(1);
  });

  it("put the screws and the cable of a socket, the cable to the nearest side", () => {
    const base = { text: "HI", stand: "whole", standScrews: true } as const;
    const plan = planOf({ ...base, places: [spot("standScrew", -1, 0.5, 0.1), spot("standCable", -1, 1, 0.5)] });
    const [stand] = plan.picture.stands;
    expect(stand.screws).toHaveLength(1);
    expect(stand.exits).toEqual([expect.objectContaining({ x: stand.box.maxX })]);
    expect(planOf({ ...base }).picture.stands[0].screws).toHaveLength(2);
    expect(planOf({ ...base, standCable: false }).picture.stands[0].exits).toEqual([]);
    expect(planOf({ ...base, standDepth: 30 }).standsWithoutScrews).toBe(1);
  });

  it("are kept, and anything that is no place is left out or refused by name", () => {
    const places = [spot("cable", 0, 0, 1)];
    expect(normalizeLightLettersSettings({ places: [...places, spot("cable", 0, 2, 0), null, { kind: "door", letter: 0, x: 0, y: 0 }] }).places).toEqual(places);
    expect(mcpLightLettersSettings({ places, stand: "linked", standScrews: true }, LIGHT_LETTERS_DEFAULTS, () => null)).toMatchObject({ places, stand: "linked", standScrews: true });
    expect(() => mcpLightLettersSettings({ places: [spot("cable", 0, 1.1, 0)] }, LIGHT_LETTERS_DEFAULTS, () => null)).toThrow("places must be");
    expect(() => mcpLightLettersSettings({ standCable: "no" }, LIGHT_LETTERS_DEFAULTS, () => null)).toThrow("standCable must be true or false");
  });
});

describe("the feet of a sign", () => {
  it("leave a wall between their slots and the sides of a socket, however close the letters stand", () => {
    const wall = 2.4;
    const slotReach = 2.4 + LIGHT_LETTERS_DEFAULTS.clearance;
    for (const stand of ["each", "linked", "whole"] as const) {
      for (const text of ["AVA", "BAR", "ill"]) {
        for (const height of [30, 80]) {
          const plan = planOf({ text, height, stand });
          for (const { box, slots } of plan.picture.stands) {
            const spans = slots.map((ring) => ring.map(([x]) => x)).map((xs) => [Math.min(...xs) - slotReach, Math.max(...xs) + slotReach]).sort((a, b) => a[0] - b[0]);
            const label = `${stand} ${text} ${height}`;
            expect(slots.length, label).toBeGreaterThan(0);
            spans.forEach(([from, to], index) => {
              expect(from - (index ? spans[index - 1][1] : box.minX), label).toBeGreaterThan(wall - 0.01);
              expect(box.maxX - to, label).toBeGreaterThan(wall - 0.01);
            });
          }
        }
      }
    }
    // Where there is no room for a foot under every letter, the sign says which ones only rest on it.
    expect(planOf({ text: "ill", height: 30, stand: "each" }).withoutFoot).toEqual(["l"]);
    expect(planOf({ text: "ill", height: 30, stand: "each" }).picture.stands).toHaveLength(2);
    expect(planOf({ text: "ill", height: 30, stand: "each", spacing: 60 }).withoutFoot).toEqual([]);
  });

  it("keep clear of the dovetails that join the sockets", () => {
    for (const standDepth of [20, 70, 150]) {
      const plan = planOf({ text: "HI", stand: "linked", standDepth });
      const [first] = partsOf(plan, "stand");
      const slot = Math.max(...first.layers.filter(({ turned }) => !turned).map(({ to }) => to));
      const tail = first.layers.filter(({ op, turned }) => op === "add" && turned)[1].rings[0].map(([, z]) => z);
      expect(Math.min(...tail) - slot).toBeGreaterThan(2);
      expect(first.box.maxZ - Math.max(...tail)).toBeGreaterThan(2);
    }
  });

  it("stand under the middle of a letter, or under both legs, and take the cable down", () => {
    const feet = (text: string) => planOf({ text, stand: "whole", cable: "none" }).picture.stands[0].slots.length;
    expect(feet("O")).toBe(1);
    expect(feet("A")).toBe(2);
    expect(feet("T")).toBe(1);
    expect(planOf({ text: "OPEN", stand: "whole" }).withoutFootWay).toEqual([]);
    expect(planOf({ text: "I", height: 40, font: "Serif", cableDiameter: 12, stand: "whole" }).withoutFootWay).toEqual(["I"]);
    // One body of letters is held at its ends.
    expect(planOf({ text: "OPEN", stand: "linked", base: "plate" }).picture.stands).toHaveLength(1);
  });

  it("belong to the last line, each socket for its own letter", () => {
    const plan = planOf({ text: "AB\nCDE", stand: "each" });
    expect(plan.picture.stands.map(({ letter }) => letter)).toEqual([2, 3, 4]);
    const boxes = plan.picture.stands.map(({ box }) => box);
    boxes.slice(1).forEach((box, index) => expect(box.minX - boxes[index].maxX).toBeCloseTo(1, 3));
  });
});

describe("a sign from an outline", () => {
  it("is as high as asked, its pieces one letter each", () => {
    const plan = planOf({ source: "outline", height: 120 }, heart);
    expect(plan.box.maxZ - plan.box.minZ).toBeCloseTo(120, 1);
    expect(plan.letters).toHaveLength(1);
    expect(plan.letters[0].label).toBe("1");
    const two = normalizeLightOutline({ rings: [square(0, 0, 30), square(50, 0, 30), square(8, 8, 10).reverse()] })!;
    const pieces = planOf({ source: "outline", height: 90 }, two);
    expect(pieces.letters).toHaveLength(2);
    expect(section(pieces.picture.letters).area()).toBeCloseTo((2 * 900 - 100) * 9, 0);
  });

  it("is solid where its parts lie over one another, and where it is drawn twice", () => {
    const cross = normalizeLightOutline({ rings: [[[40, 5], [60, 5], [60, 95], [40, 95]], [[5, 40], [95, 40], [95, 60], [5, 60]]] })!;
    const plan = planOf({ source: "outline", height: 90 }, cross);
    expect(plan.letters).toHaveLength(1);
    expect(section(plan.picture.letters).area()).toBeCloseTo(2 * 90 * 20 - 400, 0);
    const twice = planOf({ source: "outline", height: 60 }, normalizeLightOutline({ rings: [square(0, 0, 30), square(0, 0, 30)] })!);
    expect(twice.problem).toBeNull();
    expect(section(twice.picture.letters).area()).toBeCloseTo(3600, 0);
  });

  it("starts at its own height, or at the nearest one a sign can have", () => {
    expect([14, 15, 120.04, 1000, 2500].map(lightOutlineHeight)).toEqual([15, 15, 120, 1000, 1000]);
  });

  it("refuses more pieces than a sign can have, and an outline too thin for a room", () => {
    const many = normalizeLightOutline({ rings: Array.from({ length: MAX_LIGHT_LETTER_PIECES + 1 }, (_, index) => square((index % 20) * 10, Math.floor(index / 20) * 10, 6)) })!;
    expect(planOf({ source: "outline", height: 300 }, many).problem).toBe("large");
    expect(planOf({ text: "OPEN", height: 15, wall: 3 }).problem).toBe("solid");
  });
});

describe("light letters over MCP", () => {
  type Tool = { name: string; description: string; inputSchema: { properties: Record<string, { type?: string; minimum?: number; maximum?: number; enum?: string[] }> } };
  const tool = (tools as Tool[]).find((entry) => entry.name === "layerling_create_light_letters")!;
  const fontOf = (name: string) => (name === "Serif" ? "Serif" : null);

  it("offers every setting of the window, within the same limits", () => {
    const { properties } = tool.inputSchema;
    for (const key of Object.keys(LIGHT_LETTERS_DEFAULTS).filter((name) => name !== "source")) {
      expect(properties[key], key).toBeDefined();
      const limits = LIGHT_LETTER_LIMITS[key as LightLetterNumber];
      if (limits) expect([properties[key].minimum, properties[key].maximum], key).toEqual([limits.min, limits.max]);
    }
    for (const choice of ["form", "way", "corners", "channelFloor", "align", "cover", "stripPlace", "guide", "cable", "through", "mount", "base", "stand", "layout"] as const) {
      for (const option of properties[choice].enum!) expect(normalizeLightLettersSettings({ [choice]: option })[choice], choice).toBe(option);
    }
  });

  it("takes the documented range exactly and refuses anything else by name", () => {
    for (const [key, { min, max }] of Object.entries(LIGHT_LETTER_LIMITS)) {
      for (const value of [min, max]) expect(mcpLightLettersSettings({ [key]: value }, LIGHT_LETTERS_DEFAULTS, fontOf)[key as LightLetterNumber]).toBe(value);
      for (const value of [min - 0.01, max + 0.01, NaN, "5"]) expect(() => mcpLightLettersSettings({ [key]: value }, LIGHT_LETTERS_DEFAULTS, fontOf), `${key} ${value}`).toThrow(key);
    }
    expect(() => mcpLightLettersSettings({ cover: "glued" }, LIGHT_LETTERS_DEFAULTS, fontOf)).toThrow("cover must be on, in, fused or none");
    expect(() => mcpLightLettersSettings({ lit: 1 }, LIGHT_LETTERS_DEFAULTS, fontOf)).toThrow("lit");
    expect(() => mcpLightLettersSettings({ text: "  " }, LIGHT_LETTERS_DEFAULTS, fontOf)).toThrow("text");
    expect(() => mcpLightLettersSettings({ text: "x".repeat(81) }, LIGHT_LETTERS_DEFAULTS, fontOf)).toThrow("80");
    expect(mcpLightLettersSettings({ text: "x".repeat(80) }, LIGHT_LETTERS_DEFAULTS, fontOf).text).toHaveLength(80);
    expect(() => mcpLightLettersSettings({ font: "Nobody's" }, LIGHT_LETTERS_DEFAULTS, fontOf)).toThrow("font");
    expect(mcpLightLettersSettings({ font: "Serif" }, LIGHT_LETTERS_DEFAULTS, fontOf).font).toBe("Serif");
  });

  it("changes only what is given on a sign that is there", () => {
    const before = set({ text: "Bar", cover: "in", height: 70, source: "outline" });
    expect(mcpLightLettersSettings({ depth: 30 }, before, fontOf)).toEqual({ ...before, depth: 30 });
    // New words make a sign of an outline one of text.
    expect(mcpLightLettersSettings({ text: "Pub" }, before, fontOf)).toEqual({ ...before, text: "Pub", source: "text" });
  });
});

describe("light letters: what a review found", () => {
  it("refuses an outline far wider than high", () => {
    const flat = { rings: [[[0, 0], [10000, 0], [10000, 0.001], [0, 0.001]]] };
    expect(normalizeLightOutline(flat)).toBeNull();
  });

  it("takes a file's settings only as layerling writes them", () => {
    expect(isStoredLightLetters({ settings: {} })).toBe(true);
    expect(isStoredLightLetters({ settings: { ...LIGHT_LETTERS_DEFAULTS } })).toBe(true);
    expect(isStoredLightLetters({ settings: { places: [{ kind: "evil" }] } })).toBe(false);
    expect(isStoredLightLetters({ settings: { source: "evil" } })).toBe(false);
    expect(isStoredLightLetters({ settings: { height: -999 } })).toBe(false);
    expect(isStoredLightLetters({ settings: { text: "A".repeat(100_000) } })).toBe(false);
    expect(isStoredLightLetters({ settings: { source: "text" }, outline: { rings: "no" } })).toBe(false);
  });

  it("makes a letter solid whose push-in cover would be nothing", () => {
    expect(planOf({ text: "I", height: 15, wall: 0.8, clearance: 1, cover: "in" }).problem).toBe("solid");
    const open = planOf({ text: "OPEN", height: 15, wall: 0.8, clearance: 1, cover: "in" });
    const covered = open.parts.filter((part) => part.role === "cover").length;
    expect(covered).toBe(open.letters.filter((letter) => !letter.solid).length);
  });

  it("keeps the openings free where a bar is thicker than the back", () => {
    const made = planOf({ text: "OO", cover: "fused", base: "bar", through: "cable", back: 2, baseThickness: 3 });
    const back = made.parts.find((part) => part.role === "back")!;
    expect(back.layers.some((layer) => layer.op === "cut" && layer.from === 2 && layer.to > 4)).toBe(true);
  });
});

describe("a sign on a stand at the edges of its settings", () => {
  const rect = (minX: number, minZ: number, maxX: number, maxZ: number): LightRing => [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]];
  const spot = (kind: "cable" | "mount" | "standScrew" | "standCable", letter: number, x: number, y: number) => ({ kind, letter, x, y });
  /** An emblem above a wide arch, an emblem in a bowl, and a piece between the two legs of another one. */
  const ARCH: LightOutline = { rings: [rect(-15, -60, 15, -30), [[-60, 0], [-60, -25], [60, -25], [60, 0], [40, 0], [40, -10], [-40, -10], [-40, 0]]] };
  const BOWL: LightOutline = { rings: [[[-50, 0], [-50, -50], [-35, -50], [-35, -15], [35, -15], [35, -50], [50, -50], [50, 0]], rect(-15, -50, 15, -25)] };
  const GATE: LightOutline = { rings: [[[-50, -50], [50, -50], [50, 0], [35, 0], [35, -35], [-35, -35], [-35, 0], [-50, 0]], rect(-15, -25, 15, 0)] };

  /** What is wrong with a sign as solids: parts in two pieces, parts in one another, parts below the ground. */
  const faultsOf = (plan: LightLettersPlan): string[] => {
    const made: { delete(): void }[] = [];
    const keep = <T extends { delete(): void }>(one: T): T => {
      made.push(one);
      return one;
    };
    const faults: string[] = [];
    try {
      const solids = plan.parts.map((part) => {
        let body = keep(runtime.Manifold.union([]));
        for (const layer of part.layers) {
          const rings = layer.turned ? layer.rings.map((ring) => ring.map(([x, level]): [number, number] => [x, -level]).reverse()) : layer.rings;
          const flat = keep(new runtime.CrossSection(rings as [number, number][][], "EvenOdd"));
          if (flat.isEmpty()) continue;
          const straight = keep(flat.extrude(layer.to - layer.from));
          const pulled = layer.turned ? keep(keep(straight.rotate([-90, 0, 0])).translate([0, layer.from, 0])) : keep(straight.translate([0, 0, layer.from]));
          body = keep(layer.op === "add" ? body.add(pulled) : body.subtract(pulled));
        }
        return { part, name: `${part.role} ${part.letter}`, body };
      });
      const table = Math.max(...plan.parts.filter(({ role }) => role === "stand").map(({ box }) => box.maxZ));
      for (const { part, name, body } of solids) {
        if (body.isEmpty()) faults.push(`${name} is empty`);
        else if (body.boundingBox().max[1] > table + 1e-6) faults.push(`${name} is below the table`);
        const pieces = body.decompose().map(keep).filter((piece) => piece.volume() > 0.01).length;
        if ((part.role === "housing" || part.role === "back" || part.role === "stand") && pieces !== 1) faults.push(`${name} is in ${pieces} pieces`);
      }
      solids.forEach((one, index) => solids.slice(index + 1).forEach((other) => {
        const volume = keep(one.body.intersect(other.body)).volume();
        if (volume > 0.1) faults.push(`${one.name} and ${other.name} share ${volume.toFixed(2)} mm³`);
      }));
    } finally {
      new Set(made).forEach((one) => one.delete());
    }
    return faults;
  };
  const wallsLeft = (plan: LightLettersPlan, play: number) => plan.picture.stands.map(({ box, slots }) => {
    const xs = slots.flatMap((ring) => ring.map(([x]) => x));
    return Math.min(Math.min(...xs) - box.minX, box.maxX - Math.max(...xs)) - 2.4 - play;
  });

  it.each([
    ["text I", { text: "I" }, undefined],
    ["text OPEN", { text: "OPEN" }, undefined],
    ["an emblem above an arch", { source: "outline" }, ARCH],
    ["an emblem in a bowl", { source: "outline" }, BOWL],
    ["a piece in a gate", { source: "outline" }, GATE],
  ] as [string, Partial<LightLettersSettings>, LightOutline | undefined][])("%s: no part runs into another one, none falls apart", (_name, subject, outline) => {
    const extremes: Partial<LightLettersSettings>[] = [{}, { height: 20, cableDiameter: 20 }, { height: 30, wall: 3 }, { clearance: 0 }, { clearance: 0.05 }, { height: 60, standDepth: 20, standHeight: 15, screw: 8 }];
    const faults: string[] = [];
    let signs = 0;
    for (const kind of [{ stand: "each" }, { stand: "linked" }, { stand: "whole" }, { stand: "whole", base: "bar" }, { stand: "whole", base: "plate" }] as Partial<LightLettersSettings>[]) {
      extremes.forEach((extreme, index) => {
        const patch = { ...subject, ...kind, ...extreme, cover: (["on", "in", "fused"] as const)[index % 3], grip: 0, standScrews: true, mount: "keyholes", cable: "every" } as const;
        const plan = planOf(patch, outline);
        if (plan.problem) return;
        signs += 1;
        faults.push(...faultsOf(plan).map((fault) => `${JSON.stringify({ ...kind, ...extreme })}: ${fault}`));
        for (const wall of wallsLeft(plan, extreme.clearance ?? LIGHT_LETTERS_DEFAULTS.clearance)) if (wall < 2.39) faults.push(`${JSON.stringify({ ...kind, ...extreme })}: a wall of ${wall.toFixed(2)} mm beside a slot`);
      });
    }
    expect(signs).toBeGreaterThan(15);
    expect(faults).toEqual([]);
  }, 60_000);

  it("a narrow letter with a thick cable keeps the side walls of its socket", () => {
    const plan = planOf({ text: "I", height: 20, cableDiameter: 20, stand: "whole" });
    expect(Math.min(...wallsLeft(plan, LIGHT_LETTERS_DEFAULTS.clearance))).toBeGreaterThan(2.39);
  });

  it("letters whose feet stand between one another share a socket, and one that hangs over the others has none", () => {
    for (const stand of ["each", "linked"] as const) {
      const gate = planOf({ source: "outline", stand }, GATE);
      expect(gate.picture.stands.map(({ slots }) => slots.length)).toEqual([3]);
      expect(gate.withoutFoot).toEqual([]);
      const arch = planOf({ source: "outline", stand }, ARCH);
      expect(arch.picture.stands).toHaveLength(1);
      expect(arch.withoutFoot).toHaveLength(1);
    }
  });

  it.each([["plate", 8], ["plate", 30], ["contour", 8], ["contour", 30]] as const)("keyholes on a %s with %s mm margin keep their slots off the letters and within it", (base, margin) => {
    // Below the arm of the T and beside the stem of the L there is plate to hang it by.
    const patch = { text: "TL", height: 120, base, margin, mount: "keyholes", cable: "none", spacing: 20 } as const;
    const bare = planOf({ ...patch, mount: "none" });
    const plate = section(bare.picture.base);
    const walls = section(bare.picture.letters).subtract(section(bare.picture.room));
    for (const letter of [0, 1]) {
      for (let row = 0; row <= 10; row += 1) {
        for (const x of [0, 0.1, 0.5, 0.9, 1]) {
          const plan = planOf({ ...patch, places: [spot("mount", letter, x, row / 10)] });
          const hole = new runtime.CrossSection(plan.picture.holes as [number, number][][], "NonZero");
          expect(plan.picture.handles).toHaveLength(1);
          expect(hole.intersect(walls).area(), `${letter} ${x} ${row}`).toBeLessThan(1e-3);
          expect(outside(hole, plate), `${letter} ${x} ${row}`).toBeLessThan(1e-3);
        }
      }
    }
  });

  it("a cable that goes out through a wall stays clear of the letter beside it", () => {
    for (const base of ["plate", "letters"] as const) {
      const patch = { text: "HI", height: 60, spacing: -10, base, mount: "none" } as const;
      for (let row = 0; row <= 10; row += 1) {
        const plan = planOf({ ...patch, through: "none", places: [spot("cable", 0, 1, row / 10)] });
        const other = section(plan.picture.letters).intersect(section([rect(plan.picture.boxes[1].minX, -500, plan.picture.boxes[1].maxX, 500)]));
        const ways = plan.picture.openings.length ? section(plan.picture.openings) : section([]);
        expect(ways.intersect(other).area(), `${base} ${row}`).toBeLessThan(1e-3);
        expect(plan.picture.handles.filter(({ kind }) => kind === "cable")).toHaveLength(1);
      }
    }
  });

  it("a cable dropped on a hole to hang by goes beside it, not out through the wall", () => {
    const mount = planOf({ text: "I", height: 200, mount: "screws", cable: "none", places: [spot("mount", 0, 0.5, 0.3)] });
    expect(mount.picture.handles).toHaveLength(1);
    const both = planOf({ text: "I", height: 200, mount: "screws", cable: "first", places: [spot("mount", 0, 0.5, 0.3), spot("cable", 0, 0.5, 0.3)] });
    expect(both.picture.openings).toEqual([]);
    expect(both.picture.holes).toHaveLength(2);
    const [one, other] = both.picture.holes.map((ring) => new runtime.CrossSection([ring] as [number, number][][], "NonZero"));
    expect(one.intersect(other).area()).toBe(0);
  });

  it("the screws and the cable of a stand stay when the letters are joined or the text gets shorter", () => {
    const places = [spot("standScrew", 0, 0.5, 0.1), spot("standScrew", 1, 0.5, 0.1), spot("standCable", 1, 0.5, 1)];
    const each = planOf({ text: "HI", stand: "each", standScrews: true, places });
    expect(each.picture.stands.map(({ screws }) => screws.length)).toEqual([1, 1]);
    for (const base of ["bar", "plate", "contour"] as const) {
      const [stand] = planOf({ text: "HI", stand: "each", standScrews: true, places, base }).picture.stands;
      expect(stand.screws, base).toHaveLength(2);
      expect(stand.exits, base).toEqual([expect.objectContaining({ z: stand.box.maxZ })]);
    }
    // Only places of letters that are gone are left: the sign finds them itself again.
    const [shorter] = planOf({ text: "H", stand: "each", standScrews: true, places: places.slice(1) }).picture.stands;
    expect(shorter.screws.length).toBeGreaterThan(0);
    expect(shorter.exits).toHaveLength(1);
  });

  it("one letter alone with a bar wider than it is high stands by itself, without the bar", () => {
    for (const subject of [{ text: "A" }, { text: "O" }, { source: "outline" }] as Partial<LightLettersSettings>[]) {
      for (const stand of ["none", "each", "linked", "whole"] as const) {
        for (const cover of ["on", "in", "fused"] as const) {
          const patch = { ...subject, stand, cover, height: 60, grip: 0 };
          const name = `${subject.text ?? "a heart"}, ${stand}, ${cover}`;
          const plan = planOf({ ...patch, base: "bar", barWidth: 99 }, heart);
          expect(plan, name).toEqual(planOf({ ...patch, barWidth: 99 }, heart));
          expect(partsOf(plan, "stand"), name).toHaveLength(stand === "none" ? 0 : 1);
          if (stand !== "none") expect(faultsOf(plan), name).toEqual([]);
        }
      }
    }
  });

  it("a letter without room for light gets no recess and no cover in its wall", () => {
    const plan = planOf({ text: "OPEN", height: 30, wall: 3, cover: "in" });
    const solid = plan.letters.flatMap((letter, index) => (letter.solid ? [index] : []));
    expect(solid.length).toBeGreaterThan(0);
    expect(solid.length).toBeLessThan(4);
    for (const index of solid) {
      expect(partsOf(plan, "cover").some(({ letter }) => letter === index)).toBe(false);
      const housing = partsOf(plan, "housing")[index];
      expect(slice(housing, LIGHT_LETTERS_DEFAULTS.depth - 0.5).area()).toBeCloseTo(slice(housing, 1).area(), 1);
    }
    expect(partsOf(plan, "cover")).toHaveLength(4 - solid.length);
  });
});
