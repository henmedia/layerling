import { expect, it } from "vitest";
import { normalizeCookieCutterOptions } from "@/lib/cookieCutter";
import { normalizeFlexiOptions } from "@/lib/flexiJoints";
import * as lid from "@/lib/lidTool";
import * as parts from "@/lib/mcpActiveParts";
import { mcpCheckLidWords } from "@/lib/mcpLidWords";
import * as mold from "@/lib/moldTool";
import { runMcpAction } from "./helpers/mcpActionHarness";

// A number of a part that is switched off changes nothing, so the answer does not say what it was brought to.
const body = { id: "a", kind: "box" };
const scene = { currentShapes: () => [body], mcpObjectIds: (ids: unknown) => [ids].flat(), mcpShapeSummary: (shape: unknown) => shape };
const limited = /^Not every number could be used as given: /;

it("cookie_cutter names the bridges and the imprint only with inner walls", async () => {
  const cutter = (params: Record<string, unknown>) => runMcpAction("cookie_cutter", { ids: ["a"], ...params }, { ...scene, normalizeCookieCutterOptions, makeCookieCutter: async () => ({ ok: true, id: "a" }) });
  expect((await cutter({ bridge: 999 })).note).toMatch(limited);
  expect(await cutter({ inner: false, bridge: 999, bridgeCount: 999, bridgeHeight: 999, imprint: 999 })).not.toHaveProperty("note");
  expect(await cutter({ plate: 2, bridge: 999, bridgeHeight: 999 })).not.toHaveProperty("note");
});

it("make_lid names only the measures of the parts the lid has", async () => {
  const make = (params: Record<string, unknown>, result: object = {}) => runMcpAction("make_lid", { ids: ["a"], ...params }, {
    ...scene, ...lid, mcpCheckLidWords, projectInfoRef: { current: { projectId: "one" } }, historyRef: { current: [] }, historyIndexRef: { current: 0 }, changeLid: async () => ({ ok: true, id: "a", type: params.type ?? "plug", handle: "none", ...result }),
  });
  for (const params of [
    { magnetDiameter: 999 }, { hingePin: 999 }, { clickBumpHeight: 999 }, { slideStopHeight: 999 }, { threadPitch: 999 }, { bayonetDepth: 999 }, { slideFrame: 999 },
    { flipTopOpening: 9999 }, { topEdgeSize: 999 }, { gripWidth: 999 }, { latchWidth: 999 }, { latches: 1, latchStyle: "bolt", latchWidth: 999 }, { gasketWidth: 999 }, { labelSize: 9999 }, { type: "flat", depth: 999 }, { type: "slide", wall: 999 },
    { hinge: true, hingeDotReach: 999 }, { hinge: true, hingeStyle: "pivot", hingeKnuckles: 999 },
  ]) expect(await make(params), JSON.stringify(params)).not.toHaveProperty("note");
  for (const params of [
    { magnets: true, magnetDiameter: 999 }, { hinge: true, hingePin: 999 }, { clickBumps: true, clickBumpHeight: 999 }, { type: "screw", threadPitch: 999 }, { type: "bayonet", bayonetDepth: 999 }, { type: "slide", slideFrame: 999 },
    { type: "screw", flipTop: true, flipTopOpening: 9999 }, { type: "screw", topEdge: "round", topEdgeSize: 999 }, { type: "screw", gripNotches: 9, gripWidth: 999 }, { latches: 1, latchWidth: 999 }, { latches: 1, latchStyle: "bolt", boltTravel: 999 },
    { gasket: true, gasketWidth: 999 }, { labelSide: "outside", labelSize: 9999 }, { depth: 9999 },
  ]) expect((await make(params)).note, JSON.stringify(params)).toMatch(limited);
  const neck = parts.mcpLidUsed(lid.normalizeLidOptions({ type: "screw", threadStandard: "pco1881", threadPitch: 999 }), false);
  expect(neck).not.toHaveProperty("threadPitch");
  expect((await make({ type: "slide", clickBumps: true, slideStops: true, slideStopHeight: 999 }, { slide: { stopBumps: 2 } })).note).toMatch(/slideStopHeight 999 became/);
});

it("make_mold names only the measures of the mold it makes", async () => {
  const make = (params: Record<string, unknown>) => runMcpAction("make_mold", { ids: ["a"], ...params }, { ...scene, ...mold, makeMold: async () => ({ ok: true, ids: ["a"], kind: params.kind ?? "twoPart", notes: [], analysis: null, figures: null }) });
  for (const params of [
    { gap: 999 }, { above: 999 }, { material: 99 }, { keys: false, keySize: 999 }, { sprue: false, sprueDiameter: 999 }, { vents: false, ventDiameter: 99 }, { boltDiameter: 99 }, { screwDiameter: 99 }, { openTilt: 999 }, { wickDiameter: 99 },
    { parting: 999, autoParting: true }, { kind: "box", keySize: 999 }, { kind: "core", drainDiameter: 999 }, { kind: "die", wall: 999 }, { kind: "die", dieMode: "cut", rounding: 99 }, { kind: "die", pins: false, pinDiameter: 99 },
    { kind: "slip", slipMake: "plaster", wall: 999 }, { pieces: "four", ears: true, boltDiameter: 99 },
  ]) expect(await make(params), JSON.stringify(params)).not.toHaveProperty("note");
  for (const params of [
    { wall: 999 }, { keySize: 999 }, { sprueDiameter: 999 }, { ears: true, boltDiameter: 99 }, { parting: 999 }, { direction: "free", openTilt: 999 }, { kind: "box", gap: 999 }, { kind: "core", drain: true, drainDiameter: 999 }, { kind: "die", material: 99 },
    { kind: "skin", screwDiameter: 99 }, { kind: "slip", wall: 999 }, { kind: "tray", floor: 99 },
  ]) expect((await make(params)).note, JSON.stringify(params)).toMatch(limited);
});

it("flexi_joints does not name the joint's size where the links fold", async () => {
  const flexi = (bend: string) => runMcpAction("flexi_joints", { ids: ["a"], bend, size: 999 }, { ...scene, normalizeFlexiOptions, makeFlexi: async () => ({ ok: true, id: "a", joints: 4, links: 5, swing: 30, axis: "x", bend }) });
  expect((await flexi("side")).note).toMatch(/given: size 999 became/);
  expect(await flexi("fold")).not.toHaveProperty("note");
});
