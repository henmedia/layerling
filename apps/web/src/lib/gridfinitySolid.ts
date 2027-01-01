import { BooleanGlue, BooleanOp, type OcctKernel, type ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import type { CadModifierGridfinityPart, CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { profileArea, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import {
  GRIDFINITY_BASEPLATE_HEIGHT,
  GRIDFINITY_BASEPLATE_RADIUS,
  GRIDFINITY_BIN_CORNER_BAND,
  GRIDFINITY_BIN_RADIUS,
  GRIDFINITY_CLEARANCE,
  GRIDFINITY_DIVIDER_CUTTER_OVERLAP,
  GRIDFINITY_FOOT,
  GRIDFINITY_GRID,
  GRIDFINITY_LABEL_TEXT_HEIGHT,
  GRIDFINITY_LABEL_TEXT_SINK,
  GRIDFINITY_LEDGE_INSET,
  GRIDFINITY_SOCKET,
  type GridfinityCompartmentPieces,
  type GridfinityLabelCornerShape,
  type GridfinityLabelPieces,
  type GridfinityLabelPocket,
  type GridfinityLabelProfile,
  type GridfinityLabelWedge,
  type GridfinityLipStopper,
  type GridfinityLipStoppers,
  type GridfinityMagnetHole,
  type GridfinityNotch,
  type GridfinityOpeningInside,
  type GridfinityOverhangBox,
  type GridfinityOverhangHole,
  type GridfinityOverhangPieces,
  type GridfinityOverhangSection,
  type GridfinityPlan,
  type GridfinityScoopPieces,
  type GridfinityStep,
  type GridfinityWall,
  gridfinityCompartmentCutBound,
  gridfinityCompartmentFloorBound,
  gridfinityCompartmentPieces,
  gridfinityDividerBound,
  gridfinityFloorInRimFoot,
  gridfinityRimOpen,
  gridfinityLabelCornerOutline,
  gridfinityLabelOutsidePieces,
  gridfinityLabelPieces,
  gridfinityLabelProfileEnds,
  gridfinityLabelSlotCatch,
  gridfinityLabelSlotCuts,
  gridfinityLipStoppers,
  gridfinityOpenCorners,
  gridfinityOpenGrown,
  gridfinityOpeningFloorCut,
  gridfinityOpeningFrame,
  gridfinityOpeningInside,
  gridfinityOpeningOutline,
  gridfinityOpeningSection,
  gridfinityOverhangPieces,
  overhangTrim,
  OVERHANG_SIDE_FRAME,
  gridfinityPlan,
  gridfinityScoopPieces,
  gridfinityScoopPoint,
  gridfinityScoopSection,
  gridfinityClipCuts,
  gridfinityPuzzleParts,
  gridfinitySocketSteps,
  gridfinitySwallowtailCuts,
  type GridfinityPuzzlePart,
  gridfinityWallProfile,
} from "@/lib/gridfinityGeometry";

/*
 * The exact body of a Gridfinity bin or baseplate, from the same plan as its
 * display mesh (`gridfinityTriangles`), with true arcs where the mesh has
 * polygons. Each foot and each socket is a ruled loft through its steps; the
 * bin is the feet joined to the block above them, the inside cut out by a
 * loft through the wall's inner steps (the lip, its support, the floor), and
 * the magnet holes drilled into the feet. The baseplate is a slab with the
 * sockets cut through it, or down to its floor and the magnet holes into that.
 *
 * Built with z up (the kernel's loft frame) and stood up on y at the end. The
 * label shelves are joined after that, in the shape's own frame, from the same
 * pieces as the display mesh (gridfinityLabelPieces): each a prism cut to the
 * bin's inside, the corner pieces trimmed to lie under the shelves they join.
 * The finger scoops (gridfinityScoopPieces) are taken out of the inside's
 * cutter before it is cut, each with a true arc, so the cut leaves them standing.
 * A bin with dividers (gridfinityCompartmentPieces) is cut by one cutter for all
 * its compartments, each with a rounded floor and its own scoops, and what stays
 * between them is the dividers. Its labels are the compartments' own, each cut to
 * its compartment and joined as the shelves are.
 *
 * A bin with an open side (#682) has its block square in the corners there,
 * and the inside's cutter and the compartments' run out through it far enough
 * that their roundings, and the floor's, lie beyond the block; the shelves are
 * cut to an inside that reaches out to the outline there.
 *
 * A chamfer on the lip's top (#780) is cut once the inside is out and checked,
 * by keeping what lies under its face, so everything before it is built and
 * checked as on a sharp lip. The lip stoppers (Discussion #2724) are fused just
 * before it, their tops under the chamfer's face.
 *
 * A wall thicker than 1.75 mm stops at a ledge 0.85 mm under the top, which a
 * loft cannot step across: below it the inside is a prism of the wall's inset,
 * run up into the loft over the ledge so their faces do not meet, and the
 * floor's rounding, the scoops and the compartments are cut on the prism.
 *
 * A tray (#837) is a bin with no feet under it: the block stands on y = 0 and
 * is cut the same way. Its dividers run up to its top, and the box above their
 * cutter is what joins the compartments to a notch cut into the wall.
 *
 * A tray with the stacking rim (Discussion #2399) stands on one foot of its own
 * size, rounded all round as a bin's feet are, also under an open side, and its
 * inside's loft takes the foot's inner steps on down to the floor. Its wall is at
 * most 1.4 mm, so it has no ledge. While its floor lies in the foot, the label
 * shelves are cut to the inside's loft, which narrows down the foot, and under
 * an open side, where the floor stands back on the foot, to the block too.
 *
 * The letters on the shelves (#1308) come made on the page, each glyph with the
 * font's own curves: each is pushed up from 0.05 mm inside its shelf to 0.4 mm
 * over its top and fused with the finished bin, last, so no cut takes them.
 *
 * Dividers set lower (#1560) are cut the same way, with the box above them
 * always added (see compartmentCutter).
 */

/** z up to y up: (x, y, z) -> (x, z, -y). */
const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];
/** How far a cutting loft reaches past the face it opens, so the faces do not coincide. */
const PAST = 0.01;
/** Less than this taken from the cutter (mm³) is a scoop the kernel's cut missed; the smallest scoop takes about 29. */
const SCOOP_MISSED = 1e-3;
/** Less than a bound on the compartments, the dividers or a label by more than this (mm³) is geometry the kernel lost. */
const PIECE_MISSED = 1;

function oneSolid(cad: OcctKernel, own: OwnShape, shape: ShapeHandle, what: string) {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
  if (solids.length !== 1) throw new Error(`The Gridfinity ${what} came out as ${solids.length} solids`);
  return solids[0];
}

/**
 * A rounded rectangle at height z, centred on (cx, cz) of the shape's frame,
 * as a closed wire. The shape's depth (z) is the kernel's -y, so the turn up
 * at the end puts it back. A `square` corner is one point where its two sides
 * meet, with no arc.
 */
function roundedWire(cad: OcctKernel, own: OwnShape, cx: number, cz: number, hx: number, hz: number, radius: number, z: number, square?: ReturnType<typeof gridfinityOpenCorners>) {
  // An inside set in past its corners' radius (a wall of 3.75 mm or more) has square corners.
  const r = Math.max(0, radius);
  const squared = r > 0 ? square : { backLeft: true, backRight: true, frontLeft: true, frontRight: true };
  const at = (x: number, depth: number) => ({ x: cx + x, y: -(cz + depth), z });
  const ax = hx - r;
  const az = hz - r;
  const k = r * Math.SQRT1_2;
  if (squared && Object.values(squared).some(Boolean)) {
    const corners = [
      { square: squared.backRight, start: at(ax, -hz), middle: at(ax + k, -az - k), end: at(hx, -az), point: at(hx, -hz) },
      { square: squared.frontRight, start: at(hx, az), middle: at(ax + k, az + k), end: at(ax, hz), point: at(hx, hz) },
      { square: squared.frontLeft, start: at(-ax, hz), middle: at(-ax - k, az + k), end: at(-hx, az), point: at(-hx, hz) },
      { square: squared.backLeft, start: at(-hx, -az), middle: at(-ax - k, -az - k), end: at(-ax, -hz), point: at(-hx, -hz) },
    ];
    // Each side from the corner before it, then the corner's arc unless it is square: the same edges in the same order.
    return own(cad.makeWire(corners.flatMap((corner, i) => {
      const before = corners[(i + 3) % 4];
      const side = own(cad.makeLineEdge(before.square ? before.point : before.end, corner.square ? corner.point : corner.start));
      return corner.square ? [side] : [side, own(cad.makeArcEdge(corner.start, corner.middle, corner.end))];
    })));
  }
  return own(cad.makeWire([
    own(cad.makeLineEdge(at(-ax, -hz), at(ax, -hz))),
    own(cad.makeArcEdge(at(ax, -hz), at(ax + k, -az - k), at(hx, -az))),
    own(cad.makeLineEdge(at(hx, -az), at(hx, az))),
    own(cad.makeArcEdge(at(hx, az), at(ax + k, az + k), at(ax, hz))),
    own(cad.makeLineEdge(at(ax, hz), at(-ax, hz))),
    own(cad.makeArcEdge(at(-ax, hz), at(-ax - k, az + k), at(-hx, az))),
    own(cad.makeLineEdge(at(-hx, az), at(-hx, -az))),
    own(cad.makeArcEdge(at(-hx, -az), at(-ax - k, -az - k), at(-ax, -hz))),
  ]));
}

/** A ruled loft through steps of one rounded rectangle, each set in by its inset with the corner centres kept. */
function steppedSolid(cad: OcctKernel, own: OwnShape, cx: number, cz: number, hx: number, hz: number, radius: number, steps: GridfinityStep[]) {
  return own(cad.loft(steps.map(([inset, y]) => roundedWire(cad, own, cx, cz, hx - inset, hz - inset, radius - inset, y)), true, true));
}

function prism(cad: OcctKernel, own: OwnShape, hx: number, hz: number, radius: number, from: number, to: number, cx = 0, cz = 0, square?: ReturnType<typeof gridfinityOpenCorners>) {
  return own(cad.extrude(own(cad.makeFace(roundedWire(cad, own, cx, cz, hx, hz, radius, from, square))), 0, 0, to - from));
}

/** The bin, and its whole inside's loft and its block before the cut, which a rim tray's label shelves are cut to (Discussion #2399). */
function binSolid(cad: OcctKernel, own: OwnShape, plan: GridfinityPlan, scoops: GridfinityScoopPieces | null, compartments: GridfinityCompartmentPieces | null, stoppers: GridfinityLipStoppers | null) {
  const hx = plan.size.width / 2;
  const hz = plan.size.depth / 2;
  const cellHalf = plan.pitch / 2 - GRIDFINITY_CLEARANCE;
  // The inside is built with a sharp floor edge; a rounding is filleted on it afterwards, with true arcs. The lip's top is sharp too, and a chamfer is cut on it afterwards.
  const wall = gridfinityWallProfile(plan, 0, 0);
  const wallTop = wall[1][1];
  const feet = plan.rim ? [steppedSolid(cad, own, 0, 0, hx, hz, GRIDFINITY_BIN_RADIUS, GRIDFINITY_FOOT)] : plan.cells.map((cell) => steppedSolid(cad, own, cell.x, cell.z, cellHalf, cellHalf, GRIDFINITY_BIN_RADIUS, GRIDFINITY_FOOT));
  const { open } = plan;
  // The corners touching an open side are square from the feet up, so the floor runs flat out to the edge there too; a
  // rim's foot stays rounded under them.
  const square = gridfinityOpenCorners(open);
  const opened = Object.values(square).some(Boolean);
  // Corners rounded less (#856) start 0.5 mm over the feet, on the feet's rounding; joined into one face along the sides.
  const bandTop = plan.base + GRIDFINITY_BIN_CORNER_BAND;
  const walls = plan.wallRadius !== GRIDFINITY_BIN_RADIUS
    ? own(cad.unifySameDomain(oneSolid(cad, own, own(cad.fuse(prism(cad, own, hx, hz, GRIDFINITY_BIN_RADIUS, plan.base, bandTop, 0, 0, square), prism(cad, own, hx, hz, plan.wallRadius, bandTop, wallTop, 0, 0, square))), "bin")))
    : prism(cad, own, hx, hz, GRIDFINITY_BIN_RADIUS, plan.base, wallTop, 0, 0, square);
  // Feet lie below z = plan.base and meet the block only on that flat plane, so Shift gluing skips 3D face-face intersection while preserving exact face and edge order.
  let body = feet.length > 0 ? oneSolid(cad, own, own(cad.booleanOp(BooleanOp.Fuse, [feet[0]], [...feet.slice(1), walls], { glue: BooleanGlue.Shift }).result), "bin") : walls;
  // The inside, from the floor up: the wall's inner steps in rising order, then out past the top.
  const inside: GridfinityStep[] = wall.slice(2).reverse();
  if (plan.lip) inside.push([0, wallTop], [0, wallTop + PAST]);
  else inside.push([inside[inside.length - 1][0], wallTop + PAST]);
  // Through an open side it runs on until its corners, and the floor's rounding, lie 2 mm beyond the outline.
  const grown = gridfinityOpenGrown(hx, hz, open, plan.reach);
  // A ledge: two steps at one height, the wall's inset and the support's foot.
  const ledged = inside.length > 2 && inside[1][1] === inside[2][1];
  const upper = ledged ? steppedSolid(cad, own, grown.x, grown.z, grown.hx, grown.hz, GRIDFINITY_BIN_RADIUS, inside.slice(2)) : null;
  // Up into the loft by half the ledge's width (at most 0.4 mm), where the loft, leaning out with the support, is wider.
  const into = Math.min((plan.wallThickness - GRIDFINITY_LEDGE_INSET) / 2, 0.4);
  let cutter = upper
    ? prism(cad, own, grown.hx - plan.wallThickness, grown.hz - plan.wallThickness, plan.innerRadius, inside[0][1], inside[1][1] + into, grown.x, grown.z)
    : steppedSolid(cad, own, grown.x, grown.z, grown.hx, grown.hz, GRIDFINITY_BIN_RADIUS, inside);
  const below = cutter;
  if (compartments) cutter = compartmentCutter(cad, own, below, compartments, hx, hz, wallTop, !upper || compartments.top < plan.dividerTop);
  else if (plan.floorRounding > 0) {
    const floor = inside[0][1];
    const floorEdges = cad.getSubShapes(cutter, "edge").map(own).filter((edge) => {
      const box = cad.getBoundingBox(edge);
      return Math.abs(box.zmin - floor) < 1e-6 && Math.abs(box.zmax - floor) < 1e-6;
    });
    cutter = own(cad.fillet(cutter, floorEdges, plan.floorRounding));
  }
  if (scoops) cutter = scoopedCutter(cad, own, cutter, scoops).cutter;
  if (upper) cutter = oneSolid(cad, own, own(cad.fuse(cutter, upper)), "bin's inside");
  // A side opened partly has its notch cut with the inside, in the one cut (#455).
  const opening = gridfinityOpeningInside(plan, compartments);
  const notches = plan.notches.map((notch) => notchSolid(cad, own, plan, notch, opening));
  // Where the kernel cannot fuse them, as when a finger scoop ends on the floor under a notch's rounded corner, the
  // notches are cut after the inside instead.
  let apart: ShapeHandle[] = [];
  if (notches.length > 0) {
    const fused = own(cad.fuseAll([cutter, ...notches]));
    const solids = cad.isSolid(fused) ? [fused] : cad.getSubShapes(fused, "solid").map(own);
    if (solids.length === 1) cutter = solids[0];
    else apart = notches;
  }
  // The whole inside without the compartments, the floor's rounding or the scoops, for the dividers' check and a rim tray's shelves.
  const needLoft = compartments !== null || gridfinityFloorInRimFoot(plan);
  const loft = needLoft ? (upper ? oneSolid(cad, own, own(cad.fuse(below, upper)), "bin's inside") : below) : null;
  const block = body;
  // A bin whose floor is raised to the top (with the lip, the lip's top; #1126) is one solid block, with no inside to cut.
  if (plan.floor < wallTop) body = oneSolid(cad, own, own(apart.length > 0 ? cad.cutAll(own(cad.cut(body, cutter)), apart) : cad.cut(body, cutter)), "bin");
  // Checked before the magnet holes, which take volume the bound does not count; the loft's PAST over the top cuts nothing.
  let bodyVolume: number | null = null;
  if (compartments) {
    const [inset] = inside[inside.length - 1];
    const over = (4 * (hx - inset) * (hz - inset) - (4 - Math.PI) * Math.max(0, GRIDFINITY_BIN_RADIUS - inset) ** 2) * PAST;
    const bound = gridfinityDividerBound(plan, compartments) + gridfinityCompartmentFloorBound(plan, compartments) - gridfinityOpeningFloorCut(plan, compartments);
    // Through an open side the inside runs on past the block, and a notch takes the wall, so what they would leave is measured by cutting it.
    const plain = notches.length > 0 ? cad.getVolume(own(cad.cut(block, own(cad.fuseAll([loft!, ...notches]))))) : opened ? cad.getVolume(own(cad.cut(block, loft!))) : cad.getVolume(block) - cad.getVolume(loft!) + over;
    bodyVolume = cad.getVolume(body);
    if (bodyVolume < plain + bound - PIECE_MISSED) throw new Error("The Gridfinity bin's dividers could not be cut");
  }
  if (stoppers) {
    const before = bodyVolume ?? cad.getVolume(body);
    body = oneSolid(cad, own, own(cad.fuseAll([body, ...lipStopperSolids(cad, own, stoppers)])), "bin with its lip stoppers");
    bodyVolume = cad.getVolume(body);
    // A fuse that lost the stoppers would leave the lip without them in the STEP export, without a word.
    if (bodyVolume - before < PIECE_MISSED) throw new Error("The Gridfinity bin's lip stoppers could not be joined");
  }
  if (plan.lipChamfer > 0) {
    body = oneSolid(cad, own, own(cad.common(body, lipChamferKeeper(cad, own, plan, hx, hz, wallTop))), "bin");
    bodyVolume = null;
  }
  if (plan.magnetHoles.length > 0) {
    const holeCylinder = magnetHoleSolid(cad, own, plan.magnet, plan.magnet.depth + PAST);
    const holes = plan.magnetHoles.map((hole) => own(cad.translate(holeCylinder, hole.x, -hole.z, -PAST)));
    body = oneSolid(cad, own, own(cad.cutAll(body, holes)), "bin");
    bodyVolume = null;
  }
  return { body, bodyVolume, inside: loft, block };
}

/**
 * The lip stoppers (gridfinityLipStoppers) in the kernel's frame: each outline, with true arcs at its rounded corners,
 * pushed up from the lip's base, less the feet of the two cells beside it as a bin stacked on it has them, grown. The
 * stoppers along a wall are one shape moved along it, so each wall's first is built and moved to the other lines.
 */
function lipStopperSolids(cad: OcctKernel, own: OwnShape, stoppers: GridfinityLipStoppers) {
  const at = ({ x, z }: { x: number; z: number }) => ({ x, y: -z, z: stoppers.bottom });
  const build = ({ segments, cells }: GridfinityLipStopper) => {
    // Counter-clockwise in the kernel's plane: a face that runs the other way makes a solid turned inside out.
    const area = segments.reduce((sum, { from, to }) => sum + from.x * -to.z - to.x * -from.z, 0);
    const turned = area < 0 ? [...segments].reverse().map(({ from, to, middle }) => ({ from: to, to: from, middle })) : segments;
    const edges = turned.map(({ from, to, middle }) => own(middle ? cad.makeArcEdge(at(from), at(middle), at(to)) : cad.makeLineEdge(at(from), at(to))));
    const block = own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, 0, stoppers.top - stoppers.bottom));
    return own(cad.cutAll(block, cells.map((cell) => steppedSolid(cad, own, cell.x, cell.z, stoppers.cellHalf, stoppers.cellHalf, GRIDFINITY_BIN_RADIUS, stoppers.feet))));
  };
  const first = new Map<GridfinityWall, { origin: { x: number; z: number }; solid: ShapeHandle }>();
  return stoppers.stoppers.map((stopper) => {
    const origin = stopper.segments[0].from;
    const built = first.get(stopper.wall);
    if (built) return own(cad.translate(built.solid, origin.x - built.origin.x, built.origin.z - origin.z, 0));
    const solid = build(stopper);
    first.set(stopper.wall, { origin, solid });
    return solid;
  });
}

/** A notch's section (#455) run along it, in the kernel's frame: x as the shape's, y as its -z, z up. */
function notchSolid(cad: OcctKernel, own: OwnShape, plan: GridfinityPlan, notch: GridfinityNotch, inside: GridfinityOpeningInside) {
  const outline = gridfinityOpeningOutline(plan, notch, inside);
  const cut = outline ? outline.notch : notch;
  const { origin, inward, along, length } = gridfinityOpeningFrame(plan, cut);
  const points = gridfinityOpeningSection(plan, cut, inside.rounding).map(([u, y]) => ({ x: origin.x + u * inward.x, y: -(origin.z + u * inward.z), z: y }));
  const section = own(cad.extrude(polygonFace(cad, own, points), along.x * length, -along.z * length, 0));
  if (!outline) return section;
  // Its rounded or chamfered corners: the outline seen from outside the wall, with true arcs, run across the wall.
  const [u0, u1] = outline.across;
  const at = ([t, y]: [number, number]) => ({ x: origin.x + u1 * inward.x + t * along.x, y: -(origin.z + u1 * inward.z + t * along.z), z: y });
  const edges = outline.segments.map(({ from, to, middle }) => own(middle ? cad.makeArcEdge(at(from), at(middle), at(to)) : cad.makeLineEdge(at(from), at(to))));
  return oneSolid(cad, own, own(cad.common(section, own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), -inward.x * (u1 - u0), inward.z * (u1 - u0), 0)))), "notch");
}

/**
 * What stays of a bin under the chamfer on its lip's top: a ruled loft whose side is the chamfer's face, run on
 * past the outer wall and the slope at both ends, and through an open side as the inside is.
 */
function lipChamferKeeper(cad: OcctKernel, own: OwnShape, plan: GridfinityPlan, hx: number, hz: number, wallTop: number) {
  const size = plan.lipChamfer;
  // The face rises 1 in 1 + sqrt 2 inwards (22.5 degrees), meeting the slope size / sqrt 2 in and down.
  const run = 1 + Math.SQRT2;
  const out = 1;
  const steps: GridfinityStep[] = [[-out, -PAST], [-out, wallTop - size - out / run], [size * run, wallTop], [size * run, wallTop + PAST]];
  const grown = gridfinityOpenGrown(hx, hz, plan.open, plan.reach);
  const keeper = steppedSolid(cad, own, grown.x, grown.z, grown.hx, grown.hz, GRIDFINITY_BIN_RADIUS, steps);
  // Corners rounded less (#856) reach past the loft: everything under the chamfer's foot on the outer wall stays.
  if (plan.wallRadius === GRIDFINITY_BIN_RADIUS) return keeper;
  return oneSolid(cad, own, own(cad.fuse(keeper, own(cad.makeBoxFromCorners({ x: -hx - 1, y: -hz - 1, z: -PAST }, { x: hx + 1, y: hz + 1, z: wallTop - size })))), "chamfer keeper");
}

/**
 * The cutter for a bin with dividers (#554): the inside above the dividers' top and a rounded prism for each
 * compartment, its floor edges filleted and its scoops taken out, fused into one and kept to the inside, so the bin
 * is cut once. Cutting the compartments one by one took 7 to 15 times as long. Under a ledge the loft over it is the
 * inside above the dividers' top, so no box is added (`withAbove` false), unless the dividers are set lower (#1560):
 * the box then takes the inside between their top and the ledge.
 */
function compartmentCutter(cad: OcctKernel, own: OwnShape, loft: ShapeHandle, pieces: GridfinityCompartmentPieces, hx: number, hz: number, wallTop: number, withAbove = true) {
  const above = withAbove ? own(cad.makeBoxFromCorners({ x: -hx - 1, y: -hz - 1, z: pieces.top }, { x: hx + 1, y: hz + 1, z: wallTop + 1 })) : null;
  const cutterVolumes: number[] = [];
  const cutters = pieces.cells.map((cell) => {
    // A compartment on an open side runs out through it as the inside does.
    const grown = gridfinityOpenGrown(cell.inside.hx, cell.inside.hz, cell.open, pieces.reach);
    let cutter = prism(cad, own, grown.hx, grown.hz, cell.inside.radius, pieces.floor, pieces.top + GRIDFINITY_DIVIDER_CUTTER_OVERLAP, grown.x, grown.z);
    // Square corners (a wall of 3.75 mm or more) have no rounding to the floor either.
    if (pieces.floorRounding > 0) {
      const floorEdges = cad.getSubShapes(cutter, "edge").map(own).filter((edge) => {
        const box = cad.getBoundingBox(edge);
        return Math.abs(box.zmin - pieces.floor) < 1e-6 && Math.abs(box.zmax - pieces.floor) < 1e-6;
      });
      cutter = own(cad.fillet(cutter, floorEdges, pieces.floorRounding));
    }
    let volume: number | null = null;
    if (cell.scoops) {
      const scooped = scoopedCutter(cad, own, cutter, cell.scoops);
      cutter = scooped.cutter;
      volume = scooped.volume;
    }
    const placed = own(cad.translate(cutter, cell.centre.x, -cell.centre.z, 0));
    cutterVolumes.push(volume ?? cad.getVolume(placed));
    return placed;
  });
  const fused = own(cad.fuseAll([...(above ? [above] : []), ...cutters]));
  // A fuse the kernel gets wrong can leave a compartment out, which would be left solid without a word.
  if (cad.getVolume(fused) < gridfinityCompartmentCutBound(pieces, { box: above ? cad.getVolume(above) : 0, cutters: cutterVolumes }) - PIECE_MISSED) {
    throw new Error("The Gridfinity bin's compartments could not be cut");
  }
  return own(cad.common(fused, loft));
}

function baseplateSolid(cad: OcctKernel, own: OwnShape, plan: GridfinityPlan) {
  const half = GRIDFINITY_GRID / 2;
  // A plate fitted into an outline (#1061) is that outline's slab; the shape's depth (z) is the kernel's -y, as in roundedWire.
  const slab = plan.outline
    ? own(cad.extrude(polygonFace(cad, own, plan.outline.map((p) => ({ x: p.x, y: -p.z, z: 0 }))), 0, 0, GRIDFINITY_BASEPLATE_HEIGHT))
    : prism(cad, own, plan.size.width / 2, plan.size.depth / 2, plan.cornerRadius, 0, plan.size.height, 0, 0, plan.stripJoined ? gridfinityOpenCorners(plan.stripJoined) : undefined);
  // A plate with a floor (Swallowtail's, #1061, or for magnets, Discussion #2236) stands on it: its sockets end on it, its
  // pockets are cut up into it from below, and its magnets' holes down into it from the sockets.
  const prismOf = ({ outline, y0, y1 }: ReturnType<typeof gridfinitySwallowtailCuts>[number]) => own(cad.extrude(polygonFace(cad, own, outline.map((p) => ({ x: p.x, y: -p.z, z: y0 }))), 0, 0, y1 - y0));
  const pockets = gridfinitySwallowtailCuts(plan, PAST).map(prismOf);
  // A clip notch's two cutters as one, so the notch's sides are single faces without a seam where the two overlap.
  const clipCuts = gridfinityClipCuts(plan, PAST);
  const notches = plan.clips.map((_, k) => own(cad.unifySameDomain(own(cad.fuse(prismOf(clipCuts[2 * k]), prismOf(clipCuts[2 * k + 1]))))));
  // The GridFlock puzzle (gridfinityPuzzleParts), as the display mesh has it: the corners beside its sides made square, the
  // room for the tabs' necks and the sockets cut with the rest, the tabs and the sockets' fingers joined last.
  const puzzle = gridfinityPuzzleParts(plan);
  const height = plan.size.height;
  const puzzleSolid = ({ outline, round, along }: GridfinityPuzzlePart, from: number, to: number) => {
    // A mirrored half runs clockwise, and a face that does makes a solid turned inside out, which a cut takes as all but itself.
    const area = outline.reduce((sum, [x, y], k) => sum + x * outline[(k + 1) % outline.length][1] - outline[(k + 1) % outline.length][0] * y, 0);
    const turned = area < 0 ? [...outline].reverse() : outline;
    let made = own(cad.extrude(polygonFace(cad, own, turned.map(([x, y]) => ({ x, y, z: from }))), 0, 0, to - from));
    if (round) made = own(cad.cut(made, own(cad.translate(own(cad.makeCylinder(round.r, to - from + 2)), round.x, round.y, from - 1))));
    if (along) {
      const far = 1e3;
      const [low, high] = along.axis === 0 ? [{ x: along.from, y: -far }, { x: along.to, y: far }] : [{ x: -far, y: along.from }, { x: far, y: along.to }];
      made = own(cad.common(made, own(cad.makeBoxFromCorners({ ...low, z: from - 1 }, { ...high, z: to + 1 }))));
    }
    return made;
  };
  // Within the plate a tab, and a socket's fingers, are the plate's own: what is cut is the room less them, and they are
  // joined only where they reach out past its sides. The kernel loses a join where a socket's round touches the plate's end.
  const body = puzzle.fills.length > 0 ? own(cad.fuseAll([slab, ...puzzle.fills.map((part) => puzzleSolid(part, 0, height))])) : slab;
  const adds = puzzle.adds.map((part) => puzzleSolid(part, -PAST, height + PAST));
  const room = puzzle.cuts.map((part) => own(cad.cutAll(puzzleSolid(part, -PAST, height + PAST), adds)));
  // Non-outline grid sockets and magnet holes meet the slab and each other only along coincident planar faces
  // (z = 0, plateFloor, height), with no transverse crossings (outline plates allow 0.01 mm cell overhang, clip notches
  // cut socket slopes, and puzzle parts cross walls/sockets). Swallowtail pockets sit strictly below sockets and clear
  // of magnet holes, so cutting them after the Shift-glued grid cut keeps identical face and edge numbering.
  const canGlueGrid = !plan.outline && notches.length === 0 && room.length === 0 && puzzle.fills.length === 0 && adds.length === 0 && (plan.cells.length > 0 || plan.halfCells.length > 0 || plan.magnetHoles.length > 0);
  const steps = canGlueGrid ? GRIDFINITY_SOCKET.map(([inset, y]): GridfinityStep => [inset, y + plan.plateFloor]) : gridfinitySocketSteps(plan.plateFloor, PAST);
  const sockets = plan.cells.map((cell) => steppedSolid(cad, own, cell.x, cell.z, half, half, GRIDFINITY_BASEPLATE_RADIUS, steps));
  // Half cells in the padding (Discussion #2078): the same socket in a cell of 21 mm.
  const halfSockets = plan.halfCells.map((cell) => steppedSolid(cad, own, cell.x, cell.z, half / 2, half / 2, GRIDFINITY_BASEPLATE_RADIUS, steps));
  const holeCylinder = plan.magnetHoles.length > 0 ? magnetHoleSolid(cad, own, plan.magnet, canGlueGrid ? plan.magnet.depth : plan.magnet.depth + PAST) : null;
  const holes = plan.magnetHoles.map((hole) => own(cad.translate(holeCylinder!, hole.x, -hole.z, plan.plateFloor - plan.magnet.depth)));
  let cut: ShapeHandle;
  if (canGlueGrid) {
    cut = own(cad.booleanOp(BooleanOp.Cut, [body], [...sockets, ...halfSockets, ...holes], { glue: BooleanGlue.Shift }).result);
    if (pockets.length > 0) cut = own(cad.cutAll(cut, pockets));
  } else {
    cut = own(cad.cutAll(body, [...sockets, ...halfSockets, ...pockets, ...notches, ...room, ...holes]));
  }
  const within = own(cad.makeBoxFromCorners({ x: -plan.size.width / 2, y: -plan.size.depth / 2, z: -1 }, { x: plan.size.width / 2, y: plan.size.depth / 2, z: height + 1 }));
  const out = adds.map((add) => own(cad.cut(own(cad.common(add, own(cad.makeBoxFromCorners({ x: -1e3, y: -1e3, z: 0 }, { x: 1e3, y: 1e3, z: height })))), within))).filter((made) => Math.abs(cad.getVolume(made)) > 1e-9);
  const joined = out.length > 0 ? own(cad.unifySameDomain(own(cad.fuseAll([cut, ...out])))) : cut;
  return oneSolid(cad, own, joined, "baseplate");
}

/** A magnet's hole standing on z = 0, `height` tall: a cylinder, or six-sided (Discussion #2987) with a corner towards +x as in the mesh. */
export function magnetHoleSolid(cad: OcctKernel, own: OwnShape, magnet: GridfinityMagnetHole, height: number) {
  if (magnet.shape !== "hex") return own(cad.makeCylinder(magnet.width / 2, height));
  const corners = Array.from({ length: 6 }, (_, k) => ({ x: (magnet.widest / 2) * Math.cos((Math.PI * k) / 3), y: (magnet.widest / 2) * Math.sin((Math.PI * k) / 3), z: 0 }));
  return own(cad.extrude(polygonFace(cad, own, corners), 0, 0, height));
}

/** A closed polygon of points (x, y, z) as a face. */
function polygonFace(cad: OcctKernel, own: OwnShape, points: Array<{ x: number; y: number; z: number }>) {
  return own(cad.makeFace(own(cad.makeWire(points.map((p, i) => own(cad.makeLineEdge(p, points[(i + 1) % points.length])))))));
}

/** The label shelves and their corner pieces, in the shape's own frame (y up), each cut to the bin's inside. */
function labelSolids(cad: OcctKernel, own: OwnShape, pieces: GridfinityLabelPieces) {
  const { hx, hz, radius, open = {}, wallThickness = 0 } = pieces.inside;
  const y0 = pieces.floor;
  const y1 = pieces.top;
  // The inside: the inner wall's rounded rectangle from the floor up to the shelves' top, out to the outline and square
  // in the corners at an open side, so a shelf beside it ends flush with the wall's end.
  const grown = gridfinityOpenGrown(hx, hz, open, wallThickness);
  const inside = own(cad.transform(prism(cad, own, grown.hx, grown.hz, radius, y0, y1, grown.x, grown.z, gridfinityOpenCorners(open)), Z_TO_Y_UP));
  const pushed = ({ start, end }: ReturnType<typeof gridfinityLabelProfileEnds>) => own(cad.extrude(polygonFace(cad, own, start.map(([x, y, z]) => ({ x, y, z }))), end[0][0] - start[0][0], 0, end[0][2] - start[0][2]));
  const profile = (p: GridfinityLabelProfile) => pushed(gridfinityLabelProfileEnds(pieces, p));
  const cornerShape = (c: GridfinityLabelCornerShape) => {
    const { outline, circle } = gridfinityLabelCornerOutline(c);
    const block = own(cad.extrude(polygonFace(cad, own, outline.map((p) => ({ x: p.x, y: y0 - PAST, z: p.z }))), 0, y1 - y0 + 2 * PAST, 0));
    if (!circle) return block;
    const post = own(cad.translate(own(cad.transform(own(cad.makeCylinder(circle.radius, y1 - y0 + 4 * PAST)), Z_TO_Y_UP)), circle.centre.x, y0 - 2 * PAST, circle.centre.z));
    return own(cad.cut(block, post));
  };
  const shelves = pieces.shelves.map((shelf) => {
    const notched = shelf.notches.reduce((solid, notch) => own(cad.cut(solid, cornerShape(notch))), profile(shelf.profile));
    // A swappable label's slot (Discussion #2509), cut from its shelf alone in the shape's frame (y up) as the shelf is
    // built: its two pieces as one cutter, so the slot's faces are single faces without a seam under the lips' edges.
    const cuts = gridfinityLabelSlotCuts(pieces, shelf).map(pushed);
    const slotted = cuts.length > 0 ? own(cad.cut(notched, own(cad.unifySameDomain(own(cad.fuseAll(cuts)))))) : notched;
    const caught = gridfinityLabelSlotCatch(pieces, shelf);
    return own(cad.common(caught ? own(cad.fuse(slotted, pushed(caught))) : slotted, inside));
  });
  const corners = pieces.corners.map((c) => own(cad.common(own(cad.common(cornerShape(c), c.under.length === 1 ? profile(c.under[0]) : own(cad.fuseAll(c.under.map(profile))))), inside)));
  return [...shelves, ...corners];
}

/**
 * The cutter for the inside less the finger scoops, so the cut leaves them standing: each scoop is its section, with a
 * true arc, pushed along its wall. Built in the kernel's frame (z up) from the shape's points (y up).
 */
function scoopedCutter(cad: OcctKernel, own: OwnShape, cutter: ShapeHandle, pieces: GridfinityScoopPieces): { cutter: ShapeHandle; volume: number } {
  const { outline, arc } = gridfinityScoopSection(pieces);
  let before = cad.getVolume(cutter);
  for (const scoop of pieces.scoops) {
    const point = ([v, y]: [number, number]) => {
      const [x, py, z] = gridfinityScoopPoint(pieces, scoop, scoop.from, [v, y]);
      return { x, y: -z, z: py };
    };
    const corners = [outline[0], outline[1], arc[0], arc[2], outline[outline.length - 1]].map(point);
    const edges = [
      own(cad.makeLineEdge(corners[0], corners[1])),
      own(cad.makeLineEdge(corners[1], corners[2])),
      own(cad.makeArcEdge(corners[2], point(arc[1]), corners[3])),
      own(cad.makeLineEdge(corners[3], corners[4])),
      own(cad.makeLineEdge(corners[4], corners[0])),
    ];
    const end = gridfinityScoopPoint(pieces, scoop, scoop.to, [0, 0]);
    const start = gridfinityScoopPoint(pieces, scoop, scoop.from, [0, 0]);
    const scoopSolid = own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), end[0] - start[0], start[2] - end[2], 0));
    const next = own(cad.cut(cutter, scoopSolid));
    const after = cad.getVolume(next);
    // A cut the kernel gets wrong can leave the cutter as it was; the STEP export would then lose the scoop without a word.
    if (before - after < SCOOP_MISSED) throw new Error("The Gridfinity bin's finger scoop could not be cut");
    cutter = next;
    before = after;
  }
  return { cutter, volume: before };
}

/** The bin with dividers joined to its compartments' labels, each cut to its compartment and moved into place. */
function labelledCompartments(cad: OcctKernel, own: OwnShape, standing: ShapeHandle, standingVolume: number, pieces: GridfinityCompartmentPieces, within: ShapeHandle | null): { solid: ShapeHandle; volume: number } {
  const solids = pieces.cells.flatMap((cell) => (cell.labels ? labelSolids(cad, own, cell.labels).map((solid, i) => {
    const placed = own(cad.translate(solid, cell.centre.x, 0, cell.centre.z));
    return { solid: within ? own(cad.common(placed, within)) : placed, shelf: i < cell.labels!.shelves.length };
  }) : []));
  if (solids.length === 0) return { solid: standing, volume: standingVolume };
  // A shelf the kernel's cut to its compartment lost, or a fuse that dropped them all, would leave a label out without a word.
  if (solids.some(({ solid, shelf }) => shelf && !(cad.getVolume(solid) > PIECE_MISSED))) throw new Error("The Gridfinity bin's labels could not be joined");
  const labelled = oneSolid(cad, own, own(cad.fuseAll([standing, ...solids.map(({ solid }) => solid)])), "bin with labels");
  const labelledVolume = cad.getVolume(labelled);
  if (labelledVolume - standingVolume < PIECE_MISSED) throw new Error("The Gridfinity bin's labels could not be joined");
  if (!cad.isValid(labelled)) throw new Error("The Gridfinity body is not a valid solid");
  return { solid: labelled, volume: labelledVolume };
}

/** The bin with the letters on its shelves (#1308) fused on; a fuse that loses some of them throws. */
function letteredSolid(cad: OcctKernel, own: OwnShape, body: ShapeHandle, bodyVolume: number | null, part: CadModifierGridfinityPart): { solid: ShapeHandle; volume: number | null } {
  const letters = part.gridfinityLetters ?? [];
  if (letters.length === 0) return { solid: body, volume: bodyVolume };
  const height = GRIDFINITY_LABEL_TEXT_HEIGHT + GRIDFINITY_LABEL_TEXT_SINK;
  let area = 0;
  const glyphs = letters.flatMap(({ top, glyphs: outlines }) => outlines.map((loops) => {
    const profile: CadModifierProfilePart = { kind: "extrusion", loops, height };
    area += profileArea(profile);
    return own(cad.translate(own(profileExtrusionSolid(cad, profile)), 0, top - GRIDFINITY_LABEL_TEXT_SINK, 0));
  }));
  const joined = oneSolid(cad, own, own(cad.fuseAll([body, ...glyphs])), "bin with letters");
  const joinedVolume = cad.getVolume(joined);
  // A fuse that lost a tenth of the letters or more, which the STEP export would leave out without a word: letters running
  // into one another share far less of their area than that.
  if (joinedVolume - (bodyVolume ?? cad.getVolume(body)) < 0.9 * area * GRIDFINITY_LABEL_TEXT_HEIGHT) throw new Error("The Gridfinity bin's letters could not be joined");
  if (!cad.isValid(joined)) throw new Error("The Gridfinity body is not a valid solid");
  return { solid: joined, volume: joinedVolume };
}


/** A section across a side (u out from the middle along its normal, y up) pushed `along` it, in the shape's frame. */
function sideSection(cad: OcctKernel, own: OwnShape, side: GridfinityWall, polygon: Array<[number, number]>, [a0, a1]: [number, number]) {
  const { normal, along } = OVERHANG_SIDE_FRAME[side];
  const points = polygon.map(([u, y]) => ({ x: normal[0] * u + along[0] * a0, y, z: normal[1] * u + along[1] * a0 }));
  return own(cad.extrude(polygonFace(cad, own, points), along[0] * (a1 - a0), 0, along[1] * (a1 - a0)));
}

/**
 * A bin or a tray with the pockets and wedges for its labels on the outside (Discussion #2509), as the display mesh has it
 * (gridfinityInnerLabelledTriangles): the pads joined to the walls behind them and the wedges outside them, then each
 * pocket and the lip over it cut, and each wedge's channel, then the wedges' pulls and the label catch's ridges joined. A
 * join or cut the kernel misses throws, as the STEP export would lose the pockets or wedges without a word.
 */
function withOutsideLabels(cad: OcctKernel, own: OwnShape, { pockets, labelWedges }: { pockets: GridfinityLabelPocket[]; labelWedges: GridfinityLabelWedge[] }, body: ShapeHandle, bodyVolume: number | null) {
  const standing = (outline: Array<{ x: number; z: number }>, from: number, to: number) => own(cad.extrude(polygonFace(cad, own, outline.map(({ x, z }) => ({ x, y: from, z }))), 0, to - from, 0));
  const pieces = [...pockets.flatMap(({ wall, pad }) => (pad ? [sideSection(cad, own, wall, pad.section, pad.along)] : [])), ...labelWedges.map(({ wall, section, along }) => sideSection(cad, own, wall, section, along))];
  const padded = pieces.length > 0 ? oneSolid(cad, own, own(cad.fuseAll([body, ...pieces])), "bin with its label pads and wedges") : body;
  let volume = pieces.length > 0 ? cad.getVolume(padded) : (bodyVolume ?? cad.getVolume(padded));
  if (pieces.length > 0 && volume - (bodyVolume ?? cad.getVolume(body)) < PIECE_MISSED) throw new Error("The Gridfinity bin's label pads or wedges could not be joined");
  // The wedges' channels, each the slot's section pushed down its slope.
  const channel = ({ channel: { outline, origin, across, out, down, length } }: GridfinityLabelWedge) => {
    const at = (a: number, t: number) => ({ x: origin[0] + across[0] * a + out[0] * t, y: origin[1] + across[1] * a + out[1] * t, z: origin[2] + across[2] * a + out[2] * t });
    return own(cad.extrude(polygonFace(cad, own, outline.map(([a, t]) => at(a, t))), down[0] * length, down[1] * length, down[2] * length));
  };
  // One pocket or channel at a time, so that one the kernel misses is not hidden by the others.
  const cutters = [...pockets.map(({ outline, bottom, above, notch }) => [standing(outline, bottom, above), ...(notch ? [standing(notch.outline, notch.from, above)] : [])]), ...labelWedges.map((wedge) => [channel(wedge)])];
  const result = cutters.reduce((solid, tools) => {
    const cut = oneSolid(cad, own, own(cad.cutAll(solid, tools)), "bin with its label pockets and channels");
    const after = cad.getVolume(cut);
    if (volume - after < PIECE_MISSED) throw new Error("The Gridfinity bin's label pockets or channels could not be cut");
    volume = after;
    return cut;
  }, padded);
  // The wedges' pulls after their channels, which they roof at the stop at steep angles.
  const pulls = labelWedges.flatMap(({ wall, pull, along }) => (pull ? [sideSection(cad, own, wall, pull, along)] : []));
  const pulled = pulls.length > 0 ? oneSolid(cad, own, own(cad.fuseAll([result, ...pulls])), "bin with its pulls") : result;
  if (pulls.length > 0) {
    const after = cad.getVolume(pulled);
    // A short wall's lowest pull is under PIECE_MISSED, so only no gain at all is a pull the kernel lost.
    if (after - volume < SCOOP_MISSED) throw new Error("The Gridfinity bin's pulls could not be joined");
    volume = after;
  }
  // The label catch's ridges (Discussion #2509) after the pulls, so that a pull the kernel lost is not hidden by them,
  // and one at a time, as the pockets.
  const ridges = [...pockets, ...labelWedges].flatMap(({ wall, ridge }) => (ridge ? [sideSection(cad, own, wall, ridge.section, ridge.along)] : []));
  const caught = ridges.reduce((solid, ridge) => {
    const joined = oneSolid(cad, own, own(cad.fuse(solid, ridge)), "bin with its label catches");
    const after = cad.getVolume(joined);
    if (after - volume < SCOOP_MISSED) throw new Error("The Gridfinity bin's label catches could not be joined");
    volume = after;
    return joined;
  }, pulled);
  const unified = own(cad.unifySameDomain(caught));
  if (!cad.isValid(unified)) throw new Error("The Gridfinity body is not a valid solid");
  return unified;
}

/**
 * A bin's overhang on its body, in the shape's own frame (y up), as the display mesh has it
 * (gridfinityOverhangTriangles): in ring mode the body moved to its place in the box and the solid ring joined round
 * it, then the wedges under a chamfer cut away and the skins over them joined, kept within the box.
 */
function withOverhang(cad: OcctKernel, own: OwnShape, plan: GridfinityPlan, pieces: GridfinityOverhangPieces, body: ShapeHandle) {
  const standingPrism = (hx: number, hz: number, radius: number, from: number, to: number, cx = 0, cz = 0) => own(cad.transform(prism(cad, own, hx, hz, Math.min(radius, hx, hz), from, to, cx, cz), Z_TO_Y_UP));
  const block = (b: GridfinityOverhangBox) => own(cad.translate(own(cad.makeBox(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0)), b.x0, b.y0, b.z0));
  const section = (piece: GridfinityOverhangSection, polygon: Array<[number, number]>) => sideSection(cad, own, piece.side, polygon, piece.along);
  let result = body;
  const { envelope, skinClip, ring } = pieces;
  if (ring && plan.overhang) {
    result = own(cad.translate(result, plan.overhang.offset.x, 0, plan.overhang.offset.z));
    const zones = ring.zones.map(block);
    const zone = zones.length === 1 ? zones[0] : own(cad.fuseAll(zones));
    const layer = (inner: GridfinityOverhangHole, from: number, to: number) => {
      const outer = standingPrism(envelope.hx, envelope.hz, envelope.radius, from, to);
      const hole = standingPrism(inner.hx, inner.hz, inner.radius, from - 1, to + 1, inner.cx, inner.cz);
      return own(cad.cut(own(cad.common(outer, zone)), hole));
    };
    let solid = layer(ring.inner, ring.from, ring.to);
    if (ring.cap) solid = own(cad.fuse(solid, layer(ring.cap.inner, ring.cap.from, ring.cap.to)));
    if (ring.open.length > 0) solid = own(cad.cutAll(solid, ring.open.map(block)));
    result = own(cad.fuse(result, solid));
    if (ring.trim !== null) result = own(cad.cut(result, block(overhangTrim(envelope, ring.trim))));
    if (ring.keeper) {
      const { radius, steps, foot, labelWedges } = ring.keeper;
      let keeper = own(cad.transform(steppedSolid(cad, own, 0, 0, envelope.hx, envelope.hz, radius, steps), Z_TO_Y_UP));
      if (foot !== null) keeper = oneSolid(cad, own, own(cad.fuse(keeper, block({ x0: -envelope.hx - 1, x1: envelope.hx + 1, z0: -envelope.hz - 1, z1: envelope.hz + 1, y0: steps[0][1], y1: foot }))), "overhang chamfer keeper");
      if (labelWedges.length > 0) keeper = oneSolid(cad, own, own(cad.fuseAll([keeper, ...labelWedges.map(block)])), "overhang chamfer keeper");
      result = own(cad.common(result, keeper));
    }
    result = oneSolid(cad, own, result, "bin with its overhang");
  }
  if (pieces.wedges.length > 0) {
    const wedges = pieces.wedges.map((wedge) => section(wedge, wedge.section));
    // The skins joined first and every wedge cut once after, so one cut makes the slope, under a corner the higher. A
    // solid overhang has nothing to keep closed but a side switched open, and elsewhere a skin would stand up through
    // its trimmed top and chamfered edge.
    const { skinZones } = pieces;
    if (skinZones === null || skinZones.length > 0) {
      // Kept within the outer wall (skinClip), which is solid over the slope there; a side switched open has no outer
      // wall, and its floor over the slope runs out to the outline.
      const clip = skinZones === null ? standingPrism(skinClip.hx, skinClip.hz, skinClip.radius, skinClip.from, skinClip.to) : standingPrism(envelope.hx, envelope.hz, envelope.radius, skinClip.from, skinClip.to);
      const lifted = pieces.wedges.map((wedge) => section(wedge, wedge.skin));
      let kept = own(cad.common(lifted.length === 1 ? lifted[0] : own(cad.fuseAll(lifted)), clip));
      if (skinZones !== null) kept = own(cad.common(kept, skinZones.length === 1 ? block(skinZones[0]) : own(cad.fuseAll(skinZones.map(block)))));
      result = own(cad.fuseAll([result, kept]));
    }
    result = oneSolid(cad, own, own(cad.cutAll(result, wedges)), "bin with its overhang chamfered");
  }
  return own(cad.unifySameDomain(result));
}

/** The Gridfinity part's exact solid in the shape's own frame, y up. Throws when the kernel cannot build it. */
export function gridfinityPartSolid(cad: OcctKernel, part: CadModifierGridfinityPart): ShapeHandle {
  return withSolidHandles(cad, (own) => buildGridfinityPartSolid(cad, own, part));
}

function buildGridfinityPartSolid(cad: OcctKernel, own: OwnShape, part: CadModifierGridfinityPart): ShapeHandle {
  const plan = gridfinityPlan(part);
  const outside = gridfinityLabelOutsidePieces(part);
  const overhang = gridfinityOverhangPieces(plan, outside?.labelWedges);
  const built = gridfinityInnerPartSolid(cad, own, part, plan);
  const inner = outside ? withOutsideLabels(cad, own, outside, built.solid, built.volume) : built.solid;
  // A plate with the GridFlock puzzle, or a bin or a tray with a wall label's wedge, is built round its body's middle and
  // set off in its box, which takes the tabs or the wedges in.
  const placed = (solid: ShapeHandle) => (plan.offset.x !== 0 || plan.offset.z !== 0 ? own(cad.translate(solid, plan.offset.x, 0, plan.offset.z)) : solid);
  if (!overhang || (!overhang.ring && overhang.wedges.length === 0)) return placed(inner);
  const solid = withOverhang(cad, own, plan, overhang, inner);
  if (!cad.isValid(solid)) throw new Error("The Gridfinity body is not a valid solid");
  return placed(solid);
}

function gridfinityInnerPartSolid(cad: OcctKernel, own: OwnShape, part: CadModifierGridfinityPart, plan: GridfinityPlan): { solid: ShapeHandle; volume: number | null } {
  const scoopPieces = gridfinityScoopPieces(part);
  const compartments = gridfinityCompartmentPieces(part);
  // A bin with dividers has its scoops in its compartments.
  // A tray (#837) is built as a bin, standing on y = 0.
  const { body: solid, bodyVolume, inside, block } = plan.type === "baseplate"
    ? { body: baseplateSolid(cad, own, plan), bodyVolume: null, inside: null, block: null }
    : binSolid(cad, own, plan, compartments ? null : scoopPieces, compartments, gridfinityLipStoppers(part));
  const solidVolume = bodyVolume ?? cad.getVolume(solid);
  if (!cad.isValid(solid) || !(solidVolume > 0)) throw new Error("The Gridfinity body is not a valid solid");
  const standing = own(cad.transform(solid, Z_TO_Y_UP));
  // A rim's foot narrows the inside down to a floor in it: the label shelves are cut to the inside's loft too, and under an
  // open side, where the floor stands back on the foot, to the block (Discussion #2399).
  const within = () => (inside && block && gridfinityFloorInRimFoot(plan) ? own(cad.transform(gridfinityRimOpen(plan) ? own(cad.common(inside, block)) : inside, Z_TO_Y_UP)) : null);
  if (compartments) {
    const labelled = labelledCompartments(cad, own, standing, solidVolume, compartments, compartments.cells.some((cell) => cell.labels) ? within() : null);
    return letteredSolid(cad, own, labelled.solid, labelled.volume, part);
  }
  const pieces = gridfinityLabelPieces(part);
  if (!pieces) return { solid: standing, volume: solidVolume };
  const cut = within();
  const shelves = labelSolids(cad, own, pieces).map((solid) => (cut ? own(cad.common(solid, cut)) : solid));
  const labelled = oneSolid(cad, own, own(cad.fuseAll([standing, ...shelves])), "bin with label shelves");
  if (!cad.isValid(labelled)) throw new Error("The Gridfinity body is not a valid solid");
  return letteredSolid(cad, own, labelled, null, part);
}
