import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { facetedSolid } from "@/lib/facetedSolid";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { hasPoleFace, meshVolume } from "@/lib/stepPoleFaces";

/**
 * A body can be sound in the kernel and come back from its STEP file as another one: the file keeps no tolerances, so a
 * face with an edge of a few thousandths of a millimetre (a mesh made exact, a cut that grazes an edge) is read with its
 * outline crossed, and a ball with its seam in a cut with the wrong part of its surface. Nothing in the kernel tells it
 * beforehand; the file is read once and its bodies are held against those that went in.
 */

/** Up to this many faces in all, every file is read back: some milliseconds for most, about half a second at the limit. */
const ALWAYS_FACES = 150;
/** Above that only bodies with a sign that they can break, and no more than this many faces of them: reading takes some milliseconds a face. */
const MOST_FACES = 3000;
/** How long reading back and repairing may take in all, in ms. What is left then goes in as it is. */
export const READ_BACK_BUDGET_MS = 15_000;
/** An edge shorter than this is such a sign, in mm: those of the bodies that broke were 0.000,000,4 to 0.007 mm long. */
const SHORT_EDGE = 0.02;
/** How far a volume may be off after reading back, as in lib/stepPoleFaces.ts: coarse meshes first, finer ones where they differ by more. */
const VOLUME_SHARE = 0.003;
/** And this thick a layer over its whole surface, in mm: what is left of a body can be a skin with next to no volume. */
const SKIN = 0.0005;
/** More triangles than this are not made into faces one by one: it takes about a millisecond each. */
const MOST_TRIANGLES = 20_000;
/**
 * The ways to flat faces, one after the other, as now and then one does not close: how finely the body is meshed, and how
 * close corners are one, in mm, which also takes the short edges out.
 */
export const FACET_WAYS = [{ fine: 1, weld: 0.005 }, { fine: 0.25, weld: 0.005 }, { fine: 1, weld: 0.05 }] as const;

const sizeOf = (kernel: OcctKernel, shape: ShapeHandle) => {
  const box = kernel.getBoundingBox(shape, { precise: false });
  return Math.hypot(box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin);
};

/** What a mesh of the body holds, or the kernel's own figure where it cannot be meshed: that alone is no sign of a broken body. */
function heldVolume(kernel: OcctKernel, solid: ShapeHandle, size: number, fine = false): number {
  try {
    return meshVolume(kernel, solid, size, fine);
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return kernel.getVolume(solid);
  }
}

function skinVolume(kernel: OcctKernel, solid: ShapeHandle): number {
  try {
    return SKIN * kernel.getSurfaceArea(solid);
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return 0;
  }
}

/** Whether a body has an edge so short, or a face from pole to pole, that it may come back from the file as another one. */
function canBreak(kernel: OcctKernel, body: ShapeHandle): boolean {
  return hasPoleFace(kernel, body) || kernel.getSubShapes(body, "edge").some((edge) => {
    if (kernel.curveType(edge) === "other") return false;
    return kernel.curveLength(edge) < SHORT_EDGE;
  });
}

/** Lets go of everything `work` makes in the kernel. */
function withNothingLeft<T>(kernel: OcctKernel, work: () => T): T {
  const mark = kernel.checkpoint();
  try {
    return work();
  } finally {
    try {
      kernel.releaseSince(mark);
    } catch (error) {
      // Never in the place of the error already on its way, but for a broken kernel.
      if (isKernelMemoryFault(error)) throw error;
    }
  }
}

/** Which of these bodies, by their place, are to be read back from the file. Loose shells and surfaces are not. */
export function bodiesToReadBack(kernel: OcctKernel, bodies: readonly ShapeHandle[], until = Infinity): number[] {
  return withNothingLeft(kernel, () => {
    const faces = bodies.map((body) => kernel.subShapeCount(body, "face"));
    const solid = bodies.flatMap((body, index) => (kernel.subShapeCount(body, "solid") > 0 ? [index] : []));
    if (faces.reduce((sum, count) => sum + count, 0) <= ALWAYS_FACES) return solid;
    let left = MOST_FACES;
    return solid.filter((index) => {
      if (faces[index] > left || performance.now() > until || !withNothingLeft(kernel, () => canBreak(kernel, bodies[index]))) return false;
      left -= faces[index];
      return true;
    });
  });
}

/** Whether a STEP file holds these bodies as they are in the kernel: as many solids, sound, each with its volume. With `evenUnsound`, sound or not. */
export function bodiesComeBack(kernel: OcctKernel, bodies: readonly ShapeHandle[], step: string, evenUnsound = false): boolean {
  return withNothingLeft(kernel, () => {
    try {
      const back = kernel.importStep(step);
      const solidsOf = (shape: ShapeHandle) => (kernel.isSolid(shape) ? [shape] : kernel.getSubShapes(shape, "solid"));
      const went = bodies.flatMap(solidsOf);
      const came = solidsOf(back);
      if (went.length !== came.length) return false;
      // A body the cuts left unsound goes out as before: it is no better in the kernel.
      if (!evenUnsound && !kernel.isValid(back) && bodies.every((body) => kernel.isValid(body))) return false;
      // On copies, as a mesh stays on the body.
      const [before, after] = [went, came].map((solids) => solids
        .map((solid) => ({ solid: kernel.copy(solid), size: sizeOf(kernel, solid) }))
        .map((each) => ({ ...each, volume: heldVolume(kernel, each.solid, each.size) }))
        .sort((a, b) => a.volume - b.volume));
      return before.every((one, index) => {
        // The surface only where it is needed: of a free wall written out after an offset the kernel takes 20 seconds for it.
        let skin: number | undefined;
        const off = (a: number, b: number) => !(Math.abs(a - b) <= VOLUME_SHARE * Math.abs(a)) && !(Math.abs(a - b) <= (skin ??= skinVolume(kernel, one.solid)));
        const other = after[index];
        if (!off(one.volume, other.volume)) return true;
        if (!off(heldVolume(kernel, one.solid, one.size, true), heldVolume(kernel, other.solid, one.size, true))) return true;
        // A face read back can be meshed wrongly and be right all the same.
        return !off(kernel.getVolume(one.solid), kernel.getVolume(other.solid));
      });
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      // That it cannot be read or measured proves no other body: it is no reason to leave it out.
      return evenUnsound;
    }
  });
}

/**
 * The body with flat faces only, from its own triangles, as BREP text, or null where they do not close: no longer round,
 * but the body it was. A file has room for it where its true faces do not come back from there.
 */
export function facettedBrep(kernel: OcctKernel, body: ShapeHandle, { fine, weld }: { fine: number; weld: number }): string | null {
  return withNothingLeft(kernel, () => {
    try {
      const solids = kernel.isSolid(body) ? [body] : kernel.getSubShapes(body, "solid");
      // Faces beside the solids, a loose surface in an imported part, would be gone.
      if (solids.reduce((sum, solid) => sum + kernel.subShapeCount(solid, "face"), 0) < kernel.subShapeCount(body, "face")) return null;
      const made = solids.map((solid) => {
        const size = sizeOf(kernel, solid);
        const { positions, indices } = kernel.tessellate(kernel.copy(solid), { linearDeflection: fine * Math.max(0.01, Math.min(0.05, size * 0.001)), angularDeflection: fine < 1 ? 0.1 : 0.2 });
        if (indices.length / 3 > MOST_TRIANGLES) throw new Error("too many triangles");
        let faceted = facetedSolid(kernel, ...welded(positions, indices, weld), true);
        // Now and then the sewing turns a body inside out and marks it so: the same in the kernel, but the file does not keep
        // the mark. Its faces sewn once more come out the right way round.
        if (kernel.getVolume(kernel.importStep(kernel.exportStep(faceted))) < 0) faceted = kernel.sewAndSolidify(kernel.getSubShapes(faceted, "face"), 1e-6);
        if (!kernel.isSolid(faceted) || !kernel.isValid(faceted)) throw new Error("not a sound solid");
        const volume = meshVolume(kernel, kernel.copy(solid), size, true);
        if (!(Math.abs(meshVolume(kernel, kernel.copy(faceted), size, true) - volume) <= 0.01 * Math.abs(volume))) throw new Error("another volume");
        return faceted;
      });
      return made.length ? kernel.toBREP(made.length === 1 ? made[0] : kernel.makeCompound(made)) : null;
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      return null;
    }
  });
}

/** The triangles with one number for corners that lie closer than `weld`, without those that come to nothing by it. */
function welded(positions: ArrayLike<number>, indices: ArrayLike<number>, weld: number): [number[], number[]] {
  const cells = new Map<string, number[]>();
  const spots: number[] = [];
  const numberOf = (x: number, y: number, z: number) => {
    const [i, j, k] = [x, y, z].map((value) => Math.floor(value / weld));
    for (let a = i - 1; a <= i + 1; a += 1) for (let b = j - 1; b <= j + 1; b += 1) for (let c = k - 1; c <= k + 1; c += 1) {
      for (const spot of cells.get(`${a},${b},${c}`) ?? []) {
        if (Math.hypot(spots[spot * 3] - x, spots[spot * 3 + 1] - y, spots[spot * 3 + 2] - z) < weld) return spot;
      }
    }
    const spot = spots.length / 3;
    spots.push(x, y, z);
    const key = `${i},${j},${k}`;
    const cell = cells.get(key);
    if (cell) cell.push(spot);
    else cells.set(key, [spot]);
    return spot;
  };
  const numbers = Array.from({ length: positions.length / 3 }, (_, corner) => numberOf(positions[corner * 3], positions[corner * 3 + 1], positions[corner * 3 + 2]));
  const corners: number[] = [];
  for (let index = 0; index + 2 < indices.length; index += 3) {
    const [a, b, c] = [numbers[indices[index]], numbers[indices[index + 1]], numbers[indices[index + 2]]];
    if (a !== b && b !== c && c !== a) corners.push(a, b, c);
  }
  return [spots, corners];
}
