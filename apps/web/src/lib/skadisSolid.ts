import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { railSlotHalfProfile, type SkadisCadHook, type SkadisCadPart, type SkadisCadRail, type SkadisCadRailPeg } from "@/lib/skadisGeometry";

/** The exact body of a Wall-System part: the slot back, the slot peg or the plain hook, by its fields. */
export function skadisPartSolid(cad: OcctKernel, fields: SkadisCadPart): ShapeHandle {
  if (!("part" in fields)) return skadisHookSolid(cad, fields);
  return fields.part === "railPeg" ? skadisRailPegSolid(cad, fields) : skadisRailSolid(cad, fields);
}

/** A wall hook, standing on y = 0. A tab meets the plate with an actual quarter cylinder. */
export function skadisHookSolid(cad: OcctKernel, fields: SkadisCadHook) {
  return withSolidHandles(cad, (own) => buildSkadisHookSolid(cad, own, fields));
}

function buildSkadisHookSolid(cad: OcctKernel, own: OwnShape, { arm, hooks, fillets, radius, arms }: SkadisCadHook) {
  const { width, height, plateBack, front, style, reach, thickness: t, inner, tip } = arm;
  const end = front + reach;
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    own(cad.makeBoxFromCorners({ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }));
  const pieces = [box(-width / 2, width / 2, 0, height, plateBack, front)];
  for (const { x0, x1, y0, y1, z0, z1 } of hooks) pieces.push(box(x0, x1, y0, y1, z0, z1));

  // The material between a square inside corner and its arc. The arm is on the other side of the plate.
  function root(x0: number, x1: number, y: number, z: number, r: number, side: number) {
    if (r <= 1e-6) return;
    const a = { x: x0, y, z: z + side * r };
    const b = { x: x0, y: y + r, z };
    const corner = { x: x0, y, z };
    const mid = r * (1 - Math.SQRT1_2);
    const arc = own(cad.makeArcEdge(a, { x: x0, y: y + mid, z: z + side * mid }, b));
    const boundary = own(cad.makeWire([arc, own(cad.makeLineEdge(b, corner)), own(cad.makeLineEdge(corner, a))]));
    const face = own(cad.makeFace(boundary));
    pieces.push(own(cad.extrude(face, x1 - x0, 0, 0)));
  }
  for (const { x0, x1, y, z, r } of fillets) root(x0, x1, y, z, r, -1);

  if (style === "pins") {
    const { knobLength, pinY, knob } = arm;
    for (const x of arm.pinXs) {
      pieces.push(own(cad.translate(own(cad.makeCylinder(t / 2, reach - knobLength)), x, pinY, front)));
      pieces.push(own(cad.translate(own(cad.makeCylinder(knob / 2, knobLength)), x, pinY, end - knobLength)));
    }
  }
  for (const [x0, x1] of arms) {
    if (style === "j") {
      const outer = inner + t,
        bend = end - outer;
      const at = (z: number, y: number) => ({ x: x0, y, z });
      const arc = (r: number, reverse: boolean) => {
        const a = at(bend, outer - r),
          b = at(bend + r, outer);
        return own(cad.makeArcEdge(reverse ? b : a, at(bend + r * Math.SQRT1_2, outer - r * Math.SQRT1_2), reverse ? a : b));
      };
      const edges: ShapeHandle[] = [];
      const line = (z: number, y: number, z1: number, y1: number) => {
        if (Math.hypot(z - z1, y - y1) > 1e-7) edges.push(own(cad.makeLineEdge(at(z, y), at(z1, y1))));
      };
      line(front, 0, bend, 0);
      edges.push(arc(outer, false));
      line(end, outer, end, outer + tip);
      line(end, outer + tip, end - t, outer + tip);
      line(end - t, outer + tip, end - t, outer);
      edges.push(arc(inner, true));
      line(bend, t, front, t);
      line(front, t, front, 0);
      const face = own(cad.makeFace(own(cad.makeWire(edges))));
      pieces.push(own(cad.extrude(face, x1 - x0, 0, 0)));
      root(x0, x1, t, front, Math.min(radius, bend - front, height - t), 1);
    } else {
      pieces.push(box(x0, x1, 0, t, front, end));
      const raised = style !== "fork" && tip > 1e-6;
      const r = Math.min(radius, height - t, raised ? (reach - t) / 2 : reach);
      root(x0, x1, t, front, r, 1);
      if (raised) {
        pieces.push(box(x0, x1, t, t + tip, end - t, end));
        root(x0, x1, t, end - t, Math.min(r, tip), -1);
      }
    }
  }
  const joined = own(cad.unifySameDomain(own(cad.fuseAll(pieces))));
  const solids = cad.isSolid(joined) ? [joined] : cad.getSubShapes(joined, "solid").map(own);
  if (solids.length !== 1) throw new Error("The wall hook is not a valid solid");
  return solids[0];
}

type Vec3 = { x: number; y: number; z: number };

/**
 * The slot back (Discussion #2449, #2844; asked for in #2853) as an exact body: its plate with the slots cut into the
 * back face, from the same cross-section and the same measures as its display mesh (skadisRailSolid in
 * skadisGeometry.ts). Every slot is open at the bottom edge and ends in its stop near the top. The round slot's stop
 * is the half cross-section turned half round, so it has true cylinders and a true cone where the mesh has 64 chords;
 * the eight-sided slot is one body of flat faces, its stop's flats lying at the cross-section's widths as the mesh's do.
 *
 * Built in the shape's own frame (y up, the bottom at y = 0, centred on x and z), the back face at z = -depth / 2.
 */
export function skadisRailSolid(cad: OcctKernel, fields: SkadisCadRail): ShapeHandle {
  return withSolidHandles(cad, (own) => buildSkadisRailSolid(cad, own, fields));
}

function buildSkadisRailSolid(cad: OcctKernel, own: OwnShape, { width, height, depth, slot, slots, stop }: SkadisCadRail): ShapeHandle {
  const back = -depth / 2;
  const plate = own(cad.makeBoxFromCorners({ x: -width / 2, y: 0, z: back }, { x: width / 2, y: height, z: depth / 2 }));
  /** The one solid a boolean or a sewing left; throws when there is none or there are several. */
  const oneSolid = (shape: ShapeHandle, what: string) => {
    const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
    if (solids.length !== 1) throw new Error(`The ${what} came out as ${solids.length} solids`);
    return solids[0];
  };
  const polygon = (points: Vec3[]) => own(cad.makeFace(own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])))))));
  // Half the cross-section as (half width, depth into the back); it starts behind the back face, so no skin is left.
  const half = railSlotHalfProfile(slot);
  // The cutters reach this far below the bottom edge, for the same reason.
  const below = 1;

  /** The round slot about x = 0: the cross-section run up to the stop, and half of it turned over the top for the stop. */
  const roundCutter = () => {
    const section = [...half.slice(1, -1), ...half.slice(1, -1).reverse().map(([x, d]): [number, number] => [-x, d])];
    const run = own(cad.extrude(polygon(section.map(([x, d]) => ({ x, y: -below, z: back + d }))), 0, stop + below, 0));
    const end = own(cad.revolve(polygon(half.map(([x, d]) => ({ x, y: stop, z: back + d }))), { point: { x: 0, y: stop, z: 0 }, direction: { x: 0, y: 0, z: 1 } }, Math.PI));
    return oneSolid(own(cad.unifySameDomain(own(cad.fuse(run, end)))), "slot back's slot");
  };

  /**
   * The eight-sided slot about x = 0 as one body of flat faces: at every depth its outline is the run's two sides and
   * the upper half of the octagon whose flats lie at that depth's width, so the faces between two depths are flat too.
   */
  const octagonCutter = () => {
    const corner = Math.tan(Math.PI / 8);
    const outline = ([w, d]: [number, number]): Vec3[] =>
      [[-w, -below], [w, -below], [w, stop + w * corner], [w * corner, stop + w], [-w * corner, stop + w], [-w, stop + w * corner]].map(([x, y]) => ({ x, y, z: back + d }));
    const levels = half.slice(1, -1).map(outline);
    const faces = [polygon(levels[0]), polygon(levels[levels.length - 1])];
    for (let level = 0; level + 1 < levels.length; level += 1) {
      const near = levels[level];
      const far = levels[level + 1];
      near.forEach((point, index) => {
        const next = (index + 1) % near.length;
        faces.push(polygon([point, near[next], far[next], far[index]]));
      });
    }
    // The kernel may sew the faces with their inside out; a cutter turned so would cut nothing.
    const sewn = oneSolid(own(cad.sewAndSolidify(faces)), "slot back's slot");
    return cad.getVolume(sewn) < 0 ? own(cad.reverseShape(sewn)) : sewn;
  };

  const cutter = slot === "octagon" ? octagonCutter() : roundCutter();
  if (!cad.isValid(cutter) || !(cad.getVolume(cutter) > 0)) throw new Error("The slot back's slot is not a valid solid");
  return oneSolid(own(cad.unifySameDomain(own(cad.cutAll(plate, slots.map((x) => own(cad.translate(cutter, x, 0, 0))))))), "slot back");
}

/**
 * The slot peg (Discussion #2449; asked for in #2853) as an exact body: its cross-section with the screw hole and the
 * countersink at the head, turned once round its axis, from the same profile and measures as its display mesh
 * (skadisRailPegSolid in skadisGeometry.ts). So the neck and the head are true cylinders, the 45° step between them and
 * the countersink true cones, where the mesh has 64 and 32 chords.
 *
 * Built in the shape's own frame: standing on its neck at y = 0, its axis along y through x = z = 0, the head on top.
 */
export function skadisRailPegSolid(cad: OcctKernel, fields: SkadisCadRailPeg): ShapeHandle {
  return withSolidHandles(cad, (own) => buildSkadisRailPegSolid(cad, own, fields));
}

function buildSkadisRailPegSolid(cad: OcctKernel, own: OwnShape, { profile, height, hole, head }: SkadisCadRailPeg): ShapeHandle {
  const bore = hole / 2;
  const sink = (head - hole) / 2;
  // The profile runs from its axis outwards; the hole takes the part nearer the axis than the bore, all the way up,
  // and the countersink widens it 45° to the screw head's width at the top.
  const outline: Array<[number, number]> = [
    [bore, 0],
    ...profile.filter(([radius]) => radius > bore),
    [head / 2, height],
    [bore, height - sink],
  ];
  const points = outline.map(([radius, y]) => ({ x: radius, y, z: 0 }));
  const edges = points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])));
  const face = own(cad.makeFace(own(cad.makeWire(edges))));
  const turned = own(cad.revolve(face, { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 } }, 2 * Math.PI));
  const solids = cad.isSolid(turned) ? [turned] : cad.getSubShapes(turned, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The slot peg came out as ${solids.length} solids`);
  return solids[0];
}
