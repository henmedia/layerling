import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { HOLE_OVERSHOOT, isRoundWallFace, readHolePatternFace, readPerforableFace } from "@/lib/holePatternShapes";
import { quaternionForShape } from "@/lib/geometryRotation";
import { magnetPocketMeasures, normalizeMagnetPocketSpec } from "@/lib/magnetPocket";
import { makeMagnetPocketHole } from "@/lib/magnetPocketGeometry";
import { stencilBridgeBase } from "@/lib/stencilBridgeTool";
import { THREAD_INSERT_SIZES } from "@/lib/threadInsert";
import { makeThreadInsertHole, measureThreadInsert, roundWallRimSag } from "@/lib/threadInsertGeometry";
import type { WorkplaneShape } from "@/types/layerling";

/** World triangles of an upright cylinder of radius r and height h standing on y = 0, round the y axis. */
function cylinderTriangles(r: number, h: number) {
  const geometry = new THREE.CylinderGeometry(r, r, h, 192, 1).toNonIndexed();
  geometry.translate(0, h / 2, 0);
  return Array.from(geometry.getAttribute("position").array as Float32Array);
}

function boxTriangles(w: number, h: number, d: number) {
  const geometry = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  geometry.translate(0, h / 2, 0);
  return Array.from(geometry.getAttribute("position").array as Float32Array);
}

function sideOf(radius: number, height: number) {
  const read = readHolePatternFace(cylinderTriangles(radius, height), { x: radius, y: height / 2, z: 0 }, { x: 1, y: 0, z: 0 });
  if (!read.ok || !isRoundWallFace(read.face)) throw new Error("no round wall");
  return read.face;
}

/** The hole's foot and top along its own up axis, as x (the wall's normal points along +x here). */
function footAndTop(hole: WorkplaneShape) {
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(hole));
  const centre = new THREE.Vector3(hole.x, (hole.elevation ?? 0) + hole.height / 2, hole.z);
  return { up, foot: centre.clone().addScaledVector(up, -hole.height / 2), top: centre.clone().addScaledVector(up, hole.height / 2) };
}

describe("round 30 #8: insert and magnet pockets on a round wall count their depth from the wall at the rim", () => {
  it("roundWallRimSag is the wall's fall at the rim on the outside of a cylinder, 0 on a flat face", () => {
    const face = sideOf(7.5, 30);
    const expected = 7.5 - Math.sqrt(7.5 * 7.5 - 4 * 4);
    expect(roundWallRimSag(face, 4)).toBeCloseTo(expected, 2);
    const flat = readPerforableFace(boxTriangles(40, 20, 30), { x: 0, y: 20, z: 0 }, { x: 0, y: 1, z: 0 });
    if (!flat.ok) throw new Error("no face");
    expect(roundWallRimSag(flat.face, 4)).toBe(0);
  });

  it("makes the magnet pocket deeper by the sag, so the magnet sits in all round", () => {
    const face = sideOf(7.5, 30);
    const spec = normalizeMagnetPocketSpec({ diameter: 8, height: 3, gap: 0.1, well: false });
    const measures = magnetPocketMeasures(spec);
    const sag = roundWallRimSag(face, measures.pocketDiameter / 2);
    expect(sag).toBeGreaterThan(1);
    const hole = makeMagnetPocketHole(face, spec);
    expect(hole.height).toBeCloseTo(measures.totalDepth + sag + HOLE_OVERSHOOT, 6);
    const { up, foot, top } = footAndTop(hole);
    expect(up.x).toBeCloseTo(1, 3);
    // Crown of the wall at x = R (a hair less for the facets): the foot lies totalDepth below the rim, sag below that.
    const crown = face.workplane.origin.x;
    expect(foot.x).toBeCloseTo(crown - measures.totalDepth - sag, 4);
    expect(top.x).toBeCloseTo(crown + HOLE_OVERSHOOT, 4);
  });

  it("the counterbore pocket's head also reaches down by the sag", () => {
    const face = sideOf(10, 30);
    const spec = normalizeMagnetPocketSpec({ diameter: 6, height: 2, gap: 0.1, well: true });
    const measures = magnetPocketMeasures(spec);
    const sag = roundWallRimSag(face, measures.pocketDiameter / 2);
    const hole = makeMagnetPocketHole(face, spec);
    expect(hole.kind).toBe("counterbore");
    expect(hole.screwHoleHeadDepth).toBeCloseTo(measures.pocketDepth + sag + HOLE_OVERSHOOT, 6);
    expect(hole.height).toBeCloseTo(measures.totalDepth + sag + HOLE_OVERSHOOT, 6);
  });

  it("makes the insert hole its length below the rim, and the check asks for that much behind the middle", () => {
    const face = sideOf(10, 30);
    const m4 = THREAD_INSERT_SIZES.find((spec) => spec.name === "M4")!;
    const sag = roundWallRimSag(face, m4.d3 / 2);
    const hole = makeThreadInsertHole(face, m4);
    expect(hole.height).toBeCloseTo(m4.L + sag + HOLE_OVERSHOOT, 6);
    const measured = measureThreadInsert(face, m4);
    // A solid cylinder: in the middle the chord is the diameter; the deeper middle of the hole uses up `sag` of it.
    expect(measured.materialDepth).toBeLessThan(2 * face.round.radius - sag + 0.05);
  });

  it("a flat face is unchanged", () => {
    const flat = readPerforableFace(boxTriangles(40, 20, 30), { x: 0, y: 20, z: 0 }, { x: 0, y: 1, z: 0 });
    if (!flat.ok) throw new Error("no face");
    const spec = normalizeMagnetPocketSpec({ diameter: 8, height: 3, gap: 0.1, well: false });
    expect(makeMagnetPocketHole(flat.face, spec).height).toBeCloseTo(magnetPocketMeasures(spec).totalDepth + HOLE_OVERSHOOT, 6);
  });
});

describe("round 30 #10: the stencil tool does not take apart a group with a deform", () => {
  const part = (id: string, extra: Partial<WorkplaneShape> = {}) => ({
    id, name: id, kind: "box", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 2, size: 10, rotation: 0, color: "#888888", ...extra,
  }) as WorkplaneShape;
  const group = (extra: Partial<WorkplaneShape> = {}) => part("g", {
    groupOperation: "group",
    groupedShapes: [part("plate"), part("bridge", { stencilBridge: true, width: 1 })],
    ...extra,
  });

  it("opens a plain group the tool made, without its bridges", () => {
    const { base, replaced } = stencilBridgeBase([group()]);
    expect(replaced).toBe(1);
    expect(base).toHaveLength(1);
  });

  it("keeps a twisted group whole", () => {
    const twisted = group({ extrudeTwist: 30 });
    const { base, replaced } = stencilBridgeBase([twisted]);
    expect(replaced).toBe(0);
    expect(base).toEqual([twisted]);
  });
});
