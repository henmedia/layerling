// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { importModelFiles } from "@/lib/modelImport";
import { PAINTED_OBJECT_MAX_TRIANGLES, paintColouredBodies } from "@/lib/paintedColourBodies";
import { clearPaintedMeshCache, paintedWorldMesh } from "@/lib/paintMesh";
import { exportMeshesTo3mf } from "@/lib/threemfExport";
import { importedShapeFrom3mf, importedShapesFrom3mf } from "@/lib/threemfImport";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A closed body in several colours came in as one open shell per colour, layerling's own painted 3MF too: a painted box
 * as two bodies with open edges. Now it is one body, its largest colour its own, the others its paint. Colours that are
 * closed bodies of their own stay bodies.
 */
const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const RED = "#ff0000", GREEN = "#00ff00", BLUE = "#0000ff", BLACK = "#000000";

type Point = [number, number, number];
type Part = { corners: number[]; colours: (string | null)[] };

/** The twelve triangles of a box, two per side in the order bottom, top, front, back, left, right, in one colour or one per side; `inwards` turned round. */
function box(min: Point, size: Point | number, colour: string | null | (string | null)[], inwards = false): Part {
  const [w, d, h] = typeof size === "number" ? [size, size, size] : size;
  const at = (n: number) => [min[0] + (n & 1) * w, min[1] + ((n >> 1) & 1) * d, min[2] + ((n >> 2) & 1) * h];
  return {
    corners: [[0, 2, 3], [0, 3, 1], [4, 5, 7], [4, 7, 6], [0, 1, 5], [0, 5, 4], [2, 6, 7], [2, 7, 3], [0, 4, 6], [0, 6, 2], [1, 3, 7], [1, 7, 5]]
      .flatMap(([a, b, c]) => (inwards ? [a, c, b] : [a, b, c]).flatMap(at)),
    colours: Array.from({ length: 12 }, (_, face) => (Array.isArray(colour) ? colour[face >> 1] : colour)),
  };
}
const without = (part: Part, ...faces: number[]): Part => ({
  corners: part.corners.filter((_, index) => !faces.includes(Math.floor(index / 9))),
  colours: part.colours.filter((_, face) => !faces.includes(face)),
});

/** A 3MF with the parts of each object in one mesh, a colour per triangle (null: none); every corner written for itself. */
function file(objects: Part[][], { application = "Another program", own }: { application?: string; own?: string } = {}) {
  const colours = [...new Set(objects.flat().flatMap((part) => part.colours).concat(own ?? null))].filter((colour): colour is string => colour !== null);
  const meshes = objects.map((parts, index) => {
    const corners = parts.flatMap((part) => part.corners);
    let vertices = "";
    for (let at = 0; at < corners.length; at += 3) vertices += `<vertex x="${corners[at]}" y="${corners[at + 1]}" z="${corners[at + 2]}"/>`;
    const triangles = parts.flatMap((part) => part.colours).map((colour, face) => `<triangle v1="${face * 3}" v2="${face * 3 + 1}" v3="${face * 3 + 2}"${colour === null ? "" : ` pid="99" p1="${colours.indexOf(colour)}"`}/>`).join("");
    return `<object id="${index + 1}" type="model" name="Part ${index + 1}"${own ? ` pid="99" pindex="${colours.indexOf(own)}"` : ""}><mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh></object>`;
  });
  return zipSync({
    "3D/3dmodel.model": strToU8(`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><metadata name="Application">${application}</metadata><resources>
      <basematerials id="99">${colours.map((colour) => `<base name="Color 1" displaycolor="${colour}"/>`).join("")}</basematerials>${meshes.join("")}</resources>
      <build>${objects.map((_, index) => `<item objectid="${index + 1}"/>`).join("")}</build></model>`),
  }).slice().buffer as ArrayBuffer;
}
const read = (...args: Parameters<typeof file>) => importedShapesFrom3mf("part.3mf", file(...args), { keepPosition: true });

/** What there is to see of a body: its colour, those of its paint, the area of each, its volume and the edges that lack their partner. */
function look(shape: WorkplaneShape) {
  clearPaintedMeshCache();
  const positions = shape.importedMesh!.positions;
  const edges = new Map<string, number>();
  const corner = (at: number) => positions.slice(at, at + 3).map((value) => value.toFixed(4)).join();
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
    const colour = painted.faceColors[index];
    areas[colour] = (areas[colour] ?? 0) + Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  });
  return {
    color: shape.color,
    paint: shape.paint?.map((stroke) => stroke.color) ?? [],
    areas: Object.fromEntries(Object.entries(areas).map(([colour, area]) => [colour, Math.round(area * 100) / 100])),
    volume: Math.round(volume * 100) / 100,
    open: [...edges.values()].filter((count) => count !== 0).length,
  };
}
const plain = (color: string, volume: number) => ({ color, paint: [], areas: {}, volume, open: 0 });
const looks = (...args: Parameters<typeof file>) => read(...args).shapes.map(look);

describe("3MF: a closed body in several colours is one painted body", () => {
  it("a box with a side in another colour", () => {
    const result = read([[box([0, 0, 0], 10, [RED, BLUE, RED, RED, RED, RED])]]);
    expect(result).toMatchObject({ split: false, objects: 1, joinedColors: true, painted: 0, droppedColors: false });
    expect(result.shapes.map(look)).toEqual([{ color: RED, paint: [BLUE], areas: { [RED]: 500, [BLUE]: 100 }, volume: 1000, open: 0 }]);
    expect(result.shapes[0]).toMatchObject({ name: "part", width: 10, depth: 10, height: 10 });
    // It carries its mesh itself: a design does not build it from the file again, where it would have no paint.
    expect(result.shapes[0].importedMesh?.sourceFormat).toBe("json");
  });

  it("takes the colour that covers most, by area, not by the number of triangles", () => {
    const flat = box([0, 0, 0], [100, 100, 1], [RED, BLUE, RED, RED, RED, RED]);
    expect(looks([[flat]])[0]).toMatchObject({ color: RED, paint: [BLUE] });
    const thin = box([0, 0, 0], [100, 100, 1], [BLUE, BLUE, RED, RED, RED, RED]);
    expect(looks([[thin]])[0]).toMatchObject({ color: BLUE, paint: [RED], areas: { [BLUE]: 20000, [RED]: 400 } });
    // As much of one as of the other: the object's own, else the first.
    const half = box([0, 0, 0], 10, [RED, BLUE, RED, BLUE, RED, BLUE]);
    expect(looks([[half]])[0].color).toBe(RED);
    expect(looks([[half]], { own: BLUE })[0].color).toBe(BLUE);
  });

  it("bodies that are closed in their colour stay bodies, also where they touch", () => {
    for (const place of [[20, 0, 0], [10, 0, 0], [10, 10, 0], [10, 10, 10], [0, 0, 10]] as Point[]) {
      const result = read([[box([0, 0, 0], 10, RED), box(place, 10, BLUE)]]);
      expect(result).toMatchObject({ split: true, joinedColors: false });
      expect(result.shapes.map(look)).toEqual([plain(RED, 1000), plain(BLUE, 1000)]);
    }
  });

  it("two boxes joined to one, the wall between them gone, are one body", () => {
    const joined = [without(box([0, 0, 0], 10, RED), 10, 11), without(box([10, 0, 0], 10, BLUE), 8, 9)];
    expect(looks([joined])).toEqual([{ color: RED, paint: [BLUE], areas: { [RED]: 500, [BLUE]: 500 }, volume: 2000, open: 0 }]);
  });

  it("decides shell by shell in an object that has both", () => {
    const parts = [box([0, 0, 0], 10, [RED, BLUE, RED, RED, RED, RED]), box([20, 0, 0], 10, RED), box([40, 0, 0], 10, GREEN), box([10, 0, 0], 10, BLACK)];
    const result = read([parts]);
    expect(result).toMatchObject({ split: true, objects: 1, joinedColors: true });
    expect(result.shapes.map(look)).toEqual([
      { color: RED, paint: [BLUE], areas: { [RED]: 500, [BLUE]: 100 }, volume: 1000, open: 0 }, plain(RED, 1000), plain(GREEN, 1000), plain(BLACK, 1000),
    ]);
    // Where they stood in the file.
    expect(result.shapes.map((shape) => shape.x)).toEqual([5, 25, 45, 15]);
  });

  it("all painted bodies of an object are one body, so a thousand of them are not a thousand", () => {
    const parts = Array.from({ length: 1000 }, (_, at) => box([(at % 40) * 20, Math.floor(at / 40) * 20, 0], 10, [RED, at % 2 ? BLUE : GREEN, RED, RED, RED, RED]));
    const [body, ...more] = looks([parts]);
    expect(more).toEqual([]);
    expect(body).toMatchObject({ color: RED, areas: { [RED]: 500_000, [BLUE]: 50_000, [GREEN]: 50_000 }, volume: 1_000_000, open: 0 });
  });

  it("each object of a file on its own", () => {
    const result = read([[box([0, 0, 0], 10, [RED, BLUE, RED, RED, RED, RED])], [box([20, 0, 0], 10, [BLUE, RED, BLUE, BLUE, BLUE, BLUE])], [box([40, 0, 0], 10, GREEN), box([60, 0, 0], 10, RED)]]);
    expect(result).toMatchObject({ split: true, objects: 3 });
    expect(result.shapes.map((shape) => [shape.name, shape.color, shape.paint?.[0].color])).toEqual([
      ["part Part 1", RED, BLUE], ["part Part 2", BLUE, RED], ["part Part 3 1", GREEN, undefined], ["part Part 3 2", RED, undefined],
    ]);
  });

  it("a body that is not closed comes in as before, a body per colour", () => {
    const torn = without(box([0, 0, 0], 10, [RED, BLUE, RED, RED, RED, RED]), 0);
    const result = read([[torn, box([20, 0, 0], 10, GREEN)]]);
    expect(result.joinedColors).toBe(false);
    expect(result.shapes.map((shape) => [shape.color, shape.importedMesh!.triangleCount])).toEqual([[RED, 9], [BLUE, 2], [GREEN, 12]]);
    // Of a file with one torn and one whole body, the whole one is painted.
    expect(read([[torn, box([20, 0, 0], 10, [GREEN, BLACK, GREEN, GREEN, GREEN, GREEN])]]).shapes.map((shape) => [shape.color, shape.paint?.length ?? 0])).toEqual([[RED, 0], [BLUE, 0], [GREEN, 1]]);
  });

  it("a hollow goes with the body round it, whatever its colour", () => {
    const hollow = (colour: string, at: Point = [3, 3, 3]) => box(at, 4, colour, true);
    // A cutter with a colour of its own, all inside: it was a body turned inside out.
    expect(looks([[box([0, 0, 0], 10, RED), hollow(BLUE)]])).toEqual([{ color: RED, paint: [BLUE], areas: { [RED]: 600, [BLUE]: 96 }, volume: 936, open: 0 }]);
    // In its body's colour: nothing to paint, and beside a painted body it still goes with its own.
    expect(looks([[box([0, 0, 0], 10, RED), hollow(RED), box([20, 0, 0], 10, BLUE)]])).toEqual([plain(RED, 936), plain(BLUE, 1000)]);
    expect(looks([[box([0, 0, 0], 10, RED), hollow(RED), box([20, 0, 0], 10, [RED, BLUE, RED, RED, RED, RED])]]).map((body) => [body.paint, body.volume, body.open])).toEqual([[[], 936, 0], [[BLUE], 1000, 0]]);
    expect(looks([[box([0, 0, 0], 10, [RED, BLUE, RED, RED, RED, RED]), hollow(RED), box([20, 0, 0], 10, RED)]]).map((body) => [body.paint, body.volume, body.open])).toEqual([[[BLUE], 936, 0], [[], 1000, 0]]);
    // What fills the hollow is a body of its own and is not taken for the one round it.
    for (const inner of [box([3, 3, 3], 4, BLUE), box([3, 3, 3], [4, 4, 2], BLUE), box([4, 4, 4], 2, BLUE)]) {
      const bodies = looks([[box([0, 0, 0], 10, RED), hollow(RED), inner]]);
      expect(bodies.map((body) => [body.color, body.paint, body.open])).toEqual([[RED, [], 0], [BLUE, [], 0]]);
      expect(bodies[0].volume).toBe(936);
    }
  });

  it("two painted bodies along one edge, and a plain one beside them, are kept apart", () => {
    for (let side = 0; side < 6; side += 1) {
      const colours = Array.from({ length: 6 }, (_, at) => (at === side ? BLUE : RED));
      expect(looks([[box([0, 0, 0], 10, colours), box([10, 10, 0], 10, RED)]]).map((body) => [body.volume, body.open, body.paint])).toEqual([[1000, 0, [BLUE]], [1000, 0, []]]);
      expect(looks([[box([0, 0, 0], 10, colours), box([10, 0, 0], 10, GREEN)]]).map((body) => [body.volume, body.open, body.paint])).toEqual([[1000, 0, [BLUE]], [1000, 0, []]]);
    }
  });

  it("faces without a colour take one no other has; the body's own is the one of the import window", () => {
    const some = [null, BLUE, null, null, null, null];
    const uncoloured = importedShapesFrom3mf("part.3mf", file([[box([0, 0, 0], 10, some)]]), { color: "#123456" }).shapes.map(look);
    expect(uncoloured).toMatchObject([{ color: "#123456", paint: [BLUE] }]);
    const few = importedShapesFrom3mf("part.3mf", file([[box([0, 0, 0], 10, [null, BLUE, BLUE, BLUE, BLUE, BLUE])]]), { color: BLUE }).shapes.map(look);
    expect(few[0].color).toBe(BLUE);
    expect(few[0].paint).toHaveLength(1);
    expect(few[0].paint[0]).not.toBe(BLUE);
  });

  it("a face without an area in another colour is no body beside the painted one", () => {
    const flat: Part = { corners: [0, 0, 0, 0, 0, 0, 10, 0, 0], colours: [GREEN] };
    expect(looks([[box([0, 0, 0], 10, [RED, BLUE, RED, RED, RED, RED]), flat]])).toHaveLength(1);
  });

  it("more colours than bodies are made of are dropped as before", () => {
    const many = Array.from({ length: 70 }, (_, at) => box([at * 20, 0, 0], 10, [`#${(at + 16).toString(16).padStart(6, "0")}`, RED, RED, RED, RED, RED]));
    const result = read([many]);
    expect(result).toMatchObject({ droppedColors: true, joinedColors: false, split: false });
    expect(result.shapes[0].paint).toBeUndefined();
  });

  it("an object of more than a million triangles is left as it is, before any of them is read", () => {
    const object = (count: number) => {
      const own = box([0, 0, 0], 10, [RED, BLUE, RED, RED, RED, RED]);
      const triangles = {
        positions: own.corners, items: new Array<number>(count).fill(0), keys: Array.from({ length: count }, (_, face) => own.colours[face % 12]!), paints: null,
        colors: new Map([RED, BLUE].map((color) => [color, { color }])), refined: new Set<number>(), partOf: new Map<string, string | null>(), ownKeys: new Map<number, string>(),
      };
      const before = [...triangles.keys];
      const joined = paintColouredBodies(triangles, { maxColours: 64, oneBodyEach: false });
      return { joined, same: triangles.keys.every((key, index) => key === before[index]) };
    };
    expect(object(12)).toEqual({ joined: true, same: false });
    expect(object(PAINTED_OBJECT_MAX_TRIANGLES + 1)).toEqual({ joined: false, same: true });
  });

  it("two filaments of one colour leave nothing to paint", () => {
    const mesh = box([0, 0, 0], 10, null);
    let vertices = "";
    for (let at = 0; at < mesh.corners.length; at += 3) vertices += `<vertex x="${mesh.corners[at]}" y="${mesh.corners[at + 1]}" z="${mesh.corners[at + 2]}"/>`;
    const triangles = Array.from({ length: 12 }, (_, face) => `<triangle v1="${face * 3}" v2="${face * 3 + 1}" v3="${face * 3 + 2}"/>`).join("");
    const cube = (filaments: string) => importedShapesFrom3mf("part.3mf", zipSync({
      "3D/3dmodel.model": strToU8(`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><resources><object id="1" type="model"><mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`),
      "Metadata/Slic3r_PE_model.config": strToU8('<config><object id="1"><volume firstid="0" lastid="6"><metadata type="volume" key="extruder" value="1"/></volume><volume firstid="7" lastid="11"><metadata type="volume" key="extruder" value="2"/></volume></object></config>'),
      "Metadata/Slic3r_PE.config": strToU8(`; filament_colour = ${filaments}\n`),
    }).slice().buffer as ArrayBuffer).shapes.map(look);
    expect(cube("#FF0000;#FF0000")).toEqual([plain(RED, 1000)]);
    expect(cube("#FF0000;#0000FF")).toEqual([{ color: RED, paint: [BLUE], areas: { [RED]: 350, [BLUE]: 250 }, volume: 1000, open: 0 }]);
  });

  it("paint of the slicer lies over the colours", () => {
    const filaments = { "Metadata/project_settings.config": strToU8(JSON.stringify({ filament_colour: ["#ffffff", GREEN] })) };
    const painted = (text: string) => {
      const mesh = box([0, 0, 0], 10, null);
      let vertices = "";
      for (let at = 0; at < mesh.corners.length; at += 3) vertices += `<vertex x="${mesh.corners[at]}" y="${mesh.corners[at + 1]}" z="${mesh.corners[at + 2]}"/>`;
      // The object red, its top blue, and on the front the slicer's green, on a face without a colour of its own.
      const triangles = Array.from({ length: 12 }, (_, face) => `<triangle v1="${face * 3}" v2="${face * 3 + 1}" v3="${face * 3 + 2}"${face >> 1 === 1 ? ' pid="99" p1="1"' : ""}${face === 4 ? ` paint_color="${text}"` : ""}/>`).join("");
      return importedShapesFrom3mf("part.3mf", zipSync({
        "3D/3dmodel.model": strToU8(`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><resources><basematerials id="99"><base displaycolor="${RED}"/><base displaycolor="${BLUE}"/></basematerials>
          <object id="1" type="model" pid="99" pindex="0"><mesh><vertices>${vertices}</vertices><triangles>${triangles}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`),
        ...filaments,
      }).slice().buffer as ArrayBuffer).shapes.map(look);
    };
    expect(painted("8")).toEqual([{ color: RED, paint: expect.arrayContaining([BLUE, GREEN]), areas: { [RED]: 450, [BLUE]: 100, [GREEN]: 50 }, volume: 1000, open: 0 }]);
    // Split by the slicer, its pieces meet the neighbours in the middle of a side.
    expect(painted("801")).toEqual([{ color: RED, paint: expect.arrayContaining([BLUE, GREEN]), areas: { [RED]: 475, [BLUE]: 100, [GREEN]: 25 }, volume: 1000, open: 0 }]);
  });
});

/** A body as the export writes it: its corners and the colour of each face. */
function exported(shapes: WorkplaneShape[]) {
  const bytes = exportMeshesTo3mf(shapes.map((shape) => {
    clearPaintedMeshCache();
    const painted = paintedWorldMesh(shape)!;
    return { name: shape.name, color: shape.color, vertices: painted.mesh.vertices, faces: painted.mesh.faces, faceColors: painted.faceColors };
  }));
  return bytes.slice().buffer as ArrayBuffer;
}

describe("3MF: painted bodies through a file", () => {
  it("out and in again they are the same: body, colours, size and place", () => {
    const parts: Part[][] = [
      [box([5, 0, 0], 10, [RED, BLUE, RED, RED, RED, RED])],
      [box([0, 0, 0], [30, 10, 5], [RED, BLUE, GREEN, RED, BLACK, RED]), box([3, 3, 1], [4, 4, 2], BLUE, true)],
      [box([0, 0, 0], 10, [RED, BLUE, RED, BLUE, RED, BLUE])],
    ];
    parts.forEach((object) => {
      const first = read([object]).shapes;
      expect(first).toHaveLength(1);
      const second = importedShapesFrom3mf("part.3mf", exported(first), { keepPosition: true }).shapes;
      const third = importedShapesFrom3mf("part.3mf", exported(second), { keepPosition: true }).shapes;
      expect(second.map(look)).toEqual(first.map(look));
      const place = ({ x, z, elevation, width, height, depth }: WorkplaneShape) => ({ x, z, elevation, width, height, depth });
      expect(second.map(place)).toEqual(first.map(place));
      expect(third.map((shape) => ({ ...shape, id: "" }))).toEqual(second.map((shape) => ({ ...shape, id: "" })));
    });
  });

  it("an object layerling wrote with paint on a part of it is one body again, loose pieces and all", () => {
    const text = [box([0, 0, 0], 10, [RED, BLUE, RED, RED, RED, RED]), box([20, 0, 0], 10, RED), box([40, 0, 0], 10, BLUE)];
    expect(looks([text], { application: "layerling" })).toEqual([{ color: RED, paint: [BLUE], areas: { [RED]: 1100, [BLUE]: 700 }, volume: 3000, open: 0 }]);
    expect(looks([text])).toHaveLength(3);
    // A group in the colours of its parts, each whole: its parts, as before.
    expect(looks([text.slice(1)], { application: "layerling" })).toEqual([plain(RED, 1000), plain(BLUE, 1000)]);
  });

  it("a design keeps them, and one saved before opens as it was", async () => {
    const buffer = file([[box([0, 0, 0], 10, [RED, BLUE, RED, RED, RED, RED])]]);
    const reopened = async (shape: WorkplaneShape) => (await importLylProject(await exportLylProject({
      projectId: "project", projectName: "Painted", createdAt: 1, modifiedAt: 2, shapes: [shape], history: [editorHistoryEntry([shape], [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    }))).shapes[0];
    const imported = await importModelFiles([new File([buffer], "part.3mf")]);
    expect(imported).toMatchObject({ failures: [], assets: [], notes: [], importedFileNames: ["part.3mf"] });
    const [shape] = imported!.shapes;
    const again = await reopened(shape);
    expect(again.paint).toEqual(shape.paint);
    expect(look(again)).toEqual(look(shape));
    // The kept file is read as it always was, without colours.
    expect(importedShapeFrom3mf("part.3mf", buffer, { saved: true }).paint).toBeUndefined();
  });

  it("the note counts bodies and colours as one only where they are", async () => {
    const notes = async (...parts: Part[]) => (await importModelFiles([new File([file([parts])], "part.3mf")]))!.notes;
    expect(await notes(box([0, 0, 0], 10, RED), box([20, 0, 0], 10, BLUE))).toHaveLength(1);
    expect(await notes(box([0, 0, 0], 10, [RED, BLUE, RED, RED, RED, RED]), box([20, 0, 0], 10, BLUE))).toEqual([]);
  });
});
