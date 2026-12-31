import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import * as groupMarks from "@/lib/groupMarks";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { carryShapePivot, shapePivotWorld } from "@/lib/rotationPivot";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function makeAsset(kind: string, x: number, z: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === kind);
  if (!asset) throw new Error(`Unknown asset: ${kind}`);
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x, z }), ...extra });
}

function signedVol(mesh: { vertices: readonly [number, number, number][]; faces: readonly [number, number, number][] }): number {
  let sum = 0;
  for (const [i, j, k] of mesh.faces) {
    const a = mesh.vertices[i]!;
    const b = mesh.vertices[j]!;
    const c = mesh.vertices[k]!;
    sum += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return Math.abs(sum);
}

describe("Audit gp48-54: deformed groups on rebuild", () => {
  it("early-returns untouched deformed plain groups (groupOperation === 'group') in rebuildGroupFromParts", () => {
    const editorSource = fs.readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = editorSource.indexOf("const rebuildGroupFromParts = useCallback");
    const end = editorSource.indexOf("\n  }, []);", start);
    const body = editorSource.slice(start, end);
    expect(body).toContain('original.groupOperation === "group"');
    expect(body).toContain("unturnPartsForDeformedGroup");
    expect(body).toContain("returnDeformedGroupToPose");
  });

  it("scales sideDrop with height in groupDeformOf just like slopeEnd", () => {
    const base = groupedShape([
      makeAsset("box", 0, 0, { width: 20, depth: 20, height: 20 }),
      makeAsset("box", 20, 0, { width: 20, depth: 20, height: 20 }),
    ])!;
    const original = canonicalizeShape({ ...base, sideDrop: 6, slopeEnd: 10 });
    const taller = canonicalizeShape({ ...original, height: 40 });
    expect(groupMarks.groupDeformOf(original, taller)).toMatchObject({ sideDrop: 12, slopeEnd: 20 });
  });

  it("preserves taper, twist, pose and pivot on a turned (non-mirrored) deformed group when rebuilt", async () => {
    const built = (await buildGroupedShapeFromSelection([
      makeAsset("box", 0, 0, { width: 20, depth: 20, height: 30 }),
      makeAsset("box", 20, 0, { width: 20, depth: 20, height: 30 }),
    ], 400_000)).group!;
    const original = canonicalizeShape({
      ...built,
      groupOperation: "group",
      rotation: 35,
      rotationX: 90,
      taperTopScale: 0.5,
      extrudeTwist: 25,
      rotationPivot: [0.25, 0, -0.25],
    });
    const origPivot = shapePivotWorld(original)!;
    const origVol = signedVol(meshForShape(original));

    expect(groupMarks.isTurnedDeformedGroup(original)).toBe(true);
    expect(groupMarks.isTurnedDeformedGroup({ ...original, mirrorX: true })).toBe(false);

    // 1. Round-trip with unchanged opened parts reproduces volume and pivot.
    const opened = restoreGroupedChildren(original);
    const unturnedOriginal = { ...original, rotation: 0, rotationX: 0, rotationZ: 0 };
    const unturnedParts = groupMarks.unturnPartsForDeformedGroup(original, opened);
    const rebuiltRaw = (await buildGroupedShapeFromSelection(unturnedParts, 400_000)).group!;
    const rebuilt = canonicalizeShape(carryShapePivot(original, withHoleMode(groupMarks.returnDeformedGroupToPose(original, {
      ...rebuiltRaw,
      groupOperation: "group",
      ...groupMarks.groupDeformOf(unturnedOriginal, rebuiltRaw),
    }), Boolean(original.hole))));

    expect(rebuilt.taperTopScale).toBe(0.5);
    expect(rebuilt.extrudeTwist).toBe(25);
    expect(rebuilt.rotation).toBe(35);
    expect(rebuilt.rotationX).toBe(90);
    expect(Math.abs(signedVol(meshForShape(rebuilt)) - origVol) / origVol).toBeLessThan(0.002);

    const nextPivot = shapePivotWorld(rebuilt)!;
    expect(Math.hypot(nextPivot.x - origPivot.x, nextPivot.y - origPivot.y, nextPivot.z - origPivot.z)).toBeLessThan(1e-3);

    // 2. Editing a part (making part 0 taller) keeps taper, twist and rotation on the enlarged group.
    const edited = opened.map((part, idx) => (idx === 0 ? canonicalizeShape({ ...part, height: part.height + 10 }) : part));
    const editedUnturned = groupMarks.unturnPartsForDeformedGroup(original, edited);
    const editedRaw = (await buildGroupedShapeFromSelection(editedUnturned, 400_000)).group!;
    const editedGroup = canonicalizeShape(carryShapePivot(original, withHoleMode(groupMarks.returnDeformedGroupToPose(original, {
      ...editedRaw,
      groupOperation: "group",
      ...groupMarks.groupDeformOf(unturnedOriginal, editedRaw),
    }), Boolean(original.hole))));

    expect(editedGroup.taperTopScale).toBe(0.5);
    expect(editedGroup.extrudeTwist).toBe(25);
    expect(editedGroup.rotation).toBe(35);
    expect(editedGroup.rotationX).toBe(90);
    expect(signedVol(meshForShape(editedGroup))).toBeGreaterThan(origVol * 1.05);
  });
});
