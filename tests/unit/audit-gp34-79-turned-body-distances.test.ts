import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { originFrameForShapes } from "@/components/WorkplaneViewport";
import { projectShapesExtent, syncCornerRulerToolOverlay, type CornerRulerInstance, type CornerRulerOverlayState, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { meshForShape } from "@/lib/editorMeshCore";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The corner ruler and the distances to the origin measured to the corners of the box round a body, turned with it. A
 * post of 20 mm turned 45 degrees about its own axis, as every copy in a ring is, stands 10 mm from its middle to every
 * side and read 14.14; a ball turned over read deep below the plate it stands on. A group of the same post was right.
 */

const body = (id: string, more: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  id, name: id, kind: "cylinder", color: "#d41721", x: 40, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...more,
} as WorkplaneShape);

function viewState() {
  const camera = new THREE.PerspectiveCamera(50, 800 / 600, 0.1, 1000);
  camera.position.set(0, 80, 200);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return {
    camera, raycaster: new THREE.Raycaster(), shapeLayer: new THREE.Group(), cornerRulerLayer: new THREE.Group(), sectionPlane: null,
    renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) } },
  } as unknown as ThreeState;
}

const ruler: CornerRulerInstance = {
  id: "square", corner: { x: 0, y: 0, z: 0 }, workplane: horizontalPlacementWorkplane(), armLengthX: 100, armLengthZ: 100,
  frame: { xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 }, normal: { x: 0, y: 1, z: 0 } },
} as CornerRulerInstance;

/** What the corner ruler at the origin says to the selected bodies: along x, along the other arm, and up. */
function cornerReads(shapes: WorkplaneShape[]) {
  let out: CornerRulerOverlayState | null = null;
  syncCornerRulerToolOverlay(viewState(), [ruler], shapes, shapes.map((shape) => shape.id), { current: null }, (value) => { out = typeof value === "function" ? value(out) : value; }, 2);
  const read = (out as CornerRulerOverlayState | null)!.items[0].selectedCoordinate!;
  return { x: read.xValue, z: read.zValue, up: read.elevationValue };
}

const plate = horizontalPlacementWorkplane();

/** How many meshes were asked for to measure a body. */
const meshes = vi.hoisted(() => ({ framed: 0 }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/editorMeshCore")>();
  return {
    ...original,
    framingMeshForShape: (shape: WorkplaneShape) => { meshes.framed += 1; return original.framingMeshForShape(shape); },
    // Measured by its corners alone, without a mesh of its own; one it does not take goes to framingMeshForShape.
    visitFramingShapeVertices: (...args: Parameters<typeof original.visitFramingShapeVertices>) => {
      const taken = original.visitFramingShapeVertices(...args);
      if (taken) meshes.framed += 1;
      return taken;
    },
  };
});

describe("the distance to a turned round body", () => {
  it("runs to the post, not to the corner of its box", () => {
    const post = body("post", { rotation: 45 });
    expect(cornerReads([post]).x).toBeCloseTo(30, 2);
    expect(cornerReads([post]).z).toBeCloseTo(-10, 2);
    expect(originFrameForShapes([post], plate, 2).distanceX).toBeCloseTo(30, 2);
  });

  it("is that of the round body at every turn", () => {
    for (let rotation = 0; rotation < 360; rotation += 7.5) {
      // Drawn with 100 corners: the flat between two of them stands up to 0.005 mm further in.
      expect(Math.abs(cornerReads([body("post", { rotation })]).x - 30)).toBeLessThan(0.006);
    }
  });

  it("finds a ball that was turned over standing on the plate", () => {
    const ball = body("ball", { kind: "sphere", rotationX: 30, rotation: 45 });
    expect(Math.abs(cornerReads([ball]).up)).toBeLessThan(0.03);
    expect(cornerReads([ball]).x).toBeCloseTo(30, 1);
    expect(originFrameForShapes([{ ...ball, elevation: 0.0 }], plate, 1).distanceHeight).toBeNull();
  });

  it("measures several bodies as one, and a moved one where it is now", () => {
    const first = body("first", { rotation: 45 });
    expect(cornerReads([first, body("second", { rotation: 45, x: 70, z: 25 })])).toMatchObject({ x: expect.closeTo(30, 2), z: expect.closeTo(-10, 2) });
    expect(cornerReads([{ ...first, x: 41.5 }]).x).toBeCloseTo(31.5, 2);
  });

  it("goes by the drawn corners of a leaning, mirrored body", () => {
    const odd = body("odd", { kind: "polygon", sides: 5, width: 24, depth: 18, rotationX: 20, rotation: 35, rotationZ: 10, mirrorX: true, elevation: 3 });
    const corners = meshForShape(odd).vertices;
    const read = cornerReads([odd]);
    expect(read.x).toBeCloseTo(Math.min(...corners.map(([x]) => x)), 4);
    expect(read.up).toBeCloseTo(Math.min(...corners.map(([, y]) => y)), 4);
    expect(read.z).toBeCloseTo(Math.min(...corners.map(([, , z]) => z)), 4);
  });

  it("reaches to where a leaning, a twisted and a sliced body end, not to their boxes", () => {
    // Leaning 10 mm towards the ruler at the top, a box of 20 mm at 40 mm begins at 20; leaning away it begins at 30.
    expect(cornerReads([body("lean", { kind: "box", extrudeTopOffsetX: -10 })]).x).toBeCloseTo(20, 6);
    expect(cornerReads([body("away", { kind: "box", extrudeTopOffsetX: 10 })]).x).toBeCloseTo(30, 6);
    // Twisted by 45 degrees over its height, its top corners lie on the diagonal.
    expect(cornerReads([body("twist", { kind: "box", extrudeTwist: 45 })]).x).toBeCloseTo(40 - 10 * Math.SQRT2, 6);
    // A quarter of a cylinder lies on one side of the circle's middle in each direction.
    const quarter = body("quarter", { cylinderAngle: 90 });
    const corners = meshForShape(quarter).vertices;
    const span = Math.max(...corners.map(([x]) => x)) - Math.min(...corners.map(([x]) => x));
    expect(span).toBeCloseTo(10, 1);
    expect(cornerReads([quarter]).x).toBeCloseTo(Math.min(...corners.map(([x]) => x)), 6);
    expect(cornerReads([quarter]).z).toBeCloseTo(Math.min(...corners.map(([, , z]) => z)), 6);
  });

  it("leaves every figure that was right as it was", () => {
    // A turned box really reaches to its corners.
    expect(cornerReads([body("box", { kind: "box", rotation: 45 })]).x).toBeCloseTo(40 - 10 * Math.SQRT2, 6);
    // Standing straight or at a quarter turn a body measures to its size, whatever its facets leave of it.
    for (const kind of ["torus", "tube", "cylinder", "sphere", "cone", "gear"] as const) {
      for (const turn of [{}, { rotation: 90 }, { rotationX: 90 }, { rotation: 180, rotationZ: 270 }]) {
        const shape = body(kind, { kind, ...turn });
        const box = projectShapesExtent([shape], new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3());
        expect(cornerReads([shape])).toEqual({ x: box.min.x, z: box.min.z, up: box.min.y });
      }
    }
  });

  it("measures each body of a large ring once, however often the view is drawn", () => {
    const ring = Array.from({ length: 300 }, (_, index) => body(`post-${index}`, { kind: "gear", rotation: 0.7 + index }));
    cornerReads(ring);
    const built = meshes.framed;
    expect(built).toBeGreaterThanOrEqual(ring.length);
    cornerReads(ring);
    // One short list for all of them measured every body again at each drawing.
    expect(meshes.framed).toBe(built);
    // A body that was only moved keeps its reach as well.
    cornerReads([{ ...ring[299], x: 90 }]);
    expect(meshes.framed).toBe(built);
  });

  it("moves a body by the figure the ruler shows when another is typed", () => {
    const source = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
    const start = source.indexOf("const commitRulerCoordinateEdit = useCallback");
    expect(start).toBeGreaterThan(-1);
    expect(source.slice(start, start + 1600)).toContain("const bounds = measuredShapesExtent(moved, xAxis, yAxis, zAxis, corner, true);");
  });
});
