import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { lidPreviewGroup, syncLidPreviewOverlay, syncStretchPreviewOverlay } from "@/components/workplane/LidPreviewOverlay";
import { addShapeEdgeDecorations, ALL_EDGE_LINES_IMPORTED_TRIANGLE_LIMIT, createShapeObject, IMPORTED_SELECTED_EDGE_TRIANGLE_LIMIT, setEdgeLineStyle } from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { DEFAULT_EDGE_LINE_COLOR } from "@/lib/workplaneGrid";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp37 (26.12.2026, C5.1 and C5.2): painting cuts a body into far more triangles than it had, but the limit for its
 * edge lines looked at an imported mesh's number only. And the previews of Lid and Stretch had the edge lines of each
 * part worked out, to hide them at once.
 */

const shape = (more: Partial<WorkplaneShape> = {}) => canonicalizeShape({ id: "a", name: "a", kind: "cylinder", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...more } as WorkplaneShape);

/** Folded strips, so there are creases to draw. */
function surface(triangles: number, painted: boolean) {
  const positions = new Float32Array(triangles * 9);
  for (let index = 0; index < triangles; index += 1) positions.set([index % 300, index % 7, 0, (index % 300) + 1, 0, 0, index % 300, 0, 1], index * 9);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  if (painted) geometry.userData.paintColors = ["#ff0000"];
  return geometry;
}
function lines(triangles: number, options: { selected?: boolean; painted?: boolean; more?: Partial<WorkplaneShape> } = {}) {
  const group = new THREE.Group();
  group.userData.showEdges = options.selected ?? false;
  const geometry = surface(triangles, options.painted ?? true);
  addShapeEdgeDecorations(group, new THREE.Mesh(geometry), geometry, shape(options.more));
  return group.children.length;
}

describe("the edge lines of a painted body", () => {
  afterEach(() => { setEdgeLineStyle(false, DEFAULT_EDGE_LINE_COLOR); });

  it("are left out above the limit of an imported mesh, chosen or not", () => {
    const few = IMPORTED_SELECTED_EDGE_TRIANGLE_LIMIT;
    expect(lines(few, { selected: true })).toBe(1);
    expect(lines(few + 1, { selected: true })).toBe(0);
    expect(lines(few + 1, { more: { kind: "cone" } })).toBe(0);
    // An imported mesh small enough before it was painted.
    const importedMesh = { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: 1, sourceFormat: "stl" as const };
    expect(lines(few + 1, { selected: true, more: { kind: "mesh", importedMesh } })).toBe(0);
  });

  it("are left out later where a line is drawn on every body", () => {
    setEdgeLineStyle(true, DEFAULT_EDGE_LINE_COLOR);
    expect(lines(IMPORTED_SELECTED_EDGE_TRIANGLE_LIMIT + 1)).toBe(1);
    expect(lines(ALL_EDGE_LINES_IMPORTED_TRIANGLE_LIMIT + 1)).toBe(0);
  });

  it("stay the kernel's own where it gave them: those cost nothing", () => {
    const importedMesh = { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: 1, sourceFormat: "stl" as const };
    const cadDisplayEdges = [{ id: 1, points: [0, 0, 0, 1, 0, 0] }] as unknown as WorkplaneShape["cadDisplayEdges"];
    expect(lines(IMPORTED_SELECTED_EDGE_TRIANGLE_LIMIT + 1, { selected: true, more: { kind: "mesh", importedMesh, cadDisplayEdges, cadDisplayEdgesVersion: 2 } })).toBe(1);
  });

  it("are as they were on a body without paint", () => {
    expect(lines(IMPORTED_SELECTED_EDGE_TRIANGLE_LIMIT + 1, { selected: true, painted: false })).toBe(1);
  });
});

describe("the previews of Lid and Stretch", () => {
  const edgeLines = (object: THREE.Object3D) => {
    let count = 0;
    object.traverse((child) => { if (child.userData.shapeEdge) count += 1; });
    return count;
  };
  const parts = [shape({ kind: "cone" }), { ...shape(), id: "g", kind: "group", groupOperation: "bundle", groupedShapes: [shape({ id: "b", kind: "cone" }), shape({ id: "c", kind: "tube" })] } as WorkplaneShape];

  it("draw lines of their own, without working out the edge lines of the parts", () => {
    expect(parts.map((part) => edgeLines(createShapeObject(part)))).toEqual([1, 2]);
    const state = { scene: new THREE.Scene(), needsRender: false } as unknown as ThreeState;
    syncLidPreviewOverlay(state, parts.map((part) => ({ shape: part, role: "lid" as const })));
    syncStretchPreviewOverlay(state, parts);
    expect(edgeLines(state.scene)).toBe(0);
    for (const group of [lidPreviewGroup(state)!, state.scene.getObjectByName("StretchPreview")!]) {
      const drawn: boolean[] = [];
      group.traverse((child) => { if (child instanceof THREE.LineSegments) drawn.push(child.visible); });
      expect(drawn).toEqual([true, true, true]);
    }
  });
});
