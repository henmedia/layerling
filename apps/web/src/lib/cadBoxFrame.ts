import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { isKernelMemoryFault } from "@/lib/kernelFault";

/**
 * The box frame (boxFrame.ts) as the kernel's exact body: the box, standing on y = 0 round the y axis, less three
 * blocks through it - the opening's x by y from above, x by z from the front, y by z from the side.
 * `opening` is { x: across (width), y: along (depth), z: up (height) }; a block with an opening of 0 in it is left out.
 * With `radii` (a Rounded box's corners: back left, back right, front right, front left) the box is its rounded
 * outline pushed up, with true arcs; with `ends` ([top, bottom]) its top and bottom edges are rounded too, as the
 * Rounded box's (cadProfileSolid.ts), before the openings are cut.
 */
export function boxFrameSolid(cad: OcctKernel, width: number, depth: number, height: number, opening: { x: number; y: number; z: number; radii?: readonly number[]; innerRadii?: readonly number[]; sideRadii?: readonly number[]; ends?: readonly number[] }): ShapeHandle {
  if (![width, depth, height].every((value) => Number.isFinite(value) && value > 0)
    || ![opening.x, opening.y, opening.z].every((value) => Number.isFinite(value) && value >= 0)) {
    throw new Error("The selected primitive has invalid dimensions");
  }
  const made: ShapeHandle[] = [];
  let result: ShapeHandle | null = null;
  const block = (sx: number, sy: number, sz: number) => {
    const handle = cad.makeBoxFromCorners({ x: -sx / 2, y: height / 2 - sy / 2, z: -sz / 2 }, { x: sx / 2, y: height / 2 + sy / 2, z: sz / 2 });
    made.push(handle);
    return handle;
  };
  try {
    // Each cut reaches a little past the box, so no face of it lies on the box's own.
    const reach = 2 * Math.max(width, depth, height) + 2;
    let body = opening.radii?.some((radius) => radius > 1e-6)
      ? roundedOutline(cad, made, width, depth, height, opening.radii)
      : block(width, height, depth);
    const [top, bottom] = [opening.ends?.[0] ?? 0, opening.ends?.[1] ?? 0];
    if (top > 1e-4 || bottom > 1e-4) {
      body = roundedEnds(cad, made, body, height, top, bottom, Math.min(width, depth) / 2);
      made.push(body);
    }
    // The cut from above, its upright corners rounded where innerRadii asks for it.
    const fromAbove = (sx: number, sy: number, sz: number) => (opening.innerRadii?.some((radius) => radius > 1e-6)
      ? roundedOutline(cad, made, sx, sz, sy, opening.innerRadii, height / 2 - sy / 2)
      : block(sx, sy, sz));
    // From the front (x by z, along the depth) and from the side (z by y, along the width), each with its corners
    // rounded by sideRadii: a rounded outline pushed through, turned to lie along its way and lifted to the middle.
    const [front, side] = [opening.sideRadii?.[0] ?? 0, opening.sideRadii?.[1] ?? 0];
    const turned = (shape: ShapeHandle, matrix: number[]) => {
      const handle = cad.transform(shape, matrix);
      made.push(handle);
      return handle;
    };
    const fromFront = (sx: number, sy: number, sz: number) => (front > 1e-6
      // Its outline x by z in the plane, pushed up, then turned so up runs along the depth: (x, y, z) -> (x, -z, y).
      ? turned(roundedOutline(cad, made, sx, sy, sz, [front, front, front, front], -sz / 2), [1, 0, 0, 0, 0, 0, -1, height / 2, 0, 1, 0, 0])
      : block(sx, sy, sz));
    const fromSide = (sx: number, sy: number, sz: number) => (side > 1e-6
      // Its outline z (up) by y in the plane, pushed up, then turned so up runs along the width: (x, y, z) -> (-y, x, z).
      ? turned(roundedOutline(cad, made, sy, sz, sx, [side, side, side, side], -sx / 2), [0, -1, 0, 0, 1, 0, 0, height / 2, 0, 0, 1, 0])
      : block(sx, sy, sz));
    const cuts: Array<[number, number, number, (sx: number, sy: number, sz: number) => ShapeHandle]> = [[opening.x, reach, opening.y, fromAbove], [opening.x, opening.z, reach, fromFront], [reach, opening.z, opening.y, fromSide]];
    for (const [sx, sy, sz, tool] of cuts) {
      if (!(sx > 0 && sy > 0 && sz > 0)) continue;
      body = cad.cut(body, tool(sx, sy, sz));
      made.push(body);
    }
    if (!cad.isSolid(body)) {
      const solids = cad.getSubShapes(body, "solid");
      if (solids.length !== 1) {
        for (const solid of solids) cad.release(solid);
        throw new Error("The box frame could not be built as one body");
      }
      result = solids[0];
      return result;
    }
    result = body;
    return result;
  } finally {
    for (const handle of made) if (handle !== result) cad.release(handle);
  }
}

/** An outline seen from above, `width` by `depth` round the middle, its upright corners rounded, pushed up `height` from `bottom`. */
function roundedOutline(cad: OcctKernel, made: ShapeHandle[], width: number, depth: number, height: number, radii: readonly number[], bottom = 0): ShapeHandle {
  const largest = Math.min(width, depth) / 2;
  // Back left, back right, front right, front left: the corner, and the angle where its arc starts (clockwise from above).
  const corners = [{ sx: -1, sz: -1, start: Math.PI }, { sx: 1, sz: -1, start: 1.5 * Math.PI }, { sx: 1, sz: 1, start: 0 }, { sx: -1, sz: 1, start: 0.5 * Math.PI }];
  const point = (x: number, z: number) => ({ x, y: bottom, z });
  const runs: Array<{ start: { x: number; y: number; z: number }; end: { x: number; y: number; z: number }; mid?: { x: number; y: number; z: number } }> = [];
  corners.forEach((corner, index) => {
    const radius = Math.max(0, Math.min(largest, radii[index] ?? 0));
    const px = corner.sx * width / 2;
    const pz = corner.sz * depth / 2;
    if (radius <= 1e-6) {
      runs.push({ start: point(px, pz), end: point(px, pz) });
      return;
    }
    const cx = px - corner.sx * radius;
    const cz = pz - corner.sz * radius;
    const at = (angle: number) => point(cx + radius * Math.cos(angle), cz + radius * Math.sin(angle));
    runs.push({ start: at(corner.start), mid: at(corner.start + Math.PI / 4), end: at(corner.start + Math.PI / 2) });
  });
  const edges: ShapeHandle[] = [];
  runs.forEach((run, index) => {
    if (run.mid) edges.push(cad.makeArcEdge(run.start, run.mid, run.end));
    const next = runs[(index + 1) % runs.length].start;
    if (Math.hypot(next.x - run.end.x, next.z - run.end.z) > 1e-9) edges.push(cad.makeLineEdge(run.end, next));
  });
  made.push(...edges);
  const wire = cad.makeWire(edges);
  made.push(wire);
  const face = cad.makeFace(wire);
  made.push(face);
  const body = cad.extrude(face, 0, height, 0);
  made.push(body);
  return body;
}

/**
 * `body` with every edge round its top (y = height) and its bottom (y = 0) rounded, as the Rounded box's ends: one
 * fillet for one radius, two for two. Where the two meet with no side wall left the kernel refuses, and the radii are
 * trimmed together to 0.02 mm short of the height, as cadProfileSolid.ts does.
 */
function roundedEnds(cad: OcctKernel, made: ShapeHandle[], body: ShapeHandle, height: number, top: number, bottom: number, halfNarrow: number): ShapeHandle {
  const endEdges = (shape: ShapeHandle, atTop: boolean) => {
    const all = cad.getSubShapes(shape, "edge");
    made.push(...all);
    return all.filter((edge) => {
      const box = cad.getBoundingBox(edge);
      return Math.abs(box.ymax - box.ymin) < 1e-6 && Math.abs(box.ymin - (atTop ? height : 0)) < 1e-6;
    });
  };
  const valid = (shape: ShapeHandle) => {
    if (!cad.isSolid(shape) || !cad.isValid(shape) || !(cad.getVolume(shape) > 0)) {
      made.push(shape);
      throw new Error("The rounded ends of the box frame are not valid");
    }
    return shape;
  };
  const roundBoth = (topRadius: number, bottomRadius: number) => {
    if (Math.abs(topRadius - bottomRadius) < 1e-9) return valid(cad.fillet(body, [...endEdges(body, true), ...endEdges(body, false)], topRadius));
    let rounded = body;
    if (topRadius > 1e-4) {
      rounded = valid(cad.fillet(rounded, endEdges(rounded, true), topRadius));
      made.push(rounded);
    }
    if (bottomRadius > 1e-4) rounded = valid(cad.fillet(rounded, endEdges(rounded, false), bottomRadius));
    if (rounded !== body && made[made.length - 1] === rounded) made.pop();
    return rounded;
  };
  try {
    return roundBoth(top, bottom);
  } catch (error) {
    // A kernel whose memory broke is not asked again: the error goes to the worker, which starts a fresh one.
    if (isKernelMemoryFault(error)) throw error;
    // An end rounded to exactly half the narrower side leaves no flat cap where it meets the opposite side's round,
    // and the kernel refuses; 0.01 mm less is the first radius it takes (Antigravity, PR #2443).
    const cap = halfNarrow - 0.01;
    let [topRadius, bottomRadius] = [top, bottom];
    let trimmed = false;
    if (cap > 0.02 && (topRadius > cap || bottomRadius > cap)) {
      topRadius = Math.min(topRadius, cap);
      bottomRadius = Math.min(bottomRadius, cap);
      trimmed = true;
    }
    const sum = topRadius + bottomRadius;
    const limit = height - 0.02;
    if (sum > limit && limit > 0.02) {
      topRadius = (topRadius * limit) / sum;
      bottomRadius = (bottomRadius * limit) / sum;
      trimmed = true;
    }
    if (trimmed) return roundBoth(topRadius, bottomRadius);
    throw error;
  }
}
