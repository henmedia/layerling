import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { coloredGroupAsPaintedBody } from "@/components/workplane/groupColorsAsPaint";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { setManifoldAssetBase, twistedFaceSources, type MeshData } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { normalizePaintStroke } from "@/lib/paint";
import { clearPaintedMeshCache, paintedBodyMesh, paintedWorldMesh } from "@/lib/paintMesh";
import { withFaceColors } from "@/lib/pieceOfPaintedBody";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const BLUE = "#1c7ed6";
const RED = "#e03131";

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
    width: 10,
    depth: 10,
    height: 10,
    size: 10,
    ...patch,
  } as WorkplaneShape);
}

function makeImportedBox(id: string, color: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const geom = new THREE.BoxGeometry(10, 10, 10, 1, 1, 1).translate(0, 5, 0).toNonIndexed();
  const positions = Array.from(geom.getAttribute("position").array);
  const normals = Array.from(geom.getAttribute("normal").array);
  geom.dispose();
  return canonicalizeShape({
    ...makeBox(id, color),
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

describe("Audit gp35-46: withFaceColors hex resolution and uniform twist paint storage", () => {
  it("never emits CSS colour names in paint strokes so normalizePaintStroke keeps every stroke", () => {
    const box = makeImportedBox("named", "#123456");
    const painted = withFaceColors(box, ["red", "red", "Crimson", "Crimson", "rgb(0, 128, 255)", "nonsense", ...new Array(6).fill("#123456")]);
    expect(painted.paint).toHaveLength(3); // an unreadable word keeps the body's own colour
    expect(painted.paint!.map((s) => s.color)).toEqual(["#ff0000", "#dc143c", "#0080ff"]);
    expect(painted.paint!.every((s) => normalizePaintStroke(s) !== null)).toBe(true);

    // Sentinel piece.color === "" (used by groupColorsAsPaint) still resolves named colours to hex instead of skipping them.
    const allFaces = withFaceColors({ ...box, color: "" }, ["red", ...new Array(11).fill("#123456")]);
    expect(allFaces.paint!.map((s) => s.color)).toEqual(["#ff0000", "#123456"]);
    expect(allFaces.paint!.every((s) => normalizePaintStroke(s) !== null)).toBe(true);
  });

  it("stores uniform-per-triangle paint by mesh triangles on twisted bodies so paint survives twist changes", async () => {
    const twisted = makeImportedBox("tw", BLUE, { extrudeTwist: 15 });
    const bands = twistedFaceSources(twisted)!;
    const topTris = new Set<number>();
    for (let f = 0; f < twisted.importedMesh!.triangleCount; f += 1) {
      if (twisted.importedMesh!.positions[f * 9 + 1] > 9.9 && twisted.importedMesh!.positions[f * 9 + 4] > 9.9 && twisted.importedMesh!.positions[f * 9 + 7] > 9.9) {
        topTris.add(f);
      }
    }
    // Passed by mesh triangle count on a twisted body: stored by triangleCount, preserved at every twist angle.
    const fromMesh = withFaceColors(twisted, Array.from({ length: 12 }, (_, f) => (topTris.has(f) ? RED : BLUE)));
    expect(fromMesh.paint).toHaveLength(1);
    expect(fromMesh.paint![0].faceCount).toBe(12);

    // Passed by band count where all bands of each source triangle share one colour: also collapsed to triangleCount.
    const fromBands = withFaceColors(twisted, bands.map((src) => (topTris.has(src) ? RED : BLUE)));
    expect(fromBands.paint).toHaveLength(1);
    expect(fromBands.paint![0].faceCount).toBe(12);

    for (const twist of [0, 5, 15, 16, 30, 90]) {
      clearPaintedMeshCache();
      const varied: WorkplaneShape = { ...fromBands, extrudeTwist: twist || undefined };
      const body = paintedBodyMesh(varied)!;
      expect(body.skipped, `twist=${twist}`).toBe(0);
      const world = paintedWorldMesh(varied)!;
      expect(colorArea(world.mesh, world.faceColors, RED), `twist=${twist}`).toBeCloseTo(100, 1);
    }

    // Twisted Multicolor cut group converted via coloredGroupAsPaintedBody also keeps paint when twist changes.
    const hole = makeBox("h", "#888888", { hole: true, width: 4, depth: 4, height: 20, size: 4, elevation: -5 });
    const cut = (await buildGroupedShapeFromSelection([makeBox("l", RED, { x: -5 }), makeBox("r", BLUE, { x: 5 }), hole], 250_000)).group!;
    const asPainted = coloredGroupAsPaintedBody({ ...cut, multicolor: true, extrudeTwist: 15 });
    expect(asPainted.paint!.every((s) => s.faceCount === asPainted.importedMesh!.triangleCount)).toBe(true);
    for (const twist of [0, 30, 90]) {
      clearPaintedMeshCache();
      const varied: WorkplaneShape = { ...asPainted, extrudeTwist: twist || undefined };
      expect(paintedBodyMesh(varied)!.skipped, `group twist=${twist}`).toBe(0);
    }

    // Non-uniform band colours (two bands of the same source triangle have different colours) keep band faceCount.
    const splitSrc = bands.find((src) => bands.indexOf(src) !== bands.lastIndexOf(src))!;
    const firstBand = bands.indexOf(splitSrc);
    const mixedBands = bands.map((_, i) => (i === firstBand ? RED : BLUE));
    const keptByBand = withFaceColors(twisted, mixedBands);
    expect(keptByBand.paint).toHaveLength(1);
    expect(keptByBand.paint![0].faceCount).toBe(bands.length);
  }, 30_000);
});
