import * as THREE from "three";
import { placeColoredParts } from "@/lib/coloredImport";
import { reportedMeshExtent } from "@/lib/importedMeshBase";
import { createLocalId } from "@/lib/localIds";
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

/** Up to here a face that repeats its points is still cut into triangles in a few seconds. */
const MAX_REPEATED_FACE_CORNERS = 10_000;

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

function orientTriangleToObjNormals(
  triangle: readonly [number, number, number],
  refs: readonly ObjFaceVertex[],
  vertices: readonly THREE.Vector3[],
  normals: readonly THREE.Vector3[],
): readonly [number, number, number] {
  const [aIndex, bIndex, cIndex] = triangle;
  const aRef = refs[aIndex];
  const bRef = refs[bIndex];
  const cRef = refs[cIndex];
  if (aRef.normalIndex === undefined || bRef.normalIndex === undefined || cRef.normalIndex === undefined) {
    return triangle;
  }

  const a = vertices[aRef.vertexIndex];
  const b = vertices[bRef.vertexIndex];
  const c = vertices[cRef.vertexIndex];
  const geometricNormal = new THREE.Vector3()
    .subVectors(b, a)
    .cross(new THREE.Vector3().subVectors(c, a));
  if (geometricNormal.lengthSq() <= 1e-20) return triangle;

  const objNormal = new THREE.Vector3()
    .add(normals[aRef.normalIndex])
    .add(normals[bRef.normalIndex])
    .add(normals[cRef.normalIndex]);
  if (objNormal.lengthSq() <= 1e-20) return triangle;

  return geometricNormal.dot(objNormal) < 0
    ? [aIndex, cIndex, bIndex] as const
    : triangle;
}

function objShapeName(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "") || "Imported OBJ";
}

function importedObjShapeFromTriangles(
  fileName: string,
  rawPositions: number[],
  rawNormals: number[] | undefined,
  placement: MeshPlacement = {},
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
  // At its full length from the start: a list that grows is copied over and over on the way.
  const positions = new Array<number>(rawPositions.length);
  for (let index = 0; index < rawPositions.length; index += 3) {
    positions[index] = rawPositions[index] - centerX;
    positions[index + 1] = rawPositions[index + 1] - minY;
    positions[index + 2] = rawPositions[index + 2] - centerZ;
  }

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
};

function colorChannel(value: number, scale: number) {
  return Math.round(Math.min(1, Math.max(0, value / scale)) * 255).toString(16).padStart(2, "0");
}

function hexColor(r: number, g: number, b: number) {
  // 0..1 ist die Regel; manche Programme schreiben 0..255.
  const scale = r > 1 || g > 1 || b > 1 ? 255 : 1;
  return `#${colorChannel(r, scale)}${colorChannel(g, scale)}${colorChannel(b, scale)}`;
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
      current = rest.join(" ");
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
function parseObjParts(
  source: string,
  materialColors: ReadonlyMap<string, string>,
  legacyAxes = false,
  ignoreVertexColors = false,
  ignoreMaterials = false,
  ignoreObjects = false,
) {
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
  const vertices: THREE.Vector3[] = [];
  const vertexColors: Array<string | undefined> = [];
  const normals: THREE.Vector3[] = [];
  const parts = new Map<string, ObjPart>();
  const seenVertexColors = new Set<string>();
  const seenMaterials = new Set<string>();
  let material: string | undefined;
  let objectIndex = 0;
  let objectName: string | undefined;
  let faceCount = 0;

  // Line by line off the text itself: split into lines first, a file of a million lines was a million texts more
  // at once, on top of the file.
  const readLine = (sourceLine: string) => {
    const comment = sourceLine.indexOf("#");
    const line = (comment < 0 ? sourceLine : sourceLine.slice(0, comment)).trim();
    if (!line) return;
    const fields = line.split(/\s+/);
    const keyword = fields[0];

    if (keyword === "v") {
      if (fields.length < 4) throw new Error("OBJ contains an invalid vertex");
      const x = Number(fields[1]), y = Number(fields[2]), z = Number(fields[3]);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) throw new Error("OBJ contains a non-finite vertex");
      vertices.push(new THREE.Vector3(x, y, z));
      if (fields.length >= 7 && !ignoreVertexColors) {
        const r = Number(fields[4]), g = Number(fields[5]), b = Number(fields[6]);
        vertexColors.push(Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) ? hexColor(r, g, b) : undefined);
      } else {
        vertexColors.push(undefined);
      }
      return;
    }

    if (keyword === "vn") {
      if (fields.length < 4) throw new Error("OBJ contains an invalid normal");
      const x = Number(fields[1]), y = Number(fields[2]), z = Number(fields[3]);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) throw new Error("OBJ contains a non-finite normal");
      normals.push(new THREE.Vector3(x, y, z).normalize());
      return;
    }

    if (keyword === "o") {
      if (splitByObject) {
        objectIndex += 1;
        objectName = fields.slice(1).join(" ") || undefined;
      }
      return;
    }

    if (keyword === "usemtl") {
      material = fields.slice(1).join(" ") || undefined;
      return;
    }

    if (keyword !== "f") return;
    if (fields.length < 4) throw new Error("OBJ contains a face with fewer than three vertices");

    const rawRefs: ObjFaceVertex[] = fields.slice(1).map((token) => {
      const indices = token.split("/");
      const vertexIndex = resolveObjIndex(indices[0], vertices.length, "vertex");
      const normalIndex = indices.length >= 3 && indices[2]
        ? resolveObjIndex(indices[2], normals.length, "normal")
        : undefined;
      return { vertexIndex, normalIndex };
    });
    // A corner named twice in a row, also last and first, is one corner; a face left with fewer than three is skipped.
    const refs = rawRefs.filter((ref, index) => ref.vertexIndex !== rawRefs[(index + rawRefs.length - 1) % rawRefs.length].vertexIndex);
    if (refs.length < 3) return;
    // A damaged face that names the same few points over and over: cutting it into triangles grows with the square of its
    // corners, minutes at 150,000. Holes joined to the outline name a point twice, never this often. Left out like others.
    if (refs.length > MAX_REPEATED_FACE_CORNERS && refs.length > 3 * vertices.length) return;

    const vertexColor = vertexColors[refs[0].vertexIndex];
    const faceMaterial = ignoreMaterials ? undefined : material;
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
        color: vertexColor ?? (faceMaterial !== undefined ? materialColors.get(faceMaterial) ?? colorFromMaterialName(faceMaterial) : undefined),
        material: vertexColor ? undefined : faceMaterial,
        objectName: splitByObject ? objectName : undefined,
        positions: [],
        normals: [],
        completeNormals: true,
      };
      parts.set(key, part);
    }
    const target = part;

    const points = refs.map((ref) => vertices[ref.vertexIndex]);
    triangulateFace(points).forEach((triangle) => {
      const orientedTriangle = orientTriangleToObjNormals(triangle, refs, vertices, normals);
      orientedTriangle.forEach((faceIndex) => {
        const ref = refs[faceIndex];
        const point = vertices[ref.vertexIndex];
        // zUpToLayerling (meshCoordinates.ts) for a Z-up file, without a list per corner.
        if (zUp) target.positions.push(point.x, point.z, -point.y);
        else target.positions.push(point.x, point.y, point.z);
        if (ref.normalIndex === undefined) {
          target.completeNormals = false;
        } else {
          const normal = normals[ref.normalIndex];
          if (zUp) target.normals.push(normal.x, normal.z, -normal.y);
          else target.normals.push(normal.x, normal.y, normal.z);
        }
      });
      faceCount += 1;
    });
  };
  let nextNl = source.indexOf("\n");
  let nextCr = source.indexOf("\r");
  for (let from = 0; from <= source.length;) {
    if (nextNl >= 0 && nextNl < from) nextNl = source.indexOf("\n", from);
    if (nextCr >= 0 && nextCr < from) nextCr = source.indexOf("\r", from);
    if (nextCr >= 0 && (nextNl < 0 || nextCr < nextNl)) {
      readLine(source.slice(from, nextCr));
      from = nextCr + 1 === nextNl ? nextNl + 1 : nextCr + 1;
    } else {
      const to = nextNl < 0 ? source.length : nextNl;
      readLine(source.slice(from, to));
      from = to + 1;
    }
  }

  if (!vertices.length || !faceCount) {
    throw new Error("OBJ has no readable mesh geometry");
  }
  return [...parts.values()].filter((part) => part.positions.length >= 9);
}

/**
 * Wie `parseObjParts`, aber mit den Grenzen fuer Eckpunktfarben und Materialien: was darueber geht, wird ohne diese
 * Farben noch einmal gelesen (ein Koerper, wenn beides wegfaellt).
 */
function parseObjPartsLimited(source: string, materialColors: ReadonlyMap<string, string>, legacyAxes = false) {
  let ignoreVertexColors = false;
  let ignoreMaterials = false;
  let ignoreObjects = false;
  for (;;) {
    try {
      return {
        parts: parseObjParts(source, materialColors, legacyAxes, ignoreVertexColors, ignoreMaterials, ignoreObjects),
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

/** Whether a part's triangles span more than one point, as `importedObjShapeFromTriangles` needs to read them. */
function objPartHasExtent(positions: readonly number[]) {
  if (positions.length < 9 || positions.length % 9 !== 0) return false;
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let index = 0; index < positions.length; index += 3) {
    minX = Math.min(minX, positions[index]); maxX = Math.max(maxX, positions[index]);
    minY = Math.min(minY, positions[index + 1]); maxY = Math.max(maxY, positions[index + 1]);
    minZ = Math.min(minZ, positions[index + 2]); maxZ = Math.max(maxZ, positions[index + 2]);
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

export function importedShapeFromObj(fileName: string, source: string, legacyAxes = false): WorkplaneShape {
  return wholeShapeFromObjParts(fileName, parseObjPartsLimited(source, new Map(), legacyAxes).parts);
}

function wholeShapeFromObjParts(fileName: string, parts: readonly ObjPart[], placement: MeshPlacement = {}): WorkplaneShape {
  // One part, as most files are: its lists as they are, not a copy of each.
  const positions = parts.length === 1 ? parts[0].positions : parts.flatMap((part) => part.positions);
  const complete = parts.every((part) => partNormals(part));
  const normals = !complete ? undefined : parts.length === 1 ? parts[0].normals : parts.flatMap((part) => part.normals);
  return importedObjShapeFromTriangles(fileName, positions, normals, placement);
}

export type ObjImportResult = {
  shapes: WorkplaneShape[];
  /** Mehr als ein Teil: dann tragen die Koerper ihr Netz selbst ("json"), nicht die Datei. */
  split: boolean;
  /** Materialien ohne bekannte Farbe - die .mtl fehlte vermutlich. */
  missingMaterialColors: boolean;
  /** Zu viele Eckpunktfarben (ein Farbverlauf): die Datei kam ohne sie als ein Koerper (#351). */
  droppedVertexColors: boolean;
};

/**
 * Eine OBJ mit Farben wird zu einem Koerper je Farbe, alle an ihrer Stelle
 * zueinander. Einfarbig bleibt es ein Koerper wie bisher, nur in seiner
 * Farbe (Discussion #79).
 */
export function importedShapesFromObj(fileName: string, source: string, mtlSources: readonly string[] = [], placement: MeshPlacement = {}): ObjImportResult {
  const materialColors = new Map<string, string>();
  mtlSources.forEach((mtl) => parseMtlColors(mtl).forEach((color, name) => materialColors.set(name, color)));
  const { parts: allParts, droppedVertexColors } = parseObjPartsLimited(source, materialColors);
  const missingMaterialColors = allParts.some((part) => part.material !== undefined && !part.color);
  // A part with no size (a marker whose triangles all fell onto one point) would stop the whole file with
  // "geometry is empty": it is left out while a part with a size is left (Antigravity, round 35).
  const readable = allParts.length > 1 ? allParts.filter((part) => objPartHasExtent(part.positions)) : allParts;
  const parts = readable.length ? readable : allParts;
  const leftAlone = allParts.length > 1 && parts.length === 1;

  if (parts.length <= 1) {
    const read = wholeShapeFromObjParts(fileName, parts, placement);
    // That part alone carries its own mesh: reading the whole file again would take the left-out parts back in.
    const whole = leftAlone ? { ...read, importedMesh: { ...read.importedMesh!, sourceFormat: "json" as const } } : read;
    const color = parts[0]?.color;
    // Eine eigene OBJ traegt ihr Netz selbst: die .lyl baut OBJ-Quellen in der
    // alten Achsen-Lesart nach (siehe `legacyAxes`).
    const own = isLayerlingObj(source) || isTinkercadObj(source) ? { ...whole, importedMesh: { ...whole.importedMesh!, sourceFormat: "json" as const } } : whole;
    return { shapes: [color ? { ...own, color } : own], split: false, missingMaterialColors, droppedVertexColors };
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
  );
  return { shapes, split: true, missingMaterialColors, droppedVertexColors };
}
