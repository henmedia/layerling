import * as THREE from "three";
import { quaternionForShape } from "@/lib/geometryRotation";
import { canonicalizeShape, mirrorSign, normalizeDegrees, shapeDepth, shapeHasExtrudeDeform, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { triangleGraph } from "@/lib/roundFaceAxis";

export type PivotPoint = { x: number; y: number; z: number };

/**
 * The triangle a click landed on, among `positions` (world triangles, nine numbers each): the
 * one nearest to `point` of those that face `normal`, either way round; -1 when none does, or
 * when the nearest lies farther than `within`.
 */
export function nearestFaceTriangle(positions: ArrayLike<number>, point: PivotPoint, normal: PivotPoint, within = Infinity) {
  const triangleCount = Math.floor(positions.length / 9);
  const n = new THREE.Vector3(normal.x, normal.y, normal.z);
  if (triangleCount === 0 || n.lengthSq() < 1e-12) return -1;
  n.normalize();

  const p = new THREE.Vector3(point.x, point.y, point.z);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const triangle = new THREE.Triangle();
  const closest = new THREE.Vector3();
  const edgeAB = new THREE.Vector3();
  const edgeAC = new THREE.Vector3();
  const triangleNormal = new THREE.Vector3();
  let hit = -1;
  let hitDistance = Infinity;
  for (let index = 0; index < triangleCount; index += 1) {
    const o = index * 9;
    a.set(positions[o], positions[o + 1], positions[o + 2]);
    b.set(positions[o + 3], positions[o + 4], positions[o + 5]);
    c.set(positions[o + 6], positions[o + 7], positions[o + 8]);
    edgeAB.subVectors(b, a);
    edgeAC.subVectors(c, a);
    triangleNormal.crossVectors(edgeAB, edgeAC);
    if (triangleNormal.lengthSq() < 1e-18) continue;
    // The pick's normal and the winding of the mesh may disagree in sign; the plane is what counts.
    if (Math.abs(triangleNormal.normalize().dot(n)) < 0.999) continue;
    triangle.set(a, b, c);
    const distance = triangle.closestPointToPoint(p, closest).distanceTo(p);
    if (distance < hitDistance) {
      hitDistance = distance;
      hit = index;
    }
  }
  return hitDistance <= within ? hit : -1;
}

/** How far a point on a part's drawn face may lie from the group's joined face and still be on it, in mm. */
export const JOINED_FACE_REACH = 0.01;

/**
 * The pivot a click on a group sets once its parts are joined: the middle of the joined face it hit
 * (`face`, in world space), or `drawn`, the drawn face's, when the joined body has no face there.
 */
export function pivotAfterJoin(drawn: PivotPoint, face: { point: PivotPoint; normal: PivotPoint }, joined: ArrayLike<number>) {
  const triangle = nearestFaceTriangle(joined, face.point, face.normal, JOINED_FACE_REACH);
  return (triangle < 0 ? null : planarFaceCentroid(joined, triangle)) ?? drawn;
}

/**
 * The centre of the flat face a click landed on.
 *
 * `positions` holds world-space triangles, nine numbers per triangle, and
 * `hitTriangle` is the one under the pointer. The face is every triangle that
 * lies in the same plane as the hit and hangs together with it over edges;
 * its area-weighted centre is returned. On the round end of a pipe
 * that is the pipe's axis - the point a bend has to turn around to keep its
 * end where it was. Connectivity matters: both ends of a U-bend lie in one
 * plane, and averaging them would land between the two pipes.
 *
 * On a curved surface the "face" is a single facet, so the result is simply a
 * point next to the click. Returns null for a degenerate hit triangle.
 */
export function planarFaceCentroid(positions: ArrayLike<number>, hitTriangle: number): PivotPoint | null {
  const face = planarFaceTriangles(positions, hitTriangle);
  if (!face) return null;
  return planarFaceCentroidOf(positions, face);
}

/** The centre of area of a face already found, so a caller that has it does not search the mesh for it again. */
export function planarFaceCentroidOf(positions: ArrayLike<number>, face: { triangles: number[]; areas: ArrayLike<number> }): PivotPoint | null {
  let weight = 0;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  face.triangles.forEach((triangle) => {
    const o = triangle * 9;
    const area = face.areas[triangle];
    weight += area;
    cx += area * (positions[o] + positions[o + 3] + positions[o + 6]) / 3;
    cy += area * (positions[o + 1] + positions[o + 4] + positions[o + 7]) / 3;
    cz += area * (positions[o + 2] + positions[o + 5] + positions[o + 8]) / 3;
  });
  // No triangle found in the hit one's own plane (a sliver of a chamfer): no middle, not a NaN pivot.
  if (!(weight > 0)) return null;
  return { x: cx / weight, y: cy / weight, z: cz / weight };
}

/**
 * The triangles of the flat face a triangle belongs to: every triangle in the
 * same plane that hangs together with it over edges, so two faces in one
 * plane that touch only at a corner are two (#2173). `areas` holds the area
 * of every triangle of the mesh, indexed like `positions`. `planeSlack` widens
 * how far a corner may lie off the hit triangle's plane.
 */
export function planarFaceTriangles(positions: ArrayLike<number>, hitTriangle: number, planeSlack = 1): { triangles: number[]; areas: Float64Array } | null {
  const triangleCount = Math.floor(positions.length / 9);
  if (hitTriangle < 0 || hitTriangle >= triangleCount) {
    return null;
  }

  // Normals, areas and the box from the graph kept for the same world corners (round 35, 8): hovering a face asked
  // for all of them again on every triangle crossed.
  const { normals, areas, extent } = triangleGraph(positions);
  if (!(areas[hitTriangle] > 0)) {
    return null;
  }

  const planeTolerance = extent * 1e-5;
  // Corners closer than this count as one; the mesh stores float32 positions.
  const weld = extent * 1e-6;
  // The plane is fitted to the triangles round the hit one rather than taken from it alone: a small triangle's float32
  // normal on a turned part can be off by a ten-thousandth, which across a plate of 200 mm moves the far side well past
  // the tolerance, so the face stopped part way and fell apart. The triangles facing its way within twenty tolerances of
  // its plane give the normal and the level, weighed by their area.
  const [hx, hy, hz, hitOffset] = fittedPlane(positions, (triangle, corner) => triangle * 3 + corner, normals, areas, hitTriangle, planeTolerance * 20);

  const coplanar = (triangle: number) => {
    if (!(areas[triangle] > 0)) return false;
    const dot = normals[triangle * 3] * hx + normals[triangle * 3 + 1] * hy + normals[triangle * 3 + 2] * hz;
    // A needle sliver's float32 normal can tilt by tens of degrees on a turned part, yet with all its corners on the
    // plane (below) it is part of the face: left out, it cuts the face in two. Only facing away rules it out.
    if (!(dot > 0)) return false;
    const o = triangle * 9;
    for (let corner = 0; corner < 9; corner += 3) {
      const distance = hx * positions[o + corner] + hy * positions[o + corner + 1] + hz * positions[o + corner + 2] - hitOffset;
      if (Math.abs(distance) > planeTolerance * planeSlack) return false;
    }
    return true;
  };

  // A corner is known by its three rounded numbers. They are kept as numbers in an open hash table, not as a text for
  // every corner; equal as the texts were: -0 is 0 (the + 0), and what is not a number equals itself.
  const cornerKeys: number[] = [];
  let cornerSlots = new Int32Array(1024).fill(-1);
  let slotMask = cornerSlots.length - 1;
  const coords: number[] = [];
  const planar: number[] = [];
  const corners: number[] = [];
  // The hit triangle's place among the plane's triangles; -1 while it is not one of them.
  let seed = -1;
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    if (!coplanar(triangle)) continue;
    if (triangle === hitTriangle) seed = planar.length;
    planar.push(triangle);
    for (let corner = 0; corner < 9; corner += 3) {
      const o = triangle * 9 + corner;
      const kx = Math.round(positions[o] / weld) + 0;
      const ky = Math.round(positions[o + 1] / weld) + 0;
      const kz = Math.round(positions[o + 2] / weld) + 0;
      let slot = cornerKeyHash(kx, ky, kz) & slotMask;
      let id = cornerSlots[slot];
      while (id !== -1) {
        const k = id * 3;
        if (sameKeyNumber(cornerKeys[k], kx) && sameKeyNumber(cornerKeys[k + 1], ky) && sameKeyNumber(cornerKeys[k + 2], kz)) break;
        slot = (slot + 1) & slotMask;
        id = cornerSlots[slot];
      }
      if (id === -1) {
        id = coords.length / 3;
        cornerSlots[slot] = id;
        cornerKeys.push(kx, ky, kz);
        coords.push(positions[o], positions[o + 1], positions[o + 2]);
        // Kept at most half full: the table doubles and every corner takes its place again.
        if ((id + 1) * 2 > slotMask) {
          cornerSlots = new Int32Array(cornerSlots.length * 2).fill(-1);
          slotMask = cornerSlots.length - 1;
          for (let known = 0; known <= id; known += 1) {
            let place = cornerKeyHash(cornerKeys[known * 3], cornerKeys[known * 3 + 1], cornerKeys[known * 3 + 2]) & slotMask;
            while (cornerSlots[place] !== -1) place = (place + 1) & slotMask;
            cornerSlots[place] = known;
          }
        }
      }
      corners.push(id);
    }
  }
  // The face grows over shared corners from the hit triangle, each corner looked at once with all the triangles of the
  // plane round it. Where they make one fan at every corner, what it reached hangs together over edges; when another
  // triangle of the plane meets its box, the plane's other triangles are sorted against it, for those a T-junction joins
  // to it.
  // The plane fitted round the hit triangle left that triangle itself out: grown from another one, the face would be a
  // stranger's of the same plane, or nothing at all. The hit triangle stands for the face then, on its own plane.
  if (seed < 0) return { triangles: [hitTriangle], areas };
  const cornerCount = coords.length / 3;
  const { roundStart, round } = trianglesAtCorners(corners, cornerCount);
  const coordOf = (id: number, axis: number) => coords[id * 3 + axis];
  const inFace = new Uint8Array(planar.length);
  const cornerSeen = new Uint8Array(cornerCount);
  const endSeen = new Int32Array(cornerCount).fill(-1);
  const face = [seed];
  inFace[seed] = 1;
  const low = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const high = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  let split = false;
  for (let next = 0; next < face.length && !split; next += 1) {
    for (let step = 0; step < 3; step += 1) {
      const id = corners[face[next] * 3 + step];
      if (cornerSeen[id]) continue;
      cornerSeen[id] = 1;
      for (let axis = 0; axis < 3; axis += 1) {
        low[axis] = Math.min(low[axis], coords[id * 3 + axis]);
        high[axis] = Math.max(high[axis], coords[id * 3 + axis]);
      }
      const fan = round.subarray(roundStart[id], roundStart[id + 1]);
      let ends = 0;
      for (const place of fan) {
        if (!inFace[place]) {
          inFace[place] = 1;
          face.push(place);
        }
        for (let side = 0; side < 3; side += 1) {
          const end = corners[place * 3 + side];
          if (end === id || endSeen[end] === id) continue;
          endSeen[end] = id;
          ends += 1;
        }
      }
      // A fan that closes round its corner has as many far ends as triangles; at a corner of the rim it has more.
      if (!split && ends > fan.length) split = !oneFan(id, fan, ends, corners, coordOf, planeTolerance);
    }
  }
  if (split) {
    const faceOf = joinedOverEdges(corners, coords, [hx, hy, hz], planeTolerance);
    return { triangles: planar.filter((_, place) => faceOf[place] === faceOf[seed]), areas };
  }
  const others: number[] = [];
  for (let place = 0; place < planar.length; place += 1) if (!inFace[place]) others.push(place);
  const meetsBox = (place: number) => {
    for (let axis = 0; axis < 3; axis += 1) {
      let min = Number.POSITIVE_INFINITY;
      let max = Number.NEGATIVE_INFINITY;
      for (let corner = 0; corner < 3; corner += 1) {
        min = Math.min(min, coords[corners[place * 3 + corner] * 3 + axis]);
        max = Math.max(max, coords[corners[place * 3 + corner] * 3 + axis]);
      }
      if (min > high[axis] + planeTolerance || max < low[axis] - planeTolerance) return false;
    }
    return true;
  };
  if (others.some(meetsBox)) {
    const sorted = joinedAcross(face, others, (place, corner) => corners[place * 3 + corner], coordOf, [hx, hy, hz], planeTolerance);
    others.forEach((place, index) => {
      if (sorted[index] === -1) inFace[place] = 1;
    });
  }
  return { triangles: planar.filter((_, place) => inFace[place]), areas };
}

/**
 * The plane through a triangle and the others facing its way (within about 0.8 degrees) whose middles lie within `reach`
 * of its plane: their normals and middles averaged by area. `vertexOf` gives a triangle's corner as an index into
 * `positions` (three numbers each). Returns the normal and its offset from the origin.
 */
export function fittedPlane(positions: ArrayLike<number>, vertexOf: (triangle: number, corner: number) => number, normals: Float64Array, areas: Float64Array, hit: number, reach: number): [number, number, number, number] {
  const nx = normals[hit * 3];
  const ny = normals[hit * 3 + 1];
  const nz = normals[hit * 3 + 2];
  const ha = vertexOf(hit, 0) * 3;
  const hb = vertexOf(hit, 1) * 3;
  const hc = vertexOf(hit, 2) * 3;
  const level = nx * positions[ha] + ny * positions[ha + 1] + nz * positions[ha + 2];
  const fit = (rx: number, ry: number, rz: number, at: number, band: number): [number, number, number, number] | null => {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    let weight = 0;
    for (let triangle = 0; triangle < areas.length; triangle += 1) {
      const area = areas[triangle];
      if (!(area > 0) || normals[triangle * 3] * rx + normals[triangle * 3 + 1] * ry + normals[triangle * 3 + 2] * rz < 0.9999) continue;
      const a = vertexOf(triangle, 0) * 3;
      const b = vertexOf(triangle, 1) * 3;
      const c = vertexOf(triangle, 2) * 3;
      const mx = (positions[a] + positions[b] + positions[c]) / 3;
      const my = (positions[a + 1] + positions[b + 1] + positions[c + 1]) / 3;
      const mz = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3;
      if (Math.abs(rx * mx + ry * my + rz * mz - at) > band) continue;
      sx += normals[triangle * 3] * area;
      sy += normals[triangle * 3 + 1] * area;
      sz += normals[triangle * 3 + 2] * area;
      cx += mx * area;
      cy += my * area;
      cz += mz * area;
      weight += area;
    }
    const length = Math.hypot(sx, sy, sz);
    if (!(weight > 0) || !(length > 0)) return null;
    const fx = sx / length;
    const fy = sy / length;
    const fz = sz / length;
    return [fx, fy, fz, (fx * cx + fy * cy + fz * cz) / weight];
  };
  const broad = fit(nx, ny, nz, level, reach);
  if (!broad) return [nx, ny, nz, level];
  const [fx, fy, fz, offset] = broad;
  const hitLevel = (fx * (positions[ha] + positions[hb] + positions[hc]) + fy * (positions[ha + 1] + positions[hb + 1] + positions[hc + 1]) + fz * (positions[ha + 2] + positions[hb + 2] + positions[hc + 2])) / 3;
  // A parallel step within `reach` can pull the broad offset off `hit`'s plane; refit tightly on `hit`'s own level only then.
  if (Math.abs(offset - hitLevel) <= reach / 40) return broad;
  return fit(fx, fy, fz, hitLevel, reach / 20) ?? [fx, fy, fz, hitLevel];
}

/** Where a corner's three rounded numbers start looking in the hash table; numbers past 32 bits wrap, which only costs steps. */
function cornerKeyHash(kx: number, ky: number, kz: number) {
  const mixed = Math.imul(kx | 0, 73856093) ^ Math.imul(ky | 0, 19349663) ^ Math.imul(kz | 0, 83492791);
  const stirred = Math.imul(mixed ^ (mixed >>> 15), 0x2c1b3c6d);
  return stirred ^ (stirred >>> 12);
}

/** Equal as their texts are: a number equals itself, and so does what is not a number. */
function sameKeyNumber(a: number, b: number) {
  return a === b || (Number.isNaN(a) && Number.isNaN(b));
}

/**
 * What the face lit under the pointer was found from, and its triangles (1 where a triangle of the mesh is part of it).
 * `context` names the body's mesh and the kind of face asked for; `position`, `version` and `index` are the mesh's
 * corners as they were, `matrix` where the mesh stood.
 */
export type LitFace = {
  context: string;
  position: unknown;
  version: number;
  index: unknown;
  matrix: ArrayLike<number>;
  inFace: Uint8Array;
};

/**
 * Whether `triangle` is part of the face already lit, for the same question asked of the same mesh standing where it
 * stood: the face need not be searched again while the pointer crosses it. Any change to the mesh, to where it stands
 * or to what is asked makes this false.
 */
export function litFaceHolds(lit: LitFace | null | undefined, context: string, position: unknown, version: number, index: unknown, matrix: ArrayLike<number>, triangle: number): boolean {
  if (!lit || lit.context !== context || lit.position !== position || lit.version !== version || lit.index !== index) return false;
  if (!Number.isInteger(triangle) || triangle < 0 || triangle >= lit.inFace.length || lit.inFace[triangle] !== 1) return false;
  if (lit.matrix.length !== matrix.length) return false;
  for (let entry = 0; entry < matrix.length; entry += 1) if (lit.matrix[entry] !== matrix[entry]) return false;
  return true;
}

/** The triangles at each corner, one run per corner: `round` from `roundStart[corner]` up to `roundStart[corner + 1]`. */
function trianglesAtCorners(corners: ArrayLike<number>, cornerCount: number) {
  const roundStart = new Int32Array(cornerCount + 1);
  for (let slot = 0; slot < corners.length; slot += 1) roundStart[corners[slot] + 1] += 1;
  for (let corner = 0; corner < cornerCount; corner += 1) roundStart[corner + 1] += roundStart[corner];
  const round = new Int32Array(corners.length);
  const filled = roundStart.slice(0, cornerCount);
  for (let slot = 0; slot < corners.length; slot += 1) round[filled[corners[slot]]++] = Math.floor(slot / 3);
  return { roundStart, round };
}

/**
 * Whether the edges from `corner` to `a` and to `b` run the same way, the shorter's far end within `tolerance` of the
 * longer's line: one lies along the other, a T-junction at that corner.
 */
function sameWay(corner: number, a: number, b: number, coordOf: (id: number, axis: number) => number, tolerance: number) {
  const ax = coordOf(a, 0) - coordOf(corner, 0);
  const ay = coordOf(a, 1) - coordOf(corner, 1);
  const az = coordOf(a, 2) - coordOf(corner, 2);
  const bx = coordOf(b, 0) - coordOf(corner, 0);
  const by = coordOf(b, 1) - coordOf(corner, 1);
  const bz = coordOf(b, 2) - coordOf(corner, 2);
  if (ax * bx + ay * by + az * bz <= 0) return false;
  // The shorter's far end lies off the longer's line by the cross product over the longer's length.
  const cross = (ay * bz - az * by) ** 2 + (az * bx - ax * bz) ** 2 + (ax * by - ay * bx) ** 2;
  return cross <= Math.max(ax * ax + ay * ay + az * az, bx * bx + by * by + bz * bz) * tolerance ** 2;
}

// Room for the far ends of the triangles round one corner, kept from call to call: oneFan runs at every corner of a
// face's rim, under the pointer.
let fanRoom = { ends: new Int32Array(32), owners: new Int32Array(32), parents: new Int32Array(16) };

/**
 * Whether the triangles of a plane round one corner make a single fan: hang together over the edges they share there,
 * or over two edges that run the same way from it, the shorter's far end lying on the longer (a T-junction at its end).
 * `fan` holds the triangles, `ends` how many far ends they have in all, `corners` three corner numbers per triangle and
 * `coordOf` a corner's coordinate. Triangles of one plane that overlap at the corner can look like one fan.
 */
export function oneFan(id: number, fan: ArrayLike<number>, ends: number, corners: ArrayLike<number>, coordOf: (id: number, axis: number) => number, tolerance: number) {
  if (fanRoom.parents.length < fan.length) {
    const size = fan.length * 2;
    fanRoom = { ends: new Int32Array(size * 2), owners: new Int32Array(size * 2), parents: new Int32Array(size) };
  }
  const { owners, parents } = fanRoom;
  const farEnds = fanRoom.ends;
  let count = 0;
  for (let place = 0; place < fan.length; place += 1) {
    parents[place] = place;
    for (let step = 0; step < 3; step += 1) {
      const end = corners[fan[place] * 3 + step];
      if (end === id) continue;
      farEnds[count] = end;
      owners[count] = place;
      count += 1;
    }
  }
  // k triangles with k + 1 far ends are one open fan, a chain round the corner, unless two of them have the same two:
  // the same triangle twice.
  if (ends === fan.length + 1 && count === fan.length * 2) {
    for (let e = 0; e < count; e += 2) {
      for (let f = e + 2; f < count; f += 2) {
        if (Math.min(farEnds[e], farEnds[e + 1]) === Math.min(farEnds[f], farEnds[f + 1]) && Math.max(farEnds[e], farEnds[e + 1]) === Math.max(farEnds[f], farEnds[f + 1])) return false;
      }
    }
    return true;
  }
  const root = (place: number) => {
    while (parents[place] !== place) place = parents[place] = parents[parents[place]];
    return place;
  };
  let fans = fan.length;
  // First over the far ends they share; if that leaves more than one fan, over edges running the same way.
  for (let pass = 0; pass < 2 && fans > 1; pass += 1) {
    for (let e = 0; e < count; e += 1) {
      for (let f = e + 1; f < count; f += 1) {
        const p = root(owners[e]);
        const q = root(owners[f]);
        if (p === q) continue;
        if (pass === 0 ? farEnds[e] !== farEnds[f] : !sameWay(id, farEnds[e], farEnds[f], coordOf, tolerance)) continue;
        parents[p] = q;
        fans -= 1;
      }
    }
  }
  return fans === 1;
}

/**
 * Sorts the triangles of a plane outside a face that hangs together over edges: which of them a T-junction joins to the
 * face, and into which faces the rest fall. Only the face's triangles whose boxes come within `tolerance` of theirs take
 * part. `cornerOf` gives a triangle's corner number and `coordOf` a corner's coordinate. Returns for each of `others`
 * -1 when it joins the face, else the number of one triangle of its own face.
 */
export function joinedAcross(face: readonly number[], others: readonly number[], cornerOf: (triangle: number, corner: number) => number, coordOf: (id: number, axis: number) => number, normal: readonly [number, number, number], tolerance: number): Int32Array {
  if (others.length === 0) return new Int32Array(0);
  const [hx, hy, hz] = normal;
  const facing = Math.abs(hx) >= Math.abs(hy) && Math.abs(hx) >= Math.abs(hz) ? 0 : Math.abs(hy) >= Math.abs(hz) ? 1 : 2;
  const uAxis = (facing + 1) % 3;
  const vAxis = (facing + 2) % 3;
  // A triangle's box in the plane, a tolerance wider each way, into `into` at `at`.
  const boxInto = (triangle: number, into: Float64Array, at: number) => {
    into[at] = into[at + 2] = Number.POSITIVE_INFINITY;
    into[at + 1] = into[at + 3] = Number.NEGATIVE_INFINITY;
    for (let corner = 0; corner < 3; corner += 1) {
      const u = coordOf(cornerOf(triangle, corner), uAxis);
      const v = coordOf(cornerOf(triangle, corner), vAxis);
      into[at] = Math.min(into[at], u - tolerance);
      into[at + 1] = Math.max(into[at + 1], u + tolerance);
      into[at + 2] = Math.min(into[at + 2], v - tolerance);
      into[at + 3] = Math.max(into[at + 3], v + tolerance);
    }
  };
  // The others' boxes in a grid over the plane, about as fine as they are large but no finer than a 64th of all of
  // them, so a face triangle within the box round them looks only at those in the cells it covers.
  const boxes = new Float64Array(others.length * 4);
  const all = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  let sizes = 0;
  others.forEach((triangle, index) => {
    boxInto(triangle, boxes, index * 4);
    all[0] = Math.min(all[0], boxes[index * 4]);
    all[1] = Math.max(all[1], boxes[index * 4 + 1]);
    all[2] = Math.min(all[2], boxes[index * 4 + 2]);
    all[3] = Math.max(all[3], boxes[index * 4 + 3]);
    sizes += Math.max(boxes[index * 4 + 1] - boxes[index * 4], boxes[index * 4 + 3] - boxes[index * 4 + 2]);
  });
  const cell = Math.max(sizes / others.length, Math.max(all[1] - all[0], all[3] - all[2]) / 64);
  // At most 65 cells each way, so a column and a row make one key below 128 squared.
  const cellsOf = (uFrom: number, uTo: number, vFrom: number, vTo: number, visit: (key: number) => void) => {
    for (let column = Math.floor((uFrom - all[0]) / cell); column <= Math.floor((uTo - all[0]) / cell); column += 1) {
      for (let row = Math.floor((vFrom - all[2]) / cell); row <= Math.floor((vTo - all[2]) / cell); row += 1) visit(column * 128 + row);
    }
  };
  const grid = new Map<number, number[]>();
  others.forEach((_, index) => cellsOf(boxes[index * 4], boxes[index * 4 + 1], boxes[index * 4 + 2], boxes[index * 4 + 3], (key) => {
    const list = grid.get(key);
    if (list) list.push(index);
    else grid.set(key, [index]);
  }));
  const own = new Float64Array(4);
  const near = face.filter((triangle) => {
    boxInto(triangle, own, 0);
    if (own[1] < all[0] || all[1] < own[0] || own[3] < all[2] || all[3] < own[2]) return false;
    // Clipped to the box round the others, so a large triangle looks at no more cells than they cover.
    let found = false;
    cellsOf(Math.max(own[0], all[0]), Math.min(own[1], all[1]), Math.max(own[2], all[2]), Math.min(own[3], all[3]), (key) => {
      found ||= (grid.get(key) ?? []).some((index) => boxes[index * 4] <= own[1] && own[0] <= boxes[index * 4 + 1] && boxes[index * 4 + 2] <= own[3] && own[2] <= boxes[index * 4 + 3]);
    });
    return found;
  });
  const taking = [...near, ...others];
  const faceOf = joinedOverEdgesOf(taking, cornerOf, coordOf, normal, tolerance);
  const ofFace = new Set(near.map((_, place) => faceOf[place]));
  return Int32Array.from(others, (_, index) => (ofFace.has(faceOf[near.length + index]) ? -1 : taking[faceOf[near.length + index]]));
}

/**
 * joinedOverEdges for some triangles of a larger mesh, their corners numbered afresh: `cornerOf` gives a triangle's
 * corner number in the mesh and `coordOf` a corner's coordinate. Returns the faces as places in `triangles`.
 */
export function joinedOverEdgesOf(triangles: readonly number[], cornerOf: (triangle: number, corner: number) => number, coordOf: (id: number, axis: number) => number, normal: readonly [number, number, number], tolerance: number) {
  const places = new Map<number, number>();
  const coords: number[] = [];
  const corners = new Int32Array(triangles.length * 3);
  triangles.forEach((triangle, index) => {
    for (let corner = 0; corner < 3; corner += 1) {
      const id = cornerOf(triangle, corner);
      let place = places.get(id);
      if (place === undefined) {
        place = coords.length / 3;
        places.set(id, place);
        coords.push(coordOf(id, 0), coordOf(id, 1), coordOf(id, 2));
      }
      corners[index * 3 + corner] = place;
    }
  });
  return joinedOverEdges(corners, coords, normal, tolerance);
}

/**
 * How the triangles of one plane hang together over edges, in faces (#2173). `corners` holds three corner
 * numbers per triangle and `coords` three coordinates per corner; `normal` is the plane's. A corner lying on a
 * neighbour's edge, nearer to it than `tolerance` (a T-junction), splits that edge, so the triangles on its two sides
 * still hang together. Returns for each triangle the face it belongs to, as the number of one of its triangles.
 */
export function joinedOverEdges(corners: ArrayLike<number>, coords: ArrayLike<number>, normal: readonly [number, number, number], tolerance: number): Int32Array {
  const cornerCount = coords.length / 3;
  const triangleCount = corners.length / 3;
  const edgeKey = (a: number, b: number) => (a < b ? a * cornerCount + b : b * cornerCount + a);
  const uses = new Map<number, number>();
  for (let slot = 0; slot < corners.length; slot += 3) {
    for (let side = 0; side < 3; side += 1) {
      const key = edgeKey(corners[slot + side], corners[slot + ((side + 1) % 3)]);
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  }

  // A corner lying on a neighbour's edge (a T-junction) splits that edge, so the two still hang together over it.
  // Only an edge that a single triangle uses can be split, and only a corner of such an edge can split one. Such corners
  // go into a grid over the plane, seen along the axis the plane faces most, each cell's corners sorted along both axes,
  // so an edge looks only at the corners along its own stretch of the cells it runs through.
  const [hx, hy, hz] = normal;
  const facing = Math.abs(hx) >= Math.abs(hy) && Math.abs(hx) >= Math.abs(hz) ? 0 : Math.abs(hy) >= Math.abs(hz) ? 1 : 2;
  const uAxis = (facing + 1) % 3;
  const vAxis = (facing + 2) % 3;
  const loose = new Set<number>();
  for (const [key, count] of uses) {
    if (count === 1) loose.add(Math.floor(key / cornerCount)).add(key % cornerCount);
  }
  let uLow = Number.POSITIVE_INFINITY;
  let uHigh = Number.NEGATIVE_INFINITY;
  let vLow = Number.POSITIVE_INFINITY;
  let vHigh = Number.NEGATIVE_INFINITY;
  for (const corner of loose) {
    uLow = Math.min(uLow, coords[corner * 3 + uAxis]);
    uHigh = Math.max(uHigh, coords[corner * 3 + uAxis]);
    vLow = Math.min(vLow, coords[corner * 3 + vAxis]);
    vHigh = Math.max(vHigh, coords[corner * 3 + vAxis]);
  }
  // About one corner to a cell, and no more columns than corners. At least four tolerances, so a corner on an edge lies
  // at most half a cell off it and an edge looks at no more than one row either side of its own.
  const cell = Math.max(Math.sqrt(((uHigh - uLow) * (vHigh - vLow)) / loose.size), Math.max(uHigh - uLow, vHigh - vLow) / loose.size, tolerance * 4);
  const columns = Math.floor((uHigh - uLow) / cell) + 3;
  const cellKey = (column: number, row: number) => (row + 1) * columns + column + 1;
  const alongU = new Map<number, number[]>();
  for (const corner of loose) {
    const key = cellKey(Math.floor((coords[corner * 3 + uAxis] - uLow) / cell), Math.floor((coords[corner * 3 + vAxis] - vLow) / cell));
    const list = alongU.get(key);
    if (list) list.push(corner);
    else alongU.set(key, [corner]);
  }
  // Two copies of one corner that the weld left apart, nearer than the tolerance, are one corner: else each would lie on
  // an edge of the other's triangle by its end, and two triangles that only touch there would hang together. The
  // triangles are read again with them as one.
  const into = new Map<number, number>();
  const first = (corner: number): number => {
    const next = into.get(corner);
    return next === undefined ? corner : first(next);
  };
  for (const corner of loose) {
    const column = Math.floor((coords[corner * 3 + uAxis] - uLow) / cell);
    const row = Math.floor((coords[corner * 3 + vAxis] - vLow) / cell);
    for (let step = 0; step < 9; step += 1) {
      for (const other of alongU.get(cellKey(column + (step % 3) - 1, row + Math.floor(step / 3) - 1)) ?? []) {
        if (other <= corner) continue;
        const dx = coords[other * 3] - coords[corner * 3];
        const dy = coords[other * 3 + 1] - coords[corner * 3 + 1];
        const dz = coords[other * 3 + 2] - coords[corner * 3 + 2];
        if (dx * dx + dy * dy + dz * dz > tolerance * tolerance) continue;
        const a = first(corner);
        const b = first(other);
        if (a !== b) into.set(Math.max(a, b), Math.min(a, b));
      }
    }
  }
  if (into.size) return joinedOverEdges(Int32Array.from(corners, first), coords, normal, tolerance);
  const alongV = new Map<number, number[]>();
  for (const [key, list] of alongU) {
    alongV.set(key, [...list].sort((a, b) => coords[a * 3 + vAxis] - coords[b * 3 + vAxis]));
    list.sort((a, b) => coords[a * 3 + uAxis] - coords[b * 3 + uAxis]);
  }
  // How far across the rows a corner still on an edge may lie: the edge runs at most 45 degrees off the way it is walked.
  const reach = (tolerance * 2) / cell;

  const parent = new Int32Array(triangleCount);
  for (let triangle = 0; triangle < triangleCount; triangle += 1) parent[triangle] = triangle;
  const root = (triangle: number) => {
    while (parent[triangle] !== triangle) {
      parent[triangle] = parent[parent[triangle]];
      triangle = parent[triangle];
    }
    return triangle;
  };
  const owner = new Map<number, number>();
  const join = (triangle: number, a: number, b: number) => {
    const key = edgeKey(a, b);
    const other = owner.get(key);
    if (other === undefined) owner.set(key, triangle);
    else parent[root(triangle)] = root(other);
  };
  for (let slot = 0; slot < corners.length; slot += 1) {
    const triangle = Math.floor(slot / 3);
    const a = corners[slot];
    const b = corners[slot - (slot % 3) + ((slot + 1) % 3)];
    if (a === b) continue;
    if (uses.get(edgeKey(a, b)) !== 1) {
      join(triangle, a, b);
      continue;
    }
    const from = a * 3;
    const to = b * 3;
    const dx = coords[to] - coords[from];
    const dy = coords[to + 1] - coords[from + 1];
    const dz = coords[to + 2] - coords[from + 2];
    const squared = dx * dx + dy * dy + dz * dz;
    const between: { corner: number; at: number }[] = [];
    const ua = (coords[from + uAxis] - uLow) / cell;
    const va = (coords[from + vAxis] - vLow) / cell;
    const ub = (coords[to + uAxis] - uLow) / cell;
    const vb = (coords[to + vAxis] - vLow) / cell;
    const wide = Math.abs(ub - ua) >= Math.abs(vb - va);
    const s0 = wide ? ua : va;
    const t0 = wide ? va : ua;
    const slope = wide ? (vb - va) / (ub - ua) : (ub - ua) / (vb - va);
    const sLow = Math.min(s0, wide ? ub : vb);
    const sHigh = Math.max(s0, wide ? ub : vb);
    const sAxis = wide ? uAxis : vAxis;
    const sOrigin = wide ? uLow : vLow;
    for (let column = Math.floor(sLow); column <= Math.floor(sHigh); column += 1) {
      const sFrom = Math.min(Math.max(column, sLow), sHigh);
      const sTo = Math.min(Math.max(column + 1, sLow), sHigh);
      const tFrom = t0 + (sFrom - s0) * slope;
      const tTo = t0 + (sTo - s0) * slope;
      for (let row = Math.floor(Math.min(tFrom, tTo) - reach); row <= Math.floor(Math.max(tFrom, tTo) + reach); row += 1) {
        const near = (wide ? alongU : alongV).get(wide ? cellKey(column, row) : cellKey(row, column));
        if (!near) continue;
        let low = 0;
        let high = near.length;
        while (low < high) {
          const middle = (low + high) >> 1;
          if ((coords[near[middle] * 3 + sAxis] - sOrigin) / cell < sFrom) low = middle + 1;
          else high = middle;
        }
        for (let step = low; step < near.length && (coords[near[step] * 3 + sAxis] - sOrigin) / cell <= sTo; step += 1) {
          const corner = near[step];
          if (corner === a || corner === b) continue;
          const px = coords[corner * 3] - coords[from];
          const py = coords[corner * 3 + 1] - coords[from + 1];
          const pz = coords[corner * 3 + 2] - coords[from + 2];
          const at = (px * dx + py * dy + pz * dz) / squared;
          // As near to the edge as a corner may lie off the plane counts as on it.
          if ((px - dx * at) ** 2 + (py - dy * at) ** 2 + (pz - dz * at) ** 2 > tolerance ** 2) continue;
          between.push({ corner, at });
        }
      }
    }
    let start = a;
    for (const { corner } of between.sort((x, y) => x.at - y.at)) {
      join(triangle, start, corner);
      start = corner;
    }
    join(triangle, start, b);
  }

  // Two triangles with a corner in common hang together too where an edge of each runs the same way from it, the
  // shorter's far end on the longer (a T-junction at that corner): a sliver along an edge two triangles share.
  const { roundStart, round } = trianglesAtCorners(corners, cornerCount);
  const coordOf = (id: number, axis: number) => coords[id * 3 + axis];
  for (let corner = 0; corner < cornerCount; corner += 1) {
    const fan = round.subarray(roundStart[corner], roundStart[corner + 1]);
    if (fan.length < 2 || fan.every((triangle) => root(triangle) === root(fan[0]))) continue;
    for (let p = 0; p < fan.length; p += 1) {
      for (let q = p + 1; q < fan.length; q += 1) {
        if (root(fan[p]) === root(fan[q])) continue;
        for (let i = 0; i < 3; i += 1) {
          const a = corners[fan[p] * 3 + i];
          for (let j = 0; j < 3 && a !== corner; j += 1) {
            const b = corners[fan[q] * 3 + j];
            if (b !== corner && root(fan[p]) !== root(fan[q]) && sameWay(corner, a, b, coordOf, tolerance)) parent[root(fan[p])] = root(fan[q]);
          }
        }
      }
    }
  }

  for (let triangle = 0; triangle < triangleCount; triangle += 1) parent[triangle] = root(triangle);
  return parent;
}

/**
 * A pivot that stays with one body is stored in the body's own frame, as a
 * fraction of its width, height and depth from its centre: it moves, turns
 * and scales with the body, the way a note anchored to a body does.
 */
function shapePivotFrame(shape: WorkplaneShape) {
  const size = new THREE.Vector3(
    Math.max(1e-6, shapeWidth(shape)),
    Math.max(1e-6, shape.height),
    Math.max(1e-6, shapeDepth(shape)),
  );
  const mirror = new THREE.Vector3(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ));
  const center = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  return { size, mirror, center, turn: quaternionForShape(shape) };
}

/**
 * A body stands on its base: x, z and the elevation are the middle of its bottom face, and a turn is made about its
 * centre. Changing the height of a turned body by the number alone moves the centre straight up by half the change,
 * not along the body's own up axis, so the base slides: a pocket on a sloped workplane wandered along the plane when
 * its height was changed with the slider (forum, DrJones). The patch gets the position that keeps the middle of the
 * base where it was. A patch that sets the position itself, or a body that is not turned, stays as it is.
 * `keep: "top"` keeps the middle of the top face instead, as after a pull on the lower handle.
 */
export function heightPatchKeepingBase(shape: WorkplaneShape, patch: Partial<WorkplaneShape>, keep: "base" | "top" = "base"): Partial<WorkplaneShape> {
  // A patch that sets the position itself is left alone by both.
  const kept = heightPatchKeepingItsFace(shape, patch, keep);
  return "x" in patch || "z" in patch || "elevation" in patch ? kept : lyingClampPatchKeepingBottom(shape, kept);
}

/**
 * A pipe clamp's settings (its stand-off plate, pipe, wall, screws) set its width and depth. Lying on its side, one of them
 * stands up, so the clamp grew through the plate or floated over it; its lowest point stays instead (Discussion #2730,
 * Antigravity round 1). A clamp on its own base, also on a sloped workplane, does not rise with them and stays as it is.
 */
function lyingClampPatchKeepingBottom(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (shape.kind !== "pipeClamp" || shape.importedMesh || shape.cadBrep || shape.groupedShapes?.length) return patch;
  if (patch.width === undefined && patch.depth === undefined) return patch;
  const turn = quaternionForShape(shape);
  if (Math.abs(new THREE.Vector3(0, 1, 0).applyQuaternion(turn).y) > 1e-6) return patch;
  const next = { ...shape, ...patch };
  const acrossX = Math.abs(new THREE.Vector3(1, 0, 0).applyQuaternion(turn).y);
  const acrossZ = Math.abs(new THREE.Vector3(0, 0, 1).applyQuaternion(turn).y);
  const grown = (acrossX * (shapeWidth(next) - shapeWidth(shape)) + acrossZ * (shapeDepth(next) - shapeDepth(shape))) / 2;
  if (Math.abs(grown) < 1e-9) return patch;
  return { ...patch, elevation: (shape.elevation ?? 0) + (shape.height - next.height) / 2 + grown };
}

function heightPatchKeepingItsFace(shape: WorkplaneShape, patch: Partial<WorkplaneShape>, keep: "base" | "top"): Partial<WorkplaneShape> {
  const rawHeight = patch.height;
  if (typeof rawHeight !== "number" || !Number.isFinite(rawHeight)) return patch;
  if ("x" in patch || "z" in patch || "elevation" in patch) return patch;
  if (!shapeIsTurned(shape)) return patch;
  // A body whose height is clamped or fixed by canonicalizeShape (Gridfinity baseplate/bin, Skadis joiner/bin, ...)
  // builds at its canonical height: placing the face for the raw height left a lying body floating or sunk under the plate.
  const height = canonicalizeShape({ ...shape, ...patch }).height;
  if (Math.abs(height - shape.height) < 1e-9) return patch;
  // A mirrored body is mirrored about its own middle, so it fills the same room and its base is still the face below
  // along the turned up axis; the mirror must not turn that axis round.
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(shape));
  const side = keep === "top" ? 1 : -1;
  const kept = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z).addScaledVector(up, side * shape.height / 2);
  const centre = kept.addScaledVector(up, -side * height / 2);
  return { ...patch, x: centre.x, z: centre.z, elevation: centre.y - height / 2 };
}

/** Whether a body is turned at all, so that its own up axis is not the world's. */
export function shapeIsTurned(shape: WorkplaneShape): boolean {
  return Math.abs(quaternionForShape(shape).w) <= 1 - 1e-9;
}

const TURN_TOLERANCE = 1e-6;

/** How far `degrees` lies from the nearest whole multiple of `step`. */
function offTurn(degrees: number, step: number) {
  const rest = normalizeDegrees(degrees) % step;
  return Math.min(rest, step - rest);
}

/**
 * Whether a part snaps to walls: standing upright or upside down, turned only by whole quarter turns, and neither
 * twisted nor leaning. A resize checks its selection frame; a move checks each part, as its box is all a wall meets: a
 * turned cylinder or text would stop short of the wall with the corner of its box, and the top of a leaning part, which
 * its box leaves out, would go into it.
 */
export function snapsToWalls(shape: WorkplaneShape) {
  return offTurn(shape.rotationX ?? 0, 180) < TURN_TOLERANCE
    && offTurn(shape.rotationZ ?? 0, 180) < TURN_TOLERANCE
    && offTurn(shape.rotation ?? 0, 90) < TURN_TOLERANCE
    && !shapeHasExtrudeDeform(shape);
}

/** Where a body's own pivot lies in the world, or null if it has none. */
export function shapePivotWorld(shape: WorkplaneShape): PivotPoint | null {
  const stored = shape.rotationPivot;
  if (!stored || !stored.every(Number.isFinite)) return null;
  const { size, mirror, center, turn } = shapePivotFrame(shape);
  const point = new THREE.Vector3(...stored).multiply(size).multiply(mirror).applyQuaternion(turn).add(center);
  return { x: point.x, y: point.y, z: point.z };
}

/**
 * Where a body turns about in the world: its own pivot, or else its centre, about which a body without one turns.
 * The inspector shows this point, so the pivot can be typed in before one is set (Discussion #2699).
 */
export function shapePivotOrCentre(shape: WorkplaneShape): PivotPoint {
  const own = shapePivotWorld(shape);
  if (own) return own;
  return { x: shape.x, y: (shape.elevation ?? 0) + shape.height / 2, z: shape.z };
}

/** The value to store on a body for a pivot at a point in the world. */
export function shapePivotFromWorld(shape: WorkplaneShape, point: PivotPoint): [number, number, number] {
  const { size, mirror, center, turn } = shapePivotFrame(shape);
  const local = new THREE.Vector3(point.x, point.y, point.z).sub(center).applyQuaternion(turn.clone().invert()).multiply(mirror).divide(size);
  return [local.x, local.y, local.z];
}

/**
 * Keeps a body's pivot on the same spot in the world when the body is
 * rebuilt in a new frame (a turn baked into its mesh, say).
 */
export function carryShapePivot(from: WorkplaneShape, to: WorkplaneShape): WorkplaneShape {
  const world = shapePivotWorld(from);
  if (!world) return to;
  return { ...to, rotationPivot: shapePivotFromWorld(to, world) };
}

export type UnselectedShapePivot = {
  id: string;
  point: PivotPoint;
};

/**
 * The own pivots of bodies that are not selected (Discussion #140). Hidden bodies and
 * preview-only ghosts are skipped; for a closed group only the group's own pivot counts,
 * not its inner parts.
 */
export function unselectedShapePivots(
  shapes: readonly WorkplaneShape[],
  selectedIds: readonly string[],
): UnselectedShapePivot[] {
  const selected = new Set(selectedIds);
  const result: UnselectedShapePivot[] = [];
  for (const shape of shapes) {
    if (shape.hidden || shape.previewOnly || selected.has(shape.id)) continue;
    const point = shapePivotWorld(shape);
    if (point) result.push({ id: shape.id, point });
  }
  return result;
}
