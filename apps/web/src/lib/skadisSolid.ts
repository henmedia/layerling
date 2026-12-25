import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { railSlotHalfProfile, skadisSnapLockSides, type SkadisBox, type SkadisCadHolder, type SkadisCadHook, type SkadisCadPart, type SkadisCadRail, type SkadisCadRailPeg, type SkadisCadRoom, type SkadisCadSnapPeg, type SkadisFillet } from "@/lib/skadisGeometry";

/** The exact body of a Wall-System part: the slot back, the slot peg, the snap peg, the box, the cup or the hook, by its fields. */
export function skadisPartSolid(cad: OcctKernel, fields: SkadisCadPart): ShapeHandle {
  if (!("part" in fields)) return skadisHookSolid(cad, fields);
  if (fields.part === "bin" || fields.part === "cup") return skadisHolderSolid(cad, fields);
  if (fields.part === "snapPeg") return skadisSnapPegSolid(cad, fields);
  return fields.part === "railPeg" ? skadisRailPegSolid(cad, fields) : skadisRailSolid(cad, fields);
}

/** A wall hook, standing on y = 0. A tab meets the plate with an actual quarter cylinder. */
export function skadisHookSolid(cad: OcctKernel, fields: SkadisCadHook) {
  return withSolidHandles(cad, (own) => buildSkadisHookSolid(cad, own, fields));
}

function buildSkadisHookSolid(cad: OcctKernel, own: OwnShape, { arm, hooks, fillets, radius, arms, lock }: SkadisCadHook) {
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
  let joined = own(cad.unifySameDomain(own(cad.fuseAll(pieces))));
  if (lock) joined = withSnapLock(cad, own, joined, lock);
  const solids = cad.isSolid(joined) ? [joined] : cad.getSubShapes(joined, "solid").map(own);
  if (solids.length !== 1) throw new Error("The wall hook is not a valid solid");
  return solids[0];
}

type Vec3 = { x: number; y: number; z: number };

/** A closed run of straight edges. */
function polygonFace(cad: OcctKernel, own: OwnShape, points: Vec3[]) {
  return own(cad.makeFace(own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])))))));
}

/** One step of an outline: straight to `to`, or, with `via`, an arc through it. */
type Step = { to: [number, number]; via?: [number, number] };

/** A face from an outline of lines and arcs, its (u, v) points placed by `at`. Steps of no length are left out. */
function outlineFace(cad: OcctKernel, own: OwnShape, start: [number, number], steps: Step[], at: (u: number, v: number) => Vec3) {
  const edges: ShapeHandle[] = [];
  let from = start;
  for (const { to, via } of steps) {
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 1e-7) continue;
    edges.push(own(via ? cad.makeArcEdge(at(...from), at(...via), at(...to)) : cad.makeLineEdge(at(...from), at(...to))));
    from = to;
  }
  return own(cad.makeFace(own(cad.makeWire(edges))));
}

/**
 * The steps round a polygon with square corners, each rounded by its radius (0: sharp): a line up to where the arc
 * begins, then the quarter arc. Returns where the outline starts too.
 */
function roundedSteps(corners: { at: [number, number]; r: number }[]) {
  const unit = (a: [number, number], b: [number, number]): [number, number] => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  };
  const bends = corners.map(({ at, r }, index) => {
    const into = unit(corners[(index + corners.length - 1) % corners.length].at, at);
    const out = unit(at, corners[(index + 1) % corners.length].at);
    const begin: [number, number] = [at[0] - into[0] * r, at[1] - into[1] * r];
    const end: [number, number] = [at[0] + out[0] * r, at[1] + out[1] * r];
    const centre = [begin[0] + out[0] * r, begin[1] + out[1] * r];
    const via: [number, number] = [centre[0] + r * (into[0] - out[0]) * Math.SQRT1_2, centre[1] + r * (into[1] - out[1]) * Math.SQRT1_2];
    return { begin, end, via, r };
  });
  const steps: Step[] = [];
  for (let index = 1; index <= bends.length; index += 1) {
    const { begin, end, via, r } = bends[index % bends.length];
    steps.push({ to: begin });
    if (r > 1e-7) steps.push({ to: end, via });
  }
  return { start: bends[0].end, steps };
}

/**
 * The snap lock cut into the hook's plate, as snapLockSolid cuts the mesh: round every tongue the cuts with rounded ends,
 * the room in front of it less the wedge that thickens the legs, the bevel at its top, and the catch on its back with a
 * true cylinder, cone and flat slopes. With `keepFaces` the body's own faces stay as they are: only the cutters' and the catches' are merged.
 */
function withSnapLock(cad: OcctKernel, own: OwnShape, body: ShapeHandle, lock: NonNullable<SkadisCadHook["lock"]>, keepFaces = false): ShapeHandle {
  const { root, split, height, plateBack, tongueFront, roomFront, catchRadius, catchMiddle, catchBottom, catchReach, carrier, cut, slope, catchLength } = lock;
  const top = height + 1;
  const { wedge, bevel } = skadisSnapLockSides(lock);
  const across = (points: [number, number, number][], x0: number, x1: number) => own(cad.extrude(polygonFace(cad, own, points.map(([, y, z]) => ({ x: x0, y, z }))), x1 - x0, 0, 0));
  const prism = (face: ShapeHandle, from: number, to: number) => own(cad.translate(own(cad.extrude(face, 0, 0, to - from)), 0, 0, from));
  const flat = (u: number, v: number): Vec3 => ({ x: u, y: v, z: 0 });
  const rounded = (corners: { at: [number, number]; r: number }[]) => {
    const { start, steps } = roundedSteps(corners);
    return outlineFace(cad, own, start, steps, flat);
  };
  const cutters: ShapeHandle[] = [];
  const catches: ShapeHandle[] = [];
  const round = 0.25;
  for (const { x, inner, left, right } of lock.tongues) {
    const corner = (u: number, v: number, r = 0) => ({ at: [u, v] as [number, number], r });
    // The U-shaped cut over the carrier, then one beside each leg where the plate goes on there.
    cutters.push(prism(rounded([
      corner(x + carrier, root, round), corner(x + inner, root, round), corner(x + inner, split + cut, round), corner(x - inner, split + cut, round),
      corner(x - inner, root, round), corner(x - carrier, root, round), corner(x - carrier, split), corner(x + carrier, split),
    ]), plateBack - 0.02, roomFront));
    for (const [sign, side] of [[-1, left], [1, right]] as const) {
      // A leg that reaches the plate's edge has nothing beside it.
      if (Math.abs(side.cut - side.leg - 1) < 1e-9) continue;
      const near = x + sign * side.leg;
      const far = x + sign * side.cut;
      const [a, b] = near < far ? [near, far] : [far, near];
      cutters.push(prism(rounded([corner(a, root, round), corner(b, root, round), corner(b, top, round), corner(a, top, round)]), plateBack - 0.02, roomFront));
    }
    // The room in front of the tongue, open at the top.
    const room = prism(polygonFace(cad, own, [
      [x - left.cut, root], [x - carrier, root], [x - carrier, split], [x + carrier, split], [x + carrier, root], [x + right.cut, root], [x + right.cut, top], [x - left.cut, top],
    ].map(([u, v]) => flat(u, v))), tongueFront, roomFront);
    cutters.push(own(cad.cut(room, across(wedge, x - left.cut - 1, x + right.cut + 1))));
    cutters.push(across(bevel, x - left.leg - cut / 2, x + right.leg + cut / 2));

    // The catch: straight from inside the tongue to where its slopes begin, then sloping in to its end.
    const end = plateBack - catchReach;
    const shoulder = end + catchLength;
    const dee = outlineFace(cad, own, [x + catchRadius, catchMiddle], [
      { to: [x - catchRadius, catchMiddle], via: [x, catchMiddle + catchRadius] },
      { to: [x - catchRadius, catchBottom] },
      { to: [x + catchRadius, catchBottom] },
      { to: [x + catchRadius, catchMiddle] },
    ], flat);
    catches.push(prism(dee, shoulder, tongueFront - 0.2));
    // The round top: half a turn of its side section, a true cone.
    const section = polygonFace(cad, own, [[0, end], [catchRadius - slope, end], [catchRadius, shoulder], [0, shoulder]].map(([r, z]) => ({ x: x + r, y: catchMiddle, z })));
    catches.push(own(cad.revolve(section, { point: { x, y: catchMiddle, z: 0 }, direction: { x: 0, y: 0, z: 1 } }, Math.PI)));
    // Below it, what two sloping prisms have in common: the sides and the underside, flat.
    const low = catchBottom - 1;
    const sides = polygonFace(cad, own, [[-(catchRadius - slope), end], [catchRadius - slope, end], [catchRadius, shoulder], [-catchRadius, shoulder]].map(([r, z]) => ({ x: x + r, y: low, z })));
    const under = polygonFace(cad, own, [[catchMiddle, end], [catchBottom + slope, end], [catchBottom, shoulder], [catchMiddle, shoulder]].map(([y, z]) => ({ x: x - catchRadius - 1, y, z })));
    catches.push(own(cad.common(own(cad.extrude(sides, 0, catchMiddle - low, 0)), own(cad.extrude(under, 2 * catchRadius + 2, 0, 0)))));
  }
  if (keepFaces) {
    const whole = (pieces: ShapeHandle[]) => own(cad.unifySameDomain(own(cad.fuseAll(pieces))));
    return own(cad.fuse(own(cad.cut(body, whole(cutters))), whole(catches)));
  }
  const opened = own(cad.cutAll(body, cutters));
  return own(cad.unifySameDomain(own(cad.fuseAll([opened, ...catches]))));
}

/**
 * The Nordic Snap Peg (Discussion #2921) as an exact body, from the same plan as its mesh (snapPegSolid in
 * skadisGeometry.ts): the block and arm with arcs at their corners, the slots beside the spring, the spring and the tab
 * with the nose. It lies flat, pulled up to the slot's width.
 */
export function skadisSnapPegSolid(cad: OcctKernel, fields: SkadisCadSnapPeg): ShapeHandle {
  return withSolidHandles(cad, (own) => buildSkadisSnapPegSolid(cad, own, fields));
}

function buildSkadisSnapPegSolid(cad: OcctKernel, own: OwnShape, fields: SkadisCadSnapPeg): ShapeHandle {
  const { bottom, above, armTop, body, front, back, root, tip, tipBack, top, inner, outer, slab, spring, tab, slots } = fields;
  // The plan's (y, z) lies in the floor: y along x, z along z, both centred as the mesh is.
  const at = (y: number, z: number): Vec3 => ({ x: y - (top + bottom) / 2, y: 0, z: z - (front - back) / 2 });
  const pulled = (face: ShapeHandle) => own(cad.extrude(face, 0, slab, 0));
  const outline = (corners: { at: [number, number]; r: number }[]) => {
    const { start, steps } = roundedSteps(corners);
    return outlineFace(cad, own, start, steps, at);
  };
  const corner = (y: number, z: number, r: number) => ({ at: [y, z] as [number, number], r });

  // The block and the arm: inner corners and outer ones rounded, the face on the board sharp and flat to its edge.
  const head = [corner(bottom, 0, 0), corner(above, 0, 0), corner(above, body, outer), corner(armTop, body, inner)];
  let holder: ShapeHandle;
  if (tip <= 1e-7) {
    holder = pulled(outline([...head, corner(armTop, front, outer), corner(bottom, front, outer)]));
  } else if (tip >= inner + outer) {
    holder = pulled(outline([...head, corner(armTop, tipBack, inner), corner(armTop + tip, tipBack, outer), corner(armTop + tip, front, outer), corner(bottom, front, outer)]));
  } else {
    // A tip too low for both roundings: the two arcs run into each other with no flat between them.
    const zIn = inner > tip ? tipBack - Math.sqrt(inner * inner - (inner - tip) ** 2) : tipBack;
    const centreIn: [number, number] = [armTop + inner, inner > tip ? zIn : tipBack - inner];
    const yOut = armTop + tip - outer;
    const zOut = centreIn[1] + Math.sqrt((inner + outer) ** 2 - (centreIn[0] - yOut) ** 2);
    const toward = (from: [number, number], to: [number, number], r: number): [number, number] => {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      return [from[0] + (r * (to[0] - from[0])) / length, from[1] + (r * (to[1] - from[1])) / length];
    };
    const between = (centre: [number, number], a: [number, number], b: [number, number], r: number) =>
      toward(centre, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], r);
    const meet = toward(centreIn, [yOut, zOut], inner);
    const first: [number, number] = [armTop, centreIn[1]];
    const last: [number, number] = [armTop + tip, zOut];
    // Outlined with square corners where the arcs go, which then take their place.
    const { start, steps } = roundedSteps([...head, corner(armTop, zOut, 0), corner(armTop + tip, zOut, 0), corner(armTop + tip, front, outer), corner(bottom, front, outer)]);
    const bend = steps.findIndex((step) => Math.abs(step.to[0] - armTop) < 1e-9 && Math.abs(step.to[1] - zOut) < 1e-9);
    steps.splice(bend, 2,
      { to: first },
      { to: meet, via: between(centreIn, first, meet, inner) },
      { to: last, via: between([yOut, zOut], meet, last, outer) },
    );
    holder = pulled(outlineFace(cad, own, start, steps, at));
  }
  // The room beside the spring, round at the root so that the spring does not break off at a notch.
  const room = slots.map(([y0, y1]) => pulled(outline([corner(y0, -2, 0), corner(y1, -2, 0), corner(y1, root, 0.25), corner(y0, root, 0.25)])));
  const parts = [own(cad.cutAll(holder, room)), ...[spring, tab].map((ring) => pulled(polygonFace(cad, own, ring.map(([y, z]) => at(y, z)))))];
  const joined = own(cad.unifySameDomain(own(cad.fuseAll(parts))));
  const solids = cad.isSolid(joined) ? [joined] : cad.getSubShapes(joined, "solid").map(own);
  if (solids.length !== 1) throw new Error("The snap peg is not a valid solid");
  return solids[0];
}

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

/**
 * The Nordic Box and the Nordic Cup as exact bodies, from the same plan as their meshes (skadisPartSolid in
 * skadisGeometry.ts): the outside with the hooks and a box's label holder joined to it, then the inside and the grip
 * notches cut out, then the snap lock. Round corners are true cylinders, the cup's walls true elliptic ones. A box with
 * a loose divider insert comes out as two solids, as its mesh is two bodies.
 *
 * Built in the shape's own frame (y up, the bottom at y = 0, centred on x and z).
 */
export function skadisHolderSolid(cad: OcctKernel, fields: SkadisCadHolder): ShapeHandle {
  return withSolidHandles(cad, (own) => buildSkadisHolderSolid(cad, own, fields));
}

/** How far a cutter reaches past the body where it is open. */
const HOLDER_CUT_REACH = 1;

function buildSkadisHolderSolid(cad: OcctKernel, own: OwnShape, fields: SkadisCadHolder): ShapeHandle {
  const { height, floor } = fields;
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    own(cad.makeBoxFromCorners({ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }));
  const upright = (outline: Outline, from: number, to: number) => own(cad.extrude(outline(from), 0, to - from, 0));
  const oneSolid = (shape: ShapeHandle, what: string) => {
    const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
    if (solids.length !== 1 || !cad.isValid(solids[0])) throw new Error(`The ${what} came out as ${solids.length} solids or is not valid`);
    return solids[0];
  };
  const joined = (pieces: ShapeHandle[]) => (pieces.length > 1 ? own(cad.unifySameDomain(own(cad.fuseAll(pieces)))) : pieces[0]);
  /** Merges the faces a box's cuts left in pieces; a cup's walls stay as they were drawn (OVAL_PIECE). */
  const merged = (shape: ShapeHandle) => (fields.part === "cup" ? shape : own(cad.unifySameDomain(shape)));

  // The outside, whole, with everything that stands on it.
  const hooks = [...holderHooks(cad, own, fields), ...fields.fillets.map((fillet) => rootFillet(cad, own, fillet))];
  const pieces = [upright(fields.part === "cup" ? cupOutline(cad, own, fields) : roomOutline(cad, own, fields.outline), 0, height)];
  if (hooks.length > 0) pieces.push(joined(hooks));
  if (fields.part === "bin" && fields.label) pieces.push(labelHolder(cad, own, fields.face, height, fields.label));

  // The inside and the grip notches.
  const cutters: ShapeHandle[] = [];
  let insert: ShapeHandle | null = null;
  if (fields.part === "cup") {
    // A cup without a floor is open below as well.
    for (const outline of cupRoomOutlines(cad, own, fields)) cutters.push(upright(outline, floor > 0 ? floor : -HOLDER_CUT_REACH, height + HOLDER_CUT_REACH));
    const across = fields.width / 2 + HOLDER_CUT_REACH;
    // On a shallow cup the middle lies in the snap lock's back, whose skin the cut would open.
    const from = fields.snapLock ? Math.max(fields.middle, fields.plateBack + fields.back) : fields.middle;
    for (const notch of fields.notches) {
      // The skin that would stay beside the plate goes as well (skadisCupNotchBeside).
      const start = notch.side === "front" && fields.beside ? fields.beside.from : from;
      const cutter = notchCutter(cad, own, notch, height, notch.side === "front" ? [start, fields.front + HOLDER_CUT_REACH] : [0, across]);
      cutters.push(start < from ? own(cad.cut(cutter, box(-fields.half, fields.half, -HOLDER_CUT_REACH, height + 1000, fields.plateBack - HOLDER_CUT_REACH, fields.plateBack + fields.back))) : cutter);
    }
  } else if (fields.room) {
    const { room, dividers } = fields;
    /** A room up to the rim, less the dividers that stand in it. */
    const roomCutter = (inside: SkadisCadRoom, bottom: number) => {
      const space = upright(roomOutline(cad, own, inside), bottom, height + HOLDER_CUT_REACH);
      if (!dividers) return space;
      const half = dividers.thickness / 2;
      const walls = [
        ...dividers.xs.map((x) => box(x - half, x + half, bottom - HOLDER_CUT_REACH, dividers.top, inside.z0 - HOLDER_CUT_REACH, inside.z1 + HOLDER_CUT_REACH)),
        ...dividers.zs.map((z) => box(inside.x0 - HOLDER_CUT_REACH, inside.x1 + HOLDER_CUT_REACH, bottom - HOLDER_CUT_REACH, dividers.top, z - half, z + half)),
      ];
      return own(cad.cutAll(space, walls));
    };
    cutters.push(fields.insert ? upright(roomOutline(cad, own, room), floor, height + HOLDER_CUT_REACH) : roomCutter(room, floor));
    const outside = { front: fields.face + HOLDER_CUT_REACH, side: fields.width / 2 + HOLDER_CUT_REACH };
    // Through the wall only, so that a divider which ends there stays whole.
    for (const notch of fields.notches) cutters.push(notchCutter(cad, own, notch, height, notch.side === "front" ? [room.z1, outside.front] : [room.x1, outside.side]));
    if (fields.insert) {
      const { outer, inner, bottom } = fields.insert;
      const tray = own(cad.cut(upright(roomOutline(cad, own, outer), bottom, dividers!.top), roomCutter(inner, dividers!.bottom)));
      // As in the mesh, a notch takes all of the insert's wall that it meets from the middle outwards.
      const middle = (fields.plateBack + fields.face) / 2;
      const from = fields.snapLock ? Math.max(middle, fields.plateBack + fields.back) : middle;
      const bands = fields.notches.map((notch) => {
        const cutter = notchCutter(cad, own, notch, height, notch.side === "front" ? [from, outside.front] : [0, outside.side]);
        return own(cad.cut(cutter, upright(roomOutline(cad, own, inner), -HOLDER_CUT_REACH, height + 2)));
      });
      insert = own(cad.unifySameDomain(bands.length > 0 ? own(cad.cutAll(tray, bands)) : tray));
    }
  }
  let body = pieces.length > 1 ? merged(own(cad.fuseAll(pieces))) : pieces[0];
  if (cutters.length > 0) body = merged(own(cad.cutAll(body, cutters)));
  if (fields.lock) body = withSnapLock(cad, own, body, fields.lock, fields.part === "cup");
  body = oneSolid(body, fields.part === "cup" ? "cup" : "box");
  if (!insert) return body;
  // The insert lies in the box as a body of its own, not joined to it.
  const loose = cad.isSolid(insert) ? [insert] : cad.getSubShapes(insert, "solid").map(own);
  return own(cad.makeCompound([body, ...loose]));
}

/** An outline in the floor plane as a face at this height. */
type Outline = (y: number) => ShapeHandle;

/** A box's outside or one of its rooms: square at the back, its front corners rounded. */
function roomOutline(cad: OcctKernel, own: OwnShape, { x0, x1, z0, z1, corner: r }: SkadisCadRoom): Outline {
  return (y) => {
    const at = (u: number, v: number): Vec3 => ({ x: u, y, z: v });
    const centre = z1 - r;
    if (r <= 1e-6) return polygonFace(cad, own, [at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)]);
    // Arcs that would start behind the room's back are cut off there.
    const from = centre >= z0 ? 0 : Math.asin(Math.min(1, (z0 - centre) / r));
    const middle = (from + Math.PI / 2) / 2;
    const point = (sign: number, angle: number): [number, number] => [(sign > 0 ? x1 - r : x0 + r) + sign * r * Math.cos(angle), centre + r * Math.sin(angle)];
    const back = Math.max(z0, centre);
    return outlineFace(cad, own, [point(-1, from)[0], z0], [
      { to: [point(1, from)[0], z0] },
      { to: [point(1, from)[0], back] },
      { to: [x1 - r, z1], via: point(1, middle) },
      { to: [x0 + r, z1] },
      { to: [point(-1, from)[0], back], via: point(-1, middle) },
      { to: [point(-1, from)[0], z0] },
    ], at);
  };
}

type CupFields = Extract<SkadisCadHolder, { part: "cup" }>;

/**
 * The most of an oval cup's wall that is one face, as an angle. A program that opens the STEP file with this kernel
 * draws a longer face that a grip notch cuts into up to 0.15 mm off the true wall, however fine it draws it; pieces of
 * an eighth come out right. That is why the faces of a cup are not merged again after its cuts.
 */
const OVAL_PIECE = Math.PI / 4;

/** One run of a cup's outline: straight to a point, or along its ellipse from one angle to another. */
type CupRun = { to: [number, number] } | { from: number; until: number };

/** A closed outline of straight runs and arcs of the ellipse round (0, middle); every run starts where the last ended. */
function cupFace(cad: OcctKernel, own: OwnShape, rx: number, rz: number, middle: number, start: [number, number], runs: CupRun[]): Outline {
  return (y) => {
    const at = ([x, z]: [number, number]): Vec3 => ({ x, y, z });
    const on = (angle: number): [number, number] => [rx * Math.cos(angle), middle + rz * Math.sin(angle)];
    const edges: ShapeHandle[] = [];
    let last = start;
    for (const run of runs) {
      if ("to" in run) {
        if (Math.hypot(run.to[0] - last[0], run.to[1] - last[1]) > 1e-7) edges.push(own(cad.makeLineEdge(at(last), at(run.to))));
        last = run.to;
        continue;
      }
      const { from, until } = run;
      last = on(until);
      if (Math.abs(rx - rz) < 1e-7) {
        edges.push(own(cad.makeArcEdge(at(on(from)), at(on((from + until) / 2)), at(on(until)))));
        continue;
      }
      const centre = { x: 0, y, z: middle };
      const down = { x: 0, y: -1, z: 0 };
      const count = Math.ceil((until - from) / OVAL_PIECE - 1e-9);
      for (let piece = 0; piece < count; piece += 1) {
        const begin = from + ((until - from) * piece) / count;
        const end = from + ((until - from) * (piece + 1)) / count;
        // The kernel wants the longer radius first; a cup deeper than wide is measured from its front.
        edges.push(own(rx > rz
          ? cad.makeEllipseArc(centre, down, rx, rz, begin, end, { x: 1, y: 0, z: 0 })
          : cad.makeEllipseArc(centre, down, rz, rx, begin - Math.PI / 2, end - Math.PI / 2, { x: 0, y: 0, z: 1 })));
      }
    }
    return own(cad.makeFace(own(cad.makeWire(edges))));
  };
}

/**
 * How near the ellipse may come to the plate's side or front corner before the two count as touching. The kernel cannot
 * join a strip or a step narrower than some hundredths of a micrometre, and the cup was then left out of the file.
 */
const CUP_TOUCH = 1e-4;

/** The angle at which the ellipse's right half crosses this z. */
const ellipseAngleAt = (z: number, rz: number, middle: number) => Math.asin(Math.max(-1, Math.min(1, (z - middle) / rz)));

/**
 * The cup's outside: its ellipse and the back plate in one outline. Drawn as one, since the ellipse touches the plate's
 * back face in a line, which the kernel joins badly.
 */
function cupOutline(cad: OcctKernel, own: OwnShape, { rx, rz, middle, half, plateBack, back }: CupFields): Outline {
  const plateFront = plateBack + back;
  const runs: CupRun[] = [];
  // Up the right side, over the front, and down the left one.
  const left: CupRun[] = [];
  const line = (x: number, z: number) => {
    runs.push({ to: [x, z] });
    left.unshift({ to: [-x, z] });
  };
  const side = half < rx - CUP_TOUCH ? Math.acos(half / rx) : 0;
  const low = middle - rz * Math.sin(side);
  const high = middle + rz * Math.sin(side);
  const overFront = (from: number) => runs.push({ from, until: Math.PI - from });
  if (side > 0 && low < plateFront - 1e-7 && high > plateFront - CUP_TOUCH) {
    // The ellipse comes out of the plate's side and stays outside to the front.
    line(half, low);
    overFront(-side);
  } else {
    if (side > 0 && high <= plateFront - CUP_TOUCH) {
      // It bulges out of the plate's side and goes back in.
      runs.push({ to: [half, low] }, { from: -side, until: side });
      left.unshift({ to: [-half, plateFront] }, { to: [-half, high] }, { from: Math.PI - side, until: Math.PI + side });
      runs.push({ to: [half, plateFront] });
    } else {
      line(half, plateFront);
    }
    if (plateFront < middle + rz - CUP_TOUCH) {
      const angle = ellipseAngleAt(plateFront, rz, middle);
      runs.push({ to: [rx * Math.cos(angle), plateFront] });
      overFront(angle);
    }
  }
  return cupFace(cad, own, rx, rz, middle, [half, plateBack], [...runs, ...left, { to: [-half, plateBack] }, { to: [half, plateBack] }]);
}

/** The cup's inside, its inner ellipse less the back plate: one room, or on a shallow cup up to three. */
function cupRoomOutlines(cad: OcctKernel, own: OwnShape, { inner, middle, half, plateBack, back }: CupFields): Outline[] {
  if (!inner) return [];
  const { rx, rz } = inner;
  let plateFront = plateBack + back;
  const face = (start: [number, number], runs: CupRun[]) => cupFace(cad, own, rx, rz, middle, start, runs);
  const on = (angle: number): [number, number] => [rx * Math.cos(angle), middle + rz * Math.sin(angle)];
  if (middle - rz >= plateFront - 1e-7) return [face(on(-Math.PI / 2), [{ from: -Math.PI / 2, until: Math.PI / 2 }, { from: Math.PI / 2, until: 1.5 * Math.PI }])];
  const side = half < rx - CUP_TOUCH ? Math.acos(half / rx) : 0;
  const low = middle - rz * Math.sin(side);
  const high = middle + rz * Math.sin(side);
  // Where the inner wall meets the plate's front corner, the rooms beside the plate and before it would touch in a line.
  if (side > 0 && Math.abs(high - plateFront) < CUP_TOUCH) plateFront = high - CUP_TOUCH;
  if (side > 0 && low < plateFront - 1e-7 && high > plateFront + 1e-7) {
    // Round the plate on both sides, down to where the inner wall meets the plate's side.
    return [face([half, low], [{ from: -side, until: Math.PI + side }, { to: [-half, plateFront] }, { to: [half, plateFront] }, { to: [half, low] }])];
  }
  const rooms: Outline[] = [];
  if (side > 0 && high <= plateFront + 1e-7) {
    rooms.push(face([half, low], [{ from: -side, until: side }, { to: [half, low] }]));
    rooms.push(face([-half, high], [{ from: Math.PI - side, until: Math.PI + side }, { to: [-half, high] }]));
  }
  if (plateFront < middle + rz - CUP_TOUCH) {
    const angle = ellipseAngleAt(plateFront, rz, middle);
    rooms.push(face(on(angle), [{ from: angle, until: Math.PI - angle }, { to: on(angle) }]));
  }
  return rooms;
}

/** The material between a tab's top and the back, up to a true quarter cylinder. */
function rootFillet(cad: OcctKernel, own: OwnShape, { x0, x1, y, z, r }: SkadisFillet) {
  const mid = r * (1 - Math.SQRT1_2);
  const face = outlineFace(cad, own, [y, z - r], [{ to: [y + r, z], via: [y + mid, z - mid] }, { to: [y, z] }, { to: [y, z - r] }], (u, v) => ({ x: x0, y: u, z: v }));
  return own(cad.extrude(face, x1 - x0, 0, 0));
}

/** The hooks and pegs on the back: plain boxes, or with their outer edges rounded. */
function holderHooks(cad: OcctKernel, own: OwnShape, { hooks, round, plateBack }: SkadisCadHolder): ShapeHandle[] {
  const plain = ({ x0, x1, y0, y1, z0, z1 }: SkadisBox) => own(cad.makeBoxFromCorners({ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }));
  if (round <= 0) return hooks.map(plain);
  return hooks.map((piece, index) => {
    // A tab with a lip reaches back through it, so that the two meet without a groove on top.
    const tab = Math.abs(piece.z1 - plateBack) < 1e-9;
    const lip = tab ? hooks[index + 1] : undefined;
    const reach = lip && Math.abs(lip.x0 - piece.x0) < 1e-9 && Math.abs(lip.z1 - piece.z0) < 1e-9 ? { ...piece, z0: lip.z0 } : piece;
    return roundedBox(cad, own, reach, round, tab);
  });
}

/** A box with every edge rounded; with `flatFront` its front face stays flat and only the corners in it are round. */
function roundedBox(cad: OcctKernel, own: OwnShape, piece: SkadisBox, radius: number, flatFront: boolean): ShapeHandle {
  const { x0, x1, y0, y1, z0, z1 } = piece;
  const r = Math.min(radius, Math.min(x1 - x0, y1 - y0, z1 - z0) / 2 - 0.005);
  const solid = own(cad.makeBoxFromCorners({ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }));
  const edges = cad.getSubShapes(solid, "edge").map(own).filter((edge) => !flatFront || cad.getBoundingBox(edge).zmin < z1 - 0.01);
  return own(cad.fillet(solid, edges, r));
}

/** A grip notch's cutter: down from over the rim with a round bottom, through the wall between `from` and `until`. */
function notchCutter(cad: OcctKernel, own: OwnShape, notch: SkadisCadHolder["notches"][number], height: number, [from, until]: [number, number]): ShapeHandle {
  const { side, width, depth, radius, centre } = notch;
  const top = height + HOLDER_CUT_REACH;
  const corner = (u: number, v: number, r = 0) => ({ at: [u, v] as [number, number], r });
  const { start, steps } = roundedSteps([corner(centre - width / 2, height - depth, radius), corner(centre + width / 2, height - depth, radius), corner(centre + width / 2, top), corner(centre - width / 2, top)]);
  if (side === "front") return own(cad.extrude(outlineFace(cad, own, start, steps, (u, v) => ({ x: u, y: v, z: from })), 0, 0, until - from));
  const sign = side === "right" ? 1 : -1;
  return own(cad.extrude(outlineFace(cad, own, start, steps, (u, v) => ({ x: sign * from, y: v, z: u })), sign * (until - from), 0, 0));
}

/** A box's label holder: a block before its front, its underside sloping back at 45°, with the label's pocket and window cut out. */
function labelHolder(cad: OcctKernel, own: OwnShape, face: number, height: number, label: NonNullable<Extract<SkadisCadHolder, { part: "bin" }>["label"]>): ShapeHandle {
  const { rail, slot, window, rest, bottom, depth, reach } = label;
  const section = polygonFace(cad, own, [[Math.max(0, bottom - reach), face], [bottom, face + reach], [height, face + reach], [height, face]].map(([y, z]) => ({ x: -rail, y, z })));
  const block = own(cad.extrude(section, 2 * rail, 0, 0));
  const cut = (half: number, z0: number, z1: number) => own(cad.makeBoxFromCorners({ x: -half, y: rest, z: z0 }, { x: half, y: height + HOLDER_CUT_REACH, z: z1 }));
  return own(cad.cutAll(block, [cut(slot, face, face + depth), cut(window, face + depth / 2, face + reach + HOLDER_CUT_REACH)]));
}
