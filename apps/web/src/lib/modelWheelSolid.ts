import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import type { WheelFields } from "@/lib/modelWheel";
import { rimPlan, tyrePlan, wheelOffsetChain, type TyreGlyph, type WheelPrism } from "@/lib/modelWheelPlan";
import { wheelArcMiddle, wheelChainDistance, wheelChainLength, wheelClosedLoop, wheelLine, wheelReversedChain, wheelSegmentLength, wheelSubChain, type WheelPoint, type WheelSegment } from "@/lib/modelWheelProfile";


/*
 * The exact bodies of a tyre and a rim (modelWheel.ts, Discussion #2875), from the same plan as their meshes (modelWheelPlan.ts).
 *
 * Every cross-section is turned round the axle from true lines and arcs, so the tyre's crown, shoulders and sidewalls,
 * the rim's seat, flanges and face are planes, cylinders, cones, spheres and tori. The tread's blocks are what of the
 * tread's ring lies inside straight prisms: flat walls, and a top that is the ring's own face. The letters on the
 * sidewall are pushed from their outlines, the windows and holes of a rim from lines and true arcs.
 *
 * Built in the part's own frame at the size its settings give, or stretched from it (y up, lying on y = 0, centred on x and z).
 */

const AXLE = { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 } };
const ACROSS = { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 1 } };

/** A closed cross-section as a face in the plane z = 0: u is y, r is x. */
function sectionFace(cad: OcctKernel, own: OwnShape, loop: readonly WheelSegment[]): ShapeHandle {
  const at = (point: WheelPoint) => ({ x: point.r, y: point.u, z: 0 });
  const edges = loop.filter((segment) => wheelSegmentLength(segment) > 1e-7).map((segment) => own(segment.kind === "line" ? cad.makeLineEdge(at(segment.a), at(segment.b)) : cad.makeArcEdge(at(segment.a), at(wheelArcMiddle(segment)), at(segment.b))));
  return own(cad.makeFace(own(cad.makeWire(edges))));
}

function turned(cad: OcctKernel, own: OwnShape, loop: readonly WheelSegment[]): ShapeHandle {
  return own(cad.revolve(sectionFace(cad, own, loop), AXLE, 2 * Math.PI));
}

type Corner = { x: number; y: number; z: number };

function flatFace(cad: OcctKernel, own: OwnShape, corners: readonly Corner[]): ShapeHandle {
  return own(cad.makeFace(own(cad.makeWire(corners.map((corner, index) => own(cad.makeLineEdge(corner, corners[(index + 1) % corners.length])))))));
}

function prismSolid(cad: OcctKernel, own: OwnShape, { origin, across, along, normal, outline, from, to, keep }: WheelPrism): ShapeHandle | null {
  const corners = outline.map(([a, b]) => ({
    x: origin[0] + across[0] * a + along[0] * b + normal[0] * from,
    y: origin[1] + across[1] * a + along[1] * b + normal[1] * from,
    z: origin[2] + across[2] * a + along[2] * b + normal[2] * from,
  }));
  const reach = to - from;
  let prism: ShapeHandle | null = own(cad.extrude(flatFace(cad, own, corners), normal[0] * reach, normal[1] * reach, normal[2] * reach));
  const size = 4 * (Math.abs(reach) + Math.max(...outline.map(([x, y]) => Math.hypot(x, y)))) + 1;
  for (const { normal: n, point: p } of keep ?? []) {
    // What lies on the plane's side: the prism met with a slab that stands on the plane, far wider than any tyre's block.
    const first: [number, number, number] = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const dot = first[0] * n[0] + first[1] * n[1] + first[2] * n[2];
    const a = first.map((value, axis) => value - dot * n[axis]);
    const length = Math.hypot(a[0], a[1], a[2]);
    const [ax, ay, az] = a.map((value) => value / length);
    const [bx, by, bz] = [n[1] * az - n[2] * ay, n[2] * ax - n[0] * az, n[0] * ay - n[1] * ax];
    // Around the prism's own place on the plane, so the slab is no larger than it has to be.
    const off = (origin[0] - p[0]) * n[0] + (origin[1] - p[1]) * n[1] + (origin[2] - p[2]) * n[2];
    const middle = [origin[0] - off * n[0], origin[1] - off * n[1], origin[2] - off * n[2]];
    const slab = flatFace(cad, own, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => ({ x: middle[0] + size * (s * ax + t * bx), y: middle[1] + size * (s * ay + t * by), z: middle[2] + size * (s * az + t * bz) })));
    // The slab reaches as far over the plane as the prism lies: the level a wide tyre rests on is further under the
    // blocks of its upper shoulder than a block is large, and a slab only as high as the block cut those off.
    const reachOver = Math.max(0, off) + size;
    const kept: ShapeHandle[] = solidsOf(cad, own, own(cad.common(prism, own(cad.extrude(slab, n[0] * reachOver, n[1] * reachOver, n[2] * reachOver))))).filter((solid) => cad.getVolume(solid) > 1e-9);
    if (kept.length > 1) throw new Error("A block of the tyre's tread could not be sloped");
    // Nothing left of it: the block lay wholly under the plane.
    if (!kept.length) return null;
    prism = kept[0];
  }
  return prism;
}

/** Between which two angles round the axle a prism lies, as a point at the angle a lies at (cos a, sin a) in x and z; it never spans half a turn. */
function prismTurn({ origin, across, along, normal, outline, from, to }: WheelPrism): [number, number] {
  const middle = Math.atan2(origin[2], origin[0]);
  let [first, last] = [Infinity, -Infinity];
  for (const height of [from, to]) for (const [a, b] of outline) {
    const [x, z] = [origin[0] + across[0] * a + along[0] * b + normal[0] * height, origin[2] + across[2] * a + along[2] * b + normal[2] * height];
    let turn = Math.atan2(z, x) - middle;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    first = Math.min(first, middle + turn);
    last = Math.max(last, middle + turn);
  }
  return [first, last];
}

/** An outline of the wheel's face (u is x, r is z) pushed along the axle from one height to the other. */
function pushed(cad: OcctKernel, own: OwnShape, outline: readonly WheelSegment[], from: number, to: number): ShapeHandle {
  const at = (point: WheelPoint) => ({ x: point.u, y: from, z: point.r });
  const edges = outline.filter((segment) => wheelSegmentLength(segment) > 1e-7).map((segment) => own(segment.kind === "line" ? cad.makeLineEdge(at(segment.a), at(segment.b)) : cad.makeArcEdge(at(segment.a), at(wheelArcMiddle(segment)), at(segment.b))));
  return own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, to - from, 0));
}

function solidsOf(cad: OcctKernel, own: OwnShape, shape: ShapeHandle): ShapeHandle[] {
  return cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
}

/** `count` copies round the axle, the first turned by `turn`: a copy at the angle a has gone from +x towards +z. */
function round(cad: OcctKernel, own: OwnShape, shape: ShapeHandle, count: number, turn = 0): ShapeHandle[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = turn + (2 * Math.PI * index) / count;
    return Math.abs(angle) < 1e-12 ? shape : own(cad.rotate(shape, AXLE, -angle));
  });
}

function oneSolid(cad: OcctKernel, own: OwnShape, shape: ShapeHandle, what: string): ShapeHandle {
  const solids = solidsOf(cad, own, own(cad.unifySameDomain(shape)));
  if (solids.length !== 1) throw new Error(`The ${what} came out as ${solids.length} solids`);
  return solids[0];
}

function placed(cad: OcctKernel, own: OwnShape, solid: ShapeHandle, lift: number, stretch?: [number, number, number]): ShapeHandle {
  const lifted = Math.abs(lift) > 1e-12 ? own(cad.translate(solid, 0, lift, 0)) : solid;
  if (!stretch) return lifted;
  const [x, y, z] = stretch;
  const stretched = applyCadTransform(cad, lifted, [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]);
  return stretched === lifted ? lifted : own(stretched);
}

/**
 * A point that lies in a piece: its middle, or, where a long block on a large tyre bends away from under its own
 * middle, a point a little way in from one of its corners.
 */
function pointInside(cad: OcctKernel, own: OwnShape, piece: ShapeHandle): Corner | null {
  const middle = cad.getCenterOfMass(piece);
  if (cad.classifyPoint(piece, middle, 1e-7) === "in") return middle;
  // Every corner is taken into keeping first: leaving the loop early left the rest of them behind in the kernel.
  for (const vertex of cad.getSubShapes(piece, "vertex").map(own)) {
    const corner = cad.vertexPosition(vertex);
    for (const share of [0.3, 0.1]) {
      const point = { x: corner.x + share * (middle.x - corner.x), y: corner.y + share * (middle.y - corner.y), z: corner.z + share * (middle.z - corner.z) };
      if (cad.classifyPoint(piece, point, 1e-7) === "in") return point;
    }
  }
  return null;
}

/**
 * A wedge's skin and what stands on it, joined. Joining many pieces at once, the kernel can leave one out without a
 * word where the walls of two nearly fall together (a balloon tyre at 1:48 lost a block that way, and did not close).
 * So every block is looked for in the result, and where one is missing the pieces are joined one by one.
 */
function joinedPieces(cad: OcctKernel, own: OwnShape, pieces: readonly ShapeHandle[], blocks: boolean): ShapeHandle {
  if (pieces.length === 1) return pieces[0];
  // Letters are not looked for: they stand apart from each other, and none was ever lost.
  const points = blocks ? pieces.slice(1).map((piece) => pointInside(cad, own, piece)).filter((point): point is Corner => point !== null) : [];
  const whole = (joined: ShapeHandle) => solidsOf(cad, own, joined).length === 1 && points.every((point) => cad.classifyPoint(joined, point, ON) !== "out");
  const atOnce = own(cad.fuseAll([...pieces]));
  if (whole(atOnce)) return atOnce;
  const oneByOne = pieces.slice(1).reduce((joined, piece) => own(cad.fuse(joined, piece)), pieces[0]);
  if (!whole(oneByOne)) throw new Error("The blocks of the tyre's tread could not be joined to it");
  return oneByOne;
}

/** How near a corner must lie to a cut to count as on it, in millimetres: far above the kernel's own tolerances, far below any measure of a tyre. */
const ON = 1e-4;
/** How far the skin under a ring of blocks or letters reaches past the ring's ends. */
const EDGE = 0.02;

/**
 * The tyre's exact solid; `glyphs` are the letters of one line of its writing (modelWheelText.ts). Throws when the kernel
 * cannot build it.
 *
 * Joining hundreds of blocks to the body in one go takes the kernel far too long: every block would cut the same few
 * faces of the body. So the tyre is put together from its faces instead. Under every ring a thin skin of the body is
 * taken; a ring whose pattern repeats is built for one pitch only, as a wedge of ring and skin joined, and the wedge's
 * outer faces are set round the axle. What is left of the body's outline is turned as it is, and all faces are sewn
 * into one closed body.
 *
 * Over a tread's thousands of faces the kernel takes seconds for each look at validity or volume, so both are asked once
 * here, and enclosurePartSolid does not ask again unless the tyre was stretched after that.
 */
export function tyreSolid(cad: OcctKernel, fields: WheelFields, glyphs: readonly TyreGlyph[] = [], stretch?: [number, number, number]): ShapeHandle {
  return withSolidHandles(cad, (own) => {
    const plan = tyrePlan(fields);
    const { outline, crown, skin } = plan;
    const faces: ShapeHandle[] = [];
    const covered: [number, number][] = [];
    let wedged = false;
    for (const ring of plan.rings) {
      const [from, to] = [crown + ring.span[0], crown + ring.span[1]];
      const count = ring.tools ? Math.max(1, ring.repeat ?? 1) : ring.text && plan.text?.twice ? 2 : 1;
      const angle = (2 * Math.PI) / count;
      wedged ||= count > 1;
      // A wedge begins a good third before its pitch, so its sides cut through blocks and never run along a wall; the half for a line of writing lies round the line.
      const start = ring.text ? -Math.PI : -0.37 * angle;
      // Under a ring of blocks or letters the skin reaches a hair further than the ring, so their ends never lie in one face.
      const plain = !ring.tools && !ring.text;
      const [low, high] = plain ? [from, to] : [from - EDGE, to + EDGE];
      const sub = wheelSubChain(outline, low, high);
      const under = wheelOffsetChain(sub, -skin);
      if (!sub.length || !under.length) throw new Error("The tyre has a ring with no skin under it");
      // A plain ring and its skin are one cross-section; under blocks the skin is a piece of its own that they are joined to.
      const skinLoop = wheelClosedLoop([plain ? ring.top : sub, [wheelLine(sub[sub.length - 1].b, under[under.length - 1].b)], wheelReversedChain(under), [wheelLine(under[0].a, sub[0].a)]]);
      const wedge = (loop: readonly WheelSegment[]) => (count === 1 ? turned(cad, own, loop) : own(cad.rotate(own(cad.revolve(sectionFace(cad, own, loop), AXLE, -angle)), AXLE, -start)));
      const whole = plain ? null : wedge(ring.loop);
      const pieces: ShapeHandle[] = [wedge(skinLoop)];
      const inside = (tool: ShapeHandle) => solidsOf(cad, own, own(cad.common(whole!, tool))).filter((solid) => cad.getVolume(solid) > 1e-9);
      if (ring.tools) {
        // Blocks of the pitches before and after reach into the wedge as well: every copy of a block whose place round the axle meets the wedge's is taken.
        for (const tool of ring.tools) {
          const prism = prismSolid(cad, own, tool);
          if (!prism) continue;
          const [first, last] = prismTurn(tool);
          for (let turn = Math.ceil((start - last) / angle - 1e-9); first + turn * angle < start + angle + 1e-9 && turn < count; turn += 1) pieces.push(...inside(turn === 0 ? prism : own(cad.rotate(prism, AXLE, -turn * angle))));
        }
      } else if (ring.text) {
        if (plan.text) for (const loops of glyphs) pieces.push(...inside(own(cad.translate(own(profileExtrusionSolid(cad, { kind: "extrusion", loops, height: plan.text.to - plan.text.from })), 0, plan.text.from, 0))));
      }
      const joined = joinedPieces(cad, own, pieces, Boolean(ring.tools));
      // What of the wedge lies inside the tyre is left out: the skin's underside and its two ends, which have a corner
      // below the outline as no outer face has, and the wedge's two sides. Told by where their corners lie and not by
      // their shape: under a short piece of the outline the skin's end leans, and was taken for an outer face.
      const hidden = (face: ShapeHandle) => {
        const corners = cad.getSubShapes(face, "vertex").map((vertex) => cad.vertexPosition(own(vertex)));
        if (!corners.length) return false;
        if (corners.some((corner) => wheelChainDistance(sub, { u: corner.y, r: Math.hypot(corner.x, corner.z) }) < -ON)) return true;
        return count > 1 && [start, start + angle].some((side) => corners.every((corner) => Math.abs(-corner.x * Math.sin(side) + corner.z * Math.cos(side)) < ON && corner.x * Math.cos(side) + corner.z * Math.sin(side) > -ON));
      };
      const outer = own(cad.makeCompound(cad.getSubShapes(joined, "face").map(own).filter((face) => !hidden(face))));
      const copies = round(cad, own, outer, count);
      faces.push(...copies);
      covered.push([low, high]);
      if (ring.text && plan.text?.inner) {
        // The inner sidewall carries the same writing: the outer one's faces turned half round an axis across the tyre.
        faces.push(...copies.map((copy) => own(cad.rotate(copy, ACROSS, Math.PI))));
        covered.push([2 * crown - high, 2 * crown - low]);
      }
    }
    // The outline between the rings, the bore and the inside of a hollow tyre, each piece turned into a face of its own.
    const face = (segment: WheelSegment) => {
      const at = (point: WheelPoint) => ({ x: point.r, y: point.u, z: 0 });
      const edge = own(segment.kind === "line" ? cad.makeLineEdge(at(segment.a), at(segment.b)) : cad.makeArcEdge(at(segment.a), at(wheelArcMiddle(segment)), at(segment.b)));
      // In three parts: a face that closes on itself has a seam, and the faces of the wedges beside it would not merge with it.
      const third = own(cad.revolve(edge, AXLE, (2 * Math.PI) / 3));
      faces.push(third, own(cad.rotate(third, AXLE, (2 * Math.PI) / 3)), own(cad.rotate(third, AXLE, (4 * Math.PI) / 3)));
    };
    let at = 0;
    for (const [from, to] of [...covered.sort((a, b) => a[0] - b[0]), [wheelChainLength(outline), Infinity]]) {
      if (from < at - 1e-6) throw new Error("Two rings of the tyre stand on the same place");
      wheelSubChain(outline, at, from).forEach(face);
      at = to;
    }
    plan.inside.filter((segment) => wheelSegmentLength(segment) > 1e-7).forEach(face);
    const sewn = own(cad.sew(faces, ON));
    const shells = cad.isShell(sewn) ? [sewn] : cad.getSubShapes(sewn, "shell").map(own);
    if (shells.length !== 1) throw new Error(`The tyre sewed into ${shells.length} shells`);
    let solid = own(cad.makeSolid(shells[0]));
    if (!(cad.getVolume(solid) > 0)) solid = own(cad.makeSolid(own(cad.reverseShape(shells[0]))));
    // Faces of one surface are merged where every ring runs round whole. Between wedges they stay apart: the kernel's
    // merging leaves a body with hundreds of blocks invalid.
    let body = wedged ? solid : oneSolid(cad, own, solid, "tyre");
    // Sewn from so many faces, a body can come out with edges a little looser than the kernel's check allows: healed, it passes.
    if (!cad.isValid(body)) {
      const healed = solidsOf(cad, own, own(cad.healSolid(body)));
      if (healed.length !== 1) throw new Error(`The tyre came out as ${healed.length} solids`);
      body = healed[0];
      if (!cad.isValid(body)) throw new Error("The tyre is not a valid solid");
    }
    if (!cad.isSolid(body) || (body !== solid && !(cad.getVolume(body) > 0))) throw new Error("The tyre is not a valid solid");
    return placed(cad, own, body, plan.middle, stretch);
  });
}

/** The rim's exact solid. Throws when the kernel cannot build it. */
export function rimSolid(cad: OcctKernel, fields: WheelFields, stretch?: [number, number, number]): ShapeHandle {
  return withSolidHandles(cad, (own) => {
    const plan = rimPlan(fields);
    const solid: ShapeHandle[] = plan.body.map((loop) => turned(cad, own, loop));
    const cuts: ShapeHandle[] = [];
    for (const feature of plan.features) {
      const one = pushed(cad, own, feature.outline, feature.from, feature.to);
      (feature.cut ? cuts : solid).push(...round(cad, own, one, feature.count, feature.turn));
    }
    let body = solid.length === 1 ? solid[0] : own(cad.fuseAll(solid));
    if (cuts.length) body = own(cad.cutAll(body, cuts));
    return placed(cad, own, oneSolid(cad, own, body, "rim"), plan.middle, stretch);
  });
}
