import { layerlingToZUp, type MeshPoint } from "@/lib/meshCoordinates";
import { TextChunks } from "@/lib/textChunks";

export type ObjExportMesh = {
  name: string;
  /** "#rrggbb"; written as a vertex colour, anything else leaves the body without one. */
  color?: string;
  /** A colour per face, for a body whose parts keep their own colours (#153); wins over `color`. */
  faceColors?: readonly string[];
  vertices: readonly MeshPoint[];
  faces: readonly (readonly [number, number, number])[];
};

const OBJ_WELD_TOLERANCE = 0.00001;
// Points are looked up in cells much wider than the tolerance, so a point has a neighbour in the next
// cell only when it lies within the tolerance of that cell's edge: usually one lookup, not 27 (#734).
const OBJ_WELD_CELL = OBJ_WELD_TOLERANCE * 16;

/** A number for a cell. Two cells may share one; the candidates are checked against the tolerance anyway. */
function cellHash(x: number, y: number, z: number) {
  return (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) | 0;
}

/**
 * The first and the last point of each cell's chain, by the cell's hash: what two Maps held, in three lists of
 * numbers. A hash has one place in the table (the next free one from where it points), so the chains are the same.
 */
class CellChains {
  private keys: Int32Array;
  private head: Int32Array;
  private tail: Int32Array;
  private mask: number;
  private used = 0;

  constructor(expected: number) {
    let slots = 1024;
    while (slots < expected * 2) slots *= 2;
    this.keys = new Int32Array(slots);
    this.head = new Int32Array(slots).fill(-1);
    this.tail = new Int32Array(slots);
    this.mask = slots - 1;
  }

  private slot(key: number) {
    let at = (Math.imul(key, 0x9e3779b1) >>> 7) & this.mask;
    while (this.head[at] >= 0 && this.keys[at] !== key) at = (at + 1) & this.mask;
    return at;
  }

  /** The first point of the chain of this hash, or -1. */
  first(key: number) {
    return this.head[this.slot(key)];
  }

  /** Puts a point at the end of the chain of this hash and gives the point that was last before, or -1. */
  append(key: number, point: number) {
    const at = this.slot(key);
    if (this.head[at] >= 0) {
      const before = this.tail[at];
      this.tail[at] = point;
      return before;
    }
    this.keys[at] = key;
    this.head[at] = point;
    this.tail[at] = point;
    this.used += 1;
    if (this.used * 2 > this.mask + 1) this.grow();
    return -1;
  }

  private grow() {
    const { keys, head, tail } = this;
    const slots = (this.mask + 1) * 2;
    this.keys = new Int32Array(slots);
    this.head = new Int32Array(slots).fill(-1);
    this.tail = new Int32Array(slots);
    this.mask = slots - 1;
    for (let from = 0; from < head.length; from += 1) {
      if (head[from] < 0) continue;
      const at = this.slot(keys[from]);
      this.keys[at] = keys[from];
      this.head[at] = head[from];
      this.tail[at] = tail[from];
    }
  }
}

/**
 * An imported mesh as its triangles stand in the world, nine numbers each, for a body that is written as it is
 * (importedMeshesExportFile in meshExportFile.ts): what a mesh of `vertices` and `faces` says with an array for every
 * corner and every triangle. `reversed` turns each triangle, for a body mirrored on one axis or on all three.
 */
export type ExportSoup = {
  name: string;
  color?: string;
  positions: ArrayLike<number>;
  reversed?: boolean;
};

export type ObjExportBody = ObjExportMesh | ExportSoup;

/** A welded body in flat lists: three numbers a point, three points a face, and which source face each face was. */
export type WeldedBody = {
  vertices: Float64Array;
  vertexCount: number;
  faces: Uint32Array;
  faceCount: number;
  kept: Uint32Array;
};

/**
 * Corners that lie within OBJ_WELD_TOLERANCE of each other on every axis become one point: the first of them that
 * came. The points are looked up by the cell they lie in, and in the next cell on every side a point is close to.
 *
 * Nothing is made per corner, and the points that stay are three numbers each in one list: a corner's own copy, the
 * three lists of cells to look in and a list per cell were twelve million small arrays for a million triangles. The
 * cells' points hang in chains (`next`), in the order they came, so the same point is found first as before and the
 * result is the same.
 *
 * `flat` holds the corners, three numbers each, in layerling's own coordinates; the writers turn them to Z up.
 */
function weldCorners(flat: ArrayLike<number>, corners: number) {
  let capacity = Math.max(64, Math.min(corners, 1 << 16));
  let vertices = new Float64Array(capacity * 3);
  let next = new Int32Array(capacity);
  let count = 0;
  // Per cell (by its hash, so cells that share one share a chain, as they shared a list): its first and last point,
  // in a table of plain numbers. Two Maps of a quarter to half a million entries were some 40 to 100 MB at the peak.
  const cells = new CellChains(Math.min(corners, 1 << 16));
  const remapped = new Int32Array(corners);
  const close = OBJ_WELD_TOLERANCE * 2;

  for (let index = 0; index < corners; index += 1) {
    const vx = flat[index * 3];
    const vy = flat[index * 3 + 1];
    const vz = flat[index * 3 + 2];
    // No cell and no neighbour: each would be compared with all before it, and the file would say NaN.
    if (!Number.isFinite(vx) || !Number.isFinite(vy) || !Number.isFinite(vz)) throw new Error("Mesh contains a non-finite vertex");
    const cellX = Math.floor(vx / OBJ_WELD_CELL);
    const cellY = Math.floor(vy / OBJ_WELD_CELL);
    const cellZ = Math.floor(vz / OBJ_WELD_CELL);
    // The cells to look in along each axis: its own, and the next one on a side the point is close to.
    const insideX = vx - cellX * OBJ_WELD_CELL;
    const insideY = vy - cellY * OBJ_WELD_CELL;
    const insideZ = vz - cellZ * OBJ_WELD_CELL;
    const fromX = insideX <= close ? -1 : 0, toX = OBJ_WELD_CELL - insideX <= close ? 1 : 0;
    const fromY = insideY <= close ? -1 : 0, toY = OBJ_WELD_CELL - insideY <= close ? 1 : 0;
    const fromZ = insideZ <= close ? -1 : 0, toZ = OBJ_WELD_CELL - insideZ <= close ? 1 : 0;
    let weldedIndex = -1;

    for (let x = fromX; x <= toX && weldedIndex < 0; x += 1) {
      for (let y = fromY; y <= toY && weldedIndex < 0; y += 1) {
        for (let z = fromZ; z <= toZ && weldedIndex < 0; z += 1) {
          let candidateIndex = cells.first(cellHash(cellX + x, cellY + y, cellZ + z));
          while (candidateIndex >= 0) {
            if (
              Math.abs(vertices[candidateIndex * 3] - vx) <= OBJ_WELD_TOLERANCE &&
              Math.abs(vertices[candidateIndex * 3 + 1] - vy) <= OBJ_WELD_TOLERANCE &&
              Math.abs(vertices[candidateIndex * 3 + 2] - vz) <= OBJ_WELD_TOLERANCE
            ) {
              weldedIndex = candidateIndex;
              break;
            }
            candidateIndex = next[candidateIndex];
          }
        }
      }
    }

    if (weldedIndex < 0) {
      if (count === capacity) {
        capacity *= 2;
        const moreVertices = new Float64Array(capacity * 3);
        moreVertices.set(vertices);
        vertices = moreVertices;
        const moreNext = new Int32Array(capacity);
        moreNext.set(next);
        next = moreNext;
      }
      weldedIndex = count;
      vertices[count * 3] = vx;
      vertices[count * 3 + 1] = vy;
      vertices[count * 3 + 2] = vz;
      next[count] = -1;
      count += 1;
      const tail = cells.append(cellHash(cellX, cellY, cellZ), weldedIndex);
      if (tail >= 0) next[tail] = weldedIndex;
    }
    remapped[index] = weldedIndex;
  }
  return { vertices, vertexCount: count, remapped };
}

/** A body welded for writing: weldMeshVertices in flat lists, for a mesh and for a soup alike. */
export function weldExportBody(body: ObjExportBody): WeldedBody {
  const soup = "positions" in body ? body : null;
  let corners: number;
  let flat: ArrayLike<number>;
  let sourceFaces: number;
  if (soup) {
    sourceFaces = Math.floor(soup.positions.length / 9);
    corners = Math.floor(soup.positions.length / 3);
    flat = soup.positions;
  } else {
    const source = (body as ObjExportMesh).vertices;
    sourceFaces = (body as ObjExportMesh).faces.length;
    corners = source.length;
    const numbers = new Float64Array(corners * 3);
    for (let index = 0; index < corners; index += 1) {
      const point = source[index];
      numbers[index * 3] = point[0];
      numbers[index * 3 + 1] = point[1];
      numbers[index * 3 + 2] = point[2];
    }
    flat = numbers;
  }
  const { vertices, vertexCount, remapped } = weldCorners(flat, corners);
  const faces = new Uint32Array(sourceFaces * 3);
  // Which source face each kept face was, so per-face colours stay with their face.
  const kept = new Uint32Array(sourceFaces);
  let faceCount = 0;
  for (let index = 0; index < sourceFaces; index += 1) {
    let a: number, b: number, c: number;
    if (soup) {
      a = remapped[index * 3];
      b = remapped[index * 3 + (soup.reversed ? 2 : 1)];
      c = remapped[index * 3 + (soup.reversed ? 1 : 2)];
    } else {
      const sourceFace = (body as ObjExportMesh).faces[index];
      a = remapped[sourceFace[0]];
      b = remapped[sourceFace[1]];
      c = remapped[sourceFace[2]];
    }
    if (a === b || b === c || c === a) continue;
    faces[faceCount * 3] = a;
    faces[faceCount * 3 + 1] = b;
    faces[faceCount * 3 + 2] = c;
    kept[faceCount] = index;
    faceCount += 1;
  }
  return { vertices, vertexCount, faces: faces.subarray(0, faceCount * 3), faceCount, kept: kept.subarray(0, faceCount) };
}

/** The welded body as lists of points and faces, for who reads them so (weldExportBody is what the writers use). */
export function weldMeshVertices(mesh: ObjExportMesh) {
  const welded = weldExportBody(mesh);
  const vertices: Array<[number, number, number]> = [];
  for (let index = 0; index < welded.vertexCount; index += 1) vertices.push([welded.vertices[index * 3], welded.vertices[index * 3 + 1], welded.vertices[index * 3 + 2]]);
  const faces: Array<[number, number, number]> = [];
  for (let index = 0; index < welded.faceCount; index += 1) faces.push([welded.faces[index * 3], welded.faces[index * 3 + 1], welded.faces[index * 3 + 2]]);
  return { vertices, faces, kept: Array.from(welded.kept) };
}

function objNumber(value: number) {
  return Math.abs(value) < 1e-12 ? "0" : String(value);
}

/**
 * Die Farbe steht als Vertexfarbe hinter jedem Punkt (`v x y z r g b`, 0 bis
 * 1). So bleibt die OBJ eine einzige Datei; Bambu Studio und OrcaSlicer lesen
 * genau das und bieten dann die Zuordnung auf Filamente an, andere Programme
 * nehmen die ersten drei Zahlen. Eine .mtl braeuchte eine zweite Datei, und
 * ein `mtllib` ohne sie laesst OrcaSlicer das Laden abbrechen (Discussion #79).
 */
function objVertexColor(color: string | undefined) {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return "";
  const channel = (start: number) => objNumber(Math.round((parseInt(color.slice(start, start + 2), 16) / 255) * 10000) / 10000);
  return ` ${channel(1)} ${channel(3)} ${channel(5)}`;
}

/** The comment that names a colour in layerling's own OBJ (see writeObj), up to its six digits, none for no colour; read in objImport.ts. */
export const OBJ_COLOUR_COMMENT = "# colour #";

/** Writes the OBJ line by line; the first line has no line break before it, as in a text joined by line breaks. */
function writeObj(meshes: readonly ObjExportBody[], line: (text: string) => void) {
  // Z up, like STL and 3MF: slicers (Cura, Creality Print) read an OBJ as it is and stand a Y-up file
  // on its side (#541). layerling's own import knows the "Z-up" line and turns such a file back.
  line("# Layerling OBJ export");
  line("# Z-up, millimetres");
  let offset = 1;
  let faceCount = 0;

  meshes.forEach((mesh) => {
    const welded = weldExportBody(mesh);
    faceCount += welded.faceCount;
    const color = objVertexColor(mesh.color);
    const faceColors = "faceColors" in mesh ? mesh.faceColors : undefined;
    // OBJ has colours per point only: with colours per face, a point takes the colour of the
    // first face that uses it, so the border between two colours runs along those faces.
    const pointColors: string[] = [];
    if (faceColors?.length) {
      for (let index = 0; index < welded.faceCount; index += 1) {
        const faceColor = objVertexColor(faceColors[welded.kept[index]]) || color;
        for (let corner = 0; corner < 3; corner += 1) pointColors[welded.faces[index * 3 + corner]] ??= faceColor;
      }
    }
    // At a border that is not enough to say which colour a face has. So a body of several colours says it besides, in
    // comments other programs pass over: its own colour after its name, then the colour of the faces that follow.
    // Each colour is looked at once: there may be a million faces.
    const names = new Map<string | undefined, string>();
    const named = (value: string | undefined): string => {
      if (!names.has(value)) names.set(value, objVertexColor(value) ? value!.toLowerCase().slice(1) : value === mesh.color ? "" : named(mesh.color));
      return names.get(value)!;
    };
    const namedColor = (index: number) => named(faceColors?.[welded.kept[index]]);
    let several = false;
    for (let index = 1; faceColors?.length && index < welded.faceCount && !several; index += 1) several = namedColor(index) !== namedColor(0);
    let current = named(mesh.color);
    // A name is one line in the file: a line break in it would start a line the reader takes for data (Antigravity round 37),
    // and NUL or other C0/DEL control bytes truncate or break C/C++ OBJ parsers.
    line(`o ${mesh.name.replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f\u007f]/g, "").trim() || "shape"}`);
    if (several) line(`${OBJ_COLOUR_COMMENT}${current}`);
    for (let index = 0; index < welded.vertexCount; index += 1) {
      const [x, y, z] = layerlingToZUp([welded.vertices[index * 3], welded.vertices[index * 3 + 1], welded.vertices[index * 3 + 2]]);
      line(`v ${objNumber(x)} ${objNumber(y)} ${objNumber(z)}${pointColors[index] ?? color}`);
    }
    for (let index = 0; index < welded.faceCount; index += 1) {
      if (several && namedColor(index) !== current) line(`${OBJ_COLOUR_COMMENT}${(current = namedColor(index))}`);
      line(`f ${welded.faces[index * 3] + offset} ${welded.faces[index * 3 + 1] + offset} ${welded.faces[index * 3 + 2] + offset}`);
    }
    offset += welded.vertexCount;
  });

  if (faceCount === 0) {
    throw new Error("OBJ export needs at least one body with triangles");
  }
}

export function exportMeshesToObj(meshes: readonly ObjExportBody[]) {
  const lines: string[] = [];
  writeObj(meshes, (text) => lines.push(text));
  // Ended with a line break: without one Bambu Studio's reader dropped the last triangle (Issue #2435).
  return `${lines.join("\n")}\n`;
}

/**
 * The same file as bytes, written piece by piece (textChunks.ts): what the editor saves. A mesh of a million
 * triangles made a line of text for each point and triangle and then one text of all of them.
 */
export function exportMeshesToObjBytes(meshes: readonly ObjExportBody[]): Uint8Array {
  const chunks = new TextChunks();
  let first = true;
  writeObj(meshes, (text) => {
    chunks.write(first ? text : `\n${text}`);
    first = false;
  });
  chunks.write("\n");
  return chunks.bytes();
}
