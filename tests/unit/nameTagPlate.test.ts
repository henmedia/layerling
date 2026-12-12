import * as THREE from "three";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts } from "@/lib/textFonts";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { textDisplayGeometry, textFillClosedGeometry } from "@/lib/textFill";
import { textGlyphShapes, textLetterBox, textTwoLinesOf } from "@/lib/textGeometry";
import { textLayerShapes, textLayersOf } from "@/lib/textLayers";
import { NAME_TAG_LAYERS, nameTagLetterSizeFor, textLetterSize, textLetterSizePatch } from "@/lib/nameTag";
import { textHasFill } from "@/lib/textFill";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { nameTagSource } from "@/lib/editorTextTags";
import type { TextLogo, WorkplaneShape } from "@/types/layerling";

// A name on two lines and a rectangular plate under it (Discussion #2604).
let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

function tag(text = "Anna Smith", extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const base: WorkplaneShape = {
    id: "t", name: text, kind: "text", color: "#fff", x: 0, z: 0, rotation: 0,
    width: 60, depth: 14, height: 1.2, size: 60, text, ...extra,
  };
  return { ...base, ...textLetterSizePatch(base, 9) } as WorkplaneShape;
}

// The letters' own layer has no fill: it is drawn as the display draws it.
const bodyOf = (part: WorkplaneShape) => textFillClosedGeometry(runtime, part) ?? textDisplayGeometry(part);

function footprint(part: WorkplaneShape) {
  const geometry = bodyOf(part);
  expect(geometry).not.toBeNull();
  geometry!.computeBoundingBox();
  const box = geometry!.boundingBox!;
  return { minX: box.min.x + part.x, maxX: box.max.x + part.x, minZ: box.min.z + part.z, maxZ: box.max.z + part.z };
}

function area(part: WorkplaneShape) {
  const geometry = bodyOf(part);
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
  return Math.abs(sum) / part.height;
}

describe("a name on two lines", () => {
  it("breaks at the first space and leaves one word and a curve alone", () => {
    expect(textTwoLinesOf({ text: "Anna Smith van Dyke", textTwoLines: true })).toEqual(["Anna", "Smith van Dyke"]);
    expect(textTwoLinesOf({ text: "Anna", textTwoLines: true })).toBeNull();
    expect(textTwoLinesOf({ text: "Anna Smith", textTwoLines: false })).toBeNull();
    expect(textTwoLinesOf({ text: "Anna Smith", textTwoLines: true, textCurved: true })).toBeNull();
    expect(textTwoLinesOf({ text: "Anna Smith", textTwoLines: true, textVertical: true })).toBeNull();
  });

  it("keeps the letter size and makes the box deeper and narrower", () => {
    const one = tag();
    const two = nameTagSource(one, { twoLines: true });
    expect(textLetterSize(two)).toBeCloseTo(textLetterSize(one), 3);
    const before = textLetterBox(one);
    const after = textLetterBox(two);
    expect(after.depth).toBeGreaterThan(before.depth * 1.8);
    expect(after.width).toBeLessThan(before.width * 0.7);
    // Back to one line: the same box as before.
    const back = nameTagSource(two, { twoLines: false });
    expect(textLetterBox(back).width).toBeCloseTo(before.width, 3);
  });

  it("is the same box for a name of one word", () => {
    const one = tag("Anna");
    const two = nameTagSource(one, { twoLines: true });
    expect(textLetterBox(two).width).toBeCloseTo(textLetterBox(one).width, 3);
    expect(textLetterBox(two).depth).toBeCloseTo(textLetterBox(one).depth, 3);
  });

  it("draws both lines inside the layers' outline, one over the other", () => {
    const two = nameTagSource(tag(), { twoLines: true });
    const parts = textLayerShapes(two, NAME_TAG_LAYERS);
    const letters = footprint(parts[0]);
    const plate = footprint(parts[2]);
    expect(letters.minZ).toBeGreaterThanOrEqual(plate.minZ);
    expect(letters.maxZ).toBeLessThanOrEqual(plate.maxZ);
    const box = textLetterBox(two);
    // Two lines of capitals and a gap between them stand deeper than one line's worth.
    expect(letters.maxZ - letters.minZ).toBeGreaterThan(textLetterSize(two) * 2);
    expect(letters.maxX - letters.minX).toBeLessThanOrEqual(box.width + 1e-3);
  });
});

describe("a rectangular plate", () => {
  it("is on the layers under the letters, not on the letters", () => {
    const source = nameTagSource(tag(), { plate: true });
    const parts = textLayerShapes(source, NAME_TAG_LAYERS);
    expect(parts.map((part) => Boolean(part.textPlate))).toEqual([false, true, true]);
    const stack = textLayersOf(parts)!;
    expect(stack.source.textPlate).toBe(true);
    expect(stack.layers).toHaveLength(3);
    // No plate: the same layers read back without it.
    expect(textLayersOf(textLayerShapes(tag(), NAME_TAG_LAYERS))!.source.textPlate).toBeUndefined();
  });

  it("is a rectangle round the letters' box, rounded by the layer's widening", () => {
    const source = nameTagSource(tag(), { plate: true });
    const box = textLetterBox(source);
    const parts = textLayerShapes(source, NAME_TAG_LAYERS);
    [1, 2].forEach((index) => {
      const grow = NAME_TAG_LAYERS[index].grow;
      const spot = footprint(parts[index]);
      expect(spot.maxX - spot.minX).toBeCloseTo(box.width + 2 * grow, 1);
      expect(spot.maxZ - spot.minZ).toBeCloseTo(box.depth + 2 * grow, 1);
      // A rectangle with round corners of radius `grow`: its area is known, and it has no counters.
      const expected = box.width * box.depth + 2 * grow * (box.width + box.depth) + Math.PI * grow * grow;
      expect(area(parts[index])).toBeGreaterThan(expected * 0.97);
      expect(area(parts[index])).toBeLessThan(expected * 1.01);
    });
    // The letters' own layer still follows the letters: far less than their box.
    expect(area(parts[0])).toBeLessThan(box.width * box.depth * 0.7);
  });

  it("follows the letters again when switched off", () => {
    const plain = textLayerShapes(tag(), NAME_TAG_LAYERS);
    const plated = textLayerShapes(nameTagSource(tag(), { plate: true }), NAME_TAG_LAYERS);
    expect(area(plated[2])).toBeGreaterThan(area(plain[2]));
    const off = textLayerShapes(nameTagSource(nameTagSource(tag(), { plate: true }), { plate: false }), NAME_TAG_LAYERS);
    expect(area(off[2])).toBeCloseTo(area(plain[2]), 3);
  });

  it("holds the logo and the two lines too", () => {
    const logo: TextLogo = { rings: [[[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]], size: 18, place: "left", draw: "with", color: "#f28c28" };
    const source = nameTagSource(tag(), { twoLines: true, plate: true, logo });
    const parts = textLayerShapes(source, NAME_TAG_LAYERS);
    const logoPart = parts.find((part) => part.textLogo?.draw === "only")!;
    expect(logoPart.textPlate).toBeUndefined();
    const plate = footprint(parts.find((part) => part.textPlate)!);
    const mark = footprint(logoPart);
    expect(mark.minX).toBeGreaterThanOrEqual(plate.minX);
    expect(mark.maxX).toBeLessThanOrEqual(plate.maxX);
    expect(mark.minZ).toBeGreaterThanOrEqual(plate.minZ);
    expect(mark.maxZ).toBeLessThanOrEqual(plate.maxZ);
    expect(textLayersOf(parts)!.source.textPlate).toBe(true);
  });

  it("lays the layer above into a rectangular pocket when laid in flush", () => {
    const source = nameTagSource(tag(), { plate: true });
    const parts = textLayerShapes(source, NAME_TAG_LAYERS, [], null, { depth: 0.8 });
    expect(parts[1].textFlush?.pocket?.plate).toBeUndefined();
    expect(parts[2].textFlush?.pocket?.plate).toBe(true);
    expect(textFillClosedGeometry(runtime, parts[2])).not.toBeNull();
  });
});

describe("what a plate and two lines leave alone", () => {
  it("ignores the plate on upright and curved text", () => {
    const plated = nameTagSource(tag(), { plate: true });
    const upright = nameTagSource(plated, { vertical: true });
    const parts = textLayerShapes(upright, NAME_TAG_LAYERS, [], null, { depth: 0.8 });
    expect(parts.map((part) => part.textPlate)).toEqual([undefined, undefined, undefined]);
    expect(parts[2].textFlush?.pocket?.plate).toBeUndefined();
    expect(textGlyphShapes(parts[2])!.glyphs.length).toBeGreaterThan(1);
    const curved = { ...plated, textCurved: true } as WorkplaneShape;
    expect(textHasFill(curved)).toBe(false);
    expect(textLayerShapes(curved, NAME_TAG_LAYERS, [], null, { depth: 0.8 }).some((part) => part.textPlate || part.textFlush?.pocket?.plate)).toBe(false);
  });

  it("measures a straight two-line name after a curved one with the same words", () => {
    const curved = { ...nameTagSource(tag(), { twoLines: true }), textCurved: true } as WorkplaneShape;
    expect(nameTagLetterSizeFor(curved, NAME_TAG_LAYERS, 60)).toBeNull();
    const straight = nameTagSource(tag(), { twoLines: true });
    expect(textLetterBox(straight).depth).toBeGreaterThan(textLetterBox(tag()).depth * 1.8);
  });

  it("does not offer the two switches as shape defaults", () => {
    expect(shapeDefaultsFromShape({ ...tag(), textTwoLines: true, textPlate: true } as WorkplaneShape) ?? {}).not.toHaveProperty("textTwoLines");
  });
});
