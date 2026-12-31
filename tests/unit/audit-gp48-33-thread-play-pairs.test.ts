import { afterEach, describe, expect, it } from "vitest";
import { getShapeProperties } from "@/components/workplane/ShapeInspector";
import { setLanguage } from "@/lib/i18n";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import {
  DEFAULT_THREAD_CLEARANCE,
  THREAD_SIZES,
  threadPairPlayWarning,
  threadShapePlayWarning,
  threadSizeById,
} from "@/lib/threadGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE, type WorkplaneWorkspaceSettings } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const MM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 2 };
const threadAsset = toolbarShapeAssets.find((asset) => asset.kind === "thread")!;
const vaseAsset = toolbarShapeAssets.find((asset) => asset.kind === "vase")!;

function makeThread(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return { ...makeShapeFromAsset(threadAsset), ...overrides };
}

function makeVase(vaseOverrides: Record<string, unknown>): WorkplaneShape {
  const base = makeShapeFromAsset(vaseAsset);
  return { ...base, vase: { ...base.vase, ...vaseOverrides } } as WorkplaneShape;
}

describe("Audit gp48-33: thread play pair warnings, small-diameter depth, and vase false alarms", () => {
  afterEach(() => {
    setLanguage("en");
  });

  it("warns when a mating screw's boltClearance and nut's clearance together use up the thread depth", () => {
    const m3 = threadSizeById("M3")!;
    const base = { threadDiameter: m3.diameter, threadPitch: m3.pitch, threadProfile: m3.profile };
    const screw = makeThread({ id: "s1", threadRole: "screw", ...base, threadBoltClearance: 0.25 });
    const nut = makeThread({ id: "n1", threadRole: "nut", ...base, threadClearance: 0.3 });

    // Individually both stay below 85% of M3 depth (0.2706 mm): 0.125 mm and 0.15 mm.
    expect(threadShapePlayWarning(screw, MM_WS)).toBeUndefined();
    expect(threadShapePlayWarning(nut, MM_WS)).toBeUndefined();

    // Together their radial plays add up (0.125 + 0.15 = 0.275 mm > 0.2706 mm -> 0 mm overlap).
    expect(threadPairPlayWarning([screw, nut], MM_WS)).toContain("0 mm");
    expect(threadShapePlayWarning(nut, MM_WS, [screw, nut])).toContain("0 mm");
    expect(threadShapePlayWarning(screw, MM_WS, [screw, nut])).toContain("0 mm");

    // Default screw (boltClearance 0) + M3 nut (clearance 0.4) stays quiet (no false alarm).
    const defaultScrew = makeThread({ id: "s2", threadRole: "screw", ...base, threadBoltClearance: 0 });
    const defaultNut = makeThread({ id: "n2", threadRole: "nut", ...base, threadClearance: DEFAULT_THREAD_CLEARANCE });
    expect(threadPairPlayWarning([defaultScrew, defaultNut], MM_WS)).toBeUndefined();
    expect(threadShapePlayWarning(defaultNut, MM_WS, [defaultScrew, defaultNut])).toBeUndefined();

    // Non-mating size (M6 screw + M3 nut) does not add play across mismatched threads.
    const m6 = threadSizeById("M6")!;
    const m6Screw = makeThread({ id: "s3", threadRole: "screw", threadDiameter: m6.diameter, threadPitch: m6.pitch, threadProfile: m6.profile, threadBoltClearance: 0.5 });
    expect(threadPairPlayWarning([m6Screw, nut], MM_WS)).toBeUndefined();
    expect(threadShapePlayWarning(nut, MM_WS, [m6Screw, nut])).toBeUndefined();
  });

  it("warns on a hollow screw-lid vase and does not emit a false warning on solid, lamp, or frog/tube vases", () => {
    const hollowWarn = makeVase({ body: "hohl", lidMode: "schraube", threadPitch: 2, lidClearance: 0.6 });
    const hollowProp = getShapeProperties(hollowWarn, () => {}, MM_WS).find((p) => p.id === "vaseParts.lidClearance");
    expect(hollowProp && "warning" in hollowProp ? hollowProp.warning : undefined).toContain("0 mm");

    for (const overrides of [
      { body: "voll", lidMode: "schraube", threadPitch: 2, lidClearance: 0.6 },
      { body: "hohl", lamp: "stehend", lidMode: "schraube", threadPitch: 2, lidClearance: 0.6 },
      { body: "hohl", insertMode: "stecker", lidMode: "schraube", threadPitch: 2, lidClearance: 0.6 },
      { body: "hohl", insertMode: "roehrchen", lidMode: "schraube", threadPitch: 2, lidClearance: 0.6 },
    ]) {
      const vase = makeVase(overrides);
      const prop = getShapeProperties(vase, () => {}, MM_WS).find((p) => p.id === "vaseParts.lidClearance");
      expect(prop && "warning" in prop ? prop.warning : undefined, JSON.stringify(overrides)).toBeUndefined();
    }
  });

  it("causes zero false alarms across all 108 THREAD_SIZES presets (only M2 nut at 0.4 mm warns)", () => {
    const warned = THREAD_SIZES.filter((size) => Boolean(threadShapePlayWarning({
      threadRole: "nut",
      threadDiameter: size.diameter,
      threadPitch: size.pitch,
      threadProfile: size.profile ?? "v",
      threadDepth: size.depth,
      threadFlankAngle: size.flankAngle,
      threadTaper: size.taper,
      threadClearance: DEFAULT_THREAD_CLEARANCE,
    }, MM_WS))).map((s) => s.id);
    expect(warned).toEqual(["M2"]);
  });
});
