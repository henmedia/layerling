import type { ChainFigure, ChainSolidPrim, CadModifierProfileLoop, CadModifierProfileSegment } from "@/lib/cadModifierTypes";
import type { ChainSlab, EnergyChainSpec } from "@/lib/energyChain";

/*
 * The energy chain's pieces as exact flat figures, slab by slab (lib/energyChain.ts names the slabs), in the print
 * frame: x along the chain, y across its height; a link's rear joint (its holes) at O = (0, 0), its front joint (its
 * pins) at Q = (P, 0). Every edge is a true line or arc, so the display mesh and the CAD body are one shape.
 * - The outer plates (S0, S6) are a D round about O, hollowed in front round the next link's round, with the edge the
 *   next link stops on at its largest bend.
 * - The inner plates (S2, S4) and the channel walls (S3) are round about Q; the link behind turns in them (its round
 *   and its body at the largest bend are cut away). The lower inner plate carries the beak in front of Q, and behind
 *   it the pocket the link before's beak turns in: the beak's two stops are the ends of that pocket.
 * - The thin layers (S1, S5) join a plate to the one beside it where both are, and not round the rear pin, where the
 *   outer plates come apart from the inner ones.
 * The end pieces' U brackets, screw holes, door grooves and the door are boxes and cylinders (chainPiecePrims).
 */

/** Builds a closed outline in the print frame; arcs turn counter-clockwise from a0 to a1 (degrees) or the other way. */
class Outline {
  private x0 = 0;
  private y0 = 0;
  private x = 0;
  private y = 0;
  private segments: CadModifierProfileSegment[] = [];

  constructor(x: number, y: number) {
    this.x0 = this.x = x;
    this.y0 = this.y = y;
  }

  line(x: number, y: number) {
    this.segments.push({ kind: "line", x, z: -y });
    this.x = x;
    this.y = y;
    return this;
  }

  /** An arc of the circle (cx, cy, r) from the angle a0 to a1 (degrees, counter-clockwise when a1 > a0), in pieces of 120 degrees at most. */
  arc(cx: number, cy: number, r: number, a0: number, a1: number): this {
    const parts = Math.ceil(Math.abs(a1 - a0) / 120 - 1e-9);
    if (parts > 1) {
      for (let i = 0; i < parts; i++) this.arc(cx, cy, r, a0 + ((a1 - a0) * i) / parts, a0 + ((a1 - a0) * (i + 1)) / parts);
      return this;
    }
    const rad = Math.PI / 180;
    const x = cx + r * Math.cos(a1 * rad);
    const y = cy + r * Math.sin(a1 * rad);
    // In the kernel's plane z is -y: an angle there is the negative of the print frame's.
    this.segments.push({ kind: "arc", x, z: -y, cx, cz: -cy, rx: r, rz: r, start: -a0 * rad, end: -a1 * rad });
    this.x = x;
    this.y = y;
    return this;
  }

  /** Closed with a line back to the start (left out when already there). */
  close(): ChainFigure {
    if (Math.hypot(this.x - this.x0, this.y - this.y0) > 1e-9) this.line(this.x0, this.y0);
    else {
      // Back at the start: the last piece ends exactly there.
      const last = this.segments[this.segments.length - 1];
      if (last.kind === "line") Object.assign(last, { x: this.x0, z: -this.y0 });
    }
    const loop: CadModifierProfileLoop = { x: this.x0, z: -this.y0, segments: this.segments };
    return { kind: "outline", loop };
  }
}

const deg = (radians: number) => (radians * 180) / Math.PI;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** A circle about (cx, cy). */
export function circle(cx: number, cy: number, r: number): ChainFigure {
  return new Outline(cx + r, cy).arc(cx, cy, r, 0, 180).arc(cx, cy, r, 180, 360).close();
}

/** A box, turned by `angle` degrees about (px, py); its sides x0..x1, y0..y1 measured in the turned frame. */
export function box(x0: number, x1: number, y0: number, y1: number, angle = 0, px = 0, py = 0): ChainFigure {
  const c = Math.cos(rad(angle)), s = Math.sin(rad(angle));
  const at = (x: number, y: number): [number, number] => [px + x * c - y * s, py + x * s + y * c];
  const corners = [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)];
  const outline = new Outline(...corners[0]);
  for (const corner of corners.slice(1)) outline.line(...corner);
  return outline.close();
}

/** A pie slice about (cx, cy): radius r, from the angle a0 to a1 (degrees, a1 > a0). */
export function sector(cx: number, cy: number, r: number, a0: number, a1: number): ChainFigure {
  const outline = new Outline(cx, cy).line(cx + r * Math.cos(rad(a0)), cy + r * Math.sin(rad(a0)));
  // Up to 120 degrees an arc, so none of them is ever a half circle or more.
  const parts = Math.max(1, Math.ceil((a1 - a0) / 120));
  for (let i = 0; i < parts; i++) outline.arc(cx, cy, r, a0 + ((a1 - a0) * i) / parts, a0 + ((a1 - a0) * (i + 1)) / parts);
  return outline.close();
}

const union = (...of: ChainFigure[]): ChainFigure => ({ kind: "union", of });
const cut = (from: ChainFigure, ...minus: ChainFigure[]): ChainFigure => ({ kind: "cut", from, minus });
const common = (...of: ChainFigure[]): ChainFigure => ({ kind: "common", of });

export type ChainPieceFigures = Record<ChainSlab, ChainFigure>;

/** A figure moved along x. */
export function movedFigure(figure: ChainFigure, dx: number): ChainFigure {
  switch (figure.kind) {
    case "outline":
      return {
        kind: "outline",
        loop: {
          x: figure.loop.x + dx,
          z: figure.loop.z,
          segments: figure.loop.segments.map((segment) =>
            segment.kind === "arc"
              ? { ...segment, x: segment.x + dx, cx: segment.cx + dx }
              : segment.kind === "bezier"
                ? { ...segment, x: segment.x + dx, controls: segment.controls.map((control) => ({ x: control.x + dx, z: control.z })) }
                : { ...segment, x: segment.x + dx },
          ),
        },
      };
    case "union":
      return { kind: "union", of: figure.of.map((part) => movedFigure(part, dx)) };
    case "common":
      return { kind: "common", of: figure.of.map((part) => movedFigure(part, dx)) };
    case "cut":
      return { kind: "cut", from: movedFigure(figure.from, dx), minus: figure.minus.map((part) => movedFigure(part, dx)) };
  }
}

/** A closed polygon through the points (print frame). */
export function polygon(points: Array<[number, number]>): ChainFigure {
  const outline = new Outline(...points[0]);
  for (const point of points.slice(1)) outline.line(...point);
  return outline.close();
}

type Pt = [number, number];
const turn = ([x, y]: Pt, degrees: number): Pt => {
  const c = Math.cos(rad(degrees)), s = Math.sin(rad(degrees));
  return [x * c - y * s, x * s + y * c];
};

/** The beak in its link's front-joint frame (u along the chain, v up), counter-clockwise; which of its edges is the top and which the slanted one. */
export function beakOutline(spec: EnergyChainSpec): { points: Pt[]; top: number; slant: number } {
  const th = rad(spec.beakAngle);
  const slant = (u: number) => (-spec.h / 2 + u * Math.sin(th)) / Math.cos(th);
  const u0 = (-spec.Ro * Math.cos(th) + spec.h / 2) / Math.sin(th);
  const { beakTip: tip, beakTop: top } = spec;
  // Clockwise as written: top-left, top-right, tip, (bottom), back down the slant.
  const cw: Pt[] = u0 > 0 ? [[0, top], [tip, top], [tip, slant(tip)], [u0, -spec.Ro], [0, -spec.Ro]] : [[0, top], [tip, top], [tip, slant(tip)], [0, slant(0)]];
  const points = cw.reverse();
  // Counter-clockwise now: find the top edge (both ends at v = top) and the slanted one (from the tip corner down).
  const n = points.length;
  let topEdge = -1, slantEdge = -1;
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % n];
    if (Math.abs(a[1] - top) < 1e-9 && Math.abs(b[1] - top) < 1e-9) topEdge = i;
    if (Math.abs(b[0] - tip) < 1e-9 && b[1] < top - 1e-9 && a[0] < tip - 1e-9) slantEdge = i;
  }
  return { points, top: topEdge, slant: slantEdge };
}

/** A convex polygon (counter-clockwise) grown outward, each edge by its own distance: the intersection of its edges' moved half-planes. */
function grownConvex(points: Pt[], distance: (edge: number) => number): Pt[] {
  let poly: Pt[] = [[-1e4, -1e4], [1e4, -1e4], [1e4, 1e4], [-1e4, 1e4]];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // Outward normal of a counter-clockwise edge: to its right.
    const nx = (b[1] - a[1]) / len, ny = -(b[0] - a[0]) / len;
    const c = nx * a[0] + ny * a[1] + distance(i);
    const side = (p: Pt) => c - (nx * p[0] + ny * p[1]);
    const next: Pt[] = [];
    for (let k = 0; k < poly.length; k++) {
      const p = poly[k], q = poly[(k + 1) % poly.length];
      const sp = side(p), sq = side(q);
      if (sp >= 0) next.push(p);
      if ((sp >= 0) !== (sq >= 0)) {
        const t = sp / (sp - sq);
        next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    poly = next;
  }
  return poly;
}

/**
 * The pocket the link before cuts for its beak, in this link's frame (the joint at O): the beak grown by the play
 * (by the stop's small gap along its slanted edge, not at all above its flat top), with a round of the play past its
 * tip's top corner, turned about O through every angle the joint takes from the preload to the largest bend. A convex
 * figure holding O turned about O sweeps exactly: itself at both ends of the turn, and the pie slice each corner draws
 * (the farthest point of the round too) - all true lines and arcs.
 */
export function beakPocket(spec: EnergyChainSpec): ChainFigure[] {
  const beak = beakOutline(spec);
  const grown = grownConvex(beak.points, (edge) => (edge === beak.top ? 0 : edge === beak.slant ? spec.stopGap : spec.play));
  const a0 = spec.preload, a1 = spec.beakAngle;
  const tipCorner: Pt = [spec.beakTip, spec.beakTop];
  const figures: ChainFigure[] = [];
  for (const angle of [a0, a1]) {
    figures.push(polygon(grown.map((point) => turn(point, -angle))));
    const [cx, cy] = turn(tipCorner, -angle);
    figures.push(sector(cx, cy, spec.play, -90 - angle, 90 - angle));
  }
  for (const point of grown) {
    const r = Math.hypot(point[0], point[1]);
    if (r < 1e-6) continue;
    const phi = deg(Math.atan2(point[1], point[0]));
    figures.push(sector(0, 0, r, phi - a1, phi - a0));
  }
  const far = Math.hypot(tipCorner[0], tipCorner[1]) + spec.play;
  const phi = deg(Math.atan2(tipCorner[1], tipCorner[0]));
  figures.push(sector(0, 0, far, phi - a1, phi - a0));
  return figures;
}

/** The beak where it stands on a link: in front of its front pin Q = (P, 0). */
function beakFigure(spec: EnergyChainSpec): ChainFigure {
  return polygon(beakOutline(spec).points.map(([u, v]) => [u + spec.P, v]));
}

/** An outer plate: the D round about O, hollowed in front round the next link's round, its stop edge, corners rounded. */
function outerPlate(spec: EnergyChainSpec): ChainFigure {
  const { P, Ro, play: p, rounding: r } = spec;
  const outline = new Outline(0, -Ro);
  const R = Ro + p;
  const bx = P - Math.sqrt((R + r) ** 2 - (Ro - r) ** 2);
  const toQ = deg(Math.atan2(Ro - r, P - bx));
  outline.line(bx, -Ro).arc(bx, -Ro + r, r, -90, toQ);
  const from = toQ - 180;
  const t = spec.th1;
  outline.arc(P, 0, R, from, 90 + t - 360);
  const tx = P + R * Math.cos(rad(90 + t)), ty = R * Math.sin(rad(90 + t));
  const edge = (Ro - ty) / Math.sin(rad(t));
  const half = Math.tan(rad(t / 2));
  const round = edge - r / half < 0.5 ? edge * half : r;
  const cy = Ro - round;
  const cx = tx + ((cy - ty) * Math.cos(rad(t)) - round) / Math.sin(rad(t));
  if (round === r) outline.line(cx + r * Math.sin(rad(t)), cy - r * Math.cos(rad(t)));
  outline.arc(cx, cy, round, t - 90, 90);
  outline.line(0, Ro).arc(0, 0, Ro, 90, 270);
  return outline.close();
}

/** The inner plates' outline from x0: square behind, round about the front pin Q. */
function innerFrom(spec: EnergyChainSpec, x0: number): ChainFigure {
  const { P, Ro } = spec;
  return new Outline(x0, -Ro).line(P, -Ro).arc(P, 0, Ro, -90, 90).line(x0, Ro).close();
}

/** What the link behind takes as it turns about O, a play wide: its round, its straight body at the largest bend. */
function behind(spec: EnergyChainSpec): ChainFigure[] {
  const { Ro, play: p } = spec;
  return [circle(0, 0, Ro + p), box(-3 * Ro, p, -(Ro + p), Ro + p, -spec.th1)];
}

export type ChainPieceKind = "link" | "start" | "end" | "door";

/**
 * The figures of a piece, slab by slab, in the print frame: a link (rear joint O at the origin, front joint Q at
 * (P, 0)); the pin end piece's link part (the front of a link with its beak and pins at Q, square behind at the U);
 * the hole end piece's link part (the rear of a link with its holes and the beak's pocket at O, square in front).
 */
export function chainPieceFigures(spec: EnergyChainSpec, piece: "link" | "start" | "end", windows: boolean): ChainPieceFigures {
  const { P, Ro, h } = spec;
  const hole = circle(0, 0, spec.pinD / 2 + spec.pinPlay);
  const channel = box(-4 * Ro, P + 4 * Ro, -h / 2, h / 2);
  const ring = circle(P, 0, spec.pinD / 2 + spec.pinPlay + spec.pinRing);
  const free = circle(0, 0, spec.free);
  if (piece === "link") {
    const inner = innerFrom(spec, 0);
    const back = behind(spec);
    const S0 = cut(outerPlate(spec), hole);
    const S2 = cut(union(inner, beakFigure(spec)), ...back, ...beakPocket(spec));
    const S3 = cut(inner, channel, ...back, ...(windows ? [box(spec.window[0], spec.window[1], -2 * Ro, 2 * Ro)] : []));
    const S4 = cut(union(common(inner, box(-4 * Ro, P + spec.topPlateEnd, -2 * Ro, 2 * Ro)), ring), ...back);
    return { S0, S1: cut(common(S0, S2), free), S2, S3, S4, S5: cut(common(S0, S4), free), S6: S0 };
  }
  if (piece === "start") {
    const xc = P - Ro - spec.end.gap;
    // Reaches a hundredth into the U, so the two fuse.
    const inner = innerFrom(spec, xc - 0.01);
    const S0 = common(outerPlate(spec), box(xc - 0.01, P + 4 * Ro, -2 * Ro, 2 * Ro));
    const S2 = union(inner, beakFigure(spec));
    const S3 = cut(inner, channel);
    const S4 = union(common(inner, box(-4 * Ro, P + spec.topPlateEnd, -2 * Ro, 2 * Ro)), ring);
    return { S0, S1: common(S0, S2), S2, S3, S4, S5: common(S0, S4), S6: S0 };
  }
  const xc = Ro + spec.end.gap;
  const back = behind(spec);
  const square = box(0, xc + 0.01, -Ro, Ro);
  const plate = cut(new Outline(xc + 0.01, -Ro).line(0, -Ro).arc(0, 0, Ro, 270, 90).line(xc + 0.01, Ro).close(), hole);
  const S2 = cut(square, ...back, ...beakPocket(spec));
  const S3 = cut(square, channel, ...back);
  const S4 = cut(square, ...back);
  return { S0: plate, S1: cut(common(plate, S2), free), S2, S3, S4, S5: cut(common(plate, S4), free), S6: plate };
}



/**
 * An end piece's U bracket (`add`, hollowed by `addCut` on its own), its screw holes and the door's rail grooves (`cut`,
 * from the whole piece); or the door (its U box, hollowed, then its rails, `last`).
 */
export function chainPiecePrims(spec: EnergyChainSpec, piece: ChainPieceKind): { add: ChainSolidPrim[]; addCut: ChainSolidPrim[]; cut: ChainSolidPrim[]; last: ChainSolidPrim[] } {
  const e = spec.end;
  const { Ro, W } = spec;
  if (piece === "link") return { add: [], addCut: [], cut: [], last: [] };
  // The U's chain end (xc) and free end (xf); `s` points from the free end to the chain.
  const xc = piece === "start" ? spec.P - Ro - e.gap : piece === "end" ? Ro + e.gap : 0;
  const xf = piece === "start" ? xc - e.length : xc + e.length;
  const s = xf < xc ? 1 : -1;
  const a = Math.min(xc, xf), b = Math.max(xc, xf);
  const doorX0 = Math.min(xf, xf + s * e.doorLength), doorX1 = Math.max(xf, xf + s * e.doorLength);
  if (piece === "door") {
    // The door in its place on the pin end piece; it is laid out on its own on the plate.
    const rails: ChainSolidPrim[] = e.railZ.map((z) => ({ kind: "cylinder", axis: "x", base: [doorX0, e.railY, z], length: doorX1 - doorX0, r0: e.rail, r1: e.rail }));
    return {
      add: [{ kind: "box", min: [doorX0, e.doorBack, -e.doorOut], max: [doorX1, e.doorLegs, W + e.doorOut] }],
      addCut: [{ kind: "box", min: [doorX0 - 1, e.doorBackIn, -e.doorIn], max: [doorX1 + 1, e.doorLegs + 1, W + e.doorIn] }],
      cut: [],
      // The rails go on after the U is hollowed: they stand out of its legs into it.
      last: rails,
    };
  }
  const add: ChainSolidPrim[] = [{ kind: "box", min: [a, -Ro, 0], max: [b, Ro, W] }];
  // The U is hollowed on its own; the link part it joins keeps its plates.
  const addCut: ChainSolidPrim[] = [{ kind: "box", min: [a - 1, -Ro - 1, e.wallLow], max: [b + 1, e.baseY0, W - e.topWall] }];
  const cuts: ChainSolidPrim[] = [];
  const depth = (e.head - e.hole) / 2;
  for (const dx of e.holeDx) {
    const x = xc - s * dx;
    for (const z of e.holeZ) {
      cuts.push({ kind: "cylinder", axis: "y", base: [x, e.baseY0 - 1, z], length: Ro - e.baseY0 + 2, r0: e.hole / 2, r1: e.hole / 2 });
      // The countersink opens on the U's inside (the base's -y face).
      cuts.push({ kind: "cylinder", axis: "y", base: [x, e.baseY0 - 0.001, z], length: depth + 0.001, r0: e.head / 2, r1: e.hole / 2 });
    }
  }
  // The door's rails run in these grooves, from past the free end in as far as the door reaches.
  const g0 = Math.min(xf - s, xf + s * e.doorLength), g1 = Math.max(xf - s, xf + s * e.doorLength);
  for (const z of e.railZ) cuts.push({ kind: "cylinder", axis: "x", base: [g0, e.railY, z], length: g1 - g0, r0: e.groove, r1: e.groove });
  return { add, addCut, cut: cuts, last: [] };
}
