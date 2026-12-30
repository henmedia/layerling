import * as THREE from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { reportedMeshExtent } from "@/lib/importedMeshBase";
import { createLocalId } from "@/lib/localIds";
import type { WorkplaneShape } from "@/types/layerling";

const stlLoader = new STLLoader();
const SUPPORTED_IMPORT_EXTENSIONS = new Set(["stl", "svg"]);

function fileExtension(fileName: string) {
  const dot = fileName.lastIndexOf(".");
  return dot > 0 ? fileName.slice(dot + 1).toLowerCase() : "";
}

function stlHeader(buffer: ArrayBuffer) {
  return new TextDecoder("ascii").decode(new Uint8Array(buffer, 0, Math.min(80, buffer.byteLength))).toLowerCase();
}

/** The first line of layerling's own old text exports: "layerling" or "layerling_design" and nothing behind it (a UTF-8 byte order mark reads as three signs here). */
const LAYERLING_STL_HEADER = /^(?:\u00ef\u00bb\u00bf)?\s*solid[ \t]+layerling(?:_design)?(?:[ \t]+facet[ \t]+normal\b|[ \t]*(?:[\r\n]|$))/;

/**
 * Whether an STL is already in layerling's own Y-up frame: only our own ASCII exports, known by their header. Every
 * other STL is Z-up, as every slicer reads it, and keeps the orientation it was made in. A guess from the proportions
 * (thin in Y means Y-up) laid upright flat parts down: a knife standing on its back, 306 × 30 × 70 mm, came in lying
 * flat (Discussion #1450). So did a text STL whose name only holds the word: an unnamed design is exported as
 * "layerling design", and FreeCAD writes that name into the first line of the file it saves.
 */
function stlUsesLayerlingYUp(buffer: ArrayBuffer) {
  return LAYERLING_STL_HEADER.test(stlHeader(buffer));
}

/** The rule before: any text STL with the word in its first 80 signs. A file kept in a saved design is still read by it. */
function stlNamesLayerling(buffer: ArrayBuffer) {
  return stlHeader(buffer).includes("layerling");
}

/** The name an imported body takes after its file. */
export function importedMeshName(fileName: string, sourceFormat: NonNullable<WorkplaneShape["importedMesh"]>["sourceFormat"] = "stl") {
  return fileName.replace(/\.[^.]+$/, "") || `Imported ${sourceFormat.toUpperCase()}`;
}

/**
 * Where an imported body stands. Left to itself it stands at one spot near the middle of the plate, whatever its file
 * says. With `keepPosition` it stands where its file puts it, the file's origin in the middle of the plate and its
 * floor on the plate, so parts of one model exported as separate files fit together again (Issue #1939).
 */
export type MeshPlacement = { keepPosition?: boolean; /** The colour of a body whose file gives it none (Discussion #2079). */ color?: string };

export function importedShapeFromTriangleSoup(
  fileName: string,
  rawPositions: ArrayLike<number>,
  rawNormals: ArrayLike<number> | undefined,
  sourceFormat: NonNullable<WorkplaneShape["importedMesh"]>["sourceFormat"] = "stl",
  placement: MeshPlacement = {},
): WorkplaneShape {
  // Each number as it was kept in a Float32 buffer before (the box, the positions and normals are worked out from
  // those), now without making the buffer and a geometry round it: one copy of the mesh less while a file is read.
  const f32 = Math.fround;
  const count = rawPositions.length / 3;
  // Normals are kept only when the file brought its own (an OBJ's smooth ones). Without, each triangle's flat
  // normal used to be worked out here and stored with the mesh: as many numbers again as the positions, in
  // memory, in every fingerprint and in the saved design, for what the view works out by itself from the
  // positions (buildImportedMeshGeometry, putGeometryOnBase).
  const withNormals = rawNormals?.length === rawPositions.length;
  // As Box3.setFromBufferAttribute: Math.min and Math.max, so a corner that is not a number makes the box none.
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < count; i += 1) {
    const x = f32(rawPositions[i * 3]), y = f32(rawPositions[i * 3 + 1]), z = f32(rawPositions[i * 3 + 2]);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxZ = Math.max(maxZ, z);
  }
  const box = new THREE.Box3(new THREE.Vector3(minX, minY, minZ), new THREE.Vector3(maxX, maxY, maxZ));

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDimension = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(maxDimension) || maxDimension <= 0) {
    throw new Error("STL geometry is empty");
  }

  const scale = 1;
  // Made at their full length: a list that grows as it is filled is copied over and over on the way, and ends with
  // room for up to half as many numbers again that it never gives back.
  const positions = new Array<number>(count * 3);
  const normals = new Array<number>(withNormals ? count * 3 : 0);

  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (f32(rawPositions[i * 3]) - center.x) * scale;
    positions[i * 3 + 1] = (f32(rawPositions[i * 3 + 1]) - box.min.y) * scale;
    positions[i * 3 + 2] = (f32(rawPositions[i * 3 + 2]) - center.z) * scale;
    if (withNormals) {
      normals[i * 3] = f32(rawNormals![i * 3]);
      normals[i * 3 + 1] = f32(rawNormals![i * 3 + 1]);
      normals[i * 3 + 2] = f32(rawNormals![i * 3 + 2]);
    }
  }

  const width = reportedMeshExtent(size.x * scale);
  const height = reportedMeshExtent(size.y * scale);
  const depth = reportedMeshExtent(size.z * scale);
  const triangleCount = Math.floor(count / 3);

  return {
    id: createLocalId("uploaded-mesh"),
    name: importedMeshName(fileName, sourceFormat),
    kind: "mesh",
    color: placement.color ?? "#0098c7",
    ...(placement.keepPosition
      ? { x: center.x * scale, z: center.z * scale, elevation: box.min.y * scale }
      : { x: 10, z: -10 }),
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    importedMesh: {
      positions,
      normals: normals.length ? normals : undefined,
      baseWidth: width,
      baseDepth: depth,
      baseHeight: height,
      triangleCount,
      sourceFormat,
    },
    locked: false,
    hidden: false,
  };
}

export function importExtensionSupported(fileName: string) {
  return SUPPORTED_IMPORT_EXTENSIONS.has(fileExtension(fileName));
}

/**
 * How an STL is read. `yUp` reads it in layerling's own Y-up frame whatever its header says: a design saved before
 * 1.151.0 had some STLs read that way (see `stlReadBeforeZUp`), and keeps them so when it opens again (Issue #1518).
 * `saved` reads the file kept in a saved design: as it was read when it was imported, so the design still opens even if
 * the file has a facet that an import refuses today.
 */
export type StlReadOptions = { yUp?: boolean; saved?: boolean; keepPosition?: boolean; color?: string };

const STL_BINARY_HEADER_BYTES = 84;
const STL_BINARY_TRIANGLE_BYTES = 50;
const SOLID_BYTES = [115, 111, 108, 105, 100] as const;

function asciiSolidOffset(bytes: Uint8Array): { offset: number; uppercase: boolean } | null {
  let offset = 0;
  if (bytes.byteLength >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    offset = 3;
  }
  while (offset < bytes.byteLength) {
    const byte = bytes[offset];
    if (byte === 0x20 || byte === 0x09 || byte === 0x0a || byte === 0x0d) {
      offset += 1;
      continue;
    }
    break;
  }
  if (offset + SOLID_BYTES.length > bytes.byteLength) return null;
  let uppercase = false;
  for (let i = 0; i < SOLID_BYTES.length; i += 1) {
    const byte = bytes[offset + i];
    const lower = byte >= 65 && byte <= 90 ? byte + 32 : byte;
    if (lower !== SOLID_BYTES[i]) return null;
    if (lower !== byte) uppercase = true;
  }
  return { offset, uppercase };
}

/** The words STLLoader looks for, in lower case only. */
const STL_KEYWORDS = ["solid", "endsolid", "facet", "endfacet", "normal", "vertex"].map((word) => Array.from(word, (letter) => letter.charCodeAt(0)));

const isStlLetter = (byte: number) => (byte >= 65 && byte <= 90) || (byte >= 97 && byte <= 122);

/**
 * Whether one of STLLoader's keywords is written with a capital in it ("FACET", "Vertex"), from `from` on. Only the
 * words round a capital are looked at, so a file in lower case costs one comparison a byte.
 */
function hasUppercaseStlKeyword(bytes: Uint8Array, from: number) {
  for (let at = from; at < bytes.length; at += 1) {
    if (bytes[at] < 65 || bytes[at] > 90) continue;
    let start = at;
    while (start > from && isStlLetter(bytes[start - 1])) start -= 1;
    let end = at + 1;
    while (end < bytes.length && isStlLetter(bytes[end])) end += 1;
    const length = end - start;
    // The keywords are five, six or eight letters long (or "endsolid" run into a name): most capitals are an exponent's E, a word of one letter.
    if (length === 5 || length === 6 || length === 8) for (const word of STL_KEYWORDS) {
      if (word.length !== length) continue;
      let same = true;
      for (let index = 0; index < length && same; index += 1) same = (bytes[start + index] | 0x20) === word[index];
      if (same) return true;
    } else if (length > 8 && (bytes[start] | 0x20) === 101) {
      const endsolid = STL_KEYWORDS[1];
      let same = true;
      for (let index = 0; index < endsolid.length && same; index += 1) same = (bytes[start + index] | 0x20) === endsolid[index];
      if (same) return true;
    }
    at = end - 1;
  }
  return false;
}

/** The file from `offset` on with A to Z lowered, as a buffer of its own: what toLowerCase does to the keywords. */
function lowercasedAsciiBytes(bytes: Uint8Array, offset: number) {
  const lowered = bytes.slice(offset);
  for (let index = 0; index < lowered.length; index += 1) {
    if (lowered[index] >= 65 && lowered[index] <= 90) lowered[index] += 32;
  }
  return lowered.buffer;
}

/** Whether the start of the buffer holds a NUL or non-whitespace C0 control byte, which no ASCII STL contains. */
function hasBinaryStlBytes(bytes: Uint8Array) {
  const limit = Math.min(bytes.byteLength, 256);
  for (let i = 0; i < limit; i += 1) {
    const byte = bytes[i];
    if (byte < 0x09 || (byte > 0x0d && byte < 0x20)) return true;
  }
  return false;
}

/**
 * Reads a binary STL directly into the single Float32 position list, avoiding STLLoader's throwaway
 * normals/colors/geometry buffers and rejecting truncated or corrupt face counts before allocating.
 * Returns null for ASCII STLs so STLLoader parses them.
 */
function readBinaryStlPositions(buffer: ArrayBuffer, usesLayerlingYUp: boolean): Float32Array | null {
  if (buffer.byteLength < STL_BINARY_HEADER_BYTES) return null;
  const view = new DataView(buffer);
  const faces = view.getUint32(80, true);
  const expected = STL_BINARY_HEADER_BYTES + faces * STL_BINARY_TRIANGLE_BYTES;
  const bytes = new Uint8Array(buffer);
  const isBinary = expected === buffer.byteLength
    || asciiSolidOffset(bytes) === null
    || (faces > 0 && expected < buffer.byteLength && hasBinaryStlBytes(bytes));
  if (!isBinary) return null;
  if (expected > buffer.byteLength) {
    throw new Error("STL file is truncated or corrupt");
  }
  const rawPositions = new Float32Array(faces * 9);
  for (let face = 0; face < faces; face += 1) {
    const start = STL_BINARY_HEADER_BYTES + face * STL_BINARY_TRIANGLE_BYTES;
    const base = face * 9;
    for (let corner = 0; corner < 3; corner += 1) {
      const vertexStart = start + 12 + corner * 12;
      const x = view.getFloat32(vertexStart, true);
      const y = view.getFloat32(vertexStart + 4, true);
      const z = view.getFloat32(vertexStart + 8, true);
      const out = base + corner * 3;
      rawPositions[out] = x;
      // zUpToLayerling: x, z, -y.
      rawPositions[out + 1] = usesLayerlingYUp ? y : z;
      rawPositions[out + 2] = usesLayerlingYUp ? z : -y;
    }
  }
  return rawPositions;
}

/** Checks whether `bytes[start..end)` is a finite decimal or scientific number (no NaN, Infinity or words). */
function isAsciiStlFloat(bytes: Uint8Array, start: number, end: number) {
  let at = start;
  if (at < end && (bytes[at] === 0x2b || bytes[at] === 0x2d)) at += 1;
  let digits = 0;
  while (at < end && bytes[at] >= 0x30 && bytes[at] <= 0x39) {
    digits += 1;
    at += 1;
  }
  if (at < end && bytes[at] === 0x2e) {
    at += 1;
    while (at < end && bytes[at] >= 0x30 && bytes[at] <= 0x39) {
      digits += 1;
      at += 1;
    }
  }
  if (digits === 0) return false;
  if (at < end && (bytes[at] === 0x65 || bytes[at] === 0x45)) {
    at += 1;
    if (at < end && (bytes[at] === 0x2b || bytes[at] === 0x2d)) at += 1;
    let expDigits = 0;
    while (at < end && bytes[at] >= 0x30 && bytes[at] <= 0x39) {
      expDigits += 1;
      at += 1;
    }
    if (expDigits === 0) return false;
  }
  return at === end;
}

const isStlSpace = (byte: number) => byte === 0x20 || (byte >= 0x09 && byte <= 0x0d);

/** Whether the word `bytes[start..end)` is `word`, or begins with it (some programs run the name into "endsolid"). */
function stlWordIs(bytes: Uint8Array, start: number, end: number, word: string, prefix = false) {
  if (prefix ? end - start < word.length : end - start !== word.length) return false;
  for (let index = 0; index < word.length; index += 1) if (bytes[start + index] !== word.charCodeAt(index)) return false;
  return true;
}

/** Counts non-overlapping occurrences of lower-case ASCII `needle` in `bytes[start..end)`. */
function stlWordCount(bytes: Uint8Array, start: number, end: number, needle: string) {
  const limit = end - needle.length;
  if (limit < start) return 0;
  const first = needle.charCodeAt(0);
  let count = 0;
  for (let at = start; at <= limit; at += 1) {
    if (bytes[at] !== first) continue;
    let index = 1;
    while (index < needle.length && bytes[at + index] === needle.charCodeAt(index)) index += 1;
    if (index === needle.length) {
      count += 1;
      at += needle.length - 1;
    }
  }
  return count;
}

// Words containing "solid" or "facet" left open after the last end keyword: a solid name may hold a few,
// but thousands of unclosed runs make three.js's STL parser crawl.
const STL_MAX_TRAILING_KEYWORDS = 64;

/**
 * Checks a text STL (its keywords in lower case) before STLLoader reads it: STLLoader takes a facet with a corner
 * missing, one too many or one that is not a number, and every triangle after it is put together wrongly; a last solid
 * cut off is dropped without a word; and long runs of unclosed "solid" or "facet" markers make STLLoader's lazy
 * regular expressions backtrack quadratically. Word by word, not line by line: several words may stand on one line.
 * A name may hold any word, so a "facet" counts only once corners follow it. Returns the validated vertex count so
 * callers can reject any discrepancy against STLLoader's output.
 */
function validateAsciiStlBytes(bytes: Uint8Array) {
  const corrupt = () => new Error("STL file is truncated or corrupt");
  let at = 0;
  let start = 0;
  const next = () => {
    while (at < bytes.length && isStlSpace(bytes[at])) at += 1;
    start = at;
    while (at < bytes.length && !isStlSpace(bytes[at])) at += 1;
    return at > start;
  };
  let inFacet = false;
  let corners = 0;
  // Facets since the last "endsolid": STLLoader reads only those an "endsolid" follows.
  let openFacets = 0;
  let facets = 0;
  let totalVertices = 0;
  // Trailing unclosed solid/facet tokens after the last matching endsolid/endfacet make STLLoader backtrack O(N^2).
  let trailingSolids = 0;
  let trailingFacets = 0;
  while (next()) {
    const first = bytes[start];
    if (first === 0x76 /* v */ && inFacet && stlWordIs(bytes, start, at, "vertex")) {
      for (let axis = 0; axis < 3; axis += 1) if (!next() || !isAsciiStlFloat(bytes, start, at)) throw corrupt();
      corners += 1;
      continue;
    }
    if (first === 0x66 /* f */ && stlWordIs(bytes, start, at, "facet")) {
      if (inFacet && corners > 0) throw corrupt();
      inFacet = true;
      corners = 0;
      trailingFacets += 1;
      continue;
    }
    if (first === 0x65 /* e */) {
      if (stlWordIs(bytes, start, at, "endfacet")) {
        if (corners % 3 !== 0) throw corrupt();
        if (corners > 0) {
          openFacets += 1;
          facets += 1;
          totalVertices += corners;
        }
        inFacet = false;
        corners = 0;
        trailingFacets = 0;
        continue;
      }
      if (stlWordIs(bytes, start, at, "endsolid", true)) {
        if (inFacet && corners > 0) throw corrupt();
        if (trailingFacets > STL_MAX_TRAILING_KEYWORDS) throw corrupt();
        openFacets = 0;
        inFacet = false;
        corners = 0;
        trailingSolids = 0;
        trailingFacets = 0;
        continue;
      }
    }
    if (at - start >= 5) {
      trailingSolids += stlWordCount(bytes, start, at, "solid");
      trailingFacets += stlWordCount(bytes, start, at, "facet");
    }
  }
  if (openFacets > 0 || corners > 0 || trailingSolids > STL_MAX_TRAILING_KEYWORDS || trailingFacets > STL_MAX_TRAILING_KEYWORDS) throw corrupt();
  if (facets === 0) throw new Error("STL geometry is empty");
  return totalVertices;
}

export function importedShapeFromStl(fileName: string, buffer: ArrayBuffer, options: StlReadOptions = {}): WorkplaneShape {
  if (buffer.byteLength === 0) {
    throw new Error("STL file is empty (0 bytes)");
  }
  // Layerling's binary STL exports have always been Z-up; only its ASCII exports used Y-up.
  let rawPositions = readBinaryStlPositions(buffer, options.yUp === true);
  // Read otherwise than a design reads its kept file: the body then carries its mesh itself.
  let carriesMesh = false;
  if (rawPositions === null) {
    const namesLayerling = stlNamesLayerling(buffer);
    const usesLayerlingYUp = options.yUp === true || (options.saved ? namesLayerling : stlUsesLayerlingYUp(buffer));
    carriesMesh = !options.saved && !usesLayerlingYUp && namesLayerling;
    if (buffer.byteLength < STL_BINARY_HEADER_BYTES) {
      throw new Error("STL geometry is empty");
    }
    const bytes = new Uint8Array(buffer);
    const solid = asciiSolidOffset(bytes);
    const offset = solid?.offset ?? 0;
    // Bytes, not a text: STLLoader turns a text back into a byte list of its length before it decodes it again. Only a
    // file whose keywords are not all lower case is lowered (in one byte copy): a capital in a name ("solid Part1") or
    // an exponent ("1.5E+01") needs nothing, and lowering every such file cost two copies of it more.
    let asciiInput = solid?.uppercase || hasUppercaseStlKeyword(bytes, offset)
      ? lowercasedAsciiBytes(bytes, offset)
      : offset > 0 ? buffer.slice(offset) : buffer;
    if (asciiInput.byteLength < STL_BINARY_HEADER_BYTES) {
      throw new Error("STL geometry is empty");
    }
    // Trimming leading whitespace/BOM can leave a buffer whose bytes 80..83 accidentally match STLLoader's binary size formula.
    if (offset > 0 && STL_BINARY_HEADER_BYTES + new DataView(asciiInput).getUint32(80, true) * STL_BINARY_TRIANGLE_BYTES === asciiInput.byteLength) {
      const padded = new Uint8Array(asciiInput.byteLength + 1);
      padded.set(new Uint8Array(asciiInput));
      padded[asciiInput.byteLength] = 0x0a;
      asciiInput = padded.buffer;
    }
    const validatedVertices = options.saved ? null : validateAsciiStlBytes(new Uint8Array(asciiInput));
    const rawGeometry = stlLoader.parse(asciiInput);
    // Only read: the loader's own geometry, not a copy of it.
    const geometry = rawGeometry.index ? rawGeometry.toNonIndexed() : rawGeometry;
    const position = geometry.getAttribute("position");
    if (validatedVertices !== null && position.count !== validatedVertices) {
      if (geometry !== rawGeometry) geometry.dispose();
      rawGeometry.dispose();
      throw new Error("STL file is truncated or corrupt");
    }
    // The file's numbers are Float32, and turning them Z-up only changes their places and a sign: a Float32 list holds
    // them as they are, in half the room of a plain list and without that list's growing.
    rawPositions = new Float32Array(position.count * 3);

    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      rawPositions[i * 3] = x;
      // zUpToLayerling: x, z, -y.
      rawPositions[i * 3 + 1] = usesLayerlingYUp ? y : z;
      rawPositions[i * 3 + 2] = usesLayerlingYUp ? z : -y;
    }
    if (geometry !== rawGeometry) geometry.dispose();
    rawGeometry.dispose();
  }

  // The file's facet normals are left out: many programs write 0 0 0 or stale ones, and the
  // triangles' own order gives the same direction for a sound file (#988), as Tinkercad and Cura do.
  return importedShapeFromTriangleSoup(fileName, rawPositions, undefined, carriesMesh ? "json" : "stl", { keepPosition: options.keepPosition, color: options.color });
}

type StlMeshSize = { baseWidth: number; baseDepth: number; baseHeight: number };
type StlShapeSize = { width?: number; depth?: number; height?: number };

function sameSize(a: number, b: number) {
  return Math.abs(a - b) <= Math.max(0.01, Math.abs(b) * 0.001);
}

/** Whether a part keeps one scale on all three axes (within 1 %) against the given mesh size. */
function evenScale(shape: StlShapeSize, width: number, depth: number, height: number) {
  const scales = [(shape.width ?? 0) / width, (shape.depth ?? 0) / depth, (shape.height ?? 0) / height];
  if (!scales.every((scale) => Number.isFinite(scale) && scale > 0)) return false;
  return Math.max(...scales) / Math.min(...scales) <= 1.01;
}

/**
 * Whether a saved STL part was read Y-up when it was imported, before every STL was read Z-up (1.151.0, Discussion #1450).
 * A design keeps the STL file and reads it again when it opens, so such a part opened turned by 90° and stretched to its
 * old size (Issue #1518). `zUp` is the file read the new way. It only applies where the old rule read the file Y-up (thin
 * in Y, at most 0.55 of its Z), and then either the saved mesh size is the old reading's, or the design was saved once
 * more after opening wrongly: then the saved size is the new reading's, but the part's own size only fits the old one.
 */
export function stlReadBeforeZUp(zUp: StlMeshSize, saved: StlMeshSize, shape: StlShapeSize) {
  // Read Z-up, the file's Y is our depth and its Z our height; read Y-up, the two change places.
  if (!(zUp.baseDepth <= zUp.baseHeight * 0.55)) return false;
  const savedAsOld = sameSize(saved.baseWidth, zUp.baseWidth) && sameSize(saved.baseDepth, zUp.baseHeight) && sameSize(saved.baseHeight, zUp.baseDepth);
  if (savedAsOld) return true;
  return evenScale(shape, zUp.baseWidth, zUp.baseHeight, zUp.baseDepth) && !evenScale(shape, zUp.baseWidth, zUp.baseDepth, zUp.baseHeight);
}
