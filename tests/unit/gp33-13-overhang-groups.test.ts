import { describe, expect, it } from "vitest";
import { groupedShape } from "@/lib/editorBooleans";
import { bodyOverhang, overhangCover, overhangFigures } from "@/lib/overhangFigures";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id: string, patch: Partial<WorkplaneShape> = {}) => ({
  id, name: id, kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, size: 10, width: 10, depth: 10, height: 10, locked: false, hidden: false, ...patch,
}) as unknown as WorkplaneShape;
/** The parts as one plain group, as the editor groups bodies without a hole, or as a bundle. */
const group = (parts: WorkplaneShape[], patch: Partial<WorkplaneShape> = {}) => ({ ...groupedShape(parts)!, id: "group", name: "Group", ...patch }) as WorkplaneShape;

describe("overhang figures of a plain group (gp33-13)", () => {
  const plate = box("plate", { width: 30, depth: 30, height: 3 });
  const letter = box("letter", { elevation: 1, height: 4 });

  it("reads a letter sunk into its plate the same loose, bundled and grouped", () => {
    const none = { angle: 45, areaMm2: 0, steepest: null };
    expect(overhangFigures([plate, letter], 45)).toEqual(none);
    expect(overhangFigures([group([plate, letter], { groupOperation: "bundle" })], 45)).toEqual(none);
    expect(overhangFigures([group([plate, letter])], 45)).toEqual(none);
    expect(overhangFigures([group([plate, letter], { x: 40, z: -7, rotation: 33 })], 45)).toEqual(none);
    // A group inside the group, and beside a body of its own.
    expect(overhangFigures([group([group([plate, letter]), box("beside", { x: 40 })])], 45)).toEqual(none);
  });

  it("counts only the part of a face that hangs over", () => {
    const parts = [box("foot"), box("head", { elevation: 10, x: 5 })];
    expect(overhangFigures(parts, 45).areaMm2).toBeCloseTo(50, 6);
    const grouped = overhangFigures([group(parts)], 45);
    expect(grouped.areaMm2).toBeCloseTo(50, 6);
    expect(grouped.steepest).toEqual({ degrees: 90, name: "Group" });
    // Apart from each other nothing covers the face.
    expect(overhangFigures([group([box("foot"), box("head", { elevation: 10.2, x: 5 })])], 45).areaMm2).toBeCloseTo(100, 6);
  });

  it("lets a group cover another body also where two of its parts overlap", () => {
    // The two parts overlap from x = -2 to 2: a ray from there crosses both skins, an even number.
    const wall = group([box("left", { x: -4, width: 12, depth: 30 }), box("right", { x: 4, width: 12, depth: 30 })]);
    const pin = box("pin", { width: 2, depth: 2, height: 10, elevation: 5 });
    const cover = overhangCover([wall, pin]);
    expect(bodyOverhang(pin, 45, Infinity, cover)).toMatchObject({ areaMm2: 0, steepestDegrees: null });
  });

  it("keeps the figures of a group whose parts stand apart", () => {
    const apart = [box("a", { elevation: 3 }), box("b", { x: 30, elevation: 3 })];
    expect(overhangFigures([group(apart)], 45).areaMm2).toBeCloseTo(200, 6);
    expect(overhangFigures([group(apart, { groupOperation: "bundle" })], 45).areaMm2).toBeCloseTo(200, 6);
  });
});

describe("two bodies whose undersides lie in one plane (gp33-13)", () => {
  it("counts the place both of them cover once", () => {
    const beams = [box("one", { elevation: 3 }), box("two", { x: 5, elevation: 3 })];
    expect(overhangFigures(beams, 45).areaMm2).toBeCloseTo(150, 6);
    expect(overhangFigures([...beams].reverse(), 45).areaMm2).toBeCloseTo(150, 6);
    expect(overhangFigures([group(beams)], 45).areaMm2).toBeCloseTo(150, 6);
    expect(overhangFigures([group(beams, { groupOperation: "bundle" })], 45).areaMm2).toBeCloseTo(150, 6);
  });

  it("still gives a body asked for by itself its whole underside, whichever comes first", () => {
    const beams = [box("one", { elevation: 3 }), box("two", { x: 5, elevation: 3 })];
    for (const list of [beams, [...beams].reverse()]) {
      const cover = overhangCover(list);
      for (const beam of list) expect(bodyOverhang(beam, 45, Infinity, cover)).toMatchObject({ areaMm2: 100, lowestY: 3, steepestDegrees: 90 });
    }
    const pair = group(beams);
    const beside = box("three", { x: -5, elevation: 3 });
    expect(bodyOverhang(pair, 45, Infinity, overhangCover([beside, pair])).areaMm2).toBeCloseTo(150, 6);
  });
});
