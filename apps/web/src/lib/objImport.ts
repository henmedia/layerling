import * as THREE from "three";
import { placeColoredParts } from "@/lib/coloredImport";
import { withSlicerPaint } from "@/lib/importedPaint";
import { reportedMeshExtent } from "@/lib/importedMeshBase";
import { createLocalId } from "@/lib/localIds";
import { OBJ_COLOUR_COMMENT } from "@/lib/objExport";
import { PAINTED_OBJECT_MAX_TRIANGLES, paintColouredBodies } from "@/lib/paintedColourBodies";
import type { MeshPlacement } from "@/lib/stlImport";
import type { WorkplaneShape } from "@/types/layerling";

type ObjFaceVertex = {
  vertexIndex: number;
  normalIndex?: number;
};

function resolveObjIndex(token: string, count: number, label: string) {
  const parsed = Number.parseInt(token, 10);
  if (!Number.isInteger(parsed) || parsed === 0) throw new Error(`OBJ has an invalid ${label} index`);
  const index = parsed > 0 ? parsed - 1 : count + parsed;
  if (index < 0 || index >= count) throw new Error(`OBJ ${label} index is out of range`);
  return index;
}

function faceNormal(points: readonly THREE.Vector3[]) {
  const normal = new THREE.Vector3();
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    normal.x += (current.y - next.y) * (current.z + next.z);
    normal.y += (current.z - next.z) * (current.x + next.x);
    normal.z += (current.x - next.x) * (current.y + next.y);
  }
  return normal;
}

function projectedFace(points: readonly THREE.Vector3[], normal: THREE.Vector3) {
  const absX = Math.abs(normal.x);
  const absY = Math.abs(normal.y);
  const absZ = Math.abs(normal.z);
  if (absX >= absY && absX >= absZ) return points.map((point) => new THREE.Vector2(point.y, point.z));
  if (absY >= absZ) return points.map((point) => new THREE.Vector2(point.x, point.z));
  return points.map((point) => new THREE.Vector2(point.x, point.y));
}

/** Up to here a face that repeats its points is still cut into triangles quickly; past it, faces repeating few points are dropped. */
const MAX_REPEATED_FACE_CORNERS = 1_000;

function triangulateFace(points: readonly THREE.Vector3[]) {
  if (points.length === 3) return [[0, 1, 2] as const];

  // A polygon with no area or one that cannot be triangulated is left out, as a flat triangle adds nothing either: one such
  // face no longer stops the whole import; a file with nothing readable left still says so (Antigravity, round 20).
  const polygonNormal = faceNormal(points);
  if (polygonNormal.lengthSq() <= 1e-20) return [];
  const triangles = THREE.ShapeUtils.triangulateShape(projectedFace(points, polygonNormal), []);
  if (!triangles.length) return [];

  return triangles.map(([a, b, c]) => {
    const triangleNormal = new THREE.Vector3()
      .subVectors(points[b], points[a])
      .cross(new THREE.Vector3().subVectors(points[c], points[a]));
    return triangleNormal.dot(polygonNormal) < 0 ? [a, c, b] as const : [a, b, c] as const;
  });
}

function resolveObjIndexRange(source: string, start: number, end: number, count: number, label: string) {
  let at = start;
  let negative = false;
  if (at < end) {
    const first = source.charCodeAt(at);
    if (first === 45) {
      negative = true;
      at += 1;
    } else if (first === 43) {
      at += 1;
    }
  }
  let value = 0;
  let digits = 0;
  while (at < end) {
    const code = source.charCodeAt(at);
    if (code < 48 || code > 57) break;
    value = value * 10 + (code - 48);
    digits += 1;
    at += 1;
  }
  if (digits === 0 || value === 0 || value > Number.MAX_SAFE_INTEGER) {
    return resolveObjIndex(source.slice(start, end), count, label);
  }
  const parsed = negative ? -value : value;
  const index = parsed > 0 ? parsed - 1 : count + parsed;
  if (index < 0 || index >= count) throw new Error(`OBJ ${label} index is out of range`);
  return index;
}

function isObjSpace(source: string, index: number) {
  const code = source.charCodeAt(index);
  if (code === 32 || code === 9 || (code >= 10 && code <= 13)) return true;
  return code > 127 && /\s/.test(source[index]);
}

function orientTriangleFlat(
  v0: number,
  v1: number,
  v2: number,
  n0: number,
  n1: number,
  n2: number,
  vertices: readonly number[],
  normals: readonly number[],
) {
  if (n0 < 0 || n1 < 0 || n2 < 0) return false;
  const ax = vertices[v0 * 3], ay = vertices[v0 * 3 + 1], az = vertices[v0 * 3 + 2];
  const bx = vertices[v1 * 3], by = vertices[v1 * 3 + 1], bz = vertices[v1 * 3 + 2];
  const cx = vertices[v2 * 3], cy = vertices[v2 * 3 + 1], cz = vertices[v2 * 3 + 2];
  const ux = bx - ax, uy = by - ay, uz = bz - az;
  const vx = cx - ax, vy = cy - ay, vz = cz - az;
  const gx = uy * vz - uz * vy;
  const gy = uz * vx - ux * vz;
  const gz = ux * vy - uy * vx;
  if (gx * gx + gy * gy + gz * gz <= 1e-20) return false;
  const ox = normals[n0 * 3] + normals[n1 * 3] + normals[n2 * 3];
  const oy = normals[n0 * 3 + 1] + normals[n1 * 3 + 1] + normals[n2 * 3 + 1];
  const oz = normals[n0 * 3 + 2] + normals[n1 * 3 + 2] + normals[n2 * 3 + 2];
  if (ox * ox + oy * oy + oz * oz <= 1e-20) return false;
  return gx * ox + gy * oy + gz * oz < 0;
}

function objShapeName(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "") || "Imported OBJ";
}

function importedObjShapeFromTriangles(
  fileName: string,
  rawPositions: number[],
  rawNormals: number[] | undefined,
  placement: MeshPlacement = {},
  saved = false,
): WorkplaneShape {
  if (rawPositions.length < 9 || rawPositions.length % 9 !== 0) {
    throw new Error("OBJ has no readable mesh geometry");
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (let index = 0; index < rawPositions.length; index += 3) {
    const x = rawPositions[index];
    const y = rawPositions[index + 1];
    const z = rawPositions[index + 2];
    if (!saved && (!Number.isFinite(Math.fround(x)) || !Number.isFinite(Math.fround(y)) || !Number.isFinite(Math.fround(z)))) {
      throw new Error("OBJ contains a non-finite vertex");
    }
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxZ = Math.max(maxZ, z);
  }

  const sizeX = maxX - minX;
  const sizeY = maxY - minY;
  const sizeZ = maxZ - minZ;
  const maxDimension = Math.max(sizeX, sizeY, sizeZ);
  if (!Number.isFinite(maxDimension) || maxDimension <= 0) throw new Error("OBJ geometry is empty");

  const centerX = minX / 2 + maxX / 2;
  const centerZ = minZ / 2 + maxZ / 2;
  // Re-centred in place on the freshly built list: a second list doubled peak memory for a million-triangle OBJ.
  for (let index = 0; index < rawPositions.length; index += 3) {
    rawPositions[index] -= centerX;
    rawPositions[index + 1] -= minY;
    rawPositions[index + 2] -= centerZ;
    if (!saved && (!Number.isFinite(Math.fround(rawPositions[index])) || !Number.isFinite(Math.fround(rawPositions[index + 1])) || !Number.isFinite(Math.fround(rawPositions[index + 2])))) {
      throw new Error("OBJ contains a non-finite vertex");
    }
  }
  const positions = rawPositions;

  // The file's own normals, when every corner has one. Without them none are kept, as for an STL: the view works
  // out the same flat ones, and three more numbers per corner would only fill the memory and the saved design.
  const normals = rawNormals?.length === rawPositions.length ? rawNormals : undefined;
  const width = reportedMeshExtent(sizeX);
  const height = reportedMeshExtent(sizeY);
  const depth = reportedMeshExtent(sizeZ);

  return {
    id: createLocalId("uploaded-mesh"),
    name: objShapeName(fileName),
    kind: "mesh",
    color: placement.color ?? "#0098c7",
    // Kept where the file puts it (Issue #1939), or at the usual spot.
    ...(placement.keepPosition ? { x: centerX, z: centerZ, elevation: minY } : { x: 10, z: -10 }),
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    importedMesh: {
      positions,
      ...(normals ? { normals } : {}),
      baseWidth: width,
      baseDepth: depth,
      baseHeight: height,
      triangleCount: rawPositions.length / 9,
      sourceFormat: "obj",
    },
    locked: false,
    hidden: false,
  };
}

/** Ein Teil der Datei: alle Dreiecke einer Farbe oder eines Materials (bei eigenen OBJs auch je `o`-Koerper). */
type ObjPart = {
  key: string;
  color?: string;
  material?: string;
  objectName?: string;
  positions: number[];
  normals: number[];
  completeNormals: boolean;
  /** The body of layerling's own file it is in, -1 in another file; and the key of that body's own colour. */
  object: number;
  ownKey?: string;
  /** For a painted body: the paint of each face as a key of `paintColors`, "" where it has the body's colour. */
  paints?: string[];
  paintColors?: ReadonlyMap<string, { color?: string }>;
};

function colorChannel(value: number, scale: number) {
  return Math.round(Math.min(1, Math.max(0, value / scale)) * 255).toString(16).padStart(2, "0");
}

function hexColor(r: number, g: number, b: number) {
  // 0..1 ist die Regel; manche Programme schreiben 0..255.
  const scale = r > 1 || g > 1 || b > 1 ? 255 : 1;
  return `#${colorChannel(r, scale)}${colorChannel(g, scale)}${colorChannel(b, scale)}`;
}

/**
 * The name after `newmtl` or `usemtl`. A # belongs to it ("Material #1"): cut off there, all numbered materials became
 * one. Only a # standing alone between spaces starts a comment.
 */
function materialName(text: string) {
  return text.replace(/\s#(?:\s[^]*)?$/, "").trim().split(/\s+/).join(" ");
}

/** Die Grundfarben (Kd) einer .mtl, je Materialname. */
export function parseMtlColors(source: string): Map<string, string> {
  const colors = new Map<string, string>();
  let current: string | null = null;
  source.split(/\r\n|\r|\n/).forEach((sourceLine) => {
    const line = sourceLine.split("#", 1)[0].trim();
    if (!line) return;
    const [keyword, ...rest] = line.split(/\s+/);
    if (keyword === "newmtl") {
      current = materialName(sourceLine.trimStart().slice(keyword.length));
      return;
    }
    if (keyword === "Kd" && current !== null) {
      const values = rest.slice(0, 3).map(Number);
      if (values.length === 3 && values.every(Number.isFinite)) colors.set(current, hexColor(values[0], values[1], values[2]));
    }
  });
  return colors;
}

/**
 * Manche Programme nennen ihre Materialien nach der Farbe: "color_16089887" ist die
 * Zahl 0xF58D1F. Das hilft, wenn die .mtl nicht mitgekommen ist.
 */
function colorFromMaterialName(name: string) {
  const match = /^color_(\d{1,8})$/i.exec(name);
  if (!match) return undefined;
  const value = Number(match[1]);
  return value >= 0 && value <= 0xffffff ? `#${value.toString(16).padStart(6, "0")}` : undefined;
}

/**
 * Mehr verschiedene Eckpunktfarben als das sind keine Farbteile mehr, sondern
 * ein Farbverlauf (Scans, KI-Modelle): eine Datei mit 125 000 Farben wuerde
 * 125 000 Koerper, und der Editor bricht zusammen (#351). Sie kommt dann als
 * ein Koerper, ohne die Eckpunktfarben.
 */
export const MAX_OBJ_VERTEX_COLOR_PARTS = 64;

/**
 * Bodies from `usemtl` materials at most: a file that switches among thousands of them would come in as thousands of
 * bodies and stall the scene, the object list and the history (Antigravity round 32). Above it the file comes in as one
 * body, as with too many vertex colours, and says so with the same words.
 */
export const MAX_OBJ_MATERIAL_PARTS = 1000;

/**
 * Bodies from `o` objects in a layerling OBJ at most: above it the file is read again without `o` splitting,
 * falling back to colour parts as before (#2489).
 */
export const MAX_OBJ_OBJECT_PARTS = 1000;

class ObjVertexColorOverflow extends Error {}
class ObjMaterialOverflow extends Error {}
class ObjObjectOverflow extends Error {}

/**
 * Liest die Dreiecke einer OBJ und ordnet sie nach Farbe: Eckpunktfarben
 * (`v x y z r g b`, so schreibt layerling selbst) gehen vor, sonst das
 * Material aus `usemtl`. Ohne beides bleibt alles ein Teil. Bei einer von
 * layerling selbst geschriebenen Datei trennt zusaetzlich jede `o`-Zeile die
 * Koerper, damit auch gleichfarbige Koerper getrennt bleiben (#2489).
 */
/** Joins Wavefront OBJ backslash line continuations on v/vn/f lines when the next line starts with a numeric operand. */
function joinObjContinuations(source: string) {
  const chunks: string[] = [];
  let start = 0;
  let inComment = false;
  let atLineStart = true;
  let canContinue = false;
  const len = source.length;
  for (let i = 0; i < len; i += 1) {
    const code = source.charCodeAt(i);
    if (code === 10 || code === 13) {
      inComment = false;
      atLineStart = true;
      canContinue = false;
    } else if (atLineStart) {
      if (code === 32 || code === 9 || (i === 0 && code === 0xfeff)) continue;
      atLineStart = false;
      if (code === 35) {
        inComment = true;
      } else if (code === 102) { // "f"
        const after = source.charCodeAt(i + 1);
        canContinue = after === 32 || after === 9 || after === 92;
      } else if (code === 118) { // "v" or "vn"
        const c1 = source.charCodeAt(i + 1);
        if (c1 === 32 || c1 === 9 || c1 === 92) {
          canContinue = true;
        } else if (c1 === 110) {
          const c2 = source.charCodeAt(i + 2);
          canContinue = c2 === 32 || c2 === 9 || c2 === 92;
        }
      }
    } else if (code === 35) {
      inComment = true;
    } else if (code === 92 && !inComment && canContinue) {
      const next = source.charCodeAt(i + 1);
      if (next === 10 || next === 13) {
        const nlEnd = next === 13 && source.charCodeAt(i + 2) === 10 ? i + 2 : i + 1;
        let peek = nlEnd + 1;
        while (peek < len && (source.charCodeAt(peek) === 32 || source.charCodeAt(peek) === 9)) peek += 1;
        const nextChar = peek < len ? source.charCodeAt(peek) : -1;
        const isOperand = (nextChar >= 48 && nextChar <= 57) || nextChar === 43 || nextChar === 45 || nextChar === 46 || nextChar === 92;
        if (isOperand) {
          chunks.push(source.slice(start, i), " ");
          i = nlEnd;
          start = nlEnd + 1;
        }
      }
    }
  }
  if (!chunks.length) return source;
  chunks.push(source.slice(start));
  return chunks.join("");
}

function parseObjParts(
  rawSource: string,
  materialColors: ReadonlyMap<string, string>,
  legacyAxes = false,
  ignoreVertexColors = false,
  ignoreMaterials = false,
  ignoreObjects = false,
  saved = false,
) {
  const source = rawSource.includes("\\") ? joinObjContinuations(rawSource) : rawSource;
  const header = objHeader(source);
  const layerlingObj = isLayerlingObj(header);
  const splitByObject = layerlingObj && !ignoreObjects;
  // Nur sehr alte Exporte waren Z-oben und sagen das im Kopf. Seit 1.0.0
  // schreibt layerling Y-oben wie jedes OBJ-Programm; die erkannte Kopfzeile
  // allein drehte die eigene Datei beim Wiedereinlesen auf die Seite.
  // `legacyAxes` haelt diese alte Lesart fuer Projekte, die ihr Netz aus der
  // mitgespeicherten Datei neu bauen - sonst kippte dort ein Koerper um.
  const layerlingZUpExport = layerlingObj && (legacyAxes || /^\uFEFF?#.*\bZ-up\b/m.test(header));
  // Tinkercad writes its OBJ with Z up and says so in the first line (#599). A project that stored
  // such a file never rebuilds it from the file (see `importedShapesFromObj`), so `legacyAxes`
  // leaves it alone.
  const zUp = layerlingZUpExport || (!legacyAxes && isTinkercadObj(header));
  // Flat coordinate lists instead of THREE.Vector3 per vertex/normal, and direct index scanning over `source`
  // instead of per-line slice/regex split/object allocations (millions of short-lived objects on large OBJs).
  const vertices: number[] = [];
  let vertexCount = 0;
  const vertexColors: Array<string | undefined> = [];
  let hasVertexColors = false;
  const normals: number[] = [];
  let normalCount = 0;
  const parts = new Map<string, ObjPart>();
  const seenVertexColors = new Set<string>();
  const seenMaterials = new Set<string>();
  let material: string | undefined;
  let objectIndex = 0;
  let objectName: string | undefined;
  // In layerling's own file: the colour the next faces have by its comment ("" for none), and the body's own, which it names first.
  let namedColor: string | undefined;
  let ownColor: string | undefined;
  let faceCount = 0;

  // Reusable token-span buffer for reading a line without allocating arrays.
  const tokenStarts: number[] = [];
  const tokenEnds: number[] = [];

  const getPart = (vertexColor: string | undefined, faceMaterial: string | undefined) => {
    const colorKey = vertexColor ? `rgb:${vertexColor}` : faceMaterial !== undefined ? `mtl:${faceMaterial}` : "";
    const key = splitByObject ? `obj:${objectIndex}:${colorKey}` : colorKey;
    let part = parts.get(key);
    if (!part) {
      if (vertexColor && !seenVertexColors.has(vertexColor)) {
        seenVertexColors.add(vertexColor);
        if (seenVertexColors.size > MAX_OBJ_VERTEX_COLOR_PARTS) throw new ObjVertexColorOverflow();
      }
      if (!vertexColor && faceMaterial !== undefined && !seenMaterials.has(faceMaterial)) {
        seenMaterials.add(faceMaterial);
        if (seenMaterials.size > MAX_OBJ_MATERIAL_PARTS) throw new ObjMaterialOverflow();
      }
      if (splitByObject && parts.size + 1 > MAX_OBJ_OBJECT_PARTS) throw new ObjObjectOverflow();
      part = {
        key,
        color: vertexColor || (faceMaterial !== undefined ? materialColors.get(faceMaterial) ?? colorFromMaterialName(faceMaterial) : undefined),
        material: vertexColor ? undefined : faceMaterial,
        object: splitByObject ? objectIndex : -1,
        ownKey: splitByObject && ownColor ? `obj:${objectIndex}:rgb:${ownColor}` : undefined,
        objectName: splitByObject ? objectName : undefined,
        positions: [],
        normals: [],
        completeNormals: true,
      };
      parts.set(key, part);
    }
    return part;
  };

  let parsedVertexIndex = 0;
  let parsedNormalIndex = -1;
  const parseFaceVertex = (start: number, end: number) => {
    let slash1 = -1;
    let slash2 = -1;
    let slash3 = -1;
    for (let i = start; i < end; i += 1) {
      if (source.charCodeAt(i) === 47) {
        if (slash1 < 0) slash1 = i;
        else if (slash2 < 0) slash2 = i;
        else {
          slash3 = i;
          break;
        }
      }
    }
    const vertexEnd = slash1 >= 0 ? slash1 : end;
    parsedVertexIndex = resolveObjIndexRange(source, start, vertexEnd, vertexCount, "vertex");
    parsedNormalIndex = -1;
    if (slash2 >= 0) {
      const normalEnd = slash3 >= 0 ? slash3 : end;
      if (normalEnd > slash2 + 1) {
        parsedNormalIndex = resolveObjIndexRange(source, slash2 + 1, normalEnd, normalCount, "normal");
      }
    }
  };

  // Line by line off the text itself, scanning token spans directly without slicing every line or splitting by regex.
  // `lineEnd` is where a comment starts, `nameEnd` the end of the whole line: a name may hold a #.
  const readLineRange = (from: number, lineEnd: number, nameEnd: number) => {
    if (from === lineEnd && layerlingObj && !ignoreVertexColors && source.startsWith(OBJ_COLOUR_COMMENT, from)) {
      const digits = source.slice(from + OBJ_COLOUR_COMMENT.length, nameEnd).trim().toLowerCase();
      if (/^([0-9a-f]{6})?$/.test(digits)) {
        namedColor = digits && `#${digits}`;
        ownColor ??= namedColor;
      }
      return;
    }
    let at = from;
    while (at < lineEnd && isObjSpace(source, at)) at += 1;
    if (at >= lineEnd) return;

    const kwStart = at;
    while (at < lineEnd && !isObjSpace(source, at)) at += 1;
    const kwLen = at - kwStart;
    const c0 = source.charCodeAt(kwStart);

    // Fast dispatch on the four keywords we handle: "v", "vn", "f", "o", "usemtl".
    if (kwLen === 1 && c0 === 118) { // "v"
      let count = 0;
      while (at < lineEnd && count < 6) {
        while (at < lineEnd && isObjSpace(source, at)) at += 1;
        if (at >= lineEnd) break;
        const s = at;
        while (at < lineEnd && !isObjSpace(source, at)) at += 1;
        tokenStarts[count] = s;
        tokenEnds[count] = at;
        count += 1;
      }
      if (count < 3) throw new Error("OBJ contains an invalid vertex");
      const x = Number(source.slice(tokenStarts[0], tokenEnds[0]));
      const y = Number(source.slice(tokenStarts[1], tokenEnds[1]));
      const z = Number(source.slice(tokenStarts[2], tokenEnds[2]));
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) throw new Error("OBJ contains a non-finite vertex");
      if (!saved && (!Number.isFinite(Math.fround(x)) || !Number.isFinite(Math.fround(y)) || !Number.isFinite(Math.fround(z)))) {
        throw new Error("OBJ contains a non-finite vertex");
      }
      vertices.push(x, y, z);
      if (count >= 6 && !ignoreVertexColors) {
        const r = Number(source.slice(tokenStarts[3], tokenEnds[3]));
        const g = Number(source.slice(tokenStarts[4], tokenEnds[4]));
        const b = Number(source.slice(tokenStarts[5], tokenEnds[5]));
        if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
          hasVertexColors = true;
          vertexColors[vertexCount] = hexColor(r, g, b);
        }
      }
      vertexCount += 1;
      return;
    }

    if (kwLen === 2 && c0 === 118 && source.charCodeAt(kwStart + 1) === 110) { // "vn"
      let count = 0;
      while (at < lineEnd && count < 3) {
        while (at < lineEnd && isObjSpace(source, at)) at += 1;
        if (at >= lineEnd) break;
        const s = at;
        while (at < lineEnd && !isObjSpace(source, at)) at += 1;
        tokenStarts[count] = s;
        tokenEnds[count] = at;
        count += 1;
      }
      if (count < 3) throw new Error("OBJ contains an invalid normal");
      const x = Number(source.slice(tokenStarts[0], tokenEnds[0]));
      const y = Number(source.slice(tokenStarts[1], tokenEnds[1]));
      const z = Number(source.slice(tokenStarts[2], tokenEnds[2]));
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) throw new Error("OBJ contains a non-finite normal");
      // Same arithmetic as THREE.Vector3.normalize(): divideScalar(length || 1) -> multiplyScalar(1 / (length || 1)).
      const inv = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
      normals.push(x * inv, y * inv, z * inv);
      normalCount += 1;
      return;
    }

    if (kwLen === 1 && c0 === 102) { // "f"
      let count = 0;
      while (at < lineEnd) {
        while (at < lineEnd && isObjSpace(source, at)) at += 1;
        if (at >= lineEnd) break;
        const s = at;
        while (at < lineEnd && !isObjSpace(source, at)) at += 1;
        tokenStarts[count] = s;
        tokenEnds[count] = at;
        count += 1;
      }
      if (count < 3) throw new Error("OBJ contains a face with fewer than three vertices");

      // Fast path for the common case: a 3-corner triangle without per-face array/Vector3 allocations.
      if (count === 3) {
        parseFaceVertex(tokenStarts[0], tokenEnds[0]);
        const v0 = parsedVertexIndex, n0 = parsedNormalIndex;
        parseFaceVertex(tokenStarts[1], tokenEnds[1]);
        let v1 = parsedVertexIndex, n1 = parsedNormalIndex;
        parseFaceVertex(tokenStarts[2], tokenEnds[2]);
        let v2 = parsedVertexIndex, n2 = parsedNormalIndex;
        if (v0 === v1 || v1 === v2 || v2 === v0) return;

        const target = getPart(namedColor ?? (hasVertexColors ? vertexColors[v0] : undefined), ignoreMaterials ? undefined : material);
        if (orientTriangleFlat(v0, v1, v2, n0, n1, n2, vertices, normals)) {
          const tv = v1; v1 = v2; v2 = tv;
          const tn = n1; n1 = n2; n2 = tn;
        }
        const i0 = v0 * 3, i1 = v1 * 3, i2 = v2 * 3;
        if (zUp) {
          target.positions.push(
            vertices[i0], vertices[i0 + 2], -vertices[i0 + 1],
            vertices[i1], vertices[i1 + 2], -vertices[i1 + 1],
            vertices[i2], vertices[i2 + 2], -vertices[i2 + 1],
          );
        } else {
          target.positions.push(
            vertices[i0], vertices[i0 + 1], vertices[i0 + 2],
            vertices[i1], vertices[i1 + 1], vertices[i1 + 2],
            vertices[i2], vertices[i2 + 1], vertices[i2 + 2],
          );
        }
        if (n0 < 0 || n1 < 0 || n2 < 0) {
          target.completeNormals = false;
        } else if (target.completeNormals) {
          const ni0 = n0 * 3, ni1 = n1 * 3, ni2 = n2 * 3;
          if (zUp) {
            target.normals.push(
              normals[ni0], normals[ni0 + 2], -normals[ni0 + 1],
              normals[ni1], normals[ni1 + 2], -normals[ni1 + 1],
              normals[ni2], normals[ni2 + 2], -normals[ni2 + 1],
            );
          } else {
            target.normals.push(
              normals[ni0], normals[ni0 + 1], normals[ni0 + 2],
              normals[ni1], normals[ni1 + 1], normals[ni1 + 2],
              normals[ni2], normals[ni2 + 1], normals[ni2 + 2],
            );
          }
        }
        faceCount += 1;
        return;
      }

      const rawRefs: ObjFaceVertex[] = new Array(count);
      for (let i = 0; i < count; i += 1) {
        parseFaceVertex(tokenStarts[i], tokenEnds[i]);
        rawRefs[i] = { vertexIndex: parsedVertexIndex, normalIndex: parsedNormalIndex >= 0 ? parsedNormalIndex : undefined };
      }
      // A corner named twice in a row, also last and first, is one corner; a face left with fewer than three is skipped.
      const refs = rawRefs.filter((ref, index) => ref.vertexIndex !== rawRefs[(index + rawRefs.length - 1) % rawRefs.length].vertexIndex);
      if (refs.length < 3) return;
      // A damaged face that names the same few points over and over: cutting it into triangles grows with the square of its
      // corners, minutes at 150,000. Compare against the distinct points in this face (not the whole file's vertexCount, which
      // unrelated vertices inflate). Holes joined to the outline name a point twice, never this often. Left out like others.
      if (refs.length > MAX_REPEATED_FACE_CORNERS) {
        const distinct = new Set<number>();
        for (let i = 0; i < refs.length; i += 1) distinct.add(refs[i].vertexIndex);
        if (refs.length > 3 * distinct.size) return;
      }

      const target = getPart(namedColor ?? (hasVertexColors ? vertexColors[refs[0].vertexIndex] : undefined), ignoreMaterials ? undefined : material);
      const points = refs.map((ref) => {
        const base = ref.vertexIndex * 3;
        return new THREE.Vector3(vertices[base], vertices[base + 1], vertices[base + 2]);
      });
      triangulateFace(points).forEach((triangle) => {
        let [aIndex, bIndex, cIndex] = triangle;
        const aRef = refs[aIndex], bRef = refs[bIndex], cRef = refs[cIndex];
        if (orientTriangleFlat(
          aRef.vertexIndex, bRef.vertexIndex, cRef.vertexIndex,
          aRef.normalIndex ?? -1, bRef.normalIndex ?? -1, cRef.normalIndex ?? -1,
          vertices, normals,
        )) {
          const tmp = bIndex; bIndex = cIndex; cIndex = tmp;
        }
        const cornerIndices = [aIndex, bIndex, cIndex];
        for (let ci = 0; ci < 3; ci += 1) {
          const ref = refs[cornerIndices[ci]];
          const pBase = ref.vertexIndex * 3;
          // zUpToLayerling (meshCoordinates.ts) for a Z-up file, without a list per corner.
          if (zUp) target.positions.push(vertices[pBase], vertices[pBase + 2], -vertices[pBase + 1]);
          else target.positions.push(vertices[pBase], vertices[pBase + 1], vertices[pBase + 2]);
          if (ref.normalIndex === undefined) {
            target.completeNormals = false;
          } else if (target.completeNormals) {
            const nBase = ref.normalIndex * 3;
            if (zUp) target.normals.push(normals[nBase], normals[nBase + 2], -normals[nBase + 1]);
            else target.normals.push(normals[nBase], normals[nBase + 1], normals[nBase + 2]);
          }
        }
        faceCount += 1;
      });
      return;
    }

    if (kwLen === 1 && c0 === 111) { // "o"
      namedColor = ownColor = undefined;
      if (splitByObject) {
        objectIndex += 1;
        // Only layerling's own files come here, and they have no comment behind a name.
        const rest = source.slice(at, nameEnd).trim();
        objectName = rest ? rest.split(/\s+/).join(" ") : undefined;
      }
      return;
    }

    if (kwLen === 6 && c0 === 117 && source.startsWith("usemtl", kwStart)) {
      material = materialName(source.slice(at, nameEnd)) || undefined;
      return;
    }
  };
  let nextNl = source.indexOf("\n");
  let nextCr = source.indexOf("\r");
  let nextHash = source.indexOf("#");
  for (let from = 0; from <= source.length;) {
    if (nextNl >= 0 && nextNl < from) nextNl = source.indexOf("\n", from);
    if (nextCr >= 0 && nextCr < from) nextCr = source.indexOf("\r", from);
    if (nextHash >= 0 && nextHash < from) nextHash = source.indexOf("#", from);
    if (nextCr >= 0 && (nextNl < 0 || nextCr < nextNl)) {
      readLineRange(from, nextHash >= 0 && nextHash < nextCr ? nextHash : nextCr, nextCr);
      from = nextCr + 1 === nextNl ? nextNl + 1 : nextCr + 1;
    } else {
      const to = nextNl < 0 ? source.length : nextNl;
      readLineRange(from, nextHash >= 0 && nextHash < to ? nextHash : to, to);
      from = to + 1;
    }
  }

  if (!vertexCount || !faceCount) {
    throw new Error("OBJ has no readable mesh geometry");
  }
  return [...parts.values()].filter((part) => part.positions.length >= 9);
}

/**
 * Wie `parseObjParts`, aber mit den Grenzen fuer Eckpunktfarben und Materialien: was darueber geht, wird ohne diese
 * Farben noch einmal gelesen (ein Koerper, wenn beides wegfaellt).
 */
function parseObjPartsLimited(source: string, materialColors: ReadonlyMap<string, string>, legacyAxes = false, saved = false) {
  let ignoreVertexColors = false;
  let ignoreMaterials = false;
  let ignoreObjects = false;
  for (;;) {
    try {
      return {
        parts: parseObjParts(source, materialColors, legacyAxes, ignoreVertexColors, ignoreMaterials, ignoreObjects, saved),
        droppedVertexColors: ignoreVertexColors || ignoreMaterials,
      };
    } catch (error) {
      if (error instanceof ObjVertexColorOverflow && !ignoreVertexColors) ignoreVertexColors = true;
      else if (error instanceof ObjMaterialOverflow && !ignoreMaterials) ignoreMaterials = true;
      else if (error instanceof ObjObjectOverflow && !ignoreObjects) ignoreObjects = true;
      else throw error;
    }
  }
}

/**
 * The parts with every closed body of several colours put into one part, the colours of its faces with it as paint: the
 * rules of a 3MF (paintColouredBodies). Looked for within a body of layerling's own file, in the whole of any other,
 * whose `o` lines are not read. A part without such faces is the same as before.
 */
function withPaintedParts(parts: readonly ObjPart[], color: string | undefined) {
  const objects = new Map<number, ObjPart[]>();
  for (const part of parts) {
    const own = objects.get(part.object);
    if (own) own.push(part); else objects.set(part.object, [part]);
  }
  const result: ObjPart[] = [];
  let joinedColors = false;
  objects.forEach((own, object) => {
    const count = own.reduce((sum, part) => sum + part.positions.length / 9, 0);
    // Faces without a colour are not counted as one, as in a 3MF.
    const colourCount = own.filter((part) => part.color !== undefined || part.material !== undefined).length;
    if (own.length < 2 || colourCount > MAX_OBJ_VERTEX_COLOR_PARTS || count > PAINTED_OBJECT_MAX_TRIANGLES) {
      result.push(...own);
      return;
    }
    const positions = new Float64Array(count * 9);
    const keys: string[] = [];
    for (const part of own) {
      const from = keys.length * 9;
      for (let at = 0; at < part.positions.length; at += 1) positions[from + at] = part.positions[at];
      for (let at = 0; at < part.positions.length; at += 9) keys.push(part.key);
    }
    const ownKey = own.find((part) => part.ownKey)?.ownKey;
    const colors = new Map(own.map((part): [string, { color?: string; label?: string }] => [part.key, { color: part.color, label: part.material }]));
    const triangles = {
      positions, items: new Array<number>(count).fill(0), keys, paints: null as string[] | null, colors,
      refined: new Set<number>(), partOf: new Map<string, string | null>(), ownKeys: new Map(ownKey ? [[0, ownKey]] : []),
    };
    if (!paintColouredBodies(triangles, { maxColours: own.length, oneBodyEach: object >= 0, color })) {
      result.push(...own);
      return;
    }
    joinedColors = true;
    let painted: ObjPart | undefined;
    let index = 0;
    for (const part of own) {
      let rest: ObjPart | undefined;
      const normals = partNormals(part);
      const faces = part.positions.length / 9;
      for (let face = 0; face < faces; face += 1, index += 1) {
        let target: ObjPart;
        if (keys[index] === part.key) {
          rest ??= { ...part, positions: [], normals: [] };
          target = rest;
        } else {
          if (!painted) {
            const base = colors.get(keys[index])!;
            painted = {
              ...part, key: keys[index], color: base.color, material: base.label, positions: [], normals: [],
              completeNormals: true, paints: [], paintColors: colors,
            };
            result.push(painted);
          }
          target = painted;
          // The body has normals of its own where every part it is made of has them.
          if (painted.completeNormals && !normals) {
            painted.completeNormals = false;
            painted.normals = [];
          }
          painted.paints!.push(triangles.paints![index]);
        }
        for (let at = face * 9; at < face * 9 + 9; at += 1) {
          target.positions.push(part.positions[at]);
          if (normals && target.completeNormals) target.normals.push(normals[at]);
        }
      }
      if (rest) result.push(rest.positions.length === part.positions.length ? part : rest);
    }
  });
  return { parts: result, joinedColors };
}

/** Whether a part's triangles span more than one point, as `importedObjShapeFromTriangles` needs to read them. */
function objPartHasExtent(positions: readonly number[]) {
  if (positions.length < 9 || positions.length % 9 !== 0) return false;
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let index = 0; index < positions.length; index += 3) {
    const x = Math.fround(positions[index]), y = Math.fround(positions[index + 1]), z = Math.fround(positions[index + 2]);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  const size = Math.max(maxX - minX, maxY - minY, maxZ - minZ);
  return Number.isFinite(size) && size > 0;
}

function partNormals(part: ObjPart) {
  return part.completeNormals && part.normals.length === part.positions.length ? part.normals : undefined;
}

/** Leading comment lines of an OBJ (at most 512 chars), so large files are not scanned end-to-end by header checks. */
function objHeader(source: string) {
  const head = source.slice(0, 512);
  let end = 0;
  for (let from = 0; from < head.length;) {
    const nl = head.indexOf("\n", from);
    const cr = head.indexOf("\r", from);
    let to: number;
    if (cr >= 0 && (nl < 0 || cr < nl)) to = cr;
    else to = nl < 0 ? head.length : nl;
    const trimmed = head.slice(from, to).trim();
    if (trimmed && !trimmed.startsWith("#")) break;
    end = to;
    from = cr === to && head[to + 1] === "\n" ? to + 2 : to + 1;
  }
  return head.slice(0, end);
}

/**
 * Die ganze Datei als ein Koerper, wie bisher. Darueber baut eine .lyl einen
 * einteiligen OBJ-Import aus der mitgespeicherten Datei wieder auf.
 */
function isLayerlingObj(source: string) {
  return /^\uFEFF?# Layerling OBJ export\b/m.test(objHeader(source));
}

function isTinkercadObj(source: string) {
  return /^\uFEFF?# Object Export From Tinkercad\b/m.test(objHeader(source));
}

export function importedShapeFromObj(fileName: string, source: string, legacyAxes = false, saved = false): WorkplaneShape {
  return wholeShapeFromObjParts(fileName, parseObjPartsLimited(source, new Map(), legacyAxes, saved).parts, {}, saved);
}

function wholeShapeFromObjParts(fileName: string, parts: readonly ObjPart[], placement: MeshPlacement = {}, saved = false): WorkplaneShape {
  // One part, as most files are: its lists as they are, not a copy of each.
  const positions = parts.length === 1 ? parts[0].positions : parts.flatMap((part) => part.positions);
  const complete = parts.every((part) => partNormals(part));
  const normals = !complete ? undefined : parts.length === 1 ? parts[0].normals : parts.flatMap((part) => part.normals);
  return importedObjShapeFromTriangles(fileName, positions, normals, placement, saved);
}

export type ObjImportResult = {
  shapes: WorkplaneShape[];
  /** Mehr als ein Teil: dann tragen die Koerper ihr Netz selbst ("json"), nicht die Datei. */
  split: boolean;
  /** Materialien ohne bekannte Farbe - die .mtl fehlte vermutlich. */
  missingMaterialColors: boolean;
  /** Whether a closed body of several colours came in as one painted body: the bodies are then not one per colour. */
  joinedColors: boolean;
  /** Zu viele Eckpunktfarben (ein Farbverlauf): die Datei kam ohne sie als ein Koerper (#351). */
  droppedVertexColors: boolean;
};

/**
 * Eine OBJ mit Farben wird zu einem Koerper je Farbe, alle an ihrer Stelle
 * zueinander. Einfarbig bleibt es ein Koerper wie bisher, nur in seiner
 * Farbe (Discussion #79). A closed body in several colours comes in as one painted body (withPaintedParts).
 */
export function importedShapesFromObj(fileName: string, source: string, mtlSources: readonly string[] = [], placement: MeshPlacement = {}): ObjImportResult {
  const materialColors = new Map<string, string>();
  mtlSources.forEach((mtl) => parseMtlColors(mtl).forEach((color, name) => materialColors.set(name, color)));
  const { parts: allParts, droppedVertexColors } = parseObjPartsLimited(source, materialColors);
  const missingMaterialColors = allParts.some((part) => part.material !== undefined && !part.color);
  // A part with no size (a marker whose triangles all fell onto one point) would stop the whole file with
  // "geometry is empty": it is left out while a part with a size is left (Antigravity, round 35).
  const readable = allParts.length > 1 ? allParts.filter((part) => objPartHasExtent(part.positions)) : allParts;
  const { parts, joinedColors } = withPaintedParts(readable.length ? readable : allParts, placement.color);
  const leftAlone = allParts.length > 1 && parts.length === 1;

  if (parts.length <= 1) {
    const read = wholeShapeFromObjParts(fileName, parts, placement);
    // That part alone carries its own mesh: reading the whole file again would take the left-out parts back in.
    const whole = leftAlone ? { ...read, importedMesh: { ...read.importedMesh!, sourceFormat: "json" as const } } : read;
    const color = parts[0]?.color;
    // Eine eigene OBJ traegt ihr Netz selbst: die .lyl baut OBJ-Quellen in der
    // alten Achsen-Lesart nach (siehe `legacyAxes`).
    const own = isLayerlingObj(source) || isTinkercadObj(source) ? { ...whole, importedMesh: { ...whole.importedMesh!, sourceFormat: "json" as const } } : whole;
    const shape = color ? { ...own, color } : own;
    return { shapes: [parts[0]?.paints ? withSlicerPaint(shape, parts[0].paints, parts[0].paintColors!) : shape], split: false, joinedColors, missingMaterialColors, droppedVertexColors };
  }

  // The parts are named after the file as one body would be; that body itself is not built.
  const rawLabels = parts.map((part) => {
    const materialLabel = part.material && !colorFromMaterialName(part.material) ? part.material : undefined;
    const objectLabel = part.objectName;
    if (objectLabel && materialLabel && materialLabel !== objectLabel) return `${objectLabel} ${materialLabel}`;
    return objectLabel ?? materialLabel;
  });
  const labelCounts = new Map<string, number>();
  rawLabels.forEach((label) => {
    if (label) labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
  });
  const labelSeen = new Map<string, number>();
  const shapes = placeColoredParts(
    objShapeName(fileName),
    parts.map((part, index) => {
      const raw = rawLabels[index];
      let label = raw;
      if (raw && (labelCounts.get(raw) ?? 0) > 1) {
        const next = (labelSeen.get(raw) ?? 0) + 1;
        labelSeen.set(raw, next);
        label = `${raw} ${next}`;
      }
      return {
        color: part.color,
        label,
        positions: part.positions,
        normals: partNormals(part),
      };
    }),
    (positions, normals) => importedObjShapeFromTriangles(fileName, positions, normals),
    placement,
  ).map((shape, index) => (parts[index].paints ? withSlicerPaint(shape, parts[index].paints!, parts[index].paintColors!) : shape));
  return { shapes, split: true, joinedColors, missingMaterialColors, droppedVertexColors };
}
