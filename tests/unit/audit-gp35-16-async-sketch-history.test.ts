import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = () => readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(source: string, startAnchor: string, endAnchor: string) {
  const start = source.indexOf(startAnchor);
  expect(start, `missing anchor: ${startAnchor}`).toBeGreaterThan(-1);
  const end = source.indexOf(endAnchor, start + startAnchor.length);
  expect(end, `missing end anchor: ${endAnchor}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("Audit gp35-16: async library placers and boolean ops say so when the History view opened, and land under an open sketch", () => {
  it("under History: placeSbcBoard, placeFan, placeFrenchCleat, placeEnergyChain, placeFitTest, and async grade-2 braille", () => {
    const src = editorSource();

    for (const [start, end] of [
      ["const placeSbcBoard = useCallback(", "placeSbcBoardRef.current = placeSbcBoard;"],
      ["const placeFan = useCallback(", "placeFanRef.current = placeFan;"],
      ["const placeFrenchCleat = useCallback(", "placeFrenchCleatRef.current = placeFrenchCleat;"],
      ["const placeDrawerCabinet = useCallback(", "placeDrawerCabinetRef.current = placeDrawerCabinet;"],
      ["const placeEnergyChain = useCallback(", "placeEnergyChainRef.current = placeEnergyChain;"],
      ["const placeTestPiece = useCallback(", "const placeFitTest = useCallback("],
    ]) {
      const body = sliceBetween(src, start, end);
      // An open sketch stays open under the 3D tab, where all of these work as ever.
      expect(body, start).not.toContain("sketchActiveRef.current");
      expect(body, start).toMatch(/droppedUnderHistory\(sourceProjectId\)|t\("status\.historyViewBlocksEdits"\)/);
    }

    // Both fit tests, for the printer's play and for building bricks, are placed by placeTestPiece, checked above.
    expect(sliceBetween(src, "const placeFitTest = useCallback(", "const placeBrickFitTest = useCallback(")).toContain("placeTestPiece(");
    expect(sliceBetween(src, "const placeBrickFitTest = useCallback(", "const regenerateSelectedSbcBoard = useCallback(")).toContain("placeTestPiece(");

    const braille = sliceBetween(src, 'if (asset.kind === "braille" && normalizeBrailleGrade(customization?.brailleGrade)', "const shape = makeShapeFromAsset(asset");
    expect(braille).toContain("projectInfoRef.current.projectId !== sourceProjectId");
    expect(braille).not.toContain("sketchActiveRef.current");
    expect(braille).toContain('t("status.historyViewBlocksEdits")');
  });

  it("under History: async regenerators, reference image import, and async combine commands", () => {
    const src = editorSource();

    for (const [start, end] of [
      ["const regenerateSelectedSbcBoard = useCallback(", "const regenerateSelectedFan = useCallback("],
      ["const regenerateSelectedFan = useCallback(", "const fanControls = useMemo("],
      ["const regenerateSelectedFrenchCleat = useCallback(", "const regenerateSelectedDrawerCabinet = useCallback("],
      ["const regenerateSelectedDrawerCabinet = useCallback(", "const regenerateSelectedEnergyChain = useCallback("],
      ["const regenerateSelectedEnergyChain = useCallback(", "const energyChainControls = useMemo("],
      ["const addReferenceImageFile = useCallback(", "}, [droppedUnderHistory, commitShapes]);"],
      ["const groupSelected = useCallback(async () => {", "const bundleSelected = useCallback("],
      ["const intersectSelected = useCallback(async () => {", "const intersectFromToolbar = useCallback("],
      ["const hullSelected = useCallback(async () => {", "const blendShapes = useCallback("],
      ["const blendShapes = useCallback(async (", "const blendSelected = useCallback("],
      ["const loftSketches = useCallback(async (", "const fitGridfinityOutline = useCallback("],
    ]) {
      const body = sliceBetween(src, start, end);
      // An open sketch stays open under the 3D tab, where all of these work as ever.
      expect(body, start).not.toContain("sketchActiveRef.current");
      expect(body, start).toMatch(/droppedUnderHistory\(sourceProjectId\)|t\("status\.historyViewBlocksEdits"\)/);
    }
  });
});
