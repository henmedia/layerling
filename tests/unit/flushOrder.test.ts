// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { pickShapeAt, RENDER_LAYER_SHAPES } from "@/components/workplane/viewportPicking";
import { createShapeObject, shapeSurfacePolygonOffset } from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { flushDepthRanks } from "@/lib/flushOrder";
import type { WorkplaneShape } from "@/types/layerling";

/* Which of two flush faces is in front, for the drawing and for the press (Discussion #2406). */

function box(id: string, size: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, size, width: size, depth: size, height: size, rotation: 0, ...extra } as WorkplaneShape;
}

const none = new Set<string>();

describe("flushDepthRanks", () => {
  it("puts the smaller of two touching bodies in front, whatever the list order", () => {
    const small = box("small", 10);
    const big = box("big", 20);
    for (const shapes of [[big, small], [small, big]]) {
      const ranks = flushDepthRanks(shapes, none, 4);
      expect(ranks.get("small")).toBe(0);
      expect(ranks.get("big")).toBe(1);
    }
  });

  it("leaves bodies that touch nothing at step 0", () => {
    const ranks = flushDepthRanks([box("a", 10), box("b", 20, { x: 100 })], none, 4);
    expect([ranks.get("a"), ranks.get("b")]).toEqual([0, 0]);
  });

  it("never gives two touching bodies the same step along a long row", () => {
    const row = Array.from({ length: 12 }, (_, i) => box(`t${i}`, 10, { x: i * 10 }));
    const ranks = flushDepthRanks(row, none, 4);
    for (let i = 1; i < row.length; i += 1) expect(ranks.get(`t${i}`)).not.toBe(ranks.get(`t${i - 1}`));
    for (const rank of ranks.values()) expect(rank).toBeLessThan(4);
  });

  it("keeps the selected step for only one of two selected flush bodies", () => {
    const shapes = [box("big", 20), box("small", 10)];
    const ranks = flushDepthRanks(shapes, new Set(["big", "small"]), 4);
    const units = shapes.map((shape) => shapeSurfacePolygonOffset(false, true, ranks.get(shape.id)).polygonOffsetUnits);
    expect(units).toEqual([1, -1]);
  });

  it("parts of a selected group do not all take the selected step", () => {
    const group = box("group", 20, { kind: "group", groupOperation: "bundle", groupedShapes: [box("a", 20), box("b", 20)] } as Partial<WorkplaneShape>);
    const object = createShapeObject(group, true, () => undefined);
    const units: number[] = [];
    object.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.shapeSurface) units.push((child.material as THREE.MeshStandardMaterial).polygonOffsetUnits);
    });
    expect(units).toHaveLength(2);
    expect(new Set(units).size).toBe(2);
  });
});

describe("a press where faces lie flush", () => {
  function scene(shapes: WorkplaneShape[]) {
    const shapeLayer = new THREE.Group();
    shapes.forEach((shape) => {
      const size = shape.width as number;
      // Both tops at y = 20: the same spot along the ray.
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshBasicMaterial());
      mesh.position.set(0, 20 - size / 2, 0);
      mesh.userData.shapeId = shape.id;
      mesh.layers.set(RENDER_LAYER_SHAPES);
      mesh.updateMatrixWorld(true);
      shapeLayer.add(mesh);
    });
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.set(0, 100, 0.001);
    camera.lookAt(0, 20, 0);
    camera.updateMatrixWorld(true);
    return {
      renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) } },
      pointer: new THREE.Vector2(),
      raycaster: new THREE.Raycaster(),
      camera,
      shapeLayer,
      sectionPlane: null,
    } as unknown as ThreeState;
  }

  it("means the smaller body at every pixel, in either list order", () => {
    const shapes = [box("big", 20), box("small", 10)];
    for (const order of [shapes, [...shapes].reverse()]) {
      const state = scene(order);
      for (let x = 190; x <= 210; x += 5) expect(pickShapeAt(state, order, x, 203)).toBe("small");
    }
  });

  it("still means the selected body", () => {
    const shapes = [box("big", 20), box("small", 10)];
    expect(pickShapeAt(scene(shapes), shapes, 200, 203, "mouse", ["big"])).toBe("big");
  });
});
