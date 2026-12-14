import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

vi.mock("@/lib/editorSketchCad", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/editorSketchCad")>();
  return {
    ...actual,
    cadShapeFromSketchProfile: async (sketchProfile: SketchProfile, height: number, existing?: WorkplaneShape | null): Promise<WorkplaneShape> =>
      canonicalizeShape({
        ...(existing ?? {}),
        id: existing?.id ?? "stub-sketch",
        name: existing?.name ?? "Sketch",
        kind: "box",
        color: existing?.color ?? "#2f3034",
        x: existing?.x ?? 0,
        z: existing?.z ?? 0,
        elevation: existing?.elevation ?? 0,
        size: 10,
        width: 10,
        depth: 10,
        height,
        rotation: 0,
        sketchProfile,
      }),
  };
});

import { groupedShape } from "@/lib/editorBooleans";
import { fanShape, regeneratedFanShape } from "@/lib/editorFan";
import { foldingHandleShape, regeneratedFoldingHandleShape } from "@/lib/editorFoldingHandle";
import { qrCodeShape, regeneratedQrCodeShape } from "@/lib/editorQrCode";
import { sbcBoardShape, regeneratedSbcBoardShape } from "@/lib/editorSbcBoard";
import { shapeFromRevolvedSketchProfile, sketchBodyAsOperation } from "@/lib/editorSketchCad";
import { iconTagCopies, layeredIconShape, layeredTextShape, nameTagsFor, textLayerStack } from "@/lib/editorTextTags";
import { DEFAULT_FAN } from "@/lib/fans";
import { FOLDING_HANDLE_DEFAULTS } from "@/lib/foldingHandle";
import { keepShapeZonesForDeform } from "@/lib/keepShapeZone";
import { lidGroupBody, lidGroupBodyResized } from "@/lib/lidGroup";
import { shapePivotWorld } from "@/lib/rotationPivot";
import { DEFAULT_SBC_BOARD } from "@/lib/sbcBoards";
import { importedShapeFromTriangleSoup } from "@/lib/stlImport";
import { loadTextFonts } from "@/lib/textFonts";
import { hasGroupsInside, ungroupAllLevels } from "@/lib/ungroupAllLevels";

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await loadTextFonts();
});

const SQUARE_PROFILE: SketchProfile = {
  points: [
    { id: "p1", x: -10, z: 0 },
    { id: "p2", x: -5, z: 0 },
    { id: "p3", x: -5, z: 10 },
    { id: "p4", x: -10, z: 10 },
  ],
  segments: [
    { id: "s1", startId: "p1", endId: "p2", kind: "line" },
    { id: "s2", startId: "p2", endId: "p3", kind: "line" },
    { id: "s3", startId: "p3", endId: "p4", kind: "line" },
    { id: "s4", startId: "p4", endId: "p1", kind: "line" },
  ],
};

describe("audit gp2-06: tags, ungroupAllLevels, builder metadata, and keepShapeZonesForDeform speed", () => {
  it("does not stamp hidden: true onto inner tag layers or generated name/icon tag copies", async () => {
    const hiddenText: WorkplaneShape = canonicalizeShape({
      id: "txt-hidden",
      name: "Alice",
      kind: "text",
      text: "Alice",
      color: "#d41721",
      x: 0,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 10,
      height: 3,
      rotation: 0,
      hidden: true,
    });
    const stack = textLayerStack(hiddenText)!;
    expect(stack.source.hidden).toBeFalsy();

    const layered = layeredTextShape(
      stack.source,
      [
        { color: "#ffffff", height: 1, grow: 0 },
        { color: "#111111", height: 2, grow: 1 },
      ],
      [],
      hiddenText.id,
      { ...hiddenText, breakawayBase: true },
      hiddenText.text,
    );
    expect(layered.hidden).toBe(true);
    expect(layered.breakawayBase).toBe(true);
    expect(layered.groupedShapes?.every((part) => !part.hidden)).toBe(true);

    const hiddenStack = textLayerStack(layered)!;
    const listTags = nameTagsFor(hiddenStack, ["Alice", "Bob"], 5, { id: layered.id, ids: hiddenStack.ids }, layered);
    for (const tag of listTags) {
      expect(tag.hidden).toBe(false);
      expect(tag.groupedShapes?.every((part) => !part.hidden)).toBe(true);
    }

    const icon = await layeredIconShape(
      SQUARE_PROFILE,
      [
        { color: "#ffffff", height: 1, grow: 0 },
        { color: "#222222", height: 2, grow: 1 },
      ],
      { x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 },
      ["layer-a", "layer-b"],
      "icon-1",
      { name: "Badge", locked: false, hidden: true, pinnedSizes: undefined, pinnedSelections: undefined, breakawayBase: true } as WorkplaneShape,
    );
    expect(icon.hidden).toBe(true);
    expect(icon.breakawayBase).toBe(true);
    const copies = iconTagCopies(icon, 2, { width: 200, depth: 200 });
    expect(copies).toHaveLength(2);
    expect(copies.every((copy) => !copy.hidden && !copy.locked)).toBe(true);
  });

  it("keeps parametric part-groups and deformed/wrapped inner groups intact in ungroupAllLevels", async () => {
    const sbc = await sbcBoardShape(DEFAULT_SBC_BOARD, 200_000);
    expect(hasGroupsInside(sbc)).toBe(false);

    const outerWithSbc = canonicalizeShape({
      ...groupedShape([
        sbc,
        canonicalizeShape({ id: "b1", name: "Box", kind: "box", color: "#336699", x: 60, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 }),
      ])!,
      id: "outer-sbc",
    });
    expect(hasGroupsInside(outerWithSbc)).toBe(false);
    const parts = ungroupAllLevels(outerWithSbc);
    expect(parts.map((part) => part.name)).toEqual([sbc.name, "Box"]);

    const twistedInner = canonicalizeShape({
      ...groupedShape([
        canonicalizeShape({ id: "p1", name: "P1", kind: "box", color: "#336699", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 }),
        canonicalizeShape({ id: "p2", name: "P2", kind: "box", color: "#993366", x: 15, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 }),
      ])!,
      id: "twisted",
      name: "Twisted",
      extrudeTwist: 45,
    });
    const outerTwisted = canonicalizeShape({
      ...groupedShape([twistedInner, parts[1]])!,
      id: "outer-twist",
    });
    expect(ungroupAllLevels(outerTwisted).map((part) => part.name)).toEqual(["Twisted", "Box"]);
  });

  it("preserves multicolor, custom color, formulas, mirrors, and rotationPivot across parametric and sketch rebuilds", async () => {
    const fan = await fanShape(DEFAULT_FAN, 200_000);
    const styledFan: WorkplaneShape = canonicalizeShape({
      ...fan,
      color: "#ff3300",
      multicolor: false,
      formulas: { elevation: "5 + 5" },
      rotationPivot: [0.5, 0, 0],
    });
    const pivotBefore = shapePivotWorld(styledFan);
    const rebuiltFan = await regeneratedFanShape(styledFan, { ...DEFAULT_FAN, clearance: 0.4 }, 200_000);
    expect(rebuiltFan.multicolor).toBe(false);
    expect(rebuiltFan.color).toBe("#ff3300");
    expect(rebuiltFan.formulas).toEqual({ elevation: "5 + 5" });
    expect(shapePivotWorld(rebuiltFan)).toEqual(pivotBefore);

    const sbc = await sbcBoardShape(DEFAULT_SBC_BOARD, 200_000);
    const styledSbc: WorkplaneShape = canonicalizeShape({
      ...sbc,
      color: "#22aa88",
      multicolor: false,
      formulas: { x: "10" },
      rotationPivot: [0, 0, 0.5],
    });
    const rebuiltSbc = await regeneratedSbcBoardShape(styledSbc, { ...DEFAULT_SBC_BOARD, clearance: 0.5 }, 200_000);
    expect(rebuiltSbc.multicolor).toBe(false);
    expect(rebuiltSbc.color).toBe("#22aa88");
    expect(rebuiltSbc.formulas).toEqual({ x: "10" });
    expect(rebuiltSbc.rotationPivot).toBeDefined();

    const handle = foldingHandleShape(FOLDING_HANDLE_DEFAULTS);
    const rebuiltHandle = regeneratedFoldingHandleShape(
      canonicalizeShape({ ...handle, multicolor: false, formulas: { z: "4" }, rotationPivot: [0.25, 0, 0] }),
      { ...FOLDING_HANDLE_DEFAULTS, gripLength: 90 },
    );
    expect(rebuiltHandle.multicolor).toBe(false);
    expect(rebuiltHandle.formulas).toEqual({ z: "4" });
    expect(rebuiltHandle.rotationPivot).toBeDefined();

    const qrSettings = {
      text: "https://layerling.com",
      style: "raised" as const,
      codeHeight: 1.2,
      plateThickness: 2,
      quietZone: true,
      errorCorrection: "M" as const,
    };
    const qr = await qrCodeShape(qrSettings, 40, 200_000);
    const rebuiltQr = await regeneratedQrCodeShape(
      canonicalizeShape({ ...qr, color: "#0055ff", multicolor: false, formulas: { width: "40" }, rotationPivot: [0.5, 0, 0] }),
      { ...qrSettings, text: "https://layerling.com/2" },
      200_000,
    );
    expect(rebuiltQr.multicolor).toBe(false);
    expect(rebuiltQr.color).toBe("#0055ff");
    expect(rebuiltQr.formulas).toEqual({ width: "40" });
    expect(rebuiltQr.rotationPivot).toBeDefined();

    const revBase = await shapeFromRevolvedSketchProfile(SQUARE_PROFILE, { sweepAngle: 360, sides: 24 });
    const revStyled = canonicalizeShape({
      ...revBase,
      mirrorX: true,
      formulas: { height: "10" },
      rotationPivot: [0.5, 0, 0],
    });
    const revRebuilt = await shapeFromRevolvedSketchProfile(SQUARE_PROFILE, { sweepAngle: 180, sides: 24 }, revStyled);
    expect(revRebuilt.mirrorX).toBe(true);
    expect(revRebuilt.formulas).toEqual({ height: "10" });
    expect(revRebuilt.rotationPivot).toBeDefined();

    const switched = await sketchBodyAsOperation(
      canonicalizeShape({ ...revStyled, sketchOperation: "extrude" }),
      SQUARE_PROFILE,
      "revolve",
    );
    expect(switched?.mirrorX).toBe(true);
    expect(switched?.formulas).toEqual({ height: "10" });
    expect(switched?.rotationPivot).toBeDefined();

    const hollowBox: WorkplaneShape = canonicalizeShape({
      id: "hbox",
      name: "hbox",
      kind: "box",
      color: "#d41721",
      x: 0,
      z: 0,
      elevation: 0,
      size: 40,
      width: 40,
      depth: 30,
      height: 20,
      rotation: 0,
    });
    const hinge: WorkplaneShape = canonicalizeShape({ ...hollowBox, id: "hinge", width: 10, depth: 5, height: 6, z: -17.5 });
    const lidGrp: WorkplaneShape = canonicalizeShape({
      ...groupedShape([hollowBox, hinge])!,
      breakawayBase: true,
      rotationPivot: [0.5, 0, 0],
    });
    expect(lidGroupBody(lidGrp, (c) => c.name === "hbox")?.breakawayBase).toBe(true);
    expect(lidGroupBody(lidGrp, (c) => c.name === "hbox")?.rotationPivot).toBeDefined();
    expect(lidGroupBodyResized({ ...lidGrp, width: lidGrp.width + 10 }, (c) => c.name === "hbox")?.breakawayBase).toBe(true);
    expect(lidGroupBodyResized({ ...lidGrp, width: lidGrp.width + 10 }, (c) => c.name === "hbox")?.rotationPivot).toBeDefined();
  });

  it("short-circuits keepShapeZonesForDeform without rebuilding undeformed mesh when no zones exist in the scene", () => {
    const triangles = 12_000;
    const positions: number[] = [];
    for (let i = 0; i < triangles; i += 1) {
      const x = (i % 100) * 0.5;
      const z = Math.floor(i / 100) * 0.5;
      positions.push(x, 0, z, x + 0.4, 10, z, x, 5, z + 0.4);
    }
    const deformed = canonicalizeShape({
      ...importedShapeFromTriangleSoup("heavy.stl", positions, undefined),
      id: "heavy-deformed",
      extrudeTwist: 30,
    });
    const other: WorkplaneShape = canonicalizeShape({
      id: "plain-box",
      name: "Plain",
      kind: "box",
      color: "#4488cc",
      x: 50,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 20,
      rotation: 0,
    });
    const scene = [deformed, other];

    // Old per-frame cost (allocating undeformed clone + meshForShape) vs new short-circuit cost over 30 drag frames.
    const frames = 30;
    const tOld0 = performance.now();
    for (let f = 0; f < frames; f += 1) {
      meshForShape({ ...deformed, x: f, extrudeTwist: undefined } as WorkplaneShape);
    }
    const oldMs = performance.now() - tOld0;

    const tNew0 = performance.now();
    for (let f = 0; f < frames; f += 1) {
      expect(keepShapeZonesForDeform({ ...deformed, x: f }, scene)).toEqual([]);
    }
    const newMs = performance.now() - tNew0;
    expect(newMs).toBeLessThan(oldMs * 0.2);

    // Identical non-empty result when a keep-shape zone overlaps the undeformed body.
    const zone: WorkplaneShape = canonicalizeShape({ ...other, id: "zone-1", x: 10, z: 10, width: 40, depth: 40, height: 30, keepShapeZone: true });
    expect(keepShapeZonesForDeform(deformed, [deformed, zone]).map((z) => z.id)).toEqual(["zone-1"]);
  });
});
