import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { gratingPlatformLayout, type GratingPlatformBox, type GratingPlatformFields, type GratingPlatformLayout, type GratingPlatformRailRun, type GratingPlatformSettings } from "@/lib/gratingPlatform";
import { gratingPlatformStretch } from "@/lib/gratingPlatformGeometry";
import { entryStairsLayout, type EntryStairsFields } from "@/lib/entryStairs";
import { entryStairsPlacement, entryStairsPrisms } from "@/lib/entryStairsGeometry";
import { cagedLadderLayout, type CagedLadderFields, type CagedLadderLayout } from "@/lib/cagedLadder";
import { cagedLadderPlacement, cagedLadderPrisms } from "@/lib/cagedLadderGeometry";

/*
 * The exact bodies of the grating platform, the entry stairs and the caged ladder, from the same layouts and pieces as
 * their display meshes, so the STEP export, a hole, Hollow and the edge tools take them as they take a box (they were
 * left out of STEP files, and the edge tools had to rebuild them from their triangles). Every piece is an outline
 * pushed straight on, joined into one body; where the ladder's mesh draws a hoop's round front in chords, the body has
 * true half ellipses. The grating's deck is one plate with the open cells between its bars left out of its outline,
 * the same body as its frame and bars joined, pushed up once; the concrete stairs' landing and steps are one stepped
 * side view pushed across. Joining hundreds of overlapping pieces or cutting hundreds of cells took the kernel minutes
 * (Antigravity's review: 60 concrete steps 70 s, a 20 by 20 grating over 45 s).
 *
 * Built in the shape's own frame at its size (y up, the bottom at y = 0, centred on x and z), as the meshes are.
 */

type Vec3 = { x: number; y: number; z: number };

/** The fields each builder needs: the shape's settings and the size of its box. */
type Sized = { width: number; depth: number; height: number };
export type GratingPlatformSolidFields = GratingPlatformFields & Sized;
export type EntryStairsSolidFields = EntryStairsFields & Sized;
export type CagedLadderSolidFields = CagedLadderFields & Sized;

const TINY = 1e-9;

/** A closed outline of points as a face; a point on top of the one before it is left out. */
function polygonFace(cad: OcctKernel, own: OwnShape, points: Vec3[]) {
  const kept = points.filter((point, index) => {
    const before = points[(index + points.length - 1) % points.length];
    return Math.hypot(point.x - before.x, point.y - before.y, point.z - before.z) > TINY;
  });
  if (kept.length < 3) return null;
  return own(cad.makeFace(own(cad.makeWire(kept.map((point, index) => own(cad.makeLineEdge(point, kept[(index + 1) % kept.length])))))));
}

/** The pieces joined into one body (several when some stand apart, as the mesh then has them). Throws when nothing is left. */
function joined(cad: OcctKernel, own: OwnShape, pieces: ShapeHandle[], what: string): ShapeHandle {
  if (!pieces.length) throw new Error(`The ${what} has no pieces`);
  const fused = own(cad.unifySameDomain(pieces.length === 1 ? pieces[0] : own(cad.fuseAll(pieces))));
  const solids = cad.isSolid(fused) ? [fused] : cad.getSubShapes(fused, "solid").map(own);
  if (!solids.length) throw new Error(`The ${what} came out as no solid`);
  return solids.length === 1 ? solids[0] : own(cad.makeCompound(solids));
}

/** The stretches of [from, to] that none of the spans covers, longer than nothing. */
function uncovered(from: number, to: number, spans: [number, number][]): [number, number][] {
  const sorted = [...spans].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  let at = from;
  for (const [a, b] of sorted) {
    if (a > at + TINY) out.push([at, Math.min(a, to)]);
    at = Math.max(at, b);
    if (at >= to) break;
  }
  if (to > at + TINY) out.push([at, to]);
  return out.filter(([a, b]) => b - a > TINY);
}

/** The open cells of the grating's field: what lies between its main bars and between its cross bars. */
function gratingCells(layout: GratingPlatformLayout): GratingPlatformBox[] {
  const inner = layout.inner;
  if (!inner) return [];
  const alongX = layout.settings.platformBarsAlong === "length";
  const across = alongX
    ? uncovered(inner.z0, inner.z1, layout.bars.map((bar) => [bar.z0, bar.z1]))
    : uncovered(inner.x0, inner.x1, layout.bars.map((bar) => [bar.x0, bar.x1]));
  const along = alongX
    ? uncovered(inner.x0, inner.x1, layout.crossBars.map((bar) => [bar.x0, bar.x1]))
    : uncovered(inner.z0, inner.z1, layout.crossBars.map((bar) => [bar.z0, bar.z1]));
  const cells: GratingPlatformBox[] = [];
  for (const [a, b] of across) {
    for (const [c, d] of along) cells.push(alongX ? { x0: c, x1: d, z0: a, z1: b } : { x0: a, x1: b, z0: c, z1: d });
  }
  return cells;
}

/**
 * The most open cells a grating's exact body is built with. One face with thousands of holes takes the kernel's check
 * of it and the join with a relief's backing far past the worker's 30 s (Antigravity's review: 1,681 cells 20 s,
 * 3,721 cells 87 s, a relief of 10,201 over three minutes); 600 stay within about 5 s. A denser grating keeps its
 * mesh, as it had before, in STEP files and for the edge tools.
 */
export const GRATING_EXACT_MAX_CELLS = 600;

/** How many open cells the grating's deck has, as its exact body would cut them. */
export function gratingPlatformCellCount(fields: GratingPlatformSolidFields): number {
  return gratingCells(gratingPlatformLayout(fields)).filter((cell) => cell.x1 - cell.x0 > TINY && cell.z1 - cell.z0 > TINY).length;
}

/**
 * A railing run with many posts built as one extruded face with its open bays left out, instead of fusing hundreds of
 * post boxes one by one (which exceeded 10 s at ~400 posts). Returns null when the run's posts do not span its ends.
 */
function railingRunSolid(
  cad: OcctKernel,
  own: OwnShape,
  run: GratingPlatformRailRun,
  s: GratingPlatformSettings,
  onSolidFrame: boolean,
  sx: number,
  sy: number,
  sz: number,
): ShapeHandle | null {
  const alongX = run.edge === "front" || run.edge === "back";
  const a0 = alongX ? run.box.x0 : run.box.z0;
  const a1 = alongX ? run.box.x1 : run.box.z1;
  const t0 = alongX ? run.box.z0 : run.box.x0;
  const t1 = alongX ? run.box.z1 : run.box.x1;
  const top = s.platformThickness;
  const rail = s.platformRailThickness;
  const crown = top + s.platformRailHeight;
  if (a1 - a0 <= TINY || t1 - t0 <= TINY || crown <= TINY) return null;

  const yBars: [number, number][] = [[Math.max(0, crown - rail), crown]];
  if (s.platformMidrail) {
    const middle = top + s.platformRailHeight / 2;
    yBars.push([Math.max(top, middle - rail / 2), Math.min(crown, middle + rail / 2)]);
  }
  if (s.platformToePlate) yBars.push([0, Math.min(crown, top + s.platformToeHeight)]);
  // Where the railing sits wholly on the solid frame, the deck already fills [0, top], so closing the bays at the
  // deck top avoids intersecting hundreds of separate post bottoms with the deck and relief backing.
  else if (onSolidFrame) yBars.push([0, top]);
  const openY = uncovered(0, crown, yBars);
  const openA = uncovered(a0, a1, run.posts.map((post) => (alongX ? [post.x0, post.x1] : [post.z0, post.z1]) as [number, number]));
  const openBottom = openY.length > 0 && openY[0][0] <= TINY && openA.length > 0;
  if (openBottom && (openA[0][0] <= a0 + TINY || openA[openA.length - 1][1] >= a1 - TINY)) return null;

  const point = (a: number, y: number): Vec3 =>
    alongX ? { x: a * sx, y: y * sy, z: t0 * sz } : { x: t0 * sx, y: y * sy, z: a * sz };
  const wire = (points: Vec3[]) =>
    own(cad.makeWire(points.map((p, index) => own(cad.makeLineEdge(p, points[(index + 1) % points.length])))));
  const rect = (u0: number, u1: number, v0: number, v1: number) =>
    wire([point(u0, v0), point(u1, v0), point(u1, v1), point(u0, v1)]);

  let outer: Vec3[];
  let innerY: [number, number][];
  if (openBottom) {
    const yLow = openY[0][1];
    outer = [point(a0, 0)];
    for (const [g0, g1] of openA) outer.push(point(g0, 0), point(g0, yLow), point(g1, yLow), point(g1, 0));
    outer.push(point(a1, 0), point(a1, crown), point(a0, crown));
    innerY = openY.slice(1);
  } else {
    outer = [point(a0, 0), point(a1, 0), point(a1, crown), point(a0, crown)];
    innerY = openY;
  }

  let face = own(cad.makeFace(wire(outer)));
  const holes: ShapeHandle[] = [];
  for (const [y0, y1] of innerY) {
    for (const [g0, g1] of openA) holes.push(rect(g0, g1, y0, y1));
  }
  if (holes.length) face = own(cad.addHolesInFace(face, holes));
  return own(alongX
    ? cad.extrude(face, 0, 0, (t1 - t0) * sz)
    : cad.extrude(face, (t1 - t0) * sx, 0, 0));
}

export function gratingPlatformSolid(cad: OcctKernel, fields: GratingPlatformSolidFields): ShapeHandle {
  return withSolidHandles(cad, (own) => buildGratingPlatformSolid(cad, own, fields));
}

function buildGratingPlatformSolid(cad: OcctKernel, own: OwnShape, fields: GratingPlatformSolidFields): ShapeHandle {
  const layout = gratingPlatformLayout(fields);
  const { sx, sy, sz } = gratingPlatformStretch(layout, fields);
  const s = layout.settings;
  const box = (plan: GratingPlatformBox, y0: number, y1: number) => {
    if (plan.x1 - plan.x0 <= TINY || plan.z1 - plan.z0 <= TINY || y1 - y0 <= TINY) return null;
    return own(cad.makeBoxFromCorners({ x: plan.x0 * sx, y: y0 * sy, z: plan.z0 * sz }, { x: plan.x1 * sx, y: y1 * sy, z: plan.z1 * sz }));
  };
  const top = s.platformThickness;
  const deckPlan = { x0: -s.platformLength / 2, x1: s.platformLength / 2, z0: -s.platformWidth / 2, z1: s.platformWidth / 2 };
  // The cells open through the deck, or for a relief down to its backing, which lies under the whole deck.
  const floor = layout.backing > 0 ? layout.backing : 0;
  const ring = (plan: GratingPlatformBox) => {
    const corners = [[plan.x0, plan.z0], [plan.x1, plan.z0], [plan.x1, plan.z1], [plan.x0, plan.z1]].map(([x, z]) => ({ x: x * sx, y: floor * sy, z: z * sz }));
    return own(cad.makeWire(corners.map((corner, index) => own(cad.makeLineEdge(corner, corners[(index + 1) % corners.length])))));
  };
  let face = own(cad.makeFace(ring(deckPlan)));
  const cells = gratingCells(layout).filter((cell) => cell.x1 - cell.x0 > TINY && cell.z1 - cell.z0 > TINY);
  if (cells.length) face = own(cad.addHolesInFace(face, cells.map(ring)));
  const deck = own(cad.extrude(face, 0, (top - floor) * sy, 0));
  // The backing and the railing are joined first and the deck with its many holes once onto them: joined in one go,
  // the kernel compared every hole with every piece.
  const pieces: (ShapeHandle | null)[] = [];
  if (floor > 0) pieces.push(box(deckPlan, 0, floor));
  const rail = s.platformRailThickness;
  const crown = top + s.platformRailHeight;
  const onSolidFrame = !layout.inner || rail <= s.platformFrame + TINY;
  for (const run of layout.runs) {
    if (run.posts.length > 8) {
      const fastRun = railingRunSolid(cad, own, run, s, onSolidFrame, sx, sy, sz);
      if (fastRun) {
        pieces.push(fastRun);
        continue;
      }
    }
    for (const post of run.posts) pieces.push(box(post, 0, crown));
    pieces.push(box(run.box, Math.max(0, crown - rail), crown));
    if (s.platformMidrail) {
      const middle = top + s.platformRailHeight / 2;
      pieces.push(box(run.box, Math.max(top, middle - rail / 2), Math.min(crown, middle + rail / 2)));
    }
    if (s.platformToePlate) pieces.push(box(run.box, 0, Math.min(crown, top + s.platformToeHeight)));
  }
  const rest = pieces.filter((piece): piece is ShapeHandle => piece !== null);
  if (!rest.length) return joined(cad, own, [deck], "grating platform");
  const others = rest.length === 1 ? rest[0] : own(cad.fuseAll(rest));
  return joined(cad, own, [deck, others], "grating platform");
}

/** A side view that is a rectangle from the wall (z = 0) and the ground (y = 0) out: its far corner, or null. */
function cornerFromOrigin(profile: { z: number; y: number }[]) {
  if (profile.length !== 4) return null;
  const zs = profile.map((point) => point.z);
  const ys = profile.map((point) => point.y);
  const z = Math.max(...zs);
  const y = Math.max(...ys);
  const onEdges = profile.every((point) => (Math.abs(point.z) <= TINY || Math.abs(point.z - z) <= TINY) && (Math.abs(point.y) <= TINY || Math.abs(point.y - y) <= TINY));
  return onEdges && Math.min(...zs) >= -TINY && Math.min(...ys) >= -TINY && z > TINY && y > TINY ? { z, y } : null;
}

/** Rectangles all standing in the corner of wall and ground, joined: the stepped outline they make together. */
function steppedProfile(corners: { z: number; y: number }[]) {
  const levels = [...new Set(corners.map((corner) => corner.y))].sort((a, b) => a - b);
  const points: { z: number; y: number }[] = [{ z: 0, y: 0 }];
  let below = 0;
  for (const level of levels) {
    // From the level below up to this one, the stairs reach as far out as the furthest rectangle that rises this high.
    const reach = Math.max(...corners.filter((corner) => corner.y >= level - TINY).map((corner) => corner.z));
    points.push({ z: reach, y: below }, { z: reach, y: level });
    below = level;
  }
  points.push({ z: 0, y: below });
  return points;
}

export function entryStairsSolid(cad: OcctKernel, fields: EntryStairsSolidFields): ShapeHandle {
  return withSolidHandles(cad, (own) => buildEntryStairsSolid(cad, own, fields));
}

function buildEntryStairsSolid(cad: OcctKernel, own: OwnShape, fields: EntryStairsSolidFields): ShapeHandle {
  const layout = entryStairsLayout(fields);
  const { sx, sy, sz, middle, shift } = entryStairsPlacement(layout, fields);
  const pieces: ShapeHandle[] = [];
  // Concrete steps and their landing all stand in the corner of wall and ground across the same width: one stepped
  // side view instead of a box for each.
  const all = entryStairsPrisms(layout);
  const stepped = new Map<string, { x0: number; x1: number; corners: { z: number; y: number }[] }>();
  const rest = all.filter((prism) => {
    const corner = cornerFromOrigin(prism.profile);
    if (!corner) return true;
    const key = `${prism.x0}:${prism.x1}`;
    const entry = stepped.get(key) ?? { x0: prism.x0, x1: prism.x1, corners: [] };
    entry.corners.push(corner);
    stepped.set(key, entry);
    return false;
  });
  const prisms = [...[...stepped.values()].map(({ x0, x1, corners }) => ({ profile: steppedProfile(corners), x0, x1 })), ...rest];
  for (const prism of prisms) {
    const length = (prism.x1 - prism.x0) * sx;
    if (length <= TINY) continue;
    const face = polygonFace(cad, own, prism.profile.map(({ z, y }) => ({ x: (prism.x0 - middle) * sx, y: y * sy, z: (z - shift) * sz })));
    if (face) pieces.push(own(cad.extrude(face, length, 0, 0)));
  }
  return joined(cad, own, pieces, "entry stairs");
}

/**
 * A hoop's band at height y as a face: its legs from the rails out to the wall side, and its round front a half ellipse
 * outside and one inside, as hoopOutline draws it in chords.
 */
function hoopFace(cad: OcctKernel, own: OwnShape, cage: NonNullable<CagedLadderLayout["cage"]>, thickness: number, y: number, sx: number, sz: number, shift: number) {
  const half = thickness / 2;
  const legZ = (Math.max(0, cage.legStart - half) - shift) * sz;
  const cz = (cage.arcStart - shift) * sz;
  const radii = (grow: number) => ({ rx: Math.max(0.01, cage.arcRadiusX + grow) * sx, rz: Math.max(0.01, cage.arcRadiusZ + grow) * sz });
  const outer = radii(half);
  const inner = radii(-half);
  const point = (x: number, z: number): Vec3 => ({ x, y, z });
  /** The front half of the ellipse of these radii about (0, cz), from -rx to rx. */
  const front = ({ rx, rz }: { rx: number; rz: number }) => own(rx >= rz
    ? cad.makeEllipseArc(point(0, cz), { x: 0, y: -1, z: 0 }, rx, rz, 0, Math.PI, { x: 1, y: 0, z: 0 })
    : cad.makeEllipseArc(point(0, cz), { x: 0, y: 1, z: 0 }, rz, rx, -Math.PI / 2, Math.PI / 2, { x: 0, y: 0, z: 1 }));
  const edges: ShapeHandle[] = [];
  const line = (a: Vec3, b: Vec3) => {
    if (Math.hypot(a.x - b.x, a.z - b.z) > TINY) edges.push(own(cad.makeLineEdge(a, b)));
  };
  line(point(-outer.rx, legZ), point(-outer.rx, cz));
  edges.push(front(outer));
  line(point(outer.rx, cz), point(outer.rx, legZ));
  line(point(outer.rx, legZ), point(inner.rx, legZ));
  line(point(inner.rx, legZ), point(inner.rx, cz));
  edges.push(front(inner));
  line(point(-inner.rx, cz), point(-inner.rx, legZ));
  line(point(-inner.rx, legZ), point(-outer.rx, legZ));
  return own(cad.makeFace(own(cad.makeWire(edges))));
}

/**
 * The most pieces (rails, rungs, hoops, bars, brackets) a caged ladder's exact body is joined from. Antigravity's
 * review: 238 pieces 9 s, 512 pieces 14 s and more past the worker's 30 s; a taller, denser ladder keeps its mesh,
 * as it had before, in STEP files and for the edge tools.
 */
export const CAGED_LADDER_EXACT_MAX_PIECES = 300;

/** How many pieces the ladder's exact body would join. */
export function cagedLadderPieceCount(fields: CagedLadderSolidFields): number {
  return cagedLadderPrisms(cagedLadderLayout(fields.height, fields)).length;
}

export function cagedLadderSolid(cad: OcctKernel, fields: CagedLadderSolidFields): ShapeHandle {
  return withSolidHandles(cad, (own) => buildCagedLadderSolid(cad, own, fields));
}

function buildCagedLadderSolid(cad: OcctKernel, own: OwnShape, fields: CagedLadderSolidFields): ShapeHandle {
  const layout = cagedLadderLayout(fields.height, fields);
  const { sx, sz, shift } = cagedLadderPlacement(layout, fields);
  const pieces: ShapeHandle[] = [];
  for (const piece of cagedLadderPrisms(layout)) {
    const rise = piece.y1 - piece.y0;
    if (rise <= TINY) continue;
    const face = "outline" in piece
      ? polygonFace(cad, own, piece.outline.map(({ x, z }) => ({ x: x * sx, y: piece.y0, z: (z - shift) * sz })))
      : hoopFace(cad, own, piece.hoop, piece.thickness, piece.y0, sx, sz, shift);
    if (face) pieces.push(own(cad.extrude(face, 0, rise, 0)));
  }
  return joined(cad, own, pieces, "caged ladder");
}
