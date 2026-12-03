import { describe, expect, it } from "vitest";
import { normalizeSurfaceTexture, surfaceTextureValueAt, type SurfaceTextureLayout } from "@/lib/surfaceTexture";

/**
 * All round on a pyramid that is lower than it is wide (discussion #1543): the view from above weighs more than the view
 * from the side there, and seen from above alone the grooves ran down the front and back but across the left and right.
 */
describe("surface texture all round on leaning faces", () => {
  const layout: SurfaceTextureLayout = { projection: "allRound", period: 3, cell: 3, around: null, angle: 0, center: [0, 0], radius: 10, rMin: 10, rMax: 10 };
  // A square pyramid 20 mm wide and 6 mm high (screen frame, z up): its sides slope about 31 degrees.
  const half = 10, height = 6;
  const len = Math.hypot(height, half);
  const faces = {
    front: { normal: [0, -height / len, half / len], at: (across: number, t: number) => [across * (1 - t), -half * (1 - t), height * t] },
    back: { normal: [0, height / len, half / len], at: (across: number, t: number) => [across * (1 - t), half * (1 - t), height * t] },
    left: { normal: [-height / len, 0, half / len], at: (across: number, t: number) => [-half * (1 - t), across * (1 - t), height * t] },
    right: { normal: [height / len, 0, half / len], at: (across: number, t: number) => [half * (1 - t), across * (1 - t), height * t] },
  };
  const valueOn = (face: keyof typeof faces, s: ReturnType<typeof normalizeSurfaceTexture>, across: number, t: number) => {
    const { normal, at } = faces[face];
    const [x, y, z] = at(across, t);
    return surfaceTextureValueAt(x, y, z, normal[0], normal[1], normal[2], s, layout);
  };

  it("runs the grooves up the slope on all four sides alike", () => {
    const s = { ...normalizeSurfaceTexture({ pattern: "grooves", angle: 0, spacing: 3 }), projection: "allRound" as const };
    for (const face of ["front", "back", "left", "right"] as const) {
      // Up the slope along one groove the value stays; across the side it rises and falls with the grooves.
      for (const across of [1.2, 2.9, 5.5]) {
        const below = valueOn(face, s, across / 0.9, 0.1), above = valueOn(face, s, across / 0.5, 0.5);
        expect(above, `${face} at ${across}`).toBeCloseTo(below, 6);
      }
      const values = Array.from({ length: 31 }, (_, k) => valueOn(face, s, -7.5 + k * 0.5, 0.2));
      expect(Math.max(...values) - Math.min(...values), face).toBeGreaterThan(0.5);
    }
  });

  it("gives knurling the same look on the front as on the side", () => {
    const s = { ...normalizeSurfaceTexture({ pattern: "knurl", angle: 30, spacing: 3 }), projection: "allRound" as const };
    // Front and left are the same side turned a quarter round the axis: the same point on each has the same value.
    for (const [across, t] of [[0.7, 0.1], [3.1, 0.3], [-4.4, 0.25], [6.2, 0.05]]) {
      expect(valueOn("left", s, across, t), `${across}, ${t}`).toBeCloseTo(valueOn("front", s, across, t), 6);
    }
  });

  it("keeps a level top as seen from above", () => {
    const grooves = { ...normalizeSurfaceTexture({ pattern: "grooves", angle: 0, spacing: 3 }), projection: "allRound" as const };
    // On a level top the grooves run along y, as before.
    for (const x of [0.4, 1.3, 2.2]) expect(surfaceTextureValueAt(x, 7, 5, 0, 0, 1, grooves, layout)).toBeCloseTo(surfaceTextureValueAt(x, -3, 5, 0, 0, 1, grooves, layout), 9);
  });
});
