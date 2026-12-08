import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { contoursFromCommands, normalizeGlyphContours, typefaceFromFontFile } from "@/lib/customFonts";
import { loadTextFonts, registerCustomFont, resetCustomFontsForTests, textFont } from "@/lib/textFonts";
import { createTextGeometry } from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A letter whose contours overlap is merged into one outline when a font of one's own is read.
 * The merged outline has to keep the letter's counter as a hole: written clockwise like the
 * outer, three.js takes it for a second body and the counter comes out filled - the A, a, b, d, e
 * of a variable font such as Bahnschrift, and the Å of Noto Sans, whose ring overlaps the A.
 */

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  await loadTextFonts();
});

beforeEach(() => resetCustomFontsForTests());

type Loop = Array<[number, number]>;
const square = (x0: number, y0: number, x1: number, y1: number, clockwise: boolean): Loop => {
  const corners: Loop = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return clockwise ? corners.reverse() : corners;
};
const commands = (loops: Loop[]) => loops.flatMap((loop) => [
  { type: "M", x: loop[0][0], y: loop[0][1] },
  ...loop.slice(1).map(([x, y]) => ({ type: "L", x, y })),
  { type: "Z" },
]);
const signedArea = (points: Array<{ x: number; y: number }>) => points.reduce((sum, point, index) => {
  const next = points[(index + 1) % points.length];
  return sum + point.x * next.y - next.x * point.y;
}, 0) / 2;
const contourArea = (contour: { start: { x: number; y: number }; segments: Array<{ x: number; y: number }> }) =>
  signedArea([contour.start, ...contour.segments.map((segment) => ({ x: segment.x, y: segment.y }))]);

/** The volume a mesh encloses; bodies that run through each other count twice where they overlap. */
function meshVolume(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let volume = 0;
  for (let i = 0; i < count; i += 3) {
    a.fromBufferAttribute(position, index ? index.getX(i) : i);
    b.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1);
    c.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2);
    volume += a.dot(b.cross(c)) / 6;
  }
  return volume;
}

// A ring 600 wide with a counter of 300, and a tail drawn over its lower right corner as a contour of its own.
const RING = [square(0, 0, 600, 600, true), square(150, 150, 450, 450, false)];
const TAIL = square(500, -100, 650, 100, true);

async function fontFile(): Promise<ArrayBuffer> {
  const { Font, Glyph, Path } = (await import("opentype.js")) as unknown as {
    Font: new (options: Record<string, unknown>) => { toArrayBuffer(): ArrayBuffer };
    Glyph: new (options: Record<string, unknown>) => unknown;
    Path: new () => { moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; close(): void };
  };
  const path = (loops: Loop[]) => {
    const drawn = new Path();
    loops.forEach((loop) => {
      drawn.moveTo(loop[0][0], loop[0][1]);
      loop.slice(1).forEach(([x, y]) => drawn.lineTo(x, y));
      drawn.close();
    });
    return drawn;
  };
  const glyphs = [
    new Glyph({ name: ".notdef", advanceWidth: 700, path: new Path() }),
    new Glyph({ name: "space", unicode: 0x20, advanceWidth: 700, path: new Path() }),
    new Glyph({ name: "H", unicode: 0x48, advanceWidth: 700, path: path([square(0, 0, 600, 600, true)]) }),
    new Glyph({ name: "Q", unicode: 0x51, advanceWidth: 700, path: path([...RING, TAIL]) }),
  ];
  return new Font({ familyName: "Counters", styleName: "Regular", unitsPerEm: 1000, ascender: 800, descender: -200, glyphs }).toArrayBuffer();
}

describe("the counter of a letter whose contours overlap", () => {
  it("is written counter-clockwise, as a hole, when the outline is merged", () => {
    const merged = normalizeGlyphContours(contoursFromCommands(commands([...RING, TAIL])), runtime);
    const areas = merged.map(contourArea);
    expect(areas).toHaveLength(2);
    // The outer first, clockwise: ring and tail less the corner they share. Then its counter, the other way round.
    expect(areas[0]).toBeCloseTo(-(600 * 600 + 150 * 200 - 100 * 100), 3);
    expect(areas[1]).toBeCloseTo(300 * 300, 3);
  });

  it("writes each hole after the body it lies in, an island inside a counter included", () => {
    // A frame, an island in its counter with a counter of its own, and a bar over the frame's edge that makes it all merge.
    const merged = normalizeGlyphContours(contoursFromCommands(commands([
      square(0, 0, 1000, 1000, true), square(100, 100, 900, 900, false),
      square(300, 300, 700, 700, true), square(400, 400, 600, 600, false),
      square(950, 400, 1100, 600, true),
    ])), runtime);
    const areas = merged.map(contourArea);
    expect(areas.map((area) => Math.sign(area))).toEqual([-1, 1, -1, 1]);
    const bySize = [...areas].sort((a, b) => a - b);
    // Bodies: frame with bar (1,000,000 + 100 * 200) and island; holes: 800 and 200 wide.
    expect(bySize[0]).toBeCloseTo(-1_020_000, 3);
    expect(bySize[1]).toBeCloseTo(-160_000, 3);
    expect(Math.abs(areas[areas.findIndex((area) => Math.abs(area + 1_020_000) < 1) + 1])).toBeCloseTo(640_000, 3);
    expect(Math.abs(areas[areas.findIndex((area) => Math.abs(area + 160_000) < 1) + 1])).toBeCloseTo(40_000, 3);
  });

  it("leaves a mark that only touches its letter a body: an ogonek that starts on the letter's lower edge", () => {
    // Segoe UI Variable draws its ogonek (Ą, Ę, Į, Ų) this way: below the letter, its first point on the baseline.
    const letter = square(0, 0, 600, 600, true);
    const mark: Loop = [[300, 0], [500, 0], [500, -200], [300, -200]];
    for (const merged of [normalizeGlyphContours(contoursFromCommands(commands([letter, mark]))), normalizeGlyphContours(contoursFromCommands(commands([letter, mark])), runtime)]) {
      expect(merged.map(contourArea)).toEqual([-360_000, -40_000]);
    }
    // A counter that touches the outline from inside is still a hole.
    const inside = normalizeGlyphContours(contoursFromCommands(commands([letter, [[300, 0], [500, 200], [300, 400], [100, 200]]])));
    expect(inside.map(contourArea)).toEqual([-360_000, 80_000]);
  });

  it("stays open in the text the editor builds from the font", async () => {
    const typeface = await typefaceFromFontFile(await fontFile(), "counters.ttf", runtime);
    registerCustomFont(typeface, true);
    const outlines = textFont(typeface.id).generateShapes("Q", 100);
    expect(outlines.map((outline) => outline.holes.length)).toEqual([1]);
    const shape = { id: "t", name: "Text", kind: "text", color: "#000", x: 0, z: 0, size: 40, width: 40, depth: 40, height: 3, rotation: 0, text: "Q", font: typeface.id } as WorkplaneShape;
    const geometry = createTextGeometry(shape);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    // The letter is 650 units wide and 700 tall; the mesh says what those became, and it is 3 high.
    const perUnit = ((box.max.x - box.min.x) / 650) * ((box.max.z - box.min.z) / 700);
    const solid = (600 * 600 + 150 * 200 - 100 * 100 - 300 * 300) * perUnit * 3;
    // Filled, the counter would add twice its 300 by 300 to that.
    expect(Math.abs(meshVolume(geometry))).toBeCloseTo(solid, 1);
  });

  it("stays open in a real font: the ring of Noto Sans' Å overlaps the A below it", async () => {
    const buffer = readFileSync(join(process.cwd(), "node_modules/next/dist/compiled/@vercel/og/noto-sans-v27-latin-regular.ttf"));
    const typeface = await typefaceFromFontFile(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer, "noto.ttf", runtime);
    registerCustomFont(typeface, true);
    // One body with two holes: the A's counter and the ring's.
    expect(textFont(typeface.id).generateShapes("Å", 100).map((outline) => outline.holes.length)).toEqual([2]);
    // A letter that was never merged keeps its counter as before.
    expect(textFont(typeface.id).generateShapes("O", 100).map((outline) => outline.holes.length)).toEqual([1]);
  });
});
