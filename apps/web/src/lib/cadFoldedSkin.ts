import type { Mesh, OcctKernel, ShapeHandle } from "occt-wasm";
import { isKernelMemoryFault } from "@/lib/kernelFault";

/*
 * A chamfer or fillet can come back as a "valid" closed body whose skin runs through itself: two chamfers of a cross meet
 * beyond its inner corner and lie over each other (32 mm2), or the chamfer of a tapered body turns its small face inside
 * out. The look at the flat faces (lib/cadInvertedFaces.ts) and the one for open meshes (lib/cadCrossedFaces.ts) miss it.
 *
 * How often the skin winds round a place tells it for sure: once inside a sound body, not at all outside, and nothing else
 * anywhere. Where skin lies over skin it is twice, in a part turned inside out minus once. Bodies that touch, walls of no
 * thickness and gaps in the mesh give neither. It is counted along a line through points of the faces the treatment made:
 * what crosses the line on the way out. A coarse mesh is asked first; only what a fine one shows as well counts, since
 * two curved faces closer than the coarse mesh is exact run through each other in it and not in the body. A body whose skin
 * was folded before the treatment is measured against itself.
 */

type FoldMesh = { positions: ArrayLike<number>; indices: ArrayLike<number> };
type FaceRange = { face: number; start: number; count: number };
type Sample = { at: [number, number, number]; normal: [number, number, number]; area: number; face: number };

/** As the check for crossed faces (lib/cadCrossedFaces.ts) meshes first: the two share that mesh. */
const COARSE = { linearDeflection: 0.1, angularDeflection: 0.5 };
const FINE = { linearDeflection: 0.005, angularDeflection: 0.15 };
const COARSE_DEPTH_MM = 0.005;
/** How deep a fold has to be: three times what the fine mesh may be off. */
const FINE_DEPTH_MM = 0.015;
const COARSE_SAMPLES = 400;
const FINE_SAMPLES = 1000;
/** A fold smaller than this shows in no picture and in no print. */
const MIN_FOLDED_MM2 = 0.05;
/** Above this many faces, or poles of free surfaces (the head has 1,204 and meshed for 2.5 s, a spring 720 and 0.6 s), the check would take longer than the treatment. */
const MAX_FACES = 400;
const MAX_POLES = 600;
const MAX_COARSE_TRIANGLES = 60_000;
const MAX_FINE_TRIANGLES = 200_000;
const STRIPS = 64;

const PLAIN_SURFACES = new Set(["plane", "cylinder", "cone", "sphere", "torus"]);

/** Three directions at right angles, none of them along anything a body is likely to have: every face stands across one of them. */
const DIRECTIONS = (() => {
  const unit = ([x, y, z]: number[]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const one = unit([0.2937, 0.5127, 0.8068]);
  const two = unit(cross(one, [0.7411, -0.3319, 0.1573]));
  return [one, two, cross(one, two)];
})();

/** The mesh seen along one direction: per triangle its corners across the direction, along it, and the box round it. */
class Lines {
  private readonly across: Float64Array;
  private readonly box: Float64Array;
  /** The triangles by the strip across the first direction they reach into: a line meets only those of its own. */
  private readonly strips: number[][];
  private readonly from: number;
  private readonly perMm: number;
  constructor(mesh: FoldMesh, private readonly axis: number) {
    const u = DIRECTIONS[(axis + 1) % 3];
    const v = DIRECTIONS[(axis + 2) % 3];
    const w = DIRECTIONS[axis];
    const { positions: p, indices } = mesh;
    const count = Math.floor(indices.length / 3);
    this.across = new Float64Array(count * 9);
    this.box = new Float64Array(count * 4);
    for (let triangle = 0; triangle < count; triangle += 1) {
      for (let corner = 0; corner < 3; corner += 1) {
        const at = indices[triangle * 3 + corner] * 3;
        const into = triangle * 9 + corner * 3;
        this.across[into] = p[at] * u[0] + p[at + 1] * u[1] + p[at + 2] * u[2];
        this.across[into + 1] = p[at] * v[0] + p[at + 1] * v[1] + p[at + 2] * v[2];
        this.across[into + 2] = p[at] * w[0] + p[at + 1] * w[1] + p[at + 2] * w[2];
      }
      const a = this.across;
      const t = triangle * 9;
      this.box[triangle * 4] = Math.min(a[t], a[t + 3], a[t + 6]);
      this.box[triangle * 4 + 1] = Math.max(a[t], a[t + 3], a[t + 6]);
      this.box[triangle * 4 + 2] = Math.min(a[t + 1], a[t + 4], a[t + 7]);
      this.box[triangle * 4 + 3] = Math.max(a[t + 1], a[t + 4], a[t + 7]);
    }
    let from = Infinity;
    let to = -Infinity;
    for (let b = 0; b < this.box.length; b += 4) {
      from = Math.min(from, this.box[b]);
      to = Math.max(to, this.box[b + 1]);
    }
    this.from = from;
    this.perMm = to > from ? STRIPS / (to - from) : 0;
    this.strips = Array.from({ length: STRIPS }, () => []);
    for (let triangle = 0; triangle < count; triangle += 1) {
      const last = this.stripOf(this.box[triangle * 4 + 1]);
      for (let strip = this.stripOf(this.box[triangle * 4]); strip <= last; strip += 1) this.strips[strip].push(triangle);
    }
  }

  private stripOf(x: number) {
    return Math.min(STRIPS - 1, Math.max(0, Math.floor((x - this.from) * this.perMm)));
  }

  /** How often the skin winds round the places `step` before and behind `point` on the line through it; null where the line meets a gap. */
  around(point: readonly number[], step: number): [number, number] | null {
    const [du, dv, dw] = [DIRECTIONS[(this.axis + 1) % 3], DIRECTIONS[(this.axis + 2) % 3], DIRECTIONS[this.axis]];
    const x = point[0] * du[0] + point[1] * du[1] + point[2] * du[2];
    const y = point[0] * dv[0] + point[1] * dv[1] + point[2] * dv[2];
    const z = point[0] * dw[0] + point[1] * dw[1] + point[2] * dw[2];
    const { across: a, box } = this;
    let whole = 0;
    let before = 0;
    let behind = 0;
    for (const triangle of this.strips[this.stripOf(x)]) {
      const b = triangle * 4;
      const t = triangle * 9;
      if (x < box[b] || x > box[b + 1] || y < box[b + 2] || y > box[b + 3]) continue;
      const one = side(a[t + 3], a[t + 4], a[t + 6], a[t + 7], x, y);
      const two = side(a[t + 6], a[t + 7], a[t], a[t + 1], x, y);
      const three = side(a[t], a[t + 1], a[t + 3], a[t + 4], x, y);
      const sum = one + two + three;
      if (sum === 0 || !((one >= 0 && two >= 0 && three >= 0) || (one <= 0 && two <= 0 && three <= 0))) continue;
      const height = (one * a[t + 2] + two * a[t + 5] + three * a[t + 8]) / sum;
      const way = sum > 0 ? 1 : -1;
      whole += way;
      if (height > z - step) before += way;
      if (height > z + step) behind += way;
    }
    return whole === 0 ? [before, behind] : null;
  }
}

/** On which side of the line from a to b the point lies; the same number, but for its sign, asked from b to a. */
function side(ax: number, ay: number, bx: number, by: number, x: number, y: number) {
  return ax < bx || (ax === bx && ay < by) ? (bx - ax) * (y - ay) - (by - ay) * (x - ax) : -((ax - bx) * (y - by) - (ay - by) * (x - bx));
}

/** Points spread over the named faces of a mesh, each standing for its share of the area; a few at least on every face. */
function samplesOn(mesh: FoldMesh, faces: FaceRange[], wanted: number): Sample[] {
  const { positions: p, indices } = mesh;
  const triangleOf = (triangle: number) => {
    const [a, b, c] = [0, 1, 2].map((corner) => indices[triangle * 3 + corner] * 3);
    const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    return { a, u, v, normal, twice: Math.hypot(normal[0], normal[1], normal[2]) };
  };
  const areas = faces.map(({ start, count }) => {
    let area = 0;
    for (let triangle = start; triangle < start + count; triangle += 1) area += triangleOf(triangle).twice / 2;
    return area;
  });
  const whole = areas.reduce((sum, area) => sum + area, 0);
  const least = Math.max(3, Math.floor(wanted / 2 / Math.max(1, faces.length)));
  const samples: Sample[] = [];
  let turn = 0;
  faces.forEach(({ face, start, count }, index) => {
    if (!(areas[index] > 1e-9)) return;
    const step = areas[index] / (least + Math.ceil((wanted / 2) * (areas[index] / whole)));
    let next = step / 2;
    let passed = 0;
    for (let triangle = start; triangle < start + count; triangle += 1) {
      const { a, u, v, normal, twice } = triangleOf(triangle);
      passed += twice / 2;
      while (next < passed) {
        next += step;
        turn += 1;
        // Evenly strewn over the triangle, never on its rim.
        let s = (turn * 0.7548776662466927) % 1;
        let t = (turn * 0.5698402909980532) % 1;
        if (s + t > 1) [s, t] = [1 - s, 1 - t];
        s = 0.01 + s * 0.97;
        t = 0.01 + t * 0.97;
        samples.push({
          at: [p[a] + u[0] * s + v[0] * t, p[a + 1] + u[1] * s + v[1] * t, p[a + 2] + u[2] * s + v[2] * t],
          normal: [normal[0] / twice, normal[1] / twice, normal[2] / twice],
          area: step,
          face,
        });
      }
    }
  });
  return samples;
}

class Winding {
  private readonly lines: (Lines | undefined)[] = [];
  constructor(private readonly mesh: FoldMesh) {}

  /** How often the skin winds round the places `depth` inside and outside the skin at `sample`. */
  at({ at, normal }: Sample, depth: number): [number, number] | null {
    const facing = DIRECTIONS.map((way) => way[0] * normal[0] + way[1] * normal[1] + way[2] * normal[2]);
    const axis = [0, 1, 2].reduce((best, index) => (Math.abs(facing[index]) > Math.abs(facing[best]) ? index : best), 0);
    const line = (this.lines[axis] ??= new Lines(this.mesh, axis));
    const found = line.around(at, depth / Math.abs(facing[axis]));
    return found && facing[axis] < 0 ? [found[1], found[0]] : found;
  }
}

/** Inside the skin it winds round once and outside not at all; one more at both places, or one less, is a fold. */
const isFold = ([inside, outside]: readonly number[]) => (inside >= 2 && outside >= 1) || (inside <= 0 && outside <= -1);

/** The points where the skin lies over skin or is turned inside out. */
function foldedSamples(mesh: FoldMesh, faces: FaceRange[], wanted: number, depth: number) {
  const winding = new Winding(mesh);
  return samplesOn(mesh, faces, wanted).filter((sample) => {
    const around = winding.at(sample, depth);
    return around !== null && isFold(around);
  });
}

const areaOf = (samples: Sample[]) => samples.reduce((area, sample) => area + sample.area, 0);

/** How much skin the fillet or chamfer of `before` folded over itself or turned inside out, in mm2. None for a body too large to ask, or that cannot be meshed. `meshed` is a copy of the body the check for crossed faces has meshed already, as coarse as here. */
export function cadTreatmentFoldedArea(cad: OcctKernel, before: ShapeHandle, body: ShapeHandle, isFatal: (error: unknown) => boolean = isKernelMemoryFault, meshed?: ShapeHandle) {
  const own: ShapeHandle[] = [];
  const meshOf = (shape: ShapeHandle, options: typeof COARSE) => {
    // A fresh copy: the body keeps the triangulation it carries.
    const copy = cad.copy(shape);
    own.push(copy);
    return cad.meshShape(copy, options);
  };
  try {
    if (cad.subShapeCount(body, "face") > MAX_FACES) return 0;
    const faces = cad.getSubShapes(before, "face");
    own.push(...faces);
    let poles = 0;
    for (const face of faces) {
      if (PLAIN_SURFACES.has(cad.surfaceType(face))) continue;
      const surface = cad.surfaceData(face);
      if ("bspline" in surface && surface.bspline) poles += surface.bspline.poles.length * (surface.bspline.poles[0]?.length ?? 0);
      if (poles > MAX_POLES) return 0;
    }
    // Only faces the treatment made or changed: a fold has one of them in it, unless the body had it before.
    const kept = cad.subShapesIndexed(before, body, "face");
    const changed = (mesh: Mesh): FaceRange[] => {
      const groups = mesh.faceGroups;
      if (!groups) return [];
      // A group names its first index and how many there are, three to a triangle.
      return Array.from(mesh.faceGroupsIndexed ?? [], (face, group) => ({ face, start: groups[group * 3] / 3, count: groups[group * 3 + 1] / 3 })).filter(({ face }) => (kept[face] ?? -1) < 0);
    };
    const coarse = meshed === undefined ? meshOf(body, COARSE) : cad.meshShape(meshed, COARSE);
    if (coarse.triangleCount > MAX_COARSE_TRIANGLES) return 0;
    const suspects = new Set(foldedSamples(coarse, changed(coarse), COARSE_SAMPLES, COARSE_DEPTH_MM).map(({ face }) => face));
    if (suspects.size === 0) return 0;
    const fine = meshOf(body, FINE);
    if (fine.triangleCount > MAX_FINE_TRIANGLES) return 0;
    const folded = foldedSamples(fine, changed(fine).filter(({ face }) => suspects.has(face)), FINE_SAMPLES, FINE_DEPTH_MM);
    if (folded.length === 0) return 0;
    const earlier = new Winding(meshOf(before, FINE));
    return areaOf(folded.filter((sample) => earlier.at(sample, FINE_DEPTH_MM)?.every((times) => times === 0 || times === 1)));
  } catch (error) {
    if (isFatal(error)) throw error;
    return 0;
  } finally {
    for (const handle of own) {
      try {
        cad.release(handle);
      } catch (error) {
        if (isFatal(error)) throw error;
      }
    }
  }
}

/** Whether the fillet or chamfer of `before` folded its skin over itself far enough to be seen. */
export function cadTreatmentFoldsSkin(cad: OcctKernel, before: ShapeHandle, body: ShapeHandle, isFatal: (error: unknown) => boolean = isKernelMemoryFault, meshed?: ShapeHandle) {
  return cadTreatmentFoldedArea(cad, before, body, isFatal, meshed) >= MIN_FOLDED_MM2;
}
