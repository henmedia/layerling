/**
 * The paint of a body on the pieces a split or a stretch makes of it (editorBooleans.ts), and on a coarser mesh. The pieces are new meshes, and
 * paint cannot simply be moved onto them: a fill starts at a point that lies on one piece only, a band or a ball would
 * colour the cut face too, and faces read from a file name the faces of the old mesh. So the body goes into the kernel
 * with its paint cut in and its faces sorted by colour, each colour a run of its own. The kernel keeps the runs through
 * every cut and join and folds no edge between two of them, and each piece reads its colours from there.
 */
import type { ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { meshForShape, type MeshData, type Vec3 } from "@/lib/editorMeshCore";
import { exportColorKey } from "@/lib/exportColors";
import { canPaintShape, type PaintStroke, type PaintVec3 } from "@/lib/paint";
import { paintedExportFaceColors, paintedWorldMesh } from "@/lib/paintMesh";
import { PAINT_MAX_FACE_COUNT, PAINT_MAX_STROKES, paintFaceRuns } from "@/lib/slicerPaint";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

type ManifoldSolid = InstanceType<ManifoldToplevel["Manifold"]>;
type KernelMesh = InstanceType<ManifoldToplevel["Mesh"]>;

/** A painted body, and the colour of each run of its solid in the kernel, by the run's id. */
export type PaintedSource = { shape: WorkplaneShape; runs: Map<number, string> };

/** A mesh as a solid whose faces of one colour are one run; the ids of the runs are added to `runs`. The caller frees it. */
function solidInColorRuns(runtime: ManifoldToplevel, mesh: MeshData, colors: readonly string[], runs: Map<number, string>, tolerance: number): ManifoldSolid {
  const facesOf = new Map<string, number[]>();
  colors.forEach((color, face) => {
    const list = facesOf.get(color);
    if (list) list.push(face);
    else facesOf.set(color, [face]);
  });
  const firstId = runtime.Manifold.reserveIDs(facesOf.size);
  const vertProperties = new Float32Array(mesh.vertices.length * 3);
  mesh.vertices.forEach((vertex, index) => vertProperties.set(vertex, index * 3));
  const triVerts = new Uint32Array(mesh.faces.length * 3);
  const runIndex = [0];
  const runOriginalID: number[] = [];
  let at = 0;
  facesOf.forEach((faces, color) => {
    const id = firstId + runOriginalID.length;
    runs.set(id, color);
    runOriginalID.push(id);
    for (const face of faces) {
      triVerts.set(mesh.faces[face], at);
      at += 3;
    }
    runIndex.push(at);
  });
  const kernelMesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts, runIndex: Uint32Array.from(runIndex), runOriginalID: Uint32Array.from(runOriginalID), tolerance });
  try {
    kernelMesh.merge();
    return runtime.Manifold.ofMesh(kernelMesh);
  } finally {
    (kernelMesh as { delete?: () => void }).delete?.();
  }
}

/** Whether a body carries paint its pieces are to keep. */
function carriesPaint(shape: WorkplaneShape) {
  return Boolean(shape.paint?.length) && canPaintShape(shape);
}

/**
 * A painted body's solid with its colours as runs, in place of `solid` (the same body without them), or null for a body
 * without paint and where the kernel does not take the painted mesh as the same body. What is made goes into `created`.
 */
export function paintedSourceSolid(runtime: ManifoldToplevel, shape: WorkplaneShape, solid: ManifoldSolid, created: ManifoldSolid[]): { solid: ManifoldSolid; source: PaintedSource } | null {
  if (!carriesPaint(shape)) return null;
  const painted = paintedWorldMesh(shape);
  if (!painted) return null;
  const runs = new Map<number, string>();
  try {
    const made = solidInColorRuns(runtime, painted.mesh, painted.faceColors, runs, 0.0001);
    created.push(made);
    if (made.status() !== "NoError" || made.numTri() < 1) return null;
    const volume = solid.volume();
    return Math.abs(made.volume() - volume) <= Math.max(0.001, Math.abs(volume) * 1e-5) ? { solid: made, source: { shape, runs } } : null;
  } catch {
    return null;
  }
}

/**
 * The colour of every face of a piece's mesh in the world. A face of a run the body did not have (a cut face, a peg, what
 * a stretch draws out) takes the colour of the body's surface it lies on, looked for where `backOnto` puts its corners,
 * else the body's own. Null for a body without paint.
 */
export function pieceFaceColors(mesh: KernelMesh, shape: WorkplaneShape, source: PaintedSource | null, backOnto?: (corners: [Vec3, Vec3, Vec3]) => [Vec3, Vec3, Vec3]): string[] | null {
  if (!carriesPaint(shape)) return null;
  const count = mesh.triVerts.length / 3;
  const colors = new Array<string | undefined>(count).fill(undefined);
  if (source) {
    for (let run = 0; run < mesh.runOriginalID.length; run += 1) {
      const color = source.runs.get(mesh.runOriginalID[run]);
      if (color !== undefined) colors.fill(color, mesh.runIndex[run] / 3, mesh.runIndex[run + 1] / 3);
    }
  }
  const unknown: number[] = [];
  const vertices: Vec3[] = [];
  colors.forEach((color, face) => {
    if (color !== undefined) return;
    unknown.push(face);
    const corners = [0, 1, 2].map((corner) => {
      const offset = mesh.triVerts[face * 3 + corner] * mesh.numProp;
      return [mesh.vertProperties[offset], mesh.vertProperties[offset + 1], mesh.vertProperties[offset + 2]] as Vec3;
    }) as [Vec3, Vec3, Vec3];
    vertices.push(...(backOnto ? backOnto(corners) : corners));
  });
  const found = unknown.length ? paintedExportFaceColors({ name: shape.name, vertices, faces: unknown.map((_, index) => [index * 3, index * 3 + 1, index * 3 + 2]) }, shape) : null;
  unknown.forEach((face, index) => { colors[face] = found?.[index]; });
  return colors.map((color) => color ?? shape.color);
}

/** The same solid with these colours as its runs, for a step that would fold faces of different colours into one. */
export function recoloredSolid(runtime: ManifoldToplevel, mesh: KernelMesh, shape: WorkplaneShape, colors: readonly string[], created: ManifoldSolid[]): { solid: ManifoldSolid; source: PaintedSource } | null {
  const vertices: Vec3[] = [];
  for (let offset = 0; offset + 2 < mesh.vertProperties.length; offset += mesh.numProp) vertices.push([mesh.vertProperties[offset], mesh.vertProperties[offset + 1], mesh.vertProperties[offset + 2]]);
  const faces: [number, number, number][] = [];
  for (let offset = 0; offset + 2 < mesh.triVerts.length; offset += 3) faces.push([mesh.triVerts[offset], mesh.triVerts[offset + 1], mesh.triVerts[offset + 2]]);
  const runs = new Map<number, string>();
  try {
    const solid = solidInColorRuns(runtime, { name: shape.name, vertices, faces }, colors, runs, 0);
    created.push(solid);
    return solid.status() === "NoError" && solid.numTri() > 0 ? { solid, source: { shape, runs } } : null;
  } catch {
    return null;
  }
}

/** A piece (its mesh as `colors` names its faces) with the colours that are not its own as paint, one stroke per colour. */
export function withFaceColors(piece: WorkplaneShape, colors: readonly string[] | null): WorkplaneShape {
  if (!colors || colors.length !== piece.importedMesh?.triangleCount || colors.length > PAINT_MAX_FACE_COUNT) return piece;
  const own = exportColorKey(piece.color);
  const facesOf = new Map<string, number[]>();
  colors.forEach((entry, face) => {
    if (exportColorKey(entry) === own) return;
    const color = entry.toLowerCase();
    const faces = facesOf.get(color);
    if (faces) faces.push(face);
    else if (facesOf.size < PAINT_MAX_STROKES) facesOf.set(color, [face]);
  });
  if (!facesOf.size) return piece;
  // As withSlicerPaint and normalizePaintStroke keep them.
  const size = [shapeWidth(piece), piece.height, shapeDepth(piece)].map((entry) => Number(Math.max(1e-4, entry).toFixed(4))) as PaintVec3;
  const paint = [...facesOf].map(([color, faces]): PaintStroke => ({ mode: "faces", color, size: [...size], faces: paintFaceRuns(faces), faceCount: colors.length }));
  return { ...piece, paint };
}

/** How much of the painted area (part of it) may change its colour before the paint of a file no longer fits the new mesh. */
const PAINT_AREA_CHANGE = 0.1;

/**
 * A body given a mesh of other, coarser faces lying where the old one lay (Simplify), with the paint it can keep. Strokes
 * made in layerling lie anywhere and stay as they are. Faces read from a file name the faces of the old mesh: each new
 * face takes the colour of the old one nearest to its middle, as long as each colour keeps about the area it had; a
 * patch on a flat side that is two triangles now would run over the whole side, so the paint is left out then.
 */
export function withPaintOnCoarserMesh(before: WorkplaneShape, after: WorkplaneShape): WorkplaneShape {
  if (!before.paint?.length) return after;
  // Paint a group showing its parts' colours did not show would come to light once its parts are gone.
  if (!canPaintShape(before)) return { ...after, paint: undefined };
  const fromFile = before.paint.filter((stroke) => stroke.mode === "faces");
  if (!fromFile.length) return after;
  const rest = before.paint.filter((stroke) => stroke.mode !== "faces");
  const left: WorkplaneShape = { ...after, paint: rest.length ? rest : undefined };
  const painted = paintedWorldMesh({ ...before, paint: fromFile });
  if (!painted) return left;
  const mesh = meshForShape(left);
  const colors = nearestFaceColors(mesh, painted.mesh, painted.faceColors);
  const [was, now] = [colorAreas(painted.mesh, painted.faceColors), colorAreas(mesh, colors)];
  const own = exportColorKey(before.color);
  let paintedArea = 0;
  let changed = 0;
  new Set([...was.keys(), ...now.keys()]).forEach((color) => {
    if (color === own) return;
    paintedArea += was.get(color) ?? 0;
    changed += Math.abs((now.get(color) ?? 0) - (was.get(color) ?? 0));
  });
  if (changed > paintedArea * PAINT_AREA_CHANGE) return left;
  const colored = withFaceColors({ ...left, paint: undefined }, colors);
  return colored.paint ? { ...left, paint: [...colored.paint, ...rest] } : left;
}

function colorAreas(mesh: MeshData, colors: readonly string[]): Map<string, number> {
  const areas = new Map<string, number>();
  const triangle = new THREE.Triangle();
  mesh.faces.forEach(([a, b, c], face) => {
    triangle.set(new THREE.Vector3(...mesh.vertices[a]), new THREE.Vector3(...mesh.vertices[b]), new THREE.Vector3(...mesh.vertices[c]));
    const key = exportColorKey(colors[face]) ?? colors[face];
    areas.set(key, (areas.get(key) ?? 0) + triangle.getArea());
  });
  return areas;
}

/** For every face of `mesh` the colour of the face of `painted` nearest to its middle. */
function nearestFaceColors(mesh: MeshData, painted: MeshData, colors: readonly string[]): string[] {
  const positions = new Float32Array(painted.vertices.length * 3);
  painted.vertices.forEach((vertex, index) => positions.set(vertex, index * 3));
  const index = new Uint32Array(painted.faces.length * 3);
  painted.faces.forEach((face, at) => index.set(face, at * 3));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  try {
    // Indirect, so a hit's face is the painted mesh's own.
    const bvh = new MeshBVH(geometry, { indirect: true });
    const middle = new THREE.Vector3();
    return mesh.faces.map((face) => {
      middle.set(0, 0, 0);
      for (const corner of face) middle.add(new THREE.Vector3(...mesh.vertices[corner]));
      return colors[bvh.closestPointToPoint(middle.divideScalar(3))?.faceIndex ?? -1] ?? colors[0];
    });
  } finally {
    geometry.dispose();
  }
}
