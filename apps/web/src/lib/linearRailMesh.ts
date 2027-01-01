import { ShapeUtils, Vector2 } from "three";

/*
 * The surface of a body that is one outline pushed along the rail, with holes bored into it: a rail with its screw holes,
 * a carriage's block, its end pieces. Worked out here and not by cutting, so that a rail is whole the moment its length
 * is set; its parts (box layers and holes) stay in the group for the exact kernel.
 */

/** A point of an outline across the rail. */
export type SectionPoint = [z: number, y: number];

/** A round hole from above, in steps from its mouth down; one that ends on the outline's lowest face goes through. */
export type UprightBore = { x: number; z: number; steps: { diameter: number; from: number; to: number }[] };

/** A hole along the rail from the end at `side`, of any outline; without `depth` it goes through. */
export type EndBore = { side: 1 | -1; outline: SectionPoint[]; depth?: number };

export type LinearSection = { x0: number; x1: number; outline: SectionPoint[]; upright?: UprightBore[]; ends?: EndBore[] };

const SEGMENTS = 48;
const EPS = 1e-6;

/** A circle across the rail, as an outline. */
export function roundOutline(z: number, y: number, diameter: number): SectionPoint[] {
  return Array.from({ length: SEGMENTS }, (_, index) => {
    const angle = (index / SEGMENTS) * 2 * Math.PI;
    return [z + (Math.cos(angle) * diameter) / 2, y + (Math.sin(angle) * diameter) / 2];
  });
}

/** The slot of a cross-head screw. */
export function crossOutline(z: number, y: number, span: number, width: number): SectionPoint[] {
  const [s, w] = [span / 2, width / 2];
  return ([[s, -w], [s, w], [w, w], [w, s], [-w, s], [-w, w], [-s, w], [-s, -w], [-w, -w], [-w, -s], [w, -s], [w, -w]] as SectionPoint[]).map(([dz, dy]) => [z + dz, y + dy]);
}

type Vec = [number, number, number];

const turningLeft = (points: SectionPoint[]) => (ShapeUtils.area(points.map(([a, b]) => new Vector2(a, b))) > 0 ? points : [...points].reverse());

/** The triangles' corners, three numbers each, in the rail's frame, seen from outside counter-clockwise. */
export function linearSectionPositions({ x0, x1, outline: given, upright = [], ends = [] }: LinearSection): number[] {
  const positions: number[] = [];
  const outline = turningLeft(given);
  const triangle = (a: Vec, b: Vec, c: Vec) => { positions.push(...a, ...b, ...c); };
  const quad = (a: Vec, b: Vec, c: Vec, d: Vec) => { triangle(a, b, c); triangle(a, c, d); };
  /** A flat face with holes; `place` puts its (u, v) into the frame, and `flip` turns its front round. */
  const face = (edge: SectionPoint[], holes: SectionPoint[][], place: (u: number, v: number) => Vec, flip: boolean) => {
    const contour = turningLeft(edge).map(([u, v]) => new Vector2(u, v));
    const cut = holes.map((hole) => [...turningLeft(hole)].reverse().map(([u, v]) => new Vector2(u, v)));
    const all = [contour, ...cut].flat();
    const triangles = ShapeUtils.triangulateShape(contour, cut);
    let largest = 0;
    for (const [a, b, c] of triangles) {
      const area = (all[b].x - all[a].x) * (all[c].y - all[a].y) - (all[b].y - all[a].y) * (all[c].x - all[a].x);
      if (Math.abs(area) > Math.abs(largest)) largest = area;
    }
    const baseLeft = largest > 0;
    for (const [a, b, c] of triangles) {
      const [pa, pb, pc] = [a, b, c].map((index) => place(all[index].x, all[index].y));
      // The triangulation does not promise which way round its triangles go; keep the face's orientation on collinear ears.
      const area = (all[b].x - all[a].x) * (all[c].y - all[a].y) - (all[b].y - all[a].y) * (all[c].x - all[a].x);
      const left = Math.abs(area) > 1e-10 ? area > 0 : baseLeft;
      if (left !== flip) triangle(pa, pb, pc);
      else triangle(pa, pc, pb);
    }
  };

  // The two ends. Seen with z to the right and y up, one looks along +x, so the end at x0 shows this side.
  const through = ends.filter((bore) => bore.depth === undefined);
  for (const side of [1, -1] as const) {
    const x = side > 0 ? x1 : x0;
    const bores = [...through, ...ends.filter((bore) => bore.depth !== undefined && bore.side === side)];
    face(outline, bores.map((bore) => bore.outline), (z, y) => [x, y, z], side > 0);
  }
  for (const bore of ends) {
    const [from, to] = bore.depth === undefined ? [x0, x1] : bore.side > 0 ? [x1 - bore.depth, x1] : [x0, x0 + bore.depth];
    const loop = turningLeft(bore.outline);
    loop.forEach(([z, y], index) => {
      const [nextZ, nextY] = loop[(index + 1) % loop.length];
      quad([from, y, z], [from, nextY, nextZ], [to, nextY, nextZ], [to, y, z]);
    });
    if (bore.depth !== undefined) face(loop, [], (z, y) => [bore.side > 0 ? from : to, y, z], bore.side > 0);
  }

  // The faces along the rail; those a hole opens in are drawn round it.
  const mouths = upright.flatMap(({ x, z, steps }) => {
    const [first, last] = [steps[0], steps[steps.length - 1]];
    return [{ x, z, y: first.from, diameter: first.diameter, top: true }, { x, z, y: last.to, diameter: last.diameter, top: false }];
  });
  const used = new Set<(typeof mouths)[number]>();
  outline.forEach(([z, y], index) => {
    const [nextZ, nextY] = outline[(index + 1) % outline.length];
    const open = Math.abs(nextY - y) < EPS
      // An outline turning left has its lower faces running towards +z and its upper ones back.
      ? mouths.filter((mouth) => mouth.top === nextZ < z && Math.abs(mouth.y - y) < EPS && mouth.z > Math.min(z, nextZ) && mouth.z < Math.max(z, nextZ))
      : [];
    if (!open.length) {
      quad([x0, y, z], [x1, y, z], [x1, nextY, nextZ], [x0, nextY, nextZ]);
      return;
    }
    open.forEach((mouth) => used.add(mouth));
    const [low, high] = [Math.min(z, nextZ), Math.max(z, nextZ)];
    // Seen from above with x to the right and z down the page: its front is up where the holes come from above.
    face([[x0, low], [x1, low], [x1, high], [x0, high]], open.map((mouth) => roundOutline(mouth.x, mouth.z, mouth.diameter)), (u, v) => [u, y, v], nextZ < z);
  });

  for (const { x, z, steps } of upright) {
    steps.forEach(({ diameter, from, to }, step) => {
      const loop = roundOutline(x, z, diameter);
      loop.forEach(([u, v], index) => {
        const [nextU, nextV] = loop[(index + 1) % loop.length];
        quad([u, from, v], [u, to, v], [nextU, to, nextV], [nextU, from, nextV]);
      });
      const below = steps[step + 1];
      if (below) face(loop, [roundOutline(x, z, below.diameter)], (u, v) => [u, to, v], true);
    });
    const last = steps[steps.length - 1];
    // A blind hole has a floor.
    if (!mouths.some((mouth) => used.has(mouth) && !mouth.top && mouth.x === x && mouth.z === z)) face(roundOutline(x, z, last.diameter), [], (u, v) => [u, last.to, v], true);
  }
  return positions;
}
