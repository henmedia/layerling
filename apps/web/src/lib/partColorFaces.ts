import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree, type MeshBVH } from "three-mesh-bvh";
import { ownerCoveringTriangle, startsInside } from "@/lib/partColorCover";

/**
 * Which part of a cut group each triangle of its mesh belongs to, for its colour: the slow half of the view's coloured
 * mesh (getPartColoredMeshGeometry in viewportShapeObjects.ts), apart from it so that it can run in the geometry worker.
 */

/**
 * The surface of a part, or of one colour of it, in the frame of the group's mesh: three corners a triangle. `groups` are
 * its geometry's: the search tree is built by them, and the order it finds faces in decides how a shared face is divided.
 */
export type PartColorSource = {
  positions: Float32Array;
  groups: { start: number; count: number; materialIndex?: number }[];
  color: [number, number, number];
  partKey: string;
  order: number;
  mirrored: boolean;
  /** For the faces a painted body has in one colour: which body, and its own colour, the one it has inside. */
  paintOn?: { body: string; color: [number, number, number] };
};

/** The group's mesh as the view has it, `offsetY` below where the parts were placed against it. */
export type PartColorInput = { positions: Float32Array; normals: Float32Array | null; offsetY: number; sources: PartColorSource[] };

/** A colour for each corner; `cut` is the mesh with the triangles divided that `count` parts' ground meets on, `colors` then being its. */
export type PartColorFaces = { colors: Float32Array; cut: { positions: Float32Array; normals: Float32Array | null; count: number } | null };

const PART_COLOR_PROBE_DIRECTION = new THREE.Vector3(0.5774, 0.5773, 0.5775).normalize();

function partColorSolid({ positions, groups, color, partKey, order, mirrored }: PartColorSource): PartColorSolid {
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(positions, 3));
  groups.forEach(({ start, count, materialIndex }) => geometry.addGroup(start, count, materialIndex));
  geometry.computeBoundingBox();
  computeBoundsTree.call(geometry, { targetLeafSize: 12 });
  const probe = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.raycast = acceleratedRaycast;
  const rgb = new THREE.Color().setRGB(...color, THREE.ColorManagement.workingColorSpace);
  // A single part with several colour regions (such as a Gridfinity bin and its coloured letters) may share `partKey`;
  // including its colour keeps internal same-colour seams suppressed while never hiding a boundary between two colours.
  const edgeGroupKey = `${partKey}|${rgb.r.toFixed(6)},${rgb.g.toFixed(6)},${rgb.b.toFixed(6)}`;
  return { probe, box: geometry.boundingBox ?? new THREE.Box3(), color: rgb, partKey, edgeGroupKey, order, mirrored };
}

/**
 * What a point can lie in: the parts, each closed. The faces a painted body has in one colour are open where the next
 * colour begins, and a ray out of the body through that gap says it was outside: the wall a hole cut into it had the
 * colour of whatever paint the ray left through. All its faces together are one body in its own colour.
 */
function closedBodies(sources: readonly PartColorSource[], solids: PartColorSolid[]): { bodies: PartColorSolid[]; paintedFaces: Map<PartColorSolid, PartColorSolid[]> } {
  const paintedFaces = new Map<PartColorSolid, PartColorSolid[]>();
  if (!sources.some(({ paintOn }) => paintOn)) return { bodies: solids, paintedFaces };
  const facesOf = new Map<string, number[]>();
  sources.forEach(({ paintOn }, index) => {
    if (!paintOn) return;
    const list = facesOf.get(paintOn.body);
    if (list) list.push(index);
    else facesOf.set(paintOn.body, [index]);
  });
  const bodies = sources.flatMap((source, index) => {
    if (!source.paintOn) return [solids[index]];
    const faces = facesOf.get(source.paintOn.body)!;
    if (faces[0] !== index) return [];
    const positions = new Float32Array(faces.reduce((sum, at) => sum + sources[at].positions.length, 0));
    let to = 0;
    for (const at of faces) {
      positions.set(sources[at].positions, to);
      to += sources[at].positions.length;
    }
    const body = partColorSolid({ ...source, positions, groups: [], color: source.paintOn.color, partKey: source.paintOn.body });
    paintedFaces.set(body, faces.map((at) => solids[at]));
    return [body];
  });
  return { bodies, paintedFaces };
}

/** An index of the solids' boxes where there are many. A box with a corner that is no number has no place in it. */
function boxIndexOf(solids: PartColorSolid[]): SolidBoxIndex | null {
  return solids.length > 8 && solids.every(({ box }) => !Number.isNaN(box.min.x + box.min.y + box.min.z + box.max.x + box.max.y + box.max.z)) ? new SolidBoxIndex(solids) : null;
}

export function partColorFaces({ positions: meshPositions, normals: meshNormals, offsetY, sources }: PartColorInput): PartColorFaces {
  if (sources.length === 0) return { colors: new Float32Array(meshPositions.length), cut: null };
  const solids = sources.map(partColorSolid);
  const boxIndex = boxIndexOf(solids);
  const { bodies, paintedFaces } = closedBodies(sources, solids);
  const bodyIndex = bodies === solids ? boxIndex : boxIndexOf(bodies);
  const surfaceHits: number[] = [];
  const insideHits: number[] = [];
  const coverHits: number[] = [];
  const reachHits: number[] = [];
  const positions = new THREE.BufferAttribute(meshPositions, 3);
  const triangleCount = Math.floor(positions.count / 3);
  const colors = new Float32Array(positions.count * 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const edge = new THREE.Vector3();
  const probePoint = new THREE.Vector3();
  const coverInner = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const size = new THREE.Box3().setFromBufferAttribute(positions).getSize(new THREE.Vector3()).length();
  const inset = Math.min(0.05, Math.max(1e-4, size * 1e-4));
  // When the same ground belongs to several parts (faces lying flush on top of each other), the part higher in the
  // Objects list wins, as the 3MF export decides it (Issue #2212). Selection order is deliberately not a colour rule.
  const stablePartOrder = (left: (typeof solids)[number], right: (typeof solids)[number]) => left.order - right.order;
  // The solids are listed in part order already (a part's own pieces after one another), and a stable sort kept that
  // order: the first one that holds the point is the one sorting picked, without casting rays through the rest.
  const insideOf = (point: THREE.Vector3) => {
    if (bodyIndex) {
      bodyIndex.queryPoint(point.x, point.y, point.z, 0, insideHits);
      for (let i = 0; i < insideHits.length; i += 1) {
        const solid = bodies[insideHits[i]];
        if (!solid.box.containsPoint(point)) continue;
        raycaster.set(point, PART_COLOR_PROBE_DIRECTION);
        if (startsInside(raycaster.intersectObject(solid.probe, false), solid.probe, PART_COLOR_PROBE_DIRECTION)) return solid;
      }
      return null;
    }
    return bodies.find((solid) => {
      if (!solid.box.containsPoint(point)) return false;
      raycaster.set(point, PART_COLOR_PROBE_DIRECTION);
      return startsInside(raycaster.intersectObject(solid.probe, false), solid.probe, PART_COLOR_PROBE_DIRECTION);
    }) ?? null;
  };
  const nearestTo = (point: THREE.Vector3) => solids.reduce((best, solid) => {
    const distance = solid.box.distanceToPoint(point);
    const bestDistance = best.box.distanceToPoint(point);
    return distance < bestDistance - 1e-8 || (Math.abs(distance - bestDistance) <= 1e-8 && stablePartOrder(solid, best) < 0) ? solid : best;
  }, solids[0]);
  const probeOffset = Math.max(1e-3, inset * 2);
  const surfaceMatch = Math.max(0.01, probeOffset * 1.5);
  // On small assemblies (< 50 mm) `probeOffset * 2` is tighter than `surfaceMatch`; keep every box that could yield a hit within `surfaceMatch`.
  const surfaceBoxMargin = Math.max(probeOffset * 2, surfaceMatch);
  // Only the nearest hit counts, and only one within the match is taken: a ray of its own that stops at the first
  // surface and goes no further than that (with room over the ties below), not one through every wall behind.
  const surfaceRay = new THREE.Raycaster();
  (surfaceRay as THREE.Raycaster & { firstHitOnly?: boolean }).firstHitOnly = true;
  surfaceRay.far = probeOffset + surfaceMatch + 1e-5;
  const surfaceOrigin = new THREE.Vector3();
  const surfaceDirection = new THREE.Vector3();
  const surfaceInside = new THREE.Vector3();
  const surfaceRayHits: THREE.Intersection[] = [];
  /** `of`: only among these faces, those of one painted body, which else has its own colour there. */
  const surfaceOwnerOf = (point: THREE.Vector3, faceNormal: THREE.Vector3, of?: { body: PartColorSolid; faces: PartColorSolid[] }) => {
    surfaceOrigin.copy(point).addScaledVector(faceNormal, probeOffset);
    surfaceRay.set(surfaceOrigin, surfaceDirection.copy(faceNormal).negate());
    let best: (typeof solids)[number] | null = null;
    let bestError = Number.POSITIVE_INFINITY;
    const consider = (solid: PartColorSolid) => {
      if (!solid.box.containsPoint(point) && solid.box.distanceToPoint(point) > surfaceBoxMargin) return;
      // Only faces turned the same way give a surface here: a part standing on a floor has its underside in the floor's
      // plane, and it coloured the whole long floor triangle running past it (Tournesol01 on PR #2758). Culled in the
      // search itself, so a part's back face just in front does not hide its own right face behind it.
      const material = solid.probe.material as THREE.MeshBasicMaterial;
      material.side = solid.mirrored ? THREE.BackSide : THREE.FrontSide;
      surfaceRayHits.length = 0;
      solid.probe.raycast(surfaceRay, surfaceRayHits);
      material.side = THREE.DoubleSide;
      if (surfaceRayHits.length === 0) return;
      let hit = surfaceRayHits[0];
      for (let h = 1; h < surfaceRayHits.length; h += 1) {
        if (surfaceRayHits[h].distance < hit.distance) hit = surfaceRayHits[h];
      }
      const error = Math.abs(hit.distance - probeOffset);
      if (error < bestError - 1e-7 || (Math.abs(error - bestError) <= 1e-7 && best && stablePartOrder(solid, best) < 0)) {
        best = solid;
        bestError = error;
      }
    };
    if (of) {
      for (const solid of of.faces) consider(solid);
    } else if (boxIndex) {
      boxIndex.queryPoint(point.x, point.y, point.z, surfaceBoxMargin, surfaceHits);
      for (let i = 0; i < surfaceHits.length; i += 1) consider(solids[surfaceHits[i]]);
    } else {
      for (const solid of solids) consider(solid);
    }
    surfaceRayHits.length = 0;
    // A genuine contributor should have a source surface at the output triangle. If mesh tolerances
    // prevent that match, fall back to a stable geometric probe rather than source triangle IDs.
    if (best && bestError <= surfaceMatch) return best;
    return of ? of.body : insideOf(surfaceInside.copy(point).addScaledVector(faceNormal, -inset)) ?? nearestTo(point);
  };
  // A triangle whose middle lies in several parts can still reach ground that only one of them covers: the kernel
  // joins flush faces and lays long triangles across the overlap and one part's own ground (Issue #2212). The part
  // that covers the whole triangle owns it; points spread over the triangle tell which one does.
  const coveringOwnerOf = (pa: THREE.Vector3, pb: THREE.Vector3, pc: THREE.Vector3, faceNormal: THREE.Vector3, centre: THREE.Vector3) => {
    coverInner.copy(centre).addScaledVector(faceNormal, -inset);
    const shownBy = (body: PartColorSolid) => {
      const faces = paintedFaces.get(body);
      return faces ? surfaceOwnerOf(centre, faceNormal, { body, faces }) : body;
    };
    // Fewer than two boxes hold the point (most faces of a group): no rays are cast, the answer is no.
    if (bodyIndex) {
      bodyIndex.queryPoint(coverInner.x, coverInner.y, coverInner.z, 0, coverHits);
      if (coverHits.length < 2) return null;
      const candidates: PartColorSolid[] = [];
      for (let i = 0; i < coverHits.length; i += 1) {
        const solid = bodies[coverHits[i]];
        if (!solid.box.containsPoint(coverInner)) continue;
        raycaster.set(coverInner, PART_COLOR_PROBE_DIRECTION);
        if (startsInside(raycaster.intersectObject(solid.probe, false), solid.probe, PART_COLOR_PROBE_DIRECTION)) candidates.push(solid);
      }
      if (candidates.length < 2) return null;
      return shownBy(ownerCoveringTriangle(candidates, pa, pb, pc, faceNormal, inset, raycaster, stablePartOrder));
    }
    let boxes = 0;
    for (const solid of bodies) if (solid.box.containsPoint(coverInner)) boxes += 1;
    if (boxes < 2) return null;
    const candidates = bodies.filter((solid) => {
      if (!solid.box.containsPoint(coverInner)) return false;
      raycaster.set(coverInner, PART_COLOR_PROBE_DIRECTION);
      return startsInside(raycaster.intersectObject(solid.probe, false), solid.probe, PART_COLOR_PROBE_DIRECTION);
    });
    if (candidates.length < 2) return null;
    return shownBy(ownerCoveringTriangle(candidates, pa, pb, pc, faceNormal, inset, raycaster, stablePartOrder));
  };
  const planeTolerance = Math.max(1e-3, size * 2e-5);
  // The part a piece of a cut wall lies in: just below the wall, further than faces that count as lying in it.
  const wallInside = new THREE.Vector3();
  const wallDepth = Math.max(inset, 2 * planeTolerance);
  const wallOwnerOf = (point: THREE.Vector3, faceNormal: THREE.Vector3) => insideOf(wallInside.copy(point).addScaledVector(faceNormal, -wallDepth));
  const normals = meshNormals && new THREE.BufferAttribute(meshNormals, 3);
  const aP = new THREE.Vector3();
  const bP = new THREE.Vector3();
  const cP = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const rel = new THREE.Vector3();
  const triangleBox = new THREE.Box3();
  // Triangles whose face is shared by parts of different colours, cut along the edges of those parts' own faces.
  const splitPieces = new Map<number, Array<{ corners: number[]; normals: number[]; color: THREE.Color }>>();
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    const offset = triangle * 3;
    a.fromBufferAttribute(positions, offset);
    b.fromBufferAttribute(positions, offset + 1);
    c.fromBufferAttribute(positions, offset + 2);
    // Outward normal, then a step back from the face into the material.
    normal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize();
    probePoint.addVectors(a, b).add(c).multiplyScalar(1 / 3);
    probePoint.y += offsetY;
    // Where two parts have faces in the same plane, the kernel merges them and re-triangulates the joint face, so one
    // triangle can cover ground that belongs to one part and ground that belongs to another. A single colour per
    // triangle cannot be right there: cut it along the edges of those faces first. A wall a hole cut runs on through
    // every part the hole goes through, and there it is cut where one part ends and the next begins.
    aP.copy(a); aP.y += offsetY;
    bP.copy(b); bP.y += offsetY;
    cP.copy(c); cP.y += offsetY;
    let solid: PartColorSolid | null = null;
    if (solids.length > 1) {
      const pieces = splitTriangleByPartFaces(solids, boxIndex, reachHits, aP, bP, cP, normal, planeTolerance, triangleBox, e1, e2, rel, stablePartOrder, (point) => surfaceOwnerOf(point, normal), (point) => wallOwnerOf(point, normal));
      if (pieces?.uniform) solid = pieces.uniform;
      else if (pieces) {
        const pieceNormals = (point: THREE.Vector3) => {
          if (!normals) return [normal.x, normal.y, normal.z];
          const [la, lb, lc] = barycentricWeights(point, aP, bP, cP);
          const x = normals.getX(offset) * la + normals.getX(offset + 1) * lb + normals.getX(offset + 2) * lc;
          const y = normals.getY(offset) * la + normals.getY(offset + 1) * lb + normals.getY(offset + 2) * lc;
          const z = normals.getZ(offset) * la + normals.getZ(offset + 1) * lb + normals.getZ(offset + 2) * lc;
          const length = Math.hypot(x, y, z) || 1;
          return [x / length, y / length, z / length];
        };
        splitPieces.set(triangle, pieces.cells.map((cell) => ({
          corners: cell.corners.flatMap((corner) => [corner.x, corner.y - offsetY, corner.z]),
          normals: cell.corners.flatMap((corner) => pieceNormals(corner)),
          color: cell.solid.color,
        })));
        solid = pieces.cells[0].solid;
      }
    }
    solid ??= coveringOwnerOf(aP, bP, cP, normal, probePoint) ?? surfaceOwnerOf(probePoint, normal);
    for (let corner = 0; corner < 3; corner += 1) {
      colors[(offset + corner) * 3] = solid.color.r;
      colors[(offset + corner) * 3 + 1] = solid.color.g;
      colors[(offset + corner) * 3 + 2] = solid.color.b;
    }
  }
  new Set([...solids, ...bodies]).forEach(({ probe }) => {
    disposeBoundsTree.call(probe.geometry);
    probe.geometry.dispose();
    (probe.material as THREE.Material).dispose();
  });
  if (splitPieces.size === 0) return { colors, cut: null };

  // Rebuilt triangle by triangle: the untouched ones are copied, the cut ones become their pieces.
  const outPositions: number[] = [];
  const outNormals: number[] = [];
  const outColors: number[] = [];
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    const offset = triangle * 3;
    const pieces = splitPieces.get(triangle);
    if (!pieces) {
      for (let corner = 0; corner < 3; corner += 1) {
        outPositions.push(positions.getX(offset + corner), positions.getY(offset + corner), positions.getZ(offset + corner));
        if (normals) outNormals.push(normals.getX(offset + corner), normals.getY(offset + corner), normals.getZ(offset + corner));
        outColors.push(colors[(offset + corner) * 3], colors[(offset + corner) * 3 + 1], colors[(offset + corner) * 3 + 2]);
      }
      continue;
    }
    for (const piece of pieces) {
      const cornerCount = piece.corners.length / 3;
      for (let fan = 1; fan < cornerCount - 1; fan += 1) {
        for (const index of [0, fan, fan + 1]) {
          outPositions.push(piece.corners[index * 3], piece.corners[index * 3 + 1], piece.corners[index * 3 + 2]);
          outNormals.push(piece.normals[index * 3], piece.normals[index * 3 + 1], piece.normals[index * 3 + 2]);
          outColors.push(piece.color.r, piece.color.g, piece.color.b);
        }
      }
    }
  }
  return {
    colors: Float32Array.from(outColors),
    cut: { positions: Float32Array.from(outPositions), normals: normals ? Float32Array.from(outNormals) : null, count: splitPieces.size },
  };
}

type PartColorSolid = { probe: THREE.Mesh; box: THREE.Box3; color: THREE.Color; partKey: string; edgeGroupKey: string; order: number; mirrored: boolean };

/**
 * Compact flat AABB tree over `solids` bounding boxes so large multi-part groups (hundreds of parts, hundreds of
 * thousands of triangles) avoid scanning every solid's bounding box for every triangle. Results are sorted back to
 * original solid index order so every tie-break and face order stays bit-identical to the linear scan.
 */
class SolidBoxIndex {
  private readonly bounds: Float64Array;
  private readonly left: Int32Array;
  private readonly right: Int32Array;
  private readonly items: Int32Array;
  private readonly solidBounds: Float64Array;
  private readonly stack: Int32Array;
  private nodeCount = 0;

  constructor(solids: readonly PartColorSolid[]) {
    const n = solids.length;
    const maxNodes = Math.max(1, n * 2);
    this.bounds = new Float64Array(maxNodes * 6);
    this.left = new Int32Array(maxNodes);
    this.right = new Int32Array(maxNodes);
    this.items = Int32Array.from({ length: n }, (_, index) => index);
    this.solidBounds = new Float64Array(n * 6);
    this.stack = new Int32Array(n + 2);
    const centroids = new Float64Array(n * 3);
    for (let i = 0; i < n; i += 1) {
      const { min, max } = solids[i].box;
      const o = i * 6;
      this.solidBounds[o] = min.x;
      this.solidBounds[o + 1] = min.y;
      this.solidBounds[o + 2] = min.z;
      this.solidBounds[o + 3] = max.x;
      this.solidBounds[o + 4] = max.y;
      this.solidBounds[o + 5] = max.z;
      centroids[i * 3] = (min.x + max.x) * 0.5;
      centroids[i * 3 + 1] = (min.y + max.y) * 0.5;
      centroids[i * 3 + 2] = (min.z + max.z) * 0.5;
    }
    this.build(0, n, centroids);
  }

  private build(start: number, end: number, centroids: Float64Array): number {
    const node = this.nodeCount++;
    const bo = node * 6;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    let cMinX = Infinity, cMinY = Infinity, cMinZ = Infinity;
    let cMaxX = -Infinity, cMaxY = -Infinity, cMaxZ = -Infinity;
    for (let i = start; i < end; i += 1) {
      const idx = this.items[i];
      const so = idx * 6;
      if (this.solidBounds[so] < minX) minX = this.solidBounds[so];
      if (this.solidBounds[so + 1] < minY) minY = this.solidBounds[so + 1];
      if (this.solidBounds[so + 2] < minZ) minZ = this.solidBounds[so + 2];
      if (this.solidBounds[so + 3] > maxX) maxX = this.solidBounds[so + 3];
      if (this.solidBounds[so + 4] > maxY) maxY = this.solidBounds[so + 4];
      if (this.solidBounds[so + 5] > maxZ) maxZ = this.solidBounds[so + 5];
      const co = idx * 3;
      if (centroids[co] < cMinX) cMinX = centroids[co];
      if (centroids[co + 1] < cMinY) cMinY = centroids[co + 1];
      if (centroids[co + 2] < cMinZ) cMinZ = centroids[co + 2];
      if (centroids[co] > cMaxX) cMaxX = centroids[co];
      if (centroids[co + 1] > cMaxY) cMaxY = centroids[co + 1];
      if (centroids[co + 2] > cMaxZ) cMaxZ = centroids[co + 2];
    }
    this.bounds[bo] = minX;
    this.bounds[bo + 1] = minY;
    this.bounds[bo + 2] = minZ;
    this.bounds[bo + 3] = maxX;
    this.bounds[bo + 4] = maxY;
    this.bounds[bo + 5] = maxZ;

    const count = end - start;
    if (count <= 4) {
      this.left[node] = -1 - start;
      this.right[node] = count;
      return node;
    }
    const dx = cMaxX - cMinX;
    const dy = cMaxY - cMinY;
    const dz = cMaxZ - cMinZ;
    const axis = dx >= dy && dx >= dz ? 0 : dy >= dz ? 1 : 2;
    const midVal = axis === 0 ? (cMinX + cMaxX) * 0.5 : axis === 1 ? (cMinY + cMaxY) * 0.5 : (cMinZ + cMaxZ) * 0.5;
    let leftCursor = start;
    let rightCursor = end - 1;
    while (leftCursor <= rightCursor) {
      if (centroids[this.items[leftCursor] * 3 + axis] < midVal) leftCursor += 1;
      else {
        const tmp = this.items[leftCursor];
        this.items[leftCursor] = this.items[rightCursor];
        this.items[rightCursor] = tmp;
        rightCursor -= 1;
      }
    }
    let split = leftCursor;
    if (split === start || split === end) split = (start + end) >> 1;
    this.left[node] = this.build(start, split, centroids);
    this.right[node] = this.build(split, end, centroids);
    return node;
  }

  queryBox(minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, out: number[]): void {
    out.length = 0;
    const { bounds, left, right, items, solidBounds, stack } = this;
    let sp = 1;
    stack[0] = 0;
    while (sp > 0) {
      const node = stack[--sp];
      const bo = node * 6;
      if (maxX < bounds[bo] || minX > bounds[bo + 3] || maxY < bounds[bo + 1] || minY > bounds[bo + 4] || maxZ < bounds[bo + 2] || minZ > bounds[bo + 5]) continue;
      const l = left[node];
      if (l < 0) {
        const start = -1 - l;
        const end = start + right[node];
        for (let i = start; i < end; i += 1) {
          const idx = items[i];
          const so = idx * 6;
          if (maxX < solidBounds[so] || minX > solidBounds[so + 3] || maxY < solidBounds[so + 1] || minY > solidBounds[so + 4] || maxZ < solidBounds[so + 2] || minZ > solidBounds[so + 5]) continue;
          out.push(idx);
        }
      } else {
        stack[sp++] = right[node];
        stack[sp++] = l;
      }
    }
    // Insertion sort preserves ascending solid index order with zero allocations (typically 1-4 hits).
    for (let i = 1; i < out.length; i += 1) {
      const value = out[i];
      let j = i - 1;
      while (j >= 0 && out[j] > value) {
        out[j + 1] = out[j];
        j -= 1;
      }
      out[j + 1] = value;
    }
  }

  queryPoint(x: number, y: number, z: number, margin: number, out: number[]): void {
    this.queryBox(x - margin, y - margin, z - margin, x + margin, y + margin, z + margin, out);
  }
}

type Point2 = [number, number];

/** Weights of a point in the plane of a triangle, for the corners a, b and c. */
function barycentricWeights(point: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): [number, number, number] {
  const triangle = new THREE.Triangle(a, b, c);
  const target = new THREE.Vector3();
  triangle.getBarycoord(point, target);
  return [target.x, target.y, target.z];
}

function polygonArea(polygon: Point2[]) {
  let area = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const [x1, y1] = polygon[index];
    const [x2, y2] = polygon[(index + 1) % polygon.length];
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) / 2;
}

/** A convex polygon cut by the line through (px, py) and (qx, qy). Corners on the line belong to both halves. */
function splitConvexPolygon(polygon: Point2[], px: number, py: number, qx: number, qy: number, tolerance: number): [Point2[], Point2[]] {
  const length = Math.hypot(qx - px, qy - py);
  const side = (point: Point2) => ((qx - px) * (point[1] - py) - (qy - py) * (point[0] - px)) / length;
  const left: Point2[] = [];
  const right: Point2[] = [];
  for (let index = 0; index < polygon.length; index += 1) {
    const from = polygon[index];
    const to = polygon[(index + 1) % polygon.length];
    const fromSide = side(from);
    const toSide = side(to);
    if (fromSide >= -tolerance) left.push(from);
    if (fromSide <= tolerance) right.push(from);
    if ((fromSide > tolerance && toSide < -tolerance) || (fromSide < -tolerance && toSide > tolerance)) {
      const t = fromSide / (fromSide - toSide);
      const crossing: Point2 = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
      left.push(crossing);
      right.push(crossing);
    }
  }
  return [left, right];
}

// Safety limits for one triangle. Only the outline of each part's faces cuts, and only where it crosses the triangle
// (Issue #2212: a round part has many short edges, and every inner edge of its faces used to count as well).
const PART_COLOR_CELL_LIMIT = 4096;
const PART_COLOR_LINE_LIMIT = 256;

/** Whether the segment p-q reaches into the triangle (corners t). */
function segmentReachesTriangle(p: Point2, q: Point2, t: [Point2, Point2, Point2], tolerance: number) {
  const cross = (o: Point2, u: Point2, v: Point2) => (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0]);
  const area = cross(t[0], t[1], t[2]);
  const sign = Math.sign(area) || 1;
  const insideTriangle = (point: Point2) => [0, 1, 2].every((index) => sign * cross(t[index], t[(index + 1) % 3], point) >= -tolerance);
  if (insideTriangle(p) || insideTriangle(q)) return true;
  for (let index = 0; index < 3; index += 1) {
    const a = t[index];
    const b = t[(index + 1) % 3];
    const d1 = cross(p, q, a);
    const d2 = cross(p, q, b);
    const d3 = cross(a, b, p);
    const d4 = cross(a, b, q);
    if (((d1 > tolerance && d2 < -tolerance) || (d1 < -tolerance && d2 > tolerance)) && ((d3 > tolerance && d4 < -tolerance) || (d3 < -tolerance && d4 > tolerance))) return true;
  }
  return false;
}

/** The most borders of parts one triangle is cut along; with more it keeps one colour. */
const PART_BORDER_LIMIT = 2048;

/** Whether the segment p-q runs through a convex polygon turned to the left, further than `margin` inside its sides. */
function segmentRunsThrough(p: Point2, q: Point2, polygon: Point2[], margin: number) {
  let start = 0;
  let end = 1;
  for (let index = 0; index < polygon.length; index += 1) {
    const [ax, ay] = polygon[index];
    const [bx, by] = polygon[(index + 1) % polygon.length];
    const length = Math.hypot(bx - ax, by - ay);
    if (length < 1e-9) continue;
    const from = ((bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax)) / length - margin;
    const to = ((bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax)) / length - margin;
    if (from <= 0 && to <= 0) return false;
    if (from < 0) start = Math.max(start, from / (from - to));
    else if (to < 0) end = Math.min(end, from / (from - to));
  }
  return start < end;
}

/**
 * Where a part's face runs through the plane of a triangle, the border of that part in the plane; `heights` are those of
 * the face's corners above it. A corner in the plane counts as above, for every face it belongs to, so a border along an
 * edge that lies in the plane comes from the face below it. Null for a face beside the plane or only touching it.
 */
function borderInPlane(corners: [Point2, Point2, Point2], heights: [number, number, number], tolerance: number): [Point2, Point2] | null {
  const ends: Point2[] = [];
  for (let side = 0; side < 3; side += 1) {
    const next = (side + 1) % 3;
    if (heights[side] < -tolerance === heights[next] < -tolerance) continue;
    const [below, above] = heights[side] < -tolerance ? [side, next] : [next, side];
    const share = heights[above] <= tolerance ? 1 : heights[below] / (heights[below] - heights[above]);
    ends.push([corners[below][0] + (corners[above][0] - corners[below][0]) * share, corners[below][1] + (corners[above][1] - corners[below][1]) * share]);
  }
  return ends.length === 2 && Math.hypot(ends[1][0] - ends[0][0], ends[1][1] - ends[0][1]) > 1e-9 ? [ends[0], ends[1]] : null;
}

/**
 * A piece of a triangle cut along the borders of the parts running through it: each border cuts only the pieces it runs
 * through itself, so a round part's many short borders do not cut each other's ground. Null where that gives too many.
 */
function cutAlongBorders(cell: Point2[], borders: Array<[Point2, Point2]>, margin: number, tolerance: number): Point2[][] | null {
  let pieces = [cell];
  for (const [p, q] of borders) {
    const next: Point2[][] = [];
    for (const piece of pieces) {
      if (!segmentRunsThrough(p, q, piece, margin)) {
        next.push(piece);
        continue;
      }
      const halves = splitConvexPolygon(piece, p[0], p[1], q[0], q[1], tolerance).filter((half) => half.length >= 3 && polygonArea(half) > 1e-10);
      if (halves.length === 2) next.push(...halves);
      else next.push(piece);
    }
    pieces = next;
    if (pieces.length > PART_COLOR_CELL_LIMIT) return null;
  }
  return pieces;
}

/** A strip narrower than this (mm) in another colour is nothing to see or print. */
const PART_COLOR_STRIP = 0.02;

/**
 * Whether the pieces of a triangle show more than one colour. The mesh of a round part and the group's do not lie on
 * each other to a hair, and where two parts meet that leaves strips of some thousandths of a millimetre in the other's
 * colour: a triangle with nothing else on it is not cut.
 */
function severalColorsShow(pieces: Array<{ piece: Point2[]; solid: PartColorSolid }>, triangle: Point2[]): boolean {
  if (pieces.length < 2 || pieces.every(({ solid }) => solid.color.equals(pieces[0].solid.color))) return false;
  const sidesOf = (polygon: Point2[]) => polygon.map(([x, y], index) => Math.hypot(polygon[(index + 1) % polygon.length][0] - x, polygon[(index + 1) % polygon.length][1] - y));
  // About how wide a long piece is: its area by half the way round it.
  const widthOf = (polygon: Point2[]) => (2 * polygonArea(polygon)) / Math.max(1e-9, sidesOf(polygon).reduce((sum, side) => sum + side, 0));
  // A triangle can be narrow itself, one of a small hole's many sides.
  const strip = Math.min(PART_COLOR_STRIP, widthOf(triangle) / 4);
  const longest = Math.max(...sidesOf(triangle));
  const colors: Array<{ color: THREE.Color; area: number; shows: boolean }> = [];
  for (const { piece, solid } of pieces) {
    let entry = colors.find(({ color }) => color.equals(solid.color));
    if (!entry) colors.push(entry = { color: solid.color, area: 0, shows: false });
    entry.area += polygonArea(piece);
    entry.shows ||= widthOf(piece) >= strip;
  }
  // Many narrow pieces beside each other, along a round part's border, are seen together.
  return colors.filter(({ area, shows }) => shows || area >= strip * longest).length > 1;
}

/**
 * Cuts one triangle of the merged mesh along the edges of every part face lying in the same plane, facing the same
 * way. Each piece then sits wholly inside or outside each of those faces, so one colour is true for all of it.
 *
 * Ground with no such face under it is the wall of a cut: a hole made it, in every part it goes through. That ground is
 * cut where the parts' own surfaces run through its plane, and each piece has the colour of the part it lies in
 * (`wallOwner`). Without it the wall of a window through boards of two colours was in two long triangles, each in the
 * colour found at its middle (Tournesol01 on PR #2758).
 *
 * Returns null when no part other than the triangle's own colour shares its plane (nothing to cut), a `uniform`
 * part when every piece comes out as the same part, and otherwise the pieces with their colours.
 */
function splitTriangleByPartFaces(
  solids: PartColorSolid[],
  boxIndex: SolidBoxIndex | null,
  reachHits: number[],
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  normal: THREE.Vector3,
  planeTolerance: number,
  triangleBox: THREE.Box3,
  e1: THREE.Vector3,
  e2: THREE.Vector3,
  rel: THREE.Vector3,
  stableOrder: (left: PartColorSolid, right: PartColorSolid) => number,
  fallbackOwner: (point: THREE.Vector3) => PartColorSolid,
  wallOwner: (point: THREE.Vector3) => PartColorSolid | null,
): { uniform?: PartColorSolid; cells: Array<{ corners: THREE.Vector3[]; solid: PartColorSolid }> } | null {
  const minX = Math.min(a.x, b.x, c.x) - planeTolerance;
  const minY = Math.min(a.y, b.y, c.y) - planeTolerance;
  const minZ = Math.min(a.z, b.z, c.z) - planeTolerance;
  const maxX = Math.max(a.x, b.x, c.x) + planeTolerance;
  const maxY = Math.max(a.y, b.y, c.y) + planeTolerance;
  const maxZ = Math.max(a.z, b.z, c.z) + planeTolerance;
  // Cheap exit: a triangle only one part reaches has nothing to share.
  if (boxIndex) {
    boxIndex.queryBox(minX, minY, minZ, maxX, maxY, maxZ, reachHits);
    if (reachHits.length < 2) return null;
  } else {
    reachHits.length = 0;
    for (let i = 0; i < solids.length; i += 1) {
      const box = solids[i].box;
      if (maxX >= box.min.x && minX <= box.max.x && maxY >= box.min.y && minY <= box.max.y && maxZ >= box.min.z && minZ <= box.max.z) reachHits.push(i);
    }
    if (reachHits.length < 2) return null;
  }
  // Drop solids whose AABB stays outside or merely touches one of the triangle's edges: they can neither cover
  // an interior point nor cut the triangle, avoiding BVH shapecasts on adjacent grid parts.
  const lineTolerance = planeTolerance * 0.01;
  const e0x = b.x - a.x, e0y = b.y - a.y, e0z = b.z - a.z;
  const e1x = c.x - b.x, e1y = c.y - b.y, e1z = c.z - b.z;
  const e2x = a.x - c.x, e2y = a.y - c.y, e2z = a.z - c.z;
  let m0x = normal.y * e0z - normal.z * e0y;
  let m0y = normal.z * e0x - normal.x * e0z;
  let m0z = normal.x * e0y - normal.y * e0x;
  let m1x = normal.y * e1z - normal.z * e1y;
  let m1y = normal.z * e1x - normal.x * e1z;
  let m1z = normal.x * e1y - normal.y * e1x;
  let m2x = normal.y * e2z - normal.z * e2y;
  let m2y = normal.z * e2x - normal.x * e2z;
  let m2z = normal.x * e2y - normal.y * e2x;
  const l0 = Math.hypot(m0x, m0y, m0z);
  const l1 = Math.hypot(m1x, m1y, m1z);
  const l2 = Math.hypot(m2x, m2y, m2z);
  if (l0 > 1e-9 && l1 > 1e-9 && l2 > 1e-9) {
    m0x /= l0; m0y /= l0; m0z /= l0;
    m1x /= l1; m1y /= l1; m1z /= l1;
    m2x /= l2; m2y /= l2; m2z /= l2;
    const d0 = m0x * a.x + m0y * a.y + m0z * a.z + lineTolerance;
    const d1 = m1x * b.x + m1y * b.y + m1z * b.z + lineTolerance;
    const d2 = m2x * c.x + m2y * c.y + m2z * c.z + lineTolerance;
    let kept = 0;
    for (let i = 0; i < reachHits.length; i += 1) {
      const idx = reachHits[i];
      const { min, max } = solids[idx].box;
      if ((m0x >= 0 ? max.x : min.x) * m0x + (m0y >= 0 ? max.y : min.y) * m0y + (m0z >= 0 ? max.z : min.z) * m0z <= d0) continue;
      if ((m1x >= 0 ? max.x : min.x) * m1x + (m1y >= 0 ? max.y : min.y) * m1y + (m1z >= 0 ? max.z : min.z) * m1z <= d1) continue;
      if ((m2x >= 0 ? max.x : min.x) * m2x + (m2y >= 0 ? max.y : min.y) * m2y + (m2z >= 0 ? max.z : min.z) * m2z <= d2) continue;
      reachHits[kept++] = idx;
    }
    reachHits.length = kept;
    if (kept < 2) return null;
  }

  triangleBox.min.set(minX, minY, minZ);
  triangleBox.max.set(maxX, maxY, maxZ);

  e1.subVectors(b, a).normalize();
  e2.crossVectors(normal, e1);
  const project = (point: THREE.Vector3): Point2 => {
    rel.subVectors(point, a);
    return [rel.dot(e1), rel.dot(e2)];
  };
  const lift = (point: Point2) => a.clone().addScaledVector(e1, point[0]).addScaledVector(e2, point[1]);

  const faces: Array<{ solid: PartColorSolid; corners: [Point2, Point2, Point2] }> = [];
  // The parts' borders in the plane, where they run through the triangle and not only along its sides.
  const borders: Array<[Point2, Point2]> = [];
  let borderOverflow = false;
  const cornerA = project(a);
  const cornerB = project(b);
  const cornerC = project(c);
  const corner = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  for (let i = 0; i < reachHits.length; i += 1) {
    const solid = solids[reachHits[i]];
    const tree = solid.probe.geometry.boundsTree as MeshBVH | undefined;
    if (!tree) continue;
    tree.shapecast({
      intersectsBounds: (box) => box.intersectsBox(triangleBox),
      intersectsTriangle: (triangle) => {
        const heightA = corner.copy(triangle.a).sub(a).dot(normal);
        const heightB = corner.copy(triangle.b).sub(a).dot(normal);
        const heightC = corner.copy(triangle.c).sub(a).dot(normal);
        const highest = Math.max(heightA, heightB, heightC);
        const lowest = Math.min(heightA, heightB, heightC);
        if (highest < -planeTolerance || lowest > planeTolerance) return false;
        if (lowest < -planeTolerance) {
          if (!borderOverflow) {
            const border = borderInPlane([project(triangle.a), project(triangle.b), project(triangle.c)], [heightA, heightB, heightC], planeTolerance);
            if (border && segmentRunsThrough(border[0], border[1], [cornerA, cornerB, cornerC], planeTolerance)) {
              borders.push(border);
              if (borders.length > PART_BORDER_LIMIT) borderOverflow = true;
            }
          }
          return false;
        }
        if (highest > planeTolerance) return false;
        triangle.getNormal(faceNormal);
        if (solid.mirrored) faceNormal.negate();
        if (faceNormal.dot(normal) < 0.999) return false;
        faces.push({ solid, corners: [project(triangle.a), project(triangle.b), project(triangle.c)] });
        return false;
      },
    });
  }
  const shared = new Set(faces.map((face) => face.solid)).size > 1;
  if (!shared && (borders.length === 0 || borderOverflow)) return null;

  let cells: Point2[][] = [[cornerA, cornerB, cornerC]];
  const cuts = new Set<string>();
  // An edge two faces of the same part share lies inside that part's ground and changes no colour: only the outline
  // of each part's faces cuts, and only where it reaches the triangle.
  const edgeKey = (solid: PartColorSolid, p: Point2, q: Point2) => {
    const [first, second] = p[0] < q[0] || (p[0] === q[0] && p[1] <= q[1]) ? [p, q] : [q, p];
    return `${solid.edgeGroupKey}|${first[0].toFixed(5)},${first[1].toFixed(5)}|${second[0].toFixed(5)},${second[1].toFixed(5)}`;
  };
  const edgeUses = new Map<string, number>();
  for (const face of faces) {
    for (let index = 0; index < 3; index += 1) {
      const key = edgeKey(face.solid, face.corners[index], face.corners[(index + 1) % 3]);
      edgeUses.set(key, (edgeUses.get(key) ?? 0) + 1);
    }
  }
  const triangle2: [Point2, Point2, Point2] = [cornerA, cornerB, cornerC];
  for (const face of faces) {
    for (let index = 0; index < 3; index += 1) {
      if ((edgeUses.get(edgeKey(face.solid, face.corners[index], face.corners[(index + 1) % 3])) ?? 0) > 1) continue;
      if (!segmentReachesTriangle(face.corners[index], face.corners[(index + 1) % 3], triangle2, lineTolerance)) continue;
      const [px, py] = face.corners[index];
      const [qx, qy] = face.corners[(index + 1) % 3];
      const length = Math.hypot(qx - px, qy - py);
      if (length < 1e-9) continue;
      // The same line comes from every face that shares the edge: cut once.
      let nx = -(qy - py) / length;
      let ny = (qx - px) / length;
      if (nx < -1e-9 || (Math.abs(nx) <= 1e-9 && ny < 0)) { nx = -nx; ny = -ny; }
      const key = `${Math.round(nx * 1e4)}:${Math.round(ny * 1e4)}:${Math.round((nx * px + ny * py) * 1e3)}`;
      if (cuts.has(key)) continue;
      cuts.add(key);
      if (cuts.size > PART_COLOR_LINE_LIMIT) return null;
      const next: Point2[][] = [];
      for (const cell of cells) {
        const [left, right] = splitConvexPolygon(cell, px, py, qx, qy, lineTolerance);
        const halves = [left, right].filter((half) => half.length >= 3 && polygonArea(half) > 1e-10);
        // A cell the line only touches stays as it was.
        if (halves.length === 2) next.push(...halves);
        else next.push(cell);
      }
      cells = next;
      if (cells.length > PART_COLOR_CELL_LIMIT) return null;
    }
  }

  const inside = (point: Point2, face: [Point2, Point2, Point2]) => {
    let sign = 0;
    for (let index = 0; index < 3; index += 1) {
      const [px, py] = face[index];
      const [qx, qy] = face[(index + 1) % 3];
      const cross = (qx - px) * (point[1] - py) - (qy - py) * (point[0] - px);
      if (Math.abs(cross) < 1e-12) continue;
      if (sign === 0) sign = Math.sign(cross);
      else if (Math.sign(cross) !== sign) return false;
    }
    return true;
  };
  const centreOf = (cell: Point2[]) => {
    const centre: Point2 = [0, 0];
    for (const point of cell) { centre[0] += point[0] / cell.length; centre[1] += point[1] / cell.length; }
    return centre;
  };
  const firstOf = (owners: PartColorSolid[]) => owners.reduce((best, candidate) => (stableOrder(candidate, best) < 0 ? candidate : best));
  const facesAt = (centre: Point2) => faces.filter((face) => inside(centre, face.corners)).map((face) => face.solid);
  const owners = cells.map((cell) => facesAt(centreOf(cell)));
  // Ground without a face of a part under it is a cut's wall. A part's own ground through and through has none.
  const wall = borders.length > 0 && !borderOverflow && owners.some((list) => list.length === 0);
  const walled = wall ? cells.flatMap((cell) => (cutAlongBorders(cell, borders, planeTolerance, lineTolerance) ?? [cell]).map((piece) => {
    const centre = centreOf(piece);
    const middle = lift(centre);
    // Beside a wall a part's own face can lie flush with it, over a part the cut went through: the first of them has it.
    const inWall = wallOwner(middle);
    const there = inWall ? [...facesAt(centre), inWall] : facesAt(centre);
    return { piece, solid: there.length > 0 ? firstOf(there) : fallbackOwner(middle) };
  })) : [];
  const divided = severalColorsShow(walled, [cornerA, cornerB, cornerC]);
  if (!shared && !divided) return null;
  const owned = divided
    ? walled.map(({ piece, solid }) => ({ corners: piece.map(lift), solid }))
    : cells.map((cell, index) => ({ corners: cell.map(lift), solid: owners[index].length > 0 ? firstOf(owners[index]) : fallbackOwner(lift(centreOf(cell))) }));
  const first = owned[0].solid;
  if (owned.every((cell) => cell.solid === first || cell.solid.color.equals(first.color))) return { uniform: first, cells: owned };
  return { cells: owned };
}
