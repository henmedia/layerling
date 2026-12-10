import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { exportBodiesWithLooseHoles, exportBundleScopeOf, groupedShape, splitBoreTube, splitShapeIfCrossed, visibleExportShapes } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { roundSideCount } from "@/lib/roundSideCount";
import { simplifiedMeshShape } from "@/lib/simplifiedMeshShape";
import { cutsAsHoleInGroup, sketchStrokesEqual, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 35, fork B: the bore of a plain tube takes the tube's side count (6.1); a filleted tube cuts as a
 * hole in its group, a solid one does not (6.2); a bundle's holes pass its own parts by in the mesh export (18); a
 * stretched body keeps its id and what it carried (36.1); a mesh is no texture mask (36.5); equality sees the cutting
 * edge and the fields it missed (37.1).
 */

function shape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "shape",
    name: "Shape",
    kind: "box",
    color: "#ff5a47",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await setLanguage("en", false);
});

describe("6.1 the bore of a plain tube takes the tube's side count", () => {
  it("gives a thick round tube's bore the count of its outer size", () => {
    const tube = shape({ id: "tube", kind: "tube", width: 200, depth: 200, size: 200, bevel: 60, tubeBoreHole: true });
    const [outer, bore] = splitBoreTube(tube);
    expect(outer.kind).toBe("cylinder");
    expect(bore.hole).toBe(true);
    expect(bore.width).toBeCloseTo(80, 9);
    expect(bore.sides).toBe(roundSideCount(undefined, 200, 200));
    expect(bore.sides).not.toBe(roundSideCount(undefined, 80, 80));
    expect(bore.slopeSpan).toEqual({ width: 200, depth: 200 });
  });

  it("keeps a count set on the tube", () => {
    const tube = shape({ id: "tube", kind: "tube", width: 40, depth: 40, size: 40, bevel: 4, sides: 24, tubeBoreHole: true });
    expect(splitBoreTube(tube)[1].sides).toBe(24);
  });
});

describe("6.2 which tubes cut as a hole in a group", () => {
  const tube = shape({ id: "tube", kind: "tube", width: 30, depth: 30, size: 30, bevel: 3, tubeBoreHole: true });

  it("counts a filleted tube (a mesh with the tube in its history)", () => {
    const filleted = shape({
      id: "tube",
      kind: "mesh",
      tubeBoreHole: true,
      importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], baseWidth: 1, baseDepth: 1, baseHeight: 1, triangleCount: 1, sourceFormat: "json" },
      edgeTreatmentHistory: [{ before: tube } as NonNullable<WorkplaneShape["edgeTreatmentHistory"]>[number]],
    });
    expect(cutsAsHoleInGroup(filleted)).toBe(true);
  });

  it("does not count a solid tube with the flag left over", () => {
    expect(cutsAsHoleInGroup({ ...tube, bentTubeInnerProfile: "none" })).toBe(false);
    expect(cutsAsHoleInGroup(tube)).toBe(true);
    expect(cutsAsHoleInGroup(shape({ hole: true }))).toBe(true);
    expect(cutsAsHoleInGroup(shape({ tubeBoreHole: true }))).toBe(false);
  });
});

describe("18 a bundle's holes pass its own parts by in the export", () => {
  const peg = shape({ id: "peg", width: 6, depth: 6, size: 6, height: 10 });
  const ring = shape({ id: "ring", kind: "cylinder", hole: true, width: 10, depth: 10, size: 10, height: 10 });

  it("keeps a bundled peg inside a wider hole, and the hole still cuts a loose body", async () => {
    const bundle = { ...groupedShape([peg, ring])!, id: "b", name: "b", groupOperation: "bundle" } as WorkplaneShape;
    const loose = shape({ id: "loose", x: 4, width: 6, depth: 6, size: 6, height: 10 });
    const { visible } = visibleExportShapes([bundle, loose]);
    const parts = visible.filter((part) => part.id !== "loose");
    expect(parts.every((part) => exportBundleScopeOf(part) === "b")).toBe(true);
    expect(exportBundleScopeOf(visible.find((part) => part.id === "loose")!)).toBeUndefined();
    const { solids, cut } = await exportBodiesWithLooseHoles(visible);
    const pegIndex = solids.findIndex((solid) => solid.id.startsWith("peg"));
    expect(solids).toHaveLength(2);
    expect(pegIndex).toBeGreaterThanOrEqual(0);
    // The peg is not cut by its own bundle's hole; the loose body is.
    expect(cut[pegIndex]).toBe(false);
    expect(cut[solids.findIndex((solid) => solid.id === "loose")]).toBe(true);
  });

  it("gives no scope to a bundle that is a hole as a whole", () => {
    const holes = { ...groupedShape([{ ...peg, hole: true }, ring])!, id: "h", name: "h", groupOperation: "bundle", hole: true } as WorkplaneShape;
    expect(visibleExportShapes([holes]).visible.every((part) => exportBundleScopeOf(part) === undefined)).toBe(true);
  });

  it("never puts the scope on the scene's own shapes", () => {
    const plain = shape({ id: "plain" });
    expect(visibleExportShapes([plain]).visible[0]).toBe(plain);
  });
});

describe("36.1 a stretched body stays the body it was", () => {
  it("keeps its id, folder, look and links", async () => {
    const box = shape({ id: "box", width: 40, depth: 20, size: 40, height: 10, listFolder: "Case", finish: "wood", transparent: true, lidFor: { body: "other" } as WorkplaneShape["lidFor"] });
    const result = await splitShapeIfCrossed(box, { axis: "x", normal: [1, 0, 0], position: 0 }, undefined, 10);
    if (!("parts" in result) || !result.parts) throw new Error("stretch failed");
    const [stretched] = result.parts;
    expect(stretched.id).toBe("box");
    expect(stretched.width).toBeCloseTo(50, 3);
    expect(stretched.listFolder).toBe("Case");
    expect(stretched.finish).toBe("wood");
    expect(stretched.transparent).toBe(true);
    expect(stretched.lidFor).toEqual({ body: "other" });
  });
});

describe("36.5 a simplified mesh is no texture mask", () => {
  it("drops the mask flag", () => {
    const positions: number[] = [];
    for (let index = 0; index < 20; index += 1) positions.push(index, 0, 0, index + 1, 0, 0, index, 1, 0);
    const mesh = shape({ kind: "mesh", surfaceTextureMask: true as WorkplaneShape["surfaceTextureMask"], importedMesh: { positions, baseWidth: 20, baseDepth: 1, baseHeight: 1, triangleCount: 20, sourceFormat: "json" } });
    const simplified = simplifiedMeshShape(mesh, positions.slice(0, 45));
    expect(simplified).not.toBeNull();
    expect(simplified!.surfaceTextureMask).toBeUndefined();
  });
});

describe("37.1 equality sees what it missed", () => {
  it("tells strokes apart by their cutting edge", () => {
    const stroke = { width: 2, align: "center" as const, join: "round" as const, cap: "round" as const };
    expect(sketchStrokesEqual(stroke, { ...stroke })).toBe(true);
    expect(sketchStrokesEqual(stroke, { ...stroke, edge: 0.5 })).toBe(false);
  });

  it("tells shapes apart by folder, mould link, layered marks and parametric depth", () => {
    const base = shape();
    expect(workplaneShapesEqual(base, { ...base })).toBe(true);
    expect(workplaneShapesEqual(base, { ...base, listFolder: "A" })).toBe(false);
    expect(workplaneShapesEqual(base, { ...base, moldOf: { master: "m", group: "g", settings: {} } })).toBe(false);
    expect(workplaneShapesEqual(base, { ...base, layeredText: true })).toBe(false);
    expect(workplaneShapesEqual(base, { ...base, layeredIcon: true })).toBe(false);
    expect(workplaneShapesEqual(base, { ...base, keyringTab: true })).toBe(false);
    const source = { kind: "box", width: 1, depth: 1, height: 1, size: 1, rotation: 0, rotationX: 0, rotationZ: 0 } as NonNullable<WorkplaneShape["parametricSource"]>;
    expect(workplaneShapesEqual({ ...base, parametricSource: source }, { ...base, parametricSource: { ...source, depth: 2 } })).toBe(false);
  });
});
