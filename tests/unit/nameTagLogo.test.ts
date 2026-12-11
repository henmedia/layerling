import * as THREE from "three";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts } from "@/lib/textFonts";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { textFillClosedGeometry } from "@/lib/textFill";
import { textGlyphShapes } from "@/lib/textGeometry";
import { textLayerShapes, textLayersOf, type TextLayer } from "@/lib/textLayers";
import { NAME_TAG_LAYERS, nameTagFinishedWidth, nameTagLetterSizeFor, textLetterSize, textLetterSizePatch } from "@/lib/nameTag";
import { boxWithLogo, normalizedLogoRings, textLogoBridge, normalizeTextLogo, TEXT_LOGO_GAP, textLogoBox, textLogoShapes, textLogoSplit } from "@/lib/textLogo";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { nameTagsFor, recoloredTagLayers } from "@/lib/editorTextTags";
import type { TextLogo, WorkplaneShape } from "@/types/layerling";

// A logo on a name tag's front (Discussion #2604): beside or above the letters, every layer under the letters round both.
let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

/** A ring logo: a square with a square hole, its longer side 1. */
const RING: [number, number][][] = [
  [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]],
  [[-0.2, -0.2], [-0.2, 0.2], [0.2, 0.2], [0.2, -0.2]],
];

function logo(overrides: Partial<TextLogo> = {}): TextLogo {
  return { rings: RING, size: 20, place: "left", draw: "with", color: "#f28c28", ...overrides };
}

function tag(logoOverrides: Partial<TextLogo> | null = {}, letterSize = 9): WorkplaneShape {
  const base: WorkplaneShape = {
    id: "t", name: "Anna", kind: "text", color: "#fff", x: 0, z: 0, rotation: 0,
    width: 60, depth: 14, height: 1.2, size: 60, text: "Anna",
    ...(logoOverrides ? { textLogo: logo(logoOverrides) } : {}),
  };
  return { ...base, ...textLetterSizePatch(base, letterSize) } as WorkplaneShape;
}

/** A part's footprint seen from above, in the world: its built body's bounds. */
function footprint(part: WorkplaneShape) {
  const geometry = textFillClosedGeometry(runtime, part);
  expect(geometry).not.toBeNull();
  geometry!.computeBoundingBox();
  const box = geometry!.boundingBox!;
  return { minX: box.min.x + part.x, maxX: box.max.x + part.x, minZ: box.min.z + part.z, maxZ: box.max.z + part.z, height: box.max.y - box.min.y };
}

function volume(part: WorkplaneShape) {
  const geometry = textFillClosedGeometry(runtime, part)!;
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  let sum = 0;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const count = index ? index.count : position.count;
  for (let corner = 0; corner + 2 < count; corner += 3) {
    const at = (k: number) => (index ? index.getX(k) : k);
    a.fromBufferAttribute(position, at(corner));
    b.fromBufferAttribute(position, at(corner + 1));
    c.fromBufferAttribute(position, at(corner + 2));
    sum += a.dot(b.clone().cross(c)) / 6;
  }
  return Math.abs(sum);
}

describe("the logo's outline", () => {
  it("is brought to its longer side 1 about its middle, and nests its holes", () => {
    const rings = normalizedLogoRings([[[10, 10], [50, 10], [50, 30], [10, 30]], [[20, 15], [20, 25], [30, 25], [30, 15]]])!;
    expect(textLogoBox({ rings, size: 40 })).toEqual({ width: 40, depth: 20 });
    const shapes = textLogoShapes({ ...logo(), rings, size: 40 });
    expect(shapes).toHaveLength(1);
    expect(shapes[0].holes).toHaveLength(1);
  });

  it("is read back from a file only with an outline, its size kept in range", () => {
    expect(normalizeTextLogo({ rings: [], size: 20 })).toBeUndefined();
    expect(normalizeTextLogo({ rings: RING, size: 1000, place: "top", draw: "only", color: "#123456" })).toEqual({ rings: RING, size: 150, place: "top", draw: "only", color: "#123456" });
  });

  it("takes its room beside or above the letters, with the gap between", () => {
    const letters = { width: 40, depth: 10 };
    expect(boxWithLogo(logo(), letters)).toEqual({ width: 40 + TEXT_LOGO_GAP + 20, depth: 20 });
    expect(boxWithLogo(logo({ place: "top" }), letters)).toEqual({ width: 40, depth: 10 + TEXT_LOGO_GAP + 20 });
    const split = textLogoSplit(logo(), boxWithLogo(logo(), letters));
    expect(split.letters.width).toBeCloseTo(40, 6);
    expect(split.logoMiddle.x).toBeLessThan(split.lettersMiddle.x);
  });
});

describe("a name tag with a logo", () => {
  it("keeps the letter size it has without a logo", () => {
    expect(textLetterSize(tag())).toBeCloseTo(9, 3);
    expect(textLetterSize(tag({ place: "top" }))).toBeCloseTo(9, 3);
    expect(textLetterSize(tag(null))).toBeCloseTo(9, 3);
  });

  it("draws the letters on top, the logo in its own part beside them, and the layers under them round both", () => {
    const parts = textLayerShapes(tag(), NAME_TAG_LAYERS);
    expect(parts.map((part) => part.textLogo?.draw)).toEqual(["without", "only", "with", "with"]);
    const [letters, logoPart, rim, plate] = parts;
    expect(logoPart.color).toBe("#f28c28");
    expect(logoPart.elevation).toBeCloseTo(letters.elevation ?? 0, 6);
    expect(logoPart.height).toBeCloseTo(letters.height, 6);
    const lettersBox = footprint(letters);
    const logoBox = footprint(logoPart);
    // The logo stands left of the letters, the gap between.
    expect(logoBox.maxX).toBeLessThan(lettersBox.minX - TEXT_LOGO_GAP * 0.5);
    expect(logoBox.maxX - logoBox.minX).toBeCloseTo(20, 1);
    // The rim and the plate reach round letters and logo.
    const rimBox = footprint(rim);
    const plateBox = footprint(plate);
    expect(rimBox.minX).toBeLessThan(logoBox.minX - 1);
    expect(rimBox.maxX).toBeGreaterThan(lettersBox.maxX + 1);
    expect(plateBox.minX).toBeLessThan(rimBox.minX);
    // The logo's hole is the logo's: its part is a ring, 20² less 8².
    expect(volume(logoPart)).toBeCloseTo((400 - 64) * logoPart.height, 0);
  });

  it("puts the logo above the letters when asked", () => {
    const parts = textLayerShapes(tag({ place: "top" }), NAME_TAG_LAYERS);
    const lettersBox = footprint(parts[0]);
    const logoBox = footprint(parts[1]);
    // The tops of the letters are towards -z: the logo above them is further that way.
    expect(logoBox.maxZ).toBeLessThan(lettersBox.minZ);
  });

  it("is read back with its logo and the logo's colour, and builds the same parts again", () => {
    const parts = textLayerShapes(tag(), NAME_TAG_LAYERS);
    const recoloured = parts.map((part) => (part.textLogo?.draw === "only" ? { ...part, color: "#0000ff" } : part));
    const stack = textLayersOf(recoloured)!;
    expect(stack.layers).toHaveLength(NAME_TAG_LAYERS.length);
    expect(stack.source.textLogo).toMatchObject({ draw: "with", color: "#0000ff", place: "left", size: 20 });
    const again = textLayerShapes(stack.source, stack.layers, stack.ids, stack.keyring, stack.flush, stack.back);
    expect(again.map((part) => part.id)).toEqual(recoloured.map((part) => part.id));
    expect(again[1].color).toBe("#0000ff");
  });

  it("has its finished width with the logo, and a finished width gives the letter size", () => {
    const source = tag();
    const width = nameTagFinishedWidth(source, NAME_TAG_LAYERS)!;
    const plain = nameTagFinishedWidth(tag(null), NAME_TAG_LAYERS)!;
    expect(width - plain).toBeCloseTo(20 + TEXT_LOGO_GAP, 3);
    const size = nameTagLetterSizeFor(source, NAME_TAG_LAYERS, width + 10)!;
    const wider = tag({}, size);
    expect(nameTagFinishedWidth(wider, NAME_TAG_LAYERS)).toBeCloseTo(width + 10, 2);
  });

  it("lays letters and logo in flush in the layer under them", () => {
    const layers: TextLayer[] = NAME_TAG_LAYERS.map((layer) => ({ ...layer }));
    const parts = textLayerShapes(tag(), layers, [], null, { depth: 0.8 });
    const [letters, logoPart, rim] = parts;
    expect(logoPart.textFlush).toEqual(letters.textFlush);
    // The rim's pocket takes letters and logo: what is left of it is its own area less both, 0.8 lower.
    const full = volume({ ...rim, textFlush: undefined });
    const pocketed = volume(rim);
    expect(full - pocketed).toBeGreaterThan((400 - 64) * 0.8 * 0.9);
  });

  it("is kept in a .lyl file with its place, size and colour", async () => {
    const parts = textLayerShapes(tag({ place: "right", size: 15, color: "#00aa00" }), NAME_TAG_LAYERS);
    const exported = await exportLylProject({
      projectId: "project-logo", projectName: "Logo", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: parts, history: [editorHistoryEntry(parts, [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const stack = textLayersOf((await importLylProject(exported)).shapes)!;
    expect(stack.source.textLogo).toMatchObject({ place: "right", size: 15, color: "#00aa00", rings: RING });
  });

  it("goes onto every tag of a name list, at the same letter size", () => {
    const stack = textLayersOf(textLayerShapes(tag(), NAME_TAG_LAYERS))!;
    const tags = nameTagsFor(stack, ["Anna", "Bartholomew"], 5, { id: "first", ids: stack.ids });
    tags.forEach((made) => {
      const read = textLayersOf(made.groupedShapes!)!;
      expect(read.source.textLogo).toMatchObject({ place: "left", size: 20 });
      expect(textLetterSize(read.source)).toBeCloseTo(9, 3);
    });
  });

  it("bridges the gap to a round logo, following both outlines", () => {
    const circle = Array.from({ length: 48 }, (_, i) => ({ x: -10 + 5 * Math.cos((i / 48) * Math.PI * 2), z: 5 * Math.sin((i / 48) * Math.PI * 2) }));
    const letters = [[{ x: -2, z: -3 }, { x: 10, z: -3 }, { x: 10, z: 3 }, { x: -2, z: 3 }]];
    const bridge = textLogoBridge("left", [circle], letters)!;
    expect(bridge).not.toBeNull();
    const xs = bridge.map((p) => p.x);
    const zs = bridge.map((p) => p.z);
    // From just inside the circle to just inside the letters, over the stretch both share.
    expect(Math.min(...xs)).toBeLessThan(-5);
    expect(Math.min(...xs)).toBeGreaterThan(-10);
    expect(Math.max(...xs)).toBeCloseTo(-1.7, 3);
    expect(Math.min(...zs)).toBeLessThan(-2.9);
    expect(Math.max(...zs)).toBeGreaterThan(2.9);
    // On top the bridge runs down from the logo to the letters.
    const above = circle.map((p) => ({ x: p.x + 10, z: p.z - 10 }));
    const top = textLogoBridge("top", [above], letters)!;
    expect(Math.min(...top.map((p) => p.z))).toBeLessThan(-5);
    expect(Math.max(...top.map((p) => p.z))).toBeCloseTo(-2.7, 3);
    // Nothing to join when they share no stretch.
    expect(textLogoBridge("left", [circle.map((p) => ({ x: p.x, z: p.z + 20 }))], letters)).toBeNull();
  });

  it("joins a round logo to the letters in the wider layers under them, not in the top layer nor one as wide as the letters", () => {
    const round = normalizedLogoRings([Array.from({ length: 48 }, (_, i) => [Math.cos((i / 48) * Math.PI * 2), Math.sin((i / 48) * Math.PI * 2)] as [number, number])])!;
    const pieces = (draw: TextLogo["draw"], grow = 0.5) => {
      const shape: WorkplaneShape = { ...tag({ rings: round, draw }), ...(grow ? { textStroke: { width: grow, align: "grow", join: "round", cap: "round" } } : {}) };
      const glyphs = textGlyphShapes(shape)!;
      const sections = glyphs.glyphs.map(({ glyph, map }) => new runtime.CrossSection([glyph.extractPoints(8).shape.map((p) => { const at = map(p); return [at.x, at.z] as [number, number]; })], "EvenOdd"));
      return runtime.CrossSection.union(sections).decompose().map((piece) => piece.bounds());
    };
    const logoPiece = (bounds: ReturnType<typeof pieces>) => bounds.reduce((a, b) => (a.min[0] < b.min[0] ? a : b));
    // Under the letters the logo's piece reaches into the first letter; in the top layer it stands alone.
    const under = logoPiece(pieces("with"));
    const alone = logoPiece(pieces("only"));
    expect(under.max[0]).toBeGreaterThan(alone.max[0] + TEXT_LOGO_GAP);
    // A layer that reaches no further than the letters gets no bridge: it would stand out on its own.
    expect(logoPiece(pieces("with", 0)).max[0]).toBeCloseTo(logoPiece(pieces("only", 0)).max[0], 3);
  });
});

describe("review round 1 of #2621", () => {
  it("leaves the logo's part out of upright, curved and stretched text, and never draws letters twice", () => {
    for (const change of [{ textVertical: true }, { textCurved: true }, { textStretch: true }] as Partial<WorkplaneShape>[]) {
      const parts = textLayerShapes({ ...tag(), ...change } as WorkplaneShape, NAME_TAG_LAYERS);
      expect(parts.filter((part) => part.textLogo?.draw === "only")).toHaveLength(0);
    }
  });

  it("keeps the logo's own colour when a layer is recoloured, also after a rebuild inside a group", () => {
    const parts = textLayerShapes(tag(), NAME_TAG_LAYERS).map((part) => ({ ...part, id: `${part.id}-group-child-abc` }));
    const logoPart = parts.find((part) => part.textLogo?.draw === "only")!;
    const grouped = { id: "g", name: "g", kind: "group", groupedShapes: parts } as unknown as WorkplaneShape;
    const stack = textLayersOf(parts)!;
    const recoloured = recoloredTagLayers(grouped, stack.ids, stack.layers.map((layer, index) => (index === 0 ? { ...layer, color: "#ff0000" } : layer)));
    expect(recoloured.groupedShapes!.find((part) => part.textLogo?.draw === "only")!.color).toBe(logoPart.color);
  });

  it("drops rings of fewer than three points and reads a file's logo back in its normal form", () => {
    const read = normalizeTextLogo({ rings: [[[999, 999]], ...RING], size: 20 })!;
    expect(read.rings).toHaveLength(2);
    expect(textLogoBox(read).width).toBeCloseTo(20, 3);
  });

  it("keeps the back text on the only layer of a one-layer tag with a logo", () => {
    const parts = textLayerShapes(tag(), [NAME_TAG_LAYERS[0]], [], null, null, { text: "Back", size: 4, depth: 0.4 });
    expect(parts.find((part) => part.textLogo?.draw === "with" || part.textLogo?.draw === "without")!.textBack).toBeDefined();
    expect(parts.find((part) => part.textLogo?.draw === "only")!.textBack).toBeUndefined();
  });

  it("gives the letter size for a finished width also with a logo on top wider than the letters", () => {
    const source = tag({ place: "top", size: 40 }, 9);
    const target = nameTagFinishedWidth(source, NAME_TAG_LAYERS)! + 10;
    const size = nameTagLetterSizeFor(source, NAME_TAG_LAYERS, target)!;
    const after = { ...source, ...textLetterSizePatch(source, size) } as WorkplaneShape;
    expect(nameTagFinishedWidth(after, NAME_TAG_LAYERS)!).toBeCloseTo(target, 0);
  });
});
