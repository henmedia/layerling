import type { OcctKernel, ShapeHandle, SweepMode } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { shaftBoreCutter } from "@/lib/shaftBoreSolid";
import type { CadModifierThreadPart } from "@/lib/cadModifierTypes";
import type { ThreadDriveOutline } from "@/lib/threadGeometry";
import type { ThreadOutline, ThreadOutlineTier } from "@/lib/threadOutline";

/** SweepMode.FixedUp, by value: the STEP export runs this outside the worker, where occt-wasm is only a type. */
const FIXED_UP = 2 as SweepMode;

/*
 * The exact body of a thread shape, as its display mesh draws it
 * (`createThreadGeometry`): the profile over one pitch - the drawn points
 * joined straight, or for Whitworth the arcs they sample - swept along a
 * helix; cut to length, with 45 degree chamfers at the thread ends; and for a
 * screw its head, for a nut its hex body around it.
 *
 * **Half a turn at a time.** A single sweep along many turns, fused with a
 * core cylinder, took the kernel half a minute and came out invalid. Instead
 * half a turn is built as a closed slab - the profile swept half round, the
 * helical strip from the axis to the crest below and above it, and the flat
 * profile section at both ends - and copied up, turned half round, half a
 * pitch at a time. Neighbouring copies meet face to face (the strip of one is
 * the strip of the next, the end section of one the start section of the
 * next); those shared faces are dropped and the rest is sewn into one solid,
 * without a boolean. Only the ends are cut, by the solid of revolution that
 * the chamfers and the length leave of the thread.
 *
 * Built with the axis on z (the kernel's helix and sweep frame) and stood up
 * on y at the end.
 */

type Point = [number, number];

const AXIS = { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 1 } };
/** z up to y up: (x, y, z) -> (x, z, -y). A point at angle phi from +x towards +y lands at angle -phi from +x towards +z. */
const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

function closedWire(cad: OcctKernel, own: OwnShape, points: readonly Point[]) {
  const edges: ShapeHandle[] = [];
  for (let index = 0; index < points.length; index += 1) {
    const a = points[index];
    const b = points[(index + 1) % points.length];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9) continue;
    edges.push(own(cad.makeLineEdge({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] })));
  }
  return own(cad.makeWire(edges));
}

/** The solid of revolution about z of an outline in the x/z half plane (x = radius). */
function revolved(cad: OcctKernel, own: OwnShape, outline: readonly Point[]) {
  return own(cad.revolve(own(cad.makeFace(closedWire(cad, own, outline))), AXIS, 2 * Math.PI));
}

/** A prism of `height` from z = 0 on a hexagon with a corner on +x. */
function hexPrism(cad: OcctKernel, own: OwnShape, acrossFlats: number, height: number) {
  const corner = acrossFlats / Math.sqrt(3);
  const points = Array.from({ length: 6 }, (_, index) => ({ x: corner * Math.cos((index * Math.PI) / 3), y: corner * Math.sin((index * Math.PI) / 3), z: 0 }));
  const wire = own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])))));
  return own(cad.extrude(own(cad.makeFace(wire)), 0, 0, height));
}

/** Both rims of a turned body broken at 45 degrees: what is left of anything round within `faceRadius` at the faces. */
function rimChamferBound(cad: OcctKernel, own: OwnShape, faceRadius: number, height: number) {
  return revolved(cad, own, [[0, 0], [faceRadius, 0], [faceRadius + height / 2, height / 2], [faceRadius, height], [0, height]]);
}

/** A prism of `height` from z = 0 on a polygon in the shape's x/z plane, taken to the kernel's (x, -z) as the drive is. */
function polygonPrism(cad: OcctKernel, own: OwnShape, corners: readonly Point[], height: number) {
  const points = corners.map(([x, z]) => ({ x, y: -z, z: 0 }));
  const wire = own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])))));
  return own(cad.extrude(own(cad.makeFace(wire)), 0, 0, height));
}

/** An upright cylinder of `radius` and `height` from z = 0 round the point (x, z) of the shape's plane. */
function cylinderAt(cad: OcctKernel, own: OwnShape, radius: number, height: number, x: number, z: number) {
  const cylinder = own(cad.makeCylinder(radius, height));
  return x === 0 && z === 0 ? cylinder : own(cad.translate(cylinder, x, -z, 0));
}

/** The outline of a nut body or screw head (#1131) as a prism of `height` from z = 0, as `outlineRadius` draws it. */
function outlinePrism(cad: OcctKernel, own: OwnShape, outline: ThreadOutline, height: number): ShapeHandle {
  switch (outline.kind) {
    case "round":
      return own(cad.makeCylinder(outline.radius, height));
    case "hex":
      return hexPrism(cad, own, outline.acrossFlats, height);
    case "square": {
      const half = outline.acrossFlats / 2;
      return polygonPrism(cad, own, [[half, half], [-half, half], [-half, -half], [half, -half]], height);
    }
    case "knob": {
      let body = own(cad.makeCylinder(outline.radius, height));
      for (let index = 0; index < outline.lobes; index += 1) {
        const angle = ((index + 0.5) * Math.PI * 2) / outline.lobes;
        // A little taller than the knob, so the cut leaves no skin at either face.
        const scallop = own(cad.translate(cylinderAt(cad, own, outline.scallopRadius, height + 2, Math.cos(angle) * outline.scallopCenter, Math.sin(angle) * outline.scallopCenter), 0, 0, -1));
        body = oneSolid(cad, own, own(cad.cut(body, scallop)), "star knob");
      }
      return body;
    }
    case "bar":
      return polygonPrism(cad, own, [[outline.halfSpan, outline.halfWidth], [-outline.halfSpan, outline.halfWidth], [-outline.halfSpan, -outline.halfWidth], [outline.halfSpan, -outline.halfWidth]], height);
    case "wing": {
      const straight = Math.max(0, outline.halfSpan - outline.halfWidth);
      let body = own(cad.makeCylinder(outline.hubRadius, height));
      if (straight > 0) body = oneSolid(cad, own, own(cad.fuse(body, polygonPrism(cad, own, [[straight, outline.halfWidth], [-straight, outline.halfWidth], [-straight, -outline.halfWidth], [straight, -outline.halfWidth]], height))), "wings");
      for (const side of [1, -1]) body = oneSolid(cad, own, own(cad.fuse(body, cylinderAt(cad, own, outline.halfWidth, height, side * straight, 0))), "wings");
      return body;
    }
  }
}

/** The tiers of a nut body or screw head, each its outline's prism at its height, fused into one solid. */
function tiersSolid(cad: OcctKernel, own: OwnShape, tiers: readonly ThreadOutlineTier[], what: string) {
  let body: ShapeHandle | null = null;
  for (const tier of tiers) {
    const prism = outlinePrism(cad, own, tier.outline, tier.to - tier.from);
    const placed = tier.from === 0 ? prism : own(cad.translate(prism, 0, 0, tier.from));
    body = body ? oneSolid(cad, own, own(cad.fuse(body, placed)), what) : placed;
  }
  if (!body) throw new Error(`The thread's ${what} has no tiers`);
  return body;
}

function oneSolid(cad: OcctKernel, own: OwnShape, shape: ShapeHandle, what: string) {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The thread's ${what} came out as ${solids.length} solids`);
  return solids[0];
}

function boxValues(cad: OcctKernel, face: ShapeHandle) {
  const box = cad.getBoundingBox(face);
  return [box.xmin, box.ymin, box.zmin, box.xmax, box.ymax, box.zmax];
}

/** A box rounded to a ten-thousandth, and never "-0": a face at z = 0 and its partner must read alike. */
function boxKey(values: readonly number[]) {
  return values.map((value) => String(Math.round(value * 1e4) + 0)).join(",");
}

/** How far the boxes of two faces that lie on each other differ at most: rounding noise, far below any real step. */
const SAME_BOX = 1e-6;

/**
 * Of the faces no other shares a rounded box with, those that still have a partner: at 32 threads per inch the pitch
 * is 0.79375 mm, so every height lies right between two ten-thousandths, and noise rounds one of a pair up and the
 * other down (PR #3186). With 16 and 48 threads per inch it happens as well.
 */
function pairedAcrossRounding(boxes: ReadonlyArray<readonly number[]>, single: readonly number[]) {
  const paired = new Set<number>();
  const byHeight = [...single].sort((a, b) => boxes[a][2] - boxes[b][2]);
  byHeight.forEach((face, at) => {
    for (let next = at + 1; next < byHeight.length && boxes[byHeight[next]][2] - boxes[face][2] < SAME_BOX; next += 1) {
      if (!boxes[face].every((value, axis) => Math.abs(value - boxes[byHeight[next]][axis]) < SAME_BOX)) continue;
      paired.add(face);
      paired.add(byHeight[next]);
    }
  });
  return paired;
}

/**
 * Half a turn of the thread as faces: the profile swept half round, the
 * helical strip from the axis to the crest below it and one pitch above it,
 * and the flat profile section at both ends. Half, not whole: a sweep places
 * its profile at the nearest point of its spine, and the end of a whole turn
 * stands right above its start - some profile edges went down a pitch.
 */
/** A straight edge in the x/z half plane (x = radius). */
function lineEdge(cad: OcctKernel, own: OwnShape, a: Point, b: Point) {
  return own(cad.makeLineEdge({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] }));
}

/**
 * One pitch of the profile in the x/z half plane, from the crest at z = 0 to
 * the crest at z = pitch: the true curve where the part names one, else the
 * points joined straight. A curve is one face per edge where the points make
 * one per chord - a Whitworth G1/2 rod had thousands of faces.
 */
function profileEdges(cad: OcctKernel, own: OwnShape, part: CadModifierThreadPart): ShapeHandle[] {
  const { pitch, major, minor } = part;
  const radiusAt = (level: number) => minor + (major - minor) * level;
  const curve = part.curve;
  if (curve?.kind === "round") {
    // A cubic spline through the cosine at 48 points a pitch, level and
    // vertical at both crests: off the cosine by far less than a micron.
    const samples = 48;
    const points = Array.from({ length: samples + 1 }, (_, index) => {
      const u = index / samples;
      return { x: radiusAt((1 + Math.cos(2 * Math.PI * u)) / 2), y: 0, z: u * pitch };
    });
    return [own(cad.interpolatePointsWithTangents(points, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 }))];
  }
  if (curve?.kind === "whitworth") {
    // Crest arcs about (major - r, 0) and (major - r, pitch), the root arc
    // about (minor + r, pitch / 2), each running to where it is tangent to
    // the straight flank: 90 degrees less the half angle from its middle.
    const radius = curve.radius * pitch;
    const arcEnd = Math.PI / 2 - curve.halfAngle;
    const crest = (centerZ: number, angle: number): Point => [major - radius + radius * Math.cos(angle), centerZ + radius * Math.sin(angle)];
    const root = (angle: number): Point => [minor + radius - radius * Math.cos(angle), pitch / 2 + radius * Math.sin(angle)];
    const arc = (a: Point, b: Point, c: Point) => own(cad.makeArcEdge({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] }, { x: c[0], y: 0, z: c[1] }));
    return [
      arc(crest(0, 0), crest(0, arcEnd / 2), crest(0, arcEnd)),
      lineEdge(cad, own, crest(0, arcEnd), root(-arcEnd)),
      arc(root(-arcEnd), root(0), root(arcEnd)),
      lineEdge(cad, own, root(arcEnd), crest(pitch, -arcEnd)),
      arc(crest(pitch, -arcEnd), crest(pitch, -arcEnd / 2), crest(pitch, 0)),
    ];
  }
  const profile: Point[] = [...part.profile.map((point): Point => [radiusAt(point.level), point.u * pitch]), [radiusAt(part.profile[0].level), pitch]];
  const edges: ShapeHandle[] = [];
  for (let index = 0; index + 1 < profile.length; index += 1) {
    const a = profile[index];
    const b = profile[index + 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9) continue;
    edges.push(lineEdge(cad, own, a, b));
  }
  return edges;
}

/**
 * Half a turn of the thread as faces: the profile swept half round, the
 * helical strip from the axis to the crest below it and one pitch above it,
 * and the flat profile section at both ends. Half, not whole: a sweep places
 * its profile at the nearest point of its spine, and the end of a whole turn
 * stands right above its start - some profile edges went down a pitch.
 */
function halfTurnFaces(cad: OcctKernel, own: OwnShape, part: CadModifierThreadPart, climbsCounterClockwise: boolean) {
  const pitch = part.pitch;
  // With several starts (#1348) the profile is still one pitch tall, but it climbs the lead a turn.
  const lead = threadPartLead(part);
  // Both ends of the profile lie at the crest radius of its first point.
  const crestRadius = part.curve ? part.major : part.minor + (part.major - part.minor) * part.profile[0].level;
  const edges = profileEdges(cad, own, part);
  // The profile keeps the axis in its plane (fixed binormal), so every point
  // of it runs on a helix of its own radius and the same pitch - the
  // display's own construction.
  const helix = own(cad.makeHelixWireHanded({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, lead, lead / 2, crestRadius, !climbsCounterClockwise));
  const flanks = cad.getSubShapes(own(cad.sweepAdvanced(own(cad.makeWire(edges)), helix, { mode: FIXED_UP, up: { x: 0, y: 0, z: 1 } })), "face").map(own);
  // Inside the thread wherever two half turns meet, so only the outermost
  // strips and sections remain - and those are cut away with the ends.
  const strip = cad.getSubShapes(own(cad.loft([own(cad.makeWire([own(cad.makeLineEdge({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: lead / 2 }))])), helix], false, true)), "face").map(own);
  const section = own(cad.makeFace(own(cad.makeWire([
    lineEdge(cad, own, [0, 0], [crestRadius, 0]),
    ...edges,
    lineEdge(cad, own, [crestRadius, pitch], [0, pitch]),
    lineEdge(cad, own, [0, pitch], [0, 0]),
  ]))));
  const sectionEnd = own(cad.translate(own(cad.rotate(section, AXIS, Math.PI)), 0, 0, lead / 2));
  return [...flanks, ...strip, ...strip.map((face) => own(cad.translate(face, 0, 0, pitch))), section, sectionEnd];
}

/** How far the part's thread climbs in a turn: the pitch times its starts (#1348). */
function threadPartLead(part: CadModifierThreadPart) {
  return part.pitch * Math.max(1, part.starts ?? 1);
}

/**
 * Where half turn `index` starts: an even one on +x, an odd one turned half round. The even ones
 * stand a pitch apart, one on the next - the strip on top of one is the strip under the next, even
 * when that is another start (#1348) - and each odd one continues the even one below it, half a
 * lead up. With one start that is half a pitch for every index, as it always was.
 */
function halfTurnBase(index: number, crestZ: number, part: CadModifierThreadPart) {
  const odd = ((index % 2) + 2) % 2;
  return crestZ + ((index - odd) / 2) * part.pitch + (odd * threadPartLead(part)) / 2;
}

/** Half turn `index` (0 starts on +x with its crest at z = `crestZ`), as faces. */
function halfTurn(cad: OcctKernel, own: OwnShape, unit: readonly ShapeHandle[], index: number, crestZ: number, part: CadModifierThreadPart) {
  const base = halfTurnBase(index, crestZ, part);
  return unit.map((face) => {
    const turned = index % 2 === 0 ? face : own(cad.rotate(face, AXIS, Math.PI));
    return own(cad.translate(turned, 0, 0, base));
  });
}

/** How far the radii of a thread are shifted at height z: the taper (#1267), or nothing. */
function taperShift(part: CadModifierThreadPart, z: number) {
  return part.taper ? part.taper.slope * (z - part.taper.at) : 0;
}

/** Points a tapered helix of half a turn is interpolated through: off the true curve by far less than a micron. */
const TAPERED_HELIX_STEPS = 24;

/**
 * The half turns of a tapered thread (NPT, #1267), as `halfTurn` gives those of a straight one -
 * but each built where it stands, since every turn is a little wider than the one below and no
 * copy fits. Each profile point runs on a helix of its own whose radius shifts with the height as
 * the taper says (the display's construction: radius plus the shift at that height); the faces
 * between two neighbouring points are ruled between their helices. A rigid profile swept along a
 * tapered helix would not do: its top crest would lie a thirty-second of a pitch inside the next
 * turn's bottom crest, and the turns would not close.
 *
 * Half turns meet as copies do: the strip from the axis to the crest of one is the strip of the
 * one two above it, its end section the start section of the next. Those are built once and handed
 * to both, so `sewnSolid` finds them twice and drops them.
 */
function taperedHalfTurns(cad: OcctKernel, own: OwnShape, part: CadModifierThreadPart, crestZ: number, climbsCounterClockwise: boolean) {
  const { pitch, major, minor } = part;
  const points = part.profile;
  const count = points.length;
  const turn = climbsCounterClockwise ? 1 : -1;
  const startAngle = (index: number) => (((index % 2) + 2) % 2 === 0 ? 0 : Math.PI);
  const base = (index: number) => crestZ + (index * pitch) / 2;
  // Point j of the profile at the start of half turn `index`, as (radius, z); j = count is the closing crest a pitch up.
  const sectionPoint = (index: number, j: number): Point => {
    const { u, level } = j < count ? points[j] : { u: points[0].u + 1, level: points[0].level };
    const z = base(index) + u * pitch;
    return [Math.max(1e-3, minor + (major - minor) * level + taperShift(part, z)), z];
  };
  const at = ([radius, z]: Point, angle: number) => ({ x: radius * Math.cos(angle), y: radius * Math.sin(angle), z });
  const helices = new Map<string, ShapeHandle>();
  // The helix of point j over half turn `index`; the closing crest's is the first point's two half turns up.
  const helix = (index: number, j: number): ShapeHandle => {
    if (j >= count) return helix(index + 2, j - count);
    const key = `${index}:${j}`;
    const known = helices.get(key);
    if (known) return known;
    const { u, level } = points[j];
    const along = Array.from({ length: TAPERED_HELIX_STEPS + 1 }, (_, step) => {
      const t = step / TAPERED_HELIX_STEPS;
      const z = base(index) + (u + t / 2) * pitch;
      const radius = Math.max(1e-3, minor + (major - minor) * level + taperShift(part, z));
      return at([radius, z], startAngle(index) + turn * t * Math.PI);
    });
    const made = own(cad.makeWire([own(cad.interpolatePoints(along))]));
    helices.set(key, made);
    return made;
  };
  const strips = new Map<number, ShapeHandle[]>();
  // From the axis to the crest helix at the bottom of half turn `index`.
  const strip = (index: number) => {
    const known = strips.get(index);
    if (known) return known;
    const z = base(index) + points[0].u * pitch;
    const axis = own(cad.makeWire([own(cad.makeLineEdge({ x: 0, y: 0, z }, { x: 0, y: 0, z: z + pitch / 2 }))]));
    const made = cad.getSubShapes(own(cad.loft([axis, helix(index, 0)], false, true)), "face").map(own);
    strips.set(index, made);
    return made;
  };
  const sections = new Map<number, ShapeHandle>();
  // The flat profile section where half turn `index` starts (and `index - 1` ends).
  const section = (index: number) => {
    const known = sections.get(index);
    if (known) return known;
    const angle = startAngle(index);
    const corners: Point[] = [[0, sectionPoint(index, 0)[1]], ...Array.from({ length: count + 1 }, (_, j) => sectionPoint(index, j)), [0, sectionPoint(index, count)[1]]];
    const edges: ShapeHandle[] = [];
    for (let k = 0; k < corners.length; k += 1) {
      const a = corners[k];
      const b = corners[(k + 1) % corners.length];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9) continue;
      edges.push(own(cad.makeLineEdge(at(a, angle), at(b, angle))));
    }
    const made = own(cad.makeFace(own(cad.makeWire(edges))));
    sections.set(index, made);
    return made;
  };
  return (index: number) => {
    const flanks: ShapeHandle[] = [];
    for (let j = 0; j < count; j += 1) {
      const a = sectionPoint(index, j);
      const b = sectionPoint(index, j + 1);
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9) continue;
      flanks.push(...cad.getSubShapes(own(cad.loft([helix(index, j), helix(index, j + 1)], false, true)), "face").map(own));
    }
    return [...flanks, ...strip(index), ...strip(index + 2), section(index), section(index + 1)];
  };
}

/** Half turn `index` of the part as faces: copies of one unit for a straight thread, each built anew for a tapered one. */
function halfTurnMaker(cad: OcctKernel, own: OwnShape, part: CadModifierThreadPart, crestZ: number, climbsCounterClockwise: boolean) {
  if (part.taper) return taperedHalfTurns(cad, own, part, crestZ, climbsCounterClockwise);
  const unit = halfTurnFaces(cad, own, part, climbsCounterClockwise);
  return (index: number) => halfTurn(cad, own, unit, index, crestZ, part);
}

/** Faces sewn into one solid, less the faces two half turns share: those are inside it. */
function sewnSolid(cad: OcctKernel, own: OwnShape, faces: readonly ShapeHandle[], pitch: number) {
  const boxes = faces.map((face) => boxValues(cad, face));
  const keys = boxes.map(boxKey);
  const count = new Map<string, number>();
  keys.forEach((key) => count.set(key, (count.get(key) ?? 0) + 1));
  const single = faces.flatMap((_, index) => (count.get(keys[index]) === 1 ? [index] : []));
  // Only for the STEP export, for the same reason as the second tolerance below.
  const paired = sewRetry ? pairedAcrossRounding(boxes, single) : null;
  const outer = single.filter((index) => !paired?.has(index)).map((index) => faces[index]);
  // Small pitches (< 0.5 mm, e.g. M1.4-M2.5) have pitch * 1e-4 tighter than sweepAdvanced's seam accuracy;
  // keep the original tolerance first so already-valid threads stay bit-identical, and fall back to 1e-4 only on failure.
  // Only the STEP export retries: in the editor such a thread stays on its mesh, whose edge numbers stored fillets keep.
  const primary = Math.max(1e-5, pitch * 1e-4);
  const fallback = Math.max(1e-4, pitch * 5e-4);
  let lastShellCount = 0;
  for (const tolerance of sewRetry && fallback > primary ? [primary, fallback] : [primary]) {
    const sewn = own(cad.sew(outer, tolerance));
    const shells = cad.getSubShapes(sewn, "shell").map(own);
    lastShellCount = shells.length;
    if (shells.length !== 1) continue;
    let solid = own(cad.makeSolid(shells[0]));
    let volume = cad.getVolume(solid);
    if (!(volume > 0)) {
      solid = own(cad.makeSolid(own(cad.reverseShape(shells[0]))));
      volume = cad.getVolume(solid);
    }
    if (cad.isValid(solid) && volume > 0) return solid;
  }
  if (lastShellCount !== 1) throw new Error(`The thread's turns sewed into ${lastShellCount} shells`);
  throw new Error("The thread's turns did not close into a valid solid");
}

/**
 * Half turns covering z = `zFrom`..`zTo` at every angle, at least half a
 * pitch past both, crest at z = `crestZ` on +x. Half turn i covers its half
 * of the circle from its base (`halfTurnBase`, rising half a lead across it)
 * to a pitch above that. With several starts (#1348) a half turn reaches half
 * a lead up, so the first ones start that much lower.
 *
 * With several starts the run also begins on an even half turn and ends on an
 * odd one: both halves of the circle then have the same layers, half turns
 * 2m and 2m + 1, and the helicoid at each end runs on across the half way.
 * Begun on an odd one, the odd half had a layer the even half lacked, and the
 * steps at the ends met on the axis in staggered pieces: one shell, but no
 * valid solid (three and five starts; one start climbs a single layer a turn
 * and never had the gap).
 */
function halfTurnRange(zFrom: number, zTo: number, crestZ: number, part: CadModifierThreadPart) {
  const pitch = part.pitch;
  const starts = Math.max(1, part.starts ?? 1);
  const extra = 2 * (starts - 1);
  const first = 2 * Math.floor((zFrom - crestZ) / pitch) - 3 - extra;
  return { first: starts > 1 ? first - 1 : first, last: 2 * Math.ceil((zTo - crestZ) / pitch) + 1 };
}

/** The tap: the thread as a solid from `zFrom` to `zTo` (at least), uncut. */
function helicalSolid(cad: OcctKernel, own: OwnShape, part: CadModifierThreadPart, zFrom: number, zTo: number, crestZ: number, climbsCounterClockwise: boolean) {
  const halfTurnAt = halfTurnMaker(cad, own, part, crestZ, climbsCounterClockwise);
  const { first, last } = halfTurnRange(zFrom, zTo, crestZ, part);
  const faces: ShapeHandle[] = [];
  for (let index = first; index <= last; index += 1) faces.push(...halfTurnAt(index));
  return sewnSolid(cad, own, faces, part.pitch);
}

/** The outside thread from `bottom` to the top: within the major radius, less the chamfer cones at its ends. */
function outsideThreadBound(cad: OcctKernel, own: OwnShape, part: CadModifierThreadPart, bottom: number, chamferBottom: boolean) {
  const { major, height, chamfer, chamferLow } = part;
  // A tapered thread's chamfer starts from the outer diameter at its own end (#1267), as the display's does: at
  // `shaftBottom`, which is the bottom face, not the bottom of the overlap into a screw head.
  const majorLow = major + taperShift(part, part.shaftBottom);
  const majorTop = major + taperShift(part, height);
  // Wider than the crest, so no face of the bound lies on a crest; the
  // chamfer cones run on to that width, past the crest, where they cut
  // nothing more but cross the crest instead of touching it.
  const clear = Math.max(major + taperShift(part, bottom), majorLow, majorTop) + Math.max(0.1, part.pitch);
  const hasLow = chamferLow > 0 && chamferBottom;
  const hasTop = chamfer > 0;
  // Keep the revolved (r, z) polygon simple: if a chamfer cone reaches the opposite end or both cones meet before
  // `clear`, stop at that intersection instead of forming a self-intersecting bow-tie (which makes OCCT split the
  // boolean into 2 solids on short rods).
  const cLow = majorLow - chamferLow - bottom;
  const cTop = majorTop - chamfer + height;
  const rBottom = Math.min(clear, hasLow ? majorLow - chamferLow : clear, hasTop ? cTop - bottom : clear);
  const rTop = Math.min(clear, hasTop ? majorTop - chamfer : clear, hasLow ? height + cLow : clear);
  const minRadius = 0.05;
  if (rBottom < minRadius || rTop < minRadius) {
    // Match the display mesh (`threadGeometry.ts`), which floors the chamfer cone at 0.05 mm on tapered ends.
    const radiusAt = (z: number) => Math.min(clear, Math.max(minRadius, Math.min(hasLow ? z + cLow : Infinity, hasTop ? cTop - z : Infinity)));
    const stops = [bottom, height];
    if (hasLow) stops.push(minRadius - cLow, clear - cLow);
    if (hasTop) stops.push(cTop - minRadius, cTop - clear);
    if (hasLow && hasTop) stops.push((cTop - cLow) / 2);
    const heights = [bottom, ...stops.filter((z) => z > bottom + 1e-9 && z < height - 1e-9).sort((a, b) => a - b), height]
      .filter((z, index, all) => index === 0 || z - all[index - 1] > 1e-9);
    const outline: Point[] = [[0, bottom], ...heights.map((z): Point => [radiusAt(z), z]), [0, height]];
    return revolved(cad, own, outline);
  }
  const zLow = clear - cLow;
  const zHigh = cTop - clear;
  const outline: Point[] = [[0, bottom], [rBottom, bottom]];
  if (hasLow && hasTop && zLow > zHigh) {
    const rMeet = (cTop + cLow) / 2;
    const zMeet = (cTop - cLow) / 2;
    if (zMeet > bottom + 1e-9 && zMeet < height - 1e-9) outline.push([rMeet, zMeet]);
  } else {
    if (hasLow && zLow < height - 1e-9) outline.push([clear, zLow]);
    if (hasTop && zHigh > bottom + 1e-9) outline.push([clear, zHigh]);
  }
  outline.push([rTop, height], [0, height]);
  return revolved(cad, own, outline);
}

/**
 * The outside thread cut to length and chamfered. Only the half turns that
 * reach into a chamfer or past an end are cut - a boolean on every turn of a
 * long rod took many seconds - and the rest is sewn on unchanged.
 */
function outsideThread(cad: OcctKernel, own: OwnShape, part: CadModifierThreadPart, bottom: number, crestZ: number, climbsCounterClockwise: boolean) {
  const { pitch, height, chamfer, chamferLow } = part;
  const halfTurnAt = halfTurnMaker(cad, own, part, crestZ, climbsCounterClockwise);
  const bound = outsideThreadBound(cad, own, part, bottom, part.chamferBottom);
  const { first, last } = halfTurnRange(bottom, height, crestZ, part);
  const broken = chamfer > 0;
  const clearOfBottom = bottom + (chamferLow > 0 && part.chamferBottom ? chamferLow + Math.max(0.1, pitch) : 0) + pitch * 0.01;
  const clearOfTop = height - (broken ? chamfer + Math.max(0.1, pitch) : 0) - pitch * 0.01;
  /*
   * The ends are cut from a run of half turns, the first ones and the last ones by index. With one
   * start the heights rise with the index, so that is just the half turns that reach the chamfers.
   * With several (#1348) an odd half turn stands half a lead up, above even ones of higher index:
   * each group is then whole layers, half turns 2m and 2m + 1, for the reason `halfTurnRange`
   * gives - picked by height alone, the groups met in pieces and sewed into no solid.
   */
  const from = (index: number) => halfTurnBase(index, crestZ, part);
  const to = (index: number) => from(index) + threadPartLead(part) / 2 + pitch;
  let lastLow = first - 1;
  for (let index = first; index <= last; index += 1) if (from(index) < clearOfBottom) lastLow = index;
  let firstHigh = last + 1;
  if ((part.starts ?? 1) > 1 && lastLow >= first && ((lastLow % 2) + 2) % 2 === 0) lastLow += 1;
  for (let index = last; index > lastLow; index -= 1) if (to(index) > clearOfTop) firstHigh = index;
  if ((part.starts ?? 1) > 1 && firstHigh <= last && ((firstHigh % 2) + 2) % 2 === 1) firstHigh -= 1;
  const low: ShapeHandle[] = [];
  const middle: ShapeHandle[] = [];
  const high: ShapeHandle[] = [];
  for (let index = first; index <= last; index += 1) {
    const faces = halfTurnAt(index);
    if (index <= lastLow) low.push(...faces);
    else if (index >= firstHigh) high.push(...faces);
    else middle.push(...faces);
  }
  const trimmed = (faces: ShapeHandle[]) => cad.getSubShapes(oneSolid(cad, own, own(cad.common(sewnSolid(cad, own, faces, pitch), bound)), "thread end"), "face").map(own);
  if (middle.length === 0) return oneSolid(cad, own, own(cad.common(sewnSolid(cad, own, [...low, ...middle, ...high], pitch), bound)), "thread");
  return sewnSolid(cad, own, [...trimmed(low), ...middle, ...(high.length ? trimmed(high) : [])], pitch);
}

/** The cone a chamfer cuts into an inside thread at z = `face`, opening outwards from it (`direction` 1 at the bottom, -1 at the top). */
function insideChamferCone(cad: OcctKernel, own: OwnShape, part: CadModifierThreadPart, face: number, direction: 1 | -1, chamfer: number) {
  // A tapered thread's cone starts from its diameters at this face (#1267).
  const major = part.major + taperShift(part, face);
  const minor = part.minor + taperShift(part, face);
  const beyond = Math.max(1, part.pitch);
  // The cone runs on a little past the crest into the tap, so it crosses the
  // crest instead of ending on it: a ring lying on the crest made the boolean
  // fail for some pitches and phases. The tap fills almost all of that sliver.
  const reach = major - minor;
  const past = Math.min(reach * 0.25, Math.max(0, minor - 0.02));
  // At 45 degrees from the mouth down to the core, so the crests are cut away right down to the
  // core and no ledge is left at the outer diameter (#269).
  const outline: Point[] = [[0, face - direction * beyond], [major + chamfer + beyond, face - direction * beyond], [minor - past, face + direction * (chamfer + reach + past)], [0, face + direction * (chamfer + reach + past)]];
  return revolved(cad, own, direction === 1 ? outline : [...outline].reverse());
}

function screwHead(cad: OcctKernel, own: OwnShape, head: NonNullable<CadModifierThreadPart["head"]>, tiers?: readonly ThreadOutlineTier[]) {
  let body: ShapeHandle;
  if (tiers) body = tiersSolid(cad, own, tiers, "head");
  else if (head.kind === "hex") body = hexPrism(cad, own, head.acrossFlats, head.height);
  else if (head.kind === "countersunk") body = revolved(cad, own, [[0, 0], [head.radius, 0], [head.neckRadius, head.height], [0, head.height]]);
  else body = own(cad.makeCylinder(head.radius, head.height));
  if (head.chamferFaceRadius > 0) body = oneSolid(cad, own, own(cad.common(body, rimChamferBound(cad, own, head.chamferFaceRadius, head.height))), "head");
  if (head.socketDepth > 0 && head.driveOutline) body = oneSolid(cad, own, own(cad.cut(body, drivePrism(cad, own, head.driveOutline, head.socketDepth))), "head");
  // After the chamfer bound, which would clip it: the collar (#1152) stands on the head's shaft face.
  if (head.collar) body = oneSolid(cad, own, own(cad.fuse(body, own(cad.translate(own(cad.makeCylinder(head.collar.radius, head.collar.height)), 0, 0, head.height)))), "head");
  return body;
}

/**
 * The drive as a prism of `depth` from z = 0, from its outline: straight
 * edges and true arcs. The outline lies in the shape's x/z plane; the turn
 * up to y takes this z-up (x, y) to (x, -z), so z goes in as -y.
 */
function drivePrism(cad: OcctKernel, own: OwnShape, outline: ThreadDriveOutline, depth: number) {
  const at = ([x, z]: readonly [number, number]) => ({ x, y: -z, z: 0 });
  const edges: ShapeHandle[] = [];
  let from = outline.start;
  for (const edge of outline.edges) {
    edges.push(own(edge.mid ? cad.makeArcEdge(at(from), at(edge.mid), at(edge.to)) : cad.makeLineEdge(at(from), at(edge.to))));
    from = edge.to;
  }
  return own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, 0, depth));
}

/** Set only while threadPartSolid builds for the STEP export (see sewnSolid). */
let sewRetry = false;

/**
 * The thread's exact body. `retrySew` (STEP export only) sews small pitches again at a wider tolerance when they do
 * not close: the editor keeps such a thread on its mesh, as saved designs number their edges on it.
 */
export function threadPartSolid(cad: OcctKernel, part: CadModifierThreadPart, options: { retrySew?: boolean } = {}): ShapeHandle {
  const before = sewRetry;
  sewRetry = options.retrySew === true;
  try {
    return withSolidHandles(cad, (own) => buildThreadPartSolid(cad, own, part));
  } finally {
    sewRetry = before;
  }
}

function buildThreadPartSolid(cad: OcctKernel, own: OwnShape, part: CadModifierThreadPart): ShapeHandle {
  const { role, pitch, height, shaftBottom } = part;
  if (!(part.major > part.minor && part.minor > 0 && pitch > 0 && height > 0)) throw new Error("The thread's measures are out of range");
  if (Math.max(part.chamfer, part.chamferLow) > 0.001 && part.major - Math.max(part.chamfer, part.chamferLow) < 0.05) throw new Error("The thread's chamfer reaches its axis");
  // A tapered thread's core must not reach the axis anywhere its turns are built, a pitch and a half past both ends.
  if (part.taper && Math.min(taperShift(part, -2 * pitch), taperShift(part, height + 2 * pitch)) + part.minor < 0.05) throw new Error("The tapered thread narrows to its axis");
  // A thread that climbs with the angle from +x towards +z (hand 1) is a
  // left-hand one; the turn up to y maps it to clockwise about +z seen from above.
  const counterClockwise = part.hand !== 1;
  // Positive startAngle turns the helix counter-clockwise seen from above in y-up; Z_TO_Y_UP maps +z rotation directly to +y rotation.
  const startAngleRad = part.startAngle && Number.isFinite(part.startAngle) ? (part.startAngle * Math.PI) / 180 : 0;
  let solid: ShapeHandle;
  if (role === "rod" || role === "screw") {
    // A screw's thread reaches a little into its head, so the two overlap
    // rather than touch - above the socket floor, so the socket stays open.
    const head = role === "screw" ? part.head : undefined;
    const into = head ? Math.min(pitch, (shaftBottom - (head.socketDepth > 0 ? head.socketDepth : 0)) * 0.5) : 0;
    const bottom = shaftBottom - into;
    solid = outsideThread(cad, own, part, bottom, shaftBottom, counterClockwise);
    if (startAngleRad !== 0) solid = own(cad.rotate(solid, AXIS, startAngleRad));
    if (head) solid = oneSolid(cad, own, own(cad.fuse(screwHead(cad, own, head, part.tiers), solid)), "screw");
  } else {
    // A nut or a tapped hole: the thread as the tap that cuts it, reaching
    // past both faces, and the chamfer cones that widen its mouths.
    let tap = helicalSolid(cad, own, part, -pitch, height + pitch, 0, counterClockwise);
    if (startAngleRad !== 0) tap = own(cad.rotate(tap, AXIS, startAngleRad));
    const cones = [
      ...(part.chamferBottom && part.chamferLow > 0 ? [insideChamferCone(cad, own, part, 0, 1, part.chamferLow)] : []),
      ...(part.chamfer > 0 ? [insideChamferCone(cad, own, part, height, -1, part.chamfer)] : []),
    ];
    if (role === "nut" && part.nut) {
      // The collar (#1175) stands on the body's top face; the body is the height less the collar, and the thread runs through both.
      const collar = part.nut.collar;
      const bodyHeight = collar ? height - collar.height : height;
      let body = part.tiers ? tiersSolid(cad, own, part.tiers, "nut") : hexPrism(cad, own, part.nut.acrossFlats, bodyHeight);
      if (part.nut.chamferFaceRadius > 0) body = oneSolid(cad, own, own(cad.common(body, rimChamferBound(cad, own, part.nut.chamferFaceRadius, bodyHeight))), "nut");
      if (collar) body = oneSolid(cad, own, own(cad.fuse(body, own(cad.translate(own(cad.makeCylinder(collar.radius, collar.height)), 0, 0, bodyHeight)))), "nut");
      for (const cone of cones) body = oneSolid(cad, own, own(cad.cut(body, cone)), "nut");
      solid = oneSolid(cad, own, own(cad.cut(body, tap)), "nut");
    } else {
      let hole = tap;
      for (const cone of cones) hole = oneSolid(cad, own, own(cad.fuse(hole, cone)), "tapped hole");
      const clear = part.major + Math.max(part.chamfer, part.chamferLow) + Math.max(1, pitch);
      solid = oneSolid(cad, own, own(cad.common(hole, revolved(cad, own, [[0, 0], [clear, 0], [clear, height], [0, height]]))), "tapped hole");
    }
  }
  if (!cad.isValid(solid)) throw new Error("The thread body is not a valid solid");
  let result = own(cad.transform(solid, Z_TO_Y_UP));
  if (part.boreRadius && part.boreRadius > 0) {
    const bore = own(shaftBoreCutter(cad, part.boreRadius, part.boreFlat, height));
    result = oneSolid(cad, own, own(cad.cut(result, bore)), "bore");
    if (!cad.isValid(result) || !(cad.getVolume(result) > 0)) throw new Error("The bored thread body is not a valid solid");
  }
  return result;
}
