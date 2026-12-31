import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import {
  buildGroupedShapeFromSelection,
  exportBodiesWithLooseHoles,
  groupedShape,
  restoreGroupedChildren,
  separateBundleParts,
  splitShapeIfCrossed,
  splitShapesByPlane,
  visibleExportShapes,
  type RebuildStretchedGroup,
} from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase, type MeshData } from "@/lib/editorMeshCore";
import * as groupMarks from "@/lib/groupMarks";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { ungroupedParts } from "@/lib/ungroupAllLevels";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function signedVol(mesh: MeshData): number {
  let vol = 0;
  for (const [a, b, c] of mesh.faces) {
    const v0 = mesh.vertices[a]!, v1 = mesh.vertices[b]!, v2 = mesh.vertices[c]!;
    vol += (v0[0] * (v1[1] * v2[2] - v1[2] * v2[1]) + v0[1] * (v1[2] * v2[0] - v1[0] * v2[2]) + v0[2] * (v1[0] * v2[1] - v1[1] * v2[0])) / 6;
  }
  return vol;
}

function makeAsset(id: string, x = 0, z = 0, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((a) => a.id === id)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x, z, elevation: 0 }), ...extra });
}

function makeBundle(parts: WorkplaneShape[], name = "bundle", extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const g = groupedShape(parts)!;
  return canonicalizeShape({ ...g, name, groupOperation: "bundle", ...extra });
}

function stretch(shape: WorkplaneShape, sx: number, sy: number, sz: number): WorkplaneShape {
  const w = shapeWidth(shape) * sx;
  const h = shape.height * sy;
  const d = shapeDepth(shape) * sz;
  return canonicalizeShape({ ...shape, width: w, height: h, depth: d, size: Math.max(w, d) });
}

const rebuildAsEditor: RebuildStretchedGroup = async (group, parts) => {
  if (group.groupOperation === "bundle") {
    const g = groupedShape(parts);
    if (!g) return { error: "empty" };
    return canonicalizeShape({ ...g, id: group.id, name: group.name, groupOperation: "bundle", multicolor: group.multicolor, color: group.color, hole: group.hole });
  }
  const built = await buildGroupedShapeFromSelection(parts, 400_000);
  if (!built.group) return { error: "failed" };
  return canonicalizeShape({ ...built.group, id: group.id, name: group.name, multicolor: group.multicolor, color: group.color, hole: group.hole });
};

describe("audit gp48-53: hole bundle ungroup, nested split/stretch, and group deform rebuild", () => {
  it("preserves original child hole flags when ungrouping a mixed hole bundle while still cutting all parts on export", async () => {
    const mixedHoleBundle = canonicalizeShape({
      ...stretch(
        makeBundle([
          makeAsset("tube", 0, 0),
          makeAsset("cylinder", 0, 0, { width: 8, depth: 8, height: 25, hole: true }),
        ], "holeBundle"),
        1.3, 1.3, 1.3,
      ),
      hole: true,
    });

    // Ungroup / Open for editing returns the original solid + hole parts (as in 1.219.0).
    const ungrouped = ungroupedParts(mixedHoleBundle);
    expect(ungrouped.map((p) => Boolean(p.hole))).toEqual([false, true]);
    const restored = restoreGroupedChildren(mixedHoleBundle);
    expect(restored.map((p) => Boolean(p.hole))).toEqual([false, true]);

    // Export / cut-as-a-hole still treats every part of a hole bundle as a hole.
    const { visible } = visibleExportShapes([mixedHoleBundle]);
    expect(visible.length).toBe(2);
    expect(visible.every((p) => p.hole)).toBe(true);

    const host = makeAsset("box", 0, 0, { width: 80, depth: 80, height: 40 });
    const cutVis = visibleExportShapes([host, mixedHoleBundle]).visible;
    const cut = await exportBodiesWithLooseHoles(cutVis);
    expect(cut.solids.length).toBe(1);
    const removed = 80 * 80 * 40 - signedVol(cut.meshes[0]!);
    expect(removed).toBeGreaterThan(8800);
  });

  it("preserves nested bundle holes and outer shear in splitGroupByParts, stretchGroupByParts, and separateBundleParts", async () => {
    const inner = makeBundle([
      makeAsset("box", 0, 0, { width: 24, depth: 12, height: 18, color: "#cc3333" }),
      makeAsset("cylinder", 0, 0, { width: 8, depth: 8, height: 22, hole: true }),
    ], "inner", { rotation: 45 });
    const side = makeAsset("box", 30, 0, { width: 14, depth: 14, height: 18, color: "#3366cc" });
    const outer = stretch(makeBundle([inner, side], "outer"), 1.4, 1.0, 0.8);
    const shownVol = signedVol(meshForShape(outer));

    // Separate Parts preserves both the sheared solid and the sheared hole inside the inner bundle.
    const separated = separateBundleParts(outer);
    const sepExp = visibleExportShapes(separated).visible;
    expect(sepExp.filter((p) => p.hole).length).toBe(1);
    const sepSolidVol = sepExp.filter((p) => !p.hole).reduce((s, p) => s + signedVol(meshForShape(p)), 0);
    expect(Math.abs(sepSolidVol - shownVol) / shownVol).toBeLessThan(0.002);

    // Split preserves the hole inside the nested rotated bundle and matches the shown solid volume.
    const splitOut = await splitShapesByPlane([outer], { axis: "x", position: 0, normal: [1, 0, 0] }, () => true, splitShapeIfCrossed, undefined, undefined, rebuildAsEditor);
    expect(splitOut.status).toBe("done");
    if (splitOut.status === "done") {
      const pieces = splitOut.replacements.get(outer.id) ?? [];
      const pieceExp = visibleExportShapes(pieces).visible;
      expect(pieceExp.filter((p) => p.hole).length).toBeGreaterThanOrEqual(1);
      const pieceSolidVol = pieceExp.filter((p) => !p.hole).reduce((s, p) => s + signedVol(meshForShape(p)), 0);
      expect(Math.abs(pieceSolidVol - shownVol) / shownVol).toBeLessThan(0.002);
    }

    // Stretch preserves the hole inside the nested rotated bundle.
    const stretchOut = await splitShapesByPlane([outer], { axis: "x", position: 0, normal: [1, 0, 0] }, () => true, splitShapeIfCrossed, undefined, 10, rebuildAsEditor);
    expect(stretchOut.status).toBe("done");
    if (stretchOut.status === "done") {
      const stretched = stretchOut.replacements.get(outer.id) ?? [];
      const sExp = visibleExportShapes(stretched).visible;
      expect(sExp.filter((p) => p.hole).length).toBeGreaterThanOrEqual(1);
    }
  });

  it("splits an unevenly stretched plain group with a rotated child as shown instead of losing shear", async () => {
    const plainGroup = (await buildGroupedShapeFromSelection([
      makeAsset("box", 0, 0, { width: 30, depth: 16, height: 18, rotation: 35 }),
      makeAsset("cylinder", 0, 0, { width: 8, depth: 8, height: 22, hole: true }),
    ], 400_000)).group!;
    const unevenPlain = stretch(plainGroup, 1.4, 1.0, 0.7);
    const shownVol = signedVol(meshForShape(unevenPlain));

    const splitOut = await splitShapesByPlane([unevenPlain], { axis: "x", position: 0, normal: [1, 0, 0] }, () => true, splitShapeIfCrossed, undefined, undefined, rebuildAsEditor);
    expect(splitOut.status).toBe("done");
    if (splitOut.status === "done") {
      const pieces = splitOut.replacements.get(unevenPlain.id) ?? [];
      const splitVol = pieces.reduce((s, p) => s + signedVol(meshForShape(p)), 0);
      expect(Math.abs(splitVol - shownVol) / shownVol).toBeLessThan(0.002);
    }
  });

  it("carries shape deformation fields when rebuilding an opened group or bundle", () => {
    const deformed = makeBundle([
      makeAsset("box", 0, 0, { width: 20, depth: 20, height: 20 }),
      makeAsset("cylinder", 15, 0, { width: 10, depth: 10, height: 20 }),
    ], "deformed", {
      taperTopScale: 0.65,
      extrudeTwist: 30,
      extrudeTopOffsetX: 6,
      slopeEnd: 0.5,
    });
    const carried = groupMarks.groupDeformOf(deformed, deformed);
    expect(carried.taperTopScale).toBe(0.65);
    expect(carried.extrudeTwist).toBe(30);
    expect(carried.extrudeTopOffsetX).toBe(6);
    expect(carried.slopeEnd).toBe(0.5);

    const editorSource = fs.readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = editorSource.indexOf("const rebuildGroupFromParts = useCallback");
    const end = editorSource.indexOf("\n  }, []);", start);
    const body = editorSource.slice(start, end);
    expect(body).toContain("...groupDeformOf(deformOriginal, rebuilt)");
  });

  it("leaves the form of a turned or mirrored group alone, and grows its sizes with the group", () => {
    const bundle = (extra: Partial<WorkplaneShape>) => makeBundle([
      makeAsset("box", 0, 0, { width: 20, depth: 20, height: 30 }),
      makeAsset("box", 20, 0, { width: 20, depth: 20, height: 30 }),
    ], "deformed", extra);
    for (const pose of [{ rotationX: 90 }, { rotation: 90 }, { rotationZ: 30 }, { mirrorX: true }]) {
      const turned = bundle({ taperTopScale: 0.4, ...pose });
      expect(groupMarks.groupDeformOf(turned, turned)).toEqual({});
      // Opened and closed with nothing changed, the group itself comes back.
      expect(groupMarks.partsUntouched(turned, restoreGroupedChildren(turned))).toBe(true);
    }
    const upright = bundle({ taperTopWidth: 40, taperBottomWidth: 20, slopeEnd: 15, narrowEnd: 10 });
    const wider = canonicalizeShape({ ...upright, width: 60, height: 60 });
    expect(groupMarks.groupDeformOf(upright, wider)).toMatchObject({ taperTopWidth: 60, taperBottomWidth: 30, slopeEnd: 30, narrowEnd: 15 });
  });
});
