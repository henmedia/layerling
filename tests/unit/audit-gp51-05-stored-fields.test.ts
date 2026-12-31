import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { compactProjectShapeState, hydrateProjectShapeState } from "@/lib/projectShapePersistence";
import { decodeClipboardPayload, encodeClipboardPayload } from "@/lib/clipboardPayload";
import { shapeGeometrySignature, tapeShapeTopologyText } from "@/components/workplane/viewportShapeObjects";
import { editorHistoryEntry, projectShapesFingerprint } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { HOUSE_ROOF_KEYS } from "@/lib/houseRoofLimits";
import { exportLylProject, forgetProjectPackingCaches, importLylProject, LYL_NODE_POOL_FORMAT_VERSION } from "@/lib/lylProject";
import { PANEL_SCALE_KEYS } from "@/lib/panelScaleLimits";
import { clipboardShape, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { ShapeCustomization, ShapeKind, WorkplaneShape } from "@/types/layerling";

/*
 * Every setting that came after 1.220.0, and every one of the panel scale and the house roof, goes the whole way: "Save as
 * default" and a new body from it, the design's file with and without the shared list of a long history, the browser's own
 * store, the clipboard. The other settings of a row are there because the one asked about needs them.
 */
type Row = { kind: ShapeKind; key: keyof ShapeCustomization; custom: ShapeCustomization };

const row = (kind: ShapeKind, key: keyof ShapeCustomization, value: unknown, needs: ShapeCustomization = {}): Row => ({ kind, key, custom: { ...needs, [key]: value } as ShapeCustomization });

const PANEL: Partial<Record<(typeof PANEL_SCALE_KEYS)[number], unknown>> = {
  panelScaleType: "linear", panelScaleDiameter: 31, panelScaleAngle: 200, panelScaleRotation: -45, panelScaleLength: 77, panelScaleFrom: -5, panelScaleTo: 25, panelScaleSteps: 6, panelScaleMinor: 2,
  panelScaleTickLength: 3.5, panelScaleTickWidth: 0.7, panelScaleTextSize: 5.5, panelScaleNumbers: "none", panelScaleArc: true, panelScaleLabels: "AUX, CD,, \"Ü\" <b>Radio</b> & 日本",
};
const ROOF: Partial<Record<(typeof HOUSE_ROOF_KEYS)[number], unknown>> = {
  houseRoofType: "mansard", houseRoofPitch: 33, houseRoofLowerPitch: 66, houseRoofBreak: 31, houseRoofHip: 52, houseRoofOverhang: 6, houseRoofEdge: 2.5,
};
const channel: ShapeCustomization = { bentTubeProfile: "uChannel", bentTubeInnerProfile: "none", bentTubeSize: 24, bentTubeProfileWidth: 30, bentTubeWall: 2, channelDovetail: "both" };

const ROWS: Row[] = [
  ...PANEL_SCALE_KEYS.map((key) => row("panelScale", key, PANEL[key], key === "panelScaleLength" ? { panelScaleType: "linear" } : {})),
  ...HOUSE_ROOF_KEYS.map((key) => row("houseRoof", key, ROOF[key], key === "houseRoofType" ? {} : { houseRoofType: key === "houseRoofHip" ? "halfHip" : "gambrel" })),
  ...(["gear", "hirth", "pulley", "turningKnob"] as const).flatMap((kind) => {
    const bore: ShapeCustomization = kind === "turningKnob" ? { centerHoleSize: 10, turningKnobCenter: "shaft" } : { centerHoleSize: 10 };
    return [row(kind, "boreForm", "keyway", bore), row(kind, "boreKeyWidth", 4.4, { ...bore, boreForm: "keyway" }), row(kind, "boreFlat", 1.7, { ...bore, boreForm: "keyway" })];
  }),
  ...(["htd3", "htd5", "htd8", "t5", "at5"] as const).map((groove) => row("pulley", "pulleyGroove", groove, { teeth: 30 })),
  ...(["start", "end", "both"] as const).map((mode) => row("bentTube", "channelDovetail", mode, channel)),
  row("bentTube", "channelDovetailGap", 0.22, channel),
  row("shelfConnector", "shelfConnectorCountersinkInside", true, { shelfConnectorBaseScrews: true }),
];

const make = ({ kind, custom }: Row): WorkplaneShape => makeShapeFromAsset(shapeDefaultsAsset(kind)!, { x: 0, z: 0 }, custom);
const valueOf = (shape: WorkplaneShape | undefined, key: string) => (shape as unknown as Record<string, unknown> | undefined)?.[key];
const name = ({ kind, key, custom }: Row) => `${kind} ${key} ${String(custom[key])}`;

const design = (shapes: WorkplaneShape[], history = [editorHistoryEntry(shapes, [])]) => ({
  projectId: "p", projectName: "Stored", createdAt: 1, modifiedAt: 2, shapes, history, historyIndex: history.length - 1, assets: [],
  workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
});

describe("settings after 1.220.0, panel scales and house roofs are kept", () => {
  it("has a value of its own for every key", () => {
    for (const entry of ROWS) {
      expect(entry.custom[entry.key], name(entry)).toBeDefined();
      expect(valueOf(make(entry), entry.key as string), name(entry)).toEqual(entry.custom[entry.key]);
    }
    expect(ROWS.length).toBeGreaterThan(40);
  });

  it("as a default for new bodies", () => {
    for (const entry of ROWS) {
      const saved = JSON.parse(JSON.stringify(shapeDefaultsFromShape(make(entry))));
      const settings = normalizeWorkspaceSettings({ shapeCustomizations: { [entry.kind]: saved } });
      const fresh = makeShapeFromAsset(shapeDefaultsAsset(entry.kind)!, undefined, settings.shapeCustomizations[entry.kind]);
      expect(valueOf(fresh, entry.key as string), name(entry)).toEqual(entry.custom[entry.key]);
    }
  });

  it("in the design's file, the browser's store and the clipboard", { timeout: 60_000 }, async () => {
    const shapes = ROWS.map((entry, index) => ({ ...make(entry), id: `row-${index}` }));
    const plain = await importLylProject(await exportLylProject(design(shapes)));
    const stored = compactProjectShapeState(shapes, []);
    const kept = hydrateProjectShapeState(structuredClone(stored.shapes), [], stored.resources).shapes;
    const copied = decodeClipboardPayload(encodeClipboardPayload(JSON.stringify(shapes), 5))!.shapes.map((entry) => clipboardShape(entry)!);
    for (const back of [plain.shapes, kept, copied]) {
      ROWS.forEach((entry, index) => expect(valueOf(back[index], entry.key as string), name(entry)).toEqual(entry.custom[entry.key]));
    }
  });

  it("in a long history, in every step", { timeout: 120_000 }, async () => {
    forgetProjectPackingCaches();
    // Long names bring the history over the length from which its bodies share one list.
    const shapes = ROWS.map((entry, index) => ({ ...make(entry), id: `row-${index}`, name: `${index} ${"n".repeat(3000)}` }));
    const steps = Array.from({ length: 80 }, (_, step) => shapes.map((shape, index) => (index === step % shapes.length ? { ...shape, x: 300 + step } : shape)));
    const history = steps.map((scene, step) => editorHistoryEntry(scene, [], [], undefined, 1_700_000_000_000 + step));
    const bytes = await exportLylProject(design(steps[79], history));
    expect(JSON.parse(strFromU8(unzipSync(bytes)["project.json"])).formatVersion).toBe(LYL_NODE_POOL_FORMAT_VERSION);
    const back = await importLylProject(bytes);
    expect(back.history).toHaveLength(80);
    for (const scene of [back.shapes, back.history[0].shapes, back.history[41].shapes]) {
      ROWS.forEach((entry, index) => expect(valueOf(scene[index], entry.key as string), name(entry)).toEqual(entry.custom[entry.key]));
    }
  });

  it("and a change of one alone is a change: for undo and autosave, the view and the tape", () => {
    const unseen = ROWS.flatMap((entry) => {
      const shape = make(entry);
      const without = { ...shape, [entry.key]: undefined };
      return [
        projectShapesFingerprint([shape]) === projectShapesFingerprint([without]) ? `${name(entry)}: history` : "",
        workplaneShapesEqual(shape, without) ? `${name(entry)}: equal` : "",
        shapeGeometrySignature(shape) === shapeGeometrySignature(without) ? `${name(entry)}: view` : "",
        tapeShapeTopologyText(shape) === tapeShapeTopologyText(without) ? `${name(entry)}: tape` : "",
      ].filter(Boolean);
    });
    expect(unseen).toEqual([]);
  });

  it("and the AI bridge tells those that take effect", () => {
    const silent = ROWS.filter((entry) => {
      const told = JSON.stringify(mcpShapeSummary(make(entry)));
      return !told.includes(`"${entry.key}":${JSON.stringify(entry.custom[entry.key])}`);
    }).map(name);
    expect(silent).toEqual([]);
  });
});
