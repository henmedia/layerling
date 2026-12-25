import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { strFromU8, unzipSync } from "fflate";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import {
  checkedTypefaceData,
  contoursFromCommands,
  CustomFontError,
  customFontId,
  isCustomFontId,
  normalizeGlyphContours,
  typefaceFromFontFile,
  typefaceSubset,
} from "@/lib/customFonts";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject, type LylProjectDocumentV1 } from "@/lib/lylProject";
import { SURFACE_TEXTURE_DEFAULTS } from "@/lib/surfaceTexture";
import { surfaceTextOutline } from "@/lib/surfaceTextOutline";
import { tagBackRegion } from "@/lib/tagBack";
import { createTextGeometry } from "@/lib/textGeometry";
import { KERNING_LETTERS } from "@/lib/textKerning";
import { customFontEntry, customFontList, forgetPassingFonts, loadTextFonts, registerCustomFont, resetCustomFontsForTests, textFont, textFontLabel } from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Fonts of one's own for the text shape: a font file read into the typeface format, its outlines
 * turned the way three.js expects and overlaps merged, and a design that keeps only A to Z, a to z
 * and the other letters its texts use. The two font files are free ones that come with the packages: Noto Sans (OFL,
 * with Next.js) and kenpixel (CC0, with three.js).
 */

const modules = join(process.cwd(), "node_modules");
const notoPath = join(modules, "next/dist/compiled/@vercel/og/noto-sans-v27-latin-regular.ttf");
const pixelPath = join(process.cwd(), "apps/web/src/fonts/three/ttf/kenpixel.ttf");
const fileBytes = (path: string) => {
  const buffer = readFileSync(path);
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
};

/** What a design keeps of a font of one's own: the space, A to Z and a to z, and the other characters its texts use. */
const keptWith = (...others: string[]) => [" ", ...others, ...KERNING_LETTERS].sort();

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  await loadTextFonts();
});

beforeEach(() => resetCustomFontsForTests());

function signedArea(points: Array<{ x: number; y: number }>) {
  return points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length];
    return sum + point.x * next.y - next.x * point.y;
  }, 0) / 2;
}

const square = (x: number, y: number, size: number, clockwise: boolean) => {
  const corners = [[x, y], [x + size, y], [x + size, y + size], [x, y + size]];
  const ordered = clockwise ? [...corners].reverse() : corners;
  return [
    { type: "M", x: ordered[0][0], y: ordered[0][1] },
    ...ordered.slice(1).map(([px, py]) => ({ type: "L", x: px, y: py })),
    { type: "Z" },
  ];
};

describe("fonts of one's own", () => {
  it("reads a TrueType file into a typeface: its name, its letters, a stable id", async () => {
    const typeface = await typefaceFromFontFile(fileBytes(notoPath), "noto.ttf", runtime);
    expect(typeface.name).toMatch(/Noto Sans/);
    expect(isCustomFontId(typeface.id)).toBe(true);
    expect((await typefaceFromFontFile(fileBytes(notoPath), "again.ttf", runtime)).id).toBe(typeface.id);
    const glyphs = typeface.data.glyphs as Record<string, { o: string; ha: number }>;
    for (const character of "AaOoäÄß€0") expect(glyphs[character]?.o.length, character).toBeGreaterThan(0);
    // The three.js loader takes it, and an "o" comes out as one ring with its hole.
    const font = new FontLoader().parse(typeface.data);
    const shapes = font.generateShapes("o", 10);
    expect(shapes).toHaveLength(1);
    expect(shapes[0].holes).toHaveLength(1);
    const ring = font.generateShapes("B", 10);
    expect(ring).toHaveLength(1);
    expect(ring[0].holes).toHaveLength(2);
  });

  it("reads full name and falls back to family name across platform name tables (opentype.js 2.0)", async () => {
    const opentype = (await import("opentype.js")) as unknown as {
      Font: new (options: Record<string, unknown>) => {
        names: Record<string, Record<string, Record<string, string>>>;
        toArrayBuffer(): ArrayBuffer;
      };
      Glyph: new (options: Record<string, unknown>) => unknown;
      Path: new () => { moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; close(): void };
      default?: unknown;
    };
    const { Font, Glyph, Path } = (opentype.Font ? opentype : opentype.default) as typeof opentype;
    const makeFont = (familyName: string, styleName: string, mutate?: (names: Record<string, Record<string, Record<string, string>>>) => void) => {
      const path = new Path();
      path.moveTo(0, 0);
      path.lineTo(500, 0);
      path.lineTo(500, 600);
      path.lineTo(0, 600);
      path.close();
      const glyphs = [
        new Glyph({ name: ".notdef", advanceWidth: 600, path: new Path() }),
        new Glyph({ name: "A", unicode: 0x41, advanceWidth: 600, path }),
      ];
      const font = new Font({ familyName, styleName, unitsPerEm: 1000, ascender: 800, descender: -200, glyphs });
      mutate?.(font.names);
      return font.toArrayBuffer();
    };
    // Full name from windows platform table.
    const withFullName = await typefaceFromFontFile(makeFont("Alpha Sans", "Bold"), "fallback.ttf", runtime);
    expect(withFullName.name).toBe("Alpha Sans Bold");
    expect((withFullName.data as unknown as { familyName: string }).familyName).toBe("Alpha Sans Bold");
    // Falls back to fontFamily when fullName is absent on all platforms.
    const familyOnly = await typefaceFromFontFile(
      makeFont("Beta Family", "Regular", (names) => {
        for (const platform of Object.values(names)) delete platform.fullName;
      }),
      "fallback.ttf",
      runtime,
    );
    expect(familyOnly.name).toBe("Beta Family");
    expect((familyOnly.data as unknown as { familyName: string }).familyName).toBe("Beta Family");
    // Platform preference: windows -> macintosh -> unicode.
    const macFallback = await typefaceFromFontFile(
      makeFont("Gamma Face", "Regular", (names) => {
        delete names.windows;
        names.macintosh.fullName = { en: "Gamma Mac" };
      }),
      "fallback.ttf",
      runtime,
    );
    expect(macFallback.name).toBe("Gamma Mac");
  });

  it("gives the same id over http, where the browser has no crypto.subtle", async () => {
    const bytes = fileBytes(pixelPath);
    const secure = await customFontId(bytes);
    const subtle = globalThis.crypto.subtle;
    Object.defineProperty(globalThis.crypto, "subtle", { value: undefined, configurable: true });
    try {
      expect(await customFontId(bytes)).toBe(secure);
    } finally {
      Object.defineProperty(globalThis.crypto, "subtle", { value: subtle, configurable: true });
    }
  });

  it("turns PostScript-style outlines (outer counter-clockwise) the way three.js wants them", () => {
    // An outer square drawn counter-clockwise with a clockwise hole, as CFF fonts draw them.
    const contours = normalizeGlyphContours(contoursFromCommands([...square(0, 0, 100, false), ...square(30, 30, 40, true)]));
    const areas = contours.map((contour) => signedArea([contour.start, ...contour.segments.map((segment) => ({ x: segment.x, y: segment.y }))]));
    expect(areas[0]).toBeLessThan(0);
    expect(areas[1]).toBeGreaterThan(0);
    // Curves turn with them: a quadratic contour reversed keeps its control point.
    const curve = contoursFromCommands([{ type: "M", x: 0, y: 0 }, { type: "Q", x1: 50, y1: 100, x: 100, y: 0 }, { type: "Z" }]);
    const turned = normalizeGlyphContours(curve);
    expect(turned[0].segments.some((segment) => segment.type === "Q" && segment.x1 === 50 && segment.y1 === 100)).toBe(true);
    // A line to where the pen already is, as opentype.js draws after the move and after a curve, is left out.
    const lingering = contoursFromCommands([
      { type: "M", x: 0, y: 0 }, { type: "L", x: 0, y: 0 }, { type: "Q", x1: 50, y1: 100, x: 100, y: 0 }, { type: "L", x: 100, y: 0 }, { type: "L", x: 0, y: 0 }, { type: "Z" },
    ]);
    expect(lingering[0].segments.map((segment) => segment.type)).toEqual(["Q", "L"]);
  });

  it("merges contours that overlap into one outline, as a variable or script font draws strokes", () => {
    const overlapping = contoursFromCommands([...square(0, 0, 100, true), ...square(50, 0, 100, true)]);
    const merged = normalizeGlyphContours(overlapping, runtime);
    expect(merged).toHaveLength(1);
    const points = [merged[0].start, ...merged[0].segments.map((segment) => ({ x: segment.x, y: segment.y }))];
    expect(signedArea(points)).toBeCloseTo(-150 * 100, 6);
    // One contour crossing itself, a figure of eight as an ampersand in a variable font draws it:
    // both loops stay solid, turned the same way.
    const eight = normalizeGlyphContours(contoursFromCommands([
      { type: "M", x: 0, y: 0 }, { type: "L", x: 100, y: 100 }, { type: "L", x: 100, y: 0 }, { type: "L", x: 0, y: 100 }, { type: "Z" },
    ]), runtime);
    expect(eight).toHaveLength(2);
    eight.forEach((contour) => expect(signedArea([contour.start, ...contour.segments.map((segment) => ({ x: segment.x, y: segment.y }))])).toBeLessThan(0));
    // Without an overlap nothing is merged, and curves stay curves.
    const apart = normalizeGlyphContours(contoursFromCommands([...square(0, 0, 100, true), ...square(200, 0, 100, true)]), runtime);
    expect(apart).toHaveLength(2);
  });

  it("refuses WOFF2 and font collections with a reason, and a file that is no font", async () => {
    const withSignature = (signature: string) => new TextEncoder().encode(signature + "\u0000".repeat(60)).buffer as ArrayBuffer;
    await expect(typefaceFromFontFile(withSignature("wOF2"), "a.woff2")).rejects.toThrow(CustomFontError);
    await expect(typefaceFromFontFile(withSignature("wOF2"), "a.woff2")).rejects.toThrow("font-woff2");
    await expect(typefaceFromFontFile(withSignature("ttcf"), "a.ttc")).rejects.toThrow("font-collection");
    await expect(typefaceFromFontFile(withSignature("nope"), "a.ttf")).rejects.toThrow("font-unreadable");
  });

  it("draws a text in its own font, and the letters it lacks from Sans", async () => {
    const typeface = await typefaceFromFontFile(fileBytes(pixelPath), "kenpixel.ttf", runtime);
    registerCustomFont(typeface, true);
    expect(textFontLabel(typeface.id)).toBe(typeface.name);
    expect(textFontLabel("custom:0123456789abcdef")).toBeNull();
    const shape = { id: "t", name: "Text", kind: "text", color: "#000", x: 0, z: 0, size: 40, width: 40, depth: 10, height: 3, rotation: 0, text: "Hi €", font: typeface.id } as WorkplaneShape;
    const geometry = createTextGeometry(shape);
    expect(geometry.getAttribute("position").count).toBeGreaterThan(0);
    // An unknown font draws in Multilanguage rather than failing.
    expect(textFont("custom:0123456789abcdef")).toBe(textFont("Multilanguage"));
  });

  it("keeps only A to Z, a to z and the other letters a design uses, and brings the font back when the design opens", async () => {
    const typeface = await typefaceFromFontFile(fileBytes(notoPath), "noto.ttf", runtime);
    registerCustomFont(typeface, true);
    const text = (id: string, value: string): WorkplaneShape => ({ id, name: "Text", kind: "text", color: "#000", x: 0, z: 0, size: 40, width: 40, depth: 10, height: 3, rotation: 0, text: value, font: typeface.id } as WorkplaneShape);
    const first = [text("a", "Abc 1")];
    const second = [text("a", "Abc 1"), text("b", "Zug 2")];
    const bytes = await exportLylProject({
      projectName: "Fonts",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: second,
      history: [editorHistoryEntry(first, []), editorHistoryEntry(second, [])],
      historyIndex: 1,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const document = JSON.parse(strFromU8(unzipSync(bytes)["project.json"])) as LylProjectDocumentV1;
    expect(document.fonts).toHaveLength(1);
    const kept = Object.keys((document.fonts![0].typeface as { glyphs: object }).glyphs).sort();
    // Every character of every state, the space, A to Z and a to z, and nothing else - not the whole font.
    expect(kept).toEqual(keptWith("1", "2"));
    expect(document.fonts![0].name).toBe(typeface.name);

    resetCustomFontsForTests();
    expect(customFontList()).toHaveLength(0);
    const restored = await importLylProject(bytes);
    expect(restored.shapes.map((shape) => shape.font)).toEqual([typeface.id, typeface.id]);
    const entry = customFontEntry(typeface.id);
    expect(entry?.complete).toBe(false);
    expect(Object.keys(entry!.data.glyphs as object).sort()).toEqual(kept);
    // Only read and stored, as when a backup is put in (gp33-126): there while it is packed again, gone with
    // forgetPassingFonts, unless an opened design has brought it too.
    resetCustomFontsForTests();
    await importLylProject(bytes, { inPassing: true });
    const packed = await exportLylProject({ ...restored, projectName: "Fonts" } as never);
    expect((JSON.parse(strFromU8(unzipSync(packed)["project.json"])) as LylProjectDocumentV1).fonts).toEqual(document.fonts);
    forgetPassingFonts();
    expect(customFontList()).toHaveLength(0);
    for (const options of [[{ inPassing: true }, {}], [{}, { inPassing: true }]]) {
      resetCustomFontsForTests();
      for (const option of options) await importLylProject(bytes, option);
      forgetPassingFonts();
      expect(customFontList()).toHaveLength(1);
    }
    // The full font, added later in this browser, takes over from the design's letters.
    registerCustomFont(typeface, true);
    expect(customFontEntry(typeface.id)?.complete).toBe(true);
    registerCustomFont({ ...typeface, data: typefaceSubset(typeface.data, ["A"]) }, false);
    expect(customFontEntry(typeface.id)?.complete).toBe(true);
  });

  it("keeps the letters of the text on a tag's back as well, also where front and back share one font of one's own", async () => {
    const typeface = await typefaceFromFontFile(fileBytes(notoPath), "noto.ttf", runtime);
    registerCustomFont(typeface, true);
    const tag = (font: string, back: string | undefined, backFont: string | undefined): WorkplaneShape => ({
      id: "t", name: "Tag", kind: "text", color: "#000", x: 0, z: 0, size: 40, width: 40, depth: 10, height: 3, rotation: 0, text: "Abc 1", font,
      ...(back ? { textBack: { text: back, size: 4, depth: 0.6, font: backFont } } : {}),
    } as WorkplaneShape);
    const exported = async (shapes: WorkplaneShape[]) => {
      const bytes = await exportLylProject({
        projectName: "Fonts", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes,
        history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
      });
      const document = JSON.parse(strFromU8(unzipSync(bytes)["project.json"])) as LylProjectDocumentV1;
      return (document.fonts ?? []).map((font) => Object.keys((font.typeface as { glyphs: object }).glyphs).sort());
    };
    // Sans in front, a font of one's own on the back (two lines): its letters travel, the line break does not.
    expect(await exported([tag("Sans", "Zug\n23", typeface.id)])).toEqual([keptWith("2", "3")]);
    // The same font of one's own on both sides: the letters of both.
    expect(await exported([tag(typeface.id, "Zug 2", typeface.id)])).toEqual([keptWith("1", "2")]);
    // A back in a font that is not of one's own adds none, and a tag without a back is as before.
    expect(await exported([tag("Sans", "Zug", "Sans")])).toEqual([]);
    expect(await exported([tag(typeface.id, undefined, undefined)])).toEqual([keptWith("1")]);
    // An icon tag (a layered sketch) keeps its back text in the bottom layer's sketch, also inside its group.
    const bottom = {
      id: "s", name: "Layer", kind: "sketch", color: "#000", x: 0, z: 0, size: 40, width: 40, depth: 40, height: 1, rotation: 0,
      sketchProfile: { points: [], segments: [], back: { text: "Zug 3", size: 4, depth: 0.6, font: typeface.id } },
    } as unknown as WorkplaneShape;
    expect(await exported([bottom])).toEqual([keptWith("3")]);
    expect(await exported([{ ...bottom, id: "g", kind: "group", sketchProfile: undefined, groupedShapes: [bottom] } as WorkplaneShape])).toEqual([keptWith("3")]);
  });

  it("keeps the letters of a text as it was before a fillet or chamfer, which taking the edges back builds again", async () => {
    const typeface = await typefaceFromFontFile(fileBytes(notoPath), "noto.ttf", runtime);
    registerCustomFont(typeface, true);
    const text = (id: string, value: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({ id, name: "Text", kind: "text", color: "#000", x: 0, z: 0, size: 40, width: 40, depth: 10, height: 3, rotation: 0, text: value, font: typeface.id, ...extra } as WorkplaneShape);
    const before = (shape: WorkplaneShape) => [{ id: `history-${shape.id}`, createdAt: 1, feature: { kind: "chamfer" as const, amount: 0.2, edgeCount: 1 }, before: shape }];
    const exported = async (shapes: WorkplaneShape[]) => {
      const bytes = await exportLylProject({
        projectName: "Fonts", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes,
        history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
      });
      const document = JSON.parse(strFromU8(unzipSync(bytes)["project.json"])) as LylProjectDocumentV1;
      return { bytes, glyphs: (document.fonts ?? []).map((font) => Object.keys((font.typeface as { glyphs: object }).glyphs).sort()) };
    };
    // The treated body is a mesh in no font; the text it was made from is kept in its history alone.
    const mesh = { positions: [0, 0, 0, 10, 0, 0, 0, 10, 0], baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 1, sourceFormat: "json" as const };
    const treated: WorkplaneShape = { ...text("m", ""), kind: "mesh", text: undefined, font: undefined, importedMesh: mesh, edgeTreatmentHistory: before(text("a", "XYZ 1")) };
    const { bytes, glyphs } = await exported([treated]);
    expect(glyphs).toEqual([keptWith("1")]);
    // Inside a group, and under a second treatment whose own text is the first one's result.
    const twice: WorkplaneShape = { ...treated, id: "n", edgeTreatmentHistory: before({ ...treated, id: "o", edgeTreatmentHistory: before(text("b", "Abc 2")) }) };
    const group: WorkplaneShape = { ...text("g", ""), kind: "group", text: undefined, font: undefined, groupedShapes: [twice] };
    expect((await exported([group])).glyphs).toEqual([keptWith("2")]);
    // Opened where the font is not installed, the text can be built again with its letters.
    resetCustomFontsForTests();
    const restored = await importLylProject(bytes);
    expect(restored.shapes[0].edgeTreatmentHistory?.[0].before.font).toBe(typeface.id);
    expect(Object.keys(customFontEntry(typeface.id)!.data.glyphs as object).sort()).toEqual(keptWith("1"));
  });

  it("keeps the letters of a text stuck on a body, and those texts are sized and spaced on, so they come out as with the whole font", async () => {
    const typeface = await typefaceFromFontFile(fileBytes(pixelPath), "kenpixel.ttf", runtime);
    registerCustomFont(typeface, true);
    const texture = { ...SURFACE_TEXTURE_DEFAULTS, pattern: "text" as const, textContent: "EFT!", textFont: typeface.id, textSize: 4 };
    const body = (extra: Partial<WorkplaneShape>): WorkplaneShape => ({ id: "b", name: "Box", kind: "box", color: "#000", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 5, rotation: 0, ...extra } as WorkplaneShape);
    const text = (extra: Partial<WorkplaneShape>): WorkplaneShape => ({ id: "t", name: "Text", kind: "text", color: "#000", x: 0, z: 0, size: 40, width: 40, depth: 10, height: 3, rotation: 0, text: "EFT", font: typeface.id, ...extra } as WorkplaneShape);
    const exported = async (shapes: WorkplaneShape[]) => {
      const bytes = await exportLylProject({
        projectName: "Fonts", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes,
        history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
      });
      const document = JSON.parse(strFromU8(unzipSync(bytes)["project.json"])) as LylProjectDocumentV1;
      return { bytes, glyphs: (document.fonts ?? []).map((font) => Object.keys((font.typeface as { glyphs: object }).glyphs).sort()) };
    };
    // On the texture's first layer and on a further one; a texture of another pattern keeps no letters.
    expect((await exported([body({ surfaceTexture: texture })])).glyphs).toEqual([keptWith("!")]);
    expect((await exported([body({ surfaceTexture: { ...texture, pattern: "grooves" }, surfaceTextureLayers: [{ ...texture, textContent: "Zug 2" }] })])).glyphs).toEqual([keptWith("2")]);
    expect((await exported([body({ surfaceTexture: { ...texture, pattern: "grooves" } })])).glyphs).toEqual([]);
    // A file written by hand still saves, and its font travels: a texture without its text, layers that are no list, a layer
    // that is no texture and one whose text is a number.
    const handWritten = [
      body({ surfaceTexture: { pattern: "text", textFont: typeface.id }, surfaceTextureLayers: { layer: texture } } as unknown as Partial<WorkplaneShape>),
      body({ id: "c", surfaceTexture: { ...texture, pattern: "grooves" }, surfaceTextureLayers: [null, { ...texture, textContent: 5 }] } as unknown as Partial<WorkplaneShape>),
    ];
    expect((await exported(handWritten)).glyphs).toEqual([keptWith()]);
    // Each design alone, opened on a computer without the font, draws as with the whole font. With Sans's letters standing
    // in, a back's letters were 3.53 instead of 4 mm tall, the upright column 1.82 instead of 1.93 mm wide and the kerned
    // text 29.17 instead of 28.83 mm wide; the text stuck on kept no letters and came out in Multilanguage.
    const back = { text: "EFT", size: 4, depth: 0.6, font: typeface.id };
    const box = (shape: WorkplaneShape) => {
      const geometry = createTextGeometry(shape);
      geometry.computeBoundingBox();
      return geometry.boundingBox!;
    };
    const upright = text({ text: "E F", textVertical: true });
    const curved = text({ textCurved: true, textRadius: 20, textSize: 4, textFlipped: true });
    const kerned = text({ text: "LTTo", textKerning: true });
    const cases: Array<[string, WorkplaneShape, () => unknown]> = [
      ["back", text({ font: "Sans", textBack: back }), () => {
        const region = tagBackRegion(runtime, (section) => section, back, { x: 0, z: 0 })!;
        const bounds = region.bounds();
        region.delete();
        return bounds;
      }],
      ["stuck on", body({ surfaceTexture: texture }), () => surfaceTextOutline({ content: texture.textContent, font: typeface.id, size: 4 })],
      ["upright", upright, () => box(upright)],
      ["curved", curved, () => box(curved)],
      ["kerned", kerned, () => box(kerned)],
    ];
    for (const [name, shape, measure] of cases) {
      registerCustomFont(typeface, true);
      const whole = await measure();
      const { bytes } = await exported([shape]);
      resetCustomFontsForTests();
      await importLylProject(bytes);
      expect(customFontEntry(typeface.id)?.complete, name).toBe(false);
      expect(await measure(), name).toEqual(whole);
    }
  });

  it("refuses a design whose font outline holds anything but outline commands", () => {
    const good = { resolution: 1000, boundingBox: { xMin: 0, yMin: 0, xMax: 1, yMax: 1 }, underlineThickness: 50, glyphs: { A: { ha: 600, x_min: 0, x_max: 500, o: "m 0 0 l 10 0 l 10 10" } } };
    expect(() => checkedTypefaceData(good, "font")).not.toThrow();
    expect(() => checkedTypefaceData({ ...good, glyphs: { A: { ha: 600, o: "m 0 0 <script>" } } }, "font")).toThrow();
    expect(() => checkedTypefaceData({ ...good, glyphs: { AB: { ha: 600, o: "" } } }, "font")).toThrow();
    expect(() => checkedTypefaceData({ ...good, resolution: -1 }, "font")).toThrow();
  });
});

// Keeps the THREE import from being dropped as unused when the loader is tree-shaken in tests.
void THREE;
