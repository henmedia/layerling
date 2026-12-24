import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts } from "@/lib/textFonts";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { shapeToManifoldSolid } from "@/lib/editorBooleans";
import { textEdgeExportPieces, textEdgeGeometry, textEdgePieceLetters } from "@/lib/textFill";
import type { TextEdge, WorkplaneShape } from "@/types/layerling";

/*
 * Letters with strokes narrower than twice their edge cannot be lofted and are built in steps. The STEP file has fewer
 * of them than the view: every step is a face for each stretch of the outline, and a word came to 25 to 90 MB.
 */

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const text = (textEdge: TextEdge, more: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "t", name: "Anna", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 50, depth: 14, size: 50, height: 3, text: "Anna", font: "Sans", textEdge, ...more,
});
type Piece = { positions: number[]; indices: number[] };
const solid = ({ positions, indices }: Piece) => new runtime.Manifold(new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(positions), triVerts: new Uint32Array(indices) }));
const levels = ({ positions }: Piece) => [...new Set(positions.filter((_, at) => at % 3 === 1).map((y) => y.toFixed(4)))].map(Number).sort((a, b) => a - b);

/** The file's pieces as one body beside the drawn text. */
function compare(shape: WorkplaneShape) {
  const file = textEdgeExportPieces(runtime, shape)!;
  const bodies = file.map(solid);
  bodies.forEach((body) => expect(body.status()).toBe("NoError"));
  const drawn = Array.from(textEdgeGeometry(runtime, shape)!.getAttribute("position").array);
  return {
    file,
    bodies,
    fileBody: runtime.Manifold.union(bodies),
    drawnBody: shapeToManifoldSolid(runtime, shape, [])!,
    fileLevels: levels({ positions: file.flatMap((piece) => piece.positions), indices: [] }),
    drawnLevels: levels({ positions: drawn, indices: [] }),
    drawnTriangles: drawn.length / 9,
  };
}

describe("the letter edge in steps, as the STEP file gets it", { timeout: 60000 }, () => {
  it.each([
    ["round on both ends", text({ kind: "round", size: 0.8, side: "both" })],
    ["chamfer on both ends", text({ kind: "chamfer", size: 1, side: "both" }, { font: "Serif", text: "Grüße", height: 4 })],
    ["chamfer on the bottom", text({ kind: "chamfer", size: 0.6, side: "bottom" }, { font: "Monospace", text: "Test 12" })],
    ["strokes that run out far below the edge's end", text({ kind: "chamfer", size: 2.4 }, { font: "Script", text: "Hello", width: 70, size: 70 })],
    ["an edge as high as the letters, without a wall", text({ kind: "chamfer", size: 3 })],
    ["both edges meeting without a wall", text({ kind: "round", size: 1.5, side: "both" })],
  ])("has far fewer steps and keeps volume and outline: %s", (_name, shape) => {
    const { file, fileBody, drawnBody, fileLevels, drawnLevels, drawnTriangles } = compare(shape);
    expect(Math.abs(fileBody.volume() / drawnBody.volume() - 1)).toBeLessThan(0.005);
    // As wide, as deep and as high as drawn.
    const [a, b] = [fileBody.boundingBox(), drawnBody.boundingBox()];
    for (const axis of [0, 1, 2]) {
      expect(Math.abs(a.min[axis] - b.min[axis])).toBeLessThan(0.02);
      expect(Math.abs(a.max[axis] - b.max[axis])).toBeLessThan(0.02);
    }
    // The highest and the lowest face stand where they are drawn, with the drawn outline to 0.05 mm: its curves have fewer points in the file.
    expect(fileLevels[0]).toBeCloseTo(drawnLevels[0], 3);
    expect(fileLevels.at(-1)!).toBeCloseTo(drawnLevels.at(-1)!, 3);
    for (const height of [fileLevels[0] + 1e-3, fileLevels.at(-1)! - 1e-3]) {
      const cut = (body: typeof fileBody) => body.rotate([-90, 0, 0]).slice(-height);
      const [mine, drawn] = [cut(fileBody), cut(drawnBody)];
      expect(mine.subtract(drawn.offset(0.05, "Round")).area()).toBeLessThan(5e-3);
      expect(drawn.subtract(mine.offset(0.05, "Round")).area()).toBeLessThan(5e-3);
    }
    for (const piece of file) expect(levels(piece).length).toBeLessThan(drawnLevels.length * 0.7);
    expect(file.reduce((sum, piece) => sum + piece.indices.length / 3, 0)).toBeLessThan(drawnTriangles * 0.25);
  });

  // Each slab ended a rounding step off the next, and the union took a letter for two bodies.
  it("builds a letter as one body", () => {
    const bottom = text({ kind: "chamfer", size: 0.8, side: "bottom" }, { text: "Gr", font: "Rounded", width: 5, depth: 4, size: 5, height: 10 });
    for (const body of compare(bottom).bodies) expect(body.decompose().length).toBe(1);
  });

  const meeting = text({ kind: "chamfer", size: 0.5, side: "both" }, { text: "AVWXZ", font: "Stencil", width: 80, depth: 20, size: 80, height: 1, textStroke: { width: 0.4, mode: "grow", align: "outside" } });

  // From outlines with hairs the 3D kernel lost most of the third piece: 1.77 of 4.66 mm³.
  it("builds the whole letter where both edges meet without a wall", () => {
    const pieces = textEdgeExportPieces(runtime, meeting)!;
    expect(pieces.map((piece) => piece.part)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(solid(pieces[2]).volume()).toBeCloseTo(4.66, 1);
  });

  // A stroke that runs out leaves the outline going out and back on one line: no CAD face stands on that.
  it.each([
    ["Max, Stencil", text({ kind: "chamfer", size: 1 }, { text: "Max", font: "Stencil", width: 80, depth: 20, size: 80, textStroke: { width: 2, mode: "grow", align: "outside" } })],
    ["AVWXZ, Stencil", meeting],
  ])("leaves no hairs in the outlines of the steps: %s", (_name, shape) => {
    for (const piece of textEdgeExportPieces(runtime, shape)!) {
      const at = (v: number) => piece.positions.slice(v * 3, v * 3 + 3);
      for (let t = 0; t < piece.indices.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => at(piece.indices[t + k]));
        for (const [p, q] of [[a, b], [b, c], [c, a]]) expect(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])).toBeGreaterThan(5e-5);
      }
    }
  });

  // The letters in the file end where the drawn ones do, whichever way they are built: a last step that is nothing but a
  // hair took the slab it was joined with along (0.6 of 1 mm), and a dot of the simplified outline ran out a step sooner.
  it.each([
    ["a hair at either end", text({ kind: "chamfer", size: 2.4, side: "both" }, { text: "Sören", font: "Rounded", width: 150, depth: 37.5, size: 150, textStroke: { width: 1, mode: "grow", align: "outside" } }), [4, 6], 1, 2],
    ["dots", text({ kind: "chamfer", size: 5, side: "both" }, { text: "ijt.,;", font: "Monospace", width: 80, depth: 20, size: 80, height: 10 }), [0, 1], 3.958333, 6.041667],
  ])("keeps a letter as high as drawn: %s", (_name, shape, parts, low, high) => {
    for (const part of parts) for (const stepped of [false, true]) {
      const reach = levels(textEdgeExportPieces(runtime, shape, { stepped, part })![0]);
      expect(reach[0]).toBeCloseTo(low, 3);
      expect(reach.at(-1)).toBeCloseTo(high, 3);
    }
  });

  // The widened hair went back past the step below it where the two are closer than 0.025 mm: a slab of 0.0007 on one of 0.0005 mm².
  it.each([["Rounded", 3.25, 11], ["Monospace", 3.25, 14], ["Script", 3.4, 2]])("lets no step stand out past the one below: %s", (font, width, part) => {
    const shape = text({ kind: "round", size: 0.9 }, { text: "MMMMMMi.j:;8S", font, width, depth: width / 4, size: width });
    for (const stepped of [false, true]) {
      const [piece] = textEdgeExportPieces(runtime, shape, { stepped, part })!;
      const at = levels(piece);
      const [below, last] = [at.length - 3, at.length - 2].map((from) => solid(piece).rotate([90, 0, 0]).slice((at[from] + at[from + 1]) / 2));
      expect(last.area()).toBeGreaterThan(0);
      expect(last.subtract(below.offset(0.001, "Miter")).area()).toBeLessThan(1e-7);
    }
  });

  // Too thin for the edge's first step where both ends meet without a wall: the view draws nothing there, the file had a crumb.
  it.each([["Monospace", 7, 11], ["Rounded", 2, 5], ["Script", 5, 8]])("has as many pieces as drawn: %s", (font, width, count) => {
    const { bodies, drawnBody } = compare(text({ kind: "chamfer", size: 0.25, side: "both" }, { text: "i.j:;,!", font, width, depth: width / 4, size: width, height: 0.5 }));
    expect(drawnBody.decompose().length).toBe(count);
    expect(bodies.length).toBe(count);
  });

  // Hairs are taken off the stepped-in outlines only: a very sharp corner of the letter's own outline ended up to 0.13 mm short.
  it("keeps the very sharp corners of a squeezed letter", () => {
    const shape = text({ kind: "chamfer", size: 0.3, side: "both" }, { text: "<>*^~", width: 6, depth: 60, size: 6, height: 1, textStretch: true } as Partial<WorkplaneShape>);
    const { fileBody, drawnBody } = compare(shape);
    const [a, b] = [fileBody.boundingBox(), drawnBody.boundingBox()];
    for (const axis of [0, 1, 2]) {
      expect(Math.abs(a.min[axis] - b.min[axis])).toBeLessThan(0.01);
      expect(Math.abs(a.max[axis] - b.max[axis])).toBeLessThan(0.01);
    }
  });

  it("builds a single piece, and in steps where the smooth edge is not wanted", () => {
    const shape = text({ kind: "chamfer", size: 0.4 });
    const all = textEdgeExportPieces(runtime, shape)!;
    expect(textEdgeExportPieces(runtime, shape, { part: 2 })).toEqual([all[2]]);
    const [stepped] = textEdgeExportPieces(runtime, shape, { part: 2, stepped: true })!;
    expect(stepped.part).toBe(2);
    expect(levels(stepped).length).toBeGreaterThan(levels(all[2]).length);
    expect(Math.abs(solid(stepped).volume() / solid(all[2]).volume() - 1)).toBeLessThan(0.01);
  });

  it("names the letters of a piece", () => {
    const names = (shape: WorkplaneShape) => textEdgeExportPieces(runtime, shape)!.map((piece) => textEdgePieceLetters(runtime, shape, [piece.part]));
    const edge: TextEdge = { kind: "chamfer", size: 0.2 };
    expect(names(text(edge, { text: "M a!" })).sort()).toEqual(["!", "!", "M", "a"]);
    expect(names(text(edge, { text: "M a!", textCurved: true, textRadius: 30 })).sort()).toEqual(["!", "!", "M", "a"]);
    expect(textEdgePieceLetters(runtime, text(edge, { text: "Hi" }), [0, 1, 2])).toBe("Hi");
    // Letters a line joins are one piece; the line alone, round the letters, is theirs too.
    expect(names(text(edge, { text: "Max", font: "Stencil", textStroke: { width: 6, mode: "grow", align: "outside" } }))[0]).toBe("Max");
    // Upside down the line runs the other way round: each piece still has the letter that stands there.
    const byPlace = (shape: WorkplaneShape) => textEdgeExportPieces(runtime, shape)!
      .map((piece) => ({ x: solid(piece).boundingBox().min[0], name: textEdgePieceLetters(runtime, shape, [piece.part]) }))
      .sort((a, b) => a.x - b.x).map(({ name }) => name);
    expect(byPlace(text(edge, { text: "HAT", textCurved: true, textRadius: 60 }))).toEqual(["H", "A", "T"]);
    expect(byPlace(text(edge, { text: "HAT", textCurved: true, textFlipped: true, textRadius: 60 }))).toEqual(["T", "A", "H"]);
    expect(textEdgePieceLetters(runtime, text(edge, { text: "HAT", textCurved: true, textFlipped: true, textRadius: 60 }), [0, 1, 2])).toBe("HAT");
    expect(byPlace(text(edge, { text: "HAT", textCurved: true, textVertical: true, textFlipped: true, textRadius: 60 })).sort()).toEqual(["A", "H", "T"]);
    // Joined and turned round, Arabic and Hebrew letters are not the ones typed: a wrong name is worse than none.
    for (const typed of ["שלום", "AB שלום CD", "سلام"]) expect(names(text(edge, { text: typed, font: "Multilanguage" })).join("")).toBe("");
    // A tab and the first half of a line break are drawn, as question marks; also beside a logo.
    expect(names(text(edge, { text: "A\tB" })).sort()).toEqual(["?", "?", "A", "B"]);
    const logo = { rings: [[[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]], size: 8, place: "left", draw: "with" };
    const beside = names(text(edge, { text: "A\r\nB", textLogo: logo } as unknown as Partial<WorkplaneShape>));
    expect(beside.filter(Boolean).sort()).toEqual(["?", "?", "A", "B"]);
    // A plate under a name has no letters.
    expect(names(text(edge, { textPlate: true } as Partial<WorkplaneShape>))).toEqual([""]);
  });
});
