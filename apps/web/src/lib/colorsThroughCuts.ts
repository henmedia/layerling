/**
 * The colours of a body through the cuts an export makes (cutInColors in editorBooleans.ts). The kernel lays new triangles
 * wherever it cuts or joins, as long as the flat side they lie in, whatever colours were on it. So a body goes in with a
 * run for each colour, a hole with its walls divided where the parts of the body behind them meet, and a group is joined
 * part by part, each keeping the ground it shares with a later one.
 */
import type { ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import type { MeshBVH } from "three-mesh-bvh";
import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { exportColorKey } from "@/lib/exportColors";
import { openFaces } from "@/lib/facePaintCut";
import { noteManifoldFault } from "@/lib/manifoldHandle";
import { withShellsJoined } from "@/lib/manifoldSplit";
import { closeSeams } from "@/lib/meshSeams";
import { facesBelow, meshDividedAlongColors, meshOfFlat } from "@/lib/paintMesh";
import { startsInside } from "@/lib/partColorCover";
import { meshOfKernel, runColors, solidInColorRuns } from "@/lib/pieceOfPaintedBody";
import { drawnMeshVolume, meshWithShellsApart, sameVolume, shakenMesh, SHAKES } from "@/lib/touchingShells";

type ManifoldSolid = InstanceType<ManifoldToplevel["Manifold"]>;

/** A mesh with the colour of each of its faces. */
export type ColoredMesh = { mesh: MeshData; colors: string[] };

/** Telling the bodies of a mesh apart takes half a second at this many triangles. */
const MAX_SHELL_FACES = 250_000;
/** Above this many triangles a mesh is not read again shaken. */
const MAX_SHAKEN_FACES = 50_000;

/**
 * A closed mesh as a solid with a run for each colour of its faces, which `runs` is told; null where the kernel does not
 * take it whole that way. When the plain reading loses some of it, it is read as exactly as the kernel can, then with the
 * bodies in it that touch along an edge told apart and its points moved by a hair, as in withTouchingShellsWhole
 * (editorBooleans.ts). What is made goes into `created`.
 */
export function coloredSolid(runtime: ManifoldToplevel, { mesh, colors }: { mesh: MeshData; colors: readonly string[] }, runs: Map<number, string>, created: ManifoldSolid[]): ManifoldSolid | null {
  if (colors.length !== mesh.faces.length || !colors.length) return null;
  const drawn = drawnMeshVolume(mesh);
  const read = (whole: MeshData, of: readonly string[], tolerance: number, merge: boolean) => {
    const found = new Map<number, string>();
    try {
      const solid = solidInColorRuns(runtime, whole, of, found, tolerance, merge);
      created.push(solid);
      if (solid.status() !== "NoError" || solid.numTri() < 1 || !sameVolume(solid.volume(), drawn)) return null;
      found.forEach((color, id) => runs.set(id, color));
      return solid;
    } catch (error) {
      if (noteManifoldFault(error)) throw error;
      return null;
    }
  };
  const plain = read(mesh, colors, 0.0001, true) ?? read(mesh, colors, 0, true);
  if (plain || mesh.faces.length > MAX_SHELL_FACES) return plain;
  // meshWithShellsApart leaves out the faces that shrank to a line: without them its faces are these, one by one.
  const place = mesh.vertices.map((vertex) => vertex.map(Math.fround).join());
  const kept = mesh.faces.flatMap(([a, b, c], face) => (place[a] !== place[b] && place[b] !== place[c] && place[c] !== place[a] ? [face] : []));
  const full = { ...mesh, faces: kept.map((face) => mesh.faces[face]) };
  const told = [false, true].flatMap((shellsFirst) => meshWithShellsApart(full, shellsFirst) ?? []);
  if (told.some((apart) => apart.faces.length !== kept.length)) return null;
  const keptColors = kept.map((face) => colors[face]);
  for (const shake of mesh.faces.length > MAX_SHAKEN_FACES ? [0] : [0, ...SHAKES]) {
    for (const apart of told) {
      const shaken = shake ? shakenMesh(apart, shake) : null;
      const solid = read(shaken?.mesh ?? apart, keptColors, shaken ? 0 : 0.0001, false);
      if (!solid) continue;
      if (!shaken) return solid;
      const inPlace = solid.translate(shaken.middle);
      created.push(inPlace);
      return inPlace;
    }
  }
  return null;
}

/** A part of a body as a solid in the world, in the one colour it has inside, with the box round it. */
type InnerPart = { probe: THREE.Mesh; box: THREE.Box3; color: string };
/** ... and with the colour of each of its faces where it is painted. */
type ColoredPart = InnerPart & { faceColors?: readonly string[] };

/** A part as a mesh, three corners of its own to each face. */
function meshOfPart({ probe }: InnerPart): MeshData {
  const position = probe.geometry.getAttribute("position");
  return {
    name: "part",
    vertices: Array.from({ length: position.count }, (_, at): Vec3 => [position.getX(at), position.getY(at), position.getZ(at)]),
    faces: Array.from({ length: position.count / 3 }, (_, at): [number, number, number] => [at * 3, at * 3 + 1, at * 3 + 2]),
  };
}

/** How far (mm) beyond the wall of a hole the part it runs through is looked for, as exportFaceColors does. */
const BEHIND_WALL = 0.02;
/** The same for a wall divided where the parts end: just far enough to be out of what the kernel rounds and a hole is wider by. */
const JUST_BEHIND_WALL = 0.003;
/** How much (mm) a part is made larger where its own faces lie in the surface it divides and the kernel cannot tell them apart: the first that leaves no gap. */
const PART_GROWTHS = [0.0005, 0.0008, 0.0012, 0.002];
/** The run of the walls no part is behind. */
const NO_PART = "";
/** Oblique, so that a ray rarely runs along an edge or a face. */
const PART_PROBE = new THREE.Vector3(0.5773, 0.5774, 0.5775).normalize();

/** A mesh with its walls moved out by so many mm (widenedCutterMesh in editorBooleans.ts). */
export type Grown = (mesh: MeshData, by: number) => MeshData;

const colorKey = ({ color }: InnerPart) => exportColorKey(color) ?? color;

/**
 * Parts that can divide a surface in one go: of one colour, and joined without losing a border that shows. Where two of
 * them lie in each other the border of one inside the other is gone, and is needed if a part of another colour is there.
 */
function cuttingTogether(parts: readonly InnerPart[], all: readonly InnerPart[]): InnerPart[][] {
  const lists: { color: string; parts: InnerPart[]; boxes: THREE.Box3[] }[] = [];
  const shared = new THREE.Box3();
  const needed = (box: THREE.Box3, other: THREE.Box3, color: string) => {
    shared.copy(box).intersect(other);
    return !shared.isEmpty() && all.some((part) => colorKey(part) !== color && part.box.intersectsBox(shared));
  };
  parts.forEach((part) => {
    const color = colorKey(part);
    const box = part.box.clone().expandByScalar(BEHIND_WALL);
    const list = lists.find((entry) => entry.color === color && !entry.boxes.some((other) => needed(box, other, color)));
    if (list) {
      list.parts.push(part);
      list.boxes.push(box);
    } else lists.push({ color, parts: [part], boxes: [box] });
  });
  return lists.map((list) => list.parts);
}

/** Gives lists of parts as one solid, each part larger by `by` and read by the kernel once however often it is asked for; null where it takes none of them. */
export type PartSolids = (parts: readonly InnerPart[], by: number) => ManifoldSolid | null;

export function partSolids(runtime: ManifoldToplevel, grown: Grown, created: ManifoldSolid[]): PartSolids {
  const known = new Map<InnerPart, Map<number, ManifoldSolid | null>>();
  const solidOf = (part: InnerPart, by: number) => {
    const sizes = known.get(part) ?? new Map<number, ManifoldSolid | null>();
    known.set(part, sizes);
    if (!sizes.has(by)) {
      const drawn = meshOfPart(part);
      const mesh = by ? grown(drawn, by) : drawn;
      const solid = coloredSolid(runtime, { mesh, colors: mesh.faces.map(() => part.color) }, new Map(), created);
      sizes.set(by, solid && withShellsJoined(runtime, solid, created));
    }
    return sizes.get(by)!;
  };
  return (parts, by) => {
    const solids = parts.flatMap((part) => solidOf(part, by) ?? []);
    if (solids.length < 2) return solids[0] ?? null;
    const joined = runtime.Manifold.union(solids);
    created.push(joined);
    return joined.status() === "NoError" ? joined : null;
  };
}

type Box = { min: ArrayLike<number>; max: ArrayLike<number> };
const boxesMeet = (one: Box, other: Box) => [0, 1, 2].every((axis) => one.min[axis] <= other.max[axis] && other.min[axis] <= one.max[axis]);

/**
 * The surface of a solid divided wherever the surface of one of the `volumes` runs through it, and the run each face
 * belongs to (`runOf`). The kernel splits the solid itself, volume after volume, and the faces that come from it are put
 * together again: read back from its mesh in between, a body whose parts touch lost some of itself. Null where the faces do
 * not close, as when a volume has a face in the surface, or do not hold what the solid holds.
 */
function dividedSurface(solid: ManifoldSolid, volumes: readonly ManifoldSolid[], created: ManifoldSolid[]): { mesh: MeshData; runOf: number[] } | null {
  const whole = solid.getMesh();
  const own = new Set(whole.runOriginalID);
  (whole as { delete?: () => void }).delete?.();
  let pieces = [solid];
  for (const volume of volumes) {
    const reach = volume.boundingBox();
    pieces = pieces.flatMap((piece) => {
      if (!boxesMeet(piece.boundingBox(), reach)) return [piece];
      const halves = piece.split(volume);
      created.push(...halves);
      const left = halves.filter((half) => half.numTri() > 0);
      return left.length > 1 ? left : [piece];
    });
  }
  const positions: number[] = [];
  const faces: number[] = [];
  const from: number[] = [];
  for (const piece of pieces) {
    const mesh = piece.getMesh();
    try {
      const { vertProperties, triVerts, numProp, runOriginalID, runIndex } = mesh;
      const offset = positions.length / 3;
      for (let at = 0; at + 2 < vertProperties.length; at += numProp) positions.push(vertProperties[at], vertProperties[at + 1], vertProperties[at + 2]);
      runOriginalID.forEach((id, run) => {
        if (!own.has(id)) return;
        for (let corner = runIndex[run]; corner < runIndex[run + 1]; corner += 1) faces.push(triVerts[corner] + offset);
        for (let face = runIndex[run] / 3; face < runIndex[run + 1] / 3; face += 1) from.push(id);
      });
    } finally {
      (mesh as { delete?: () => void }).delete?.();
    }
  }
  const closed = closeSeams(positions, faces);
  // Where two bodies touch along an edge more than two faces meet there, as many running one way as the other.
  if (!closed.closed && openFaces(closed.faces, true).length > 0) return null;
  const mesh = meshOfFlat("", closed);
  return sameVolume(drawnMeshVolume(mesh), solid.volume()) ? { mesh, runOf: closed.source.map((face) => from[face]) } : null;
}

/**
 * dividedSurface with lists of parts. One whose own face lies in the surface leaves it open there: a hair larger it does
 * not (`sizes`, tried in turn). Together where that works, else list by list, those left out that do not work at all.
 */
function dividedByParts(solid: ManifoldSolid, lists: readonly InnerPart[][], sizes: readonly number[], solidOf: PartSolids, created: ManifoldSolid[]) {
  const at = (size: number) => lists.flatMap((list) => solidOf(list, size) ?? []);
  let best = dividedSurface(solid, at(sizes[0]), created);
  if (best) return best;
  const taken: ManifoldSolid[] = [];
  for (const list of lists) {
    for (const size of sizes) {
      const volume = solidOf(list, size);
      const divided = volume && dividedSurface(solid, [...taken, volume], created);
      if (!divided) continue;
      best = divided;
      taken.push(volume);
      break;
    }
  }
  return best;
}

/**
 * The solid of a body's holes with its walls divided where one of the `parts` of the body ends and another begins, a run
 * for each colour: a wall right through boards of two colours is two long triangles, and one colour for each cannot be
 * true. Of parts that lie in each other the first has the place, as in the view. A wall no part is behind has no run in
 * `runs`. `boxes`: those of the holes one by one. Null where one colour alone is round them, or it would not be the same.
 */
export function cutterInPartColors(runtime: ManifoldToplevel, cutter: ManifoldSolid, boxes: readonly Box[], parts: readonly InnerPart[], solidOf: PartSolids, runs: Map<number, string>, created: ManifoldSolid[]): ManifoldSolid | null {
  const reaches = boxes.map(({ min, max }) => new THREE.Box3(new THREE.Vector3(min[0], min[1], min[2]), new THREE.Vector3(max[0], max[1], max[2])).expandByScalar(BEHIND_WALL));
  const near = parts.filter((part) => reaches.some((reach) => part.box.intersectsBox(reach)));
  if (new Set(near.map(colorKey)).size < 2) return null;
  const divided = dividedByParts(cutter, cuttingTogether(near, near), [0, ...PART_GROWTHS], solidOf, created);
  if (!divided) return null;
  const { mesh } = divided;
  const raycaster = new THREE.Raycaster();
  const hits: THREE.Intersection[] = [];
  const triangle = new THREE.Triangle();
  const [middle, normal, point] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const partAt = (place: THREE.Vector3) => near.find(({ probe, box }) => {
    if (!box.containsPoint(place)) return false;
    raycaster.set(place, PART_PROBE);
    hits.length = 0;
    probe.raycast(raycaster, hits);
    return startsInside(hits, probe, PART_PROBE);
  });
  const colors = mesh.faces.map((face) => {
    cornersOf(mesh, face, triangle).getMidpoint(middle);
    triangle.getNormal(normal);
    // Close by first: behind a strip along a border, further on, is the part beyond it.
    const part = partAt(point.copy(middle).addScaledVector(normal, JUST_BEHIND_WALL)) ?? partAt(point.copy(middle).addScaledVector(normal, BEHIND_WALL));
    return part?.color ?? NO_PART;
  });
  const found = new Map<number, string>();
  const solid = coloredSolid(runtime, { mesh, colors }, found, created);
  if (!solid) return null;
  found.forEach((color, id) => { if (color !== NO_PART) runs.set(id, color); });
  return solid;
}

function cornersOf({ vertices }: MeshData, face: readonly number[], triangle: THREE.Triangle) {
  triangle.a.fromArray(vertices[face[0]]);
  triangle.b.fromArray(vertices[face[1]]);
  triangle.c.fromArray(vertices[face[2]]);
  return triangle;
}

/** Planes and places are compared in steps of this many mm: flush faces stand in one plane to a hair of it. */
const PLANE_STEP = 1e-3;
/** How finely the way a face looks is told, in parts of 1, and how much of such a part rounding may turn a face of a few mm. */
const FACING_STEP = 1e-3;
const FACING_NOISE = 0.05;
const PLANE_NORMAL = new THREE.Vector3();

/** The plane a triangle lies in: the way it faces, in FACING_STEPs, and the PLANE_STEP it stands at along that, seen from `origin`. */
type Plane = { facing: [number, number, number]; step: number };

/** The plane of a triangle, null for one without an area. `origin` is near by: far from it a hair of a turn is a step. */
function planeOf(triangle: THREE.Triangle, origin: THREE.Vector3): Plane | null {
  if (triangle.getArea() < 1e-9) return null;
  const { x, y, z } = triangle.getNormal(PLANE_NORMAL);
  return { facing: [x / FACING_STEP, y / FACING_STEP, z / FACING_STEP], step: Math.round((PLANE_NORMAL.dot(triangle.a) - PLANE_NORMAL.dot(origin)) / PLANE_STEP) };
}

// 0 added: a rounded -0 is written as 0 is.
const planeKey = ({ facing, step }: Plane) => `${facing.map((part) => Math.round(part) + 0)},${step}`;

/** The keys of all the planes that may be this one, up to so many steps away: what is halfway between two FACING_STEPs was rounded to either. */
function planeKeysNear({ facing, step }: Plane, steps: number): string[] {
  const facings = facing.map((part) => [...new Set([Math.round(part - FACING_NOISE) + 0, Math.round(part + FACING_NOISE) + 0])])
    .reduce<number[][]>((made, ways) => made.flatMap((before) => ways.map((way) => [...before, way])), [[]]);
  return facings.flatMap((way) => Array.from({ length: 2 * steps + 1 }, (_, off) => `${way},${step + off - steps}`));
}

type FacePlane = Plane & { box: THREE.Box3; faces: THREE.Triangle[] };

/** A part's faces by the plane they lie in (planeKey), with the box round them. */
function facesByPlane({ probe }: InnerPart, origin: THREE.Vector3) {
  const planes = new Map<string, FacePlane>();
  const position = probe.geometry.getAttribute("position");
  for (let at = 0; at + 2 < position.count; at += 3) {
    const triangle = new THREE.Triangle().setFromAttributeAndIndices(position, at, at + 1, at + 2);
    const lies = planeOf(triangle, origin);
    if (!lies) continue;
    const key = planeKey(lies);
    const plane = planes.get(key) ?? { ...lies, box: new THREE.Box3(), faces: [] };
    planes.set(key, plane);
    plane.faces.push(triangle);
    [triangle.a, triangle.b, triangle.c].forEach((corner) => plane.box.expandByPoint(corner));
  }
  return planes;
}

/** So many pairs of faces are looked at to say whether two planes' faces lie on each other; beyond, they are taken to. */
const MOST_PAIRS = 20_000;

/** Whether some of the faces of two planes that are one lie on each other, by more than a side they have in common. */
function facesMeet(one: FacePlane, other: FacePlane): boolean {
  if (!one.box.clone().expandByScalar(PLANE_STEP).intersectsBox(other.box)) return false;
  if (one.faces.length * other.faces.length > MOST_PAIRS) return true;
  const normal = one.faces[0].getNormal(new THREE.Vector3());
  const axis = new THREE.Vector3();
  const corners = ({ a, b, c }: THREE.Triangle) => [a, b, c];
  // Two flat triangles lie apart when one side of either has all of the other beyond it.
  const apart = (sides: THREE.Triangle, from: THREE.Triangle) => corners(sides).some((corner, at) => {
    axis.crossVectors(normal, corners(sides)[(at + 1) % 3].clone().sub(corner)).normalize();
    const edge = axis.dot(corner) + 3 * PLANE_STEP;
    return corners(from).every((point) => axis.dot(point) <= edge);
  });
  return one.faces.some((left) => other.faces.some((right) => !apart(left, right) && !apart(right, left)));
}

/**
 * For each part the earlier ones in other colours it shares ground with: both have faces in one plane, turned the same
 * way, that lie on each other, as the top of a label let in flush with a plate lies on the plate's own.
 */
export function partsSharingGround(parts: readonly ColoredPart[]): number[][] {
  const planes = parts.map((): ReturnType<typeof facesByPlane> | null => null);
  const origin = parts[0]?.box.getCenter(new THREE.Vector3()) ?? new THREE.Vector3();
  const planesOf = (part: number) => (planes[part] ??= facesByPlane(parts[part], origin));
  const colors = parts.map(colorKey);
  const share = (one: number, other: number) => {
    // Two of one colour have nothing to tell apart, unless one of them is painted.
    if (colors[one] === colors[other] && !parts[one].faceColors && !parts[other].faceColors) return false;
    if (!parts[one].box.intersectsBox(parts[other].box)) return false;
    const [few, many] = [planesOf(one), planesOf(other)].sort((left, right) => left.size - right.size);
    return [...few.values()].some((plane) => planeKeysNear(plane, 1).some((key) => {
      const other = many.get(key);
      return Boolean(other && facesMeet(plane, other));
    }));
  };
  return parts.map((_, index) => Array.from({ length: index }, (_none, earlier) => earlier).filter((earlier) => share(earlier, index)));
}

/**
 * The parts of a group joined to one solid, a run for each colour of each part, its paint too (`runs`), and as a mesh with
 * the colour of every face; `pile` is the group as it is drawn, its parts side by side. Of two faces in one place the
 * kernel keeps either, in triangles that run right across the other: a label let in flush with a plate was gone from the
 * plate's top. The first part in the list has the ground two of them share (`sharing`, see partsSharingGround), as in the
 * view of a plain group: the mesh is divided there and the ground takes its colours (`shared`); the shape stays as it is.
 * Null where the parts do not make up the pile, or the kernel does not take one of them.
 */
export function partsJoinedInColors(runtime: ManifoldToplevel, pile: MeshData, parts: readonly ColoredPart[], sharing: readonly (readonly number[])[], solidOf: PartSolids, created: ManifoldSolid[]): (ColoredMesh & { solid: ManifoldSolid; runs: Map<number, string>; shared: boolean }) | null {
  const partOf = new Map<number, number>();
  const runs = new Map<number, string>();
  const solids: ManifoldSolid[] = [];
  let volume = 0;
  for (const [index, part] of parts.entries()) {
    const mesh = meshOfPart(part);
    const own = new Map<number, string>();
    const solid = coloredSolid(runtime, { mesh, colors: part.faceColors ?? mesh.faces.map(() => part.color) }, own, created);
    if (!solid) return null;
    volume += solid.volume();
    // A part can be a pile itself, a plain group in the group: the kernel would count twice where its bodies overlap.
    solids.push(withShellsJoined(runtime, solid, created));
    own.forEach((color, id) => {
      runs.set(id, color);
      partOf.set(id, index);
    });
  }
  if (!solids.length || !sameVolume(volume, drawnMeshVolume(pile))) return null;
  const solid = solids.length > 1 ? runtime.Manifold.union(solids) : solids[0];
  created.push(solid);
  if (solid.status() !== "NoError" || solid.numTri() < 1) return null;
  const joined = () => {
    const read = solid.getMesh();
    try {
      return { mesh: { ...meshOfKernel(read), name: pile.name }, colors: runColors(read, runs).map((color) => color ?? parts[0].color), solid, runs, shared: false };
    } finally {
      (read as { delete?: () => void }).delete?.();
    }
  };
  // Only a part that comes earlier takes ground from another one.
  const taking = [...new Set(sharing.flat())].sort((one, other) => one - other).map((index) => parts[index]);
  if (!taking.length) return joined();
  // Grown a hair, their faces do not lie in those they are to divide.
  const divided = dividedByParts(solid, cuttingTogether(taking, parts), PART_GROWTHS, solidOf, created);
  if (!divided) return joined();
  let mesh = { ...divided.mesh, name: pile.name };
  let runOf = divided.runOf;
  // The paint of such a part ends within the ground it takes: that is divided along it as well.
  taking.forEach((part) => {
    if (!part.faceColors) return;
    const along = meshDividedAlongColors(runtime, mesh, meshOfPart(part), part.faceColors);
    if (!along || !sameVolume(drawnMeshVolume(along.mesh), drawnMeshVolume(mesh))) return;
    mesh = along.mesh;
    runOf = along.source.map((face) => runOf[face]);
  });
  const triangle = new THREE.Triangle();
  const [middle, normal, other] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const hit = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
  const colors = runOf.map((id, face) => {
    const earlierOnes = sharing[partOf.get(id) ?? 0];
    if (earlierOnes.length) {
      cornersOf(mesh, mesh.faces[face], triangle).getMidpoint(middle);
      triangle.getNormal(normal);
    }
    for (const earlier of earlierOnes) {
      const { probe, box, faceColors, color } = parts[earlier];
      if (box.distanceToPoint(middle) > PLANE_STEP) continue;
      const geometry = probe.geometry;
      const near = (geometry.boundsTree as MeshBVH | undefined)?.closestPointToPoint(middle, hit, 0, PLANE_STEP);
      if (!near || near.distance > PLANE_STEP) continue;
      // The tree may lay its own index over the faces, three corners each.
      const at = geometry.index ? Math.floor(geometry.index.getX(near.faceIndex * 3) / 3) : near.faceIndex;
      const facing = new THREE.Triangle().setFromAttributeAndIndices(geometry.getAttribute("position"), at * 3, at * 3 + 1, at * 3 + 2).getNormal(other);
      if (facing.dot(normal) > 0.99) return faceColors?.[at] ?? color;
    }
    return runs.get(id) ?? parts[0].color;
  });
  return { mesh, colors, solid, runs, shared: true };
}

/** How many steps (PLANE_STEP) a hole's wall may stand below the face it touches: a hole is a thousandth of a millimetre wider than typed. */
const SHAVED_STEPS = 3;

/**
 * A cut mesh whose holes touch a face of the body from outside. A hole is a hair larger than typed, so it takes that hair
 * off the face, and its wall stands there in place of it: that wall keeps the colour the face had, divided where the
 * colours of the face end. `walls` says of each face of `left` whether a hole made it; `before` is the body before the
 * cut. Null where no hole touches a face.
 */
export function shavedFacesInColors(runtime: ManifoldToplevel, left: ColoredMesh, walls: readonly boolean[], before: { mesh: MeshData; colors: readonly string[] }): ColoredMesh | null {
  const triangle = new THREE.Triangle();
  const planes = new Set<string>();
  const origin = new THREE.Vector3(...(before.mesh.vertices[0] ?? [0, 0, 0]));
  left.mesh.faces.forEach((face, index) => {
    const plane = walls[index] ? planeOf(cornersOf(left.mesh, face, triangle), origin) : null;
    if (plane) planeKeysNear(plane, SHAVED_STEPS).forEach((key) => planes.add(key));
  });
  if (!planes.size) return null;
  // Those faces alone: at a corner of the body their ground ends, whatever colour goes on round it.
  const touched = before.mesh.faces.flatMap((face, index) => {
    const plane = planeOf(cornersOf(before.mesh, face, triangle), origin);
    return plane && planes.has(planeKey(plane)) ? [index] : [];
  });
  if (!touched.length) return null;
  const ground = { ...before.mesh, faces: touched.map((face) => before.mesh.faces[face]) };
  const groundColors = touched.map((face) => before.colors[face]);
  const under = facesBelow(left.mesh, ground);
  if (!under.some((face, index) => walls[index] && face !== undefined)) return null;
  const divided = meshDividedAlongColors(runtime, left.mesh, ground, groundColors);
  if (divided && sameVolume(drawnMeshVolume(divided.mesh), drawnMeshVolume(left.mesh))) {
    return { mesh: divided.mesh, colors: divided.source.map((face, at) => (walls[face] ? divided.colors[at] ?? left.colors[face] : left.colors[face])) };
  }
  return { mesh: left.mesh, colors: left.colors.map((color, index) => (walls[index] && under[index] !== undefined ? groundColors[under[index]!] : color)) };
}
