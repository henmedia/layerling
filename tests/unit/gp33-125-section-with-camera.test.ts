import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { sectionSvgDocument, sliceMeshContours, type SectionLoop, type SectionMesh } from "@/lib/sectionSvg";
import { sectionFrameFromView, sectionFrameOfCamera, sectionMeshInFrame, sectionMeshMovedOn, sectionPointToFrame, type SectionFrame, type SectionPlaneAxis } from "@/lib/sectionView";

type Vec = { x: number; y: number; z: number };

/** Repeatable numbers from 0 to 1. */
function numbers(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function meshOf(geometry: THREE.BufferGeometry, at: Vec, soup: boolean): SectionMesh {
  const source = soup ? geometry.toNonIndexed() : geometry;
  source.translate(at.x, at.y, at.z);
  const position = source.getAttribute("position");
  const vertices = Array.from({ length: position.count }, (_, index) => [position.getX(index), position.getY(index), position.getZ(index)] as [number, number, number]);
  const corners = source.index ? Array.from(source.index.array) : vertices.map((_, index) => index);
  const faces: [number, number, number][] = [];
  for (let index = 0; index < corners.length; index += 3) faces.push([corners[index], corners[index + 1], corners[index + 2]]);
  return { vertices, faces };
}

/** A camera that looks at `target` from `distance` away, and the frame the view takes from it. */
function cameraFrame(camera: THREE.PerspectiveCamera, target: THREE.Vector3): SectionFrame {
  camera.lookAt(target);
  const forward = camera.getWorldDirection(new THREE.Vector3());
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const { x, y, z } = camera.position;
  return sectionFrameFromView({ x, y, z }, forward, right)!;
}

const svg = (loops: SectionLoop[], axis: SectionPlaneAxis) => sectionSvgDocument([{ name: "body", color: "#ff0000", loops }], axis, 0, "cut")?.svg ?? "none";

describe("package 125: a cut that moves with the camera", () => {
  it("cuts the same outlines from the mesh turned once as from the mesh moved at every zoom and pan step", () => {
    const random = numbers(125);
    const makers = [
      () => new THREE.BoxGeometry(20, 30, 10),
      () => new THREE.SphereGeometry(15, 40, 24),
      () => new THREE.TorusGeometry(12, 4, 16, 40),
      () => new THREE.TorusKnotGeometry(12, 3, 160, 16),
      () => new THREE.CylinderGeometry(8, 12, 25, 48, 3),
    ];
    let compared = 0;
    let outlines = 0;
    let texts = 0;
    let worst = 0;
    for (const away of [0, 250, 20_000]) {
      for (const make of makers) {
        for (const soup of [false, true]) {
          const at = { x: (random() - 0.5) * 2 * away, y: random() * away, z: (random() - 0.5) * 2 * away };
          const mesh = meshOf(make(), at, soup);
          const plain = { ...mesh };
          const target = new THREE.Vector3(at.x, at.y, at.z);
          const camera = new THREE.PerspectiveCamera(50, 1.5, 0.1, 100_000);
          camera.position.copy(target).add(new THREE.Vector3(random() - 0.5, random() * 0.8 + 0.1, random() - 0.5).setLength(80 + random() * 200));
          for (let step = 0; step < 12; step += 1) {
            // A zoom step, then a pan step.
            if (step % 2) camera.position.lerp(target, random() * 0.2 - 0.1);
            else {
              const by = new THREE.Vector3(random() * 8 - 4, random() * 8 - 4, 0).applyQuaternion(camera.quaternion);
              camera.position.add(by);
              target.add(by);
            }
            const frame = cameraFrame(camera, target);
            for (const axis of ["x", "y", "z"] as const) {
              const middle = sectionPointToFrame([at.x, at.y, at.z], frame)[axis === "x" ? 0 : axis === "y" ? 1 : 2];
              const offset = middle + random() * 16 - 8;
              const before = sliceMeshContours(sectionMeshInFrame(plain, { ...frame }), axis, offset);
              const now = sliceMeshContours(sectionMeshInFrame(mesh, sectionFrameOfCamera(frame)), axis, offset);
              compared += 1;
              outlines += before.length;
              expect(now.map((loop) => [loop.closed, loop.points.length])).toEqual(before.map((loop) => [loop.closed, loop.points.length]));
              before.forEach((loop, index) => loop.points.forEach((point, k) => {
                worst = Math.max(worst, Math.abs(point.u - now[index].points[k].u), Math.abs(point.v - now[index].points[k].v));
              }));
              if (svg(now, axis) !== svg(before, axis)) texts += 1;
            }
          }
        }
      }
    }
    expect(compared).toBe(1080);
    expect(outlines).toBeGreaterThan(1000);
    expect(worst).toBeLessThan(1e-9);
    expect(texts).toBe(0);
  });

  it("turns and welds the mesh once while only the camera's place changes, and anew when the view turns", () => {
    const mesh = meshOf(new THREE.SphereGeometry(15, 20, 12), { x: 0, y: 15, z: 0 }, true);
    const camera = new THREE.PerspectiveCamera(50, 1.5, 0.1, 1000);
    const target = new THREE.Vector3(3, 11, -2);
    camera.position.set(71, 53, 97);
    const first = sectionMeshInFrame(mesh, sectionFrameOfCamera(cameraFrame(camera, target)));
    expect(sectionMeshMovedOn(first)).toBeNull();
    for (let step = 0; step < 40; step += 1) {
      camera.position.lerp(target, 0.013);
      const frame = sectionFrameOfCamera(cameraFrame(camera, target))!;
      const zoomed = sectionMeshInFrame(mesh, frame);
      expect(sectionMeshMovedOn(zoomed)?.moved).toBe(first);
      if (step % 10 === 0) expect(zoomed.vertices[7]).toEqual(sectionPointToFrame(mesh.vertices[7], frame));
    }
    camera.position.set(-71, 53, 97);
    expect(sectionMeshMovedOn(sectionMeshInFrame(mesh, sectionFrameOfCamera(cameraFrame(camera, target))))).toBeNull();
  });

  it("leaves every other frame to the mesh moved into it, as before", () => {
    const mesh = meshOf(new THREE.BoxGeometry(20, 20, 20), { x: 0, y: 10, z: 0 }, false);
    const at = (y: number) => sectionFrameFromView({ x: 0, y, z: 0 }, { x: 0, y: 1, z: 0.3 }, { x: 1, y: 0, z: 0 })!;
    sectionMeshInFrame(mesh, sectionFrameOfCamera(at(0)));
    expect(sectionMeshMovedOn(sectionMeshInFrame(mesh, at(5)))).toBeNull();
    expect(sectionMeshMovedOn(sectionMeshInFrame(mesh, sectionFrameOfCamera(at(7))))).toBeNull();
  });
});
