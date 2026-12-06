import { describe, expect, it } from "vitest";
import { insideToScreenPositions, makeSurfaceTextureLayout, normalizeSurfaceTexture, surfaceTextureImageTile, surfaceTextureValueAt } from "@/lib/surfaceTexture";
import { prepareSurfaceBase } from "@/lib/surfaceTextureMesh";
import { SURFACE_TEXTURE_LABELS } from "@/lib/surfaceTextureShape";
import { surfaceTexturePresetImage, type GreyImage } from "@/lib/surfaceTextureImages";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";

type Vec3 = [number, number, number];

/** A closed box on the plate (inside frame, y up), two triangles a face, wound outward. */
function box(w: number, h: number, d: number): number[] {
  const p = (x: number, y: number, z: number): Vec3 => [(x - 0.5) * w, y * h, (z - 0.5) * d];
  const quads: Vec3[][] = [
    [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)],
    [p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)],
    [p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)],
    [p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)],
    [p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)],
    [p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)],
  ];
  return quads.flatMap(([a, b, c, d]) => [...a, ...b, ...c, ...a, ...c, ...d]);
}

const at = (image: GreyImage, x: number, y: number) => image.data[y * image.width + x];

describe("round surface images (Discussion #2309)", () => {
  it("are ready images with a label and a tile width", () => {
    for (const name of ["spiral", "dartboard", "circles"] as const) {
      expect(normalizeSurfaceTexture({ pattern: "image", image: name }).image).toBe(name);
      expect(surfaceTextureImageTile(name)).toBeGreaterThanOrEqual(45);
      const key = SURFACE_TEXTURE_LABELS.image[name] as keyof typeof MESSAGES_EN;
      expect(MESSAGES_EN[key]).toBeTruthy();
      expect(MESSAGES_DE[key]).toBeTruthy();
    }
  });

  it("keep the spiral and the dartboard on a disc round the tile's middle, the corners flat", () => {
    for (const name of ["spiral", "dartboard"] as const) {
      const image = surfaceTexturePresetImage(name, 128);
      for (const [x, y] of [[0, 0], [127, 0], [0, 127], [127, 127], [8, 8], [119, 119]]) expect(at(image, x, y)).toBe(0);
      // Something raised on the disc, and both heights in it.
      let raised = 0;
      for (let x = 20; x < 108; x += 1) if (at(image, x, 64) > 128) raised += 1;
      expect(raised).toBeGreaterThan(10);
      expect(raised).toBeLessThan(88);
    }
  });

  it("winds the spiral: along a ray its line comes back once a turn, a little further out each time", () => {
    const image = surfaceTexturePresetImage("spiral", 256);
    const crossings = (row: number, from: number, to: number, step: number) => {
      const hits: number[] = [];
      let wasUp = false;
      for (let x = from; x !== to; x += step) {
        const up = at(image, x, row) > 128;
        if (up && !wasUp) hits.push(x);
        wasUp = up;
      }
      return hits;
    };
    // Seven turns: about seven lines out to the right and out to the left, the ones on the left half a turn further out.
    const right = crossings(128, 128, 256, 1).map((x) => x - 128);
    const left = crossings(128, 127, -1, -1).map((x) => 127 - x);
    expect(right.length).toBeGreaterThanOrEqual(6);
    expect(left.length).toBeGreaterThanOrEqual(6);
    expect(Math.abs(right[3] - left[3])).toBeGreaterThan(3);
  });

  it("draws the dartboard's twenty fields at two heights", () => {
    const image = surfaceTexturePresetImage("dartboard", 256);
    const levels = new Set<number>();
    // Round the ring between the bull and the treble ring, in the middle of each field.
    for (let k = 0; k < 20; k += 1) {
      const turn = (k / 20) * 2 * Math.PI;
      const r = 0.35 * 0.47 * 256;
      const x = Math.round(127.5 + r * Math.cos(turn)), y = Math.round(127.5 - r * Math.sin(turn));
      levels.add(Math.round(at(image, x, y) / 32));
    }
    expect(levels.size).toBe(2);
  });

  it("lays the circles over each other without a seam where the tiles meet", () => {
    const image = surfaceTexturePresetImage("circles", 256);
    let jump = 0, inner = 0;
    for (let i = 0; i < 256; i += 1) {
      jump = Math.max(jump, Math.abs(at(image, 0, i) - at(image, 255, i)), Math.abs(at(image, i, 0) - at(image, i, 255)));
      inner = Math.max(inner, Math.abs(at(image, 127, i) - at(image, 128, i)));
    }
    // A step over the tiles' border no larger than one between two points inside.
    expect(jump).toBeLessThanOrEqual(Math.max(inner, 40));
    let flat = 0;
    for (const value of image.data) if (value === 0) flat += 1;
    expect(flat).toBeLessThan(image.data.length * 0.6);
  });
});

describe("a round image on a face (Discussion #2309)", () => {
  it("sits in the middle of the face, wherever the body stands, not four quarters of it", () => {
    for (const shift of [0, 37, -81]) {
      const positions = box(60, 10, 60).map((value, i) => (i % 3 === 0 ? value + shift : value));
      const base = prepareSurfaceBase(insideToScreenPositions(positions));
      const s = normalizeSurfaceTexture({ pattern: "image", image: "dartboard", projection: "flat", axis: "z", spacing: 50 });
      const layout = makeSurfaceTextureLayout(base, s);
      const cx = (base.min[0] + base.max[0]) / 2, cy = (base.min[1] + base.max[1]) / 2, top = base.max[2];
      const at = (dx: number, dy: number) => surfaceTextureValueAt(cx + dx, cy + dy, top, 0, 0, 1, s, layout);
      // The bull in the middle, raised; the tile's corners round it flat.
      expect(at(0, 0)).toBeGreaterThan(0.6);
      for (const [dx, dy] of [[23, 23], [-23, 23], [23, -23], [-23, -23]]) expect(at(dx, dy)).toBeLessThan(0.05);
    }
  });
});
