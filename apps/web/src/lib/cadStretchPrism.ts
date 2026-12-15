import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { orientedFaceNormal } from "@/lib/cadShell";
import { isKernelMemoryFault } from "@/lib/kernelFault";

/**
 * A body stretched along its height, built again instead of scaled (Discussion #2591).
 *
 * A group resized after it was made keeps its parts' B-Reps and stretches them by a transform. An uneven stretch goes
 * through the kernel's general transform, which turns every plane into a spline surface: the stretched body then has no
 * flat top face to leave open, and Hollow stopped with "no flat top face" after the minute it takes to prepare a word
 * of script letters. A part that is a plain prism (a sketch extruded up, such as a letter: a flat foot, a flat top of the same size and walls over the whole height) is stretched exactly by
 * extruding its flat foot to the new height, so its top stays a plane.
 *
 * Only for a stretch along the height alone (width and depth unchanged, no turn) of a body whose volume is its foot's
 * area times its height; anything else returns null and goes through the general transform as before.
 */
export function stretchedPrism(cad: OcctKernel, shape: ShapeHandle, transform: number[] | undefined): ShapeHandle | null {
  if (transform?.length !== 12 || !transform.every(Number.isFinite)) return null;
  const [m00, m01, m02, tx, m10, sy, m12, ty, m20, m21, m22, tz] = transform;
  const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9;
  if (!near(m00, 1) || !near(m22, 1) || ![m01, m02, m10, m12, m20, m21].every((value) => Math.abs(value) <= 1e-9)) return null;
  if (!(sy > 1e-6) || near(sy, 1)) return null;
  const faces = cad.getSubShapes(shape, "face");
  const feet: ShapeHandle[] = [];
  const owned: ShapeHandle[] = [];
  let result: ShapeHandle | null = null;
  try {
    const box = cad.getBoundingBox(shape, false);
    const height = box.ymax - box.ymin;
    if (!(height > 1e-9)) return null;
    const tolerance = Math.max(1e-6, height * 1e-6);
    let footArea = 0;
    for (const face of faces) {
      if (cad.surfaceType(face) !== "plane") continue;
      const center = cad.getSurfaceCenterOfMass(face);
      if (Math.abs(center.y - box.ymin) > tolerance) continue;
      if (orientedFaceNormal(cad, face, center).y > -0.999) continue;
      feet.push(face);
      footArea += cad.getSurfaceArea(face);
    }
    if (feet.length === 0) return null;
    // Every other face is the flat top of the same size or a wall that runs the whole height (a pocket, a rounding on the top,
    // a step, a lean or a second solid at another height all have a face that is neither): else not a plain prism.
    let topArea = 0;
    for (const face of faces) {
      if (feet.includes(face)) continue;
      const center = cad.getSurfaceCenterOfMass(face);
      const normal = orientedFaceNormal(cad, face, center);
      if (normal.y > 0.999) {
        if (cad.surfaceType(face) !== "plane" || Math.abs(center.y - box.ymax) > tolerance) return null;
        topArea += cad.getSurfaceArea(face);
      } else if (Math.abs(normal.y) <= 1e-3) {
        const reach = cad.getBoundingBox(face, false);
        if (Math.abs(reach.ymin - box.ymin) > tolerance || Math.abs(reach.ymax - box.ymax) > tolerance) return null;
        // A curved wall may be vertical at its middle and bowed or twisted elsewhere (a loft through three squares, a
        // twisted ellipse): a prism's is vertical all over, so its surface is sampled across its own parameter range.
        if (cad.surfaceType(face) !== "plane") {
          const { uMin, uMax, vMin, vMax } = cad.uvBounds(face);
          for (const fu of [0.05, 0.37, 0.63, 0.95]) {
            for (const fv of [0.05, 0.25, 0.5, 0.75, 0.95]) {
              const raw = cad.surfaceNormal(face, uMin + fu * (uMax - uMin), vMin + fv * (vMax - vMin));
              if (Math.abs(raw.y) / (Math.hypot(raw.x, raw.y, raw.z) || 1) > 1e-3) return null;
            }
          }
        }
      } else {
        return null;
      }
    }
    if (Math.abs(topArea - footArea) > 1e-4 * footArea) return null;
    // A prism has exactly its foot's area times its height as volume; a taper, a dome or a hollow does not.
    const volume = cad.getVolume(shape);
    if (!(volume > 0) || Math.abs(volume - footArea * height) > 1e-4 * volume) return null;
    const lift = sy * box.ymin + ty - box.ymin;
    const pieces = feet.map((foot) => {
      const moved = cad.translate(foot, tx, lift, tz);
      owned.push(moved);
      const extruded = cad.extrude(moved, 0, sy * height, 0);
      owned.push(extruded);
      return extruded;
    });
    result = pieces.length === 1 ? pieces[0] : cad.fuseAll(pieces);
    return result;
  } catch (error) {
    // Nothing exact to be had here: the general transform does what it did before.
    if (isKernelMemoryFault(error)) throw error;
    return null;
  } finally {
    for (const handle of [...faces, ...owned]) {
      if (handle === result) continue;
      try {
        cad.release(handle);
      } catch (error) {
        // One already gone is passed over; a broken kernel must reach the worker, which starts a fresh one.
        if (isKernelMemoryFault(error)) throw error;
      }
    }
  }
}
