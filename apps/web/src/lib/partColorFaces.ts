import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree, type MeshBVH } from "three-mesh-bvh";
import { ownerCoveringTriangle } from "@/lib/partColorCover";

/**
 * Which part of a cut group each triangle of its mesh belongs to, for its colour: the slow half of the view's coloured
 * mesh (getPartColoredMeshGeometry in viewportShapeObjects.ts), apart from it so that it can run in the geometry worker.
 */

/**
 * The surface of a part, or of one colour of it, in the frame of the group's mesh: three corners a triangle. `groups` are
 * its geometry's: the search tree is built by them, and the order it finds faces in decides how a shared face is divided.
 */
export type PartColorSource = { positions: Float32Array; groups: { start: number; count: number; materialIndex?: number }[]; color: [number, number, number]; partKey: string; order: number; mirrored: boolean };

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

export function partColorFaces({ positions: meshPositions, normals: meshNormals, offsetY, sources }: PartColorInput): PartColorFaces {
  if (sources.length === 0) return { colors: new Float32Array(meshPositions.length), cut: null };
  const solids = sources.map(partColorSolid);
  const positions = new THREE.BufferAttribute(meshPositions, 3);
  const triangleCount = Math.floor(positions.count / 3);
  const colors = new Float32Array(positions.count * 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const edge = new THREE.Vector3();
  const probePoint = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const size = new THREE.Box3().setFromBufferAttribute(positions).getSize(new THREE.Vector3()).length();
  const inset = Math.min(0.05, Math.max(1e-4, size * 1e-4));
  // When the same ground belongs to several parts (faces lying flush on top of each other), the part higher in the
  // Objects list wins, as the 3MF export decides it (Issue #2212). Selection order is deliberately not a colour rule.
  const stablePartOrder = (left: (typeof solids)[number], right: (typeof solids)[number]) => left.order - right.order;
  // The solids are listed in part order already (a part's own pieces after one another), and a stable sort kept that
  // order: the first one that holds the point is the one sorting picked, without casting rays through the rest.
  const insideOf = (point: THREE.Vector3) => solids.find((solid) => {
    if (!solid.box.containsPoint(point)) return false;
    raycaster.set(point, PART_COLOR_PROBE_DIRECTION);
    return raycaster.intersectObject(solid.probe, false).length % 2 === 1;
  }) ?? null;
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
  const surfaceOwnerOf = (point: THREE.Vector3, faceNormal: THREE.Vector3) => {
    surfaceOrigin.copy(point).addScaledVector(faceNormal, probeOffset);
    surfaceRay.set(surfaceOrigin, surfaceDirection.copy(faceNormal).negate());
    let best: (typeof solids)[number] | null = null;
    let bestError = Number.POSITIVE_INFINITY;
    for (const solid of solids) {
      if (!solid.box.containsPoint(point) && solid.box.distanceToPoint(point) > surfaceBoxMargin) continue;
      // Only faces turned the same way give a surface here: a part standing on a floor has its underside in the floor's
      // plane, and it coloured the whole long floor triangle running past it (Tournesol01 on PR #2758). Culled in the
      // search itself, so a part's back face just in front does not hide its own right face behind it.
      const material = solid.probe.material as THREE.MeshBasicMaterial;
      material.side = solid.mirrored ? THREE.BackSide : THREE.FrontSide;
      const hit = surfaceRay.intersectObject(solid.probe, false)[0];
      material.side = THREE.DoubleSide;
      if (!hit) continue;
      const error = Math.abs(hit.distance - probeOffset);
      if (error < bestError - 1e-7 || (Math.abs(error - bestError) <= 1e-7 && best && stablePartOrder(solid, best) < 0)) {
        best = solid;
        bestError = error;
      }
    }
    // A genuine contributor should have a source surface at the output triangle. If mesh tolerances
    // prevent that match, fall back to a stable geometric probe rather than source triangle IDs.
    return best && bestError <= surfaceMatch ? best : insideOf(surfaceInside.copy(point).addScaledVector(faceNormal, -inset)) ?? nearestTo(point);
  };
  // A triangle whose middle lies in several parts can still reach ground that only one of them covers: the kernel
  // joins flush faces and lays long triangles across the overlap and one part's own ground (Issue #2212). The part
  // that covers the whole triangle owns it; points spread over the triangle tell which one does.
  const coveringOwnerOf = (pa: THREE.Vector3, pb: THREE.Vector3, pc: THREE.Vector3, faceNormal: THREE.Vector3, centre: THREE.Vector3) => {
    const inner = centre.clone().addScaledVector(faceNormal, -inset);
    // Fewer than two boxes hold the point (most faces of a group): no rays are cast, the answer is no.
    let boxes = 0;
    for (const solid of solids) if (solid.box.containsPoint(inner)) boxes += 1;
    if (boxes < 2) return null;
    const candidates = solids.filter((solid) => {
      if (!solid.box.containsPoint(inner)) return false;
      raycaster.set(inner, PART_COLOR_PROBE_DIRECTION);
      return raycaster.intersectObject(solid.probe, false).length % 2 === 1;
    });
    if (candidates.length < 2) return null;
    return ownerCoveringTriangle(candidates, pa, pb, pc, faceNormal, inset, raycaster, stablePartOrder);
  };
  const planeTolerance = Math.max(1e-3, size * 2e-5);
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
    // triangle cannot be right there: cut it along the edges of those faces first.
    aP.copy(a); aP.y += offsetY;
    bP.copy(b); bP.y += offsetY;
    cP.copy(c); cP.y += offsetY;
    let solid: PartColorSolid | null = null;
    if (solids.length > 1) {
      const pieces = splitTriangleByPartFaces(solids, aP, bP, cP, normal, planeTolerance, triangleBox, e1, e2, rel, stablePartOrder, (point) => surfaceOwnerOf(point, normal));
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
  solids.forEach(({ probe }) => {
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

/**
 * Cuts one triangle of the merged mesh along the edges of every part face lying in the same plane, facing the same
 * way. Each piece then sits wholly inside or outside each of those faces, so one colour is true for all of it.
 * Returns null when no part other than the triangle's own colour shares its plane (nothing to cut), a `uniform`
 * part when every piece comes out as the same part, and otherwise the pieces with their colours.
 */
function splitTriangleByPartFaces(
  solids: PartColorSolid[],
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
): { uniform?: PartColorSolid; cells: Array<{ corners: THREE.Vector3[]; solid: PartColorSolid }> } | null {
  triangleBox.setFromPoints([a, b, c]).expandByScalar(planeTolerance);
  // Cheap exit: a triangle only one part reaches has nothing to share.
  const reaching = solids.filter((solid) => solid.box.intersectsBox(triangleBox));
  if (reaching.length < 2) return null;

  e1.subVectors(b, a).normalize();
  e2.crossVectors(normal, e1);
  const project = (point: THREE.Vector3): Point2 => {
    rel.subVectors(point, a);
    return [rel.dot(e1), rel.dot(e2)];
  };
  const lift = (point: Point2) => a.clone().addScaledVector(e1, point[0]).addScaledVector(e2, point[1]);

  const faces: Array<{ solid: PartColorSolid; corners: [Point2, Point2, Point2] }> = [];
  const corner = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  for (const solid of reaching) {
    const tree = solid.probe.geometry.boundsTree as MeshBVH | undefined;
    if (!tree) continue;
    tree.shapecast({
      intersectsBounds: (box) => box.intersectsBox(triangleBox),
      intersectsTriangle: (triangle) => {
        triangle.getNormal(faceNormal);
        if (solid.mirrored) faceNormal.negate();
        if (faceNormal.dot(normal) < 0.999) return false;
        for (const vertex of [triangle.a, triangle.b, triangle.c]) {
          corner.copy(vertex).sub(a);
          if (Math.abs(corner.dot(normal)) > planeTolerance) return false;
        }
        faces.push({ solid, corners: [project(triangle.a), project(triangle.b), project(triangle.c)] });
        return false;
      },
    });
  }
  if (new Set(faces.map((face) => face.solid)).size < 2) return null;

  const cornerA = project(a);
  const cornerB = project(b);
  const cornerC = project(c);
  let cells: Point2[][] = [[cornerA, cornerB, cornerC]];
  const cuts = new Set<string>();
  const lineTolerance = planeTolerance * 0.01;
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
  const owned = cells.map((cell) => {
    const centre: Point2 = [0, 0];
    for (const point of cell) { centre[0] += point[0] / cell.length; centre[1] += point[1] / cell.length; }
    const owners = faces.filter((face) => inside(centre, face.corners)).map((face) => face.solid);
    const solid = owners.length > 0 ? owners.reduce((best, candidate) => (stableOrder(candidate, best) < 0 ? candidate : best)) : fallbackOwner(lift(centre));
    return { corners: cell.map(lift), solid };
  });
  const first = owned[0].solid;
  if (owned.every((cell) => cell.solid === first || cell.solid.color.equals(first.color))) return { uniform: first, cells: owned };
  return { cells: owned };
}
