import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";
import { isKernelMemoryFault } from "@/lib/kernelFault";

/**
 * A flattened or stretched ball with a hole in its side goes into a STEP file and comes back as little more than the
 * hole: a face that runs from pole to pole has no edge round it but its own seam, and the kernel's STEP reader then
 * takes the hole's rim for the outline (measured on occt-wasm 5.29.0). A round ball breaks as
 * well where its seam runs into the edges of a cut or join: turned by a third of a degree, one with a bar through it came
 * back without the bar, and a hair decides which ones do. A turned arc that ends in the lower pole breaks the same way. Only the body for the file is put right, never the one
 * the edge tool works on, whose edge numbers saved fillets name - and only where reading the file back shows the fault.
 *
 * The question is put to the one face with the pole, which takes a few milliseconds however large the body is: alone it
 * breaks wherever its body does (some 240 balls, eggs and domes, whole, halved and with holes). Only a solid with such a
 * face is repaired, and only its repair is read back as a whole.
 */

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
/**
 * How far the volume may be off after reading back. The two meshes are coarse, for speed, and differ by up to 1.7 %; a
 * finer one of a turned face takes seconds. The faces with a pole have been asked by then, and a broken one costs far more.
 */
const VOLUME_SHARE = 0.03;
/** The same for a body read back as it was: where the coarse meshes differ by more, two finer ones decide. */
const UNCHANGED_SHARE = 0.003;
/** A solid of more faces goes out as it is: a repair converts, reads and meshes all of it, 6 s for 300 faces and 33 s for 900. */
const REPAIR_FACE_LIMIT = 300;

/** All questions and repairs of one export share this time; once it is used up, the rest goes out as it is. */
export type PoleFaceBudget = { leftMs: number };
export const poleFaceBudget = (): PoleFaceBudget => ({ leftMs: 15_000 });

/** Lets go of what was made. A failure here never takes the place of the error already on its way, but for a broken kernel. */
function letGo(release: () => void) {
  try {
    release();
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
  }
}

type PoleFace = { face: ShapeHandle; poles: Vec3[] };

/**
 * The faces of a solid that have a pole and can break there. Cones come back whole, and so does a sphere or B-spline
 * face with nothing but a seam between its poles (a plain ball or ellipsoid) or with one pole and up to three edges more (an oval
 * dome or cone, the corners of a rounded box that was stretched: a design can have hundreds). Every handle but the faces' own is let go again.
 */
function poleFaces(kernel: OcctKernel, solid: ShapeHandle): PoleFace[] {
  const found: PoleFace[] = [];
  const spare = new Set<ShapeHandle>();
  const partsOf = (shape: ShapeHandle, kind: "face" | "edge" | "vertex") => {
    const parts = kernel.getSubShapes(shape, kind);
    for (const part of parts) spare.add(part);
    return parts;
  };
  try {
    for (const face of partsOf(solid, "face")) {
      const surface = kernel.surfaceType(face);
      if (surface !== "revolution" && surface !== "bspline" && surface !== "sphere") continue;
      const edges = kernel.subShapeCount(face, "edge");
      if (surface !== "revolution" && edges <= 3) continue;
      const poles: Vec3[] = [];
      for (const edge of partsOf(face, "edge")) {
        // An edge without a curve in space is reported as "other": it stands on one point.
        if (kernel.curveType(edge) !== "other") continue;
        const [vertex] = partsOf(edge, "vertex");
        if (vertex !== undefined) poles.push(kernel.vertexPosition(vertex));
      }
      if (poles.length === 0 || (surface !== "revolution" && poles.length === 1 && edges <= 4)) continue;
      found.push({ face, poles });
      spare.delete(face);
    }
    return found;
  } catch (error) {
    for (const { face } of found) spare.add(face);
    throw error;
  } finally {
    for (const handle of spare) letGo(() => kernel.release(handle));
  }
}

/** Whether a solid, or one in a compound, has a face that can break at its pole. */
export function hasPoleFace(kernel: OcctKernel, shape: ShapeHandle): boolean {
  const faces = poleFaces(kernel, shape);
  for (const { face } of faces) letGo(() => kernel.release(face));
  return faces.length > 0;
}

function boxDiagonal(kernel: OcctKernel, shape: ShapeHandle) {
  const box = kernel.getBoundingBox(shape, { precise: false });
  return Math.hypot(box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin);
}

/** The volume of the body's mesh: the kernel's own figure is off for some ellipses read back. */
export function meshVolume(kernel: OcctKernel, shape: ShapeHandle, size: number, fine = false) {
  const { positions: p, indices } = kernel.tessellate(shape, fine ? { linearDeflection: size * 0.0005, angularDeflection: 0.1 } : { linearDeflection: size * 0.004, angularDeflection: 0.3 });
  let six = 0;
  for (let index = 0; index < indices.length; index += 3) {
    const [a, b, c] = [indices[index] * 3, indices[index + 1] * 3, indices[index + 2] * 3];
    six += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1])
      - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c])
      + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return six / 6;
}

/** The same body with every pole-to-pole face divided halfway between its poles, so that each half has an edge round it. */
function dividedBetweenPoles(kernel: OcctKernel, solid: ShapeHandle, size: number): ShapeHandle | null {
  let body = solid;
  for (const { poles } of poleFaces(kernel, solid)) {
    if (poles.length < 2) continue;
    const [a, b] = poles;
    const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (!(length > size * 1e-6)) continue;
    const n = { x: (b.x - a.x) / length, y: (b.y - a.y) / length, z: (b.z - a.z) / length };
    // Two directions across the line between the poles.
    const least = Math.min(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z));
    const e = least === Math.abs(n.x) ? { x: 1, y: 0, z: 0 } : least === Math.abs(n.y) ? { x: 0, y: 1, z: 0 } : { x: 0, y: 0, z: 1 };
    const raw = { x: n.y * e.z - n.z * e.y, y: n.z * e.x - n.x * e.z, z: n.x * e.y - n.y * e.x };
    const across = Math.hypot(raw.x, raw.y, raw.z);
    const u = { x: raw.x / across, y: raw.y / across, z: raw.z / across };
    const v = { x: n.y * u.z - n.z * u.y, y: n.z * u.x - n.x * u.z, z: n.x * u.y - n.y * u.x };
    const corner = (s: number, t: number) => ({
      x: (a.x + b.x) / 2 + (u.x * s + v.x * t) * size * 2,
      y: (a.y + b.y) / 2 + (u.y * s + v.y * t) * size * 2,
      z: (a.z + b.z) / 2 + (u.z * s + v.z * t) * size * 2,
    });
    const corners = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    const plane = kernel.makeFace(kernel.makeWire(corners.map((point, index) => kernel.makeLineEdge(point, corners[(index + 1) % 4]))));
    const pieces = kernel.getSubShapes(kernel.split(body, [plane]), "solid");
    if (pieces.length < 2) continue;
    const joined = kernel.getSubShapes(kernel.fuseAll(pieces), "solid");
    if (joined.length !== 1) return null;
    body = joined[0];
  }
  return body === solid ? null : body;
}

/** Runs one step; a step that fails gives `otherwise`, but a kernel whose memory broke is for the caller. */
function attempt<T>(step: () => T, otherwise: T): T {
  try {
    return step();
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return otherwise;
  }
}

const readBack = (kernel: OcctKernel, shape: ShapeHandle) => kernel.importStep(kernel.exportStep(shape));

/**
 * Whether the face alone comes back from a STEP file as it went in: a broken one has lost its seam or its poles, or has
 * another stretch of its surface inside its edges. Its area would tell too, but takes up to some seconds to work out.
 * A turned curve that was cut short comes back whole but counted anew from 0 to 1, so where the volume is asked as well
 * (`alongToo` false) only the way round is compared.
 */
function faceComesBack(kernel: OcctKernel, face: ShapeHandle, alongToo = true) {
  return attempt(() => {
    const back = readBack(kernel, face);
    if ((["face", "wire", "edge"] as const).some((kind) => kernel.subShapeCount(back, kind) !== kernel.subShapeCount(face, kind)) || !kernel.isValid(back)) return false;
    const [went, came] = [face, kernel.getSubShapes(back, "face")[0]].map((each) => kernel.uvBounds(each));
    return Math.abs(went.uMax - went.uMin - came.uMax + came.uMin) < 0.01 && (!alongToo || Math.abs(went.vMax - went.vMin - came.vMax + came.vMin) < 0.01);
  }, false);
}

/** A copy of the solid that comes back whole from a STEP file, or null where none does. */
function repairedSolid(kernel: OcctKernel, solid: ShapeHandle, hasTime: () => boolean): ShapeHandle | null {
  const size = boxDiagonal(kernel, solid);
  let volume: number | null = null;
  const comesBackWhole = (body: ShapeHandle) => {
    // The quick question first: meshing a turned face that broke can take a second or two.
    if (!poleFaces(kernel, body).every(({ face }) => faceComesBack(kernel, face, false))) return false;
    const back = readBack(kernel, body);
    if (!kernel.isValid(back) || kernel.subShapeCount(back, "solid") !== 1) return false;
    volume ??= meshVolume(kernel, solid, size);
    const off = volume > 0 ? Math.abs(meshVolume(kernel, back, size) / volume - 1) : Infinity;
    if (off > VOLUME_SHARE || body !== solid || off <= UNCHANGED_SHARE) return off <= VOLUME_SHARE;
    return Math.abs(meshVolume(kernel, back, size, true) / meshVolume(kernel, solid, size, true) - 1) <= UNCHANGED_SHARE;
  };
  // The face was only counted anew: the body goes out with its own faces.
  if (attempt(() => comesBackWhole(solid), false)) return null;
  // The least change first: an extra edge between the poles, then the same faces as B-splines, then both.
  const splines = () => kernel.generalTransform(solid, IDENTITY);
  for (const repair of [() => dividedBetweenPoles(kernel, solid, size), splines, () => dividedBetweenPoles(kernel, splines(), size)]) {
    if (!hasTime()) return null;
    const body = attempt(() => {
      const repaired = repair();
      return repaired !== null && comesBackWhole(repaired) ? repaired : null;
    }, null);
    if (body !== null) return body;
  }
  return null;
}

/**
 * The body with its broken solids repaired, as BREP text, or null where `shape` goes into the file as it is. The other
 * solids of a compound stay as they are. Leaves nothing in the kernel.
 */
export function repairedPoleFacesBrep(kernel: OcctKernel, shape: ShapeHandle, budget: PoleFaceBudget = poleFaceBudget()): string | null {
  if (budget.leftMs <= 0) return null;
  const started = performance.now();
  const hasTime = () => performance.now() - started < budget.leftMs;
  const held: ShapeHandle[] = [];
  try {
    const solids = kernel.isSolid(shape) ? [shape] : kernel.getSubShapes(shape, "solid");
    if (solids[0] !== shape) held.push(...solids);
    const asked = solids.map((solid) => {
      const faces = hasTime() && kernel.subShapeCount(solid, "face") <= REPAIR_FACE_LIMIT ? poleFaces(kernel, solid) : [];
      held.push(...faces.map(({ face }) => face));
      return faces;
    });
    // Most bodies have none, and nothing else is done with them.
    if (asked.every((faces) => faces.length === 0)) return null;
    const mark = kernel.checkpoint();
    try {
      const out = solids.map((solid, index) => (
        asked[index].some(({ face }) => hasTime() && !faceComesBack(kernel, face)) ? repairedSolid(kernel, solid, hasTime) ?? solid : solid
      ));
      if (out.every((solid, index) => solid === solids[index])) return null;
      // Something beside the solids (a loose shell) would be lost with a new compound.
      if (solids[0] !== shape && solids.reduce((sum, solid) => sum + kernel.subShapeCount(solid, "face"), 0) < kernel.subShapeCount(shape, "face")) return null;
      return kernel.toBREP(out.length === 1 ? out[0] : kernel.makeCompound(out));
    } finally {
      letGo(() => kernel.releaseSince(mark));
    }
  } finally {
    for (const handle of held) letGo(() => kernel.release(handle));
    budget.leftMs -= performance.now() - started;
  }
}
