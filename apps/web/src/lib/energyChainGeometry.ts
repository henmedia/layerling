import type { CrossSection, Manifold, ManifoldToplevel } from "manifold-3d";
import type { CadModifierEnergyChainPart, ChainFigure, ChainSolidPrim } from "@/lib/cadModifierTypes";
import { CHAIN_SLABS, energyChainSpiral, type EnergyChainSpec } from "@/lib/energyChain";
import { chainPieceFigures, chainPiecePrims, movedFigure, type ChainPieceFigures, type ChainPieceKind } from "@/lib/energyChainShapes";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";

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
function crossSectionOf(runtime: ManifoldToplevel, scope: Scope, figure: ChainFigure, memo: Map<ChainFigure, CrossSection>): CrossSection {
  const cached = memo.get(figure);
  if (cached) return cached;
  const { CrossSection } = runtime;
  const k = <T extends { delete(): void }>(value: T) => scope.keep(value);
  const empty = () => {
    const square = k(CrossSection.square([1, 1]));
    return k(square.subtract(square));
  };
  let result: CrossSection;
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
      result = k(new CrossSection([points], "Positive"));
      break;
    }
    case "union": {
      const parts = figure.of.map((part) => crossSectionOf(runtime, scope, part, memo)).filter((part) => !part.isEmpty());
      result = parts.length ? k(CrossSection.union(parts)) : empty();
      break;
    }
    case "common":
      result = figure.of.map((part) => crossSectionOf(runtime, scope, part, memo)).reduce((a, b) => k(a.intersect(b)));
      break;
    case "cut": {
      const from = crossSectionOf(runtime, scope, figure.from, memo);
      const minus = figure.minus.map((part) => crossSectionOf(runtime, scope, part, memo)).filter((part) => !part.isEmpty());
      result = minus.length ? k(from.subtract(k(CrossSection.union(minus)))) : from;
      break;
    }
  }
  memo.set(figure, result);
  return result;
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
  const memo = new Map<ChainFigure, CrossSection>();
  const solids = CHAIN_SLABS.map((slab) => {
    const [z0, z1] = spec.z[slab];
    // Sampled arcs leave hairline slivers where a fillet meets its edges; only real areas stay.
    const pieces = scope.keep(crossSectionOf(runtime, scope, figures[slab], memo)).decompose().map((part) => scope.keep(part)).filter((part) => part.area() > 1e-3);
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

const RESOLVED_CACHE_SIZE = 6;
const RESOLVED_CACHE_BYTES = 96 * 1024 * 1024;
const resolved = new Map<string, ChainPieces>();

export function clearEnergyChainGeometryCache() {
  resolved.clear();
}
registerSessionCacheCleanup(clearEnergyChainGeometryCache);

function chainPiecesBytes(pieces: ChainPieces) {
  return pieces.meshes.link.byteLength + pieces.meshes.start.byteLength + pieces.meshes.end.byteLength + pieces.meshes.door.byteLength;
}

/** The pieces of this spec now, made already or made here with the runtime given; null when neither (the 2D kernel not loaded yet). */
export function energyChainPiecesNow(runtime: ManifoldToplevel | null, spec: EnergyChainSpec, windows: boolean): ChainPieces | null {
  const key = JSON.stringify([spec, windows]);
  const known = resolved.get(key);
  if (known) {
    resolved.delete(key);
    resolved.set(key, known);
    return known;
  }
  if (!runtime) return null;
  const pieces = buildPieces(runtime, spec, windows);
  resolved.set(key, pieces);
  trimByteLru(resolved, RESOLVED_CACHE_SIZE, RESOLVED_CACHE_BYTES, chainPiecesBytes);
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

/** What one piece is made of: its outlines, pins and primitives, and how far it moves into its own frame. */
function piecePlan(spec: EnergyChainSpec, windows: boolean, piece: ChainPieceKind): ChainPiecePlan {
  if (piece === "door") {
    const door = chainPiecePrims(spec, "door");
    const doorX0 = (door.add[0] as Extract<ChainSolidPrim, { kind: "box" }>).min[0];
    return { pins: [], prims: door, dx: -doorX0 };
  }
  if (piece === "end") {
    return { figures: chainPieceFigures(spec, "end", false), pins: [], prims: chainPiecePrims(spec, "end"), dx: 0 };
  }
  const pins: ChainPin[] = [
    // The lower pin stands on the bed in the next link's hole, the upper one reaches the top.
    { x: spec.P, r: spec.pinD / 2, z0: 0, z1: spec.z.S2[0] + 0.01, tip: -1 },
    { x: spec.P, r: spec.pinD / 2, z0: spec.z.S4[1] - 0.01, z1: spec.W, tip: 1 },
  ];
  if (piece === "start") {
    return { figures: chainPieceFigures(spec, "start", false), pins, prims: chainPiecePrims(spec, "start"), dx: -spec.P };
  }
  return { figures: chainPieceFigures(spec, "link", windows), pins, prims: chainPiecePrims(spec, "link"), dx: 0 };
}

/** One piece for the CAD kernel. It needs no 2D kernel, so the exact body is there before Manifold has loaded. */
export function energyChainExactPiece(spec: EnergyChainSpec, windows: boolean, piece: ChainPieceKind): ChainPieces["exact"][ChainPieceKind] {
  const { figures, pins, prims, dx } = piecePlan(spec, windows, piece);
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
    const meshes = {} as Record<ChainPieceKind, Float32Array>;
    const hulls = {} as Record<ChainPieceKind, Array<[number, number]>>;
    const exact = {} as ChainPieces["exact"];
    for (const piece of ["link", "start", "end", "door"] as const) {
      const { figures, pins: piecePins, prims, dx } = piecePlan(spec, windows, piece);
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
      exact[piece] = {
        layers: figures ? CHAIN_SLABS.map((slab) => ({ y0: spec.z[slab][0], y1: spec.z[slab][1], figure: dx ? movedFigure(figures[slab], dx) : figures[slab] })) : [],
        pins: piecePins.map((at) => ({ x: at.x + dx, radius: at.r, y0: at.z0, y1: at.z1, tip: at.tip, tipChamfer: spec.tipChamferR, tipChamferAlong: spec.tipChamferZ, flatDepth: spec.flatDepth, flatAngle: spec.flatAngle })),
        add: prims.add.map((prim) => movedPrim(prim, dx)),
        addCut: prims.addCut.map((prim) => movedPrim(prim, dx)),
        cut: prims.cut.map((prim) => movedPrim(prim, dx)),
        last: prims.last.map((prim) => movedPrim(prim, dx)),
      };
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

/** A piece's triangles where the placement puts them, in the print frame (z up from the plate). */
export function placedChainPiece(spec: EnergyChainSpec, source: Float32Array, place: ChainPlacement): Float32Array {
  const angle = (place.angle * Math.PI) / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const out = new Float32Array(source.length);
  const tx = place.x, ty = place.y;
  if (place.upright) {
    const doorLength = spec.end.doorLength;
    for (let i = 0; i < source.length; i += 3) {
      const x = source[i], y = source[i + 1], z = source[i + 2];
      out[i] = z * cos - y * sin + tx;
      out[i + 1] = z * sin + y * cos + ty;
      out[i + 2] = doorLength - x;
    }
  } else {
    for (let i = 0; i < source.length; i += 3) {
      const x = source[i], y = source[i + 1];
      out[i] = x * cos - y * sin + tx;
      out[i + 1] = x * sin + y * cos + ty;
      out[i + 2] = source[i + 2];
    }
  }
  return out;
}

/** The gap left between a door and anything else on the plate. */
const GAP = 3;

type PreparedPoly = {
  xs: Float64Array;
  ys: Float64Array;
  /** Precomputed separating axes of this polygon: nx, ny, len, minProj, maxProj (5 floats per edge). */
  axes: Float64Array;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

/** Precomputes a polygon's vertices and separating-axis intervals so SAT checks allocate nothing per test. */
function preparePoly(poly: Array<[number, number]>, minX: number, minY: number, maxX: number, maxY: number): PreparedPoly {
  const n = poly.length;
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    xs[i] = poly[i][0];
    ys[i] = poly[i][1];
  }
  const axes = new Float64Array(n * 5);
  let ao = 0;
  for (let i = 0; i < n; i++) {
    const next = i + 1 < n ? i + 1 : 0;
    const nx = ys[next] - ys[i];
    const ny = xs[i] - xs[next];
    if (nx === 0 && ny === 0) continue;
    const len = Math.hypot(nx, ny) || 1;
    let bMin = Infinity, bMax = -Infinity;
    for (let j = 0; j < n; j++) {
      const p = (xs[j] * nx + ys[j] * ny) / len;
      if (p < bMin) bMin = p;
      if (p > bMax) bMax = p;
    }
    axes[ao] = nx;
    axes[ao + 1] = ny;
    axes[ao + 2] = len;
    axes[ao + 3] = bMin;
    axes[ao + 4] = bMax;
    ao += 5;
  }
  return { xs, ys, axes: ao === axes.length ? axes : axes.subarray(0, ao), minX, minY, maxX, maxY };
}

/** Whether a 4-vertex door outline (`ax`, `ay`) overlaps (or comes nearer than `gap`) a prepared convex polygon, by separating axes. */
function overlapsQuad(ax: Float64Array, ay: Float64Array, b: PreparedPoly, gap: number): boolean {
  const bAxes = b.axes;
  const ax0 = ax[0], ay0 = ay[0], ax1 = ax[1], ay1 = ay[1], ax2 = ax[2], ay2 = ay[2], ax3 = ax[3], ay3 = ay[3];
  for (let o = 0; o < bAxes.length; o += 5) {
    const nx = bAxes[o], ny = bAxes[o + 1], len = bAxes[o + 2];
    const p0 = (ax0 * nx + ay0 * ny) / len;
    const p1 = (ax1 * nx + ay1 * ny) / len;
    const p2 = (ax2 * nx + ay2 * ny) / len;
    const p3 = (ax3 * nx + ay3 * ny) / len;
    let aMin = p0 < p1 ? p0 : p1;
    if (p2 < aMin) aMin = p2;
    if (p3 < aMin) aMin = p3;
    let aMax = p0 > p1 ? p0 : p1;
    if (p2 > aMax) aMax = p2;
    if (p3 > aMax) aMax = p3;
    if (aMax + gap <= bAxes[o + 3] || bAxes[o + 4] + gap <= aMin) return false;
  }
  const bxs = b.xs, bys = b.ys, bn = bxs.length;
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) & 3;
    const nx = ay[next] - ay[i], ny = ax[i] - ax[next];
    if (nx === 0 && ny === 0) continue;
    const len = Math.hypot(nx, ny) || 1;
    const p0 = (ax0 * nx + ay0 * ny) / len;
    const p1 = (ax1 * nx + ay1 * ny) / len;
    const p2 = (ax2 * nx + ay2 * ny) / len;
    const p3 = (ax3 * nx + ay3 * ny) / len;
    let aMin = p0 < p1 ? p0 : p1;
    if (p2 < aMin) aMin = p2;
    if (p3 < aMin) aMin = p3;
    let aMax = p0 > p1 ? p0 : p1;
    if (p2 > aMax) aMax = p2;
    if (p3 > aMax) aMax = p3;
    let bMin: number, bMax: number;
    if (nx === 0) {
      if (ny > 0) {
        bMin = (b.minY * ny) / len;
        bMax = (b.maxY * ny) / len;
      } else {
        bMin = (b.maxY * ny) / len;
        bMax = (b.minY * ny) / len;
      }
    } else if (ny === 0) {
      if (nx > 0) {
        bMin = (b.minX * nx) / len;
        bMax = (b.maxX * nx) / len;
      } else {
        bMin = (b.maxX * nx) / len;
        bMax = (b.minX * nx) / len;
      }
    } else {
      bMin = Infinity;
      bMax = -Infinity;
      for (let j = 0; j < bn; j++) {
        const p = (bxs[j] * nx + bys[j] * ny) / len;
        if (p < bMin) bMin = p;
        if (p > bMax) bMax = p;
      }
    }
    if (aMax + gap <= bMin || bMax + gap <= aMin) return false;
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
  const foot = doorFootprint(spec);
  const outlineOf = (place: ChainPlacement) => {
    const angle = (place.angle * Math.PI) / 180;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    // The door's outline from above, standing: its U across (z, y).
    const hull = place.upright ? foot : hulls[place.piece];
    return hull.map(([x, y]) => [x * cos - y * sin + place.x, x * sin + y * cos + place.y] as [number, number]);
  };
  const taken = placements.map(outlineOf);
  const nTaken = taken.length;
  const boxes = new Float64Array(nTaken * 4);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < nTaken; i++) {
    const outline = taken[i];
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (let j = 0; j < outline.length; j++) {
      const x = outline[j][0], y = outline[j][1];
      if (x < bx0) bx0 = x;
      if (x > bx1) bx1 = x;
      if (y < by0) by0 = y;
      if (y > by1) by1 = y;
    }
    boxes[i * 4] = bx0;
    boxes[i * 4 + 1] = by0;
    boxes[i * 4 + 2] = bx1;
    boxes[i * 4 + 3] = by1;
    if (bx0 < minX) minX = bx0;
    if (bx1 > maxX) maxX = bx1;
    if (by0 < minY) minY = by0;
    if (by1 > maxY) maxY = by1;
  }
  if (ends) {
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
      const prepared: Array<PreparedPoly | undefined> = new Array(nTaken);
      const getPrepared = (i: number) => (prepared[i] ??= preparePoly(taken[i], boxes[i * 4], boxes[i * 4 + 1], boxes[i * 4 + 2], boxes[i * 4 + 3]));

      const gridMinX = minX - GAP, gridMinY = minY - GAP;
      const gridMaxX = maxX + GAP, gridMaxY = maxY + GAP;
      const cellSize = Math.max(fw, fd, 16);
      const cols = Math.max(1, Math.ceil((gridMaxX - gridMinX) / cellSize) + 1);
      const rows = Math.max(1, Math.ceil((gridMaxY - gridMinY) / cellSize) + 1);
      let cells: number[][] | null = null;
      let seen: Int32Array | null = null;
      let stamp = 0;
      const getGrid = () => {
        if (cells) return cells;
        cells = Array.from({ length: cols * rows }, () => []);
        seen = new Int32Array(nTaken);
        for (let i = 0; i < nTaken; i++) {
          const bo = i * 4;
          const c0 = Math.max(0, Math.floor((boxes[bo] - GAP - gridMinX) / cellSize));
          const c1 = Math.min(cols - 1, Math.floor((boxes[bo + 2] + GAP - gridMinX) / cellSize));
          const r0 = Math.max(0, Math.floor((boxes[bo + 1] - GAP - gridMinY) / cellSize));
          const r1 = Math.min(rows - 1, Math.floor((boxes[bo + 3] + GAP - gridMinY) / cellSize));
          for (let r = r0; r <= r1; r++) {
            const rowOff = r * cols;
            for (let c = c0; c <= c1; c++) cells[rowOff + c].push(i);
          }
        }
        return cells;
      };

      const step = 4;
      const nx0 = x1 - fw + 1e-9 >= x0 ? Math.floor((x1 - fw + 1e-9 - x0) / step) + 2 : 0;
      const ny0 = y1 - fd + 1e-9 >= y0 ? Math.floor((y1 - fd + 1e-9 - y0) / step) + 2 : 0;
      const nx1 = x1 - fd + 1e-9 >= x0 ? Math.floor((x1 - fd + 1e-9 - x0) / step) + 2 : 0;
      const ny1 = y1 - fw + 1e-9 >= y0 ? Math.floor((y1 - fw + 1e-9 - y0) / step) + 2 : 0;
      const cap = nx0 * ny0 + nx1 * ny1;
      const spotX = new Float64Array(cap);
      const spotY = new Float64Array(cap);
      const spotTurned = new Uint8Array(cap);
      const spotReach = new Float64Array(cap);
      let nSpots = 0;
      let best1 = -Infinity, m1 = -1;
      for (let t = 0; t < 2; t++) {
        const turned = t === 1;
        const w = turned ? fd : fw, d = turned ? fw : fd;
        const xEnd = x1 - w + 1e-9;
        const yEnd = y1 - d + 1e-9;
        for (let x = x0; x <= xEnd; x += step) {
          for (let y = y0; y <= yEnd; y += step) {
            // Far from the middle first: the corners.
            const reach = Math.hypot(x + w / 2 - cx, y + d / 2 - cy);
            spotX[nSpots] = x;
            spotY[nSpots] = y;
            spotTurned[nSpots] = t;
            spotReach[nSpots] = reach;
            if (reach > best1) {
              best1 = reach;
              m1 = nSpots;
            }
            nSpots++;
          }
        }
      }

      const cos0 = Math.cos(0), sin0 = Math.sin(0);
      const cos90 = Math.cos((90 * Math.PI) / 180), sin90 = Math.sin((90 * Math.PI) / 180);
      const f0x = foot[0][0], f0y = foot[0][1];
      const f1x = foot[1][0], f1y = foot[1][1];
      const f2x = foot[2][0], f2y = foot[2][1];
      const f3x = foot[3][0], f3y = foot[3][1];
      const ax = new Float64Array(4);
      const ay = new Float64Array(4);

      const isFree = (sx: number, sy: number, turned: boolean, firstPoly: PreparedPoly | null): boolean => {
        const px = turned ? sx + fd + f0y : sx - f0x;
        const py = turned ? sy - f0x : sy - f0y;
        const cos = turned ? cos90 : cos0;
        const sin = turned ? sin90 : sin0;
        ax[0] = f0x * cos - f0y * sin + px; ay[0] = f0x * sin + f0y * cos + py;
        ax[1] = f1x * cos - f1y * sin + px; ay[1] = f1x * sin + f1y * cos + py;
        ax[2] = f2x * cos - f2y * sin + px; ay[2] = f2x * sin + f2y * cos + py;
        ax[3] = f3x * cos - f3y * sin + px; ay[3] = f3x * sin + f3y * cos + py;
        let ax0 = ax[0], ax1 = ax[0], ay0 = ay[0], ay1 = ay[0];
        for (let k = 1; k < 4; k++) {
          if (ax[k] < ax0) ax0 = ax[k];
          if (ax[k] > ax1) ax1 = ax[k];
          if (ay[k] < ay0) ay0 = ay[k];
          if (ay[k] > ay1) ay1 = ay[k];
        }
        if (firstPoly) {
          if (!(ax1 + GAP <= firstPoly.minX || firstPoly.maxX + GAP <= ax0 || ay1 + GAP <= firstPoly.minY || firstPoly.maxY + GAP <= ay0)) {
            if (overlapsQuad(ax, ay, firstPoly, GAP)) return false;
          }
        }
        if (ax1 <= gridMinX || ax0 >= gridMaxX || ay1 <= gridMinY || ay0 >= gridMaxY) return true;
        const grid = getGrid();
        const c0 = Math.max(0, Math.floor((ax0 - gridMinX) / cellSize));
        const c1 = Math.min(cols - 1, Math.floor((ax1 - gridMinX) / cellSize));
        const r0 = Math.max(0, Math.floor((ay0 - gridMinY) / cellSize));
        const r1 = Math.min(rows - 1, Math.floor((ay1 - gridMinY) / cellSize));
        stamp += 1;
        for (let r = r0; r <= r1; r++) {
          const rowOff = r * cols;
          for (let c = c0; c <= c1; c++) {
            const bucket = grid[rowOff + c];
            for (let k = 0; k < bucket.length; k++) {
              const i = bucket[k];
              if (seen![i] === stamp) continue;
              seen![i] = stamp;
              const bo = i * 4;
              if (ax1 + GAP <= boxes[bo] || boxes[bo + 2] + GAP <= ax0 || ay1 + GAP <= boxes[bo + 1] || boxes[bo + 3] + GAP <= ay0) continue;
              if (overlapsQuad(ax, ay, getPrepared(i), GAP)) return false;
            }
          }
        }
        return true;
      };

      const makeFirstPoly = (place: ChainPlacement) => {
        const fo = outlineOf(place);
        let fMinX = Infinity, fMinY = Infinity, fMaxX = -Infinity, fMaxY = -Infinity;
        for (const [x, y] of fo) {
          if (x < fMinX) fMinX = x; if (x > fMaxX) fMaxX = x;
          if (y < fMinY) fMinY = y; if (y > fMaxY) fMaxY = y;
        }
        return preparePoly(fo, fMinX, fMinY, fMaxX, fMaxY);
      };

      if (nSpots >= 2) {
        // Fast path: check the first two spots in descending reach order (exact stable tie-breaking) before sorting the whole grid.
        let firstIdx = -1;
        let firstPlace: ChainPlacement | null = null;
        let firstPoly: PreparedPoly | null = null;
        let secondIdx = -1;
        let m2 = -1;
        if (m1 >= 0 && isFree(spotX[m1], spotY[m1], spotTurned[m1] === 1, null)) {
          firstIdx = m1;
          firstPlace = at(spotX[m1], spotY[m1], spotTurned[m1] === 1);
          firstPoly = makeFirstPoly(firstPlace);
          let best2 = -Infinity;
          for (let i = 0; i < nSpots; i++) {
            if (i === m1) continue;
            const r = spotReach[i];
            if (r > best2) {
              best2 = r;
              m2 = i;
            }
          }
          if (m2 >= 0 && isFree(spotX[m2], spotY[m2], spotTurned[m2] === 1, firstPoly)) {
            secondIdx = m2;
          }
        }
        if (secondIdx < 0) {
          const order = new Int32Array(nSpots);
          for (let i = 0; i < nSpots; i++) order[i] = i;
          order.sort((a, b) => spotReach[b] - spotReach[a]);
          let startSecond = 0;
          if (firstIdx < 0) {
            for (let p = 1; p < nSpots; p++) {
              const idx = order[p];
              if (isFree(spotX[idx], spotY[idx], spotTurned[idx] === 1, null)) {
                firstIdx = idx;
                firstPlace = at(spotX[idx], spotY[idx], spotTurned[idx] === 1);
                firstPoly = makeFirstPoly(firstPlace);
                startSecond = p + 1;
                break;
              }
            }
          } else {
            startSecond = 2;
          }
          if (firstIdx >= 0 && firstPoly) {
            for (let p = startSecond; p < nSpots; p++) {
              const idx = order[p];
              if (isFree(spotX[idx], spotY[idx], spotTurned[idx] === 1, firstPoly)) {
                secondIdx = idx;
                break;
              }
            }
          }
        }
        if (firstPlace && secondIdx >= 0) {
          doors = [firstPlace, at(spotX[secondIdx], spotY[secondIdx], spotTurned[secondIdx] === 1)];
        }
      }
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

/** The door standing on its end, seen from above: x across the chain's width, y across its height (counter-clockwise). */
function doorFootprint(spec: EnergyChainSpec): Array<[number, number]> {
  const e = spec.end;
  const x0 = -e.doorOut, x1 = spec.W + e.doorOut, y0 = e.doorBack, y1 = e.doorLegs;
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}
