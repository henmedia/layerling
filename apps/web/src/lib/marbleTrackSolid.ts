import type { OcctKernel, ShapeHandle, SweepMode } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { marbleTrackLayout, type MarbleTrackFields, type MarbleTrackLayout } from "@/lib/marbleTrack";

/** SweepMode.FixedUp, by value: the STEP export runs this outside the worker, where occt-wasm is only a type. */
const FIXED_UP = 2 as SweepMode;

/*
 * The exact body of a marble track (marbleTrack.ts), as its display mesh draws it, with a true arc for the groove and
 * true circles for the pins' holes.
 *
 * A straight track is its cross-section pushed along the slope. A curve is the cross-section swept along a helix, kept
 * upright, no more than a quarter turn at a time: the piece is copied down the track and the copies' faces are sewn
 * into one solid (as in springSolid.ts). A level curve is a plain turned body. A track that stands on the plate is made
 * with a deeper cross-section and cut off at the plate.
 *
 * Built with z up, in the track's own frame (the upper end's middle at the origin, running towards +x), and stood up on y at the end.
 */

type Vec3 = { x: number; y: number; z: number };
const ORIGIN: Vec3 = { x: 0, y: 0, z: 0 };
const UP: Vec3 = { x: 0, y: 0, z: 1 };
/** z up to y up: (x, y, z) -> (x, z, -y). */
const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];
/** How far a cutter reaches past the face it cuts through. */
const REACH = 1;

/** The track's exact solid at the size its settings give, or stretched from it, y up, standing on y = 0 and centred in x and z. Throws when the kernel cannot build it. */
export function marbleTrackSolid(cad: OcctKernel, fields: MarbleTrackFields, stretch?: [number, number, number]): ShapeHandle {
  return withSolidHandles(cad, (own) => {
    const solid = buildMarbleTrackSolid(cad, own, marbleTrackLayout(fields));
    if (!stretch) return solid;
    const [x, y, z] = stretch;
    const stretched = applyCadTransform(cad, solid, [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]);
    return stretched === solid ? solid : own(stretched);
  });
}

/** The cross-section as a wire, each point placed by `at`; `foot` is how far its underside lies below the track's own. */
function sectionWire(cad: OcctKernel, own: OwnShape, layout: MarbleTrackLayout, foot: number, at: (u: number, v: number) => Vec3) {
  const { width, sectionHeight: top, channel, settings } = layout;
  const half = width / 2;
  const c = channel / 2;
  const line = (a: [number, number], b: [number, number]) => own(cad.makeLineEdge(at(...a), at(...b)));
  const floor = settings.marbleTrackWall;
  const groove = settings.marbleTrackFloor === "flat"
    ? [line([c, top], [c, floor]), line([c, floor], [-c, floor]), line([-c, floor], [-c, top])]
    : [own(cad.makeArcEdge(at(c, top), at(0, top - c), at(-c, top)))];
  return own(cad.makeWire([
    line([-half, -foot], [half, -foot]),
    line([half, -foot], [half, top]),
    line([half, top], [c, top]),
    ...groove,
    line([-c, top], [-half, top]),
    line([-half, top], [-half, -foot]),
  ]));
}

/** A curve about the z axis: its lower end on +x with its underside at z = 0, rising against the way it is run down. */
function curveBody(cad: OcctKernel, own: OwnShape, layout: MarbleTrackLayout, foot: number) {
  const { radius, angle, drop } = layout;
  const rising = layout.settings.marbleTrackTurn === "left" ? -1 : 1;
  const axis = { point: ORIGIN, direction: UP };
  const section = sectionWire(cad, own, layout, foot, (u, v) => ({ x: radius + u, y: 0, z: v }));
  const endFace = own(cad.makeFace(section));
  if (drop < 1e-6) return own(cad.revolve(endFace, axis, rising * angle));
  const pieces = Math.ceil(angle / (Math.PI / 2) - 1e-9);
  const turn = angle / pieces;
  const rise = drop / pieces;
  const helix = own(cad.makeHelixWireHanded(ORIGIN, UP, (rise * 2 * Math.PI) / turn, rise, radius, rising < 0));
  const swept = cad.getSubShapes(own(cad.sweepAdvanced(section, helix, { mode: FIXED_UP, up: UP })), "face").map(own);
  // The two end faces stand upright through the axis; every other face runs along the track.
  const ends = new Set([0, turn].map((at) => {
    const middle = { x: radius * Math.cos(at), y: rising * radius * Math.sin(at) };
    const off = (face: ShapeHandle) => {
      const box = cad.getBoundingBox(face);
      return Math.hypot((box.xmin + box.xmax) / 2 - middle.x, (box.ymin + box.ymax) / 2 - middle.y);
    };
    const planes = swept.filter((face) => cad.surfaceType(face) === "plane");
    return planes.reduce<ShapeHandle | undefined>((nearest, face) => (nearest === undefined || off(face) < off(nearest) ? face : nearest), undefined);
  }));
  const sides = swept.filter((face) => !ends.has(face));
  const moved = (face: ShapeHandle, step: number) => (step === 0 ? face : own(cad.translate(own(cad.rotate(face, axis, rising * step * turn)), 0, 0, step * rise)));
  const faces = [endFace, moved(endFace, pieces)];
  for (let step = 0; step < pieces; step += 1) for (const face of sides) faces.push(moved(face, step));
  const shells = cad.getSubShapes(own(cad.sew(faces, 1e-3)), "shell").map(own);
  if (shells.length !== 1) throw new Error(`The marble track sewed into ${shells.length} shells`);
  const solid = own(cad.makeSolid(shells[0]));
  return cad.getVolume(solid) > 0 ? solid : own(cad.makeSolid(own(cad.reverseShape(shells[0]))));
}

function buildMarbleTrackSolid(cad: OcctKernel, own: OwnShape, layout: MarbleTrackLayout): ShapeHandle {
  const { curved, run, drop, radius, angle, bounds, solid, pins } = layout;
  const deep = solid && drop > 1e-6;
  const foot = deep ? drop + REACH : 0;
  // Left of a track running towards +x is +y here.
  const side = layout.settings.marbleTrackTurn === "left" ? 1 : -1;
  let body: ShapeHandle;
  if (curved) {
    const lowerEnd = side * (angle - Math.PI / 2);
    body = own(cad.translate(own(cad.rotate(curveBody(cad, own, layout, foot), { point: ORIGIN, direction: UP }, lowerEnd)), 0, side * radius, 0));
  } else {
    const face = own(cad.makeFace(sectionWire(cad, own, layout, foot, (u, v) => ({ x: 0, y: u, z: drop + v }))));
    body = own(cad.extrude(face, run, 0, -drop));
  }
  const cutters: ShapeHandle[] = [];
  if (deep) {
    const depth = foot + REACH;
    const box = own(cad.makeBox(bounds.maxX - bounds.minX + 2 * REACH, bounds.maxZ - bounds.minZ + 2 * REACH, depth));
    cutters.push(own(cad.translate(box, bounds.minX - REACH, -bounds.maxZ - REACH, -depth)));
  }
  if (pins) {
    const heading = curved ? side * angle : 0;
    const gap = curved && angle > 1.5 * Math.PI && angle < 2 * Math.PI ? 2 * Math.PI - angle : 0;
    const ends = [
      { x: 0, y: 0, z: drop, heading: 0, inwards: 1 },
      curved
        ? { x: radius * Math.sin(angle), y: side * (radius - radius * Math.cos(angle)), z: 0, heading, inwards: -1 }
        : { x: run, y: 0, z: 0, heading, inwards: -1 },
    ];
    for (const end of ends) {
      const along = { x: Math.cos(end.heading) * end.inwards, y: Math.sin(end.heading) * end.inwards };
      for (const offset of [-pins.offset, pins.offset]) {
        // On a curve nearly closed into a full circle, the inner pin cutter must not reach across the gap into the opposite end.
        const clear = gap > 0 ? Math.max(0, radius - side * offset - pins.radius) * Math.tan(gap) : Infinity;
        const reach = clear <= REACH + 0.05 ? Math.min(REACH, Math.max(0.05, clear * 0.5)) : REACH;
        const mouth = { x: end.x - Math.sin(end.heading) * offset - along.x * reach, y: end.y + Math.cos(end.heading) * offset - along.y * reach, z: end.z + pins.height };
        const upright = own(cad.makeCylinder(pins.radius, pins.depth + reach));
        const lying = own(cad.rotate(upright, { point: ORIGIN, direction: { x: -along.y, y: along.x, z: 0 } }, Math.PI / 2));
        cutters.push(own(cad.translate(lying, mouth.x, mouth.y, mouth.z)));
      }
    }
  }
  for (const cutter of cutters) body = own(cad.cut(body, cutter));
  const solids = cad.isSolid(body) ? [body] : cad.getSubShapes(body, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The marble track came out as ${solids.length} solids`);
  const centred = own(cad.translate(solids[0], -(bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2, 0));
  return own(cad.transform(centred, Z_TO_Y_UP));
}
