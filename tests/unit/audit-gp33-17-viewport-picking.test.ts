// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  pickLayFlatFace,
  pickMateFace,
  pickShapeAt,
  pickShapeIdAt,
  RENDER_LAYER_SHAPES,
} from "@/components/workplane/viewportPicking";
import { createShapeObject, UNSELECTED_DEPTH_BIAS_LEVELS } from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { flushDepthRanks } from "@/lib/flushOrder";
import type { WorkplaneShape } from "@/types/layerling";

function box(id: string, width: number, height: number, depth: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#d41721",
    x: 0,
    z: 0,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    ...extra,
  } as WorkplaneShape;
}

function buildRenderedScene(
  shapes: WorkplaneShape[],
  selectedIds: readonly string[],
  recordOrder: WorkplaneShape[] = shapes,
  cameraX = 0,
) {
  const selected = new Set(selectedIds);
  const ranks = flushDepthRanks(shapes, selected, UNSELECTED_DEPTH_BIAS_LEVELS);
  const shapeLayer = new THREE.Group();
  const byId = new Map<string, THREE.Object3D>();
  for (const shape of shapes) {
    const object = createShapeObject(shape, selected.has(shape.id), () => undefined, false, undefined, ranks.get(shape.id) ?? 0);
    object.updateMatrixWorld(true);
    shapeLayer.add(object);
    byId.set(shape.id, object);
  }
  const shapeRecords = new Map(
    recordOrder.map((shape) => [
      shape.id,
      { object: byId.get(shape.id)!, shape, selected: selected.has(shape.id) },
    ]),
  );
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  camera.position.set(cameraX, 120, 0.001);
  camera.lookAt(cameraX, 20, 0);
  camera.updateMatrixWorld(true);
  return {
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) } },
    pointer: new THREE.Vector2(),
    raycaster: new THREE.Raycaster(),
    camera,
    shapeLayer,
    shapeRecords,
    sectionPlane: null,
  } as unknown as ThreeState;
}

function buildMockScene(shapes: WorkplaneShape[], selectedIds: readonly string[], cameraX = 0) {
  const selected = new Set(selectedIds);
  const shapeLayer = new THREE.Group();
  for (const shape of shapes) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(shape.width, shape.height, shape.depth),
      new THREE.MeshBasicMaterial(),
    );
    mesh.position.set(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
    mesh.userData.shapeId = shape.id;
    mesh.layers.set(RENDER_LAYER_SHAPES);
    mesh.updateMatrixWorld(true);
    shapeLayer.add(mesh);
  }
  const shapeRecords = new Map(
    shapes.map((shape) => [shape.id, { shape, selected: selected.has(shape.id) }]),
  );
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  camera.position.set(cameraX, 120, 0.001);
  camera.lookAt(cameraX, 20, 0);
  camera.updateMatrixWorld(true);
  return {
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) } },
    pointer: new THREE.Vector2(),
    raycaster: new THREE.Raycaster(),
    camera,
    shapeLayer,
    shapeRecords,
    sectionPlane: null,
  } as unknown as ThreeState;
}

describe("Audit gp33-17: viewportPicking agrees with flush-face depth order", () => {
  it("picks the unselected inlay drawn in front when a selected large body yields to another selected body", () => {
    // big (100x20x100) and small (10x20x10 at x=-30) are both selected; inlay (10x20x10 at x=+30) is unselected and
    // flush with big's top face (y=20). flushDepthRanks gives big rank 5 (polygonOffsetUnits +1, yielded) and inlay
    // rank 0 (polygonOffsetUnits 0, drawn in front of big). Clicking or running tools at x=+30 must pick inlay.
    const big = box("big", 100, 20, 100);
    const small = box("small", 10, 20, 10, { x: -30 });
    const inlay = box("inlay", 10, 20, 10, { x: 30 });
    const shapes = [big, small, inlay];
    const selected = ["big", "small"];

    // 1. Real rendered materials (createShapeObject with flushDepthRanks)
    const renderedAtInlay = buildRenderedScene(shapes, selected, shapes, 30);
    expect(pickShapeAt(renderedAtInlay, shapes, 200, 200, "mouse", selected)).toBe("inlay");
    expect(pickShapeIdAt(renderedAtInlay, 200, 200)).toBe("inlay");
    expect(pickLayFlatFace(renderedAtInlay, 200, 200)?.shapeId).toBe("inlay");
    expect(pickMateFace(renderedAtInlay, 200, 200)?.shapeId).toBe("inlay");

    // Clicking at x=-30 (where selected small overlaps selected big) still picks small.
    const renderedAtSmall = buildRenderedScene(shapes, selected, shapes, -30);
    expect(pickShapeAt(renderedAtSmall, shapes, 200, 200, "mouse", selected)).toBe("small");
    expect(pickShapeIdAt(renderedAtSmall, 200, 200)).toBe("small");

    // 2. Mock materials without polygonOffset (pure flushDepthRanks fallback)
    const mockAtInlay = buildMockScene(shapes, selected, 30);
    expect(pickShapeAt(mockAtInlay, shapes, 200, 200, "mouse", selected)).toBe("inlay");
    expect(pickShapeIdAt(mockAtInlay, 200, 200)).toBe("inlay");

    // 3. When ONLY big is selected (no smaller selected body), big is drawn at -1 in front of inlay and stays picked.
    const singleSelected = buildRenderedScene(shapes, ["big"], shapes, 30);
    expect(pickShapeAt(singleSelected, shapes, 200, 200, "mouse", ["big"])).toBe("big");
    expect(pickShapeIdAt(singleSelected, 200, 200)).toBe("big");
  });

  it("picks the front-drawn equal-sized body even after shapeRecords insertion order drifts from the shape list", () => {
    // Two identical flush cubes: "first" is earlier in shapes (drawn at depth units 0), "second" is later (units +1).
    // After "first" is rebuilt or hidden/shown again, shapeRecords holds [second, first], yet "first" is still drawn in front.
    const first = box("first", 20, 20, 20);
    const second = box("second", 20, 20, 20);
    const shapes = [first, second];
    const driftedRecords = [second, first];

    // Neither selected: "first" is drawn at units 0, "second" at units +1.
    const neither = buildRenderedScene(shapes, [], driftedRecords, 0);
    expect(pickShapeIdAt(neither, 200, 200)).toBe("first");
    expect(pickLayFlatFace(neither, 200, 200)?.shapeId).toBe("first");

    // Both selected: "first" is drawn at units -1, "second" yields to units +1.
    const both = buildRenderedScene(shapes, ["first", "second"], driftedRecords, 0);
    expect(pickShapeIdAt(both, 200, 200)).toBe("first");
    expect(pickLayFlatFace(both, 200, 200)?.shapeId).toBe("first");

    // Only "second" selected: "second" is drawn at units -1 in front of "first" (units 0).
    const secondOnly = buildRenderedScene(shapes, ["second"], driftedRecords, 0);
    expect(pickShapeIdAt(secondOnly, 200, 200)).toBe("second");
    expect(pickLayFlatFace(secondOnly, 200, 200)?.shapeId).toBe("second");
  });

  it("uses press order (holes and preferred/smaller bodies first) on the near-miss tolerance ring too", () => {
    // A plate and a flush hole sharing the exact same bounds: a direct click picks the hole (#774);
    // a near-miss click 3 px outside their shared edge must also pick the hole, not the plate.
    const plate = box("plate", 20, 20, 20);
    const hole = box("hole", 20, 20, 20, { hole: true });
    const shapes = [plate, hole];
    const state = buildRenderedScene(shapes, ["plate"], shapes, 0);
    // Find the exact right edge in screen pixels where the direct ray just misses both boxes.
    let missX = 200;
    while (missX < 380) {
      const directRayHit = (() => {
        state.pointer.set((missX / 400) * 2 - 1, 0);
        state.raycaster.setFromCamera(state.pointer, state.camera);
        state.raycaster.layers.set(RENDER_LAYER_SHAPES);
        return state.raycaster.intersectObjects(state.shapeLayer.children, true).length > 0;
      })();
      if (!directRayHit) break;
      missX += 1;
    }
    // Just 2 px outside the shared edge: direct ray misses, ring ray (6 px) hits both plate and hole at equal distance.
    expect(pickShapeAt(state, shapes, missX + 1, 200, "mouse", ["plate"])).toBe("hole");
  });

  it("a selected body drawn without a step of its own keeps the press, whatever step the body beside it has", () => {
    // "big" and "far" are selected and touch nothing smaller that is selected; "inlay" lies flush in "big" and is drawn
    // with a step. A preview draws "big" without one: that says nothing about its place, the ranks do.
    const big = box("big", 100, 20, 100);
    const inlay = box("inlay", 10, 20, 10);
    const far = box("far", 10, 20, 10, { x: 200 });
    const shapes = [big, inlay, far];
    const state = buildMockScene(shapes, ["big", "far"]);
    const drawnInlay = state.shapeLayer.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    drawnInlay.material.polygonOffset = true;
    drawnInlay.material.polygonOffsetUnits = 1;
    expect(pickShapeAt(state, shapes, 200, 200, "mouse", ["big", "far"])).toBe("big");
    expect(pickShapeIdAt(state, 200, 200)).toBe("big");
  });
});
