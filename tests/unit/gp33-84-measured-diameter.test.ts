import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { rebuildShapes } from "@/components/workplane/viewportShapeObjects";
import { tapeSegmentLengths, type TapeModel, type ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

const post = { id: "post", name: "post", kind: "cylinder", color: "#d41721", x: 5, z: 3, elevation: 0, size: 20, width: 30, depth: 30, height: 20, rotation: 0, sides: 48 } as WorkplaneShape;

/** What layerling_measurements answers for the edge along `turns` of the post's rim, its last corner left out where `open`. */
function measured(turns: number, open = false) {
  const steps = Math.round(48 * turns);
  const rim = Array.from({ length: steps + (open ? 0 : 1) }, (_, index): [number, number, number] => {
    const angle = (index / 48) * 2 * Math.PI;
    return [Math.cos(angle) / 2, 0.5, Math.sin(angle) / 2];
  });
  const at = (id: string, normalized: [number, number, number]) => ({ id, x: 0, y: 0, z: 0, attachment: { shapeId: "post", normalized } });
  const model: TapeModel = {
    points: [at("a", rim[0]), at("b", rim[rim.length - 1])],
    segments: [{ id: "rim", startId: "a", endId: "b", edge: { key: "rim", shapeId: "post", normalizedPoints: rim } }, { id: "across", startId: "a", endId: "b" }],
    startPointId: null,
    hover: null,
  };
  const state = { scene: new THREE.Scene(), shapeLayer: new THREE.Group(), helperLayer: new THREE.Group(), shapeRecords: new Map(), sectionPlane: null, officialShapeLayerActive: false, needsRender: false } as unknown as ThreeState;
  rebuildShapes(state, [post], []);
  return tapeSegmentLengths(state, model);
}
const side = 30 * Math.sin(Math.PI / 48);

describe("gp33-84: a measured round edge says over the bridge what its label says in the view", () => {
  it("gp33-84 a whole circle its diameter, and the length once round", () => {
    for (const open of [false, true]) {
      const [rim] = measured(1, open);
      expect(rim).toEqual({ id: "rim", length: expect.closeTo(48 * side, 2), diameter: 30 });
    }
  });

  it("gp33-84 an arc its radius", () => {
    expect(measured(0.25)[0]).toEqual({ id: "rim", length: expect.closeTo(12 * side, 2), radius: 15 });
  });

  it("gp33-84 a measurement between two points neither", () => {
    expect(measured(0.25)[1]).toEqual({ id: "across", length: expect.closeTo(15 * Math.SQRT2, 2) });
  });
});
