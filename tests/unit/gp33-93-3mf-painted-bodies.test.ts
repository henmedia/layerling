// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { importModelFiles } from "@/lib/modelImport";
import { facesOfPaintedBodies, PAINTED_OBJECT_MAX_TRIANGLES, paintColouredBodies } from "@/lib/paintedColourBodies";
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

  it("a body in one colour at an edge of two painted bodies that have it too stays a body", () => {
    // At the edge x = z = 10 the box meets one side of each painted body in its own colour, one each way.
    const found: unknown[] = [];
    for (const one of [4, 1]) for (const two of [0, 5]) {
      const sides = (red: number, colour: string) => Array.from({ length: 6 }, (_, side) => (side === red ? RED : colour));
      const parts = [box([0, 0, 0], 10, RED), box([10, 0, 0], 10, sides(one, BLUE)), box([0, 0, 10], 10, sides(two, GREEN))];
      found.push(looks([parts]).map((body) => [body.volume, body.open]).sort());
    }
    expect(found).toEqual(Array(4).fill([[1000, 0], [2000, 0]]));
  });

  it("a closed painted body stays whole at the edge of one that is not closed", () => {
    for (let side = 0; side < 12; side += 1) {
      const closed = box([0, 0, 0], 10, [RED, RED, RED, RED, RED, BLUE]);
      const torn = without(box([10, 0, 10], 10, [BLUE, RED, RED, RED, RED, RED]), side);
      const whole = looks([[closed, torn]]).filter((body) => body.paint.length);
      expect(whole).toEqual([{ color: RED, paint: [BLUE], areas: { [RED]: 500, [BLUE]: 100 }, volume: 1000, open: 0 }]);
    }
  });

  it("painted bodies that lie on each other with sides of one colour keep them", () => {
    const below = (colour: string) => box([0, 0, 0], 10, [colour, RED, colour, colour, colour, colour]);
    const above = (colour: string, x = 0) => box([x, 0, 10], 10, [RED, colour, colour, colour, colour, colour]);
    expect(looks([[below(BLUE), above(BLUE)]])).toEqual([{ color: BLUE, paint: [RED], areas: { [BLUE]: 1000, [RED]: 200 }, volume: 2000, open: 0 }]);
    expect(looks([[below(BLUE), above(GREEN)]])).toEqual([{ color: BLUE, paint: [RED, GREEN], areas: { [BLUE]: 500, [GREEN]: 500, [RED]: 200 }, volume: 2000, open: 0 }]);
    // Four in a square, red where they meet: at the edge in the middle eight red sides meet.
    const four = [box([0, 0, 0], 10, [BLUE, BLUE, BLUE, RED, BLUE, RED]), box([10, 0, 0], 10, [GREEN, GREEN, GREEN, RED, RED, GREEN]), box([0, 10, 0], 10, [GREEN, GREEN, RED, GREEN, GREEN, RED]), box([10, 10, 0], 10, [BLUE, BLUE, RED, BLUE, RED, BLUE])];
    expect(looks([four])).toEqual([{ color: BLUE, paint: [RED, GREEN], areas: { [BLUE]: 800, [GREEN]: 800, [RED]: 800 }, volume: 4000, open: 0 }]);
    // A body in the colour of the side it lies on stays one of its own.
    expect(looks([[below(BLUE), box([0, 0, 10], 10, RED)]])).toEqual([{ color: BLUE, paint: [RED], areas: { [BLUE]: 500, [RED]: 100 }, volume: 1000, open: 0 }, plain(RED, 1000)]);
  });

  it("they keep it too where a fan of many bodies meets them at an edge", () => {
    // Sixteen wedges beside the boxes, all with one edge on that between them: 36 faces there.
    const spoke = (n: number): Point[] => [0, 10].map((y): Point => [10 * Math.cos((95 + n * 10) * (Math.PI / 180)), y, 10 + 10 * Math.sin((95 + n * 10) * (Math.PI / 180))]);
    const fan = Array.from({ length: 16 }, (_, n): Part => {
      const [a, b]: Point[] = [[0, 0, 10], [0, 10, 10]], [c, d] = spoke(n), [e, f] = spoke(n + 1);
      return { corners: [a, c, e, b, f, d, a, b, d, a, d, c, a, e, f, a, f, b, c, d, f, c, f, e].flat(), colours: Array(8).fill(BLACK) };
    });
    const boxes = (above: string) => [box([0, 0, 0], 10, [BLUE, RED, BLUE, BLUE, BLUE, BLUE]), box([0, 0, 10], 10, [RED, above, above, above, above, above])];
    for (const above of [BLUE, GREEN]) {
      const [body, ...others] = looks([[...boxes(above), ...fan]]);
      expect(body).toMatchObject({ color: BLUE, volume: 2000, open: 0 });
      expect(body.areas[RED]).toBe(200);
      expect(others.map((other) => [other.color, other.paint, other.open])).toEqual([[BLACK, [], 0]]);
      expect(others[0].volume).toBeGreaterThan(0);
    }
  });

  it("in any stack of boxes that touch, the painted ones stay whole and those in one colour their own", () => {
    let seed = 7;
    const random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) >>> 8) / 0x7fffff;
    const wrong: string[] = [];
    for (let run = 0; run < 3000; run += 1) {
      const boxes: { at: Point; sides: number[] }[] = [];
      for (let place = 0; place < 8; place += 1) {
        if (random() < 0.4) continue;
        const own = Math.floor(random() * 3), one = random() < 0.4;
        boxes.push({ at: [place & 1, (place >> 1) & 1, place >> 2], sides: Array.from({ length: 6 }, () => (one || random() < 0.6 ? own : Math.floor(random() * 3))) });
      }
      const found = facesOfPaintedBodies(boxes.flatMap(({ at }) => box(at, 1, RED).corners), boxes.flatMap(({ sides }) => sides.flatMap((colour) => [colour, colour])));
      const right = boxes.every(({ sides }, index) => Array.from({ length: 12 }, (_, face) => Boolean(found?.[index * 12 + face])).every((painted) => painted === new Set(sides).size > 1));
      if (!right) wrong.push(boxes.map(({ at, sides }) => `${at.join("")}:${sides.join("")}`).join(" "));
    }
    expect(wrong).toEqual([]);
  });

  it("painted bodies that meet along the rim of sides in one colour, with room between them or one reaching into the other", () => {
    const rim: Point[] = [[0, 0, 10], [10, 0, 10], [10, 10, 10], [0, 10, 10]];
    const cap = (z: number, down: boolean): Part => ({ corners: rim.flatMap((point, at) => (down ? [rim[(at + 1) % 4], point] : [point, rim[(at + 1) % 4]]).concat([[5, 5, z]]).flat()), colours: Array(4).fill(RED) });
    const both = (part: Part, more: Part): Part => ({ corners: [...part.corners, ...more.corners], colours: [...part.colours, ...more.colours] });
    const bodies = (top: number, bottom: number) => [both(without(box([0, 0, 0], 10, BLUE), 2, 3), cap(top, false)), both(without(box([0, 0, 10], 10, GREEN), 0, 1), cap(bottom, true))];
    const seen = (top: number, bottom: number) => looks([bodies(top, bottom)]).map((body) => [body.color, body.paint.sort(), body.volume, body.open]);
    expect(seen(11, 13)).toEqual([[BLUE, [GREEN, RED], 1933.33, 0]]);
    expect(seen(12, 12)).toEqual([[BLUE, [GREEN, RED], 2000, 0]]);
    // Reaching into each other they are, triangle for triangle, a painted box with a red body in it.
    expect(seen(13, 11)).toEqual([[BLUE, [GREEN], 2000, 0], [RED, [], 66.67, 0]]);
  });

  it("a body in one colour that lies in a painted one along an edge stays a body", () => {
    // A wedge along the lower front edge of the box, half as steep as its front, and the box round it.
    const wedge: Part = {
      corners: [[0, 0, 0], [0, 8, 0], [10, 8, 0], [0, 0, 0], [10, 8, 0], [10, 0, 0], [0, 0, 0], [10, 0, 0], [10, 8, 8], [0, 0, 0], [10, 8, 8], [0, 8, 8],
        [0, 8, 0], [0, 8, 8], [10, 8, 8], [0, 8, 0], [10, 8, 8], [10, 8, 0], [0, 0, 0], [0, 8, 8], [0, 8, 0], [10, 0, 0], [10, 8, 0], [10, 8, 8]].flat(),
      colours: Array(8).fill(GREEN),
    };
    for (const colours of [[RED, RED, BLUE, RED, RED, RED], [BLUE, RED, RED, RED, RED, RED]]) {
      expect(looks([[wedge, box([0, 0, 0], 10, colours)]]).map((body) => [body.color, body.volume, body.open])).toEqual([[GREEN, 320, 0], [RED, 1000, 0]]);
      expect(looks([[box([0, 0, 0], 10, colours), wedge]]).map((body) => [body.color, body.volume, body.open])).toEqual([[RED, 1000, 0], [GREEN, 320, 0]]);
    }
    // The painted one is the wedge, in a box in one colour: which face goes with which cannot be told from the edge alone.
    for (const [bottom, slope] of [[RED, BLUE], [BLUE, RED]]) {
      const painted: Part = { ...wedge, colours: [bottom, bottom, slope, slope, RED, RED, RED, RED] };
      for (const parts of [[painted, box([0, 0, 0], 10, GREEN)], [box([0, 0, 0], 10, GREEN), painted]]) {
        expect(looks([parts]).map((body) => [body.volume, body.open, body.paint.length]).sort()).toEqual([[1000, 0, 0], [320, 0, 1]]);
      }
    }
  });

  it("a hollow goes with the body whose material is round it, in bodies one inside the other too", () => {
    const nested = (outer: string | string[], outerHollow: string, inner: string, hollow: string | string[]) =>
      looks([[box([0, 0, 0], 20, outer), box([2, 2, 2], 16, outerHollow, true), box([4, 4, 4], 12, inner), box([6, 6, 6], 8, hollow, true)]]).map((body) => [body.color, body.volume, body.open]);
    // 20^3 - 16^3 and 12^3 - 8^3, whichever colours the hollows have.
    expect(nested(BLUE, BLUE, RED, BLUE)).toEqual([[BLUE, 3904, 0], [RED, 1216, 0]]);
    expect(nested(BLUE, BLUE, RED, RED)).toEqual([[BLUE, 3904, 0], [RED, 1216, 0]]);
    // The inner one painted by its hollow, the outer one by its sides: of one object they are one body, nothing solid.
    expect(nested([RED, BLUE, RED, RED, RED, RED], RED, GREEN, [RED, BLUE, RED, RED, RED, RED])).toEqual([[RED, 5120, 0]]);
    expect(nested([RED, BLUE, RED, RED, RED, RED], RED, GREEN, GREEN)).toEqual([[RED, 3904, 0], [GREEN, 1216, 0]]);
    expect(nested([RED, BLUE, RED, RED, RED, RED], RED, GREEN, BLUE)).toEqual([[RED, 5120, 0]]);
    // A body set into the full material of another one, over a hollow of that one: the hollow is not its own.
    expect(looks([[box([0, 0, 0], 20, RED), box([8, 8, 8], 4, RED, true), box([6, 6, 6], 8, GREEN)]]).map((body) => [body.color, body.volume, body.paint.length])).toEqual([[RED, 7936, 0], [GREEN, 512, 0]]);
  });

  it("many hollow bodies beside a painted one keep their hollows", () => {
    const parts = [box([-20, 0, 0], 10, [RED, BLUE, RED, RED, RED, RED])];
    // In one row, so many of them lie in the way of each hollow.
    for (let at = 0; at < 4000; at += 1) {
      const place: Point = [0, at * 12, 0];
      parts.push(box(place, 10, GREEN));
      if (at < 3500) parts.push(box([place[0] + 3, place[1] + 3, place[2] + 3], 4, GREEN, true));
    }
    const started = performance.now();
    expect(looks([parts]).map((body) => [body.color, body.volume, body.open])).toEqual([[RED, 1000, 0], [GREEN, 4_000_000 - 3500 * 64, 0]]);
    expect(performance.now() - started).toBeLessThan(30_000);
  }, 60_000);

  it("where there are too many hollows to look through, each stays with its colour as long as a body has it", () => {
    // A bar with ten thousand sides, all of them along the way of every hollow in it.
    const sides = 10_000, ends: Point[][] = [-1, 400].map((x) => Array.from({ length: sides }, (_, at): Point => [x, Math.cos((2 * Math.PI * at) / sides) * 50, -Math.sin((2 * Math.PI * at) / sides) * 50]));
    const corners: number[] = [];
    for (let at = 0; at < sides; at += 1) {
      const [a, b, c, d] = [ends[0][at], ends[1][at], ends[1][(at + 1) % sides], ends[0][(at + 1) % sides]];
      corners.push(...a, ...b, ...c, ...a, ...c, ...d);
      if (at > 1) corners.push(...ends[0][0], ...ends[0][at - 1], ...ends[0][at], ...ends[1][0], ...ends[1][at], ...ends[1][at - 1]);
    }
    const bar: Part = { corners, colours: Array(corners.length / 9).fill(GREEN) };
    const hollows = (colour: string) => Array.from({ length: 4000 }, (_, at) => box([(at % 100) * 4, Math.floor(at / 100) - 20, 0], 0.5, colour, true));
    const painted = box([0, 100, 0], 10, [RED, BLUE, RED, RED, RED, RED]);
    const own = looks([[painted, bar, ...hollows(GREEN)]]);
    expect(own.map((body) => [body.color, body.open])).toEqual([[RED, 0], [GREEN, 0]]);
    expect(own[0].volume).toBe(1000);
    // No body in the hollows' colour: they go with the painted one instead of standing alone inside out.
    const other = looks([[painted, bar, ...hollows(BLACK)]]);
    expect(other.map((body) => [body.paint.length, body.volume, body.open])).toEqual([[2, 500, 0], [0, expect.any(Number), 0]]);
  }, 60_000);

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
