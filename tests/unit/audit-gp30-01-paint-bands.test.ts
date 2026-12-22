// @vitest-environment jsdom
import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { splitShapesByColors } from "@/lib/colorSplitShapes";
import { meshForShape, setManifoldAssetBase, type MeshData } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { normalizePaintStroke, type PaintStroke } from "@/lib/paint";
import { clearPaintedMeshCache, paintBandSlabs, paintedBodyMesh, paintMeshWithStrokes, paintBaseMesh, rebasePaintStrokes } from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

let kernel: Awaited<ReturnType<typeof Module>>;
beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
  rememberManifoldRuntime(kernel);
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await setLanguage("en", false);
});

const RED = "#e03131";
const BLUE = "#4dabf7";
const GREEN = "#2f9e44";

function boxShape(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((e) => e.kind === "box")!;
  const made = makeShapeFromAsset({ ...asset, name: "Box" }, { x: 0, z: 0, elevation: 0 }, { width: 20, depth: 20, height: 20 });
  return { ...made, id: "band-audit", name: "Box", width: 20, depth: 20, height: 20, size: 20, color: BLUE, ...patch } as WorkplaneShape;
}

function solidOf(mesh: MeshData) {
  const km = new kernel.Mesh({ numProp: 3, vertProperties: new Float32Array(mesh.vertices.flat()), triVerts: new Uint32Array(mesh.faces.flat()) });
  km.merge();
  return new kernel.Manifold(km);
}

describe("Audit gp30-01: paintBandSlabs off-origin & invalid strokes, incremental faces cache", () => {
  it("cuts a flat height-band slab on an off-origin imported mesh instead of falling back to level sets", async () => {
    const cube = meshForShape(boxShape());
    const offPositions: number[] = [];
    for (const [a, b, c] of cube.faces) {
      for (const idx of [a, b, c]) {
        const [x, y, z] = cube.vertices[idx];
        offPositions.push(x + 500, y, z);
      }
    }
    const offShape: WorkplaneShape = {
      ...boxShape(),
      kind: "mesh",
      importedMesh: {
        positions: offPositions,
        baseWidth: 20, baseDepth: 20, baseHeight: 20,
        triangleCount: cube.faces.length,
        sourceFormat: "json",
      },
      paint: [normalizePaintStroke({ mode: "height", color: RED, size: [20, 20, 20], point: [0, 10, 0], normal: [0, 1, 0], band: 5 })!],
    };
    const res = await splitShapesByColors([offShape], 0);
    if (res.parts === null) throw new Error(res.error);
    const red = solidOf(meshForShape(res.parts.find((p) => p.color === RED)!));
    const blue = solidOf(meshForShape(res.parts.find((p) => p.color === BLUE)!));
    try {
      // Flat 5 mm band through a 20x20x20 cube must be exactly 2000 mm³ (level-set fallback yields ~1963 mm³).
      expect(red.volume()).toBeCloseTo(2000, 0);
      expect(blue.volume()).toBeCloseTo(6000, 0);
      expect(blue.decompose().length).toBe(2);
    } finally {
      red.delete();
      blue.delete();
    }
  });

  it("returns null from paintBandSlabs and skips invalid zero/non-finite stroke size, normal, point, or band", () => {
    const invalid: PaintStroke[] = [
      { mode: "height", color: RED, size: [0, 20, 20], point: [0, 10, 0], normal: [0, 1, 0], band: 5 },
      { mode: "height", color: RED, size: [-20, 20, 20], point: [0, 10, 0], normal: [0, 1, 0], band: 5 },
      { mode: "height", color: RED, size: [20, 20, 20], point: [0, 10, 0], normal: [0, 0, 0], band: 5 },
      { mode: "height", color: RED, size: [20, 20, 20], point: [NaN, 10, 0], normal: [0, 1, 0], band: 5 },
      { mode: "height", color: RED, size: [20, 20, 20], point: [0, 10, 0], normal: [0, 1, 0], band: Infinity },
    ];
    for (const stroke of invalid) {
      const made: Array<{ delete(): void }> = [];
      try {
        expect(paintBandSlabs(kernel, boxShape({ paint: [stroke] }), made)).toBeNull();
        expect(made).toHaveLength(0);
      } finally {
        made.forEach((entry) => entry.delete());
      }
    }
    // Twin guards: paintMeshWithStrokes and rebasePaintStrokes skip zero/negative size strokes cleanly.
    const box = boxShape();
    const zeroSize: PaintStroke = { mode: "height", color: RED, size: [0, 20, 20], point: [0, 10, 0], normal: [0, 1, 0], band: 5 };
    const laid = paintMeshWithStrokes(null, paintBaseMesh(box), [zeroSize], [20, 20, 20]);
    expect(laid.skipped).toBe(1);
    expect(laid.colors.some(Boolean)).toBe(false);
    expect(rebasePaintStrokes([zeroSize], box, box)).toEqual([]);
  });

  it("does not drop a newly appended faces stroke via paintedBodyMesh incremental cache reuse", () => {
    clearPaintedMeshCache();
    const base = boxShape();
    const faceCount = paintBaseMesh(base).faces.length;
    const s1 = normalizePaintStroke({ mode: "faces", color: RED, size: [20, 20, 20], faceCount, faces: [0, 2] })!;
    const s2 = normalizePaintStroke({ mode: "faces", color: GREEN, size: [20, 20, 20], faceCount, faces: [2, 2] })!;
    const first = paintedBodyMesh({ ...base, paint: [s1] })!;
    expect(first.colors.filter((c) => c === RED)).toHaveLength(2);
    const second = paintedBodyMesh({ ...base, paint: [s1, s2] })!;
    expect(second.skipped).toBe(0);
    expect(second.colors.filter((c) => c === RED)).toHaveLength(2);
    expect(second.colors.filter((c) => c === GREEN)).toHaveLength(2);
    clearPaintedMeshCache();
  });
});
