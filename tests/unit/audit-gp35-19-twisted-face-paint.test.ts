import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { coloredGroupAsPaintedBody, withPaintSince } from "@/components/workplane/groupColorsAsPaint";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase, twistedFaceSources, type MeshData } from "@/lib/editorMeshCore";
import { showsForeignPaint } from "@/lib/groupPaint";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { closeSeams, meshIsClosed } from "@/lib/meshSeams";
import { clearPaintedMeshCache, paintedWorldMesh, withRebasedPaint } from "@/lib/paintMesh";
import { withFaceColors } from "@/lib/pieceOfPaintedBody";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { paintFaceRuns } from "@/lib/slicerPaint";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const BLUE = "#1c7ed6";
const RED = "#e03131";
const GREEN = "#2f9e44";

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  clearPaintedMeshCache();
});

function makeBox(id: string, color: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0 }),
    id,
    name: id,
    color,
    width: 20,
    depth: 20,
    height: 20,
    size: 20,
    ...patch,
  } as WorkplaneShape);
}

function makeImportedBox(id: string, color: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const geom = new THREE.BoxGeometry(10, 10, 10, 1, 1, 1).translate(0, 5, 0).toNonIndexed();
  const positions = Array.from(geom.getAttribute("position").array);
  const normals = Array.from(geom.getAttribute("normal").array);
  geom.dispose();
  return canonicalizeShape({
    ...makeBox(id, color, { width: 10, depth: 10, height: 10, size: 10 }),
    kind: "mesh",
    importedMesh: {
      positions,
      normals,
      baseWidth: 10,
      baseDepth: 10,
      baseHeight: 10,
      triangleCount: positions.length / 9,
      sourceFormat: "json",
    },
    ...patch,
  } as WorkplaneShape);
}

function colorArea(mesh: MeshData, faceColors: readonly string[], target: string) {
  let sum = 0;
  const wanted = target.toLowerCase();
  for (let i = 0; i < mesh.faces.length; i += 1) {
    if (faceColors[i].toLowerCase() !== wanted) continue;
    const [a, b, c] = mesh.faces[i];
    const p = mesh.vertices[a], q = mesh.vertices[b], r = mesh.vertices[c];
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
    const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
    sum += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  return sum;
}

describe("Audit gp35-19: twisted face-painted bodies", () => {
  it("recognizes foreign paint on twisted bodies with band-counted face strokes and preserves Multicolor when grouped with a hole", async () => {
    const twisted = makeImportedBox("tw", BLUE, { extrudeTwist: 15 });
    const bands = twistedFaceSources(twisted)!;
    expect(bands.length).toBeGreaterThan(twisted.importedMesh!.triangleCount);
    const painted = withFaceColors(twisted, bands.map((_, i) => (i < bands.length / 2 ? RED : BLUE)));
    expect(showsForeignPaint(painted)).toBe(true);
    // A wrong faceCount (neither triangleCount nor bandCount) still reports false.
    expect(showsForeignPaint({ ...painted, paint: [{ ...painted.paint![0], faceCount: 7 }] })).toBe(false);
    // Grouping with a hole keeps Multicolor on because showsForeignPaint sees the paint.
    const hole = makeBox("h", "#888888", { hole: true, width: 4, depth: 4, height: 20, size: 4, elevation: -5 });
    const grouped = (await buildGroupedShapeFromSelection([painted, hole], 250_000)).group!;
    expect(grouped.multicolor).toBe(true);
    expect(grouped.multicolorFromPaint).toBe(true);

    // Same for a twisted Multicolor cut group converted via coloredGroupAsPaintedBody.
    const cut = (await buildGroupedShapeFromSelection([makeBox("l", RED, { x: -5, width: 10, depth: 10, height: 10, size: 10 }), makeBox("r", BLUE, { x: 5, width: 10, depth: 10, height: 10, size: 10 }), hole], 250_000)).group!;
    const asPainted = coloredGroupAsPaintedBody({ ...cut, multicolor: true, extrudeTwist: 15 });
    expect(showsForeignPaint(asPainted)).toBe(true);
  }, 30_000);

  it("keeps face paint from before twisting when extrudeTwist is applied, through rendering, rebasing, and withPaintSince", () => {
    const base = makeImportedBox("slicer", BLUE);
    const topFaces: number[] = [];
    for (let f = 0; f < base.importedMesh!.triangleCount; f += 1) {
      if (base.importedMesh!.positions[f * 9 + 1] > 9.9 && base.importedMesh!.positions[f * 9 + 4] > 9.9 && base.importedMesh!.positions[f * 9 + 7] > 9.9) {
        topFaces.push(f);
      }
    }
    const facePainted: WorkplaneShape = {
      ...base,
      paint: [{ mode: "faces", color: RED, size: [10, 10, 10], faces: paintFaceRuns(topFaces), faceCount: base.importedMesh!.triangleCount }],
    };
    // Untwisted control: top face is 100 mm² red.
    clearPaintedMeshCache();
    const before = paintedWorldMesh(facePainted)!;
    expect(colorArea(before.mesh, before.faceColors, RED)).toBeCloseTo(100, 1);

    // Applying twist keeps the top face painted red on a closed mesh!
    const twisted: WorkplaneShape = { ...facePainted, extrudeTwist: 15 };
    expect(showsForeignPaint(twisted)).toBe(true);
    clearPaintedMeshCache();
    const after = paintedWorldMesh(twisted);
    expect(after).not.toBeNull();
    expect(meshIsClosed(after!.mesh.faces, after!.mesh.vertices.length)).toBe(true);
    expect(colorArea(after!.mesh, after!.faceColors, RED)).toBeCloseTo(100, 1);

    // Rebasing the twisted face-painted body onto a baked mesh of the same geometry preserves the paint.
    const bakedMesh = meshForShape(twisted);
    const bakedPositions = bakedMesh.faces.flatMap((f) => f.flatMap((vi) => bakedMesh.vertices[vi]));
    const bakedTarget = canonicalizeShape({
      ...makeBox("baked", BLUE, { width: 10, depth: 10, height: 10, size: 10 }),
      kind: "mesh",
      importedMesh: {
        positions: bakedPositions,
        baseWidth: 10,
        baseDepth: 10,
        baseHeight: 10,
        triangleCount: bakedMesh.faces.length,
        sourceFormat: "json",
      },
    });
    const rebased = withRebasedPaint(twisted, bakedTarget);
    clearPaintedMeshCache();
    const rebasedWorld = paintedWorldMesh(rebased);
    expect(rebasedWorld).not.toBeNull();
    expect(closeSeams(rebasedWorld!.mesh.vertices.flat(), rebasedWorld!.mesh.faces.flat(), 1e-6).closed).toBe(true);
    expect(colorArea(rebasedWorld!.mesh, rebasedWorld!.faceColors, RED)).toBeCloseTo(100, 1);

    // withPaintSince (which reads faceColorsOf) also sees the paint on a body face-painted before twisting.
    const made = { ...twisted, paint: [{ mode: "faces" as const, color: GREEN, size: [10, 10, 10] as [number, number, number], faces: paintFaceRuns(topFaces), faceCount: base.importedMesh!.triangleCount }] };
    const since = withPaintSince(twisted, made);
    clearPaintedMeshCache();
    const sinceWorld = paintedWorldMesh(since);
    expect(sinceWorld).not.toBeNull();
    expect(colorArea(sinceWorld!.mesh, sinceWorld!.faceColors, RED)).toBeCloseTo(100, 1);
  }, 30_000);
});
