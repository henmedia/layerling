import { describe, expect, it } from "vitest";
import { expandBundles, groupedShape } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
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
    expect(grouped.steepest).toEqual({ degrees: 90, id: "group", name: "Group" });
    // The parts of a bundle are taken out of it for this; the figures still name the bundle in the design.
    expect(overhangFigures([group(parts, { groupOperation: "bundle" })], 45).steepest?.id).toBe("group");
    expect(overhangFigures(expandBundles([group(parts, { groupOperation: "bundle" })]), 45).steepest?.id).toBe("group");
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

describe("two bodies whose faces lie in nearly one place (gp33-13, second round)", () => {
  it("counts the underside of a beam that shares it with a body on a breakaway base, in any order", () => {
    for (const x of [0, 5]) {
      const pin = box("pin", { breakawayBase: true, elevation: 0.4 } as Partial<WorkplaneShape>);
      const beam = box("beam", { x, elevation: 0.4 });
      // The pin's own underside is its foot and never counts, so it cannot stand in for the beam's.
      expect(overhangFigures([beam, pin], 45)).toMatchObject({ areaMm2: 100, steepest: { degrees: 90, name: "beam" } });
      expect(overhangFigures([pin, beam], 45)).toMatchObject({ areaMm2: 100, steepest: { degrees: 90, name: "beam" } });
      // A group on a breakaway base is read whole: its foot is the foot of all its parts.
      const footed = group([box("a", { x: -20, elevation: 0.4 }), box("b", { elevation: 0.4 })], { breakawayBase: true } as Partial<WorkplaneShape>);
      expect(overhangFigures([footed, beam], 45).areaMm2).toBeCloseTo(100, 6);
      expect(overhangFigures([group([pin, beam], { groupOperation: "bundle" })], 45).areaMm2).toBeCloseTo(100, 6);
    }
  });

  it("still lets a body on a breakaway base stand in for a face above its foot", () => {
    const pin = box("pin", { breakawayBase: true, elevation: 0.4 } as Partial<WorkplaneShape>);
    const arm = (id: string, patch: Partial<WorkplaneShape> = {}) => box(id, { x: 10, width: 10, elevation: 5, height: 2, ...patch });
    const table = group([box("leg", { elevation: 0.4 }), arm("arm")], { breakawayBase: true } as Partial<WorkplaneShape>);
    expect(overhangFigures([table, arm("other")], 45).areaMm2).toBeCloseTo(100, 6);
    expect(overhangFigures([pin, arm("one"), arm("two")], 45).areaMm2).toBeCloseTo(100, 6);
  });

  it("counts one of two undersides a few thousandths of a millimetre apart", () => {
    for (const apart of [0.0005, 0.0015, 0.005, 0.009]) {
      const beams = [box("one", { elevation: 3 }), box("two", { x: 5, elevation: 3 + apart })];
      expect(overhangFigures(beams, 45).areaMm2).toBeCloseTo(150, 6);
      expect(overhangFigures([...beams].reverse(), 45).areaMm2).toBeCloseTo(150, 6);
    }
    // A film under a box: the box rests on it, however thin it is.
    const film = box("film", { elevation: 3, height: 0.005 });
    expect(overhangFigures([film, box("on it", { elevation: 3.005 })], 45).areaMm2).toBeCloseTo(100, 6);
  });

  it("does not take a point on the side wall of the part below for covered twice over", () => {
    // The pieces of the arm's underside are read at points that lie exactly on the walls of the leg, 1 mm from its middle.
    const leg = box("leg", { width: 2, depth: 6, height: 5 });
    const arm = box("arm", { width: 12, depth: 6, height: 1.5, elevation: 5 });
    expect(overhangFigures([leg, arm], 45).areaMm2).toBeGreaterThanOrEqual(60 - 36 / 64);
  });

  it("keeps the figures of parts printed in place, a tenth of a millimetre apart", () => {
    const pair = [box("low", { elevation: 3 }), box("high", { elevation: 13.1 })];
    expect(overhangFigures(pair, 45).areaMm2).toBeCloseTo(200, 6);
  });

  it("counts undersides a hundredth of a millimetre apart once, at every height", () => {
    for (const elevation of [3, 10, 100, 500]) {
      const pair = [box("low", { elevation }), box("high", { x: 5, elevation: elevation + 0.01 })];
      expect(overhangFigures(pair, 45).areaMm2, `${elevation} mm up`).toBeCloseTo(150, 1);
    }
  });

  it("counts a slope shared with a body on a breakaway base once, also where it starts within the foot", () => {
    const slope = { width: 6, depth: 6, height: 6, rotationZ: 30, elevation: 1.5 } as Partial<WorkplaneShape>;
    const onBase = box("onBase", { ...slope, breakawayBase: true } as Partial<WorkplaneShape>);
    const plain = box("plain", slope);
    expect(overhangFigures([onBase, plain], 45).areaMm2).toBeCloseTo(overhangFigures([plain, onBase], 45).areaMm2, 4);
  });

  it("reads a plain group the same with a cover that names no meshes", () => {
    const pair = group([box("one", { elevation: 3 }), box("two", { x: 5, elevation: 3 })]);
    const cover = overhangCover([pair]);
    expect(bodyOverhang(pair, 45, Infinity, { parts: cover.parts })).toEqual(bodyOverhang(pair, 45, Infinity, cover));
  });
});

describe("a plain group is taken apart in the pass that builds it (gp33-13, second round)", () => {
  const plate = box("plate", { width: 30, depth: 30, height: 3 });
  const letter = box("letter", { elevation: 1, height: 4 });
  const twisted = group([box("t1", { x: 40, width: 6, depth: 6 }), box("t2", { x: 48, width: 6, depth: 6, elevation: 12 })], { id: "twisted", extrudeTwist: 40 } as Partial<WorkplaneShape>);

  it("still tells the other parts apart when one of them is a twisted group", () => {
    const loose = overhangFigures([plate, letter, twisted], 45).areaMm2;
    expect(loose).toBeGreaterThan(30);
    expect(overhangFigures([group([plate, letter, twisted])], 45).areaMm2).toBeCloseTo(loose, 4);
    expect(overhangFigures([group([twisted, plate, letter])], 45).areaMm2).toBeCloseTo(loose, 4);
    expect(overhangFigures([group([group([plate, twisted], { id: "deeper" }), letter])], 45).areaMm2).toBeCloseTo(loose, 4);
  });

  it("builds each part once, as the group's own mesh does", () => {
    let reads = 0;
    // A closed tetrahedron whose corners are counted when they are asked for.
    const corners = [0, 0, 0, 5, 0, 0, 0, 0, 5, 0, 0, 0, 0, 5, 0, 5, 0, 0, 0, 0, 0, 0, 0, 5, 0, 5, 0, 5, 0, 0, 0, 5, 0, 0, 0, 5];
    const importedMesh = { get positions() { reads += 1; return corners; }, baseWidth: 5, baseDepth: 5, baseHeight: 5, triangleCount: 4, sourceFormat: "stl" };
    const part = (id: string, x: number) => ({ ...box(id, { x, width: 5, depth: 5, height: 5 }), kind: "mesh", importedMesh }) as unknown as WorkplaneShape;
    const nested = group([group([part("a", 0), part("b", 20)], { id: "inner" }), part("c", 40)]);
    reads = 0;
    meshForShape(nested);
    const once = reads;
    expect(once).toBeGreaterThan(0);
    reads = 0;
    overhangFigures([nested], 45);
    expect(reads).toBe(once);
  });
});
