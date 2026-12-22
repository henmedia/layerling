/**
 * Faces painted in a slicer, as a 3MF keeps them: Bambu Studio and OrcaSlicer in a triangle's `paint_color`,
 * PrusaSlicer in its `slic3rpe:mmu_segmentation`. Both write what their paint tool (TriangleSelector) made of the
 * triangle, as a short text of hexadecimal digits:
 *
 * - The digits are read from the last one to the first, each one a group of four bits (a nibble).
 * - A nibble's two low bits are how many of the triangle's sides are split at their middle (0 to 3). A triangle split
 *   on one side becomes 2 smaller ones, on two sides 3, on all three 4; the two high bits then name the "special side"
 *   the split starts from, and the smaller triangles follow, the last one first, each the same way, as deep as the
 *   painting went.
 * - A triangle that is not split carries its filament in the two high bits: 0 is the filament of its part (not
 *   painted), 1 and 2 the first two filaments. 3 there means the number follows in the next nibble, plus 3; Bambu
 *   Studio, for more than 18 filaments, writes a nibble of 15 for each further 15.
 *
 * The middles a split makes are the exact middles of the sides, as the slicer makes them (perform_split), so the
 * smaller triangles of two neighbours meet where they share a side. A text the slicer could not read either (a split
 * of the wrong kind, too few digits) ends there: what was not read yet stays unpainted, as in the slicer.
 */

/**
 * A body's mesh has at most this many faces for a stroke of faces (paint.ts): twice the most a 3MF is read with
 * (threemfImport.ts), as closing a body where the slicer split its triangles adds faces.
 */
export const PAINT_MAX_FACE_COUNT = 20_000_000;
/** A body carries this many strokes at most (paint.ts); imported slicer paint is capped here so saved .lyl files reopen. */
export const PAINT_MAX_STROKES = 500;

/** The runs of faces one after another that a list of faces in order makes, for a stroke of faces (paint.ts). */
export function paintFaceRuns(faces: Iterable<number>): number[] {
  const runs: number[] = [];
  for (const face of faces) {
    if (runs.length && runs[runs.length - 2] + runs[runs.length - 1] === face) runs[runs.length - 1] += 1;
    else runs.push(face, 1);
  }
  return runs;
}

/** Maximum hexadecimal characters in one triangle's paint text (room for about a million sub-triangles on one face). */
export const SLICER_PAINT_MAX_TEXT_LENGTH = 2_097_152;
/** Maximum split depth of one painted triangle (slicers stop near 20 levels; 2^-64 is far below Float32 precision). */
export const SLICER_PAINT_MAX_DEPTH = 64;
/** Maximum sub-triangles one painted triangle may expand into by default. */
export const SLICER_PAINT_MAX_PIECES = 1_000_000;

/** Resource bounds for reading one triangle's paint string. */
export type SlicerPaintLimits = {
  maxLength?: number;
  maxDepth?: number;
  maxPieces?: number;
};

/** One triangle as the paint split it: its corners (9 numbers, in the order of the triangle's own) and its filament (0: none). */
export type SlicerPaintPiece = { corners: number[]; filament: number };

/** The triangles a paint text makes of one triangle, or null for a text that holds no paint (empty, or not hexadecimal). */
export type SlicerPaintResult = {
  pieces: SlicerPaintPiece[];
  split: boolean;
  /** Set when the text exceeded length, split depth, or piece-count limits and was aborted early. */
  exceeded?: true;
};

/** Whether a split names a side a triangle has, as the slicers check it (is_valid_triangle_division). */
function validDivision(sides: number, special: number) {
  if (special < 0 || special > 2) return false;
  if (sides === 3) return special === 0;
  return sides === 1 || sides === 2;
}

function middle(a: readonly number[], b: readonly number[]) {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
}

/**
 * The smaller triangles of a triangle `corners` split on `sides` sides from `special`, in the slicer's order of
 * children (perform_split): its corners are taken from the special side on, and each middle is that of the side named.
 */
function splitTriangle(corners: readonly (readonly number[])[], sides: number, special: number): number[][][] {
  const v0 = corners[special];
  const v1 = corners[(special + 1) % 3];
  const v2 = corners[(special + 2) % 3];
  if (sides === 1) {
    const m = middle(v2, v1);
    return [[v0, v1, m], [m, v2, v0]].map((piece) => piece.map((corner) => [...corner]));
  }
  if (sides === 2) {
    const m01 = middle(v1, v0);
    const m02 = middle(v0, v2);
    return [[v0, m01, m02], [m01, v1, m02], [v1, v2, m02]].map((piece) => piece.map((corner) => [...corner]));
  }
  const m01 = middle(v1, v0);
  const m12 = middle(v2, v1);
  const m20 = middle(v0, v2);
  return [[v0, m01, m20], [m01, v1, m12], [m12, v2, m20], [m01, m12, m20]].map((piece) => piece.map((corner) => [...corner]));
}

/** A text of hexadecimal digits only, as the slicers take it (set_triangle_from_string); lower case is taken too. */
const PAINT_TEXT = /^[0-9a-f]+$/i;

/**
 * The triangles one painted triangle is made of, each with its filament. `corners` are its three corners, 9 numbers in
 * the order the file gives them (v1, v2, v3). The pieces keep that turn. Null when `text` holds no paint.
 */
export function slicerPaintPieces(text: string | null | undefined, corners: ArrayLike<number>, limits?: SlicerPaintLimits): SlicerPaintResult | null {
  if (!text) return null;
  const maxLength = limits?.maxLength ?? SLICER_PAINT_MAX_TEXT_LENGTH;
  const maxDepth = limits?.maxDepth ?? SLICER_PAINT_MAX_DEPTH;
  const maxPieces = limits?.maxPieces ?? SLICER_PAINT_MAX_PIECES;
  if (text.length > maxLength) return { pieces: [], split: false, exceeded: true };
  if (!PAINT_TEXT.test(text)) return null;
  if (maxPieces < 1) return { pieces: [], split: false, exceeded: true };
  let next = text.length - 1;
  /** The next nibble, or -1 past the first digit (the text ended too soon). */
  const nibble = () => (next < 0 ? -1 : parseInt(text[next--], 16));
  const pieces: SlicerPaintPiece[] = [];
  const root = [[corners[0], corners[1], corners[2]], [corners[3], corners[4], corners[5]], [corners[6], corners[7], corners[8]]];
  // Depth-first, without a call per level: a long text can split many times over.
  const pending: number[][][] = [root];
  const depths: number[] = [0];
  let split = false;
  let broken = false;
  while (pending.length) {
    const triangle = pending.pop()!;
    const depth = depths.pop()!;
    const code = broken ? -1 : nibble();
    if (code < 0) {
      broken = true;
      pieces.push({ corners: triangle.flat(), filament: 0 });
      continue;
    }
    const sides = code & 0b11;
    if (sides === 0) {
      let filament = code >> 2;
      if (filament === 3) {
        let more = nibble();
        let fifteens = 0;
        while (more === 15) {
          fifteens += 1;
          more = nibble();
        }
        if (more < 0) {
          broken = true;
          filament = 0;
        } else {
          filament = more + 15 * fifteens + 3;
        }
      }
      pieces.push({ corners: triangle.flat(), filament });
      continue;
    }
    const special = code >> 2;
    if (!validDivision(sides, special)) {
      // The slicer drops the rest of the triangle here: what is left stays as it is, unpainted.
      broken = true;
      pieces.push({ corners: triangle.flat(), filament: 0 });
      continue;
    }
    if (depth >= maxDepth || pieces.length + pending.length + sides + 1 > maxPieces) {
      return { pieces: [], split: false, exceeded: true };
    }
    split = true;
    // The children are written the last one first: pushed in their order, the last comes off first.
    const children = splitTriangle(triangle, sides, special);
    for (let index = 0; index < children.length; index += 1) {
      pending.push(children[index]);
      depths.push(depth + 1);
    }
  }
  return { pieces, split };
}
