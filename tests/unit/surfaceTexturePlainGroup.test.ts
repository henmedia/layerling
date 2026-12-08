import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, groupedShape, needsPlainGroupMerge } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { loadedManifoldRuntime } from "@/lib/manifoldHandle";
import {
  normalizeSurfaceTexture,
  surfaceTextureFacePick,
  surfaceTexturePickedFaceIds,
  type SurfaceTextureFace,
} from "@/lib/surfaceTexture";
import {
  shapeUnderSurfaceTexture,
  surfaceTexturedShape,
  surfaceTextureInput,
  surfaceTextureInputAsync,
  surfaceTextureInputReady,
  textureSurfacePositions,
} from "@/lib/surfaceTextureShape";
import type { FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import {
  loadTextFonts,
  registerCustomFont,
  resetCustomFontsForTests,
  textFont,
  textFontsLoaded,
} from "@/lib/textFonts";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);

function cylinder(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "cylinder",
    color: "#d97813",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    ...overrides,
  });
}

function box(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "box",
    color: "#2b6cb0",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    ...overrides,
  });
}

/** Signed volume of a closed triangle soup (9 numbers per triangle). */
function triangleSoupVolume(positions: Float64Array): number {
  let sum = 0;
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];
    sum += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return Math.abs(sum) / 6;
}

/** Counts horizontal triangles lying on the plane y = targetY (buried seam caps between stacked parts). */
function horizontalTrianglesAtY(positions: Float64Array, targetY: number, eps = 0.02): number {
  let count = 0;
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const y0 = positions[i + 1];
    const y1 = positions[i + 4];
    const y2 = positions[i + 7];
    if (Math.abs(y0 - targetY) <= eps && Math.abs(y1 - targetY) <= eps && Math.abs(y2 - targetY) <= eps) {
      count += 1;
    }
  }
  return count;
}

/** Converts a shape's mesh into an importedMesh shape (like an STL or filleted mesh part). */
function asImportedMeshShape(id: string, source: WorkplaneShape): WorkplaneShape {
  const mesh = meshForShape(source);
  const positions: number[] = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, y, z] of mesh.vertices) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  for (const [a, b, c] of mesh.faces) {
    for (const idx of [a, b, c]) {
      const [x, y, z] = mesh.vertices[idx];
      positions.push(x - cx, y - minY, z - cz);
    }
  }
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const height = maxY - minY;
  return canonicalizeShape({
    id,
    name: id,
    kind: "mesh",
    color: source.color,
    x: cx,
    z: cz,
    elevation: minY,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    importedMesh: {
      positions,
      baseWidth: width,
      baseDepth: depth,
      baseHeight: height,
      triangleCount: mesh.faces.length,
      sourceFormat: "json",
    },
  });
}

describe("surface texture on plain solid groups", () => {
  it("waits for Manifold via surfaceTextureInputAsync and merges two stacked cylinders without a seam", async () => {
    const lower = cylinder("cyl-bottom", { elevation: 0, height: 20 });
    const upper = cylinder("cyl-top", { elevation: 20, height: 20 });
    const group = groupedShape([lower, upper])!;
    expect(needsPlainGroupMerge(group)).toBe(true);

    // Before Manifold is loaded, surfaceTextureInputReady is false; surfaceTextureInputAsync waits for it.
    if (!loadedManifoldRuntime()) {
      expect(surfaceTextureInputReady(group)).toBe(false);
    }
    const merged = await surfaceTextureInputAsync(group);
    expect(loadedManifoldRuntime()).not.toBeNull();
    expect(surfaceTextureInputReady(group)).toBe(true);

    // Raw meshForShape has buried cap faces at y = 20; the merged texture input has none.
    const rawMesh = meshForShape(group);
    const rawPositions = new Float64Array(rawMesh.faces.length * 9);
    rawMesh.faces.forEach((face, idx) => {
      for (let k = 0; k < 3; k += 1) {
        const [x, y, z] = rawMesh.vertices[face[k]];
        rawPositions[idx * 9 + k * 3] = x;
        rawPositions[idx * 9 + k * 3 + 1] = y;
        rawPositions[idx * 9 + k * 3 + 2] = z;
      }
    });
    expect(horizontalTrianglesAtY(rawPositions, 20)).toBeGreaterThan(20);
    expect(horizontalTrianglesAtY(merged, 20)).toBe(0);

    // Applying grooves produces a closed manifold mesh with active groove displacement right across y = 20.
    const settings = normalizeSurfaceTexture({ pattern: "grooves", spacing: 3, depth: 0.6, angle: 0, detail: "medium" });
    const outcome = textureSurfacePositions(merged, settings, 200_000);
    expect(outcome.stats.nothing).toBe(false);
    const analysis = analyzeTriangleSoup(Array.from(outcome.positions));
    expect(analysis.boundaryEdges).toBe(0);
    expect(analysis.nonManifoldEdges).toBe(0);

    // Measure radial variation right around the former seam (y in [19.5, 20.5]):
    // a smooth ring would have minR ~= maxR ~= 10; continuous grooves indent radius by ~depth (0.6 mm).
    let minR = Infinity;
    let maxR = -Infinity;
    for (let i = 0; i + 2 < outcome.positions.length; i += 3) {
      const y = outcome.positions[i + 1];
      if (y >= 19.5 && y <= 20.5) {
        const r = Math.hypot(outcome.positions[i], outcome.positions[i + 2]);
        minR = Math.min(minR, r);
        maxR = Math.max(maxR, r);
      }
    }
    expect(maxR - minR).toBeGreaterThan(0.35);

    // Face picking sees the merged cylindrical wall as a single continuous face across y = 20,
    // and an existing face pick saved from the lower half still resolves to that continuous face.
    const pick = surfaceTextureFacePick(merged, settings.edgeAngle);
    const lowerPick: SurfaceTextureFace = { at: [1, 0.25, 0.5], normal: [1, 0, 0] };
    const upperPick: SurfaceTextureFace = { at: [1, 0.75, 0.5], normal: [1, 0, 0] };
    const [lowerFaceId, upperFaceId] = surfaceTexturePickedFaceIds(pick, [lowerPick, upperPick]);
    expect(lowerFaceId).toBeGreaterThanOrEqual(0);
    expect(lowerFaceId).toBe(upperFaceId);

    // Remove texture / Undo restores the original plain group with its two cylinder parts.
    const textured = surfaceTexturedShape(group, outcome.positions, settings)!;
    expect(textured).toBeTruthy();
    const restored = shapeUnderSurfaceTexture(textured);
    expect(restored?.groupedShapes).toHaveLength(2);
    expect(restored?.importedMesh).toBeUndefined();
  });

  it("merges non-display-mergeable plain solid groups: multicolor, hidden part, locked part, imported mesh, tapered, nested resized", async () => {
    // 1. Multicolor on (including nested group)
    const inner = groupedShape([cylinder("mc-a", { elevation: 0 }), cylinder("mc-b", { elevation: 20 })])!;
    const mcOuter = { ...groupedShape([inner, cylinder("mc-c", { elevation: 40 })])!, multicolor: true };
    const mcPos = await surfaceTextureInputAsync(mcOuter);
    expect(horizontalTrianglesAtY(mcPos, 20)).toBe(0);
    expect(horizontalTrianglesAtY(mcPos, 40)).toBe(0);

    // 2. Hidden part must not appear, while visible parts still merge
    const hiddenBox = box("hidden-far", { x: 100, elevation: 0, hidden: true });
    const withHidden = groupedShape([cylinder("vis-1", { elevation: 0 }), cylinder("vis-2", { elevation: 20 }), hiddenBox])!;
    const hiddenPos = await surfaceTextureInputAsync(withHidden);
    expect(horizontalTrianglesAtY(hiddenPos, 20)).toBe(0);
    let maxX = -Infinity;
    for (let i = 0; i < hiddenPos.length; i += 3) maxX = Math.max(maxX, hiddenPos[i]);
    expect(maxX).toBeLessThan(15);

    // 3. Locked part inside a plain group is preserved and merged (not dropped)
    const withLocked = groupedShape([cylinder("lock-a", { elevation: 0 }), cylinder("lock-b", { elevation: 20 })])!;
    withLocked.groupedShapes![1] = { ...withLocked.groupedShapes![1], locked: true };
    const lockedPos = await surfaceTextureInputAsync(withLocked);
    expect(horizontalTrianglesAtY(lockedPos, 20)).toBe(0);
    let maxY = -Infinity;
    for (let i = 1; i < lockedPos.length; i += 3) maxY = Math.max(maxY, lockedPos[i]);
    expect(maxY).toBeCloseTo(40, 2);

    // 4. Imported mesh part grouped with a primitive solid (box + imported box stacked cleanly, and cylinder + imported cylinder)
    const importedTopBox = asImportedMeshShape("imp-top-box", box("imp-src-box", { elevation: 20, height: 20 }));
    const withImportedBox = groupedShape([box("prim-bot-box", { elevation: 0, height: 20 }), importedTopBox])!;
    const importedBoxPos = await surfaceTextureInputAsync(withImportedBox);
    expect(horizontalTrianglesAtY(importedBoxPos, 20)).toBe(0);

    const importedTopCyl = asImportedMeshShape("imp-top-cyl", cylinder("imp-src-cyl", { elevation: 20, height: 20 }));
    const withImportedCyl = groupedShape([cylinder("prim-bot-cyl", { elevation: 0, height: 20 }), importedTopCyl])!;
    const importedCylPos = await surfaceTextureInputAsync(withImportedCyl);
    expect(horizontalTrianglesAtY(importedCylPos, 20)).toBe(0);

    // 5. Tapered plain group
    const tapered = canonicalizeShape({
      ...groupedShape([cylinder("tap-a", { elevation: 0 }), cylinder("tap-b", { elevation: 20 })])!,
      taperTopWidth: 10,
      taperTopDepth: 10,
    });
    const taperedPos = await surfaceTextureInputAsync(tapered);
    expect(horizontalTrianglesAtY(taperedPos, 20)).toBe(0);
    let topMaxX = -Infinity;
    for (let i = 0; i + 2 < taperedPos.length; i += 3) {
      if (taperedPos[i + 1] > 39.5) topMaxX = Math.max(topMaxX, taperedPos[i]);
    }
    expect(topMaxX).toBeLessThan(6);

    // 6. Nested resized plain group
    const resizedInner = canonicalizeShape({
      ...groupedShape([cylinder("res-a", { elevation: 0, height: 10 }), cylinder("res-b", { elevation: 10, height: 10 })])!,
      height: 30,
    });
    const nestedResized = groupedShape([resizedInner, cylinder("res-c", { elevation: 30, height: 10 })])!;
    const nestedPos = await surfaceTextureInputAsync(nestedResized);
    expect(horizontalTrianglesAtY(nestedPos, 15)).toBe(0);
    expect(horizontalTrianglesAtY(nestedPos, 30)).toBe(0);
    let nestedMaxY = -Infinity;
    for (let i = 1; i < nestedPos.length; i += 3) nestedMaxY = Math.max(nestedMaxY, nestedPos[i]);
    expect(nestedMaxY).toBeCloseTo(40, 2);
  });

  it("leaves groups with holes, bundles, hulls and lofts untouched", async () => {
    const a = box("b1", { x: 0 });
    const b = box("b2", { x: 10 });
    const bundle: WorkplaneShape = { ...groupedShape([a, b])!, groupOperation: "bundle" };
    const holeGroup: WorkplaneShape = { ...groupedShape([a, { ...b, hole: true }])! };
    const cutResult = await buildGroupedShapeFromSelection([a, { ...b, hole: true }], 100_000);
    const hull: WorkplaneShape = { ...groupedShape([a, b])!, groupOperation: "hull" };
    const loft: WorkplaneShape = { ...groupedShape([a, b])!, groupOperation: "loft" };

    expect(needsPlainGroupMerge(bundle)).toBe(false);
    expect(needsPlainGroupMerge(holeGroup)).toBe(false);
    expect(needsPlainGroupMerge(cutResult.group!)).toBe(false);
    expect(needsPlainGroupMerge(hull)).toBe(false);
    expect(needsPlainGroupMerge(loft)).toBe(false);

    // Input length matches meshForShape directly
    expect(surfaceTextureInput(bundle).length).toBe(meshForShape(bundle).faces.length * 9);
    expect(surfaceTextureInput(cutResult.group!).length).toBe(meshForShape(cutResult.group!).faces.length * 9);
  });

  it("does not return a stale cached union when an importedMesh child's vertex positions change", async () => {
    const baseBox = asImportedMeshShape("imp-box-a", box("src-box", { elevation: 0, height: 20 }));
    const topCyl = cylinder("top-cyl", { elevation: 20, height: 20 });
    const groupA = groupedShape([baseBox, topCyl])!;

    // Move one top corner (+10, 20, +10) -> (+10, 25, +10) while keeping triangleCount and baseWidth/Depth/Height identical.
    const origPos = baseBox.importedMesh!.positions;
    const n = origPos.length;
    const sampleIndices = new Set([0, Math.floor(n * 0.25), Math.floor(n * 0.5), Math.floor(n * 0.75), n - 1]);
    // Pick a top corner whose occurrences do not touch the old 5-point sample indices.
    let targetCorner: [number, number, number] | null = null;
    for (const cx of [-10, 10]) {
      for (const cz of [-10, 10]) {
        let hitsSample = false;
        let matches = 0;
        for (let i = 0; i + 2 < n; i += 3) {
          if (Math.abs(origPos[i] - cx) < 1e-4 && Math.abs(origPos[i + 1] - 20) < 1e-4 && Math.abs(origPos[i + 2] - cz) < 1e-4) {
            matches += 1;
            if (sampleIndices.has(i) || sampleIndices.has(i + 1) || sampleIndices.has(i + 2)) hitsSample = true;
          }
        }
        if (matches > 0 && !hitsSample) {
          targetCorner = [cx, 20, cz];
          break;
        }
      }
      if (targetCorner) break;
    }
    expect(targetCorner).not.toBeNull();

    const editedPos = origPos.slice();
    for (let i = 0; i + 2 < n; i += 3) {
      if (
        Math.abs(editedPos[i] - targetCorner![0]) < 1e-4 &&
        Math.abs(editedPos[i + 1] - targetCorner![1]) < 1e-4 &&
        Math.abs(editedPos[i + 2] - targetCorner![2]) < 1e-4
      ) {
        editedPos[i + 1] = 25;
      }
    }
    const editedBox: WorkplaneShape = {
      ...baseBox,
      id: "imp-box-b",
      importedMesh: { ...baseBox.importedMesh!, positions: editedPos },
    };
    const groupB = groupedShape([editedBox, topCyl])!;

    const mergedA = await surfaceTextureInputAsync(groupA);
    const mergedB = await surfaceTextureInputAsync(groupB);

    const volA = triangleSoupVolume(mergedA);
    const volB = triangleSoupVolume(mergedB);
    expect(volB).toBeGreaterThan(volA + 100);
  });

  it("invalidates the plain-group merge cache when built-in or custom fonts load after an earlier merge", async () => {
    // 1. Built-in fonts loading later: a Gridfinity bin with shelf text builds without letters before loadTextFonts()
    //    and with raised letters afterwards.
    const bin = canonicalizeShape({
      id: "gf-bin",
      name: "gf-bin",
      kind: "gridfinity",
      color: "#2b6cb0",
      x: 0,
      z: 0,
      elevation: 0,
      size: 42,
      width: 42,
      depth: 42,
      height: 21,
      rotation: 0,
      gridfinityType: "bin",
      gridfinityLabelBack: true,
      gridfinityLabelBackText: "HI",
    });
    const foot = box("gf-foot", { width: 10, depth: 10, height: 4, elevation: 0 });
    const binGroup = groupedShape([bin, foot])!;

    expect(textFontsLoaded()).toBe(false);
    const beforeFonts = await surfaceTextureInputAsync(binGroup);

    await loadTextFonts();
    expect(textFontsLoaded()).toBe(true);
    const afterFonts = await surfaceTextureInputAsync(binGroup);

    // Raised shelf letters add triangles and volume once built-in fonts are loaded.
    expect(afterFonts.length).toBeGreaterThan(beforeFonts.length);
    expect(triangleSoupVolume(afterFonts)).toBeGreaterThan(triangleSoupVolume(beforeFonts));

    // 2. User font registered later: a text child referencing a custom font id builds with the fallback font first,
    //    then rebuilds with the registered custom font once registerCustomFont() runs.
    const base = box("text-base", { width: 40, depth: 20, height: 4, elevation: 0 });
    const customId = "custom:0123456789abcdef";
    const customLabel = canonicalizeShape({
      id: "custom-text-child",
      name: "custom-text-child",
      kind: "text",
      color: "#d97813",
      x: 0,
      z: 0,
      elevation: 4,
      size: 24,
      width: 24,
      depth: 10,
      height: 4,
      rotation: 0,
      text: "HI",
      font: customId,
    });
    const customGroup = groupedShape([base, customLabel])!;
    try {
      const beforeCustom = await surfaceTextureInputAsync(customGroup);
      registerCustomFont(
        { id: customId, name: "SerifCopy", data: textFont("Serif").data as unknown as FontData },
        true,
      );
      const afterCustom = await surfaceTextureInputAsync(customGroup);
      expect(afterCustom.length !== beforeCustom.length || Math.abs(triangleSoupVolume(afterCustom) - triangleSoupVolume(beforeCustom)) > 1).toBe(true);
    } finally {
      resetCustomFontsForTests();
    }
  });
});
