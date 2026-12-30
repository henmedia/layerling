import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { LidPanel } from "@/components/workplane/LidPanel";
import { getShapeProperties } from "@/components/workplane/ShapeInspector";
import { setLanguage } from "@/lib/i18n";
import { LID_DEFAULTS, type LidOptions } from "@/lib/lidTool";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import {
  DEFAULT_THREAD_CLEARANCE,
  formatThreadPlayWarning,
  threadPlayOverlap,
  threadProfileDepth,
  threadSettings,
  threadSettingsPlayOverlap,
  threadShapePlayWarning,
  threadSizeById,
} from "@/lib/threadGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE, type WorkplaneWorkspaceSettings } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const MM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 2 };
const INCH_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", accuracy: 2, inchFormat: "decimal" };

const threadAsset = toolbarShapeAssets.find((asset) => asset.kind === "thread")!;
const vaseAsset = toolbarShapeAssets.find((asset) => asset.kind === "vase")!;

function makeThread(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return { ...makeShapeFromAsset(threadAsset), ...overrides };
}

function makeVase(vaseOverrides: Record<string, unknown>): WorkplaneShape {
  const base = makeShapeFromAsset(vaseAsset);
  return { ...base, vase: { ...base.vase, ...vaseOverrides } } as WorkplaneShape;
}

describe("Audit gp48-31: thread play overlap hint", () => {
  afterEach(() => {
    setLanguage("en");
  });

  it("computes real profile depth for V, trapezoidal, round, Whitworth, custom, bottle and NPT threads", () => {
    const pitch = 1;
    expect(threadProfileDepth({ profile: "v", pitch, depth: 0.5 })).toBeCloseTo(0.541266, 5);
    expect(threadProfileDepth({ profile: "trapezoidal", pitch, depth: 0.5 })).toBeCloseTo(0.4815, 5);
    expect(threadProfileDepth({ profile: "round", pitch, depth: 0.5 })).toBeCloseTo(0.3, 5);
    expect(threadProfileDepth({ profile: "whitworth", pitch, depth: 0.5 })).toBeCloseTo(0.640327, 5);
    expect(threadProfileDepth({ profile: "custom", pitch, depth: 0.35 })).toBeCloseTo(0.35, 5);

    const pco = threadSizeById("PCO 1881")!;
    const pcoSettings = threadSettings({ threadRole: "nut", threadDiameter: pco.diameter, threadPitch: pco.pitch, threadProfile: pco.profile, threadDepth: pco.depth, threadFlankAngle: pco.flankAngle, threadClearance: 0.4 });
    expect(threadProfileDepth(pcoSettings)).toBeCloseTo(1.6, 5);

    const npt = threadSizeById('1/4" NPT')!;
    const nptSettings = threadSettings({ threadRole: "nut", threadDiameter: npt.diameter, threadPitch: npt.pitch, threadProfile: npt.profile, threadDepth: npt.depth, threadFlankAngle: npt.flankAngle, threadTaper: npt.taper, threadClearance: 0.4 });
    expect(threadProfileDepth(nptSettings)).toBeCloseTo(npt.depth!, 5);

    // Same pitch (1.0 mm) and same play (0.6 mm -> 0.30 mm radial): only round profile is used up.
    expect(threadSettingsPlayOverlap(threadSettings({ threadRole: "nut", threadDiameter: 6, threadPitch: 1, threadProfile: "round", threadClearance: 0.6 })).low).toBe(true);
    expect(threadSettingsPlayOverlap(threadSettings({ threadRole: "nut", threadDiameter: 6, threadPitch: 1, threadProfile: "trapezoidal", threadClearance: 0.6 })).low).toBe(false);
    expect(threadSettingsPlayOverlap(threadSettings({ threadRole: "nut", threadDiameter: 6, threadPitch: 1, threadProfile: "v", threadClearance: 0.6 })).low).toBe(false);
    expect(threadSettingsPlayOverlap(threadSettings({ threadRole: "nut", threadDiameter: 6, threadPitch: 1, threadProfile: "whitworth", threadClearance: 0.6 })).low).toBe(false);

    // At 0.9 mm diametral play (0.45 mm radial), trapezoidal (depth 0.4815) triggers while V (0.5413) and Whitworth (0.6403) stay quiet.
    expect(threadSettingsPlayOverlap(threadSettings({ threadRole: "nut", threadDiameter: 6, threadPitch: 1, threadProfile: "trapezoidal", threadClearance: 0.9 })).low).toBe(true);
    expect(threadSettingsPlayOverlap(threadSettings({ threadRole: "nut", threadDiameter: 6, threadPitch: 1, threadProfile: "v", threadClearance: 0.9 })).low).toBe(false);
    expect(threadSettingsPlayOverlap(threadSettings({ threadRole: "nut", threadDiameter: 6, threadPitch: 1, threadProfile: "whitworth", threadClearance: 0.9 })).low).toBe(false);
  });

  it("warns on M2 with preset 0.4 mm play, formats effective overlap in chosen unit, and never alters values", () => {
    setLanguage("en");
    const m2 = threadSizeById("M2")!;
    const m2Fields = { threadDiameter: m2.diameter, threadPitch: m2.pitch, threadProfile: m2.profile };
    const m2Nut = makeThread({ threadRole: "nut", ...m2Fields, threadClearance: DEFAULT_THREAD_CLEARANCE });
    const m2Bore = makeThread({ threadRole: "bore", ...m2Fields, threadClearance: DEFAULT_THREAD_CLEARANCE });
    const m2ScrewQuiet = makeThread({ threadRole: "screw", ...m2Fields, threadBoltClearance: 0 });
    const m2ScrewWarn = makeThread({ threadRole: "screw", ...m2Fields, threadBoltClearance: 0.4 });
    const m2RodZero = makeThread({ threadRole: "rod", ...m2Fields, threadBoltClearance: 0.5 });

    // M2 nut and bore with preset 0.4 mm: depth ~0.2165 mm, radial play 0.20 mm -> overlap ~0.0165 mm -> "0.02 mm".
    const nutPropsMm = getShapeProperties(m2Nut, () => {}, MM_WS);
    const nutClearance = nutPropsMm.find((prop) => prop.id === "clearance");
    expect(nutClearance?.type).toBeUndefined();
    expect(nutClearance && "value" in nutClearance ? nutClearance.value : null).toBe(0.4);
    expect(nutClearance && "warning" in nutClearance ? nutClearance.warning : undefined).toContain("0.02 mm");

    const borePropsIn = getShapeProperties(m2Bore, () => {}, INCH_WS);
    const boreClearance = borePropsIn.find((prop) => prop.id === "clearance");
    expect(boreClearance && "warning" in boreClearance ? boreClearance.warning : undefined).toContain("0.001 in");
    expect(boreClearance && "warning" in boreClearance ? boreClearance.warning : undefined).not.toContain("mm");

    // Screw with 0 bolt play stays quiet; 0.4 mm warns with 0.02 mm; rod with 0.5 mm warns with 0 mm.
    const screwQuietProp = getShapeProperties(m2ScrewQuiet, () => {}, MM_WS).find((prop) => prop.id === "boltClearance");
    expect(screwQuietProp && "warning" in screwQuietProp ? screwQuietProp.warning : undefined).toBeUndefined();

    const screwWarnProp = getShapeProperties(m2ScrewWarn, () => {}, MM_WS).find((prop) => prop.id === "boltClearance");
    expect(screwWarnProp && "warning" in screwWarnProp ? screwWarnProp.warning : undefined).toContain("0.02 mm");
    expect(screwWarnProp && "value" in screwWarnProp ? screwWarnProp.value : null).toBe(0.4);

    const rodZeroProp = getShapeProperties(m2RodZero, () => {}, MM_WS).find((prop) => prop.id === "boltClearance");
    expect(rodZeroProp && "warning" in rodZeroProp ? rodZeroProp.warning : undefined).toContain("0 mm");
    expect(rodZeroProp && "value" in rodZeroProp ? rodZeroProp.value : null).toBe(0.5);

    // M3 nut at preset 0.4 mm (depth 0.2706 mm, overlap 0.0706 mm = 26%) stays quiet.
    const m3 = threadSizeById("M3")!;
    const m3Nut = makeThread({ threadRole: "nut", threadDiameter: m3.diameter, threadPitch: m3.pitch, threadProfile: m3.profile, threadClearance: DEFAULT_THREAD_CLEARANCE });
    expect(threadShapePlayWarning(m3Nut, MM_WS)).toBeUndefined();

    // German localization uses decimal comma and German message text.
    setLanguage("de");
    const deWarning = threadShapePlayWarning(m2Nut, MM_WS);
    expect(deWarning).toContain("0,02 mm");
    expect(deWarning).toContain("Gewindetiefe");
  });

  it("shows the warning on bottle/custom threads, vase screw lids, and LidPanel screw/screwIn/bottle lids", () => {
    setLanguage("en");

    // Shallow custom bottle-style thread in ShapeInspector.
    const shallowBottle = makeThread({ threadRole: "nut", threadDiameter: 28, threadPitch: 2.5, threadProfile: "custom", threadDepth: 0.45, threadClearance: 0.9 });
    const bottleClearance = getShapeProperties(shallowBottle, () => {}, MM_WS).find((prop) => prop.id === "clearance");
    expect(bottleClearance && "warning" in bottleClearance ? bottleClearance.warning : undefined).toContain("0 mm");

    // Vase screw lid in ShapeInspector (hollow vase, pitch 2.0 -> depth 0.6 mm; lidClearance 0.6 -> 0 mm overlap).
    const vaseWarn = makeVase({ body: "hohl", lidMode: "schraube", threadPitch: 2, lidClearance: 0.6 });
    const vasePropWarn = getShapeProperties(vaseWarn, () => {}, MM_WS).find((prop) => prop.id === "vaseParts.lidClearance");
    expect(vasePropWarn && "warning" in vasePropWarn ? vasePropWarn.warning : undefined).toContain("0 mm");

    const vaseQuiet = makeVase({ body: "hohl", lidMode: "schraube", threadPitch: 3, lidClearance: 0.35 });
    const vasePropQuiet = getShapeProperties(vaseQuiet, () => {}, MM_WS).find((prop) => prop.id === "vaseParts.lidClearance");
    expect(vasePropQuiet && "warning" in vasePropQuiet ? vasePropQuiet.warning : undefined).toBeUndefined();

    const vaseSnap = makeVase({ lidMode: "schnapp", lidClearance: 0.8 });
    const vasePropSnap = getShapeProperties(vaseSnap, () => {}, MM_WS).find((prop) => prop.id === "vaseParts.lidClearance");
    expect(vasePropSnap && "warning" in vasePropSnap ? vasePropSnap.warning : undefined).toBeUndefined();

    // LidPanel: own screw lid (pitch 2.0 -> depth 0.6 mm; gap 0.55 -> overlap 0.05 mm), screwIn, PCO 1881 standard bottle cap, and quiet plug lid.
    const noop = () => {};
    const renderLid = (overrides: Partial<LidOptions>, workspace: WorkplaneWorkspaceSettings = MM_WS) =>
      renderToStaticMarkup(createElement(LidPanel, {
        targetName: "Jar",
        settings: { ...LID_DEFAULTS, ...overrides },
        workspace,
        busy: false,
        onChange: noop,
        onApply: noop,
        onCancel: noop,
      }));

    const screwWarnHtml = renderLid({ type: "screw", threadStandard: "own", threadPitch: 2, gap: 0.55 });
    expect(screwWarnHtml).toContain('data-testid="lid-thread-play-warning"');
    expect(screwWarnHtml).toContain("0.05 mm");

    const screwInWarnHtml = renderLid({ type: "screwIn", threadPitch: 2, gap: 0.6 }, INCH_WS);
    expect(screwInWarnHtml).toContain('data-testid="lid-thread-play-warning"');
    expect(screwInWarnHtml).toContain("0 in");

    const bottleCapWarnHtml = renderLid({ type: "screw", threadStandard: "pco1881", gap: 1 });
    expect(bottleCapWarnHtml).toContain('data-testid="lid-thread-play-warning"');
    expect(bottleCapWarnHtml).toContain("0.16 mm");

    const screwQuietHtml = renderLid({ type: "screw", threadStandard: "own", threadPitch: 3, gap: 0.2 });
    expect(screwQuietHtml).not.toContain('data-testid="lid-thread-play-warning"');

    const plugQuietHtml = renderLid({ type: "plug", gap: 1 });
    expect(plugQuietHtml).not.toContain('data-testid="lid-thread-play-warning"');
  });

  it("wires the same warning note into MCP create_shape and update_object answers", () => {
    const editorSource = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const matches = editorSource.match(/threadShapePlayWarning\(/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
    expect(editorSource).toContain("...(threadPlayWarning ? { warning: threadPlayWarning } : {})");

    // Sanity check boundary at radialPlay === 0 and overlap clamping.
    expect(threadPlayOverlap(0.5, 0)).toEqual({ depth: 0.5, radialPlay: 0, overlap: 0.5, low: false });
    expect(threadPlayOverlap(0.5, 0.7)).toEqual({ depth: 0.5, radialPlay: 0.7, overlap: 0, low: true });
    expect(formatThreadPlayWarning(0.5, 0.7, MM_WS)).toContain("0 mm");
  });
});
