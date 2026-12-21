import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { brickUpdatePatch } from "@/lib/brickEdit";
import { hingeMaxLeafThickness, normalizeHingeClearance, normalizeHingePinDiameter } from "@/lib/hingeGeometry";
import { mcpHingeUpdatePatch, mcpPulleySizePatch, mcpSkadisUpdatePatch } from "@/lib/mcpShapeSettings";
import { makeShapeFromAsset, skadisBinAsset, skadisBoardAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SKADIS_SPACER } from "@/lib/skadisGeometry";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const hingeAsset = toolbarShapeAssets.find((entry) => entry.kind === "hinge")!;
const hookAsset = toolbarShapeAssets.find((entry) => entry.kind === "skadis")!;
const bearingAsset = toolbarShapeAssets.find((entry) => entry.kind === "bearing")!;
const brickAsset = toolbarShapeAssets.find((entry) => entry.kind === "brick")!;

function makeHinge(custom: Record<string, unknown> = {}): WorkplaneShape {
  return canonicalizeShape({
    ...makeShapeFromAsset(hingeAsset, { x: 0, z: 0, elevation: 0 }, custom),
    id: "hinge-1",
  } as WorkplaneShape);
}

function makeBoard(custom: Record<string, unknown> = {}): WorkplaneShape {
  return canonicalizeShape({
    ...makeShapeFromAsset(skadisBoardAsset, { x: 0, z: 0, elevation: 0 }, custom),
    id: "board-1",
  } as WorkplaneShape);
}

function makeBin(custom: Record<string, unknown> = {}): WorkplaneShape {
  return canonicalizeShape({
    ...makeShapeFromAsset(skadisBinAsset, { x: 0, z: 0, elevation: 0 }, custom),
    id: "bin-1",
  } as WorkplaneShape);
}

function applyHingeMcp(target: WorkplaneShape, params: Record<string, unknown>) {
  const settings = normalizeShapeCustomizations({ hinge: params }).hinge ?? {};
  const patch: Partial<WorkplaneShape> = { ...settings };
  if (params.hingeKnuckleWidth === 0) patch.hingeKnuckleWidth = undefined;
  Object.assign(patch, mcpHingeUpdatePatch(target, patch, params));
  return canonicalizeShape({ ...target, ...patch } as WorkplaneShape);
}

function applySkadisMcp(target: WorkplaneShape, params: Record<string, unknown>) {
  const settings = normalizeShapeCustomizations({ skadis: params }).skadis ?? {};
  const patch: Partial<WorkplaneShape> = { ...settings };
  Object.assign(patch, mcpSkadisUpdatePatch(target, patch, params));
  return canonicalizeShape({ ...target, ...patch } as WorkplaneShape);
}

describe("Audit gp24-06: MCP update_object for hinge and skadis (plus bearing/brick idempotence)", () => {
  it("normalizes hingeStyle/hingePinless, clears stale cone/snap fields, and clamps leaf/pin on hinge updates", () => {
    // Switching cone hinge (leaf 6 mm) back to pin clears hingeStyle, hingeConeSize and clamps hingeLeafThickness.
    const cone = makeHinge({ hingeStyle: "cone", hingeConeSize: 2.5, hingeLeafThickness: 6 });
    expect(cone.hingeStyle).toBe("cone");
    expect(cone.hingeLeafThickness).toBe(6);

    const toPin = applyHingeMcp(cone, { hingeStyle: "pin" });
    expect(toPin.hingeStyle).toBeUndefined();
    expect(toPin.hingeConeSize).toBeUndefined();
    const clearance = normalizeHingeClearance(toPin.hingeClearance);
    const pin = normalizeHingePinDiameter(toPin.hingePinDiameter, toPin.height, clearance);
    expect(toPin.hingeLeafThickness).toBeCloseTo(hingeMaxLeafThickness(toPin.height, pin, clearance, "pin", false), 6);

    // Setting hingePinless: true on a cone hinge switches style to pinless instead of being ignored.
    const toPinless = applyHingeMcp(cone, { hingePinless: true });
    expect(toPinless.hingeStyle).toBe("pinless");
    expect(toPinless.hingePinless).toBeUndefined();
    expect(toPinless.hingeConeSize).toBeUndefined();

    // Setting hingeStyle: "pin" clears legacy hingePinless: true and snap grip; hingeScrewHoles: 0 clears to undefined.
    const snap = makeHinge({ hingeStyle: "snap", hingeSnapGrip: 0.4, hingeScrewHoles: 2 });
    const clearedSnap = applyHingeMcp(snap, { hingeStyle: "pin", hingeScrewHoles: 0 });
    expect(clearedSnap.hingeStyle).toBeUndefined();
    expect(clearedSnap.hingeSnapGrip).toBeUndefined();
    expect(clearedSnap.hingeScrewHoles).toBeUndefined();

    // Idempotence: sending the same hinge settings back leaves the hinge unchanged.
    const sameCone = applyHingeMcp(cone, { hingeStyle: "cone", hingeConeSize: 2.5, hingeLeafThickness: 6, hingePinless: false });
    expect(sameCone.hingeStyle).toBe("cone");
    expect(sameCone.hingeConeSize).toBe(2.5);
    expect(sameCone.hingeLeafThickness).toBe(6);
  });

  it("syncs board screw holes/depth and drops stale or wrong-part Wall-System fields on MCP updates", () => {
    // Turning off screw holes on a board clears skadisScrewSpacing/skadisScrewSize and shrinks depth to board thickness.
    const board = makeBoard({ skadisScrewSpacing: 120, skadisScrewSize: 5 });
    expect(shapeDepth(board)).toBeCloseTo(5 + DEFAULT_SKADIS_SPACER, 5);
    const noScrews = applySkadisMcp(board, { skadisScrewHoles: false });
    expect(noScrews.skadisScrewHoles).toBe(false);
    expect(noScrews.skadisScrewSpacing).toBeUndefined();
    expect(noScrews.skadisScrewSize).toBeUndefined();
    expect(shapeDepth(noScrews)).toBeCloseTo(5, 5);

    // Turning screw holes back on restores undefined (default on) and board + spacer depth.
    const screwsBack = applySkadisMcp(noScrews, { skadisScrewHoles: true });
    expect(screwsBack.skadisScrewHoles).toBeUndefined();
    expect(shapeDepth(screwsBack)).toBeCloseTo(5 + DEFAULT_SKADIS_SPACER, 5);

    // Sending skadisScrewHoles: true on a board that already has screw holes and custom depth keeps custom depth (idempotent).
    const deepBoard = canonicalizeShape({ ...makeBoard(), depth: 20, size: 200 });
    const sameScrews = applySkadisMcp(deepBoard, { skadisScrewHoles: true });
    expect(sameScrews.skadisScrewHoles).toBeUndefined();
    expect(shapeDepth(sameScrews)).toBeCloseTo(20, 5);

    // Turning off bin dividers clears stale divider thickness/height/insert.
    const bin = makeBin({ skadisDividersX: 2, skadisDividerThickness: 3, skadisDividerInsert: true });
    const noDividers = applySkadisMcp(bin, { skadisDividersX: 0 });
    expect(noDividers.skadisDividersX).toBeUndefined();
    expect(noDividers.skadisDividerThickness).toBeUndefined();
    expect(noDividers.skadisDividerInsert).toBeUndefined();

    // Passing wrong-part fields onto a hook or board does not store them.
    const hook = canonicalizeShape({ ...makeShapeFromAsset(hookAsset, { x: 0, z: 0 }), id: "hook-1" } as WorkplaneShape);
    const hookUpdated = applySkadisMcp(hook, { skadisBoard: 8, skadisOpenEdges: "left", skadisSplitBed: 256, skadisDividersX: 2 });
    expect(hookUpdated.skadisBoard).toBeUndefined();
    expect(hookUpdated.skadisOpenEdges).toBeUndefined();
    expect(hookUpdated.skadisSplitBed).toBeUndefined();
    expect(hookUpdated.skadisDividersX).toBeUndefined();

    const boardUpdated = applySkadisMcp(board, { skadisArm: 50, skadisLabel: true, skadisWall: 4 });
    expect(boardUpdated.skadisArm).toBeUndefined();
    expect(boardUpdated.skadisLabel).toBeUndefined();
    expect(boardUpdated.skadisWall).toBeUndefined();
  });

  it("wires mcpHingeUpdatePatch and mcpSkadisUpdatePatch in LayerlingEditor update_object", () => {
    const src = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(src.includes("mcpHingeUpdatePatch(target, patch, params)")).toBe(true);
    expect(src.includes("mcpSkadisUpdatePatch(target, patch, params)")).toBe(true);
  });

  it("keeps bearing and brick MCP updates idempotent when the same values are sent again (control check)", () => {
    const brg = canonicalizeShape({ ...makeShapeFromAsset(bearingAsset, { x: 0, z: 0 }), id: "b-1" } as WorkplaneShape);
    const brgAgain = canonicalizeShape({
      ...brg,
      ...mcpPulleySizePatch(brg, {
        bearingBore: brg.bearingBore,
        bearingOuterDiameter: brg.bearingOuterDiameter,
        bearingWidth: brg.bearingWidth,
        bearingClearance: brg.bearingClearance,
        bearingRidgeDepth: brg.bearingRidgeDepth,
      }),
    });
    expect(shapeWidth(brgAgain)).toBe(shapeWidth(brg));
    expect(brgAgain.height).toBe(brg.height);
    expect(brgAgain.bearingBore).toBe(brg.bearingBore);

    const brick = canonicalizeShape({
      ...makeShapeFromAsset(brickAsset, { x: 10, z: -5, elevation: 0 }, { brickType: "slope", brickLength: 4, brickWidth: 2, brickPlates: 3 }),
      id: "k-1",
    } as WorkplaneShape);
    const brickPatch = brickUpdatePatch(brick, { brickType: "slope", brickLength: 4, brickWidth: 2, brickPlates: 3 });
    const brickAgain = canonicalizeShape({ ...brick, ...brickPatch });
    expect(shapeWidth(brickAgain)).toBeCloseTo(shapeWidth(brick), 6);
    expect(shapeDepth(brickAgain)).toBeCloseTo(shapeDepth(brick), 6);
    expect(brickAgain.height).toBeCloseTo(brick.height, 6);
    expect(brickAgain.x).toBeCloseTo(brick.x, 6);
    expect(brickAgain.z).toBeCloseTo(brick.z, 6);
    expect(brickAgain.elevation).toBeCloseTo(brick.elevation ?? 0, 6);
  });
});
