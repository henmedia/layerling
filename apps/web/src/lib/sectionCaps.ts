import * as THREE from "three";
import { registerSessionCacheCleanup } from "@/lib/sessionCacheRelease";
import type { SectionLoop, SectionPoint } from "@/lib/sectionSvg";
import { loopArea } from "@/lib/sectionSvg";

/**
 * The cut face of the section view (#516): where the plane goes through a solid, the cut is filled, so a
 * solid and a hole no longer look the same inside. The outlines come from the same bodies as the section
 * SVG - holes already taken out of the solids, so a hole shows as an inner outline - and are turned into
 * triangles here: an outline inside another is a hole of it, one inside that a body again, and so on.
 */
export type SectionCapMesh = { points: SectionPoint[]; triangles: number[] };

function contains(outer: readonly SectionPoint[], point: SectionPoint) {
  let inside = false;
  for (let index = 0, last = outer.length - 1; index < outer.length; last = index, index += 1) {
    const a = outer[index];
    const b = outer[last];
    if ((a.v > point.v) !== (b.v > point.v) && point.u < ((b.u - a.u) * (point.v - a.v)) / (b.v - a.v) + a.u) inside = !inside;
  }
  return inside;
}

/** How close (mm) to an outline a point counts as lying on it. */
const ON_OUTLINE = 1e-4;

function liesOn(outline: readonly SectionPoint[], { u, v }: SectionPoint) {
  for (let index = 0, last = outline.length - 1; index < outline.length; last = index, index += 1) {
    const a = outline[last];
    const b = outline[index];
    // Nearly every side is far off: told by its box, before anything is worked out.
    if ((a.u < u - ON_OUTLINE && b.u < u - ON_OUTLINE) || (a.u > u + ON_OUTLINE && b.u > u + ON_OUTLINE)
      || (a.v < v - ON_OUTLINE && b.v < v - ON_OUTLINE) || (a.v > v + ON_OUTLINE && b.v > v + ON_OUTLINE)) continue;
    const du = b.u - a.u;
    const dv = b.v - a.v;
    const along = Math.min(1, Math.max(0, ((u - a.u) * du + (v - a.v) * dv) / (du * du + dv * dv || 1)));
    if (Math.hypot(a.u + along * du - u, a.v + along * dv - v) < ON_OUTLINE) return true;
  }
  return false;
}

/**
 * Whether `outline` lies round `inner`, which does not cross it. Where the two touch, a point on both says nothing: by
 * rounding it counts as inside or outside, and the cut lost the face beside it (GP55-43). Then the next corner is asked,
 * and the middles of the sides after the corners.
 */
function liesRound(outline: readonly SectionPoint[], inner: readonly SectionPoint[]) {
  const clear = inner.find((point) => !liesOn(outline, point))
    ?? inner.map((point, index) => {
      const next = inner[(index + 1) % inner.length];
      return { u: (point.u + next.u) / 2, v: (point.v + next.v) / 2 };
    }).find((point) => !liesOn(outline, point));
  return contains(outline, clear ?? inner[0]);
}

/** The outline without the points it runs out to and straight back from: such a spike holds nothing, but the face was filled beside it. */
function withoutSpikes(points: readonly SectionPoint[]) {
  const n = points.length;
  let kept: SectionPoint[] | null = null;
  for (let index = 0; index < n; index += 1) {
    const point = points[index];
    const before = points[index === 0 ? n - 1 : index - 1];
    const after = points[index === n - 1 ? 0 : index + 1];
    const du = point.u - before.u;
    const dv = point.v - before.v;
    const eu = after.u - point.u;
    const ev = after.v - point.v;
    const keep = du * eu + dv * ev >= 0 || Math.abs(du * ev - dv * eu) >= ON_OUTLINE * Math.max(Math.hypot(du, dv), Math.hypot(eu, ev));
    if (!keep) {
      if (!kept) kept = points.slice(0, index);
    } else if (kept) {
      kept.push(point);
    }
  }
  return !kept || kept.length < 3 ? points : kept;
}

function loopBox(points: readonly SectionPoint[]) {
  let [minU, maxU, minV, maxV] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const point of points) {
    if (point.u < minU) minU = point.u;
    if (point.u > maxU) maxU = point.u;
    if (point.v < minV) minV = point.v;
    if (point.v > maxV) maxV = point.v;
  }
  return { minU, maxU, minV, maxV };
}

/** How far (mm) a corner of a hole that lies on another outline is drawn into the hole while the face is divided. */
const DRAWN_IN = 1e-3;

type Outline = { points: readonly SectionPoint[]; area: number };

function faceListArea(points: readonly SectionPoint[], faces: readonly number[][]) {
  let area = 0;
  for (let index = 0; index < faces.length; index += 1) {
    const face = faces[index];
    const a = points[face[0]];
    const b = points[face[1]];
    const c = points[face[2]];
    area += Math.abs((b.u - a.u) * (c.v - a.v) - (b.v - a.v) * (c.u - a.u)) / 2;
  }
  return area;
}

/** The triangles between a rim and its holes, as numbers of their points: the rim's first, then each hole's. */
function filledFaces(rim: Outline, holes: readonly Outline[]): number[][] {
  const flat = (points: readonly SectionPoint[]) => points.map((point) => new THREE.Vector2(point.u, point.v));
  if (!holes.length) return THREE.ShapeUtils.triangulateShape(flat(rim.points), []);
  const all: SectionPoint[] = [];
  for (const point of rim.points) all.push(point);
  for (const hole of holes) for (const point of hole.points) all.push(point);
  const wanted = holes.reduce((area, hole) => area - hole.area, rim.area);
  const rimFlat = flat(rim.points);
  const divide = (inner: readonly (readonly SectionPoint[])[]) => {
    const faces = THREE.ShapeUtils.triangulateShape(rimFlat, inner.map(flat));
    return { faces, off: Math.abs(faceListArea(all, faces) - wanted) };
  };
  const plain = divide(holes.map((hole) => hole.points));
  if (plain.off <= Math.max(1e-3, wanted * 1e-6)) return plain.faces;
  // A hole that touches the rim or another hole in two corners cuts the face in two, which the division does not know of.
  const drawnIn = divide(holes.map((hole) => {
    const turn = Math.sign(loopArea(hole.points));
    return hole.points.map((point, index) => {
      if (![rim, ...holes].some((other) => other !== hole && liesOn(other.points, point))) return point;
      const before = hole.points[(index + hole.points.length - 1) % hole.points.length];
      const after = hole.points[(index + 1) % hole.points.length];
      // Into the hole is square to both sides: between the neighbours it would be out of the hole at a corner that points in.
      const [inLength, outLength] = [Math.hypot(point.u - before.u, point.v - before.v) || 1, Math.hypot(after.u - point.u, after.v - point.v) || 1];
      const du = -turn * ((point.v - before.v) / inLength + (after.v - point.v) / outLength);
      const dv = turn * ((point.u - before.u) / inLength + (after.u - point.u) / outLength);
      const by = DRAWN_IN / (Math.hypot(du, dv) || 1);
      return { u: point.u + du * by, v: point.v + dv * by };
    });
  }));
  return drawnIn.off < plain.off ? drawnIn.faces : plain.faces;
}

export function sectionCapMesh(loops: readonly SectionLoop[]): SectionCapMesh {
  const usable = loops
    .filter((loop) => loop.closed && loop.points.length >= 3)
    .map((loop) => withoutSpikes(loop.points))
    .map((points) => ({ points, area: Math.abs(loopArea(points)), box: loopBox(points) }))
    .filter((loop) => loop.area > 1e-9);
  // Each outline knows the outlines around it; their number says whether it is a rim (even) or a hole (odd).
  // An outline whose box does not hold the other's cannot lie round it either: only those are walked (Antigravity round 33).
  const parents = usable.map((loop, index) => {
    const { minU, maxU, minV, maxV } = loop.box;
    return usable
      .map((other, otherIndex) => ({ other, otherIndex }))
      .filter(({ other, otherIndex }) => otherIndex !== index && other.area > loop.area
        && minU >= other.box.minU - ON_OUTLINE && maxU <= other.box.maxU + ON_OUTLINE && minV >= other.box.minV - ON_OUTLINE && maxV <= other.box.maxV + ON_OUTLINE
        && liesRound(other.points, loop.points))
      .sort((a, b) => a.other.area - b.other.area);
  });
  // The holes of each rim, gathered once instead of a scan of all outlines per rim.
  const holesByRim = new Map<number, number[]>();
  parents.forEach((around, holeIndex) => {
    if (around.length % 2 !== 1) return;
    const rim = around[0].otherIndex;
    const list = holesByRim.get(rim);
    if (list) list.push(holeIndex);
    else holesByRim.set(rim, [holeIndex]);
  });
  const points: SectionPoint[] = [];
  const triangles: number[] = [];
  usable.forEach((loop, index) => {
    if (parents[index].length % 2 !== 0) return;
    const holes = (holesByRim.get(index) ?? []).map((holeIndex) => usable[holeIndex]);
    const faces = filledFaces(loop, holes);
    const base = points.length;
    // Loops, not spreads: a spread of some 125,000 points throws "Maximum call stack size exceeded" in V8 (fine scan meshes).
    for (const point of loop.points) points.push(point);
    for (const hole of holes) for (const point of hole.points) points.push(point);
    faces.forEach(([a, b, c]) => triangles.push(base + a, base + b, base + c));
  });
  return { points, triangles };
}

function trianglesArea(points: readonly SectionPoint[], triangles: readonly number[]) {
  let area = 0;
  for (let index = 0; index + 2 < triangles.length; index += 3) {
    const a = points[triangles[index]];
    const b = points[triangles[index + 1]];
    const c = points[triangles[index + 2]];
    area += Math.abs((b.u - a.u) * (c.v - a.v) - (b.v - a.v) * (c.u - a.u)) / 2;
  }
  return area;
}

/** The area the cap covers, for tests and for telling an empty cut from a filled one. */
export function sectionCapArea(mesh: SectionCapMesh) {
  return trianglesArea(mesh.points, mesh.triangles);
}

/**
 * How the cut face of the section view looks (#446): hatched like a drawing (the start), filled plain, or left
 * open as it was before #516, where one looks into the skin of the body.
 */
export type SectionCutFace = "hatch" | "fill" | "open";

export const SECTION_CUT_FACES: readonly SectionCutFace[] = ["hatch", "fill", "open"];

export function normalizeSectionCutFace(value: unknown): SectionCutFace {
  return value === "fill" || value === "open" ? value : "hatch";
}

/**
 * The distance between two hatch lines in millimetres: about forty lines across the cut, on a step of 1, 2 or 5
 * so that it stays put while the plane moves and the cut grows or shrinks a little.
 */
export function sectionHatchSpacing(meshes: readonly SectionCapMesh[]) {
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const mesh of meshes) {
    for (const point of mesh.points) {
      minU = Math.min(minU, point.u);
      maxU = Math.max(maxU, point.u);
      minV = Math.min(minV, point.v);
      maxV = Math.max(maxV, point.v);
    }
  }
  const extent = Math.max(maxU - minU, maxV - minV);
  if (!Number.isFinite(extent) || extent <= 0) return 1;
  const wanted = extent / 40;
  const power = 10 ** Math.floor(Math.log10(wanted));
  const step = [1, 2, 5, 10].find((factor) => factor * power >= wanted) ?? 10;
  return Math.min(20, Math.max(0.2, step * power));
}

/**
 * Which bodies turn their hatch the other way: a body inside an odd number of the others (#446, the truffle -
 * a sphere in a cube), so a body inside another stands apart from it, as in a drawing. "Inside" goes by the
 * outlines, not the filled part: the cube of the cut has the sphere taken out of it as a hole, and the sphere
 * still lies inside the cube. Each body is placed by the middle of its first triangle, which lies on it for
 * certain; only a larger body can hold it, so the cube does not count as inside the sphere where its first
 * triangle happens to cross it.
 */
export function sectionHatchTurned(bodies: readonly { cap: SectionCapMesh; loops: readonly SectionLoop[] }[]) {
  const loopArea = (points: readonly SectionPoint[]) => {
    let sum = 0;
    for (let index = 0; index < points.length; index += 1) {
      const next = points[(index + 1) % points.length];
      sum += points[index].u * next.v - next.u * points[index].v;
    }
    return Math.abs(sum) / 2;
  };
  const outlines = bodies.map(({ loops }) =>
    loops
      .filter((loop) => loop.closed && loop.points.length >= 3)
      .map((loop) => {
        let minU = Infinity;
        let maxU = -Infinity;
        let minV = Infinity;
        let maxV = -Infinity;
        for (const point of loop.points) {
          minU = Math.min(minU, point.u);
          maxU = Math.max(maxU, point.u);
          minV = Math.min(minV, point.v);
          maxV = Math.max(maxV, point.v);
        }
        return { points: loop.points, minU, maxU, minV, maxV, area: loopArea(loop.points) };
      }),
  );
  // "Larger" goes by what the outline encloses, not by the filled part: a thin sleeve around a solid shaft has less
  // filled area than the shaft and still holds it.
  const areas = bodies.map(({ cap }, index) => {
    const outer = outlines[index].reduce((best, loop) => Math.max(best, loop.area), 0);
    return outer > 0 ? outer : sectionCapArea(cap);
  });
  return bodies.map(({ cap }, index) => {
    if (cap.triangles.length < 3) return false;
    const [a, b, c] = [0, 1, 2].map((corner) => cap.points[cap.triangles[corner]]);
    const middle = { u: (a.u + b.u + c.u) / 3, v: (a.v + b.v + c.v) / 3 };
    let around = 0;
    outlines.forEach((loops, otherIndex) => {
      if (otherIndex === index || areas[otherIndex] <= areas[index]) return;
      // A box around each outline first, so that a cut through many bodies side by side stays quick.
      const holds = loops.some((loop) => middle.u >= loop.minU && middle.u <= loop.maxU && middle.v >= loop.minV && middle.v <= loop.maxV && contains(loop.points, middle));
      if (holds) around += 1;
    });
    return around % 2 === 1;
  });
}

/**
 * Texture coordinates for the hatch of one body: the lines of the texture run where u + v is a whole number,
 * so the coordinates are scaled for `spacing` millimetres between lines; `turned` runs them at 135 degrees
 * instead of 45.
 */
export function sectionHatchUvs(points: readonly SectionPoint[], spacing: number, turned = false) {
  const scale = 1 / (spacing * Math.SQRT2);
  const turn = turned ? -1 : 1;
  const uvs: number[] = [];
  for (const point of points) uvs.push(point.u * turn * scale, point.v * scale);
  return uvs;
}

/**
 * The hatch as a tile of `size` by `size` RGBA texels: white, with one soft dark line along the diagonal, which
 * wraps without a seam. White leaves the body's colour as it is; the line darkens it to about half.
 */
export function sectionHatchTexels(size = 32) {
  const data = new Uint8Array(size * size * 4);
  const halfWidth = 0.14;
  const soft = 1 / size;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const along = ((x + y + 1) / size) % 1;
      const distance = Math.min(along, 1 - along);
      const line = Math.min(1, Math.max(0, (halfWidth - distance) / soft + 0.5));
      const value = Math.round(255 - line * 128);
      const index = (y * size + x) * 4;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
      data[index + 3] = 255;
    }
  }
  return data;
}

/**
 * The hatch never changes, so one texture per size is kept and marked cached (disposeMaterialResource leaves it):
 * the cut faces are built anew at every step of the section slider, and each made, mipmapped and uploaded a new
 * texture of its own (Antigravity round 31).
 */
const hatchTextures = new Map<number, THREE.DataTexture>();

export function sectionHatchTexture(size = 32) {
  const kept = hatchTextures.get(size);
  if (kept) return kept;
  const texture = new THREE.DataTexture(sectionHatchTexels(size), size, size, THREE.RGBAFormat);
  texture.userData.cached = true;
  hatchTextures.set(size, texture);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const SECTION_CAP_SHADE = 0.78;
const MAX_SECTION_CAP_MATERIALS = 128;
const sectionCapMaterials = new Map<string, THREE.MeshBasicMaterial>();

/**
 * Shared section-cap materials keyed by look (marked cached so clearSectionCaps leaves them):
 * dragging the section slider rebuilds cap meshes on every step, and creating/disposing a new
 * MeshBasicMaterial per body forced Three.js to re-look up and recompile shaders every frame.
 */
export function sectionCapMaterial(color: string, hatch: THREE.DataTexture | null, seeThrough: boolean, transparentOpacity: number) {
  const key = `${color}|${hatch ? hatch.id : 0}|${seeThrough ? transparentOpacity : 1}`;
  const kept = sectionCapMaterials.get(key);
  if (kept) {
    sectionCapMaterials.delete(key);
    sectionCapMaterials.set(key, kept);
    return kept;
  }
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(SECTION_CAP_SHADE),
    map: hatch,
    // A see-through body keeps a see-through cut face (#575), as dim as the body itself.
    transparent: seeThrough,
    opacity: seeThrough ? transparentOpacity : 1,
    depthWrite: !seeThrough,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
  material.userData.cached = true;
  sectionCapMaterials.set(key, material);
  while (sectionCapMaterials.size > MAX_SECTION_CAP_MATERIALS) {
    const oldest = sectionCapMaterials.keys().next().value;
    if (oldest === undefined) break;
    const removed = sectionCapMaterials.get(oldest);
    sectionCapMaterials.delete(oldest);
    removed?.dispose();
  }
  return material;
}

registerSessionCacheCleanup(() => {
  sectionCapMaterials.forEach((material) => material.dispose());
  sectionCapMaterials.clear();
});
