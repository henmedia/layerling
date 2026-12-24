import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";

/**
 * A flattened or stretched ball with a hole in its side goes into a STEP file and comes back as little more than the
 * hole: a face that runs from pole to pole has no edge round it but its own seam, and the kernel's STEP reader then
 * takes the hole's rim for the outline (measured on occt-wasm 5.28.0; a round ball is a sphere there and is fine). An
 * arc that ends in the lower pole breaks the same way. Only the body for the file is put right, never the one the edge
 * tool works on, whose edge numbers saved fillets name - and only where reading the file back shows the fault.
 */

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
/** How far the volume may be off after reading back: both meshes are a little inside the round body. */
const VOLUME_SHARE = 0.003;

/** The faces that can have a pole and break there. Spheres and cones come back whole. */
const isFreelyShaped = (kernel: OcctKernel, face: ShapeHandle) => ["revolution", "bspline"].includes(kernel.surfaceType(face));

/** The poles of every freely shaped face that has any: edges of no length. */
function facePoles(kernel: OcctKernel, shape: ShapeHandle): Vec3[][] {
  const found: Vec3[][] = [];
  for (const face of kernel.getSubShapes(shape, "face")) {
    if (!isFreelyShaped(kernel, face)) continue;
    // An edge without a curve in space is reported as "other": it stands on one point.
    const poles = kernel.getSubShapes(face, "edge")
      .filter((edge) => kernel.curveType(edge) === "other")
      .map((edge) => kernel.vertexPosition(kernel.getSubShapes(edge, "vertex")[0]));
    if (poles.length > 0) found.push(poles);
  }
  return found;
}

function boxDiagonal(kernel: OcctKernel, shape: ShapeHandle) {
  const box = kernel.getBoundingBox(shape);
  return Math.hypot(box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin);
}

/** The volume of the body's mesh: the kernel's own figure is off for some ellipses read back. */
function meshVolume(kernel: OcctKernel, shape: ShapeHandle, size: number) {
  const { positions: p, indices } = kernel.tessellate(shape, { linearDeflection: size * 0.001, angularDeflection: 0.2 });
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
function dividedBetweenPoles(kernel: OcctKernel, shape: ShapeHandle, size: number): ShapeHandle | null {
  let body = shape;
  let divided = false;
  for (const poles of facePoles(kernel, shape)) {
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
    body = kernel.fuseAll(pieces);
    divided = true;
  }
  return divided ? body : null;
}

/** The body to write into a STEP file: `shape` itself unless it would come back broken and a repaired one does not. */
function withWholePoleFaces(kernel: OcctKernel, shape: ShapeHandle): ShapeHandle {
  if (facePoles(kernel, shape).length === 0) return shape;
  const size = boxDiagonal(kernel, shape);
  const volume = meshVolume(kernel, shape, size);
  if (!(volume > 0)) return shape;
  const solids = kernel.subShapeCount(shape, "solid");
  const comesBackWhole = (body: ShapeHandle) => {
    const back = kernel.importStep(kernel.exportStep(body));
    return kernel.isValid(back)
      && kernel.subShapeCount(back, "solid") === solids
      && Math.abs(meshVolume(kernel, back, size) / volume - 1) <= VOLUME_SHARE;
  };
  if (comesBackWhole(shape)) return shape;
  // The least change first: an extra edge between the poles, then the same faces as B-splines, then both.
  const splines = () => kernel.generalTransform(shape, IDENTITY);
  for (const repair of [() => dividedBetweenPoles(kernel, shape, size), splines, () => dividedBetweenPoles(kernel, splines(), size)]) {
    const body = repair();
    if (body !== null && comesBackWhole(body)) return body;
  }
  return shape;
}

/** The repaired body as BREP text, or null where `shape` goes into the file as it is. Leaves nothing in the kernel. */
export function repairedPoleFacesBrep(kernel: OcctKernel, shape: ShapeHandle): string | null {
  // Most bodies have none, and nothing else is done with them.
  const faces = kernel.getSubShapes(shape, "face");
  const free = faces.some((face) => isFreelyShaped(kernel, face));
  for (const face of faces) kernel.release(face);
  if (!free) return null;
  const mark = kernel.checkpoint();
  try {
    const body = withWholePoleFaces(kernel, shape);
    return body === shape ? null : kernel.toBREP(body);
  } finally {
    kernel.releaseSince(mark);
  }
}
