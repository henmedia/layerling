import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { groupDraggedByFrame, rayLeavesFrame } from "@/lib/frameGrab";
import type { WorkplaneShape } from "@/types/layerling";

const part = (id: string, extra: Partial<WorkplaneShape> = {}) => ({ id, name: id, kind: "box", color: "#000000", x: 0, z: 0, size: 4, height: 4, rotation: 0, ...extra }) as WorkplaneShape;
const group = (extra: Partial<WorkplaneShape> = {}) => part("g", { kind: "mesh", groupedShapes: [part("a"), part("b")], ...extra });

// 60 x 40 mm on the plate, 10 mm high, turned by 30 degrees.
const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 6);
const frame = {
  center: new THREE.Vector3(100, 5, -20),
  xAxis: new THREE.Vector3(1, 0, 0).applyQuaternion(turn),
  yAxis: new THREE.Vector3(0, 1, 0),
  zAxis: new THREE.Vector3(0, 0, 1).applyQuaternion(turn),
  width: 60, height: 10, depth: 40,
};
const spot = (x: number, y: number, z: number) => frame.center.clone().addScaledVector(frame.xAxis, x).addScaledVector(frame.yAxis, y).addScaledVector(frame.zAxis, z);
const through = (from: THREE.Vector3, to: THREE.Vector3) => new THREE.Ray(from.clone(), to.clone().sub(from).normalize());

describe("a selected group held between its parts (Discussion #3027)", () => {
  it("is one group or bundle, alone, visible and not locked", () => {
    const loose = part("c");
    expect(groupDraggedByFrame([group(), loose], ["g"])?.id).toBe("g");
    expect(groupDraggedByFrame([group({ groupOperation: "bundle" })], ["g"])?.id).toBe("g");
    expect(groupDraggedByFrame([group(), loose], [])).toBeNull();
    expect(groupDraggedByFrame([group(), loose], ["c"])).toBeNull();
    expect(groupDraggedByFrame([group(), loose], ["g", "c"])).toBeNull();
    expect(groupDraggedByFrame([group({ locked: true })], ["g"])).toBeNull();
    expect(groupDraggedByFrame([group({ hidden: true })], ["g"])).toBeNull();
    expect(groupDraggedByFrame([loose], ["gone"])).toBeNull();
  });

  it("is held on the ground when seen from above", () => {
    const at = rayLeavesFrame(frame, through(spot(10, 200, 30), spot(12, -5, -4)))!;
    expect(at.distanceTo(spot(12, -5, -4))).toBeLessThan(1e-6);
    expect(at.y).toBeCloseTo(0, 6);
  });

  it("is held at the far side of its box when seen flat, not on the plate far behind", () => {
    const at = rayLeavesFrame(frame, through(spot(0, 0, 300), spot(0, -1, -20)))!;
    expect(at.distanceTo(spot(0, -1, -20))).toBeLessThan(1e-6);
    // Level with the plate, where the ray never meets it.
    expect(rayLeavesFrame(frame, new THREE.Ray(spot(5, 2, 300), frame.zAxis.clone().negate()))!.distanceTo(spot(5, 2, -20))).toBeLessThan(1e-6);
  });

  it("is not held beside its box, however it is turned", () => {
    expect(rayLeavesFrame(frame, through(spot(31, 200, 0), spot(31, -5, 0)))).toBeNull();
    // Inside the box along the plate's axes, but outside the turned one.
    expect(rayLeavesFrame(frame, new THREE.Ray(spot(29, 100, 21), new THREE.Vector3(0, -1, 0)))).toBeNull();
    expect(rayLeavesFrame(frame, new THREE.Ray(spot(29, 100, 19), new THREE.Vector3(0, -1, 0)))).not.toBeNull();
    // Behind the camera.
    expect(rayLeavesFrame(frame, new THREE.Ray(spot(0, 100, 0), new THREE.Vector3(0, 1, 0)))).toBeNull();
  });
});
