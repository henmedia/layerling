import Module, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { shapesWithColorReplaced } from "@/lib/exportColors";
import { paintColors } from "@/lib/paint";
import { paintMeshWithStrokes } from "@/lib/paintMesh";
import type { PaintStroke, WorkplaneShape } from "@/types/layerling";
import type { MeshData } from "@/lib/editorMeshCore";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await Module();
  runtime.setup();
});

function boxMesh(w: number, h: number, d: number): MeshData {
  const x = w / 2, y = h / 2, z = d / 2;
  const vertices: [number, number, number][] = [
    [-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z],
    [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z],
  ];
  const faces: [number, number, number][] = [
    [0, 2, 1], [0, 3, 2],
    [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4],
    [2, 3, 7], [2, 7, 6],
    [0, 4, 7], [0, 7, 3],
    [1, 2, 6], [1, 6, 5],
  ];
  return { name: "box", vertices, faces };
}

describe("audit gp2-13: paint and exportColors", () => {
  it("shapesWithColorReplaced validates the target colour and keeps it as given, like the body colour", () => {
    const stroke: PaintStroke = {
      id: "s1",
      mode: "fill",
      color: "#e23333",
      point: [0, 10, 0],
      normal: [0, 1, 0],
      size: [20, 20, 20],
    };
    const shape: WorkplaneShape = {
      id: "b1",
      kind: "box",
      name: "Box",
      color: "#cccccc",
      x: 0, y: 0, z: 0,
      width: 20, depth: 20, height: 20,
      rotation: 0,
      paint: [stroke],
    };
    const replaced = shapesWithColorReplaced([shape], "#E23333", "#E03131");
    expect(replaced[0].paint?.[0].color).toBe("#E03131");
    expect(paintColors(replaced[0])).toEqual(["#e03131"]);

    // Invalid target color must leave shapes untouched
    const invalid = shapesWithColorReplaced([shape], "#E23333", "not-a-color");
    expect(invalid[0]).toBe(shape);
  });

  it("paintColors always returns lowercase hex even if stroke.color was uppercase", () => {
    expect(paintColors({
      paint: [{ id: "s1", mode: "fill", color: "#ABCDEF", point: [0, 0, 0], normal: [0, 1, 0], size: [10, 10, 10] }],
    })).toEqual(["#abcdef"]);
  });

  it("brushRegion keeps the full stretched stroke on an anisotropically resized mesh", () => {
    const stroke: PaintStroke = {
      id: "b1",
      mode: "brush",
      color: "#ff0000",
      diameter: 4,
      path: [[0, 10, 0]],
      normals: [[0, 1, 0]],
      size: [20, 20, 20],
    };
    // Stretched 10x along X: the 4mm circle (r=2) becomes an ellipse reaching x = +/-20mm.
    const mesh = boxMesh(200, 20, 20);
    const painted = paintMeshWithStrokes(runtime, mesh, [stroke], [200, 20, 20]);
    let maxPaintedX = 0;
    for (let f = 0; f < painted.faces.length; f += 1) {
      if (painted.colors[f] !== "#ff0000") continue;
      for (const v of painted.faces[f]) {
        maxPaintedX = Math.max(maxPaintedX, Math.abs(painted.vertices[v][0]));
      }
    }
    // With the old scalar grow=(10+1+1)/3=4, faces beyond ~9.25 mm were dropped.
    expect(maxPaintedX).toBeGreaterThan(18);
  });
});
