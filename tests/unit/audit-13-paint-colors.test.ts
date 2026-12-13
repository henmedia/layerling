import Module, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { colorUses, exportColorScope, shapesWithColorReplaced } from "@/lib/exportColors";
import { normalizePaintStroke, paintColors, type PaintStroke } from "@/lib/paint";
import { meshIsClosed, paintMeshWithStrokes } from "@/lib/paintMesh";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await Module();
  runtime.setup();
});

function manifoldToMeshData(solid: ReturnType<ManifoldToplevel["Manifold"]["cube"]>): MeshData {
  const m = solid.getMesh();
  const vertices: Vec3[] = [];
  for (let i = 0; i < m.vertProperties.length; i += m.numProp) {
    vertices.push([m.vertProperties[i], m.vertProperties[i + 1], m.vertProperties[i + 2]]);
  }
  const faces: [number, number, number][] = [];
  for (let i = 0; i < m.triVerts.length; i += 3) {
    faces.push([m.triVerts[i], m.triVerts[i + 1], m.triVerts[i + 2]]);
  }
  return { name: "l-shape", vertices, faces };
}

describe("audit 13: paintMesh, paint, and exportColors", () => {
  it("brush stroke across a concave (inside) corner paints both the floor and the inner wall", () => {
    // L-shaped body: floor box [0..20, 0..4, 0..20] + back wall [0..20, 0..20, 0..4].
    // Concave inside corner is along y = 4, z = 4:
    // floor top is y = 4, z in [4, 20], normal (0, 1, 0);
    // wall front is z = 4, y in [4, 20], normal (0, 0, 1).
    const floor = runtime.Manifold.cube([20, 4, 20], false);
    const wall = runtime.Manifold.cube([20, 20, 4], false);
    const lSolid = runtime.Manifold.union([floor, wall]);
    const mesh = manifoldToMeshData(lSolid);
    floor.delete();
    wall.delete();
    lSolid.delete();

    const stroke: PaintStroke = {
      mode: "brush",
      color: "#ff0000",
      size: [20, 20, 20],
      diameter: 4,
      path: [[10, 4, 12], [10, 4, 7], [10, 7, 4], [10, 12, 4]],
      normals: [[0, 1, 0], [0, 1, 0], [0, 0, 1], [0, 0, 1]],
    };
    const painted = paintMeshWithStrokes(runtime, mesh, [stroke], [20, 20, 20]);
    expect(painted.cuts).toBeGreaterThan(0);

    let paintedFloor = 0;
    let paintedWall = 0;
    for (let f = 0; f < painted.faces.length; f += 1) {
      if (painted.colors[f] !== "#ff0000") continue;
      const [a, b, c] = painted.faces[f].map((i) => painted.vertices[i]);
      const cy = (a[1] + b[1] + c[1]) / 3;
      const cz = (a[2] + b[2] + c[2]) / 3;
      if (Math.abs(cy - 4) < 0.05 && cz > 4.2) paintedFloor += 1;
      if (Math.abs(cz - 4) < 0.05 && cy > 4.2) paintedWall += 1;
    }
    expect(paintedFloor).toBeGreaterThan(0);
    expect(paintedWall).toBeGreaterThan(0);
  });

  it("meshIsClosed rejects degenerate triangles with repeated indices", () => {
    expect(meshIsClosed([[0, 1, 1]])).toBe(false);
    expect(meshIsClosed([[0, 1, 2], [0, 2, 1], [1, 1, 2]])).toBe(false);
  });

  it("closeSeams does not split a sliver triangle at its own opposite vertex", () => {
    // Open sliver triangle whose apex (2) lies 1e-5 mm from edge (0, 1) — within tolerance 1e-4
    const mesh: MeshData = {
      name: "sliver",
      vertices: [
        [0, 0, 0],
        [10, 0, 0],
        [5, 1e-5, 0],
      ],
      faces: [[0, 1, 2]],
    };
    const painted = paintMeshWithStrokes(null, mesh, [], [10, 1, 1]);
    for (const [a, b, c] of painted.faces) {
      expect(a).not.toBe(b);
      expect(b).not.toBe(c);
      expect(c).not.toBe(a);
    }
  });

  it("normalizePaintStroke rejects size components that round to zero", () => {
    const stroke = normalizePaintStroke({
      mode: "fill",
      color: "#ff0000",
      size: [10, 1e-6, 10],
      point: [0, 0, 0],
      normal: [0, 1, 0],
    });
    expect(stroke).toBeNull();
  });

  it("exportColors normalizes replaced stroke colors to lowercase and excludes rulers", () => {
    const box = {
      id: "b1",
      name: "Box",
      kind: "box",
      color: "#e03131",
      paint: [
        { mode: "fill", color: "#e03131", size: [10, 10, 10], point: [0, 0, 0], normal: [0, 1, 0] },
        { mode: "fill", color: "#e23333", size: [10, 10, 10], point: [1, 0, 0], normal: [0, 1, 0] },
      ],
    } as unknown as WorkplaneShape;
    const ruler = {
      id: "r1",
      name: "Ruler",
      kind: "ruler",
      color: "#e23333",
      locked: false,
    } as unknown as WorkplaneShape;

    // Ruler is excluded from colorUses and exportColorScope
    const uses = colorUses([box, ruler]);
    expect(uses.get("#E23333")).toBe(1);
    const scope = exportColorScope([box, ruler]);
    expect(scope(box)).toBe(true);
    expect(scope(ruler)).toBe(false);

    // Replacing "#E23333" -> "#E03131" leaves ruler untouched and paintColors deduplicates case-insensitively
    const updated = shapesWithColorReplaced([box, ruler], "#E23333", "#E03131");
    expect(updated[1]).toBe(ruler);
    expect(paintColors(updated[0])).toEqual(["#e03131"]);
  });

  it("paintMeshWithStrokes cutsOnly matches full paint vertices, faces, and cuts", () => {
    const cube = runtime.Manifold.cube([20, 20, 20], false);
    const mesh = manifoldToMeshData(cube);
    cube.delete();
    const strokes: PaintStroke[] = [
      { mode: "circle", color: "#ff0000", size: [20, 20, 20], point: [10, 20, 10], normal: [0, 1, 0], diameter: 6 },
      { mode: "fill", color: "#00ff00", size: [20, 20, 20], point: [10, 0, 10], normal: [0, -1, 0], angle: 30 },
      { mode: "gaps", size: [20, 20, 20], area: 1 },
    ];
    const full = paintMeshWithStrokes(runtime, mesh, strokes, [20, 20, 20]);
    const cutsOnly = paintMeshWithStrokes(runtime, mesh, strokes, [20, 20, 20], undefined, { cutsOnly: true });
    expect(cutsOnly.cuts).toBe(full.cuts);
    expect(cutsOnly.vertices).toEqual(full.vertices);
    expect(cutsOnly.faces).toEqual(full.faces);
  });
});
