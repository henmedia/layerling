import type { SketchPoint } from "@/types/layerling";

export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";
export type SelectionBounds = { minX: number; maxX: number; minZ: number; maxZ: number; width: number; depth: number; cx: number; cz: number };

/**
 * Selected sketch points stretched by a handle of their frame. With `proportional` - Shift on a
 * corner (#168), or the switch "Keep proportions" (#653) - both sides take the same stretch: a
 * corner from the opposite corner, a side from the opposite side, the other direction about the
 * middle. With `fromCenter` - Alt while dragging (#2526) - the frame grows or shrinks equally on
 * both sides about its centre, combinable with `proportional`. No side is made smaller than `least` (or than it is).
 */
export function resizeSketchPoints(
  points: SketchPoint[],
  bounds: SelectionBounds,
  handle: ResizeHandle,
  current: { x: number; z: number },
  proportional = false,
  fromCenter = false,
  least = 0.5,
) {
  const minimum = 0.5;
  const FLAT = 1e-9;
  // A frame of a real size under the least size (a 0.2 mm detail) is stretched against its own size: measured
  // against 0.5 mm it came out 0.5 / span too small (0.2 mm typed to 10 mm gave 4 mm). Below a micrometre the
  // points count as lying in one line, as before, so noise across a straight line is not blown up.
  const TINY = 1e-3;
  const spanX = bounds.width >= TINY ? bounds.width : minimum;
  const spanZ = bounds.depth >= TINY ? bounds.depth : minimum;
  const leastX = Math.min(least, spanX);
  const leastZ = Math.min(least, spanZ);
  const width = spanX;
  const depth = spanZ;
  // A direction under TINY is measured against the least size and can only grow (its stretch is at least 1), so with
  // the proportions kept it would stop the frame from shrinking: such a frame is stretched by the direction it has a size in.
  const thinX = bounds.width < TINY;
  const thinZ = bounds.depth < TINY;
  const cornerScale = (scaleX: number, scaleZ: number) =>
    thinX !== thinZ ? (thinX ? scaleZ : scaleX) : bounds.width <= FLAT ? scaleZ : bounds.depth <= FLAT ? scaleX : Math.max(scaleX, scaleZ);

  if (fromCenter) {
    const halfX = handle.includes("w")
      ? Math.max(bounds.cx - current.x, leastX / 2)
      : handle.includes("e")
      ? Math.max(current.x - bounds.cx, leastX / 2)
      : width / 2;
    const halfZ = handle.includes("n")
      ? Math.max(bounds.cz - current.z, leastZ / 2)
      : handle.includes("s")
      ? Math.max(current.z - bounds.cz, leastZ / 2)
      : depth / 2;
    let scaleX = handle.includes("w") || handle.includes("e") ? (2 * halfX) / width : 1;
    let scaleZ = handle.includes("n") || handle.includes("s") ? (2 * halfZ) / depth : 1;
    if (proportional && handle.length === 2) {
      const scale = cornerScale(scaleX, scaleZ);
      scaleX = scale;
      scaleZ = scale;
    } else if (proportional) {
      if (handle === "e" || handle === "w") scaleZ = scaleX;
      else scaleX = scaleZ;
    }
    const map = (value: { x: number; z: number }) => ({
      x: bounds.cx + (value.x - bounds.cx) * scaleX,
      z: bounds.cz + (value.z - bounds.cz) * scaleZ,
    });
    return points.map((point) => ({
      ...point,
      ...map(point),
      handleIn: point.handleIn ? map(point.handleIn) : undefined,
      handleOut: point.handleOut ? map(point.handleOut) : undefined,
    }));
  }

  let minX = bounds.minX;
  let maxX = bounds.maxX;
  let minZ = bounds.minZ;
  let maxZ = bounds.maxZ;
  if (handle.includes("w")) minX = Math.min(current.x, bounds.maxX - leastX);
  if (handle.includes("e")) maxX = Math.max(current.x, bounds.minX + leastX);
  if (handle.includes("n")) minZ = Math.min(current.z, bounds.maxZ - leastZ);
  if (handle.includes("s")) maxZ = Math.max(current.z, bounds.minZ + leastZ);
  // A direction the handle does not pull keeps its size. Points in one line have no width (or no depth): measured
  // against the least size, the untouched direction came out as 0 and laid every handle onto the line.
  let scaleX = handle.includes("w") || handle.includes("e") ? (maxX - minX) / width : 1;
  let scaleZ = handle.includes("n") || handle.includes("s") ? (maxZ - minZ) / depth : 1;
  if (proportional && handle.length === 2) {
    // Points in one line are stretched by the direction they have a size in.
    const scale = cornerScale(scaleX, scaleZ);
    scaleX = scale;
    scaleZ = scale;
    // From the opposite corner, by the size the frame has: the least size is only what the stretch is measured against.
    if (handle.includes("w")) minX = bounds.maxX - bounds.width * scale;
    else maxX = bounds.minX + bounds.width * scale;
    if (handle.includes("n")) minZ = bounds.maxZ - bounds.depth * scale;
    else maxZ = bounds.minZ + bounds.depth * scale;
  } else if (proportional) {
    // A side handle: the other direction follows, about the middle of the frame.
    if (handle === "e" || handle === "w") {
      scaleZ = scaleX;
      minZ = bounds.cz - (bounds.depth * scaleZ) / 2;
    } else {
      scaleX = scaleZ;
      minX = bounds.cx - (bounds.width * scaleX) / 2;
    }
  }
  // A frame narrower than the least size is stretched from its far side, not from where the least size would begin:
  // the far side moved as soon as the left or the upper handle was touched.
  if (!(proportional && handle.length === 2)) {
    if (handle.includes("w") && bounds.width < minimum) minX = bounds.maxX - bounds.width * scaleX;
    if (handle.includes("n") && bounds.depth < minimum) minZ = bounds.maxZ - bounds.depth * scaleZ;
  }
  const map = (value: { x: number; z: number }) => ({
    x: minX + (value.x - bounds.minX) * scaleX,
    z: minZ + (value.z - bounds.minZ) * scaleZ,
  });
  return points.map((point) => ({
    ...point,
    ...map(point),
    handleIn: point.handleIn ? map(point.handleIn) : undefined,
    handleOut: point.handleOut ? map(point.handleOut) : undefined,
  }));
}

/** A typed size holds down to this, in mm: the floor of half a millimetre is for the hand that drags a handle too far. */
const LEAST_TYPED_SIZE = 1e-3;

/** A width or height typed into the frame: along that axis only, or both alike while the proportions are kept. */
export function resizeSketchPointsToSize(points: SketchPoint[], bounds: SelectionBounds, axis: "x" | "z", size: number, proportional = false) {
  if (proportional) {
    const span = axis === "x" ? bounds.width : bounds.depth;
    const scale = size / (span >= 1e-3 ? span : 0.5);
    return resizeSketchPoints(points, bounds, "se", { x: bounds.minX + bounds.width * scale, z: bounds.minZ + bounds.depth * scale }, true, false, LEAST_TYPED_SIZE);
  }
  const target = axis === "x" ? { x: bounds.minX + size, z: bounds.maxZ } : { x: bounds.maxX, z: bounds.minZ + size };
  return resizeSketchPoints(points, bounds, axis === "x" ? "e" : "s", target, false, false, LEAST_TYPED_SIZE);
}
