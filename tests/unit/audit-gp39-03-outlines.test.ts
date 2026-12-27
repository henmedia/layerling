import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { PAINT_MAX_OUTLINE_POINTS, PAINT_MAX_STROKES } from "@/lib/paint";
import { clearPaintedMeshCache, meshIsClosed, paintedBodyMesh, paintedWorldMesh } from "@/lib/paintMesh";
import { joinedRings, normalizePicturePaint, pictureAreas, picturePaintSteps, preparePicturePaint, withPicturePaint } from "@/lib/picturePaint";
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
const CLEAR: [number, number, number, number] = [0, 0, 0, 0];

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

describe("Audit gp39-03: joinedRings speed, off-center outline splitting, and stroke limit", () => {
  it("joins many rings with identical enclosed area and zero bridge area quickly", () => {
    const rings: Array<Array<[number, number]>> = [];
    let expectedArea = 0;
    for (let r = 0; r < 100; r += 1) {
      const cx = (r % 10) * 12;
      const cy = Math.floor(r / 10) * 12;
      // Outer square 8x8 (area 64)
      rings.push([[cx - 4, cy - 4], [cx + 4, cy - 4], [cx + 4, cy + 4], [cx - 4, cy + 4]]);
      expectedArea += 64;
      // Inner hole 2x2 (area -4) on every second square
      if (r % 2 === 0) {
        rings.push([[cx - 1, cy - 1], [cx - 1, cy + 1], [cx + 1, cy + 1], [cx + 1, cy - 1]]);
        expectedArea -= 4;
      }
    }
    const line = joinedRings(rings);
    expect(line).toHaveLength(rings.reduce((s, r) => s + r.length, 0) + 2 * (rings.length - 1));
    const section = new kernel.CrossSection([line], "NonZero");
    try {
      expect(section.area()).toBeCloseTo(expectedArea, 5);
    } finally {
      section.delete();
    }
  });

  it("splits an off-center small detailed logo on a large body without truncating its outline", () => {
    const dots = picture(240, 240, (x, y) => (Math.hypot((x % 20) - 9.5, (y % 20) - 9.5) < 7 ? RED : CLEAR));
    const hugeBody = box("huge", { width: 1000, depth: 1000, height: 10 });
    const smallLogo = image(dots, 12, { x: 100, z: 100, elevation: 20 });
    const prep = preparePicturePaint(kernel, smallLogo, pictureAreas(dots, normalizePicturePaint({ background: false, colors: 1 }), 0));
    try {
      const painted = withPicturePaint(kernel, prep, hugeBody)!;
      expect(painted.paint!.length).toBeGreaterThan(1);
      painted.paint!.forEach((stroke) => expect(stroke.outline!.length).toBeLessThanOrEqual(PAINT_MAX_OUTLINE_POINTS));
      const world = paintedWorldMesh(painted)!;
      let redArea = 0;
      world.mesh.faces.forEach(([a, b, c], idx) => {
        if (world.faceColors[idx] === "#888888") return;
        redArea += new THREE.Triangle(
          new THREE.Vector3(...world.mesh.vertices[a]),
          new THREE.Vector3(...world.mesh.vertices[b]),
          new THREE.Vector3(...world.mesh.vertices[c]),
        ).getArea();
      });
      const expectedArea = prep.colors[0].section.area();
      expect(Math.abs(redArea / expectedArea - 1)).toBeLessThan(0.02);
      const mesh = paintedBodyMesh(painted)!;
      expect(mesh.cut).toBe(true);
      expect(meshIsClosed(mesh.faces.flat())).toBe(true);
    } finally {
      prep.release();
    }
  });

  it("stops picturePaintSteps once PAINT_MAX_STROKES is exceeded instead of cutting thousands of strokes", () => {
    const grid = picture(200, 200, (x, y) => (Math.hypot((x % 10) - 4.5, (y % 10) - 4.5) < 3.5 ? RED : CLEAR));
    const plate = image(grid, 100, { elevation: 20 });
    const prep = preparePicturePaint(kernel, plate, pictureAreas(grid, normalizePicturePaint({ background: false, colors: 1 }), 0));
    try {
      // Pre-fill the body to PAINT_MAX_STROKES - 1 dummy fill strokes so only 2 new strokes cross the limit.
      const existing = Array.from({ length: PAINT_MAX_STROKES - 1 }, () => ({
        mode: "fill" as const,
        color: "#00aa00",
        size: [100, 10, 100] as [number, number, number],
        point: [0, 10, 0] as [number, number, number],
        normal: [0, 1, 0] as [number, number, number],
        angle: 30,
      }));
      const target = box("full", { width: 100, depth: 100, height: 10, paint: existing });
      const steps = picturePaintSteps(kernel, prep, target);
      let yields = 0;
      let res = steps.next();
      while (!res.done) {
        yields += 1;
        res = steps.next();
      }
      expect(yields).toBe(2);
      expect(res.value?.paint?.length).toBe(PAINT_MAX_STROKES + 1);
    } finally {
      prep.release();
    }
  });
});
