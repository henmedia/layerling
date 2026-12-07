import * as THREE from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { reportedMeshExtent } from "@/lib/importedMeshBase";
import { createLocalId } from "@/lib/localIds";
import type { WorkplaneShape } from "@/types/layerling";

const stlLoader = new STLLoader();
const SUPPORTED_IMPORT_EXTENSIONS = new Set(["stl", "svg"]);

function fileExtension(fileName: string) {
  return fileName.split(".").pop()?.toLowerCase() ?? "";
}

function stlHeader(buffer: ArrayBuffer) {
  return new TextDecoder("ascii").decode(new Uint8Array(buffer, 0, Math.min(80, buffer.byteLength))).toLowerCase();
}

/**
 * Whether an STL is already in layerling's own Y-up frame: only our own ASCII exports, known by their header. Every
 * other STL is Z-up, as every slicer reads it, and keeps the orientation it was made in. A guess from the proportions
 * (thin in Y means Y-up) laid upright flat parts down: a knife standing on its back, 306 × 30 × 70 mm, came in lying
 * flat (Discussion #1450).
 */
function stlUsesLayerlingYUp(buffer: ArrayBuffer) {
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
 */
export type StlReadOptions = { yUp?: boolean; keepPosition?: boolean; color?: string };

export function importedShapeFromStl(fileName: string, buffer: ArrayBuffer, options: StlReadOptions = {}): WorkplaneShape {
  const rawGeometry = stlLoader.parse(buffer);
  // Only read: the loader's own geometry, not a copy of it.
  const geometry = rawGeometry.index ? rawGeometry.toNonIndexed() : rawGeometry;
  const position = geometry.getAttribute("position");
  // The file's numbers are Float32, and turning them Z-up only changes their places and a sign: a Float32 list holds
  // them as they are, in half the room of a plain list and without that list's growing.
  const rawPositions = new Float32Array(position.count * 3);
  const usesLayerlingYUp = options.yUp === true || stlUsesLayerlingYUp(buffer);

  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    rawPositions[i * 3] = x;
    // zUpToLayerling: x, z, -y.
    rawPositions[i * 3 + 1] = usesLayerlingYUp ? y : z;
    rawPositions[i * 3 + 2] = usesLayerlingYUp ? z : -y;
  }
  if (geometry !== rawGeometry) geometry.dispose();
  rawGeometry.dispose();

  // The file's facet normals are left out: many programs write 0 0 0 or stale ones, and the
  // triangles' own order gives the same direction for a sound file (#988), as Tinkercad and Cura do.
  return importedShapeFromTriangleSoup(fileName, rawPositions, undefined, "stl", { keepPosition: options.keepPosition, color: options.color });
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
