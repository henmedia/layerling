import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { eggCrackCorners, eggCrackHeight, eggCrackSlope, eggInset, eggRoundRadius, eggRoundTop, type EggCrack } from "@/lib/eggCrack";
import { profileExtrusionSolid, type ProfileSolidOptions } from "@/lib/cadProfileSolid";
import { cellFacesToTriangles, eggHalfTransform, eggOpenWallPlan, type EggOpenWallCell } from "@/lib/eggOpenWall";
import { EGG_OPEN_WALL_EXACT_MAX_CELLS, EGG_RUNOUT, eggBeadOutline, eggBrokenCeilings, eggHasHalves, eggLoop, eggLowerOutline, eggPlan, eggRound, eggScrewSections, eggSeamBevel, eggThreadProfile, eggUpperOutline, eggWholeOutline, type EggArc, type EggFields, type EggOutline, type EggPiece, type EggPlan } from "@/lib/eggPlan";
import { EGG_CATCH, EGG_HINGE_INSET, eggLowerKnuckle, eggTab, eggUpperKnuckle, type EggHinge, type EggHingeSection } from "@/lib/eggHinge";
import { facetedSolid } from "@/lib/facetedSolid";
import { threadPartSolid } from "@/lib/threadSolid";

/*
 * The two halves of an egg (Discussion #3018) as exact bodies, side by side as eggPlan.ts lays them out, and the egg in
 * one piece with a crack in it. A crack is cut with one body of flat faces (eggCrack.ts), in a single step each. Slipped and
 * clicked halves are turned from one section each. Screwed ones are turned with a plain cone
 * where the thread goes; the threaded wall is built on its own (threadSolid.ts) and sewn in instead of the cone. Fused
 * and cut in, the thread would be checked against the egg's outside and hollow, which it never touches: that took the
 * kernel twice as long.
 */

/** How far above the seam the threads start, inside the shoulder's cone. */
const THREAD_START = 0.1;

/** z up to y up. */
const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

function turned(cad: OcctKernel, own: OwnShape, outline: EggOutline, options?: ProfileSolidOptions) {
  return own(profileExtrusionSolid(cad, { kind: "revolution", loops: [eggLoop(outline)], height: 1 }, options));
}

function oneShell(cad: OcctKernel, own: OwnShape, shape: ShapeHandle, what: string) {
  const shells = cad.getSubShapes(shape, "shell").map(own);
  if (shells.length !== 1) throw new Error(`The egg's ${what} came out as ${shells.length} shells`);
  return shells[0];
}

/** A thread standing on z, from just above the seam to `top` above it. */
function threadOnSeam(cad: OcctKernel, own: OwnShape, plan: EggPlan, role: "rod" | "bore", major: number, top: number) {
  const joint = plan.joint!;
  const body = own(threadPartSolid(cad, {
    role, profile: eggThreadProfile(joint), major, minor: major - joint.depth, pitch: joint.pitch, hand: -1,
    height: top - THREAD_START, shaftBottom: 0, chamfer: 0, chamferLow: 0, chamferBottom: false,
  }));
  // threadPartSolid stands on y; back to z, then up.
  return own(cad.transform(body, [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, plan.seam + THREAD_START]));
}

/** `body` with the wall of `threaded` in place of its cone between the two heights: the same two circles bound both. */
function withWall(cad: OcctKernel, own: OwnShape, body: ShapeHandle, threaded: ShapeHandle, from: number, to: number, what: string) {
  const at = (value: number, height: number) => Math.abs(value - height) < 1e-3;
  const faces = (shape: ShapeHandle) => cad.getSubShapes(shape, "face").map(own).map((face) => ({ face, box: cad.getBoundingBox(face), kind: cad.surfaceType(face) }));
  const around = faces(body);
  const kept = around.filter(({ box, kind }) => !(kind === "cone" && at(box.zmin, from) && at(box.zmax, to)));
  if (kept.length !== around.length - 1) throw new Error(`The egg's ${what} has no single cone for its thread`);
  // The threaded piece's own two ends are inside the half.
  const wall = faces(threaded).filter(({ box, kind }) => !(kind === "plane" && ((at(box.zmin, from) && at(box.zmax, from)) || (at(box.zmin, to) && at(box.zmax, to)))));
  const sewn = own(cad.sew([...kept, ...wall].map(({ face }) => face), 1e-5));
  const shell = oneShell(cad, own, sewn, what);
  const solid = own(cad.makeSolid(shell));
  return cad.getVolume(solid) > 0 ? solid : own(cad.makeSolid(own(cad.reverseShape(shell))));
}

/** What lies between the zigzag of a groove moved by `lift` up and down. It reaches well past the egg all round. */
function zigzagSolid(cad: OcctKernel, own: OwnShape, plan: EggPlan, crack: EggCrack, lift: number) {
  const corners = eggCrackCorners(crack, []).map(({ angle }) => angle);
  const reach = 2.5 * plan.radius;
  const positions: number[] = [];
  const point = (x: number, y: number, z: number) => positions.push(x, y, z) / 3 - 1;
  const rim = (by: number) => corners.map((angle) => point(reach * Math.cos(angle), reach * Math.sin(angle), crack.middle + by + reach * eggCrackSlope(crack, angle)));
  const [top, bottom] = [rim(lift), rim(-lift)];
  const [peak, foot] = [point(0, 0, crack.middle + lift), point(0, 0, crack.middle - lift)];
  const indices: number[] = [];
  corners.forEach((_, index) => {
    const next = (index + 1) % corners.length;
    indices.push(peak, top[index], top[next], foot, bottom[next], bottom[index], bottom[index], bottom[next], top[next], bottom[index], top[next], top[index]);
  });
  return own(facetedSolid(cad, positions, indices));
}

/**
 * What lies below the crack of two broken shells, down to a floor far under the egg: the flanks, cut off level at the
 * tips and the notches. Two level lines bound each flank, both along the direction in which it does not rise.
 */
function belowCrack(cad: OcctKernel, own: OwnShape, plan: EggPlan, crack: EggCrack) {
  const { teeth, middle, top, bottom, tipSlope, notchSlope } = crack;
  const half = Math.PI / teeth;
  const reach = 4 * plan.radius;
  const floor = -plan.eggHeight;
  const positions: number[] = [];
  const point = (x: number, y: number, z: number) => positions.push(x, y, z) / 3 - 1;
  const [tipAt, notchAt] = [(top - middle) / tipSlope, (bottom - middle) / notchSlope];
  // Where the flank beside the tip at angle 0 is level.
  const level = Math.atan2(tipSlope * Math.sin(half), tipSlope * Math.cos(half) - notchSlope);
  const centre = point(0, 0, middle);
  const under = point(0, 0, floor);
  // Per half tooth its tip, its notch and the far ends of the two lines, with the same ends on the floor.
  const sides = Array.from({ length: 2 * teeth }, (_, index) => {
    const tooth = Math.ceil(index / 2) * 2 * half;
    const side = index % 2 === 0 ? 1 : -1;
    const at = (radius: number, off: number, along: number, z: number) =>
      [radius * Math.cos(tooth + side * off) + along * Math.cos(tooth + side * level), radius * Math.sin(tooth + side * off) + along * Math.sin(tooth + side * level), z] as const;
    const [farTip, farNotch] = [at(tipAt, 0, reach, top), at(notchAt, half, reach, bottom)];
    return { side, farTip: point(...farTip), farNotch: point(...farNotch), tipFloor: point(farTip[0], farTip[1], floor), notchFloor: point(farNotch[0], farNotch[1], floor) };
  });
  const tips = Array.from({ length: teeth }, (_, tooth) => point(tipAt * Math.cos(2 * half * tooth), tipAt * Math.sin(2 * half * tooth), top));
  const notches = Array.from({ length: teeth }, (_, tooth) => point(notchAt * Math.cos(half * (2 * tooth + 1)), notchAt * Math.sin(half * (2 * tooth + 1)), bottom));
  const indices: number[] = [];
  sides.forEach((from, index) => {
    const tip = tips[Math.ceil(index / 2) % teeth];
    const notch = notches[Math.floor(index / 2)];
    // Going round, a half tooth runs from its tip to its notch or back.
    const down = from.side > 0;
    const [first, last, firstFar, lastFar] = down ? [tip, notch, from.farTip, from.farNotch] : [notch, tip, from.farNotch, from.farTip];
    const [firstFloor, lastFloor] = down ? [from.tipFloor, from.notchFloor] : [from.notchFloor, from.tipFloor];
    const next = sides[(index + 1) % sides.length];
    const [nextFar, nextFloor] = down ? [next.farNotch, next.notchFloor] : [next.farTip, next.tipFloor];
    indices.push(
      centre, first, last, first, firstFar, lastFar, first, lastFar, last, // the flank
      last, lastFar, nextFar, // the level flat that follows, up to the next half tooth
      firstFloor, lastFloor, lastFar, firstFloor, lastFar, firstFar, lastFloor, nextFloor, nextFar, lastFloor, nextFar, lastFar,
      under, lastFloor, firstFloor, under, nextFloor, lastFloor,
    );
  });
  return own(facetedSolid(cad, positions, indices));
}

/** `outline` turned, with the line its surface closes on in the middle of a flank rather than on a tooth's edge. */
function turnedAside(cad: OcctKernel, own: OwnShape, outline: EggOutline, crack: EggCrack, options?: ProfileSolidOptions) {
  const angle = Math.PI / (2 * crack.teeth);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return own(cad.transform(turned(cad, own, outline, options), [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]));
}

/** The round from one height to another, as arcs. */
function arcsBetween(plan: EggPlan, by: number, from: number, to: number): EggArc[] {
  const round = eggInset(eggRound(plan), by);
  // An arc to the tip or to the bottom ends on the axis itself. The height's last digit alone put its end up to a
  // millionth of a millimetre beside it, and the kernel took the turned body for not valid.
  const angleOf = (axis: number, z: number) => {
    const share = (z - round.seam) / axis;
    return Math.abs(share) > 1 - 1e-14 ? Math.sign(share) * (Math.PI / 2) : Math.asin(share);
  };
  const arc = (rz: number, start: number, end: number): EggArc => ({ kind: "arc", rx: round.radius, rz, cz: round.seam, start, end });
  const { seam, lowerAxis, upperAxis } = round;
  if (Math.min(from, to) >= seam) return [arc(upperAxis, angleOf(upperAxis, from), angleOf(upperAxis, to))];
  if (Math.max(from, to) <= seam) return [arc(lowerAxis, angleOf(lowerAxis, from), angleOf(lowerAxis, to))];
  return from < to
    ? [arc(lowerAxis, angleOf(lowerAxis, from), 0), arc(upperAxis, 0, angleOf(upperAxis, to))]
    : [arc(upperAxis, angleOf(upperAxis, from), 0), arc(lowerAxis, 0, angleOf(lowerAxis, to))];
}

const lineTo = (x: number, z: number): EggPiece => ({ kind: "line", x, z });

/** How high and how low the crack, moved by `lift` both ways, runs on the round `by` inside the egg's outside. */
function crackSpan(plan: EggPlan, crack: EggCrack, by: number, lift: number) {
  const round = eggInset(eggRound(plan), by);
  return { top: eggCrackHeight(round, crack.middle + lift, crack.tipSlope), bottom: eggCrackHeight(round, crack.middle - lift, crack.notchSlope) };
}

/** One solid out of what a boolean left. */
function oneBody(cad: OcctKernel, own: OwnShape, shape: ShapeHandle, what: string) {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The egg's ${what} came out as ${solids.length} solids`);
  return solids[0];
}

/** The egg in one piece with the groove of its crack, z up from its bottom. */
function groovedEgg(cad: OcctKernel, own: OwnShape, plan: EggPlan, options?: ProfileSolidOptions) {
  const crack = plan.crack!;
  const { depth, lift } = crack.groove!;
  const round = eggInset(eggRound(plan), depth);
  // Everything outside the groove's bottom, in a band a little higher than the crack, and of that the zigzag.
  const span = crackSpan(plan, crack, depth, lift);
  const high = (span.top + round.seam + round.upperAxis) / 2;
  const low = (span.bottom + round.seam - round.lowerAxis) / 2;
  const out = 1.5 * plan.radius;
  const band = turnedAside(cad, own, {
    start: { x: eggRoundRadius(round, low), z: low },
    pieces: [lineTo(out, low), lineTo(out, high), lineTo(eggRoundRadius(round, high), high), ...arcsBetween(plan, depth, high, low)],
  }, crack);
  const groove = own(cad.common(band, zigzagSolid(cad, own, plan, crack, lift)));
  return oneBody(cad, own, own(cad.cut(turnedAside(cad, own, eggWholeOutline(plan), crack, options), groove)), "cracked body");
}

/** The two broken shells in the closed egg's place: each turned a little longer than it is, and cut along the crack. */
function brokenShells(cad: OcctKernel, own: OwnShape, plan: EggPlan, options?: ProfileSolidOptions) {
  const crack = plan.crack!;
  const { wall, eggHeight, holeRadius, baseRadius, seam } = plan;
  const outside = eggRound(plan);
  const inside = eggInset(outside, wall);
  const innerTop = holeRadius > 1e-9 ? eggRoundTop(inside, holeRadius) : seam + inside.upperAxis;
  const high = (crack.top + innerTop) / 2;
  const low = (crack.bottom + wall) / 2;
  const floor = eggRoundRadius(inside, wall);
  const ceilings = eggBrokenCeilings(plan);
  const lower = turnedAside(cad, own, {
    start: { x: 0, z: 0 },
    pieces: [
      ...(baseRadius > 1e-9 ? [lineTo(baseRadius, 0)] : []), ...arcsBetween(plan, 0, 0, high), lineTo(eggRoundRadius(inside, high), high),
      ...(ceilings.lower
        ? [...arcsBetween(plan, wall, high, ceilings.lower.z), lineTo(0, wall)]
        : [...arcsBetween(plan, wall, high, wall), ...(floor > 1e-6 ? [lineTo(0, wall)] : [])]),
      lineTo(0, 0),
    ],
  }, crack, options);
  const upper = turnedAside(cad, own, {
    start: { x: eggRoundRadius(inside, low), z: low },
    pieces: [
      lineTo(eggRoundRadius(outside, low), low), ...arcsBetween(plan, 0, low, eggHeight),
      ...(holeRadius > 1e-9 ? [lineTo(holeRadius, innerTop)] : [lineTo(0, innerTop)]),
      ...(ceilings.upper
        ? [lineTo(ceilings.upper.x, ceilings.upper.z), ...arcsBetween(plan, wall, ceilings.upper.z, low)]
        : arcsBetween(plan, wall, innerTop, low)),
    ],
  }, crack, options);
  const below = belowCrack(cad, own, plan, crack);
  return { lower: oneBody(cad, own, own(cad.common(lower, below)), "lower shell"), upper: oneBody(cad, own, own(cad.cut(upper, below)), "upper shell") };
}

/** A section across the hinge's axis, drawn along it from one end to the other; `side` -1 puts it before the egg. */
function hingePrism(cad: OcctKernel, own: OwnShape, plan: EggPlan, hinge: EggHinge, section: EggHingeSection, from: number, to: number, side: 1 | -1) {
  const at = (x: number, z: number) => ({ x: side * x, y: from, z: plan.seam + z });
  // Where it ends in the shell it is drawn on into the egg; what is too much is taken off by the shell's own round.
  const points = section.points.map((point) => at(point.inside ? plan.radius / 3 : point.x, point.z));
  const edges = points.map((point, index) => {
    const next = points[(index + 1) % points.length];
    const arc = section.arcs.find(({ after }) => after === index);
    if (!arc) return own(cad.makeLineEdge(point, next));
    const middle = (arc.start + arc.end) / 2;
    return own(cad.makeArcEdge(point, at(hinge.x + hinge.radius * Math.cos(middle), hinge.axis + hinge.radius * Math.sin(middle)), next));
  });
  return own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, to - from, 0));
}

/** What the lower half's knuckles end at: the shell as far in as they reach, along its bevelled ring as well. */
function insideBevel(plan: EggPlan): EggOutline {
  const round = eggInset(eggRound(plan), EGG_HINGE_INSET);
  const bottom = plan.seam - round.lowerAxis;
  const mouth = plan.joint!.mouth - EGG_HINGE_INSET;
  const { depth } = eggSeamBevel({ radius: round.radius, seam: round.lowerAxis, lowerAxis: round.lowerAxis, joint: { mouth } });
  return {
    start: { x: 0, z: bottom },
    pieces: [...arcsBetween(plan, EGG_HINGE_INSET, bottom, plan.seam - depth), lineTo(mouth, plan.seam), lineTo(mouth, plan.seam + 1), lineTo(0, plan.seam + 1), lineTo(0, bottom)],
  };
}

/** The halves of an egg that opens on a hinge: the plain ones, with knuckles, tab and the ridge at the front joined on. */
function hingedHalves(cad: OcctKernel, own: OwnShape, plan: EggPlan, options?: ProfileSolidOptions) {
  const hinge = plan.hinge!;
  const { seam, radius } = plan;
  const inside = turned(cad, own, { start: { x: 0, z: seam - plan.lowerAxis + EGG_HINGE_INSET }, pieces: [...arcsBetween(plan, EGG_HINGE_INSET, seam - plan.lowerAxis + EGG_HINGE_INSET, seam + plan.upperAxis - EGG_HINGE_INSET), lineTo(0, seam - plan.lowerAxis + EGG_HINGE_INSET)] });
  // Under the bevel of the lower half's ring the shell begins further in: there its knuckles reach further too.
  const insideLower = plan.supportFree ? turned(cad, own, insideBevel(plan)) : inside;
  const bored = (half: "lower" | "upper") => hinge.knuckles.filter((knuckle) => knuckle.half === half).map(({ from, to }) => {
    const section = half === "lower" ? eggLowerKnuckle(hinge, seam) : eggUpperKnuckle(hinge);
    const rim = own(cad.makeCircleEdge({ x: hinge.x, y: from - 1, z: seam + hinge.axis }, { x: 0, y: 1, z: 0 }, half === "lower" ? hinge.tight : hinge.loose));
    const bore = own(cad.extrude(own(cad.makeFace(own(cad.makeWire([rim])))), 0, to - from + 2, 0));
    return own(cad.cut(own(cad.cut(hingePrism(cad, own, plan, hinge, section, from, to, 1), bore)), half === "lower" ? insideLower : inside));
  });
  const tab = own(cad.cut(hingePrism(cad, own, plan, hinge, eggTab(hinge), hinge.tab.from, hinge.tab.to, -1), inside));
  // The wedge the ridge is kept in, ending in the middle of where the drawn one fades out.
  const spread = 2 * radius * Math.tan(EGG_CATCH.half - EGG_CATCH.fade / 2);
  const corners = [[0, 0], [-2 * radius, spread], [-2 * radius, -spread]].map(([x, y]) => ({ x, y, z: seam - 1 }));
  const wedge = own(cad.extrude(own(cad.makeFace(own(cad.makeWire(corners.map((corner, index) => own(cad.makeLineEdge(corner, corners[(index + 1) % 3]))))))), 0, 0, plan.joint!.neck + 2));
  const ridge = own(cad.common(turned(cad, own, eggBeadOutline(plan)), wedge));
  const join = (half: ShapeHandle, parts: ShapeHandle[], what: string) => oneBody(cad, own, parts.reduce((body, part) => own(cad.fuse(body, part)), half), what);
  return {
    lower: join(turned(cad, own, eggLowerOutline(plan, false), options), [...bored("lower"), ridge], "lower half"),
    upper: join(turned(cad, own, eggUpperOutline(plan), options), [...bored("upper"), tab], "upper half"),
  };
}

/** Both halves in the closed egg's place, z up from its bottom. */
function closedHalves(cad: OcctKernel, own: OwnShape, plan: EggPlan, options?: ProfileSolidOptions) {
  if (plan.crack) return brokenShells(cad, own, plan, options);
  if (plan.hinge) return hingedHalves(cad, own, plan, options);
  const joint = plan.joint!;
  if (joint.kind !== "screw") return { lower: turned(cad, own, eggLowerOutline(plan), options), upper: turned(cad, own, eggUpperOutline(plan), options) };
  const sections = eggScrewSections(plan, 0.4);
  const rod = own(cad.common(threadOnSeam(cad, own, plan, "rod", joint.outer - joint.gap, joint.neck + 1), turned(cad, own, sections.trim)));
  const neck = own(cad.fuse(turned(cad, own, sections.shoulder), rod));
  const socket = own(cad.fuse(turned(cad, own, sections.socket), threadOnSeam(cad, own, plan, "bore", joint.outer, joint.socket - EGG_RUNOUT / 2)));
  const lower = withWall(cad, own, turned(cad, own, sections.lower, options), neck, plan.seam, plan.seam + joint.neck, "lower half");
  const upper = withWall(cad, own, turned(cad, own, sections.upper, options), socket, plan.seam, plan.seam + joint.socket, "upper half");
  return { lower, upper };
}

/** The egg wherever it is more than a turned body: cracked in one piece, or in halves. In the shape's own frame (y up, the bottom at y = 0). */
export function eggBodySolid(cad: OcctKernel, fields: EggFields, options?: ProfileSolidOptions): ShapeHandle {
  if (eggHasHalves(fields)) return eggHalvesSolid(cad, fields, options);
  const plan = eggPlan(fields);
  if (!plan.crack) throw new Error("A whole egg is a turned profile");
  return withSolidHandles(cad, (own) => own(cad.transform(groovedEgg(cad, own, plan, options), Z_TO_Y_UP)));
}

/**
 * Picks the single main solid after cutting an open wall: a single solid returns unchanged; if an extreme setting
 * splits off microscopic numerical slivers (matching `eggGeometry.ts`'s `decompose()` drop), keeps the main solid
 * while still rejecting a real split into multiple substantial pieces.
 */
export function openWallMainBody(
  cad: Pick<OcctKernel, "isSolid" | "getSubShapes" | "getVolume">,
  own: OwnShape,
  shape: ShapeHandle,
  what: string,
): ShapeHandle {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
  if (solids.length === 1) return solids[0];
  if (solids.length === 0) throw new Error(`The egg's ${what} came out as 0 solids`);
  const measured = solids.map((solid) => {
    const raw = cad.getVolume(solid);
    return { solid, volume: Number.isFinite(raw) ? Math.abs(raw) : 0 };
  });
  let largest = measured[0];
  for (let i = 1; i < measured.length; i += 1) {
    if (measured[i].volume > largest.volume) largest = measured[i];
  }
  const otherVolume = measured.reduce((sum, entry) => (entry === largest ? sum : sum + entry.volume), 0);
  if (!(largest.volume > 0) || otherVolume > Math.max(0.05, largest.volume * 1e-3)) {
    throw new Error(`The egg's ${what} came out as ${solids.length} solids`);
  }
  return largest.solid;
}

/** Cuts one half's Voronoi cells out of its exact solid in a single compound boolean. */
function cutOpenWallHalf(
  cad: OcctKernel,
  own: OwnShape,
  halfSolid: ShapeHandle,
  cells: readonly EggOpenWallCell[],
  transform: (p: [number, number, number]) => [number, number, number],
  what: string,
): ShapeHandle {
  if (cells.length === 0) return halfSolid;
  const closedVol = cad.getVolume(halfSolid);
  const blocks = cells.map((cell) => {
    const tri = cellFacesToTriangles(cell.faces, transform);
    return own(facetedSolid(cad, tri.positions, tri.indices));
  });
  const cutter = own(cad.makeCompound(blocks));
  const cut = own(cad.cut(halfSolid, cutter));
  const body = openWallMainBody(cad, own, cut, what);
  const vol = cad.getVolume(body);
  if (!cad.isValid(body) || !(vol > 0) || !(vol < closedVol - 1e-3)) {
    throw new Error(`The egg's ${what} with open wall is not a valid solid`);
  }
  return body;
}

/** The halves of an egg, each standing on its seam side, in the shape's own frame (y up, the bottom at y = 0). */
export function eggHalvesSolid(cad: OcctKernel, fields: EggFields, options?: ProfileSolidOptions): ShapeHandle {
  const plan = eggPlan(fields);
  if (!eggHasHalves(fields)) throw new Error("An egg in one piece has no halves");
  const openWall = plan.openWall ? eggOpenWallPlan(plan) : null;
  if (openWall?.status === "ok" && openWall.lower.length + openWall.upper.length > EGG_OPEN_WALL_EXACT_MAX_CELLS) {
    throw new Error("The egg's open wall has too many cells for an exact CAD body");
  }
  return withSolidHandles(cad, (own) => {
    const { lower, upper } = closedHalves(cad, own, plan, options);
    for (const half of [lower, upper]) if (!cad.isValid(half) || !(cad.getVolume(half) > 0)) throw new Error("A half of the egg is not a valid solid");
    // The lower half is turned over (half a turn about x), so it stands on its neck.
    let lowerPlaced = own(cad.transform(lower, [1, 0, 0, plan.lowerX, 0, 0, -1, plan.lowerFoot, 0, 1, 0, 0]));
    let upperPlaced = own(cad.transform(own(cad.transform(upper, Z_TO_Y_UP)), [1, 0, 0, plan.upperX, 0, 1, 0, -plan.upperFoot, 0, 0, 1, 0]));
    if (openWall?.status === "ok") {
      lowerPlaced = cutOpenWallHalf(cad, own, lowerPlaced, openWall.lower, eggHalfTransform(plan, "lower"), "lower half");
      upperPlaced = cutOpenWallHalf(cad, own, upperPlaced, openWall.upper, eggHalfTransform(plan, "upper"), "upper half");
    }
    return own(cad.makeCompound([lowerPlaced, upperPlaced]));
  });
}
