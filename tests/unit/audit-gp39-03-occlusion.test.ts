import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_PAINT_TOOL, normalizePaintTool } from "@/lib/paint";
import { clearPaintedMeshCache, paintedWorldMesh, paintLassoStrokeInSight, paintOccluders, type PaintLassoView } from "@/lib/paintMesh";
import { normalizePicturePaint, pictureAreas, picturePaintTargets, picturePassesThrough, preparePicturePaint, withPicturePaint } from "@/lib/picturePaint";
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

function colorAtWorldPoint(shape: WorkplaneShape, point: THREE.Vector3, normalDir: THREE.Vector3): string {
  const world = paintedWorldMesh(shape);
  if (!world) return shape.color;
  const tri = new THREE.Triangle();
  const n = new THREE.Vector3();
  const closest = new THREE.Vector3();
  let bestDist = Infinity;
  let bestColor = shape.color;
  for (let i = 0; i < world.mesh.faces.length; i += 1) {
    const [a, b, c] = world.mesh.faces[i];
    tri.set(new THREE.Vector3(...world.mesh.vertices[a]), new THREE.Vector3(...world.mesh.vertices[b]), new THREE.Vector3(...world.mesh.vertices[c]));
    tri.getNormal(n);
    if (n.dot(normalDir) < 0.8) continue;
    const d = tri.closestPointToPoint(point, closest).distanceTo(point);
    if (d < bestDist) {
      bestDist = d;
      bestColor = world.faceColors[i];
    }
  }
  return bestColor;
}

describe("Audit gp39-03: picture paint and multi-body paint occlusion", () => {
  it("does not paint a partially covered target through a body standing in front of it", () => {
    const red = picture(80, 40, () => RED);
    const wide = box("wide", { x: 0, z: 0, elevation: 0, width: 40, depth: 10, height: 10 });
    const front = box("front", { x: 0, z: 12, elevation: 0, width: 12, depth: 10, height: 10 });
    const plate = image(red, 40, { rotationX: 90, z: 25, elevation: 5 });
    const prep = preparePicturePaint(kernel, plate, pictureAreas(red, normalizePicturePaint({ background: true })));
    try {
      const { targets } = picturePaintTargets(prep, [wide, front]);
      expect(targets.map((s) => s.id)).toEqual(["wide", "front"]);
      const paintedWide = withPicturePaint(kernel, prep, wide)!;
      expect(colorAtWorldPoint(paintedWide, new THREE.Vector3(0, 5, 5), new THREE.Vector3(0, 0, 1))).toBe("#888888");
      expect(colorAtWorldPoint(paintedWide, new THREE.Vector3(15, 5, 5), new THREE.Vector3(0, 0, 1))).toBe("#dc1414");
      expect(colorAtWorldPoint(paintedWide, new THREE.Vector3(-15, 5, 5), new THREE.Vector3(0, 0, 1))).toBe("#dc1414");
    } finally {
      prep.release();
    }
  });

  it("keeps the covered top face of a stacked lower box unpainted under an angled picture", () => {
    const red = picture(80, 80, () => RED);
    const lower = box("lower", { x: 0, z: 0, elevation: 0, width: 30, depth: 10, height: 10 });
    const upper = box("upper", { x: 0, z: 0, elevation: 10, width: 30, depth: 10, height: 10 });
    const plate = image(red, 40, { rotationX: 45, z: 20, elevation: 20 });
    const prep = preparePicturePaint(kernel, plate, pictureAreas(red, normalizePicturePaint({ background: true })));
    try {
      const { targets } = picturePaintTargets(prep, [lower, upper]);
      expect(targets.map((s) => s.id)).toEqual(["lower", "upper"]);
      const paintedLower = withPicturePaint(kernel, prep, lower)!;
      const paintedUpper = withPicturePaint(kernel, prep, upper)!;
      expect(colorAtWorldPoint(paintedLower, new THREE.Vector3(0, 10, 0), new THREE.Vector3(0, 1, 0))).toBe("#888888");
      expect(colorAtWorldPoint(paintedLower, new THREE.Vector3(0, 5, 5), new THREE.Vector3(0, 0, 1))).toBe("#dc1414");
      expect(colorAtWorldPoint(paintedUpper, new THREE.Vector3(0, 20, 0), new THREE.Vector3(0, 1, 0))).toBe("#dc1414");
      expect(colorAtWorldPoint(paintedUpper, new THREE.Vector3(0, 15, 5), new THREE.Vector3(0, 0, 1))).toBe("#dc1414");
    } finally {
      prep.release();
    }
  });

  it("passes through see-through, preview, keep-shape zones, and hole/glass bundles in both picturePaint and paintOccluders", () => {
    const behind = box("behind", { x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20 });
    const glass = box("glass", { x: 0, z: 0, elevation: 25, width: 40, depth: 40, height: 5, transparent: true });
    const preview = box("preview", { x: 0, z: 0, elevation: 25, width: 40, depth: 40, height: 5, previewOnly: true });
    const zone = box("zone", { x: 0, z: 0, elevation: 25, width: 40, depth: 40, height: 5, keepShapeZone: true });
    const holeBundle: WorkplaneShape = {
      ...box("holeBundle", { elevation: 25, width: 40, depth: 40, height: 5 }),
      kind: "group",
      groupOperation: "bundle",
      groupedShapes: [box("h1", { width: 40, depth: 40, height: 5, hole: true })],
    };
    const glassBundle: WorkplaneShape = {
      ...box("glassBundle", { elevation: 25, width: 40, depth: 40, height: 5 }),
      kind: "group",
      groupOperation: "bundle",
      groupedShapes: [box("g1", { width: 40, depth: 40, height: 5, transparent: true })],
    };

    const red = picture(40, 40, () => RED);
    const plate = image(red, 40, { elevation: 40 });
    const prep = preparePicturePaint(kernel, plate, pictureAreas(red, normalizePicturePaint({ background: true })));
    try {
      for (const front of [glass, preview, zone, holeBundle, glassBundle]) {
        expect(picturePassesThrough(front)).toBe(true);
        const { targets, leftOut } = picturePaintTargets(prep, [behind, front]);
        expect(targets.map((s) => s.id)).toEqual(["behind"]);
        expect(leftOut).toEqual([]);
        expect(paintOccluders([behind, front]).map((o) => o.id)).toEqual(["behind"]);
      }
    } finally {
      prep.release();
    }

    // Multi-body lasso also paints behind a keep-shape zone.
    const view: PaintLassoView = {
      origin: new THREE.Vector3(0, 80, 0),
      right: new THREE.Vector3(1, 0, 0),
      up: new THREE.Vector3(0, 0, -1),
      forward: new THREE.Vector3(0, -1, 0),
      perspective: false,
    };
    const stroke = paintLassoStrokeInSight(
      behind,
      view,
      [[-30, -30], [30, -30], [30, 30], [-30, 30]],
      normalizePaintTool({ ...DEFAULT_PAINT_TOOL, mode: "lasso", color: "#ff8800" }),
      paintOccluders([behind, zone]),
    );
    expect(stroke).not.toBeNull();
  });

  it("handles a mixed bundle (solid + transparent) by occluding only with its solid part", () => {
    const red = picture(80, 40, () => RED);
    const back = box("back", { x: 0, z: 0, elevation: 0, width: 40, depth: 20, height: 10 });
    const post = box("post", { x: -12, z: 0, width: 10, depth: 20, height: 5 });
    const glass = box("glass", { x: 10, z: 0, width: 20, depth: 20, height: 5, transparent: true });
    const bundle: WorkplaneShape = {
      ...box("bundle", { x: 0, z: 0, elevation: 15, width: 40, depth: 20, height: 5 }),
      kind: "group",
      groupOperation: "bundle",
      groupedShapes: [post, glass],
    };
    const plate = image(red, 50, { elevation: 30 });
    const prep = preparePicturePaint(kernel, plate, pictureAreas(red, normalizePicturePaint({ background: true })));
    try {
      const { targets, leftOut } = picturePaintTargets(prep, [back, bundle]);
      expect(targets.map((s) => s.id)).toEqual(["back"]);
      expect(leftOut.map((s) => s.id)).toEqual(["bundle"]);
      const paintedBack = withPicturePaint(kernel, prep, back)!;
      // Under the opaque post (-12) stays unpainted; under the transparent pane (+10) gets painted!
      expect(colorAtWorldPoint(paintedBack, new THREE.Vector3(-12, 10, 0), new THREE.Vector3(0, 1, 0))).toBe("#888888");
      expect(colorAtWorldPoint(paintedBack, new THREE.Vector3(10, 10, 0), new THREE.Vector3(0, 1, 0))).toBe("#dc1414");
    } finally {
      prep.release();
    }
  });

  it.each([400, 790, 800])("sees a body beside a post and one a plate goes through, in a picture of %i rows", (side) => {
    // Every so many-th pixel stood in one column for 400 and 800 rows: what lay beside it went unseen.
    const red = picture(40, side, () => RED);
    const plate = image(red, 40, { elevation: 60, depth: 40 });
    const slab = box("slab", { width: 60, depth: 60, height: 5 });
    const post = box("post", { width: 6, depth: 60, height: 10, elevation: 5, x: -19 });
    const through = box("through", { width: 40, depth: 60, height: 2, elevation: 4, x: 6, rotationZ: 20 });
    const up = new THREE.Vector3(0, 1, 0);
    const prep = preparePicturePaint(kernel, plate, pictureAreas(red, normalizePicturePaint({ background: true })));
    try {
      expect(picturePaintTargets(prep, [slab, post]).targets.map((s) => s.id)).toContain("slab");
      expect(colorAtWorldPoint(withPicturePaint(kernel, prep, slab)!, new THREE.Vector3(5, 5, 3), up)).toBe("#dc1414");
      picturePaintTargets(prep, [slab, through]);
      const painted = withPicturePaint(kernel, prep, slab)!;
      const colors = [-10, 16].map((x) => colorAtWorldPoint(painted, new THREE.Vector3(x, 5, 3), up));
      expect([...colors].sort()).toEqual(["#888888", "#dc1414"]);
    } finally {
      prep.release();
    }
  });

  it("handles interlocking tilted bodies without painting the covered half or dropping the visible half", () => {
    const red = picture(80, 40, () => RED);
    // Two crossed planks tilting opposite ways around Z: plankA is higher on the left (x<0), plankB is higher on the right (x>0).
    const plankA = box("plankA", { x: 0, z: 0, elevation: 10, width: 30, depth: 10, height: 2, rotationZ: -20 });
    const plankB = box("plankB", { x: 0, z: 0, elevation: 10, width: 30, depth: 10, height: 2, rotationZ: 20 });
    const plate = image(red, 40, { elevation: 30 });
    const prep = preparePicturePaint(kernel, plate, pictureAreas(red, normalizePicturePaint({ background: true })));
    try {
      const { targets } = picturePaintTargets(prep, [plankA, plankB]);
      expect(targets.map((s) => s.id)).toEqual(["plankA", "plankB"]);
      const paintedA = withPicturePaint(kernel, prep, plankA)!;
      const paintedB = withPicturePaint(kernel, prep, plankB)!;
      // On the left (x=-10): plankA is on top (painted), plankB is underneath (unpainted).
      // On the right (x=+10): plankB is on top (painted), plankA is underneath (unpainted).
      const up = new THREE.Vector3(0, 1, 0);
      expect(colorAtWorldPoint(paintedA, new THREE.Vector3(-10, 16, 0), up)).toBe("#dc1414");
      expect(colorAtWorldPoint(paintedA, new THREE.Vector3(10, 8, 0), up)).toBe("#888888");
      expect(colorAtWorldPoint(paintedB, new THREE.Vector3(10, 16, 0), up)).toBe("#dc1414");
      expect(colorAtWorldPoint(paintedB, new THREE.Vector3(-10, 8, 0), up)).toBe("#888888");
    } finally {
      prep.release();
    }
  });
});
