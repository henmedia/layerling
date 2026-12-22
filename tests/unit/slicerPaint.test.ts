import { describe, expect, it } from "vitest";
import { slicerPaintPieces } from "@/lib/slicerPaint";

/** A painted triangle as the slicers keep it: split into smaller ones, or a leaf with a filament. */
type Node = { filament: number } | { sides: 1 | 2 | 3; special: 0 | 1 | 2; children: Node[] };

/**
 * The text Bambu Studio writes for a node (TriangleSelector::serialize and FacetsAnnotation::get_triangle_as_string,
 * written again here from their source): the bits in order, four to a digit, the first digit last.
 */
function slicerText(node: Node) {
  const bits: boolean[] = [];
  const push = (value: number, count: number) => {
    for (let bit = 0; bit < count; bit += 1) bits.push(Boolean(value & (1 << bit)));
  };
  const visit = (entry: Node) => {
    if ("filament" in entry) {
      push(0, 2);
      let n = entry.filament;
      if (n >= 3) {
        push(0b11, 2);
        n -= 3;
        while (n >= 15) {
          push(0b1111, 4);
          n -= 15;
        }
        push(n, 4);
      } else {
        push(n, 2);
      }
      return;
    }
    push(entry.sides, 2);
    push(entry.special, 2);
    for (let child = entry.sides; child >= 0; child -= 1) visit(entry.children[child]);
  };
  visit(node);
  let text = "";
  for (let at = 0; at < bits.length; at += 4) {
    let digit = 0;
    for (let bit = 3; bit >= 0; bit -= 1) digit = (digit << 1) | (bits[at + bit] ? 1 : 0);
    text = digit.toString(16).toUpperCase() + text;
  }
  return text;
}

const TRIANGLE = [0, 0, 0, 8, 0, 0, 0, 8, 0];

function area(corners: number[]) {
  const [ax, ay, , bx, by, , cx, cy] = corners;
  return ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2;
}

describe("slicerPaintPieces", () => {
  it("reads a whole triangle in one filament, as layerling's own export writes it", () => {
    // threemfExport.ts paintColor: 1 and 2 in one digit, 3 to 17 in two, 18 to 32 in three.
    const filaments = { "4": 1, "8": 2, "0C": 3, "EC": 17, "0FC": 18, "EFC": 32, "0": 0 };
    for (const [text, filament] of Object.entries(filaments)) {
      const read = slicerPaintPieces(text, TRIANGLE);
      expect(read, text).toEqual({ pieces: [{ corners: TRIANGLE, filament }], split: false });
    }
  });

  it("gives no paint for an empty text or one that is not hexadecimal, as the slicers drop it", () => {
    expect(slicerPaintPieces("", TRIANGLE)).toBeNull();
    expect(slicerPaintPieces(undefined, TRIANGLE)).toBeNull();
    expect(slicerPaintPieces("4G", TRIANGLE)).toBeNull();
    expect(slicerPaintPieces(" 4", TRIANGLE)).toBeNull();
  });

  it("splits a triangle at the middle of its sides, the last child written first", () => {
    // One side split from side 0: the middle of the side from corner 1 to corner 2.
    const one = slicerPaintPieces(slicerText({ sides: 1, special: 0, children: [{ filament: 1 }, { filament: 2 }] }), TRIANGLE)!;
    expect(one.split).toBe(true);
    expect(one.pieces).toEqual([
      { corners: [4, 4, 0, 0, 8, 0, 0, 0, 0], filament: 2 },
      { corners: [0, 0, 0, 8, 0, 0, 4, 4, 0], filament: 1 },
    ]);
    // All three sides: the middle one last in the file's order, so read first.
    const three = slicerPaintPieces(slicerText({ sides: 3, special: 0, children: [{ filament: 1 }, { filament: 0 }, { filament: 2 }, { filament: 5 }] }), TRIANGLE)!;
    expect(three.pieces.map((piece) => [piece.corners, piece.filament])).toEqual([
      [[4, 0, 0, 4, 4, 0, 0, 4, 0], 5],
      [[4, 4, 0, 0, 8, 0, 0, 4, 0], 2],
      [[4, 0, 0, 8, 0, 0, 4, 4, 0], 0],
      [[0, 0, 0, 4, 0, 0, 0, 4, 0], 1],
    ]);
  });

  it("starts a split at its special side", () => {
    // Two sides split from side 1: corners taken as 1, 2, 0.
    const read = slicerPaintPieces(slicerText({ sides: 2, special: 1, children: [{ filament: 3 }, { filament: 4 }, { filament: 6 }] }), TRIANGLE)!;
    expect(read.pieces.map((piece) => [piece.corners, piece.filament])).toEqual([
      [[0, 8, 0, 0, 0, 0, 4, 0, 0], 6],
      [[4, 4, 0, 0, 8, 0, 4, 0, 0], 4],
      [[8, 0, 0, 4, 4, 0, 4, 0, 0], 3],
    ]);
  });

  it("reads deep paint back exactly as it was written, every piece turned like the triangle", () => {
    // A painting of a few hundred pieces, made the same way every time.
    let seed = 7;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const leaves: number[] = [];
    const grow = (depth: number): Node => {
      if (depth > 6 || random() < 0.25) {
        const filament = Math.floor(random() * 33);
        leaves.push(filament);
        return { filament };
      }
      const sides = (1 + Math.floor(random() * 3)) as 1 | 2 | 3;
      const special = (sides === 3 ? 0 : Math.floor(random() * 3)) as 0 | 1 | 2;
      return { sides, special, children: Array.from({ length: sides + 1 }, () => grow(depth + 1)) };
    };
    const tree = grow(0);
    const read = slicerPaintPieces(slicerText(tree), TRIANGLE)!;
    expect(read.pieces.length).toBe(leaves.length);
    // Read depth first with the last child first: the leaves come in the order the text holds them.
    const inTextOrder: number[] = [];
    const visit = (node: Node) => {
      if ("filament" in node) inTextOrder.push(node.filament);
      else for (let child = node.sides; child >= 0; child -= 1) visit(node.children[child]);
    };
    visit(tree);
    expect(read.pieces.map((piece) => piece.filament)).toEqual(inTextOrder);
    // The pieces cover the triangle, each turned the same way as it.
    expect(read.pieces.every((piece) => area(piece.corners) > 0)).toBe(true);
    expect(read.pieces.reduce((sum, piece) => sum + area(piece.corners), 0)).toBeCloseTo(area(TRIANGLE), 9);
  });

  it("leaves what is not read yet unpainted when a text breaks off or names a side a triangle has not", () => {
    // Split on all sides, but only two children given: the other two stay unpainted.
    const short = slicerPaintPieces("843", TRIANGLE)!;
    expect(short.pieces.map((piece) => piece.filament)).toEqual([1, 2, 0, 0]);
    // A filament past 2 whose number is missing.
    expect(slicerPaintPieces("C", TRIANGLE)!.pieces).toEqual([{ corners: TRIANGLE, filament: 0 }]);
    // One side split from side 3, which a triangle has not.
    expect(slicerPaintPieces("D", TRIANGLE)!.pieces).toEqual([{ corners: TRIANGLE, filament: 0 }]);
    // All three sides split from side 1: the slicers allow that only from side 0.
    expect(slicerPaintPieces("4447", TRIANGLE)!.pieces).toEqual([{ corners: TRIANGLE, filament: 0 }]);
  });

  it("reads a text of many thousand pieces without running out of calls, while capping hostile depth by default", () => {
    // A balanced depth-6 tree (4,096 pieces) passes default limits cleanly.
    const balanced = (depth: number): Node => (depth === 0
      ? { filament: 1 }
      : { sides: 3, special: 0, children: [balanced(depth - 1), balanced(depth - 1), balanced(depth - 1), balanced(depth - 1)] });
    const wide = slicerPaintPieces(slicerText(balanced(6)), TRIANGLE)!;
    expect(wide.split).toBe(true);
    expect(wide.exceeded).toBeUndefined();
    expect(wide.pieces.length).toBe(4096);
    // Always the first child split again, 3000 levels deep: refused by the default depth cap, and iterative when raised.
    const nibbles: string[] = [];
    for (let level = 0; level < 3000; level += 1) nibbles.push("1", "4");
    nibbles.push("8");
    const deepText = nibbles.reverse().join("");
    expect(slicerPaintPieces(deepText, TRIANGLE)?.exceeded).toBe(true);
    const read = slicerPaintPieces(deepText, TRIANGLE, { maxDepth: 3000 })!;
    expect(read.split).toBe(true);
    expect(read.pieces.length).toBe(3001);
    expect(read.pieces.at(-1)!.filament).toBe(2);
  });
});
