// @vitest-environment jsdom
import path from "node:path";
import { pathToFileURL } from "node:url";
import { strToU8, zipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { importModelFiles } from "@/lib/modelImport";
import { normalizePaintStroke, paintStrokeCuts } from "@/lib/paint";
import { meshIsClosed, paintBaseMesh, paintedExportFaceColors, paintedWorldMesh, paintMeshWithStrokes, rebasePaintStrokes } from "@/lib/paintMesh";
import { projectAssetFromBytes } from "@/lib/projectAssets";
import { paintFaceRuns } from "@/lib/slicerPaint";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Faces painted in a slicer (Bambu Studio, OrcaSlicer, PrusaSlicer) come in as paint on their body: the triangles the
 * slicer split are split the same way, the mesh is closed again where the smaller ones meet a whole neighbour, and the
 * paint lies on the faces it was painted on.
 */

const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const SLIC3R = "http://schemas.slic3r.org/3mf/2017/06";
const CREAM = "#e8dbb7";
const RED = "#ff0000";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

/**
 * A closed box from the origin, `w` × `d` × `h` mm, as a 3MF object, with the slicer's paint on some of its triangles
 * (`paint`, by triangle). Triangles 0 and 1 are its bottom, 2 and 3 its top; triangle 2 runs (0,0,h), (w,0,h), (w,d,h).
 */
function paintedBox(id: number, w: number, d: number, h: number, paint: Record<number, string> = {}, attribute = "paint_color") {
  const corners = [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k) => [i * w, j * d, k * h])));
  const v = (i: number, j: number, k: number) => i * 4 + j * 2 + k;
  const quads = [
    [v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0)],
    [v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)],
    [v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)],
    [v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0)],
    [v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)],
    [v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)],
  ];
  const vertices = corners.map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join("");
  const triangles = quads.flatMap(([a, b, c, e]) => [[a, b, c], [a, c, e]]).map(([a, b, c], index) => {
    const painted = paint[index] === undefined ? "" : ` ${attribute}="${paint[index]}"`;
    return `<triangle v1="${a}" v2="${b}" v3="${c}"${painted}/>`;
  }).join("");
  return `<object id="${id}" type="model"><mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh></object>`;
}

function package3mf(objects: string, items: string, extra: Record<string, string> = {}) {
  const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}" xmlns:slic3rpe="${SLIC3R}"><resources>${objects}</resources><build>${items}</build></model>`;
  const files: Record<string, Uint8Array> = { "3D/3dmodel.model": strToU8(model) };
  Object.entries(extra).forEach(([name, text]) => { files[name] = strToU8(text); });
  const zipped = zipSync(files, { mtime: new Date(2026, 11, 1, 12, 0, 0) });
  return zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer;
}

/** Bambu Studio's settings: each object on filament 1, the filaments in these colours. */
function bambu(objects: number[], colours: string[]) {
  return {
    "Metadata/model_settings.config": `<?xml version="1.0" encoding="UTF-8"?><config>${objects
      .map((id) => `<object id="${id}"><metadata key="name" value="Box ${id}"/><metadata key="extruder" value="1"/></object>`).join("")}</config>`,
    "Metadata/project_settings.config": JSON.stringify({ filament_colour: colours }),
  };
}

/** The faces of a body and the colour each has, as its paint lays them on its mesh, with their middles and normals. */
function paintedFaces(shape: WorkplaneShape) {
  const base = paintBaseMesh(shape);
  const laid = paintMeshWithStrokes(null, base, shape.paint ?? [], [shapeWidth(shape), shape.height, shapeDepth(shape)]);
  return laid.faces.map(([a, b, c], index) => {
    const [p, q, r] = [laid.vertices[a], laid.vertices[b], laid.vertices[c]];
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const w = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const cross = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const length = Math.hypot(...cross);
    return {
      color: laid.colors[index],
      area: length / 2,
      normal: cross.map((value) => value / length),
      middle: [0, 1, 2].map((axis) => (p[axis] + q[axis] + r[axis]) / 3),
    };
  });
}

/** The faces of a body's mesh by shared corners, for meshIsClosed. */
function weldedFaces(positions: readonly number[]) {
  const ids = new Map<string, number>();
  const corner = (at: number) => {
    const key = [positions[at], positions[at + 1], positions[at + 2]].map((value) => value.toFixed(5)).join(",");
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const faces: number[][] = [];
  for (let at = 0; at < positions.length; at += 9) faces.push([corner(at), corner(at + 3), corner(at + 6)]);
  return faces;
}

describe("faces painted in a slicer", () => {
  it("come in as paint on the body, in the colour of the project's filament", () => {
    const result = importedShapesFrom3mf("box.3mf", package3mf(paintedBox(1, 10, 10, 10, { 2: "8", 3: "8" }), `<item objectid="1"/>`, bambu([1], ["#E8DBB7", "#FF0000"])));
    expect(result.shapes).toHaveLength(1);
    expect(result.painted).toBe(2);
    const [shape] = result.shapes;
    expect(shape.color).toBe(CREAM);
    expect(shape.importedMesh?.triangleCount).toBe(12);
    expect(shape.paint).toEqual([{ mode: "faces", color: RED, size: [10, 10, 10], faceCount: 12, faces: [2, 2] }]);
    // The body carries its own mesh: a design does not build it again from the file, unpainted.
    expect(shape.importedMesh?.sourceFormat).toBe("json");
    // The red lies on the top of the box: Z up in the file is Y up here.
    const red = paintedFaces(shape).filter((face) => face.color === RED);
    expect(red).toHaveLength(2);
    red.forEach((face) => expect(face.normal[1]).toBeCloseTo(1, 6));
    expect(red.reduce((sum, face) => sum + face.area, 0)).toBeCloseTo(100, 6);
  });

  it("split a triangle where the slicer did, and the mesh is closed at the new corners", () => {
    // Triangle 2 split on one side: its half at (0,0,10)-(10,0,10) red, the other half as the box is.
    const result = importedShapesFrom3mf("box.3mf", package3mf(paintedBox(1, 10, 10, 10, { 2: "801" }), `<item objectid="1"/>`, bambu([1], ["#E8DBB7", "#FF0000"])));
    const [shape] = result.shapes;
    // Two halves for triangle 2, and its neighbour on the side x = 10 split where the halves meet it.
    expect(shape.importedMesh?.triangleCount).toBe(14);
    expect(meshIsClosed(weldedFaces(shape.importedMesh!.positions))).toBe(true);
    const faces = paintedFaces(shape);
    const red = faces.filter((face) => face.color === RED);
    expect(red).toHaveLength(1);
    expect(red[0].area).toBeCloseTo(25, 6);
    expect(red[0].normal[1]).toBeCloseTo(1, 6);
    // At the front of the top (y = 0 in the file, z = +5 here) and to the right (x = 10).
    expect(red[0].middle[0]).toBeCloseTo(5 / 3, 6);
    expect(red[0].middle[2]).toBeCloseTo(10 / 3, 6);
    expect(faces.reduce((sum, face) => sum + face.area, 0)).toBeCloseTo(600, 6);
  });

  it("split a triangle where the slicer did in an object with more corners than its triangles use", () => {
    // More vertices than three per triangle: the import turns only the corners the triangles name, and the split
    // pieces of the painted triangle must take theirs the same way.
    const spare = Array.from({ length: 40 }, (_, index) => `<vertex x="${100 + index}" y="0" z="0"/>`).join("");
    const object = paintedBox(1, 10, 10, 10, { 2: "801" }).replace("</vertices>", `${spare}</vertices>`);
    const result = importedShapesFrom3mf("box.3mf", package3mf(object, `<item objectid="1" transform="1 0 0 0 1 0 0 0 1 5 0 0"/>`, bambu([1], ["#E8DBB7", "#FF0000"])));
    const [shape] = result.shapes;
    expect(shape.importedMesh?.triangleCount).toBe(14);
    expect(meshIsClosed(weldedFaces(shape.importedMesh!.positions))).toBe(true);
    const faces = paintedFaces(shape);
    const red = faces.filter((face) => face.color === RED);
    expect(red).toHaveLength(1);
    expect(red[0].area).toBeCloseTo(25, 6);
    expect(red[0].normal[1]).toBeCloseTo(1, 6);
    expect(faces.reduce((sum, face) => sum + face.area, 0)).toBeCloseTo(600, 6);
  });

  it("stay where they were painted on a mirrored object, every face still looking out", () => {
    const mirrored = importedShapesFrom3mf("box.3mf", package3mf(paintedBox(1, 10, 10, 10, { 2: "801" }), `<item objectid="1" transform="-1 0 0 0 1 0 0 0 1 0 0 0"/>`, bambu([1], ["#E8DBB7", "#FF0000"])));
    const [shape] = mirrored.shapes;
    expect(meshIsClosed(weldedFaces(shape.importedMesh!.positions))).toBe(true);
    const red = paintedFaces(shape).filter((face) => face.color === RED);
    expect(red).toHaveLength(1);
    expect(red[0].normal[1]).toBeCloseTo(1, 6);
    expect(red[0].middle[0]).toBeCloseTo(-5 / 3, 6);
    expect(red[0].middle[2]).toBeCloseTo(10 / 3, 6);
  });

  it("are read from PrusaSlicer's attribute with its filament colours", () => {
    const result = importedShapesFrom3mf("box.3mf", package3mf(paintedBox(1, 10, 10, 10, { 0: "8", 1: "8" }, "slic3rpe:mmu_segmentation"), `<item objectid="1"/>`, {
      "Metadata/Slic3r_PE_model.config": `<?xml version="1.0" encoding="UTF-8"?><config><object id="1"><metadata type="object" key="extruder" value="1"/>
        <volume firstid="0" lastid="11"><metadata type="volume" key="volume_type" value="ModelPart"/></volume></object></config>`,
      "Metadata/Slic3r_PE.config": "; filament_colour = #00FF00;#0000FF\n",
    }));
    const [shape] = result.shapes;
    expect(shape.color).toBe("#00ff00");
    expect(shape.paint).toEqual([{ mode: "faces", color: "#0000ff", size: [10, 10, 10], faceCount: 12, faces: [0, 2] }]);
    paintedFaces(shape).filter((face) => face.color === "#0000ff").forEach((face) => expect(face.normal[1]).toBeCloseTo(-1, 6));
  });

  it("bring nothing where painted in the body's own colour or in a filament the project does not have", () => {
    const read = (paint: Record<number, string>) => importedShapesFrom3mf("box.3mf", package3mf(paintedBox(1, 10, 10, 10, paint), `<item objectid="1"/>`, bambu([1], ["#E8DBB7", "#FF0000"])));
    // Filament 1 is the body's own; a split into halves of that and none stays one triangle.
    const own = read({ 2: "4", 3: "401" });
    expect(own.painted).toBe(2);
    expect(own.shapes[0].paint).toBeUndefined();
    expect(own.shapes[0].importedMesh?.triangleCount).toBe(12);
    expect(own.shapes[0].importedMesh?.sourceFormat).toBe("3mf");
    // Filament 3 of a project of two: the slicer prints it in the body's own.
    const past = read({ 2: "0C" });
    expect(past.shapes[0].paint).toBeUndefined();
  });

  it("take a colour of their own for a filament the file names no colour for", () => {
    const result = importedShapesFrom3mf("box.3mf", package3mf(paintedBox(1, 10, 10, 10, { 2: "0C" }), `<item objectid="1"/>`));
    const [stroke] = result.shapes[0].paint!;
    expect(stroke).toMatchObject({ mode: "faces", faces: [2, 1] });
    expect(stroke.color).toMatch(/^#[0-9a-f]{6}$/);
    expect(stroke.color).not.toBe(result.shapes[0].color);
  });

  it("go with their object when a file brings several, each with its own faces", () => {
    const result = importedShapesFrom3mf("two.3mf", package3mf(
      paintedBox(1, 10, 10, 10, { 2: "801" }) + paintedBox(2, 20, 10, 10, { 0: "8" }),
      `<item objectid="1"/><item objectid="2" transform="1 0 0 0 1 0 0 0 1 50 0 0"/>`,
      bambu([1, 2], ["#E8DBB7", "#FF0000"]),
    ));
    expect(result.shapes).toHaveLength(2);
    const [first, second] = result.shapes;
    expect(first.importedMesh?.triangleCount).toBe(14);
    expect(meshIsClosed(weldedFaces(first.importedMesh!.positions))).toBe(true);
    expect(paintedFaces(first).filter((face) => face.color === RED).map((face) => face.area)).toEqual([expect.closeTo(25, 6)]);
    expect(second.importedMesh?.triangleCount).toBe(12);
    expect(second.paint).toEqual([{ mode: "faces", color: RED, size: [20, 10, 10], faceCount: 12, faces: [0, 1] }]);
    expect(paintedFaces(second).filter((face) => face.color === RED).map((face) => face.area)).toEqual([expect.closeTo(100, 6)]);
  });

  it("are kept in a saved design and opened with it", async () => {
    const buffer = package3mf(paintedBox(1, 10, 10, 10, { 2: "801", 5: "8" }), `<item objectid="1"/>`, bambu([1], ["#E8DBB7", "#FF0000"]));
    const asset = await projectAssetFromBytes("box.3mf", "3mf", new Uint8Array(buffer));
    const read = importedShapesFrom3mf("box.3mf", buffer).shapes[0];
    const shape: WorkplaneShape = { ...read, id: "box", importedMesh: { ...read.importedMesh!, assetId: asset.id } };
    const restored = (await importLylProject(await exportLylProject({
      projectId: "project", projectName: "Painted", createdAt: 1, modifiedAt: 2, shapes: [shape], history: [editorHistoryEntry([shape], [])], historyIndex: 0,
      assets: [asset], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    }))).shapes[0];
    expect(restored.paint).toEqual(shape.paint);
    expect(restored.importedMesh?.triangleCount).toBe(14);
    const colours = (body: WorkplaneShape) => paintedFaces(body).map((face) => face.color);
    expect(colours(restored)).toEqual(colours(shape));
    expect(colours(restored).filter((color) => color === RED)).toHaveLength(2);
  });

  it("go with the bands when the body is cut where the colour changes by height", async () => {
    const changes = `<?xml version="1.0" encoding="utf-8"?><custom_gcodes_per_layer><plate><plate_info id="1"/>
      <layer top_z="4" type="2" extruder="3" color="#000000" extra="" gcode="tool_change"/><mode value="MultiAsSingle"/></plate></custom_gcodes_per_layer>`;
    // The top painted red, the bottom not: a band of 4 mm below, black, and one above it with the red top.
    const file = new File([package3mf(paintedBox(1, 30, 30, 8, { 2: "8", 3: "8" }), `<item objectid="1"/>`, {
      ...bambu([1], ["#FFFFFF", "#FF0000", "#000000"]),
      "Metadata/custom_gcode_per_layer.xml": changes,
    })], "block.3mf");
    const imported = await importModelFiles([file], { askHeightColours: async () => true });
    const bands = imported!.shapes;
    expect(bands.map((band) => band.color)).toEqual(["#ffffff", "#000000"]);
    expect(bands[0].paint).toBeUndefined();
    const red = paintedFaces(bands[1]).filter((face) => face.color === RED);
    expect(red.length).toBeGreaterThan(0);
    red.forEach((face) => expect(face.normal[1]).toBeCloseTo(1, 6));
    expect(red.reduce((sum, face) => sum + face.area, 0)).toBeCloseTo(900, 4);
    expect(bands[1].paint!.every((stroke) => stroke.mode === "faces" && stroke.faceCount === bands[1].importedMesh?.triangleCount)).toBe(true);
  });
});

describe("a stroke of faces", () => {
  it("keeps its runs in order inside the mesh, joined where they touch, and is nothing without a face", () => {
    expect(normalizePaintStroke({ mode: "faces", color: "#FF0000", size: [1, 1, 1], faceCount: 10, faces: [0, 2, 2, 3, 9, 1] }))
      .toEqual({ mode: "faces", color: RED, size: [1, 1, 1], faceCount: 10, faces: [0, 5, 9, 1] });
    // A run past the mesh, one before the run in front of it, and numbers that are not whole are left out.
    expect(normalizePaintStroke({ mode: "faces", color: RED, size: [1, 1, 1], faceCount: 10, faces: [4, 2, 1, 1, 8, 5, 7.5, 1, 6, 1] })!.faces).toEqual([4, 3]);
    expect(normalizePaintStroke({ mode: "faces", color: RED, size: [1, 1, 1], faceCount: 10, faces: [10, 1] })).toBeNull();
    expect(normalizePaintStroke({ mode: "faces", color: RED, size: [1, 1, 1], faces: [0, 1] })).toBeNull();
    expect(normalizePaintStroke({ mode: "faces", color: RED, size: [1, 1, 1], faceCount: 0, faces: [0, 1] })).toBeNull();
    expect(normalizePaintStroke({ mode: "faces", color: RED, size: [1, 1, 1], faceCount: 4, faces: "0,1" })).toBeNull();
    expect(paintFaceRuns([1, 2, 3, 7, 8, 10])).toEqual([1, 3, 7, 2, 10, 1]);
    // It paints whole faces: the kernel has nothing to cut.
    expect(paintStrokeCuts({ mode: "faces" })).toBe(false);
  });

  it("finds nothing on a mesh of another number of faces", () => {
    const [shape] = importedShapesFrom3mf("box.3mf", package3mf(paintedBox(1, 10, 10, 10, { 2: "8" }), `<item objectid="1"/>`, bambu([1], ["#E8DBB7", "#FF0000"]))).shapes;
    const stroke = { ...shape.paint![0], faceCount: 13 };
    const laid = paintMeshWithStrokes(null, paintBaseMesh(shape), [stroke], [10, 10, 10]);
    expect(laid.colors.some(Boolean)).toBe(false);
    expect(laid.skipped).toBe(1);
  });

  it("goes over to a body built anew by where its faces lie", () => {
    const [shape] = importedShapesFrom3mf("box.3mf", package3mf(paintedBox(1, 10, 10, 10, { 2: "801" }), `<item objectid="1"/>`, bambu([1], ["#E8DBB7", "#FF0000"]))).shapes;
    // The same body with its faces the other way round in the list.
    const positions = shape.importedMesh!.positions;
    const reversed: number[] = [];
    for (let at = positions.length - 9; at >= 0; at -= 9) reversed.push(...positions.slice(at, at + 9));
    const rebuilt: WorkplaneShape = { ...shape, paint: undefined, importedMesh: { ...shape.importedMesh!, positions: reversed } };
    const paint = rebasePaintStrokes(shape.paint!, shape, rebuilt);
    const [before] = shape.paint!;
    expect(paint).toEqual([{ ...before, faces: [13 - before.faces![0], 1] }]);
    const red = paintedFaces({ ...rebuilt, paint }).filter((face) => face.color === RED);
    expect(red.map((face) => face.area)).toEqual([expect.closeTo(25, 6)]);
  });

  it("gives its colour on export only to a face that lies on a painted one", () => {
    const [shape] = importedShapesFrom3mf("box.3mf", package3mf(paintedBox(1, 10, 10, 10, { 2: "8", 3: "8" }), `<item objectid="1"/>`, bambu([1], ["#E8DBB7", "#FF0000"]))).shapes;
    const world = paintedWorldMesh(shape)!;
    // The body's mesh made anew, as a join makes it, with a face 1 mm under its red top, turned up as the top is.
    const vertices = [...world.mesh.vertices];
    const xs = vertices.map((corner) => corner[0]);
    const zs = vertices.map((corner) => corner[2]);
    const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const top = Math.max(...vertices.map((corner) => corner[1]));
    vertices.push([minX + 1, top - 1, minZ + 1], [minX + 1, top - 1, maxZ - 1], [maxX - 1, top - 1, minZ + 1]);
    const added = vertices.length - 3;
    const colors = paintedExportFaceColors({ name: "box", vertices, faces: [...world.mesh.faces, [added, added + 1, added + 2]] }, shape)!;
    expect(colors.slice(0, -1)).toEqual(world.faceColors);
    expect(colors.filter((color) => color === RED)).toHaveLength(2);
    expect(colors.at(-1)).toBe(shape.color);
  });
});
