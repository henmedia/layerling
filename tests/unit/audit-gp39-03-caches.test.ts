import fs from "node:fs";
import path from "node:path";
import manifoldModule from "manifold-3d";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { clearPaintedMeshCache, paintedBodyMesh, paintOccluders } from "@/lib/paintMesh";
import { normalizePicturePaint, pictureAreas, preparePicturePaint, withPicturePaint } from "@/lib/picturePaint";
import type { RasterPixels } from "@/lib/rasterTrace";
import { referenceImageShape } from "@/lib/referenceImage";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

let kernel: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});
beforeEach(() => clearPaintedMeshCache());

const RED: [number, number, number] = [220, 20, 20];
const BLUE: [number, number, number] = [20, 40, 220];
const GREEN: [number, number, number] = [20, 200, 40];
const YELLOW: [number, number, number] = [230, 220, 20];

function picture(width: number, height: number, at: (x: number, y: number) => [number, number, number, number?]): RasterPixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const c = at(x, y);
      data.set([c[0], c[1], c[2], c[3] ?? 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

function image(pixels: RasterPixels, width: number, patch: Partial<WorkplaneShape> = {}) {
  const shape = referenceImageShape({ dataUrl: "data:image/png;base64,", mimeType: "image/png", pixelWidth: pixels.width, pixelHeight: pixels.height }, "Logo", "logo", width);
  return { ...shape, ...patch } as WorkplaneShape & { imagePlate: NonNullable<WorkplaneShape["imagePlate"]> };
}

function box(id: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { ...sceneShape({ id, name: id, kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, ...patch }), ...patch };
}

describe("Audit gp39-03: painted mesh and sight caches", () => {
  it("keeps all finished picture-painted bodies warm in paintedMeshCache without evicting earlier ones with intermediate strokes", () => {
    const stripes = picture(80, 80, (_, y) => (y % 8 < 2 ? RED : y % 8 < 4 ? BLUE : y % 8 < 6 ? GREEN : YELLOW));
    const plate = image(stripes, 200, { elevation: 30 });
    const prep = preparePicturePaint(kernel, plate, pictureAreas(stripes, normalizePicturePaint({ background: true, colors: 4 })));
    try {
      // 200 distinct bodies x 4 strokes = 800 intermediate strokes (> MAX_PAINTED_MESHES = 600),
      // yet only 200 final bodies should sit in paintedMeshCache.
      const boxes = Array.from({ length: 200 }, (_, i) =>
        box(`s-${i}`, { x: ((i % 20) - 9.5) * 9, z: (Math.floor(i / 20) - 4.5) * 18, width: 8 + (i % 10) * 0.05, depth: 16 + Math.floor(i / 10) * 0.05, height: 10 }),
      );
      const painted = boxes.map((b) => withPicturePaint(kernel, prep, b)!);
      expect(painted.every((b) => (b.paint?.length ?? 0) === 4)).toBe(true);
      // Every body's painted mesh must already be the exact cached object (no re-computation on read).
      const firstReads = painted.map((b) => paintedBodyMesh(b));
      const secondReads = painted.map((b) => paintedBodyMesh(b));
      for (let i = 0; i < painted.length; i += 1) {
        expect(firstReads[i]).toBe(secondReads[i]);
        expect(firstReads[i]?.cut).toBe(true);
      }
      // Verify identical result vs fresh uncached paintBodyMesh on first and last body.
      const expectedFirst = firstReads[0]!;
      const expectedLast = firstReads[painted.length - 1]!;
      clearPaintedMeshCache();
      expect(paintedBodyMesh(painted[0])).toEqual(expectedFirst);
      expect(paintedBodyMesh(painted[painted.length - 1])).toEqual(expectedLast);
    } finally {
      prep.release();
    }
  });

  it("bounds sightBodies entry count and reuses cached entries cleanly", () => {
    const shapes = Array.from({ length: 650 }, (_, i) =>
      box(`sb-${i}`, { x: (i % 30) * 15, z: Math.floor(i / 30) * 15, width: 10 + (i % 25) * 0.1, depth: 10 + Math.floor(i / 25) * 0.1, height: 10 }),
    );
    const first = paintOccluders(shapes);
    expect(first).toHaveLength(650);
    // The last 600 must be cache hits (same bvh instance); the oldest 50 were evicted to honour MAX_SIGHT_BODIES.
    const secondLast = paintOccluders([shapes[649]])[0];
    const secondFirst = paintOccluders([shapes[0]])[0];
    expect(secondLast.bvh).toBe(first[649].bvh);
    expect(secondFirst.bvh).not.toBe(first[0].bvh);
  });

  it("clears paintedMeshCache when switching to another design in LayerlingEditor", () => {
    const source = fs.readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const anchor = source.indexOf("forgetGroupDisplayMeshes(incoming)");
    expect(anchor).toBeGreaterThan(-1);
    const slice = source.slice(anchor - 40, anchor + 160);
    expect(slice).toContain("if (projectChanged)");
    expect(slice).toContain("clearPaintedMeshCache()");
  });
});
