import type { OcctKernel, ShapeHandle } from "occt-wasm";

/**
 * The box frame (boxFrame.ts) as the kernel's exact body: the box, standing on y = 0 round the y axis, less three
 * blocks through it - the opening's x by y from above, x by z from the front, y by z from the side.
 * `opening` is { x: across (width), y: along (depth), z: up (height) }; a block with an opening of 0 in it is left out.
 */
export function boxFrameSolid(cad: OcctKernel, width: number, depth: number, height: number, opening: { x: number; y: number; z: number }): ShapeHandle {
  if (![width, depth, height].every((value) => Number.isFinite(value) && value > 0)
    || ![opening.x, opening.y, opening.z].every((value) => Number.isFinite(value) && value >= 0)) {
    throw new Error("The selected primitive has invalid dimensions");
  }
  const made: ShapeHandle[] = [];
  const block = (sx: number, sy: number, sz: number) => {
    const handle = cad.makeBoxFromCorners({ x: -sx / 2, y: height / 2 - sy / 2, z: -sz / 2 }, { x: sx / 2, y: height / 2 + sy / 2, z: sz / 2 });
    made.push(handle);
    return handle;
  };
  try {
    // Each cut reaches a little past the box, so no face of it lies on the box's own.
    const reach = 2 * Math.max(width, depth, height) + 2;
    let body = block(width, height, depth);
    const cuts: Array<[number, number, number]> = [[opening.x, reach, opening.y], [opening.x, opening.z, reach], [reach, opening.z, opening.y]];
    for (const [sx, sy, sz] of cuts) {
      if (!(sx > 0 && sy > 0 && sz > 0)) continue;
      body = cad.cut(body, block(sx, sy, sz));
      made.push(body);
    }
    made.pop();
    if (!cad.isSolid(body)) {
      const solids = cad.getSubShapes(body, "solid");
      cad.release(body);
      if (solids.length !== 1) {
        for (const solid of solids) cad.release(solid);
        throw new Error("The box frame could not be built as one body");
      }
      return solids[0];
    }
    return body;
  } finally {
    for (const handle of made) cad.release(handle);
  }
}
