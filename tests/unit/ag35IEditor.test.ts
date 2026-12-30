import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { flipSplitPlaneSide, modelSplitPieces, swapSplitRotation } from "@/lib/modelSplit";

const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
const en = readFileSync(join(process.cwd(), "apps/web/src/lib/messages.en.ts"), "utf8");
const de = readFileSync(join(process.cwd(), "apps/web/src/lib/messages.de.ts"), "utf8");

describe("Antigravity round 35, fork I: editor", () => {
  it("1: the outline fallback of Offset checks the scene, MCP copyAs is strict, the checkbox text is neutral", () => {
    expect(editor).toMatch(/if \(asOutline\) \{\s*\/\/[^\n]*\n\s*const current = shapesRef\.current\.find/);
    expect(editor).toContain('copyAs must be "hole" or "solid"');
    expect(editor).toContain('Pass either copyAs: "solid" or asHole: true, not both');
    expect(en).toContain('"offset.copy": "Keep the original and add the offset body as a new body"');
    expect(de).not.toContain('"offset.copy": "Original behalten und den versetzten Körper als Loch hinzufügen"');
  });

  it("2.2: pieces with swapSides are planned in the reported frame and flipped for the cut", () => {
    expect(editor).toContain("modelSplitPieces(points, axis, pieces, rotation)");
    expect(editor).toContain("swapSides ? [plane, ...plane.others].map(flipSplitPlaneSide).reverse() : [plane, ...plane.others]");
    // The flipped planes of the reported frame are the planes of the swapped frame, in the same cut order.
    const points: [number, number, number][] = [[0, 0, 0], [60, 40, 30], [0, 40, 0], [60, 0, 30]];
    const plain = modelSplitPieces(points, "y", 4, [0, 0])!;
    const swapped = modelSplitPieces(points, "y", 4, swapSplitRotation([0, 0]))!;
    const flipped = [plain, ...(plain.others ?? [])].map(flipSplitPlaneSide).reverse();
    const direct = [swapped, ...(swapped.others ?? [])];
    expect(flipped.map((plane) => plane.position)).toEqual(direct.map((plane) => plane.position));
    flipped.forEach((plane, index) => plane.normal.forEach((value, axis) => expect(value).toBeCloseTo(direct[index].normal[axis], 9)));
    expect([plain, ...(plain.others ?? [])].every((plane) => plane.position > plain.min && plane.position < plain.max)).toBe(true);
  });

  it("7: create_shape and update_object take sidesFollowSize and update_object a washer size", () => {
    expect(editor).toContain("if (params.sidesFollowSize && (MCP_FOLLOWING_SIDE_KINDS.has(target.kind) || target.kind === \"sector\")) patch.sides = undefined;");
    expect(editor).toContain('washer needs a round tube with a round bore');
    expect(editor).toMatch(/if \(params\.washer !== undefined\) \{\s*if \(target\.kind !== "tube"\)/);
  });

  it("20: one plate failing stops the ZIP, names are cut before the plate suffix, the plate bar goes through exportDesignOnce", () => {
    expect(editor).toContain("if (run.failed) return;");
    expect(editor).toContain("if (plateRun) plateRun.failed = true;");
    expect(editor).toContain("projectNameWithSuffix(baseName, ` - ${plateDisplayLabel(workspaceNow, index)}`)");
    expect(editor).toContain('void exportDesignOnce("3mf", name,');
    expect(editor).toContain("const scoped = ids.length ? selectionExportShapes(plateSettings, chosen, all) : chosen;");
  });

  it("22, 23, 24, 25: bundles refused by the cable channel, ribs linked to the part, hidden targets left out, upright cutter", () => {
    expect(editor).toContain('if (target.groupOperation === "bundle") throw new Error(t("status.bundleNotOneBody"));');
    expect(editor.match(/supportRibPartId\((source|target)\)/g)?.length).toBe(2);
    expect(editor.match(/\(only \?\? selectedShapes\)\.filter\(\(shape\) => !isNonSolidShape\(shape\) && !shape\.hidden\)/g)?.length).toBeGreaterThanOrEqual(4);
    expect(editor).toContain("const upright = single.mirrorY ? { ...single, mirrorY: undefined } : single;");
  });

  it("30, 31: consumed groups keep locked bodies, an empty MCP intersection deletes nothing, toolbar flags follow the shape lock", () => {
    expect(editor.match(/if \(selectedShapes\.some\(holdsShapeLock\)\) \{\s*setNotice\(bodyLockRefusalMessage\(selectedShapes\)\);/g)?.length).toBe(2);
    expect(editor).toContain("if (groupable.some(holdsShapeLock)) throw new Error(bodyLockRefusalMessage(groupable));");
    expect(editor).toContain("if (sources.some(holdsShapeLock)) throw new Error(bodyLockRefusalMessage(sources));");
    expect(editor).toContain("return { empty: true, kept: true, objects: groupable.map(mcpShapeSummary) };");
    expect(editor).toContain("bodyLocked: selectionBodyLocked,");
    expect(editor).toContain("canSplit={canSplitSelection && !selectionBodyLocked}");
    expect(editor).toMatch(/const startSimplifyTool[\s\S]{0,200}refuseBodyLockedSelection\(\)/);
  });

  it("32, 33, 35: the History view closes the other tools, imports wait, tools close each other, Escape stops busy panels", () => {
    expect(editor).toMatch(/setToolInsertPanelOpen\(false\);\s*\/\/[^\n]*\n[^\n]*\n\s*setShellTool\(null\);[\s\S]{0,120}?setCutOutTool\(null\);/);
    expect(editor).toContain("onDropMyShape={historyViewState || presentationOn ? undefined :");
    expect(editor).toMatch(/if \(historyViewStateRef\.current\) \{\s*setNotice\(t\("status\.historyViewBlocksEdits"\)\);\s*return \{ importedIds: \[\], failures \};/);
    expect(editor.match(/closeOtherBodyTools\("(shell|lid|mold|flexi|cookie|cable)"\)/g)?.length).toBeGreaterThanOrEqual(6);
    expect(editor.match(/toolTargetsGone\(/g)?.length).toBeGreaterThanOrEqual(8);
    expect(editor).toContain("cutOutTool ? (cutOutTool.busy ? callOffToolWork : () => setCutOutTool(null))");
    expect(editor).toContain("cableTool.picking ? () => setCableTool((current) => (current ? { ...current, picking: null } : current))");
    expect(editor).toMatch(/if \(imageCalibration\) \{\s*setImageCalibration\(null\);\s*return;/);
  });

  it("36: the cut-out piece goes into the host's folder, separated outlines drop duplicate links and check the scene", () => {
    expect(editor).not.toContain("filedAs(piece, part.listFolder)");
    expect(editor.match(/filedAs\(piece, host\.listFolder\)/g)?.length).toBe(2);
    expect(editor).toContain('...SEPARATED_PART_DROPPED_LINKS }');
    expect(editor).toContain("The scene changed while separating; run the command again");
  });
});
