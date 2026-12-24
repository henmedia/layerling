// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { importModelFiles } from "@/lib/modelImport";
import { exportMeshesToObj, type ObjExportMesh } from "@/lib/objExport";
import { importedShapeFromObj, importedShapesFromObj } from "@/lib/objImport";
import { clearPaintedMeshCache, paintedWorldMesh } from "@/lib/paintMesh";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A coloured OBJ goes by the rules of a coloured 3MF (gp33-93-3mf-painted-bodies.test.ts): a closed body in several
 * colours is one painted body, colours that are closed bodies of their own stay bodies.
 */
const RED = "#ff0000", GREEN = "#00ff00", BLUE = "#0000ff";
type Point = [number, number, number];

/** The twelve triangles of a box, two per side in the order bottom, top, front, back, left, right; the corners as in a bit each for x, y and z. */
const FACES: Point[] = [[0, 2, 3], [0, 3, 1], [4, 5, 7], [4, 7, 6], [0, 1, 5], [0, 5, 4], [2, 6, 7], [2, 7, 3], [0, 4, 6], [0, 6, 2], [1, 3, 7], [1, 7, 5]];
const corners = ([x, y, z]: Point, size: number): Point[] => Array.from({ length: 8 }, (_, n) => [x + (n & 1) * size, y + ((n >> 1) & 1) * size, z + ((n >> 2) & 1) * size]);
const sides = (...colours: string[]) => FACES.map((_, face) => colours[face >> 1] ?? colours[0]);
const mesh = (name: string, min: Point, size: number, faceColors: string[], color = RED): ObjExportMesh => ({ name, color, vertices: corners(min, size), faces: FACES, faceColors });

const MTL = "newmtl red\nKd 1 0 0\nnewmtl blue\nKd 0 0 1\nnewmtl green\nKd 0 1 0\n";
/** An OBJ of another program: boxes with a material per side; `inwards` turned round, `without` a face. */
function other(...boxes: Array<{ at: Point; size?: number; materials: string[]; inwards?: boolean; without?: number; name?: string }>) {
  const lines = ["# Another program", "mtllib part.mtl"];
  boxes.forEach(({ at, size = 10, materials, inwards, without, name }, index) => {
    if (name) lines.push(`o ${name}`);
    corners(at, size).forEach((point) => lines.push(`v ${point.join(" ")}`));
    FACES.forEach((face, number) => {
      if (number === without) return;
      const [a, b, c] = face.map((corner) => corner + index * 8 + 1);
      lines.push(`usemtl ${materials[number >> 1] ?? materials[0]}`, `f ${(inwards ? [a, c, b] : [a, b, c]).join(" ")}`);
    });
  });
  return `${lines.join("\n")}\n`;
}

/** What there is to see of a body: its colour, those of its paint, the area of each, its volume and the edges that lack their partner. */
function look(shape: WorkplaneShape) {
  clearPaintedMeshCache();
  const positions = shape.importedMesh!.positions;
  const edges = new Map<string, number>();
  const corner = (at: number) => positions.slice(at, at + 3).map((value) => (Math.round(value * 1e4) / 1e4 + 0).toFixed(4)).join();
  let volume = 0;
  for (let at = 0; at < positions.length; at += 9) {
    const [a, b, c] = [0, 3, 6].map((from) => positions.slice(at + from, at + from + 3));
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    for (let side = 0; side < 3; side += 1) {
      const from = corner(at + side * 3), to = corner(at + ((side + 1) % 3) * 3);
      edges.set(`${from}|${to}`, (edges.get(`${from}|${to}`) ?? 0) + 1);
      edges.set(`${to}|${from}`, (edges.get(`${to}|${from}`) ?? 0) - 1);
    }
  }
  const areas: Record<string, number> = {};
  const painted = paintedWorldMesh(shape);
  painted?.mesh.faces.forEach((face, index) => {
    const [a, b, c] = face.map((vertex) => painted.mesh.vertices[vertex]);
    const [u, v] = [b, c].map((point) => point.map((value, axis) => value - a[axis]));
    areas[painted.faceColors[index]] = (areas[painted.faceColors[index]] ?? 0) + Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  });
  return {
    color: shape.color,
    areas: Object.fromEntries(Object.entries(areas).map(([colour, area]) => [colour, Math.round(area * 100) / 100])),
    volume: Math.round(volume * 100) / 100,
    open: [...edges.values()].filter((count) => count !== 0).length,
  };
}
const plain = (color: string, volume = 1000) => ({ color, areas: {}, volume, open: 0 });
const box = (color: string, areas: Record<string, number>, volume = 1000) => ({ color, areas, volume, open: 0 });

/** The bodies written to an OBJ as the editor does: their corners in place and the colour of each face. */
const written = (shapes: WorkplaneShape[]) => exportMeshesToObj(shapes.map((shape) => {
  clearPaintedMeshCache();
  const painted = paintedWorldMesh(shape)!;
  return { name: "Box", color: shape.color, vertices: painted.mesh.vertices, faces: painted.mesh.faces, faceColors: painted.faceColors };
}));

describe("OBJ from layerling: out and in again the same body", () => {
  it("whichever side is painted, down to a single triangle", () => {
    for (let side = 0; side < 6; side += 1) {
      const text = exportMeshesToObj([mesh("Box", [0, 0, 0], 10, FACES.map((_, face) => (face >> 1 === side ? BLUE : RED)))]);
      const result = importedShapesFromObj("a.obj", text);
      expect(result).toMatchObject({ split: false, joinedColors: true, droppedVertexColors: false, missingMaterialColors: false });
      expect(result.shapes.map(look)).toEqual([box(RED, { [RED]: 500, [BLUE]: 100 })]);
      expect(result.shapes[0].importedMesh?.sourceFormat).toBe("json");
    }
    for (let painted = 0; painted < 12; painted += 1) {
      const text = exportMeshesToObj([mesh("Box", [0, 0, 0], 10, FACES.map((_, face) => (face === painted ? BLUE : RED)))]);
      expect(importedShapesFromObj("a.obj", text).shapes.map(look)).toEqual([box(RED, { [RED]: 550, [BLUE]: 50 })]);
    }
  });

  it("again and again: colours, size and place", () => {
    const first = importedShapesFromObj("a.obj", exportMeshesToObj([
      mesh("One", [0, 0, 0], 10, sides(RED, BLUE, GREEN, RED, BLUE, RED)), mesh("Two", [30, 5, 2], 6, sides(BLUE, BLUE, GREEN), BLUE), mesh("Three", [60, 0, 0], 4, sides(GREEN), GREEN),
    ]), [], { keepPosition: true });
    expect(first.shapes.map((shape) => shape.name)).toEqual(["a One", "a Two", "a Three"]);
    expect(first.shapes.map(look)).toEqual([box(RED, { [RED]: 300, [BLUE]: 200, [GREEN]: 100 }), box(BLUE, { [BLUE]: 180, [GREEN]: 36 }, 216), plain(GREEN, 64)]);
    const text = exportMeshesToObj(first.shapes.map((shape) => {
      clearPaintedMeshCache();
      const painted = paintedWorldMesh(shape)!;
      return painted ? { name: "Box", color: shape.color, vertices: painted.mesh.vertices, faces: painted.mesh.faces, faceColors: painted.faceColors } : mesh("Three", [60, 0, 0], 4, sides(GREEN), GREEN);
    }));
    const second = importedShapesFromObj("a.obj", text, [], { keepPosition: true });
    const place = ({ x, z, elevation, width, height, depth }: WorkplaneShape) => [x, z, elevation ?? 0, width, height, depth].map((value) => Math.round(value! * 1e6) / 1e6 + 0);
    expect(second.shapes.map(look)).toEqual(first.shapes.map(look));
    expect(second.shapes.map(place)).toEqual(first.shapes.map(place));
  });

  it("half in one colour and half in the other, the body keeps its own", () => {
    for (const color of [RED, BLUE]) {
      const [shape] = importedShapesFromObj("a.obj", exportMeshesToObj([mesh("Box", [0, 0, 0], 10, sides(RED, RED, RED, BLUE, BLUE, BLUE), color)])).shapes;
      expect(look(shape)).toEqual(box(color, { [RED]: 300, [BLUE]: 300 }));
      expect(look(importedShapesFromObj("a.obj", written([shape])).shapes[0])).toEqual(look(shape));
    }
  });

  it("a painted body with loose pieces is one body, a group of closed parts in their colours its parts", () => {
    const joined = (...parts: ObjExportMesh[]): ObjExportMesh => ({
      name: "Group", color: RED, vertices: parts.flatMap((part) => [...part.vertices]),
      faces: parts.flatMap((part, index) => part.faces.map(([a, b, c]): Point => [a + index * 8, b + index * 8, c + index * 8])), faceColors: parts.flatMap((part) => [...part.faceColors!]),
    });
    const loose = [mesh("", [20, 0, 0], 10, sides(RED)), mesh("", [40, 0, 0], 10, sides(BLUE))];
    expect(importedShapesFromObj("a.obj", exportMeshesToObj([joined(mesh("", [0, 0, 0], 10, sides(RED, BLUE)), ...loose)])).shapes.map(look)).toEqual([box(RED, { [RED]: 1100, [BLUE]: 700 }, 3000)]);
    const group = importedShapesFromObj("a.obj", exportMeshesToObj([joined(...loose)]));
    expect(group.joinedColors).toBe(false);
    expect(group.shapes.map(look)).toEqual([plain(RED), plain(BLUE)]);
    expect(group.shapes.map((shape) => shape.name)).toEqual(["a Group 1", "a Group 2"]);
  });

  it("says a face's colour in a comment, and only for a body of several colours", () => {
    const comments = (text: string) => text.split("\n").filter((line) => line.startsWith("#")).slice(2);
    expect(comments(exportMeshesToObj([mesh("Box", [0, 0, 0], 10, sides(RED))]))).toEqual([]);
    expect(comments(exportMeshesToObj([{ ...mesh("Box", [0, 0, 0], 10, sides(BLUE)) }]))).toEqual([]);
    expect(comments(exportMeshesToObj([{ ...mesh("Box", [0, 0, 0], 10, []), faceColors: undefined }]))).toEqual([]);
    expect(comments(exportMeshesToObj([mesh("Box", [0, 0, 0], 10, sides(RED, BLUE)), mesh("Next", [20, 0, 0], 10, sides(BLUE), BLUE)]))).toEqual(["# colour #ff0000", "# colour #0000ff", "# colour #ff0000"]);
    // To another program, and in another file, it is a comment.
    const foreign = exportMeshesToObj([mesh("Box", [0, 0, 0], 10, sides(RED, BLUE))]).split("\n").slice(1).join("\n");
    expect(importedShapesFromObj("a.obj", foreign).shapes.map((shape) => [shape.color, shape.paint?.length ?? 0])).toEqual(
      importedShapesFromObj("a.obj", foreign.replace(/^# colour.*\n/gm, "")).shapes.map((shape) => [shape.color, shape.paint?.length ?? 0]),
    );
  });

  it("faces without a colour stay so after a coloured one, in a body that has none either", () => {
    const uncoloured = { ...mesh("Box", [0, 0, 0], 10, []), color: undefined };
    for (const side of [0, 1, 5]) {
      const text = exportMeshesToObj([{ ...uncoloured, faceColors: FACES.map((_, face) => (face >> 1 === side ? RED : "")) }, mesh("Next", [20, 0, 0], 10, sides(BLUE), BLUE)]);
      const { shapes } = importedShapesFromObj("a.obj", text, [], { color: GREEN });
      expect(shapes.map(look)).toEqual([box(GREEN, { [GREEN]: 500, [RED]: 100 }), plain(BLUE)]);
    }
  });

  it("an older file, with the colours at the points alone, is one closed body too", () => {
    const old = exportMeshesToObj([mesh("Box", [0, 0, 0], 10, sides(BLUE, RED))]).replace(/^# colour.*\n/gm, "");
    const result = importedShapesFromObj("a.obj", old);
    expect(result.shapes).toHaveLength(1);
    expect(look(result.shapes[0])).toMatchObject({ volume: 1000, open: 0 });
  });
});

describe("OBJ from another program", () => {
  it("a closed body in several materials is one painted body", () => {
    const result = importedShapesFromObj("part.obj", other({ at: [0, 0, 0], materials: ["red", "blue"] }), [MTL]);
    expect(result).toMatchObject({ split: false, joinedColors: true });
    expect(result.shapes.map(look)).toEqual([box(RED, { [RED]: 500, [BLUE]: 100 })]);
    expect(result.shapes[0].name).toBe("part");
  });

  it("materials that are closed bodies stay bodies with their names, also where they touch", () => {
    for (const at of [[20, 0, 0], [10, 0, 0], [10, 10, 0]] as Point[]) {
      const result = importedShapesFromObj("part.obj", other({ at: [0, 0, 0], materials: ["red"] }, { at, materials: ["blue"] }), [MTL]);
      expect(result).toMatchObject({ split: true, joinedColors: false });
      expect(result.shapes.map(look)).toEqual([plain(RED), plain(BLUE)]);
      expect(result.shapes.map((shape) => shape.name)).toEqual(["part red", "part blue"]);
    }
  });

  it("decides shell by shell, and a hollow goes with the body round it", () => {
    const result = importedShapesFromObj("part.obj", other(
      { at: [0, 0, 0], materials: ["red", "blue"] }, { at: [3, 3, 3], size: 4, materials: ["green"], inwards: true }, { at: [20, 0, 0], materials: ["blue"] }, { at: [40, 0, 0], materials: ["red"] },
    ), [MTL], { keepPosition: true });
    expect(result.shapes.map(look)).toEqual([box(RED, { [RED]: 500, [BLUE]: 100, [GREEN]: 96 }, 936), plain(RED), plain(BLUE)]);
    expect(result.shapes.map((shape) => shape.x)).toEqual([5, 45, 25]);
  });

  it("what is not closed as a whole comes in as before", () => {
    const result = importedShapesFromObj("part.obj", other({ at: [0, 0, 0], materials: ["red", "blue"], without: 0 }, { at: [20, 0, 0], materials: ["green"] }), [MTL]);
    expect(result.joinedColors).toBe(false);
    expect(result.shapes.map((shape) => [shape.name, shape.color, shape.importedMesh!.triangleCount])).toEqual([["part red", RED, 9], ["part blue", BLUE, 2], ["part green", GREEN, 12]]);
  });

  it("without its .mtl it says so, and the body takes the colour of the import window", () => {
    const result = importedShapesFromObj("part.obj", other({ at: [0, 0, 0], materials: ["wood", "paper"] }), [], { color: "#123456" });
    expect(result.missingMaterialColors).toBe(true);
    expect(result.shapes).toHaveLength(1);
    expect(look(result.shapes[0])).toMatchObject({ color: "#123456", areas: { "#123456": 500 }, volume: 1000 });
  });

  it("more than 64 materials in the file stay bodies per material", () => {
    const boxes = Array.from({ length: 70 }, (_, at) => ({ at: [at * 20, 0, 0] as Point, materials: [`m${at}`, "red"] }));
    expect(importedShapesFromObj("part.obj", other(...boxes), [MTL])).toMatchObject({ joinedColors: false, shapes: { length: 71 } });
  });

  it("faces without a material are not counted as one of the 64", () => {
    const file = (count: number) => other(...Array.from({ length: count }, (_, at) => ({ at: [at * 20, 0, 0] as Point, materials: [`m${at}`] }))).replace("usemtl m0\n", "").replace("usemtl m0\n", "");
    expect(importedShapesFromObj("part.obj", file(64))).toMatchObject({ joinedColors: true, shapes: { length: 64 } });
    expect(importedShapesFromObj("part.obj", file(65))).toMatchObject({ joinedColors: false, shapes: { length: 66 } });
  });

  it("colours at the points: a face has that of its first one", () => {
    const text = ["# Another program", ...corners([0, 0, 0], 10).map((point, n) => `v ${point.join(" ")} ${n < 4 ? "1 0 0" : "0 0 1"}`), ...FACES.map((face) => `f ${face.map((corner) => corner + 1).join(" ")}`)].join("\n");
    expect(importedShapesFromObj("part.obj", text).shapes.map(look)).toEqual([box(RED, { [RED]: 500, [BLUE]: 100 })]);
  });

  it("keeps the normals of the file on the painted body", () => {
    const normals = [[0, 0, -1], [0, 0, 1], [0, -1, 0], [0, 1, 0], [-1, 0, 0], [1, 0, 0]];
    const text = [...corners([0, 0, 0], 10).map((point) => `v ${point.join(" ")}`), ...normals.map((normal) => `vn ${normal.join(" ")}`),
      ...FACES.map((face, at) => `usemtl ${at >> 1 === 3 ? "blue" : "red"}\nf ${face.map((corner) => `${corner + 1}//${(at >> 1) + 1}`).join(" ")}`)].join("\n");
    const [shape] = importedShapesFromObj("part.obj", text, [MTL]).shapes;
    expect(look(shape)).toEqual(box(RED, { [RED]: 500, [BLUE]: 100 }));
    const { positions, normals: own } = shape.importedMesh!;
    expect(own).toHaveLength(positions.length);
    for (let at = 0; at < positions.length; at += 9) {
      const [u, v] = [3, 6].map((from) => [0, 1, 2].map((axis) => positions[at + from + axis] - positions[at + axis]));
      const across = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      expect(across.reduce((sum, value, axis) => sum + value * own![at + axis], 0)).toBeCloseTo(100, 6);
    }
  });

  it("keeps the normals beside a body without normals, and has none where a part of it lacks them", () => {
    const normals = ["0 0 -1", "0 0 1", "0 -1 0", "0 1 0", "-1 0 0", "1 0 0"].map((normal) => `vn ${normal}`).join("\n");
    let face = -1;
    const text = (bare: (face: number) => boolean) => {
      face = -1;
      return other({ at: [0, 0, 0], materials: ["red", "blue"] }, { at: [20, 0, 0], materials: ["green"] }).replace("mtllib part.mtl", normals).replace(/^f .*$/gm, (line) => {
        face += 1;
        return bare(face) ? line : line.replace(/(\d+)/g, `$1//${((face % 12) >> 1) + 1}`);
      });
    };
    const has = (bare: (face: number) => boolean) => importedShapesFromObj("part.obj", text(bare), [MTL]).shapes.map((shape) => [shape.color, shape.importedMesh!.normals?.length ?? 0]);
    expect(has(() => false)).toEqual([[RED, 108], [GREEN, 108]]);
    expect(has((at) => at >= 12)).toEqual([[RED, 108], [GREEN, 0]]);
    expect(has((at) => at === 2)).toEqual([[RED, 0], [GREEN, 108]]);
  });
});

describe("OBJ: painted bodies in the editor", () => {
  it("a design keeps them, and the file kept with an older one is read as it was", async () => {
    const files = (...boxes: Parameters<typeof other>) => [new File([other(...boxes)], "part.obj"), new File([MTL], "part.mtl")];
    const imported = (await importModelFiles(files({ at: [0, 0, 0], materials: ["red", "blue"] })))!;
    expect(imported).toMatchObject({ failures: [], assets: [], notes: [] });
    const [shape] = imported.shapes;
    const again = (await importLylProject(await exportLylProject({
      projectId: "project", projectName: "Painted", createdAt: 1, modifiedAt: 2, shapes: [shape], history: [editorHistoryEntry([shape], [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    }))).shapes[0];
    expect(again.paint).toEqual(shape.paint);
    expect(look(again)).toEqual(look(shape));
    expect(importedShapeFromObj("part.obj", other({ at: [0, 0, 0], materials: ["red", "blue"] })).paint).toBeUndefined();
    // The note counts bodies and colours as one, only where they are.
    expect((await importModelFiles(files({ at: [0, 0, 0], materials: ["red"] }, { at: [20, 0, 0], materials: ["blue"] })))!.notes).toHaveLength(1);
    expect((await importModelFiles(files({ at: [0, 0, 0], materials: ["red", "blue"] }, { at: [20, 0, 0], materials: ["blue"] })))!.notes).toEqual([]);
  });
});
