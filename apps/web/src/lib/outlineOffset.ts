import * as THREE from "three";
import { groupShowsPartColors } from "@/lib/groupColors";
import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import { SKETCH_CAD_DEFLECTION } from "@/lib/cadModifierRuntime";
import { profileTransformForShape } from "@/lib/cadProfileExtrusion";
import { cadBrepTransformForShape, cadTransformToMatrix } from "@/lib/cadBakeMetadata";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { groupOpensAsDrawn, restoreGroupedChildren } from "@/lib/editorBooleans";
import type { MeshData } from "@/lib/editorMeshCore";
import { getManifoldRuntime, meshForShape } from "@/lib/editorMeshCore";
import { cadShapeFromCableTag, cadShapeFromSketchProfile, shapeFromCadMesh } from "@/lib/editorSketchCad";
import { quaternionForShape } from "@/lib/geometryRotation";
import { freeManifold, madeToKeep, noteManifoldFault } from "@/lib/manifoldHandle";
import { canPaintShape } from "@/lib/paint";
import { withRebasedPaint } from "@/lib/paintMesh";
import { carryShapePivot } from "@/lib/rotationPivot";
import { outlineSketchProfile } from "@/lib/sectionSketch";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { sketchPoseOf } from "@/lib/sketchPlacement";
import { builtSketchStroke, MAX_SKETCH_STROKE_WIDTH, MIN_SKETCH_STROKE_WIDTH, normalizeSketchStroke, strokeEdgeChamfer } from "@/lib/sketchStroke";
import { normalizeTagCable, tagCableCircle } from "@/lib/tagCable";
import { cutCableFromPrism, growsPastItsCorners, offsetCableSection, type CableCut } from "@/lib/tagCableOffset";
import { textHasEdge } from "@/lib/textEdge";
import { textOffsetAsFill } from "@/lib/textFillChoice";
import { textKeyringsOf, textLetterOffset } from "@/lib/textGeometry";
import { textLogoOf } from "@/lib/textLogo";
import { canonicalizeShape, cloneWorkplaneShapeTreeWithFreshIds, shapeDepth, shapeHasShapeDeform, shapeWidth, withHoleMode } from "@/lib/workplaneShapes";
import type { CadModifierMeshPart } from "@/lib/cadModifierTypes";
import { HollowCalledOff } from "@/lib/hollowCallOff";
import type { ShellEdges, SketchProfile, TagCable, WorkplaneShape } from "@/types/layerling";

/*
 * Offset and Cut out through a body's outline (Facebook group, 25.12.2026): a text, a sketch or an SVG extruded straight
 * up is one outline and a height, so growing it is growing the outline by the 2D kernel and the height at both ends. That
 * takes milliseconds, where the CAD kernel's offset refuses a long lettering or a detailed logo for its many pieces and
 * the mesh way stops at a few thousand triangles. The top and bottom rims stay sharp, as a text grown by its fill has them.
 */

/** How far the grown outline may be straightened, in mm: little enough to leave a clearance of a tenth what it is. */
const SIMPLIFY_STEPS = [0.002, 0.005, 0.01];
/** How many triangles of the top are joined in one go (see punchTool.ts). */
const TOP_BATCH = 2000;
/** As the line round a sketch or a text (sketchStroke.ts). */
const MITER_LIMIT = 4;
/** How far a corner by a cable channel may lie from the old body, times the distance; a corner of three walls lies up to twice as far. */
const ROUND_REACH = 2.5;
const SHARP_REACH = Math.hypot(MITER_LIMIT, 1);
/** Two points on one level, in mm. */
const LEVEL = 1e-3;

/**
 * How far a wall may lie beside the top's outline, in mm: along a curve the CAD kernel sets points of its own half way
 * up, on the curve itself, where the top's edge is a chord off it by the deflection at most (0.05 mm for a sketch, see
 * sketchCadDeflection.ts). A body stretched since has that stretched with it.
 */
function wallOff(shape: WorkplaneShape): number {
  const mesh = shape.importedMesh;
  const stretch = mesh ? Math.max(1, shapeWidth(shape) / mesh.baseWidth, shapeDepth(shape) / mesh.baseDepth) : 1;
  return 1.2 * Math.max(SKETCH_CAD_DEFLECTION.linear, shape.cadMeshDeflection?.linear ?? 0) * (Number.isFinite(stretch) ? stretch : 1);
}

type Ring = [number, number][];

/** An outline grown or shrunk, in the frame of the body it came from (its turn taken off, not its place). */
export type OutlineOffsetPlan = {
  /** The outline as a sketch, round parts as true arcs; null when it has more pieces than a sketch takes. */
  profile: SketchProfile | null;
  /** The same outline extruded by the 2D kernel, from 0 to `height`, y up. */
  positions: Float32Array;
  indices: Uint32Array;
  /** The area of the outline; with a channel the body holds less than that times its height. */
  area: number;
  volume: number;
  /** The channel of a name tag, to be cut along the outline pulled up. */
  cable?: CableCut;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  height: number;
  /** The level of the body's middle, which an offset leaves where it is. */
  middle: number;
  turn: Pick<WorkplaneShape, "rotation" | "rotationX" | "rotationZ">;
};

/** Whether a body can be a straight extrusion of one outline by its settings; whether it is one, its mesh tells. */
export function mayHaveFlatOutline(shape: WorkplaneShape): boolean {
  if (shape.groupedShapes?.length || shapeHasShapeDeform(shape) || shape.edgeTreatments?.length || shape.surfaceTexture) return false;
  if (shape.kind === "text") return !((shape.bevel ?? 0) > 0);
  if (!shape.sketchProfile) return false;
  if ((shape.sketchOperation ?? (shape.sketchRevolve ? "revolve" : "extrude")) !== "extrude") return false;
  return strokeEdgeChamfer(builtSketchStroke(shape.sketchProfile), shape.height) === 0;
}

/**
 * The cable channel a name tag has cut into its underside (tagCable.ts); curved and upright letters keep theirs uncut, and
 * the fill of a text on the back is a body of its own the channel only passes.
 */
export function cutCableOf(shape: WorkplaneShape): TagCable | null {
  return shape.kind === "text" && !shape.textCurved && !shape.textVertical && !shape.textBackFill ? normalizeTagCable(shape.textCable) : null;
}

/** Whether a body is such a tag, or a group with one in it. */
export function holdsCutCable(shape: WorkplaneShape): boolean {
  return shape.groupedShapes?.length ? shape.groupedShapes.some(holdsCutCable) : cutCableOf(shape) !== null;
}

/**
 * Whether a body is such a tag and nothing else, flat as its outlines have it: the tag alone, or a plain group of its
 * layers. One with a bevel, a texture or a hole in it stays the CAD kernel's alone, which then has all its time.
 */
export function isCutCableTag(shape: WorkplaneShape): boolean {
  if (!holdsCutCable(shape)) return false;
  const parts = shape.groupedShapes?.length ? solidPartsOf(shape) : mayHaveFlatOutline(shape) ? [shape] : null;
  return parts !== null && parts.every((part) => part.kind === "text" && !textHasEdge(part));
}

/** Where the channel of a tag runs once its turn is taken off; null where it does not lie along the outline's x. */
function cableLineOf(shape: WorkplaneShape, back: THREE.Quaternion): Pick<CableCut, "z" | "turnedOver"> | null {
  const matrix = new THREE.Matrix4().makeRotationFromQuaternion(back);
  const own = profileTransformForShape(shape);
  if (own) matrix.multiply(cadTransformToMatrix(own));
  const across = textLetterOffset(shape).z;
  const [middle, along, up] = [[0, 0], [1, 0], [0, 1]].map(([x, y]) => new THREE.Vector3(x, y, across).applyMatrix4(matrix));
  along.sub(middle);
  up.sub(middle);
  if (Math.abs(Math.abs(along.x) - 1) > 1e-6 || Math.abs(Math.abs(up.y) - 1) > 1e-6) return null;
  return { z: middle.z, turnedOver: up.y < 0 };
}

/** A triangle as seen from above, turned counter-clockwise in x and z. */
const seenFromAbove = (ring: Ring, twice: number): Ring => (twice > 0 ? ring : [ring[0], ring[2], ring[1]]);

/**
 * The top of a mesh standing upright, as triangles seen from above, its two levels, and the slivers its walls show from
 * above where they stand a hair, up to `off`, beside the top's outline. Null when it is not extruded straight up: a side
 * that leans, or a step between the two levels.
 */
function straightTop(mesh: MeshData, off: number): { triangles: Ring[]; walls: Ring[]; widest: number; low: number; high: number } | null {
  let low = Infinity;
  let high = -Infinity;
  for (const [, y] of mesh.vertices) {
    if (y < low) low = y;
    if (y > high) high = y;
  }
  if (!(high - low > 2 * LEVEL)) return null;
  // 1 on top, -1 at the foot, 0 on a wall between them.
  const levels = new Int8Array(mesh.vertices.length);
  for (let index = 0; index < mesh.vertices.length; index += 1) {
    const y = mesh.vertices[index][1];
    if (high - y <= LEVEL) levels[index] = 1;
    else if (y - low <= LEVEL) levels[index] = -1;
  }
  const triangles: Ring[] = [];
  const walls: Ring[] = [];
  let topArea = 0;
  let sixVolume = 0;
  let sixSideways = 0;
  let wallArea = 0;
  let widest = 0;
  const [middle] = mesh.vertices[0];
  const midY = (low + high) / 2;
  for (const [a, b, c] of mesh.faces) {
    const [ax, ay, az] = mesh.vertices[a];
    const [bx, by, bz] = mesh.vertices[b];
    const [cx, cy, cz] = mesh.vertices[c];
    // Twice the area seen from above; positive runs counter-clockwise in x and z.
    const twice = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    sixVolume += (ay + by + cy - 3 * midY) * twice;
    if (levels[a] !== 0 && levels[a] === levels[b] && levels[b] === levels[c]) {
      if (levels[a] === 1 && Math.abs(twice) > 1e-10) {
        triangles.push(seenFromAbove([[ax, az], [bx, bz], [cx, cz]], twice));
        topArea += Math.abs(twice) / 2;
      }
      continue;
    }
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    // A side less than about half a degree off upright; a sliver has no direction to speak of.
    const length = Math.hypot(nx, twice, nz);
    wallArea += length / 2;
    sixSideways += (ax + bx + cx - 3 * middle) * nx;
    if (length <= 1e-6) continue;
    if (Math.abs(twice) > 0.01 * length) {
      const longest = Math.max(Math.hypot(bx - ax, bz - az), Math.hypot(cx - bx, cz - bz), Math.hypot(ax - cx, az - cz));
      if (Math.abs(twice) > off * longest) return null;
    }
    if (Math.abs(twice) > 1e-6) {
      walls.push(seenFromAbove([[ax, az], [bx, bz], [cx, cz]], twice));
      widest = Math.max(widest, Math.abs(twice) / Math.max(Math.hypot(bx - ax, bz - az), Math.hypot(cx - bx, cz - bz), Math.hypot(ax - cx, az - cz)));
    }
  }
  if (!triangles.length) return null;
  // Many small steps, each no wider than a wall may be off, are a slope or a rounding: the body then holds less than its top times its height.
  if (Math.abs(Math.abs(sixVolume) / 6 - topArea * (high - low)) > off * wallArea) return null;
  // A closed body holds the same measured upwards (here with a minus) and sideways. A top the CAD kernel could not lay triangles on (a drawing
  // that crosses itself) is missing from the first only, and its part of the outline would be left out.
  if (Math.abs(sixVolume + sixSideways) / 6 > Math.max(1e-5 * topArea, 1e-3) * (high - low)) return null;
  return { triangles, walls, widest, low, high };
}

/** Connected triangle pieces of a mesh, corners welded to a tenth of a micron. */
function meshComponentCount(mesh: MeshData): number {
  const { vertices, faces } = mesh;
  if (!faces.length) return 0;
  const ids = new Map<string, number>();
  const pointOf = new Int32Array(vertices.length);
  for (let index = 0; index < vertices.length; index += 1) {
    const [x, y, z] = vertices[index];
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size;
      ids.set(key, id);
    }
    pointOf[index] = id;
  }
  const parent = Int32Array.from({ length: ids.size }, (_, index) => index);
  const find = (node: number) => {
    let root = node;
    while (parent[root] !== root) root = parent[root];
    for (let cur = node; parent[cur] !== root;) {
      const next = parent[cur];
      parent[cur] = root;
      cur = next;
    }
    return root;
  };
  const unite = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };
  for (const [a, b, c] of faces) {
    const pa = pointOf[a], pb = pointOf[b], pc = pointOf[c];
    unite(pa, pb);
    unite(pb, pc);
  }
  const roots = new Set<number>();
  for (const [a] of faces) roots.add(find(pointOf[a]));
  return roots.size;
}

/**
 * The outline of a flat body grown (or shrunk) by `distance`, with the height as much larger (smaller) at both ends unless
 * `sideways`. Taken from the body's own mesh, so a line round it, a stretch, a mirror and a key ring hole are all in it.
 * Null for a body that is no straight extrusion of one outline, and when nothing is left of it. With `cable` a name tag's
 * channel is grown along with it; without, a tag it cuts into is no straight extrusion.
 */
export function outlineOffsetPlan(runtime: ManifoldToplevel, shape: WorkplaneShape, distance: number, shrink: boolean, edges: ShellEdges, sideways = false, cableToo = false): OutlineOffsetPlan | null {
  // Shrunk sideways by nothing: the body as it is, for cableTagWallParts.
  if (!(distance >= MIN_SKETCH_STROKE_WIDTH || (distance === 0 && shrink && sideways)) || !mayHaveFlatOutline(shape) || textHasEdge(shape)) return null;
  const { rotation, rotationX = 0, rotationZ = 0 } = sketchPoseOf(shape);
  const turn = { rotation, rotationX, rotationZ };
  const back = quaternionForShape({ ...shape, ...turn }).invert();
  const channel = cableToo ? cutCableOf(shape) : null;
  const world = madeToKeep(() => meshForShape(channel ? { ...shape, textCable: undefined } : shape));
  const point = new THREE.Vector3();
  const upright = (mesh: MeshData) => ({
    ...mesh,
    vertices: mesh.vertices.map(([x, y, z]) => {
      point.set(x, y, z).applyQuaternion(back);
      return [point.x, point.y, point.z] as [number, number, number];
    }),
  });
  const top = straightTop(upright(world), wallOff(shape));
  if (!top) return null;
  const height = top.high - top.low + (sideways ? 0 : (shrink ? -2 : 2) * distance);
  if (height <= LEVEL) return null;
  const section = channel ? offsetCableSection(channel, top.high - top.low, distance, shrink, edges, sideways) : null;
  const line = section ? cableLineOf(shape, back) : null;
  if (channel && !(section && line)) return null;
  const cable = section && section !== "gone" && line ? { section, ...line } : undefined;
  let before: MeshData | null = null;
  if (channel && line) {
    const cutMesh = madeToKeep(() => meshForShape(shape));
    before = upright(cutMesh);
    let beforeLow = Infinity;
    let beforeHigh = -Infinity;
    for (const [, y] of before.vertices) {
      if (y < beforeLow) beforeLow = y;
      if (y > beforeHigh) beforeHigh = y;
    }
    // The channel cut away the whole underside or top (bufferGeometryToMeshData drops the remainder onto y = 0).
    if (Math.abs(beforeLow - top.low) > LEVEL || Math.abs(beforeHigh - top.high) > LEVEL) return null;
    // Outward offset of separated pieces (the channel broke through a side wall) cannot be taken as the intersection of grown outline and channel.
    if (!shrink && meshComponentCount(cutMesh) > meshComponentCount(world)) return null;
  }

  const made: { delete(): void }[] = [];
  const keep = <T extends { delete(): void }>(item: T): T => {
    made.push(item);
    return item;
  };
  try {
    const joined = (rings: Ring[]) => {
      const parts: CrossSection[] = [];
      for (let start = 0; start < rings.length; start += TOP_BATCH) parts.push(keep(new runtime.CrossSection(rings.slice(start, start + TOP_BATCH), "Positive")));
      return parts.length === 1 ? parts[0] : keep(runtime.CrossSection.union(parts));
    };
    let region = joined(top.triangles);
    // The walls' slivers outside the top's outline are part of the body, those inside it are missing from it half way up.
    if (top.walls.length && !shrink) region = keep(region.add(joined(top.walls)));
    // Only along the rim: where outlines of a drawing overlap, one's walls run through the inside of the other.
    if (top.walls.length && shrink) region = keep(region.subtract(keep(joined(top.walls).subtract(keep(region.offset(-(top.widest + LEVEL), "Miter", MITER_LIMIT, 0))))));
    // A hairline between two triangles of the top would come out of a shrink as a gash.
    if (shrink) region = keep(keep(region.offset(LEVEL, "Miter", MITER_LIMIT, 0)).offset(-LEVEL, "Miter", MITER_LIMIT, 0));
    const moved = keep(region.offset(shrink ? -distance : distance, edges === "sharp" ? "Miter" : "Round", MITER_LIMIT, 64));
    const outline = keep(moved.simplify(SIMPLIFY_STEPS[0]));
    const area = outline.area();
    if (outline.isEmpty() || !(area > 1e-6)) return null;
    let profile: SketchProfile | null = null;
    for (const step of SIMPLIFY_STEPS) {
      const sketch = outlineSketchProfile(keep(moved.simplify(step)).toPolygons());
      if (sketch.tooMany) continue;
      profile = sketch.profile;
      break;
    }
    const { min, max } = outline.bounds();
    const pulledUp = keep(outline.extrude(height));
    const solid = cable ? cutCableFromPrism(runtime, keep, pulledUp, cable, min[0], max[0]) : pulledUp;
    if (solid.status() !== "NoError" || solid.numTri() < 1) return null;
    const mesh = solid.getMesh();
    const count = mesh.vertProperties.length / mesh.numProp;
    const positions = new Float32Array(count * 3);
    // The section lies in x and z and is extruded along the kernel's z: y up is (x, extrusion, z), which turns the faces over.
    for (let vertex = 0; vertex < count; vertex += 1) {
      positions[vertex * 3] = mesh.vertProperties[vertex * mesh.numProp];
      positions[vertex * 3 + 1] = mesh.vertProperties[vertex * mesh.numProp + 2];
      positions[vertex * 3 + 2] = mesh.vertProperties[vertex * mesh.numProp + 1];
    }
    const indices = new Uint32Array(mesh.triVerts.length);
    for (let index = 0; index < indices.length; index += 3) {
      indices[index] = mesh.triVerts[index];
      indices[index + 1] = mesh.triVerts[index + 2];
      indices[index + 2] = mesh.triVerts[index + 1];
    }
    if (before && channel && line && !shrink) {
      // The new body stands on 0, the old one's underside `distance` higher, or level with it.
      const lift = sideways ? 0 : distance;
      const old = new Float64Array(before.faces.length * 9);
      for (let face = 0; face < before.faces.length; face += 1) {
        for (let corner = 0; corner < 3; corner += 1) {
          const [x, y, z] = before.vertices[before.faces[face][corner]];
          old[face * 9 + corner * 3] = x;
          old[face * 9 + corner * 3 + 1] = y - top.low + lift;
          old[face * 9 + corner * 3 + 2] = z;
        }
      }
      if (growsPastItsCorners(old, positions, line.z, tagCableCircle(channel).radius + distance, (edges === "sharp" ? SHARP_REACH : ROUND_REACH) * distance)) return null;
    }
    return { profile, positions, indices, area, volume: cable ? solid.volume() : area * height, ...(cable ? { cable } : {}), bounds: { minX: min[0], maxX: max[0], minZ: min[1], maxZ: max[1] }, height, middle: (top.low + top.high) / 2, turn };
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    return null;
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

/** The volume a mesh of loose triangles encloses. */
function enclosedVolume(positions: ArrayLike<number>) {
  let six = 0;
  for (let index = 0; index + 8 < positions.length; index += 9) {
    const ax = positions[index], ay = positions[index + 1], az = positions[index + 2];
    const bx = positions[index + 3], by = positions[index + 4], bz = positions[index + 5];
    const cx = positions[index + 6], cy = positions[index + 7], cz = positions[index + 8];
    six += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return Math.abs(six / 6);
}

/** Whether the kernel's body is the plan's: it may take a crowded outline and give back a body with a part missing. */
function builtAsPlanned(built: WorkplaneShape, plan: OutlineOffsetPlan) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let index = 0; index + 2 < plan.positions.length; index += 3) {
    const x = plan.positions[index], y = plan.positions[index + 1], z = plan.positions[index + 2];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const near = (a: number | undefined, b: number) => Math.abs((a ?? 0) - b) <= 0.05;
  if (!built.importedMesh || !near(built.width, maxX - minX) || !near(built.depth, maxZ - minZ) || !near(built.height, maxY - minY)) return false;
  return Math.abs(enclosedVolume(built.importedMesh.positions) - plan.volume) <= Math.max(0.01 * plan.volume, 1e-3);
}

/**
 * The plan as a body, drawn by the 2D kernel's own extrusion, with the CAD kernel's body of the same outline behind it
 * where there is one. That one's triangles are not taken: they lie round a curve elsewhere than the part's own, and a
 * clearance of 0.2 mm came out as 0.17 where a facet of the one met a corner of the other.
 */
function bodyOfPlan(plan: OutlineOffsetPlan, exact: WorkplaneShape | null): WorkplaneShape | null {
  const stand: WorkplaneShape = { id: "outline-offset", name: "Mesh", kind: "mesh", color: "#d41721", x: 0, z: 0, elevation: 0, size: 1, width: 1, depth: 1, height: plan.height, rotation: 0 };
  const flat = new THREE.BufferGeometry();
  flat.setAttribute("position", new THREE.BufferAttribute(plan.positions, 3));
  flat.setIndex(new THREE.BufferAttribute(plan.indices, 1));
  const drawn = toCreasedNormals(flat, Math.PI / 6);
  const positions = drawn.getAttribute("position").array as Float32Array;
  const mesh = shapeFromCadMesh(stand, positions, drawn.getAttribute("normal").array as Float32Array, Uint32Array.from({ length: positions.length / 3 }, (_, index) => index), exact?.cadBrep ?? "", exact?.cadMeshDeflection, { x: false, y: false, z: false });
  [flat, drawn].forEach((geometry) => geometry.dispose());
  if (!mesh) return null;
  if (!exact?.cadBrep) return { ...mesh, cadBrep: undefined, cadBrepFrame: undefined, cadMeshDeflection: undefined, sketchPose: undefined };
  return { ...mesh, sketchProfile: exact.sketchProfile, sketchOperation: exact.sketchOperation, sketchPose: undefined };
}

type Extrude = (profile: SketchProfile, height: number, cable?: { cut: CableCut; bounds: OutlineOffsetPlan["bounds"] }) => Promise<WorkplaneShape | null>;
const extrudeOnKernel: Extrude = (profile, height, cable) => (cable ? cadShapeFromCableTag(profile, height, cable) : cadShapeFromSketchProfile(profile, height));

/** A flat body offset through its outline, standing where it stood: an exact body of the grown sketch, or its mesh. */
export async function outlineOffsetShape(shape: WorkplaneShape, distance: number, shrink: boolean, edges: ShellEdges, sideways = false, extrude: Extrude = extrudeOnKernel, cable = false, signal?: AbortSignal): Promise<WorkplaneShape | null> {
  if (signal?.aborted) throw new HollowCalledOff();
  if (!mayHaveFlatOutline(shape) || textHasEdge(shape)) return null;
  const plan = outlineOffsetPlan(await getManifoldRuntime(), shape, distance, shrink, edges, sideways, cable);
  if (signal?.aborted) throw new HollowCalledOff();
  if (!plan) return null;
  const exact = plan.profile ? await extrude(plan.profile, plan.height, plan.cable && { cut: plan.cable, bounds: plan.bounds }).catch(() => null) : null;
  if (signal?.aborted) throw new HollowCalledOff();
  const body = bodyOfPlan(plan, exact && builtAsPlanned(exact, plan) ? exact : null);
  if (!body) return null;
  const center = new THREE.Vector3(body.x, plan.middle - plan.height / 2 + (body.elevation ?? 0) + body.height / 2, body.z).applyQuaternion(quaternionForShape({ ...body, ...plan.turn }));
  const placed = canonicalizeShape({
    ...body,
    ...plan.turn,
    id: shape.id,
    name: shape.name,
    color: shape.color,
    x: center.x,
    z: center.z,
    elevation: center.y - body.height / 2,
  });
  return carryPreservedShapeMetadata(shape, carryShapePivot(shape, shape.hole ? withHoleMode(placed, true) : placed));
}

/** Joins the grown parts of a group into one body again; null when that fails. */
export type JoinParts = (parts: WorkplaneShape[], signal?: AbortSignal) => Promise<WorkplaneShape | null>;

/**
 * A straight text out of a resized group with the line round its letters as wide as the group draws it: opened, its box
 * has the group's stretch and its line its old width, so its letters are not those of the group. Null for a text with
 * other sizes in mm (a key ring, a logo, a letter edge, the layers of a name tag) or whose scaled line would be clamped.
 * Curved text brings its line along, unless its edge, cable or clamped line would change.
 */
function withLineOfGroup(opened: WorkplaneShape, before: WorkplaneShape): WorkplaneShape | null {
  if (opened.kind !== "text") return opened;
  const wider = shapeWidth(opened) / shapeWidth(before);
  const sameLetters = Math.abs(wider - 1) <= 1e-6;
  if (sameLetters && Math.abs(opened.height / before.height - 1) <= 1e-6) return opened;
  if (opened.textEdge || opened.textFlush || opened.textBack || opened.textBackFill || opened.textCable || opened.textPlate) return null;
  if (sameLetters) return opened;
  if (textKeyringsOf(opened).length || textLogoOf(opened)) return null;
  const stroke = normalizeSketchStroke(before.textStroke);
  if (!stroke) return opened;
  const width = stroke.width * wider;
  if (width < MIN_SKETCH_STROKE_WIDTH - 1e-9 || width > MAX_SKETCH_STROKE_WIDTH + 1e-9) return null;
  if (opened.textCurved) {
    const after = normalizeSketchStroke(opened.textStroke);
    if (!after || Math.abs(after.width - width) > Math.max(1e-3, 1e-3 * width)) return null;
    return opened;
  }
  return { ...opened, textStroke: { ...stroke, width } };
}

/** The parts of a group of solids only, groups inside it opened too; null when anything else is among them. */
function solidPartsOf(group: WorkplaneShape): WorkplaneShape[] | null {
  // A plain group often says nothing of how it is put together. One with a body of its own is no longer its parts joined.
  if (group.hole || (group.groupOperation ?? "group") !== "group") return null;
  if (shapeHasShapeDeform(group) || group.edgeTreatments?.length || group.cadBrep || group.surfaceTexture || group.cylinderWrap || group.vase || !groupOpensAsDrawn(group)) return null;
  const parts: WorkplaneShape[] = [];
  for (const [index, opened] of restoreGroupedChildren(group).entries()) {
    const part = withLineOfGroup(opened, group.groupedShapes![index]);
    if (!part) return null;
    // A hidden part would be gone from the group that is built anew.
    if (part.hidden || part.hole) return null;
    if (!part.groupedShapes?.length) {
      if (!mayHaveFlatOutline(part)) return null;
      parts.push(part);
      continue;
    }
    const inner = solidPartsOf(part);
    if (!inner) return null;
    // A group shown in one colour keeps it, whatever its parts were before.
    parts.push(...(groupShowsPartColors(part) ? inner : inner.map((piece) => ({ ...piece, color: part.color }))));
  }
  return parts.length ? parts : null;
}

/**
 * A body offset through its outlines: a text by its own fill where that is the same thing (textOffsetAsFill), any other
 * flat text, sketch or SVG by outlineOffsetShape, and a group of such solids part by part. The last only grown: what is
 * grown together is what each part grown gives joined, but a body with a hole in it, an intersection and a shrunk group
 * are not the same part by part. Null for everything else, which is then the CAD kernel's. With `keepPaint` the painted
 * parts of a group keep their paint, laid on the grown surface as offsetShape lays that of a single body; a hole shows none.
 * A name tag with a channel cut into it is the CAD kernel's first, as it always was, and only taken with `cable`.
 */
export async function offsetThroughOutlines(shape: WorkplaneShape, distance: number, shrink: boolean, edges: ShellEdges, join: JoinParts, { sideways = false, keepPaint = false, cable = false, extrude, signal }: { sideways?: boolean; keepPaint?: boolean; cable?: boolean; extrude?: Extrude; signal?: AbortSignal } = {}): Promise<WorkplaneShape | null> {
  if (signal?.aborted) throw new HollowCalledOff();
  if (!shape.groupedShapes?.length) {
    const moved = textOffsetAsFill(shape, distance, shrink, edges, sideways) ?? await outlineOffsetShape(shape, distance, shrink, edges, sideways, extrude, cable, signal);
    if (signal?.aborted) throw new HollowCalledOff();
    if (!moved) return null;
    if (!keepPaint) return moved.paint?.length ? { ...moved, paint: undefined } : moved;
    return shape.paint?.length && canPaintShape(moved) ? withRebasedPaint(shape, moved) : moved;
  }
  const parts = shrink ? null : solidPartsOf(shape);
  if (!parts) return null;
  const grown: WorkplaneShape[] = [];
  for (const part of parts) {
    if (signal?.aborted) throw new HollowCalledOff();
    const larger = await offsetThroughOutlines(part, distance, false, edges, join, { sideways, keepPaint, cable, extrude, signal });
    if (!larger) return null;
    grown.push(cloneWorkplaneShapeTreeWithFreshIds(larger, "offset"));
  }
  if (signal?.aborted) throw new HollowCalledOff();
  const joined = grown.length === 1 ? grown[0] : await join(grown, signal);
  if (signal?.aborted) throw new HollowCalledOff();
  if (!joined) return null;
  const { id, name, nameTyped, color, multicolor, multicolorFromPaint } = shape;
  const look = grown.length === 1 ? { id, name, nameTyped, ...(groupShowsPartColors(shape) ? {} : { color }) } : { id, name, nameTyped, color, multicolor, multicolorFromPaint };
  return carryPreservedShapeMetadata(shape, canonicalizeShape(carryShapePivot(shape, { ...joined, ...look })));
}

/**
 * What the CAD worker makes a wall grown outward of on a name tag with a channel, or a group of solids with one in it: the
 * tag as it is and the tag grown by `wall`, each part as an exact body in place, to be joined and the one taken out of the
 * other. Null when a part has no exact body.
 */
export async function cableTagWallParts(shape: WorkplaneShape, wall: number, edges: ShellEdges, signal?: AbortSignal): Promise<{ tag: CadModifierMeshPart[]; grown: CadModifierMeshPart[] } | null> {
  if (signal?.aborted) throw new HollowCalledOff();
  if (!holdsCutCable(shape)) return null;
  const parts = shape.groupedShapes?.length ? solidPartsOf(shape) : [shape];
  if (!parts) return null;
  const made: { tag: CadModifierMeshPart[]; grown: CadModifierMeshPart[] } = { tag: [], grown: [] };
  for (const part of parts) {
    // Moved sideways by nothing it is the tag itself, its outline and channel exact, where the worker would read facets.
    for (const [into, distance] of [[made.grown, wall], [made.tag, 0]] as const) {
      if (signal?.aborted) throw new HollowCalledOff();
      const still = distance === 0;
      const body = await outlineOffsetShape(part, distance, still, still ? "sharp" : edges, still, undefined, true, signal);
      if (signal?.aborted) throw new HollowCalledOff();
      if (!body?.cadBrep) return null;
      into.push({ brep: body.cadBrep, brepTransform: cadBrepTransformForShape(body), hole: false });
    }
  }
  return made;
}
