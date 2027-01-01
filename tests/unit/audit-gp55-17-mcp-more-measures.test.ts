import * as THREE from "three";
import { describe, expect, it } from "vitest";
import * as lid from "@/lib/lidTool";
import * as stencilTool from "@/lib/stencilBridgeTool";
import * as stencil from "@/lib/stencilBridges";
import * as rib from "@/lib/supportRib";
import { mcpCheckLidWords } from "@/lib/mcpLidWords";
import { MOLD_DEFAULTS, normalizeMoldOptions, validateMoldMcpParams } from "@/lib/moldTool";
import { runMcpAction } from "./helpers/mcpActionHarness";

// As for hollow_object: what was brought to the limit is named in the answer, what cannot be meant is refused by name.
const body = { id: "a", kind: "box", x: 0, z: 0, height: 10, color: "#123456" };
const scene = {
  currentShapes: () => [body], shapesRef: { current: [body] }, mcpTargetShape: () => body, mcpObjectIds: (ids: unknown) => [ids ?? "a"].flat(), mcpShapeSummary: (shape: unknown) => shape, committedSummary: (shape: unknown) => shape, commitShapes: () => undefined,
  bodyLocked: () => false, isNonSolidShape: () => false, workspaceSettingsRef: { current: {} }, projectInfoRef: { current: { projectId: "one" } }, projectShapesFingerprint: () => "same", geometryAbortRef: { current: null }, faceReadPositionsOffThread: async () => [], THREE,
};

describe("support_rib", () => {
  const make = (params: Record<string, unknown>) => runMcpAction("support_rib", { point: [0, 0, 0], normal: [0, -1, 1], bundle: false, ...params }, {
    ...scene, ...rib, readSupportRibSettings: () => ({}), readPrintCheckSettings: () => ({ nozzle: 0.4 }), writeSupportRibSettings: () => undefined, readPerforableFace: () => ({ ok: true, face: {} }), supportRibFace: () => ({ ok: true, face: { angle: 45 } }),
    getManifoldRuntime: async () => ({}), buildSupportRib: () => ({ ok: true, positions: [], plan: { bridges: [], height: 1, length: 1, measures: {} } }), supportRibShape: () => ({ id: "rib" }), supportRibPartId: () => "a", createLocalId: () => "x",
    mcpFaceSide: () => "bottom", LAY_FLAT_SIDES: { bottom: [0, -1, 0] }, nearestFaceNormal: () => null, quaternionForShape: () => new THREE.Quaternion(),
  });
  it("names what was brought to the limit and refuses a damaged place or measure", async () => {
    expect((await make({ nozzle: 99 })).note).toMatch(/^Not every number could be used as given: nozzle 99 became [\d.]+\.$/);
    expect(await make({})).not.toHaveProperty("note");
    await expect(make({ point: [0, 1] })).rejects.toThrow("support_rib point must be [x, y, z]");
    await expect(make({ normal: [0, 0, 0] })).rejects.toThrow("support_rib normal must be a non-zero");
    await expect(make({ thickness: "thin" })).rejects.toThrow("thickness must be a finite number");
  });
});

it("stencil_bridges names a width brought to the limit and refuses a word for it", async () => {
  const make = (params: Record<string, unknown>) => runMcpAction("stencil_bridges", { ids: ["a"], ...params }, {
    ...scene, ...stencil, ...stencilTool, readStencilBridgeToolSettings: () => ({}), writeStencilBridgeToolSettings: () => undefined, buildStencilBridgeGroup: async () => ({ ok: true, bridges: [], plan: { parts: 1, unheld: 0, minY: 0, maxY: 2 }, group: { id: "g" }, replaced: 0 }),
  });
  expect((await make({ width: 999 })).note).toMatch(/^Not every number could be used as given: width 999 became [\d.]+\.$/);
  expect(await make({})).not.toHaveProperty("note");
  await expect(make({ count: "few" })).rejects.toThrow("count must be a finite number");
});

it("make_lid names the measures brought to the limit", async () => {
  const make = (params: Record<string, unknown>) => runMcpAction("make_lid", { ids: ["a"], ...params }, {
    ...scene, ...lid, mcpCheckLidWords, historyRef: { current: [] }, historyIndexRef: { current: 0 }, changeLid: async () => ({ ok: true, id: "a", type: "plug", handle: "none" }),
  });
  expect((await make({ thickness: 500, gap: "0.2" })).note).toMatch(/^Not every number could be used as given: thickness 500 became [\d.]+\.$/);
  expect(await make({ thickness: 2 })).not.toHaveProperty("note");
});

it("make_mold refuses a word or number it does not know instead of taking its default", () => {
  for (const [key, value] of [["direction", "up"], ["dieMode", "press"], ["castMaterial", "gold"], ["pour", 1], ["boxShape", "round"], ["wall", "thick"], ["gap", Number.NaN]] as const) {
    expect(() => validateMoldMcpParams({ [key]: value }), key).toThrow(key);
  }
  expect(() => validateMoldMcpParams({ ...normalizeMoldOptions({}, MOLD_DEFAULTS), wall: "4", direction: null })).not.toThrow();
});
