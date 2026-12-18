import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { gratingPlatformLayout, type GratingPlatformBox, type GratingPlatformFields, type GratingPlatformLayout } from "@/lib/gratingPlatform";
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
 * true half ellipses. The grating's deck is one plate with the open cells between its bars cut out, which is the same
 * body as its frame and bars joined, made in one cut.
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
function polygonFace(cad: OcctKernel, points: Vec3[]) {
  const kept = points.filter((point, index) => {
    const before = points[(index + points.length - 1) % points.length];
    return Math.hypot(point.x - before.x, point.y - before.y, point.z - before.z) > TINY;
  });
  if (kept.length < 3) return null;
  return cad.makeFace(cad.makeWire(kept.map((point, index) => cad.makeLineEdge(point, kept[(index + 1) % kept.length]))));
}

/** The pieces joined into one body (several when some stand apart, as the mesh then has them). Throws when nothing is left. */
function joined(cad: OcctKernel, pieces: ShapeHandle[], what: string): ShapeHandle {
  if (!pieces.length) throw new Error(`The ${what} has no pieces`);
  const fused = cad.unifySameDomain(pieces.length === 1 ? pieces[0] : cad.fuseAll(pieces));
  const solids = cad.isSolid(fused) ? [fused] : cad.getSubShapes(fused, "solid");
  if (!solids.length) throw new Error(`The ${what} came out as no solid`);
  return solids.length === 1 ? solids[0] : cad.makeCompound(solids);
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

export function gratingPlatformSolid(cad: OcctKernel, fields: GratingPlatformSolidFields): ShapeHandle {
  const layout = gratingPlatformLayout(fields);
  const { sx, sy, sz } = gratingPlatformStretch(layout, fields);
  const s = layout.settings;
  const box = (plan: GratingPlatformBox, y0: number, y1: number) => {
    if (plan.x1 - plan.x0 <= TINY || plan.z1 - plan.z0 <= TINY || y1 - y0 <= TINY) return null;
    return cad.makeBoxFromCorners({ x: plan.x0 * sx, y: y0 * sy, z: plan.z0 * sz }, { x: plan.x1 * sx, y: y1 * sy, z: plan.z1 * sz });
  };
  const top = s.platformThickness;
  const deckPlan = { x0: -s.platformLength / 2, x1: s.platformLength / 2, z0: -s.platformWidth / 2, z1: s.platformWidth / 2 };
  let deck = box(deckPlan, 0, top);
  if (!deck) throw new Error("The grating platform has no deck");
  // The cells open through the deck, or for a relief down to its backing; the cutters run on past the top and below.
  const floor = layout.backing > 0 ? layout.backing : -1;
  const cutters = gratingCells(layout).map((cell) => box(cell, floor, top + 1)).filter((cutter): cutter is ShapeHandle => cutter !== null);
  if (cutters.length) deck = cad.cutAll(deck, cutters);
  const pieces: (ShapeHandle | null)[] = [deck];
  const rail = s.platformRailThickness;
  const crown = top + s.platformRailHeight;
  for (const run of layout.runs) {
    for (const post of run.posts) pieces.push(box(post, 0, crown));
    pieces.push(box(run.box, Math.max(0, crown - rail), crown));
    if (s.platformMidrail) {
      const middle = top + s.platformRailHeight / 2;
      pieces.push(box(run.box, Math.max(top, middle - rail / 2), Math.min(crown, middle + rail / 2)));
    }
    if (s.platformToePlate) pieces.push(box(run.box, 0, Math.min(crown, top + s.platformToeHeight)));
  }
  return joined(cad, pieces.filter((piece): piece is ShapeHandle => piece !== null), "grating platform");
}

export function entryStairsSolid(cad: OcctKernel, fields: EntryStairsSolidFields): ShapeHandle {
  const layout = entryStairsLayout(fields);
  const { sx, sy, sz, middle, shift } = entryStairsPlacement(layout, fields);
  const pieces: ShapeHandle[] = [];
  for (const prism of entryStairsPrisms(layout)) {
    const length = (prism.x1 - prism.x0) * sx;
    if (length <= TINY) continue;
    const face = polygonFace(cad, prism.profile.map(({ z, y }) => ({ x: (prism.x0 - middle) * sx, y: y * sy, z: (z - shift) * sz })));
    if (face) pieces.push(cad.extrude(face, length, 0, 0));
  }
  return joined(cad, pieces, "entry stairs");
}

/**
 * A hoop's band at height y as a face: its legs from the rails out to the wall side, and its round front a half ellipse
 * outside and one inside, as hoopOutline draws it in chords.
 */
function hoopFace(cad: OcctKernel, cage: NonNullable<CagedLadderLayout["cage"]>, thickness: number, y: number, sx: number, sz: number, shift: number) {
  const half = thickness / 2;
  const legZ = (Math.max(0, cage.legStart - half) - shift) * sz;
  const cz = (cage.arcStart - shift) * sz;
  const radii = (grow: number) => ({ rx: Math.max(0.01, cage.arcRadiusX + grow) * sx, rz: Math.max(0.01, cage.arcRadiusZ + grow) * sz });
  const outer = radii(half);
  const inner = radii(-half);
  const point = (x: number, z: number): Vec3 => ({ x, y, z });
  /** The front half of the ellipse of these radii about (0, cz), from -rx to rx. */
  const front = ({ rx, rz }: { rx: number; rz: number }) => rx >= rz
    ? cad.makeEllipseArc(point(0, cz), { x: 0, y: -1, z: 0 }, rx, rz, 0, Math.PI, { x: 1, y: 0, z: 0 })
    : cad.makeEllipseArc(point(0, cz), { x: 0, y: 1, z: 0 }, rz, rx, -Math.PI / 2, Math.PI / 2, { x: 0, y: 0, z: 1 });
  const edges: ShapeHandle[] = [];
  const line = (a: Vec3, b: Vec3) => {
    if (Math.hypot(a.x - b.x, a.z - b.z) > TINY) edges.push(cad.makeLineEdge(a, b));
  };
  line(point(-outer.rx, legZ), point(-outer.rx, cz));
  edges.push(front(outer));
  line(point(outer.rx, cz), point(outer.rx, legZ));
  line(point(outer.rx, legZ), point(inner.rx, legZ));
  line(point(inner.rx, legZ), point(inner.rx, cz));
  edges.push(front(inner));
  line(point(-inner.rx, cz), point(-inner.rx, legZ));
  line(point(-inner.rx, legZ), point(-outer.rx, legZ));
  return cad.makeFace(cad.makeWire(edges));
}

export function cagedLadderSolid(cad: OcctKernel, fields: CagedLadderSolidFields): ShapeHandle {
  const layout = cagedLadderLayout(fields.height, fields);
  const { sx, sz, shift } = cagedLadderPlacement(layout, fields);
  const pieces: ShapeHandle[] = [];
  for (const piece of cagedLadderPrisms(layout)) {
    const rise = piece.y1 - piece.y0;
    if (rise <= TINY) continue;
    const face = "outline" in piece
      ? polygonFace(cad, piece.outline.map(({ x, z }) => ({ x: x * sx, y: piece.y0, z: (z - shift) * sz })))
      : hoopFace(cad, piece.hoop, piece.thickness, piece.y0, sx, sz, shift);
    if (face) pieces.push(cad.extrude(face, 0, rise, 0));
  }
  return joined(cad, pieces, "caged ladder");
}
