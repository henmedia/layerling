import { EdgeTable } from "@/lib/edgeTable";
import type { MeshData } from "@/lib/editorMeshCore";
import { weldScaled } from "@/lib/gridWeld";

/**
 * Tiny loose pieces that a cut or the colour separation of an export leaves behind (#352): a closed shell of a
 * handful of triangles, a tetrahedron the size of a grain of sand, lying in or on the surface of a layer. They are
 * invisible in the editor, but a slicer shows them as spikes, and they can even lift a flat design off the plate.
 */
export const SPLINTER_MAX_TRIANGLES = 24;
/** Up to this many triangles a closed piece can still be a splinter, if it is tiny. */
export const SPLINTER_MAX_TRIANGLES_TINY = 1000;
/** A closed loose piece smaller than this, in cubic millimetres, is no part anyone drew. */
export const SPLINTER_MAX_VOLUME = 0.5;
/** A piece with an edge of its box longer than this, in millimetres, is never a splinter. */
export const SPLINTER_MAX_SIZE = 6;
/**
 * A piece that holds less than this, in cubic millimetres, holds nothing: a flat sheet of two faces on each other, a
 * leftover of a cut. It goes whatever its size and number of triangles.
 */
export const SPLINTER_NO_VOLUME = 0.01;
/** A thin shard of a few triangles: its volume is this share of the box round it, or less. */
export const SPLINTER_THIN_SHARE = 0.05;

/**
 * What is left of a piece someone drew is still that piece while it holds at least this share of what the piece held:
 * a tooth half sunk into a head is a tooth, the sliver left of a letter another layer took is not.
 */
export const SPLINTER_DRAWN_SHARE = 0.05;

/**
 * A mesh a body was made from. `workedOut` marks one layerling worked out itself - a group as the editor keeps it, the
 * result of a cut: of its loose pieces only those of more than a handful of triangles are parts someone drew, as a
 * cut made earlier in the design has left its own splinters in it (#352).
 */
export type DrawnMesh = MeshData & { workedOut?: boolean };

/**
 * A part of a drawn body that cuts laid bare (Issue #2375) is a slab: its top is the body's own skin, and it reaches
 * from there straight down through all the body the cuts left, so it holds its top's area times its height. It may
 * hold this share more or less and still be such a slab; a grain with a face on the skin holds a third of it or less,
 * a cut cone under a cap of skin more than a tenth less.
 */
export const SPLINTER_SLAB_TOLERANCE = 0.1;
/**
 * A slab thinner than this, in millimetres, is the seam two cuts left between them, not a part. Measured on its top as
 * twice its area over the length round it: about the width of a long bit of line, the radius of a round dot. The tip
 * of an eyelash in #2375 came to 0.06.
 */
export const SPLINTER_SLAB_MIN_WIDTH = 0.05;
/** A slab lower than this, in millimetres, is a foil a later colour left on the top, which no printer can lay. */
export const SPLINTER_SLAB_MIN_HEIGHT = 0.1;
/** How far a face may lie off the drawn skin, in millimetres, and still lie on it: a little more than the weld's step. */
const SKIN_TOLERANCE = 0.003;

const WELD = 1000;
/** How far a piece may reach past the box of the drawn piece it is left of, in millimetres: the weld's own step. */
const DRAWN_BOX_SLACK = 2 / WELD;

/** The loose pieces of a mesh: for every vertex the corner it is welded to, and for a corner the piece it belongs to. */
function loosePieces(mesh: MeshData) {
  // Corners at the same place are one corner, as a soup of triangles lists every corner again. Numbered on the grid
  // without a text per corner: every STL, 3MF and OBJ export comes through here with the whole body.
  const { ids: corner, count } = weldScaled(mesh.vertices, WELD);
  const parent = new Int32Array(count);
  for (let index = 0; index < parent.length; index += 1) parent[index] = index;
  const find = (start: number) => {
    let node = start;
    while (parent[node] !== node) {
      parent[node] = parent[parent[node]];
      node = parent[node];
    }
    return node;
  };
  for (const [a, b, c] of mesh.faces) {
    const rootA = find(corner[a]);
    parent[find(corner[b])] = rootA;
    parent[find(corner[c])] = rootA;
  }
  return { corner, find, count };
}

/** What every loose piece holds, signed, and the box round it as [minX, minY, minZ, maxX, maxY, maxZ]. */
function measuredPieces(mesh: MeshData, { corner, find }: ReturnType<typeof loosePieces>) {
  const volume = new Map<number, number>();
  const box = new Map<number, number[]>();
  for (const [a, b, c] of mesh.faces) {
    const root = find(corner[a]);
    const pa = mesh.vertices[a];
    const pb = mesh.vertices[b];
    const pc = mesh.vertices[c];
    const signed = (pa[0] * (pb[1] * pc[2] - pb[2] * pc[1]) - pa[1] * (pb[0] * pc[2] - pb[2] * pc[0]) + pa[2] * (pb[0] * pc[1] - pb[1] * pc[0])) / 6;
    volume.set(root, (volume.get(root) ?? 0) + signed);
    const bounds = box.get(root) ?? [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const p of [pa, pb, pc]) {
      for (let axis = 0; axis < 3; axis += 1) {
        if (p[axis] < bounds[axis]) bounds[axis] = p[axis];
        if (p[axis] > bounds[axis + 3]) bounds[axis + 3] = p[axis];
      }
    }
    box.set(root, bounds);
  }
  return { volume, box };
}

const boxVolumeOf = (bounds: readonly number[]) => (bounds[3] - bounds[0]) * (bounds[4] - bounds[1]) * (bounds[5] - bounds[2]);

/** Whether a box lies in another one, give or take the weld's step. */
function boxWithin(inner: readonly number[], outer: readonly number[]) {
  for (let axis = 0; axis < 3; axis += 1) {
    if (inner[axis] < outer[axis] - DRAWN_BOX_SLACK || inner[axis + 3] > outer[axis + 3] + DRAWN_BOX_SLACK) return false;
  }
  return true;
}

type SkinTriangle = { min: number[]; max: number[]; a: readonly number[]; b: readonly number[]; c: readonly number[]; normal: number[]; e1: number[]; e2: number[]; d11: number; d12: number; d22: number; det: number };

/** A drawn mesh with its loose pieces and what each holds, worked out once for both rules that read it. */
type DrawnSource = { source: DrawnMesh; pieces: ReturnType<typeof loosePieces>; measured: ReturnType<typeof measuredPieces> };

/** A cell of the grid the slabs are looked up in: a number, as a text per triangle costs on a large mesh. */
const gridCell = (x: number, y: number, z: number) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) | 0;

/**
 * For every box, the triangles of the drawn meshes that reach into it, with what it takes to ask whether a point lies
 * on one of them. The boxes are found through a grid, so a large mesh is read once whatever the number of boxes. Each
 * triangle faces out of the closed piece it belongs to: a piece wound inside out holds a negative volume. An open
 * piece holds a volume that depends on where the origin lies, so it keeps its faces as they are.
 */
function skinTriangles(sources: readonly DrawnSource[], boxes: readonly (readonly number[])[]): SkinTriangle[][] {
  const lists: SkinTriangle[][] = boxes.map(() => []);
  if (boxes.length === 0) return lists;
  let size = 1;
  for (const bounds of boxes) for (let axis = 0; axis < 3; axis += 1) size = Math.max(size, bounds[axis + 3] - bounds[axis]);
  const cells = new Map<number, number[]>();
  boxes.forEach((bounds, index) => {
    for (let x = Math.floor(bounds[0] / size); x <= Math.floor(bounds[3] / size); x += 1) {
      for (let y = Math.floor(bounds[1] / size); y <= Math.floor(bounds[4] / size); y += 1) {
        for (let z = Math.floor(bounds[2] / size); z <= Math.floor(bounds[5] / size); z += 1) {
          const key = gridCell(x, y, z);
          const list = cells.get(key);
          if (list) list.push(index);
          else cells.set(key, [index]);
        }
      }
    }
  });
  // All the boxes together: a triangle outside it is passed over at once.
  const near = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const bounds of boxes) {
    for (let axis = 0; axis < 3; axis += 1) {
      near[axis] = Math.min(near[axis], bounds[axis]);
      near[axis + 3] = Math.max(near[axis + 3], bounds[axis + 3]);
    }
  }
  const nearCell = [0, 1, 2].map((axis) => [Math.floor(near[axis] / size), Math.floor(near[axis + 3] / size)]);
  const min = [0, 0, 0];
  const max = [0, 0, 0];
  for (const { source, pieces, measured } of sources) {
    const picked: { face: readonly number[]; root: number; to: number[] }[] = [];
    for (const face of source.faces) {
      const a = source.vertices[face[0]];
      const b = source.vertices[face[1]];
      const c = source.vertices[face[2]];
      let apart = false;
      for (let axis = 0; axis < 3 && !apart; axis += 1) {
        min[axis] = Math.min(a[axis], b[axis], c[axis]) - SKIN_TOLERANCE;
        max[axis] = Math.max(a[axis], b[axis], c[axis]) + SKIN_TOLERANCE;
        apart = max[axis] < near[axis] || min[axis] > near[axis + 3];
      }
      if (apart) continue;
      const touches = (index: number) => {
        const bounds = boxes[index];
        for (let axis = 0; axis < 3; axis += 1) if (max[axis] < bounds[axis] || min[axis] > bounds[axis + 3]) return false;
        return true;
      };
      // The cells of the triangle's box, only as far as the boxes reach. A large triangle across many cells asks
      // every box instead: a coarse body turned on its edge ran through millions of empty cells (Antigravity).
      const span = [0, 1, 2].map((axis) => [Math.max(nearCell[axis][0], Math.floor(min[axis] / size)), Math.min(nearCell[axis][1], Math.floor(max[axis] / size))]);
      const cellCount = span.reduce((product, [from, to]) => product * (to - from + 1), 1);
      let to: number[] = [];
      if (cellCount > boxes.length) {
        for (let index = 0; index < boxes.length; index += 1) if (touches(index)) to.push(index);
      } else {
        const found = new Set<number>();
        for (let x = span[0][0]; x <= span[0][1]; x += 1) {
          for (let y = span[1][0]; y <= span[1][1]; y += 1) {
            for (let z = span[2][0]; z <= span[2][1]; z += 1) {
              for (const index of cells.get(gridCell(x, y, z)) ?? []) if (touches(index)) found.add(index);
            }
          }
        }
        to = [...found];
      }
      if (to.length > 0) picked.push({ face, root: pieces.find(pieces.corner[face[0]]), to });
    }
    if (picked.length === 0) continue;
    // Whether a piece that holds a negative volume is closed, and so wound inside out; a piece holding a positive
    // volume keeps its faces either way, so only those are read.
    const inward = new Set(picked.filter((entry) => (measured.volume.get(entry.root) ?? 0) < 0).map((entry) => entry.root));
    const open = new Set<number>();
    if (inward.size > 0) {
      const facesOf = new Map<number, (readonly number[])[]>();
      for (const face of source.faces) {
        const root = pieces.find(pieces.corner[face[0]]);
        if (inward.has(root)) (facesOf.get(root) ?? facesOf.set(root, []).get(root)!).push(face);
      }
      facesOf.forEach((faces, root) => {
        if (!isClosedByDirection(faces, pieces.corner, pieces.count)) open.add(root);
      });
    }
    for (const { face, root, to } of picked) {
      const a = source.vertices[face[0]];
      const b = source.vertices[face[1]];
      const c = source.vertices[face[2]];
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      // Lagrange: d11 * d22 - d12^2 is the square of the normal's length, without the cancelling of the difference.
      const det = n[0] * n[0] + n[1] * n[1] + n[2] * n[2];
      if (det <= 1e-24) continue;
      const length = Math.sqrt(det);
      const sign = !open.has(root) && (measured.volume.get(root) ?? 0) < 0 ? -1 : 1;
      const triangle: SkinTriangle = {
        min: [0, 1, 2].map((axis) => Math.min(a[axis], b[axis], c[axis]) - SKIN_TOLERANCE),
        max: [0, 1, 2].map((axis) => Math.max(a[axis], b[axis], c[axis]) + SKIN_TOLERANCE),
        a,
        b,
        c,
        normal: n.map((value) => (sign * value) / length),
        e1,
        e2,
        d11: e1[0] * e1[0] + e1[1] * e1[1] + e1[2] * e1[2],
        d12: e1[0] * e2[0] + e1[1] * e2[1] + e1[2] * e2[2],
        d22: e2[0] * e2[0] + e2[1] * e2[1] + e2[2] * e2[2],
        det,
      };
      for (const index of to) lists[index].push(triangle);
    }
  }
  return lists;
}

/** The square of the distance from a point to the segment from a to b. */
function segmentDistanceSquared(point: readonly number[], a: readonly number[], b: readonly number[]) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap = [point[0] - a[0], point[1] - a[1], point[2] - a[2]];
  const lengthSquared = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
  const t = lengthSquared > 0 ? Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / lengthSquared)) : 0;
  const d = [ap[0] - t * ab[0], ap[1] - t * ab[1], ap[2] - t * ab[2]];
  return d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
}

/**
 * Whether a point lies on a drawn triangle, within the tolerance, and the face it stands for looks the same way out:
 * the underside of a grain on the top of a body joined into another of its colour looks the other way (Antigravity).
 */
function onSkinTriangle(point: readonly number[], normal: readonly number[], skin: SkinTriangle) {
  for (let axis = 0; axis < 3; axis += 1) if (point[axis] < skin.min[axis] || point[axis] > skin.max[axis]) return false;
  if (normal[0] * skin.normal[0] + normal[1] * skin.normal[1] + normal[2] * skin.normal[2] < 0.99) return false;
  const p = [point[0] - skin.a[0], point[1] - skin.a[1], point[2] - skin.a[2]];
  if (Math.abs(p[0] * skin.normal[0] + p[1] * skin.normal[1] + p[2] * skin.normal[2]) > SKIN_TOLERANCE) return false;
  const p1 = p[0] * skin.e1[0] + p[1] * skin.e1[1] + p[2] * skin.e1[2];
  const p2 = p[0] * skin.e2[0] + p[1] * skin.e2[1] + p[2] * skin.e2[2];
  const u = (skin.d22 * p1 - skin.d12 * p2) / skin.det;
  const v = (skin.d11 * p2 - skin.d12 * p1) / skin.det;
  if (u >= 0 && v >= 0 && u + v <= 1) return true;
  // Just past an edge: the true distance to the nearest edge counts, as a slender triangle turns a step off its edge
  // into a large step in u and v.
  const limit = SKIN_TOLERANCE * SKIN_TOLERANCE;
  return segmentDistanceSquared(point, skin.a, skin.b) <= limit || segmentDistanceSquared(point, skin.b, skin.c) <= limit || segmentDistanceSquared(point, skin.c, skin.a) <= limit;
}

/** Whether a piece is closed: every welded edge run as often one way as the other. */
function isClosedByDirection(faces: readonly (readonly number[])[], corner: Int32Array | readonly number[], cornerCount: number) {
  const balance = new Map<number, number>();
  for (const [ia, ib, ic] of faces) {
    const ca = corner[ia], cb = corner[ib], cc = corner[ic];
    if (ca === cb || cb === cc || cc === ca) continue;
    for (const [from, to] of [[ca, cb], [cb, cc], [cc, ca]]) {
      const low = Math.min(from, to);
      const high = Math.max(from, to);
      const key = low * cornerCount + high;
      balance.set(key, (balance.get(key) ?? 0) + (from < to ? 1 : -1));
    }
  }
  if (balance.size === 0) return false;
  for (const value of balance.values()) if (value !== 0) return false;
  return true;
}

type SlabCap = { faces: { centre: number[]; normal: number[]; area: number }[]; area: number };

/**
 * The caps a closed piece could stand under as a slab: along an axis, the faces at one end of its box that look out
 * along it, when their area times the height holds the piece (SPLINTER_SLAB_TOLERANCE), the height is printable
 * (SPLINTER_SLAB_MIN_HEIGHT) and the cap is no seam (SPLINTER_SLAB_MIN_WIDTH). Read from the piece alone, so a grain
 * inside a body never asks the skin.
 */
function slabCaps(mesh: MeshData, faces: readonly (readonly [number, number, number])[], corner: Int32Array | readonly number[], bounds: readonly number[], signedVolume: number): SlabCap[] {
  const solid = Math.abs(signedVolume);
  // A piece wound inside out holds a negative volume; its faces look inward then.
  const outward = signedVolume < 0 ? -1 : 1;
  const ends: (SlabCap & { edges: Map<number, number>; length: Map<number, number> })[] = Array.from({ length: 6 }, () => ({ faces: [], area: 0, edges: new Map(), length: new Map() }));
  let cornerCount = 0;
  for (const face of faces) for (const index of face) cornerCount = Math.max(cornerCount, corner[index] + 1);
  for (const [ia, ib, ic] of faces) {
    const a = mesh.vertices[ia];
    const b = mesh.vertices[ib];
    const c = mesh.vertices[ic];
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const doubled = Math.hypot(n[0], n[1], n[2]);
    if (doubled < 1e-12) continue;
    const normal = n.map((value) => (outward * value) / doubled);
    const axis = normal.findIndex((value) => Math.abs(value) > 0.99);
    if (axis < 0) continue;
    const centre = [0, 1, 2].map((index) => (a[index] + b[index] + c[index]) / 3);
    const end = axis + 3 * (normal[axis] > 0 ? 1 : 0);
    // A cap lies at the end of the box it faces.
    if (Math.abs(centre[axis] - bounds[end]) > SKIN_TOLERANCE) continue;
    const cap = ends[end];
    cap.faces.push({ centre, normal, area: doubled / 2 });
    cap.area += doubled / 2;
    // Each edge counted by the way it runs: inside the cap two triangles run it both ways and cancel, on its rim one
    // way stays. A sliver whose short edge the weld closed runs its two long edges both ways and cancels too, where
    // counting uses would have taken the rim behind it away (Antigravity).
    for (const [from, to] of [[ia, ib], [ib, ic], [ic, ia]]) {
      const low = Math.min(corner[from], corner[to]);
      const high = Math.max(corner[from], corner[to]);
      if (low === high) continue;
      const key = low * cornerCount + high;
      cap.edges.set(key, (cap.edges.get(key) ?? 0) + (corner[from] < corner[to] ? 1 : -1));
      const p = mesh.vertices[from];
      const q = mesh.vertices[to];
      cap.length.set(key, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]));
    }
  }
  return ends.filter((cap, end) => {
    if (cap.area <= 0) return false;
    const axis = end % 3;
    const height = bounds[axis + 3] - bounds[axis];
    // A slab of just the least height counts, wherever it stands: its two ends, subtracted, come out a hair under, by
    // up to 1e-5 mm in the 32-bit corners the kernel gives back within 200 mm of the origin (Antigravity).
    if (height < SPLINTER_SLAB_MIN_HEIGHT - 1e-4 || Math.abs(cap.area * height - solid) > solid * SPLINTER_SLAB_TOLERANCE) return false;
    // The length round the cap: the edges that do not cancel.
    let round = 0;
    cap.edges.forEach((balance, key) => {
      round += Math.abs(balance) * (cap.length.get(key) ?? 0);
    });
    return round > 0 && (2 * cap.area) / round >= SPLINTER_SLAB_MIN_WIDTH;
  });
}

/** Whether all but a sliver of a cap lies on the drawn skin. */
function capOnSkin(cap: SlabCap, skin: readonly SkinTriangle[]) {
  let onSkin = 0;
  for (const face of cap.faces) {
    if (skin.some((triangle) => onSkinTriangle(face.centre, face.normal, triangle))) onSkin += face.area;
  }
  return onSkin >= cap.area * (1 - SPLINTER_SLAB_TOLERANCE);
}

/**
 * The mesh without its splinters, and how many pieces were left out. A piece counts as a splinter when it is closed
 * and tiny (under half a cubic millimetre), or has only a few triangles and is thin; a small cube or a pyramid
 * someone drew is neither, and neither is a thin ring. The mesh comes back as it was when there is nothing to remove,
 * and the piece with the most triangles always stays.
 *
 * `drawn` are the meshes the body was made from, before the cut or the merge. A loose piece one of them already had
 * is a part someone drew, however small: four teeth of a few tenths of a cubic millimetre, grouped and standing in
 * a head of another colour, went as splinters of the cut that gave the head their place, all but one, while the
 * same teeth exported on their own were all there (Issue #1781). So of every drawn piece the largest part left stays,
 * as the largest piece of the whole body does, while it still holds a real share of the piece
 * (SPLINTER_DRAWN_SHARE) and holds something at all. Which drawn piece a part is left of is read from the boxes:
 * the smallest drawn piece whose box it lies in.
 *
 * A group is kept as the mesh layerling worked out for it, and so are the parts of a logo grouped from such meshes: the
 * teeth and whisker dots of a cat's face, 41 pieces in one group, each with hundreds of triangles round its outline
 * and some with 0.02 mm3 in them, are pieces someone drew all the same (Issue #1781). In such a mesh (`workedOut`) a
 * piece of a handful of triangles is not taken for drawn: that is what a cut made earlier leaves behind (#352).
 *
 * A part the cuts laid bare is no splinter either (Issue #2375): the black plate of a stained-glass picture, the colour
 * inlays cut into it and the whole sunk into a white base later in the list, came out as the black lines between the
 * inlays, and thirteen small bits of line stood as islands of 0.03 to 0.46 mm3 - all left out, as none of them was the
 * largest part left of the plate. Such a piece keeps the plate's own top and reaches from it straight down to the
 * base: a slab of its top's area times its height. So a piece of more than a handful of triangles that is no thin
 * shard stays when it is such a slab under the skin of a mesh it was drawn with, no seam and no foil (slabCaps,
 * capOnSkin). A grain a cut leaves is no slab, and a spike through another colour is a handful of triangles.
 */
export function removeLooseSplinters(mesh: MeshData, drawn: readonly DrawnMesh[] = []): { mesh: MeshData; removed: number } {
  const faceCount = mesh.faces.length;
  if (faceCount < 8) return { mesh, removed: 0 };

  const pieces = loosePieces(mesh);
  const { corner, find } = pieces;

  // Counted in a flat list first: a body in one piece, which nearly every export is, is done here.
  const perRoot = new Int32Array(pieces.count);
  let distinctRoots = 0;
  for (const [a] of mesh.faces) {
    const root = find(corner[a]);
    if (perRoot[root] === 0) distinctRoots += 1;
    perRoot[root] += 1;
  }
  if (distinctRoots <= 1) return { mesh, removed: 0 };
  // The pieces in the order their first triangle comes, as before.
  const triangles = new Map<number, number>();
  for (const [a] of mesh.faces) {
    const root = find(corner[a]);
    if (!triangles.has(root)) triangles.set(root, perRoot[root]);
  }
  const candidates = new Set<number>();
  triangles.forEach((_count, root) => candidates.add(root));
  const { volume, box } = measuredPieces(mesh, pieces);
  const positiveRoots: number[] = [];
  triangles.forEach((_count, root) => {
    if ((volume.get(root) ?? 0) > 0) positiveRoots.push(root);
  });
  const isEnclosedNegative = (root: number) => {
    const rawVolume = volume.get(root) ?? 0;
    if (rawVolume > -SPLINTER_NO_VOLUME) return false;
    const bounds = box.get(root)!;
    const solid = -rawVolume;
    return positiveRoots.some((other) => (volume.get(other) ?? 0) > solid && boxWithin(bounds, box.get(other)!));
  };
  // The piece with the most triangles is the body itself, whatever its size. Skip enclosed negative-volume cavities
  // so a finely tessellated internal cavity never displaces a simpler positive outer shell.
  let largestRoot = -1;
  let largestCount = -1;
  triangles.forEach((count, root) => {
    if (isEnclosedNegative(root)) return;
    if (count > largestCount) {
      largestCount = count;
      largestRoot = root;
    }
  });
  if (largestRoot === -1) {
    triangles.forEach((count, root) => {
      if (count > largestCount) {
        largestCount = count;
        largestRoot = root;
      }
    });
  }
  candidates.delete(largestRoot);
  if (candidates.size === 0) return { mesh, removed: 0 };

  // A piece is closed when every edge of it belongs to two triangles.
  // Counted in flat lists (EdgeTable), not a Map with a text per edge: a scan in tens of thousands of small pieces made
  // as many strings as it has edges.
  const asked = (root: number) => candidates.has(root) && (triangles.get(root) ?? 0) <= SPLINTER_MAX_TRIANGLES_TINY;
  let askedFaces = 0;
  for (const [a] of mesh.faces) if (asked(find(corner[a]))) askedFaces += 1;
  const edges = new EdgeTable(askedFaces * 3);
  const edgeUses = new Int32Array(edges.capacity);
  const edgeCorner = new Int32Array(edges.capacity);
  const usedSlots: number[] = [];
  const openRoots = new Set<number>();
  for (const [a, b, c] of mesh.faces) {
    const ca = corner[a], cb = corner[b], cc = corner[c];
    // A triangle collapsed onto a line or point after welding has no edges of its own.
    if (ca === cb || cb === cc || cc === ca) continue;
    const root = find(ca);
    // Whether a piece is open is only asked of the small ones.
    if (!asked(root)) continue;
    for (let k = 0; k < 3; k += 1) {
      const p = k === 0 ? ca : k === 1 ? cb : cc;
      const q = k === 0 ? cb : k === 1 ? cc : ca;
      const low = p < q ? p : q;
      const high = p < q ? q : p;
      const slot = edges.slot(low, high);
      if (edges.added) {
        edgeCorner[slot] = low;
        usedSlots.push(slot);
      }
      edgeUses[slot] += 1;
    }
  }
  for (const slot of usedSlots) {
    if (edgeUses[slot] !== 2) openRoots.add(find(edgeCorner[slot]));
  }

  const splinters = new Set<number>();
  candidates.forEach((root) => {
    const bounds = box.get(root)!;
    const boxVolume = (bounds[3] - bounds[0]) * (bounds[4] - bounds[1]) * (bounds[5] - bounds[2]);
    const rawVolume = volume.get(root) ?? 0;
    const solid = Math.abs(rawVolume);
    if (solid < SPLINTER_NO_VOLUME) {
      splinters.add(root);
      return;
    }
    // A closed negative-volume shell enclosed inside a positive-volume body is an internal cavity, never a loose splinter.
    if (!openRoots.has(root) && isEnclosedNegative(root)) {
      return;
    }
    if (Math.max(bounds[3] - bounds[0], bounds[4] - bounds[1], bounds[5] - bounds[2]) >= SPLINTER_MAX_SIZE) return;
    if ((triangles.get(root) ?? 0) <= SPLINTER_MAX_TRIANGLES) {
      // A handful of triangles is never a part, open or closed, when it is tiny or a thin shard.
      if (solid < SPLINTER_MAX_VOLUME || solid < boxVolume * SPLINTER_THIN_SHARE) splinters.add(root);
    } else if ((triangles.get(root) ?? 0) <= SPLINTER_MAX_TRIANGLES_TINY && openRoots.has(root)) {
      // An open shell holds (almost) no volume: the leftover of a cut, a sheet of no thickness. A piece that does hold
      // something is a part someone drew whose corners the weld did not join (a dot, a plank of a logo, #1258).
      if (solid < SPLINTER_MAX_VOLUME || solid < boxVolume * SPLINTER_THIN_SHARE) splinters.add(root);
    } else if (solid < SPLINTER_MAX_VOLUME) {
      // A closed shell, or one of many triangles, goes when it is that tiny; a thin ring stays.
      splinters.add(root);
    }
  });
  if (splinters.size > 0 && drawn.length > 0) {
    const sources: DrawnSource[] = drawn.map((source) => {
      const sourcePieces = loosePieces(source);
      return { source, pieces: sourcePieces, measured: measuredPieces(source, sourcePieces) };
    });
    const drawnPieces = sources.flatMap(({ source, pieces: sourcePieces, measured }) => {
      const all = [...measured.box].map(([root, bounds]) => ({ root, bounds, held: Math.abs(measured.volume.get(root) ?? 0) }));
      if (!source.workedOut) return all;
      const count = new Map<number, number>();
      for (const [a] of source.faces) {
        const root = sourcePieces.find(sourcePieces.corner[a]);
        count.set(root, (count.get(root) ?? 0) + 1);
      }
      return all.filter((piece) => (count.get(piece.root) ?? 0) > SPLINTER_MAX_TRIANGLES);
    });
    // The pieces that may be a part the cuts laid bare: closed, more than a handful of triangles, not a thin shard. An
    // open piece holds a volume that depends on where the origin lies, not on what it holds.
    const laidBare = new Map<number, [number, number, number][]>();
    splinters.forEach((root) => {
      const bounds = box.get(root)!;
      const solid = Math.abs(volume.get(root) ?? 0);
      if ((triangles.get(root) ?? 0) > SPLINTER_MAX_TRIANGLES && solid >= SPLINTER_NO_VOLUME && solid >= boxVolumeOf(bounds) * SPLINTER_THIN_SHARE) laidBare.set(root, []);
    });
    if (laidBare.size > 0) {
      for (const face of mesh.faces) laidBare.get(find(corner[face[0]]))?.push(face);
      // Whether each is closed, counted by the way its edges run: two triangles run an edge both ways. A sliver whose
      // short edge the weld closed runs its two long edges both ways too and cancels, where counting uses took a
      // closed slab with such a sliver on its rim for open (Antigravity). Pieces of more than
      // SPLINTER_MAX_TRIANGLES_TINY triangles were not asked above at all.
      laidBare.forEach((faces, root) => {
        if (!isClosedByDirection(faces, corner, pieces.count)) laidBare.delete(root);
      });
      // First what each piece tells about itself; only the slabs among them ask the skin, and only near them.
      const slabs: { root: number; caps: SlabCap[]; reach: number[] }[] = [];
      laidBare.forEach((faces, root) => {
        const bounds = box.get(root)!;
        const caps = slabCaps(mesh, faces, corner, bounds, volume.get(root) ?? 0);
        if (caps.length > 0) slabs.push({ root, caps, reach: bounds.map((value, index) => value + (index < 3 ? -SKIN_TOLERANCE : SKIN_TOLERANCE)) });
      });
      const skin = skinTriangles(sources, slabs.map((slab) => slab.reach));
      slabs.forEach(({ root, caps }, index) => {
        if (caps.some((cap) => capOnSkin(cap, skin[index]))) splinters.delete(root);
      });
    }
    [...splinters].forEach((root) => {
      const bounds = box.get(root)!;
      const solid = Math.abs(volume.get(root) ?? 0);
      if (solid < SPLINTER_NO_VOLUME) return;
      let home: (typeof drawnPieces)[number] | null = null;
      for (const piece of drawnPieces) {
        if (boxWithin(bounds, piece.bounds) && (!home || boxVolumeOf(piece.bounds) < boxVolumeOf(home.bounds))) home = piece;
      }
      if (!home || solid < home.held * SPLINTER_DRAWN_SHARE) return;
      // Only the largest part left of a drawn piece is that piece; what else the cut left in its box stays a splinter.
      for (const [other, otherBounds] of box) {
        if (other !== root && Math.abs(volume.get(other) ?? 0) > solid && boxWithin(otherBounds, home.bounds)) return;
      }
      splinters.delete(root);
    });
  }
  if (splinters.size === 0) return { mesh, removed: 0 };

  const faces: [number, number, number][] = [];
  const vertexOf = new Map<number, number>();
  const vertices: MeshData["vertices"] = [];
  const take = (index: number) => {
    let mapped = vertexOf.get(index);
    if (mapped === undefined) {
      mapped = vertices.length;
      vertexOf.set(index, mapped);
      vertices.push(mesh.vertices[index]);
    }
    return mapped;
  };
  for (const face of mesh.faces) {
    if (splinters.has(find(corner[face[0]]))) continue;
    faces.push([take(face[0]), take(face[1]), take(face[2])]);
  }
  return { mesh: { ...mesh, vertices, faces }, removed: splinters.size };
}
