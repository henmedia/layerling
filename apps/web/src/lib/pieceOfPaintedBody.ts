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
import { paintedExportFaceColors, paintedWorldMesh, withRebasedPaint } from "@/lib/paintMesh";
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

/** How much of a patch (part of its area) may be lost or run over its edge before it no longer fits the new mesh. */
const PATCH_CHANGE = 0.1;
/** Points looked at on a patch, about, and at most in all on faces larger than that needs one for. */
const PATCH_SAMPLES = 40;
const MAX_SAMPLES = 200_000;
/** New faces a simplified mesh may be divided into along its paint, or half as many again as it has. */
const MAX_EXTRA_FACES = 2000;
/** How often a simplified mesh is divided along its paint, one of more faces than that only once. */
const MAX_GOES = 5;
const MAX_FACES_FOR_MORE_GOES = 50_000;

/**
 * A body given a mesh of other, coarser faces lying where the old one lay (Simplify), with the paint it can keep. Strokes
 * made in layerling lie anywhere and stay as they are. Faces read from a file name the faces of the old mesh: each new
 * face takes the colour of the old one nearest to its middle. That is checked patch by patch: one that lies within a flat
 * side has no edges there any more, and would come out in slivers or run over the side. Then the new faces are divided
 * along the paint (withRebasedPaint), as long as that adds few enough of them. What still does not fit takes the colour
 * round it, the others stay (coarserFaceColors).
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
  let bare: WorkplaneShape = { ...left, paint: undefined };
  let found = coarserFaceColors(meshForShape(bare), painted.mesh, painted.faceColors);
  if (found.lost && bare.importedMesh) {
    const count = bare.importedMesh.triangleCount;
    const most = Math.min((before.importedMesh?.triangleCount ?? 0) - 1, count + Math.max(MAX_EXTRA_FACES, count / 2));
    // On a round wall some faces stay whole at first, as the mesh would not close beside them: another go divides those.
    let divided = bare;
    for (let go = 0; found.lost && go < (count > MAX_FACES_FOR_MORE_GOES ? 1 : MAX_GOES); go += 1) {
      const next: WorkplaneShape = { ...withRebasedPaint({ ...before, paint: fromFile }, divided), paint: undefined };
      if (!next.importedMesh || next.importedMesh === divided.importedMesh || next.importedMesh.triangleCount > most) break;
      divided = next;
      const again = coarserFaceColors(meshForShape(divided), painted.mesh, painted.faceColors);
      if (again.lost < found.lost) [bare, found] = [divided, again];
    }
  }
  const colored = withFaceColors(bare, found.colors);
  return colored.paint ? { ...colored, paint: [...colored.paint, ...rest] } : left;
}

/** The faces of a mesh in patches of one colour each, their areas, and per patch the length it borders on each other one. */
function colorPatches(mesh: MeshData, colors: readonly string[]) {
  // Corners at one place count as one: a mesh read from a file has its faces apart.
  const places = new Map<string, number>();
  const corner = mesh.vertices.map((vertex) => {
    const key = `${Math.round(vertex[0] * 1e4)},${Math.round(vertex[1] * 1e4)},${Math.round(vertex[2] * 1e4)}`;
    const known = places.get(key);
    if (known !== undefined) return known;
    places.set(key, places.size);
    return places.size - 1;
  });
  const parent = Int32Array.from(mesh.faces, (_, face) => face);
  const root = (face: number) => {
    while (parent[face] !== face) {
      parent[face] = parent[parent[face]];
      face = parent[face];
    }
    return face;
  };
  const faceAt = new Map<number, number>();
  const borders: [number, number, number][] = [];
  mesh.faces.forEach((face, index) => {
    for (let side = 0; side < 3; side += 1) {
      const [a, b] = [corner[face[side]], corner[face[(side + 1) % 3]]];
      const edge = Math.min(a, b) * places.size + Math.max(a, b);
      const other = faceAt.get(edge);
      if (other === undefined) faceAt.set(edge, index);
      else if (colors[other] === colors[index]) parent[root(index)] = root(other);
      else borders.push([other, index, new THREE.Vector3(...mesh.vertices[face[side]]).distanceTo(new THREE.Vector3(...mesh.vertices[face[(side + 1) % 3]]))]);
    }
  });
  const numbers = new Map<number, number>();
  const patchOf = Int32Array.from(mesh.faces, (_, face) => {
    const at = root(face);
    if (!numbers.has(at)) numbers.set(at, numbers.size);
    return numbers.get(at)!;
  });
  const areas = new Float64Array(numbers.size);
  const colorOf = new Array<string>(numbers.size);
  mesh.faces.forEach((face, index) => {
    areas[patchOf[index]] += faceArea(mesh, face);
    colorOf[patchOf[index]] = colors[index];
  });
  const neighbours = Array.from(areas, () => new Map<number, number>());
  borders.forEach(([one, other, length]) => {
    const [p, q] = [patchOf[one], patchOf[other]];
    if (p === q) return;
    neighbours[p].set(q, (neighbours[p].get(q) ?? 0) + length);
    neighbours[q].set(p, (neighbours[q].get(p) ?? 0) + length);
  });
  return { patchOf, areas, colorOf, neighbours };
}

function faceArea(mesh: MeshData, [a, b, c]: readonly [number, number, number] | readonly number[]) {
  return new THREE.Triangle(new THREE.Vector3(...mesh.vertices[a]), new THREE.Vector3(...mesh.vertices[b]), new THREE.Vector3(...mesh.vertices[c])).getArea();
}

/**
 * The colour of every face of `mesh`, taken from the painted mesh it was made from, without the patches it has no edges
 * for; `lost` is how many those are.
 */
function coarserFaceColors(mesh: MeshData, painted: MeshData, faceColors: readonly string[]): { colors: string[]; lost: number } {
  const { patchOf, areas, colorOf, neighbours } = colorPatches(painted, faceColors.map((color) => exportColorKey(color) ?? color));
  if (areas.length < 2) return { colors: mesh.faces.map(() => faceColors[0]), lost: 0 };
  const faceAreas = mesh.faces.map((face) => faceArea(mesh, face));
  // Which patch lies under the middle of each new face, and under points spread over the larger ones.
  const step = Math.max(Math.min(...areas) / PATCH_SAMPLES, (faceAreas.reduce((sum, area) => sum + area, 0) * 2) / MAX_SAMPLES);
  const patches = new Int32Array(mesh.faces.length);
  // Only for a face larger than that: how much of it lies on each patch.
  const spread = new Map<number, Map<number, number>>();
  onSurface(painted, (nearest) => {
    const [a, b, c, point] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const patchAt = (u: number, v: number) => patchOf[nearest(point.copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v)) ?? 0];
    mesh.faces.forEach((face, index) => {
      a.fromArray(mesh.vertices[face[0]]);
      b.fromArray(mesh.vertices[face[1]]);
      c.fromArray(mesh.vertices[face[2]]);
      patches[index] = patchAt(1 / 3, 1 / 3);
      const n = Math.ceil(Math.sqrt(faceAreas[index] / step));
      if (n <= 1) return;
      const under = new Map<number, number>();
      for (let i = 0; i < n; i += 1) for (let j = 0; j < n - i; j += 1) for (const third of i + j < n - 1 ? [1 / 3, 2 / 3] : [1 / 3]) {
        const found = patchAt((i + third) / n, (j + third) / n);
        under.set(found, (under.get(found) ?? 0) + faceAreas[index] / (n * n));
      }
      spread.set(index, under);
    });
  });
  // The patch each one goes with: itself, or the one round it that took it over.
  const taken = Int32Array.from(areas, (_, patch) => patch);
  const into = (patch: number) => {
    while (taken[patch] !== patch) {
      taken[patch] = taken[taken[patch]];
      patch = taken[patch];
    }
    return patch;
  };
  let lost = 0;
  for (;;) {
    const [kept, over] = [new Float64Array(areas.length), new Float64Array(areas.length)];
    const count = (shown: number, at: number, area: number) => {
      if (colorOf[at] === colorOf[shown]) kept[at] += area;
      else over[shown] += area;
    };
    patches.forEach((patch, face) => {
      const under = spread.get(face);
      if (under) under.forEach((area, lying) => count(into(patch), into(lying), area));
      else count(into(patch), into(patch), faceAreas[face]);
    });
    const fits = (patch: number) => Math.max(0, areas[patch] - kept[patch]) + over[patch] <= areas[patch] * PATCH_CHANGE;
    const misfits = new Set<number>();
    areas.forEach((_, patch) => { if (into(patch) === patch && neighbours[patch].size && !fits(patch)) misfits.add(patch); });
    // The smaller of two that touch goes first: the larger one may fit once it is gone.
    const smaller = (one: number, other: number) => areas[one] < areas[other] || (areas[one] === areas[other] && one < other);
    const going = [...misfits].filter((patch) => [...neighbours[patch].keys()].every((other) => !misfits.has(other) || smaller(patch, other)));
    if (!going.length) break;
    lost += going.length;
    for (const patch of going) {
      const host = [...neighbours[patch]].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0];
      taken[patch] = host;
      areas[host] += areas[patch];
      neighbours[patch].forEach((length, other) => {
        neighbours[other].delete(patch);
        if (other === host) return;
        neighbours[host].set(other, (neighbours[host].get(other) ?? 0) + length);
        neighbours[other].set(host, (neighbours[other].get(host) ?? 0) + length);
      });
      neighbours[patch].clear();
    }
  }
  return { colors: Array.from(patches, (patch) => colorOf[into(patch)]), lost };
}

/** Runs `use` with a way to find the face of a mesh nearest to a point. */
function onSurface(mesh: MeshData, use: (nearest: (point: THREE.Vector3) => number | undefined) => void) {
  const positions = new Float32Array(mesh.vertices.length * 3);
  mesh.vertices.forEach((vertex, index) => positions.set(vertex, index * 3));
  const index = new Uint32Array(mesh.faces.length * 3);
  mesh.faces.forEach((face, at) => index.set(face, at * 3));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  try {
    // Indirect, so a hit's face is the mesh's own.
    const bvh = new MeshBVH(geometry, { indirect: true });
    use((point) => bvh.closestPointToPoint(point)?.faceIndex);
  } finally {
    geometry.dispose();
  }
}
