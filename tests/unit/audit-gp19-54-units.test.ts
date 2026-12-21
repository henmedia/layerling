import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LidPanel } from "@/components/workplane/LidPanel";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { MoldPanel } from "@/components/workplane/MoldPanel";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { ThreadInsertPanel } from "@/components/workplane/ThreadInsertPanel";
import { VasePrintReport } from "@/components/workplane/VasePrintReport";
import type { WorkplaneShape } from "@/types/layerling";
import { setLanguage, t } from "@/lib/i18n";
import { LID_DEFAULTS, lidErrorMessage } from "@/lib/lidTool";
import { magnetPocketMeasures, magnetPocketSummary, normalizeMagnetPocketSpec } from "@/lib/magnetPocket";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import { MOLD_DEFAULTS, moldNotes, moldWarningText } from "@/lib/moldTool";
import { vaseNote } from "@/lib/vaseNotes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const MM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 1 };
const INCH_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", accuracy: 2, inchFormat: "fraction" };
const CM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:10 (centimeters)", accuracy: 2 };

describe("Audit gp19-54: workspace length units in remaining status and hint texts", () => {
  it("magnetPocketSummary formats pocket and glue-well dimensions in workspace units", () => {
    setLanguage("en");
    const spec = normalizeMagnetPocketSpec({ diameter: 6, height: 2, gap: 0.175, well: true });
    const measures = magnetPocketMeasures(spec);
    const mmText = magnetPocketSummary(measures, MM_WS);
    expect(mmText).toContain("Ø 6.35 mm");
    expect(mmText).toContain("2.2 mm deep");
    expect(mmText).not.toContain("mm mm");

    const inText = magnetPocketSummary(measures, INCH_WS);
    expect(inText).toContain("Ø ¼ in");
    expect(inText).not.toContain(" mm");

    const cmText = magnetPocketSummary(measures, CM_WS);
    expect(cmText).toContain("cm");
    expect(cmText).not.toContain(" mm");
  });

  it("MagnetPocketPanel formats wall/depth status and summary in workspace units", () => {
    setLanguage("en");
    const noop = () => {};
    const spec = normalizeMagnetPocketSpec({ diameter: 6, height: 2, gap: 0.175, well: false });
    const baseProps = {
      targetName: "Box",
      spec,
      both: false,
      partner: { state: "none" as const },
      partnerResult: null,
      ready: true,
      result: {
        invalid: false,
        allowed: true,
        wall: 6.35,
        materialDepth: 12.7,
        requiredWall: 1.6,
        requiredDepth: 3.2,
        wallShort: false,
        depthShort: false,
        minimumOuterDiameter: 10,
      },
      busy: false,
      made: 0,
      coordinates: null,
      corner: "frontLeft" as const,
      allCorners: false,
      cornersProblem: null,
      centerAvailable: false,
      onSpec: noop,
      onBoth: noop,
      onCoordinates: noop,
      onCorner: noop,
      onAllCorners: noop,
      onCenter: noop,
      onRepick: noop,
      onApply: noop,
      onCancel: noop,
    };

    const htmlMm = renderToStaticMarkup(createElement(MagnetPocketPanel, { ...baseProps, workspace: MM_WS }));
    expect(htmlMm).toContain("6.35 mm of wall");
    expect(htmlMm).toContain("12.7 mm of depth");

    const htmlIn = renderToStaticMarkup(createElement(MagnetPocketPanel, { ...baseProps, workspace: INCH_WS }));
    expect(htmlIn).toContain("¼ in of wall");
    expect(htmlIn).toContain("½ in of depth");
    expect(htmlIn).toContain("Ø ¼ in");

    const shortResult = {
      ...baseProps.result,
      allowed: false,
      wall: 3.175,
      requiredWall: 6.35,
      materialDepth: 3.175,
      requiredDepth: 6.35,
      wallShort: true,
      depthShort: true,
      minimumOuterDiameter: 12.7,
    };
    const shortIn = renderToStaticMarkup(createElement(MagnetPocketPanel, { ...baseProps, result: shortResult, workspace: INCH_WS }));
    expect(shortIn).toContain("⅛ in of the ¼ in needed");
    expect(shortIn).toContain("⅛ in of the ¼ in the pocket needs");
  });

  it("ThreadInsertPanel formats summary, allowed, wallShort, and depthShort in workspace units", () => {
    setLanguage("en");
    const noop = () => {};
    const spec = { name: "M3", d3: 6.35, L: 12.7, W: 3.175 } as unknown as Parameters<typeof ThreadInsertPanel>[0]["spec"];
    const baseProps = {
      targetName: "Block",
      preset: "M3",
      customDiameter: "4",
      customLength: "5.7",
      spec,
      ready: true,
      result: {
        invalid: false,
        allowed: false,
        wall: 3.175,
        materialDepth: 6.35,
        requiredWall: 6.35,
        requiredDepth: 12.7,
        wallShort: true,
        depthShort: true,
        minimumOuterDiameter: 12.7,
      },
      busy: false,
      made: 0,
      coordinates: null,
      corner: "frontLeft" as const,
      allCorners: false,
      cornersProblem: null,
      centerAvailable: false,
      onPreset: noop,
      onCustomDiameter: noop,
      onCustomLength: noop,
      onCoordinates: noop,
      onCorner: noop,
      onAllCorners: noop,
      onCenter: noop,
      onRepick: noop,
      onApply: noop,
      onCancel: noop,
    };

    const htmlMm = renderToStaticMarkup(createElement(ThreadInsertPanel, { ...baseProps, workspace: MM_WS }));
    expect(htmlMm).toContain("Hole Ø 6.35 mm, 12.7 mm deep, wall of 3.17 mm round it");

    const htmlIn = renderToStaticMarkup(createElement(ThreadInsertPanel, { ...baseProps, workspace: INCH_WS }));
    expect(htmlIn).toContain("Hole Ø ¼ in, ½ in deep, wall of ⅛ in round it");
    expect(htmlIn).toContain("⅛ in of the ¼ in needed");
    expect(htmlIn).toContain("¼ in of the ½ in needed");
    expect(htmlIn).not.toContain(" mm");
  });

  it("bed.side.* and threadInsert.status.created* do not duplicate units", () => {
    setLanguage("en");
    expect(t("bed.side.left", { mm: formatLengthWithUnit(25.4, INCH_WS) })).toBe("1 in left");
    expect(t("bed.side.top", { mm: formatLengthWithUnit(10, MM_WS) })).toBe("10 mm too tall");
    expect(t("threadInsert.status.created", { size: "M3", diameter: formatLengthWithUnit(6.35, INCH_WS), depth: formatLengthWithUnit(12.7, INCH_WS) }))
      .toBe("Thread insert hole M3: Ø ¼ in, ½ in deep");
  });

  it("ShapeInspector formats pipeClamp, screwBoss, gratingPlatform, cagedLadder, entryStairs, and windowFrame hints in workspace units", () => {
    setLanguage("en");
    const noop = () => {};
    const makeShape = (kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
      id: `test-${kind}`,
      kind,
      name: kind,
      x: 0,
      y: 0,
      z: 0,
      width: 40,
      depth: 40,
      height: 40,
      size: 40,
      rotationX: 0,
      rotationY: 0,
      rotationZ: 0,
      color: "#3b82f6",
      mode: "solid",
      ...extra,
    } as WorkplaneShape);
    const renderInspector = (shape: WorkplaneShape, workspace: WorkplaneWorkspaceSettings) =>
      renderToStaticMarkup(createElement(ShapeInspector, {
        shape,
        snap: 1,
        snapOpen: false,
        workspace,
        onUpdate: noop,
        onSnapChange: noop,
        onSnapOpenChange: noop,
        onUnitsChange: noop,
        onObjectSnapChange: noop,
        onSnapHighlightChange: noop,
      }));

    // pipeClamp (pClip hardware length + slotsNoRoom + minWidth)
    const pClip = makeShape("pipeClamp", { pipeClampParts: "pClip", pipeClampSlots: true, pipeClampWall: 2 });
    const pClipIn = renderInspector(pClip, INCH_WS);
    expect(pClipIn).toContain("in for both tabs");
    expect(pClipIn).not.toContain("mm for both tabs");

    // screwBoss (insert options + wall)
    const boss = makeShape("screwBoss");
    const bossMm = renderInspector(boss, MM_WS);
    expect(bossMm).toContain("Wall round the hole:");
    expect(bossMm).toContain("mm.");
    const bossIn = renderInspector(boss, INCH_WS);
    expect(bossIn).toContain("Wall round the hole:");
    expect(bossIn).toContain("in.");
    expect(bossIn).not.toContain("mm.");

    // gratingPlatform
    const grating = makeShape("gratingPlatform");
    const gratingIn = renderInspector(grating, INCH_WS);
    expect(gratingIn).toContain("in gaps");
    expect(gratingIn).toContain("in apart");
    expect(gratingIn).not.toContain("mm gaps");

    // cagedLadder
    const ladder = makeShape("cagedLadder", { height: 120 });
    const ladderIn = renderInspector(ladder, INCH_WS);
    expect(ladderIn).toContain("in clear between the rails");
    expect(ladderIn).toContain("in deep from the wall");
    expect(ladderIn).not.toContain("mm clear");

    // entryStairs
    const stairs = makeShape("entryStairs");
    const stairsIn = renderInspector(stairs, INCH_WS);
    expect(stairsIn).toContain("in wide over all");
    expect(stairsIn).not.toContain("mm wide over all");

    // windowFrame
    const win = makeShape("windowFrame");
    const winMm = renderInspector(win, MM_WS);
    expect(winMm).toContain("mm clear.");
    const winIn = renderInspector(win, INCH_WS);
    expect(winIn).toContain("in clear.");
    expect(winIn).not.toContain("mm clear.");
  });

  it("ShapeInspector formats gear, pulley, brick, spring, thread, snapFit, latch, vesaPlate, and pictureFrame hints in workspace units", () => {
    setLanguage("en");
    const noop = () => {};
    const makeShape = (kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
      id: `test-${kind}`,
      kind,
      name: kind,
      x: 0,
      y: 0,
      z: 0,
      width: 40,
      depth: 40,
      height: 40,
      size: 40,
      rotationX: 0,
      rotationY: 0,
      rotationZ: 0,
      color: "#3b82f6",
      mode: "solid",
      ...extra,
    } as WorkplaneShape);
    const renderInspector = (shape: WorkplaneShape, workspace: WorkplaneWorkspaceSettings) =>
      renderToStaticMarkup(createElement(ShapeInspector, {
        shape,
        snap: 1,
        snapOpen: false,
        workspace,
        onUpdate: noop,
        onSnapChange: noop,
        onSnapOpenChange: noop,
        onUnitsChange: noop,
        onObjectSnapChange: noop,
        onSnapHighlightChange: noop,
      }));

    // gear (involute pitch circle)
    const gear = makeShape("gear", { gearProfile: "involute" });
    const gearIn = renderInspector(gear, INCH_WS);
    expect(gearIn).toContain("Pitch circle");
    expect(gearIn).toContain("in.");
    expect(gearIn).not.toContain("mm.");

    // pulley
    const pulley = makeShape("pulley");
    const pulleyIn = renderInspector(pulley, INCH_WS);
    expect(pulleyIn).toContain("in, pitch circle");
    expect(pulleyIn).not.toContain("mm, pitch circle");

    // brick
    const brick = makeShape("brick");
    const brickIn = renderInspector(brick, INCH_WS);
    expect(brickIn).toContain("in high with the studs");
    expect(brickIn).not.toContain("mm high with the studs");

    // thread (starts > 1 -> startsLeadHint)
    const thread = makeShape("thread", { threadStarts: 2 });
    const threadIn = renderInspector(thread, INCH_WS);
    expect(threadIn).toContain("in a turn");
    expect(threadIn).not.toContain("mm a turn");

    // latch
    const latch = makeShape("latch");
    const latchIn = renderInspector(latch, INCH_WS);
    expect(latchIn).toContain("Pin");
    expect(latchIn).not.toContain("mm. Pin");

    // vesaPlate
    const vesa = makeShape("vesaPlate", { width: 100, depth: 100, height: 6 });
    const vesaIn = renderInspector(vesa, INCH_WS);
    expect(vesaIn).toContain("in centre to centre");
    expect(vesaIn).not.toContain("mm centre to centre");

    // pictureFrame
    const frame = makeShape("pictureFrame", { width: 140, depth: 190, height: 15 });
    const frameIn = renderInspector(frame, INCH_WS);
    expect(frameIn).toContain("Rabbet depth:");
    expect(frameIn).not.toContain("× 150 mm");
  });

  it("moldWarningText, moldNotes, and MoldPanel format lengths in workspace units", () => {
    setLanguage("en");
    expect(moldWarningText("rimCut", 0, 1.25, MM_WS)).toContain("1.3 mm lower");
    expect(moldWarningText("rimCut", 0, 25.4, INCH_WS)).toContain("1 in lower");
    expect(moldWarningText("rimCut", 0, 25.4, INCH_WS)).not.toContain(" mm");

    const dieRes = { parts: [], volume: 0, warnings: [], keys: 0, vents: 0, sprues: 0, clearance: 0.07 };
    expect(moldNotes(dieRes, "die", MM_WS)).toEqual(["Clearance per side: 0.07 mm."]);
    expect(moldNotes({ ...dieRes, clearance: 6.35 }, "die", INCH_WS)).toEqual(["Clearance per side: ¼ in."]);

    const noop = () => {};
    const htmlIn = renderToStaticMarkup(createElement(MoldPanel, {
      targetName: "Cup",
      settings: { ...MOLD_DEFAULTS, kind: "die", dieMode: "form", material: 6.35 },
      workspace: INCH_WS,
      analysis: null,
      figures: null,
      analysing: false,
      busy: false,
      onChange: noop,
      onApply: noop,
      onCancel: noop,
    }));
    expect(htmlIn).toContain("Clearance per side: ¼ in");
    expect(htmlIn).not.toContain("mm, the material");
  });

  it("ShapeInspector formats skadis hints and prop.tClipSeatWallHint in workspace units", () => {
    setLanguage("en");
    const noop = () => {};
    const makeShape = (kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
      id: `test-${kind}`,
      kind,
      name: kind,
      x: 0,
      y: 0,
      z: 0,
      width: 80,
      depth: 40,
      height: 80,
      size: 80,
      rotationX: 0,
      rotationY: 0,
      rotationZ: 0,
      color: "#3b82f6",
      mode: "solid",
      ...extra,
    } as WorkplaneShape);
    const renderInspector = (shape: WorkplaneShape, workspace: WorkplaneWorkspaceSettings) =>
      renderToStaticMarkup(createElement(ShapeInspector, {
        shape,
        snap: 1,
        snapOpen: false,
        workspace,
        onUpdate: noop,
        onSnapChange: noop,
        onSnapOpenChange: noop,
        onUnitsChange: noop,
        onObjectSnapChange: noop,
        onSnapHighlightChange: noop,
      }));

    // skadis tClipSeat + prop.tClipSeatWallHint
    const seat = makeShape("skadis", { skadisPart: "tClipSeat", tubeBoreHole: true });
    const seatIn = renderInspector(seat, INCH_WS);
    expect(seatIn).toContain("the seat itself is");
    expect(seatIn).not.toContain("mm through the part");
    expect(seatIn).not.toContain("seat itself is 3.5 mm");

    // skadis bin with dividers + fillet/round hints
    const bin = makeShape("skadis", { skadisPart: "bin", skadisDividersX: 2, skadisDividersZ: 1 });
    const binIn = renderInspector(bin, INCH_WS);
    expect(binIn).toContain("Compartments:");
    expect(binIn).toContain("in");
    expect(binIn).not.toContain("mm with this room in the slot");
  });

  it("vaseNote and VasePrintReport format vaseCheck, vaseNote, and vase.printVaseMode lengths in workspace units", () => {
    setLanguage("en");
    // mm stays identical
    expect(vaseNote("Überhang bis 52° zwischen 77,5 und 91,5 mm Höhe.", MM_WS)).toContain("between 77.5 and 91.5 mm of height");
    expect(vaseNote("Die Löcher auf dem Lochkreis laufen in das Mittelloch – den Lochkreis mindestens 26 mm groß wählen.", MM_WS))
      .toBe("The holes around run into the middle hole – make the hole circle at least 26 mm.");
    expect(vaseNote("Aus der Datei: 120 mm hoch, 61,5 mm breit, 7 Punkte.", MM_WS)).toBe("From the file: 120 mm high, 61.5 mm wide, 7 points.");

    // inch workspace converts lengths and drops hardcoded mm
    const overhangIn = vaseNote("Überhang bis 52° zwischen 25,4 und 50,8 mm Höhe.", INCH_WS);
    expect(overhangIn).toContain("between 1 and 2 in of height");
    expect(overhangIn).not.toContain(" mm");

    const holeIn = vaseNote("Die Löcher auf dem Lochkreis laufen in das Mittelloch – den Lochkreis mindestens 25,4 mm groß wählen.", INCH_WS);
    expect(holeIn).toBe("The holes around run into the middle hole – make the hole circle at least 1 in.");

    const svgIn = vaseNote("Aus der Datei: 127 mm hoch, 50,8 mm breit, 7 Punkte.", INCH_WS);
    expect(svgIn).toBe("From the file: 5 in high, 2 in wide, 7 points.");

    const bulbIn = vaseNote("Die Birne (Ø 50,8 mm) passt nicht in den Schirm – an der engsten Stelle fehlen 6,35 mm.", INCH_WS);
    expect(bulbIn).toContain("Ø 2 in");
    expect(bulbIn).toContain("¼ in are missing");
    expect(bulbIn).not.toContain(" mm");
  });

  it("lidErrorMessage and LidPanel format lid lengths in workspace units", () => {
    setLanguage("en");
    expect(lidErrorMessage({ code: "openThroughSolid", diameter: 9.5 }, MM_WS)).toContain("9.5 mm");
    expect(lidErrorMessage({ code: "openThroughSolid", diameter: 25.4 }, INCH_WS)).toContain("1 in");
    expect(lidErrorMessage({ code: "openThroughSolid", diameter: 25.4 }, INCH_WS)).not.toContain(" mm");

    expect(lidErrorMessage({ code: "screwTooLow", height: 12.7 }, INCH_WS)).toContain("½ in down");
    expect(lidErrorMessage({ code: "screwTooLow", height: 12.7 }, INCH_WS)).not.toContain(" mm");

    const noop = () => {};
    const htmlIn = renderToStaticMarkup(createElement(LidPanel, {
      targetName: "Jar",
      settings: { ...LID_DEFAULTS, type: "screw", screwPitch: 6.35, screwTurns: 2 },
      workspace: INCH_WS,
      busy: false,
      onChange: noop,
      onApply: noop,
      onCancel: noop,
    }));
    expect(htmlIn).toContain("in deep on the outside");
    expect(htmlIn).not.toContain("mm deep on the outside");
  });

  it("status.lid* and lid.error.magnetsGridSize format without duplicate units", () => {
    setLanguage("en");
    expect(t("status.lidMadeScrew", {
      pitch: formatLengthWithUnit(3.175, INCH_WS),
      height: formatLengthWithUnit(12.7, INCH_WS),
      diameter: formatLengthWithUnit(50.8, INCH_WS),
    })).toContain("⅛ in pitch, ½ in high), and the cap, 2 in across");
    expect(t("status.lidBoltsOne", { travel: formatLengthWithUnit(6.35, INCH_WS) })).toContain("slide sideways ¼ in");
    expect(t("status.lidNeckFitted", { name: "Jar", diameter: formatLengthWithUnit(25.4, INCH_WS), standard: "PCO 1881" }))
      .toContain("Jar is now 1 in across");
    expect(t("lid.error.magnetsGridSize", { columns: 2, rows: 2, width: "4", depth: "4 in" }))
      .toContain("4 × 4 in");
  });
});
