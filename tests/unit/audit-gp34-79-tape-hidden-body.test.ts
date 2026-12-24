import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { rebuildShapes } from "@/components/workplane/viewportShapeObjects";
import { protractorFaceNormalWorld, protractorReading, type ProtractorModel } from "@/components/workplane/viewportProtractor";
import { tapeEdgeWorldPoints, tapePointWorld, tapeSegmentLengths, type TapeModel, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { roundEdgeMeasure } from "@/lib/tapeCircle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A measurement hangs on its body. Hidden, a body is not drawn, and the measurement jumped back to where the body stood
 * when it was measured: moved 30 mm since, two bodies 60 mm apart read 30, on screen and for MCP. The places are worked
 * out here by hand from the body's position, size, turn and mirror, without the view.
 */

const body = (id: string, more: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...more,
});

function viewState() {
  return {
    scene: new THREE.Scene(),
    shapeLayer: new THREE.Group(),
    helperLayer: new THREE.Group(),
    shapeRecords: new Map(),
    sectionPlane: null,
    officialShapeLayerActive: false,
    needsRender: false,
  } as unknown as ThreeState;
}

/** Where a place on a body (parts of its size from the middle) is in the room: mirrored, then turned z, y, x, then set down. */
function placeByHand(shape: WorkplaneShape, [u, v, w]: [number, number, number]) {
  const rad = (degrees = 0) => (degrees * Math.PI) / 180;
  let [x, y, z] = [u * shape.width! * (shape.mirrorX ? -1 : 1), v * shape.height * (shape.mirrorY ? -1 : 1), w * shape.depth! * (shape.mirrorZ ? -1 : 1)];
  const [a, b, c] = [rad(shape.rotationX), rad(shape.rotation), rad(shape.rotationZ)];
  [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
  [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  return new THREE.Vector3(x + shape.x, y + (shape.elevation ?? 0) + shape.height / 2, z + shape.z);
}

const corner: [number, number, number] = [0.5, 0.5, 0.5];
const start = body("a");
const other = body("b", { x: 40 });
const point = (id: string, shape: WorkplaneShape, normalized: [number, number, number]) => {
  const place = placeByHand(shape, normalized);
  return { id, x: place.x, y: place.y, z: place.z, attachment: { shapeId: shape.id, normalized } };
};
const model: TapeModel = {
  points: [point("p1", start, corner), point("p2", other, corner)],
  segments: [{ id: "s1", startId: "p1", endId: "p2" }],
  startPointId: null,
  hover: null,
};
const changed = body("b", { x: 70, z: -12, elevation: 5, width: 33, depth: 14, height: 9, rotationX: 25, rotation: 40, rotationZ: -65, mirrorX: true, mirrorZ: true });

describe("a measurement stays on its body while the body is hidden", () => {
  it.each([
    ["moved", { ...other, x: 70 }],
    ["moved, resized, turned about all three axes and mirrored", changed],
  ])("keeps its length when the body was %s and is then hidden", (_what, now) => {
    const state = viewState();
    rebuildShapes(state, [start, other], []);
    expect(tapeSegmentLengths(state, model)[0].length).toBe(40);

    const wanted = placeByHand(start, corner).distanceTo(placeByHand(now, corner));
    rebuildShapes(state, [start, now], []);
    expect(tapeSegmentLengths(state, model)[0].length).toBeCloseTo(wanted, 3);
    rebuildShapes(state, [start, { ...now, hidden: true }], []);
    expect(tapeSegmentLengths(state, model)[0].length).toBeCloseTo(wanted, 3);
    expect(tapePointWorld(state, model.points[1]).distanceTo(placeByHand(now, corner))).toBeLessThan(1e-6);
    // Moved while hidden (Undo, or the other end's body moved along): the measurement goes with it.
    rebuildShapes(state, [start, { ...now, x: now.x + 7, hidden: true }], []);
    expect(tapePointWorld(state, model.points[1]).x).toBeCloseTo(placeByHand(now, corner).x + 7, 6);
    // Shown again, nothing is left of the hidden body's place.
    rebuildShapes(state, [start, other], []);
    expect(tapeSegmentLengths(state, model)[0].length).toBe(40);
  });

  it("keeps it while the edge tools draw the bodies in their own way", () => {
    const state = viewState();
    rebuildShapes(state, [start, { ...other, x: 70 }], []);
    rebuildShapes(state, [start, { ...other, x: 70 }], [], true);
    expect(state.shapeRecords.size).toBe(0);
    expect(tapeSegmentLengths(state, model)[0].length).toBe(70);
  });

  it("keeps a round edge's diameter and length", () => {
    const ring = Array.from({ length: 49 }, (_, index): [number, number, number] => {
      const angle = (index / 48) * 2 * Math.PI;
      return [Math.cos(angle) / 2, 0.5, Math.sin(angle) / 2];
    });
    const post = body("post", { kind: "cylinder", sides: 48, width: 20, depth: 20 });
    const edge = { key: "rim", shapeId: "post", normalizedPoints: ring };
    const round: TapeModel = { points: [point("r1", post, ring[0]), point("r2", post, ring[48])], segments: [{ id: "rim", startId: "r1", endId: "r2", edge }], startPointId: null, hover: null };
    const around = 48 * 2 * 15 * Math.sin(Math.PI / 48);
    const state = viewState();
    rebuildShapes(state, [{ ...post, width: 30, depth: 30, hidden: true }], []);
    expect(tapeSegmentLengths(state, round)[0].length).toBeCloseTo(around, 2);
    expect(roundEdgeMeasure(tapeEdgeWorldPoints(state, edge))?.diameter).toBeCloseTo(30, 6);
  });

  it("keeps the angle between two faces when one body was turned and hidden", () => {
    const turned = { ...other, rotation: 30 };
    const faces: ProtractorModel = {
      kind: "faces", points: [], hoverPoint: null, hoverFace: null, view: null,
      faces: [
        { point: point("f1", start, [0.5, 0, 0]), normal: [1, 0, 0], worldNormal: [1, 0, 0] },
        { point: point("f2", other, [0.5, 0, 0]), normal: [1, 0, 0], worldNormal: [1, 0, 0] },
      ],
    } as unknown as ProtractorModel;
    const state = viewState();
    rebuildShapes(state, [start, turned], []);
    const shown = protractorReading(state, faces);
    rebuildShapes(state, [start, { ...turned, hidden: true }], []);
    expect(protractorReading(state, faces)).toEqual(shown);
    // Turned 30 degrees about the vertical, the face to the right looks to cos 30 / 0 / -sin 30.
    const normal = protractorFaceNormalWorld(state, faces.faces[1]);
    expect([normal.x, normal.y, normal.z].map((value) => Math.round(value * 1e6) / 1e6)).toEqual([0.866025, 0, -0.5]);
  });

  it("leaves a point on a deleted body where it was", () => {
    const state = viewState();
    rebuildShapes(state, [start, { ...other, x: 70, hidden: true }], []);
    rebuildShapes(state, [start], []);
    expect(tapePointWorld(state, model.points[1]).x).toBe(50);
  });
});
