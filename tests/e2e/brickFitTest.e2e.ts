import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
import { brickMeasures, brickSettings } from "@/lib/brick";
import { brickFitChanges } from "@/lib/brickFit";
import { BRICK_FIT_TEST_FITS, BRICK_FIT_TEST_LABEL_HEIGHT, brickFitTestBricks, brickFitTestShape } from "@/lib/brickFitTest";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { unionOverlappingExportMeshes } from "@/lib/editorBooleans";
import { setLanguage } from "@/lib/i18n";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The fit test for building bricks (brickFitTest.ts, Discussion #2995) built as the editor builds it, with the real
 * Manifold kernel: twelve bricks, six two studs and six one stud wide, in a bundle, each one body with the number of its fit.
 */

const LIMIT = 250_000;

/** How many separate pieces the slicer gets of a brick, its overlapping parts joined as the export joins them: triangles that share a corner (by position) belong to one piece. */
async function pieces(shape: WorkplaneShape) {
  const { meshes } = await unionOverlappingExportMeshes([shape], [meshForShape(shape)]);
  return meshes.reduce((sum, mesh) => sum + meshPieces(mesh), 0);
}

function meshPieces(mesh: MeshData) {
  const key = (index: number) => mesh.vertices[index].map((value) => value.toFixed(4)).join(",");
  const parent = new Map<string, string>();
  const find = (node: string): string => {
    let top = node;
    while (parent.has(top)) top = parent.get(top)!;
    return top;
  };
  for (const face of mesh.faces) {
    const [first, ...rest] = face.map(key);
    for (const other of rest) {
      const a = find(other);
      const b = find(first);
      if (a !== b) parent.set(a, b);
    }
  }
  return new Set(mesh.faces.map((face) => find(key(face[0])))).size;
}

/** How wide the studs are drawn: the widest reach along x of the mesh's corners on the very top, for the two studs. */
function studDiameter(shape: WorkplaneShape, pitch: number) {
  const { vertices } = meshForShape(shape);
  const top = Math.max(...vertices.map((vertex) => vertex[1]));
  const xs = vertices.filter((vertex) => vertex[1] > top - 1e-4).map((vertex) => vertex[0]);
  return Math.max(...xs) - Math.min(...xs) - pitch;
}

let shape: WorkplaneShape;

beforeAll(async () => {
  await setLanguage("en", false);
  shape = await brickFitTestShape(LIMIT, "normal", "en-US");
});

describe("the fit test for building bricks as the editor makes it", () => {
  it("is a bundle of twelve bricks standing on the plate, named by their fits", () => {
    expect(shape.groupOperation).toBe("bundle");
    expect(shape.name).toBe("Brick fit test");
    expect(shape.elevation).toBe(0);
    expect(shape.groupedShapes?.map((brick) => brick.name)).toEqual(brickFitTestBricks("en-US").map((brick) => brick.label));
    for (const brick of shape.groupedShapes ?? []) {
      expect(brick.groupOperation).toBe("group");
      expect(brick.elevation ?? 0).toBeCloseTo(0, 6);
    }
  });

  it("makes each brick one body with its number, which stands out of the front only", async () => {
    for (const [index, brick] of shape.groupedShapes!.entries()) {
      expect(await pieces(brick), brick.name).toBe(1);
      expect(shapeWidth(brick)).toBeCloseTo(15.8, 4);
      expect(shapeDepth(brick)).toBeCloseTo((index < 6 ? 15.8 : 7.8) + BRICK_FIT_TEST_LABEL_HEIGHT, 4);
      expect(brick.height).toBeCloseTo(11.4, 4);
    }
  });

  it("draws the studs of each brick with the fit its number names", () => {
    shape.groupedShapes!.forEach((brick, index) => {
      expect(studDiameter(brick, 8), brick.name).toBeCloseTo(4.8 - BRICK_FIT_TEST_FITS[index % 6], 2);
    });
  });

  it("is left alone by the button that gives all bricks one fit", () => {
    expect(brickFitChanges([shape], { play: 0.15, under: 0.1 })).toEqual([]);
  });

  it.each(["large", "mini"] as const)("is made in the %s scale too", async (scale) => {
    const made = await brickFitTestShape(LIMIT, scale, "de-DE");
    expect(made.groupedShapes?.map((brick) => brick.name)).toEqual(brickFitTestBricks("de-DE").map((brick) => brick.label));
    for (const [index, brick] of made.groupedShapes!.entries()) {
      expect(await pieces(brick), brick.name).toBe(1);
      const source = brick.groupedShapes!.find((child) => child.kind === "brick")!;
      const settings = brickSettings(source);
      expect(settings.brickScale).toBe(scale);
      expect(settings.brickPlay).toBe(BRICK_FIT_TEST_FITS[index % 6]);
      expect(brick.height).toBeCloseTo(3 * brickMeasures(settings).plate + brickMeasures(settings).studHeight, 4);
    }
  });
});
