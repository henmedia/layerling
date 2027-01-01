import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import type { CadModifierEnclosurePart } from "@/lib/cadModifierTypes";
import type { ProfilePoint } from "@/lib/enclosureMesh";
import { screwBossGussetAngles, screwBossGussetTip, screwBossPlan, type ScrewBossFields, type ScrewBossPlan } from "@/lib/screwBoss";
import { snapFitCatchFor, snapFitHookOutline, snapFitPlan, type SnapFitFields } from "@/lib/snapFit";
import { ribGussetOutline, ribProfile, ribProfileOnFoot, ribSize, type RibFields, type RibFoot } from "@/lib/rib";
import { pipeClampBoreSegments, pipeClampEarOutline, pipeClampHexPoints, pipeClampPClipBoreSegments, pipeClampPlan, type PipeClampFields, type PipeClampPlan } from "@/lib/pipeClamp";
import { latchCheekOutline, latchPlan, type LatchFields } from "@/lib/latchShape";
import type { LidLatchMeasures } from "@/lib/lidLatch";
import { cagedLadderSolid, entryStairsSolid, gratingPlatformSolid } from "@/lib/modelPartSolid";
import { pictureFrameSolid } from "@/lib/pictureFrame/frameSolid";
import { lithophaneStandSolid } from "@/lib/lithophane/standSolid";
import { pattiesSolid } from "@/lib/pattiesSolid";
import { skadisPartSolid } from "@/lib/skadisSolid";
import { archPartSolid } from "@/lib/archPartSolid";
import { brickSolid } from "@/lib/brickSolid";
import { brailleSolid } from "@/lib/brailleSolid";
import type { ProfileSolidOptions } from "@/lib/cadProfileSolid";
import { eggBodySolid } from "@/lib/eggSolid";
import { shapedCylinderSolid } from "@/lib/shapedCylinderSolid";
import { turningKnobSolid } from "@/lib/turningKnobSolid";
import { shelfConnectorSolid } from "@/lib/shelfConnectorSolid";
import { pipeFittingSolid } from "@/lib/pipeFittingSolid";
import { latticeTowerSolid } from "@/lib/latticeTowerSolid";
import { panelScaleSolid } from "@/lib/panelScaleSolid";
import { rimSolid, tyreSolid } from "@/lib/modelWheelSolid";
import { marbleTrackSolid } from "@/lib/marbleTrackSolid";

/*
 * The exact bodies of the enclosure parts (#1246), from the same plans and outlines as their display meshes
 * (screwBossMesh, snapFitMesh, ribMesh), so Fillet, Hollow and the STEP export take them as they take a box. Where
 * the mesh has polygons the body has true circles: the post and its hole, the rib's round top, the fillet at the
 * hook's root.
 *
 * The screw boss is a cylinder with its gussets joined to it, each a prism standing out from inside the post, and
 * the hole cut last: a solid of revolution with the chamfer at its mouth, run on past the top so no face of it lies
 * on the post's. Set as a hole, the boss is that pocket alone (#1288), opening at the boss's top. The
 * snap-fit and the rib are their side outlines pushed straight across, as the mesh pushes them, a straight rib's foot
 * (Discussion #1307) in its outline; a gusset on its foot is joined to the foot's plate, and so is a rib on an oval
 * foot, whose plate is a true ellipse pushed up (half of one under a gusset). The snap-fit's hook and catch stay two
 * bodies, as Separate Parts splits them.
 *
 * Built in the shape's own frame (y up, the bottom at y = 0, centred on x and z).
 */

type Vec3 = { x: number; y: number; z: number };

/** z up to y up: (x, y, z) -> (x, z, -y). */
const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];
const Y_AXIS = { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 } };
const UP = { x: 0, y: 1, z: 0 };
/** How far the hole's cutter runs on past the top and, for a hole that goes through, below the floor. */
const CUTTER_REACH = 1;

/** What the messages call each part. */
export const ENCLOSURE_PART_NAMES: Record<CadModifierEnclosurePart["kind"], string> = {
  screwBoss: "screw boss",
  snapFit: "snap-fit",
  latch: "latch",
  rib: "rib",
  pipeClamp: "pipe clamp",
  gratingPlatform: "grating platform",
  entryStairs: "entry stairs",
  cagedLadder: "caged ladder",
  pictureFrame: "picture frame",
  lithophaneStand: "lithophane stand",
  patties: "pattern plate",
  skadis: "wall hook, slot back, slot peg or snap peg",
  archPart: "building part",
  brick: "building brick",
  braille: "braille",
  egg: "egg",
  shapedCylinder: "shaped cylinder",
  turningKnob: "turning knob",
  shelfConnector: "shelf connector",
  pipeFitting: "pipe fitting",
  marbleTrack: "marble track",
  latticeTower: "lattice tower",
  panelScale: "panel scale",
  tyre: "tyre",
  rim: "rim",
};

/** The enclosure part's exact solid (two for a snap-fit's hook and catch, or a two-halves pipe clamp) in the shape's own frame, y up. Throws when the kernel cannot build it. */
export function enclosurePartSolid(cad: OcctKernel, part: CadModifierEnclosurePart, options?: ProfileSolidOptions): ShapeHandle {
  let solid: ShapeHandle;
  switch (part.kind) {
    case "screwBoss": solid = screwBossSolid(cad, part.fields); break;
    case "snapFit": solid = snapFitSolid(cad, part.fields); break;
    case "latch": solid = latchSolid(cad, part.fields); break;
    case "rib": solid = ribSolid(cad, part.fields); break;
    case "pipeClamp": solid = pipeClampSolid(cad, part.fields); break;
    case "gratingPlatform": solid = gratingPlatformSolid(cad, part.fields); break;
    case "entryStairs": solid = entryStairsSolid(cad, part.fields); break;
    case "cagedLadder": solid = cagedLadderSolid(cad, part.fields); break;
    case "pictureFrame": solid = pictureFrameSolid(cad, part.fields); break;
    case "lithophaneStand": solid = lithophaneStandSolid(cad, part.fields); break;
    case "patties": solid = pattiesSolid(cad, part.fields); break;
    case "skadis": solid = skadisPartSolid(cad, part.fields); break;
    case "archPart": solid = archPartSolid(cad, part.fields); break;
    case "brick": solid = brickSolid(cad, part.fields); break;
    case "braille": solid = brailleSolid(cad, part.fields); break;
    case "egg": solid = eggBodySolid(cad, part.fields, options); break;
    case "shapedCylinder": solid = shapedCylinderSolid(cad, part.fields, options); break;
    case "turningKnob": solid = turningKnobSolid(cad, part.fields, options); break;
    case "shelfConnector": solid = shelfConnectorSolid(cad, part.fields, options); break;
    case "pipeFitting": solid = pipeFittingSolid(cad, part.fields); break;
    case "marbleTrack": solid = marbleTrackSolid(cad, part.fields, part.stretch); break;
    case "latticeTower": solid = latticeTowerSolid(cad, part.fields, part.stretch); break;
    case "panelScale": solid = panelScaleSolid(cad, part.fields); break;
    case "tyre": solid = tyreSolid(cad, part.fields, part.glyphs, part.stretch); break;
    case "rim": solid = rimSolid(cad, part.fields, part.stretch); break;
  }
  // tyreSolid has checked the tyre it gives back; each check takes seconds over a tread.
  if (part.kind === "tyre" && !part.stretch) return solid;
  if (!cad.isValid(solid) || !(cad.getVolume(solid) > 0)) throw new Error(`The ${ENCLOSURE_PART_NAMES[part.kind]} is not a valid solid`);
  return solid;
}

/**
 * A closed outline as a face, each point placed by `at`. A run of points the outline reaches along one arc becomes
 * that arc, drawn through the run's middle point (all of them lie on the circle), so the body is round where the
 * mesh has the arc's chords.
 */
function outlineFace(cad: OcctKernel, own: OwnShape, outline: ProfilePoint[], at: (point: ProfilePoint) => Vec3) {
  const n = outline.length;
  const edges: ShapeHandle[] = [];
  for (let i = 0; i < n; ) {
    const from = outline[i];
    const next = (i + 1) % n;
    const arc = outline[next].arc;
    if (arc) {
      const run = [next];
      while (run.length < n - 1 && outline[(run[run.length - 1] + 1) % n].arc === arc) run.push((run[run.length - 1] + 1) % n);
      if (run.length >= 2) {
        edges.push(own(cad.makeArcEdge(at(from), at(outline[run[Math.floor((run.length - 1) / 2)]]), at(outline[run[run.length - 1]]))));
        i += run.length;
        continue;
      }
    }
    if (Math.hypot(outline[next].u - from.u, outline[next].v - from.v) > 1e-9) edges.push(own(cad.makeLineEdge(at(from), at(outline[next]))));
    i += 1;
  }
  return own(cad.makeFace(own(cad.makeWire(edges))));
}

/** One solid out of what a boolean left, or an error naming how many there were. */
function oneSolid(cad: OcctKernel, own: OwnShape, shape: ShapeHandle, what: string) {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The ${what} came out as ${solids.length} solids`);
  return solids[0];
}

/** The hole as a solid of revolution about y: from its floor up through the chamfer, run on by `reach` past the top (and the floor, going through). */
function screwBossCavity(cad: OcctKernel, own: OwnShape, plan: ScrewBossPlan, reach: number) {
  const { holeRadius: rh, holeDepth, through, chamfer, height: H } = plan;
  const floor = through ? -reach : H - holeDepth;
  const section: Array<[number, number]> = [[0, floor], [rh, floor]];
  // The chamfer is 45 degrees: run on past the top, it keeps that slope.
  if (chamfer > 1e-9) section.push([rh, H - chamfer], [rh + chamfer + reach, H + reach]);
  else section.push([rh, H + reach]);
  section.push([0, H + reach]);
  const points = section.map(([r, y]) => ({ x: r, y, z: 0 }));
  const wire = own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])))));
  return own(cad.revolve(own(cad.makeFace(wire)), Y_AXIS, 2 * Math.PI));
}

/**
 * A gusset as a prism across its thickness: seen from the side, from inside the post out to the footprint along the
 * floor, up the short end, and down the sloping top to the post, where it meets the post's wall at the gusset's
 * height on both its faces, as in the mesh. The top's slope runs on a little into the post, so no corner of the
 * prism lies on the post's wall.
 */
function screwBossGusset(cad: OcctKernel, own: OwnShape, plan: ScrewBossPlan, angle: number) {
  const { radius: R, gussetHalf: a, gussetHeight: hg, gussetReach: reach, height: H } = plan;
  const tip = screwBossGussetTip(plan);
  const base = Math.sqrt(R * R - a * a);
  const slope = (hg - tip) / (reach - base);
  // In past the wall, the slope rises: no higher than halfway from the gusset's top to the post's.
  const inward = Math.min(base / 2, (H - hg) / 2 / slope);
  const inner = base - inward;
  const top = hg + slope * inward;
  const e = { x: Math.cos(angle), z: Math.sin(angle) };
  const n = { x: -Math.sin(angle), z: Math.cos(angle) };
  const outline: ProfilePoint[] = [{ u: inner / 2, v: 0 }, { u: reach, v: 0 }, { u: reach, v: tip }, { u: inner, v: top }, { u: inner / 2, v: top }];
  const face = outlineFace(cad, own, outline, (p) => ({ x: p.u * e.x - a * n.x, y: p.v, z: p.u * e.z - a * n.z }));
  return own(cad.extrude(face, 2 * a * n.x, 0, 2 * a * n.z));
}

function screwBossSolid(cad: OcctKernel, fields: ScrewBossFields) {
  return withSolidHandles(cad, (own) => {
    const plan = screwBossPlan(fields);
    if (fields.hole) {
      // Grouped as a hole, the boss is its pocket, as its mesh is (screwBossCavityMesh): from its floor up to the
      // boss's top, where the post's hole opens.
      return oneSolid(cad, own, screwBossCavity(cad, own, plan, 0), "screw boss's pocket");
    }
    const post = own(cad.transform(own(cad.makeCylinder(plan.radius, plan.height)), Z_TO_Y_UP));
    const gussets = screwBossGussetAngles(plan).map((angle) => screwBossGusset(cad, own, plan, angle));
    // Joined, the post's floor and the gussets' are one face again.
    const braced = gussets.length ? oneSolid(cad, own, own(cad.unifySameDomain(own(cad.fuseAll([post, ...gussets])))), "screw boss with its gussets") : post;
    return oneSolid(cad, own, own(cad.unifySameDomain(own(cad.cut(braced, screwBossCavity(cad, own, plan, CUTTER_REACH))))), "screw boss with its hole");
  });
}

function snapFitSolid(cad: OcctKernel, fields: SnapFitFields) {
  return withSolidHandles(cad, (own) => {
    const plan = snapFitPlan(fields);
    // Pushed across x as the mesh is, and turned over as it is: the foot at the top, y = height - v.
    const prism = (outline: ProfilePoint[]) => own(cad.extrude(outlineFace(cad, own, outline, (p) => ({ x: -plan.width / 2, y: plan.height - p.v, z: p.u })), plan.width, 0, 0));
    const bodies: ShapeHandle[] = [];
    if (plan.part !== "catch") bodies.push(prism(snapFitHookOutline(plan)));
    const catchOutline = snapFitCatchFor(plan);
    if (catchOutline) bodies.push(prism(catchOutline));
    if (bodies.length === 0) throw new Error("The snap-fit has neither hook nor catch");
    // Hook and catch stand apart by the clearance: two bodies, as Separate Parts splits them.
    return bodies.length === 1 ? bodies[0] : own(cad.makeCompound(bodies));
  });
}

/**
 * An oval foot's plate: the ellipse round (cx, 0, 0) with the semi-axes a along x and b along z, as a true ellipse,
 * pushed up by the foot's thickness. `half` keeps the half beyond x = cx, closed along that line: a gusset's against
 * its wall. The kernel's ellipse wants its major axis first, so a foot wider than long lays it across.
 */
function ovalPlate(cad: OcctKernel, own: OwnShape, cx: number, a: number, b: number, thickness: number, half: boolean) {
  const center = { x: cx, y: 0, z: 0 };
  const along = a >= b;
  const major = Math.max(a, b), minor = Math.min(a, b);
  // With the normal up the second axis is up x the first: -z after x, x after z. The half beyond cx is cos t >= 0 along
  // x, sin t >= 0 along z.
  const [start, end] = half ? (along ? [-Math.PI / 2, Math.PI / 2] : [0, Math.PI]) : [0, 2 * Math.PI];
  const arc = own(Math.abs(a - b) <= 1e-9 * major && !half
    ? cad.makeCircleEdge(center, UP, a)
    : cad.makeEllipseArc(center, UP, major, minor, start, end, along ? { x: 1, y: 0, z: 0 } : { x: 0, y: 0, z: 1 }));
  const edges = [arc];
  if (half) {
    const ends = cad.getSubShapes(arc, "vertex").map(own).map((vertex) => cad.vertexPosition(vertex));
    const { first, last } = cad.curveParameters(arc) as { first: number; last: number };
    const middle = cad.curvePointAtParam(arc, (first + last) / 2);
    // The half beyond the wall, from one end of the wall's line to the other: anything else would be a wrong body.
    if (ends.length !== 2 || !ends.every((point) => Math.abs(point.x - cx) <= 1e-6 * major && Math.abs(Math.abs(point.z) - b) <= 1e-6 * major) || !(Math.abs(middle.x - (cx + a)) <= 1e-6 * major)) {
      throw new Error("The kernel laid out the oval foot's half ellipse differently than expected");
    }
    edges.push(own(cad.makeLineEdge(ends[1], ends[0])));
  }
  return own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, thickness, 0));
}

/** The rib standing on its oval foot (`rib`, from the floor up through the plate) joined to the plate, one solid. */
function onOvalFoot(cad: OcctKernel, own: OwnShape, rib: ShapeHandle, foot: RibFoot, half: boolean, what: string) {
  const plate = half ? ovalPlate(cad, own, -foot.length / 2, foot.length, foot.width / 2, foot.thickness, true) : ovalPlate(cad, own, 0, foot.length / 2, foot.width / 2, foot.thickness, false);
  return oneSolid(cad, own, own(cad.unifySameDomain(own(cad.fuse(rib, plate)))), what);
}

function ribSolid(cad: OcctKernel, fields: RibFields) {
  return withSolidHandles(cad, (own) => {
    const { style, top, width, height, thickness, foot } = ribSize(fields);
    if (style === "gusset") {
      // Seen from the side along z, as the mesh turns it: the outline in x-y, the thickness across z. On an oval foot
      // the box is the foot's, the gusset's wall at its back.
      const shift = foot?.shape === "oval" ? (width - foot.length) / 2 : 0;
      const gusset = own(cad.extrude(outlineFace(cad, own, ribGussetOutline(width, height), (p) => ({ x: p.u + shift, y: p.v, z: -thickness / 2 })), 0, 0, thickness));
      if (!foot) return gusset;
      if (foot.shape === "oval") return onOvalFoot(cad, own, gusset, foot, true, "gusset on its oval foot");
      // Its foot a plate under its whole leg along the floor, joined to it; the faces they share are one again.
      const plate = own(cad.makeBoxFromCorners({ x: -width / 2, y: 0, z: -foot.width / 2 }, { x: width / 2, y: foot.thickness, z: foot.width / 2 }));
      return oneSolid(cad, own, own(cad.unifySameDomain(own(cad.fuse(gusset, plate)))), "gusset on its foot");
    }
    // A straight rib on its square foot is still one cross-section pushed along: the foot is part of the outline. On an
    // oval one the rib runs down into the plate, so the two overlap where they are joined rather than only touch.
    const along = (outline: ProfilePoint[]) => own(cad.extrude(outlineFace(cad, own, outline, (p) => ({ x: -width / 2, y: p.v, z: p.u })), width, 0, 0));
    if (foot?.shape === "oval") return onOvalFoot(cad, own, along(ribProfileOnFoot(thickness, height, top, foot.thickness, 0)), foot, false, "rib on its oval foot");
    return along(ribProfile(thickness, height, top, foot));
  });
}

/** A cylinder along +X from x0 to x1, centred at (y, z), with radius `r`. */
function cylinderAlongX(cad: OcctKernel, own: OwnShape, x0: number, x1: number, y: number, z: number, r: number) {
  return own(cad.transform(own(cad.makeCylinder(r, x1 - x0)), [0, 0, 1, x0, 1, 0, 0, y, 0, 1, 0, z]));
}

/** A flat-top regular hexagonal prism along +X from x0 to x1, centred at (y, z). */
function hexPrismAlongX(cad: OcctKernel, own: OwnShape, x0: number, x1: number, y: number, z: number, acrossFlats: number, acrossCorners: number) {
  const pts = pipeClampHexPoints(y, z, acrossFlats, acrossCorners).map(([py, pz]) => ({ x: x0, y: py, z: pz }));
  const edges = pts.map((pt, i) => own(cad.makeLineEdge(pt, pts[(i + 1) % pts.length])));
  return own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), x1 - x0, 0, 0));
}

/** Push circular arc edges around (xShift, 0, zShift) at y = 0 from angle `from` to `to`, splitting arcs > 180 deg into two halves. */
function pushCircleArcEdges(cad: OcctKernel, own: OwnShape, edges: ShapeHandle[], radius: number, xShift: number, zShift: number, from: number, to: number) {
  const pt = (a: number) => ({ x: radius * Math.cos(a) + xShift, y: 0, z: radius * Math.sin(a) + zShift });
  const span = Math.abs(to - from);
  if (span > Math.PI) {
    const mid = (from + to) / 2;
    edges.push(own(cad.makeArcEdge(pt(from), pt((from + mid) / 2), pt(mid))));
    edges.push(own(cad.makeArcEdge(pt(mid), pt((mid + to) / 2), pt(to))));
  } else {
    edges.push(own(cad.makeArcEdge(pt(from), pt((from + to) / 2), pt(to))));
  }
}

/** Exact OCCT body for the pipe clamp: true circular cylinders for the bore, outer ring and screw holes, flat faces for the ears and hex nut pocket. */
function pipeClampSolid(cad: OcctKernel, fields: PipeClampFields) {
  return withSolidHandles(cad, (own) => buildPipeClampSolid(cad, own, fields));
}

function buildPipeClampSolid(cad: OcctKernel, own: OwnShape, fields: PipeClampFields) {
  const plan = pipeClampPlan(fields);
  if (plan.double) return doublePipeClampSolid(cad, own, plan);
  const { rIn, rOut, halfGap, earOuterX, earOuterZ, zScrew, xShift, zShift, height: H, screwYs, fastener, sinkHead, nutPocket, headDepth, nutDepth, parts } = plan;
  const zIn = Math.sqrt(Math.max(0, rIn * rIn - halfGap * halfGap));
  const rShaft = fastener.shaft / 2;
  const pt = (x: number, z: number) => ({ x: x + xShift, y: 0, z: z + zShift });
  const addLine = (edges: ShapeHandle[], a: Vec3, b: Vec3) => {
    if (Math.hypot(b.x - a.x, b.z - a.z) > 1e-9) edges.push(own(cad.makeLineEdge(a, b)));
  };

  // The bore from angle `from` to angle `to`: one arc, or with flexible slots (Discussion #2725) the arcs and slot sides.
  const addBore = (edges: ShapeHandle[], from: number, to: number) => {
    for (const segment of pipeClampBoreSegments(plan, from, to)) {
      if (segment.kind === "arc") pushCircleArcEdges(cad, own, edges, rIn, xShift, zShift, segment.from, segment.to);
      else addLine(edges, pt(segment.from[0], segment.from[1]), pt(segment.to[0], segment.to[1]));
    }
  };

  if (parts === "onePiece") {
    const edges: ShapeHandle[] = [];
    const pGapInR = pt(halfGap, -zIn);
    const pEarInR = pt(halfGap, -earOuterZ);
    const pEarOutR = pt(earOuterX, -earOuterZ);
    addLine(edges, pGapInR, pEarInR);
    addLine(edges, pEarInR, pEarOutR);

    const pEarOutL = pt(-earOuterX, -earOuterZ);
    if (earOuterX < rOut - 1e-3) {
      const zJoin = Math.sqrt(rOut * rOut - earOuterX * earOuterX);
      const aRight = Math.atan2(-zJoin, earOuterX);
      const aLeft = Math.atan2(-zJoin, -earOuterX) + 2 * Math.PI;
      const pJoinR = pt(earOuterX, -zJoin);
      const pJoinL = pt(-earOuterX, -zJoin);
      addLine(edges, pEarOutR, pJoinR);
      pushCircleArcEdges(cad, own, edges, rOut, xShift, zShift, aRight, aLeft);
      addLine(edges, pJoinL, pEarOutL);
    } else if (earOuterX > rOut + 1e-3) {
      const alpha = Math.acos(rOut / earOuterX);
      const pMidR = pt(earOuterX, 0);
      const pTanR = pt(rOut * Math.cos(alpha), rOut * Math.sin(alpha));
      const pTanL = pt(-rOut * Math.cos(alpha), rOut * Math.sin(alpha));
      const pMidL = pt(-earOuterX, 0);
      addLine(edges, pEarOutR, pMidR);
      addLine(edges, pMidR, pTanR);
      pushCircleArcEdges(cad, own, edges, rOut, xShift, zShift, alpha, Math.PI - alpha);
      addLine(edges, pTanL, pMidL);
      addLine(edges, pMidL, pEarOutL);
    } else {
      const pMidR = pt(rOut, 0);
      const pMidL = pt(-rOut, 0);
      addLine(edges, pEarOutR, pMidR);
      pushCircleArcEdges(cad, own, edges, rOut, xShift, zShift, 0, Math.PI);
      addLine(edges, pMidL, pEarOutL);
    }

    const pEarInL = pt(-halfGap, -earOuterZ);
    const pGapInL = pt(-halfGap, -zIn);
    addLine(edges, pEarOutL, pEarInL);
    addLine(edges, pEarInL, pGapInL);
    const aInLeft = Math.atan2(-zIn, -halfGap) + 2 * Math.PI;
    const aInRight = Math.atan2(-zIn, halfGap);
    addBore(edges, aInLeft, aInRight);

    let body = own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, H, 0));
    const screwZ = -zScrew + zShift;
    for (const yScrew of screwYs) {
      body = own(cad.cut(body, cylinderAlongX(cad, own, -earOuterX - CUTTER_REACH, earOuterX + CUTTER_REACH, yScrew, screwZ, rShaft)));
      if (sinkHead && headDepth > 0) {
        body = own(cad.cut(body, cylinderAlongX(cad, own, -earOuterX - CUTTER_REACH, -earOuterX + headDepth, yScrew, screwZ, fastener.headDiameter / 2)));
      }
      if (nutPocket && nutDepth > 0) {
        body = own(cad.cut(body, hexPrismAlongX(cad, own, earOuterX - nutDepth, earOuterX + CUTTER_REACH, yScrew, screwZ, fastener.nutAcrossFlats, fastener.nutAcrossCorners)));
      }
    }
    return oneSolid(cad, own, own(cad.unifySameDomain(body)), "pipe clamp");
  }

  if (parts === "strap") {
    // Wall strap (Discussion #2648): wall plane tangent to pipe bore at raw x = +rIn, 180° arch on -X,
    // straight legs from x = 0 to x = +rIn, and flat wall-mounting ear(s) at z = ±rOut..±earOuterZ (or +Z only when singleEar is on).
    const xWall = rIn;
    const xEarOuter = rIn - plan.earThickness;
    const edges: ShapeHandle[] = [];
    const pBotOut = pt(xEarOuter, earOuterZ);
    const pBotIn = pt(xWall, earOuterZ);

    if (plan.singleEar) {
      const pLegTopWall = pt(xWall, -rOut);
      const pArchTopOut = pt(0, -rOut);
      addLine(edges, pLegTopWall, pArchTopOut);
      if (xEarOuter > 1e-4) {
        const pArchBotOut = pt(0, rOut);
        const pLegBotOut = pt(xEarOuter, rOut);
        pushCircleArcEdges(cad, own, edges, rOut, xShift, zShift, 1.5 * Math.PI, 0.5 * Math.PI);
        addLine(edges, pArchBotOut, pLegBotOut);
        addLine(edges, pLegBotOut, pBotOut);
      } else if (xEarOuter > -rOut + 1e-3) {
        if (xEarOuter < -1e-4) {
          const zJoin = Math.sqrt(rOut * rOut - xEarOuter * xEarOuter);
          const aOut = Math.atan2(zJoin, -xEarOuter);
          pushCircleArcEdges(cad, own, edges, rOut, xShift, zShift, 1.5 * Math.PI, Math.PI - aOut);
          addLine(edges, pt(xEarOuter, zJoin), pBotOut);
        } else {
          pushCircleArcEdges(cad, own, edges, rOut, xShift, zShift, 1.5 * Math.PI, 0.5 * Math.PI);
          addLine(edges, pt(0, rOut), pBotOut);
        }
      } else {
        pushCircleArcEdges(cad, own, edges, rOut, xShift, zShift, 1.5 * Math.PI, Math.PI);
        const pMid = pt(-rOut, 0);
        if (xEarOuter < -rOut - 1e-3) {
          const pStep = pt(xEarOuter, 0);
          addLine(edges, pMid, pStep);
          addLine(edges, pStep, pBotOut);
        } else {
          addLine(edges, pMid, pBotOut);
        }
      }
      addLine(edges, pBotOut, pBotIn);
      addLine(edges, pBotIn, pt(xWall, rIn));
      addLine(edges, pt(xWall, rIn), pt(0, rIn));
      addBore(edges, 0.5 * Math.PI, 1.5 * Math.PI);
      addLine(edges, pt(0, -rIn), pt(xWall, -rIn));
      addLine(edges, pt(xWall, -rIn), pLegTopWall);
    } else {
      const pTopIn = pt(xWall, -earOuterZ);
      const pTopOut = pt(xEarOuter, -earOuterZ);
      addLine(edges, pTopIn, pTopOut);
      if (xEarOuter > 1e-4) {
        const pLegTopOut = pt(xEarOuter, -rOut);
        const pArchTopOut = pt(0, -rOut);
        const pArchBotOut = pt(0, rOut);
        const pLegBotOut = pt(xEarOuter, rOut);
        addLine(edges, pTopOut, pLegTopOut);
        addLine(edges, pLegTopOut, pArchTopOut);
        pushCircleArcEdges(cad, own, edges, rOut, xShift, zShift, 1.5 * Math.PI, 0.5 * Math.PI);
        addLine(edges, pArchBotOut, pLegBotOut);
        addLine(edges, pLegBotOut, pBotOut);
      } else if (xEarOuter > -rOut + 1e-3) {
        if (xEarOuter < -1e-4) {
          const zJoin = Math.sqrt(rOut * rOut - xEarOuter * xEarOuter);
          const aOut = Math.atan2(zJoin, -xEarOuter);
          addLine(edges, pTopOut, pt(xEarOuter, -zJoin));
          pushCircleArcEdges(cad, own, edges, rOut, xShift, zShift, Math.PI + aOut, Math.PI - aOut);
          addLine(edges, pt(xEarOuter, zJoin), pBotOut);
        } else {
          addLine(edges, pTopOut, pt(0, -rOut));
          pushCircleArcEdges(cad, own, edges, rOut, xShift, zShift, 1.5 * Math.PI, 0.5 * Math.PI);
          addLine(edges, pt(0, rOut), pBotOut);
        }
      } else {
        addLine(edges, pTopOut, pBotOut);
      }
      addLine(edges, pBotOut, pBotIn);
      addLine(edges, pBotIn, pt(xWall, rIn));
      addLine(edges, pt(xWall, rIn), pt(0, rIn));
      addBore(edges, 0.5 * Math.PI, 1.5 * Math.PI);
      addLine(edges, pt(0, -rIn), pt(xWall, -rIn));
      addLine(edges, pt(xWall, -rIn), pTopIn);
    }

    let strap = own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, H, 0));
    const earSides: readonly (-1 | 1)[] = plan.singleEar ? [1] : [-1, 1];
    for (const zSign of earSides) {
      const screwZ = zSign * zScrew + zShift;
      for (const yScrew of screwYs) {
        strap = own(cad.cut(strap, cylinderAlongX(cad, own, xEarOuter + xShift - CUTTER_REACH, xWall + xShift + CUTTER_REACH, yScrew, screwZ, rShaft)));
        if (sinkHead && headDepth > 0) {
          strap = own(cad.cut(strap, cylinderAlongX(cad, own, xEarOuter + xShift - CUTTER_REACH, xEarOuter + xShift + headDepth, yScrew, screwZ, fastener.headDiameter / 2)));
        }
      }
    }
    const strapSolid = oneSolid(cad, own, own(cad.unifySameDomain(strap)), "pipe clamp strap");
    const { spacer } = plan;
    if (!spacer) return strapSolid;
    // The stand-off plate (Discussion #2730), a body of its own beside the strap: both as a compound.
    const corners = [pt(spacer.xNear, spacer.zMin), pt(spacer.xFar, spacer.zMin), pt(spacer.xFar, spacer.zMax), pt(spacer.xNear, spacer.zMax)];
    let plate = own(cad.extrude(own(cad.makeFace(own(cad.makeWire(corners.map((corner, i) => own(cad.makeLineEdge(corner, corners[(i + 1) % corners.length]))))))), 0, H, 0));
    for (const screwZ of spacer.screwZs) {
      for (const yScrew of screwYs) {
        plate = own(cad.cut(plate, cylinderAlongX(cad, own, spacer.xNear + xShift - CUTTER_REACH, spacer.xFar + xShift + CUTTER_REACH, yScrew, screwZ + zShift, rShaft)));
      }
    }
    return own(cad.makeCompound([strapSolid, oneSolid(cad, own, own(cad.unifySameDomain(plate)), "pipe clamp stand-off plate")]));
  }

  if (parts === "pClip") {
    // P-clip (Discussion #2648): full ring with wall plane at raw x = +rOut, slit rIn - gap < x < rIn (z < 0),
    // lower tab in [rIn, rOut] and upper tab in [rIn - gap - wall, rIn - gap], rounded tab ends and coaxial plain clearance holes.
    const xUIn = rIn - plan.gap;
    const xUOut = rIn - plan.gap - plan.wall;
    const zUIn = -Math.sqrt(Math.max(0, rIn * rIn - xUIn * xUIn));
    const zUOut = -Math.sqrt(Math.max(0, rOut * rOut - xUOut * xUOut));
    const aUOut = Math.atan2(zUOut, xUOut) + 2 * Math.PI;
    // Extend tabs past -earOuterZ before trimming with the rounded-end cutter so there are no coplanar end faces.
    const zTabRaw = -earOuterZ - CUTTER_REACH;
    const edges: ShapeHandle[] = [];
    addLine(edges, pt(rIn, 0), pt(rIn, zTabRaw));
    addLine(edges, pt(rIn, zTabRaw), pt(rOut, zTabRaw));
    addLine(edges, pt(rOut, zTabRaw), pt(rOut, 0));
    pushCircleArcEdges(cad, own, edges, rOut, xShift, zShift, 0, aUOut);
    addLine(edges, pt(xUOut, zUOut), pt(xUOut, zTabRaw));
    addLine(edges, pt(xUOut, zTabRaw), pt(xUIn, zTabRaw));
    addLine(edges, pt(xUIn, zTabRaw), pt(xUIn, zUIn));
    for (const segment of pipeClampPClipBoreSegments(plan)) {
      if (segment.kind === "arc") pushCircleArcEdges(cad, own, edges, rIn, xShift, zShift, segment.from, segment.to);
      else addLine(edges, pt(segment.from[0], segment.from[1]), pt(segment.to[0], segment.to[1]));
    }

    let body = own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, H, 0));

    // Trim both tabs to the rounded end outline in the (y, z) plane.
    const rC = plan.tabCornerRadius;
    const zEnd = -earOuterZ + zShift;
    const zArc = zEnd + rC;
    const zBack = zEnd - 2 * CUTTER_REACH;
    const x0 = -rOut + xShift - CUTTER_REACH;
    const yz = (y: number, z: number): Vec3 => ({ x: x0, y, z });
    const s45 = Math.SQRT1_2;
    const trimEdges: ShapeHandle[] = [
      own(cad.makeLineEdge(yz(-CUTTER_REACH, zArc), yz(0, zArc))),
      own(cad.makeArcEdge(yz(0, zArc), yz(rC * (1 - s45), zArc - rC * s45), yz(rC, zEnd))),
    ];
    if (H - 2 * rC > 1e-6) trimEdges.push(own(cad.makeLineEdge(yz(rC, zEnd), yz(H - rC, zEnd))));
    trimEdges.push(
      own(cad.makeArcEdge(yz(H - rC, zEnd), yz(H - rC + rC * s45, zArc - rC * s45), yz(H, zArc))),
      own(cad.makeLineEdge(yz(H, zArc), yz(H + CUTTER_REACH, zArc))),
      own(cad.makeLineEdge(yz(H + CUTTER_REACH, zArc), yz(H + CUTTER_REACH, zBack))),
      own(cad.makeLineEdge(yz(H + CUTTER_REACH, zBack), yz(-CUTTER_REACH, zBack))),
      own(cad.makeLineEdge(yz(-CUTTER_REACH, zBack), yz(-CUTTER_REACH, zArc))),
    );
    const trim = own(cad.extrude(own(cad.makeFace(own(cad.makeWire(trimEdges)))), 2 * rOut + 2 * CUTTER_REACH, 0, 0));
    body = own(cad.cut(body, trim));

    const screwZ = -zScrew + zShift;
    for (const yScrew of screwYs) {
      body = own(cad.cut(body, cylinderAlongX(cad, own, xUOut + xShift - CUTTER_REACH, rOut + xShift + CUTTER_REACH, yScrew, screwZ, rShaft)));
    }
    return oneSolid(cad, own, own(cad.unifySameDomain(body)), "pipe clamp p-clip");
  }

  // Two halves (side = -1 and +1) as a compound.
  const aIn = Math.atan2(zIn, halfGap);
  const halves: ShapeHandle[] = [];
  for (const side of [-1, 1] as const) {
    const edges: ShapeHandle[] = [];
    const pTopIn = pt(side * halfGap, -earOuterZ);
    const pTopOut = pt(side * earOuterX, -earOuterZ);
    const pBotOut = pt(side * earOuterX, earOuterZ);
    const pBotIn = pt(side * halfGap, earOuterZ);
    const pGapBot = pt(side * halfGap, zIn);
    const pGapTop = pt(side * halfGap, -zIn);

    addLine(edges, pTopIn, pTopOut);
    if (earOuterX < rOut - 1e-3) {
      const zJoin = Math.sqrt(rOut * rOut - earOuterX * earOuterX);
      const aOut = Math.atan2(zJoin, earOuterX);
      const pJoinTop = pt(side * earOuterX, -zJoin);
      const pJoinBot = pt(side * earOuterX, zJoin);
      addLine(edges, pTopOut, pJoinTop);
      if (side === 1) pushCircleArcEdges(cad, own, edges, rOut, xShift, zShift, -aOut, aOut);
      else pushCircleArcEdges(cad, own, edges, rOut, xShift, zShift, Math.PI + aOut, Math.PI - aOut);
      addLine(edges, pJoinBot, pBotOut);
    } else {
      addLine(edges, pTopOut, pBotOut);
    }
    addLine(edges, pBotOut, pBotIn);
    addLine(edges, pBotIn, pGapBot);
    if (side === 1) addBore(edges, aIn, -aIn);
    else addBore(edges, Math.PI - aIn, Math.PI + aIn);
    addLine(edges, pGapTop, pTopIn);

    let half = own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, H, 0));
    for (const zSign of [-1, 1] as const) {
      const screwZ = zSign * zScrew + zShift;
      for (const yScrew of screwYs) {
        if (side === -1) {
          half = own(cad.cut(half, cylinderAlongX(cad, own, -earOuterX + xShift - CUTTER_REACH, -halfGap + xShift + CUTTER_REACH, yScrew, screwZ, rShaft)));
          if (sinkHead && headDepth > 0) {
            half = own(cad.cut(half, cylinderAlongX(cad, own, -earOuterX + xShift - CUTTER_REACH, -earOuterX + xShift + headDepth, yScrew, screwZ, fastener.headDiameter / 2)));
          }
        } else {
          half = own(cad.cut(half, cylinderAlongX(cad, own, halfGap + xShift - CUTTER_REACH, earOuterX + xShift + CUTTER_REACH, yScrew, screwZ, rShaft)));
          if (nutPocket && nutDepth > 0) {
            half = own(cad.cut(half, hexPrismAlongX(cad, own, earOuterX + xShift - nutDepth, earOuterX + xShift + CUTTER_REACH, yScrew, screwZ, fastener.nutAcrossFlats, fastener.nutAcrossCorners)));
          }
        }
      }
    }
    halves.push(oneSolid(cad, own, own(cad.unifySameDomain(half)), "pipe clamp half"));
  }
  return own(cad.makeCompound(halves));
}

/** A cylinder standing up (+Y) from y0 to y1, centred at (x, z). */
function cylinderAlongY(cad: OcctKernel, own: OwnShape, y0: number, y1: number, x: number, z: number, r: number) {
  return own(cad.transform(own(cad.makeCylinder(r, y1 - y0)), [1, 0, 0, x, 0, 0, 1, y0, 0, -1, 0, z]));
}

/**
 * Exact body of the clamp for two pipes (Discussion #2613), from the same plan as its display body: the two rings with
 * their ears joined, the bores and the gap cut out, the screw holes, head counterbores and nut pockets cut last. Two
 * halves are the body cut by its gap into two solids and returned as a compound.
 */
function doublePipeClampSolid(cad: OcctKernel, own: OwnShape, plan: PipeClampPlan) {
  const { halfGap, earOuterX, zShift, height: H, fastener, sinkHead, nutPocket, headDepth, nutDepth, rings, screwYs, parts } = plan;
  const pieces: ShapeHandle[] = [];
  for (const ring of rings) {
    pieces.push(cylinderAlongY(cad, own, 0, H, 0, ring.centerZ + zShift, ring.rOut));
    const points = pipeClampEarOutline(plan, ring).map(([x, z]) => ({ x, y: 0, z: z + zShift }));
    const edges = points.map((point, i) => own(cad.makeLineEdge(point, points[(i + 1) % points.length])));
    pieces.push(own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, H, 0)));
  }
  let body = own(cad.unifySameDomain(own(cad.fuseAll(pieces))));
  for (const ring of rings) body = own(cad.cut(body, cylinderAlongY(cad, own, -CUTTER_REACH, H + CUTTER_REACH, 0, ring.centerZ + zShift, ring.rIn)));
  const zFirst = rings[0].centerZ - rings[0].earOuterZ - CUTTER_REACH + zShift;
  const zLast = rings[1].centerZ + rings[1].earOuterZ + CUTTER_REACH + zShift;
  const box = (x0: number, x1: number, z0: number, z1: number) =>
    own(cad.makeBoxFromCorners({ x: x0, y: -CUTTER_REACH, z: z0 }, { x: x1, y: H + CUTTER_REACH, z: z1 }));
  if (parts === "onePiece") {
    for (const ring of rings) {
      const far = ring.centerZ + ring.direction * (ring.earOuterZ + CUTTER_REACH) + zShift;
      const near = ring.centerZ + zShift;
      body = own(cad.cut(body, box(-halfGap, halfGap, Math.min(near, far), Math.max(near, far))));
    }
  }
  const screwCutters = (side: -1 | 0 | 1) => {
    const cutters: ShapeHandle[] = [];
    for (const ring of rings) {
      const screwZ = ring.centerZ + ring.direction * ring.zScrew + zShift;
      for (const yScrew of screwYs) {
        if (side !== 1) cutters.push(cylinderAlongX(cad, own, -earOuterX - CUTTER_REACH, side === -1 ? -halfGap + CUTTER_REACH : earOuterX + CUTTER_REACH, yScrew, screwZ, fastener.shaft / 2));
        else cutters.push(cylinderAlongX(cad, own, halfGap - CUTTER_REACH, earOuterX + CUTTER_REACH, yScrew, screwZ, fastener.shaft / 2));
        if (side !== 1 && sinkHead && headDepth > 0) cutters.push(cylinderAlongX(cad, own, -earOuterX - CUTTER_REACH, -earOuterX + headDepth, yScrew, screwZ, fastener.headDiameter / 2));
        if (side !== -1 && nutPocket && nutDepth > 0) cutters.push(hexPrismAlongX(cad, own, earOuterX - nutDepth, earOuterX + CUTTER_REACH, yScrew, screwZ, fastener.nutAcrossFlats, fastener.nutAcrossCorners));
      }
    }
    return cutters;
  };
  if (parts === "onePiece") {
    for (const cutter of screwCutters(0)) body = own(cad.cut(body, cutter));
    return oneSolid(cad, own, own(cad.unifySameDomain(body)), "pipe clamp");
  }
  const halves: ShapeHandle[] = [];
  for (const side of [-1, 1] as const) {
    const reach = Math.max(earOuterX, ...rings.map((ring) => ring.rOut)) + CUTTER_REACH;
    let half = own(cad.common(body, box(side === -1 ? -reach : halfGap, side === -1 ? -halfGap : reach, zFirst, zLast)));
    for (const cutter of screwCutters(side)) half = own(cad.cut(half, cutter));
    halves.push(oneSolid(cad, own, own(cad.unifySameDomain(half)), "pipe clamp half"));
  }
  return own(cad.makeCompound(halves));
}

/**
 * Exact face of the latch clip (`lidLatchClipProfile`) with true circular arcs for each socket and nose.
 * Splits arcs wider than 160 degrees in two so `makeArcEdge` stays well clear of half-circle degeneracies.
 */
function latchClipFace(cad: OcctKernel, own: OwnShape, measures: LidLatchMeasures, at: (v: number, n: number) => Vec3): ShapeHandle {
  const { rim, reach, spacing, tab } = measures;
  const edges: ShapeHandle[] = [];
  let cur: [number, number] = [-rim - tab, reach + rim];
  const same = (a: [number, number], b: [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1]) <= 1e-6;
  const lineTo = (next: [number, number]) => {
    if (!same(cur, next)) edges.push(own(cad.makeLineEdge(at(cur[0], cur[1]), at(next[0], next[1]))));
    cur = next;
  };
  const arcTo = (cv: number, cn: number, radius: number, from: number, to: number) => {
    const ptAt = (angle: number): [number, number] => [cv + Math.cos(angle) * radius, cn + Math.sin(angle) * radius];
    lineTo(ptAt(from));
    const span = Math.abs(to - from);
    if (span <= 1e-6) return;
    const pieces = span > Math.PI * 0.9 ? 2 : 1;
    for (let piece = 0; piece < pieces; piece += 1) {
      const a0 = from + ((to - from) * piece) / pieces;
      const a1 = from + ((to - from) * (piece + 1)) / pieces;
      const p0 = ptAt(a0);
      const pm = ptAt((a0 + a1) / 2);
      const p1 = ptAt(a1);
      if (!same(p0, p1)) edges.push(own(cad.makeArcEdge(at(p0[0], p0[1]), at(pm[0], pm[1]), at(p1[0], p1[1]))));
      cur = p1;
    }
  };
  const socketAt = (centre: number, from: number, opening: number, socket: number) => {
    const nose = (rim - socket) / 2;
    const middle = (rim + socket) / 2;
    const past = Math.acos(Math.min(1, Math.max(0, (opening + nose) / middle)));
    arcTo(centre, reach, rim, from, -past);
    arcTo(centre + Math.cos(past) * middle, reach - Math.sin(past) * middle, nose, -past, -past - Math.PI);
    arcTo(centre, reach, socket, -past, Math.PI + past);
    arcTo(centre - Math.cos(past) * middle, reach - Math.sin(past) * middle, nose, past, past - Math.PI);
    arcTo(centre, reach, rim, Math.PI + past, Math.PI);
  };
  socketAt(spacing, Math.PI / 2, measures.lidOpening, measures.socket);
  socketAt(0, 0, measures.opening, measures.socket);
  lineTo([-rim - tab, reach]);
  lineTo([-rim - tab, reach + rim]);
  return own(cad.makeFace(own(cad.makeWire(edges))));
}

/**
 * Exact body of the clip latch (Discussion #2063), from the same `latchPlan` and outlines as `latchMesh`:
 * true circular arcs on the cheeks and clip sockets, true cylinders for the pins. Keeps the two pin mounts
 * and the clip as separate solids in a compound, matching `latchMesh`.
 */
function latchSolid(cad: OcctKernel, fields: LatchFields): ShapeHandle {
  return withSolidHandles(cad, (own) => {
    const plan = latchPlan(fields);
    const { measures, part } = plan;
    const zShift = -(plan.clipNear + plan.depth / 2);
    if (part === "clip") {
      const face = latchClipFace(cad, own, measures, (v, n) => ({
        x: v + plan.bodyPin - plan.width / 2,
        y: 0,
        z: n + zShift,
      }));
      return oneSolid(cad, own, own(cad.extrude(face, 0, measures.width, 0)), "latch clip");
    }
    const inside = measures.width / 2 + measures.sidePlay;
    const outside = inside + measures.cheek;
    const overlap = Math.min(measures.cheek * 0.5, 0.2);
    const pinMount = (pin: number, way: -1 | 1) => {
      const cheek = latchCheekOutline(measures, pin, way, 0);
      const left = own(cad.extrude(outlineFace(cad, own, cheek, (p) => ({ x: -outside, y: p.v, z: p.u + zShift })), measures.cheek, 0, 0));
      const right = own(cad.extrude(outlineFace(cad, own, cheek, (p) => ({ x: inside, y: p.v, z: p.u + zShift })), measures.cheek, 0, 0));
      const pinCyl = cylinderAlongX(cad, own, -inside - overlap, inside + overlap, pin, measures.reach + zShift, measures.pin);
      return oneSolid(cad, own, own(cad.unifySameDomain(own(cad.fuseAll([left, right, pinCyl])))), "latch pin mount");
    };
    // Legacy pins without latchPinsFitBox leave room for the omitted clip tab below the lower cheek;
    // both putGeometryOnBase (viewport) and bufferGeometryToMeshData (STL/booleans) shift minY to 0.
    const yShift = part === "pins" ? Math.max(0, plan.bodyPin - plan.cheekRun) : 0;
    const solids = [pinMount(plan.bodyPin - yShift, -1), pinMount(plan.lidPin - yShift, 1)];
    if (part === "both") {
      const clipFace = latchClipFace(cad, own, measures, (v, n) => ({
        x: -measures.width / 2,
        y: v + plan.bodyPin,
        z: n + zShift,
      }));
      solids.push(oneSolid(cad, own, own(cad.extrude(clipFace, measures.width, 0, 0)), "latch clip"));
    }
    return own(cad.makeCompound(solids));
  });
}
