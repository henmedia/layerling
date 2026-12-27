import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { DEFAULT_PAINT_TOOL, normalizePaintStroke, normalizePaintTool, type PaintStroke } from "@/lib/paint";
import { clearPaintedMeshCache, paintedBodyMesh, paintLassoStrokeInSight, paintOccluders, rebasePaintStrokes, type PaintLassoView } from "@/lib/paintMesh";
import { sceneShape } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const settings = normalizePaintTool({ ...DEFAULT_PAINT_TOOL, mode: "lasso", color: "#ff8800" });
const box = (id: string, extra: Partial<WorkplaneShape> = {}) =>
  ({ ...sceneShape({ id, name: id, kind: "box", color: "#cc0000", x: 0, z: 0, elevation: 0, width: 30, depth: 10, height: 10, ...extra }), ...extra });

/** The eye at `from`, looking at `at`, with a lasso round everything there. */
function eye(from: [number, number, number], at: [number, number, number] = [0, 10, 0], perspective = true): { view: PaintLassoView; outline: Array<[number, number]> } {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(...from);
  camera.lookAt(...at);
  camera.updateMatrixWorld();
  const axis = (column: number) => new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, column).normalize();
  const reach = perspective ? 0.9 : 200;
  return {
    view: { origin: camera.position.clone(), right: axis(0), up: axis(1), forward: camera.getWorldDirection(new THREE.Vector3()), perspective },
    outline: [[-reach, -reach], [reach, -reach], [reach, reach], [-reach, reach]],
  };
}

/** The painted area of a body by the way its faces look, rounded to mm². */
function painted(shape: WorkplaneShape, stroke: PaintStroke | null) {
  if (!stroke) return null;
  const laid = paintedBodyMesh({ ...shape, paint: [stroke] })!;
  const areas: Record<string, number> = {};
  const triangle = new THREE.Triangle();
  laid.faces.forEach((face, index) => {
    if (!laid.colors[index]) return;
    triangle.set(...(face.map((corner) => new THREE.Vector3(...laid.vertices[corner])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]));
    const normal = triangle.getNormal(new THREE.Vector3());
    const name = Math.abs(normal.y) > 0.9 ? (normal.y > 0 ? "top" : "bottom") : Math.abs(normal.z) > 0.9 ? (normal.z > 0 ? "front" : "back") : normal.x > 0 ? "right" : "left";
    areas[name] = (areas[name] ?? 0) + triangle.getArea();
  });
  return Object.fromEntries(Object.entries(areas).map(([name, area]) => [name, Math.round(area)]));
}

const lay = (shapes: WorkplaneShape[], id: string, from = eye([0, 40, 120])) =>
  paintLassoStrokeInSight(shapes.find((shape) => shape.id === id)!, from.view, from.outline, settings, paintOccluders(shapes));

beforeAll(async () => {
  const kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});
beforeEach(() => clearPaintedMeshCache());

describe("one lasso over several bodies (Discussion #3096)", () => {
  const lower = box("lower");
  const upper = box("upper", { elevation: 10 });

  it("keeps the face one brick lies on the other with clean", () => {
    const shapes = [lower, upper];
    expect(painted(lower, lay(shapes, "lower"))).toEqual({ front: 300 });
    expect(painted(upper, lay(shapes, "upper"))).toEqual({ front: 300, top: 300 });
    // Alone, the lower brick's top is in sight as well.
    expect(painted(lower, lay([lower], "lower"))).toEqual({ front: 300, top: 300 });
  });

  it("does not take a glimpse through the gap between two bricks for sight", () => {
    const apart = box("upper", { elevation: 10.15 });
    expect(painted(lower, lay([lower, apart], "lower"))).toEqual({ front: 300 });
  });

  it("paints a face of which a part shows whole, as with one body", () => {
    const half = box("upper", { elevation: 10, width: 15, x: -7.5 });
    expect(painted(lower, lay([lower, half], "lower"))).toEqual({ front: 300, top: 300 });
  });

  it("gives a body behind the others no stroke, in a flat view neither", () => {
    const behind = box("behind", { z: -10 });
    for (const from of [eye([0, 5, 120], [0, 5, 0]), eye([0, 5, 120], [0, 5, 0], false)]) {
      expect(lay([lower, behind], "behind", from)).toBeNull();
      expect(painted(lower, lay([lower, behind], "lower", from))).toEqual({ front: 300 });
    }
  });

  it("looks past the holes and the glass of a bundle, not past its solid parts, which stay where they are", () => {
    const pile = (...groupedShapes: WorkplaneShape[]) => ({ ...box("pile", {}), kind: "group", groupOperation: "bundle", x: 40, z: 30, elevation: 5, groupedShapes }) as WorkplaneShape;
    const pane = { x: 0, z: 0, width: 60, height: 60, depth: 2 };
    expect(paintOccluders([pile(box("a", { ...pane, hole: true }))])).toHaveLength(0);
    expect(paintOccluders([pile(box("a", { ...pane, transparent: true }), box("b", { ...pane, hole: true }))])).toHaveLength(0);
    // The box of post and pane together: from -60 to 22, 60 high. The post is its right end.
    const post = box("post", { x: 20, width: 4, height: 30, depth: 4 });
    const frame = { width: 82, height: 60, depth: 4 };
    const [glazed] = paintOccluders([{ ...pile(post, box("glass", { ...pane, x: -30, transparent: true })), ...frame }]);
    const [solid] = paintOccluders([{ ...pile(post, box("wood", { ...pane, x: -30 })), ...frame }]);
    expect(solid!.box.max.x - solid!.box.min.x).toBeCloseTo(82, 3);
    expect(glazed!.box.max.x - glazed!.box.min.x).toBeCloseTo(4, 3);
    expect(glazed!.box.max.y - glazed!.box.min.y).toBeCloseTo(30, 3);
    expect(glazed!.box.max.x).toBeCloseTo(solid!.box.max.x, 3);
    expect(glazed!.box.min.y).toBeCloseTo(solid!.box.min.y, 3);
  });

  it("looks past a picture, a hole, a hidden and a see-through body, not past another solid", () => {
    const wall = { z: 30, width: 200, height: 200, depth: 2 };
    const picture = { ...box("wall", wall), imagePlate: { dataUrl: "data:,", mimeType: "image/png", pixelWidth: 1, pixelHeight: 1 } } as unknown as WorkplaneShape;
    for (const front of [picture, box("wall", { ...wall, hole: true }), box("wall", { ...wall, hidden: true }), box("wall", { ...wall, transparent: true })]) {
      expect(painted(lower, lay([lower, front], "lower"))).toEqual({ front: 300, top: 300 });
    }
    expect(lay([lower, box("wall", wall)], "lower")).toBeNull();
  });

  it("leaves out what the lasso does not reach, and hides nothing in a view cut open", () => {
    const from = eye([0, 40, 120]);
    const away = { ...from, outline: from.outline.map(([x, y]): [number, number] => [x + 5, y]) };
    expect(lay([lower, upper], "lower", away)).toBeNull();
    expect(painted(lower, lay([lower, upper], "lower", { ...from, view: { ...from.view, cutAway: true } }))).toEqual({ front: 300, top: 300 });
  });

  it("paints the same turned, mirrored, once saved, resized and moved onto another body", () => {
    const turned = [{ ...lower, rotation: 90, mirrorX: true }, { ...upper, rotation: 90 }];
    expect(painted(turned[0], lay(turned, "lower", eye([120, 40, 0])))).toEqual({ [Object.keys(painted(turned[0], lay(turned, "lower", eye([120, 40, 0])))!)[0]]: 300 });
    const stroke = lay([lower, upper], "lower")!;
    expect(stroke.path).toHaveLength(1);
    expect(normalizePaintStroke(JSON.parse(JSON.stringify(stroke)))).toEqual(stroke);
    expect(painted({ ...lower, width: 60, height: 25, depth: 40 } as WorkplaneShape, stroke)).toEqual({ front: 1500 });
    const moved = { ...lower, id: "moved", x: 0, elevation: -5, height: 20 } as WorkplaneShape;
    const [rebased] = rebasePaintStrokes([stroke], lower, moved);
    expect(Object.keys(painted(moved, rebased)!)).toEqual(["front"]);
  });
});
