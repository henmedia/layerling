import type { Manifold, ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { CAD_MODIFIER_PREPARE_TRIANGLE_LIMIT } from "@/lib/cadModifierRuntime";
import { cadModifierPrimitiveForBakedShape, importedStepPartForShape } from "@/lib/cadBakeMetadata";
import { cadModifierEnergyChainForShape, cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { disposeManifold, manifoldFromMeshData, manifoldMeshToPositions } from "@/lib/editorBooleans";
import { isParametricEgg, normalizeEggParts } from "@/lib/eggPlan";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import { getManifoldRuntime, meshForShape, type MeshData, type Vec3 } from "@/lib/editorMeshCore";
import { composePreservingCavities } from "@/lib/manifoldSkin";
import { unionSplitManifoldComponents } from "@/lib/manifoldSplit";
import { sectionShellPositions } from "@/lib/sectionShell";
import { normalizeShellFloor } from "@/lib/shellFloor";
import { CANNOT_HOLLOW_MESSAGE, HOLLOW_TIME_UP_MESSAGE, shellOpenSides, TOO_THICK_MESSAGE } from "@/lib/shellLimits";
import { shapeDepth, shapeHasExtrudeDeform, shapeHasShapeDeform, shapeTaperDimensions, shapeWidth } from "@/lib/workplaneShapes";
import type { ShellEdges, ShellOpenings, ShellSide, WorkplaneShape } from "@/types/layerling";

/**
 * Hollow on the mesh, for a body the CAD kernel finds no walls for: the counterpart of the mesh offset (Issue #1562). The
 * cavity is every point of the body further than the wall from each side that stays closed. The distances are sampled on
 * a grid, `Manifold.levelSet` makes a body of them, each of its points is moved onto the wall thickness, and that body is
 * cut out. The outside stays as it was. A Minkowski difference, as Offset takes it, stops at 3,000 triangles; this takes
 * about 3 s for 60,000.
 */

/** Above this many triangles the search tree alone takes too much memory for a tool you click. */
export const MESH_HOLLOW_MAX_TRIANGLES = 500_000;
/** Grid cells along the longest side. The points go onto the wall thickness afterwards, so finer mostly means more triangles. */
const CELLS = 90;
const MAX_GRID_POINTS = 3_000_000;
/** With cells larger than the wall the cavity is made finer only up to so many triangles: a large body with twenty slots took over 15 minutes. */
const MAX_REFINED_TRIANGLES = 1_000_000;
/** So often, and round so many triangles at once, the walls the grid was too coarse for are put right. */
const WALL_ROUNDS = 4;
const MAX_WALLS_KEPT = 2_000;
/** A sloped face counts as an open side up to 60 degrees, as with the kernel (SLANTED_OPENING_MIN_COSINE in cadShell.ts). */
const SLANTED_MIN_COSINE = 0.5;
/** A border that bends by more than 30 degrees all round belongs to a face of its own. */
const SHARP_BORDER_COSINE = Math.cos(Math.PI / 6);
/** The kernel hollows no body rebuilt from a mesh with more faces than this (MESH_SHELL_MAX_FACES in cadShell.ts). */
const KERNEL_MESH_FACES = 48;

const SIDES: Record<ShellSide, readonly [0 | 1 | 2, 1 | -1]> = { top: [1, 1], bottom: [1, -1], front: [2, 1], back: [2, -1], right: [0, 1], left: [0, -1] };

export type MeshHollowResult =
  /** `onGrid`: with plain walls and rounded inner edges, whatever else was asked for (see notOnGrid). */
  | { positions: number[]; onGrid: boolean }
  | { noFlatSide: ShellSide }
  | { tooThick: true }
  | { failed: true };

export type MeshHollowHow = {
  /** Level by level first (lib/sectionShell.ts); that way takes `edges` and `floor` too. */
  levels?: boolean;
  edges?: ShellEdges;
  floor?: number | null;
  /** The most points of the grid; fewer only in tests, for what happens to a large body on a small one. */
  gridPoints?: number;
};

/** `border`: the triangles next to it, each with the cosine of the bend towards it. */
type OpenFace = { normal: THREE.Vector3; offset: number; triangles: Set<number>; area: number; border: Map<number, number> };

/** The triangles of every flat face of the mesh: touching each other and in one plane. */
export function flatFaces({ vertices, faces }: MeshData): OpenFace[] {
  const box = new THREE.Box3().setFromPoints(vertices.map((v) => new THREE.Vector3(...v)));
  const tolerance = Math.max(1e-4, box.getSize(new THREE.Vector3()).length() * 1e-5);
  const key = (i: number) => vertices[i].map((c) => Math.round(c * 1e4)).join("|");
  const normals: (THREE.Vector3 | null)[] = [];
  const areas: number[] = [];
  const byEdge = new Map<string, number[]>();
  const names = vertices.map((_, i) => key(i));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  faces.forEach((face, t) => {
    a.set(...vertices[face[0]]); b.set(...vertices[face[1]]); c.set(...vertices[face[2]]);
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const double = n.length();
    areas.push(double / 2);
    normals.push(double > 1e-10 ? n.divideScalar(double) : null);
    for (let k = 0; k < 3; k++) {
      const p = names[face[k]], q = names[face[(k + 1) % 3]];
      const edge = p < q ? `${p}>${q}` : `${q}>${p}`;
      const list = byEdge.get(edge);
      if (list) list.push(t); else byEdge.set(edge, [t]);
    }
  });
  const done = new Uint8Array(faces.length);
  const found: OpenFace[] = [];
  // The largest triangle first: its normal is the most accurate one for the whole face.
  for (const seed of [...faces.keys()].sort((x, y) => areas[y] - areas[x])) {
    const normal = normals[seed];
    if (done[seed] || !normal) continue;
    const offset = normal.dot(a.set(...vertices[faces[seed][0]]));
    const triangles = new Set([seed]);
    done[seed] = 1;
    let area = 0;
    const border = new Map<number, number>();
    const stack = [seed];
    while (stack.length) {
      const t = stack.pop()!;
      area += areas[t];
      for (let k = 0; k < 3; k++) {
        const p = names[faces[t][k]], q = names[faces[t][(k + 1) % 3]];
        for (const next of byEdge.get(p < q ? `${p}>${q}` : `${q}>${p}`) ?? []) {
          if (triangles.has(next)) continue;
          const bend = normals[next] ? normals[next]!.dot(normal) : -1;
          if (done[next] || (normals[next] && bend < 0.999) || faces[next].some((v) => Math.abs(normal.dot(a.set(...vertices[v])) - offset) > tolerance)) {
            border.set(next, bend);
            continue;
          }
          done[next] = 1;
          triangles.add(next);
          stack.push(next);
        }
      }
    }
    found.push({ normal, offset, triangles, area, border });
  }
  return found;
}

/**
 * The faces whose border bends sharply all round. Faces that touch each other count as one: a mouth that is not quite
 * even in the mesh falls into several, with hardly a bend between them. A facet of something round has a gentle border.
 */
function sharplyBordered(candidates: OpenFace[]) {
  const owner = new Map<number, OpenFace>();
  for (const flat of candidates) for (const t of flat.triangles) owner.set(t, flat);
  const seen = new Set<OpenFace>();
  const sharp = new Set<OpenFace>();
  for (const first of candidates) {
    if (seen.has(first)) continue;
    seen.add(first);
    const group = [first];
    let gentlest = -1;
    for (const flat of group) {
      for (const [next, bend] of flat.border) {
        const sibling = owner.get(next);
        if (!sibling) gentlest = Math.max(gentlest, bend);
        else if (!seen.has(sibling)) {
          seen.add(sibling);
          group.push(sibling);
        }
      }
    }
    if (gentlest < SHARP_BORDER_COSINE) group.forEach((flat) => sharp.add(flat));
  }
  return sharp;
}

/** The flat faces that open a side: every face square to it at the edge of the body, or else the largest sloped one. */
function openFacesOf(mesh: MeshData, flats: OpenFace[], side: ShellSide, box: THREE.Box3): OpenFace[] {
  const [axis, sign] = SIDES[side];
  const size = box.getSize(new THREE.Vector3());
  const extreme = sign > 0 ? box.max.getComponent(axis) : -box.min.getComponent(axis);
  const tolerance = Math.max(1e-3, size.getComponent(axis) * 1e-3);
  // A facet of a ball or a free form is no face to leave open. A small face square to the side with a sharp border is one,
  // such as the mouth of a bottle or a chimney.
  const least = (size.x * size.y * size.z / size.getComponent(axis)) * 0.02;
  const reaching = flats.filter(({ normal, triangles }) => normal.getComponent(axis) * sign >= SLANTED_MIN_COSINE
    && [...triangles].some((t) => mesh.faces[t].some((v) => mesh.vertices[v][axis] * sign >= extreme - tolerance)));
  const sharp = sharplyBordered(reaching.filter(({ normal }) => normal.getComponent(axis) * sign >= 0.999));
  const facing = reaching.filter((flat) => flat.area >= least || sharp.has(flat));
  const straight = facing.filter(({ normal }) => normal.getComponent(axis) * sign >= 0.999);
  if (straight.length) return straight;
  return facing.sort((x, y) => y.area - x.area).slice(0, 1);
}

function bvhOf(mesh: MeshData, skip?: Set<number>) {
  const kept = skip?.size ? mesh.faces.filter((_, t) => !skip.has(t)) : mesh.faces;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(mesh.vertices.flat()), 3));
  geometry.setIndex(kept.flat());
  return new MeshBVH(geometry);
}

/** The mesh of a body as `meshForShape` gives it. */
function meshDataOf(solid: Manifold): MeshData {
  const { vertProperties, triVerts, numProp } = solid.getMesh();
  const vertices: Vec3[] = [];
  for (let i = 0; i < vertProperties.length; i += numProp) vertices.push([vertProperties[i], vertProperties[i + 1], vertProperties[i + 2]]);
  const faces: Vec3[] = [];
  for (let i = 0; i < triVerts.length; i += 3) faces.push([triVerts[i], triVerts[i + 1], triVerts[i + 2]]);
  return { name: "", vertices, faces };
}

/** Whether every side stands straight along one axis: the kernel draws such an outline in exactly, however many sides it has. */
function isPrism(flats: OpenFace[]) {
  return ([0, 1, 2] as const).some((axis) => flats.every(({ normal }) => {
    const lean = Math.abs(normal.getComponent(axis));
    return lean < 1e-3 || lean > 0.999;
  }));
}

/** Whether a body may be hollowed as its mesh: not a bundle, nor a group drawn from its parts, whose meshes are no one body. */
export function offersMeshHollow(shape: WorkplaneShape) {
  return shape.groupOperation !== "bundle" && (Boolean(shape.importedMesh) || !shape.groupedShapes?.length);
}

/** Whether a body's last step was a hollowing on its mesh: the kernel's own result always brings an exact body along. */
export function hollowedAsMesh(shape: WorkplaneShape) {
  return Boolean(shape.importedMesh) && !shape.cadBrep && !shape.groupedShapes?.length && shape.edgeTreatments?.at(-1)?.kind === "shell";
}

/**
 * Whether the kernel gets a body as an exact one although it is drawn as a mesh (prepareCadModifierForMcp): a STEP import,
 * a basic shape baked into a mesh, a link of an energy chain. However many triangles it is drawn with, it is no mesh to it.
 */
export function exactBehindMesh(shape: WorkplaneShape) {
  if (!shape.importedMesh || shape.groupedShapes?.length || shapeHasShapeDeform(shape)) return false;
  return Boolean(shape.cadBrep || cadModifierPrimitiveForBakedShape(shape) || cadModifierEnergyChainForShape(shape) || importedStepPartForShape(shape));
}

/**
 * Who hollows a body first: "kernel" for all it may be able to do; the mesh takes over when it gives up. "mesh" only where
 * the kernel is sure to refuse walls inward, after up to 16 seconds: a surface texture, and a cylinder tapered unevenly and
 * cut at a slope; after half a minute to five, an egg with a crack round it.
 */
export function meshHollowRoute(shape: WorkplaneShape): "kernel" | "mesh" {
  // A blend keeps its original parts in groupedShapes only so it can be opened again; its geometry is its level-set importedMesh.
  if (!offersMeshHollow(shape) || shape.cadBrep || (shape.groupedShapes?.length && shape.groupOperation !== "blend") || exactBehindMesh(shape)) return "kernel";
  if (shape.importedMesh) {
    const mesh = meshForShape(shape);
    if (mesh.faces.length > CAD_MODIFIER_PREPARE_TRIANGLE_LIMIT) return "mesh";
    if (!shape.surfaceTexture && shape.groupOperation !== "blend") return "kernel";
    const flats = flatFaces(mesh);
    return flats.length <= KERNEL_MESH_FACES || isPrism(flats) ? "kernel" : "mesh";
  }
  if (isParametricEgg(shape) && normalizeEggParts(shape.eggParts) === "crack" && !shapeHasShapeDeform(shape)) return "mesh";
  // Tapered and sloped at once has no exact profile and goes to the kernel as its mesh. In a cylinder that narrows evenly
  // it finds the cone; narrowed unevenly it gives up after 15 s. It is asked for every other deformed body: a cone narrowed
  // or twisted a little and a leaning round roof come out exact.
  if (shape.kind !== "cylinder" || shape.slopeEnd === undefined || !shapeHasShapeDeform(shape) || cadModifierProfileForShape(shape)) return "kernel";
  if (flatFaces(meshForShape(shape)).length <= KERNEL_MESH_FACES) return "kernel";
  const top = shapeTaperDimensions(shape);
  const same = (a: number, b: number) => Math.abs(a - b) < 1e-3;
  return shapeHasExtrudeDeform(shape) || !same(shapeWidth(shape), shapeDepth(shape)) || !same(top.topWidth, top.topDepth) ? "mesh" : "kernel";
}

/** So many refusals are remembered for one mesh, and for all parametric bodies together; each costs no more than being asked once again. */
const MAX_REFUSALS_KEPT = 64;

/** What a hollowing is asked for besides its wall and its open sides; `beyond`: a floor of its own, dividers and the like. */
export type HollowAsk = { edges?: ShellEdges; beyond?: { floor?: number | null; stack?: number; stackFoot?: unknown; grid?: unknown; dividers?: unknown; shelf?: unknown } };

/** The settings of a hollowing as KernelRefusals tells them apart. */
export function hollowAskOf(wall: number, openings: ShellOpenings, edges: ShellEdges, extras: NonNullable<HollowAsk["beyond"]>): HollowAsk {
  // A stacking foot or a Gridfinity floor sets the floor itself.
  return { edges, beyond: { ...extras, floor: extras.stack || extras.grid ? null : normalizeShellFloor(extras.floor, wall, openings) } };
}

/** The kernel did not answer in time: no refusal, a thinner wall may still come out. */
const timedOut = ({ message }: { message: string }) => message.includes("Timed out waiting for the CAD worker");

/** Whether only the kernel can build what is asked for besides the walls; a floor of its own the mesh gets level by level too. */
const needsKernel = (beyond: HollowAsk["beyond"]) => Boolean(beyond?.stack || beyond?.grid || beyond?.dividers || beyond?.shelf);

/** `from`, `to`: the walls it was said of. `meshToo`: the mesh was tried as well and gave no walls either. */
export type KernelRefusal = { from: number; to: number; message: string; meshToo: boolean };

/**
 * What the kernel refused to hollow, so that it is not asked for that again: this body as it stands, with these sides open
 * and these inner edges. Another side or another turn may still come out exact. Of a mesh of few faces "at no wall" was
 * tried with a thin wall as well; all else counts for its own wall alone.
 */
export class KernelRefusals {
  /** By mesh; those of parametric bodies, which have none to hang on, by this object. */
  private readonly known = new WeakMap<object, Map<string, KernelRefusal[]>>();

  /** Whether "at no wall" was said of this wall alone, by mesh: counting the faces of a large one takes long. */
  private readonly eachWall = new WeakMap<object, boolean>();

  private saidOfOneWall(shape: WorkplaneShape) {
    const mesh = shape.importedMesh;
    // Of a parametric body, and of an exact one behind its drawing, the kernel tries a thin wall only while there is time for it.
    if (!mesh || exactBehindMesh(shape)) return true;
    if (!this.eachWall.has(mesh)) this.eachWall.set(mesh, flatFaces(meshForShape(shape)).length > KERNEL_MESH_FACES);
    return this.eachWall.get(mesh)!;
  }

  private bodyKey(shape: WorkplaneShape) {
    // Where it stands, what it is called and how it is painted make no difference to the kernel.
    const body = { ...shape, x: 0, z: 0, elevation: 0, id: "", name: "", color: "", description: undefined, transparent: undefined, paintRegions: undefined, locked: undefined, hidden: undefined, plateIndex: undefined };
    const fingerprint = projectShapesFingerprint([body]);
    if (shape.importedMesh) return fingerprint;
    // The same settings are drawn otherwise once a font is there, or Manifold.
    const { vertices, faces } = meshForShape(shape);
    return `${fingerprint}|${faces.length}|${cadProfileExpectation(vertices, faces)?.volume.toPrecision(5)}`;
  }

  private keyOf(body: string, openings: ShellOpenings, edges: ShellEdges, beyond: HollowAsk["beyond"]) {
    const { floor, stack, stackFoot, grid, dividers, shelf } = beyond ?? {};
    return JSON.stringify([body, shellOpenSides(openings), edges, floor ?? null, stack || null, stackFoot ?? null, grid ?? null, dividers ?? null, shelf ?? null]);
  }

  /**
   * `byLevels`: hollowed level by level instead (lib/sectionShell.ts), which goes on for walls the kernel would find
   * thicker still. So too where it did not finish in time; after a second such wall for all of them, as each step of
   * the slider would wait a minute or more.
   */
  add(shape: WorkplaneShape, wall: number, openings: ShellOpenings, { edges = "round", beyond }: HollowAsk = {}, { message = CANNOT_HOLLOW_MESSAGE, meshToo = false, byLevels = false }: { message?: string; meshToo?: boolean; byLevels?: boolean } = {}) {
    const holder = shape.importedMesh ?? this;
    const kept = this.known.get(holder) ?? new Map<string, KernelRefusal[]>();
    if (kept.size >= MAX_REFUSALS_KEPT) kept.clear();
    const cannot = message.includes(CANNOT_HOLLOW_MESSAGE), tooThick = message.includes(TOO_THICK_MESSAGE) || message.includes(HOLLOW_TIME_UP_MESSAGE);
    const key = this.keyOf(this.bodyKey(shape), openings, edges, beyond);
    const late = byLevels && timedOut({ message });
    const anyWall = !meshToo && (cannot ? !this.saidOfOneWall(shape) : late && (kept.get(key) ?? []).some((other) => timedOut(other) && other.from !== wall));
    const refusal = { from: anyWall ? 0 : wall, to: anyWall || (byLevels && (tooThick || late)) ? Infinity : wall, message, meshToo };
    kept.set(key, [refusal, ...(kept.get(key) ?? []).filter(({ from, to }) => from !== refusal.from || to !== refusal.to)].slice(0, MAX_REFUSALS_KEPT));
    this.known.set(holder, kept);
  }

  /**
   * The refusal that answers this. The kernel makes the plain walls before a floor of its own and all else, so where it
   * refused them it refuses these too. Not so the mesh: level by level a thinner floor may fit where the wall's does not.
   * Nor where time ran out: what the mesh cannot make either is asked of the kernel again rather than turned down.
   */
  find(shape: WorkplaneShape, wall: number, openings: ShellOpenings, { edges = "round", beyond }: HollowAsk = {}): KernelRefusal | null {
    const kept = this.known.get(shape.importedMesh ?? this);
    if (!kept) return null;
    const body = this.bodyKey(shape);
    const at = (what: HollowAsk["beyond"]) => (kept.get(this.keyOf(body, openings, edges, what)) ?? []).filter(({ from, to }) => wall >= from && wall <= to);
    const asked = at(beyond), plain = at(undefined).filter((refusal) => !needsKernel(beyond) || !timedOut(refusal));
    return asked.find(({ meshToo }) => meshToo) ?? asked[0] ?? (plain[0] ? { ...plain[0], meshToo: false } : null);
  }

  has(shape: WorkplaneShape, wall: number, openings: ShellOpenings, ask?: HollowAsk) {
    return this.find(shape, wall, openings, ask) !== null;
  }
}

/** The kernel's refusals after which the mesh can take over. A wall too thick or a missing flat side is a real answer. */
const KERNEL_GAVE_UP = [
  "This body cannot be hollowed with any wall thickness",
  "memory fault",
  "Timed out waiting for the CAD worker",
  "interactive edge treatment stops at",
  "open or non-manifold",
  "did not return a hollowed body",
  "returned an empty body",
];
/** With `mesh` "too thick" counts too: on a mesh the kernel often manages a hair-thin wall and nothing more. The grid tells whether it is. */
export function kernelGaveUpHollowing(error: unknown, mesh = false) {
  return error instanceof Error && [...KERNEL_GAVE_UP, ...(mesh ? ["The walls cannot be this thick for this body", HOLLOW_TIME_UP_MESSAGE] : [])].some((text) => error.message.includes(text));
}

/**
 * Whether a refusal that came back after nobody waited for it may be remembered (KernelRefusals): remembered, a body drawn
 * as a mesh goes to the mesh the next time. "Too thick" for one the kernel has exactly is a real answer and stays with it.
 */
export function calledOffRefusalLasts(shape: WorkplaneShape, error: unknown): error is Error {
  if (!(error instanceof Error)) return false;
  if (error.message.includes(CANNOT_HOLLOW_MESSAGE)) return true;
  // Out of time is no lasting answer for an exact body: the next try may finish.
  if (error.message.includes(HOLLOW_TIME_UP_MESSAGE)) return Boolean(shape.importedMesh && !shape.cadBrep) && !exactBehindMesh(shape);
  return error.message.includes(TOO_THICK_MESSAGE) && !(shape.importedMesh && (shape.cadBrep || exactBehindMesh(shape)));
}

/** The triangles of the body with walls `wall` thick, grown inward, and the sides asked for open, in world coordinates. */
export async function meshHollowPositions(shape: WorkplaneShape, wall: number, openSides: readonly ShellSide[], { levels, edges, floor, gridPoints }: MeshHollowHow = {}, runtime?: ManifoldToplevel): Promise<MeshHollowResult> {
  const mesh = meshForShape(shape);
  if (levels) {
    const made = await sectionShellPositions(shape, wall, openSides, edges, floor, runtime);
    if ("positions" in made) return { positions: made.positions, onGrid: false };
  }
  return hollowedMesh(runtime ?? await getManifoldRuntime(), mesh, wall, openSides, gridPoints);
}

function hollowedMesh(runtime: ManifoldToplevel, asked: MeshData, wall: number, openSides: readonly ShellSide[], gridPoints = MAX_GRID_POINTS): MeshHollowResult {
  if (!Number.isFinite(wall) || wall <= 0 || asked.faces.length < 4 || asked.faces.length > MESH_HOLLOW_MAX_TRIANGLES) return { failed: true };
  const made: Manifold[] = [];
  const keep = (solid: Manifold) => {
    made.push(solid);
    return solid;
  };
  /** A step in between, given back at once: a large body has millions of triangles in each, and all together ran out of memory. */
  const over = (step: Manifold, next: Manifold) => {
    made.splice(made.indexOf(step), 1);
    disposeManifold(step);
    return next;
  };
  try {
    const read = keep(manifoldFromMeshData(runtime, asked) as Manifold);
    if (read.status() !== "NoError" || read.isEmpty()) return { failed: true };
    // Bodies that lie in each other, as in many an STL, count as one: the faces inside would be walls of their own, and
    // what two bodies share would stay solid.
    const united = unionSplitManifoldComponents(runtime, read);
    united.created.forEach((solid) => made.push(solid as Manifold));
    const body = (united.solid ?? read) as Manifold;
    const mesh = body === read ? asked : meshDataOf(body);
    const box = new THREE.Box3().setFromPoints(mesh.vertices.map((v) => new THREE.Vector3(...v)));
    const flats = openSides.length ? flatFaces(mesh) : [];
    const open: OpenFace[] = [];
    const openBySide = new Map<ShellSide, OpenFace[]>();
    for (const side of openSides) {
      const faces = openFacesOf(mesh, flats, side, box);
      if (!faces.length) return { noFlatSide: side };
      openBySide.set(side, faces);
      open.push(...faces);
    }
    const whole = bvhOf(mesh);
    const openTriangles = new Set(open.flatMap((face) => [...face.triangles]));
    if (openTriangles.size === mesh.faces.length) return { failed: true };
    const walls = openTriangles.size ? bvhOf(mesh, openTriangles) : whole;

    const size = box.getSize(new THREE.Vector3());
    let cell = Math.max(size.x, size.y, size.z) / CELLS;
    // A cell should not be larger than the wall; with a large, thin-walled body the memory decides.
    cell = Math.min(cell, wall);
    const count = () => size.toArray().map((s) => Math.ceil(s / cell) + 5);
    while (count().reduce((x, y) => x * y, 1) > gridPoints) cell *= 1.05;
    const [nx, ny, nz] = count();
    const min = box.min.clone().subScalar(2 * cell);
    // Further in than this the distance need not be right: no surface lies there.
    const reach = wall + 2 * cell;
    const hit = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
    const point = new THREE.Vector3();
    const ray = new THREE.Ray();
    const crossings = (bvh: MeshBVH, x: number, z: number) => {
      // A little off the grid, so the ray hits no edge or corner exactly.
      ray.origin.set(x + cell * 1.37e-4, box.min.y - 1, z + cell * 2.71e-4);
      ray.direction.set(0, 1, 0);
      const at = bvh.raycast(ray, THREE.DoubleSide).map((h) => h.point.y).sort((p, q) => p - q);
      return at.filter((y, n) => n === 0 || y - at[n - 1] > cell * 1e-6);
    };
    const insideAt = (p: THREE.Vector3) => crossings(whole, p.x, p.z).filter((y) => y < p.y).length % 2 === 1;
    const depth = (p: THREE.Vector3) => walls.closestPointToPoint(p, hit, 0, reach)?.distance ?? reach;

    const field = new Float32Array(nx * ny * nz);
    let deepest = -Infinity;
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) {
        const x = min.x + i * cell, z = min.z + k * cell;
        const column = crossings(whole, x, z);
        let c = 0;
        for (let j = 0; j < ny; j++) {
          const y = min.y + j * cell;
          while (c < column.length && column[c] < y) c++;
          point.set(x, y, z);
          let inside = c % 2 === 1;
          // Just outside an open face the cavity goes on, straight away from the face: a skin would stay otherwise.
          if (!inside) {
            for (const { normal, offset } of open) {
              const above = normal.dot(point) - offset;
              if (above < -1e-6 || above > 2.5 * cell) continue;
              point.addScaledVector(normal, -above - cell * 1e-3);
              inside = insideAt(point);
              if (inside) break;
              point.set(x, y, z);
            }
          }
          const value = (inside ? depth(point) : -(walls.closestPointToPoint(point, hit, 0, 2 * cell)?.distance ?? 2 * cell)) - wall;
          if (inside) deepest = Math.max(deepest, value);
          field[i + nx * (j + ny * k)] = value;
        }
      }
    }
    if (!(deepest > 0)) return { tooThick: true };

    const sample = (px: number, py: number, pz: number) => {
      const fx = (px - min.x) / cell, fy = (py - min.y) / cell, fz = (pz - min.z) / cell;
      if (!(fx >= 0 && fy >= 0 && fz >= 0 && fx <= nx - 1 && fy <= ny - 1 && fz <= nz - 1)) return -wall;
      const i = Math.min(Math.floor(fx), nx - 2), j = Math.min(Math.floor(fy), ny - 2), k = Math.min(Math.floor(fz), nz - 2);
      const u = fx - i, v = fy - j, w = fz - k;
      const row = (dj: number, dk: number) => {
        const at = i + nx * (j + dj + ny * (k + dk));
        return field[at] + (field[at + 1] - field[at]) * u;
      };
      const near = row(0, 0) + (row(1, 0) - row(0, 0)) * v;
      return near + (row(0, 1) + (row(1, 1) - row(0, 1)) * v - near) * w;
    };
    const raw = keep(runtime.Manifold.levelSet(([px, py, pz]) => sample(px, py, pz), {
      min: [min.x, min.y, min.z],
      max: [min.x + (nx - 1) * cell, min.y + (ny - 1) * cell, min.z + (nz - 1) * cell],
    }, cell));
    if (raw.isEmpty()) return { tooThick: true };
    // Every point of the cavity onto the wall thickness; the grid laid it a fraction of a cell beside it. One percent more
    // makes up for what simplifying and the flat triangles take off: 0.79 mm where 0.8 was asked for is a warning in the
    // print check.
    const aimed = wall * 1.01;
    const foot = new THREE.Vector3();
    const onWall = (solid: Manifold) => keep(solid.warp((vertex) => {
      point.set(vertex[0], vertex[1], vertex[2]);
      // A part of the body that rises above an open face's plane is not outside.
      const above = open.filter(({ normal, offset }) => normal.dot(point) > offset - cell * 1e-3);
      if (above.length && !insideAt(point)) {
        // Outside the open face there is nothing to measure from, so the point goes along with the one below it in the
        // face, sideways only. Left where the grid laid it, it pulled the rim up to 6 % into the wall.
        const under = above.find(({ normal, offset }) => {
          foot.copy(point).addScaledVector(normal, offset - cell * 1e-3 - normal.dot(point));
          return insideAt(foot);
        });
        const near = under && walls.closestPointToPoint(foot, hit, 0, reach);
        if (!under || !near || near.distance < 1e-6) return;
        foot.sub(near.point).divideScalar(near.distance);
        foot.addScaledVector(under.normal, -foot.dot(under.normal));
        const along = foot.lengthSq();
        if (along < 0.1) return;
        point.addScaledVector(foot, THREE.MathUtils.clamp((aimed - near.distance) / along, -cell / 2, cell / 2));
      } else {
        const near = walls.closestPointToPoint(point, hit, 0, reach);
        if (!near || near.distance < 1e-6) return;
        const move = THREE.MathUtils.clamp(aimed - near.distance, -cell / 2, cell / 2);
        point.sub(near.point).setLength(near.distance + move).add(near.point);
      }
      vertex[0] = point.x; vertex[1] = point.y; vertex[2] = point.z;
    }));
    // Outside an open face the cavity goes on, and there is no wall to measure.
    const measurable = (p: THREE.Vector3) => open.every(({ normal, offset }) => normal.dot(p) < offset - cell * 1e-3);
    /** The triangles of the closed sides the cavity comes too near to or runs through, and the thinnest wall as a share. */
    const breached = (cavity: Manifold) => {
      const room = meshDataOf(cavity);
      const near = new Map<string, THREE.Vector3[]>();
      let thinnest = 1;
      const note = (corners: THREE.Vector3[]) => near.set(corners.map((p) => p.toArray().join()).join(), corners);
      const { index, attributes } = walls.geometry;
      const cornersOf = (face: number) => [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(attributes.position, index!.getX(3 * face + k)));
      const middle = ([a, b, c]: THREE.Vector3[]) => point.copy(a).add(b).add(c).divideScalar(3);
      for (const face of room.faces) {
        middle(face.map((v) => new THREE.Vector3(...room.vertices[v])));
        const found = measurable(point) ? walls.closestPointToPoint(point, hit, 0, wall) : null;
        if (!found || found.distance >= wall * 0.95) continue;
        thinnest = Math.min(thinnest, found.distance / wall);
        note(cornersOf(found.faceIndex));
      }
      const roomSides = bvhOf(room);
      // Counted upward: below an open bottom the cavity begins under the rays.
      const inRoom = (p: THREE.Vector3) => crossings(roomSides, p.x, p.z).filter((y) => y > p.y).length % 2 === 1;
      for (let face = 0; face < index!.count / 3; face++) {
        const corners = cornersOf(face);
        const [a, b, c] = corners;
        if (corners.some(inRoom) || inRoom(middle(corners)) || [[a, b], [b, c], [c, a]].some(([p, q]) => inRoom(point.copy(p).add(q).divideScalar(2)))) {
          thinnest = 0;
          note(corners);
        }
      }
      return { near: [...near.values()], thinnest };
    };
    /**
     * With cells larger than the wall (a large body) a slot or a thin web can lie between the points of the grid: the cavity
     * ran straight through it, and too near past an inward edge. There a wall's thickness round each such triangle comes off
     * the cavity again. Where that cannot be done, walls half as thick at places are still walls; null for thinner ones.
     */
    const withWallsKept = (cavity: Manifold) => {
      let { near, thinnest } = breached(cavity);
      if (!near.length) return cavity;
      const asLaid = thinnest >= 0.5 ? cavity : null;
      const ball = keep(runtime.Manifold.sphere(wall * 1.04, 16));
      for (let round = 0; near.length && round < WALL_ROUNDS; round++) {
        if (near.length > MAX_WALLS_KEPT) return asLaid;
        const thick = near.map((corners) => keep(runtime.Manifold.hull(corners.map((p) => keep(ball.translate(p.x, p.y, p.z))))));
        cavity = keep(cavity.subtract(keep(runtime.Manifold.union(thick))));
        ({ near, thinnest } = breached(cavity));
      }
      return near.length && thinnest < 0.5 ? asLaid : cavity;
    };
    // Round an inward edge (a groove) the cavity bends with the wall as its radius. A flat triangle cuts that bend short and
    // leaves the wall thinner: 0.76 mm where 0.8 was asked for. So the triangles are made small enough first; the last
    // simplifying takes them away again where it is flat.
    const even = over(raw, keep(raw.simplify(Math.min(cell, wall) * 0.02)));
    const coarse = over(even, onWall(even));
    const most = cell > wall ? Math.max(1, Math.floor(Math.sqrt(MAX_REFINED_TRIANGLES / Math.max(1, coarse.numTri())))) : 4;
    const finer = THREE.MathUtils.clamp(Math.ceil(cell / (wall * 0.2)), 1, Math.min(most, 4));
    const refined = finer > 1 ? over(coarse, keep(coarse.refine(finer))) : null;
    const laid = refined ? over(refined, onWall(refined)) : coarse;
    const onGrid = over(laid, keep(laid.simplify(wall * 0.005)));
    const exact = cell > wall ? withWallsKept(onGrid) : onGrid;
    if (!exact) return { failed: true };
    // Bubbles smaller than a wall are noise of the grid, no cavity.
    const crumb = Math.min(wall, cell * 2) ** 3;
    const found = exact.decompose().map(keep);
    const rooms = found.filter((room) => room.volume() > crumb);
    if (!rooms.length) return { tooThick: true };
    // A side asked for open that no room reaches (a solid neck, thinner than two walls) would stay shut without a word.
    const reached = rooms.map((room) => room.getMesh()).map(({ vertProperties, numProp }) => ({ vertProperties, numProp }));
    const opens = ({ normal, offset }: OpenFace) => reached.some(({ vertProperties: v, numProp }) => {
      for (let i = 0; i < v.length; i += numProp) if (normal.x * v[i] + normal.y * v[i + 1] + normal.z * v[i + 2] > offset + cell * 1e-3) return true;
      return false;
    });
    if (openSides.some((side) => !(openBySide.get(side) ?? []).some(opens))) return { tooThick: true };
    // A room that goes round a cavity the body had already is empty in its middle: that is a piece of its own, with a
    // negative volume. Without it the walls of that cavity would go, and whatever stands in it.
    const kept = found.filter((room) => Math.abs(room.volume()) > crumb);
    let result = keep(body.subtract(kept.length === found.length ? exact : keep(composePreservingCavities(runtime, kept))));
    // A splinter come loose at the open face. A closed cavity is a piece of its own too, with a negative volume; it stays.
    const pieces = result.decompose().map(keep);
    const real = pieces.filter((piece) => piece.volume() < 0 || piece.volume() > crumb);
    if (real.length < pieces.length && real.length > 0) result = keep(composePreservingCavities(runtime, real));
    const volume = result.volume();
    if (result.status() !== "NoError" || result.isEmpty() || !(volume > 0 && volume < body.volume())) return { failed: true };
    return { positions: manifoldMeshToPositions(result.getMesh()), onGrid: true };
  } finally {
    new Set(made).forEach(disposeManifold);
  }
}
