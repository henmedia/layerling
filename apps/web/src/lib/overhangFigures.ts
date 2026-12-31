import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { BREAKAWAY_FOOT_MM, standsOnBreakawayBase } from "@/lib/breakawayBase";
import { appendMeshData, importedMeshWorldPositions, meshForShape, meshWithPileRanges, type Vec3 } from "@/lib/editorMeshCore";
import { expandBundles, exportBundleScopeOf } from "@/lib/editorBooleans";
import { numberLocale, t } from "@/lib/i18n";
import { OVERHANG_PLATE_TOLERANCE, overhangArea, overhangAreaFlat } from "@/lib/overhang";
import { displayShapeName } from "@/lib/shapeCatalog";
import { isNonSolidShape, mirroredAxisCount } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** What "Show overhangs" finds on one body: the area that needs supports and its steepest overhang. */
export type BodyOverhang = {
  id: string;
  name: string;
  areaMm2: number;
  lowestY: number | null;
  steepestDegrees: number | null;
};

/** The bodies "Show overhangs" hatches: visible solids, or only the given ids. */
export function overhangBodies(shapes: readonly WorkplaneShape[], ids: readonly string[] = []) {
  return shapes.filter((shape) => !shape.hidden && !shape.hole && !isNonSolidShape(shape) && (ids.length === 0 || ids.includes(shape.id)));
}

/** A point of a face as overhangArea hands it over. */
type Point = readonly [number, number, number];

/** A face is looked at in pieces about this long (mm), so a face only partly covered counts with its open part. */
const COVER_SAMPLE_MM = 1;
/** At most this many pieces along an edge of one face: 8 is 64 pieces for a big floor. */
const COVER_SAMPLE_STEPS = 8;
/**
 * A piece is tested this far (mm) out of its own body: inside another body there, it lies in that body or rests on it.
 * Two parts printed in place keep at least a tenth of a millimetre apart, so their faces still count.
 */
const COVER_STEP_MM = 0.01;
/** Two faces closer than this (mm) lie in the same place. */
const SAME_PLACE_MM = 0.001;
/** How far a corner may lie from where it was built (mm): the tree of a part keeps its corners in single precision. */
const COVER_ROUNDING_MM = 0.0001;
/** Rays cast in three directions, none along an axis, and the majority counts: one that grazes an edge is outvoted. */
const COVER_RAYS: ReadonlyArray<THREE.Vector3> = [
  new THREE.Vector3(0.5773, 0.6123, 0.5401).normalize(),
  new THREE.Vector3(-0.6411, 0.3149, 0.6999).normalize(),
  new THREE.Vector3(0.2903, -0.7013, -0.6511).normalize(),
];

/** One visible part another body's faces may lie in or rest on: its box at once, its search tree when first needed. */
type CoveringPart = {
  key: string;
  min: Point;
  max: Point;
  vertices?: Vec3[];
  faces?: [number, number, number][];
  flatPositions?: Float64Array;
  bvh: MeshBVH | null;
  /** The bodies a plain group is piled up from: the first face of each in the group's mesh and its key in the cover. */
  owners?: Array<{ from: number; key: string }>;
  /** On a breakaway base: up to this height the body is its foot, whose faces never count. */
  footY?: number;
};

/**
 * The visible bodies together, for telling which faces of a body lie in another body or rest on one (#2139): a text
 * sunk into a plate, or a plate printed upside down on its letters. Such a face becomes the inside of what prints and
 * needs no supports. Each part of a bundle or a plain group counts on its own, so a group of a plate and its text
 * reads the same. `byKey` also holds a plain group whole, under the key of the body it is.
 */
export type OverhangCover = {
  parts: CoveringPart[];
  byKey?: Map<string, CoveringPart>;
  /** Each body taken apart once: a bundle of a thousand parts was set up anew for the cover and again for its own figures. */
  partsOf?: Map<WorkplaneShape, KeyedPart[]>;
};

type KeyedPart = { part: WorkplaneShape; key: string };

function partKeys(shape: WorkplaneShape): KeyedPart[] {
  return expandBundles([shape]).filter((part) => !part.hole && !part.hidden && !isNonSolidShape(part)).map((part, index) => ({ part, key: `${shape.id}/${index}` }));
}

/** A plain group's mesh is the skins of its bodies piled up as they are; one cut or joined into one mesh has the skin that prints already. */
function isPile(shape: WorkplaneShape, children: readonly WorkplaneShape[]) {
  if (shape.importedMesh) return false;
  if (shape.groupOperation !== undefined && shape.groupOperation !== "group" && shape.groupOperation !== "bundle") return false;
  return !children.some((child) => child.hole || isNonSolidShape(child));
}

function footYOf(part: WorkplaneShape, lowest: number) {
  return standsOnBreakawayBase(part) ? lowest + BREAKAWAY_FOOT_MM : undefined;
}

/** A body as the cover holds it: whole, and taken apart into the bodies of a plain group. */
function coveringPartsOf(part: WorkplaneShape, key: string): { whole: CoveringPart; parts: CoveringPart[] } {
  const { mesh: { vertices, faces }, ranges } = meshWithPileRanges(part, isPile);
  const made = (own: string, corners: Vec3[], triangles: [number, number, number][], footY?: number): CoveringPart => {
    const min: [number, number, number] = [Infinity, Infinity, Infinity];
    const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (const vertex of corners) {
      for (let axis = 0; axis < 3; axis += 1) {
        min[axis] = Math.min(min[axis], vertex[axis]);
        max[axis] = Math.max(max[axis], vertex[axis]);
      }
    }
    return { key: own, min, max, vertices: corners, faces: triangles, bvh: null, footY: footY ?? footYOf(part, min[1]) };
  };
  const whole = made(key, vertices, faces);
  if (ranges.length < 2) return { whole, parts: [whole] };
  const owners: Array<{ from: number; key: string }> = [];
  const parts: CoveringPart[] = [];
  let face = 0;
  ranges.forEach(({ start, end }, index) => {
    const from = face;
    while (face < faces.length && faces[face].every((corner) => corner >= start && corner < end)) face += 1;
    if (face === from) return;
    const own = `${key}/${index}`;
    owners.push({ from, key: own });
    parts.push(made(own, vertices.slice(start, end), faces.slice(from, face).map(([a, b, c]) => [a - start, b - start, c - start]), whole.footY));
  });
  // The faces come in the order of the corners; should they ever not, the group stays one body.
  if (face !== faces.length || parts.length < 2) return { whole, parts: [whole] };
  whole.owners = owners;
  return { whole, parts };
}

/** The cover the given bodies give each other; `overhangBodies` picks the visible solids. */
export function overhangCover(shapes: readonly WorkplaneShape[]): OverhangCover {
  const parts: CoveringPart[] = [];
  const byKey = new Map<string, CoveringPart>();
  const partsOf = new Map<WorkplaneShape, KeyedPart[]>();
  for (const shape of overhangBodies(shapes)) {
    const keyed = partKeys(shape);
    partsOf.set(shape, keyed);
    for (const { part, key } of keyed) {
      const flat = part.importedMesh ? mirroredWinding(part, importedMeshWorldPositions(part)) : null;
      if (flat) {
        if (flat.length < 9) continue;
        let minX = Infinity, minY = Infinity, minZ = Infinity;
        let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
        for (let i = 0; i < flat.length; i += 3) {
          const x = flat[i], y = flat[i + 1], z = flat[i + 2];
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
          minZ = Math.min(minZ, z);
          maxZ = Math.max(maxZ, z);
        }
        const covering: CoveringPart = { key, min: [minX, minY, minZ], max: [maxX, maxY, maxZ], flatPositions: flat, bvh: null, footY: footYOf(part, minY) };
        parts.push(covering);
        byKey.set(key, covering);
        continue;
      }
      const covering = coveringPartsOf(part, key);
      if (!covering.whole.faces!.length) continue;
      byKey.set(key, covering.whole);
      for (const own of covering.parts) {
        parts.push(own);
        byKey.set(own.key, own);
      }
    }
  }
  return { parts, byKey, partsOf };
}

function coveringTree(part: CoveringPart) {
  if (!part.bvh) {
    const geometry = new THREE.BufferGeometry();
    if (part.flatPositions) {
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(part.flatPositions), 3));
    } else {
      // Filled in a loop: flat() made a list of every number first.
      const vertices = part.vertices!;
      const faces = part.faces!;
      const positions = new Float32Array(vertices.length * 3);
      vertices.forEach((vertex, index) => positions.set(vertex, index * 3));
      const indices = new Uint32Array(faces.length * 3);
      faces.forEach((face, index) => indices.set(face, index * 3));
      geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    }
    part.bvh = new MeshBVH(geometry);
  }
  return part.bvh;
}

const coverRay = new THREE.Ray();

/** Whether the point lies inside a closed part: a ray from it crosses the surface an odd number of times. */
function insidePart(part: CoveringPart, point: Point) {
  for (let axis = 0; axis < 3; axis += 1) {
    if (point[axis] < part.min[axis] - COVER_STEP_MM || point[axis] > part.max[axis] + COVER_STEP_MM) return false;
  }
  const tree = coveringTree(part);
  let votes = 0;
  for (let ray = 0; ray < COVER_RAYS.length; ray += 1) {
    coverRay.origin.set(point[0], point[1], point[2]);
    coverRay.direction.copy(COVER_RAYS[ray]);
    if (tree.raycast(coverRay, THREE.DoubleSide).length % 2 === 1) votes += 1;
    // Two of three decide: once two agree, the third cannot change the answer.
    if (ray === 1 && votes !== 1) break;
  }
  return votes >= 2;
}

/**
 * Whether the part is there right outside a face, at `without`, but ends before the step the face is read at: a film
 * under a box, or a beam whose underside lies a few thousandths of a millimetre lower. The end is looked for first: a
 * point right on the part's side wall may read as inside too, and nothing ends below it.
 */
function endsWithinStep(part: CoveringPart, without: Point, outward: Point) {
  for (let axis = 0; axis < 3; axis += 1) {
    if (without[axis] < part.min[axis] - COVER_STEP_MM || without[axis] > part.max[axis] + COVER_STEP_MM) return false;
  }
  coverRay.origin.set(without[0], without[1], without[2]);
  coverRay.direction.set(outward[0], outward[1], outward[2]);
  if (!coveringTree(part).raycastFirst(coverRay, THREE.DoubleSide, 0, COVER_STEP_MM - SAME_PLACE_MM + COVER_ROUNDING_MM)) return false;
  return insidePart(part, without);
}

/**
 * How much of a face is open to the air (0 to 1): the share of its pieces that do not lie in another part of the
 * cover, or rest on one, or lie in the same place as the face of a part before it that counts there. `own` names the
 * face's part, which never covers itself. With `sharedWith`, only the parts named there take a place they share.
 */
export function openShare(cover: OverhangCover, own: string, corners: readonly [Point, Point, Point], outward: Point, sharedWith?: ReadonlySet<string>) {
  const [a, b, c] = corners;
  const minX = Math.min(a[0], b[0], c[0]), maxX = Math.max(a[0], b[0], c[0]);
  const minY = Math.min(a[1], b[1], c[1]), maxY = Math.max(a[1], b[1], c[1]);
  const minZ = Math.min(a[2], b[2], c[2]), maxZ = Math.max(a[2], b[2], c[2]);
  const near: CoveringPart[] = [];
  // Those of them that come before the face's own part in the cover.
  let before = 0;
  for (const part of cover.parts) {
    if (part.key === own) {
      before = near.length;
      continue;
    }
    if (maxX >= part.min[0] - COVER_STEP_MM && minX <= part.max[0] + COVER_STEP_MM
      && maxY >= part.min[1] - COVER_STEP_MM && minY <= part.max[1] + COVER_STEP_MM
      && maxZ >= part.min[2] - COVER_STEP_MM && minZ <= part.max[2] + COVER_STEP_MM) {
      near.push(part);
    }
  }
  if (!near.length) return 1;
  const longest = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]), Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]));
  const steps = Math.min(COVER_SAMPLE_STEPS, Math.max(1, Math.ceil(longest / COVER_SAMPLE_MM)));
  let open = 0;
  const at = (u: number, v: number, step: number): Point => {
    const w = 1 - u - v;
    return [
      a[0] * w + b[0] * u + c[0] * v + outward[0] * step,
      a[1] * w + b[1] * u + c[1] * v + outward[1] * step,
      a[2] * w + b[2] * u + c[2] * v + outward[2] * step,
    ];
  };
  // The face cut into steps² equal small triangles, each read at its middle.
  const read = (u: number, v: number) => {
    const outside = at(u, v, COVER_STEP_MM);
    if (near.some((part) => insidePart(part, outside))) return;
    const without = at(u, v, SAME_PLACE_MM);
    if (near.some((part) => endsWithinStep(part, without, outward))) return;
    // Another part lies just inside the face, but not just outside it: that part's face lies in the same place (two
    // overlapping beams at one height). It prints once, so it counts for the first of the two only - unless that one
    // is the foot of a breakaway base there, which does not count at all.
    if (before > 0) {
      const within = at(u, v, -SAME_PLACE_MM);
      for (let index = 0; index < before; index += 1) {
        const { key, footY } = near[index];
        if ((sharedWith && !sharedWith.has(key)) || (footY !== undefined && maxY <= footY)) continue;
        if (insidePart(near[index], within) && !insidePart(near[index], without)) return;
      }
    }
    open += 1;
  };
  for (let i = 0; i < steps; i += 1) {
    for (let j = 0; i + j < steps; j += 1) {
      read((i + 1 / 3) / steps, (j + 1 / 3) / steps);
      if (i + j < steps - 1) read((i + 2 / 3) / steps, (j + 2 / 3) / steps);
    }
  }
  return open / (steps * steps);
}

/**
 * A body's overhangs, read from its triangles in the world: a bundle's parts together, without its holes. A part on a
 * breakaway base is read on its own, without the foot that hangs over the socket on purpose (#1633). With
 * `startsWithinMm` only the faces that begin no higher than this above the plate are read. With a `cover`, faces that
 * lie in another visible body or rest on one do not count (#2139). `forSum`: the figure is added to those of the other
 * bodies in the cover, so a place it shares with one before it is left to that one; by itself a body keeps it.
 */
export function bodyOverhang(shape: WorkplaneShape, angle: number, startsWithinMm = Infinity, cover?: OverhangCover, forSum = false): BodyOverhang {
  const parts = cover?.partsOf?.get(shape) ?? partKeys(shape);
  const onBase = parts.filter(({ part }) => standsOnBreakawayBase(part));
  const rest = parts.filter(({ part }) => !standsOnBreakawayBase(part));
  // Which part each triangle comes from, as runs: the first triangle of each part and its key.
  type Mesh = {
    vertices?: Vec3[];
    faces?: [number, number, number][];
    flatPositions?: Float64Array;
    box?: { min: Point; max: Point };
    footMm: number;
    owners: Array<{ from: number; key: string }>;
  };
  // The cover has read each part's mesh already: read again, an imported mesh of a million triangles made ten million
  // small arrays a second time, on the thread the editor runs on.
  const singlePartMesh = (part: WorkplaneShape, key: string, footMm: number): Mesh => {
    const cached = cover?.byKey?.get(key);
    if (cached?.flatPositions) {
      return { flatPositions: cached.flatPositions, box: { min: cached.min, max: cached.max }, footMm, owners: [{ from: 0, key }] };
    }
    if (cached?.vertices && cached.faces) {
      return { vertices: cached.vertices, faces: cached.faces, box: { min: cached.min, max: cached.max }, footMm, owners: cached.owners ?? [{ from: 0, key }] };
    }
    const flat = part.importedMesh ? mirroredWinding(part, importedMeshWorldPositions(part)) : null;
    if (flat) return { flatPositions: flat, footMm, owners: [{ from: 0, key }] };
    return { ...indexedMeshOf(part, key), footMm };
  };
  // With a cover that has not kept this mesh, a plain group is still told apart as the cover's parts are.
  const indexedMeshOf = (part: WorkplaneShape, key: string): { vertices: Vec3[]; faces: [number, number, number][]; owners: Mesh["owners"] } => {
    const cached = cover?.byKey?.get(key) ?? (cover ? coveringPartsOf(part, key).whole : undefined);
    const { vertices, faces } = cached?.vertices && cached.faces ? { vertices: cached.vertices, faces: cached.faces } : meshForShape(part);
    return { vertices, faces, owners: cached?.owners ?? [{ from: 0, key }] };
  };
  const meshes: Mesh[] = onBase.map(({ part, key }) => singlePartMesh(part, key, BREAKAWAY_FOOT_MM));
  if (rest.length === 1) meshes.push(singlePartMesh(rest[0].part, rest[0].key, 0));
  else if (rest.length > 1) {
    const vertices: Vec3[] = [];
    const faces: [number, number, number][] = [];
    const owners: Mesh["owners"] = [];
    rest.forEach(({ part, key }) => {
      const first = faces.length;
      const mesh = indexedMeshOf(part, key);
      for (const own of mesh.owners) owners.push({ from: first + own.from, key: own.key });
      appendMeshData(vertices, faces, { name: "", vertices: mesh.vertices, faces: mesh.faces });
    });
    meshes.push({ vertices, faces, footMm: 0, owners });
  }
  const ownKeys = forSum ? undefined : new Set(meshes.flatMap(({ owners }) => owners.map(({ key }) => key)));
  let areaMm2 = 0;
  let lowestY: number | null = null;
  let steepestDegrees: number | null = null;
  for (const mesh of meshes) {
    // Only faces that begin within `startsWithinMm` of the plate count: a mesh that lies wholly higher has none, and
    // is not read at all (the orientation of its faces alone takes a walk over all of them).
    if (Number.isFinite(startsWithinMm)) {
      const lowest = mesh.box
        ? mesh.box.min[1]
        : mesh.flatPositions
          ? lowestFlatY(mesh.flatPositions)
          : lowestVertexY(mesh.vertices!);
      if (lowest > startsWithinMm) continue;
    }
    // The run a face lies in: the last one that begins no later than it (a part without faces has an empty run).
    const ownerOf = (face: number) => {
      let low = 0;
      let high = mesh.owners.length - 1;
      while (low < high) {
        const middle = (low + high + 1) >> 1;
        if (mesh.owners[middle].from <= face) low = middle;
        else high = middle - 1;
      }
      return mesh.owners[low].key;
    };
    // Only parts whose box comes near this mesh's box can cover one of its faces: the others are left out once here,
    // not at every face pointing down (200 bodies standing apart asked all 200 for each of their faces).
    const nearCover = cover && cover.parts.length > 1
      ? (mesh.box
        ? coverNearBox(cover, mesh.box.min, mesh.box.max, mesh.owners)
        : mesh.flatPositions
          ? coverNearFlat(cover, mesh.flatPositions, mesh.owners)
          : coverNear(cover, mesh.vertices!, mesh.owners))
      : null;
    // A bundle's parts lie in one mesh, so all of them are near its box: each part is asked once more for the parts
    // near its own box, or every face of a bundle of a thousand parts looked through all thousand.
    const nearPart = new Map<string, OverhangCover | null>();
    const coverOfPart = (key: string) => {
      const known = nearPart.get(key);
      if (known !== undefined) return known;
      const own = mesh.owners.length > 1 ? nearCover!.byKey?.get(key) : undefined;
      const near = own ? coverNearBox(nearCover!, own.min, own.max, [{ key }]) : nearCover!;
      nearPart.set(key, near);
      return near;
    };
    const share = nearCover
      ? (corners: readonly [Point, Point, Point], outward: Point, face: number) => {
        const key = ownerOf(face);
        const near = coverOfPart(key);
        return near ? openShare(near, key, corners, outward, ownKeys) : 1;
      }
      : undefined;
    const found = mesh.flatPositions
      ? overhangAreaFlat(mesh.flatPositions, angle, 0, mesh.footMm, startsWithinMm, share)
      : overhangArea(mesh.vertices!, mesh.faces!, angle, 0, mesh.footMm, startsWithinMm, share);
    areaMm2 += found.areaMm2;
    if (found.lowestY !== null) lowestY = lowestY === null ? found.lowestY : Math.min(lowestY, found.lowestY);
    if (found.steepestDegrees !== null) steepestDegrees = steepestDegrees === null ? found.steepestDegrees : Math.max(steepestDegrees, found.steepestDegrees);
  }
  return { id: shape.id, name: shape.name, areaMm2, lowestY, steepestDegrees };
}

function coverNearBox(cover: OverhangCover, min: Point, max: Point, owners: ReadonlyArray<{ key: string }>): OverhangCover | null {
  const [minX, minY, minZ] = min;
  const [maxX, maxY, maxZ] = max;
  // A NaN corner leaves the box unknown: keep every part, as before.
  if (!(minX <= maxX && minY <= maxY && minZ <= maxZ)) return cover;
  const parts = cover.parts.filter((part) => (
    maxX >= part.min[0] - COVER_STEP_MM && minX <= part.max[0] + COVER_STEP_MM
    && maxY >= part.min[1] - COVER_STEP_MM && minY <= part.max[1] + COVER_STEP_MM
    && maxZ >= part.min[2] - COVER_STEP_MM && minZ <= part.max[2] + COVER_STEP_MM
  ));
  if (!parts.length || (owners.length === 1 && parts.every((part) => part.key === owners[0].key))) return null;
  return { parts, byKey: cover.byKey };
}

function coverNearFlat(cover: OverhangCover, flat: Float64Array, owners: ReadonlyArray<{ key: string }>): OverhangCover | null {
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < flat.length; i += 3) {
    const x = flat[i], y = flat[i + 1], z = flat[i + 2];
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  return coverNearBox(cover, [minX, minY, minZ], [maxX, maxY, maxZ], owners);
}

/**
 * The parts of the cover whose box, widened by the step a face is read at, meets the box of these vertices; null when
 * none but the mesh's own single part does, as then every face is open (the same as reading with no cover).
 */
function coverNear(cover: OverhangCover, vertices: readonly Vec3[], owners: ReadonlyArray<{ key: string }>): OverhangCover | null {
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let index = 0; index < vertices.length; index += 1) {
    const vertex = vertices[index];
    if (vertex[0] < minX) minX = vertex[0];
    if (vertex[0] > maxX) maxX = vertex[0];
    if (vertex[1] < minY) minY = vertex[1];
    if (vertex[1] > maxY) maxY = vertex[1];
    if (vertex[2] < minZ) minZ = vertex[2];
    if (vertex[2] > maxZ) maxZ = vertex[2];
  }
  return coverNearBox(cover, [minX, minY, minZ], [maxX, maxY, maxZ], owners);
}

function lowestFlatY(flat: Float64Array) {
  let lowest = Infinity;
  for (let i = 1; i < flat.length; i += 3) if (flat[i] < lowest) lowest = flat[i];
  return lowest;
}

function lowestVertexY(vertices: readonly Vec3[]) {
  let lowest = Infinity;
  for (let index = 0; index < vertices.length; index += 1) if (vertices[index][1] < lowest) lowest = vertices[index][1];
  return lowest;
}

/** The overhang an edge treatment makes right where the body lies on the plate: its steepest angle against the limit. */
export type PlateEdgeOverhang = {
  angle: number;
  degrees: number;
};

/**
 * The treated body is meshed anew, in finer or coarser steps than before, and only the lowest step of a curve begins
 * on the plate: a curve that hung over there anyway measures differently by as much as its steps differ. Less than
 * this more area, or less than twice the area, is that and not an overhang the treatment made.
 */
const PLATE_EDGE_AREA_NOISE = 0.01;
const PLATE_EDGE_AREA_GROWTH = 2;

/**
 * Whether a body prints without supports where it lies on the plate once its edges are treated. A fillet on an edge
 * the body stands on begins level with the plate and leans out from there, so its first layers hang in the air; a
 * chamfer at the limit does not. Read from the faces that begin on the plate, before and after: only what the
 * treatment adds counts, so a ball that overhangs there anyway says nothing about its edges. Null when the treated
 * edge prints as it is.
 */
// Kept per body, not in one place for the module: that held the last body tried, with its mesh, after it was gone.
const plateBefore = new WeakMap<WorkplaneShape, { angle: number; found: BodyOverhang }>();

export function plateEdgeOverhang(before: WorkplaneShape, after: WorkplaneShape, angle: number): PlateEdgeOverhang | null {
  const treated = bodyOverhang(after, angle, OVERHANG_PLATE_TOLERANCE);
  if (treated.steepestDegrees === null || treated.areaMm2 <= 0) return null;
  // The body before does not change while its edges are tried out: read once, not at every step of the preview.
  let known = plateBefore.get(before);
  if (!known || known.angle !== angle) {
    known = { angle, found: bodyOverhang(before, angle, OVERHANG_PLATE_TOLERANCE) };
    plateBefore.set(before, known);
  }
  const untreated = known.found;
  if (treated.areaMm2 <= untreated.areaMm2 * PLATE_EDGE_AREA_GROWTH + PLATE_EDGE_AREA_NOISE) return null;
  return { angle, degrees: treated.steepestDegrees };
}

/** All visible bodies together, as the line under the view shows them: the area to support and the steepest overhang. */
export type OverhangFigures = {
  angle: number;
  areaMm2: number;
  steepest: { degrees: number; id: string; name: string } | null;
};

/** Faces that lie in another visible body or rest on one are left out: they never print as a surface (#2139). */
export function overhangFigures(shapes: readonly WorkplaneShape[], angle: number): OverhangFigures {
  let areaMm2 = 0;
  let steepest: OverhangFigures["steepest"] = null;
  const cover = overhangCover(shapes);
  for (const shape of overhangBodies(shapes)) {
    const body = bodyOverhang(shape, angle, Infinity, cover, true);
    areaMm2 += body.areaMm2;
    if (body.steepestDegrees !== null && (!steepest || body.steepestDegrees > steepest.degrees)) {
      steepest = { degrees: body.steepestDegrees, id: exportBundleScopeOf(shape) ?? shape.id, name: displayShapeName(shape) };
    }
  }
  return { angle, areaMm2, steepest };
}

/** Square centimetres the way the line says them: two places below 1 (more when tiny so positive area never reads as 0), one below 10, none above. */
function squareCentimetres(areaMm2: number) {
  const cm2 = areaMm2 / 100;
  const digits = cm2 >= 0.5e-6 && cm2 < 0.005 ? Math.min(6, Math.ceil(-Math.log10(cm2))) : cm2 < 1 ? 2 : cm2 < 10 ? 1 : 0;
  return cm2.toLocaleString(numberLocale(), { maximumFractionDigits: digits });
}

/**
 * The line under the view while overhangs are shown. Below the limit the steepest angle is rounded down; once faces
 * pass the limit it never rounds down to the limit itself. The area is what the hatching marks.
 */
export function overhangFiguresText(figures: OverhangFigures) {
  const { angle, areaMm2, steepest } = figures;
  if (!steepest) return t("overhang.figuresNone");
  const floored = Math.floor(steepest.degrees);
  const degrees = areaMm2 > 0 && steepest.degrees > angle && floored <= angle ? Math.ceil(steepest.degrees) : floored;
  if (areaMm2 <= 0) return t("overhang.figuresBelow", { angle: degrees, name: steepest.name, limit: angle });
  return t("overhang.figures", { angle: degrees, name: steepest.name, area: squareCentimetres(areaMm2), limit: angle });
}

/**
 * importedMeshWorldPositions keeps the stored winding, while meshForShape turns every triangle round when the body is
 * mirrored on an odd number of axes. Open or damaged imports are oriented by their winding, so the flat path turns the
 * corners round the same way to give the same overhang figures as before.
 */
function mirroredWinding(shape: WorkplaneShape, flat: Float64Array | null): Float64Array | null {
  if (!flat || mirroredAxisCount(shape) % 2 === 0) return flat;
  for (let i = 0; i + 8 < flat.length; i += 9) {
    for (let k = 0; k < 3; k += 1) {
      const b = flat[i + 3 + k];
      flat[i + 3 + k] = flat[i + 6 + k];
      flat[i + 6 + k] = b;
    }
  }
  return flat;
}
