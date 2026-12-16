import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { isKernelMemoryFault } from "@/lib/kernelFault";

const Y_AXIS = { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 } };
/** z up to y up: (x, y, z) -> (x, z, -y). */
const ROTATE_Z_TO_Y = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

/**
 * A torus about the y axis, centred on the origin (#2187). With the ring at least as wide as the tube
 * it is the kernel's torus. With a tube wider than the ring the circle would run through the axis and
 * the surface through itself, so only the part of the circle outside the axis is turned: a spindle
 * torus, round outside with a dimple on top and below where the hole was. A ring of nothing is a sphere.
 */
export function torusSolid(cad: OcctKernel, majorRadius: number, minorRadius: number, sectionAngle = 360, cavityRadius = 0, ringAngle = 360): ShapeHandle {
  if (![majorRadius, minorRadius, sectionAngle, cavityRadius, ringAngle].every(Number.isFinite) || majorRadius < 0 || minorRadius <= 0) {
    throw new Error("The selected primitive has invalid dimensions");
  }
  const clamp = (angle: number) => Math.max(1, Math.min(360, angle));
  const hollow = cavityRadius > 0 && cavityRadius < minorRadius;
  if (sectionAngle < 360 || ringAngle < 360 || hollow) {
    return partTorusSolid(cad, majorRadius, minorRadius, clamp(sectionAngle), hollow ? cavityRadius : 0, clamp(ringAngle));
  }
  return wholeTorusSolid(cad, majorRadius, minorRadius);
}

function wholeTorusSolid(cad: OcctKernel, majorRadius: number, minorRadius: number): ShapeHandle {
  if (majorRadius >= minorRadius) {
    const raw = cad.makeTorus(majorRadius, minorRadius);
    try {
      return cad.transform(raw, ROTATE_Z_TO_Y);
    } finally {
      cad.release(raw);
    }
  }
  if (majorRadius <= minorRadius * 1e-9) return cad.makeSphere(minorRadius);
  // Where the circle about (R, 0) of radius r crosses the axis.
  const reach = Math.sqrt(minorRadius * minorRadius - majorRadius * majorRadius);
  const bottom = { x: 0, y: -reach, z: 0 };
  const top = { x: 0, y: reach, z: 0 };
  // The edges, the wire and the face are only the way to the solid: let go of whatever was made, also when a step fails.
  const made: ShapeHandle[] = [];
  const keep = (handle: ShapeHandle) => {
    made.push(handle);
    return handle;
  };
  try {
    const arc = keep(cad.makeArcEdge(bottom, { x: majorRadius + minorRadius, y: 0, z: 0 }, top));
    const axis = keep(cad.makeLineEdge(top, bottom));
    const face = keep(cad.makeFace(keep(cad.makeWire([arc, axis]))));
    return cad.revolve(face, Y_AXIS, 2 * Math.PI);
  } finally {
    for (const handle of made) cad.release(handle);
  }
}

/** The kernel's boolean comes back as a compound around the one shape it leaves: that shape. */
function onlyOne(cad: OcctKernel, shape: ShapeHandle, kind: "solid" | "face"): ShapeHandle {
  try {
    if (kind === "solid" ? cad.isSolid(shape) : cad.getShapeType(shape) === "face") return shape;
    const parts = cad.getSubShapes(shape, kind);
    if (parts.length !== 1) {
      for (const part of parts) {
        try {
          cad.release(part);
        } catch (error) {
          // A broken kernel is no body that would not come out as one: it goes to the worker, which starts a fresh one.
          if (isKernelMemoryFault(error)) throw error;
        }
      }
      throw new Error("The torus could not be built as one body");
    }
    cad.release(shape);
    return parts[0];
  } catch (error) {
    try {
      cad.release(shape);
    } catch (releaseError) {
      if (isKernelMemoryFault(releaseError)) throw releaseError;
      // already gone
    }
    throw error;
  }
}

/**
 * Part of a torus and/or a hollow one. The tube's cut is centred on its bottom (angle -pi/2 about the
 * tube's middle) and reaches half the section angle up each side, so the gap opens at the top; below a whole turn a straight
 * chord closes it, or, hollow, it is a band of the wall cut off straight towards the middle at both ends.
 * The cut - only what lies outside the axis for a spindle - is turned round the y axis, the whole way or
 * by the ring angle from twelve o'clock clockwise seen from above. The bottom is always kept, so it stays
 * on the floor of the frame, as the mesh in torusSectionGeometry does.
 */
function partTorusSolid(cad: OcctKernel, majorRadius: number, minorRadius: number, sectionAngle: number, cavityRadius: number, ringAngle: number): ShapeHandle {
  const made: ShapeHandle[] = [];
  const keep = (handle: ShapeHandle) => {
    made.push(handle);
    return handle;
  };
  try {
    if (sectionAngle >= 360 && ringAngle >= 360) {
      // A whole hollow tube: the whole torus less the whole hollow.
      const outer = keep(wholeTorusSolid(cad, majorRadius, minorRadius));
      const inner = keep(wholeTorusSolid(cad, majorRadius, cavityRadius));
      return onlyOne(cad, cad.cut(outer, inner), "solid");
    }
    const at = (radius: number, angle: number) => ({ x: majorRadius + radius * Math.cos(angle), y: radius * Math.sin(angle), z: 0 });
    const disc = (radius: number) => {
      const circle = keep(cad.makeCircleEdge({ x: majorRadius, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, radius));
      return keep(cad.makeFace(keep(cad.makeWire([circle]))));
    };
    let face: ShapeHandle;
    if (sectionAngle >= 360) {
      face = disc(minorRadius);
      if (cavityRadius > 0) face = keep(onlyOne(cad, cad.cut(face, disc(cavityRadius)), "face"));
    } else {
      const sweep = (sectionAngle * Math.PI) / 180;
      const middle = -Math.PI / 2;
      const start = middle + sweep / 2;
      const end = middle - sweep / 2;
      const edges: ShapeHandle[] = [keep(cad.makeArcEdge(at(minorRadius, start), at(minorRadius, middle), at(minorRadius, end)))];
      if (cavityRadius > 0) {
        edges.push(keep(cad.makeLineEdge(at(minorRadius, end), at(cavityRadius, end))));
        edges.push(keep(cad.makeArcEdge(at(cavityRadius, end), at(cavityRadius, middle), at(cavityRadius, start))));
        edges.push(keep(cad.makeLineEdge(at(cavityRadius, start), at(minorRadius, start))));
      } else {
        edges.push(keep(cad.makeLineEdge(at(minorRadius, end), at(minorRadius, start))));
      }
      face = keep(cad.makeFace(keep(cad.makeWire(edges))));
    }
    let faces: ShapeHandle[] = [face];
    if (majorRadius < minorRadius) {
      // A spindle's cut reaches over the axis: only the part outside it is turned, or it would turn through itself.
      // A hollow partial spindle can split into two separate faces on r >= 0; revolve all of them.
      const reach = 4 * (majorRadius + minorRadius) + 1;
      const corners = [
        { x: 0, y: -reach, z: 0 },
        { x: reach, y: -reach, z: 0 },
        { x: reach, y: reach, z: 0 },
        { x: 0, y: reach, z: 0 },
      ];
      const sides = corners.map((corner, index) => keep(cad.makeLineEdge(corner, corners[(index + 1) % corners.length])));
      const half = keep(cad.makeFace(keep(cad.makeWire(sides))));
      const clipped = keep(cad.common(face, half));
      faces = cad.getShapeType(clipped) === "face"
        ? [clipped]
        : cad.getSubShapes(clipped, "face").map(keep);
      if (faces.length === 0) throw new Error("The torus could not be built as one body");
    }
    const ringSweep = (ringAngle * Math.PI) / 180;
    const sweepAngle = ringAngle >= 360 ? 2 * Math.PI : ringSweep;
    const solids = faces.map((part) => keep(cad.revolve(part, Y_AXIS, sweepAngle)));
    const solid = solids.length === 1 ? solids[0] : keep(cad.makeCompound(solids));
    if (ringAngle >= 360) return cad.transform(solid, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
    // Turned about +y the piece runs from +x anticlockwise seen from above; turned on by 90 degrees less the
    // ring angle, it ends at twelve o'clock, so it runs from twelve o'clock clockwise.
    const turn = Math.PI / 2 - ringSweep;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    return cad.transform(solid, [cos, 0, sin, 0, 0, 1, 0, 0, -sin, 0, cos, 0]);
  } finally {
    for (const handle of made) cad.release(handle);
  }
}

/**
 * The radii of a torus grown (or shrunk) by `distance` along its faces: the tube takes the distance,
 * the ring stays. Null when a shrink leaves no tube. `scale` is the even scale its placement carries.
 */
export function offsetTorusRadii(majorRadius: number, minorRadius: number, distance: number, shrink: boolean, scale = 1) {
  const minor = minorRadius + (shrink ? -distance : distance) / scale;
  if (!(minor > 1e-6)) return null;
  return { majorRadius, minorRadius: minor };
}
