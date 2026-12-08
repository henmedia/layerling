import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { resizeHandlesSeenEndOn } from "@/components/workplane/viewportTransformOverlays";

// #2301: in a straight front or side view the corners stand on the side handles and were picked by mistake.
const xAxis = new THREE.Vector3(1, 0, 0);
const zAxis = new THREE.Vector3(0, 0, 1);
const keys = (sight: THREE.Vector3) => [...resizeHandlesSeenEndOn(sight, xAxis, zAxis)].sort();

describe("resizeHandlesSeenEndOn", () => {
  it("leaves every handle in a view from above or at an angle", () => {
    expect(keys(new THREE.Vector3(0, -1, 0))).toEqual([]);
    expect(keys(new THREE.Vector3(1, -1, -1))).toEqual([]);
    expect(keys(new THREE.Vector3(0.5, 0, -1))).toEqual([]);
  });

  it("takes the corners and the near and far handles away in a front view", () => {
    expect(keys(new THREE.Vector3(0, 0, -1))).toEqual(["far-left", "far-mid", "far-right", "near-left", "near-mid", "near-right"]);
    // A few degrees off still counts.
    expect(keys(new THREE.Vector3(0.1, -0.1, -1))).toEqual(["far-left", "far-mid", "far-right", "near-left", "near-mid", "near-right"]);
  });

  it("takes the corners and the left and right handles away in a side view", () => {
    expect(keys(new THREE.Vector3(-1, 0, 0))).toEqual(["far-left", "far-right", "left-mid", "near-left", "near-right", "right-mid"]);
  });

  it("follows a turned body's own axes", () => {
    const turnedX = new THREE.Vector3(1, 0, 1).normalize();
    const turnedZ = new THREE.Vector3(-1, 0, 1).normalize();
    expect([...resizeHandlesSeenEndOn(new THREE.Vector3(0, 0, -1), turnedX, turnedZ)]).toEqual([]);
    expect([...resizeHandlesSeenEndOn(new THREE.Vector3(1, 0, -1), turnedX, turnedZ)].sort()).toContain("near-mid");
  });
});
