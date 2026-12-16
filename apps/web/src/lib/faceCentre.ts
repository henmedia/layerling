import { fittedPlane, joinedAcross, joinedOverEdgesOf, oneFan, planarFaceTriangles } from "@/lib/rotationPivot";

/**
 * The centre of the flat face a triangle belongs to: every triangle in the same plane that hangs together with it
 * over edges, as planarFaceTriangles takes the face (#2173), weighted by area. A shape dropped on the top of a box or
 * a cylinder lands in the middle of that top, as in Tinkercad (#823). Works in the mesh's own coordinates.
 */
export function planarFaceCentre(
  positions: ArrayLike<number>,
  index: ArrayLike<number> | null,
  triangle: number,
  maxTriangles = 200_000,
): { centre: [number, number, number]; radius: number; farthest: [number, number, number] } | null {
  const triangleCount = Math.floor((index ? index.length : positions.length / 3) / 3);
  if (triangle < 0 || triangle >= triangleCount || triangleCount > maxTriangles) return null;
  // planarFaceTriangles takes nine numbers per triangle, as a mesh without an index has them.
  let unindexed = positions;
  if (index) {
    const corners = new Float64Array(triangleCount * 9);
    for (let slot = 0; slot < triangleCount * 3; slot += 1) {
      corners[slot * 3] = positions[index[slot] * 3];
      corners[slot * 3 + 1] = positions[index[slot] * 3 + 1];
      corners[slot * 3 + 2] = positions[index[slot] * 3 + 2];
    }
    unindexed = corners;
  }
  // As much slack in the plane as the drop snap had (#823): on a turned part a small triangle's own plane is a little
  // off, and the shape would land in the middle of a piece of the top.
  const face = planarFaceTriangles(unindexed, triangle, 20);
  if (!face) return null;
  let area = 0;
  const sum = [0, 0, 0];
  for (const tri of face.triangles) {
    area += face.areas[tri];
    for (let axis = 0; axis < 3; axis += 1) sum[axis] += face.areas[tri] * (unindexed[tri * 9 + axis] + unindexed[tri * 9 + 3 + axis] + unindexed[tri * 9 + 6 + axis]) / 3;
  }
  const centre: [number, number, number] = [sum[0] / area, sum[1] / area, sum[2] / area];
  // How far the face reaches from its centre, so a pointer near the middle can be told from one near an edge.
  // The corner farthest out comes along too: a body stretched in the view is measured in the room through it.
  let radius = 0;
  let farthest = centre;
  for (const tri of face.triangles) {
    for (let corner = 0; corner < 9; corner += 3) {
      const p: [number, number, number] = [unindexed[tri * 9 + corner], unindexed[tri * 9 + corner + 1], unindexed[tri * 9 + corner + 2]];
      const distance = Math.hypot(p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]);
      if (distance > radius) {
        radius = distance;
        farthest = p;
      }
    }
  }
  return { centre, radius, farthest };
}


/** A neighbouring face that turns less than this from a face continues it, as the facets of a round surface do. */
const SMOOTH_TURN = Math.cos((25 * Math.PI) / 180);

/** One flat face of a mesh: the centre of its area, its unit normal as the mesh winds it, and its area, in the mesh's own coordinates. */
export type PlanarFace = {
  centre: [number, number, number];
  normal: [number, number, number];
  area: number;
  /**
   * A facet of a round surface - the side of a cylinder, a sphere, a rounded edge -: one strip of the polygon the
   * surface is drawn as, whose middle means nothing. Neighbours with half its area or more continue it at a slight
   * turn. The top of a box with rounded edges stays a face: the strips of its rounding turn away just as slightly,
   * but they are far smaller than the top.
   */
  curved: boolean;
};

/**
 * The flat faces of a mesh, for the tape measure's snap to the middle of a face (Discussion #610). planarFaceCentre
 * searches the whole mesh for the one face it is asked about, and the tape asks about another face whenever the
 * pointer crosses onto one: on an imported mesh of a few hundred thousand triangles that was a stutter at every move.
 * Here which triangles meet at which corner is worked out once per mesh; a face is then grown from its own triangles
 * the first time it is asked about, and kept. Faces are taken as planarFaceCentre takes them: the triangles in the
 * plane of the first one that hang together with it over edges. Null for a mesh above `maxTriangles` or without size.
 */
export function planarFaces(
  positions: ArrayLike<number>,
  index: ArrayLike<number> | null,
  maxTriangles = 2_000_000,
): { faceOf: (triangle: number) => PlanarFace | null; trianglesOf: (triangle: number) => readonly number[] } | null {
  const triangleCount = Math.floor((index ? index.length : positions.length / 3) / 3);
  const vertexCount = Math.floor(positions.length / 3);
  if (triangleCount === 0 || triangleCount > maxTriangles) return null;
  const vertexOf = (tri: number, corner: number) => (index ? index[tri * 3 + corner] : tri * 3 + corner);

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    const x = positions[vertex * 3];
    const y = positions[vertex * 3 + 1];
    const z = positions[vertex * 3 + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const extent = Math.max(maxX - minX, maxY - minY, maxZ - minZ);
  if (!Number.isFinite(extent) || !(extent > 0)) return null;
  const planeTolerance = extent * 1e-5;

  // Corners closer than a hundred-thousandth of the mesh count as one. Each axis then needs at most 17 bits, so the
  // three make one number as the key, kept in a table of its own: with a text key, or even a Map, for each of the
  // million corners of an imported mesh, this took longer than all the rest.
  const cell = extent * 1e-5;
  const welded = new Int32Array(vertexCount);
  // A vertex of each corner, for where the corner lies.
  const cornerVertex = new Int32Array(vertexCount);
  let size = 1024;
  while (size < vertexCount * 2) size *= 2;
  const slots = new Float64Array(size).fill(-1);
  const slotIds = new Int32Array(size);
  let cornerIds = 0;
  let invalidCornerId = -1;
  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    const x = positions[vertex * 3];
    const y = positions[vertex * 3 + 1];
    const z = positions[vertex * 3 + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      if (invalidCornerId < 0) {
        cornerVertex[cornerIds] = vertex;
        invalidCornerId = cornerIds++;
      }
      welded[vertex] = invalidCornerId;
      continue;
    }
    const qx = Math.round((x - minX) / cell);
    const qy = Math.round((y - minY) / cell);
    const qz = Math.round((z - minZ) / cell);
    const key = (qx * 131072 + qy) * 131072 + qz;
    let slot = (Math.imul(qx, 73856093) ^ Math.imul(qy, 19349663) ^ Math.imul(qz, 83492791)) & (size - 1);
    while (slots[slot] !== -1 && slots[slot] !== key) slot = (slot + 1) & (size - 1);
    if (slots[slot] === -1) {
      slots[slot] = key;
      cornerVertex[cornerIds] = vertex;
      slotIds[slot] = cornerIds++;
    }
    welded[vertex] = slotIds[slot];
  }

  const normals = new Float64Array(triangleCount * 3);
  const areas = new Float64Array(triangleCount);
  const corners = new Int32Array(triangleCount * 3);
  // The triangles at each corner, one run per corner in a single array: `atCornerStart[id]` up to `atCornerStart[id + 1]`.
  const atCornerStart = new Int32Array(cornerIds + 1);
  for (let tri = 0; tri < triangleCount; tri += 1) {
    const a = vertexOf(tri, 0);
    const b = vertexOf(tri, 1);
    const c = vertexOf(tri, 2);
    const ux = positions[b * 3] - positions[a * 3];
    const uy = positions[b * 3 + 1] - positions[a * 3 + 1];
    const uz = positions[b * 3 + 2] - positions[a * 3 + 2];
    const vx = positions[c * 3] - positions[a * 3];
    const vy = positions[c * 3 + 1] - positions[a * 3 + 1];
    const vz = positions[c * 3 + 2] - positions[a * 3 + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (Number.isFinite(length) && length > 0) {
      areas[tri] = length / 2;
      normals[tri * 3] = nx / length;
      normals[tri * 3 + 1] = ny / length;
      normals[tri * 3 + 2] = nz / length;
    }
    for (let corner = 0; corner < 3; corner += 1) {
      const id = welded[vertexOf(tri, corner)];
      corners[tri * 3 + corner] = id;
      atCornerStart[id + 1] += 1;
    }
  }
  for (let id = 0; id < cornerIds; id += 1) atCornerStart[id + 1] += atCornerStart[id];
  const atCorner = new Int32Array(triangleCount * 3);
  const filled = atCornerStart.slice(0, cornerIds);
  for (let slot = 0; slot < triangleCount * 3; slot += 1) atCorner[filled[corners[slot]]++] = Math.floor(slot / 3);

  const regionOf = new Int32Array(triangleCount).fill(-1);
  const regions: Array<{ face: PlanarFace; triangles: number[]; inPlane: (triangle: number) => boolean; checked: boolean }> = [];

  /** Whether no more than one triangle with an area uses the edge between two corners. */
  const openEdge = (id: number, to: number) => {
    let uses = 0;
    for (let slot = atCornerStart[id]; slot < atCornerStart[id + 1]; slot += 1) {
      const other = atCorner[slot];
      if (areas[other] > 0 && (corners[other * 3] === to || corners[other * 3 + 1] === to || corners[other * 3 + 2] === to)) uses += 1;
    }
    return uses <= 1;
  };
  // Where each triangle's plane lies, worked out the first time a face has an open edge: the way it faces, and how far
  // its plane lies from the mesh's lowest corner, the triangles filed by that distance. Normals of one plane differ by
  // less than 0.015 along each axis (their dot product is at least 0.9999), and so their distances by less than 0.025 of
  // the extent: a plane's triangles lie in the same cells or ones next to them. Distance cells run from 5 to 74, well
  // inside the 128 the table has room for.
  const normalCell = (axis: number) => Math.floor((axis + 1) / 0.02);
  const distanceCell = (distance: number) => Math.floor(distance / (extent * 0.05)) + 40;
  let planes: { facing: Int8Array; start: Int32Array; byDistance: Int32Array } | null = null;
  const filePlanes = () => {
    const facing = new Int8Array(triangleCount * 3);
    const cellOf = new Uint8Array(triangleCount);
    const start = new Int32Array(129);
    for (let tri = 0; tri < triangleCount; tri += 1) {
      const vertex = vertexOf(tri, 0);
      const nx = normals[tri * 3];
      const ny = normals[tri * 3 + 1];
      const nz = normals[tri * 3 + 2];
      facing[tri * 3] = normalCell(nx);
      facing[tri * 3 + 1] = normalCell(ny);
      facing[tri * 3 + 2] = normalCell(nz);
      cellOf[tri] = areas[tri] > 0
        ? distanceCell(nx * (positions[vertex * 3] - minX) + ny * (positions[vertex * 3 + 1] - minY) + nz * (positions[vertex * 3 + 2] - minZ))
        : 40;
      start[cellOf[tri] + 1] += 1;
    }
    for (let cell = 0; cell < 128; cell += 1) start[cell + 1] += start[cell];
    const byDistance = new Int32Array(triangleCount);
    const next = start.slice(0, 128);
    for (let tri = 0; tri < triangleCount; tri += 1) byDistance[next[cellOf[tri]]++] = tri;
    return { facing, start, byDistance };
  };

  // For the corners of a face: whether one was looked at for this face, the far ends of its edges there, and at a
  // corner of the rim its triangles, to tell whether they make one fan.
  const cornerSeen = new Int32Array(cornerIds).fill(-1);
  const endSeen = new Int32Array(cornerIds);
  let stamp = 0;
  const coordOf = (id: number, axis: number) => positions[cornerVertex[id] * 3 + axis];
  const round: number[] = [];
  /** Whether an edge of a face at one of its corners is open: no other triangle with an area uses it. */
  const rimOpen = (id: number, region: number) => {
    for (let slot = atCornerStart[id]; slot < atCornerStart[id + 1]; slot += 1) {
      const tri = atCorner[slot];
      if (regionOf[tri] !== region) continue;
      for (let step = 0; step < 3; step += 1) if (corners[tri * 3 + step] !== id && openEdge(id, corners[tri * 3 + step])) return true;
    }
    return false;
  };

  const grow = (seed: number) => {
    const region = regions.length;
    // Fitted to the triangles round the seed, as in planarFaceTriangles: one small triangle's float32 normal on a turned
    // part tilts enough that the far side of a large face falls outside the tolerance.
    const [hx, hy, hz, offset] = fittedPlane(positions, vertexOf, normals, areas, seed, planeTolerance * 20);
    const inPlane = (tri: number) => {
      if (!(areas[tri] > 0)) return false;
      // As in planarFaceTriangles: a needle sliver's normal can tilt far on a turned part; its corners decide.
      if (!(normals[tri * 3] * hx + normals[tri * 3 + 1] * hy + normals[tri * 3 + 2] * hz > 0)) return false;
      for (let corner = 0; corner < 3; corner += 1) {
        const vertex = vertexOf(tri, corner);
        if (Math.abs(hx * positions[vertex * 3] + hy * positions[vertex * 3 + 1] + hz * positions[vertex * 3 + 2] - offset) > planeTolerance) return false;
      }
      return true;
    };
    // The triangles of the plane reached over shared corners, which make one face or more: a face is what hangs
    // together over edges (#2173), so two faces that touch only at a corner are two.
    const reached = [seed];
    regionOf[seed] = region;
    // They are one face when at every corner they make a single fan: the triangles round the corner joined over the
    // edges they share there. Otherwise, or where a corner of another triangle may lie on an open edge of their rim,
    // they are sorted into faces over edges. Each corner is looked at once, with all the triangles of the plane round
    // it; only a corner of the rim can have two fans, unless two bodies overlap. Two closed bodies that only lie against
    // each other along an edge stay two faces here.
    let split = false;
    let open = false;
    const walk = (from: number) => {
      for (let next = from; next < reached.length; next += 1) {
        for (let corner = 0; corner < 3; corner += 1) {
          const id = corners[reached[next] * 3 + corner];
          if (cornerSeen[id] === region) continue;
          cornerSeen[id] = region;
          stamp += 1;
          let fan = 0;
          let ends = 0;
          for (let slot = atCornerStart[id]; slot < atCornerStart[id + 1]; slot += 1) {
            const neighbour = atCorner[slot];
            if (regionOf[neighbour] === -1 && inPlane(neighbour)) {
              regionOf[neighbour] = region;
              reached.push(neighbour);
            }
            if (regionOf[neighbour] !== region) continue;
            fan += 1;
            for (let step = 0; step < 3; step += 1) {
              const end = corners[neighbour * 3 + step];
              if (end === id || endSeen[end] === stamp) continue;
              endSeen[end] = stamp;
              ends += 1;
            }
          }
          // A fan that closes round its corner has as many far ends as triangles; at a corner of the rim it has more.
          if (ends > fan) {
            if (!split) {
              round.length = 0;
              for (let slot = atCornerStart[id]; slot < atCornerStart[id + 1]; slot += 1) if (regionOf[atCorner[slot]] === region) round.push(atCorner[slot]);
              split = !oneFan(id, round, ends, corners, coordOf, planeTolerance);
            }
            if (!open) open = rimOpen(id, region);
          }
        }
      }
    };
    walk(0);
    const walked = reached.length;
    if (open) {
      // A corner lying on an open edge of the rim belongs to a triangle of the plane with an open edge of its own.
      planes ??= filePlanes();
      const { facing, start, byDistance } = planes;
      const cx = normalCell(hx);
      const cy = normalCell(hy);
      const cz = normalCell(hz);
      const cell = distanceCell(offset - (hx * minX + hy * minY + hz * minZ));
      for (let slot = start[cell - 1]; slot < start[cell + 2]; slot += 1) {
        const tri = byDistance[slot];
        if (regionOf[tri] !== -1 || Math.abs(facing[tri * 3] - cx) > 1 || Math.abs(facing[tri * 3 + 1] - cy) > 1 || Math.abs(facing[tri * 3 + 2] - cz) > 1) continue;
        if (!inPlane(tri)) continue;
        const a = corners[tri * 3];
        const b = corners[tri * 3 + 1];
        const c = corners[tri * 3 + 2];
        if (!(openEdge(a, b) || openEdge(b, c) || openEdge(c, a))) continue;
        regionOf[tri] = region;
        reached.push(tri);
      }
      walk(walked);
    }
    // What the walk reached hangs together over edges unless a corner has two fans; then it is sorted into faces.
    // Otherwise only what the search found is sorted against it: what a T-junction joins to it, and the faces of the rest.
    // Every face among them is taken now, so the plane is searched once.
    const faces = new Map<number, number[]>();
    if (split) {
      const faceOf = joinedOverEdgesOf(reached, (tri, corner) => corners[tri * 3 + corner], coordOf, [hx, hy, hz], planeTolerance);
      for (let place = 0; place < reached.length; place += 1) {
        const list = faces.get(faceOf[place]);
        if (list) list.push(reached[place]);
        else faces.set(faceOf[place], [reached[place]]);
      }
    } else {
      const face = reached.slice(0, walked);
      faces.set(-1, face);
      const found = reached.slice(walked);
      const sorted = joinedAcross(face, found, (tri, corner) => corners[tri * 3 + corner], coordOf, [hx, hy, hz], planeTolerance);
      found.forEach((tri, index) => {
        const list = faces.get(sorted[index]);
        if (list) list.push(tri);
        else faces.set(sorted[index], [tri]);
      });
    }
    for (const triangles of faces.values()) {
      const at = regions.length;
      let area = 0;
      const centre: [number, number, number] = [0, 0, 0];
      for (const tri of triangles) {
        regionOf[tri] = at;
        const a = vertexOf(tri, 0);
        const b = vertexOf(tri, 1);
        const c = vertexOf(tri, 2);
        area += areas[tri];
        for (let axis = 0; axis < 3; axis += 1) centre[axis] += areas[tri] * (positions[a * 3 + axis] + positions[b * 3 + axis] + positions[c * 3 + axis]) / 3;
      }
      for (let axis = 0; axis < 3; axis += 1) centre[axis] /= area;
      regions.push({ face: { centre, normal: [hx, hy, hz], area, curved: false }, triangles, inPlane, checked: false });
    }
    return regionOf[seed];
  };

  return {
    /** The triangles of the face a triangle belongs to, once faceOf has been asked about it. */
    trianglesOf(triangle: number) {
      return regions[regionOf[triangle]]?.triangles ?? [];
    },
    faceOf(triangle: number) {
      if (!(triangle >= 0 && triangle < triangleCount) || !(areas[triangle] > 0)) return null;
      const region = regionOf[triangle] >= 0 ? regionOf[triangle] : grow(triangle);
      const entry = regions[region];
      if (!entry.checked) {
        // Only the neighbours that turn away slightly are grown into faces of their own, to weigh them. A face in the
        // same plane that touches this one at a corner does not turn away (#2173).
        entry.checked = true;
        const [hx, hy, hz] = entry.face.normal;
        const seen = new Set<number>([region]);
        let smooth = 0;
        for (let next = 0; next < entry.triangles.length && smooth < entry.face.area / 2; next += 1) {
          const tri = entry.triangles[next];
          for (let corner = 0; corner < 3; corner += 1) {
            const id = corners[tri * 3 + corner];
            for (let slot = atCornerStart[id]; slot < atCornerStart[id + 1]; slot += 1) {
              const neighbour = atCorner[slot];
              if (seen.has(regionOf[neighbour]) || !(areas[neighbour] > 0) || entry.inPlane(neighbour)) continue;
              if (normals[neighbour * 3] * hx + normals[neighbour * 3 + 1] * hy + normals[neighbour * 3 + 2] * hz <= SMOOTH_TURN) continue;
              const other = regionOf[neighbour] >= 0 ? regionOf[neighbour] : grow(neighbour);
              seen.add(other);
              smooth += regions[other].face.area;
            }
          }
        }
        entry.face.curved = smooth >= entry.face.area / 2;
      }
      return entry.face;
    },
  };
}
