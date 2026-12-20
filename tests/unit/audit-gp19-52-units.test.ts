import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HolePatternPanel } from "@/components/workplane/HolePatternPanel";
import { SupportRibPanel } from "@/components/workplane/SupportRibPanel";
import { splitConnectorSummary } from "@/components/workplane/SplitPanel";
import { boltSplitStatus } from "@/lib/boltSplit";
import { withConnectorsNote } from "@/lib/editorBooleans";
import { edgeHistoryLabel } from "@/lib/edgeHistoryLabel";
import { flexiErrorMessage } from "@/lib/flexiJoints";
import { normalizeHolePattern } from "@/lib/holePattern";
import { setLanguage, t } from "@/lib/i18n";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import { DEFAULT_SUPPORT_RIB } from "@/lib/supportRib";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const MM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 1 };
const INCH_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", accuracy: 2, inchFormat: "fraction" };
const CM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:10 (centimeters)", accuracy: 2 };
const STUD_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Bricks", scale: "1:1 (studs)", accuracy: 2 };

describe("Audit gp19-52: lengths in status and hint texts follow workspace units", () => {
  it("HolePatternPanel formats round wall, edgeCut, boltCircle, topLayerNote, and rack texts in workspace units", () => {
    setLanguage("en");
    const noop = () => {};
    const baseProps = {
      targetName: "Box",
      step: "ready" as const,
      holeCount: 8,
      tooMany: false,
      thickness: 10,
      busy: false,
      customChoices: [],
      customIsHole: true,
      onChange: noop,
      onRepick: noop,
      onApply: noop,
      onCancel: noop,
    };

    // 1. Round wall closed
    const roundSettings = normalizeHolePattern({ form: "round", size: 4, spacing: 12.7, margin: 3, arrangement: "grid" });
    const roundWall = { closed: true, diameter: 50.8, columns: 12, spacing: 12.7 };
    const roundMm = renderToStaticMarkup(createElement(HolePatternPanel, { ...baseProps, settings: roundSettings, workspace: MM_WS, wall: roundWall }));
    expect(roundMm).toContain("Ø 50.8 mm");
    expect(roundMm).toContain("12.7 mm apart");
    const roundIn = renderToStaticMarkup(createElement(HolePatternPanel, { ...baseProps, settings: roundSettings, workspace: INCH_WS, wall: roundWall }));
    expect(roundIn).toContain("Ø 2 in");
    expect(roundIn).toContain("½ in apart");
    expect(roundIn).not.toContain(" mm");

    // 2. Edge cut border + thin strip + topLayerNote
    const cutSettings = normalizeHolePattern({ form: "round", size: 4, spacing: 8, margin: 0, edgeBorder: 6.35, topLayer: true, topLayerThickness: 0.8 });
    const cutMm = renderToStaticMarkup(createElement(HolePatternPanel, {
      ...baseProps,
      settings: cutSettings,
      workspace: MM_WS,
      edgeCut: { thin: 2, wall: 4, border: 6.35 },
    }));
    expect(cutMm).toContain("6.3 mm wide");
    expect(cutMm).toContain("(4 mm)");
    expect(cutMm).toContain("top 0.8 mm");
    const cutInSettings = normalizeHolePattern({ form: "round", size: 4, spacing: 8, margin: 0, edgeBorder: 6.35, topLayer: true, topLayerThickness: 3.175 });
    const cutIn = renderToStaticMarkup(createElement(HolePatternPanel, {
      ...baseProps,
      settings: cutInSettings,
      workspace: INCH_WS,
      edgeCut: { thin: 2, wall: 6.35, border: 6.35 },
    }));
    expect(cutIn).toContain("¼ in wide");
    expect(cutIn).toContain("(¼ in)");
    expect(cutIn).toContain("top ⅛ in");
    expect(cutIn).not.toContain(" mm");

    // 3. Mounting bolt circle
    const mountSettings = normalizeHolePattern({ arrangement: "corners", size: 4, margin: 5 });
    const mountMm = renderToStaticMarkup(createElement(HolePatternPanel, {
      ...baseProps,
      settings: mountSettings,
      workspace: MM_WS,
      roundFace: true,
      boltCircle: 50.8,
    }));
    expect(mountMm).toContain("Ø 50.8 mm");
    const mountCm = renderToStaticMarkup(createElement(HolePatternPanel, {
      ...baseProps,
      settings: mountSettings,
      workspace: CM_WS,
      roundFace: true,
      boltCircle: 50,
    }));
    expect(mountCm).toContain("Ø 5 cm");
    expect(mountCm).not.toContain(" mm");

    // 4. Rack notes (placed + notStandard)
    const rackSettings = normalizeHolePattern({ arrangement: "corners", rack: true, rackUnits: 1 });
    const rackFit = { ok: true, width: 482.6, height: 50.8, spacing: 31.75, edge: 9.525, space: 2, units: 1, standardHeight: 43.65, angle: 0 };
    const rackMm = renderToStaticMarkup(createElement(HolePatternPanel, {
      ...baseProps,
      settings: rackSettings,
      workspace: MM_WS,
      rack: rackFit,
    }));
    expect(rackMm).toContain("10.3 × 6.8 mm");
    expect(rackMm).toContain("465.1 mm");
    expect(rackMm).toContain("482.6 × 43.65 mm");
    const rackIn = renderToStaticMarkup(createElement(HolePatternPanel, {
      ...baseProps,
      settings: rackSettings,
      workspace: INCH_WS,
      rack: rackFit,
    }));
    expect(rackIn).toContain("1¼ in apart");
    expect(rackIn).toContain("2 in high");
    expect(rackIn).not.toContain(" mm");
  });

  it("SupportRibPanel formats rib height and bridge spacing in workspace units", () => {
    setLanguage("en");
    const noop = () => {};
    const plan = { height: 25.4, bridges: [1, 2, 3] } as unknown as Parameters<typeof SupportRibPanel>[0]["plan"];
    const settings = { ...DEFAULT_SUPPORT_RIB, layerHeight: 0.2, bridgeSpacing: 6.4 };
    const htmlMm = renderToStaticMarkup(createElement(SupportRibPanel, {
      targetName: "Part",
      step: "ready",
      settings,
      workspace: MM_WS,
      face: null,
      plan,
      problem: null,
      busy: false,
      onChange: noop,
      onRepick: noop,
      onApply: noop,
      onCancel: noop,
    }));
    expect(htmlMm).toContain("25.4 mm high");
    expect(htmlMm).toContain("every 6.4 mm");

    const htmlIn = renderToStaticMarkup(createElement(SupportRibPanel, {
      targetName: "Part",
      step: "ready",
      settings,
      workspace: INCH_WS,
      face: null,
      plan,
      problem: null,
      busy: false,
      onChange: noop,
      onRepick: noop,
      onApply: noop,
      onCancel: noop,
    }));
    expect(htmlIn).toContain("1 in high");
    expect(htmlIn).toContain("every ¼ in");
    expect(htmlIn).not.toContain(" mm");

    const htmlStud = renderToStaticMarkup(createElement(SupportRibPanel, {
      targetName: "Part",
      step: "ready",
      settings: { ...settings, bridgeSpacing: 8 },
      workspace: STUD_WS,
      face: null,
      plan: { height: 16, bridges: [1, 2] } as unknown as Parameters<typeof SupportRibPanel>[0]["plan"],
      problem: null,
      busy: false,
      onChange: noop,
      onRepick: noop,
      onApply: noop,
      onCancel: noop,
    }));
    expect(htmlStud).toContain("2 stud high");
    expect(htmlStud).toContain("every 1 stud");
  });

  it("status.referenceImageCalibrated formats without duplicate unit", () => {
    setLanguage("en");
    expect(t("status.referenceImageCalibrated", { mm: formatLengthWithUnit(50, MM_WS) })).toBe("Reference image calibrated to 50 mm.");
    expect(t("status.referenceImageCalibrated", { mm: formatLengthWithUnit(25.4, INCH_WS) })).toBe("Reference image calibrated to 1 in.");
  });

  it("edgeHistoryLabel formats fillet, chamfer, concave, outward, variable, shell, offset, and surfaceTexture in workspace units", () => {
    setLanguage("en");
    // mm workspace reads identically to before
    expect(edgeHistoryLabel({ kind: "fillet", amount: 2, edgeCount: 4 }, MM_WS)).toBe("Fillet (2 mm, 4 edges)");
    expect(edgeHistoryLabel({ kind: "fillet", amount: 2, endAmount: 5, edgeCount: 1 }, MM_WS)).toBe("Fillet (2–5 mm, 1 edge)");
    expect(edgeHistoryLabel({ kind: "chamfer", amount: 1.5, outward: true, edgeCount: 1 }, MM_WS)).toBe("Chamfer (-1.5 mm, 1 edge)");
    expect(edgeHistoryLabel({ kind: "shell", amount: 2.5, edgeCount: 0 }, MM_WS)).toBe("Hollowing (2.5 mm walls)");
    expect(edgeHistoryLabel({ kind: "offset", amount: 1.25, edgeCount: 0 }, MM_WS)).toBe("Offset (1.25 mm)");
    expect(edgeHistoryLabel({ kind: "surfaceTexture", amount: 0.8, edgeCount: 0 }, MM_WS)).toBe("Surface texture (0.8 mm deep)");

    // inch workspace converts and uses "in"
    expect(edgeHistoryLabel({ kind: "fillet", amount: 6.35, edgeCount: 4 }, INCH_WS)).toBe("Fillet (¼ in, 4 edges)");
    expect(edgeHistoryLabel({ kind: "fillet", amount: 6.35, endAmount: 12.7, edgeCount: 1 }, INCH_WS)).toBe("Fillet (¼–½ in, 1 edge)");
    expect(edgeHistoryLabel({ kind: "chamfer", amount: 3.175, outward: true, edgeCount: 1 }, INCH_WS)).toBe("Chamfer (-⅛ in, 1 edge)");
    expect(edgeHistoryLabel({ kind: "fillet", amount: 6.35, concave: true, edgeCount: 2 }, INCH_WS)).toBe("Concave fillet (¼ in, 2 edges)");
    expect(edgeHistoryLabel({ kind: "shell", amount: 3.175, edgeCount: 0 }, INCH_WS)).toBe("Hollowing (⅛ in walls)");
    expect(edgeHistoryLabel({ kind: "offset", amount: 6.35, edgeCount: 0 }, INCH_WS)).toBe("Offset (¼ in)");
    expect(edgeHistoryLabel({ kind: "surfaceTexture", amount: 3.175, edgeCount: 0 }, INCH_WS)).toBe("Surface texture (⅛ in deep)");
    expect(edgeHistoryLabel({ kind: "chamfillet", amount: 10, edgeCount: 3 }, CM_WS)).toBe("Chamfillet (1 cm, 3 edges)");
  });

  it("boltSplitStatus and core status toasts format lengths in workspace units without duplicate units", () => {
    setLanguage("en");
    const splitResult = { pins: 3, pinDiameter: 3.175, pinLength: 12.7, placed: { head: true }, filament: [] };
    expect(boltSplitStatus("Bolt", splitResult, true, MM_WS)).toContain("Ø 3.17 × 12.7 mm");
    expect(boltSplitStatus("Bolt", splitResult, true, INCH_WS)).toContain("Ø ⅛ × ½ in");
    expect(boltSplitStatus("Bolt", splitResult, true, INCH_WS)).not.toContain(" mm");

    const filResult = { pins: 0, pinDiameter: 0, pinLength: 0, placed: { head: true }, filament: [25.4, 50.8] };
    expect(boltSplitStatus("Bolt", filResult, true, INCH_WS)).toContain("1 in, 2 in");
    expect(boltSplitStatus("Bolt", filResult, true, MM_WS)).toContain("25.4 mm, 50.8 mm");

    expect(t("status.cableMade", { length: formatLengthWithUnit(25.4, INCH_WS), name: "Box" })).toBe("Cable channel made: 1 in through Box.");
    expect(t("status.shelled", { size: formatLengthWithUnit(3.175, INCH_WS) })).toBe("Hollowed with ⅛ in walls");
    expect(t("status.offsetGrown", { size: formatLengthWithUnit(6.35, INCH_WS) })).toBe("Grown by ¼ in");
    expect(t("status.faceToolCreated", { depth: formatLengthWithUnit(12.7, INCH_WS) })).toBe("Face pushed out by ½ in");
    expect(t("status.snappedOne", { grid: formatLengthWithUnit(25.4, INCH_WS) })).toBe("Snapped 1 shape to the 1 in grid");
    expect(t("status.cutOutDoneClearance", { part: "A", host: "B", size: formatLengthWithUnit(3.175, INCH_WS) })).toBe("Cut A out of B with ⅛ in clearance");
    expect(t("status.gearPairKept", { name: "Gear", module: "2", distance: formatLengthWithUnit(50.8, INCH_WS) })).toContain("centre distance of 2 in.");
    expect(t("status.surfaceCracks", { count: 4, length: formatLengthWithUnit(50.8, INCH_WS) })).toBe("4 crack lines, 2 in together.");
  });

  it("splitConnectorSummary, withConnectorsNote, and flexiErrorMessage format lengths in workspace units", () => {
    setLanguage("en");
    const preview = {
      state: "done" as const,
      tally: { faces: 1, placed: 1, tooSmall: 0, tooThin: 0, lipDepth: 3.175 },
      holes: [],
      dovetail: { dovetailWidth: 12.7, dovetailDepth: 6.35, turned: false },
    };
    const mmDovetail = splitConnectorSummary(preview, "dovetail", false, { dovetailWidth: 20, dovetailDepth: 10 }, MM_WS);
    expect(mmDovetail.join(" ")).toContain("12.7 mm wide, 6.3 mm deep");
    const inDovetail = splitConnectorSummary(preview, "dovetail", false, { dovetailWidth: 20, dovetailDepth: 10 }, INCH_WS);
    expect(inDovetail.join(" ")).toContain("½ in wide, ¼ in deep");
    expect(inDovetail.join(" ")).not.toContain(" mm");

    const mmLip = withConnectorsNote("Split.", "lip", { faces: 1, placed: 1, tooSmall: 0, tooThin: 0, lipDepth: 3.2 }, undefined, false, MM_WS);
    expect(mmLip).toContain("3.2 mm deep");
    const inLip = withConnectorsNote("Split.", "lip", { faces: 1, placed: 1, tooSmall: 0, tooThin: 0, lipDepth: 3.175 }, undefined, false, INCH_WS);
    expect(inLip).toContain("⅛ in deep");
    expect(inLip).not.toContain(" mm");

    const inFil = withConnectorsNote("Split.", "dowels", { faces: 1, placed: 2, tooSmall: 0, tooThin: 0 }, 25.4, false, INCH_WS);
    expect(inFil).toContain("1 in long");
    expect(inFil).toContain("1.75 mm filament");

    expect(flexiErrorMessage({ code: "tooThin", joint: 2, value: 6.35 }, MM_WS)).toContain("6.3 mm wide");
    expect(flexiErrorMessage({ code: "tooThin", joint: 2, value: 6.35 }, INCH_WS)).toContain("¼ in wide");
    expect(flexiErrorMessage({ code: "foldTooThin", joint: 1, value: 6.35, need: 12.7 }, INCH_WS)).toContain("¼ in wide");
    expect(flexiErrorMessage({ code: "foldTooThin", joint: 1, value: 6.35, need: 12.7 }, INCH_WS)).toContain("½ in");
    expect(flexiErrorMessage({ code: "tooClose", joint: 3, value: 12.7 }, CM_WS)).toContain("1.27 cm");
  });
});
