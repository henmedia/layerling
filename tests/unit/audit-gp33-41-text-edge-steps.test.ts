import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { loadTextFonts } from "@/lib/textFonts";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { textEdgeExportPieces } from "@/lib/textFill";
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

/** The file's pieces beside the same ones with as many steps as the view has. */
function compare(shape: WorkplaneShape) {
  const file = textEdgeExportPieces(runtime, shape)!;
  const view = textEdgeExportPieces(runtime, shape, true)!;
  expect(file.length).toBe(view.length);
  return file.map((piece, at) => ({ file: piece, view: view[at], fileBody: solid(piece), viewBody: solid(view[at]) }));
}

describe("the letter edge in steps, as the STEP file gets it", () => {
  it.each([
    ["round on both ends", text({ kind: "round", size: 0.8, side: "both" })],
    ["chamfer on both ends", text({ kind: "chamfer", size: 1, side: "both" }, { font: "Serif", text: "Grüße", height: 4 })],
    ["chamfer on the bottom", text({ kind: "chamfer", size: 0.6, side: "bottom" }, { font: "Monospace", text: "Test 12" })],
    ["strokes that run out far below the edge's end", text({ kind: "chamfer", size: 2.4 }, { font: "Script", text: "Hello", width: 70, size: 70 })],
    ["an edge as high as the letters, without a wall", text({ kind: "chamfer", size: 3 })],
    ["both edges meeting without a wall", text({ kind: "round", size: 1.5, side: "both" })],
  ])("has far fewer steps and keeps volume and outline: %s", (_name, shape) => {
    let fewer = 0;
    let all = 0;
    for (const { file, view, fileBody, viewBody } of compare(shape)) {
      expect(fileBody.status()).toBe("NoError");
      expect(Math.abs(fileBody.volume() / viewBody.volume() - 1)).toBeLessThan(0.005);
      // As wide, as deep and as high as drawn.
      const [a, b] = [fileBody.boundingBox(), viewBody.boundingBox()];
      for (const axis of [0, 1, 2]) {
        expect(Math.abs(a.min[axis] - b.min[axis])).toBeLessThan(0.02);
        expect(Math.abs(a.max[axis] - b.max[axis])).toBeLessThan(0.02);
      }
      // The highest and the lowest face stand where they are drawn, with the drawn outline to 0.02 mm.
      const [fileLevels, viewLevels] = [levels(file), levels(view)];
      expect(fileLevels[0]).toBeCloseTo(viewLevels[0], 3);
      expect(fileLevels.at(-1)!).toBeCloseTo(viewLevels.at(-1)!, 3);
      for (const end of [0, -1] as const) {
        const cut = (body: typeof fileBody, own: number[]) => body.rotate([-90, 0, 0]).slice(-(end ? own.at(-1)! - 1e-3 : own[0] + 1e-3));
        const [mine, drawn] = [cut(fileBody, fileLevels), cut(viewBody, viewLevels)];
        expect(mine.subtract(drawn.offset(0.02, "Round")).area()).toBeLessThan(1e-3);
        // Less the hair-thin points where a stroke runs out.
        expect(drawn.subtract(mine.offset(0.02, "Round")).area()).toBeLessThan(3e-3);
      }
      fewer += file.indices.length;
      all += view.indices.length;
    }
    expect(fewer).toBeLessThan(all * 0.6);
  });

  // Each slab ended a rounding step off the next, and the union took a letter for two bodies.
  it("builds a letter as one body", () => {
    const bottom = text({ kind: "chamfer", size: 0.8, side: "bottom" }, { text: "Gr", font: "Rounded", width: 5, depth: 4, size: 5, height: 10 });
    for (const { fileBody, viewBody } of compare(bottom)) {
      expect(fileBody.decompose().length).toBe(1);
      expect(viewBody.decompose().length).toBe(1);
    }
  });

  // For the same reason it lost most of a letter.
  it("builds the whole letter where both edges meet without a wall", () => {
    const meeting = text({ kind: "chamfer", size: 0.5, side: "both" }, { text: "AVWXZ", font: "Stencil", width: 80, depth: 20, size: 80, height: 1, textStroke: { width: 0.4, mode: "grow", align: "outside" } });
    for (const { fileBody, viewBody } of compare(meeting)) expect(Math.abs(fileBody.volume() / viewBody.volume() - 1)).toBeLessThan(0.005);
  });

  it("leaves letters alone that take the smooth edge", () => {
    for (const shape of [text({ kind: "round", size: 0.4 }), text({ kind: "chamfer", size: 0.4, side: "both" })]) {
      expect(textEdgeExportPieces(runtime, shape)).toEqual(textEdgeExportPieces(runtime, shape, true));
    }
  });
});
