import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import {
  BRAILLE_CAPITAL_SIGN,
  BRAILLE_DEFAULTS,
  BRAILLE_ISO_DEFAULTS,
  BRAILLE_LETTER_SIGN,
  BRAILLE_NUMBER_SIGN,
  brailleDomeSphereRadius,
  brailleDomeVolume,
  brailleIsIsoDefault,
  brailleIsoOutOfRangeKeys,
  brailleLayout,
  brailleNaturalSize,
  brailleSettings,
  encodeAsciiBraille,
  encodeBraille,
  registerBrailleGrade2Translator,
} from "@/lib/braille";
import { brailleSizedPatch } from "@/lib/brailleResize";
import { brailleCreatePatch, brailleSettingsPatch, brailleUpdatePatch } from "@/lib/brailleEdit";
import { loadLiblouis, translateBrailleGrade2, translateBrailleGrade2Sync } from "@/lib/brailleLiblouis";
import { createBrailleGeometry } from "@/lib/brailleGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { hasFixedSize } from "@/lib/workplaneShapes";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { stepSourceForShape } from "@/lib/stepExport";
import { exportLylProject, importLylProject, type LylProjectDocumentV1 } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

function brailleShape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  const base = makeShapeFromAsset(asset);
  const merged = { ...base, ...extra };
  const size = brailleNaturalSize(merged);
  return { ...merged, width: size.width, depth: size.depth, height: size.height, size: Math.max(size.width, size.depth) };
}

describe("Grade 1 English braille letter table (one by one)", () => {
  const expectedLetters: Record<string, number[]> = {
    a: [1],
    b: [1, 2],
    c: [1, 4],
    d: [1, 4, 5],
    e: [1, 5],
    f: [1, 2, 4],
    g: [1, 2, 4, 5],
    h: [1, 2, 5],
    i: [2, 4],
    j: [2, 4, 5],
    k: [1, 3],
    l: [1, 2, 3],
    m: [1, 3, 4],
    n: [1, 3, 4, 5],
    o: [1, 3, 5],
    p: [1, 2, 3, 4],
    q: [1, 2, 3, 4, 5],
    r: [1, 2, 3, 5],
    s: [2, 3, 4],
    t: [2, 3, 4, 5],
    u: [1, 3, 6],
    v: [1, 2, 3, 6],
    w: [2, 4, 5, 6],
    x: [1, 3, 4, 6],
    y: [1, 3, 4, 5, 6],
    z: [1, 3, 5, 6],
  };

  it.each(Object.entries(expectedLetters))("encodes lowercase '%s' as dots %j", (letter, dots) => {
    const res = encodeBraille(letter);
    expect(res.skipped).toEqual([]);
    expect(res.lines).toEqual([[dots]]);
  });

  it.each(Object.entries(expectedLetters))("encodes uppercase '%s' with capital sign [6] followed by dots %j", (letter, dots) => {
    const res = encodeBraille(letter.toUpperCase());
    expect(res.skipped).toEqual([]);
    expect(res.lines).toEqual([[BRAILLE_CAPITAL_SIGN, dots]]);
  });

  const expectedDigits: Record<string, number[]> = {
    "1": [1],
    "2": [1, 2],
    "3": [1, 4],
    "4": [1, 4, 5],
    "5": [1, 5],
    "6": [1, 2, 4],
    "7": [1, 2, 4, 5],
    "8": [1, 2, 5],
    "9": [2, 4],
    "0": [2, 4, 5],
  };

  it.each(Object.entries(expectedDigits))("encodes digit '%s' with number sign [3,4,5,6] followed by dots %j", (digit, dots) => {
    const res = encodeBraille(digit);
    expect(res.skipped).toEqual([]);
    expect(res.lines).toEqual([[BRAILLE_NUMBER_SIGN, dots]]);
  });

  it("emits one number sign per run of digits and letter sign [5,6] before a–j after digits", () => {
    // 123: one number sign + 1, 2, 3
    expect(encodeBraille("123").lines).toEqual([[BRAILLE_NUMBER_SIGN, [1], [1, 2], [1, 4]]]);
    // 4a: number sign, 4, letter sign, a
    expect(encodeBraille("4a").lines).toEqual([[BRAILLE_NUMBER_SIGN, [1, 4, 5], BRAILLE_LETTER_SIGN, [1]]]);
    // 5j: number sign, 5, letter sign, j
    expect(encodeBraille("5j").lines).toEqual([[BRAILLE_NUMBER_SIGN, [1, 5], BRAILLE_LETTER_SIGN, [2, 4, 5]]]);
    // 5A: capital sign [6] terminates numeric mode (UEB 6.3.1 & 6.5.2), so no grade-1 indicator precedes A
    expect(encodeBraille("5A").lines).toEqual([[BRAILLE_NUMBER_SIGN, [1, 5], BRAILLE_CAPITAL_SIGN, [1]]]);
    // 5k: k is past j, so no letter sign needed
    expect(encodeBraille("5k").lines).toEqual([[BRAILLE_NUMBER_SIGN, [1, 5], [1, 3]]]);
    // 1 a: space ends numeric mode, so no letter sign needed
    expect(encodeBraille("1 a").lines).toEqual([[BRAILLE_NUMBER_SIGN, [1], [], [1]]]);
  });

  const expectedPunctuation: Array<[string, number[][]]> = [
    [",", [[2]]],
    [";", [[2, 3]]],
    [":", [[2, 5]]],
    [".", [[2, 5, 6]]],
    ["!", [[2, 3, 5]]],
    ["?", [[2, 3, 6]]],
    ["'", [[3]]],
    ["-", [[3, 6]]],
    ["(", [[5], [1, 2, 6]]],
    [")", [[5], [3, 4, 5]]],
    ["/", [[4, 5, 6], [3, 4]]],
    [" ", [[]]],
  ];

  it.each(expectedPunctuation)("encodes punctuation %j as cells %j", (ch, cells) => {
    const res = encodeBraille(ch);
    expect(res.skipped).toEqual([]);
    expect(res.lines).toEqual([cells]);
  });

  it("omits unknown characters without guessing and lists each unique skipped character", () => {
    const res = encodeBraille("Käse €5 ä€");
    expect(res.skipped).toEqual(["ä", "€"]);
    // K (cap+k), s, e, space, number sign + 5, space
    expect(res.lines).toEqual([[
      BRAILLE_CAPITAL_SIGN, [1, 3], [2, 3, 4], [1, 5], [], BRAILLE_NUMBER_SIGN, [1, 5], [],
    ]]);
  });

  it("splits multi-line text on newlines and resets number mode per line", () => {
    const res = encodeBraille("12\r\na");
    expect(res.lines).toEqual([
      [BRAILLE_NUMBER_SIGN, [1], [1, 2]],
      [[1]],
    ]);
  });
});

describe("ISO 17049 defaults, layout, size handles and persistence", () => {
  it("uses ISO 17049 defaults and flags out-of-range values without blocking", () => {
    expect(BRAILLE_DEFAULTS).toMatchObject({
      brailleDotDiameter: 1.5,
      brailleDotHeight: 0.5,
      brailleDotSpacing: 2.5,
      brailleCellSpacing: 6.0,
      brailleLineSpacing: 10.0,
      braillePlate: true,
      braillePlateThickness: 2.0,
      brailleMargin: 3.0,
    });
    expect(brailleIsIsoDefault({})).toBe(true);
    expect(brailleIsoOutOfRangeKeys({})).toEqual([]);
    expect(brailleIsoOutOfRangeKeys({ brailleDotDiameter: 2.0, brailleDotHeight: 0.2 })).toEqual([
      "brailleDotDiameter",
      "brailleDotHeight",
    ]);
    // Out-of-range values within absolute limits are still accepted (never blocked).
    expect(brailleSettings({ brailleDotDiameter: 2.0 }).brailleDotDiameter).toBe(2.0);
  });

  it("computes spherical cap sphere radius and volume accurately", () => {
    const r = 0.75;
    const h = 0.5;
    expect(brailleDomeSphereRadius(r, h)).toBeCloseTo((r * r + h * h) / (2 * h), 6);
    expect(brailleDomeVolume(r, h)).toBeCloseTo((Math.PI * h / 6) * (3 * r * r + h * h), 6);
  });

  it("preserves single-dot cell position on a plate and uses exact dot bounds without a plate", () => {
    const plateA = brailleLayout({ brailleText: "a", braillePlate: true });
    const plateY = brailleLayout({ brailleText: "y", braillePlate: true });
    // Both 1-cell plates have the exact same grid and plate footprint so dot 1 sits top-left.
    expect(plateA.width).toBe(plateY.width);
    expect(plateA.depth).toBe(plateY.depth);
    expect(plateA.dots[0].x).toBeLessThan(0);
    expect(plateA.dots[0].z).toBeLessThan(0);

    // Without plate, a single dot stands at y = 0 with diameter 1.5 mm and height 0.5 mm.
    const dotsOnlyA = brailleLayout({ brailleText: "a", braillePlate: false });
    expect(dotsOnlyA.baseY).toBe(0);
    expect(dotsOnlyA.width).toBeCloseTo(1.5, 3);
    expect(dotsOnlyA.depth).toBeCloseTo(1.5, 3);
    expect(dotsOnlyA.height).toBeCloseTo(0.5, 3);
  });

  it("never distorts dots on resize: width and depth size the plate independently, height sizes thickness, dots-only has fixed size", () => {
    const withPlate = brailleShape({ brailleText: "Grüße 1a" });
    expect(hasFixedSize(withPlate)).toBe(false);
    expect(withPlate.width).toBeCloseTo(58, 3);
    expect(withPlate.depth).toBeCloseTo(12.5, 3);
    expect(withPlate.height).toBeCloseTo(2.5, 3);

    // Width change keeps depth and margin unchanged; dots stay centred on the widened plate.
    const wider = brailleSizedPatch(withPlate, { width: 150 });
    expect(wider.width).toBeCloseTo(150, 3);
    expect(wider.depth).toBeCloseTo(12.5, 3);
    expect(wider.height).toBeCloseTo(2.5, 3);
    expect(wider.braillePlateWidth).toBeCloseTo(150, 3);
    expect(wider.braillePlateDepth).toBeUndefined();
    expect(wider.brailleMargin).toBeUndefined();
    expect(wider.brailleDotDiameter).toBeUndefined();
    expect(wider.brailleDotHeight).toBeUndefined();

    const widerShape = { ...withPlate, ...wider };
    const widerLayout = brailleLayout(widerShape);
    const minDotX = Math.min(...widerLayout.dots.map((d) => d.x));
    const maxDotX = Math.max(...widerLayout.dots.map((d) => d.x));
    expect(Math.abs(minDotX + maxDotX)).toBeLessThan(2.6); // centred within one cell-column offset

    // Depth change keeps width unchanged; height changes only plate thickness.
    const deeper = brailleSizedPatch(widerShape, { depth: 40, height: 5.5 });
    expect(deeper.width).toBeCloseTo(150, 3);
    expect(deeper.depth).toBeCloseTo(40, 3);
    expect(deeper.height).toBeCloseTo(5.5, 3);
    expect(deeper.braillePlateDepth).toBeCloseTo(40, 3);
    expect(deeper.braillePlateThickness).toBeCloseTo(5, 3);
    expect(deeper.braillePlateWidth).toBeUndefined();

    // Shrinking below the dot grid clamps at grid + 0 without disturbing the other axis.
    const shrunk = brailleSizedPatch(widerShape, { width: 10 });
    expect(shrunk.width).toBeCloseTo(widerLayout.gridWidth, 3);
    expect(shrunk.depth).toBeCloseTo(12.5, 3);

    // Dots-only has fixed size and ignores resize attempts.
    const dotsOnly = brailleShape({ brailleText: "Hi", braillePlate: false });
    expect(hasFixedSize(dotsOnly)).toBe(true);
    const attempt = brailleSizedPatch(dotsOnly, { width: 100, height: 10 });
    expect(attempt.width).toBeCloseTo(dotsOnly.width, 3);
    expect(attempt.height).toBeCloseTo(dotsOnly.height, 3);
  });

  it("keeps custom plate width/depth across text edits (expanding if needed) and resets on margin change or 0 override", () => {
    const start = brailleShape({ brailleText: "Grüße 1a", braillePlateWidth: 150, braillePlateDepth: 30 });
    expect(start.width).toBeCloseTo(150, 3);
    expect(start.depth).toBeCloseTo(30, 3);

    // Shorter text keeps custom plate size.
    const shorter = brailleSettingsPatch(start, { brailleText: "Hi" });
    expect(shorter.braillePlateWidth).toBe(150);
    expect(shorter.braillePlateDepth).toBe(30);
    expect(shorter.width).toBeCloseTo(150, 3);
    expect(shorter.depth).toBeCloseTo(30, 3);

    // Much longer text expands past 150 mm so dots never hang off the plate.
    const longer = brailleSettingsPatch(start, { brailleText: "abcdefghijklmnopqrstuvwxyz0123456789" });
    expect(longer.width).toBeGreaterThan(150);
    expect(longer.depth).toBeCloseTo(30, 3);

    // Changing margin resets both explicit plate dimensions back to automatic (grid + 2 * margin).
    const resetByMargin = brailleSettingsPatch(start, { brailleMargin: 5 });
    expect(resetByMargin.braillePlateWidth).toBeUndefined();
    expect(resetByMargin.braillePlateDepth).toBeUndefined();
    const expectedLayout = brailleLayout({ brailleText: "Grüße 1a", brailleMargin: 5 });
    expect(resetByMargin.width).toBeCloseTo(expectedLayout.width, 3);
    expect(resetByMargin.depth).toBeCloseTo(expectedLayout.depth, 3);

    // Passing 0 for one axis resets only that axis back to automatic.
    const resetWidthOnly = brailleSettingsPatch(start, { braillePlateWidth: 0 });
    expect(resetWidthOnly.braillePlateWidth).toBeUndefined();
    expect(resetWidthOnly.braillePlateDepth).toBe(30);
    expect(resetWidthOnly.width).toBeCloseTo(58, 3);
    expect(resetWidthOnly.depth).toBeCloseTo(30, 3);
  });

  it("handles MCP create/update with width-only and depth-only requests and group ungroup", () => {
    // Repro from review: "Grüße 1a" (58 x 12.5 x 2.5), then MCP update with width: 150 only.
    const plaque = brailleShape({ brailleText: "Grüße 1a" });
    const mcpWider = brailleUpdatePatch(plaque, { width: 150 });
    expect(mcpWider.width).toBeCloseTo(150, 3);
    expect(mcpWider.depth).toBeCloseTo(12.5, 3);
    expect(mcpWider.height).toBeCloseTo(2.5, 3);
    expect(mcpWider.braillePlateWidth).toBeCloseTo(150, 3);
    expect(mcpWider.braillePlateDepth).toBeUndefined();
    expect(mcpWider.brailleMargin).toBe(3);

    // Subsequent MCP update with depth only keeps width = 150.
    const mcpDeeper = brailleUpdatePatch({ ...plaque, ...mcpWider }, { depth: 36 });
    expect(mcpDeeper.width).toBeCloseTo(150, 3);
    expect(mcpDeeper.depth).toBeCloseTo(36, 3);
    expect(mcpDeeper.braillePlateWidth).toBeCloseTo(150, 3);
    expect(mcpDeeper.braillePlateDepth).toBeCloseTo(36, 3);

    // MCP update with brailleMargin resets both explicit overrides.
    const mcpReset = brailleUpdatePatch({ ...plaque, ...mcpDeeper }, { brailleMargin: 4 });
    expect(mcpReset.braillePlateWidth).toBeUndefined();
    expect(mcpReset.braillePlateDepth).toBeUndefined();
    expect(mcpReset.width).toBeCloseTo(60, 3);
    expect(mcpReset.depth).toBeCloseTo(14.5, 3);

    // MCP create with width only sizes only width.
    const mcpCreated = brailleCreatePatch(plaque, { width: 120 });
    expect(mcpCreated.width).toBeCloseTo(120, 3);
    expect(mcpCreated.depth).toBeCloseTo(12.5, 3);
    expect(mcpCreated.braillePlateWidth).toBeCloseTo(120, 3);
    expect(mcpCreated.braillePlateDepth).toBeUndefined();

    // Ungrouping a group stretched along X widens only the plate width while keeping depth and ISO dots.
    const group: WorkplaneShape = {
      ...plaque,
      id: "grp-braille",
      kind: "box",
      width: plaque.width * 2,
      depth: plaque.depth,
      height: plaque.height,
      size: plaque.width * 2,
      groupedShapes: [{ ...plaque, x: 0, z: 0, elevation: 0 }],
    };
    const [restored] = restoreGroupedChildren(group);
    expect(restored.width).toBeCloseTo(plaque.width * 2, 3);
    expect(restored.depth).toBeCloseTo(plaque.depth, 3);
    expect(restored.braillePlateWidth).toBeCloseTo(plaque.width * 2, 3);
    expect(restored.braillePlateDepth).toBeUndefined();
    expect(restored.brailleDotDiameter).toBe(BRAILLE_ISO_DEFAULTS.brailleDotDiameter);
  });

  it("reports exact STEP source and builds a non-empty Three.js fallback geometry", () => {
    const s = brailleShape({ brailleText: "Test" });
    expect(stepSourceForShape(s)).toBe("enclosure");
    const geom = createBrailleGeometry(s);
    expect(geom.getAttribute("position").count).toBeGreaterThan(0);
    geom.dispose();
  });

  it("keeps bottom centre anchored when settings change and supports MCP create/update patches", () => {
    const s = brailleShape({ brailleText: "a", x: 12, z: -8, elevation: 4, rotation: 30 });
    const patched = brailleSettingsPatch(s, { brailleText: "Hello\nWorld", braillePlateThickness: 4 });
    expect(patched.x).toBeCloseTo(12, 3);
    expect(patched.z).toBeCloseTo(-8, 3);
    expect(patched.elevation).toBeCloseTo(4, 3);

    const created = brailleCreatePatch(s, { height: 5.5 });
    expect(created.braillePlateThickness).toBeCloseTo(5.0, 3);

    const updated = brailleUpdatePatch(s, { brailleText: "123", braillePlate: false });
    expect(updated.brailleText).toBe("123");
    expect(updated.braillePlate).toBe(false);
    expect(updated.height).toBeCloseTo(BRAILLE_ISO_DEFAULTS.brailleDotHeight, 3);
  });

  it("round-trips all braille fields through .lyl and rejects invalid values", async () => {
    const s = brailleShape({
      brailleText: "Toy 1\nLine 2",
      brailleDotDiameter: 1.6,
      brailleDotHeight: 0.6,
      brailleDotSpacing: 2.4,
      brailleCellSpacing: 6.2,
      brailleLineSpacing: 10.5,
      braillePlate: true,
      braillePlateThickness: 2.5,
      brailleMargin: 4.0,
      braillePlateWidth: 120,
      braillePlateDepth: 32,
    });
    const bytes = await exportLylProject({
      projectId: "braille-test",
      projectName: "Braille Test",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [s],
      history: [editorHistoryEntry([s], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const parsed = await importLylProject(bytes);
    expect(parsed.shapes).toHaveLength(1);
    const out = parsed.shapes[0];
    expect(out.kind).toBe("braille");
    expect(out.brailleText).toBe("Toy 1\nLine 2");
    expect(out.brailleDotDiameter).toBe(1.6);
    expect(out.brailleDotHeight).toBe(0.6);
    expect(out.brailleDotSpacing).toBe(2.4);
    expect(out.brailleCellSpacing).toBe(6.2);
    expect(out.brailleLineSpacing).toBe(10.5);
    expect(out.braillePlate).toBe(true);
    expect(out.braillePlateThickness).toBe(2.5);
    expect(out.brailleMargin).toBe(4.0);
    expect(out.braillePlateWidth).toBe(120);
    expect(out.braillePlateDepth).toBe(32);
    expect(out.width).toBe(120);
    expect(out.depth).toBe(32);

    const mutate = (fn: (def: Record<string, unknown>) => void) => {
      const files = unzipSync(bytes);
      const doc = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
      doc.states.forEach((state) => state.nodes.forEach((node) => fn(node.definition as Record<string, unknown>)));
      files["project.json"] = strToU8(JSON.stringify(doc));
      return zipSync(files);
    };

    await expect(importLylProject(mutate((d) => { d.brailleDotDiameter = 99; }))).rejects.toThrow(/brailleDotDiameter/);
    await expect(importLylProject(mutate((d) => { d.braillePlate = "yes"; }))).rejects.toThrow(/braillePlate/);
    await expect(importLylProject(mutate((d) => { d.brailleText = 42; }))).rejects.toThrow(/brailleText/);
    await expect(importLylProject(mutate((d) => { d.braillePlateWidth = -5; }))).rejects.toThrow(/braillePlateWidth/);
    await expect(importLylProject(mutate((d) => { d.braillePlateDepth = 99999; }))).rejects.toThrow(/braillePlateDepth/);
    await expect(importLylProject(mutate((d) => { d.brailleGrade = "grade3"; }))).rejects.toThrow(/brailleGrade/);
    await expect(importLylProject(mutate((d) => { d.brailleCells = "abc"; }))).rejects.toThrow(/brailleCells/);
    await expect(importLylProject(mutate((d) => { d.brailleCells = "\u2840"; }))).rejects.toThrow(/brailleCells/);
  });
});

describe("Unicode 6-dot Braille input (U+2800..U+283F) and 8-dot rejection", () => {
  it("places U+2800..U+283F verbatim in Grade 1 (including U+2800 as blank cell) and skips 8-dot patterns", () => {
    const direct = encodeBraille("\u2800\u2801\u2803\u283F");
    expect(direct.skipped).toEqual([]);
    expect(direct.lines).toEqual([[[], [1], [1, 2], [1, 2, 3, 4, 5, 6]]]);

    const mixed = encodeBraille("A\u2803b");
    expect(mixed.skipped).toEqual([]);
    expect(mixed.lines).toEqual([[BRAILLE_CAPITAL_SIGN, [1], [1, 2], [1, 2]]]);

    const eightDot = encodeBraille("a\u2840\u28FFb");
    expect(eightDot.skipped).toEqual(["\u2840", "\u28FF"]);
    expect(eightDot.lines).toEqual([[[1], [1, 2]]]);
  });
});

describe("Grade 2 (UEB contracted) with real liblouis WebAssembly", () => {
  it("translates UEB contractions, preserves newlines, handles Unicode Braille passthrough and skips emojis/8-dot", async () => {
    await loadLiblouis();

    const but = await translateBrailleGrade2("but");
    expect(but.cells).toBe("\u2803");
    expect(but.skipped).toEqual([]);

    const necessary = await translateBrailleGrade2("necessary");
    expect(necessary.cells).toHaveLength(3);
    expect(necessary.skipped).toEqual([]);

    const multiline = await translateBrailleGrade2("but\nnecessary");
    expect(multiline.cells.split("\n")).toEqual(["\u2803", necessary.cells]);
    expect(multiline.skipped).toEqual([]);

    // Mixed Unicode 6-dot Braille + regular text: U+2800..U+283F bypasses liblouis
    const mixed = await translateBrailleGrade2("but \u283F\u2800 necessary");
    expect(mixed.cells).toContain("\u283F\u2800");
    expect(mixed.skipped).toEqual([]);

    // Unknown characters (emoji, CJK, 8-dot braille) are omitted and listed in skipped, never hex-escaped
    const unknown = await translateBrailleGrade2("but 😀 漢 \u2840");
    expect(unknown.skipped).toEqual(["😀", "漢", "\u2840"]);
    for (const ch of unknown.cells) {
      const code = ch.charCodeAt(0);
      expect(code >= 0x2800 && code <= 0x283f).toBe(true);
    }
    expect(unknown.cells.trim().length).toBeLessThan(8);
  });

  it("keeps Grade 1 unchanged, stores Grade 2 brailleCells on patches and round-trips through .lyl", async () => {
    await loadLiblouis();

    const g1 = brailleShape({ brailleText: "Braille" });
    expect(brailleSettings(g1).brailleGrade).toBe("grade1");
    expect(brailleLayout(g1).cellCount).toBe(8);

    const g2Patch = brailleSettingsPatch(g1, { brailleGrade: "grade2" });
    expect(g2Patch.brailleGrade).toBe("grade2");
    expect(g2Patch.brailleCells).toBe("\u2820\u2803\u2817\u2807");
    const g2 = { ...g1, ...g2Patch } as WorkplaneShape;
    expect(brailleLayout(g2).cellCount).toBe(4);
    expect(g2.width).toBeLessThan(g1.width);

    // Round-trip through .lyl keeps Grade 2 cells and exact width
    const bytes = await exportLylProject({
      projectId: "braille-g2-test",
      projectName: "Braille G2",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [g2],
      history: [editorHistoryEntry([g2], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const parsed = await importLylProject(bytes);
    expect(parsed.shapes[0].brailleGrade).toBe("grade2");
    expect(parsed.shapes[0].brailleCells).toBe("\u2820\u2803\u2817\u2807");
    expect(parsed.shapes[0].width).toBe(g2.width);

    // Switching back to Grade 1 clears brailleCells and restores Grade 1 width
    const backToG1 = brailleSettingsPatch(g2, { brailleGrade: "grade1" });
    expect(backToG1.brailleGrade).toBe("grade1");
    expect(backToG1.brailleCells).toBeUndefined();
    expect(backToG1.width).toBe(g1.width);
  });

  it("drops stale brailleCells when text changes while liblouis is not loaded, while preserving cells for non-text edits", async () => {
    await loadLiblouis();
    const g2 = brailleShape({ brailleGrade: "grade2", brailleText: "but", brailleCells: "\u2803" });

    registerBrailleGrade2Translator(() => null);
    try {
      // Text change without liblouis must clear stale cells instead of keeping old ones.
      const textPatch = brailleSettingsPatch(g2, { brailleText: "hello" });
      expect(textPatch.brailleGrade).toBe("grade2");
      expect(textPatch.brailleText).toBe("hello");
      expect(textPatch.brailleCells).toBeUndefined();

      const updatePatch = brailleUpdatePatch(g2, { brailleText: "world" });
      expect(updatePatch.brailleGrade).toBe("grade2");
      expect(updatePatch.brailleText).toBe("world");
      expect(updatePatch.brailleCells).toBeUndefined();

      // Non-text edits (e.g. margin) on an unchanged Grade 2 text keep the stored cells intact.
      const marginPatch = brailleSettingsPatch(g2, { brailleMargin: 5 });
      expect(marginPatch.brailleCells).toBe("\u2803");
    } finally {
      registerBrailleGrade2Translator(translateBrailleGrade2Sync);
    }
  });

  it("populates brailleCells on creation from a Grade 2 default once liblouis is loaded and omits brailleCells from shapeCustomizations", async () => {
    await loadLiblouis();
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
    const created = makeShapeFromAsset(asset, undefined, { brailleGrade: "grade2" });
    expect(created.brailleGrade).toBe("grade2");
    expect(created.brailleCells).toBe("\u2820\u2803\u2817\u2807");
    expect(created.width).toBe(28);

    // Workspace shapeCustomizations must never store derived brailleCells alongside a customizable text.
    const normalized = normalizeShapeCustomizations({
      braille: { brailleText: "hello", brailleGrade: "grade2", brailleCells: "\u2803" } as never,
    });
    expect(normalized.braille?.brailleGrade).toBe("grade2");
    expect(normalized.braille?.brailleText).toBe("hello");
    expect("brailleCells" in (normalized.braille ?? {})).toBe(false);
  });
});

describe("ASCII braille (BRF) input (Discussion #2947)", () => {
  it("reads each character as one cell and gives what Grade 2 gives for the plain word", async () => {
    await loadLiblouis();
    const grade2 = await translateBrailleGrade2("Christopher");
    const cells = (text: string) => brailleLayout({ brailleGrade: "ascii", brailleText: text }).encoded.lines;
    const expected = brailleLayout({ brailleGrade: "grade2", brailleText: "Christopher", brailleCells: grade2.cells }).encoded.lines;
    expect(cells(",*ri/oph]")).toEqual(expected);
    // Braille fonts are typed in lower case, where } stands for ].
    expect(cells(",*RI/OPH}")).toEqual(expected);
  });

  it("covers all 64 cells, keeps lines, reads curly quotes and names what is no cell", () => {
    const table = " A1B'K2L@CIF/MSP\"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)=";
    const all = encodeAsciiBraille(table);
    expect(all.skipped).toEqual([]);
    expect(new Set(all.lines[0].map((cell) => cell.join(""))).size).toBe(64);
    expect(encodeAsciiBraille("a\nb").lines).toEqual([[[1]], [[1, 2]]]);
    expect(encodeAsciiBraille("\u2019\u201C").lines).toEqual(encodeAsciiBraille("'\"").lines);
    expect(encodeAsciiBraille("\u2801\u00E4").lines).toEqual([[[1]]]);
    expect(encodeAsciiBraille("\u00E4").skipped).toEqual(["\u00E4"]);
    expect(encodeAsciiBraille("a\tb").lines).toEqual([[[1], [], [1, 2]]]);
    for (const pages of ["a\fb", "a\r\n\fb", "a\f\r\nb", "a\nb\r\n\f\u001A"]) {
      expect(encodeAsciiBraille(pages)).toEqual({ lines: [[[1]], [[1, 2]]], skipped: [] });
    }
  });

  it("keeps the mode in settings and drops stored Grade 2 cells", () => {
    const settings = brailleSettings({ brailleGrade: "ascii", brailleCells: "\u2803" });
    expect(settings.brailleGrade).toBe("ascii");
    expect(settings.brailleCells).toBeUndefined();
  });
});
