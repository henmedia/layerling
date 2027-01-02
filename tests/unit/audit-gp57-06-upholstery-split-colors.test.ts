import path from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { coloredGroupAsPaintedBody, meshExportFileInColors, splitShapesByPlaneInColors } from "@/components/workplane/groupColorsAsPaint";
import { groupChildAppearance } from "@/components/workplane/viewportShapeObjects";
import { buildGroupedShapeFromSelection, groupedShape, restoreGroupedChildren, type RebuildStretchedGroup } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { groupShowsPartColors } from "@/lib/groupColors";
import { multicolorOfRebuiltGroup } from "@/lib/groupPaint";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { modelSplitPlane } from "@/lib/modelSplit";
import { paintedExportFaceColors } from "@/lib/paintMesh";
import { SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorKind } from "@/lib/splitConnectors";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { surfacePatternBundle, surfaceTextureInput, textureSurfacePositions } from "@/lib/surfaceTextureShape";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp57-06: split the way the editor does it (splitShapesByPlaneInColors, which keeps the colours as paint), an upholstery
 * with its buttons in a colour of their own and a mirrored group keep both colours. splitShapesByPlane alone does not.
 */
const RED = "#d41721";
const BLUE = "#2563eb";
const GREEN = "#16a34a";
const body = (id: string, color: string, x: number, over: Partial<WorkplaneShape> = {}): WorkplaneShape => canonicalizeShape({
  id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...over,
});

/** The area of each colour the view shows, a group that is not cut part by part. */
function areas(shapes: WorkplaneShape[], sums: Record<string, number> = {}) {
  for (const drawn of shapes) {
    const shape = coloredGroupAsPaintedBody(drawn);
    if (shape.groupedShapes?.length && !shape.importedMesh && groupShowsPartColors(shape)) {
      areas(restoreGroupedChildren(shape).map((part) => groupChildAppearance(shape, part)), sums);
      continue;
    }
    const mesh = meshForShape(shape);
    const colors = paintedExportFaceColors(mesh, shape);
    mesh.faces.forEach((face, index) => {
      const key = (colors?.[index] ?? shape.color).toLowerCase();
      const corners = face.map((corner) => new THREE.Vector3(...mesh.vertices[corner])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      sums[key] = (sums[key] ?? 0) + new THREE.Triangle(...corners).getArea();
    });
  }
  return sums;
}

/** As the editor builds a half again from its parts (rebuildGroupFromParts): a group goes part by part where it can. */
const rebuild: RebuildStretchedGroup = async (original, parts) => {
  const group = original.groupOperation === "bundle" ? groupedShape(parts) : (await buildGroupedShapeFromSelection(parts, 250_000)).group;
  return group ? canonicalizeShape({ ...group, id: original.id, name: original.name, groupOperation: original.groupOperation, multicolor: multicolorOfRebuiltGroup(original, parts, []) }) : { error: "not built" };
};

async function halves(group: WorkplaneShape, axis: "x" | "y", at: number, kind: SplitConnectorKind) {
  const plane = modelSplitPlane(meshForShape(group).vertices, axis, at)!;
  const outcome = await splitShapesByPlaneInColors([group], plane, () => true, undefined, kind === "none" ? undefined : { ...SPLIT_CONNECTOR_DEFAULTS, kind }, undefined, rebuild);
  if (outcome.status !== "done") throw new Error(outcome.status);
  return outcome.replacements.get(group.id)!;
}

describe("upholstery and mirrored groups split in their colours", () => {
  beforeAll(async () => {
    globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });
  const upholstered = () => {
    const settings = normalizeSurfaceTexture({ pattern: "tufted", detail: "coarse", depth: 1.5, scale: 10, tuftStyle: "diamond", tuftButton: "round", patternPart: true, tuftButtonPart: true, patternColor: BLUE });
    const source = body("cushion", GREEN, 0, { size: 28, width: 28, depth: 28, height: 28 });
    const outcome = textureSurfacePositions(surfaceTextureInput(source), settings);
    return surfacePatternBundle(source, outcome.positions, outcome.part!, settings, { color: BLUE, patternName: "Buttons" }, 1, [], outcome.under)!;
  };

  it.each(["none", "dowels"] as const)("split with %s, both halves show cushion and buttons in their own colours", async (kind) => {
    const whole = upholstered();
    // What of each colour is seen on the whole body, from its file: the buttons' undersides in the cushion do not count.
    const { shapes } = importedShapesFrom3mf("t.3mf", (await meshExportFileInColors([whole], "3mf", "t")).bytes.slice().buffer as ArrayBuffer);
    const seen = areas(shapes);
    const parts = await halves(whole, "y", 14, kind);
    const found = areas(parts);
    expect(found[BLUE] / seen[BLUE]).toBeGreaterThan(0.95);
    expect(found[GREEN] / seen[GREEN]).toBeGreaterThan(0.95);
  }, 60_000);

  it("turned over as well", async () => {
    const pair = groupedShape([body("red", RED, -10), body("blue", BLUE, 10)])!;
    for (const mirror of [{ mirrorX: true }, { mirrorY: true }, { mirrorZ: true }]) {
      const found = areas(await halves(canonicalizeShape({ ...pair, ...mirror }), "y", 10, "none"));
      expect(found[RED]).toBeGreaterThan(2000);
      expect(found[BLUE]).toBeGreaterThan(2000);
    }
  }, 60_000);
});
