import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";

/*
 * A box with one rounded edge, hollowed with sharp inner edges and then resized: its walls are made again from the body
 * stretched to the new size, whose surfaces are splines. The kernel left the inside of the rounding 2 mm short of the
 * walls beside it and called the body valid; drawn, floor and walls were dented (3 to 26 % too much volume).
 */
let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
}, 120_000);

const near = (a: number, b: number) => Math.abs(a - b) < 1e-3;

/** Width x along x, height along y, depth along z, one edge rounded by 3 mm, then stretched. */
function stretchedBox(edge: "back bottom" | "upright", scale: [number, number, number]) {
  const box = cad.makeBoxFromCorners({ x: -20, y: 0, z: -15 }, { x: 20, y: 20, z: 15 });
  const rounded = cad.getSubShapes(box, "edge").filter((candidate) => {
    const b = cad.getBoundingBox(candidate, false);
    return edge === "upright" ? near(b.xmax, -20) && near(b.zmax, -15) : near(b.ymax, 0) && near(b.zmax, -15);
  });
  expect(rounded).toHaveLength(1);
  return cad.generalTransform(cad.fillet(box, rounded, 3), [scale[0], 0, 0, 0, 0, scale[1], 0, 0, 0, 0, scale[2], 0]);
}

function drawnVolume(shape: ShapeHandle) {
  const { positions: p, indices } = cad.tessellate(shape, { linearDeflection: 0.05, angularDeflection: 0.05 });
  let sum = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3];
    sum += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return sum / 6;
}

describe("a stretched body with a rounded edge, hollowed", () => {
  for (const edge of ["back bottom", "upright"] as const) {
    for (const [name, scale] of [["taller", [1, 1.2, 1]], ["wider", [1.25, 1, 1]]] as const) {
      for (const edges of ["sharp", "round"] as const) {
        it(`${edge} edge, ${name}, ${edges} inner edges: the drawn body is the exact one`, () => {
          const body = stretchedBox(edge, [...scale]);
          const hollow = shellSolid(cad, body, 1.2, "top", edges);
          expect(cad.isValid(hollow)).toBe(true);
          const [w, h, d] = [40 * scale[0], 20 * scale[1], 30 * scale[2]];
          // Walls and floor of 1.2 mm; the rounding takes less than 2 % off.
          const plain = w * h * d - (w - 2.4) * (h - 1.2) * (d - 2.4);
          const drawn = drawnVolume(hollow);
          expect(Math.abs(drawn / cad.getVolume(hollow) - 1)).toBeLessThan(0.002);
          expect(drawn).toBeLessThan(plain);
          expect(drawn).toBeGreaterThan(plain * 0.98);
        });
      }
    }
  }
});
