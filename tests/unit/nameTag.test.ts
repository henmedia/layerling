import manifoldModule, { type CrossSection, type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { guideChapterForShape, guideHref, guideSectionForShape } from "@/lib/guideLinks";
import { addTextLayer, MIN_NAME_TAG_LAYERS, NAME_TAG_GAP, NAME_TAG_LAYERS, NAME_TAG_LETTER_SIZE, removeTextLayer, textBaselineKeepShift, textLetterSize, textLetterSizePatch, textShrinkPatch } from "@/lib/nameTag";
import { libraryShapeAssets, nameTagAsset, parseDroppedShapeAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { textFillComponents, textHasFill } from "@/lib/textFill";
import { DEFAULT_NARROWER_WIDTH, TEXT_FILL_CHOICES, textFillChoice, textOffsetAsFill, textStrokeForChoice, type TextFillChoice } from "@/lib/textFillChoice";
import { loadTextFonts } from "@/lib/textFonts";
import { createTextGeometry, textFillPatch, textGlyphShapes } from "@/lib/textGeometry";
import { DEFAULT_TEXT_LAYERS, MAX_TEXT_LAYERS, nameTagOffsets, textLayerShapes, textLayersOf, type TextLayer } from "@/lib/textLayers";
import type { SketchStroke, WorkplaneShape } from "@/types/layerling";

// #215: the name tag panel - letter size, "+" / "–" and the andere Programme fill list - on top of the layers of textLayers.
let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  await loadTextFonts();
});

const text = (overrides: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "t", name: "Text", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 60, depth: 20, height: 1.2, size: 60, text: "Name", font: "Sans", ...overrides,
});

const sized = (shape: WorkplaneShape, size: number) => ({ ...shape, ...textLetterSizePatch(shape, size) });

/** A layer's outline as Manifold sees it, in the world's x/z: the fill path where it has one, else the glyphs. */
function outline(shape: WorkplaneShape, made: CrossSection[]): CrossSection {
  const keep = (section: CrossSection) => {
    made.push(section);
    return section;
  };
  let rings: [number, number][][];
  if (textHasFill(shape)) {
    rings = textFillComponents(runtime, shape)!.flatMap(({ outer, holes }) => [outer, ...holes]).map((ring) => ring.map((point) => [point.x, point.z] as [number, number]));
  } else {
    const glyphs = textGlyphShapes(shape)!;
    rings = glyphs.glyphs.flatMap(({ glyph, map }) => {
      const sampled = glyph.extractPoints(glyphs.curveSegments);
      return [sampled.shape, ...sampled.holes].map((ring) => ring.map((point) => map(point)).map((point) => [point.x, point.z] as [number, number]));
    });
  }
  return keep(keep(new runtime.CrossSection(rings, "EvenOdd")).translate([shape.x, shape.z]));
}

function bounds(section: CrossSection) {
  const { min, max } = section.bounds();
  return { width: max[0] - min[0], depth: max[1] - min[1] };
}

describe("letter size (#215)", () => {
  it("is the height of the capitals, measured on the letters themselves", () => {
    for (const size of [8, 12, 25]) {
      const made: CrossSection[] = [];
      const letters = outline(sized(text({ text: "HI" }), size), made);
      // H and I stand on the baseline and reach the cap height: their outline is exactly that tall.
      expect(bounds(letters).depth).toBeCloseTo(size, 2);
      made.forEach((section) => section.delete());
    }
  });

  it("reads back what was set, and other words or fonts keep it", () => {
    for (const words of ["Anna", "Benjamin", "Zoë", "W"]) {
      for (const font of ["Sans", "Serif", "Rounded"]) {
        const shape = sized(text({ text: words, font }), 12);
        expect(textLetterSize(shape)).toBeCloseTo(12, 6);
      }
    }
    // The capital N of "Name" is the tallest letter of the word: the outline is 12 mm plus at most the overshoot of a and e.
    const made: CrossSection[] = [];
    const name = bounds(outline(sized(text(), 12), made));
    expect(name.depth).toBeGreaterThanOrEqual(12 - 1e-6);
    expect(name.depth).toBeLessThan(12.4);
    made.forEach((section) => section.delete());
  });

  it("follows a box pulled by hand, as the letters do", () => {
    // 60 x 20 is wider than "HI" needs: the depth decides, H is 20 mm tall.
    const made: CrossSection[] = [];
    const shape = text({ text: "HI", width: 60, depth: 20 });
    expect(textLetterSize(shape)).toBeCloseTo(bounds(outline(shape, made)).depth, 2);
    made.forEach((section) => section.delete());
  });
});

describe("letter size on a plain text (#215)", () => {
  it("30 makes the capital H 30 mm from above and leaves the height alone", () => {
    const made: CrossSection[] = [];
    const plain = text({ text: "HI", width: 86, depth: 28, height: 10 });
    const patch = textLetterSizePatch(plain, 30);
    expect(patch.height).toBeUndefined();
    const next = { ...plain, ...patch };
    expect(next.height).toBe(10);
    expect(bounds(outline(next, made)).depth).toBeCloseTo(30, 2);
    // The display body too: 30 mm deep from above, 10 mm thick.
    const geometry = createTextGeometry(next);
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.max.z - geometry.boundingBox!.min.z).toBeCloseTo(30, 2);
    expect(geometry.boundingBox!.max.y - geometry.boundingBox!.min.y).toBeCloseTo(10, 6);
    made.forEach((section) => section.delete());
  });

  it("on curved text it is the letter size of the arc", () => {
    const curved = { ...text({ text: "HI" }), textCurved: true, textRadius: 40, textSize: 8 };
    const next = { ...curved, ...textLetterSizePatch(curved, 30) };
    expect(next.textSize).toBe(30);
    expect(textLetterSize(next)).toBe(30);
    expect(next.height).toBe(curved.height);
  });
});

describe("the layers of a name tag line up (#215)", () => {
  const stacks: [string, TextLayer[]][] = [
    ["the default three", [...DEFAULT_TEXT_LAYERS]],
    ["five, after + twice", addTextLayer(addTextLayer(DEFAULT_TEXT_LAYERS))],
  ];
  it.each(stacks)("%s: every lower layer holds the one above it, wider by its own grow", (_label, layers) => {
    for (const size of [10, 16]) {
      const source = sized(text({ x: 12, z: -7, elevation: 3 }), size);
      const parts = textLayerShapes(source, layers);
      const made: CrossSection[] = [];
      const outlines = parts.map((part) => outline(part, made));
      for (let index = 1; index < parts.length; index += 1) {
        // What the upper layer covers and the lower one does not: nothing.
        const sticksOut = outlines[index - 1].subtract(outlines[index]);
        made.push(sticksOut);
        expect(sticksOut.area()).toBeLessThan(1e-3);
      }
      // Each layer is wider than the letters by its grow on every side: measured from the outlines.
      const letters = bounds(outlines[0]);
      parts.forEach((part, index) => {
        const box = bounds(outlines[index]);
        expect(box.width - letters.width).toBeCloseTo(2 * layers[index].grow, 1);
        expect(box.depth - letters.depth).toBeCloseTo(2 * layers[index].grow, 1);
        // Stacked from the source's elevation up, the letters on top.
        const below = layers.slice(index + 1).reduce((sum, layer) => sum + layer.height, 0);
        expect(part.elevation).toBeCloseTo(3 + below, 6);
      });
      // A changed letter size reads back from the stack as it was set.
      // textLayerShapes keeps measures to a thousandth of a millimetre.
      expect(textLetterSize(textLayersOf(parts)!.source)).toBeCloseTo(size, 3);
      made.forEach((section) => section.delete());
    }
  });
});

describe("+ and – (#215)", () => {
  it("adds a layer under the last, as much wider again, in a colour not used yet, up to six", () => {
    const four = addTextLayer(DEFAULT_TEXT_LAYERS);
    expect(four).toHaveLength(4);
    expect(four.slice(0, 3)).toEqual(DEFAULT_TEXT_LAYERS);
    expect(four[3]).toEqual({ grow: 4.5, height: 2, color: "#f2cf10", silhouette: true });
    const five = addTextLayer(four);
    expect(five[4]).toEqual({ grow: 6, height: 2, color: "#0098c7", silhouette: true });
    const six = addTextLayer(five);
    expect(six.map((layer) => layer.grow)).toEqual([0, 1.5, 3, 4.5, 6, 7.5]);
    expect(new Set(six.map((layer) => layer.color)).size).toBe(6);
    expect(six).toHaveLength(MAX_TEXT_LAYERS);
    expect(addTextLayer(six)).toEqual(six);
  });

  it("takes the bottom layer away, down to two", () => {
    expect(MIN_NAME_TAG_LAYERS).toBe(2);
    const two = removeTextLayer(DEFAULT_TEXT_LAYERS);
    expect(two).toEqual(DEFAULT_TEXT_LAYERS.slice(0, 2));
    expect(removeTextLayer(two)).toEqual(two);
    expect(removeTextLayer(addTextLayer(DEFAULT_TEXT_LAYERS))).toEqual(DEFAULT_TEXT_LAYERS);
  });
});

describe("the fill list of a plain text, as the usual one (#215)", () => {
  const stroke = (align: SketchStroke["align"], width = 1.2): SketchStroke => ({ width, align, join: "round", cap: "flat" });

  it("maps Filled, Outline, Outer line, Inner line, Wider and Narrower onto area, centred, outside, inside, grow and shrink", () => {
    expect(TEXT_FILL_CHOICES.map(({ choice, align }) => [choice, align])).toEqual([
      ["filled", null],
      ["outline", "center"],
      ["outer", "outside"],
      ["inner", "inside"],
      ["wider", "grow"],
      ["narrower", "shrink"],
    ]);
    expect(textStrokeForChoice("filled", stroke("outside"))).toBeUndefined();
    expect(textStrokeForChoice("outline", stroke("outside"))).toEqual(stroke("center"));
    expect(textStrokeForChoice("outer", stroke("center"))).toEqual(stroke("outside"));
    expect(textStrokeForChoice("inner", stroke("outside"))).toEqual(stroke("inside"));
    // From the filled letters a line starts with the default width.
    expect(textStrokeForChoice("outer", undefined)).toEqual({ width: 2, align: "outside", join: "miter", cap: "flat" });
    expect(textStrokeForChoice("wider", undefined)).toEqual({ width: 2, align: "grow", join: "miter", cap: "flat" });
  });

  it("reads each stroke back as its entry (Discussion #3097)", () => {
    expect(textFillChoice(undefined)).toBe("filled");
    expect(textFillChoice(stroke("center"))).toBe("outline");
    expect(textFillChoice(stroke("outside"))).toBe("outer");
    expect(textFillChoice(stroke("inside"))).toBe("inner");
    expect(textFillChoice(stroke("grow"))).toBe("wider");
    expect(textFillChoice(stroke("shrink"))).toBe("narrower");
  });

  it("a text the Offset tool made smaller reads as Narrower, not as Filled", () => {
    const smaller = textOffsetAsFill(text({ text: "HI", width: 30, depth: 20 }), 0.3, true, "sharp");
    expect(smaller?.textStroke).toMatchObject({ align: "shrink", width: 0.3 });
    expect(textFillChoice(smaller?.textStroke)).toBe("narrower");
  });

  it("Narrower starts with a clearance, so letters of the usual size are still there; a width of one's own stays", () => {
    expect(textStrokeForChoice("narrower", undefined)).toEqual({ width: DEFAULT_NARROWER_WIDTH, align: "shrink", join: "miter", cap: "flat" });
    // Also by way of an entry whose 2 mm nobody changed, and back.
    const byWay = textStrokeForChoice("narrower", textStrokeForChoice("wider", undefined));
    expect(byWay?.width).toBe(DEFAULT_NARROWER_WIDTH);
    expect(textStrokeForChoice("outline", byWay)?.width).toBe(2);
    expect(textStrokeForChoice("narrower", stroke("grow", 0.7))).toEqual(stroke("shrink", 0.7));
    expect(textStrokeForChoice("outer", stroke("shrink", 0.7))).toEqual(stroke("outside", 0.7));

    const made: CrossSection[] = [];
    const letters = text({ text: "I", width: 6, depth: 20 });
    const filled = bounds(outline(letters, made));
    const narrower = bounds(outline({ ...letters, textStroke: textStrokeForChoice("narrower", undefined) }, made));
    expect(filled.width - narrower.width).toBeCloseTo(2 * DEFAULT_NARROWER_WIDTH, 2);
    made.forEach((section) => section.delete());
  });

  it("the letters keep their size through Filled, Wider, Narrower and back, and the box comes back with them", () => {
    let shape = text({ text: "Ag", width: 40, depth: 22 });
    const size = textLetterSize(shape);
    for (const choice of ["wider", "narrower", "outline", "filled"] satisfies TextFillChoice[]) {
      shape = { ...shape, ...textFillPatch(shape, { textStroke: textStrokeForChoice(choice, shape.textStroke) }) };
      expect(textFillChoice(shape.textStroke), choice).toBe(choice);
      expect(textLetterSize(shape), choice).toBeCloseTo(size, 6);
    }
    expect(shape.width).toBeCloseTo(40, 6);
    expect(shape.depth).toBeCloseTo(22, 6);
  });

  it("each entry builds the outline it names: outer and centred lines reach past the letters, the inner one stays inside", () => {
    const made: CrossSection[] = [];
    const letters = text({ text: "O", width: 20, depth: 20 });
    const filled = outline(letters, made);
    const widths = Object.fromEntries((["outline", "outer", "inner"] as const).map((choice) => {
      const shape = { ...letters, textStroke: textStrokeForChoice(choice, stroke("center", 1)) };
      // The box grows with the stroke's reach so the letters keep their size; measured from the outline.
      const box = bounds(outline({ ...shape, width: 20 + (choice === "outer" ? 2 : choice === "outline" ? 1 : 0), depth: 20 + (choice === "outer" ? 2 : choice === "outline" ? 1 : 0) }, made));
      return [choice, box.width];
    }));
    const letterWidth = bounds(filled).width;
    expect(widths.outer - letterWidth).toBeCloseTo(2, 1);
    expect(widths.outline - letterWidth).toBeCloseTo(1, 1);
    expect(widths.inner - letterWidth).toBeCloseTo(0, 1);
    made.forEach((section) => section.delete());
  });
});

describe("the name list (#215)", () => {
  it("lays the tags out 5 mm apart, the gap layer_text takes when none is given", () => {
    expect(NAME_TAG_GAP).toBe(5);
    expect(nameTagOffsets(3, 50, 20, NAME_TAG_GAP)).toEqual([{ x: 0, z: 0 }, { x: 0, z: 25 }, { x: 0, z: 50 }]);
  });
});

describe("a new name tag (#215)", () => {
  it("has a capital H 9 mm from above, on layers 1.2, 1.2 and 3 mm high - the tab on a 3 mm plate", () => {
    const made: CrossSection[] = [];
    // As the shape library's Name tag is built: its letter size, its layers.
    const parts = textLayerShapes(sized(text({ text: "H" }), NAME_TAG_LETTER_SIZE), NAME_TAG_LAYERS);
    expect(bounds(outline(parts[0], made)).depth).toBeCloseTo(9, 2);
    expect(parts.map((part) => part.height)).toEqual([1.2, 1.2, 3]);
    // Stacked from the plate up: 0, 3, 4.2 - 5.4 mm in all.
    expect(parts.map((part) => part.elevation)).toEqual([4.2, 3, 0]);
    // Letters, a rim 1.5 mm wider and a plate 3 mm wider without holes, as before.
    expect(NAME_TAG_LAYERS.map((layer) => [layer.grow, Boolean(layer.silhouette)])).toEqual([[0, false], [1.5, false], [3, true]]);
    const letters = bounds(outline(parts[0], made));
    expect(bounds(outline(parts[2], made)).width - letters.width).toBeCloseTo(6, 2);
    made.forEach((section) => section.delete());
  });

  it("leaves layer_text's own layers as they were, the plate 2 mm", () => {
    expect(DEFAULT_TEXT_LAYERS.map((layer) => layer.height)).toEqual([1.2, 1.2, 2]);
  });
});

describe("finding the name tag (#215)", () => {
  it("is in the shape library right after Text, as a text, and can be dragged out", () => {
    const ids = libraryShapeAssets.map((asset) => asset.id);
    expect(ids.indexOf("nameTag")).toBe(ids.indexOf("text") + 1);
    expect(nameTagAsset.kind).toBe("text");
    // The name tag, the icon tag, the QR code (#553), the tool insert, the SBC board (#1098), the fan (Discussion #1962), the folding
    // handle (Discussion #1897), the plant pot and the lampshade after the vase and the Nordic Box, Cup and Board, the
    // Slot Back and the Slot Peg (Discussion #2449), the openGrid Board and Snap (Discussion #2492) with its Connector (Discussion #2714), the T-Clip and its
    // seat (Discussion #2482), the Joiner and the Edge Joiner (Discussion #2533) and the Snap Peg (Discussion #2921) after the Nordic Hook and the Washer (Discussion #2556) the VESA plate for 100 mm after the one for 75, the Rope pulley and the Worm gear set (Discussion #2603) and the energy chain (Discussion #2032) are the library's twenty-eight entries
    // beyond the kinds, plus the thread
    // insert, magnet pocket and drilling jig tools, the light letters, the LED tube holder (Discussion #3276) and the roof (#1931), and the building parts' eight further styles. The double
    // countersink is not listed on its own (#621): one entry less. The building bricks add thirty-five more sizes, types and parts (six fewer since Discussion #1865). The French cleat (Discussion #1625) is one more, the stepper motor another, and the linear rail one more. The channel T piece after the bent tube is another, and so is the drawer cabinet (Discussion #3322).
    expect(libraryShapeAssets).toHaveLength(toolbarShapeAssets.length + 79);
    // The catalogue of kinds keeps one tile per kind.
    expect(toolbarShapeAssets.some((asset) => asset.id === "nameTag")).toBe(false);
    expect(parseDroppedShapeAsset(JSON.stringify(nameTagAsset))).toMatchObject({ id: "nameTag", kind: "text" });
  });

  it("the question mark of a name tag opens its section of the text chapter", () => {
    const tag = { kind: "mesh" as const, groupedShapes: [{}], groupOperation: "bundle", layeredText: true };
    expect(guideSectionForShape(tag)).toBe("textLayers");
    expect(guideHref("en", guideChapterForShape(tag), guideSectionForShape(tag))).toBe("/guide/text.html#layers-and-name-tags");
    expect(guideHref("de", guideChapterForShape(tag), guideSectionForShape(tag))).toBe("/guide/de/text.html#schichten-und-namensschilder");
    // A plain bundle still opens the bundle's section.
    expect(guideSectionForShape({ kind: "mesh", groupedShapes: [{}], groupOperation: "bundle" })).toBe("bundling");
  });
});

describe("a text shrunk by its box takes the box with it (#432)", () => {
  const plain = text({ text: "TEXT", width: 86, depth: 28, height: 10, font: "Sans" });

  it("making the depth much lower makes the width follow, so the box hugs the letters", () => {
    const patch = textShrinkPatch(plain, { depth: 4 });
    expect(patch.depth).toBeCloseTo(4, 3);
    // The letters at that size are about a seventh as wide as the box was: far under the old 86.
    expect(patch.width!).toBeLessThan(25);
    expect(patch.width!).toBeGreaterThan(8);
  });

  it("making the width lower makes the depth follow", () => {
    const patch = textShrinkPatch(plain, { width: 20 });
    expect(patch.width).toBeCloseTo(20, 3);
    expect(patch.depth!).toBeLessThan(10);
  });

  it("leaves a box made larger alone: the letters do not change, so neither does the box", () => {
    expect(textShrinkPatch(plain, { width: 200 })).toEqual({ width: 200 });
    expect(textShrinkPatch(plain, { depth: 60 })).toEqual({ depth: 60 });
  });

  it("leaves a stretched text, a curved text and a patch without a size alone", () => {
    const stretched = text({ text: "TEXT", width: 86, depth: 28, textStretch: true });
    expect(textShrinkPatch(stretched, { depth: 4 })).toEqual({ depth: 4 });
    expect(textShrinkPatch(plain, { color: "#112233" })).toEqual({ color: "#112233" });
  });
});

// #871: other words keep the baseline. The box is laid round the letters, so a "p" reaches the bottom of its box; the
// text used to be bottom aligned, its tail ending on the old baseline instead of reaching below it.
describe("other words keep the baseline (#871)", () => {
  const edges = (shape: WorkplaneShape) => {
    const made: CrossSection[] = [];
    try {
      const { min, max } = outline(shape, made).bounds();
      return { top: min[1], bottom: max[1] };
    } finally {
      made.forEach((section) => section.delete());
    }
  };
  const retyped = (shape: WorkplaneShape, words: string) => {
    const next = { ...shape, text: words, ...textLetterSizePatch({ ...shape, text: words } as WorkplaneShape, textLetterSize(shape)) } as WorkplaneShape;
    const shift = textBaselineKeepShift(shape, next);
    return shift ? { ...next, x: shape.x + shift.x, z: shape.z + shift.z } : next;
  };

  it("lets the tail of a p reach below the line the capitals stand on", () => {
    const before = sized(text({ text: "TEXT", x: 10, z: 5 }), 2);
    const after = retyped(before, "Dp");
    // Both start with a capital, so their tops are the same height; the p's tail goes below the old bottom.
    expect(edges(after).top).toBeCloseTo(edges(before).top, 1);
    expect(edges(after).bottom).toBeGreaterThan(edges(before).bottom + 0.4);
    expect(textLetterSize(after)).toBeCloseTo(2, 2);
  });

  it("leaves a text without a descender where it was", () => {
    const before = sized(text({ text: "TEXT", x: 10, z: 5 }), 2);
    expect(textBaselineKeepShift(before, retyped(before, "TEXT AGAIN"))).toBeNull();
  });

  it("moves along the text's own depth when it is turned, and not for curved, stretched or tilted text", () => {
    const flat = sized(text({ text: "TEXT" }), 2);
    const turned = { ...flat, rotation: 90 };
    const next = (shape: WorkplaneShape) => ({ ...shape, text: "Dp", ...textLetterSizePatch({ ...shape, text: "Dp" } as WorkplaneShape, 2) }) as WorkplaneShape;
    const straight = textBaselineKeepShift(flat, next(flat))!;
    const side = textBaselineKeepShift(turned, next(turned))!;
    expect(Math.abs(straight.x)).toBeLessThan(1e-6);
    expect(Math.abs(side.z)).toBeLessThan(1e-6);
    expect(side.x).toBeCloseTo(straight.z, 6);
    expect(textBaselineKeepShift({ ...flat, textStretch: true }, next(flat))).toBeNull();
    expect(textBaselineKeepShift({ ...flat, textCurved: true }, next(flat))).toBeNull();
    expect(textBaselineKeepShift({ ...flat, rotationX: 90 }, next(flat))).toBeNull();
  });
});
