import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { lidLatchOnBox, lidPartsTurned, lidSetMoved, lidSetOnBox, lidSetToPlateMiddle, lidTurnedWithHinge, lidTurnsWithHinge } from "@/lib/lidGroup";
import { normalizeLidOptions } from "@/lib/lidTool";
import { shapeBedFootprint } from "@/lib/printBed";
import { sceneShape } from "@/lib/shapeCatalog";

/**
 * Make lid moves the box, its new lid and their loose parts together into the middle of the plate the box stands on, and
 * turns a lid hinged at the back or the front half round so its hinge lies on the box's side (Discussion #2308).
 */
const part = (id: string, x: number, z: number, width: number, depth: number, extra: Partial<WorkplaneShape> = {}) =>
  sceneShape({ id, name: id, kind: "box", color: "#c00", x, z, elevation: 0, width, depth, height: 10, ...extra });
const workspace = { width: 256, depth: 256 };

describe("Make lid: box and lid in the middle of the plate", () => {
  it("is on unless it is switched off", () => {
    expect(normalizeLidOptions().centreOnPlate).toBe(true);
    expect(normalizeLidOptions({ centreOnPlate: false }).centreOnPlate).toBe(false);
    expect(normalizeLidOptions({ centreOnPlate: "false" }).centreOnPlate).toBe(false);
  });

  it("moves box and lid so that together they stand in the plate's middle", () => {
    // A box 80 wide near the right edge, its lid 10 mm beside it: together 170 wide, reaching past the plate's 128.
    const box = part("box", 80, 30, 80, 60);
    const lid = part("lid", 170, 30, 80, 60);
    const by = lidSetToPlateMiddle(workspace, [box], [box, lid]);
    expect(by).toEqual({ dx: -125, dz: -30 });
    const moved = lidSetMoved([box, lid, part("other", 0, 0, 10, 10)], new Set(["box", "lid"]), by);
    const feet = moved.slice(0, 2).map(shapeBedFootprint);
    expect(Math.min(...feet.map((foot) => foot.minX)) + Math.max(...feet.map((foot) => foot.maxX))).toBeCloseTo(0, 6);
    expect(Math.min(...feet.map((foot) => foot.minZ)) + Math.max(...feet.map((foot) => foot.maxZ))).toBeCloseTo(0, 6);
    // What is not part of the set stays.
    expect(moved[2]).toMatchObject({ x: 0, z: 0 });
  });

  it("takes the middle of the plate the box stands on, with several plates", () => {
    const plates = { ...workspace, plates: ["A", "B"] };
    // The second plate's middle is one plate and the gap to the right.
    const box = part("box", 290, 0, 60, 60);
    const lid = part("lid", 360, 0, 60, 60);
    expect(lidSetToPlateMiddle(plates, [box], [box, lid])).toEqual({ dx: -49, dz: 0 });
  });

  it("turns a lid with its parts half round about its middle", () => {
    const lid = part("lid", 100, 0, 80, 60);
    const pin = part("pin", 100, 40, 70, 2);
    const [turnedLid, turnedPin] = lidPartsTurned([lid, pin], { x: lid.x, z: lid.z }, 180);
    expect(turnedLid).toMatchObject({ x: 100, z: 0, rotation: 180 });
    // The pin lay behind the lid's back edge, now in front of its front edge.
    expect(turnedPin).toMatchObject({ x: 100, z: -40, rotation: 180 });
    // Turned back, everything is as it was.
    const [again] = lidPartsTurned([turnedLid], { x: lid.x, z: lid.z }, -180);
    expect(again.rotation).toBe(0);
  });

  it("turns only for a hinge at the back or the front", () => {
    expect(lidTurnsWithHinge(true, "back")).toBe(true);
    expect(lidTurnsWithHinge(true, "front")).toBe(true);
    expect(lidTurnsWithHinge(true, "left")).toBe(false);
    expect(lidTurnsWithHinge(true, "right")).toBe(false);
    expect(lidTurnsWithHinge(false, "back")).toBe(false);
  });

  it("does not turn a stacking top, which prints upright with its hinge already on the box's side (PR #2340)", () => {
    expect(lidTurnsWithHinge(true, "back", true)).toBe(false);
    expect(lidTurnsWithHinge(true, "front", true)).toBe(false);
    expect(lidTurnsWithHinge(true, "back", false)).toBe(true);
  });

  it("knows the latches whose loose parts are printed on the box (PR #2340)", () => {
    expect(lidLatchOnBox("bolt")).toBe(true);
    expect(lidLatchOnBox("turn")).toBe(true);
    expect(lidLatchOnBox("draw")).toBe(true);
    expect(lidLatchOnBox("hook")).toBe(true);
    expect(lidLatchOnBox("clip")).toBe(false);
    expect(lidLatchOnBox("slider")).toBe(false);
    expect(lidLatchOnBox(undefined)).toBe(false);
  });

  it("turns the lid and the parts beside it, and leaves the parts printed on the box where they are (PR #2340)", () => {
    const lid = part("lid", 100, 0, 80, 60);
    const pin = part("pin", 100, 40, 70, 2);
    // Bolts in their tubes on the box, 100 mm to the left of the lid.
    const bolts = part("bolts", 0, 25, 60, 8);
    const turned = lidTurnedWithHinge(lid, [pin, bolts], (shape) => shape.id === "bolts");
    expect(turned.lid).toMatchObject({ id: "lid", x: 100, z: 0, rotation: 180 });
    expect(turned.loose[0]).toMatchObject({ id: "pin", x: 100, z: -40, rotation: 180 });
    // Turned with the lid, the bolts would have landed 200 mm to the right of where they print.
    expect(turned.loose[1]).toBe(bolts);
  });
});

describe("Make lid: the lid set on the box (Discussion #3069)", () => {
  const closed = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

  it("is off unless it is switched on: beside the box is how the lid prints best", () => {
    expect(normalizeLidOptions().placeOnBox).toBe(false);
    expect(normalizeLidOptions({ placeOnBox: true }).placeOnBox).toBe(true);
    expect(normalizeLidOptions({ placeOnBox: "true" }).placeOnBox).toBe(true);
    expect(normalizeLidOptions({ placeOnBox: false }, { ...normalizeLidOptions(), placeOnBox: true }).placeOnBox).toBe(false);
    expect(normalizeLidOptions({ placeOnBox: "yes" }).placeOnBox).toBe(false);
  });

  it("leaves a standard's cap that does not fit the body beside it", () => {
    expect(lidSetOnBox({ placeOnBox: true }, { closed })).toBe(true);
    expect(lidSetOnBox({ placeOnBox: true }, { closed, screw: { capOnly: null } })).toBe(true);
    expect(lidSetOnBox({ placeOnBox: true }, { closed, screw: { capOnly: { reason: "size", diameter: 60 } } })).toBe(false);
    expect(lidSetOnBox({ placeOnBox: true }, {})).toBe(false);
    expect(lidSetOnBox({}, { closed })).toBe(false);
  });
});
