// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createShapeObject, partsResourceKey } from "@/components/workplane/viewportShapeObjects";
import { cutPreviewBodiesNearHoles } from "@/components/workplane/renderFrame";
import { creaseEdgePositions } from "@/components/workplane/viewportPointPick";
import { fastEdgesGeometry } from "@/lib/fastEdgesGeometry";
import type { WorkplaneShape } from "@/types/layerling";

// Round 40 (Antigravity), fork E: the 3D view's edge lines, cut preview, parts key and crease edges.

const base = { name: "part", color: "#d41721", x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 };
const shape = (overrides: Partial<WorkplaneShape>) => ({ ...base, id: "s", kind: "box", size: 20, width: 20, depth: 20, height: 20, ...overrides }) as WorkplaneShape;

describe("8: edge lines take no ray", () => {
  it("a ray through a cone's edge lines meets only its surface", () => {
    const object = createShapeObject(shape({ kind: "cone" }), true, () => undefined, false);
    object.updateMatrixWorld(true);
    const lines: THREE.Object3D[] = [];
    object.traverse((child) => { if (child instanceof THREE.Line) lines.push(child); });
    expect(lines.length).toBeGreaterThan(0);
    // Just inside the base rim: within the line threshold of the rim's edge line.
    const raycaster = new THREE.Raycaster(new THREE.Vector3(9.7, 50, 0), new THREE.Vector3(0, -1, 0));
    raycaster.params.Line = { threshold: 1.15 };
    raycaster.layers.enableAll();
    const hits = raycaster.intersectObject(object, true);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((hit) => hit.object instanceof THREE.Mesh)).toBe(true);
    // With the lines' own raycast back, the same ray meets them: the test would fail on the old code.
    lines.forEach((line) => { line.raycast = THREE.Line.prototype.raycast; });
    expect(raycaster.intersectObject(object, true).some((hit) => hit.object instanceof THREE.Line)).toBe(true);
  });
});

describe("15: the cut preview draws only bodies that share pixels with a hole", () => {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
  camera.position.set(0, 0, 100);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const box = (x: number, z = 0, size = 10) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size));
    mesh.position.set(x, 0, z);
    const group = new THREE.Group();
    group.add(mesh);
    group.updateMatrixWorld(true);
    return group;
  };
  const size = new THREE.Vector2(800, 800);

  it("keeps a body under the hole and one in front of it, leaves one beside it", () => {
    const hole = box(0, 0, 4);
    const around = box(0);
    const inFront = box(0, 30);
    const beside = box(40);
    const kept = cutPreviewBodiesNearHoles([around, inFront, beside], [hole], camera, size);
    expect(kept).toEqual([around, inFront]);
  });

  it("keeps a body reaching behind the camera", () => {
    const hole = box(0, 0, 4);
    const behind = box(60, 100, 30);
    expect(cutPreviewBodiesNearHoles([behind], [hole], camera, size)).toEqual([behind]);
  });
});

describe("25: the parts key", () => {
  const text = "x".repeat(50_000);
  it("stays the same for the same long text in a new list and changes with it", () => {
    const first = partsResourceKey([shape({ cadBrep: text } as Partial<WorkplaneShape>)]);
    const again = partsResourceKey([shape({ cadBrep: `${text}` } as Partial<WorkplaneShape>)]);
    const changed = partsResourceKey([shape({ cadBrep: `${text.slice(1)}y` } as Partial<WorkplaneShape>)]);
    const recoloured = partsResourceKey([shape({ cadBrep: text, color: "#00ff00" } as Partial<WorkplaneShape>)]);
    expect(again).toBe(first);
    expect(changed).not.toBe(first);
    expect(recoloured).not.toBe(first);
  });
});

describe("32: crease edges", () => {
  it("are the 25° edges, worked out once per geometry", () => {
    const geometry = new THREE.CylinderGeometry(5, 5, 10, 24);
    const positions = creaseEdgePositions(geometry);
    const expected = fastEdgesGeometry(geometry, 25).getAttribute("position").array;
    expect(Array.from(positions ?? [])).toEqual(Array.from(expected));
    expect(creaseEdgePositions(geometry)).toBe(positions);
  });
});
