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
import { normalizeHexColor } from "@/lib/coloredImport";
import { meshForShape, twistedFaceSources, type MeshData, type Vec3 } from "@/lib/editorMeshCore";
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

/**
 * A mesh as a solid whose faces of one colour are one run; the ids of the runs are added to `runs`. The caller frees it.
 * Without `merge` the points say by their number which faces hang together.
 */
export function solidInColorRuns(runtime: ManifoldToplevel, mesh: MeshData, colors: readonly string[], runs: Map<number, string>, tolerance: number, merge = true): ManifoldSolid {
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
    if (merge) kernelMesh.merge();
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

/** The colour of every face of a kernel mesh by the runs it came with, undefined for a face of any other run. */
export function runColors(mesh: KernelMesh, runs: ReadonlyMap<number, string>): (string | undefined)[] {
  const colors = new Array<string | undefined>(mesh.triVerts.length / 3).fill(undefined);
  for (let run = 0; run < mesh.runOriginalID.length; run += 1) {
    const color = runs.get(mesh.runOriginalID[run]);
    if (color !== undefined) colors.fill(color, mesh.runIndex[run] / 3, mesh.runIndex[run + 1] / 3);
  }
  return colors;
}

export function meshOfKernel(mesh: KernelMesh): MeshData {
  const vertices: Vec3[] = [];
  for (let offset = 0; offset + 2 < mesh.vertProperties.length; offset += mesh.numProp) vertices.push([mesh.vertProperties[offset], mesh.vertProperties[offset + 1], mesh.vertProperties[offset + 2]]);
  const faces: [number, number, number][] = [];
  for (let offset = 0; offset + 2 < mesh.triVerts.length; offset += 3) faces.push([mesh.triVerts[offset], mesh.triVerts[offset + 1], mesh.triVerts[offset + 2]]);
  return { name: "", vertices, faces };
}

/**
 * The colour of every face of a piece's mesh in the world. A face of a run the body did not have (a cut face, a peg, what
 * a stretch draws out) takes the colour of the body's surface it lies on, looked for where `backOnto` puts its corners,
 * else the body's own. Null for a body without paint.
 */
export function pieceFaceColors(mesh: KernelMesh, shape: WorkplaneShape, source: PaintedSource | null, backOnto?: (corners: [Vec3, Vec3, Vec3]) => [Vec3, Vec3, Vec3]): string[] | null {
  if (!carriesPaint(shape)) return null;
  const colors = runColors(mesh, source?.runs ?? new Map());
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
  const runs = new Map<number, string>();
  try {
    const solid = solidInColorRuns(runtime, meshOfKernel(mesh), colors, runs, 0);
    created.push(solid);
    return solid.status() === "NoError" && solid.numTri() > 0 ? { solid, source: { shape, runs } } : null;
  } catch {
    return null;
  }
}

/**
 * A piece (its mesh as `colors` names its faces) with the colours that are not its own as paint, one stroke per colour.
 * On a twisted body, strokes are stored by mesh triangles whenever every band of each triangle shares one colour so the
 * paint survives changing the twist; otherwise by the bands. Every stroke colour is normalized to lowercase "#rrggbb".
 */
export function withFaceColors(piece: WorkplaneShape, colors: readonly string[] | null): WorkplaneShape {
  if (!colors || !piece.importedMesh) return piece;
  const hexCache = new Map<string, string>();
  const hexOf = (value: string) => {
    const known = hexCache.get(value);
    if (known !== undefined) return known;
    const hex = normalizeHexColor(value) ?? `#${new THREE.Color(value.trim()).getHexString()}`;
    hexCache.set(value, hex);
    return hex;
  };
  const triangleCount = piece.importedMesh.triangleCount;
  const bands = twistedFaceSources(piece);
  let resolved: ReadonlyArray<string | undefined>;
  if (bands && colors.length === bands.length) {
    const ofMesh = new Array<string | undefined>(triangleCount);
    let uniform = true;
    for (let face = 0; face < bands.length; face += 1) {
      const src = bands[face];
      const hex = hexOf(colors[face]);
      if (ofMesh[src] === undefined) ofMesh[src] = hex;
      else if (ofMesh[src] !== hex) {
        uniform = false;
        break;
      }
    }
    resolved = uniform ? ofMesh : colors.map(hexOf);
  } else if (colors.length === triangleCount) {
    resolved = colors.map(hexOf);
  } else {
    return piece;
  }
  if (resolved.length > PAINT_MAX_FACE_COUNT) return piece;
  const own = piece.color ? hexOf(piece.color) : null;
  const facesOf = new Map<string, number[]>();
  resolved.forEach((color, face) => {
    if (!color || color === own) return;
    const faces = facesOf.get(color);
    if (faces) faces.push(face);
    else if (facesOf.size < PAINT_MAX_STROKES) facesOf.set(color, [face]);
  });
  if (!facesOf.size) return piece;
  // As withSlicerPaint and normalizePaintStroke keep them.
  const size = [shapeWidth(piece), piece.height, shapeDepth(piece)].map((entry) => Number(Math.max(1e-4, entry).toFixed(4))) as PaintVec3;
  const paint = [...facesOf].map(([color, faces]): PaintStroke => ({ mode: "faces", color, size: [...size], faces: paintFaceRuns(faces), faceCount: resolved.length }));
  return { ...piece, paint };
}

/** How much of a patch (part of its area) may be lost, added or run over its edge before it no longer fits the new mesh. */
const PATCH_CHANGE = 0.1;
/** Points looked at on a patch, about, and at most in all beside the four that every face has. */
const PATCH_SAMPLES = 40;
const MAX_SAMPLES = 200_000;
/** How far from a new face, as part of the body's size, the old one it stands for may lie: farther away is another side. */
const COARSE_REACH = 1 / 20;
/** New faces a simplified mesh may be divided into along its paint, or half as many again as it has. */
const MAX_EXTRA_FACES = 2000;
/** How often a simplified mesh is divided along its paint, one of more faces than that only once. */
const MAX_GOES = 5;
const MAX_FACES_FOR_MORE_GOES = 50_000;

/**
 * A body given a mesh of other, coarser faces lying where the old one lay (Simplify), with the paint it can keep. Strokes
 * made in layerling lie anywhere and stay as they are. Faces read from a file name the faces of the old mesh: each new
 * face takes the colour of the patch most of it lies on. That is checked patch by patch: one that lies within a flat side
 * has no edges there any more, and would come out in slivers or run over the side. Then the new faces are divided along
 * the paint (withRebasedPaint), as long as that adds few enough of them. A patch that still does not fit is left out, the
 * others stay (coarserFaceColors).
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
  let found = coarserFaceColors(meshForShape(bare), painted.mesh, painted.faceColors, before.color);
  if (found.lost && bare.importedMesh) {
    const count = bare.importedMesh.triangleCount;
    const most = Math.min((before.importedMesh?.triangleCount ?? 0) - 1, count + Math.max(MAX_EXTRA_FACES, count / 2));
    // On a round wall some faces stay whole at first, as the mesh would not close beside them: another go divides those.
    let divided = bare;
    for (let go = 0; found.lost && go < (count > MAX_FACES_FOR_MORE_GOES ? 1 : MAX_GOES); go += 1) {
      const next: WorkplaneShape = { ...withRebasedPaint({ ...before, paint: fromFile }, divided), paint: undefined };
      if (!next.importedMesh || next.importedMesh === divided.importedMesh || next.importedMesh.triangleCount > most) break;
      divided = next;
      const again = coarserFaceColors(meshForShape(divided), painted.mesh, painted.faceColors, before.color);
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
 * The colour of every face of `mesh`, taken from the painted mesh it was made from, without the patches that do not fit
 * it; `lost` is how many those are. In doubt a patch goes, so that paint never spreads: each one shown covers what it
 * covered, within PATCH_CHANGE of its area. One that does not gives way to the body's own colour (`ownColor`) beside it,
 * or to the paint round it. A place in the body's own colour gives way only to paint that still fits with it.
 */
function coarserFaceColors(mesh: MeshData, painted: MeshData, faceColors: readonly string[], ownColor: string): { colors: string[]; lost: number } {
  const keyOf = (color: string) => exportColorKey(color) ?? color;
  const { patchOf, areas, colorOf, neighbours } = colorPatches(painted, faceColors.map(keyOf));
  if (areas.length < 2) return { colors: mesh.faces.map(() => faceColors[0]), lost: 0 };
  const own = keyOf(ownColor);
  // One more, without a place on the body: the own colour for paint that has none beside it.
  const bare = areas.length;
  colorOf.push(own);
  const spread = patchesUnder(mesh, painted, patchOf, areas.reduce((least, area) => Math.min(least, area)));
  const shown = Int32Array.from(spread, (under) => [...under].reduce((most, entry) => (entry[1] > most[1] ? entry : most))[0]);
  // The patch each one goes with: itself, or the one that took it over.
  const taken = Int32Array.from({ length: bare + 1 }, (_, patch) => patch);
  const into = (patch: number) => {
    while (taken[patch] !== patch) {
      taken[patch] = taken[taken[patch]];
      patch = taken[patch];
    }
    return patch;
  };
  const longest = (borders: [number, number][]) => borders.reduce<[number, number] | null>((best, entry) => (best && best[1] >= entry[1] ? best : entry), null)?.[0];
  const patches = Array.from(areas, (_, patch) => patch);
  // The area of each with those it took over. Only the own colour may cover that much: other paint that took a patch over
  // still has to fit the area it had, or two colours that touch would spread over one another.
  const whole = Float64Array.from(areas);
  let lost = 0;
  for (;;) {
    const [kept, over] = [new Float64Array(bare + 1), new Float64Array(bare + 1)];
    spread.forEach((under, face) => {
      const as = into(shown[face]);
      under.forEach((area, patch) => {
        const at = into(patch);
        if (colorOf[at] === colorOf[as]) kept[at] += area;
        else over[as] += area;
      });
    });
    // More than its area is as wrong as less: a wall close behind it, or a shell beside it, was taken for the patch. One
    // that covers a shell all round only shrinks with it.
    const wrong = (patch: number) => (neighbours[patch].size ? Math.abs(areas[patch] - kept[patch]) : Math.max(0, kept[patch] - areas[patch])) + over[patch];
    const misfits = new Set(patches.filter((patch) => into(patch) === patch && wrong(patch) > areas[patch] * PATCH_CHANGE));
    const paint = [...misfits].filter((patch) => colorOf[patch] !== own);
    if (!paint.length) {
      misfits.forEach((patch) => {
        lost += 1;
        const host = longest([...neighbours[patch]].filter(([other]) => wrong(other) + areas[patch] <= areas[other] * PATCH_CHANGE));
        if (host === undefined) return;
        // Counted as run over, so that many small places do not add up to more than the paint may grow by.
        over[host] += areas[patch];
        taken[patch] = host;
      });
      break;
    }
    // The smaller of two that touch goes first: the larger one may fit once it is gone.
    const smaller = (one: number, other: number) => areas[one] < areas[other] || (areas[one] === areas[other] && one < other);
    const going = paint.filter((patch) => [...neighbours[patch].keys()].every((other) => colorOf[other] === own || !misfits.has(other) || smaller(patch, other)));
    lost += going.length;
    for (const patch of going) {
      const beside = [...neighbours[patch]];
      const host = longest(beside.filter(([other]) => colorOf[other] === own)) ?? longest(beside) ?? bare;
      taken[patch] = host;
      if (host === bare) continue;
      whole[host] += whole[patch];
      if (colorOf[host] === own) areas[host] = whole[host];
      neighbours[patch].forEach((length, other) => {
        neighbours[other].delete(patch);
        if (other === host) return;
        neighbours[host].set(other, (neighbours[host].get(other) ?? 0) + length);
        neighbours[other].set(host, (neighbours[other].get(host) ?? 0) + length);
      });
      neighbours[patch].clear();
    }
  }
  return { colors: Array.from(shown, (patch) => colorOf[into(patch)]), lost };
}

/**
 * How much of each face of `mesh` lies on which patch of the painted mesh it was made from. Every face is looked at in
 * four places at least, and in more the larger and the longer it is; `smallest` is the area of the smallest patch.
 */
function patchesUnder(mesh: MeshData, painted: MeshData, patchOf: Int32Array, smallest: number): Map<number, number>[] {
  const faceAreas = mesh.faces.map((face) => faceArea(mesh, face));
  const step = Math.max(smallest / PATCH_SAMPLES, (faceAreas.reduce((sum, area) => sum + area, 0) * 2) / MAX_SAMPLES);
  const side = (from: number, to: number) => {
    const [p, q] = [mesh.vertices[from], mesh.vertices[to]];
    return Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  };
  const lengths = mesh.faces.reduce((sum, [a, b, c]) => sum + Math.max(side(a, b), side(b, c), side(c, a)), 0);
  const reach = Math.max(Math.sqrt(8 * step), lengths / MAX_SAMPLES);
  const nearest = nearestFace(painted);
  try {
    const [a, b, c, normal, point] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    return mesh.faces.map((face, index) => {
      [a, b, c].forEach((corner, at) => corner.fromArray(mesh.vertices[face[at]]));
      THREE.Triangle.getNormal(a, b, c, normal);
      const under = new Map<number, number>();
      // Halved across its longest side, so a long narrow face is looked at all along it.
      const look = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, area: number, halved: number) => {
        const ab = (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2;
        const bc = (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2;
        const ca = (ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2;
        const most = Math.max(ab, bc, ca);
        if (halved >= 2 && area <= step && most <= reach * reach) {
          const patch = patchOf[nearest.at(point.set((ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3), normal)];
          under.set(patch, (under.get(patch) ?? 0) + area);
          return;
        }
        if (most === ab) {
          const [mx, my, mz] = [(ax + bx) / 2, (ay + by) / 2, (az + bz) / 2];
          look(ax, ay, az, mx, my, mz, cx, cy, cz, area / 2, halved + 1);
          look(mx, my, mz, bx, by, bz, cx, cy, cz, area / 2, halved + 1);
        } else if (most === bc) {
          const [mx, my, mz] = [(bx + cx) / 2, (by + cy) / 2, (bz + cz) / 2];
          look(ax, ay, az, bx, by, bz, mx, my, mz, area / 2, halved + 1);
          look(ax, ay, az, mx, my, mz, cx, cy, cz, area / 2, halved + 1);
        } else {
          const [mx, my, mz] = [(ax + cx) / 2, (ay + cy) / 2, (az + cz) / 2];
          look(ax, ay, az, bx, by, bz, mx, my, mz, area / 2, halved + 1);
          look(mx, my, mz, bx, by, bz, cx, cy, cz, area / 2, halved + 1);
        }
      };
      look(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, faceAreas[index], 0);
      return under;
    });
  } finally {
    nearest.dispose();
  }
}

/**
 * Finds the face of a mesh nearest to a point of those turned the way of `normal`, so that a thin wall does not take the
 * colour of its other side. The nearest one at all where none such is near: a mesh with single faces the wrong way round.
 */
function nearestFace(mesh: MeshData) {
  const positions = new Float32Array(mesh.vertices.length * 3);
  mesh.vertices.forEach((vertex, index) => positions.set(vertex, index * 3));
  const index = new Uint32Array(mesh.faces.length * 3);
  mesh.faces.forEach((face, at) => index.set(face, at * 3));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingBox();
  const reach = geometry.boundingBox!.getSize(new THREE.Vector3()).length() * COARSE_REACH;
  // Indirect, so a hit's face is the mesh's own.
  const bvh = new MeshBVH(geometry, { indirect: true });
  const normals = new Float32Array(mesh.faces.length * 3);
  const [a, b, c, faceNormal, on] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  mesh.faces.forEach((face, at) => {
    [a, b, c].forEach((corner, place) => corner.fromArray(mesh.vertices[face[place]]));
    THREE.Triangle.getNormal(a, b, c, faceNormal).toArray(normals, at * 3);
  });
  const sameWay = (face: number, normal: THREE.Vector3) => normals[face * 3] * normal.x + normals[face * 3 + 1] * normal.y + normals[face * 3 + 2] * normal.z > 0.1;
  const hit = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
  return {
    at(point: THREE.Vector3, normal: THREE.Vector3): number {
      const any = bvh.closestPointToPoint(point, hit)?.faceIndex ?? 0;
      // A face without area has no side.
      if (sameWay(any, normal) || !normal.lengthSq()) return any;
      let [found, distance] = [any, reach];
      bvh.shapecast({
        boundsTraverseOrder: (box) => box.distanceToPoint(point),
        intersectsBounds: (_box, _leaf, score) => score! < distance,
        intersectsTriangle: (triangle, face) => {
          if (!sameWay(face, normal)) return false;
          const away = triangle.closestPointToPoint(point, on).distanceTo(point);
          if (away < distance) [found, distance] = [face, away];
          return false;
        },
      });
      return found;
    },
    dispose: () => geometry.dispose(),
  };
}
