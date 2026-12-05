import { layerlingToZUp, type MeshPoint } from "@/lib/meshCoordinates";
import { TextChunks } from "@/lib/textChunks";

export type ObjExportMesh = {
  name: string;
  /** "#rrggbb"; written as a vertex colour, anything else leaves the body without one. */
  color?: string;
  /** A colour per face, for a body whose parts keep their own colours (#153); wins over `color`. */
  faceColors?: readonly string[];
  /** Corners already shared exactly (the kernel's mesh): written as they are, not welded again (Issue #2435). */
  indexed?: boolean;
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
 * Corners that lie within OBJ_WELD_TOLERANCE of each other on every axis become one point: the first of them that
 * came. The points are looked up by the cell they lie in, and in the next cell on every side a point is close to.
 *
 * Nothing is made per corner but the points that stay: a corner's own copy, the three lists of cells to look in
 * and a list per cell were twelve million small arrays for a million triangles. The cells' points hang in chains
 * (`next`), in the order they came, so the same point is found first as before and the result is the same.
 */
export function weldMeshVertices(mesh: ObjExportMesh) {
  const source = mesh.vertices;
  const vertices: Array<[number, number, number]> = [];
  // Per cell (by its hash, so cells that share one share a chain, as they shared a list): its first and last point.
  const first = new Map<number, number>();
  const last = new Map<number, number>();
  const next: number[] = [];
  const remappedIndices = new Int32Array(source.length);
  const close = OBJ_WELD_TOLERANCE * 2;

  for (let index = 0; index < source.length; index += 1) {
    // The points are welded in layerling's own coordinates; exportMeshesToObj turns them to Z up
    // when it writes them.
    const vx = source[index][0];
    const vy = source[index][1];
    const vz = source[index][2];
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
          let candidateIndex = first.get(cellHash(cellX + x, cellY + y, cellZ + z)) ?? -1;
          while (candidateIndex >= 0) {
            const candidate = vertices[candidateIndex];
            if (
              Math.abs(candidate[0] - vx) <= OBJ_WELD_TOLERANCE &&
              Math.abs(candidate[1] - vy) <= OBJ_WELD_TOLERANCE &&
              Math.abs(candidate[2] - vz) <= OBJ_WELD_TOLERANCE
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
      weldedIndex = vertices.length;
      vertices.push([vx, vy, vz]);
      next.push(-1);
      const key = cellHash(cellX, cellY, cellZ);
      const tail = last.get(key);
      if (tail === undefined) first.set(key, weldedIndex);
      else next[tail] = weldedIndex;
      last.set(key, weldedIndex);
    }
    remappedIndices[index] = weldedIndex;
  }

  const faces: Array<[number, number, number]> = [];
  // Which source face each kept face was, so per-face colours stay with their face.
  const kept: number[] = [];
  for (let index = 0; index < mesh.faces.length; index += 1) {
    const sourceFace = mesh.faces[index];
    const a = remappedIndices[sourceFace[0]];
    const b = remappedIndices[sourceFace[1]];
    const c = remappedIndices[sourceFace[2]];
    if (a === b || b === c || c === a) continue;
    faces.push([a, b, c]);
    kept.push(index);
  }

  return { vertices, faces, kept };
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

/** How far in from a border edge a face's added point lies, as a share of the way to its own corner. */
const BORDER_SLIVER = 0.01;

/**
 * A point carries one colour, so a face two or three of whose corners took another colour along a border would show
 * that colour: a slicer gives a face the colour most of its corners have, or its first corner's. Such a face gets a
 * point of its own colour inside it, a hair in from the edge between its two foreign corners, and is split there: the
 * thin sliver along that edge keeps the foreign colour, the rest has its own colour on most corners and on the first.
 * A face with three foreign corners gets one in its middle first. The points lie inside the faces, so no neighbour
 * changes and the body stays closed. Measured on the sign of Issue #2435: by most corners, 75% of the surface came
 * out in its own colour before.
 */
function splitFacesForPointColors(
  vertices: readonly MeshPoint[],
  faces: readonly (readonly [number, number, number])[],
  faceColors: readonly string[],
  pointColors: string[],
) {
  const points: MeshPoint[] = [...vertices];
  const result: [number, number, number][] = [];
  // Which face of the input each written face is part of.
  const origin: number[] = [];
  let current = 0;
  const addPoint = (point: MeshPoint, pointColor: string) => {
    points.push(point);
    pointColors.push(pointColor);
    return points.length - 1;
  };
  const between = (from: MeshPoint, to: MeshPoint, share: number): MeshPoint => [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  ];
  // Turned, not mirrored, so that a corner of the face's own colour comes first.
  const push = (a: number, b: number, c: number, own: string) => {
    if (pointColors[a] === own || (pointColors[b] !== own && pointColors[c] !== own)) result.push([a, b, c]);
    else if (pointColors[b] === own) result.push([b, c, a]);
    else result.push([c, a, b]);
    origin.push(current);
  };
  const place = (a: number, b: number, c: number, own: string) => {
    const corners = [a, b, c];
    const ownCount = corners.filter((point) => pointColors[point] === own).length;
    if (ownCount >= 2) {
      push(a, b, c, own);
      return;
    }
    if (ownCount === 1) {
      // x is its own colour, u and v are not; x, u, v in the face's order.
      const start = corners.findIndex((point) => pointColors[point] === own);
      const [x, u, v] = [corners[start], corners[(start + 1) % 3], corners[(start + 2) % 3]];
      const edgeMiddle = between(points[u], points[v], 0.5);
      const inside = addPoint(between(edgeMiddle, points[x], BORDER_SLIVER), own);
      push(x, u, inside, own);
      push(u, v, inside, own);
      push(v, x, inside, own);
      return;
    }
    const middle = addPoint(between(between(points[a], points[b], 0.5), points[c], 1 / 3), own);
    place(a, b, middle, own);
    place(b, c, middle, own);
    place(c, a, middle, own);
  };
  faces.forEach(([a, b, c], index) => {
    current = index;
    place(a, b, c, faceColors[index]);
  });
  return { vertices: points, faces: result, origin };
}

/**
 * What an OBJ holds of a body: its points (welded, unless already shared exactly), its faces and a colour per point
 * in the file's notation. `faceColors` (in that notation) and `origin` say, for every face written, which colour it
 * stands for and which face of the welded body it is part of.
 */
export function objColoredMesh(mesh: ObjExportMesh) {
  const welded = mesh.indexed ? { vertices: mesh.vertices, faces: mesh.faces, kept: mesh.faces.map((_, index) => index) } : weldMeshVertices(mesh);
  const color = objVertexColor(mesh.color);
  let vertices: readonly MeshPoint[] = welded.vertices;
  let faces: readonly (readonly [number, number, number])[] = welded.faces;
  let faceOrigin: readonly number[] = welded.faces.map((_, index) => index);
  const pointColors: string[] = [];
  if (mesh.faceColors?.length) {
    // OBJ has colours per point only, and a point shared by two colours can carry one. It takes the colour that
    // covers the least surface in the body: an inlay or a letter flush with a plate, all of whose corners lie on
    // the border, keeps its colour. Written once per colour instead, the points left the body open along every
    // colour border, and the slicer drew walls along them through the infill (Issue #2435, measured in Bambu Studio).
    const faceColorOf = welded.faces.map((_, index) => objVertexColor(mesh.faceColors?.[welded.kept[index]]) || color);
    const area = new Map<string, number>();
    welded.faces.forEach(([a, b, c], index) => {
      const [pa, pb, pc] = [vertices[a], vertices[b], vertices[c]];
      const u = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
      const v = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
      const size = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
      area.set(faceColorOf[index], (area.get(faceColorOf[index]) ?? 0) + size);
    });
    welded.faces.forEach((face, index) => {
      const faceColor = faceColorOf[index];
      face.forEach((point) => {
        const before = pointColors[point];
        if (before === undefined || (area.get(faceColor) ?? 0) < (area.get(before) ?? 0)) pointColors[point] = faceColor;
      });
    });
    const split = splitFacesForPointColors(vertices, faces, faceColorOf, pointColors);
    vertices = split.vertices;
    faces = split.faces;
    faceOrigin = split.origin;
  }
  const faceColors = mesh.faceColors?.length
    ? faces.map((_, index) => objVertexColor(mesh.faceColors?.[welded.kept[faceOrigin[index]]]) || color)
    : faces.map(() => color);
  return { vertices, faces, pointColors, faceColors, origin: faceOrigin };
}

/** Writes the OBJ line by line; the first line has no line break before it, as in a text joined by line breaks. */
function writeObj(meshes: readonly ObjExportMesh[], line: (text: string) => void) {
  // Z up, like STL and 3MF: slicers (Cura, Creality Print) read an OBJ as it is and stand a Y-up file
  // on its side (#541). layerling's own import knows the "Z-up" line and turns such a file back.
  line("# Layerling OBJ export");
  line("# Z-up, millimetres");
  let offset = 1;

  meshes.forEach((mesh) => {
    const { vertices, faces, pointColors } = objColoredMesh(mesh);
    const color = objVertexColor(mesh.color);
    line(`o ${mesh.name}`);
    vertices.forEach((vertex, index) => {
      const [x, y, z] = layerlingToZUp(vertex);
      line(`v ${objNumber(x)} ${objNumber(y)} ${objNumber(z)}${pointColors[index] ?? color}`);
    });
    faces.forEach(([a, b, c]) => line(`f ${a + offset} ${b + offset} ${c + offset}`));
    offset += vertices.length;
  });
}

export function exportMeshesToObj(meshes: readonly ObjExportMesh[]) {
  const lines: string[] = [];
  writeObj(meshes, (text) => lines.push(text));
  // Ended with a line break: without one Bambu Studio's reader dropped the last triangle.
  return `${lines.join("\n")}\n`;
}

/**
 * The same file as bytes, written piece by piece (textChunks.ts): what the editor saves. A mesh of a million
 * triangles made a line of text for each point and triangle and then one text of all of them.
 */
export function exportMeshesToObjBytes(meshes: readonly ObjExportMesh[]): Uint8Array {
  const chunks = new TextChunks();
  let first = true;
  writeObj(meshes, (text) => {
    chunks.write(first ? text : `\n${text}`);
    first = false;
  });
  chunks.write("\n");
  return chunks.bytes();
}
