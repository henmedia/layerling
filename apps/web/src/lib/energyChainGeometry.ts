import type { CrossSection, Manifold, ManifoldToplevel } from "manifold-3d";
import type { CadModifierEnergyChainPart, ChainFigure, ChainSolidPrim } from "@/lib/cadModifierTypes";
import { CHAIN_SLABS, energyChainSpiral, type EnergyChainSpec } from "@/lib/energyChain";
import { chainPieceFigures, chainPiecePrims, movedFigure, type ChainPieceFigures, type ChainPieceKind } from "@/lib/energyChainShapes";

/*
 * The energy chain's solids in the print frame (x along the chain, y across its height, z across its width, 0 on
 * the bed): seven slabs (lib/energyChain.ts names them), each a flat figure of exact parts (lib/energyChainShapes.ts
 * works them out) pushed up onto the one below, the pins, and the end pieces' brackets and the door, boxes and
 * cylinders. The display mesh draws the figures' arcs finely; the CAD kernel builds the very same figures with true
 * arcs (lib/energyChainSolid.ts), so the two are one shape.
 */

/** The display mesh draws an arc with a point every this many degrees. */
const ARC_STEP = 2;
const SEG = 64;

export type { ChainPieceKind };

/** Every WebAssembly object made while building, deleted together at the end. */
class Scope {
  private made: Array<{ delete(): void }> = [];
  keep<T extends { delete(): void }>(value: T): T {
    this.made.push(value);
    return value;
  }
  dispose() {
    for (const value of new Set(this.made)) value.delete();
    this.made = [];
  }
}

/** A figure as the 2D kernel's cross-section, its arcs drawn a point every ARC_STEP degrees. */
function crossSectionOf(runtime: ManifoldToplevel, scope: Scope, figure: ChainFigure): CrossSection {
  const { CrossSection } = runtime;
  const k = <T extends { delete(): void }>(value: T) => scope.keep(value);
  const empty = () => {
    const square = k(CrossSection.square([1, 1]));
    return k(square.subtract(square));
  };
  switch (figure.kind) {
    case "outline": {
      // In the kernel's plane z is -y.
      const { loop } = figure;
      const points: Array<[number, number]> = [[loop.x, -loop.z]];
      for (const segment of loop.segments) {
        if (segment.kind === "arc") {
          const steps = Math.max(2, Math.ceil(Math.abs(segment.end - segment.start) / ((ARC_STEP * Math.PI) / 180)));
          for (let i = 1; i <= steps; i++) {
            const t = segment.start + ((segment.end - segment.start) * i) / steps;
            points.push([segment.cx + segment.rx * Math.cos(t), -(segment.cz + segment.rz * Math.sin(t))]);
          }
        } else {
          points.push([segment.x, -segment.z]);
        }
      }
      if (Math.hypot(points[0][0] - points[points.length - 1][0], points[0][1] - points[points.length - 1][1]) < 1e-9) points.pop();
      const area = points.reduce((sum, [x, y], i) => sum + x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * y, 0);
      if (area < 0) points.reverse();
      return k(new CrossSection([points], "Positive"));
    }
    case "union": {
      const parts = figure.of.map((part) => crossSectionOf(runtime, scope, part)).filter((part) => !part.isEmpty());
      return parts.length ? k(CrossSection.union(parts)) : empty();
    }
    case "common":
      return figure.of.map((part) => crossSectionOf(runtime, scope, part)).reduce((a, b) => k(a.intersect(b)));
    case "cut": {
      const from = crossSectionOf(runtime, scope, figure.from);
      const minus = figure.minus.map((part) => crossSectionOf(runtime, scope, part)).filter((part) => !part.isEmpty());
      return minus.length ? k(from.subtract(k(CrossSection.union(minus)))) : from;
    }
  }
}

/** A pin standing along z from z0 to z1, its free end at z1 (`tip` +1) or z0 (-1): chamfered all round, cut flat on its front (+x) at the spec's angle to the plate's face. */
export type ChainPin = { x: number; r: number; z0: number; z1: number; tip: 1 | -1 };

function pinSolid(runtime: ManifoldToplevel, scope: Scope, spec: EnergyChainSpec, at: ChainPin): Manifold {
  const { Manifold } = runtime;
  const k = <T extends { delete(): void }>(value: T) => scope.keep(value);
  const length = at.z1 - at.z0;
  const r = at.r;
  const tz = spec.tipChamferZ;
  const body = k(Manifold.union([k(Manifold.cylinder(length - tz, r, r, SEG)), k(k(Manifold.cylinder(tz, r, r - spec.tipChamferR, SEG)).translate([0, 0, length - tz]))]));
  // The flat: flatDepth deep at the pin's front edge, at flatAngle to the end face; kept where z <= L - k (x - x0).
  const slope = Math.tan((spec.flatAngle * Math.PI) / 180);
  const x0 = r - spec.flatDepth / slope;
  const norm = Math.hypot(slope, 1);
  const cut = k(body.trimByPlane([-slope / norm, 0, -1 / norm], -(length + x0 * slope) / norm));
  const placed = at.tip > 0 ? k(cut.translate([0, 0, at.z0])) : k(k(cut.mirror([0, 0, 1])).translate([0, 0, at.z1]));
  return k(placed.translate([at.x, 0, 0]));
}

function primSolid(runtime: ManifoldToplevel, scope: Scope, prim: ChainSolidPrim): Manifold {
  const { Manifold } = runtime;
  const k = <T extends { delete(): void }>(value: T) => scope.keep(value);
  if (prim.kind === "box") {
    const size: [number, number, number] = [prim.max[0] - prim.min[0], prim.max[1] - prim.min[1], prim.max[2] - prim.min[2]];
    return k(k(Manifold.cube(size)).translate(prim.min));
  }
  const along = k(Manifold.cylinder(prim.length, prim.r0, prim.r1, SEG));
  const turned = prim.axis === "z" ? along : prim.axis === "x" ? k(along.rotate([0, 90, 0])) : k(along.rotate([-90, 0, 0]));
  return k(turned.translate(prim.base));
}

/** The slabs' figures pushed up one onto another. */
function extrude(runtime: ManifoldToplevel, scope: Scope, spec: EnergyChainSpec, figures: ChainPieceFigures): Manifold {
  const solids = CHAIN_SLABS.map((slab) => {
    const [z0, z1] = spec.z[slab];
    // Sampled arcs leave hairline slivers where a fillet meets its edges; only real areas stay.
    const pieces = scope.keep(crossSectionOf(runtime, scope, figures[slab])).decompose().map((part) => scope.keep(part)).filter((part) => part.area() > 1e-3);
    if (!pieces.length) return null;
    const section = scope.keep(runtime.CrossSection.compose(pieces));
    // Each slab reaches a micrometre into the one below it, so touching slabs always fuse.
    const bottom = z0 > 0 ? z0 - 0.001 : z0;
    return scope.keep(scope.keep(section.extrude(z1 - bottom)).translate([0, 0, bottom]));
  }).filter((solid): solid is Manifold => solid !== null);
  return scope.keep(runtime.Manifold.union(solids));
}

function positionsOf(solid: Manifold): Float32Array {
  const mesh = solid.getMesh();
  const out = new Float32Array(mesh.triVerts.length * 3);
  const stride = mesh.numProp;
  for (let i = 0; i < mesh.triVerts.length; i++) {
    const v = mesh.triVerts[i] * stride;
    out[i * 3] = mesh.vertProperties[v];
    out[i * 3 + 1] = mesh.vertProperties[v + 1];
    out[i * 3 + 2] = mesh.vertProperties[v + 2];
  }
  return out;
}

/** The convex outline of a piece seen from above (counter-clockwise). */
function hullOf(positions: Float32Array): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  for (let i = 0; i < positions.length; i += 3) points.push([positions[i], positions[i + 1]]);
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [];
  for (const p of points) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Array<[number, number]> = [];
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

export type ChainPieces = {
  /** Triangles in the print frame: a link with its rear joint at the origin; the pin end piece with its pins at the origin; the hole end piece with its holes at the origin; the door from x = 0 to its length. */
  meshes: Record<ChainPieceKind, Float32Array>;
  hulls: Record<ChainPieceKind, Array<[number, number]>>;
  /** Each piece for the CAD kernel, in the same frame (no key or placement yet). */
  exact: Record<ChainPieceKind, Omit<CadModifierEnergyChainPart, "key" | "transform" | "expected">>;
};

const resolved = new Map<string, ChainPieces>();

/** The pieces of this spec now, made already or made here with the runtime given; null when neither (the 2D kernel not loaded yet). */
export function energyChainPiecesNow(runtime: ManifoldToplevel | null, spec: EnergyChainSpec, windows: boolean): ChainPieces | null {
  const key = JSON.stringify([spec, windows]);
  const known = resolved.get(key);
  if (known) return known;
  if (!runtime) return null;
  const pieces = buildPieces(runtime, spec, windows);
  resolved.set(key, pieces);
  if (resolved.size > 6) resolved.delete(resolved.keys().next().value!);
  return pieces;
}

/** The link, the two end pieces and the door of a chain of this spec, made once and kept for the session. */
export async function energyChainPieces(runtime: ManifoldToplevel, spec: EnergyChainSpec, windows: boolean): Promise<ChainPieces> {
  return energyChainPiecesNow(runtime, spec, windows)!;
}

/** Moves a primitive along x. */
function movedPrim(prim: ChainSolidPrim, dx: number): ChainSolidPrim {
  return prim.kind === "box"
    ? { ...prim, min: [prim.min[0] + dx, prim.min[1], prim.min[2]], max: [prim.max[0] + dx, prim.max[1], prim.max[2]] }
    : { ...prim, base: [prim.base[0] + dx, prim.base[1], prim.base[2]] };
}

type ChainPiecePlan = { figures?: ChainPieceFigures; pins: ChainPin[]; prims: ReturnType<typeof chainPiecePrims>; dx: number };

/** What each piece is made of: its outlines, pins and primitives, and how far it moves into its own frame. */
function piecePlans(spec: EnergyChainSpec, windows: boolean): Record<ChainPieceKind, ChainPiecePlan> {
  const pins: ChainPin[] = [
    // The lower pin stands on the bed in the next link's hole, the upper one reaches the top.
    { x: spec.P, r: spec.pinD / 2, z0: 0, z1: spec.z.S2[0] + 0.01, tip: -1 },
    { x: spec.P, r: spec.pinD / 2, z0: spec.z.S4[1] - 0.01, z1: spec.W, tip: 1 },
  ];
  const door = chainPiecePrims(spec, "door");
  const doorX0 = (door.add[0] as Extract<ChainSolidPrim, { kind: "box" }>).min[0];
  return {
    link: { figures: chainPieceFigures(spec, "link", windows), pins, prims: chainPiecePrims(spec, "link"), dx: 0 },
    start: { figures: chainPieceFigures(spec, "start", false), pins, prims: chainPiecePrims(spec, "start"), dx: -spec.P },
    end: { figures: chainPieceFigures(spec, "end", false), pins: [], prims: chainPiecePrims(spec, "end"), dx: 0 },
    door: { pins: [], prims: door, dx: -doorX0 },
  };
}

/** One piece for the CAD kernel. It needs no 2D kernel, so the exact body is there before Manifold has loaded. */
export function energyChainExactPiece(spec: EnergyChainSpec, windows: boolean, piece: ChainPieceKind): ChainPieces["exact"][ChainPieceKind] {
  const { figures, pins, prims, dx } = piecePlans(spec, windows)[piece];
  return {
    layers: figures ? CHAIN_SLABS.map((slab) => ({ y0: spec.z[slab][0], y1: spec.z[slab][1], figure: dx ? movedFigure(figures[slab], dx) : figures[slab] })) : [],
    pins: pins.map((at) => ({ x: at.x + dx, radius: at.r, y0: at.z0, y1: at.z1, tip: at.tip, tipChamfer: spec.tipChamferR, tipChamferAlong: spec.tipChamferZ, flatDepth: spec.flatDepth, flatAngle: spec.flatAngle })),
    add: prims.add.map((prim) => movedPrim(prim, dx)),
    addCut: prims.addCut.map((prim) => movedPrim(prim, dx)),
    cut: prims.cut.map((prim) => movedPrim(prim, dx)),
    last: prims.last.map((prim) => movedPrim(prim, dx)),
  };
}

function buildPieces(runtime: ManifoldToplevel, spec: EnergyChainSpec, windows: boolean): ChainPieces {
  const scope = new Scope();
  try {
    const plan = piecePlans(spec, windows);
    const meshes = {} as Record<ChainPieceKind, Float32Array>;
    const hulls = {} as Record<ChainPieceKind, Array<[number, number]>>;
    const exact = {} as ChainPieces["exact"];
    for (const piece of ["link", "start", "end", "door"] as const) {
      const { figures, pins: piecePins, prims, dx } = plan[piece];
      const adds: Manifold[] = [];
      if (figures) adds.push(extrude(runtime, scope, spec, figures));
      for (const at of piecePins) adds.push(pinSolid(runtime, scope, spec, at));
      const all = (prims: ChainSolidPrim[]) => scope.keep(runtime.Manifold.union(prims.map((prim) => primSolid(runtime, scope, prim))));
      if (prims.add.length) adds.push(prims.addCut.length ? scope.keep(all(prims.add).subtract(all(prims.addCut))) : all(prims.add));
      let solid = scope.keep(runtime.Manifold.union(adds));
      if (prims.cut.length) solid = scope.keep(solid.subtract(all(prims.cut)));
      if (prims.last.length) solid = scope.keep(solid.add(all(prims.last)));
      if (dx) solid = scope.keep(solid.translate([dx, 0, 0]));
      meshes[piece] = positionsOf(solid);
      hulls[piece] = hullOf(meshes[piece]);
      exact[piece] = energyChainExactPiece(spec, windows, piece);
    }
    return { meshes, hulls, exact };
  } finally {
    scope.dispose();
  }
}

/**
 * One piece where it lies on the plate: the piece, its joint's place and its turn (degrees, about z). The door
 * stands on its end (`upright`): its length up, its U lying on the plate.
 */
export type ChainPlacement = { piece: ChainPieceKind; x: number; y: number; angle: number; upright?: boolean };

/** A piece's point (print frame) where the placement puts it. */
function placePoint(spec: EnergyChainSpec, x: number, y: number, z: number, place: ChainPlacement, cos: number, sin: number): [number, number, number] {
  const px = place.upright ? z : x;
  const pz = place.upright ? spec.end.doorLength - x : z;
  return [px * cos - y * sin + place.x, px * sin + y * cos + place.y, pz];
}

/** A piece's triangles where the placement puts them, in the print frame (z up from the plate). */
export function placedChainPiece(spec: EnergyChainSpec, source: Float32Array, place: ChainPlacement): Float32Array {
  const angle = (place.angle * Math.PI) / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const out = new Float32Array(source.length);
  for (let i = 0; i < source.length; i += 3) {
    const [x, y, z] = placePoint(spec, source[i], source[i + 1], source[i + 2], place, cos, sin);
    out[i] = x;
    out[i + 1] = y;
    out[i + 2] = z;
  }
  return out;
}

/** The gap left between a door and anything else on the plate. */
const GAP = 3;

/** Whether two convex polygons overlap (or come nearer than `gap`), by their separating axes. */
function overlaps(a: Array<[number, number]>, b: Array<[number, number]>, gap: number) {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const nx = q[1] - p[1], ny = p[0] - q[0];
      const len = Math.hypot(nx, ny) || 1;
      const project = (points: Array<[number, number]>) => points.map(([x, y]) => (x * nx + y * ny) / len);
      const pa = project(a), pb = project(b);
      if (Math.max(...pa) + gap <= Math.min(...pb) || Math.max(...pb) + gap <= Math.min(...pa)) return false;
    }
  }
  return true;
}

export type ChainLayout = { placements: ChainPlacement[]; width: number; depth: number };

/**
 * Where every piece lies when printed: the links on the spiral, the pin end piece before the first one turned in
 * towards the free middle, the hole end piece after the last one turned out; the two doors standing on their ends
 * beside the spiral, or where the plate has room for them in its corners when beside would not fit.
 */
export function energyChainLayout(spec: EnergyChainSpec, count: number, ends: boolean, hulls: ChainPieces["hulls"], plate: { width: number; depth: number }): ChainLayout {
  const placements: ChainPlacement[] = [];
  const pins = energyChainSpiral(spec, count, ends);
  const angles: number[] = [];
  for (let i = 0; i < count; i++) {
    const [x0, y0] = pins[i];
    const [x1, y1] = pins[i + 1];
    const angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
    angles.push(angle);
    placements.push({ piece: "link", x: x0, y: y0, angle });
  }
  if (ends) {
    placements.push({ piece: "start", x: pins[0][0], y: pins[0][1], angle: angles[0] - spec.end.startTurn });
    placements.push({ piece: "end", x: pins[count][0], y: pins[count][1], angle: angles[count - 1] + spec.end.endTurn });
  }
  const outlineOf = (place: ChainPlacement) => {
    const angle = (place.angle * Math.PI) / 180;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    // The door's outline from above, standing: its U across (z, y).
    const hull = place.upright ? doorFootprint(spec) : hulls[place.piece];
    return hull.map(([x, y]) => [x * cos - y * sin + place.x, x * sin + y * cos + place.y] as [number, number]);
  };
  const taken = placements.map(outlineOf);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const outline of taken) for (const [x, y] of outline) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  if (ends) {
    const foot = doorFootprint(spec);
    const fw = foot[1][0] - foot[0][0], fd = foot[2][1] - foot[1][1];
    const at = (x: number, y: number, turned: boolean): ChainPlacement =>
      // The footprint's corner (min) put at (x, y); turned a quarter, its width and depth change places.
      turned
        ? { piece: "door", x: x + fd + foot[0][1], y: y - foot[0][0], angle: 90, upright: true }
        : { piece: "door", x: x - foot[0][0], y: y - foot[0][1], angle: 0, upright: true };
    let doors: ChainPlacement[] | null = null;
    // Beside the spiral on its right, one above the other, when that stays on the plate.
    if (maxX - minX + GAP + fw <= plate.width && Math.max(maxY - minY, 2 * fd + GAP) <= plate.depth) {
      doors = [at(maxX + GAP, minY, false), at(maxX + GAP, minY + fd + GAP, false)];
    } else {
      // Otherwise where the plate round the spiral's middle has room: the free spots nearest its corners first.
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      const x0 = cx - plate.width / 2 + 1, x1 = cx + plate.width / 2 - 1, y0 = cy - plate.depth / 2 + 1, y1 = cy + plate.depth / 2 - 1;
      const boxes = taken.map((outline) => boxOf(outline));
      const isFree = (place: ChainPlacement, others: Array<Array<[number, number]>>) => {
        const outline = outlineOf(place);
        const [ax0, ay0, ax1, ay1] = boxOf(outline);
        return taken.every((other, i) => {
          const [bx0, by0, bx1, by1] = boxes[i];
          return ax1 + GAP <= bx0 || bx1 + GAP <= ax0 || ay1 + GAP <= by0 || by1 + GAP <= ay0 || !overlaps(outline, other, GAP);
        }) && others.every((other) => !overlaps(outline, other, GAP));
      };
      const spots: Array<{ place: ChainPlacement; reach: number }> = [];
      const step = 4;
      for (const turned of [false, true]) {
        const w = turned ? fd : fw, d = turned ? fw : fd;
        for (let x = x0; x <= x1 - w + 1e-9; x += step) {
          for (let y = y0; y <= y1 - d + 1e-9; y += step) {
            // Far from the middle first: the corners.
            spots.push({ place: at(x, y, turned), reach: Math.hypot(x + w / 2 - cx, y + d / 2 - cy) });
          }
        }
      }
      spots.sort((p, q) => q.reach - p.reach);
      const first = spots.find((spot) => isFree(spot.place, []));
      const second = first ? spots.find((spot) => spot !== first && isFree(spot.place, [outlineOf(first.place)])) : undefined;
      if (first && second) doors = [first.place, second.place];
      doors ??= [at(maxX + GAP, minY, false), at(maxX + GAP, minY + fd + GAP, false)];
    }
    for (const door of doors) {
      placements.push(door);
      for (const [x, y] of outlineOf(door)) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
  }
  return { placements, width: maxX - minX, depth: maxY - minY };
}

function boxOf(outline: Array<[number, number]>): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of outline) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return [x0, y0, x1, y1];
}

/** The door standing on its end, seen from above: x across the chain's width, y across its height (counter-clockwise). */
function doorFootprint(spec: EnergyChainSpec): Array<[number, number]> {
  const e = spec.end;
  const x0 = -e.doorOut, x1 = spec.W + e.doorOut, y0 = e.doorBack, y1 = e.doorLegs;
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}
