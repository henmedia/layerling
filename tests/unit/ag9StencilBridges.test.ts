import { describe, expect, it } from "vitest";
import { stencilBridges } from "@/lib/stencilBridges";

/*
 * The quick paths of the stencil bridges: a point is asked against the edges of a long loop in its own row of heights
 * only, against a placed bridge only inside that bridge's box, and a ray against an edge only if the edge's ends are
 * not clearly to one side of it. The bridges have to stay exactly the ones the plain search over every edge gave.
 */

type Ring = Array<[number, number]>;

const box = (x0: number, y0: number, x1: number, y1: number): Ring => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

function blob(cx: number, cy: number, rx: number, ry: number, n: number, wobble: number, phase: number, lobes: number): Ring {
  return Array.from({ length: n }, (_, k) => {
    const a = (2 * Math.PI * k) / n;
    const r = 1 + wobble * Math.sin(lobes * a + phase);
    return [cx + rx * r * Math.cos(a), cy + ry * r * Math.sin(a)] as [number, number];
  });
}

/** A hole with long upright teeth from above and below: most of its edges pass most heights. */
function comb(x0: number, y0: number, x1: number, y1: number, teeth: number): Ring {
  const ring: Ring = [[x0, y0]];
  const pitch = (x1 - x0) / (teeth * 2 + 1);
  const middle = (y0 + y1) / 2;
  for (let k = 0; k < teeth; k += 1) {
    const x = x0 + pitch * (2 * k + 1);
    ring.push([x, y0], [x, middle - 6], [x + pitch, middle - 6], [x + pitch, y0]);
  }
  ring.push([x1, y0], [x1, y1]);
  for (let k = teeth - 1; k >= 0; k -= 1) {
    const x = x0 + pitch * (2 * k + 1);
    ring.push([x + pitch, y1], [x + pitch, middle + 6], [x, middle + 6], [x, y1]);
  }
  ring.push([x0, y1]);
  return ring;
}

/** The bridges to six decimals, as one short number: the same bridges give the same number. */
function print(rects: Ring[]) {
  const text = rects.map((rect) => rect.map(([x, y]) => `${x.toFixed(6)},${y.toFixed(6)}`).join(" ")).join("|").replace(/-0\.000000/g, "0.000000");
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return hash;
}

function curvedParts(): Ring[] {
  const loops: Ring[] = [box(0, 0, 300, 200)];
  for (let h = 0; h < 6; h += 1) {
    const cx = 50 + (h % 3) * 100;
    const cy = 50 + Math.floor(h / 3) * 100;
    loops.push(blob(cx, cy, 42, 38, 140, 0.04, h, 5).reverse(), blob(cx - 18, cy, 12, 16, 70, 0.08, h * 2, 3), blob(cx + 18, cy, 12, 16, 70, 0.08, h * 2 + 1, 4));
  }
  return loops;
}

/** Squares and diamonds on a half-millimetre grid in one hole: rays run exactly through corners and along edges. */
function gridParts(): Ring[] {
  const loops: Ring[] = [box(-5, -5, 45, 35), box(0, 0, 40, 30)];
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 3; row += 1) {
      const x = 5 + column * 10 + (row % 2) * 2.5;
      const y = 5 + row * 10;
      loops.push((column + row) % 2 === 0 ? box(x - 2, y - 2, x + 2, y + 2) : [[x, y - 2.5], [x + 2.5, y], [x, y + 2.5], [x - 2.5, y]]);
    }
  }
  return loops;
}

describe("stencil bridges on long outlines", () => {
  // What the search over every edge gave for these outlines: bridges, parts no bridge reaches, and the bridges' print.
  const known: Array<{ name: string; loops: () => Ring[]; width: number; count: number; bridges: number; unheld: number; print: number }> = [
    { name: "twelve curved parts in six curved holes", loops: curvedParts, width: 1.5, count: 2, bridges: 24, unheld: 0, print: 3591576610 },
    { name: "three bridges each, wider", loops: curvedParts, width: 2.5, count: 3, bridges: 36, unheld: 0, print: 2068066882 },
    { name: "parts on a grid in one hole", loops: gridParts, width: 1, count: 2, bridges: 22, unheld: 0, print: 3601450937 },
    { name: "parts on a grid, one bridge each", loops: gridParts, width: 0.5, count: 1, bridges: 12, unheld: 0, print: 2496479177 },
    { name: "a round part between the teeth of a comb", loops: () => [box(-10, -10, 110, 50), comb(0, 0, 100, 40, 12), blob(50, 20, 30, 3, 64, 0, 0, 1), blob(20, 20.5, 4, 2.5, 24, 0.1, 1, 3)], width: 0.8, count: 2, bridges: 4, unheld: 0, print: 2045710923 },
    { name: "the same far from the origin", loops: () => [box(-10, -10, 110, 50), comb(0, 0, 100, 40, 12), blob(50, 20, 30, 3, 64, 0, 0, 1)].map((ring) => ring.map(([x, y]) => [x + 20000, y - 7000] as [number, number])), width: 0.8, count: 2, bridges: 2, unheld: 0, print: 3170907415 },
  ];

  for (const { name, loops, width, count, bridges, unheld, print: expected } of known) {
    it(`finds the same bridges as before: ${name}`, () => {
      const result = stencilBridges(loops(), { width, count });
      expect({ bridges: result.rects.length, unheld: result.unheld, print: print(result.rects) }).toEqual({ bridges, unheld, print: expected });
    });
  }
});
