import { describe, expect, it } from "vitest";
import * as gridLimits from "@/lib/shellGridLimits";
import * as shelfLimits from "@/lib/shellShelfLimits";
import * as stackLimits from "@/lib/shellStackLimits";
import * as floorLimits from "@/lib/shellFloor";
import * as shellLimits from "@/lib/shellLimits";
import * as railLimits from "@/lib/shellRailLimits";
import * as insert from "@/lib/shellInsert";
import * as openWall from "@/lib/openWallCells";
import { mcpHollowUsed } from "@/lib/mcpHollowUsed";
import { normalizeFlexiOptions } from "@/lib/flexiJoints";
import { normalizeCookieCutterOptions } from "@/lib/cookieCutter";
import { runMcpAction } from "./helpers/mcpActionHarness";

// A number brought to the limit is named in the answer; what is no number, no switch and no known word is refused by name.
const body = { id: "a", kind: "box" };
const onBody = {
  findShape: () => body, findViewedShape: () => body, currentShapes: () => [body, { id: "made" }], viewedShapes: () => [body], shapesRef: { current: [body] }, mcpObjectIds: (ids: unknown) => [ids].flat(), bodyLocked: () => false, isNonSolidShape: () => false,
  mcpShapeSummary: (shape: unknown) => shape, mcpSceneSummary: (shape: unknown) => shape, committedSummary: (shape: unknown) => shape, commitShapes: () => undefined, statusLength: String, workspaceSettingsRef: { current: {} }, historyViewStateRef: { current: null }, notesRef: { current: [] },
  notesOnNewFrame: (notes: unknown) => notes, mcpNonSolidRefusal: () => null, resolveOffsetCopyRole: () => null, lostItsColors: () => false,
};

describe("hollow_object", () => {
  const hollow = (params: Record<string, unknown>) => runMcpAction("hollow_object", { id: "a", thickness: 2, ...params }, {
    ...gridLimits, ...shelfLimits, ...stackLimits, ...floorLimits, ...shellLimits, ...railLimits, ...insert, ...openWall, mcpHollowUsed, ...onBody,
    projectInfoRef: { current: { projectId: "one" } }, historyJumpRef: { current: 0 }, editorClosedRef: { current: false }, projectShapesFingerprint: () => "same", shellRebuildEntry: () => null,
    printerPlayStart: () => undefined, getPrinterPlay: () => null, shellShape: async () => body, withOpenWall: async () => body, withPartsRemade: async (shapes: unknown) => ({ shapes, remade: 0, failed: null }), waitForInteractionEnd: async () => undefined,
    flushPendingInteractionHistory: () => undefined, drawerRefusal: () => null, partsLaidOver: (shapes: unknown) => shapes, partsRemadeNote: String, hollowedAsMesh: () => false, outwardHollowNote: () => "",
  });

  it("says which measures were brought to the limit", async () => {
    expect((await hollow({ thickness: 0.1, stack: 50 })).note).toBe("Not every number could be used as given: thickness 0.1 became 0.2, stack 50 became 10.");
    expect((await hollow({ thickness: 30, outward: true, clearance: 99 })).note).toBe("Not every number could be used as given: thickness 30 became 20, clearance 99 became 10.");
    expect((await hollow({ shelf: 9, shelfHeight: 1, shelfCount: 9 })).note).toBe("Not every number could be used as given: shelf 9 became 5, shelfHeight 1 became 4, shelfCount 9 became 5.");
    expect((await hollow({ dividersX: 99, dividerThickness: 9, scoops: [{ x: 1, z: 1, side: "front" }, { x: "a" }] })).note).toBe("Not every number could be used as given: dividersX 99 became 30, dividerThickness 9 became 3, scoops 2 became 1.");
    expect((await hollow({ openWallCell: 1, openWallWeb: 50 })).note).toBe("Not every number could be used as given: openWallCell 1 became 4, openWallWeb 50 became 2.4.");
  });

  it("says which of the Gridfinity floor's magnet measures were brought to the limit (Discussion #2987)", async () => {
    const magnets = { openings: ["top"], gridCells: 2, gridMagnets: true };
    expect((await hollow({ ...magnets, gridMagnetDiameter: 99, gridMagnetHeight: 0.1, gridMagnetGap: 2 })).note).toMatch(/^Not every number could be used as given: gridMagnetDiameter 99 became 30, gridMagnetHeight 0\.1 became \S+, gridMagnetGap 2 became 0\.5\./);
    expect((await hollow({ ...magnets, gridMagnetDiameter: 5, gridMagnetHeight: 3 })).note).toBeUndefined();
  });

  it("says nothing where all was used", async () => {
    expect((await hollow({ shelf: 2, dividersX: 2, dividerHeight: 10, floor: 3 })).note).toBeUndefined();
    expect((await hollow({ floor: 2, openWall: null, scoops: null })).note).toBeUndefined();
  });

  it.each([["gridCells", "four"], ["stackGrip", "wide"], ["outward", "yes"], ["scoops", "left"], ["stackGripSides", ["middle"]], ["gridMagnetDiameter", "six"], ["gridMagnetShape", "square"]])("refuses %s %j", async (name, value) => {
    await expect(hollow({ stack: 3, [name]: value })).rejects.toThrow(name);
  });
});

describe("the other tools that bring a number to the limit", () => {
  it("offset_object", async () => {
    const offset = (params: Record<string, unknown>) => runMcpAction("offset_object", { id: "a", ...params }, { ...onBody, offsetShape: async () => ({ shape: body, asMesh: false }), applyOffsetResultsToShapes: (shapes: unknown) => shapes });
    await expect(offset({ distance: 25 })).resolves.toMatchObject({ distance: 10, note: "Not every number could be used as given: distance 25 became 10." });
    expect((await offset({ distance: 0.3 })).note).toBeUndefined();
    await expect(offset({ shrink: "true" })).resolves.toMatchObject({ shrink: true });
  });

  it("flexi_joints", async () => {
    const flexi = (params: Record<string, unknown>) => runMcpAction("flexi_joints", { ids: ["a"], ...params }, { ...onBody, normalizeFlexiOptions, makeFlexi: async () => ({ ok: true, id: "made", joints: 4, links: 5, swing: 30, axis: "x", bend: "side" }) });
    expect((await flexi({ clearance: 5, joints: "4", axis: "X" })).note).toBe("Not every number could be used as given: clearance 5 became 1.");
    await expect(flexi({ axis: "width" })).rejects.toThrow("axis must be");
    await expect(flexi({ bend: "up" })).rejects.toThrow("bend must be");
    await expect(flexi({ joints: "many" })).rejects.toThrow("joints must be a finite number");
  });

  it("cookie_cutter", async () => {
    const cutter = (params: Record<string, unknown>) => runMcpAction("cookie_cutter", { ids: ["a"], ...params }, { ...onBody, normalizeCookieCutterOptions, makeCookieCutter: async () => ({ ok: true, id: "made", edgeLeftOut: true }) });
    expect((await cutter({ height: 9999 })).note).toMatch(/^The outline could not take the cutting edge; .* height 9999 became \d+\.$/);
    await expect(cutter({ wall: "thick" })).rejects.toThrow("wall must be a finite number");
    await expect(cutter({ mirror: "maybe" })).rejects.toThrow("mirror must be true or false");
  });

  it("list_edges", async () => {
    const edges = (params: Record<string, unknown>) => runMcpAction("list_edges", { id: "a", ...params }, { ...onBody, CAD_MODIFIER_MAX_SHARP_ANGLE: 89, invalidateCadModifierSession: () => undefined, selectableCadModifierEdge: () => true, prepareCadModifierForMcp: async () => ({ response: { edges: [] } }) });
    await expect(edges({ sharpAngle: 500 })).resolves.toMatchObject({ sharpAngle: 89, note: "Not every number could be used as given: sharpAngle 500 became 89." });
    await expect(edges({ sharpAngle: "sharp" })).rejects.toThrow("sharpAngle must be a finite number");
  });
});

describe("import_file", () => {
  const bring = async (params: Record<string, unknown>) => {
    let options: Record<string, unknown> = {};
    const answer = await runMcpAction("import_file", { fileName: "a.svg", text: "<svg/>", ...params }, { ...onBody, DEFAULT_IMPORT_COLOR: "#fff", importFilesRef: { current: async (_files: unknown, _handle: unknown, given: Record<string, unknown>) => { options = given; return { importedIds: ["a"], failures: [] }; } } });
    return { answer, options };
  };

  it("takes the size as a number or its text, says when it was not used and refuses a word", async () => {
    expect((await bring({ svgWidth: "80", keepPagePosition: "true" })).options).toMatchObject({ svgWidth: 80, svgHeight: null, keepSvgPage: true });
    const { answer, options } = await bring({ svgWidth: 0 });
    expect(options.svgWidth).toBeNull();
    expect(answer.note).toBe("svgWidth must be above 0 and was not used.");
    expect((await bring({})).answer.note).toBeUndefined();
    await expect(bring({ svgHeight: "wide" })).rejects.toThrow("svgHeight must be a finite number");
  });
});
