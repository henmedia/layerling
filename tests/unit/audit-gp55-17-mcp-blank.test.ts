import { describe, expect, it } from "vitest";
import { normalizeFlexiOptions } from "@/lib/flexiJoints";
import { normalizeCookieCutterOptions } from "@/lib/cookieCutter";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { mcpMeshNumbers, mcpReadSwitches } from "@/lib/mcpLimits";
import { validateMoldMcpParams } from "@/lib/moldTool";
import { runMcpAction } from "./helpers/mcpActionHarness";

// Some assistants fill the fields they do not use with an empty text: for an optional field that is the same as leaving it out.
const body = { id: "a", kind: "box" };
const scene = { currentShapes: () => [body, { id: "made" }], viewedShapes: () => [body], mcpObjectIds: (ids: unknown) => [ids].flat(), mcpShapeSummary: (shape: unknown) => shape, mcpSceneSummary: (shape: unknown) => shape, findViewedShape: () => body };
const blank = (...keys: string[]) => Object.fromEntries(keys.map((key) => [key, ""]));

describe("an empty text for an optional field", () => {
  it("is left out for flexi joints, cookie cutters, edge lists and imports", async () => {
    const flexi = await runMcpAction("flexi_joints", { ids: ["a"], ...blank("axis", "bend", "joints", "clearance", "swing", "size", "start", "end") }, { ...scene, normalizeFlexiOptions, makeFlexi: async () => ({ ok: true, id: "made", joints: 4, links: 5, swing: 30, axis: "x", bend: "side" }) });
    expect(flexi).toMatchObject({ joints: 4 });
    expect(flexi).not.toHaveProperty("note");
    const cutter = await runMcpAction("cookie_cutter", { ids: ["a"], ...blank("wall", "height", "mirror", "inner", "bridge") }, { ...scene, normalizeCookieCutterOptions, makeCookieCutter: async () => ({ ok: true, id: "made" }) });
    expect(cutter).toEqual({ object: { id: "made" } });
    await expect(runMcpAction("list_edges", { id: "a", sharpAngle: "" }, { ...scene, CAD_MODIFIER_MAX_SHARP_ANGLE: 89, invalidateCadModifierSession: () => undefined, prepareCadModifierForMcp: async () => ({ response: { edges: [] } }) })).resolves.toMatchObject({ sharpAngle: 25 });
    await expect(runMcpAction("import_file", { fileName: "a.svg", text: "<svg/>", ...blank("svgWidth", "svgHeight", "keepPagePosition") }, { ...scene, DEFAULT_IMPORT_COLOR: "#fff", importFilesRef: { current: async () => ({ importedIds: ["a"], failures: [] }) } })).resolves.toMatchObject({ failures: [] });
  });

  it("is left out for molds, switches and the normals of a mesh", () => {
    expect(() => validateMoldMcpParams(blank("direction", "castMaterial", "wall", "boxShape"))).not.toThrow();
    expect(mcpReadSwitches(blank("apply"), ["apply"]).apply).toBeUndefined();
    expect(mcpMeshNumbers("", "normals")).toEqual([]);
  });

  it.each([
    ["push_face", ["inset", "radius", "depth", "separate"]],
    ["hollow_object", ["gridCells", "stackGrip", "stackGripAt", "pocketFill", "dividerWalls", "scoops", "pockets", "stackGripSides", "outward"]],
    ["make_cable_channel", ["diameter", "width", "minBend", "minWall"]],
    ["measure_section", ["axis", "offset", "snapRadius"]],
    ["support_rib", ["height", "nozzle", "thickness", "point", "normal", "bundle"]],
    ["stencil_bridges", ["width", "count", "height"]],
    ["layer_icon", ["count"]],
    ["layer_text", ["gap"]],
  ])("is left out for %s", (action, keys) => {
    expect(mcpShapeParams(action, { id: "a", ...blank(...keys) })).toEqual({ id: "a" });
  });

  it("is still no coordinate, no id and no text of its own", () => {
    for (const [action, params] of [["hollow_object", { id: "" }], ["build_plates", { plate: "" }], ["layer_text", { text: "" }], ["push_face", { targetId: "" }]] as const) expect(mcpShapeParams(action, params)).toBe(params);
  });
});

it("takes the ring, the back text and the inlay of an icon tag off by null, as for a text", () => {
  const params = { id: "a", keyring: null, back: null, flush: null };
  expect(mcpShapeParams("layer_icon", { ...params, width: null })).toEqual(params);
});
