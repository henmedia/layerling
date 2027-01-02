import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";
import { alongRun, MOULDING_FAILED_MESSAGE, mouldingSolid, roofEdge, runLength, type MouldingEdge, type Run } from "@/lib/cadMoulding";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { GUTTER_DROP, gutterFloor, gutterProfiles, type GutterSettings } from "@/lib/gutter";
import { isKernelMemoryFault } from "@/lib/kernelFault";

/** A roof this level (the height of its normal) is a flat one. */
const FLAT_ROOF = 0.985;
/** The room between a downpipe and the wall, where its brackets are, mm. */
const PIPE_GAP = 0.5;

/** The edges a gutter goes along by itself: the low, level edges of sloping roofs, and the rim of a flat roof on top of the body. */
export function eaveEdgeIds(cad: OcctKernel, body: ShapeHandle, edges: readonly { id: number; points: number[]; faceIds?: number[]; selectable: boolean }[]): number[] {
  const made = new Set<ShapeHandle>();
  const own: OwnShape = (handle) => { made.add(handle); return handle; };
  try {
    const top = cad.getBoundingBox(body).ymax;
    const faces = cad.getSubShapes(body, "face").map(own);
    const handles = cad.getSubShapes(body, "edge").map(own);
    return edges.filter(({ id, points, faceIds, selectable }) => {
      // Most edges of a house are not level: those cost no question to the kernel.
      if (!selectable || faceIds?.length !== 2 || points.some((value, index) => index % 3 === 1 && Math.abs(value - points[1]) > 1e-3)) return false;
      const edge = handles[id];
      const { first, last } = cad.curveParameters(edge), middle = (first + last) / 2;
      const way = cad.curveTangent(edge, middle), size = Math.hypot(way.x, way.y, way.z) || 1;
      const tangent = { x: way.x / size, y: way.y / size, z: way.z / size };
      const found = roofEdge(cad, faceIds.map((face) => faces[face]), cad.curvePointAtParam(edge, middle), tangent, Math.min(1e-2, cad.curveLength(edge) / 100), own);
      if (!found) return false;
      if (found.roof.y > FLAT_ROOF) return points[1] > top - 1e-2;
      // Uphill from the edge, and not askew on the slope: there the water runs along it or away from it.
      return found.uphill > 0 && Math.abs(found.roof.x * tangent.x + found.roof.z * tangent.z) < 0.02;
    }).map(({ id }) => id);
  } catch (error) {
    // A trapped kernel is discarded by the worker. Never call it again during cleanup.
    if (isKernelMemoryFault(error)) made.clear();
    throw error;
  } finally {
    for (const handle of made) cad.release(handle);
  }
}

/** A straight or round piece of gutter a pipe can hang under, `length` mm to the right of `point` seen from outside. */
type Stretch = { point: Vec3; out: Vec3; length: number; round: boolean };
type Side = "left" | "right";

const rightOf = ({ x, z }: Vec3): Vec3 => ({ x: z, y: 0, z: -x });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;

/** The straight piece that begins at one end of a run, on through the runs a seam in the roof parts it into. */
function stretchFrom(run: Run, from: 0 | 1): Stretch {
  let length = runLength(run), last = run, far = run.ends[1 - from];
  for (const seen = new Set([run]); !run.round && far.joined && !far.mitre && !far.joined.round && !seen.has(far.joined);) {
    const next = far.joined, before = last;
    seen.add(next);
    length += runLength(next);
    far = next.ends[next.ends[0].joined === before ? 1 : 0];
    last = next;
  }
  const end = run.ends[from];
  const toTheRight = dot(end.along, rightOf(end.out)) > 0;
  return { point: toTheRight ? end.point : far.point, out: toTheRight ? end.out : far.out, length, round: Boolean(run.round) };
}

/** Where the pipes go: at the ends of each gutter, and round a whole roof at its longest side, the front one of two alike. */
function pipePlaces(runs: Run[], sides: Side[]): { stretch: Stretch; side: Side }[] {
  const left = new Set(runs);
  const places: { stretch: Stretch; side: Side }[] = [];
  for (const first of runs) {
    if (!left.has(first)) continue;
    const gutter = [first];
    left.delete(first);
    for (const run of gutter) for (const { joined } of run.ends) if (joined && left.delete(joined)) gutter.push(joined);
    const loose = gutter.flatMap((run) => (run.closed ? [] : ([0, 1] as const).filter((from) => !run.ends[from].joined).map((from) => ({ run, from }))));
    if (loose.length) {
      for (const { run, from } of loose) {
        const end = run.ends[from], side: Side = dot(end.along, rightOf(end.out)) > 0 ? "left" : "right";
        if (sides.includes(side)) places.push({ stretch: stretchFrom(run, from), side });
      }
      continue;
    }
    const straight = gutter.filter((run) => !run.round);
    const stretches = straight.length
      // A run that goes smoothly on from another is counted with that one.
      ? straight.flatMap((run) => ([0, 1] as const).filter((from) => run.ends[from].mitre || run.ends[from].joined?.round).map((from) => stretchFrom(run, from)))
      : gutter.map((run) => stretchFrom(run, 0));
    const best = stretches.sort((a, b) => (Math.abs(a.length - b.length) > 1e-3 ? b.length - a.length : b.out.z - a.out.z))[0];
    if (!best) continue;
    const ring = gutter.find((run) => run.closed);
    for (const side of sides) {
      if (!ring) places.push({ stretch: best, side });
      else {
        // Round a tower: on its left and right, seen from the front.
        const spots = Array.from({ length: 360 }, (_, step) => alongRun(ring, 0, (runLength(ring) * step) / 360));
        const { point, out } = spots.reduce((one, two) => ((side === "left" ? two.out.x < one.out.x : two.out.x > one.out.x) ? two : one));
        places.push({ stretch: { point, out, length: 0, round: true }, side });
      }
    }
  }
  return places;
}

/** A pipe through a line in the plane x: straight down at z = `from`, at 45 degrees over to z = `to` and down again. */
function tube(cad: OcctKernel, x: number, from: number, to: number, radius: number, bend: number, high: number, knee: number, low: number, own: OwnShape): ShapeHandle {
  const at = (z: number, y: number): Vec3 => ({ x, y, z });
  const disc = own(cad.makeFace(own(cad.makeWire([own(cad.makeCircleEdge(at(from, high), { x: 0, y: -1, z: 0 }, radius))]))));
  const shift = Math.abs(from - to), sign = Math.sign(from - to);
  if (shift < 0.05) return own(cad.extrude(disc, 0, low - high, 0));
  const turn = Math.PI / 4, half = Math.tan(turn / 2);
  // Keep the bend radius at `bend` (>= 2 * radius) so small shifts never bend tighter than the pipe's own radius:
  // below the 45-degree slant threshold, two tangent arcs of radius `bend` form a smooth S-bend without self-intersection.
  const fullTurnShift = 2 * bend * (1 - Math.SQRT1_2);
  if (shift < fullTurnShift + 0.02) {
    const angle = Math.acos(Math.max(-1, 1 - shift / (2 * bend)));
    const midY = knee - shift / 2, dy = bend * Math.sin(angle);
    const topY = midY + dy, botY = midY - dy;
    const first = (a: number) => at(from - sign * bend * (1 - Math.cos(a)), topY - bend * Math.sin(a));
    const second = (a: number) => at(to + sign * bend * (1 - Math.cos(a)), botY + bend * Math.sin(a));
    const join = at((from + to) / 2, midY);
    return own(cad.simplePipe(disc, own(cad.makeWire([
      own(cad.makeLineEdge(at(from, high), first(0))),
      own(cad.makeArcEdge(first(0), first(angle / 2), join)),
      own(cad.makeArcEdge(join, second(angle / 2), second(0))),
      own(cad.makeLineEdge(second(0), at(to, low))),
    ]))));
  }
  const cut = bend * half;
  const upper = knee + cut, lower = knee - shift - cut;
  const first = (angle: number) => at(from - sign * bend * (1 - Math.cos(angle)), upper - bend * Math.sin(angle));
  const second = (angle: number) => at(to + sign * bend * (1 - Math.cos(angle)), lower + bend * Math.sin(angle));
  return own(cad.simplePipe(disc, own(cad.makeWire([
    own(cad.makeLineEdge(at(from, high), first(0))),
    own(cad.makeArcEdge(first(0), first(turn / 2), first(turn))),
    own(cad.makeLineEdge(first(turn), second(turn))),
    own(cad.makeArcEdge(second(turn), second(turn / 2), second(0))),
    own(cad.makeLineEdge(second(0), at(to, low))),
  ]))));
}

/** `lines`: where its two upright pieces stand. */
type Made = { pipe: ShapeHandle; bore: ShapeHandle | null; lines: Vec3[] };

/**
 * One downpipe, worked out where the edge lies along x, the gutter hangs out to +z and y = 0 is the edge. Null where there
 * is no wall it can reach: how far that stands back is measured on the body, over all the height the pipe comes past.
 */
function downpipe(cad: OcctKernel, body: ShapeHandle, full: ShapeHandle, { point, out, length, round }: Stretch, side: Side, settings: GutterSettings, own: OwnShape): Made | null {
  const { width, pipe, wall, hollow } = settings;
  const right = rightOf(out), r = pipe / 2, middle = width / 2;
  const here = [right.x, 0, right.z, -dot(right, point), 0, 1, 0, -point.y, out.x, 0, out.z, -dot(out, point)];
  const back = [right.x, 0, out.x, point.x, 0, 1, 0, point.y, right.z, 0, out.z, point.z];
  const local = own(cad.transform(body, here)), gutter = own(cad.transform(full, here));
  const bottom = cad.getBoundingBox(local).ymin, floor = -gutterFloor(settings);
  const knee = floor - pipe * 0.6, outside = width + pipe;
  // The pipe slants at 45 degrees, so it gets back no further than it comes down.
  const reach = knee - bottom;
  if (reach < pipe) return null;
  const block = (x: [number, number], y: [number, number], z: [number, number]) => own(cad.translate(own(cad.makeBox(x[1] - x[0], y[1] - y[0], z[1] - z[0])), x[0], y[0], z[0]));
  const inset = wall + pipe;
  const span: [number, number] = round ? [-inset, inset] : [0, length];
  const near = own(cad.common(local, block([span[0] - pipe, span[1] + pipe], [bottom - 1, floor], [-reach, outside])));
  const within = (x: [number, number], y: [number, number], z: [number, number]) => {
    if (x[1] - x[0] < 1e-6 || y[1] - y[0] < 1e-6 || z[1] - z[0] < 1e-6) return null;
    const part = own(cad.common(near, block(x, y, z)));
    return cad.getVolume(part) > 1e-9 ? cad.getBoundingBox(part) : null;
  };
  // What the pipe stands on: a base plate or a porch under the gutter, else the level the body stands on.
  const groundAt = (x: number) => within([x - r / 2, x + r / 2], [bottom - 1, floor], [middle - r / 2, middle + r / 2])?.ymax ?? bottom;
  let x = 0;
  if (!round) {
    x = length < 2 * inset ? length / 2 : side === "left" ? inset : length - inset;
    // Past the overhang at the gable, to where the wall begins.
    const walls = within([0, length], [groundAt(x) + 0.05, knee], [-reach, outside]);
    if (walls) {
      const [first, last] = [walls.xmin + r + 1, walls.xmax - r - 1];
      x = first > last ? (first + last) / 2 : side === "left" ? Math.min(last, Math.max(x, first)) : Math.max(first, Math.min(x, last));
    }
  }
  const ground = groundAt(x);
  const wallAt = (low: number, high: number) => within([x - r, x + r], [low, high], [-reach, outside])?.zmax ?? null;
  const nearest = wallAt(ground + 0.05, knee);
  if (nearest === null) return null;
  const foot = nearest + PIPE_GAP + r, landed = knee - Math.abs(middle - foot) - pipe * 0.6;
  if (foot > width || landed < ground + pipe) return null;
  const lines = [middle, foot].map((z): Vec3 => ({ x: point.x + right.x * x + out.x * z, y: 0, z: point.z + right.z * x + out.z * z }));
  const inside = settings.shape === "box" ? settings.height / 2 : Math.sqrt(middle * middle - r * r) / 2;
  const outer = tube(cad, x, middle, foot, r, pipe, -GUTTER_DROP - inside, knee, ground, own);
  const bore = hollow ? tube(cad, x, middle, foot, r - wall, pipe, 1, knee, ground - 1, own) : null;
  // Brackets on the straight piece, each with a flat foot against the wall behind it: two, or one or none on a short pipe.
  const thick = Math.max(0.8, pipe * 0.3), ring = r + Math.max(0.4, pipe * 0.12), straight = landed - ground;
  const shares = !settings.brackets || straight < pipe * 2 ? [] : straight < pipe * 4 ? [0.5] : [0.25, 0.8];
  const brackets = shares.flatMap((share) => {
    const low = ground + straight * share, high = low + thick;
    const at = high < landed ? wallAt(low, high) : null;
    if (at === null || foot - at > pipe * 2) return [];
    const collar = own(cad.extrude(own(cad.makeFace(own(cad.makeWire([own(cad.makeCircleEdge({ x, y: low, z: foot }, { x: 0, y: 1, z: 0 }, ring))])))), 0, thick, 0));
    return [collar, block([x - ring * 0.6, x + ring * 0.6], [low, high], [at - 0.3, foot])];
  });
  for (const extra of brackets.length ? [brackets, []] : [[]]) {
    const whole = extra.length ? own(cad.fuseAll([outer, ...extra])) : outer;
    const cut = own(cad.cutAll(whole, [gutter, ...(extra.length ? [near] : []), ...(bore ? [bore] : [])]));
    const plain = own(cad.simplify(cut)), sound = [plain, cut].find((shape) => cad.isValid(shape));
    const solids = sound === undefined ? [] : cad.getSubShapes(sound, "solid").map(own);
    // Whatever else the house has on its way, the pipe never runs through it.
    if (solids.length !== 1 || cad.getVolume(own(cad.common(solids[0], near))) > 1e-3) continue;
    // Transform the bore first so the unowned pipe handle is only allocated once nothing else here can throw.
    const worldBore = bore === null ? null : own(cad.transform(bore, back));
    return { pipe: cad.transform(solids[0], back), bore: worldBore, lines };
  }
  return null;
}

/**
 * A roof gutter along the picked edges (Discussion #3130), open at the top and closed at its loose ends, and its downpipes,
 * each an exact body of its own. `missingPipes` counts the pipes left out because no wall is there to stand before.
 */
export function gutterSolids(cad: OcctKernel, body: ShapeHandle, edges: MouldingEdge[], settings: GutterSettings): { gutter: ShapeHandle; pipes: ShapeHandle[]; openCorners: number; missingPipes: number } {
  const { outer, inner } = gutterProfiles(settings);
  const sides: Side[] = settings.pipes === "none" ? [] : settings.pipes === "both" ? ["left", "right"] : [settings.pipes];
  const pipes: ShapeHandle[] = [];
  let openCorners = 0, missingPipes = 0;
  try {
    const gutter = withSolidHandles(cad, (own) => {
      const made = mouldingSolid(cad, edges, { profile: outer, otherFace: false, level: true });
      const full = own(made.solid);
      openCorners = made.openCorners;
      const room = own(mouldingSolid(cad, edges, { profile: inner, otherFace: false, level: true, trim: settings.wall }).solid);
      const bores: ShapeHandle[] = [];
      const standing: Vec3[] = [];
      for (const { stretch, side } of pipePlaces(made.runs, sides)) {
        let laid: Made | null = null;
        try {
          laid = downpipe(cad, body, full, stretch, side, settings, own);
        } catch (error) {
          if (isKernelMemoryFault(error)) throw error;
        }
        // On a short gutter the one on the right would stand in the one on the left.
        if (laid?.lines.some((line) => standing.some((other) => Math.hypot(line.x - other.x, line.z - other.z) < settings.pipe + 1))) {
          cad.release(laid.pipe);
          laid = null;
        }
        if (!laid) missingPipes += 1;
        else {
          pipes.push(laid.pipe);
          standing.push(...laid.lines);
          if (laid.bore !== null) bores.push(laid.bore);
        }
      }
      const cut = own(cad.cutAll(full, [room, ...bores])), plain = own(cad.simplify(cut));
      const sound = [plain, cut].find((shape) => cad.isValid(shape) && cad.getVolume(shape) > 0);
      if (sound === undefined) throw new Error(MOULDING_FAILED_MESSAGE);
      const solids = cad.getSubShapes(sound, "solid").map(own);
      return solids.length === 1 ? solids[0] : own(cad.makeCompound(solids));
    });
    return { gutter, pipes, openCorners, missingPipes };
  } catch (error) {
    if (!isKernelMemoryFault(error)) for (const pipe of pipes) cad.release(pipe);
    throw error;
  }
}
