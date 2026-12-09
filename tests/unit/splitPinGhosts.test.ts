import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { syncSplitPlane, type SplitConnectorMarks } from "@/components/workplane/viewportScene";
import { modelSplitPlane } from "@/lib/modelSplit";

/**
 * The Split preview's see-through pins (Discussion #2251): each dowel, piece of filament or peg lies through the plane
 * where its ring is, along the plane's normal, as long as it reaches into each half.
 */
describe("syncSplitPlane's see-through pins", () => {
  const splitPlane = modelSplitPlane([[0, 0, 0], [40, 20, 10]], "x", 10)!;
  const points: SplitConnectorMarks["points"] = [[1, 2, 3], [4, 5, 6]];

  function drawn(marks: SplitConnectorMarks | null) {
    const state = { splitLayer: new THREE.Group(), shapeLayer: new THREE.Group(), needsRender: false } as never;
    syncSplitPlane(state, splitPlane, false, [], marks);
    const layer = (state as { splitLayer: THREE.Group }).splitLayer;
    return { ghosts: layer.getObjectByName("SplitPinGhosts"), rings: layer.getObjectByName("SplitConnectorMarks") };
  }

  it("lays a see-through cylinder through the plane at every point, beside the rings", () => {
    const { ghosts, rings } = drawn({ points, radius: 0.975, pin: { radius: 0.875, above: 5.5, below: 5.5 } });
    expect(rings?.children).toHaveLength(4);
    const bodies = (ghosts?.children ?? []).filter((child): child is THREE.Mesh => child instanceof THREE.Mesh);
    expect(bodies).toHaveLength(2);
    expect(ghosts?.children.filter((child) => child instanceof THREE.LineSegments)).toHaveLength(2);
    const normal = new THREE.Vector3(...splitPlane.normal).normalize();
    bodies.forEach((body, index) => {
      // Half in each half: its middle on the plane, its axis along the normal.
      expect(body.position.distanceTo(new THREE.Vector3(...points[index]))).toBeCloseTo(0, 9);
      expect(new THREE.Vector3(0, 1, 0).applyQuaternion(body.quaternion).distanceTo(normal)).toBeCloseTo(0, 9);
      const { radiusTop, height } = (body.geometry as THREE.CylinderGeometry).parameters;
      expect([radiusTop, height]).toEqual([0.875, 11]);
      const material = body.material as THREE.MeshBasicMaterial;
      expect(material.transparent).toBe(true);
      expect(material.opacity).toBeLessThan(0.5);
      expect(material.depthTest).toBe(false);
    });
  });

  it("stands a plug's peg on the plane, into the half the normal points to", () => {
    const { ghosts } = drawn({ points, radius: 2.7, pin: { radius: 2.5, above: 5.7, below: 0 } });
    const body = ghosts?.children.find((child) => child instanceof THREE.Mesh);
    const normal = new THREE.Vector3(...splitPlane.normal).normalize();
    expect(body?.position.clone().sub(new THREE.Vector3(...points[0])).dot(normal)).toBeCloseTo(2.85, 9);
  });

  it("turns each ring and pin onto the plane its point lies on, where the planes of Fit printer face different ways", () => {
    const up: [number, number, number] = [0, 1, 0];
    const { ghosts, rings } = drawn({ points, normals: [[1, 0, 0], up], radius: 0.975, pin: { radius: 0.875, above: 5.5, below: 5.5 } });
    const bodies = (ghosts?.children ?? []).filter((child): child is THREE.Mesh => child instanceof THREE.Mesh);
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(bodies[1].quaternion).distanceTo(new THREE.Vector3(...up))).toBeCloseTo(0, 9);
    const discs = (rings?.children ?? []).filter((child): child is THREE.Mesh => child instanceof THREE.Mesh);
    expect(new THREE.Vector3(0, 0, 1).applyQuaternion(discs[1].quaternion).distanceTo(new THREE.Vector3(...up))).toBeCloseTo(0, 9);
    expect(new THREE.Vector3(0, 0, 1).applyQuaternion(discs[0].quaternion).distanceTo(new THREE.Vector3(1, 0, 0))).toBeCloseTo(0, 9);
  });

  it("draws only the rings where there is no pin, as for magnets", () => {
    expect(drawn({ points, radius: 3, pin: null }).ghosts).toBeUndefined();
    expect(drawn({ points, radius: 3 }).rings?.children).toHaveLength(4);
    expect(drawn({ points: [], radius: 3, pin: { radius: 2.5, above: 5, below: 5 } }).ghosts).toBeUndefined();
  });
});
