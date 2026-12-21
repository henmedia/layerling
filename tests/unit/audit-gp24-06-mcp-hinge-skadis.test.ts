import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { brickUpdatePatch } from "@/lib/brickEdit";
import { hingeMaxLeafThickness, hingePlan, normalizeHingeClearance, normalizeHingePinDiameter } from "@/lib/hingeGeometry";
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
  if (typeof params.x === "number") patch.x = params.x;
  if (typeof params.z === "number") patch.z = params.z;
  if (typeof params.height === "number") patch.height = params.height;
  if (typeof params.width === "number") patch.width = params.width;
  if (params.hingeKnuckleWidth === 0) patch.hingeKnuckleWidth = undefined;
  Object.assign(patch, mcpHingeUpdatePatch(target, patch, params));
  return canonicalizeShape({ ...target, ...patch } as WorkplaneShape);
}

function applySkadisMcp(target: WorkplaneShape, params: Record<string, unknown>) {
  const settings = normalizeShapeCustomizations({ skadis: params }).skadis ?? {};
  const patch: Partial<WorkplaneShape> = { ...settings };
  if (typeof params.x === "number") patch.x = params.x;
  if ("skadisPart" in params) patch.skadisPart = params.skadisPart as WorkplaneShape["skadisPart"];
  Object.assign(patch, mcpSkadisUpdatePatch(target, patch, params));
  return canonicalizeShape({ ...target, ...patch } as WorkplaneShape);
}

describe("Audit gp24-06: MCP update_object for hinge and skadis (plus bearing/brick idempotence)", () => {
  it("normalizes hingeStyle/hingePinless like ShapeInspector, keeps stored cone/snap/pin/leaf across unrelated updates, and clamps sent pin/leaf via hingePlan", () => {
    // Switching cone hinge (coneSize 2.5, leaf 6) to pin clears hingeStyle (matching inspector) but keeps stored
    // hingeConeSize and hingeLeafThickness so switching back to cone restores them; build-time hingePlan clamps leaf while pin.
    const cone = makeHinge({ hingeStyle: "cone", hingeConeSize: 2.5, hingeLeafThickness: 6 });
    expect(cone.hingeStyle).toBe("cone");
    expect(cone.hingeLeafThickness).toBe(6);

    const toPin = applyHingeMcp(cone, { hingeStyle: "pin" });
    expect(toPin.hingeStyle).toBeUndefined();
    expect(toPin.hingeConeSize).toBe(2.5);
    expect(toPin.hingeLeafThickness).toBe(6);
    const clearance = normalizeHingeClearance(toPin.hingeClearance);
    const pin = normalizeHingePinDiameter(toPin.hingePinDiameter, toPin.height, clearance);
    expect(hingePlan(toPin).leaf).toBeCloseTo(hingeMaxLeafThickness(toPin.height, pin, clearance, "pin", false), 6);

    // Plain move {x: 5} on a pin hinge with stored hingeConeSize and hingeSnapGrip keeps both untouched.
    const pinWithStored = canonicalizeShape({ ...toPin, hingeSnapGrip: 0.45 });
    const moved = applyHingeMcp(pinWithStored, { x: 5 });
    expect(moved.x).toBe(5);
    expect(moved.hingeConeSize).toBe(2.5);
    expect(moved.hingeSnapGrip).toBe(0.45);
    const backToCone = applyHingeMcp(moved, { hingeStyle: "cone" });
    expect(backToCone.hingeStyle).toBe("cone");
    expect(backToCone.hingeConeSize).toBe(2.5);
    expect(backToCone.hingeLeafThickness).toBe(6);

    // Setting hingePinless: true on a cone hinge switches style to pinless instead of being ignored, keeping hingeConeSize.
    const toPinless = applyHingeMcp(cone, { hingePinless: true });
    expect(toPinless.hingeStyle).toBe("pinless");
    expect(toPinless.hingePinless).toBeUndefined();
    expect(toPinless.hingeConeSize).toBe(2.5);

    // Setting hingeStyle: "pin" clears legacy hingePinless: true and keeps hingeSnapGrip; hingeScrewHoles: 0 clears to undefined.
    const snap = makeHinge({ hingeStyle: "snap", hingeSnapGrip: 0.4, hingeScrewHoles: 2 });
    const clearedSnap = applyHingeMcp(snap, { hingeStyle: "pin", hingeScrewHoles: 0 });
    expect(clearedSnap.hingeStyle).toBeUndefined();
    expect(clearedSnap.hingeSnapGrip).toBe(0.4);
    expect(clearedSnap.hingeScrewHoles).toBeUndefined();

    // Shrinking height 10 -> 4 does not overwrite stored pin 3 / leaf 2; growing back to 10 restores them.
    const tall = makeHinge({ height: 10, hingePinDiameter: 3, hingeLeafThickness: 2 });
    expect(tall.height).toBe(10);
    expect(tall.hingePinDiameter).toBe(3);
    expect(tall.hingeLeafThickness).toBe(2);
    const short = applyHingeMcp(tall, { height: 4 });
    expect(short.hingePinDiameter).toBe(3);
    expect(short.hingeLeafThickness).toBe(2);
    expect(hingePlan(short).pinRadius * 2).toBeCloseTo(2.4, 6);
    expect(hingePlan(short).leaf).toBeCloseTo(0.4, 6);
    const tallAgain = applyHingeMcp(short, { height: 10 });
    expect(tallAgain.hingePinDiameter).toBe(3);
    expect(tallAgain.hingeLeafThickness).toBe(2);
    expect(hingePlan(tallAgain).pinRadius * 2).toBeCloseTo(3, 6);
    expect(hingePlan(tallAgain).leaf).toBeCloseTo(2, 6);

    // Explicitly sending out-of-range pin or leaf in an update clamps them with hingePlan's own clearance and leaf style.
    const raisedCone = applyHingeMcp(cone, { hingeLeafStyle: "raised", hingeLeafThickness: 6 });
    expect(raisedCone.hingeLeafThickness).toBeCloseTo(hingePlan(raisedCone).leaf, 6);
    expect(raisedCone.hingeLeafThickness).toBeCloseTo((cone.height - clearance) / 2, 6);
    const tiny = makeHinge({ width: 1.2, height: 1.5, hingeClearance: 0.5 });
    const tinySent = applyHingeMcp(tiny, { hingePinDiameter: 1, hingeLeafThickness: 1 });
    expect(tinySent.hingePinDiameter).toBeCloseTo(hingePlan(tinySent).pinRadius * 2, 6);
    expect(tinySent.hingeLeafThickness).toBeCloseTo(hingePlan(tinySent).leaf, 6);

    // Idempotence: sending the same hinge settings back leaves the hinge unchanged.
    const sameCone = applyHingeMcp(cone, { hingeStyle: "cone", hingeConeSize: 2.5, hingeLeafThickness: 6, hingePinless: false });
    expect(sameCone.hingeStyle).toBe("cone");
    expect(sameCone.hingeConeSize).toBe(2.5);
    expect(sameCone.hingeLeafThickness).toBe(6);
  });

  it("syncs board screw holes/depth and dividers, preserves stored fields on same-part updates, and matches ShapeInspector on part switches", () => {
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

    // Moving a part whose other-part fields were kept by ShapeInspector's part switch must not drop them.
    const boardAfterHookSwitch = canonicalizeShape({
      ...makeBoard(),
      skadisFillet: 1.5,
      skadisRound: 0.4,
      skadisArm: 50,
      skadisArmThickness: 6,
      skadisTip: 12,
      skadisOpening: 18,
      skadisForkGap: 14,
    });
    const movedBoard = applySkadisMcp(boardAfterHookSwitch, { x: 5 });
    expect(movedBoard.x).toBe(5);
    expect(movedBoard.skadisFillet).toBe(1.5);
    expect(movedBoard.skadisRound).toBe(0.4);
    expect(movedBoard.skadisArm).toBe(50);
    expect(movedBoard.skadisArmThickness).toBe(6);
    expect(movedBoard.skadisTip).toBe(12);
    expect(movedBoard.skadisOpening).toBe(18);
    expect(movedBoard.skadisForkGap).toBe(14);

    // A bin switched to a hook in the inspector keeps label/dividers/notches/hookEveryRow/screwHoles; MCP move keeps them.
    const hookAfterBinSwitch = canonicalizeShape({
      ...makeShapeFromAsset(hookAsset, { x: 0, z: 0 }),
      id: "hook-1",
      skadisLabel: true,
      skadisDividersX: 2,
      skadisDividerThickness: 3,
      skadisNotchLeft: true,
      skadisHookEveryRow: true,
      skadisScrewHoles: false,
    } as WorkplaneShape);
    const movedHook = applySkadisMcp(hookAfterBinSwitch, { x: 5 });
    expect(movedHook.x).toBe(5);
    expect(movedHook.skadisLabel).toBe(true);
    expect(movedHook.skadisDividersX).toBe(2);
    expect(movedHook.skadisDividerThickness).toBe(3);
    expect(movedHook.skadisNotchLeft).toBe(true);
    expect(movedHook.skadisHookEveryRow).toBe(true);
    expect(movedHook.skadisScrewHoles).toBe(false);

    // A hook switched to a bin keeps hook arm fields and fillet; MCP move keeps them.
    const binAfterHookSwitch = canonicalizeShape({
      ...makeBin(),
      skadisFillet: 1.5,
      skadisArm: 50,
      skadisTip: 10,
      skadisScrewHoles: false,
    });
    const movedBin = applySkadisMcp(binAfterHookSwitch, { x: 5 });
    expect(movedBin.skadisFillet).toBe(1.5);
    expect(movedBin.skadisArm).toBe(50);
    expect(movedBin.skadisTip).toBe(10);
    expect(movedBin.skadisScrewHoles).toBe(false);

    // Switching part clears exactly what ShapeInspector's skadisPartChoice clears, and keeps everything else.
    const richBin = canonicalizeShape({
      ...makeBin({ skadisDividersX: 2, skadisDividerThickness: 3, skadisLabel: true, skadisNotchLeft: true, skadisHookEveryRow: true }),
      skadisFillet: 1.5,
      skadisRound: 0.4,
      skadisArm: 50,
      skadisScrewHoles: false,
      skadisSlotChamfer: 0.5,
      skadisRailSlot: "octagon",
      tubeBoreHole: true,
      tClipSeatWall: 4,
    });
    const switchedToBoard = applySkadisMcp(richBin, { skadisPart: "board" });
    expect(switchedToBoard.skadisLabel).toBeUndefined();
    expect(switchedToBoard.skadisDividersX).toBeUndefined();
    expect(switchedToBoard.skadisDividerThickness).toBeUndefined();
    expect(switchedToBoard.skadisNotchLeft).toBeUndefined();
    expect(switchedToBoard.skadisHookEveryRow).toBeUndefined();
    expect(switchedToBoard.skadisWall).toBeUndefined();
    expect(switchedToBoard.skadisFloor).toBeUndefined();
    expect(switchedToBoard.skadisRailSlot).toBeUndefined();
    expect(switchedToBoard.tubeBoreHole).toBeUndefined();
    expect(switchedToBoard.tClipSeatWall).toBeUndefined();
    expect(switchedToBoard.skadisFillet).toBe(1.5);
    expect(switchedToBoard.skadisRound).toBe(0.4);
    expect(switchedToBoard.skadisArm).toBe(50);
    expect(switchedToBoard.skadisScrewHoles).toBe(false);
    expect(switchedToBoard.skadisSlotChamfer).toBe(0.5);

    const switchedToHook = applySkadisMcp(richBin, { skadisPart: undefined });
    expect(switchedToHook.skadisSlotChamfer).toBeUndefined();
    expect(switchedToHook.skadisRailSlot).toBeUndefined();
    expect(switchedToHook.tubeBoreHole).toBeUndefined();
    expect(switchedToHook.tClipSeatWall).toBeUndefined();
    expect(switchedToHook.skadisLabel).toBe(true);
    expect(switchedToHook.skadisDividersX).toBe(2);
    expect(switchedToHook.skadisNotchLeft).toBe(true);
    expect(switchedToHook.skadisHookEveryRow).toBe(true);
    expect(switchedToHook.skadisFillet).toBe(1.5);
    expect(switchedToHook.skadisScrewHoles).toBe(false);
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
