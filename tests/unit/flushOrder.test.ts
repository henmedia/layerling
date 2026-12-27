// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { pickLayFlatFace, pickPaintFace, pickShapeAt, pickShapeIdAt, RENDER_LAYER_SHAPES, shapesUnderPointer } from "@/components/workplane/viewportPicking";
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

  it("never gives two overlapping bodies the same step along a long row", () => {
    const row = Array.from({ length: 12 }, (_, i) => box(`t${i}`, 10, { x: i * 8 }));
    const ranks = flushDepthRanks(row, none, 4);
    for (let i = 1; i < row.length; i += 1) expect(ranks.get(`t${i}`)).not.toBe(ranks.get(`t${i - 1}`));
    for (const rank of ranks.values()) expect(rank).toBeLessThan(4);
  });

  it("counts overlap, not mere contact: a plate with four touching tiles inlaid stays behind all of them", () => {
    const plate = box("plate", 100);
    const tiles = Array.from({ length: 4 }, (_, i) => box(`tile${i}`, 10, { x: i * 10 - 20, elevation: 90 }));
    const ranks = flushDepthRanks([plate, ...tiles], none, 4);
    for (const tile of tiles) expect(ranks.get(tile.id)).toBe(0);
    expect(ranks.get("plate")).toBe(1);
  });

  it("puts a body behind every step the parts of a smaller bundle take", () => {
    const bundle = box("bundle", 10, { kind: "group", groupOperation: "bundle", groupedShapes: [box("a", 10), box("b", 10)] } as Partial<WorkplaneShape>);
    const big = box("big", 30);
    for (const selected of [none, new Set(["bundle"])]) {
      const ranks = flushDepthRanks([bundle, big], selected, 4);
      const units: number[] = [];
      for (const shape of [bundle, big]) {
        createShapeObject(shape, selected.has(shape.id), () => undefined, true, undefined, ranks.get(shape.id)).traverse((child) => {
          if (child instanceof THREE.Mesh && child.userData.shapeSurface) units.push((child.material as THREE.MeshStandardMaterial).polygonOffsetUnits);
        });
      }
      expect(units).toHaveLength(3);
      expect(new Set(units).size).toBe(3);
    }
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

  it("means the same body for a double click, the brush and the list under the pointer", () => {
    const shapes = [box("big", 20), box("small", 10)];
    const state = scene(shapes);
    state.shapeRecords = new Map(shapes.map((shape) => [shape.id, { shape }])) as unknown as ThreeState["shapeRecords"];
    expect(pickShapeIdAt(state, 200, 203)).toBe("small");
    expect(shapesUnderPointer(state, shapes, 200, 203)[0]).toBe("small");
    expect(pickPaintFace(state, "big", 200, 203)?.shapeId).toBe("big");
    expect(pickPaintFace(state, "small", 200, 203)?.shapeId).toBe("small");
  });

  it("paints after a reference image that stands in front, locked or not, and after no other body (Discussion #3096)", () => {
    const behind = box("behind", 10);
    const front = (extra: Partial<WorkplaneShape>) => {
      const shapes = [behind, box("front", 20, extra)];
      const state = scene(shapes);
      state.shapeLayer.children[0]!.position.y = -20;
      state.shapeLayer.children[0]!.updateMatrixWorld(true);
      state.shapeRecords = new Map(shapes.map((shape) => [shape.id, { shape }])) as unknown as ThreeState["shapeRecords"];
      return state;
    };
    const imagePlate = { dataUrl: "data:," } as unknown as WorkplaneShape["imagePlate"];
    expect(pickPaintFace(front({ imagePlate }), ["behind"], 200, 203)?.shapeId).toBe("behind");
    expect(pickPaintFace(front({ imagePlate, locked: true }), ["behind"], 200, 203)?.shapeId).toBe("behind");
    expect(pickPaintFace(front({}), ["behind"], 200, 203)).toBeNull();
    expect(pickPaintFace(front({}), ["behind", "front"], 200, 203)?.shapeId).toBe("front");
  });

  it("orders a ruler in front of a solid it lies flush in, and finds a tapered top reaching into a neighbour", () => {
    const ruler = box("ruler", 40, { kind: "ruler", height: 3 } as Partial<WorkplaneShape>);
    const solid = box("solid", 3);
    expect(flushDepthRanks([solid, ruler], none, 4).get("solid")).toBe(1);
    const tapered = box("tapered", 10, { taperTopScale: 2 } as Partial<WorkplaneShape>);
    const beside = box("beside", 10, { x: 14 });
    expect(flushDepthRanks([tapered, beside], none, 4).get("tapered")).toBe(1);
  });

  it("means the selected body for the tools too, and lists tied bodies without any records", () => {
    const shapes = [box("big", 20), box("small", 10)];
    const state = scene(shapes);
    state.shapeRecords = new Map(shapes.map((shape) => [shape.id, { shape, selected: shape.id === "big" }])) as unknown as ThreeState["shapeRecords"];
    expect(pickShapeIdAt(state, 200, 203)).toBe("big");
    expect(pickLayFlatFace(state, 200, 203)?.shapeId).toBe("big");
    state.shapeRecords = new Map();
    expect(shapesUnderPointer(state, shapes, 200, 203)[0]).toBe("small");
  });

  it("counts the steps of nested parts and of a group drawn by its parts", () => {
    const pair = (id: string, extra: Partial<WorkplaneShape> = {}) => box(id, 10, { kind: "group", groupOperation: "bundle", groupedShapes: [box(`${id}-a`, 10), box(`${id}-b`, 10)], ...extra } as Partial<WorkplaneShape>);
    const nested = box("nested", 10, { kind: "group", groupOperation: "bundle", groupedShapes: [pair("inner")] } as Partial<WorkplaneShape>);
    expect(flushDepthRanks([nested, box("big", 30)], none, 4).get("big")).toBe(2);
    expect(flushDepthRanks([pair("plain", { groupOperation: "group" }), box("big", 30)], none, 4).get("big")).toBe(2);
  });

  it("takes no steps for hidden or hole parts of a group", () => {
    const deep = box("deep", 10, { kind: "group", groupOperation: "bundle", hidden: true, groupedShapes: [box("h1", 10), box("h2", 10), box("h3", 10)] } as Partial<WorkplaneShape>);
    const group = box("gwh", 10, { kind: "group", groupOperation: "bundle", groupedShapes: [box("vis", 10), deep] } as Partial<WorkplaneShape>);
    expect(flushDepthRanks([group, box("mid", 20)], none, 4).get("mid")).toBe(1);
  });

  it("skips a locked reference image while an edge treatment draws the view", () => {
    const shapes = [box("solid", 20), box("plate", 10, { locked: true, imagePlate: {} } as Partial<WorkplaneShape>)];
    const state = scene(shapes);
    state.officialShapes = shapes;
    expect(pickShapeIdAt(state, 200, 203)).toBe("solid");
  });

  it("still means the selected body", () => {
    const shapes = [box("big", 20), box("small", 10)];
    expect(pickShapeAt(scene(shapes), shapes, 200, 203, "mouse", ["big"])).toBe("big");
  });
});
