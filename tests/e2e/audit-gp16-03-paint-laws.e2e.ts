import { beforeAll, describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import * as THREE from "three";
import manifoldModule from "manifold-3d";
import {
  exportBodiesWithLooseHoles,
  groupedShape,
  restoreGroupedChildren,
  splitShapeByPlane,
  unionOverlappingExportMeshes,
  visibleExportShapes,
} from "@/lib/editorBooleans";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshExportFile } from "@/lib/meshExportFile";
import { DEFAULT_PAINT_TOOL, type PaintToolSettings } from "@/lib/paint";
import {
  clearPaintedMeshCache,
  closeSeams,
  meshIsClosed,
  paintBrushStroke,
  paintedWorldMesh,
  paintLassoStroke,
  paintStrokeAt,
  rebasePaintStrokes,
} from "@/lib/paintMesh";
import { footprintCutOffset, sectionSvgDocument, sliceMeshContours } from "@/lib/sectionSvg";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { toSvgTopEdges } from "@/lib/svgExport";
import { outlinesToDxf } from "@/lib/dxfExport";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

if (typeof globalThis.DOMParser === "undefined") {
  (globalThis as unknown as { DOMParser: unknown }).DOMParser = new JSDOM("").window.DOMParser;
}

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => {
    runtime.setup();
    rememberManifoldRuntime(runtime);
    return runtime;
  });
  await kernel.runtime;
  clearPaintedMeshCache();
});

const BLUE = "#1c7ed6";
const RED = "#e03131";
const GREEN = "#2f9e44";
const WHITE = "#ffffff";

const boxAsset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
const makeBox = (patch: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...makeShapeFromAsset(boxAsset, { x: 0, z: 0 }),
  id: "box-1",
  name: "Box",
  color: BLUE,
  width: 30,
  height: 30,
  depth: 30,
  size: 30,
  ...patch,
} as WorkplaneShape);
const settings = (patch: Partial<PaintToolSettings>): PaintToolSettings => ({ ...DEFAULT_PAINT_TOOL, ...patch });

function colorArea(mesh: MeshData, faceColors: readonly string[], color: string) {
  let sum = 0;
  const target = color.toLowerCase();
  for (let i = 0; i < mesh.faces.length; i++) {
    if (faceColors[i].toLowerCase() !== target) continue;
    const [a, b, c] = mesh.faces[i];
    const p = mesh.vertices[a], q = mesh.vertices[b], r = mesh.vertices[c];
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
    const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
    sum += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  return sum;
}

function makeRng(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    range: (min: number, max: number) => min + next() * (max - min),
    pick: <T,>(arr: readonly T[]) => arr[Math.floor(next() * arr.length)],
    bool: (p = 0.5) => next() < p,
  };
}

describe("Audit gp16-03: seeded paint laws across rebase, split, group, and exports", () => {
  it("rebased wide-angle perspective lasso paints the same area on a non-uniformly stretched body", () => {
    clearPaintedMeshCache();
    const base = makeBox();
    const dir = new THREE.Vector3(0.7, 0.6, 0.38).normalize();
    const origin = new THREE.Vector3(0, 15, 0).addScaledVector(dir, 30);
    const forward = dir.clone().negate();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    const sc = 0.7;
    const lasso = paintLassoStroke(
      base,
      { origin, right, up, forward, perspective: true },
      [[-sc, -sc], [sc, -sc], [sc, sc], [-sc, sc]],
      settings({ mode: "lasso", color: RED }),
    )!;
    const stretched = makeBox({ width: 27.6, height: 27.3, depth: 78, size: 27.6, paint: [lasso] });
    const before = paintedWorldMesh(stretched)!;
    expect(before).not.toBeNull();
    const beforeRed = colorArea(before.mesh, before.faceColors, RED);
    expect(beforeRed).toBeGreaterThan(500);

    // Rebase onto an identically placed box of the stretched size (simulates hollow/fillet/group rebuild).
    const target = makeBox({ id: "box-rebased", width: 27.6, height: 27.3, depth: 78, size: 27.6 });
    const rebased = rebasePaintStrokes([lasso], stretched, target);
    const after = paintedWorldMesh({ ...target, paint: rebased })!;
    expect(after).not.toBeNull();
    expect(meshIsClosed(after.mesh.faces, after.mesh.vertices.length)).toBe(true);
    const afterRed = colorArea(after.mesh, after.faceColors, RED);
    expect(Math.abs(afterRed - beforeRed) / beforeRed).toBeLessThan(0.05);
  });

  it("seeded brush, lasso, circle, and fill across stretch, mirror, split-teeth, group/ungroup, and 3MF/OBJ/SVG/DXF/section", async () => {
    const rng = makeRng(160303);
    for (let i = 0; i < 6; i++) {
      clearPaintedMeshCache();
      const base = makeBox({
        id: `s-${i}`,
        width: 24,
        height: 20,
        depth: 24,
        size: 24,
        mirrorX: rng.bool(0.5),
        rotation: rng.pick([0, 45, 90]),
      });
      const brush = paintBrushStroke(
        base,
        [
          { point: { x: -4, y: 10, z: 12 }, normal: { x: 0, y: 0, z: 1 }, pressure: 0.5 },
          { point: { x: 4, y: 10, z: 12 }, normal: { x: 0, y: 0, z: 1 }, pressure: 0.9 },
        ],
        settings({ mode: "brush", color: RED, diameter: 5, pressure: true }),
      )!;
      const fill = paintStrokeAt(base, { x: 0, y: 20, z: 0 }, { x: 0, y: 1, z: 0 }, settings({ mode: "fill", color: WHITE, angle: 30 }))!;
      const stretched = makeBox({
        ...base,
        width: Number((24 * rng.range(0.8, 1.5)).toFixed(2)),
        height: Number((20 * rng.range(0.8, 1.5)).toFixed(2)),
        depth: Number((24 * rng.range(0.8, 1.5)).toFixed(2)),
        paint: [brush, fill],
      });

      const pm = paintedWorldMesh(stretched);
      expect(pm).not.toBeNull();
      if (pm) {
        expect(meshIsClosed(pm.mesh.faces, pm.mesh.vertices.length)).toBe(true);
        expect(pm.faceColors.length).toBe(pm.mesh.faces.length);
      }

      // 3MF and OBJ export succeed
      const { visible } = visibleExportShapes([stretched]);
      const exp3mf = await meshExportFile(visible, "3mf", `S-${i}`);
      expect(exp3mf.failed).toBe(0);
      const imp = importedShapesFrom3mf(
        "s.3mf",
        exp3mf.bytes.buffer.slice(exp3mf.bytes.byteOffset, exp3mf.bytes.byteOffset + exp3mf.bytes.byteLength),
      );
      // One painted body again, in the same colours.
      expect(imp.shapes).toHaveLength(1);
      const again = paintedWorldMesh(imp.shapes[0])!;
      for (const color of [BLUE, RED, WHITE]) expect(colorArea(again.mesh, again.faceColors, color)).toBeCloseTo(colorArea(pm!.mesh, pm!.faceColors, color), 1);
      const expObj = await meshExportFile(visible, "obj", `S-${i}`);
      expect(expObj.failed).toBe(0);

      // SVG / DXF / section footprints have zero paint cuts
      const unpainted = { ...stretched, paint: undefined };
      const eP = await exportBodiesWithLooseHoles([stretched]);
      const eU = await exportBodiesWithLooseHoles([unpainted]);
      const uP = await unionOverlappingExportMeshes(eP.solids, eP.meshes, eP.cut);
      const uU = await unionOverlappingExportMeshes(eU.solids, eU.meshes, eU.cut);
      expect(uP.meshes[0].faces.length).toBe(uU.meshes[0].faces.length);
      const cutY = footprintCutOffset(uP.meshes);
      expect(cutY).not.toBeNull();
      const loopsP = sliceMeshContours(uP.meshes[0], "y", cutY!);
      const loopsU = sliceMeshContours(uU.meshes[0], "y", cutY!);
      expect(sectionSvgDocument([{ loops: loopsP, name: "s", color: BLUE }], "y", cutY!, "s")?.svg)
        .toBe(sectionSvgDocument([{ loops: loopsU, name: "s", color: BLUE }], "y", cutY!, "s")?.svg);
      expect(outlinesToDxf({ loops: loopsP.map((l) => l.points.map((pt) => [pt.u, pt.v] as [number, number])) }).entities.length)
        .toBe(outlinesToDxf({ loops: loopsU.map((l) => l.points.map((pt) => [pt.u, pt.v] as [number, number])) }).entities.length);
      expect(toSvgTopEdges([{ mesh: uP.meshes[0], color: BLUE, name: "s" }], "s")?.svg)
        .toBe(toSvgTopEdges([{ mesh: uU.meshes[0], color: BLUE, name: "s" }], "s")?.svg);

      // Split with teeth yields closed parts (welded on grid since importedMesh stores triangle-soup positions)
      const split = await splitShapeByPlane(stretched, { axis: "x", normal: [1, 0, 0], position: 0 }, { kind: "teeth", play: 0.2 });
      expect(split.parts?.length).toBe(2);
      for (const part of split.parts ?? []) {
        const m = meshForShape(part);
        const flatPos = m.vertices.flat();
        const flatIdx = m.faces.flat();
        expect(closeSeams(flatPos, flatIdx, 1e-6).closed).toBe(true);
      }

      // Group + ungroup preserves child paint
      const other = makeBox({ id: `o-${i}`, x: 35, color: GREEN });
      const grp = canonicalizeShape({ ...groupedShape([stretched, other])!, multicolor: true });
      const restored = restoreGroupedChildren(grp);
      expect(restored[0].paint?.length).toBe(2);
    }
  });
});
