import manifoldModule from "manifold-3d";
import { describe, expect, it } from "vitest";
import { brailleLayout, brailleSettings, registerBrailleGrade2Translator } from "@/lib/braille";
import {
  brailleCreatePatch,
  brailleSettingsPatch,
  fillMissingGrade2BrailleCells,
  hasMissingGrade2BrailleCells,
  missingGrade2BrailleKey,
} from "@/lib/brailleEdit";
import { brailleTriangles } from "@/lib/brailleGeometry";
import { loadLiblouis, translateBrailleGrade2Sync } from "@/lib/brailleLiblouis";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp31-07: brailleEdit & brailleGeometry Grade 2 fixes", () => {
  it("grade2CellsPatch populates brailleCells even when change carries explicit brailleCells: undefined", async () => {
    await loadLiblouis();
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;

    // Spreading brailleSettings(...) or a pre-load patch produces an object with own key brailleCells: undefined.
    const shapeWithUndefinedCells = {
      ...makeShapeFromAsset(asset),
      ...brailleSettings({ brailleGrade: "grade2", brailleText: "necessary" }),
    };
    expect("brailleCells" in shapeWithUndefinedCells).toBe(true);
    expect(shapeWithUndefinedCells.brailleCells).toBeUndefined();

    const created = brailleCreatePatch(shapeWithUndefinedCells, {});
    expect(created.brailleGrade).toBe("grade2");
    expect(created.brailleCells).toBe("\u281D\u2811\u2809");
    expect(created.width).toBe(brailleLayout({ brailleGrade: "grade2", brailleText: "necessary", brailleCells: "\u281D\u2811\u2809" }).width);

    // Explicit brailleCells passed by caller are still respected, and Grade 1 stays unchanged.
    const explicit = brailleSettingsPatch(shapeWithUndefinedCells, { brailleCells: "\u2801" });
    expect(explicit.brailleCells).toBe("\u2801");
    const g1 = brailleCreatePatch(makeShapeFromAsset(asset, undefined, { brailleGrade: "grade1", brailleText: "necessary" }), {});
    expect(g1.brailleCells).toBeUndefined();
  });

  it("recursively detects and backfills grouped Grade 2 Braille shapes without touching baked shapes or siblings", async () => {
    await loadLiblouis();
    const brailleAsset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
    const boxAsset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;

    const sibling = makeShapeFromAsset(boxAsset);
    const missingLeaf: WorkplaneShape = {
      ...makeShapeFromAsset(brailleAsset),
      id: "braille-nested",
      brailleGrade: "grade2",
      brailleText: "necessary",
      brailleCells: undefined,
    };
    const bakedBraille: WorkplaneShape = {
      ...makeShapeFromAsset(brailleAsset),
      id: "braille-baked",
      brailleGrade: "grade2",
      brailleText: "necessary",
      brailleCells: undefined,
      cadBrep: "stub-brep",
    };
    const innerGroup: WorkplaneShape = {
      ...makeShapeFromAsset(boxAsset),
      id: "grp-inner",
      groupedShapes: [missingLeaf, sibling],
    };
    const outerGroup: WorkplaneShape = {
      ...makeShapeFromAsset(boxAsset),
      id: "grp-outer",
      groupedShapes: [innerGroup, bakedBraille],
    };

    expect(hasMissingGrade2BrailleCells([sibling, bakedBraille])).toBe(false);
    expect(hasMissingGrade2BrailleCells([outerGroup])).toBe(true);
    expect(missingGrade2BrailleKey([outerGroup])).toBe("braille-nested:necessary");

    const filled = fillMissingGrade2BrailleCells([outerGroup]);
    expect(filled).not.toBe([outerGroup]);
    const filledInner = filled[0].groupedShapes![0];
    const filledLeaf = filledInner.groupedShapes![0];
    expect(filledLeaf.brailleCells).toBe("\u281D\u2811\u2809");
    expect(filledInner.groupedShapes![1]).toBe(sibling);
    expect(filled[0].groupedShapes![1]).toBe(bakedBraille);
    expect(hasMissingGrade2BrailleCells(filled)).toBe(false);

    // Calling again on already-filled shapes returns the exact same array reference.
    expect(fillMissingGrade2BrailleCells(filled)).toBe(filled);
  });

  it("brailleTriangles does not poison the Manifold cache with a Grade 1 fallback before liblouis loads", async () => {
    const rt = await manifoldModule();
    rt.setup();
    rememberManifoldRuntime(rt);
    await loadLiblouis();

    // Build once while liblouis is unavailable -> Grade 1 fallback ("necessary" = 9 cells -> wider plate, more dots).
    registerBrailleGrade2Translator(() => null);
    let preLoadTris: Float32Array;
    try {
      preLoadTris = brailleTriangles({ brailleText: "necessary", brailleGrade: "grade2" });
    } finally {
      registerBrailleGrade2Translator(translateBrailleGrade2Sync);
    }

    // After liblouis loads, the same un-backfilled Grade 2 shape must get the 3-cell Grade 2 mesh, not the cached Grade 1 fallback.
    const postLoadTris = brailleTriangles({ brailleText: "necessary", brailleGrade: "grade2" });
    const expectedG2Tris = brailleTriangles({ brailleText: "necessary", brailleGrade: "grade2", brailleCells: "\u281D\u2811\u2809" });
    expect(postLoadTris.length).toBe(expectedG2Tris.length);
    expect(postLoadTris.length).toBeLessThan(preLoadTris.length);
  });
});
