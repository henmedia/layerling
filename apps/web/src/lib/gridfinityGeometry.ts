import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { sliceStartSafe } from "@/lib/exportNames";
import type { ManifoldToplevel } from "manifold-3d";
import { freeManifold, loadedManifoldRuntime, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { weldFlatScaled } from "@/lib/gridWeld";
import { segmentSegmentDistance } from "@/lib/holePattern";
import { findSketchOutlineIntersection } from "@/lib/sketchProfileValidation";
import type { GridfinityCompartmentLabel, GridfinityCompartmentSplit, GridfinityLabelCorner, GridfinityLabelOutside, GridfinityOpening, GridfinityOutlinePoint, GridfinityType, SketchProfile, WorkplaneShape } from "@/types/layerling";
import { MAGNET_POCKET_SIZES, MAGNET_POCKET_START_GAPS, MAGNET_POCKET_WALL, MAX_MAGNET_POCKET_DIAMETER, MAX_MAGNET_POCKET_GAP, MAX_MAGNET_POCKET_HEIGHT, MIN_MAGNET_POCKET_DIAMETER, MIN_MAGNET_POCKET_GAP, MIN_MAGNET_POCKET_HEIGHT, magnetPocketWidest, normalizeMagnetPocketShape, type MagnetPocketShape } from "@/lib/magnetPocketLimits";
import { DEFAULT_GRIDFINITY_LABEL_CATCH_SHELF, DEFAULT_GRIDFINITY_LABEL_CATCH_WALL, normalizeGridfinityLabelCatchHeight, MIN_GRIDFINITY_LABEL_WEDGE_ANGLE, MAX_GRIDFINITY_LABEL_WEDGE_ANGLE, normalizeGridfinityLabelWedgePull, MIN_GRIDFINITY_LABEL_OUTSIDE_WIDTH, normalizeGridfinityLabelOutsideLength, normalizeGridfinityLabelOutsideWidth } from "@/lib/shapeSettingLimits";

export { MIN_GRIDFINITY_LABEL_CATCH, MAX_GRIDFINITY_LABEL_CATCH, normalizeGridfinityLabelCatchHeight, MIN_GRIDFINITY_LABEL_TEXT_SIZE, GRIDFINITY_LABEL_FONTS, MIN_GRIDFINITY_LABEL_WEDGE_ANGLE, MAX_GRIDFINITY_LABEL_WEDGE_ANGLE, MIN_GRIDFINITY_LABEL_WEDGE_PULL, MAX_GRIDFINITY_LABEL_WEDGE_PULL, normalizeGridfinityLabelWedgePull, MIN_GRIDFINITY_LABEL_OUTSIDE_LENGTH, MAX_GRIDFINITY_LABEL_OUTSIDE_LENGTH, MIN_GRIDFINITY_LABEL_OUTSIDE_WIDTH, MAX_GRIDFINITY_LABEL_OUTSIDE_WIDTH, normalizeGridfinityLabelOutsideLength, normalizeGridfinityLabelOutsideWidth } from "@/lib/shapeSettingLimits";

/*
 * Gridfinity (#381), the open storage system by Zack Freedman: bins on a 42 mm grid
 * that drop into a baseplate and stack on one another. Everything here is
 * built from the published measurements (the Gridfinity design reference
 * linked from gridfinity.xyz/specification), so a bin fits baseplates printed
 * from other designs and the other way round:
 *
 * - a grid unit is 42 x 42 mm, a bin 0.5 mm smaller (41.5 per unit), a height
 *   unit 7 mm; the stacking lip adds 4.4 mm on top;
 * - under each grid unit a bin has a foot: from the bottom 0.8 mm at 45
 *   degrees, 1.8 mm straight, 2.15 mm at 45 degrees, 4.75 mm in all;
 * - the lip on the top of the wall is the foot's counterpart: from the
 *   bottom 0.7 mm at 45 degrees, 1.8 mm straight, 1.9 mm at 45 degrees up to
 *   the outer wall;
 * - the baseplate has the same three steps as a socket in each grid unit
 *   (0.7, 1.8, 2.15), on a 0.35 mm band, 5 mm tall: a bin of more than one
 *   unit rests on the ridges between the sockets, 0.25 mm above the plate's
 *   underside, with 0.25 mm all round its feet; a bin of one unit has no
 *   ridge under it and sits down on the slopes;
 * - magnet holes, 6.5 mm wide for 6 x 2 mm magnets unless the magnet is another
 *   (Discussion #2987), 13 mm from the middle of each unit in both directions.
 *
 * The wall (0.95 mm unless it is set), the floor (1.2 mm) and the depth of the
 * magnet holes (0.4 mm more than the magnet's height) are not in the
 * specification; the floor is fixed here. The top of the lip is sharp as
 * drawn; the edge tool rounds it.
 *
 * Every outline of the body is an inset of one rounded rectangle whose corner
 * centres stay where they are - the outer wall, the inside, each step of the
 * lip; and likewise each foot and each socket inside its grid cell. So all of
 * them share the same points: the walls are strips between neighbouring
 * outlines, point to point, and where a foot meets the bin above it the two
 * outlines have the very same edge. That keeps the mesh closed with no
 * T-junctions. The exact body (gridfinitySolid) is built from the same plan.
 *
 * A bin of three height units or more can have a label shelf along any of
 * its inner walls (#455), which the specification does not have; the
 * measures follow kennetek's gridfinity-rebuilt tab, with the 0.5 mm
 * stacking gap the Fusion 360 add-in leaves. The shelf is flat on top,
 * 0.5 mm under the feet of a bin stacked on its lip, with a 1.2 mm strip
 * straight down at the front and an underside rising at 36 degrees from the
 * wall. It runs from wall to wall, into the round corners, or is a set
 * length moved along its wall. Where two shelves meet they join where they
 * cross; where a shelf meets a wall or another shelf the corner is rounded
 * or chamfered where there is room. The shelves are pieces, prisms or
 * prisms with a round cut out, joined to the bin and cut to its inside: the
 * display mesh by Manifold's booleans (gridfinityLabelledTriangles), the
 * exact body by the kernel's, from the same pieces (gridfinityLabelPieces).
 *
 * A bin can also have a finger scoop along any of its inner walls (#455),
 * which the specification does not have either: the floor rises along a
 * quarter circle into the wall, from wall to wall, so small parts can be
 * pushed out. Unless it is set, the radius is half the height from the floor
 * up to where the lip's support leaves the wall, or to the top without the
 * lip. Every bin and tray has its inner floor edges rounded as much as its
 * inner corners where there is room above the floor (Discussion #2766), 2.8 mm
 * with a wall of 0.95 (the wall profile's last step, filleted in the exact
 * body), but not a rim tray's floor in its foot. A scoop is that rounding made
 * large on its wall.
 * The scoops come from the same pieces in both kernels (gridfinityScoopPieces):
 * joined like the shelves in the mesh, cut out of the inside in the exact body.
 *
 * A bin can also be made on a half-size grid (#455): its size counts cells of
 * 21 mm, each with a foot of its own, four to a baseplate's socket. Like the
 * common generators' half-size bins, it changes only the grid: a bin is still
 * 0.5 mm smaller than its cells, a foot has the same steps and corners (20.5 mm
 * across at the top), and the lip follows the outline. The magnet holes, one
 * under each foot, stay where a baseplate with magnets, from layerling or another
 * generator, has them. With half feet only at the edge (Discussion #3249) the
 * cells are paired into whole feet of 42 mm, and only an odd count leaves one row
 * of half feet, on the side chosen.
 *
 * A bin's floor can be raised (#455), for a bin blank to cut shapes into: the
 * bin is solid up to it, at most to where the lip's support leaves the wall,
 * or to the top without the lip. Scoops start on the raised floor, and shelves
 * can reach less far out above it.
 *
 * A bin can also be divided into compartments (#554), across and deep, by
 * dividers that run the full height up to 0.85 mm under the top, where the
 * label shelves stop, so a bin stacked on it sits as before. They start evenly
 * spaced and can be moved one by one, measured from the inside of the wall to
 * their middle, as long as every compartment stays at least 6 mm wide: the
 * kernel's cut fails on narrower ones. A bin takes at most 4 compartments a
 * grid unit each way and 40 in all, which keep it quick to build.
 *
 * A bin's label shelf, a wall's or a compartment's, can carry a text (#1308):
 * its letters stand 0.4 mm on the shelf's top, 0.1 mm under the feet of a bin
 * stacked on the lip, fitted into the room the walls, the lip's support leaning
 * over the shelf, its front and the shelves it meets leave there
 * (gridfinityLabelTextPlaces). The fonts live on the page, so the letters come
 * in as outlines (gridfinityLabelText.ts) and are joined last, after every cut.
 * On a tray, whose shelves run up to its top, a shelf with a text sits 0.4 mm
 * lower, so its letters end level with the top (#1501).
 *
 * A bin can also be open on any of its sides (#682), so that bins standing side
 * by side make one long run: above the floor an open side has no wall and no
 * lip, and the walls beside it run straight out to the outline and end square
 * there, 0.5 mm from the next bin as between any two. The corners on an open
 * side are square from the top of the feet up, so the floor is flat out to the
 * edge. The inside and the compartments are cut by cutters that run on past the
 * outline far enough for their roundings to lie beyond it, and the pieces joined
 * to the walls beside an open side are cut off at the outline. A shelf or a
 * scoop set on an open side is not built.
 *
 * A baseplate can be padded on any side (#455), so that it fills a drawer that
 * is not whole units: a solid border at its height outside the grid, which
 * moves away from the padded sides. The box takes the padding in, and the units
 * are read from it less the padding. The outer cells' flat top and bottom reach
 * out to the padded outline, and a padded outer corner, whose rounding no longer
 * meets the cell's, is filled between the two. A baseplate's outer corners can
 * be rounded less than the specification's 4 mm, down to square (#856), filled
 * the same way; the sockets keep their rounding, so bins fit as before.
 *
 * A padding of 21 mm or more can hold a row of half cells instead (Discussion
 * #2078): sockets of 21 mm with the same steps, set in from their cell as a
 * whole one is from its 42 mm, against the grid and lined up with it, two to
 * each unit, so a bin on the half-size grid stands in the row or reaches from
 * the grid into it. Where two rows meet, a cell fills the corner; what is left of
 * the padding stays solid outside the row. With exactly 21 mm the row reaches
 * the plate's side, which then takes the Swallowtail pockets and clip notches of
 * a side without padding (Discussion #2236). The half-size grid and these cells
 * are not in the specification.
 *
 * A bin can overhang its grid on any side, out over a baseplate's padding to
 * a drawer's wall, measured from the grid line (gridfinityGrowth: the overhang
 * and the 0.25 mm clearance it no longer leaves). Its feet stay on the grid and
 * where they are; the box takes the overhang in. Grown, by default, the box is
 * the plan's size and the grid moves away from the overhung sides as from a
 * baseplate's padding, so the walls, the lip, the inside and what is in it reach
 * out with it, and the overhang's underside is flat at the feet's top, on the
 * padding. Solid, or with the lip kept on the grid, the plan is the bin without
 * overhang and a solid ring is joined round it, up to the lip's top or its foot.
 * A chamfer cuts a wedge under each overhung side, straight from the foot line
 * up to its height at the outer wall, the same on every side, so a shorter side
 * is steeper. It joins a skin a floor thick over the slope, so a
 * hollow overhang never opens through it (gridfinityOverhangPieces).
 *
 * A baseplate can be made large (#1061): up to 16 units across and deep instead
 * of 6, for print beds over 256 mm. More would take too long to build as an
 * exact body.
 *
 * A baseplate can also stand on a 2.4 mm floor (Swallowtail, #1061), so plates
 * printed side by side click together: under the middle of each cell along a
 * side without padding, or whose half cells reach it (Discussion #2236), the
 * floor has half a dovetail pocket, 2 mm deep. Its bottom 0.6 mm is a lip along
 * its sides from where the key's slots begin, 2.5 mm in, growing to 0.2 mm at
 * its end; the seam is open. A printed key, two pocket halves back to back with
 * a slot into each end, smaller by the plate's clearance on every side, is
 * pressed into the pockets across a seam from below and held by the lips. With
 * Corner pockets only (Discussion #1859) only the first and last cell of each
 * side have a pocket. A plate fitted into an outline has none.
 *
 * A baseplate can hold magnets as well (Discussion #2236): it then stands on the
 * floor a hollowed box gets with them (Discussion #1693), 3.6 mm for a magnet
 * 2 mm tall, and in each corner of every socket a hole opens upwards in it,
 * under a bin's own, with 1.2 mm of floor below. A half cell has one, where a
 * whole cell's would be if the grid went on into the padding. With Swallowtail as
 * well the plate keeps the one floor, the thicker. A plate fitted into an outline
 * has none, and the specification's plate has none either.
 *
 * A baseplate can also have clip notches, for the wall clips of ostat's
 * Gridfinity Extended baseplates (Connector_Clip, size 10, tolerance 0.1), so
 * plates of either make join: at the middle of each cell along a side without
 * padding, or whose half cells reach it, the rim is cut away 10.2 mm wide from
 * 0.05 mm under where the socket's wall turns upright, but for a wall 1 mm thick
 * and 1.5 mm tall at the plate's side. Two plates side by side leave a wall of
 * 2 mm there, and the clip, a piece of the rim with a slot for that wall, is
 * pressed over it from above. A plate fitted into an outline has none.
 *
 * The lip's top can be chamfered (#780) as the edge tool would: the chamfer
 * takes its size off the outer wall and off the slope a stacked bin's feet rest
 * on. The bin keeps its height setting, and its top comes down by 0.71 times it.
 *
 * The bin's wall can be set from 0.8 mm up to where the walls meet: its inside
 * face is the outline set in by it, with the corner centres kept, so the inner
 * corners are rounded by 3.75 mm less the wall and square from a wall of
 * 3.75 mm; the outside, the feet and the lip never change. With the lip, a wall
 * over 1.75 mm stops at a flat ledge 0.85 mm under 7 mm per height unit, where
 * the shelves and dividers stop, 0.5 mm clear of a stacked bin's feet, and the
 * floor goes no higher. Where the walls leave less than 1 mm inside, the bin is
 * solid. Scoops and shelves that no longer have room are left out, and fewer
 * compartments are built and offered.
 *
 * A Gridfinity shape can also be a tray (#837), for board game inserts and parts
 * that need no grid: a bin of any size in mm with a flat bottom, no feet, no lip
 * and no magnet holes, standing on y = 0. Its walls, floor, compartments,
 * scoops, shelves and open sides are built as a bin's, and its dividers and
 * shelves run up to the top, as nothing stacks on it.
 *
 * A tray with the stacking rim (Discussion #2399) has the bin's lip within its
 * height and stands on a hollow foot: from y = 0 to 4.75 its wall's outside is
 * a foot of the tray's size, the bin's foot profile, and its inside follows the
 * foot down to the floor on the plate, set in by the wall's thickness square to
 * the slopes, so the foot is no thicker than the wall. A tray of the same size
 * stands in the lip with its foot, as bins stack. The foot runs all round, also
 * under an open side, where only the floor and the foot's chamfer under it are
 * left, so an open tray stands on a closed one too. It takes no finger scoops:
 * the foot's slope does their job; nor, while the floor lies in the foot, does
 * a compartment's floor round into its walls.
 *
 * A bin's outer corners can be rounded less than the specification's 3.75 mm,
 * down to square (#856), so bins side by side in a drawer leave only their
 * 0.5 mm gaps where four of them meet. Only the outer wall above the feet takes
 * it: the feet, the inside and the slopes of the lip a stacked bin's feet rest
 * on keep their rounding, and 3.75 mm stays on the wall's first 0.5 mm over the
 * feet, so on a bin within one socket, which sits down on the slopes, the square
 * corners start 0.25 mm over the plate's top. In each corner the wall is filled
 * out between the two roundings, flat at the band's top and at the wall's top,
 * where it meets the lip or its chamfer.
 *
 * The dividers can be set lower (#1560), measured from the floor, from 3 mm up
 * to their full height; within 0.1 mm of it they run the full height. Only the
 * dividers come down: the walls, the lip and a tray's top stay, and so does a
 * compartment's label on the wall, while one on a divider stands at the
 * divider's top and has less room. The scoops in the compartments stay 0.5 mm
 * under it and are left out where even 3.5 mm would not fit there.
 */

export const GRIDFINITY_GRID = 42;
export const GRIDFINITY_HEIGHT_UNIT = 7;
export const GRIDFINITY_LIP_HEIGHT = 4.4;
export const GRIDFINITY_BASEPLATE_HEIGHT = 5;
export const GRIDFINITY_FOOT_HEIGHT = 4.75;
export const GRIDFINITY_CLEARANCE = 0.25;
export const GRIDFINITY_BIN_RADIUS = 3.75;
export const GRIDFINITY_BASEPLATE_RADIUS = 4;
/** The bin's wall unless it is set: not in the specification. */
export const DEFAULT_GRIDFINITY_WALL_THICKNESS = 0.95;
/** The thinnest wall: two lines of a 0.4 mm nozzle. The thickest is where the walls meet, or MAX_GRIDFINITY_TRAY_RIM_WALL. */
export const MIN_GRIDFINITY_WALL_THICKNESS = 0.8;
/**
 * The thickest wall of a tray with the stacking rim (Discussion #2399): its foot's inside, set in by 1.4 sqrt 2 across the
 * lower slope, stays 3.73 mm in at the floor, within the corners' 3.75 mm, so its corners stay round all the way down.
 */
const MAX_GRIDFINITY_TRAY_RIM_WALL = 1.4;
export const GRIDFINITY_FLOOR = 1.2;
export const GRIDFINITY_MAGNET_OFFSET = 13;
export const MIN_GRIDFINITY_UNITS = 1;
export const MAX_GRIDFINITY_UNITS = 6;
/**
 * The most a bin or tray reaches across or deep at all (#1917): 504 mm, 12 units. The fields
 * offer as much as the chosen printer's bed takes (gridfinityBedReach), at least the 252 mm of 6 units; this is only
 * what a drag, a file or the MCP is kept to, so a bin made for a large bed keeps its size without that printer chosen.
 */
export const MAX_GRIDFINITY_BED_REACH = 12 * 42;
/** A large baseplate's most units across and deep (#1061, Discussion #2663): 672 mm, for a drawer of up to 754.5 mm. */
export const MAX_GRIDFINITY_LARGE_PLATE_UNITS = 16;
export const MAX_GRIDFINITY_HEIGHT_UNITS = 20;
/** The most padding on a side of a baseplate: 42 mm would be room for another unit of grid. */
export const MAX_GRIDFINITY_PADDING = GRIDFINITY_GRID - 1;
/** A half cell in a baseplate's padding (Discussion #2078): 21 mm, a cell of the half-size grid. */
const HALF_CELL = GRIDFINITY_GRID / 2;
/**
 * How far short of its cell a half socket's top stops in the mesh, in mm. Its top would run along edges the plate already
 * has, which Manifold leaves pinched: the plate's top edge in a rounded corner and, on a Swallowtail plate, also the ridge
 * to the whole sockets beside the row and the plate's sides where the row meets them. So its slope stops this far short of
 * the top and goes straight up, and the ridges round it keep a land this wide. The exact body has the socket as drawn.
 */
const HALF_SOCKET_LAND = 0.001;
/** Swallowtail (#1061): the floor under a plate, and the pocket's and key's sizes, from two test prints. */
export const GRIDFINITY_SWALLOWTAIL_FLOOR = 2.4;
const SWALLOWTAIL_DEPTH = 2;
export const GRIDFINITY_SWALLOWTAIL_LIP_HEIGHT = 0.6;
export const GRIDFINITY_SWALLOWTAIL_KEY_THICKNESS = 1.4;
const SWALLOWTAIL_LIP = 0.2;
const SWALLOWTAIL_NECK = 6;
const SWALLOWTAIL_WIDE = 10;
const SWALLOWTAIL_LENGTH = 7;
/** A key's clearance on every side unless the plate sets one. */
export const DEFAULT_GRIDFINITY_SWALLOWTAIL_CLEARANCE = 0.05;
/** The most: beyond it the lip, 0.2 mm at the pocket's end, hardly catches the key. */
export const MAX_GRIDFINITY_SWALLOWTAIL_CLEARANCE = 0.15;
const SWALLOWTAIL_SLOT_WIDTH = 1.2;
const SWALLOWTAIL_SLOT_LENGTH = 4.5;
const SWALLOWTAIL_KEY_SPACING = 4;
/** How far a Swallowtail pocket's cutter runs on below the plate and out past its side, so it shares no face with it. */
const SWALLOWTAIL_PAST = 0.1;
/** Clip notches: the clip's size along the side and its tolerance, ostat's Connector_Clip_Size and Connector_Clip_Tolerance as they are unless set. */
const CLIP_SIZE = 10;
const CLIP_TOLERANCE = 0.1;
/** The wall two plates leave between them for the clip's slot, 2 mm, half on each plate, and its height before the tolerance. */
const CLIP_WALL = 2;
const CLIP_WALL_HEIGHT = 1.6;
/** The clip itself, ostat's ClipConnector on a straight wall: its length is CLIP_SIZE, and it reaches 3.2 mm up from its seat (4 mm less the 0.8 mm under the seat). */
export const GRIDFINITY_CLIP_HEIGHT = 3.2;
/** The rim's half thickness where its wall is upright, as GRIDFINITY_SOCKET has it and as ostat's cavity leaves it. */
const CLIP_HALF = 2.15;
/** ostat cuts its cavity 0.01 mm low (fudgeFactor), so the clip's slope starts at 1.79 mm, not 1.8, and its top is 0.74 mm either side, not 0.75. */
const CLIP_FUDGE = 0.01;
const CLIP_SPACING = 4;
/** How many clips a plate gets when its Add clips is switched on: one, and at most this many. Unset or 0 is none. */
export const DEFAULT_GRIDFINITY_CLIP_COUNT = 1;
export const MAX_GRIDFINITY_CLIP_COUNT = 100;
/**
 * The GridFlock puzzle's fit unless set: 0.7, from printed test pieces in PLA and PETG, where 0.5 held and 0.7 held a
 * little better (GridFlock's own default is 1). The tabs and fingers are small, so joined plates are meant to be put
 * into a drawer once and left there, not taken apart again and again.
 */
export const DEFAULT_GRIDFINITY_PUZZLE_FIT = 0.7;
/** How much smaller than the drawer a baseplate fitted to it is, so that it drops in. */
export const GRIDFINITY_DRAWER_CLEARANCE = 0.5;
/** The smallest drawer one baseplate fits: 1 unit. */
export const MIN_GRIDFINITY_DRAWER = MIN_GRIDFINITY_UNITS * GRIDFINITY_GRID + GRIDFINITY_DRAWER_CLEARANCE;
export const DEFAULT_GRIDFINITY_TYPE: GridfinityType = "bin";
export const DEFAULT_GRIDFINITY_UNITS = { x: 2, z: 1, y: 3 };
export const DEFAULT_GRIDFINITY_LIP = true;
export const DEFAULT_GRIDFINITY_MAGNETS = false;
/**
 * A tray's size (#837): free in mm, from a 10 mm square, whose 3.75 mm corners still fit a wall, up to six grid units,
 * 252 mm, or as far as the chosen printer's bed reaches (#1917).
 */
export const MIN_GRIDFINITY_TRAY_SIZE = 10;
export const MAX_GRIDFINITY_TRAY_SIZE = MAX_GRIDFINITY_UNITS * GRIDFINITY_GRID;
/** A tray's height: at least the 1.2 mm floor and a wall above it, at most the 20 height units of the tallest bin. */
export const MIN_GRIDFINITY_TRAY_HEIGHT = 3;
/** A tray with the stacking rim, as tall as a bin of one unit with the lip: the lip's support leaves the wall over the foot's top (Discussion #2399). */
const MIN_GRIDFINITY_TRAY_RIM_HEIGHT = GRIDFINITY_HEIGHT_UNIT + GRIDFINITY_LIP_HEIGHT;
export const MAX_GRIDFINITY_TRAY_HEIGHT = MAX_GRIDFINITY_HEIGHT_UNITS * GRIDFINITY_HEIGHT_UNIT;
/** A new tray's size, and the height a baseplate turned into a tray gets. */
export const DEFAULT_GRIDFINITY_TRAY_SIZE = { width: 80, depth: 40, height: 20 };
/** A label shelf's top under the wall's top: the 0.35 mm a stacked bin's feet sink into the lip, and 0.5 mm clear of them. */
const LABEL_DROP = 0.85;
/** The straight strip at the shelf's front edge, so it does not end in a knife edge. */
const LABEL_LAND = 1.2;
/** The rise of the shelf's underside from the wall: 36 degrees. */
const LABEL_RISE = Math.tan((36 * Math.PI) / 180);
/** How far above the floor the widest shelf's underside ends, rather than on the floor's edge; 0.1 mm on a tray's shelf lowered for a text. */
const LABEL_FLOOR_CLEARANCE = 0.5;
/** The shortest set length; anything shorter would be a peg, not a shelf for a label. */
export const MIN_GRIDFINITY_LABEL_LENGTH = 10;
const LABEL_MIN_LENGTH = MIN_GRIDFINITY_LABEL_LENGTH;
export const MIN_GRIDFINITY_LABEL_HEIGHT_UNITS = 3;
export const MIN_GRIDFINITY_LABEL_WIDTH = 4;
export const DEFAULT_GRIDFINITY_LABEL_WIDTH = 14;
export const DEFAULT_GRIDFINITY_LABEL_CORNER: GridfinityLabelCorner = "round";
export const DEFAULT_GRIDFINITY_LABEL_CORNER_SIZE = 2;
/** The smallest rounding or chamfer the panel offers; Square stands for none (Discussion #2509). */
export const MIN_GRIDFINITY_LABEL_CORNER_SIZE = 0.5;
export const MAX_GRIDFINITY_LABEL_CORNER_SIZE = 10;
/** How high the letters stand on a label shelf (#1308): their top 0.1 mm under the flat underside of the feet of a bin stacked on the lip. */
export const GRIDFINITY_LABEL_TEXT_HEIGHT = 0.4;
/** How far the letters reach down into their shelf: the display mesh's shelves sit 0.0017 mm low (LABEL_MESH_NUDGE), and letters standing on the top would float apart from them. */
export const GRIDFINITY_LABEL_TEXT_SINK = 0.05;
/** The most characters a shelf's text takes, as many as a text shape's. */
export const MAX_GRIDFINITY_LABEL_TEXT_LENGTH = 24;
/** Kept between the letters and a shelf's front edge or free end. */
const LABEL_TEXT_EDGE = 0.4;
/** Kept between the letters and a wall, beyond the lip's support leaning in over them. */
const LABEL_TEXT_CLEAR = 0.3;
/** How thick a swappable label is (Discussion #2509). */
export const GRIDFINITY_SWAP_LABEL_THICKNESS = 1;
/**
 * Swappable labels: a label pushed into a slot in the shelf's top from its front edge, its ends under the slot's lip at
 * each end, 1 mm long and 0.6 mm thick at its inner edge. The slot is 0.2 mm higher than the label, and the shelf's
 * front strip reaches 0.8 mm under the slot's floor. The slot keeps 0.4 mm from the wall, or from the stacking lip's
 * support where it leans in over the shelf.
 */
const LABEL_SWAP_SKIN = 0.6;
const LABEL_SWAP_GAP = 0.2;
const LABEL_SWAP_FLOOR = LABEL_SWAP_SKIN + GRIDFINITY_SWAP_LABEL_THICKNESS + LABEL_SWAP_GAP;
const LABEL_SWAP_LAND = LABEL_SWAP_FLOOR + 0.8;
const LABEL_SWAP_LIP = 1;
const LABEL_SWAP_BACK = 0.4;
/** How far a slot ends from where its shelf's letters could end (its room): the rail beside the lip. */
const LABEL_SWAP_RAIL = 1.2;
/** A label is this much shorter than its slot at each end, and LABEL_SWAP_FRONT narrower than it at the shelf's front edge. */
const LABEL_SWAP_PLAY = 0.4;
const LABEL_SWAP_FRONT = 1;
/**
 * Under each lip the slot's roof slopes down at 45 degrees from the lip's inner edge to the slot's end, so the lip prints
 * without supports, and the label's ends are bevelled at its top to match (Discussion #2509): so far that the label,
 * LABEL_SWAP_PLAY in from the slot's end, keeps LABEL_SWAP_GAP from the roof square to the slope.
 */
const LABEL_SWAP_BEVEL = LABEL_SWAP_LIP - LABEL_SWAP_PLAY + LABEL_SWAP_GAP * (Math.SQRT2 - 1);
/** The smallest label a slot is cut for: shorter or narrower, the shelf keeps its letters instead. */
const LABEL_SWAP_MIN_LENGTH = 10;
const LABEL_SWAP_MIN_WIDTH = 4;
/** The space between labels laid out in front of their bin. */
const LABEL_SWAP_SPACING = 4;
/** The smallest scoop radius: below about 3.2 mm the floor's 2.8 mm rounding (the inner corners' radius with a wall of 0.95) still shows through the sunk scoop. */
export const MIN_GRIDFINITY_SCOOP_RADIUS = 3.5;
/** The lowest floor inside a bin, measured from the underside: the 1.2 mm floor on the feet. */
export const MIN_GRIDFINITY_FLOOR_HEIGHT = GRIDFINITY_FOOT_HEIGHT + GRIDFINITY_FLOOR;
/** A floor this close under the highest the bin takes is raised onto it, so no sliver of wall is left between them. */
const FLOOR_SNAP = 0.05;
/** A baseplate's corner radius this close under the sockets' 4 mm is built as 4 (#856), so no sliver of flat face under 0.05 mm wide is left between the two roundings; likewise a bin's within 0.05 mm under 3.75. */
const CORNER_SNAP = 0.05;
/** How far over the feet's top a bin's outer wall keeps the feet's 3.75 mm corners before it takes its own (#856), so on a bin within one socket its corners rounded less start 0.25 mm over the plate's top. */
export const GRIDFINITY_BIN_CORNER_BAND = 0.5;
export const DEFAULT_GRIDFINITY_DIVIDER_THICKNESS = 1.2;
export const MIN_GRIDFINITY_DIVIDER_THICKNESS = 0.8;
export const MAX_GRIDFINITY_DIVIDER_THICKNESS = 3;
/** The largest chamfer on the lip's top: it takes the top 1 mm of the 2.69 mm slope a stacked bin's feet rest on. */
export const MAX_GRIDFINITY_LIP_CHAMFER = 1;
/** The shallowest and the narrowest partial opening of a side (#455), in mm. */
export const MIN_GRIDFINITY_OPENING_DEPTH = 2;
export const MIN_GRIDFINITY_OPENING_WIDTH = 5;
/** A notch's corner (#455) smaller than this (mm) is built square, as the panel's smallest step. */
const OPENING_CORNER_MIN = 0.5;
/** A corner set this close (mm) under the room the notch leaves takes all of that room, so no sliver of wall is left beside it. */
const OPENING_CORNER_SNAP = 0.01;
/** How far (mm) what a corner makes stays from another edge of the wall, more than this: the shortest edge the kernel keeps. */
const OPENING_CORNER_CLEAR = 0.01;
/** The most (mm) a corner comes down to keep that clear; with nothing clear within it, it keeps its size. */
const OPENING_CORNER_GIVE = 0.5;
/** An opening this close to the full wall or to the floor (mm) opens it fully, so no sliver of wall is left beside it. */
const OPENING_SNAP = 0.5;
/** An opening's bottom this close to the ledge, the dividers' top or a bend of a rim tray's foot (mm) moves off it, so their faces never meet. */
const OPENING_LEDGE_CLEAR = 0.05;
/** The narrowest compartment: the kernel's cut fails below about 5.6 mm and leaves slivers up to 5.65. */
export const MIN_GRIDFINITY_COMPARTMENT = 6;
/** The most compartments a grid unit of 42 mm takes each way. */
export const GRIDFINITY_COMPARTMENTS_PER_UNIT = 4;
/** The most compartments a bin takes in all: at 50 with front and back scoops the exact body took up to 19.9 s to build in the browser (with labels). */
export const MAX_GRIDFINITY_COMPARTMENTS = 40;
/** The most parts one compartment is split into each way (#1799). */
export const MAX_GRIDFINITY_COMPARTMENT_PARTS = 6;
/** The least height a divider stands above the floor. */
export const MIN_GRIDFINITY_DIVIDER_HEIGHT = 3;
/** A divider height (#1560) this close under the full height, or over it, is the full height, so the dividers never stop a hair under the top. */
const DIVIDER_HEIGHT_SNAP = 0.1;
/** Dividers set lower whose top lands this close (mm) to a wall label's land, the lip support's foot, a tray's shelf lowered for a text or a bend of a rim tray's foot stand on it: just off them the exact body has edges shorter than 0.01 mm. */
const DIVIDER_CREASE_SNAP = 0.011;

/** Section of a foot, a socket or the wall: inset from the outline, at a height. */
export type GridfinityStep = [inset: number, y: number];

/** From the bottom: 0.8 at 45 degrees, 1.8 straight, 2.15 at 45 degrees, inset from the bin's outline in its cell (41.5 mm, or 20.5 on the half-size grid). */
export const GRIDFINITY_FOOT: GridfinityStep[] = [[2.95, 0], [2.15, 0.8], [2.15, 2.6], [0, 4.75]];
/** The baseplate's socket, inset from the 42 mm cell: a 0.35 band, then 0.7 at 45 degrees, 1.8 straight, 2.15 at 45 degrees. */
export const GRIDFINITY_SOCKET: GridfinityStep[] = [[2.85, 0], [2.85, 0.35], [2.15, 1.05], [2.15, 2.85], [0, 5]];
/**
 * The magnet the holes are for (Discussion #2987), unless set: 6 x 2 mm. A hole is the magnet's height and
 * GRIDFINITY_MAGNET_EXTRA_DEPTH deep.
 */
export const DEFAULT_GRIDFINITY_MAGNET = { diameter: 6, height: 2 } as const;
export const GRIDFINITY_MAGNET_EXTRA_DEPTH = 0.4;
/** The play round the magnet per side, unless set: 0.25 mm in a round hole, which gives the 6.5 mm there always were; a six-sided one is the Magnet pocket tool's press fit. */
export const GRIDFINITY_MAGNET_GAPS: Readonly<Record<MagnetPocketShape, number>> = { round: 0.25, hex: MAGNET_POCKET_START_GAPS.hex };
/** The hole of the magnet every bin and plate starts with: 6.5 mm wide, 2.4 mm deep. */
export const GRIDFINITY_MAGNET_DIAMETER = DEFAULT_GRIDFINITY_MAGNET.diameter + 2 * GRIDFINITY_MAGNET_GAPS.round;
export const GRIDFINITY_MAGNET_DEPTH = DEFAULT_GRIDFINITY_MAGNET.height + GRIDFINITY_MAGNET_EXTRA_DEPTH;
/**
 * From a hole's middle, 13 mm from its cell's middle both ways, to the nearest edge of a bin foot's underside (17.8 mm
 * from the cell's middle: 4.8 mm) and of a socket's bottom (18.15 mm: 5.15 mm). The corners are further: 6.46 and 6.81 mm.
 */
const FOOT_EDGE_REACH = GRIDFINITY_GRID / 2 - GRIDFINITY_CLEARANCE - GRIDFINITY_FOOT[0][0] - GRIDFINITY_MAGNET_OFFSET;
const SOCKET_EDGE_REACH = GRIDFINITY_GRID / 2 - GRIDFINITY_SOCKET[0][0] - GRIDFINITY_MAGNET_OFFSET;
/** The deepest hole in a bin's foot: up to the foot's top, the 1.2 mm floor still over it. */
export const MAX_GRIDFINITY_BIN_MAGNET_DEPTH = GRIDFINITY_FOOT_HEIGHT;

/** The widest hole (a six-sided one across its corners) leaving MAGNET_POCKET_WALL to the edge: 7.6 mm in a bin's foot, 8.3 in a baseplate. */
function gridfinityMagnetMaxWidest(type: GridfinityType) {
  return Math.round(2 * ((type === "baseplate" ? SOCKET_EDGE_REACH : FOOT_EDGE_REACH) - MAGNET_POCKET_WALL) * 100) / 100;
}

/** What the magnet holes follow: the part they are in and the magnet as set. */
export type GridfinityMagnetFields = Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityMagnetDiameter" | "gridfinityMagnetHeight" | "gridfinityMagnetGap" | "gridfinityMagnetShape">;

/**
 * The magnet holes of a bin or baseplate: the magnet as set, the hole's `width` (across a six-sided one's flat sides),
 * `widest` and `depth`, and the `maxWidth` there is room for. A hole too wide for the foot or socket is made as wide as
 * fits, a bin's too deep for its foot as deep as fits; `tooWide` and `tooTall` say so.
 */
export function gridfinityMagnetHole(shape: GridfinityMagnetFields, type: GridfinityType = normalizeGridfinityType(shape.gridfinityType)) {
  const pocket = normalizeMagnetPocketShape(shape.gridfinityMagnetShape);
  const diameter = clampLabel(shape.gridfinityMagnetDiameter, DEFAULT_GRIDFINITY_MAGNET.diameter, MIN_MAGNET_POCKET_DIAMETER, MAX_MAGNET_POCKET_DIAMETER);
  const height = clampLabel(shape.gridfinityMagnetHeight, DEFAULT_GRIDFINITY_MAGNET.height, MIN_MAGNET_POCKET_HEIGHT, MAX_MAGNET_POCKET_HEIGHT);
  const gap = clampLabel(shape.gridfinityMagnetGap, GRIDFINITY_MAGNET_GAPS[pocket], MIN_MAGNET_POCKET_GAP, MAX_MAGNET_POCKET_GAP);
  const maxWidest = gridfinityMagnetMaxWidest(type);
  const tooWide = magnetPocketWidest(pocket, diameter + 2 * gap) > maxWidest + 1e-9;
  const maxWidth = pocket === "hex" ? maxWidest * Math.cos(Math.PI / 6) : maxWidest;
  const width = tooWide ? maxWidth : diameter + 2 * gap;
  const tooTall = type !== "baseplate" && height + GRIDFINITY_MAGNET_EXTRA_DEPTH > MAX_GRIDFINITY_BIN_MAGNET_DEPTH + 1e-9;
  // To 0.01 mm, as a plate's height is stored: a 1/8 inch magnet otherwise left its sockets ending beside the top.
  const depth = tooTall ? MAX_GRIDFINITY_BIN_MAGNET_DEPTH : Math.round((height + GRIDFINITY_MAGNET_EXTRA_DEPTH) * 100) / 100;
  return { shape: pocket, diameter, height, gap, width, widest: magnetPocketWidest(pocket, width), depth, tooWide, tooTall, maxWidth };
}
export type GridfinityMagnetHole = ReturnType<typeof gridfinityMagnetHole>;

/** How deep a baseplate's magnet holes are, which its floor and height follow. */
function plateMagnetDepth(shape: GridfinityShapeFields) {
  return gridfinityMagnetHole(shape, "baseplate").depth;
}

/** The Magnet pocket tool's common sizes that fit a bin's foot or a baseplate's socket with this play and pocket shape. */
export function gridfinityMagnetSizes(shape: GridfinityMagnetFields) {
  return MAGNET_POCKET_SIZES.filter((size) => {
    const hole = gridfinityMagnetHole({ ...shape, gridfinityMagnetDiameter: size.diameter, gridfinityMagnetHeight: size.height });
    return !hole.tooWide && !hole.tooTall;
  });
}

/** A rim foot's inner face rises over its outer one by the wall's thickness times this on the 45 degree slopes (Discussion #2399). */
const FOOT_RISE = Math.SQRT2 - 1;
/** A floor this close to a bend of the rim foot is taken as on it, so no step of the wall is shorter than 0.01 mm. */
const FOOT_CREASE_SNAP = 0.01;

/**
 * The floor a baseplate stands on: with magnet holes the floor a hollowed box gets with them (Discussion #1693), with
 * Swallowtail its own, with both the thicker one, else none.
 */
function gridfinityPlateFloor(swallowtail: boolean, magnets: boolean, magnetDepth: number) {
  return Math.max(magnets ? GRIDFINITY_FLOOR + magnetDepth : 0, swallowtail ? GRIDFINITY_SWALLOWTAIL_FLOOR : 0);
}

/**
 * A shape as an opened project gives it, without magnet holes a baseplate was only carrying (Discussion #2236): a bin made
 * into a baseplate kept `gridfinityMagnets`, which a plate ignored until then, so it was saved 5 mm tall (7.4 with Swallowtail),
 * without the floor. Left on, it would grow by 3.6 mm on opening, into the bins standing on it and out of its group's box.
 * A plate saved with the floor has its height; the switch in the inspector turns the holes on, with the floor, as before.
 * Groups and bundles are followed down. A plate with another magnet (Discussion #2987) is measured against that one's floor.
 */
export function withoutStaleBaseplateMagnets<T extends GridfinityShapeFields & { kind?: string; height: number; groupedShapes?: T[] }>(shape: T): T {
  let next = shape;
  // A baseplate with a magnet taller than 2 mm opened and saved in 2.0.0 had its height clamped to 8.6 mm
  // (the standard 2 mm magnet floor): never treat a plate that already has at least that floor as a stale pre-#2236 plate.
  const floorMagnetDepth = Math.min(plateMagnetDepth(shape), GRIDFINITY_MAGNET_DEPTH);
  if (shape.kind === "gridfinity" && shape.gridfinityMagnets === true && normalizeGridfinityType(shape.gridfinityType) === "baseplate" && shape.height < GRIDFINITY_BASEPLATE_HEIGHT + GRIDFINITY_FLOOR + floorMagnetDepth - 0.01) {
    next = { ...next, gridfinityMagnets: false };
  }
  if (shape.groupedShapes?.length) {
    const children = shape.groupedShapes.map(withoutStaleBaseplateMagnets);
    if (children.some((child, index) => child !== shape.groupedShapes?.[index])) next = { ...next, groupedShapes: children };
  }
  return next;
}

/**
 * A socket as it is cut out of a baseplate standing on `floor` (gridfinityPlateFloor): ending on the floor, or running
 * `past` under the plate without one, and `past` over its top, so the cutter shares no face with the plate.
 */
export function gridfinitySocketSteps(floor: number, past: number): GridfinityStep[] {
  const last = GRIDFINITY_SOCKET[GRIDFINITY_SOCKET.length - 1];
  const socket = GRIDFINITY_SOCKET.map(([inset, y]): GridfinityStep => [inset, y + floor]);
  const top: GridfinityStep = [last[0], last[1] + floor + past];
  return floor > 0 ? [...socket, top] : [[GRIDFINITY_SOCKET[0][0], -past], ...socket, top];
}

/** The lip's inner face, from where it leaves the support to the sharp top on the outer wall. */
const LIP: GridfinityStep[] = [[2.6, 0], [1.9, 0.7], [1.9, 2.5], [0, 4.4]];
/** How far in the lip's support is at the ledge, 0.85 mm under 7 mm per height unit (LABEL_DROP): a wall thicker than this stops at a ledge. */
export const GRIDFINITY_LEDGE_INSET = LIP[0][0] - LABEL_DROP;

const CORNER_STEPS = 8;
const MAGNET_SIDES = 32;

export type GridfinityShapeFields = Pick<WorkplaneShape, "width" | "height"> & {
  depth?: number;
  gridfinityType?: GridfinityType;
  gridfinityLip?: boolean;
  gridfinityMagnets?: boolean;
  gridfinityMagnetDiameter?: number;
  gridfinityMagnetHeight?: number;
  gridfinityMagnetGap?: number;
  gridfinityMagnetShape?: MagnetPocketShape;
  gridfinityHalfGrid?: boolean;
  gridfinityHalfAtEdge?: boolean;
  gridfinityHalfAtEdgeX?: GridfinityHalfSideX;
  gridfinityHalfAtEdgeZ?: GridfinityHalfSideZ;
  gridfinityLargePlate?: boolean;
  gridfinitySwallowtail?: boolean;
  gridfinitySwallowtailClearance?: number;
  gridfinitySwallowtailCorners?: boolean;
  gridfinityTrayRim?: boolean;
  gridfinityClipNotches?: boolean;
  gridfinityClipCount?: number;
  gridfinityHalfCells?: boolean;
  gridfinityPuzzle?: boolean;
  gridfinityPuzzleSides?: GridfinityWall[];
  gridfinityPuzzleFit?: number;
  gridfinityStrip?: GridfinityStrip;
  gridfinityLabelBack?: boolean;
  gridfinityLabelFront?: boolean;
  gridfinityLabelLeft?: boolean;
  gridfinityLabelRight?: boolean;
  gridfinityLabelBackWidth?: number;
  gridfinityLabelBackLength?: number;
  gridfinityLabelBackOffset?: number;
  gridfinityLabelFrontWidth?: number;
  gridfinityLabelFrontLength?: number;
  gridfinityLabelFrontOffset?: number;
  gridfinityLabelLeftWidth?: number;
  gridfinityLabelLeftLength?: number;
  gridfinityLabelLeftOffset?: number;
  gridfinityLabelRightWidth?: number;
  gridfinityLabelRightLength?: number;
  gridfinityLabelRightOffset?: number;
  gridfinityLabelCorner?: GridfinityLabelCorner;
  gridfinityLabelCornerSize?: number;
  /** Swappable labels (Discussion #2509): every shelf with room takes a slot for a label printed apart. */
  gridfinityLabelSwap?: boolean;
  /** Label catch (Discussion #2509): a ridge in every label slot that holds its label, the label itself unchanged. */
  gridfinityLabelCatch?: boolean;
  gridfinityLabelCatchShelf?: number;
  gridfinityLabelCatchWall?: number;
  /** Wall labels (Discussion #2509): a pocket in the outside of a wall, or a wedge outside it, for a label printed apart. */
  gridfinityLabelOutsideBack?: GridfinityLabelOutside;
  gridfinityLabelOutsideFront?: GridfinityLabelOutside;
  gridfinityLabelOutsideLeft?: GridfinityLabelOutside;
  gridfinityLabelOutsideRight?: GridfinityLabelOutside;
  gridfinityLabelWedgeAngle?: number;
  gridfinityLabelWedgePullBack?: number;
  gridfinityLabelWedgePullFront?: number;
  gridfinityLabelWedgePullLeft?: number;
  gridfinityLabelWedgePullRight?: number;
  /** A wall label's own length along its wall and width (Discussion #2509), mm; missing is the default. */
  gridfinityLabelOutsideLengthBack?: number;
  gridfinityLabelOutsideLengthFront?: number;
  gridfinityLabelOutsideLengthLeft?: number;
  gridfinityLabelOutsideLengthRight?: number;
  gridfinityLabelOutsideWidthBack?: number;
  gridfinityLabelOutsideWidthFront?: number;
  gridfinityLabelOutsideWidthLeft?: number;
  gridfinityLabelOutsideWidthRight?: number;
  gridfinityLabelBackText?: string;
  gridfinityLabelFrontText?: string;
  gridfinityLabelLeftText?: string;
  gridfinityLabelRightText?: string;
  gridfinityLabelFont?: string;
  gridfinityLabelTextSize?: number;
  gridfinityScoopBack?: boolean;
  gridfinityScoopFront?: boolean;
  gridfinityScoopLeft?: boolean;
  gridfinityScoopRight?: boolean;
  gridfinityScoopRadius?: number;
  gridfinityFloorHeight?: number;
  gridfinityOpenBack?: boolean;
  gridfinityOpenFront?: boolean;
  gridfinityOpenLeft?: boolean;
  gridfinityOpenRight?: boolean;
  gridfinityLipChamfer?: number;
  gridfinityLipStoppers?: boolean;
  gridfinityWallThickness?: number;
  gridfinityPaddingBack?: number;
  gridfinityPaddingFront?: number;
  gridfinityPaddingLeft?: number;
  gridfinityPaddingRight?: number;
  gridfinityOverhangBack?: number;
  gridfinityOverhangFront?: number;
  gridfinityOverhangLeft?: number;
  gridfinityOverhangRight?: number;
  gridfinityOverhangChamfer?: number;
  gridfinityOverhangSolid?: boolean;
  gridfinityOverhangLipOnGrid?: boolean;
  gridfinityCornerRadius?: number;
  gridfinityBinCornerRadius?: number;
  gridfinityCompartmentsX?: number;
  gridfinityCompartmentsZ?: number;
  gridfinityDividerThickness?: number;
  gridfinityDividerHeight?: number;
  gridfinityDividerPositionsX?: number[];
  gridfinityDividerPositionsZ?: number[];
  gridfinityCompartmentLabels?: GridfinityCompartmentLabel[];
  gridfinityCompartmentSplits?: GridfinityCompartmentSplit[];
  gridfinityOpenings?: GridfinityOpening[];
  gridfinityOpeningCorner?: GridfinityLabelCorner;
  gridfinityOpeningCornerSize?: number;
  gridfinityOutline?: GridfinityOutlinePoint[];
  /** The shape's mirroring, which the letters on its shelves are laid out against so they read the right way round (#1308). */
  mirrorX?: boolean;
  mirrorY?: boolean;
  mirrorZ?: boolean;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function normalizeGridfinityType(value?: string): GridfinityType {
  return value === "baseplate" || value === "tray" ? value : "bin";
}

/** Where the body's walls start (#837): on a bin's feet or a tray's rim foot, or on y = 0 for a flat tray. A baseplate's is never read. */
function gridfinityBase(type: GridfinityType, rim: boolean) {
  return type === "tray" && !rim ? 0 : GRIDFINITY_FOOT_HEIGHT;
}

/** The lowest floor, measured from the underside: the 1.2 mm floor on the feet, or on a tray's flat bottom. */
function floorMinHeight(type: GridfinityType) {
  return type === "tray" ? GRIDFINITY_FLOOR : MIN_GRIDFINITY_FLOOR_HEIGHT;
}

/** Where the label shelves and dividers stop: 0.85 mm under the top, clear of a stacked bin's feet, or at the top of a tray without the lip. */
function gridfinityDividerTop(type: GridfinityType, top: number, lip: boolean) {
  return type === "tray" && !lip ? top : top - LABEL_DROP;
}

/** A label shelf's top: the dividers' full top, or 0.4 mm lower on a tray without the lip where it carries a text, so its letters end level with the tray's top (#1501). */
function labelTop(plan: GridfinityPlan, lettered: boolean) {
  return lettered && plan.type === "tray" && !plan.lip ? plan.dividerTop - GRIDFINITY_LABEL_TEXT_HEIGHT : plan.dividerTop;
}

/** Whether a tray can take the stacking rim (Discussion #2399): a side not switched open, to carry the lip. */
export function gridfinityTrayRimFits(shape: GridfinityShapeFields) {
  return LABEL_WALLS.some((wall) => shape[GRIDFINITY_OPEN_WALL_KEYS[wall]] !== true);
}

/** Whether a tray with the rim has a side open, which Manifold takes off its closed drawing. */
export function gridfinityRimOpen(plan: GridfinityPlan) {
  return plan.rim && LABEL_WALLS.some((wall) => plan.open[wall]);
}

/** Whether a tray has the stacking rim. */
function gridfinityHasTrayRim(shape: GridfinityShapeFields) {
  return normalizeGridfinityType(shape.gridfinityType) === "tray" && shape.gridfinityTrayRim === true && gridfinityTrayRimFits(shape);
}

/**
 * The rim foot's inside from the foot's top down to the floor (Discussion #2399): the outer foot set in by the wall's
 * thickness square to it, so by t on its straight part and t sqrt 2 across its slopes, whose bends rise by t (sqrt 2 - 1).
 */
function rimInnerFoot(wallThickness: number, floor: number): GridfinityStep[] {
  const [, [straight, lower], [, upper], [, high]] = GRIDFINITY_FOOT.map(([inset, y]): GridfinityStep => [inset + wallThickness, y + wallThickness * FOOT_RISE]);
  const top: GridfinityStep = [wallThickness, high];
  // On the upper slope the inside is set in by as much again as the floor lies under the foot's top.
  if (floor > upper + FOOT_CREASE_SNAP) return [top, [wallThickness + high - floor, floor]];
  if (floor >= upper - FOOT_CREASE_SNAP) return [top, [straight, floor]];
  if (floor >= lower - FOOT_CREASE_SNAP) return [top, [straight, upper], [straight, floor]];
  return [top, [straight, upper], [straight, lower], [straight + lower - floor, floor]];
}

/** The top of a rim foot's inside, its wall's thickness times FOOT_RISE over the foot's 4.75 mm. */
function rimFootTop(wallThickness: number) {
  return GRIDFINITY_FOOT_HEIGHT + wallThickness * FOOT_RISE;
}

/** Whether a tray's floor lies in its rim foot, where the inside narrows and a compartment's floor is not rounded. */
export function gridfinityFloorInRimFoot(plan: { rim: boolean; floor: number; wallThickness: number }) {
  return plan.rim && plan.floor < rimFootTop(plan.wallThickness) - FOOT_CREASE_SNAP;
}

/** The heights where a rim foot's faces bend, outside and inside: a divider's top or a notch's bottom just off one leaves the exact body edges shorter than 0.01 mm. */
function rimFootCreases(wallThickness: number) {
  return GRIDFINITY_FOOT.slice(2).flatMap(([, y]) => [y, y + wallThickness * FOOT_RISE]);
}

/** The lowest a tray can be (#837): 3 mm, or with the stacking rim as tall as a bin of one unit. */
export function gridfinityTrayMinHeight(shape: GridfinityShapeFields) {
  return gridfinityHasTrayRim(shape) ? MIN_GRIDFINITY_TRAY_RIM_HEIGHT : MIN_GRIDFINITY_TRAY_HEIGHT;
}

/** A tray's body (#837): its width, depth and height in mm as they are, kept to the tray's limits; with the rim at least its lowest height. */
function gridfinityTraySize(shape: GridfinityShapeFields) {
  return {
    width: clampLabel(shape.width, DEFAULT_GRIDFINITY_TRAY_SIZE.width, MIN_GRIDFINITY_TRAY_SIZE, MAX_GRIDFINITY_BED_REACH),
    depth: clampLabel(shape.depth ?? shape.width, DEFAULT_GRIDFINITY_TRAY_SIZE.depth, MIN_GRIDFINITY_TRAY_SIZE, MAX_GRIDFINITY_BED_REACH),
    height: clampLabel(shape.height, DEFAULT_GRIDFINITY_TRAY_SIZE.height, gridfinityTrayMinHeight(shape), MAX_GRIDFINITY_TRAY_HEIGHT),
  };
}

/**
 * A length with what reaches past its two sides added, or taken off where given less than 0, to 0.01 mm, as the shape's
 * box is kept; a length nothing reaches past stays as it is (Discussion #2232).
 */
function gridfinitySpan(length: number, before: number, after: number) {
  return before + after !== 0 ? Math.round((length + before + after) * 100) / 100 : length;
}

/** A tray's body: its box less the reach of its wall labels' wedges (Discussion #2509), kept to the tray's limits. */
function gridfinityTrayBody(shape: GridfinityShapeFields, reach: Record<GridfinityWall, number>) {
  return gridfinityTraySize({ ...shape, width: gridfinitySpan(shape.width, -reach.left, -reach.right), depth: gridfinitySpan(shape.depth ?? shape.width, -reach.back, -reach.front) });
}

/** A tray's box: its body (gridfinityTrayBody) and outside it its wedges' reach, which the box takes in as a bin's does. */
function gridfinityTrayBox(shape: GridfinityShapeFields) {
  const reach = gridfinityLabelWedgeReach(shape);
  const body = gridfinityTrayBody(shape, reach);
  return { width: gridfinitySpan(body.width, reach.left, reach.right), depth: gridfinitySpan(body.depth, reach.back, reach.front), height: body.height };
}

function units(value: number | undefined, fallback: number, max: number) {
  return Number.isFinite(value) ? clamp(Math.round(value as number), MIN_GRIDFINITY_UNITS, max) : fallback;
}

/** The grid a size counts: 42 mm, or cells of 21 mm for a bin on the half-size grid. A baseplate is always 42. */
function gridfinityPitch(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityHalfGrid">) {
  return normalizeGridfinityType(shape.gridfinityType) === "bin" && shape.gridfinityHalfGrid === true ? GRIDFINITY_GRID / 2 : GRIDFINITY_GRID;
}

/** The side of a bin its half feet are on, across and deep, when only its edge has them (Discussion #3249). */
export type GridfinityHalfSideX = "left" | "right";
export type GridfinityHalfSideZ = "back" | "front";

export function normalizeGridfinityHalfSideX(value: unknown): GridfinityHalfSideX {
  return value === "left" ? "left" : "right";
}

export function normalizeGridfinityHalfSideZ(value: unknown): GridfinityHalfSideZ {
  return value === "back" ? "back" : "front";
}

/** A row of feet or sockets along one axis: its middle, half the grid it takes, and its magnet holes' places off that middle. */
type GridfinityLine = { at: number; half: number; holes: number[] };

/**
 * The rows along an axis of `count` units round `centre`. On the half-size grid each has one hole, towards its cell's
 * line on the 42 mm grid, as far from it as on a whole unit. With `half` (Discussion #3249) the cells are paired into whole
 * units, and an odd one is left at the grid's first or last end.
 */
function gridfinityLines(count: number, pitch: number, centre: number, half: "first" | "last" | null): GridfinityLine[] {
  const start = centre - (count * pitch) / 2;
  const whole = [-GRIDFINITY_MAGNET_OFFSET, GRIDFINITY_MAGNET_OFFSET];
  const offset = GRIDFINITY_GRID / 4 - (GRIDFINITY_GRID / 2 - GRIDFINITY_MAGNET_OFFSET);
  if (!half) return Array.from({ length: count }, (_, i) => ({ at: centre + (i - (count - 1) / 2) * pitch, half: pitch / 2, holes: pitch === GRIDFINITY_GRID ? whole : [(i % 2 === 0 ? -1 : 1) * offset] }));
  const odd = count % 2 === 1;
  const from = start + (odd && half === "first" ? pitch : 0);
  const lines = Array.from({ length: Math.floor(count / 2) }, (_, i): GridfinityLine => ({ at: from + (2 * i + 1) * pitch, half: pitch, holes: whole }));
  if (!odd) return lines;
  return half === "first" ? [{ at: start + pitch / 2, half: pitch / 2, holes: [offset] }, ...lines] : [...lines, { at: start + (count - 0.5) * pitch, half: pitch / 2, holes: [-offset] }];
}

/** A printer's bed as the Gridfinity limits read it: its width and depth in mm, or none when no printer is chosen. */
export type GridfinityBed = { width: number; depth: number } | null | undefined;

/**
 * How far a bin or tray may reach across or deep on a bed (#1917): the bed's longer side, as a box can be turned to lie
 * along it, but never less than the 252 mm of 6 units, which every bed was offered before, nor more than 504 mm. With
 * no bed it is 252 mm, as before; with "any" it is the 504 mm a drag, a file or the MCP is kept to.
 */
export function gridfinityBedReach(bed: GridfinityBed | "any") {
  if (bed === "any") return MAX_GRIDFINITY_BED_REACH;
  const side = bed ? Math.max(bed.width, bed.depth) : 0;
  return clamp(Number.isFinite(side) ? side : 0, MAX_GRIDFINITY_TRAY_SIZE, MAX_GRIDFINITY_BED_REACH);
}

/** The largest a tray can be made across or deep in the fields (#837, #1917): what the bed reaches, 252 mm without one. */
export function gridfinityTrayMax(bed: GridfinityBed) {
  return gridfinityBedReach(bed);
}

/**
 * The most units across or deep. A bin takes as many units of 42 mm, or cells of 21 mm on the half-size grid, as fit
 * the bed's reach (#1917): its box is 0.5 mm smaller than the units, so 7 units (293.5 mm) fit a 320 x 330 mm bed.
 * Without a bed that is 6, the same 251.5 mm as 12 cells. A baseplate keeps 6, or 16 on a large plate (#1061); one
 * larger than the bed is split into plates that fit it instead (#1388).
 */
export function gridfinityMaxUnits(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityHalfGrid" | "gridfinityLargePlate">, bed: GridfinityBed | "any" = null) {
  const type = normalizeGridfinityType(shape.gridfinityType);
  if (type === "baseplate") return shape.gridfinityLargePlate === true ? MAX_GRIDFINITY_LARGE_PLATE_UNITS : MAX_GRIDFINITY_UNITS;
  const pitch = gridfinityPitch(shape);
  return Math.floor((gridfinityBedReach(bed) + 2 * GRIDFINITY_CLEARANCE + 1e-9) / pitch);
}

/**
 * The grid units the size stands for: across (x), deep (z) and, for a bin,
 * high (y). The height is counted from half the lip: a bin of so many units
 * reads the same with the lip and without it, so switching the lip alone
 * keeps the units and only adds or takes off the 4.4 mm. A tray has no grid:
 * it counts as one unit each way.
 */
export function gridfinityUnits(shape: GridfinityShapeFields) {
  const type = normalizeGridfinityType(shape.gridfinityType);
  if (type === "tray") return { x: 1, z: 1, y: 1 };
  const margin = type === "bin" ? 2 * GRIDFINITY_CLEARANCE : 0;
  const pitch = gridfinityPitch(shape);
  // A bin keeps any size up to the 504 mm a drag, a file or the MCP may give it (#1917); the fields offer what the bed takes.
  const max = gridfinityMaxUnits(shape, "any");
  const padding = gridfinityGrowth(shape);
  return {
    x: units((shape.width + margin - padding.left - padding.right) / pitch, DEFAULT_GRIDFINITY_UNITS.x, max),
    z: units(((shape.depth ?? shape.width) + margin - padding.back - padding.front) / pitch, DEFAULT_GRIDFINITY_UNITS.z, max),
    y: type === "bin" ? units((shape.height - GRIDFINITY_LIP_HEIGHT / 2) / GRIDFINITY_HEIGHT_UNIT, DEFAULT_GRIDFINITY_UNITS.y, MAX_GRIDFINITY_HEIGHT_UNITS) : 1,
  };
}

/**
 * The size of a bin or baseplate of so many units; a bin on the half-size grid counts units of 21 mm, and its box
 * takes its growth in (gridfinityGrowth): a baseplate's padding, and its floor with Swallowtail (#1061) or magnet holes
 * (Discussion #2236), or a bin's overhang.
 */
export function gridfinitySize(type: GridfinityType, count: { x: number; z: number; y: number }, lip = true, pitch = GRIDFINITY_GRID, growth = NO_GRIDFINITY_PADDING, swallowtail = false, magnets = false, magnetDepth = GRIDFINITY_MAGNET_DEPTH) {
  // To 0.01 mm, as the padding is stored, so 252 + 22.98 + 22.97 is 297.95.
  if (type === "baseplate") return { width: Math.round((count.x * GRIDFINITY_GRID + growth.left + growth.right) * 100) / 100, depth: Math.round((count.z * GRIDFINITY_GRID + growth.back + growth.front) * 100) / 100, height: Math.round((GRIDFINITY_BASEPLATE_HEIGHT + gridfinityPlateFloor(swallowtail, magnets, magnetDepth)) * 100) / 100 };
  return {
    width: Math.round((count.x * pitch - 2 * GRIDFINITY_CLEARANCE + growth.left + growth.right) * 100) / 100,
    depth: Math.round((count.z * pitch - 2 * GRIDFINITY_CLEARANCE + growth.back + growth.front) * 100) / 100,
    height: count.y * GRIDFINITY_HEIGHT_UNIT + (lip ? GRIDFINITY_LIP_HEIGHT : 0),
  };
}

/**
 * The size belongs to the grid: a drag on a handle writes width, depth and
 * height directly, so they are turned back into whole units here and the box
 * sits exactly on the body again. A tray's size is free, only kept to its limits.
 */
export function gridfinityFootprintPatch(shape: GridfinityShapeFields) {
  if (normalizeGridfinityType(shape.gridfinityType) === "tray") return gridfinityTrayBox(shape);
  if (normalizeGridfinityType(shape.gridfinityType) === "baseplate" && normalizeGridfinityOutline(shape.gridfinityOutline)) return gridfinityOutlineSize(shape);
  if (gridfinityIsStrip(shape)) return gridfinityStripSize(shape);
  return gridfinitySize(normalizeGridfinityType(shape.gridfinityType), gridfinityUnits(shape), shape.gridfinityLip !== false, gridfinityPitch(shape), gridfinityGrowth(shape), shape.gridfinitySwallowtail === true, shape.gridfinityMagnets === true, plateMagnetDepth(shape));
}

/**
 * What a change of type, units, lip or grid writes to the shape: the settings
 * and the box their units make. A baseplate keeps no height units, so a
 * baseplate turned into a bin gets the default 3. A change of type or grid
 * counts the units again on the new grid, so the outline stays where it can
 * (2 whole units are 4 cells) and is rounded to the nearest units where it
 * cannot. A tray keeps the box it is given, and a baseplate turned into one
 * gets a tray's default height; a tray turned into a bin or baseplate is read
 * on the grid, its height counted in height units as a bin's, a bin up to as
 * many units as the bed takes (#1917). A large plate switched off goes back to
 * at most 6 units and keeps its padding.
 */
export function gridfinityShapePatch(shape: GridfinityShapeFields, next: { type?: GridfinityType; x?: number; z?: number; y?: number; lip?: boolean; halfGrid?: boolean; largePlate?: boolean; swallowtail?: boolean; magnets?: boolean }, bed: GridfinityBed = null) {
  const current = gridfinityUnits(shape);
  const currentType = normalizeGridfinityType(shape.gridfinityType);
  const type = next.type ?? currentType;
  const lip = next.lip ?? shape.gridfinityLip !== false;
  const halfGrid = next.halfGrid ?? shape.gridfinityHalfGrid === true;
  const largePlate = next.largePlate ?? shape.gridfinityLargePlate === true;
  const swallowtail = next.swallowtail ?? shape.gridfinitySwallowtail === true;
  const magnets = next.magnets ?? shape.gridfinityMagnets === true;
  // An outline is a baseplate's alone (#1061): a baseplate keeps it and its box, anything else drops it.
  const outlined = currentType === "baseplate" && normalizeGridfinityOutline(shape.gridfinityOutline) !== undefined;
  if (outlined && type === "baseplate") {
    return { gridfinityType: type, gridfinityLip: lip, ...(next.halfGrid !== undefined ? { gridfinityHalfGrid: halfGrid } : {}), ...(next.largePlate !== undefined ? { gridfinityLargePlate: largePlate } : {}), ...gridfinityOutlineSize({ ...shape, gridfinityLargePlate: largePlate }) };
  }
  // A padding strip (Discussion #2236) likewise keeps its box as a baseplate, its height following Swallowtail and magnets.
  const strip = gridfinityIsStrip(shape);
  if (strip && type === "baseplate") {
    return { gridfinityType: type, gridfinityLip: lip, ...(next.swallowtail !== undefined ? { gridfinitySwallowtail: swallowtail } : {}), ...(next.magnets !== undefined ? { gridfinityMagnets: magnets } : {}), ...gridfinityStripSize({ ...shape, gridfinitySwallowtail: swallowtail, gridfinityMagnets: magnets }) };
  }
  const dropBox = { ...(outlined ? { gridfinityOutline: undefined } : {}), ...(strip ? { gridfinityStrip: undefined } : {}) };
  if (type === "tray") {
    const reach = currentType === "baseplate" ? gridfinityLabelWedgeReach({ ...shape, gridfinityType: type }) : NO_GRIDFINITY_PADDING;
    const box = { width: shape.width + reach.left + reach.right, depth: (shape.depth ?? shape.width) + reach.back + reach.front, height: currentType === "baseplate" ? DEFAULT_GRIDFINITY_TRAY_SIZE.height : shape.height };
    return { gridfinityType: type, gridfinityLip: lip, ...(next.halfGrid !== undefined ? { gridfinityHalfGrid: halfGrid } : {}), ...dropBox, ...gridfinityTrayBox({ ...shape, ...box, gridfinityType: type }) };
  }
  const grid = { gridfinityType: type, gridfinityHalfGrid: halfGrid, gridfinityLargePlate: largePlate };
  const pitch = gridfinityPitch(grid);
  // A bin keeps the units it has, up to the 504 mm any bed is offered (#1917); one it becomes from another type gets
  // only as many as the printer's bed takes, 6 without one.
  const max = gridfinityMaxUnits(grid, type === currentType ? "any" : bed);
  // The current size read on the new grid as the new type, as canonicalizeShape reads a size given through the MCP.
  const margin = type === "bin" ? 2 * GRIDFINITY_CLEARANCE : 0;
  const regrid = pitch !== gridfinityPitch(shape) || currentType === "tray";
  // A padded baseplate's box is read less its padding, an overhung bin's less its overhang.
  const padding = gridfinityGrowth(shape);
  const count = {
    x: units(next.x ?? (regrid ? (shape.width + margin - padding.left - padding.right) / pitch : current.x), DEFAULT_GRIDFINITY_UNITS.x, max),
    z: units(next.z ?? (regrid ? ((shape.depth ?? shape.width) + margin - padding.back - padding.front) / pitch : current.z), DEFAULT_GRIDFINITY_UNITS.z, max),
    y: units(next.y ?? (currentType === "bin" ? current.y : currentType === "tray" ? (shape.height - GRIDFINITY_LIP_HEIGHT / 2) / GRIDFINITY_HEIGHT_UNIT : DEFAULT_GRIDFINITY_UNITS.y), DEFAULT_GRIDFINITY_UNITS.y, MAX_GRIDFINITY_HEIGHT_UNITS),
  };
  // A bin turned into a baseplate takes back the padding it kept, and a baseplate turned into a bin its overhang.
  const size = gridfinitySize(type, count, lip, pitch, gridfinityGrowth({ ...shape, ...grid }), swallowtail, magnets, plateMagnetDepth(shape));
  return { gridfinityType: type, gridfinityLip: lip, ...(next.halfGrid !== undefined ? { gridfinityHalfGrid: halfGrid } : {}), ...(next.largePlate !== undefined ? { gridfinityLargePlate: largePlate } : {}), ...(next.swallowtail !== undefined ? { gridfinitySwallowtail: swallowtail } : {}), ...(next.magnets !== undefined ? { gridfinityMagnets: magnets } : {}), ...dropBox, ...size };
}

/** Each side's padding on a baseplate (#455). */
export const GRIDFINITY_PADDING_KEYS = { back: "gridfinityPaddingBack", front: "gridfinityPaddingFront", left: "gridfinityPaddingLeft", right: "gridfinityPaddingRight" } as const;
const NO_GRIDFINITY_PADDING: Record<GridfinityWall, number> = { back: 0, front: 0, left: 0, right: 0 };

/** A side's padding as stored: none for anything but a number, at most 41 mm, rounded to 0.01 mm. */
export function normalizeGridfinityPadding(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? clamp(Math.round(value * 100) / 100, 0, MAX_GRIDFINITY_PADDING) : 0;
}

/** A baseplate's padding on each side (#455); a bin and a padding strip have none and keep the settings they are given. */
export function gridfinityPadding(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityPaddingBack" | "gridfinityPaddingFront" | "gridfinityPaddingLeft" | "gridfinityPaddingRight" | "gridfinityStrip" | "gridfinityOutline">): Record<GridfinityWall, number> {
  if (normalizeGridfinityType(shape.gridfinityType) !== "baseplate" || gridfinityIsStrip(shape)) return NO_GRIDFINITY_PADDING;
  return { back: normalizeGridfinityPadding(shape.gridfinityPaddingBack), front: normalizeGridfinityPadding(shape.gridfinityPaddingFront), left: normalizeGridfinityPadding(shape.gridfinityPaddingLeft), right: normalizeGridfinityPadding(shape.gridfinityPaddingRight) };
}

/**
 * What a change of padding writes to a baseplate: the paddings and the box
 * they make with the same units. The box takes the padding in, so a new
 * padding read against the old box would lose a unit once it passes half of one.
 */
export function gridfinityPaddingPatch(shape: GridfinityShapeFields, next: Partial<Record<GridfinityWall, unknown>>) {
  if (gridfinityIsStrip(shape)) return gridfinityStripSize(shape);
  const fields = Object.fromEntries((Object.keys(next) as GridfinityWall[]).map((wall) => [GRIDFINITY_PADDING_KEYS[wall], normalizeGridfinityPadding(next[wall])])) as Partial<Record<(typeof GRIDFINITY_PADDING_KEYS)[GridfinityWall], number>>;
  const { width, depth } = gridfinitySize("baseplate", gridfinityUnits(shape), false, GRIDFINITY_GRID, gridfinityGrowth({ ...shape, ...fields }));
  return { ...fields, width, depth };
}

/**
 * What moving all of a baseplate's padding across one direction to one side writes (Discussion #2078): that side
 * takes both sides' padding, up to 41 mm, and the other keeps what is over that. The sum is the same, so the plate
 * keeps its size and stays where it is in the drawer, and the grid moves over against the other side. None when
 * nothing would move, on a plate fitted into an outline, whose box is the outline's and not its padding's, or when
 * the move would change the plate's size: GridFlock's puzzle is only on sides without padding, so padding a puzzle
 * side, or freeing one, would take its tabs away or bring them in.
 */
export function gridfinityPaddingToSidePatch(shape: GridfinityShapeFields, wall: GridfinityWall) {
  return gridfinityPaddingKeepDrawerPatch(shape, wall, MAX_GRIDFINITY_PADDING);
}

/**
 * What a side's padding typed with Keep the drawer size writes (Discussion #2242): the opposite side gives or takes
 * the difference, so the sum, the plate's size and its place in the drawer stay as they are. Each side keeps 0 to
 * 41 mm, so a side goes only as far as the other can give or take. None when nothing would move, on a plate fitted
 * into an outline, whose box is the outline's and not its padding's, or when the move would change the plate's size:
 * GridFlock's puzzle is only on sides without padding, so padding a puzzle side, or freeing one, would take its tabs
 * away or bring them in.
 */
export function gridfinityPaddingKeepDrawerPatch(shape: GridfinityShapeFields, wall: GridfinityWall, value: number) {
  if (!Number.isFinite(value) || normalizeGridfinityOutline(shape.gridfinityOutline)) return null;
  const other = ({ back: "front", front: "back", left: "right", right: "left" } as const)[wall];
  const padding = gridfinityPadding(shape);
  const total = padding[wall] + padding[other];
  const side = normalizeGridfinityPadding(clamp(value, total - MAX_GRIDFINITY_PADDING, total));
  if (side === padding[wall]) return null;
  const now = gridfinityPaddingPatch(shape, {});
  const patch = gridfinityPaddingPatch(shape, { [wall]: side, [other]: total - side });
  return patch.width === now.width && patch.depth === now.depth ? patch : null;
}

/**
 * What switching a baseplate's GridFlock puzzle on or off, or changing its fit, writes: the fields and the box the
 * puzzle's new reach makes, and how far the box's middle moves in the plate's own frame (x across, z towards the front),
 * so the cells stay where they are and split pieces do not run into each other.
 */
export function gridfinityPuzzlePatch(shape: GridfinityShapeFields, fields: Partial<Pick<GridfinityShapeFields, "gridfinityPuzzle" | "gridfinityPuzzleFit">>) {
  const before = gridfinityGrowth(shape);
  const after = gridfinityGrowth({ ...shape, ...fields });
  const { width, depth } = gridfinitySize("baseplate", gridfinityUnits(shape), false, GRIDFINITY_GRID, after, shape.gridfinitySwallowtail === true);
  const shift = { x: (after.right - before.right - (after.left - before.left)) / 2, z: (after.front - before.front - (after.back - before.back)) / 2 };
  return { fields, width, depth, shift };
}

/** Each side's overhang on a bin. */
export const GRIDFINITY_OVERHANG_KEYS = { back: "gridfinityOverhangBack", front: "gridfinityOverhangFront", left: "gridfinityOverhangLeft", right: "gridfinityOverhangRight" } as const;

/** A side's overhang as stored: as a side's padding, none for anything but a number, at most 41 mm, to 0.01 mm. */
export function normalizeGridfinityOverhang(value: unknown) {
  return normalizeGridfinityPadding(value);
}

/** A bin's overhang on each side, from the grid line; anything else has none and keeps the settings it is given. */
export function gridfinityOverhang(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityOverhangBack" | "gridfinityOverhangFront" | "gridfinityOverhangLeft" | "gridfinityOverhangRight">): Record<GridfinityWall, number> {
  if (normalizeGridfinityType(shape.gridfinityType) !== "bin") return NO_GRIDFINITY_PADDING;
  return { back: normalizeGridfinityOverhang(shape.gridfinityOverhangBack), front: normalizeGridfinityOverhang(shape.gridfinityOverhangFront), left: normalizeGridfinityOverhang(shape.gridfinityOverhangLeft), right: normalizeGridfinityOverhang(shape.gridfinityOverhangRight) };
}

/**
 * How far the box reaches beyond the grid's whole units on each side: a baseplate's padding and how far its GridFlock
 * puzzle's tabs and fingers reach out past it (gridfinityPuzzleReach), or on a bin an overhang and the 0.25 mm clearance
 * it no longer leaves there, as the overhang is measured from the grid line, and how far a wall label's wedge stands out
 * (gridfinityLabelWedgeReach).
 */
export function gridfinityGrowth(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityPaddingBack" | "gridfinityPaddingFront" | "gridfinityPaddingLeft" | "gridfinityPaddingRight" | "gridfinityOverhangBack" | "gridfinityOverhangFront" | "gridfinityOverhangLeft" | "gridfinityOverhangRight" | "gridfinityPuzzle" | "gridfinityPuzzleSides" | "gridfinityPuzzleFit" | "gridfinityOutline" | "gridfinityLabelOutsideBack" | "gridfinityLabelOutsideFront" | "gridfinityLabelOutsideLeft" | "gridfinityLabelOutsideRight" | "gridfinityLabelWedgeAngle" | (typeof GRIDFINITY_LABEL_OUTSIDE_WIDTH_KEYS)[GridfinityWall] | "gridfinityOpenBack" | "gridfinityOpenFront" | "gridfinityOpenLeft" | "gridfinityOpenRight">): Record<GridfinityWall, number> {
  const type = normalizeGridfinityType(shape.gridfinityType);
  if (type === "baseplate") {
    const padding = gridfinityPadding(shape);
    const reach = gridfinityPuzzleReach(shape);
    return { back: padding.back + reach.back, front: padding.front + reach.front, left: padding.left + reach.left, right: padding.right + reach.right };
  }
  const grown = gridfinityOverhangGrowth(shape);
  const reach = gridfinityLabelWedgeReach(shape);
  const sum = (wall: GridfinityWall) => Math.round((grown[wall] + reach[wall]) * 100) / 100;
  return { back: sum("back"), front: sum("front"), left: sum("left"), right: sum("right") };
}

/** How far a bin's body reaches beyond the grid's whole units on each side: its overhang and the 0.25 mm clearance it no longer leaves there. */
function gridfinityOverhangGrowth(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityOverhangBack" | "gridfinityOverhangFront" | "gridfinityOverhangLeft" | "gridfinityOverhangRight">): Record<GridfinityWall, number> {
  if (normalizeGridfinityType(shape.gridfinityType) !== "bin") return NO_GRIDFINITY_PADDING;
  const sides = gridfinityOverhang(shape);
  const grow = (o: number) => (o > 0 ? Math.round((o + GRIDFINITY_CLEARANCE) * 100) / 100 : 0);
  return { back: grow(sides.back), front: grow(sides.front), left: grow(sides.left), right: grow(sides.right) };
}

/**
 * What a change of overhang writes to a bin: the overhangs and the box they make with the same units, and how far
 * the box's middle moves in the bin's own frame (x across, z towards the front), so the feet stay where they are.
 */
export function gridfinityOverhangPatch(shape: GridfinityShapeFields, next: Partial<Record<GridfinityWall, unknown>>) {
  const fields = Object.fromEntries((Object.keys(next) as GridfinityWall[]).map((wall) => [GRIDFINITY_OVERHANG_KEYS[wall], normalizeGridfinityOverhang(next[wall])])) as Partial<Record<(typeof GRIDFINITY_OVERHANG_KEYS)[GridfinityWall], number>>;
  return gridfinityBinGrowthPatch(shape, fields);
}

/**
 * The fields of a change that grows or shrinks a bin's box, with the box they make with the same units, and how far its
 * middle moves in the bin's own frame (x across, z towards the front), so the feet stay where they are.
 */
function gridfinityBinGrowthPatch<Fields extends Partial<GridfinityShapeFields>>(shape: GridfinityShapeFields, fields: Fields) {
  const before = gridfinityGrowth(shape);
  const after = gridfinityGrowth({ ...shape, ...fields });
  const shift = { x: (after.right - before.right - (after.left - before.left)) / 2, z: (after.front - before.front - (after.back - before.back)) / 2 };
  // A tray's size is free: its body keeps its size, and its box takes the wedges' new reach in.
  if (normalizeGridfinityType(shape.gridfinityType) === "tray") {
    const body = gridfinityTrayBody(shape, before);
    return { fields, width: gridfinitySpan(body.width, after.left, after.right), depth: gridfinitySpan(body.depth, after.back, after.front), shift };
  }
  const { width, depth } = gridfinitySize("bin", gridfinityUnits(shape), shape.gridfinityLip !== false, gridfinityPitch(shape), after);
  return { fields, width, depth, shift };
}

/** The largest drawer one baseplate fits (#1061): its most units, 41 mm each side and the 0.5 mm clearance. */
export function gridfinityDrawerMax(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityLargePlate">) {
  return gridfinityMaxUnits(shape) * GRIDFINITY_GRID + 2 * MAX_GRIDFINITY_PADDING + GRIDFINITY_DRAWER_CLEARANCE;
}

/** The drawer a baseplate fills (#455): its size less any GridFlock puzzle reach, plus the 0.5 mm it leaves. */
export function gridfinityDrawerSize(shape: GridfinityShapeFields) {
  const reach = gridfinityPuzzleReach(shape);
  return {
    width: Math.round((shape.width - reach.left - reach.right + GRIDFINITY_DRAWER_CLEARANCE) * 100) / 100,
    depth: Math.round(((shape.depth ?? shape.width) - reach.back - reach.front + GRIDFINITY_DRAWER_CLEARANCE) * 100) / 100,
  };
}

/**
 * What fitting a baseplate to a drawer's inside writes on one axis: as many
 * units as fit, up to 6 (16 on a large plate), and the rest split evenly into
 * the two paddings of that axis, up to 41 mm a side. A drawer that one plate
 * cannot fill gets what it can; the other axis is left as it is.
 */
export function gridfinityDrawerPatch(shape: GridfinityShapeFields, axis: "x" | "z", drawer: number) {
  const [first, second] = axis === "x" ? (["left", "right"] as const) : (["back", "front"] as const);
  // In whole hundredths, as the padding is stored, so the units and the rest are read alike.
  const unit = GRIDFINITY_GRID * 100;
  const inside = Math.round((drawer - GRIDFINITY_DRAWER_CLEARANCE) * 100);
  const count = clamp(Math.floor(inside / unit), MIN_GRIDFINITY_UNITS, gridfinityMaxUnits(shape));
  const rest = Math.max(0, inside - count * unit);
  const most = MAX_GRIDFINITY_PADDING * 100;
  // An odd hundredth goes to the first side.
  const half = Math.ceil(rest / 2);
  const sides = { [GRIDFINITY_PADDING_KEYS[first]]: Math.min(most, half) / 100, [GRIDFINITY_PADDING_KEYS[second]]: Math.min(most, rest - half) / 100 } as Partial<Record<(typeof GRIDFINITY_PADDING_KEYS)[GridfinityWall], number>>;
  const { width, depth } = gridfinitySize("baseplate", { ...gridfinityUnits(shape), [axis]: count }, false, GRIDFINITY_GRID, gridfinityGrowth({ ...shape, ...sides }));
  return { ...sides, width, depth };
}

/**
 * A whole unit of a drawer in a baseplate's padding (Discussion #2663): filling a drawer gives the plate at most 6 units, or
 * 16 with Large plate, and the rest as padding. For each axis: the units the drawer has room for, the most the plate takes,
 * the two paddings, whether the drawer may hold more and the drawer of a plate with the most units, or none. Counted from
 * the units and the padding, not the box, as a puzzle's tabs reach past the drawer's wall.
 */
export function gridfinityDrawerRoom(shape: GridfinityShapeFields) {
  // An outline plate keeps the padding it had but fills its outline.
  const padding = normalizeGridfinityOutline(shape.gridfinityOutline) ? NO_GRIDFINITY_PADDING : gridfinityPadding(shape);
  const count = gridfinityUnits(shape);
  const takes = gridfinityMaxUnits(shape);
  const drawer = takes * GRIDFINITY_GRID + GRIDFINITY_DRAWER_CLEARANCE;
  const axis = (units: number, first: number, second: number) => {
    // 41 mm on both sides, the most a drawer typed in leaves: the drawer may be larger than shown. Otherwise a whole unit of
    // padding puts 21 mm or more on one side, which takes a row of half cells.
    const clamped = first === MAX_GRIDFINITY_PADDING && second === MAX_GRIDFINITY_PADDING;
    if (first + second < GRIDFINITY_GRID || (shape.gridfinityHalfCells === true && !clamped)) return null;
    // A plate of 6 units may be a large one switched off, which keeps the padding, and perhaps on again.
    return { units: units + 1, takes, first, second, atLeast: clamped || units === MAX_GRIDFINITY_UNITS, drawer };
  };
  return { x: axis(count.x, padding.left, padding.right), z: axis(count.z, padding.back, padding.front) };
}

/** An inside narrower than this (mm) would not print: the bin is solid instead. */
const MIN_GRIDFINITY_INSIDE = 1;

/** The most points an outline keeps (#1061). */
export const MAX_GRIDFINITY_OUTLINE_POINTS = 1000;

/** Half the side of the square a socket top's 4 mm corners are centred on. */
const OUTLINE_SOCKET_HALF = GRIDFINITY_GRID / 2 - GRIDFINITY_BASEPLATE_RADIUS;

/** How many of an outline's longest straight sides along each axis the grid is tried against. */
const OUTLINE_GRID_SIDES = 8;

/** The step (mm) the grid is moved by across one cell, on each axis, in search of the place that holds the most cells. */
const OUTLINE_GRID_STEP = 2;

/** How far a cell may reach past an outline: it is kept to 0.01 mm, and a straightened curve can leave a side that much aslant. */
const OUTLINE_KEPT = 0.01;

/** How far a drawn curve may be straightened when it becomes a baseplate's outline (#1061): far below printing. */
const OUTLINE_SIMPLIFY = 0.05;

/** The largest a baseplate's outline can be on either axis (#1061): as the largest drawer one plate fits, its units and 41 mm a side. */
export function gridfinityOutlineLimit(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityHalfGrid" | "gridfinityLargePlate">) {
  return gridfinityMaxUnits(shape) * GRIDFINITY_GRID + 2 * MAX_GRIDFINITY_PADDING;
}

/** Whether an outline plate is wider or deeper than one plate without the Large plate switch takes (#1061): it keeps the switch on then. */
export function gridfinityOutlineNeedsLargePlate(shape: GridfinityShapeFields) {
  if (normalizeGridfinityType(shape.gridfinityType) !== "baseplate" || !normalizeGridfinityOutline(shape.gridfinityOutline)) return false;
  return Math.max(shape.width, shape.depth ?? shape.width) > gridfinityOutlineLimit({ ...shape, gridfinityLargePlate: false });
}

/** A baseplate's outline stretched to its box, centred on it, as a sketch body is (#1061); null for anything else. */
export function gridfinityOutlinePoints(shape: Pick<GridfinityShapeFields, "width" | "depth" | "gridfinityOutline">): GridfinityOutlinePoint[] | null {
  const outline = normalizeGridfinityOutline(shape.gridfinityOutline);
  if (!outline) return null;
  const xs = outline.map((p) => p.x);
  const zs = outline.map((p) => p.z);
  const minX = Math.min(...xs);
  const minZ = Math.min(...zs);
  const spanX = Math.max(...xs) - minX;
  const spanZ = Math.max(...zs) - minZ;
  const depth = shape.depth ?? shape.width;
  return outline.map((p) => ({ x: ((p.x - minX) / spanX - 0.5) * shape.width, z: ((p.z - minZ) / spanZ - 0.5) * depth }));
}

/**
 * The whole cells an outline holds (#1061): a cell counts when its socket's top, 42 mm square with the 4 mm corners,
 * lies inside it. The grid is tried on the outline's middle, half a cell off it, every OUTLINE_GRID_STEP across a cell,
 * and with a cell against each of its longest straight sides along x and z, as a drawer fit puts its units against the
 * drawer's sides; the place that holds the most cells wins, then the one whose borders on opposite sides are most even.
 * At most `maxUnits` across and deep.
 */
export function gridfinityOutlineCells(outline: readonly GridfinityOutlinePoint[], maxUnits: number) {
  const xs = outline.map((p) => p.x);
  const zs = outline.map((p) => p.z);
  const bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  const middle = { x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2 };
  const edges = outline.map((p, i) => {
    const q = outline[(i + 1) % outline.length];
    return { a: { u: p.x, v: p.z }, b: { u: q.x, v: q.z }, minU: Math.min(p.x, q.x), maxU: Math.max(p.x, q.x), minV: Math.min(p.z, q.z), maxV: Math.max(p.z, q.z) };
  });
  const half = GRIDFINITY_GRID / 2;
  // Each line of cells is worked out once: where the outline crosses the line through the cells' corners, and which
  // edges come within reach of them.
  const rows = new Map<number, { crossings: number[]; near: typeof edges }>();
  const row = (z: number) => {
    let found = rows.get(z);
    if (!found) {
      const at = z - OUTLINE_SOCKET_HALF;
      const crossings = edges.filter((e) => (e.a.v > at) !== (e.b.v > at)).map((e) => e.a.u + ((at - e.a.v) / (e.b.v - e.a.v)) * (e.b.u - e.a.u));
      found = { crossings, near: edges.filter((e) => e.minV < z + half && e.maxV > z - half) };
      rows.set(z, found);
    }
    return found;
  };
  const fits = (x: number, z: number) => {
    const { crossings, near } = row(z);
    // The socket's top is its straight-sided core grown by the corner radius: every edge keeps that far from the core. With a
    // corner of the core inside the outline, that puts the whole core inside it; an outline wholly within the core leaves
    // that corner outside.
    if (crossings.reduce((count, c) => count + (c > x - OUTLINE_SOCKET_HALF ? 1 : 0), 0) % 2 === 0) return false;
    const core = [{ u: x - OUTLINE_SOCKET_HALF, v: z - OUTLINE_SOCKET_HALF }, { u: x + OUTLINE_SOCKET_HALF, v: z - OUTLINE_SOCKET_HALF }, { u: x + OUTLINE_SOCKET_HALF, v: z + OUTLINE_SOCKET_HALF }, { u: x - OUTLINE_SOCKET_HALF, v: z + OUTLINE_SOCKET_HALF }];
    // An edge whose box stays off the cell's square is that far from the core already, as holePatternCenters skips it.
    return near.every((e) => e.minU >= x + half || e.maxU <= x - half
      || core.every((c, i) => segmentSegmentDistance(e.a, e.b, c, core[(i + 1) % 4]) >= GRIDFINITY_BASEPLATE_RADIUS - OUTLINE_KEPT));
  };
  // Where the grid can stand along an axis, in cells from the middle: a cell against a side lies half a cell from it,
  // on whichever side of it, which is the same place on the grid.
  const places = (along: "u" | "v", from: number) => {
    const across = along === "u" ? "v" : "u";
    const sides = edges.filter((e) => Math.abs(e.a[along] - e.b[along]) < 1e-6).sort((p, q) => Math.abs(q.a[across] - q.b[across]) - Math.abs(p.a[across] - p.b[across]));
    const steps = Array.from({ length: Math.round(GRIDFINITY_GRID / OUTLINE_GRID_STEP) }, (_, k) => (k * OUTLINE_GRID_STEP) / GRIDFINITY_GRID);
    const all = [0, 0.5, ...steps, ...sides.slice(0, OUTLINE_GRID_SIDES).map((e) => ((((e.a[along] - from) / GRIDFINITY_GRID + 0.5) % 1) + 1) % 1)];
    return all.filter((place, i) => all.findIndex((other) => Math.abs(other - place) < 1e-6 || Math.abs(Math.abs(other - place) - 1) < 1e-6) === i);
  };
  // Only lines a whole cell stands on within the outline's bounds.
  const lines = (place: number, from: number, min: number, max: number) => {
    const first = Math.ceil((min + half - OUTLINE_KEPT - from) / GRIDFINITY_GRID - place);
    const last = Math.floor((max - half + OUTLINE_KEPT - from) / GRIDFINITY_GRID - place);
    return Array.from({ length: Math.max(0, last - first + 1) }, (_, k) => from + (first + k + place) * GRIDFINITY_GRID);
  };
  let best = { cells: [] as GridfinityOutlinePoint[], off: Infinity };
  const alongZ = places("v", middle.z).map((v) => lines(v, middle.z, bounds.minZ, bounds.maxZ));
  for (const u of places("u", middle.x)) {
    const across = lines(u, middle.x, bounds.minX, bounds.maxX);
    for (const deep of alongZ) {
      let cells: GridfinityOutlinePoint[] = [];
      across.forEach((x) => deep.forEach((z) => {
        if (fits(x, z)) cells.push({ x, z });
      }));
      cells = keepRows(keepRows(cells, "x", maxUnits, middle.x), "z", maxUnits, middle.z);
      if (cells.length === 0) continue;
      // How far the cells' span sits off the outline's middle: none when opposite borders are equal.
      const span = cells.reduce((s, c) => ({ minX: Math.min(s.minX, c.x), maxX: Math.max(s.maxX, c.x), minZ: Math.min(s.minZ, c.z), maxZ: Math.max(s.maxZ, c.z) }), { minX: cells[0].x, maxX: cells[0].x, minZ: cells[0].z, maxZ: cells[0].z });
      const off = Math.abs(span.minX + span.maxX - 2 * middle.x) + Math.abs(span.minZ + span.maxZ - 2 * middle.z);
      if (cells.length > best.cells.length || (cells.length === best.cells.length && off < best.off - 1e-6)) best = { cells, off };
    }
  }
  return best.cells.sort((a, b) => a.x - b.x || a.z - b.z);
}

/** The cells of each stored outline at its last size, found once: the plan is asked for many times a draw. */
const outlineCellsAtSize = new WeakMap<readonly GridfinityOutlinePoint[], { key: string; cells: readonly GridfinityOutlinePoint[] }>();

function cachedOutlineCells(shape: GridfinityShapeFields, stored: readonly GridfinityOutlinePoint[], outline: readonly GridfinityOutlinePoint[]) {
  const maxUnits = gridfinityMaxUnits(shape);
  const key = `${shape.width} ${shape.depth ?? shape.width} ${maxUnits}`;
  const found = outlineCellsAtSize.get(stored);
  if (found?.key === key) return found.cells;
  const cells = gridfinityOutlineCells(outline, maxUnits);
  outlineCellsAtSize.set(stored, { key, cells });
  return cells;
}

/** The cells in at most `max` neighbouring lines along an axis: the run holding the most, then the one nearest the middle. */
function keepRows(cells: GridfinityOutlinePoint[], axis: "x" | "z", max: number, middle: number) {
  const lines = [...new Set(cells.map((c) => c[axis]))].sort((a, b) => a - b);
  if (lines.length <= max) return cells;
  let kept = cells;
  let best = { count: -1, off: Infinity };
  for (let start = lines[0]; start <= lines[lines.length - 1] - (max - 1) * GRIDFINITY_GRID + 1e-6; start += GRIDFINITY_GRID) {
    const run = cells.filter((c) => c[axis] > start - 1e-6 && c[axis] < start + (max - 1) * GRIDFINITY_GRID + 1e-6);
    const off = Math.abs(start + ((max - 1) * GRIDFINITY_GRID) / 2 - middle);
    if (run.length > best.count || (run.length === best.count && off < best.off - 1e-6)) {
      kept = run;
      best = { count: run.length, off };
    }
  }
  return kept;
}

/** An outline plate's box (#1061): as it is, within the largest outline and the smallest tray. */
function gridfinityOutlineSize(shape: GridfinityShapeFields) {
  const limit = gridfinityOutlineLimit(shape);
  return {
    width: clampLabel(shape.width, limit, MIN_GRIDFINITY_TRAY_SIZE, limit),
    depth: clampLabel(shape.depth ?? shape.width, limit, MIN_GRIDFINITY_TRAY_SIZE, limit),
    height: GRIDFINITY_BASEPLATE_HEIGHT,
  };
}

/**
 * A strip of a split plate's padding (Discussion #2236): for each side, where along it its pockets or clip notches sit,
 * in mm from its middle, as the parts next to it have theirs.
 */
export type GridfinityStrip = Partial<Record<GridfinityWall, number[]>>;

/** A padding strip as stored: the four sides' places as finite numbers to 0.001 mm, as a cell's middle can lie on half a hundredth, in order, each once; undefined for anything but an object. */
export function normalizeGridfinityStrip(value: unknown): GridfinityStrip | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const given = value as Record<string, unknown>;
  const strip: GridfinityStrip = {};
  PUZZLE_SIDES.forEach((side) => {
    const places = given[side];
    if (!Array.isArray(places)) return;
    const kept = [...new Set(places.filter((v): v is number => typeof v === "number" && Number.isFinite(v)).map((v) => Math.round(v * 1000) / 1000))].sort((a, b) => a - b);
    if (kept.length > 0) strip[side] = kept;
  });
  return strip;
}

export function gridfinityStripsEqual(a: GridfinityStrip | undefined, b: GridfinityStrip | undefined) {
  if (a === b) return true;
  if (!a || !b) return false;
  return PUZZLE_SIDES.every((side) => (a[side] ?? []).join() === (b[side] ?? []).join());
}

/** Whether a shape is a padding strip: a baseplate with its joins listed and no outline. */
function gridfinityIsStrip(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityStrip" | "gridfinityOutline">) {
  return normalizeGridfinityType(shape.gridfinityType) === "baseplate" && shape.gridfinityStrip !== undefined && !normalizeGridfinityOutline(shape.gridfinityOutline);
}

/** The longest a padding strip can be: a large plate's grid and the most padding at both its ends. */
const MAX_GRIDFINITY_STRIP_LENGTH = MAX_GRIDFINITY_LARGE_PLATE_UNITS * GRIDFINITY_GRID + 2 * MAX_GRIDFINITY_PADDING;

/** A padding strip's box: its size in mm as it is, within 1 mm and the longest strip, and the plate's height with its floor. */
function gridfinityStripSize(shape: GridfinityShapeFields) {
  const size = (value: number | undefined) => Math.round(clampLabel(value, MAX_GRIDFINITY_PADDING, 1, MAX_GRIDFINITY_STRIP_LENGTH) * 100) / 100;
  return { width: size(shape.width), depth: size(shape.depth ?? shape.width), height: Math.round((GRIDFINITY_BASEPLATE_HEIGHT + gridfinityPlateFloor(shape.gridfinitySwallowtail === true, shape.gridfinityMagnets === true, plateMagnetDepth(shape))) * 100) / 100 };
}

/** Twice the area an outline encloses, positive when it runs from x towards z. */
function outlineArea(points: readonly GridfinityOutlinePoint[]) {
  return points.reduce((sum, p, i) => sum + p.x * points[(i + 1) % points.length].z - points[(i + 1) % points.length].x * p.z, 0);
}

/**
 * A baseplate's outline from the closed loops drawn for it (#1061), in the plate's own frame: what they enclose set in
 * by half the drawer clearance, as a drawer fit leaves 0.5 mm in all, with curves straightened to within
 * OUTLINE_SIMPLIFY. Holes in it are filled; several separate areas, or none left, are refused.
 */
export function gridfinityOutlineFromLoops(runtime: ManifoldToplevel, loops: ReadonlyArray<readonly GridfinityOutlinePoint[]>): { points: GridfinityOutlinePoint[] } | { error: "empty" | "several" } {
  if (loops.length === 0) return { error: "empty" };
  const made: Array<{ delete: () => void }> = [];
  const keep = <T extends { delete: () => void }>(value: T) => {
    made.push(value);
    return value;
  };
  try {
    const region = keep(new runtime.CrossSection(loops.map((loop) => loop.map((p): [number, number] => [p.x, p.z])), "EvenOdd"));
    const inset = keep(keep(region.offset(-GRIDFINITY_DRAWER_CLEARANCE / 2, "Miter", 2, 48)).simplify(OUTLINE_SIMPLIFY));
    // Manifold gives outer rings one way round and holes the other.
    const outer = inset.toPolygons().map((ring) => ring.map(([x, z]) => ({ x, z }))).filter((ring) => outlineArea(ring) > 1e-9);
    if (outer.length === 0) return { error: "empty" };
    if (outer.length > 1) return { error: "several" };
    return { points: outer[0] };
  } finally {
    new Set(made).forEach((value) => freeManifold(value));
  }
}

/**
 * What fitting a baseplate into an outline writes (#1061), from the outline in the plate's own frame: the outline
 * centred on its bounds and the box they make, and where their middle is, to move the plate there. Refused when the
 * points make no outline or more than a plate keeps, or when it is larger on either axis than one plate takes or
 * smaller than a plate can be.
 */
export function gridfinityOutlineFit(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityHalfGrid" | "gridfinityLargePlate">, points: readonly unknown[]) {
  if (points.length > MAX_GRIDFINITY_OUTLINE_POINTS) return { error: "complex" as const, limit: MAX_GRIDFINITY_OUTLINE_POINTS };
  const outline = normalizeGridfinityOutline(points);
  // An outline crossing itself encloses no one area, and the exact body could not be built from it.
  if (!outline || findSketchOutlineIntersection([outline.map((p) => ({ x: p.x, y: p.z }))])) return { error: "points" as const };
  const xs = outline.map((p) => p.x);
  const zs = outline.map((p) => p.z);
  // The middle to 0.01 mm, so the outline moved onto it keeps the points it was checked with.
  const centre = { x: Math.round((Math.min(...xs) + Math.max(...xs)) * 50) / 100, z: Math.round((Math.min(...zs) + Math.max(...zs)) * 50) / 100 };
  const width = Math.round((Math.max(...xs) - Math.min(...xs)) * 100) / 100;
  const depth = Math.round((Math.max(...zs) - Math.min(...zs)) * 100) / 100;
  const limit = gridfinityOutlineLimit(shape);
  if (width > limit || depth > limit) {
    // How large it could be with the Large plate switch, when that would take it.
    const large = gridfinityOutlineLimit({ ...shape, gridfinityLargePlate: true });
    return { error: "size" as const, limit, ...(large > limit && Math.max(width, depth) <= large ? { large } : {}) };
  }
  // A plate cannot be smaller, and stretched to its box it would be larger than the outline.
  if (width < MIN_GRIDFINITY_TRAY_SIZE || depth < MIN_GRIDFINITY_TRAY_SIZE) return { error: "small" as const, limit: MIN_GRIDFINITY_TRAY_SIZE };
  return { patch: { gridfinityOutline: outline.map((p) => ({ x: Math.round((p.x - centre.x) * 100) / 100, z: Math.round((p.z - centre.z) * 100) / 100 })), width, depth }, centre };
}

type GridfinityPlacement = Pick<WorkplaneShape, "x" | "z" | "rotation" | "rotationX" | "rotationZ" | "mirrorX" | "mirrorY" | "mirrorZ">;

/** Whether a baseplate lies flat on the workplane, so a drawing can be read in its frame (#1061): not tipped over or upside down. */
export function gridfinityPlateFlat(plate: GridfinityPlacement) {
  return Math.abs(plate.rotationX ?? 0) <= 1e-9 && Math.abs(plate.rotationZ ?? 0) <= 1e-9 && !plate.mirrorY;
}

/**
 * Loops seen from above, in the workplane's x and z, in the frame of a baseplate lying flat (#1061): less its place,
 * turned back and mirrored as it is drawn (the mirror is its scale, under its turn).
 */
export function gridfinityOutlineToPlate(loops: ReadonlyArray<readonly GridfinityOutlinePoint[]>, plate: GridfinityPlacement) {
  const angle = THREE.MathUtils.degToRad(-plate.rotation);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return loops.map((loop) => loop.map((p) => {
    const dx = p.x - plate.x;
    const dz = p.z - plate.z;
    return { x: (dx * cos + dz * sin) * (plate.mirrorX ? -1 : 1), z: (-dx * sin + dz * cos) * (plate.mirrorZ ? -1 : 1) };
  }));
}

/** A point of a baseplate's own frame on the workplane (#1061), the other way from gridfinityOutlineToPlate. */
export function gridfinityPlateToWorld(point: GridfinityOutlinePoint, plate: GridfinityPlacement) {
  const angle = THREE.MathUtils.degToRad(plate.rotation);
  const x = point.x * (plate.mirrorX ? -1 : 1);
  const z = point.z * (plate.mirrorZ ? -1 : 1);
  return { x: plate.x + x * Math.cos(angle) + z * Math.sin(angle), z: plate.z - x * Math.sin(angle) + z * Math.cos(angle) };
}

/** What taking a baseplate's outline away writes (#1061): the plate fitted to its box as a drawer, on each axis. */
export function gridfinityOutlineRemovalPatch(shape: GridfinityShapeFields) {
  const plain = { ...shape, gridfinityOutline: undefined };
  const across = gridfinityDrawerPatch(plain, "x", plain.width + GRIDFINITY_DRAWER_CLEARANCE);
  const deep = gridfinityDrawerPatch({ ...plain, ...across }, "z", (shape.depth ?? shape.width) + GRIDFINITY_DRAWER_CLEARANCE);
  return { gridfinityOutline: undefined, ...across, ...deep };
}

/**
 * How a bin's overhang is built: grown, the bin's box taking it in so the walls, the lip and the inside reach out with
 * it; or as a solid ring around the bin without it, for a solid overhang or a lip kept on the grid. `offset` is where
 * the ring's bin stands in the box, `ringTop` how high the ring goes, `chamfer` the underside's rise at the outer wall,
 * the same on every side, each side sloping up to it from its foot line, and `chamferMax` the most it may rise.
 */
export type GridfinityOverhangPlan = {
  mode: "grown" | "ring";
  sides: Record<GridfinityWall, number>;
  growth: Record<GridfinityWall, number>;
  outer: { width: number; depth: number };
  offset: { x: number; z: number };
  chamfer: number;
  chamferMax: number;
  ringTop: number;
};

/** How a chamfered side slopes: from its foot line straight up `rise` over the feet's top at the outer wall, `reach` out. */
function overhangChamferSide(overhang: { chamfer: number; growth: Record<GridfinityWall, number> }, side: GridfinityWall) {
  const reach = overhang.growth[side];
  return { rise: overhang.chamfer, reach, slope: overhang.chamfer / reach };
}

/** How much of a solid overhang's outer wall stays under its top, over the chamfer at its highest (mm). */
const OVERHANG_CHAMFER_EDGE = 0.6;

const NO_OVERHANG_FIELDS = { gridfinityOverhangBack: 0, gridfinityOverhangFront: 0, gridfinityOverhangLeft: 0, gridfinityOverhangRight: 0 };
/** A bin's wedges taken out: the bin planned on its own box counts its units without their reach. */
const NO_LABEL_WEDGE_FIELDS = { gridfinityLabelOutsideBack: undefined, gridfinityLabelOutsideFront: undefined, gridfinityLabelOutsideLeft: undefined, gridfinityLabelOutsideRight: undefined };

/** A chamfer's rise as stored: none for anything but a number, at least 0, to 0.01 mm. The plan keeps it to its room. */
function overhangChamferValue(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.round(value * 100) / 100) : 0;
}

/**
 * The highest a hollow overhang's underside rises (mm): the height over the feet less two floors, so a wall and a floor
 * stay above it; a solid one's, to OVERHANG_CHAMFER_EDGE under its top at the outer wall.
 */
function overhangChamferRoom(plan: { top: number; base: number }, wallTop: number | null) {
  const room = wallTop === null ? plan.top - plan.base - 2 * GRIDFINITY_FLOOR : wallTop - plan.base - OVERHANG_CHAMFER_EDGE;
  return Math.max(0, Math.floor(room * 100 + 1e-6) / 100);
}

/** Everything the body is built from, in the shape's own frame: x across, z deep, y up from 0, centred on x and z. */
export function gridfinityPlan(shape: GridfinityShapeFields) {
  const type = normalizeGridfinityType(shape.gridfinityType);
  const sides = gridfinityOverhang(shape);
  if (type !== "bin" || !LABEL_WALLS.some((wall) => sides[wall] > 0)) return { ...gridfinityPlanOf(shape), overhang: null as GridfinityOverhangPlan | null };
  const growth = gridfinityOverhangGrowth(shape);
  const grown = gridfinityPlanOf(shape);
  // Keep the lip on the grid asks nothing of a bin without a lip.
  const lipOnGrid = shape.gridfinityOverhangLipOnGrid === true && grown.lip;
  const ring = shape.gridfinityOverhangSolid === true || lipOnGrid;
  const outer = { width: grown.size.width, depth: grown.size.depth };
  const middle = { x: (growth.left - growth.right) / 2, z: (growth.back - growth.front) / 2 };
  // A solid overhang with the lip on the wider outline is flat OVERHANG_RING_TRIM under the lip's peak (its sharp edge,
  // or the inner edge of its chamfer), and the lip's edge is trimmed to it, so the two are flush and nothing stands above.
  const capped = !lipOnGrid && grown.lip;
  const ringTop = capped ? Math.floor((grown.top + GRIDFINITY_LIP_HEIGHT - grown.lipChamfer * Math.SQRT1_2 - OVERHANG_RING_TRIM) * 100 + 1e-6) / 100 : grown.top;
  // At the outer wall a solid overhang is as high as its top, or lower by the lip's chamfer run on round its edge.
  const wallTop = !ring ? null : capped && grown.lipChamfer > 0 ? Math.min(ringTop, grown.top + GRIDFINITY_LIP_HEIGHT - grown.lipChamfer - OVERHANG_RING_TRIM) : ringTop;
  const chamferMax = overhangChamferRoom(grown, wallTop);
  const chamfer = Math.min(overhangChamferValue(shape.gridfinityOverhangChamfer), chamferMax);
  const overhang: GridfinityOverhangPlan = { mode: ring ? "ring" : "grown", sides, growth, outer, offset: ring ? middle : { x: 0, z: 0 }, chamfer, chamferMax, ringTop };
  if (!ring) return { ...grown, overhang };
  // The bin without its overhang, in the middle of its own plan: everything inside it is built from that plan, and
  // the body is moved by the offset and the ring joined to it. Its wall labels' wedges reach out of the whole box, as
  // planned with the overhang.
  const count = gridfinityUnits(shape);
  const box = gridfinitySize("bin", count, grown.lip, grown.pitch);
  return { ...gridfinityPlanOf({ ...shape, ...NO_OVERHANG_FIELDS, ...NO_LABEL_WEDGE_FIELDS, width: box.width, depth: box.depth }), box: grown.box, offset: grown.offset, overhang };
}

function gridfinityPlanOf(shape: GridfinityShapeFields) {
  const type = normalizeGridfinityType(shape.gridfinityType);
  // A baseplate fitted into an outline (#1061) has whole cells inside it and no padding: the rest of it is solid.
  const outline = type === "baseplate" ? gridfinityOutlinePoints(shape) : null;
  const outlineCells = outline && shape.gridfinityOutline ? cachedOutlineCells(shape, shape.gridfinityOutline, outline) : [];
  // A strip of a split plate's padding (Discussion #2236) has no cells: its size is its own, its joins where the parts next to it have theirs.
  const strip = gridfinityIsStrip(shape) ? normalizeGridfinityStrip(shape.gridfinityStrip) ?? null : null;
  const count = outline ? { x: new Set(outlineCells.map((c) => c.x)).size, z: new Set(outlineCells.map((c) => c.z)).size, y: 1 } : gridfinityUnits(shape);
  // A tray with the stacking rim (Discussion #2399) has the bin's lip and stands on a foot.
  const rim = gridfinityHasTrayRim(shape);
  const lip = rim || (type === "bin" && shape.gridfinityLip !== false);
  const magnets = (type === "bin" || (type === "baseplate" && !outline)) && Boolean(shape.gridfinityMagnets);
  const magnet = gridfinityMagnetHole(shape, type);
  const pitch = gridfinityPitch(shape);
  const padding = outline ? NO_GRIDFINITY_PADDING : gridfinityPadding(shape);
  // A baseplate's padding or a bin's overhang (#455): the box takes it in, and the grid moves away from it. A
  // baseplate's body takes only its padding, a bin's only its overhang: a puzzle's reach and a wall label's wedge lie
  // outside the body, in the box (below).
  const growth = outline ? NO_GRIDFINITY_PADDING : type === "baseplate" ? padding : gridfinityOverhangGrowth(shape);
  const tray = type === "tray";
  // Swallowtail (#1061) on a grid baseplate: an outline plate is one piece for the whole drawer.
  const swallowtail = type === "baseplate" && !outline && shape.gridfinitySwallowtail === true;
  // What reaches out of the body into the box: a plate's puzzle tabs, or a bin's or a tray's wall label wedges (Discussion
  // #2509). A tray's box takes them in, so its body is the box less their reach.
  const outReach = type !== "baseplate" ? gridfinityLabelWedgeReach(shape) : gridfinityPuzzleReach(shape);
  const size = tray ? gridfinityTrayBody(shape, outReach) : outline ? gridfinityOutlineSize(shape) : strip ? gridfinityStripSize(shape) : gridfinitySize(type, count, lip, pitch, growth, swallowtail, magnets, magnet.depth);
  // The grid moves away from the padded or overhung sides: its middle is half the difference off the box's.
  const centre = { x: (growth.left - growth.right) / 2, z: (growth.back - growth.front) / 2 };
  const halfAtEdge = type === "bin" && pitch !== GRIDFINITY_GRID && shape.gridfinityHalfAtEdge === true;
  const columns = gridfinityLines(count.x, pitch, centre.x, !halfAtEdge ? null : normalizeGridfinityHalfSideX(shape.gridfinityHalfAtEdgeX) === "left" ? "first" : "last");
  const rows = gridfinityLines(count.z, pitch, centre.z, !halfAtEdge ? null : normalizeGridfinityHalfSideZ(shape.gridfinityHalfAtEdgeZ) === "back" ? "first" : "last");
  // A tray stands on a flat bottom, with no grid of feet under it. hx and hz are half the grid a cell takes.
  const cells: Array<{ x: number; z: number; i: number; j: number; hx: number; hz: number }> = [];
  if (outline) {
    const first = { x: Math.min(...outlineCells.map((c) => c.x)), z: Math.min(...outlineCells.map((c) => c.z)) };
    outlineCells.forEach((c) => cells.push({ ...c, i: Math.round((c.x - first.x) / pitch), j: Math.round((c.z - first.z) / pitch), hx: pitch / 2, hz: pitch / 2 }));
  } else if (!tray && !strip) {
    columns.forEach((column, i) => rows.forEach((row, j) => cells.push({ i, j, x: column.at, z: row.at, hx: column.half, hz: row.half })));
  }
  // Half cells (Discussion #2078): not on an outline plate.
  const halved = type === "baseplate" && !outline && !strip && shape.gridfinityHalfCells === true;
  // A Swallowtail pocket at the middle of each cell's side on a side of the plate without padding (#1061), or whose row of
  // half cells reaches it (Discussion #2236).
  const joins = (side: GridfinityWall) => padding[side] === 0 || (halved && padding[side] === HALF_CELL);
  const sideMiddles: GridfinityPocket[] = [];
  // Clip notches at the same places, for ostat's wall clips: not on an outline plate either.
  const clipNotches = type === "baseplate" && !outline && shape.gridfinityClipNotches === true;
  if (swallowtail || clipNotches) {
    cells.forEach((c) => {
      if (c.j === 0 && joins("back")) sideMiddles.push({ side: "back", x: c.x, z: -size.depth / 2 });
      if (c.j === count.z - 1 && joins("front")) sideMiddles.push({ side: "front", x: c.x, z: size.depth / 2 });
      if (c.i === 0 && joins("left")) sideMiddles.push({ side: "left", x: -size.width / 2, z: c.z });
      if (c.i === count.x - 1 && joins("right")) sideMiddles.push({ side: "right", x: size.width / 2, z: c.z });
    });
    if (strip) {
      (["back", "front"] as const).forEach((side) => strip[side]?.forEach((x) => sideMiddles.push({ side, x, z: (side === "back" ? -1 : 1) * size.depth / 2 })));
      (["left", "right"] as const).forEach((side) => strip[side]?.forEach((z) => sideMiddles.push({ side, x: (side === "left" ? -1 : 1) * size.width / 2, z })));
    }
  }
  // Corner pockets only (Discussion #1859): only under the first and last cell of each side, whose x or z the pockets copy
  // exactly; a side one cell long keeps its one. The clips stay at every cell. A strip has the pockets its neighbours left.
  const ends = [cells[0], cells[cells.length - 1]];
  const pockets = !swallowtail ? [] : shape.gridfinitySwallowtailCorners !== true || strip ? sideMiddles
    : sideMiddles.filter(({ side, x, z }) => ends.some((cell) => (side === "back" || side === "front" ? cell.x === x : cell.z === z)));
  const clips = clipNotches ? sideMiddles : [];
  const halfCells: GridfinityOutlinePoint[] = [];
  if (halved) {
    const grid = { left: centre.x - (count.x * pitch) / 2, right: centre.x + (count.x * pitch) / 2, back: centre.z - (count.z * pitch) / 2, front: centre.z + (count.z * pitch) / 2 };
    const row = { back: grid.back - HALF_CELL / 2, front: grid.front + HALF_CELL / 2, left: grid.left - HALF_CELL / 2, right: grid.right + HALF_CELL / 2 };
    const along = (from: number, units: number) => Array.from({ length: 2 * units }, (_, k) => from + HALF_CELL / 2 + k * HALF_CELL);
    const across = [...(padding.left >= HALF_CELL ? [row.left] : []), ...along(grid.left, count.x), ...(padding.right >= HALF_CELL ? [row.right] : [])];
    (["back", "front"] as const).forEach((side) => { if (padding[side] >= HALF_CELL) across.forEach((x) => halfCells.push({ x, z: row[side] })); });
    (["left", "right"] as const).forEach((side) => { if (padding[side] >= HALF_CELL) along(grid.back, count.z).forEach((z) => halfCells.push({ x: row[side], z })); });
  }
  // A half cell of a plate with magnets has one hole, where a whole cell's would be if the grid went on into the padding:
  // of the two holes of the unit it would lie in, on each axis the one inside it (Discussion #2236).
  const unitHole = (v: number, first: number) => {
    const middle = first + Math.round((v - first) / pitch) * pitch;
    return middle + Math.sign(v - middle) * GRIDFINITY_MAGNET_OFFSET;
  };
  const magnetHoles = magnets
    ? [
        ...cells.flatMap((cell) => columns[cell.i].holes.flatMap((x) => rows[cell.j].holes.map((z) => ({ x: cell.x + x, z: cell.z + z })))),
        ...halfCells.map((cell) => ({ x: unitHole(cell.x, cells[0].x), z: unitHole(cell.z, cells[0].z) })),
      ]
    : [];
  const top = tray ? size.height - (rim ? GRIDFINITY_LIP_HEIGHT : 0) : count.y * GRIDFINITY_HEIGHT_UNIT;
  const base = gridfinityBase(type, rim);
  const dividerTop = gridfinityDividerTop(type, top, lip);
  // The wall's inside face, set in from the outline; the outside never changes. Walls that leave an inside narrower
  // than MIN_GRIDFINITY_INSIDE make the bin solid: the floor goes up to the highest a stacked bin clears.
  // A bin open on every side has no wall to set, nor walls left to meet; a side opened only partly keeps one (#455).
  const openings = normalizeGridfinityOpenings(shape.gridfinityOpenings) ?? [];
  // To 0.01 mm: a chamfer of a millionth of a millimetre left the exact body's cut with no solid.
  const lipChamfer = lip ? Math.round(clampLabel(shape.gridfinityLipChamfer, 0, 0, MAX_GRIDFINITY_LIP_CHAMFER) * 100) / 100 : 0;
  const closedSide = LABEL_WALLS.some((wall) => shape[GRIDFINITY_OPEN_WALL_KEYS[wall]] !== true);
  const walled = closedSide || partlyOpen(shape, { type, rim, top, lip, size, openings, lipChamfer });
  const wallThickness = type !== "baseplate" && walled ? clampLabel(shape.gridfinityWallThickness, DEFAULT_GRIDFINITY_WALL_THICKNESS, MIN_GRIDFINITY_WALL_THICKNESS, wallMaxThickness(size, rim)) : DEFAULT_GRIDFINITY_WALL_THICKNESS;
  // Only a side switched shut makes walls meet: a bin switched open on all four sides never goes solid, as a wall too
  // thick for its opening leaves that side open in full.
  const solid = type !== "baseplate" && closedSide && Math.min(size.width, size.depth) / 2 - wallThickness < MIN_GRIDFINITY_INSIDE / 2;
  const setFloor = solid ? floorMaxHeight({ type, top, lip, wallThickness }) : floorHeight(shape.gridfinityFloorHeight, { type, top, lip, wallThickness });
  // A floor this close to a bend of a rim foot's outside lies on it, or the exact body has edges shorter than 0.01 mm there.
  const floor = rim ? GRIDFINITY_FOOT.slice(2).map(([, y]) => y).find((y) => Math.abs(setFloor - y) < FOOT_CREASE_SNAP) ?? setFloor : setFloor;
  // Any bin but a solid block can be open on a side (#682), with no wall there above the floor.
  const fits = openFits({ type, top, lip, floor });
  // A side switched open is open in full, or partly with a notch cut out of its wall (#455); shelves and scoops follow the switch.
  const switched = Object.fromEntries(LABEL_WALLS.map((wall) => [wall, fits && shape[GRIDFINITY_OPEN_WALL_KEYS[wall]] === true])) as Record<GridfinityWall, boolean>;
  // The dividers' top as set (#1560), at their full top where it is not or no dividers are built, so a height kept on
  // it moves no notch. It looks at the stored counts and whether 6 mm compartments fit, since the built ones come from this plan.
  const thickness = gridfinityDividerThickness(shape);
  const divided = ([["gridfinityCompartmentsX", size.width], ["gridfinityCompartmentsZ", size.depth]] as const).some(([key, length]) => Number.isFinite(shape[key]) && Math.round(shape[key] as number) > 1 && compartmentsFit(length - 2 * wallThickness, thickness) > 1);
  const setTop = divided ? gridfinityDividerHeightTop(shape.gridfinityDividerHeight, floor, dividerTop) : dividerTop;
  // A tray's shelves with a text stand 0.4 mm lower (#1501), so their top and land are creases too.
  // With swappable labels (Discussion #2509) the shelves' front strip may be deeper.
  const lands = shape.gridfinityLabelSwap === true ? [LABEL_LAND, LABEL_SWAP_LAND] : [LABEL_LAND];
  const lettered = tray && !lip && gridfinityLabelTextGiven(shape) ? [dividerTop - GRIDFINITY_LABEL_TEXT_HEIGHT, ...lands.map((land) => dividerTop - GRIDFINITY_LABEL_TEXT_HEIGHT - land)] : [];
  const dividerHeightTop = [...lands.map((land) => dividerTop - land), ...(lip ? [top - (LIP[0][0] - wallThickness)] : []), ...lettered, ...(rim ? rimFootCreases(wallThickness) : [])].find((y) => setTop < dividerTop && y - floor >= MIN_GRIDFINITY_DIVIDER_HEIGHT - 1e-9 && Math.abs(setTop - y) < DIVIDER_CREASE_SNAP) ?? setTop;
  const { open, notches } = openingStates({ switched, openings, size, rim, top, dividerTop, dividerHeightTop, lip, floor, wallThickness, lipChamfer, solid });
  // Every inner floor edge is rounded as much as the inner corners (Discussion #2766), a finger scoop being the rounding
  // made large on its wall; not on a floor in a rim foot, nor without room for the rounding up to the highest floor, which
  // also leaves out a baseplate and a solid or filled bin.
  const innerRadius = gridfinityInnerRadius(wallThickness);
  const floorRounding = !gridfinityFloorInRimFoot({ rim, floor, wallThickness }) && floorMaxHeight({ type, top, lip, wallThickness }) - floor - innerRadius >= FLOOR_SNAP - 1e-9 ? innerRadius : 0;
  // The notches' corners, seen from outside the wall: each takes as much of the size as it has room for (gridfinityOpeningCorners).
  const openingCorner: GridfinityLabelCorner = shape.gridfinityOpeningCorner === "chamfer" ? "chamfer" : DEFAULT_GRIDFINITY_LABEL_CORNER;
  const openingCornerSize = Math.round(clampLabel(shape.gridfinityOpeningCornerSize, 0, 0, MAX_GRIDFINITY_LABEL_CORNER_SIZE) * 100) / 100;
  // The baseplate's outer corners (#856), to 0.01 mm; within CORNER_SNAP of 4 they are built as 4. A bin's and a tray's stay 3.75.
  const setRadius = Math.round(clampLabel(shape.gridfinityCornerRadius, GRIDFINITY_BASEPLATE_RADIUS, 0, GRIDFINITY_BASEPLATE_RADIUS) * 100) / 100;
  const cornerRadius = type !== "baseplate" ? GRIDFINITY_BIN_RADIUS : GRIDFINITY_BASEPLATE_RADIUS - setRadius < CORNER_SNAP ? GRIDFINITY_BASEPLATE_RADIUS : setRadius;
  // A bin's outer wall above the feet (#856), to 0.01 mm; within CORNER_SNAP of 3.75 it is built as 3.75. Anything else's wall is its outline.
  const setWallRadius = Math.round(clampLabel(shape.gridfinityBinCornerRadius, GRIDFINITY_BIN_RADIUS, 0, GRIDFINITY_BIN_RADIUS) * 100) / 100;
  const wallRadius = type !== "bin" || GRIDFINITY_BIN_RADIUS - setWallRadius < CORNER_SNAP ? cornerRadius : setWallRadius;
  // A bin filled to the lip's top (#1126) has no lip edge left to chamfer.
  const filled = lip && floor === top + GRIDFINITY_LIP_HEIGHT;
  // The GridFlock puzzle's sides, its fit, and the box round the body and its tabs, the body set off in it.
  const puzzle = gridfinityPuzzleSides(shape);
  const puzzleFit = gridfinityPuzzleFit(shape);
  const box = { width: gridfinitySpan(size.width, outReach.left, outReach.right), depth: gridfinitySpan(size.depth, outReach.back, outReach.front) };
  const offset = { x: (outReach.left - outReach.right) / 2, z: (outReach.back - outReach.front) / 2 };
  // A strip's sides with joins meet the next strip or plate, so the corners beside them are square; the drawer's keep their rounding.
  const stripJoined = strip ? Object.fromEntries(PUZZLE_SIDES.map((side) => [side, strip[side] !== undefined])) as Record<GridfinityWall, boolean> : null;
  return { type, rim, count, lip, magnets, strip, stripJoined, magnet, plateFloor: type === "baseplate" ? gridfinityPlateFloor(swallowtail, magnets, magnet.depth) : 0, halfGrid: pitch !== GRIDFINITY_GRID, halfAtEdge, columns, rows, largePlate: type === "baseplate" && shape.gridfinityLargePlate === true, swallowtail, pockets, clipNotches, clips, halfCells, puzzle, puzzleFit, box, offset, pitch, size, cells, outline, magnetHoles, top, base, dividerTop, dividerHeightTop, floor, floorRounding, open, switched, notches, openingCorner, openingCornerSize, padding, growth, centre, cornerRadius, wallRadius, lipChamfer: filled ? 0 : lipChamfer, wallThickness, innerRadius, solid, filled, reach: gridfinityOpenReach(wallThickness) };
}

/** Half a Swallowtail pocket (#1061): its side of the plate and the middle of that side's cell edge, in the plate's x and z. */
export type GridfinityPocket = { side: GridfinityWall; x: number; z: number };

/**
 * The cutters of a Swallowtail plate's pockets (#1061), as outlines in the plate's x and z, each running `past` beyond the
 * side, so none shares a face with the plate: the lip from below the underside to just over 0.6 mm, the whole pocket up
 * to the key's slots and from there narrowing evenly to 0.2 mm smaller on each side at the end, and the whole pocket above
 * it to 2 mm. The key's middle has no slot, so the lip leaves it alone and holds the slotted ends, most where they bend
 * most.
 */
export function gridfinitySwallowtailCuts(plan: Pick<GridfinityPlan, "pockets">, past: number) {
  // u runs in from the side, v along it.
  const half = (u: number) => SWALLOWTAIL_NECK / 2 + ((SWALLOWTAIL_WIDE - SWALLOWTAIL_NECK) / 2) * u / SWALLOWTAIL_LENGTH;
  const root = SWALLOWTAIL_LENGTH - SWALLOWTAIL_SLOT_LENGTH;
  const whole: Array<[number, number]> = [[-past, half(-past)], [SWALLOWTAIL_LENGTH, half(SWALLOWTAIL_LENGTH)]];
  const lip: Array<[number, number]> = [[-past, half(-past)], [root, half(root)], [SWALLOWTAIL_LENGTH, half(SWALLOWTAIL_LENGTH) - SWALLOWTAIL_LIP]];
  const outline = (pocket: GridfinityPocket, edge: Array<[number, number]>) => sideOutline(pocket, [...edge.map(([u, v]): [number, number] => [u, -v]), ...[...edge].reverse()]);
  return plan.pockets.flatMap((pocket) => [
    { outline: outline(pocket, lip), y0: -past, y1: GRIDFINITY_SWALLOWTAIL_LIP_HEIGHT + past },
    { outline: outline(pocket, whole), y0: GRIDFINITY_SWALLOWTAIL_LIP_HEIGHT, y1: SWALLOWTAIL_DEPTH },
  ]);
}

/** Points given as u in from a plate's side and v along it, at a pocket's or notch's place, in the plate's x and z. */
function sideOutline({ side, x, z }: GridfinityPocket, local: Array<[number, number]>) {
  return local.map(([u, v]) => (side === "right" ? { x: x - u, z: z + v } : side === "left" ? { x: x + u, z: z - v } : side === "back" ? { x: x - v, z: z + u } : { x: x + v, z: z - u }));
}

/**
 * The cutters of a plate's clip notches, as gridfinitySwallowtailCuts gives the pockets': one takes the rim behind the
 * kept wall, from the clip's seat, half the tolerance under where the socket's wall turns upright, up through the top,
 * and one the rim over the kept wall, 1.6 mm less the tolerance tall, and out past the side. Both are the clip's 10 mm and
 * the tolerance on each side wide, and reach as far in, into the socket. On a plate with a floor they stand on it.
 */
export function gridfinityClipCuts(plan: Pick<GridfinityPlan, "clips" | "plateFloor" | "size">, past: number) {
  const half = CLIP_SIZE / 2 + CLIP_TOLERANCE;
  const seat = plan.plateFloor + GRIDFINITY_SOCKET[2][1] - CLIP_TOLERANCE / 2;
  const wallTop = seat + CLIP_WALL_HEIGHT - CLIP_TOLERANCE;
  const top = plan.size.height + past;
  const box = (clip: GridfinityPocket, u0: number, u1: number) => sideOutline(clip, [[u0, -half], [u1, -half], [u1, half], [u0, half]]);
  return plan.clips.flatMap((clip) => [
    { outline: box(clip, CLIP_WALL / 2, half), y0: seat, y1: top },
    { outline: box(clip, -past, CLIP_WALL / 2 + past), y0: wallTop, y1: top },
  ]);
}

/*
 * The GridFlock puzzle: the intersection puzzle connector of GridFlock, a Gridfinity baseplate generator by Jonas Konrad
 * (https://github.com/yawkat/GridFlock). The outlines below are the paths of its puzzle.svg, and gridfinityPuzzleParts
 * places them as its segment_intersection_connectors in gridflock.scad does, ported to TypeScript from GridFlock commit
 * bfd9241. Nothing else of GridFlock is used (not its opengrid/ models, which are by other authors). GridFlock is
 * dual-licensed under MIT and CC-BY 4.0; this port is used under the MIT licence:
 *
 * Copyright (c) 2026 Jonas Konrad
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
 * documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
 * rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
 * persons to whom the Software is furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
 * Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
 * WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 * COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
 * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

/** A point in a plate's x and -z, the plane the kernels sketch in and Manifold extrudes from, and GridFlock's x and y. */
type PuzzlePoint = [number, number];

/** puzzle.svg's paths: half a tab and half a socket, each tight and loose, in the SVG's units. */
const PUZZLE_TAB_TIGHT: PuzzlePoint[] = [[0, 128.0001668], [125.94833692621266, 23.119993648202463], [130.096339131571, 22.474290086771106], [105.302706822411, 89.13037534786902], [108.51534140886999, 106.27532568985332], [125.01776291355998, 103.90732260405332], [142.86098616547997, 81.58089350996333], [155.97780325830996, 80.20169171269333], [165.76021600599998, 92.61770789229332], [165.76021600599998, 137.60017931]];
const PUZZLE_TAB_LOOSE: PuzzlePoint[] = [[0, 128.0001668], [123.1035300190785, 34.79867574696524], [124.55645031241279, 35.65023845665645], [97.66664567168179, 94.81998916213735], [105.52080630662152, 116.60646875260656], [129.80901715715504, 114.38819066191668], [143.16043935570443, 92.51094295316541], [155.0794436876367, 88.8858406292101], [165.6104878108857, 100.55322223324694], [165.76021600599998, 137.60017931]];
const PUZZLE_SOCKET_TIGHT: PuzzlePoint[] = [[128.0001668, 31.44004097025], [109.63534286837, 85.760111756], [112.86734708007, 97.14252658868999], [125.84016398525002, 95.56492453287999], [136.24337754192, 81.71530648512], [146.24019056900002, 76.33609947535], [153.46259998069002, 76.5760997881], [168.26171366575988, 93.43436495649817], [167.86097074354242, 137.5644448634336], [45.95142628037433, 137.5716768728578], [46.8772226868012, 31.454358748907822]];
const PUZZLE_SOCKET_LOOSE: PuzzlePoint[] = [[128.14989179511014, 31.44004097025], [119.81675773600895, 74.08142773723472], [122.00067418192135, 81.2714979067827], [129.13415227772288, 81.93979637765801], [137.89037168815642, 69.28799109079573], [148.18663790546086, 68.70003832462079], [158.8527606047339, 69.83839820804407], [168.11198547064555, 84.3010378546468], [167.86097074354242, 137.5644448634336], [45.95142628037433, 137.5716768728578], [46.8772226868012, 31.454358748907822]];
/** In puzzle.svg a cell's corner is at (128, 128), and 32 units are a millimetre (GridFlock's scale(1/128*4)). */
const PUZZLE_SVG_CORNER = 128;
const PUZZLE_SVG_UNITS = 32;
const PUZZLE_SIDES: GridfinityWall[] = ["back", "front", "left", "right"];
/**
 * The round a tab keeps out of, and a square corner's fill, lie on the socket's top corner and the plate's own, which
 * Manifold cannot join cleanly as polygons. In the mesh the room cut for a tab's neck stops this far short of it (mm), and
 * the tab reaches half as far into the ring of plate that leaves, so the tab does not meet the socket at all; a fill,
 * which has no such ring to join where the plate's corner is the socket's, lies this far into the socket's top corner
 * (GridfinityPuzzlePart's `grow`, gridfinitySwallowtailTriangles). The exact body takes the round as it is, as the kernel
 * joins a surface it meets exactly and loses one it nearly meets.
 */
const PUZZLE_OVERLAP = 0.002;
const NO_PUZZLE: Record<GridfinityWall, boolean> = { back: false, front: false, left: false, right: false };

/** A plate's puzzle fit, 0 loose to 1 tight, to 0.01; DEFAULT_GRIDFINITY_PUZZLE_FIT (0.7) unless set. */
export function gridfinityPuzzleFit(shape: Pick<GridfinityShapeFields, "gridfinityPuzzleFit">) {
  return Math.round(clampLabel(shape.gridfinityPuzzleFit, DEFAULT_GRIDFINITY_PUZZLE_FIT, 0, 1) * 100) / 100;
}

/** The sides a plate's puzzle is kept to, as stored: any of the four, each once, in order; anything but a list is none set. */
export function normalizeGridfinityPuzzleSides(value: unknown): GridfinityWall[] | undefined {
  return Array.isArray(value) ? PUZZLE_SIDES.filter((side) => value.includes(side)) : undefined;
}

/**
 * The sides of a baseplate that carry the GridFlock puzzle: with it switched on, the sides it is listed for that have no
 * padding. A plate split to fit the printer lists each piece's cut sides (gridfinityPlatePieces); a whole plate lists none
 * unless it is given some, so switching the puzzle on changes it only once it is split. Not on an outline plate or a
 * padding strip.
 */
export function gridfinityPuzzleSides(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityPuzzle" | "gridfinityPuzzleSides" | "gridfinityOutline" | "gridfinityPaddingBack" | "gridfinityPaddingFront" | "gridfinityPaddingLeft" | "gridfinityPaddingRight" | "gridfinityStrip">): Record<GridfinityWall, boolean> {
  if (normalizeGridfinityType(shape.gridfinityType) !== "baseplate" || shape.gridfinityPuzzle !== true || normalizeGridfinityOutline(shape.gridfinityOutline) || gridfinityIsStrip(shape)) return NO_PUZZLE;
  const kept = normalizeGridfinityPuzzleSides(shape.gridfinityPuzzleSides);
  const padding = gridfinityPadding(shape);
  return Object.fromEntries(PUZZLE_SIDES.map((side) => [side, (kept ?? []).includes(side) && padding[side] === 0])) as Record<GridfinityWall, boolean>;
}

/** Half a tab, or half a socket, at the fit, in millimetres from the cell's corner; GridFlock draws the socket mirrored. */
function puzzleHalf(tight: PuzzlePoint[], loose: PuzzlePoint[], fit: number, mirrored: boolean): PuzzlePoint[] {
  return tight.map(([tx, ty], k) => {
    const [lx, ly] = loose[k];
    const x = (tx * fit + lx * (1 - fit) - PUZZLE_SVG_CORNER) / PUZZLE_SVG_UNITS;
    const y = (ty * fit + ly * (1 - fit) - PUZZLE_SVG_CORNER) / PUZZLE_SVG_UNITS;
    return [mirrored ? -x : x, y];
  });
}

/** The convex hull of points, counter-clockwise, without points on its edges. */
function puzzleHull(points: PuzzlePoint[]): PuzzlePoint[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: PuzzlePoint, a: PuzzlePoint, b: PuzzlePoint) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const chain = (list: PuzzlePoint[]) => {
    const kept: PuzzlePoint[] = [];
    for (const p of list) {
      while (kept.length >= 2 && cross(kept[kept.length - 2], kept[kept.length - 1], p) <= 1e-12) kept.pop();
      kept.push(p);
    }
    kept.pop();
    return kept;
  };
  return [...chain(sorted), ...chain([...sorted].reverse())];
}

/** What a polygon's hull has beyond the polygon (GridFlock's hull() less the polygon): one polygon for each bay. */
function puzzleBays(polygon: PuzzlePoint[]): PuzzlePoint[][] {
  const hull = puzzleHull(polygon);
  const onHull = polygon.map((p) => hull.some((h) => h[0] === p[0] && h[1] === p[1]));
  const start = onHull.indexOf(true);
  const bays: PuzzlePoint[][] = [];
  let k = start;
  do {
    const bay = [polygon[k]];
    let next = (k + 1) % polygon.length;
    while (!onHull[next]) {
      bay.push(polygon[next]);
      next = (next + 1) % polygon.length;
    }
    bay.push(polygon[next]);
    // A point on a hull edge leaves a bay of no area.
    const area = bay.reduce((sum, [x, y], i) => sum + x * bay[(i + 1) % bay.length][1] - bay[(i + 1) % bay.length][0] * y, 0) / 2;
    if (bay.length > 2 && Math.abs(area) > 1e-9) bays.push(bay);
    k = next;
  } while (k !== start);
  return bays;
}

/**
 * How far a baseplate's puzzle reaches out past each side, to 0.01 mm up: a tab's head on the back and right, a socket's
 * fingers, which reach round the tab's neck, on the front and left; nothing on a side without the puzzle. The plate's box
 * takes it in (gridfinityGrowth), so the bed warning and the split see the plate with its tabs.
 */
export function gridfinityPuzzleReach(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityPuzzle" | "gridfinityPuzzleSides" | "gridfinityPuzzleFit" | "gridfinityOutline" | "gridfinityPaddingBack" | "gridfinityPaddingFront" | "gridfinityPaddingLeft" | "gridfinityPaddingRight">): Record<GridfinityWall, number> {
  const sides = gridfinityPuzzleSides(shape);
  if (!PUZZLE_SIDES.some((side) => sides[side])) return NO_GRIDFINITY_PADDING;
  const fit = gridfinityPuzzleFit(shape);
  const up = (value: number) => Math.ceil(value * 100 - 1e-6) / 100;
  const tab = up(Math.max(...puzzleHalf(PUZZLE_TAB_TIGHT, PUZZLE_TAB_LOOSE, fit, false).map(([x]) => x)));
  const fingers = up(Math.max(0, ...puzzleBays(puzzleHalf(PUZZLE_SOCKET_TIGHT, PUZZLE_SOCKET_LOOSE, fit, true)).flat().map(([x]) => x)));
  return { back: sides.back ? tab : 0, right: sides.right ? tab : 0, front: sides.front ? fingers : 0, left: sides.left ? fingers : 0 };
}

/**
 * A piece of a plate's puzzle as an outline in the plate's x and -z (PuzzlePoint): less the round of a socket's top
 * corner where `round` is given, as GridFlock keeps a tab out of the socket next to it with circle(4), and kept to the
 * plate's length along its side where `along` is given. The mesh takes the round `grow` larger (PUZZLE_OVERLAP); a round
 * with `grow` below 0 lies that far inside the socket's top corner as the mesh draws it (gridfinitySwallowtailTriangles).
 */
export type GridfinityPuzzlePart = { outline: PuzzlePoint[]; round?: { x: number; y: number; r: number; grow: number }; along?: { axis: 0 | 1; from: number; to: number } };

/**
 * A plate's GridFlock puzzle (GridFlock's segment_intersection_connectors): at each cell corner along a side with the
 * puzzle, half a tab on the back and right, or half a socket on the front and left, so that two halves meet at each
 * corner inside the side. A corner where two sides with the puzzle meet takes only the half of the left or right side's,
 * and at an end of a side the other half is added too, kept to the plate's length. The body is built as GridFlock builds
 * a segment: its corners beside a side with the puzzle made square (`fills`), then the room for the tabs' necks and the
 * sockets cut out of it (`cuts`), then the tabs and the sockets' fingers added (`adds`). Everything stands the plate's
 * height. In the body's own frame, centred on its middle.
 */
export function gridfinityPuzzleParts(plan: Pick<GridfinityPlan, "puzzle" | "puzzleFit" | "cells" | "count" | "size" | "cornerRadius" | "padding">) {
  const fills: GridfinityPuzzlePart[] = [];
  const cuts: GridfinityPuzzlePart[] = [];
  const adds: GridfinityPuzzlePart[] = [];
  const on = plan.puzzle;
  if (!PUZZLE_SIDES.some((side) => on[side]) || plan.cells.length === 0) return { fills, cuts, adds };
  const tab = puzzleHalf(PUZZLE_TAB_TIGHT, PUZZLE_TAB_LOOSE, plan.puzzleFit, false);
  const tabHull = puzzleHull(tab);
  const socket = puzzleHalf(PUZZLE_SOCKET_TIGHT, PUZZLE_SOCKET_LOOSE, plan.puzzleFit, true);
  const fingers = puzzleBays(socket);
  const half = GRIDFINITY_GRID / 2;
  const { width, depth } = plan.size;
  const alongX = { axis: 0 as const, from: -width / 2, to: width / 2 };
  const alongY = { axis: 1 as const, from: -depth / 2, to: depth / 2 };
  // As OpenSCAD's mirror(...) rotate([0, 0, angle]) child: turned first, then mirrored, then moved to the corner.
  const place = (corner: PuzzlePoint, angle: number, mirror: 0 | 1 | null, kind: "tab" | "socket", along: GridfinityPuzzlePart["along"]) => {
    const turn = (angle * Math.PI) / 180;
    const [c, s] = [Math.round(Math.cos(turn)), Math.round(Math.sin(turn))];
    const at = ([x, y]: PuzzlePoint): PuzzlePoint => {
      const p: PuzzlePoint = [x * c - y * s, x * s + y * c];
      if (mirror !== null) p[mirror] = -p[mirror];
      return [p[0] + corner[0], p[1] + corner[1]];
    };
    if (kind === "tab") {
      const [x, y] = at([-GRIDFINITY_BASEPLATE_RADIUS, -GRIDFINITY_BASEPLATE_RADIUS]);
      // In the mesh the tab ends in the ring of plate the room leaves round the socket, short of the socket itself (#2145).
      cuts.push({ outline: tabHull.map(at), round: { x, y, r: GRIDFINITY_BASEPLATE_RADIUS, grow: PUZZLE_OVERLAP }, along });
      adds.push({ outline: tab.map(at), round: { x, y, r: GRIDFINITY_BASEPLATE_RADIUS, grow: PUZZLE_OVERLAP / 2 }, along });
    } else {
      cuts.push({ outline: socket.map(at), along });
      fingers.forEach((finger) => adds.push({ outline: finger.map(at), along }));
    }
  };
  // GridFlock counts rows from the front (south) and its y runs to the back (north): a plate's -z.
  const lastX = plan.count.x - 1;
  const lastZ = plan.count.z - 1;
  const cell = (i: number, j: number) => plan.cells.find((c) => c.i === i && c.j === j)!;
  const corner = (c: { x: number; z: number }, ew: -1 | 1, ns: -1 | 1): PuzzlePoint => [c.x + ew * half, -c.z + ns * half];
  for (let i = 0; i <= lastX; i += 1) {
    const first = !(i === 0 && on.left);
    const last = !(i === lastX && on.right);
    if (on.front) {
      if (first) place(corner(cell(i, lastZ), -1, -1), -90, 0, "socket", alongX);
      if (last) place(corner(cell(i, lastZ), 1, -1), -90, null, "socket", alongX);
    }
    if (on.back) {
      if (first) place(corner(cell(i, 0), -1, 1), 90, null, "tab", alongX);
      if (last) place(corner(cell(i, 0), 1, 1), 90, 0, "tab", alongX);
    }
  }
  for (let j = 0; j <= lastZ; j += 1) {
    if (on.left) {
      place(corner(cell(0, j), -1, -1), 180, null, "socket", alongY);
      place(corner(cell(0, j), -1, 1), 180, 1, "socket", alongY);
    }
    if (on.right) {
      place(corner(cell(lastX, j), 1, -1), 0, 1, "tab", alongY);
      place(corner(cell(lastX, j), 1, 1), 0, null, "tab", alongY);
    }
  }
  // At an end of a side in padding, where no side with the puzzle meets it, the other half too, cut off at the plate's
  // end if the padding is narrower. Without padding GridFlock's other half lies past the plate's end but for a sliver.
  const { padding } = plan;
  if (!on.left && padding.left > 0) {
    if (on.front) place(corner(cell(0, lastZ), -1, -1), -90, null, "socket", alongX);
    if (on.back) place(corner(cell(0, 0), -1, 1), 90, 0, "tab", alongX);
  }
  if (!on.right && padding.right > 0) {
    if (on.front) place(corner(cell(lastX, lastZ), 1, -1), -90, 0, "socket", alongX);
    if (on.back) place(corner(cell(lastX, 0), 1, 1), 90, null, "tab", alongX);
  }
  if (!on.front && padding.front > 0) {
    if (on.left) place(corner(cell(0, lastZ), -1, -1), 180, 1, "socket", alongY);
    if (on.right) place(corner(cell(lastX, lastZ), 1, -1), 0, null, "tab", alongY);
  }
  if (!on.back && padding.back > 0) {
    if (on.left) place(corner(cell(0, 0), -1, 1), 180, null, "socket", alongY);
    if (on.right) place(corner(cell(lastX, 0), 1, 1), 0, 1, "tab", alongY);
  }
  // The plate's corners beside a side with the puzzle are square, as GridFlock's, so the pieces meet flush at the outline.
  const r = plan.cornerRadius;
  if (r > PUZZLE_OVERLAP) {
    ([[-1, 1, "left", "back"], [1, 1, "right", "back"], [-1, -1, "left", "front"], [1, -1, "right", "front"]] as const).forEach(([ew, ns, a, b]) => {
      if (!on[a] && !on[b]) return;
      const [x, y] = [(ew * width) / 2, (ns * depth) / 2];
      fills.push({ outline: [[x, y], [x - ew * r, y], [x - ew * r, y - ns * r], [x, y - ns * r]], round: { x: x - ew * r, y: y - ns * r, r, grow: -PUZZLE_OVERLAP } });
    });
  }
  return { fills, cuts, adds };
}

/** Whether a plan has the GridFlock puzzle on any side. */
export function gridfinityHasPuzzle(plan: Pick<GridfinityPlan, "puzzle">) {
  return PUZZLE_SIDES.some((side) => plan.puzzle[side]);
}

/** Every cutter of a baseplate's sides: its Swallowtail pockets (#1061) and its clip notches. */
export function gridfinityPlateCuts(plan: Pick<GridfinityPlan, "pockets" | "clips" | "plateFloor" | "size">, past: number) {
  return [...gridfinitySwallowtailCuts(plan, past), ...gridfinityClipCuts(plan, past)];
}

/**
 * The clip's section across the seam, x across it and z up from the clip's seat, as ostat's ClipConnector makes it for a
 * straight wall at size 10 and tolerance 0.1: the rim of two plates side by side, 4.3 mm thick up to where it slopes and
 * 1.48 mm at its top, with a slot of 2.1 x 1.7 mm from below for the two kept walls. The clip is this, 10 mm long.
 */
export function gridfinityClipOutline() {
  const slot = CLIP_WALL / 2 + CLIP_TOLERANCE / 2;
  const slotTop = CLIP_WALL_HEIGHT + CLIP_TOLERANCE;
  const slope = GRIDFINITY_SOCKET[3][1] - GRIDFINITY_SOCKET[2][1] - CLIP_FUDGE;
  const top = CLIP_HALF - (GRIDFINITY_CLIP_HEIGHT - slope);
  return [
    { x: -CLIP_HALF, z: 0 }, { x: -slot, z: 0 }, { x: -slot, z: slotTop }, { x: slot, z: slotTop }, { x: slot, z: 0 }, { x: CLIP_HALF, z: 0 },
    { x: CLIP_HALF, z: slope }, { x: top, z: GRIDFINITY_CLIP_HEIGHT }, { x: -top, z: GRIDFINITY_CLIP_HEIGHT }, { x: -CLIP_HALF, z: slope },
  ].map((p) => ({ x: Math.round(p.x * 1000) / 1000, z: Math.round(p.z * 1000) / 1000 }));
}

/** The clip's section as a sketch, extruded to the clip's 10 mm and then laid on its feet (gridfinityClips). Its top is towards -z, which the turn brings up. */
export function gridfinityClipProfile(): SketchProfile {
  const outline = gridfinityClipOutline();
  const ids = outline.map((_, k) => `gridfinity-clip-${k}`);
  return {
    points: outline.map((p, k) => ({ id: ids[k], x: p.x, z: -p.z, mode: "corner" as const })),
    segments: outline.map((_, k) => ({ id: `${ids[k]}-s`, startId: ids[k], endId: ids[(k + 1) % ids.length], kind: "line" as const })),
  };
}

/** The clip's length along the seam. */
export const GRIDFINITY_CLIP_LENGTH = CLIP_SIZE;

/** How many clips lie in front of a plate: what it is set to, whole and at most 100, none unless it is; none for a shape without clip notches. */
export function gridfinityClipCount(shape: GridfinityShapeFields & Pick<WorkplaneShape, "kind">) {
  if (shape.kind !== "gridfinity" || !gridfinityPlan(shape).clipNotches) return 0;
  return Math.round(clampLabel(shape.gridfinityClipCount, 0, 0, MAX_GRIDFINITY_CLIP_COUNT));
}

/**
 * A plate's clips: copies of the built section, turned onto their feet as they are used and as ostat's come out, in a row
 * in front of the plate's box from its left, 4 mm apart, in its colour on its level, each marked as the plate's so that
 * laying them out again replaces them. A Swallowtail plate's keys keep the first row, and the clips lie behind it.
 * The body turns about its middle, so its feet are on the level with its middle half its section's height over it.
 */
export function gridfinityClips(plate: Pick<WorkplaneShape, "id" | "color"> & Pick<GridfinityShapeFields, "gridfinitySwallowtail">, box: { minX: number; maxZ: number; minY: number }, clip: WorkplaneShape, clipDepth: number, count: number, name: string, newId: () => string): WorkplaneShape[] {
  const row = box.maxZ + CLIP_SPACING + (plate.gridfinitySwallowtail === true ? SWALLOWTAIL_WIDE + CLIP_SPACING : 0);
  return Array.from({ length: count }, (_, k) => ({
    ...clip, id: newId(), name, gridfinityClipOf: plate.id, color: plate.color, hole: false, rotationX: 90,
    x: box.minX + clip.width / 2 + k * (clip.width + CLIP_SPACING), z: row + clip.height / 2, elevation: box.minY + clipDepth / 2 - clip.height / 2,
  }));
}

/** The scene with a plate's clips laid out: the clips laid out for it before give way. */
export function gridfinitySceneWithClips(shapes: WorkplaneShape[], plateId: string, clips: WorkplaneShape[]) {
  return [...shapes.filter((shape) => shape.gridfinityClipOf !== plateId), ...clips];
}

/**
 * How many keys a shape brings as a Swallowtail plate (#1061): one for each pocket at its back and right, so that every
 * pocket across a seam with the next plate gets one; none for any other shape.
 */
export function gridfinitySwallowtailKeyCount(shape: GridfinityShapeFields & Pick<WorkplaneShape, "kind">) {
  if (shape.kind !== "gridfinity" || shape.gridfinitySwallowtail !== true) return 0;
  return gridfinityPlan(shape).pockets.filter((pocket) => pocket.side === "back" || pocket.side === "right").length;
}

/** Where a plate's keys lie (#1061): in a row in front of its box, from its left, 4 mm apart, the key's middle at each. */
export function gridfinitySwallowtailKeyPlaces(box: { minX: number; maxZ: number }, key: { width: number; depth: number }, count: number) {
  return Array.from({ length: count }, (_, k) => ({ x: box.minX + key.width / 2 + k * (key.width + SWALLOWTAIL_KEY_SPACING), z: box.maxZ + SWALLOWTAIL_KEY_SPACING + key.depth / 2 }));
}

/**
 * A plate's keys (#1061): copies of the built key in a row in front of the plate's box, in its colour on its level, each
 * marked as the plate's, so that laying them out again replaces them (gridfinitySceneWithKeys).
 */
export function gridfinitySwallowtailKeys(plate: Pick<WorkplaneShape, "id" | "color">, box: { minX: number; maxZ: number; minY: number }, key: WorkplaneShape, keyDepth: number, count: number, name: string, newId: () => string): WorkplaneShape[] {
  return gridfinitySwallowtailKeyPlaces(box, { width: key.width, depth: keyDepth }, count).map((place) => ({ ...key, id: newId(), name, gridfinityKeyOf: plate.id, color: plate.color, hole: false, x: place.x, z: place.z, elevation: box.minY }));
}

/** The scene with a plate's keys laid out (#1061): the keys laid out for it before give way. */
export function gridfinitySceneWithKeys(shapes: WorkplaneShape[], plateId: string, keys: WorkplaneShape[]) {
  return [...shapes.filter((shape) => shape.gridfinityKeyOf !== plateId), ...keys];
}

/**
 * A piece of a baseplate split to fit the printer (#1388): its units, its padding and its middle, in the plate's x and z,
 * how many cells lie along the seams it owns at its back and right (a clip each, and a key each unless Corner pockets only
 * leaves fewer pockets there, gridfinityPlatePieceKeys), and its cut sides.
 */
export type GridfinityPlatePiece = { count: { x: number; z: number }; padding: Record<GridfinityWall, number>; x: number; z: number; keys: number; seams: GridfinityWall[] };

/**
 * How far a split plate's GridFlock puzzle reaches past its pieces along one axis: at the start and end of a cut, at the
 * plate's own start and end, and how far the plate's body lies off its box's middle (gridfinityPlan's offset).
 */
const NO_SPLIT_REACH = { start: 0, end: 0, outerStart: 0, outerEnd: 0, offset: 0 };

/** How far past each edge of the bed a plate may reach and still fit: the bed warning's own hair (BED_EDGE_TOLERANCE in printBed.ts). */
const GRIDFINITY_SPLIT_BED_TOLERANCE = 0.01;

/**
 * Whether a part of this size, its corners rounded by the radius, fits the bed: half of it against half the bed, as the bed
 * warning measures each side. On a round bed a part reaches furthest at its corners' rounding: this takes the true arc, the
 * bed warning the part's mesh, which reaches about 0.02 mm less.
 */
function gridfinityFitsBed(bed: { width: number; depth: number; round?: boolean }, radius: number, width: number, depth: number) {
  return bed.round
    ? Math.hypot(width / 2 - radius, depth / 2 - radius) + radius - bed.width / 2 <= GRIDFINITY_SPLIT_BED_TOLERANCE
    : width / 2 - bed.width / 2 <= GRIDFINITY_SPLIT_BED_TOLERANCE && depth / 2 - bed.depth / 2 <= GRIDFINITY_SPLIT_BED_TOLERANCE;
}

/**
 * One axis of a plate cut on its cell lines into k pieces (#1388): each piece's cells, the plate's padding it keeps at its
 * start and end, its size and its middle, and the size of the largest. The cells left over go to the pieces with the least
 * padding, a tie to the one further left or back, so 7 cells with 30 mm of padding on the left become 3 + 4 cells, 156 and
 * 168 mm, not 198 and 126.
 */
function gridfinitySplitAxis(cells: number, k: number, start: number, end: number, reach = NO_SPLIT_REACH) {
  const counts = Array.from({ length: k }, () => Math.floor(cells / k));
  const padding = (i: number) => (i === 0 ? start : 0) + (i === k - 1 ? end : 0);
  counts.map((_, i) => i).sort((a, b) => padding(a) - padding(b)).slice(0, cells % k).forEach((i) => { counts[i] += 1; });
  return gridfinitySplitPieces(counts, start, end, reach);
}

/** The pieces of one axis cut into the given numbers of cells, in order from its start: as gridfinitySplitAxis. */
function gridfinitySplitPieces(counts: number[], start: number, end: number, reach = NO_SPLIT_REACH) {
  const k = counts.length;
  const pieces = counts.map((count, i) => ({ count, start: i === 0 ? start : 0, end: i === k - 1 ? end : 0, reachStart: i === 0 ? reach.outerStart : reach.start, reachEnd: i === k - 1 ? reach.outerEnd : reach.end, size: 0, middle: 0 }));
  const cells = counts.reduce((sum, count) => sum + count, 0);
  let at = -(cells * GRIDFINITY_GRID + start + end) / 2 + reach.offset;
  for (const piece of pieces) {
    // A piece's box takes in how far its GridFlock puzzle reaches past it (gridfinityGrowth), and its middle moves by half the
    // difference, as its body stays where its cells were. To 0.01 mm, as gridfinitySize stores a plate's size and the bed
    // warning reads it.
    const body = piece.count * GRIDFINITY_GRID + piece.start + piece.end;
    piece.size = Math.round((body + piece.reachStart + piece.reachEnd) * 100) / 100;
    piece.middle = at + body / 2 - (piece.reachStart - piece.reachEnd) / 2;
    at += body;
  }
  return { pieces, largest: Math.max(...pieces.map((piece) => piece.size)) };
}

/**
 * A baseplate larger than the printer's bed cut on its cell lines into the fewest plates that fit the bed (#1388); null
 * without a printer, when the plate fits already, when a single cell with its padding does not, for a hole, which is not
 * printed, and for anything but a baseplate of whole units lying flat. A plate fits as for the bed warning: it may reach
 * 0.01 mm past each edge, so a plate of the bed's size fits, and a round bed takes it as far as its rounded corners reach. The pieces all fit as they lie or
 * all turned a quarter; when two cuts give as many pieces, the one that needs fewer keys wins, with Corner pockets only
 * (Discussion #1859) at most two along each piece's side where keys alone join them, and on a tie the one that would
 * win without it. With `staggered` (Discussion #2242) the columns of that cut take turns with two cuts in depth whose seams never line
 * up (below), and null when there is no such pair, no crossing to avoid, or Swallowtail with Corner pockets only. With
 * `strips` (Discussion #2236) the sides with padding wide enough for a strip are split off first, so their pieces have none
 * there and own those seams too, and the grid that is left may be one piece; null where the plate has no such padding,
 * its joins rule strips out (gridfinityStripsFit), or it needs no split without them.
 */
export function gridfinityPlateSplit(shape: GridfinityShapeFields & GridfinityPlacement & Pick<WorkplaneShape, "kind" | "hole">, bed: { width: number; depth: number; round?: boolean } | null, staggered = false, strips = false): GridfinityPlatePiece[] | null {
  if (!bed || shape.kind !== "gridfinity" || shape.hole || normalizeGridfinityType(shape.gridfinityType) !== "baseplate" || normalizeGridfinityOutline(shape.gridfinityOutline) || gridfinityIsStrip(shape) || !gridfinityPlateFlat(shape)) return null;
  const count = gridfinityUnits(shape);
  const stripSides = strips ? gridfinityStripSides(shape) : NO_PUZZLE;
  if (strips && (!gridfinityStripsFit(shape) || !gridfinityPlateSplit(shape, bed))) return null;
  const whole = gridfinityPadding(shape);
  // The rest of the padding stays on the plate.
  const padding = Object.fromEntries(PUZZLE_SIDES.map((side) => [side, stripSides[side] ? 0 : whole[side]])) as Record<GridfinityWall, number>;
  // The plate's middle less its strips, in the plate's x and z.
  const shift = { x: ((stripSides.left ? whole.left : 0) - (stripSides.right ? whole.right : 0)) / 2, z: ((stripSides.back ? whole.back : 0) - (stripSides.front ? whole.front : 0)) / 2 };
  const fits = (width: number, depth: number) => gridfinityFitsBed(bed, radius, width, depth);
  // With the GridFlock puzzle each piece's box takes in the tabs and fingers on its cut sides, and the plate's own on its outer ones.
  const puzzle = gridfinityPlateSplitsWithPuzzle(shape);
  // The puzzle squares every corner beside a seam (gridfinityPuzzleParts), so a piece there reaches the bed with a sharp corner, not a rounded one (Antigravity, PR #2412).
  const radius = bed.round && !puzzle ? gridfinityCornerRadius(shape) : 0;
  const seam = puzzle ? gridfinityPuzzleReach({ gridfinityType: "baseplate", gridfinityPuzzle: true, gridfinityPuzzleSides: PUZZLE_SIDES, gridfinityPuzzleFit: shape.gridfinityPuzzleFit }) : NO_GRIDFINITY_PADDING;
  const own = gridfinityPuzzleReach(shape);
  const reachX = { start: seam.left, end: seam.right, outerStart: own.left, outerEnd: own.right, offset: (own.left - own.right) / 2 };
  const reachZ = { start: seam.back, end: seam.front, outerStart: own.back, outerEnd: own.front, offset: (own.back - own.front) / 2 };
  const corners = !puzzle && !gridfinityPlateSplitsWithClips(shape) && shape.gridfinitySwallowtail === true && shape.gridfinitySwallowtailCorners === true;
  const along = (pieces: Array<{ count: number }>) => pieces.reduce((sum, piece) => sum + (corners ? Math.min(piece.count, 2) : piece.count), 0);
  const cuts = (cells: number, start: number, end: number, reach: typeof NO_SPLIT_REACH) => Array.from({ length: cells }, (_, k) => gridfinitySplitAxis(cells, k + 1, start, end, reach));
  const deeps = cuts(count.z, padding.back, padding.front, reachZ);
  let best: { across: (typeof deeps)[number]; deep: (typeof deeps)[number]; plates: number; keys: number; cells: number } | null = null;
  for (const across of cuts(count.x, padding.left, padding.right, reachX)) {
    // The largest piece each way decides, and a cut deeper only adds pieces and keys: the first that fits is the best for this one across.
    const deep = deeps.find((d) => fits(across.largest, d.largest) || fits(d.largest, across.largest));
    if (!deep) continue;
    const plates = across.pieces.length * deep.pieces.length;
    // A key, clip or tab for every cell along a seam; where keys alone join pieces with Corner pockets only, a key under the
    // first and last cell of each piece's side there, and on a tie the one that would win without it.
    const keys = (across.pieces.length - 1) * along(deep.pieces) + (deep.pieces.length - 1) * along(across.pieces);
    const cells = (across.pieces.length - 1) * count.z + (deep.pieces.length - 1) * count.x;
    if (!best || plates < best.plates || (plates === best.plates && (keys < best.keys || (keys === best.keys && cells < best.cells)))) best = { across, deep, plates, keys, cells };
  }
  if (!best || (best.plates === 1 && !strips)) return null;
  const { across, deep } = best;
  let odd = deep;
  if (staggered) {
    // Staggered seams (Discussion #2242): every other column is cut in depth with none of its seams in line with those of
    // the columns beside it, so no four pieces meet at a point. Columns rather than rows: at each T the halves of
    // GridFlock's tab and socket on the two pieces whose seam ends there make a whole one only where the seam that goes on
    // runs from back to front (gridfinityPuzzleParts). Not with Corner pockets only, some of whose pockets under a side's
    // first and last cell would face none across a T.
    if (across.pieces.length < 2 || deep.pieces.length < 2 || (shape.gridfinitySwallowtail === true && shape.gridfinitySwallowtailCorners === true)) return null;
    const taken: number[] = [];
    for (const d of deep.pieces.slice(0, -1)) taken.push((taken.at(-1) ?? 0) + d.count);
    const free = Array.from({ length: count.z - 1 }, (_, n) => n + 1).filter((line) => !taken.includes(line));
    // Each column against its own width, all pieces as they lie or all turned: on a round bed a narrower column fits deeper pieces.
    const widest = (parity: number) => Math.max(...across.pieces.filter((_, i) => i % 2 === parity).map((a) => a.size));
    const evenWide = widest(0);
    const oddWide = widest(1);
    // As few pieces as the other columns if that can be done, one more if not; then the seams furthest from theirs and
    // from the plate's back and front, which counts a strip one cell deep at the edge as close as a seam one cell from
    // theirs; no narrow strip (the largest smallest piece); and the seams nearest the back.
    const away = [0, ...taken, count.z];
    let other: { cut: (typeof deeps)[number]; distance: number; smallest: number } | null = null;
    for (const k of [deep.pieces.length, deep.pieces.length + 1]) {
      for (const seams of gridfinityChoose(free, k - 1)) {
        const cut = gridfinitySplitPieces(seams.concat(count.z).map((line, n) => line - (seams[n - 1] ?? 0)), padding.back, padding.front, reachZ);
        if (!(fits(evenWide, deep.largest) && fits(oddWide, cut.largest)) && !(fits(deep.largest, evenWide) && fits(cut.largest, oddWide))) continue;
        const distance = Math.min(...seams.map((seam) => Math.min(...away.map((line) => Math.abs(seam - line)))));
        const smallest = Math.min(...cut.pieces.map((d) => d.size));
        if (!other || distance > other.distance || (distance === other.distance && smallest > other.smallest)) other = { cut, distance, smallest };
      }
      if (other) break;
    }
    if (!other) return null;
    odd = other.cut;
  }
  // From the back, and from the left where two pieces' middles are as far back. A piece owns the seams at its back and
  // right, those with a strip too.
  return across.pieces.flatMap((a, i) => {
    const column = i % 2 === 0 ? deep : odd;
    return column.pieces.map((d, j) => ({
      count: { x: a.count, z: d.count },
      padding: { back: d.start, front: d.end, left: a.start, right: a.end },
      x: a.middle + shift.x,
      z: d.middle + shift.z,
      keys: (i < across.pieces.length - 1 || stripSides.right ? d.count : 0) + (j > 0 || stripSides.back ? a.count : 0),
      seams: PUZZLE_SIDES.filter((side) => stripSides[side] || (side === "back" ? j > 0 : side === "front" ? j < column.pieces.length - 1 : side === "left" ? i > 0 : i < across.pieces.length - 1)),
    }));
  }).sort((p, q) => p.z - q.z || p.x - q.x);
}

/** Room beside a strip's join across its end, in mm. */
const STRIP_MARGIN = 2;
/** The narrowest padding that comes as a strip (Discussion #2236): room across its end for a pocket or clip notch and the margin beside it. */
export const MIN_GRIDFINITY_STRIP = Math.max(SWALLOWTAIL_WIDE, CLIP_SIZE + 2 * CLIP_TOLERANCE) + 2 * STRIP_MARGIN;

/** The sides of a baseplate whose padding comes as strips: those at least MIN_GRIDFINITY_STRIP wide. */
export function gridfinityStripSides(shape: GridfinityShapeFields): Record<GridfinityWall, boolean> {
  const padding = gridfinityPadding(shape);
  return Object.fromEntries(PUZZLE_SIDES.map((side) => [side, padding[side] >= MIN_GRIDFINITY_STRIP])) as Record<GridfinityWall, boolean>;
}

/**
 * Whether a plate's padding can come as strips: it has a side wide enough, and its parts join by keys or clips that a
 * strip can carry. Not with the GridFlock puzzle, whose tabs sit at the cells' corners, nor half cells in the padding, nor
 * Corner pockets only together with clip notches, whose keys and clips would not lie under the same cells.
 */
export function gridfinityStripsFit(shape: GridfinityShapeFields & Pick<WorkplaneShape, "kind">) {
  return Object.values(gridfinityStripSides(shape)).some(Boolean) && !gridfinityPlateSplitsWithPuzzle(shape) && gridfinityPlan(shape).halfCells.length === 0
    && !(gridfinityPlateSplitsWithClips(shape) && shape.gridfinitySwallowtail === true && shape.gridfinitySwallowtailCorners === true);
}

/**
 * A strip of a split plate's padding (Discussion #2236), as a piece is given: its side of the plate, its size and middle in
 * the plate's x and z, its joins in its own frame, and as a piece the joins it owns at its back and right and the sides it
 * meets another part on.
 */
export type GridfinityPaddingStrip = { side: GridfinityWall; width: number; depth: number; x: number; z: number; joins: GridfinityStrip; keys: number; seams: GridfinityWall[] };

/**
 * The strips of a plate split with its padding as separate parts (Discussion #2236), for the pieces gridfinityPlateSplit
 * gave with `strips`. The left and right strips run the plate's whole depth and the back and front ones between them. A
 * strip joins the plates where their sides have pockets or clip notches, and another strip once across its end. One longer
 * than the bed is cut on the grid's lines into the fewest pieces that fit, as they lie or turned, with `staggered` one
 * more where that keeps every cut off the plates' seams; of those, the cuts furthest from the seams and the strip's ends,
 * then the smallest piece largest. A strip cut at every grid line has no piece longer either way than its plate's corner
 * cell with its padding, which the split has already fitted to the bed, so a cut always fits.
 */
export function gridfinityPaddingStrips(shape: GridfinityShapeFields & Pick<WorkplaneShape, "kind">, pieces: GridfinityPlatePiece[], bed: { width: number; depth: number; round?: boolean }, staggered = false): GridfinityPaddingStrip[] {
  const sides = gridfinityStripSides(shape);
  const padding = gridfinityPadding(shape);
  const count = gridfinityUnits(shape);
  const half = { x: (count.x * GRIDFINITY_GRID + padding.left + padding.right) / 2, z: (count.z * GRIDFINITY_GRID + padding.back + padding.front) / 2 };
  const grid = { left: -half.x + padding.left, right: half.x - padding.right, back: -half.z + padding.back, front: half.z - padding.front };
  // A strip's corners are square where it meets the next part, so on a round bed it fits as far as its box reaches.
  const fits = (width: number, depth: number) => gridfinityFitsBed(bed, 0, width, depth) || gridfinityFitsBed(bed, 0, depth, width);
  // Pockets at the first and last cell of each plate's side with Corner pockets only; clips and other pockets under every cell.
  const corners = shape.gridfinitySwallowtail === true && shape.gridfinitySwallowtailCorners === true;
  // Each piece's body in the plate's x and z.
  const bodies = pieces.map((piece) => {
    const width = piece.count.x * GRIDFINITY_GRID + piece.padding.left + piece.padding.right;
    const depth = piece.count.z * GRIDFINITY_GRID + piece.padding.back + piece.padding.front;
    return { piece, left: piece.x - width / 2, right: piece.x + width / 2, back: piece.z - depth / 2, front: piece.z + depth / 2 };
  });
  const made: GridfinityPaddingStrip[] = [];
  for (const side of PUZZLE_SIDES) {
    if (!sides[side]) continue;
    const inner = ({ left: "right", right: "left", back: "front", front: "back" } as const)[side];
    const sideways = side === "left" || side === "right";
    // The plates beside the strip, where their joins and their seams meet it, along it.
    const facing = bodies.filter((body) => Math.abs(body[side] - grid[side]) < 1e-6);
    const places = facing.flatMap(({ piece, left, back }) => {
      const start = sideways ? back + piece.padding.back : left + piece.padding.left;
      const cells = Array.from({ length: sideways ? piece.count.z : piece.count.x }, (_, k) => start + (k + 0.5) * GRIDFINITY_GRID);
      return corners ? [...new Set([cells[0], cells[cells.length - 1]])] : cells;
    });
    // The strip's box in the plate's x and z: the side strips the whole depth, the others between them.
    const box = sideways
      ? { x0: side === "left" ? -half.x : grid.right, x1: side === "left" ? grid.left : half.x, z0: -half.z, z1: half.z }
      : { x0: sides.left ? grid.left : -half.x, x1: sides.right ? grid.right : half.x, z0: side === "back" ? -half.z : grid.front, z1: side === "back" ? grid.back : half.z };
    const [from, to] = sideways ? [box.z0, box.z1] : [box.x0, box.x1];
    const thick = sideways ? box.x1 - box.x0 : box.z1 - box.z0;
    const first = sideways ? grid.back : grid.left;
    const lines = Array.from({ length: (sideways ? count.z : count.x) - 1 }, (_, n) => first + (n + 1) * GRIDFINITY_GRID);
    // Cuts keep away from the plates' seams and from the strip's ends, as staggered seams do from the plate's edges.
    const away = [from, to, ...facing.map((body) => (sideways ? body.back : body.left))];
    // The best cut into k pieces that all fit, if any: furthest from those, then the smallest piece largest.
    const cutInto = (k: number) => {
      let chosen: { cuts: number[]; distance: number; smallest: number } | null = null;
      for (const cuts of gridfinityChoose(lines, k - 1)) {
        const ends = [from, ...cuts, to];
        const lengths = ends.slice(1).map((end, n) => end - ends[n]);
        if (!lengths.every((length) => fits(sideways ? thick : length, sideways ? length : thick))) continue;
        const distance = Math.min(...cuts.map((cut) => Math.min(...away.map((at) => Math.abs(cut - at)))));
        const smallest = Math.min(...lengths);
        if (!chosen || distance > chosen.distance + 1e-6 || (Math.abs(distance - chosen.distance) <= 1e-6 && smallest > chosen.smallest + 1e-6)) chosen = { cuts, distance, smallest };
      }
      return chosen;
    };
    let k = 1;
    let best = cutInto(k);
    // A cut at every line leaves pieces no larger than the plate's corner cell (above), so this ends by then.
    for (; !best; best = cutInto(k)) if ((k += 1) > lines.length + 1) throw new Error("A padding strip does not fit the bed");
    // With staggered seams one piece more where that takes every cut off a seam.
    const more = staggered && best.distance <= 1e-6 && k <= lines.length ? cutInto(k + 1) : null;
    const ends = [from, ...(more && more.distance > 1e-6 ? more : best).cuts, to];
    ends.slice(1).forEach((end, n) => {
      const start = ends[n];
      const middle = (start + end) / 2;
      const last = n === ends.length - 2;
      const facingJoins = places.filter((at) => at > start && at < end).map((at) => at - middle);
      const joins: GridfinityStrip = { [inner]: facingJoins };
      if (sideways) {
        // The back and front strips meet a side strip's inner side across their ends.
        (["back", "front"] as const).forEach((other) => {
          const at = other === "back" ? (-half.z + grid.back) / 2 : (grid.front + half.z) / 2;
          if (sides[other] && at > start && at < end) facingJoins.push(at - middle);
        });
        if (n > 0) joins.back = [0];
        if (!last) joins.front = [0];
      } else {
        if (n > 0 || sides.left) joins.left = [0];
        if (!last || sides.right) joins.right = [0];
      }
      const normal = normalizeGridfinityStrip(joins)!;
      made.push({
        side,
        width: Math.round((sideways ? thick : end - start) * 100) / 100,
        depth: Math.round((sideways ? end - start : thick) * 100) / 100,
        x: sideways ? (box.x0 + box.x1) / 2 : middle,
        z: sideways ? middle : (box.z0 + box.z1) / 2,
        joins: normal,
        keys: (normal.back?.length ?? 0) + (normal.right?.length ?? 0),
        seams: PUZZLE_SIDES.filter((wall) => normal[wall] !== undefined),
      });
    });
  }
  return made;
}

/** Every way to pick k of the numbers, each list in order. */
function gridfinityChoose(items: number[], k: number): number[][] {
  return k === 0 ? [[]] : items.flatMap((item, n) => gridfinityChoose(items.slice(n + 1), k - 1).map((rest) => [item, ...rest]));
}

/**
 * The plates a baseplate is split into (#1388): the plate's settings with Swallowtail on, each piece's units, padding and
 * size, its name numbered, and laid where its cells were, turned and mirrored as the plate is. Large plate is on only for a
 * piece over 6 units; the turning pivot, a share of the plate's size, goes. A painted plate's strokes lie in its own frame,
 * so `repaint` moves them into each piece's (rebasePaintStrokes in the editor), and a piece keeps the paint on its cells.
 * A plate with clip notches is joined by its clips instead: its pieces keep Swallowtail as the plate has it, carry the
 * notches on their cut sides too, as those have no padding, and each is set to the clips for the seams it owns. A plate
 * with the GridFlock puzzle is joined by that: its pieces keep Swallowtail as the plate has it, and each has the puzzle on
 * its cut sides and on the outer sides the plate has it on. Corner pockets only (Discussion #1859) stays on the pieces of
 * a plate with Swallowtail; on a plate without it the switch is hidden, so its pieces have a pocket under every cell.
 */
export function gridfinityPlatePieces(plate: WorkplaneShape, pieces: GridfinityPlatePiece[], name: string, newId: () => string, repaint: (piece: WorkplaneShape) => NonNullable<WorkplaneShape["paint"]>): WorkplaneShape[] {
  const puzzle = gridfinityPlateSplitsWithPuzzle(plate);
  const clipped = !puzzle && gridfinityPlateSplitsWithClips(plate);
  const swallowtail = (!clipped && !puzzle) || plate.gridfinitySwallowtail === true;
  const own = gridfinityPuzzleSides(plate);
  return pieces.map((piece, k) => {
    const sides = puzzle ? PUZZLE_SIDES.filter((side) => piece.seams.includes(side) || own[side]) : plate.gridfinityPuzzleSides;
    const made: WorkplaneShape = {
      ...plate,
      ...gridfinityPlateToWorld(piece, plate),
      id: newId(),
      name: `${name} ${k + 1}`,
      gridfinitySwallowtail: swallowtail ? true : plate.gridfinitySwallowtail,
      gridfinitySwallowtailCorners: plate.gridfinitySwallowtail === true ? plate.gridfinitySwallowtailCorners : undefined,
      gridfinityClipCount: clipped ? piece.keys : plate.gridfinityClipCount,
      gridfinityLargePlate: Math.max(piece.count.x, piece.count.z) > MAX_GRIDFINITY_UNITS ? true : undefined,
      gridfinityPaddingBack: piece.padding.back,
      gridfinityPaddingFront: piece.padding.front,
      gridfinityPaddingLeft: piece.padding.left,
      gridfinityPaddingRight: piece.padding.right,
      gridfinityPuzzleSides: sides,
      rotationPivot: undefined,
    };
    Object.assign(made, gridfinitySize("baseplate", { ...piece.count, y: 1 }, false, GRIDFINITY_GRID, gridfinityGrowth(made), swallowtail, plate.gridfinityMagnets === true, plateMagnetDepth(plate)));
    return plate.paint?.length ? { ...made, paint: repaint(made) } : made;
  });
}

/**
 * The strips of a plate split with its padding as separate parts (Discussion #2236), as its pieces are made
 * (gridfinityPlatePieces): the plate's settings, joined as its pieces are, its name numbered, laid where its padding was;
 * a strip has no padding, half cells or puzzle of its own, and its size is its own.
 */
export function gridfinityPaddingStripShapes(plate: WorkplaneShape, strips: GridfinityPaddingStrip[], name: string, newId: () => string, repaint: (strip: WorkplaneShape) => NonNullable<WorkplaneShape["paint"]>): WorkplaneShape[] {
  const clipped = gridfinityPlateSplitsWithClips(plate);
  const swallowtail = !clipped || plate.gridfinitySwallowtail === true;
  return strips.map((strip, k) => {
    const made: WorkplaneShape = {
      ...plate,
      ...gridfinityPlateToWorld(strip, plate),
      id: newId(),
      name: `${name} ${k + 1}`,
      gridfinitySwallowtail: swallowtail ? true : plate.gridfinitySwallowtail,
      gridfinitySwallowtailCorners: undefined,
      gridfinityClipCount: clipped ? strip.keys : plate.gridfinityClipCount,
      gridfinityLargePlate: undefined,
      gridfinityHalfCells: undefined,
      gridfinityPaddingBack: undefined,
      gridfinityPaddingFront: undefined,
      gridfinityPaddingLeft: undefined,
      gridfinityPaddingRight: undefined,
      gridfinityPuzzleSides: undefined,
      gridfinityStrip: strip.joins,
      width: strip.width,
      depth: strip.depth,
      rotationPivot: undefined,
    };
    return plate.paint?.length ? { ...made, paint: repaint(made) } : made;
  });
}

/**
 * The keys for the seams of a split plate (#1388): one for each pair of pockets across a seam, none for the plate's outer
 * sides, in one row in front of the plate's box. Each belongs to the piece left of or in front of its seam, whose pocket at
 * its right or back it fills, so that Add keys on that piece later replaces it.
 */
export function gridfinityPlatePieceKeys(pieces: WorkplaneShape[], split: Array<Pick<GridfinityPlatePiece, "seams">>, box: { minX: number; maxZ: number; minY: number }, key: WorkplaneShape, keyDepth: number, name: string, newId: () => string): WorkplaneShape[] {
  // A key for each of the piece's own pockets at its back and right on a cut side (fewer with Corner pockets only, Discussion #1859).
  const owners = pieces.flatMap((piece, k) => gridfinityPlan(piece).pockets.filter((pocket) => (pocket.side === "back" || pocket.side === "right") && split[k].seams.includes(pocket.side)).map(() => piece.id));
  return gridfinitySwallowtailKeys(pieces[0], box, key, keyDepth, owners.length, name, newId).map((made, k) => ({ ...made, gridfinityKeyOf: owners[k] }));
}

/**
 * Whether a plate is split into pieces joined by the GridFlock puzzle (yawkat/GridFlock) rather than keys or clips: a
 * baseplate with the puzzle switched on.
 */
export function gridfinityPlateSplitsWithPuzzle(plate: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityOutline" | "gridfinityPuzzle"> & Pick<WorkplaneShape, "kind">) {
  return plate.kind === "gridfinity" && normalizeGridfinityType(plate.gridfinityType) === "baseplate" && !normalizeGridfinityOutline(plate.gridfinityOutline) && plate.gridfinityPuzzle === true;
}

/** Whether a plate is split into pieces joined by clips rather than Swallowtail keys: a baseplate with clip notches. */
export function gridfinityPlateSplitsWithClips(plate: GridfinityShapeFields & Pick<WorkplaneShape, "kind">) {
  return plate.kind === "gridfinity" && normalizeGridfinityType(plate.gridfinityType) === "baseplate" && !normalizeGridfinityOutline(plate.gridfinityOutline) && plate.gridfinityClipNotches === true;
}

/**
 * The clips for the seams of a split plate with clip notches: one for each pair of notches across a seam, as the keys of a
 * Swallowtail plate, none for the plate's outer sides, in one row in front of the plate's box, behind its keys if it has
 * them. Each belongs to the piece left of or in front of its seam, so that Add clips on that piece later replaces it.
 */
export function gridfinityPlatePieceClips(pieces: WorkplaneShape[], split: Array<Pick<GridfinityPlatePiece, "keys">>, box: { minX: number; maxZ: number; minY: number }, clip: WorkplaneShape, clipDepth: number, name: string, newId: () => string): WorkplaneShape[] {
  const owners = pieces.flatMap((piece, k) => Array<string>(split[k].keys).fill(piece.id));
  return gridfinityClips(pieces[0], box, clip, clipDepth, owners.length, name, newId).map((made, k) => ({ ...made, gridfinityClipOf: owners[k] }));
}

/**
 * The scene with a plate split into its pieces (#1388): the pieces in the plate's place, its keys and clips from before
 * gone, the new keys and clips last.
 */
export function gridfinitySceneWithPieces(shapes: WorkplaneShape[], plateId: string, pieces: WorkplaneShape[], keys: WorkplaneShape[], clips: WorkplaneShape[] = []) {
  return gridfinitySceneWithClips(gridfinitySceneWithKeys(shapes.flatMap((shape) => (shape.id === plateId ? pieces : [shape])), plateId, keys), plateId, clips);
}

/** The clearance of a Swallowtail plate's keys on every side (#1061), to 0.01 mm. */
export function gridfinitySwallowtailClearance(shape: Pick<GridfinityShapeFields, "gridfinitySwallowtailClearance">) {
  return Math.round(clampLabel(shape.gridfinitySwallowtailClearance, DEFAULT_GRIDFINITY_SWALLOWTAIL_CLEARANCE, 0, MAX_GRIDFINITY_SWALLOWTAIL_CLEARANCE) * 100) / 100;
}

/**
 * A Swallowtail key's outline (#1061), lying flat, its length along x and its middle at 0: two pocket halves back to
 * back, smaller than the pocket by the clearance on every side, with a slot into each end so the end squeezes past the lip.
 */
export function gridfinitySwallowtailKeyOutline(clearance: number) {
  const a = SWALLOWTAIL_LENGTH - clearance;
  const w = SWALLOWTAIL_WIDE / 2 - clearance;
  const n = SWALLOWTAIL_NECK / 2 - clearance;
  const s = SWALLOWTAIL_SLOT_WIDTH / 2;
  const b = a - SWALLOWTAIL_SLOT_LENGTH;
  return [
    { x: 0, z: -n }, { x: a, z: -w }, { x: a, z: -s }, { x: b, z: -s }, { x: b, z: s }, { x: a, z: s }, { x: a, z: w },
    { x: 0, z: n }, { x: -a, z: w }, { x: -a, z: s }, { x: -b, z: s }, { x: -b, z: -s }, { x: -a, z: -s }, { x: -a, z: -w },
  ];
}

/** The key's outline as a sketch at the plate's clearance, for the key bodies its Add keys lays out (#1061). */
export function gridfinitySwallowtailKeyProfile(plate: Pick<GridfinityShapeFields, "gridfinitySwallowtailClearance">): SketchProfile {
  const outline = gridfinitySwallowtailKeyOutline(gridfinitySwallowtailClearance(plate));
  const ids = outline.map((_, k) => `swallowtail-key-${k}`);
  return {
    points: outline.map((p, k) => ({ id: ids[k], x: p.x, z: p.z, mode: "corner" as const })),
    segments: outline.map((_, k) => ({ id: `${ids[k]}-s`, startId: ids[k], endId: ids[(k + 1) % ids.length], kind: "line" as const })),
  };
}

/** A notch cut out of a side's wall, partly open (#455): from and to along the side (x across, z deep), its bottom's height. */
export type GridfinityNotch = { side: GridfinityWall; from: number; to: number; bottom: number };

/** The walls at a side's two ends: towards -x on a back or front side, towards -z on a left or right one, first. */
const OPENING_ENDS: Record<GridfinityWall, [GridfinityWall, GridfinityWall]> = { back: ["left", "right"], front: ["left", "right"], left: ["back", "front"], right: ["back", "front"] };

/** To a millionth of a millimetre, so an opening's numbers read as they are typed. */
function openingRound(value: number) {
  return Math.round(value * 1e6) / 1e6;
}

/** Where an opening's depth is measured from: the lip's top after its chamfer, or the bin's top without the lip. */
function openingTop({ top, lip, lipChamfer }: { top: number; lip: boolean; lipChamfer: number }) {
  return lip ? top + GRIDFINITY_LIP_HEIGHT - lipChamfer * Math.SQRT1_2 : top;
}

/**
 * Which sides switched open are open in full, as before (#682), and the notches of those opened only partly (#455). A
 * side's straight part runs between its corners, kept as wide as the wall is thick, or to the outline beside a side
 * open in full. Whether a set width is the full wall is judged with the corners kept, so it does not change with its
 * neighbours, and a side whose straight part has no room for the narrowest opening is open in full. A bin built solid
 * takes no notch.
 */
function openingStates(plan: { switched: Record<GridfinityWall, boolean>; openings: GridfinityOpening[]; size: { width: number; depth: number }; rim: boolean; top: number; dividerTop: number; dividerHeightTop: number; lip: boolean; floor: number; wallThickness: number; lipChamfer: number; solid: boolean }) {
  const corner = Math.max(GRIDFINITY_BIN_RADIUS, plan.wallThickness);
  const shut: Record<GridfinityWall, boolean> = { back: false, front: false, left: false, right: false };
  const straight = (side: GridfinityWall, open: Record<GridfinityWall, boolean>) => {
    const half = (side === "back" || side === "front" ? plan.size.width : plan.size.depth) / 2;
    const [start, end] = OPENING_ENDS[side];
    return [-half + (open[start] ? 0 : corner), half - (open[end] ? 0 : corner)];
  };
  const entryOf = (side: GridfinityWall) => plan.openings.find((entry) => entry.side === side);
  const fullWidth = (side: GridfinityWall) => {
    const width = entryOf(side)?.width;
    const [a0, a1] = straight(side, shut);
    return width === undefined || a1 - a0 < MIN_GRIDFINITY_OPENING_WIDTH || width >= a1 - a0 - OPENING_SNAP;
  };
  const room = (side: GridfinityWall) => {
    const [a0, a1] = straight(side, shut);
    return a1 - a0 >= MIN_GRIDFINITY_OPENING_WIDTH;
  };
  const bottomOf = (side: GridfinityWall) => {
    const depth = entryOf(side)?.depth;
    if (depth === undefined) return plan.floor;
    const height = openingTop(plan);
    const bottom = height - clamp(depth, MIN_GRIDFINITY_OPENING_DEPTH, Math.max(MIN_GRIDFINITY_OPENING_DEPTH, height - plan.floor));
    if (bottom <= plan.floor + OPENING_SNAP) return plan.floor;
    // Off the ledge, off the top of dividers set lower (#1560), and off the bends of a rim's foot (Discussion #2399).
    const at = [plan.dividerTop, plan.dividerHeightTop, ...(plan.rim ? rimFootCreases(plan.wallThickness) : [])].find((top) => Math.abs(bottom - top) < OPENING_LEDGE_CLEAR);
    if (at === undefined) return openingRound(bottom);
    return Math.max(plan.floor, openingRound(bottom < at - 1e-9 ? at - OPENING_LEDGE_CLEAR : at + OPENING_LEDGE_CLEAR));
  };
  const open = Object.fromEntries(LABEL_WALLS.map((side) => [side, plan.switched[side] && (plan.solid || !room(side) || (fullWidth(side) && bottomOf(side) === plan.floor))])) as Record<GridfinityWall, boolean>;
  const notches = plan.solid ? [] : LABEL_WALLS.filter((side) => plan.switched[side] && !open[side]).flatMap((side): GridfinityNotch[] => {
    const entry = entryOf(side)!;
    const [a0, a1] = straight(side, open);
    const length = a1 - a0;
    const width = fullWidth(side) ? length : clamp(entry.width!, MIN_GRIDFINITY_OPENING_WIDTH, length);
    const distance = clamp(entry.distance ?? 0, 0, length - width);
    const from = entry.align === "start" ? a0 + distance : entry.align === "end" ? a1 - distance - width : (a0 + a1) / 2 - width / 2;
    return [{ side, from: openingRound(from), to: openingRound(from + width), bottom: bottomOf(side) }];
  });
  return { open, notches };
}

/**
 * Whether a bin switched open on every side still has a wall, a side opened only partly: judged with the wall's own
 * 0.95 mm, as the wall's setting is what this decides.
 */
function partlyOpen(shape: GridfinityShapeFields, plan: { type: GridfinityType; rim: boolean; top: number; lip: boolean; size: { width: number; depth: number }; openings: GridfinityOpening[]; lipChamfer: number }) {
  if (plan.type === "baseplate" || plan.openings.length === 0) return false;
  const wallThickness = DEFAULT_GRIDFINITY_WALL_THICKNESS;
  const floor = floorHeight(shape.gridfinityFloorHeight, { ...plan, wallThickness });
  if (!openFits({ ...plan, floor })) return false;
  const switched = Object.fromEntries(LABEL_WALLS.map((wall) => [wall, shape[GRIDFINITY_OPEN_WALL_KEYS[wall]] === true])) as Record<GridfinityWall, boolean>;
  const dividerTop = gridfinityDividerTop(plan.type, plan.top, plan.lip);
  return openingStates({ ...plan, dividerTop, dividerHeightTop: dividerTop, switched, floor, wallThickness, solid: false }).notches.length > 0;
}

/** The radius of the inside's corners: the outline's, set in by the wall with its centres kept; square from a wall of 3.75 mm. */
function gridfinityInnerRadius(wallThickness: number) {
  return Math.max(0, GRIDFINITY_BIN_RADIUS - wallThickness);
}

/** The thickest wall a bin of this size takes: where its walls meet, or 1.4 mm on a tray with the rim. */
function wallMaxThickness(size: { width: number; depth: number }, rim: boolean) {
  return rim ? MAX_GRIDFINITY_TRAY_RIM_WALL : Math.max(MIN_GRIDFINITY_WALL_THICKNESS, Math.min(size.width, size.depth) / 2);
}

export type GridfinityPlan = ReturnType<typeof gridfinityPlan>;

/**
 * The highest floor a stacked bin still clears (#455): with the lip, where the lip's support leaves the wall, at most
 * the ledge 0.85 mm under the top, so a stacked bin's feet keep at least 0.5 mm clear; without it the top, a solid
 * block. Within FLOOR_SNAP of the 1.2 mm floor there is nothing to raise.
 */
function floorMaxHeight({ type, top, lip, wallThickness }: { type: GridfinityType; top: number; lip: boolean; wallThickness: number }) {
  const min = floorMinHeight(type);
  if (type === "baseplate") return min;
  const max = lip ? Math.min(top - (LIP[0][0] - wallThickness), top - LABEL_DROP) : top;
  return max < min + FLOOR_SNAP + 1e-9 ? min : max;
}

/** The highest floor of all (#1126): with the lip, the lip's top, which fills the lip into a solid block no bin stacks on. */
function floorFullHeight(plan: { type: GridfinityType; top: number; lip: boolean; wallThickness: number }) {
  return plan.lip ? plan.top + GRIDFINITY_LIP_HEIGHT : floorMaxHeight(plan);
}

/**
 * The floor as it is built: its own height within what a stacked bin clears, raised onto the highest within FLOOR_SNAP
 * of it; with the lip, a value from the lip's top up is built at the lip's top (#1126). A height in between, saved
 * before or left there by a thinner wall or the lip switched on, stays at the highest a stacked bin clears, as it did.
 */
function floorHeight(value: number | undefined, plan: { type: GridfinityType; top: number; lip: boolean; wallThickness: number }) {
  const full = floorFullHeight(plan);
  if (value !== undefined && value >= full - 1e-9) return full;
  const max = floorMaxHeight(plan);
  const min = floorMinHeight(plan.type);
  const height = clampLabel(value, min, min, max);
  // A little over FLOOR_SNAP, as 21 - 20.95 comes out as 0.05000000000000071.
  return max - height < FLOOR_SNAP + 1e-9 ? max : height;
}

/** The highest floor a stacked bin still clears. */
export function gridfinityFloorMaxHeight(shape: GridfinityShapeFields) {
  return floorMaxHeight(gridfinityPlan(shape));
}

/** The highest floor this bin takes, for its slider: with the lip, the lip's top (#1126). */
export function gridfinityFloorFullHeight(shape: GridfinityShapeFields) {
  return floorFullHeight(gridfinityPlan(shape));
}

/** The floor's height inside the bin as it is built, measured from the underside. */
export function gridfinityFloorHeight(shape: GridfinityShapeFields) {
  return gridfinityPlan(shape).floor;
}

/** The chamfer on the lip's top as it is built (#780): none without the lip, at most 1 mm, to 0.01 mm. */
export function gridfinityLipChamfer(shape: GridfinityShapeFields) {
  return gridfinityPlan(shape).lipChamfer;
}

/** The radius of a baseplate's outer corners as it is built (#856): 4 mm unless it is set, from 0 (square) to 4, to 0.01 mm, and 4 within CORNER_SNAP of it. */
export function gridfinityCornerRadius(shape: GridfinityShapeFields) {
  return gridfinityPlan(shape).cornerRadius;
}

/** The radius of a bin's outer corners above its feet as it is built (#856): 3.75 mm unless it is set, from 0 (square), to 0.01 mm, and 3.75 within CORNER_SNAP of it. */
export function gridfinityBinCornerRadius(shape: GridfinityShapeFields) {
  return gridfinityPlan(shape).wallRadius;
}

/** Whether a bin has an outer corner to round (#856): not where every corner is square on an open side, nor on a baseplate or a tray. */
export function gridfinityBinCornerFits(shape: GridfinityShapeFields) {
  const plan = gridfinityPlan(shape);
  return plan.type === "bin" && Object.values(gridfinityOpenCorners(plan.open)).some((square) => !square);
}

/** The lowest floor the bin takes: 5.95 mm on its feet, 1.2 mm in a tray (#837). */
export function gridfinityFloorMinHeight(shape: GridfinityShapeFields) {
  return floorMinHeight(normalizeGridfinityType(shape.gridfinityType));
}

/** Whether the bin's floor can be raised at all: in a bin of 1 height unit with the lip, whose support reaches the floor, only to the lip's top. */
export function gridfinityFloorFits(shape: GridfinityShapeFields) {
  return gridfinityFloorFullHeight(shape) > gridfinityFloorMinHeight(shape);
}

/** The thickest wall the bin takes, for its slider. */
export function gridfinityWallMaxThickness(shape: GridfinityShapeFields) {
  const plan = gridfinityPlan(shape);
  return wallMaxThickness(plan.size, plan.rim);
}

/** The bin's wall thickness as it is built. */
export function gridfinityWallThickness(shape: GridfinityShapeFields) {
  return gridfinityPlan(shape).wallThickness;
}

/** Whether the bin's walls leave no inside, so it is built solid. */
export function gridfinityWallSolid(shape: GridfinityShapeFields) {
  return gridfinityPlan(shape).solid;
}

/**
 * Whether the bin has a wall to set: a bin with a side closed that is not a solid block. Worked out without the wall's own
 * setting, so the row stays at the thickest wall, which builds the bin solid.
 */
export function gridfinityWallFits(shape: GridfinityShapeFields) {
  const fields = { ...shape, gridfinityWallThickness: undefined };
  return gridfinityOpenFits(fields) && !Object.values(gridfinityPlan(fields).open).every(Boolean);
}

export type GridfinityWall = "back" | "front" | "left" | "right";
type FlatPoint = { x: number; z: number };

/** Each wall's own shelf settings, in the order the walls are built and listed: its switch, width, length and offset. */
export const GRIDFINITY_LABEL_WALL_KEYS = {
  back: { on: "gridfinityLabelBack", width: "gridfinityLabelBackWidth", length: "gridfinityLabelBackLength", offset: "gridfinityLabelBackOffset" },
  front: { on: "gridfinityLabelFront", width: "gridfinityLabelFrontWidth", length: "gridfinityLabelFrontLength", offset: "gridfinityLabelFrontOffset" },
  left: { on: "gridfinityLabelLeft", width: "gridfinityLabelLeftWidth", length: "gridfinityLabelLeftLength", offset: "gridfinityLabelLeftOffset" },
  right: { on: "gridfinityLabelRight", width: "gridfinityLabelRightWidth", length: "gridfinityLabelRightLength", offset: "gridfinityLabelRightOffset" },
} as const;
const LABEL_WALLS = Object.keys(GRIDFINITY_LABEL_WALL_KEYS) as GridfinityWall[];
/** The walls a shelf's two ends run into, its left end first as seen from inside the bin. */
const LABEL_SIDE_WALLS: Record<GridfinityWall, [GridfinityWall, GridfinityWall]> = { back: ["left", "right"], front: ["right", "left"], left: ["front", "back"], right: ["back", "front"] };
/** How far a shelf's piece reaches into the wall behind it and past the walls at its ends, cut off again at the bin's inside. */
const LABEL_PAST = 1;
/**
 * A set length that ends closer to a wall than this runs into it, as one does that stops this close in
 * front of a side shelf's front: a slot that narrow would not print. A side shelf meets this one only
 * when it reaches at least this far past its front.
 */
const LABEL_END_SNAP = 1;
/** The smallest a corner piece is squeezed down to, and the front left straight between two rounded front corners. */
const LABEL_MIN_FRONT = 1;
/** Kept between a corner piece and anything near it, and between a hidden end and the front of the shelf it is in. */
const LABEL_CLEARANCE = 0.5;
/** How far the lip's 45 degree support leans into the bin past the wall at the shelf's top: 0.8 mm with a wall of 0.95, none from 1.75. */
function labelLipLean(wallThickness: number) {
  return Math.max(0, GRIDFINITY_LEDGE_INSET - wallThickness);
}

/** How far the lip's support leans in over a shelf at the top of its letters (#1308): 1.2 mm with a wall of 0.95, none from 2.15. */
function labelTextLean(plan: { lip: boolean; wallThickness: number }) {
  // The support rises at 45 degrees: at the letters' top it leans in as it would over a wall that much thinner.
  return plan.lip ? labelLipLean(plan.wallThickness - GRIDFINITY_LABEL_TEXT_HEIGHT) : 0;
}

/**
 * A shelf's cross-section pushed along its wall from u = from to u = to; u runs left to right seen
 * from inside the bin, 0 in the middle. With `strip`, only the band of the straight front strip's
 * height, from the wall out to `width`; with `slope`, that band out to `width` and on in front of it
 * with its underside rising at 45 degrees to the top.
 */
export type GridfinityLabelProfile = { wall: GridfinityWall; width: number; from: number; to: number; strip?: boolean; slope?: boolean };
/**
 * A corner piece over the plan: from `at`, legs of `size` along a and b; a triangle (chamfer), or
 * the square less a quarter circle (round). It reaches back beyond `at` by `reachA` against a and
 * `reachB` against b, into what it is cut from or into a wall, so that none of its faces lies exactly
 * on a face it trims or meets there.
 */
export type GridfinityLabelCornerShape = { at: FlatPoint; a: FlatPoint; b: FlatPoint; size: number; round: boolean; reachA: number; reachB: number };

/** A closed outline without the points that fall on the next one, which would be edges of no length. */
function distinctPoints<T extends { x: number; z: number }>(outline: T[]) {
  return outline.filter((p, i) => {
    const q = outline[(i + 1) % outline.length];
    return Math.hypot(p.x - q.x, p.z - q.z) > 1e-9;
  });
}

/** The corner piece's outline over the plan, and for a round one the circle taken out of it. */
export function gridfinityLabelCornerOutline(c: GridfinityLabelCornerShape) {
  const point = (u: number, v: number) => ({ x: c.at.x + c.a.x * u + c.b.x * v, z: c.at.z + c.a.z * u + c.b.z * v });
  const ra = c.reachA;
  const rb = c.reachB;
  // Both shapes stay within `size` along a and b, beyond `at` only by the reach; a reach of 0 leaves a
  // point twice, which the kernel would take for an edge of no length.
  if (!c.round) {
    const outline = [point(-ra, -rb), point(c.size, -rb), point(c.size, 0), point(0, c.size), point(-ra, c.size)];
    return { outline: distinctPoints(outline), circle: null };
  }
  return { outline: [point(-ra, -rb), point(c.size, -rb), point(c.size, c.size), point(-ra, c.size)], circle: { centre: point(c.size, c.size), radius: c.size } };
}

export type GridfinityLabelPieces = {
  top: number;
  floor: number;
  /** How deep the shelves' straight front strip is: LABEL_LAND, or LABEL_SWAP_LAND with swappable labels. */
  land: number;
  /**
   * The bin's inside the pieces are cut to: half sizes and corner radius of the inner wall, and the open sides it reaches
   * out through to the outline, the wall's thickness further (the exact body cuts them to that; the display mesh runs the
   * inside on and cuts them off at the outline); only when a side is open, so a closed bin's pieces are as before.
   */
  inside: { hx: number; hz: number; radius: number; open?: Record<GridfinityWall, boolean>; wallThickness?: number };
  /**
   * Each shelf, with the round corners taken off the front of a shelf that stops short of the walls, and the room on its
   * top its letters take (#1308): from and to along its wall as the profile's, near and far out from the wall.
   */
  shelves: Array<{ profile: GridfinityLabelProfile; notches: GridfinityLabelCornerShape[]; room: { from: number; to: number; near: number; far: number }; slot?: GridfinityLabelSlot }>;
  /** The rounding or chamfer where a shelf meets a wall or another shelf, trimmed to lie under the shelves it joins. */
  corners: Array<GridfinityLabelCornerShape & { under: GridfinityLabelProfile[] }>;
};

/**
 * A swappable label's slot in a shelf (Discussion #2509): from and to along its wall, as the profile's, how far from the
 * wall it starts, the label's length and width, and how high the label catch's ridge stands in it, missing for none.
 * Between the lips at its ends it is open at the top.
 */
type GridfinityLabelSlot = { from: number; to: number; back: number; label: { length: number; width: number }; catch?: number };

function clampLabel(value: number | undefined, fallback: number, min: number, max: number) {
  return Number.isFinite(value) ? clamp(value as number, min, max) : fallback;
}

/** The inner half sizes of a bin of this plan: from the middle to the inner wall, across and deep. */
function labelInside(plan: GridfinityPlan) {
  return { hx: plan.size.width / 2 - plan.wallThickness, hz: plan.size.depth / 2 - plan.wallThickness };
}

/**
 * The largest rounding or chamfer the shelves take: 10 mm, but never so much that a shelf of the
 * smallest width with its corner reaches within 1 mm of the middle, which happens in a bin one cell of
 * the half-size grid wide or deep, or with a thick wall.
 */
export function gridfinityLabelMaxCornerSize(plan: GridfinityPlan) {
  const { hx, hz } = labelInside(plan);
  return Math.max(0, Math.min(MAX_GRIDFINITY_LABEL_CORNER_SIZE, Math.min(hx, hz) - 1 - MIN_GRIDFINITY_LABEL_WIDTH));
}

/** The rounding or chamfer the shelves are set to, in mm, as it is built. */
export function gridfinityLabelCornerSize(shape: GridfinityShapeFields) {
  return clampLabel(shape.gridfinityLabelCornerSize, DEFAULT_GRIDFINITY_LABEL_CORNER_SIZE, 0, gridfinityLabelMaxCornerSize(gridfinityPlan(shape)));
}

/** The widest a shelf with its top at `top` and a front strip `land` deep can be for its underside to end LABEL_FLOOR_CLEARANCE above the floor. */
function labelFloorWidth(plan: GridfinityPlan, top = plan.dividerTop, land = LABEL_LAND) {
  return (top - land - plan.floor - LABEL_FLOOR_CLEARANCE) / LABEL_RISE;
}

/**
 * The front strip of shelves with their top at `top`: deep enough for the slots of swappable labels (Discussion #2509)
 * where they are switched on and a shelf of the smallest width still ends above the floor with it, else LABEL_LAND.
 */
function labelLand(shape: GridfinityShapeFields, plan: GridfinityPlan, top = plan.dividerTop) {
  return shape.gridfinityLabelSwap === true && labelFloorWidth(plan, top, LABEL_SWAP_LAND) >= MIN_GRIDFINITY_LABEL_WIDTH ? LABEL_SWAP_LAND : LABEL_LAND;
}

/** Whether a bin can have label shelves: 3 height units or more (any tray), room above the floor for the narrowest shelf, and across the inside for it and 1 mm. */
export function gridfinityLabelFits(shape: GridfinityShapeFields) {
  const plan = gridfinityPlan(shape);
  const { hx, hz } = labelInside(plan);
  return plan.type !== "baseplate" && (plan.type === "tray" || plan.count.y >= MIN_GRIDFINITY_LABEL_HEIGHT_UNITS) && labelFloorWidth(plan) >= MIN_GRIDFINITY_LABEL_WIDTH && Math.min(hx, hz) >= 1 + MIN_GRIDFINITY_LABEL_WIDTH;
}

/**
 * Whether a bin has label shelves set where they are built: in its compartments where it has them (#554), else along the
 * walls that are not switched open (#455).
 */
export function gridfinityLabelShelvesSet(shape: GridfinityShapeFields) {
  const compartments = gridfinityCompartments(shape);
  if (compartments) return compartments.cells.some((cell) => gridfinityCompartmentLabel(shape, cell.column, cell.row) !== null);
  const { switched } = gridfinityPlan(shape);
  return LABEL_WALLS.some((wall) => shape[GRIDFINITY_LABEL_WALL_KEYS[wall].on] === true && !switched[wall]);
}

/**
 * The widest shelf a wall takes: its underside ends above the floor, and across the bin the
 * shelves and their corner pieces leave at least 2 mm open, between two shelves facing each
 * other or between a shelf and the wall opposite it, so the bin is never closed off.
 */
export function gridfinityLabelMaxWidth(shape: GridfinityShapeFields, wall: GridfinityWall) {
  const plan = gridfinityPlan(shape);
  const { hx, hz } = labelInside(plan);
  const size = gridfinityLabelCornerSize(shape);
  const max = labelFloorWidth(plan, plan.dividerTop, labelLand(shape, plan));
  // A shelf set on a side switched open is not built, so it faces nothing.
  const on = (side: GridfinityWall) => shape[GRIDFINITY_LABEL_WALL_KEYS[side].on] === true && !plan.switched[side];
  const [half, facing] = wall === "back" || wall === "front" ? [hz, on(wall === "back" ? "front" : "back")] : [hx, on(wall === "left" ? "right" : "left")];
  return Math.min(max, facing ? half - 1 - size : 2 * half - 2 - size);
}

/** A wall's shelf width as it is built: its own, else 14 mm, within what the wall takes. */
export function gridfinityLabelWidth(shape: GridfinityShapeFields, wall: GridfinityWall) {
  const max = gridfinityLabelMaxWidth(shape, wall);
  return clampLabel(shape[GRIDFINITY_LABEL_WALL_KEYS[wall].width], Math.max(MIN_GRIDFINITY_LABEL_WIDTH, Math.min(DEFAULT_GRIDFINITY_LABEL_WIDTH, max)), MIN_GRIDFINITY_LABEL_WIDTH, Math.max(MIN_GRIDFINITY_LABEL_WIDTH, max));
}

/** A wall's set length as it is built: 0 for wall to wall, else at least LABEL_MIN_LENGTH. */
export function gridfinityLabelLength(shape: GridfinityShapeFields, wall: GridfinityWall) {
  const length = shape[GRIDFINITY_LABEL_WALL_KEYS[wall].length];
  return Number.isFinite(length) && (length as number) > 0 ? Math.max(LABEL_MIN_LENGTH, length as number) : 0;
}

/**
 * How close to a wall an end runs into it: LABEL_END_SNAP from the wall's face beside the shelf's top,
 * where the lip's support leans into the bin by up to 0.8 mm, less as the wall grows.
 */
function labelEndSnap(plan: { lip: boolean; wallThickness: number }) {
  return LABEL_END_SNAP + (plan.lip ? labelLipLean(plan.wallThickness) : 0);
}

/** Whether a shelf of this length on a wall of this half length runs from wall to wall: it would leave at most the snap at both ends. */
function labelFull(length: number, along: number, snap: number) {
  return length === 0 || length >= 2 * (along - snap);
}

/**
 * A wall's longest length worth setting (the wall itself), how far a shelf of its set length can
 * move in whole millimetres, as its slider steps (0 when it runs wall to wall; an end left less
 * than 1 mm from the wall runs into it anyway), and the bin's inside across the wall, the most a
 * width could be.
 */
export function gridfinityLabelLimits(shape: GridfinityShapeFields, wall: GridfinityWall) {
  const plan = gridfinityPlan(shape);
  const { hx, hz } = labelInside(plan);
  const [along, across] = wall === "back" || wall === "front" ? [hx, hz] : [hz, hx];
  const length = gridfinityLabelLength(shape, wall);
  return { length: 2 * along, offset: labelFull(length, along, labelEndSnap(plan)) ? 0 : Math.floor(along - length / 2), across: 2 * across };
}

/** A point of the bin's inside in the shape's frame from a wall's own (u along it, v out from it). */
function labelPoint(wall: GridfinityWall, hx: number, hz: number, u: number, v: number): FlatPoint {
  if (wall === "back") return { x: u, z: -hz + v };
  if (wall === "front") return { x: -u, z: hz - v };
  if (wall === "left") return { x: -hx + v, z: -u };
  return { x: hx - v, z: u };
}

/** The bin's label shelves as pieces for the mesh and the exact body, or null when it has none. */
export function gridfinityLabelPieces(shape: GridfinityShapeFields): GridfinityLabelPieces | null {
  // A bin with dividers has labels in its compartments instead (#554); its shelves' settings are kept for a bin without.
  if (!gridfinityLabelFits(shape) || gridfinityCompartments(shape)) return null;
  const plan = gridfinityPlan(shape);
  // A side switched open has no shelf, its wall gone (#682) or only notched (#455); the setting is kept for when it is closed again.
  const walls = LABEL_WALLS.filter((wall) => shape[GRIDFINITY_LABEL_WALL_KEYS[wall].on] === true && !plan.switched[wall]);
  if (walls.length === 0) return null;
  const size = gridfinityLabelCornerSize(shape);
  const round = (shape.gridfinityLabelCorner ?? DEFAULT_GRIDFINITY_LABEL_CORNER) !== "chamfer";
  const { hx, hz } = labelInside(plan);
  const widthOf = (wall: GridfinityWall) => gridfinityLabelWidth(shape, wall);
  const snap = labelEndSnap(plan);
  const spanOf = (wall: GridfinityWall, along: number): LabelSpan => {
    const length = gridfinityLabelLength(shape, wall);
    if (labelFull(length, along, snap)) return { centre: 0, length: 2 * along, short: [false, false] };
    const setOffset = shape[GRIDFINITY_LABEL_WALL_KEYS[wall].offset];
    const offset = Number.isFinite(setOffset) ? (setOffset as number) : 0;
    // The offset is along the editor's axes: right on the back and front walls, towards the front on the sides.
    const sign = wall === "back" || wall === "right" ? 1 : -1;
    const centre = clamp(sign * offset, -along + length / 2, along - length / 2);
    return { centre, length, short: [centre - length / 2 > -along + snap, centre + length / 2 < along - snap] };
  };
  const pieces = labelPiecesIn({ hx, hz, walls, widthOf, spanOf, size, round, top: plan.dividerTop, floor: plan.floor, land: labelLand(shape, plan), open: plan.open, wallThickness: plan.wallThickness, lean: labelTextLean(plan), catchHeight: gridfinityLabelCatches(shape).shelf });
  // On a tray a text lowers the shelves under it (#1501), not one on a swappable label (Discussion #2509), which the top does
  // not change; they meet in the corners, so they all go down together.
  const lettered = pieces.shelves.some(({ profile, slot }) => !slot && gridfinityLabelText(shape[GRIDFINITY_LABEL_TEXT_KEYS[profile.wall]]) !== "");
  return { ...pieces, top: labelTop(plan, lettered) };
}

/** A shelf's middle and length along its wall, and whether each end (0 at u = -along, 1 at u = along) stops short of the wall there. */
type LabelSpan = { centre: number; length: number; short: boolean[] };

/**
 * The shelves on the given walls of an inside of these half sizes as pieces, each with its span and width: how they
 * end, meet one another and the walls, and the corner pieces between them. An end at an open side runs out through it
 * as into a wall, and is cut off at the outline.
 */
function labelPiecesIn({ hx, hz, walls, widthOf, spanOf, size, round, top, floor, land, open, wallThickness, lean, catchHeight }: {
  hx: number;
  hz: number;
  walls: GridfinityWall[];
  widthOf: (wall: GridfinityWall) => number;
  spanOf: (wall: GridfinityWall, along: number) => LabelSpan;
  size: number;
  round: boolean;
  top: number;
  floor: number;
  /** The front strip's depth: LABEL_SWAP_LAND gives the shelves slots for swappable labels. */
  land: number;
  open?: Record<GridfinityWall, boolean>;
  wallThickness: number;
  /** How far the lip's support leans in over the letters at the shelves' wall (labelTextLean). */
  lean: number;
  /** How high the label catch's ridge stands in the slots, 0 for none (Discussion #2509). */
  catchHeight: number;
}): GridfinityLabelPieces {
  const alongOf = (wall: GridfinityWall) => (wall === "back" || wall === "front" ? hx : hz);
  const spans = new Map(walls.map((wall) => [wall, spanOf(wall, alongOf(wall))]));
  // The wall at an end, which end of that wall's shelf is here, and whether it has a shelf.
  const across = (wall: GridfinityWall, end: number) => {
    const side = LABEL_SIDE_WALLS[wall][end];
    return { side, sideEnd: LABEL_SIDE_WALLS[side].indexOf(wall), on: spans.has(side) };
  };
  // How far an end stops from the wall there, and how far the shelf reaches out from that wall.
  const gap = (wall: GridfinityWall, end: number) => {
    const span = spans.get(wall)!;
    const sign = end === 0 ? -1 : 1;
    return alongOf(wall) - sign * (span.centre + sign * span.length / 2);
  };
  const reach = (wall: GridfinityWall, end: number) => 2 * alongOf(wall) - gap(wall, 1 - end);
  // How far the shelf on the wall at an end reaches past this shelf's front.
  const past = (wall: GridfinityWall, end: number) => {
    const { side, sideEnd, on } = across(wall, end);
    return on ? reach(side, sideEnd) - widthOf(wall) : -Infinity;
  };
  // Whether that shelf reaches past this front, and whether this end stops on it.
  const covered = (wall: GridfinityWall, end: number) => past(wall, end) >= LABEL_END_SNAP;
  const lands = (wall: GridfinityWall, end: number) => gap(wall, end) < widthOf(across(wall, end).side) + LABEL_END_SNAP;
  // A short end is free unless it stops on the shelf at that end where that shelf runs into this wall or also stops on this one.
  const freeEnds = new Map(walls.map((wall) => [wall, [0, 1].map((end) => {
    if (!spans.get(wall)!.short[end]) return false;
    const { side, sideEnd, on } = across(wall, end);
    if (!on || !lands(wall, end)) return true;
    return spans.get(side)!.short[sideEnd] && !lands(side, sideEnd);
  })]));
  const free = (wall: GridfinityWall, end: number) => freeEnds.get(wall)![end];
  // A free end inside the shelf at the other end, which runs into this wall and past this front, is hidden: it gets no finish.
  const hiddenEnds = new Map(walls.map((wall) => [wall, [0, 1].map((end) => {
    const { side, sideEnd, on } = across(wall, 1 - end);
    return free(wall, end) && on && !free(side, sideEnd) && covered(wall, 1 - end) && reach(wall, 1 - end) < widthOf(side) + LABEL_END_SNAP;
  })]));
  const hidden = (wall: GridfinityWall, end: number) => hiddenEnds.get(wall)![end];
  // A corner piece of the size wanted where there is room for it, else as much as there is, but not below LABEL_MIN_FRONT.
  const fit = (wanted: number, room: number) => (room >= wanted ? wanted : room >= LABEL_MIN_FRONT ? room : 0);
  const notchOf = (wall: GridfinityWall) => Math.min(size, widthOf(wall) / 2, (spans.get(wall)!.length - LABEL_MIN_FRONT) / 2);
  // The front of the shelf at an end left straight past this shelf's front, less its own rounded end and LABEL_CLEARANCE.
  const straight = (wall: GridfinityWall, end: number) => {
    const { side, sideEnd } = across(wall, end);
    return past(wall, end) - (round && free(side, 1 - sideEnd) ? notchOf(side) + LABEL_CLEARANCE : 0);
  };
  const direction = (wall: GridfinityWall, du: number, dv: number) => {
    const o = labelPoint(wall, hx, hz, 0, 0);
    const p = labelPoint(wall, hx, hz, du, dv);
    return { x: p.x - o.x, z: p.z - o.z };
  };
  const fullProfile = (wall: GridfinityWall, w: number): GridfinityLabelProfile => ({ wall, width: w, from: -alongOf(wall) - LABEL_PAST, to: alongOf(wall) + LABEL_PAST });
  const shelves: GridfinityLabelPieces["shelves"] = [];
  const corners: GridfinityLabelPieces["corners"] = [];
  // How far along its wall a slot may reach at each end, clear of a corner piece in front of the shelf that would stand in the label's way.
  const slotEnds = new Map(walls.map((wall) => [wall, [-Infinity, Infinity]]));
  walls.forEach((wall) => {
    const along = alongOf(wall);
    const width = widthOf(wall);
    const point = (u: number, v: number) => labelPoint(wall, hx, hz, u, v);
    const { centre, length } = spans.get(wall)!;
    const finished = [0, 1].map((end) => free(wall, end) && !hidden(wall, end));
    const [from, to] = [0, 1].map((end) => {
      const sign = end === 0 ? -1 : 1;
      if (!free(wall, end)) return sign * (along + LABEL_PAST);
      if (!hidden(wall, end)) return centre + sign * length / 2;
      return sign * Math.min(along - gap(wall, end), widthOf(across(wall, 1 - end).side) - LABEL_CLEARANCE - along);
    });
    const notch = notchOf(wall);
    const notches: GridfinityLabelCornerShape[] = [];
    // The cuts reach out past the shelf's end and front, so no sliver of either is left standing.
    if (round && notch > 0 && finished[0]) notches.push({ at: point(from, width), a: direction(wall, 1, 0), b: direction(wall, 0, -1), size: notch, round: true, reachA: LABEL_PAST, reachB: LABEL_PAST });
    if (round && notch > 0 && finished[1]) notches.push({ at: point(to, width), a: direction(wall, -1, 0), b: direction(wall, 0, -1), size: notch, round: true, reachA: LABEL_PAST, reachB: LABEL_PAST });
    // The letters keep clear of the wall and the lip's support leaning over them, of the inner corners' rounding (wider than
    // the support leans at an end), of the front, of a free end and its rounding, and of a shelf on the wall at an end that
    // reaches in front of this one (#1308).
    const [roomFrom, roomTo] = [0, 1].map((end) => {
      const sign = end === 0 ? -1 : 1;
      const { side, sideEnd, on } = across(wall, end);
      const freeEnd = free(wall, end);
      const inset = freeEnd ? (finished[end] && round ? Math.max(LABEL_TEXT_EDGE, notch) : LABEL_TEXT_EDGE) : open?.[side] ? LABEL_TEXT_EDGE : Math.max(LABEL_TEXT_CLEAR, gridfinityInnerRadius(wallThickness));
      let stop = (freeEnd ? sign * (end === 0 ? from : to) : along) - inset;
      if (on && gap(side, sideEnd) < width) stop = Math.min(stop, along - widthOf(side));
      return sign * stop;
    });
    const room = { from: roomFrom, to: roomTo, near: LABEL_TEXT_CLEAR + lean, far: width - LABEL_TEXT_EDGE };
    shelves.push({ profile: { wall, width, from, to }, notches, room });
    // Beside a finished end, against the wall: short of its rounding, of the wall there and of a shelf on that wall that comes near.
    const endSize = (end: number) => {
      const { side, sideEnd, on } = across(wall, end);
      const s = Math.min(size, width - (round ? notch : 0) - LABEL_CLEARANCE, gap(wall, end) - LABEL_CLEARANCE);
      if (!on || gap(side, sideEnd) - size >= s + LABEL_CLEARANCE) return s;
      return fit(s, gap(wall, end) - widthOf(side) - size - LABEL_CLEARANCE);
    };
    const under = [fullProfile(wall, width)];
    if (finished[0] && endSize(0) > 0) corners.push({ at: point(from, 0), a: direction(wall, -1, 0), b: direction(wall, 0, 1), size: endSize(0), round, under, reachA: 0, reachB: LABEL_PAST });
    if (finished[1] && endSize(1) > 0) corners.push({ at: point(to, 0), a: direction(wall, 1, 0), b: direction(wall, 0, 1), size: endSize(1), round, under, reachA: 0, reachB: LABEL_PAST });
    // In front of an end that runs into the wall, against the wall or the shelf there: at most half the shelf's length.
    const meetSize = Math.min(size, length / 2);
    if (meetSize <= 0) return;
    [0, 1].forEach((end) => {
      if (free(wall, end)) return;
      // An open side has no wall to meet.
      if (open?.[LABEL_SIDE_WALLS[wall][end]]) return;
      const { side, sideEnd, on } = across(wall, end);
      const meets = on && !free(side, sideEnd) && covered(wall, end) && covered(side, sideEnd);
      const sideWidth = meets ? widthOf(side) : 0;
      let cornerSize = meetSize;
      if (meets) cornerSize = fit(Math.min(meetSize, spans.get(side)!.length / 2), Math.min(straight(wall, end), straight(side, sideEnd)));
      else if (on) {
        // None where the shelf on that wall stands in front of this one; clear of it where it starts beyond.
        const start = gap(side, sideEnd);
        if (start < width && covered(wall, end)) return;
        if (start >= width) cornerSize = fit(meetSize, start - width - size - LABEL_CLEARANCE);
      }
      if (cornerSize <= 0) return;
      const inward = end === 0 ? 1 : -1;
      const at = (end === 0 ? -along : along) + inward * sideWidth;
      slotEnds.get(wall)![end] = at + inward * (cornerSize + LABEL_CLEARANCE);
      // Where two shelves meet, the corner between their fronts is made once, by the first of the two.
      if (meets && walls.indexOf(side) < walls.indexOf(wall)) return;
      // Kept to the shelves and a band at the front strip's height, so nothing hangs down below the front edge. With
      // swappable labels the band is 2.6 mm deep: its underside rises at 45 degrees from the shelves' fronts and from the
      // wall, so the piece prints without supports (Discussion #2509), where that still reaches every point of its top.
      const sloped = land === LABEL_SWAP_LAND && cornerSize * (round ? 1 - Math.SQRT1_2 : 0.5) <= land;
      const band = (of: GridfinityWall, front: number): GridfinityLabelProfile => (sloped ? { ...fullProfile(of, front), slope: true } : { ...fullProfile(of, front + cornerSize), strip: true });
      const strips = [fullProfile(wall, width), band(wall, width)];
      if (meets) strips.push(fullProfile(side, sideWidth), band(side, sideWidth));
      else if (sloped) strips.push(band(side, 0));
      corners.push({ at: point(at, width), a: direction(wall, inward, 0), b: direction(wall, 0, 1), size: cornerSize, round, under: strips, reachA: LABEL_PAST, reachB: 0 });
    });
  });
  if (land === LABEL_SWAP_LAND) {
    // A slot starts clear of the stacking lip's support where it leans in over the shelf, which would fill its back: as far
    // in at the shelf's top as the support leans in at the letters' top less their height.
    const back = LABEL_SWAP_BACK + Math.max(0, lean - GRIDFINITY_LABEL_TEXT_HEIGHT);
    shelves.forEach((shelf) => {
      const { wall, width } = shelf.profile;
      const along = alongOf(wall);
      const labelWidth = width - back - LABEL_SWAP_FRONT;
      // Between the rails at the ends of the room its letters would have, clear of a corner piece in front of an end, and
      // short of a shelf at an end that starts in front of this one closer than the label is wide: it stands in the label's way.
      const [first, last] = slotEnds.get(wall)!.map((limit, end) => {
        const { side, sideEnd, on } = across(wall, end);
        const sign = end === 0 ? -1 : 1;
        return on && gap(side, sideEnd) < width + labelWidth ? sign * Math.min(sign * limit, along - widthOf(side) - LABEL_SWAP_RAIL) : limit;
      });
      const [from, to] = [Math.max(shelf.room.from + LABEL_SWAP_RAIL, first), Math.min(shelf.room.to - LABEL_SWAP_RAIL, last)];
      const label = { length: to - from - 2 * LABEL_SWAP_PLAY, width: labelWidth };
      // The label goes in from in front of the shelf, past the shelf on the wall facing it, or that wall's support.
      const facing = ({ back: "front", front: "back", left: "right", right: "left" } as const)[wall];
      const before = 2 * (wall === "back" || wall === "front" ? hz : hx) - width - (spans.has(facing) ? widthOf(facing) : back);
      if (label.length >= LABEL_SWAP_MIN_LENGTH - 1e-9 && label.width >= LABEL_SWAP_MIN_WIDTH - 1e-9 && before >= label.width) shelf.slot = { from, to, back, label, catch: catchHeight || undefined };
    });
  }
  return { top, floor, land, inside: { hx, hz, radius: gridfinityInnerRadius(wallThickness), ...(open && LABEL_WALLS.some((wall) => open[wall]) ? { open, wallThickness } : {}) }, shelves, corners };
}

/** The shelf's cross-section, wall side first: top, the straight strip at the front, the underside back down to the wall. */
function labelSection(pieces: GridfinityLabelPieces, width: number, strip = false, slope = false): Array<[v: number, y: number]> {
  const { top, land } = pieces;
  if (strip) return [[-LABEL_PAST, top], [width, top], [width, top - land], [-LABEL_PAST, top - land]];
  if (slope) return [[-LABEL_PAST, top], [width + land, top], [width, top - land], [-LABEL_PAST, top - land]];
  const bottom = top - land - width * LABEL_RISE;
  // The underside carries on into the wall, so no corner of the profile lies on the wall's face.
  return [[-LABEL_PAST, top], [width, top], [width, top - land], [-LABEL_PAST, bottom - LABEL_PAST * LABEL_RISE]];
}

/** The profile's cross-section at its two ends, as points in the shape's frame (x, y, z). */
export function gridfinityLabelProfileEnds(pieces: GridfinityLabelPieces, profile: GridfinityLabelProfile) {
  const { hx, hz } = pieces.inside;
  const at = (u: number) => labelSection(pieces, profile.width, profile.strip, profile.slope).map(([v, y]): Vec3 => {
    const p = labelPoint(profile.wall, hx, hz, u, v);
    return [p.x, y, p.z];
  });
  return { start: at(profile.from), end: at(profile.to) };
}

/**
 * What a swappable label's slot takes out of its shelf (Discussion #2509), as sections at the slot's back and past the
 * shelf's front in the shape's frame (x, y, z), each pushed from the one to the other: the slot under the lips, open at
 * the front, its roof sloping down to each end under the lip, and the opening between the lips, open at the top.
 */
export function gridfinityLabelSlotCuts(pieces: GridfinityLabelPieces, shelf: GridfinityLabelPieces["shelves"][number]): Array<{ start: Vec3[]; end: Vec3[] }> {
  const { slot, profile } = shelf;
  if (!slot) return [];
  const { hx, hz } = pieces.inside;
  const floor = pieces.top - LABEL_SWAP_FLOOR;
  const roof = pieces.top - LABEL_SWAP_SKIN;
  const cut = (section: Array<[u: number, y: number]>) => {
    const at = (v: number) => section.map(([u, y]): Vec3 => {
      const p = labelPoint(profile.wall, hx, hz, u, v);
      return [p.x, y, p.z];
    });
    return { start: at(slot.back), end: at(profile.width + LABEL_PAST) };
  };
  const { from, to } = slot;
  return [
    cut([[from, floor], [to, floor], [to, roof - LABEL_SWAP_LIP], [to - LABEL_SWAP_LIP, roof], [from + LABEL_SWAP_LIP, roof], [from, roof - LABEL_SWAP_LIP]]),
    cut([[from + LABEL_SWAP_LIP, floor], [to - LABEL_SWAP_LIP, floor], [to - LABEL_SWAP_LIP, pieces.top + LABEL_PAST], [from + LABEL_SWAP_LIP, pieces.top + LABEL_PAST]]),
  ];
}

/** How high the label catch's ridges stand in a shelf's slot and on a wall label's back, 0 for none (Discussion #2509). */
export function gridfinityLabelCatches(shape: Pick<GridfinityShapeFields, "gridfinityLabelCatch" | "gridfinityLabelCatchShelf" | "gridfinityLabelCatchWall">) {
  if (shape.gridfinityLabelCatch !== true) return { shelf: 0, wall: 0 };
  return {
    shelf: normalizeGridfinityLabelCatchHeight(shape.gridfinityLabelCatchShelf) ?? DEFAULT_GRIDFINITY_LABEL_CATCH_SHELF,
    wall: normalizeGridfinityLabelCatchHeight(shape.gridfinityLabelCatchWall) ?? DEFAULT_GRIDFINITY_LABEL_CATCH_WALL,
  };
}

/** Between the label's front edge and the ridge's foot, so the label is not pinched where it rests. */
const LABEL_CATCH_PLAY = 0.1;
/** How wide a shelf ridge's top is, before its ramp falls to the shelf's front edge. */
const LABEL_CATCH_TOP = 0.2;
/** How far a ridge reaches into the face it stands on, so the two are one body. */
const LABEL_CATCH_SINK = 0.1;

/**
 * The label catch's ridge across a shelf slot's floor at its front edge, between the lips (Discussion #2509): 45 degrees
 * up from the label, so the label rides over it on its way out too, and a ramp to the front. It sinks into the floor from
 * the front edge back, so the shelf's front stays one face.
 */
export function gridfinityLabelSlotCatch(pieces: GridfinityLabelPieces, { slot, profile }: GridfinityLabelPieces["shelves"][number]): { start: Vec3[]; end: Vec3[] } | null {
  if (!slot?.catch) return null;
  const floor = pieces.top - LABEL_SWAP_FLOOR;
  const face = slot.back + slot.label.width + LABEL_CATCH_PLAY;
  const top = floor + slot.catch;
  const section: Array<[v: number, y: number]> = [[face, floor - LABEL_CATCH_SINK], [profile.width, floor], [face + slot.catch + LABEL_CATCH_TOP, top], [face + slot.catch, top], [face, floor]];
  const at = (u: number) => section.map(([v, y]): Vec3 => {
    const p = labelPoint(profile.wall, pieces.inside.hx, pieces.inside.hz, u, v);
    return [p.x, y, p.z];
  });
  return { start: at(slot.from + LABEL_SWAP_LIP), end: at(slot.to - LABEL_SWAP_LIP) };
}

/**
 * The label catch's press ridge in a pocket or on a wedge (Discussion #2509): its section, pushed along the wall from lip
 * to lip, its sides 40 degrees from the back, the most a pocket's upright back may overhang. `at` is the point `w`
 * across the ridge from its middle and `n` out of the back, as (u out from the middle, y up).
 */
function labelPressRidge(shape: GridfinityShapeFields, from: number, to: number, at: (w: number, n: number) => [u: number, y: number]): GridfinityLabelRidge | null {
  const { wall: height } = gridfinityLabelCatches(shape);
  if (!height) return null;
  const half = height / LABEL_OUTSIDE_SLOPE;
  return { section: [at(-half, -LABEL_CATCH_SINK), at(half, -LABEL_CATCH_SINK), at(half, 0), at(0, height), at(-half, 0)], along: [from + LABEL_SWAP_LIP, to - LABEL_SWAP_LIP] };
}

/**
 * A swappable label's section along its length as a sketch, extruded to its width and then laid flat as the clips are
 * (gridfinityClipProfile): a plate GRIDFINITY_SWAP_LABEL_THICKNESS thick with both ends bevelled at its top, which the
 * slot's roof under the lips follows (Discussion #2509). Its top is towards -z, which the turn brings up.
 */
export function gridfinitySwapLabelProfile(length: number): SketchProfile {
  const [half, t, b] = [length / 2, GRIDFINITY_SWAP_LABEL_THICKNESS, LABEL_SWAP_BEVEL];
  const outline = [{ x: -half, z: 0 }, { x: half, z: 0 }, { x: half, z: t - b }, { x: half - b, z: t }, { x: -half + b, z: t }, { x: -half, z: t - b }];
  const ids = outline.map((_, k) => `gridfinity-label-${k}`);
  return {
    points: outline.map((p, k) => ({ id: ids[k], x: p.x, z: -p.z, mode: "corner" as const })),
    segments: outline.map((_, k) => ({ id: `${ids[k]}-s`, startId: ids[k], endId: ids[(k + 1) % ids.length], kind: "line" as const })),
  };
}

/** Each wall's label on its outside (Discussion #2509): "wall" puts it in a pocket in the wall, "wedge" on a wedge outside it. */
export const GRIDFINITY_LABEL_OUTSIDE_KEYS = { back: "gridfinityLabelOutsideBack", front: "gridfinityLabelOutsideFront", left: "gridfinityLabelOutsideLeft", right: "gridfinityLabelOutsideRight" } as const;
/** A wall label: this long where the wall has room and this high, until a length or a width of its own is set. */
const LABEL_OUTSIDE_LENGTH = 30;
const LABEL_OUTSIDE_WIDTH = 17;
/**
 * Each wall's label length along the wall and width (Discussion #2509): a pocket's label reaches that far down the wall,
 * a wedge's slope is that much longer than its label. Missing is LABEL_OUTSIDE_LENGTH and LABEL_OUTSIDE_WIDTH, or the
 * width a wedge's angle gives (labelWedgeMeasures).
 */
export const GRIDFINITY_LABEL_OUTSIDE_LENGTH_KEYS = { back: "gridfinityLabelOutsideLengthBack", front: "gridfinityLabelOutsideLengthFront", left: "gridfinityLabelOutsideLengthLeft", right: "gridfinityLabelOutsideLengthRight" } as const;
export const GRIDFINITY_LABEL_OUTSIDE_WIDTH_KEYS = { back: "gridfinityLabelOutsideWidthBack", front: "gridfinityLabelOutsideWidthFront", left: "gridfinityLabelOutsideWidthLeft", right: "gridfinityLabelOutsideWidthRight" } as const;
/**
 * How far a pocket's floor, and a flat tray's wedge's foot, stay over where the wall starts: the feet, a tray's rim foot
 * or its underside. On a bin of 3 units the 17 mm label leaves 1.25 mm.
 */
const LABEL_OUTSIDE_LEDGE = 1.2;
/** How far its top stands over the wall's top, to take hold of it by; a bin stacked on this one keeps its foot clear of it. */
const LABEL_OUTSIDE_RISE = 2;
/** The wall behind the pocket: the pocket's depth and the thinnest wall behind it, as thick as the stacking lip's support at the wall's top. */
const LABEL_OUTSIDE_WALL = LABEL_SWAP_FLOOR + MIN_GRIDFINITY_WALL_THICKNESS;
/** The pad's underside runs back down to the wall this much across for each millimetre down: 40 degrees from the vertical. */
const LABEL_OUTSIDE_SLOPE = Math.tan((40 * Math.PI) / 180);
/** How far the pad reaches into the wall, so none of its faces lies on the wall's inner face. */
const LABEL_OUTSIDE_INTO = 0.3;
/** The thinnest pad built: a scoop on the wall, or a shelf on the next, can fill all of a thinner one but a sliver. */
const LABEL_OUTSIDE_PAD_MIN = 0.1;
/** The least room behind the pocket a pad is built in (mm³), under a floor raised close to the wall's top. */
const LABEL_OUTSIDE_PAD_MIN_VOLUME = 2;
/** Closer than this to the floor, the pad's underside meets it in a corner rather than leaving an edge that short. */
const LABEL_OUTSIDE_PAD_SNAP = 0.01;
/** A wedge's angle until one is set (Discussion #2509). */
const DEFAULT_GRIDFINITY_LABEL_WEDGE_ANGLE = 45;
export const GRIDFINITY_LABEL_WEDGE_ANGLE_STEP = 5;
/** Each wall's ridge at the foot of its wedge, to pull the bin out by: its height in mm, 0 for none. */
export const GRIDFINITY_LABEL_WEDGE_PULL_KEYS = { back: "gridfinityLabelWedgePullBack", front: "gridfinityLabelWedgePullFront", left: "gridfinityLabelWedgePullLeft", right: "gridfinityLabelWedgePullRight" } as const;
/** How far a wedge's top stays under the top of the bin, the stacking lip's or the wall's. */
const LABEL_WEDGE_DROP = 0.4;
/** How far over the bin's top the channel's floor passes, carried on up the slope: the label's way in from above. */
const LABEL_WEDGE_CLEAR = 0.5;
/** How far over the top of the feet (GRIDFINITY_FOOT_HEIGHT) a 3-unit bin's wedge reaches down at the wall. */
const LABEL_WEDGE_ABOVE_FEET = 0.1;
/** The channel ends this far up the slope from its foot: the label's stop. */
const LABEL_WEDGE_STOP = 1.5;
/** The label's play at the channel's open top and against its stop. */
const LABEL_WEDGE_PLAY = 0.4;
/** The pull: a ridge this thick at the wedge's foot, its faces upright, so it prints with two lines of a 0.4 mm nozzle. */
const LABEL_WEDGE_PULL_WIDTH = 0.9;
/** The shortest roof the pull puts over the channel's end, up the slope past the stop: shorter, it would print as a sliver. */
const LABEL_WEDGE_PULL_ROOF = 0.4;

/**
 * A pocket in a bin's outside wall for a label printed apart (Discussion #2509), slid in from above: its ends along the
 * wall as OVERHANG_SIDE_FRAME runs along it, the label standing in it on its floor at `bottom`, and what is cut and added.
 * The cut is the swappable label's slot stood up (gridfinityLabelSlotCuts): an outline in the shape's x and z, pushed up
 * from `bottom` to `above`, under a lip at each end and open between them. Where the bin has the lip it is cut away over
 * the pocket from the wall's top (`notch`), so the label goes in from above. Behind the pocket a pad inside the wall makes
 * it LABEL_OUTSIDE_WALL thick: a section (u out from the middle, y up) pushed along the wall, null where it is already.
 */
export type GridfinityLabelPocket = {
  wall: GridfinityWall;
  from: number;
  to: number;
  label: { length: number; width: number };
  bottom: number;
  above: number;
  outline: FlatPoint[];
  notch: { outline: FlatPoint[]; from: number } | null;
  pad: { section: Array<[u: number, y: number]>; along: [number, number] } | null;
  ridge: GridfinityLabelRidge | null;
};

/** The label catch's ridge along a pocket's or wedge's back (Discussion #2509): a section as the pad's, pushed along the wall. */
type GridfinityLabelRidge = { section: Array<[u: number, y: number]>; along: [number, number] };

/**
 * Whether a wall's label on its outside is built, set in a pocket on a wall that has a label shelf or of a solid bin, set
 * without the room, set on a wedge that would reach below the top of the bin's feet or on a wall too low for the label's
 * width ("low"), set on a side switched open or with an overhang ("blocked"), or not set; "unfit" on a wall that cannot
 * take one at all, which shows no choice for it.
 */
type GridfinityLabelOutsideState = "built" | "shelf" | "solid" | "noRoom" | "low" | "blocked" | "off" | "unfit";

/** Whether a label's slot is on a wall's outside, in a pocket or on a wedge (Discussion #2509). */
export function gridfinityLabelOutsideSlot(shelf: GridfinityLabelTextPlace["shelf"]): shelf is { outside: GridfinityWall } {
  return typeof shelf !== "string" && "outside" in shelf;
}

/** Whether any wall of a bin is set to take a label on its outside, in a pocket or on a wedge, from the settings only. */
export function gridfinityLabelOutsideSet(shape: GridfinityShapeFields) {
  return LABEL_WALLS.some((wall) => normalizeGridfinityLabelOutside(shape[GRIDFINITY_LABEL_OUTSIDE_KEYS[wall]]) !== undefined);
}

/** A wall's label on its outside as stored: "wall" or "wedge", none for anything else. */
export function normalizeGridfinityLabelOutside(value: unknown): GridfinityLabelOutside | undefined {
  return value === "wall" || value === "wedge" ? value : undefined;
}

/** A wedge's angle as stored (Discussion #2509): 30 to 60 degrees in steps of 5, 45 for anything but a number. */
export function normalizeGridfinityLabelWedgeAngle(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_GRIDFINITY_LABEL_WEDGE_ANGLE;
  return clamp(Math.round(value / GRIDFINITY_LABEL_WEDGE_ANGLE_STEP) * GRIDFINITY_LABEL_WEDGE_ANGLE_STEP, MIN_GRIDFINITY_LABEL_WEDGE_ANGLE, MAX_GRIDFINITY_LABEL_WEDGE_ANGLE);
}

/** A wall label's length as set (Discussion #2509), the default where none is set. */
function labelOutsideSetLength(shape: Pick<GridfinityShapeFields, (typeof GRIDFINITY_LABEL_OUTSIDE_LENGTH_KEYS)[GridfinityWall]>, wall: GridfinityWall) {
  return normalizeGridfinityLabelOutsideLength(shape[GRIDFINITY_LABEL_OUTSIDE_LENGTH_KEYS[wall]]) ?? LABEL_OUTSIDE_LENGTH;
}

type LabelOutsideWidthFields = Pick<GridfinityShapeFields, (typeof GRIDFINITY_LABEL_OUTSIDE_KEYS)[GridfinityWall] | (typeof GRIDFINITY_LABEL_OUTSIDE_WIDTH_KEYS)[GridfinityWall] | "gridfinityLabelWedgeAngle">;

/** A wall label's width where none of its own is set (Discussion #2509): LABEL_OUTSIDE_WIDTH in a pocket, a wedge's angle's. */
function labelOutsideDefaultWidth(shape: LabelOutsideWidthFields, wall: GridfinityWall) {
  return shape[GRIDFINITY_LABEL_OUTSIDE_KEYS[wall]] === "wedge" ? labelWedgeMeasures(normalizeGridfinityLabelWedgeAngle(shape.gridfinityLabelWedgeAngle)).width : LABEL_OUTSIDE_WIDTH;
}

/** A wall label's own width (Discussion #2509), none where none is set or the default is: that is no width of its own. */
function labelOutsideSetWidth(shape: LabelOutsideWidthFields, wall: GridfinityWall) {
  const width = normalizeGridfinityLabelOutsideWidth(shape[GRIDFINITY_LABEL_OUTSIDE_WIDTH_KEYS[wall]]);
  return width === labelOutsideDefaultWidth(shape, wall) ? undefined : width;
}

/** The length and width a wall's label is set to, the defaults where none is set: its rows' values in the panel. */
export function gridfinityLabelOutsideSize(shape: GridfinityShapeFields, wall: GridfinityWall) {
  return { length: labelOutsideSetLength(shape, wall), width: normalizeGridfinityLabelOutsideWidth(shape[GRIDFINITY_LABEL_OUTSIDE_WIDTH_KEYS[wall]]) ?? labelOutsideDefaultWidth(shape, wall) };
}

/** The top of a bin's or a tray's wedges: LABEL_WEDGE_DROP under the top of the stacking lip, and lower by its chamfer, or under the wall's top. */
function labelWedgeTop(plan: GridfinityPlan) {
  return (plan.lip ? plan.top + GRIDFINITY_LIP_HEIGHT - plan.lipChamfer : plan.top) - LABEL_WEDGE_DROP;
}

/**
 * How high a wall label of `width` needs its wall: the top of the wall (plan.top) for a pocket, its floor LABEL_OUTSIDE_LEDGE
 * over where the wall starts (plan.base); the wedges' top (labelWedgeTop) for a wedge, its underside meeting the wall no
 * lower than that, or on a tray without the rim its foot LABEL_OUTSIDE_LEDGE over the underside.
 */
function labelOutsideNeededTop(shape: GridfinityShapeFields, plan: GridfinityPlan, wall: GridfinityWall, width: number) {
  if (shape[GRIDFINITY_LABEL_OUTSIDE_KEYS[wall]] !== "wedge") return plan.base + LABEL_OUTSIDE_LEDGE + width - LABEL_OUTSIDE_RISE;
  const { sin, slope, depth } = labelWedgeMeasures(normalizeGridfinityLabelWedgeAngle(shape.gridfinityLabelWedgeAngle), width);
  return plan.base + (labelWedgeOnPlate(plan) ? LABEL_OUTSIDE_LEDGE + slope * sin : depth);
}

/** The top a wall label's needed top is held against: the wedges' (labelWedgeTop) for a wedge, the wall's for a pocket. */
function labelOutsideTop(shape: GridfinityShapeFields, plan: GridfinityPlan, wall: GridfinityWall) {
  return shape[GRIDFINITY_LABEL_OUTSIDE_KEYS[wall]] === "wedge" ? labelWedgeTop(plan) : plan.top;
}

/** Whether a wall is too low for a label of `width`: its needed top (labelOutsideNeededTop) over the wall's (labelOutsideTop). */
function labelOutsideTooLow(shape: GridfinityShapeFields, plan: GridfinityPlan, wall: GridfinityWall, width: number) {
  return labelOutsideNeededTop(shape, plan, wall, width) > labelOutsideTop(shape, plan, wall) + 1e-9;
}

/** Whether a wall label's wedge stands on the plate, with no underside of its own: on a tray without the stacking rim. */
function labelWedgeOnPlate(plan: GridfinityPlan) {
  return plan.type === "tray" && !plan.rim;
}

/**
 * The widest label a wall takes on this bin or tray (Discussion #2509), to 0.01 mm down, as a pocket or a wedge as it
 * is set: the width whose needed top (labelOutsideNeededTop) is the wall's own (labelOutsideTop), which it rises to
 * evenly with the width; under 0 where not even a label of no width would fit.
 */
export function gridfinityLabelOutsideMaxWidth(shape: GridfinityShapeFields, plan: GridfinityPlan, wall: GridfinityWall) {
  const [none, one] = [0, 1].map((width) => labelOutsideNeededTop(shape, plan, wall, width));
  return Math.floor(((labelOutsideTop(shape, plan, wall) - none) / (one - none)) * 100 + 1e-9) / 100;
}

/**
 * What a wall label set too wide for its wall needs (Discussion #2509): `need`, on a tray the height it must have, to
 * 0.1 mm up, on a bin the height units, and the widest label the wall takes as it is, none where it takes none. A bin's
 * wedge at the default width has none: it is too low for the bin's height or its lip's chamfer, which its note says.
 */
export function gridfinityLabelOutsideLowFix(shape: GridfinityShapeFields, plan: GridfinityPlan, wall: GridfinityWall) {
  if (plan.type === "bin" && shape[GRIDFINITY_LABEL_OUTSIDE_KEYS[wall]] === "wedge" && labelOutsideSetWidth(shape, wall) === undefined) return null;
  const most = gridfinityLabelOutsideMaxWidth(shape, plan, wall);
  // The wall's top rises with the tray's height or the bin's units, and with it the wedges' top: by as much as is missing.
  const missing = labelOutsideNeededTop(shape, plan, wall, gridfinityLabelOutsideSize(shape, wall).width) - labelOutsideTop(shape, plan, wall);
  const need = plan.type === "tray" ? Math.ceil((plan.size.height + missing) * 10 - 1e-9) / 10 : Math.min(MAX_GRIDFINITY_HEIGHT_UNITS, plan.count.y + Math.ceil(missing / GRIDFINITY_HEIGHT_UNIT - 1e-9));
  return { need, width: most >= MIN_GRIDFINITY_LABEL_OUTSIDE_WIDTH ? most : null };
}

/** The longest label a wall takes (Discussion #2509): what its straight part leaves between the corners (labelOutsideRun), to 0.01 mm down. */
export function gridfinityLabelOutsideMaxLength(plan: GridfinityPlan, wall: GridfinityWall) {
  return Math.floor(labelOutsideRun(plan, wall) * 100 + 1e-9) / 100;
}

/** How long a label the straight part of a wall leaves room for between its corners, with the slot's rails and play. */
function labelOutsideRun(plan: GridfinityPlan, wall: GridfinityWall) {
  return 2 * ((wall === "back" || wall === "front" ? plan.size.width : plan.size.depth) / 2 - plan.wallRadius - LABEL_SWAP_RAIL - LABEL_SWAP_PLAY);
}

/**
 * A wedge's measures at an angle, the same on every bin, with the slope's sine and cosine they are worked out with: the
 * block behind the slope, deep enough that the channel's floor carried on up the slope passes LABEL_WEDGE_CLEAR over the
 * bin's top, and the slope as long as a 3-unit bin with the lip has room for down to LABEL_WEDGE_ABOVE_FEET over its feet,
 * with the 40-degree underside under it, or as long as a label `width` wide needs (Discussion #2509). `reach` is how far
 * it stands out from the wall, to 0.01 mm up, and `width` its label's.
 */
function labelWedgeMeasures(angle: number, setWidth?: number) {
  const radians = (angle * Math.PI) / 180;
  const [sin, cos] = [Math.sin(radians), Math.cos(radians)];
  const block = Math.ceil(((LABEL_WEDGE_DROP + LABEL_WEDGE_CLEAR + LABEL_SWAP_FLOOR / cos) / Math.tan(radians)) * 4 - 1e-9) / 4;
  const top = MIN_GRIDFINITY_LABEL_HEIGHT_UNITS * GRIDFINITY_HEIGHT_UNIT + GRIDFINITY_LIP_HEIGHT - LABEL_WEDGE_DROP;
  const slope = setWidth !== undefined ? Math.round((setWidth + LABEL_WEDGE_STOP + 2 * LABEL_WEDGE_PLAY) * 100) / 100 : Math.floor(((top - GRIDFINITY_FOOT_HEIGHT - LABEL_WEDGE_ABOVE_FEET - block / LABEL_OUTSIDE_SLOPE) / (sin + cos / LABEL_OUTSIDE_SLOPE)) * 100 + 1e-9) / 100;
  const width = Math.round((slope - LABEL_WEDGE_STOP - 2 * LABEL_WEDGE_PLAY) * 100) / 100;
  const reach = Math.ceil((block + slope * cos) * 100 - 1e-9) / 100;
  // From the wedge's top down to where its underside meets the wall.
  const depth = slope * sin + (slope * cos + block) / LABEL_OUTSIDE_SLOPE;
  return { sin, cos, block, slope, reach, depth, width };
}

/**
 * A wedge outside a bin's or a tray's wall for a label printed apart (Discussion #2509): a sloped face, the label sliding
 * down it from the top in a channel to a stop at the bottom. `section` is the wedge across the wall (u out from the
 * middle, y up) pushed `along` it, and `pull` the ridge at its foot where it has one, joined after the channel is cut, as
 * it stands over the channel's end at steep angles; the channel is the swappable label's slot section `outline` (across
 * along the wall, out of the face) pushed `length` down the slope from `origin`, in the shape's frame.
 */
export type GridfinityLabelWedge = {
  wall: GridfinityWall;
  label: { length: number; width: number };
  section: Array<[u: number, y: number]>;
  pull: Array<[u: number, y: number]> | null;
  ridge: GridfinityLabelRidge | null;
  along: [number, number];
  channel: { outline: Array<[across: number, out: number]>; origin: [number, number, number]; across: [number, number, number]; out: [number, number, number]; down: [number, number, number]; length: number };
};

/**
 * The walls label shelves are built against, its compartments' included: a compartment's shelf that faces a divider is
 * not against a wall.
 */
function labelShelfWalls(compartments: GridfinityCompartmentPieces | null, pieces: GridfinityLabelPieces | null): ReadonlySet<GridfinityWall> {
  const shelves = compartments
    ? compartments.cells.flatMap((cell) => {
        const wall = cell.labels?.shelves[0].profile.wall;
        return wall && cell.onWall[wall] ? [wall] : [];
      })
    : (pieces?.shelves.map((shelf) => shelf.profile.wall) ?? []);
  return new Set(shelves);
}

/** The walls a bin's label shelves are built against, worked out from the bin. */
function shelfWallsOf(shape: GridfinityShapeFields) {
  const compartments = gridfinityCompartmentPieces(shape);
  return labelShelfWalls(compartments, compartments ? null : gridfinityLabelPieces(shape));
}

/**
 * A wall's pocket, or why it has none (labelOutsideRefusal). It has to be a bin's wall on its own outline, 3 units high as
 * for label shelves, or a tray's, not switched open and without an overhang, and not a solid bin's or one filled to the
 * lip's top. Its floor stays LABEL_OUTSIDE_LEDGE over the feet, a tray's rim foot or its underside, and a wall too low for
 * its label's width has none ("low").
 */
function labelPocket(shape: GridfinityShapeFields, plan: GridfinityPlan, wall: GridfinityWall, shelves: ReadonlySet<GridfinityWall>): GridfinityLabelPocket | Exclude<GridfinityLabelOutsideState, "built"> {
  const refusal = labelOutsideRefusal(shape, plan, wall);
  if (refusal) return refusal;
  if (shape[GRIDFINITY_LABEL_OUTSIDE_KEYS[wall]] !== "wall") return "off";
  if (plan.solid || plan.filled) return "solid";
  // The wall takes one label or the other: a shelf's slot would be filled by the pad, and both would carry its text.
  if (shelves.has(wall)) return "shelf";
  const place = labelOutsidePlace(plan, wall, labelOutsideSetLength(shape, wall));
  if (!place) return "noRoom";
  const { face, length, from, to } = place;
  const { width } = gridfinityLabelOutsideSize(shape, wall);
  if (labelOutsideTooLow(shape, plan, wall, width)) return "low";
  const bottom = plan.top + LABEL_OUTSIDE_RISE - width;
  const { normal, along } = OVERHANG_SIDE_FRAME[wall];
  // A point `a` along the wall and `d` in from its outer face.
  const point = ([a, d]: [number, number]): FlatPoint => ({ x: normal[0] * (face - d) + along[0] * a, z: normal[1] * (face - d) + along[1] * a });
  // Points of an outline given as (along, in from the face).
  const ring = (points: Array<[number, number]>) => points.map(point);
  const above = (plan.lip ? plan.top + GRIDFINITY_LIP_HEIGHT : plan.top) + LABEL_PAST;
  const outline = ring(labelSlotSection(from, to));
  const notch = plan.lip ? { outline: ring([[from, -LABEL_PAST], [to, -LABEL_PAST], [to, LABEL_OUTSIDE_WALL + LABEL_PAST], [from, LABEL_OUTSIDE_WALL + LABEL_PAST]]), from: plan.top } : null;
  let pad: GridfinityLabelPocket["pad"] = null;
  // A wall a little thinner keeps its thickness, and no pad is built where it would add next to nothing.
  const span: [number, number] = [from - LABEL_SWAP_RAIL, to + LABEL_SWAP_RAIL];
  const room = (LABEL_OUTSIDE_WALL - plan.wallThickness) * (plan.top - plan.floor) * (span[1] - span[0]);
  if (plan.wallThickness < LABEL_OUTSIDE_WALL - LABEL_OUTSIDE_PAD_MIN + 1e-9 && room >= LABEL_OUTSIDE_PAD_MIN_VOLUME) {
    // Full depth from the wall's top to a wall's thickness under the pocket's floor, then back down to the wall, never
    // under the floor; at the top it meets the lip's support where that starts. Past each end of the pocket it runs on
    // as far as a shelf's slot leaves its rail, to the straight wall's end where the label is shortened to fit it.
    const [inner, intoWall] = [face - LABEL_OUTSIDE_WALL, face - plan.wallThickness + LABEL_OUTSIDE_INTO];
    const full = bottom - MIN_GRIDFINITY_WALL_THICKNESS;
    const end = full - (intoWall - inner) / LABEL_OUTSIDE_SLOPE;
    // In a tray's hollow foot (Discussion #2399) the outside steps in under the foot's top and the inside follows it at
    // 45 degrees, a wall's thickness in: a pad that would come down into it stands full depth down to where the inside
    // meets it, or to the floor, its underside running inside the foot back up to the wall at the foot's top.
    const footTop = rimFootTop(plan.wallThickness);
    const low = Math.max(plan.floor, footTop - (LABEL_OUTSIDE_WALL - plan.wallThickness));
    const meet = face - plan.wallThickness - (footTop - low);
    const section: Array<[number, number]> = full <= plan.floor + LABEL_OUTSIDE_PAD_SNAP ? [[intoWall, plan.floor], [inner, plan.floor]]
      : gridfinityFloorInRimFoot(plan) && end < footTop - LABEL_OUTSIDE_PAD_SNAP ? [[intoWall, footTop], ...(meet - inner > LABEL_OUTSIDE_PAD_SNAP ? [[meet, low] as [number, number]] : []), [inner, low]]
      : end >= plan.floor - LABEL_OUTSIDE_PAD_SNAP ? [[intoWall, end], [inner, full]] : [[intoWall, plan.floor], [inner + (full - plan.floor) * LABEL_OUTSIDE_SLOPE, plan.floor], [inner, full]];
    pad = { section: [...section, [inner, plan.top], [intoWall, plan.top]], along: span };
  }
  // At the middle of the height the lips hold the label over, up to the wall's top, so the label does not tip.
  const middle = bottom + (width - LABEL_OUTSIDE_RISE) / 2;
  const ridge = labelPressRidge(shape, from, to, (w, n) => [face - LABEL_SWAP_FLOOR + n, middle + w]);
  return { wall, from, to, label: { length, width }, bottom, above, outline, notch, pad, ridge };
}

/**
 * Whether a bin's side has an overhang or its open switch on, which leaves its wall no label on its outside: from the
 * settings only, as the wedges' reach is. Choosing a pocket or a wedge for a wall in the panel turns its switch off.
 */
function labelOutsideSideTaken(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityOpenBack" | "gridfinityOpenFront" | "gridfinityOpenLeft" | "gridfinityOpenRight" | "gridfinityOverhangBack" | "gridfinityOverhangFront" | "gridfinityOverhangLeft" | "gridfinityOverhangRight">, wall: GridfinityWall) {
  return gridfinityOverhang(shape)[wall] > 0 || shape[GRIDFINITY_OPEN_WALL_KEYS[wall]] === true;
}

/**
 * Why a wall cannot take a label on its outside, null where it can: "unfit" where it is not a bin's wall 3 units high nor
 * a tray's, or its side is taken (labelOutsideSideTaken) with no label set; a label set there keeps its row, to say so and
 * to be taken off ("blocked"). A tray takes one at any height: where its wall is too low for the label, it says so.
 */
function labelOutsideRefusal(shape: GridfinityShapeFields, plan: GridfinityPlan, wall: GridfinityWall): "unfit" | "blocked" | null {
  if (plan.type === "baseplate" || (plan.type === "bin" && plan.count.y < MIN_GRIDFINITY_LABEL_HEIGHT_UNITS)) return "unfit";
  if (!labelOutsideSideTaken(shape, wall)) return null;
  return normalizeGridfinityLabelOutside(shape[GRIDFINITY_LABEL_OUTSIDE_KEYS[wall]]) === undefined ? "unfit" : "blocked";
}

/**
 * Where a wall's label on its outside lies along the wall, null where the wall has no room for it: the wall's outer face
 * out from the middle, the label's length, as set or what the straight wall between the corners leaves, and the slot's
 * ends either side of the middle.
 */
function labelOutsidePlace(plan: GridfinityPlan, wall: GridfinityWall, setLength: number) {
  const across = wall === "back" || wall === "front";
  const length = Math.min(setLength, labelOutsideRun(plan, wall));
  if (length < LABEL_SWAP_MIN_LENGTH - 1e-9) return null;
  const to = length / 2 + LABEL_SWAP_PLAY;
  return { face: (across ? plan.size.depth : plan.size.width) / 2, length, from: -to, to };
}

/**
 * The swappable label's slot section, its ends under a lip and open to the face between them: points as (along the
 * wall, in from the face), from `from` to `to` along it.
 */
function labelSlotSection(from: number, to: number): Array<[number, number]> {
  const [skin, lip] = [LABEL_SWAP_SKIN, LABEL_SWAP_LIP];
  return [[from, LABEL_SWAP_FLOOR], [to, LABEL_SWAP_FLOOR], [to, skin + lip], [to - lip, skin], [to - lip, -LABEL_PAST], [from + lip, -LABEL_PAST], [from + lip, skin], [from, skin + lip]];
}

/**
 * A wall's wedge, or why it has none (labelOutsideRefusal). Its top is LABEL_WEDGE_DROP under the bin's top, and under a
 * chamfer on the lip's edge as much lower; its measures are its angle's and its label's width (labelWedgeMeasures), so a
 * bin too low for them has none: at the default width, 3 units without the lip or with a lip chamfer over 0.1 mm; with a
 * width of its own, where its underside would come under the feet. A solid bin, or one filled to the lip's top, takes
 * one, as it stands outside the wall; a wall's label shelf keeps its place inside. A tray has no feet: its wedge stands
 * straight down from the slope's foot to the underside, its foot LABEL_OUTSIDE_LEDGE over it; with the rim it goes down to
 * the rim foot's top as far as its 40-degree underside lets it, as the tray stands in the lip of the one under it.
 */
function labelWedge(shape: GridfinityShapeFields, plan: GridfinityPlan, wall: GridfinityWall): GridfinityLabelWedge | Exclude<GridfinityLabelOutsideState, "built"> {
  const refusal = labelOutsideRefusal(shape, plan, wall);
  if (refusal) return refusal;
  if (shape[GRIDFINITY_LABEL_OUTSIDE_KEYS[wall]] !== "wedge") return "off";
  const place = labelOutsidePlace(plan, wall, labelOutsideSetLength(shape, wall));
  if (!place) return "noRoom";
  const { face, length, from, to } = place;
  const setWidth = labelOutsideSetWidth(shape, wall);
  const { sin, cos, block, slope, depth, width } = labelWedgeMeasures(normalizeGridfinityLabelWedgeAngle(shape.gridfinityLabelWedgeAngle), setWidth);
  const top = labelWedgeTop(plan);
  // At 3 units the slope is measured to come down LABEL_WEDGE_ABOVE_FEET over the feet, so it takes a lip chamfer up to
  // that and no more, at every angle, though the slope's length rounded down leaves some angles a little more; a label's
  // own width only has to keep the underside over the feet.
  const chamferLow = plan.type === "bin" && setWidth === undefined && plan.count.y === MIN_GRIDFINITY_LABEL_HEIGHT_UNITS && plan.lipChamfer > LABEL_WEDGE_ABOVE_FEET + 1e-9;
  if (labelOutsideTooLow(shape, plan, wall, width) || chamferLow) return "low";
  // Out from the wall's face: the block's top, the slope down to its foot and the underside back to the wall at 40 degrees.
  const fromFace = (d: number, y: number): [number, number] => [face + d, y];
  // A point `s` up the slope from its foot and `n` out of its face.
  const onSlope = (s: number, n = 0) => fromFace(block + (slope - s) * cos + n * sin, top - (slope - s) * sin + n * cos);
  const foot = onSlope(0);
  // Into the wall the underside rises on at 40 degrees, so no flat underside meets the wall's face. On a tray without
  // the rim the wedge stands on the plate instead, its outer face upright under the slope's foot; with the rim it stands
  // straight down from the foot until its underside meets the wall at the rim foot's top.
  const section = [fromFace(-LABEL_OUTSIDE_INTO, top), fromFace(block, top), foot];
  if (labelWedgeOnPlate(plan)) section.push(fromFace(block + slope * cos, plan.base), fromFace(-LABEL_OUTSIDE_INTO, plan.base));
  else {
    const meets = plan.type === "tray" || top - depth < plan.base + LABEL_OUTSIDE_PAD_SNAP ? plan.base : top - depth;
    const under = meets + (foot[0] - face) / LABEL_OUTSIDE_SLOPE;
    if (foot[1] - under > LABEL_OUTSIDE_PAD_SNAP) section.push([foot[0], under]);
    section.push(fromFace(0, meets), fromFace(-LABEL_OUTSIDE_INTO, meets + LABEL_OUTSIDE_INTO / LABEL_OUTSIDE_SLOPE));
  }
  // The pull stands on the slope from its foot, its inner face upright, up the slope to where that face meets it, or
  // where its top does on a pull lower than the slope rises under the ridge. From 55 degrees that can be past the stop,
  // and there it roofs the channel's end LABEL_SWAP_SKIN deep, as the lips do the label's ends, so it is as thick all the
  // way up; the roof's underside leans as the slope does, no more than 40 degrees from upright. The roof runs at least
  // LABEL_WEDGE_PULL_ROOF up the slope, its inner face then rising out to the pull's top, so nothing overhangs; on a pull
  // too low for that the top rises from its outer face to the roof's end instead.
  const height = normalizeGridfinityLabelWedgePull(shape[GRIDFINITY_LABEL_WEDGE_PULL_KEYS[wall]]);
  const rise = Math.min(LABEL_WEDGE_PULL_WIDTH / cos, height / sin);
  const stand = Math.min(rise, LABEL_WEDGE_STOP);
  const roof = rise > stand ? Math.max(rise, stand + LABEL_WEDGE_PULL_ROOF) : rise;
  const [footU, footY] = foot;
  const end = onSlope(roof);
  const pull: Array<[number, number]> | null = height > 0
    ? [...(end[1] < footY + height - 1e-9 ? [[footU - LABEL_WEDGE_PULL_WIDTH, footY + height] as [number, number]] : []), [footU, footY + height], foot, onSlope(stand, -LABEL_SWAP_SKIN), ...(roof > stand ? [onSlope(roof, -LABEL_SWAP_SKIN)] : []), end]
    : null;
  const { normal, along } = OVERHANG_SIDE_FRAME[wall];
  // The channel from just over the block's top, where its floor comes out of it, down to the stop.
  const start = -(LABEL_SWAP_FLOOR * cos) / sin - LABEL_OUTSIDE_INTO;
  const at = face + block + start * cos;
  const channel = {
    outline: labelSlotSection(from, to).map(([a, d]): [number, number] => [a, -d]),
    origin: [normal[0] * at, top - start * sin, normal[1] * at] as [number, number, number],
    across: [along[0], 0, along[1]] as [number, number, number],
    out: [normal[0] * sin, cos, normal[1] * sin] as [number, number, number],
    down: [normal[0] * cos, -sin, normal[1] * cos] as [number, number, number],
    length: slope - LABEL_WEDGE_STOP - start,
  };
  // At the middle of the label resting on the stop.
  const ridge = labelPressRidge(shape, from, to, (w, n) => onSlope(LABEL_WEDGE_STOP + width / 2 + w, n - LABEL_SWAP_FLOOR));
  return { wall, label: { length, width }, section, pull, ridge, along: [from - LABEL_SWAP_RAIL, to + LABEL_SWAP_RAIL], channel };
}

/**
 * How far each wall's wedge stands out from the bin or tray, from the settings only (Discussion #2509): a wall set to a
 * wedge, not switched open and without an overhang on it (labelOutsideSideTaken), as far as its angle and its label's
 * width make it, also where the bin is too low to build it.
 */
export function gridfinityLabelWedgeReach(shape: Pick<GridfinityShapeFields, "gridfinityType" | "gridfinityLabelOutsideBack" | "gridfinityLabelOutsideFront" | "gridfinityLabelOutsideLeft" | "gridfinityLabelOutsideRight" | "gridfinityLabelWedgeAngle" | (typeof GRIDFINITY_LABEL_OUTSIDE_WIDTH_KEYS)[GridfinityWall] | "gridfinityOpenBack" | "gridfinityOpenFront" | "gridfinityOpenLeft" | "gridfinityOpenRight" | "gridfinityOverhangBack" | "gridfinityOverhangFront" | "gridfinityOverhangLeft" | "gridfinityOverhangRight">): Record<GridfinityWall, number> {
  if (normalizeGridfinityType(shape.gridfinityType) === "baseplate") return NO_GRIDFINITY_PADDING;
  const angle = normalizeGridfinityLabelWedgeAngle(shape.gridfinityLabelWedgeAngle);
  const of = (wall: GridfinityWall) => (shape[GRIDFINITY_LABEL_OUTSIDE_KEYS[wall]] === "wedge" && !labelOutsideSideTaken(shape, wall) ? labelWedgeMeasures(angle, labelOutsideSetWidth(shape, wall)).reach : 0);
  return { back: of("back"), front: of("front"), left: of("left"), right: of("right") };
}

/**
 * What a change of a wall label, its width, the wedges' angle or a side's open switch writes to a bin or a tray
 * (Discussion #2509): the settings and the box the wedges' reach makes with the same units, or round a tray's same body,
 * and how far the box's middle moves in its own frame (x across, z towards the front), so the feet or the tray's body
 * stay where they are, as for an overhang.
 */
export function gridfinityLabelWedgePatch(shape: GridfinityShapeFields, fields: Partial<Record<(typeof GRIDFINITY_LABEL_OUTSIDE_KEYS)[GridfinityWall], GridfinityLabelOutside | undefined>> & Partial<Record<(typeof GRIDFINITY_LABEL_OUTSIDE_WIDTH_KEYS)[GridfinityWall], number | undefined>> & Partial<Record<(typeof GRIDFINITY_OPEN_WALL_KEYS)[GridfinityWall], boolean>> & { gridfinityLabelWedgeAngle?: number }) {
  return gridfinityBinGrowthPatch(shape, fields);
}

/** Whether each wall's label on its outside is built, and if not why (Discussion #2509). */
export function gridfinityLabelOutsideStates(shape: GridfinityShapeFields, plan = gridfinityPlan(shape)): Record<GridfinityWall, GridfinityLabelOutsideState> {
  // A wall not set is "off" or "unfit" before its shelves count.
  const shelves = gridfinityLabelOutsideSet(shape) ? shelfWallsOf(shape) : new Set<GridfinityWall>();
  const state = (wall: GridfinityWall) => {
    const piece = shape[GRIDFINITY_LABEL_OUTSIDE_KEYS[wall]] === "wedge" ? labelWedge(shape, plan, wall) : labelPocket(shape, plan, wall, shelves);
    return typeof piece === "string" ? piece : "built";
  };
  return { back: state("back"), front: state("front"), left: state("left"), right: state("right") };
}

/**
 * The choices a wall offers for its label on the outside (Discussion #2509): none where it cannot take one, only the
 * wedge on a solid bin or one filled to the lip's top, which has no wall to cut a pocket into. A side switched open
 * offers them all the same, as choosing one switches the side off.
 */
export function gridfinityLabelOutsideChoices(shape: GridfinityShapeFields, plan: GridfinityPlan, wall: GridfinityWall): GridfinityLabelOutside[] {
  if (labelOutsideRefusal({ ...shape, [GRIDFINITY_OPEN_WALL_KEYS[wall]]: false }, plan, wall)) return [];
  return plan.solid || plan.filled ? ["wedge"] : ["wall", "wedge"];
}

/**
 * The pockets in a bin's walls and the wedges outside them for its labels on the outside (Discussion #2509), null where
 * it has none; `shelves` are the walls its label shelves are built against where the caller has them.
 */
export function gridfinityLabelOutsidePieces(shape: GridfinityShapeFields, shelves?: ReadonlySet<GridfinityWall>): { pockets: GridfinityLabelPocket[]; labelWedges: GridfinityLabelWedge[] } | null {
  if (!gridfinityLabelOutsideSet(shape)) return null;
  const plan = gridfinityPlan(shape);
  const setTo = (wall: GridfinityWall) => shape[GRIDFINITY_LABEL_OUTSIDE_KEYS[wall]];
  const pocketWalls = LABEL_WALLS.filter((wall) => setTo(wall) === "wall");
  // Label shelves count only for a pocket.
  const shelfWalls = pocketWalls.length > 0 ? (shelves ?? shelfWallsOf(shape)) : new Set<GridfinityWall>();
  const pockets = pocketWalls.map((wall) => labelPocket(shape, plan, wall, shelfWalls)).filter((pocket): pocket is GridfinityLabelPocket => typeof pocket !== "string");
  const labelWedges = LABEL_WALLS.filter((wall) => setTo(wall) === "wedge").map((wall) => labelWedge(shape, plan, wall)).filter((wedge): wedge is GridfinityLabelWedge => typeof wedge !== "string");
  return pockets.length + labelWedges.length > 0 ? { pockets, labelWedges } : null;
}

/** Each wall's finger scoop switch. */
export const GRIDFINITY_SCOOP_WALL_KEYS = { back: "gridfinityScoopBack", front: "gridfinityScoopFront", left: "gridfinityScoopLeft", right: "gridfinityScoopRight" } as const;
/**
 * A scoop's circle is moved this far towards the floor and the wall, so that it crosses them at a
 * slight angle rather than touching them along a line.
 */
const SCOOP_SINK = 0.02;
/** Segments in a scoop's quarter circle in the mesh: four times the segments of the bin's corners, as a scoop is a much larger curve. */
const SCOOP_STEPS = 4 * CORNER_STEPS;
/** The straight wall kept above the largest scoop, so it does not run out in a sliver at the top of a bin without the lip. */
const SCOOP_WALL_ABOVE = 0.5;
/**
 * The radius whose sunk circle runs, on the end walls, through the point where the inner corner's rounding meets the
 * floor's, the floor's rounding (the inner corners' radius) out from the scoop's wall and up from the floor (9.63 mm
 * with a wall of 0.95). A radius within SCOOP_CORNER_CLEAR of it leaves edges shorter than 0.01 mm in the exact body,
 * and very close the kernel's cut leaves the scoop out, so it is drawn that far below.
 */
function scoopCornerRadius(rounding: number) {
  return (rounding + SCOOP_SINK) / (1 - Math.SQRT1_2);
}
const SCOOP_CORNER_CLEAR = 0.03;

/** How high a scoop can rise: from the floor up to the highest floor, where the lip's support leaves the wall, or the top without the lip. */
function scoopDepth(plan: { type: GridfinityType; top: number; lip: boolean; floor: number; wallThickness: number }) {
  return floorMaxHeight(plan) - plan.floor;
}

/** Whether a scoop of the smallest radius fits under the lip's support, or under the top without the lip; not on a tray with the rim, whose foot's slope stands in for it (Discussion #2399). */
function scoopFits(plan: { type: GridfinityType; top: number; lip: boolean; floor: number; wallThickness: number; rim: boolean }) {
  return plan.type !== "baseplate" && !plan.rim && scoopDepth(plan) - SCOOP_WALL_ABOVE >= MIN_GRIDFINITY_SCOOP_RADIUS;
}

/**
 * The largest radius the bin's scoops take: that depth less SCOOP_WALL_ABOVE, and across the bin at
 * least 2 mm of floor left, between two scoops facing each other or between a scoop and the wall
 * opposite it, as for the shelves.
 */
export function gridfinityScoopMaxRadius(shape: GridfinityShapeFields) {
  const plan = gridfinityPlan(shape);
  const on = (wall: GridfinityWall) => shape[GRIDFINITY_SCOOP_WALL_KEYS[wall]] === true && !plan.switched[wall];
  const rooms = LABEL_WALLS.filter(on).map((wall) => scoopRoom(plan, on, wall)).filter((room) => room >= MIN_GRIDFINITY_SCOOP_RADIUS - 1e-9);
  return Math.min(scoopDepth(plan) - SCOOP_WALL_ABOVE, ...rooms);
}

/** The room a wall's scoop has across the bin: up to 1 mm from the middle with a scoop facing it, else up to 2 mm from the far wall. */
function scoopRoom(plan: GridfinityPlan, on: (wall: GridfinityWall) => boolean, wall: GridfinityWall) {
  const { hx, hz } = labelInside(plan);
  const [half, facing] = wall === "back" || wall === "front" ? [hz, on(wall === "back" ? "front" : "back")] : [hx, on(wall === "left" ? "right" : "left")];
  return facing ? half - 1 : 2 * half - 2;
}

/** Whether a bin of this size can have a scoop at all. */
export function gridfinityScoopFits(shape: GridfinityShapeFields) {
  return scoopFits(gridfinityPlan(shape));
}

/** The scoops' radius as it is built: its own, else half the height a scoop can rise, within what the bin takes. */
export function gridfinityScoopRadius(shape: GridfinityShapeFields) {
  const max = gridfinityScoopMaxRadius(shape);
  const plan = gridfinityPlan(shape);
  return clampLabel(shape.gridfinityScoopRadius, clamp(scoopDepth(plan) / 2, MIN_GRIDFINITY_SCOOP_RADIUS, max), MIN_GRIDFINITY_SCOOP_RADIUS, Math.max(MIN_GRIDFINITY_SCOOP_RADIUS, max));
}

/** A scoop along a wall, from u = from to u = to. */
export type GridfinityScoop = { wall: GridfinityWall; from: number; to: number };

export type GridfinityScoopPieces = {
  floor: number;
  radius: number;
  /** The scoops' circle centre in a wall's own section (v out from the wall, y up). */
  centre: [v: number, y: number];
  /** The bin's inside the scoops are cut to, as for the shelves. */
  inside: { hx: number; hz: number; radius: number };
  scoops: GridfinityScoop[];
};

/** The bin's finger scoops as pieces for the mesh and the exact body, or null when it has none. */
export function gridfinityScoopPieces(shape: GridfinityShapeFields): GridfinityScoopPieces | null {
  if (!gridfinityScoopFits(shape)) return null;
  const plan = gridfinityPlan(shape);
  const { open } = plan;
  // A side switched open has no scoop, its wall gone (#682) or only notched (#455); the setting is kept for when it is closed again.
  const { hx, hz } = labelInside(plan);
  // A wall whose scoop would leave less than 2 mm of floor even at the smallest radius has none, as in a compartment.
  const on = (wall: GridfinityWall) => shape[GRIDFINITY_SCOOP_WALL_KEYS[wall]] === true && !plan.switched[wall];
  const walls = LABEL_WALLS.filter((wall) => on(wall) && scoopRoom(plan, on, wall) >= MIN_GRIDFINITY_SCOOP_RADIUS - 1e-9);
  if (walls.length === 0) return null;
  const floor = plan.floor;
  const chosen = gridfinityScoopRadius(shape);
  const corner = scoopCornerRadius(plan.innerRadius);
  const radius = Math.abs(chosen - corner) < SCOOP_CORNER_CLEAR ? corner - SCOOP_CORNER_CLEAR : chosen;
  const scoops = walls.map((wall): GridfinityScoop => {
    const along = wall === "back" || wall === "front" ? hx : hz;
    // An end at an open side runs as far past the outline as the other runs into the wall.
    const [start, end] = LABEL_SIDE_WALLS[wall].map((side) => (open[side] ? plan.wallThickness : 0));
    return { wall, from: -along - start - LABEL_PAST, to: along + end + LABEL_PAST };
  });
  return { floor, radius, centre: [radius - SCOOP_SINK, floor + radius - SCOOP_SINK], inside: { hx, hz, radius: plan.innerRadius }, scoops };
}

/**
 * The scoops' cross-section in a wall's own (v, y), counter-clockwise: from inside the wall and the
 * floor out to under the circle's lowest point, round the quarter circle in SCOOP_STEPS to its point
 * nearest the wall, and back into the wall; `arc` gives the arc's three points for an exact edge.
 */
export function gridfinityScoopSection(pieces: GridfinityScoopPieces) {
  const [cv, cy] = pieces.centre;
  const r = pieces.radius;
  const at = (angle: number): [number, number] => [cv + r * Math.cos(angle), cy + r * Math.sin(angle)];
  const low = pieces.floor - LABEL_PAST;
  const outline: Array<[number, number]> = [[-LABEL_PAST, low], [cv, low]];
  for (let k = 0; k <= SCOOP_STEPS; k += 1) outline.push(at(-Math.PI / 2 - (k / SCOOP_STEPS) * (Math.PI / 2)));
  outline.push([-LABEL_PAST, cy]);
  return { outline, arc: [at(-Math.PI / 2), at((-3 * Math.PI) / 4), at(Math.PI)] as Array<[number, number]> };
}

/** A point of a scoop's wall section in the shape's frame (x, y, z), at u along the wall. */
export function gridfinityScoopPoint(pieces: GridfinityScoopPieces, scoop: GridfinityScoop, u: number, [v, y]: [number, number]): Vec3 {
  const p = labelPoint(scoop.wall, pieces.inside.hx, pieces.inside.hz, u, v);
  return [p.x, y, p.z];
}

/** Each side's open switch (#682). */
export const GRIDFINITY_OPEN_WALL_KEYS = { back: "gridfinityOpenBack", front: "gridfinityOpenFront", left: "gridfinityOpenLeft", right: "gridfinityOpenRight" } as const;
/** How far a cutter that runs out through an open side stays straight past the outline before its rounding starts. */
const OPEN_CLEAR = 2;
/**
 * How far the inside's cutter and a compartment's run out through an open side, for a wall up to 3.75 mm; a thicker
 * wall takes gridfinityOpenReach. Far enough that their 3.75 mm corners and the floor's rounding lie OPEN_CLEAR beyond the
 * outline, where the bin is not. Scoops reach 1 mm past it (LABEL_PAST) and shelves 1 mm past the inside, as into a
 * wall, so none of them ends on a rounding of the cutter.
 */
const GRIDFINITY_OPEN_REACH = GRIDFINITY_BIN_RADIUS + OPEN_CLEAR;

/** How far the cutters run out through an open side for a wall this thick: never less than OPEN_CLEAR past the outline. */
function gridfinityOpenReach(wallThickness: number) {
  return Math.max(GRIDFINITY_OPEN_REACH, wallThickness + OPEN_CLEAR);
}

/** Whether a bin has sides to open: every bin but a solid block, one whose floor is raised to the top (with the lip, the lip's top). */
function openFits({ type, top, lip, floor }: { type: GridfinityType; top: number; lip: boolean; floor: number }) {
  return type !== "baseplate" && floor < (lip ? top + GRIDFINITY_LIP_HEIGHT : top);
}

/** Whether a bin of these settings has sides to open, for the settings window. */
export function gridfinityOpenFits(shape: GridfinityShapeFields) {
  return openFits(gridfinityPlan(shape));
}

/** Which of a rectangle's corners are square: those touching an open side, where it runs straight out. */
export function gridfinityOpenCorners(open: Partial<Record<GridfinityWall, boolean>> = {}) {
  return { backLeft: Boolean(open.back || open.left), backRight: Boolean(open.back || open.right), frontLeft: Boolean(open.front || open.left), frontRight: Boolean(open.front || open.right) };
}

/**
 * A rounded rectangle's half sizes and middle when it runs `reach` further out through its open sides and keeps the
 * others where they are: the inside's cutter, a compartment's, or the inside the pieces are cut to.
 */
export function gridfinityOpenGrown(hx: number, hz: number, open: Partial<Record<GridfinityWall, boolean>>, reach: number) {
  const [left, right, back, front] = (["left", "right", "back", "front"] as const).map((wall) => (open[wall] ? reach : 0));
  return { hx: hx + (left + right) / 2, hz: hz + (back + front) / 2, x: (right - left) / 2, z: (front - back) / 2 };
}

/** Across (x) or deep (z), for the compartments and the dividers between them. */
export type GridfinityAxis = "x" | "z";

/**
 * The dividers' top at a height over the floor (#1560): at least 3 mm over it, and the full top unset, at 0 or less,
 * within 0.1 mm under it or over it.
 */
export function gridfinityDividerHeightTop(height: number | undefined, floor: number, top: number) {
  if (height === undefined || !Number.isFinite(height) || height <= 0) return top;
  const at = floor + Math.max(height, MIN_GRIDFINITY_DIVIDER_HEIGHT);
  return at > top - DIVIDER_HEIGHT_SNAP - 1e-9 ? top : at;
}

/** The dividers' height over the floor as it is built, their full height unless it is set lower; to a millionth of a millimetre, so a height set comes back as it was set, or on the crease it was moved onto. */
export function gridfinityDividerHeight(shape: GridfinityShapeFields) {
  const plan = gridfinityPlan(shape);
  return Math.round((plan.dividerHeightTop - plan.floor) * 1e6) / 1e6;
}

/** Whether a bin has room for dividers: their top, 0.85 mm under the top like the label shelves' (in a tray, at its top), at least 3 mm above the floor. */
export function gridfinityDividerFits(shape: GridfinityShapeFields) {
  const plan = gridfinityPlan(shape);
  return plan.type !== "baseplate" && plan.dividerTop - plan.floor >= MIN_GRIDFINITY_DIVIDER_HEIGHT - 1e-9;
}

/** The most compartments a bin takes along an axis: 4 a grid unit of 42 mm, so 2 a cell of the half-size grid; a tray, with no grid, up to 24. */
export function gridfinityUnitCompartments(shape: GridfinityShapeFields, axis: GridfinityAxis) {
  const plan = gridfinityPlan(shape);
  if (plan.type === "tray") return MAX_GRIDFINITY_DIVIDERS + 1;
  // A bin wider than 6 units (#1917) still takes at most the 24 a project keeps.
  return Math.min(MAX_GRIDFINITY_DIVIDERS + 1, (GRIDFINITY_COMPARTMENTS_PER_UNIT * plan.count[axis] * plan.pitch) / GRIDFINITY_GRID);
}

/**
 * The compartments as built: 1 each way unless dividers fit, at most 4 a grid unit each way (24 in a tray), and at most
 * 40 in all. Over that the number across is lowered to fit beside the number deep, always in that order,
 * so a file or an MCP call over it builds the same every time.
 */
function compartmentCounts(shape: GridfinityShapeFields) {
  if (!gridfinityDividerFits(shape)) return { x: 1, z: 1 };
  const along = (value: number | undefined, max: number) => (Number.isFinite(value) ? clamp(Math.round(value as number), 1, max) : 1);
  const z = along(shape.gridfinityCompartmentsZ, compartmentRoom(shape, "z"));
  const x = along(shape.gridfinityCompartmentsX, Math.min(compartmentRoom(shape, "x"), Math.floor(MAX_GRIDFINITY_COMPARTMENTS / z)));
  return { x, z };
}

/** The most compartments along an axis: 4 a grid unit (24 in a tray), and no more than leave each 6 mm wide between dividers, which a thick wall can bring down. */
function compartmentRoom(shape: GridfinityShapeFields, axis: GridfinityAxis) {
  const thickness = gridfinityDividerThickness(shape);
  return Math.max(1, Math.min(gridfinityUnitCompartments(shape, axis), compartmentsFit(insideLength(gridfinityPlan(shape), axis), thickness)));
}

/** How many compartments at least 6 mm wide fit along an inside length, with dividers of a thickness between them. */
function compartmentsFit(length: number, thickness: number) {
  return Math.floor((length + thickness) / (MIN_GRIDFINITY_COMPARTMENT + thickness));
}

/** The compartments along an axis as they are built. */
export function gridfinityCompartmentCount(shape: GridfinityShapeFields, axis: GridfinityAxis) {
  return compartmentCounts(shape)[axis];
}

/** The most compartments the settings window offers along an axis, beside those built along the other: 40 in all are never crossed by hand. */
export function gridfinityCompartmentMax(shape: GridfinityShapeFields, axis: GridfinityAxis) {
  const counts = compartmentCounts(shape);
  return Math.min(compartmentRoom(shape, axis), Math.floor(MAX_GRIDFINITY_COMPARTMENTS / counts[axis === "x" ? "z" : "x"]));
}

/** The dividers' thickness as it is built: its own, else 1.2 mm, between 0.8 and 3. */
export function gridfinityDividerThickness(shape: GridfinityShapeFields) {
  return clampLabel(shape.gridfinityDividerThickness, DEFAULT_GRIDFINITY_DIVIDER_THICKNESS, MIN_GRIDFINITY_DIVIDER_THICKNESS, MAX_GRIDFINITY_DIVIDER_THICKNESS);
}

/** The bin's inside along an axis, from wall to wall. */
function insideLength(plan: GridfinityPlan, axis: GridfinityAxis) {
  const { hx, hz } = labelInside(plan);
  return 2 * (axis === "x" ? hx : hz);
}

/**
 * Each divider's middle along an axis as it is built, in mm from the inside of the left or the back wall.
 * Unset, or a list that does not have one fewer than the compartments, they are evenly spaced. Moved ones
 * keep their place, in order from the wall, only pushed far enough from the walls and one another for every
 * compartment to stay 6 mm wide; so they also keep it when the bin is resized.
 */
export function gridfinityDividerPositions(shape: GridfinityShapeFields, axis: GridfinityAxis) {
  const n = gridfinityCompartmentCount(shape, axis);
  if (n < 2) return [];
  const length = insideLength(gridfinityPlan(shape), axis);
  const thickness = gridfinityDividerThickness(shape);
  const stored = axis === "x" ? shape.gridfinityDividerPositionsX : shape.gridfinityDividerPositionsZ;
  if (!movedPositionsFit(stored, n)) {
    const width = (length - (n - 1) * thickness) / n;
    return Array.from({ length: n - 1 }, (_, i) => (i + 1) * width + i * thickness + thickness / 2);
  }
  return movedPositions(stored, length, thickness);
}

/** Whether a list of moved dividers or walls fits n compartments or parts: one fewer, all numbers. */
function movedPositionsFit(stored: readonly number[] | undefined, n: number): stored is readonly number[] {
  return Array.isArray(stored) && stored.length === n - 1 && stored.every(Number.isFinite);
}

/**
 * Moved dividers or walls along a length as they are built: in order from its start, only pushed far enough from its
 * ends and one another for every compartment between them to stay 6 mm wide.
 */
function movedPositions(stored: readonly number[], length: number, thickness: number) {
  const n = stored.length + 1;
  const step = MIN_GRIDFINITY_COMPARTMENT + thickness;
  const positions: number[] = [];
  // Each within the room the walls leave it with all the others at their closest, and past the one before it;
  // that one is at most its own room's end, a step before this one's, so pushing on never crosses the far wall.
  [...stored].sort((a, b) => a - b).forEach((p, i) => {
    const low = MIN_GRIDFINITY_COMPARTMENT + thickness / 2 + i * step;
    const high = length - MIN_GRIDFINITY_COMPARTMENT - thickness / 2 - (n - 2 - i) * step;
    positions.push(Math.max(clamp(p, low, high), i === 0 ? low : positions[i - 1] + step));
  });
  return positions;
}

/**
 * How far one divider can be moved with the others where they are, for its slider: rounded inwards onto
 * steps of 0.1 mm, as a slider whose end is off its steps steps off them, but never past where the divider
 * is, so the slider shows it and a range too narrow for a step keeps it. Null for a divider the bin does not have.
 */
export function gridfinityDividerLimits(shape: GridfinityShapeFields, axis: GridfinityAxis, index: number) {
  return positionLimits(gridfinityDividerPositions(shape, axis), index, insideLength(gridfinityPlan(shape), axis), gridfinityDividerThickness(shape));
}

/** How far one of the dividers or walls along a length can be moved with the others where they are, as gridfinityDividerLimits gives it. */
function positionLimits(positions: readonly number[], index: number, length: number, thickness: number) {
  if (!Number.isInteger(index) || index < 0 || index >= positions.length) return null;
  const min = index === 0 ? MIN_GRIDFINITY_COMPARTMENT + thickness / 2 : positions[index - 1] + thickness + MIN_GRIDFINITY_COMPARTMENT;
  const max = index === positions.length - 1 ? length - MIN_GRIDFINITY_COMPARTMENT - thickness / 2 : positions[index + 1] - thickness - MIN_GRIDFINITY_COMPARTMENT;
  const position = positions[index];
  return { min: Math.min(position, Math.ceil(min * 10 - 1e-6) / 10), max: Math.max(position, Math.floor(max * 10 + 1e-6) / 10) };
}

/** One compartment in the shape's frame: its sides, middle and half sizes, and which of the bin's walls it lies against. */
export type GridfinityCompartment = {
  column: number;
  row: number;
  /** Its place among the parts of a compartment split further (#1799), column 0 the left and row 0 the back; 0 and 0 in one not split. */
  part: { column: number; row: number };
  /** How many parts its compartment is split into across (x) and deep (z); 1 and 1 when it is not split. */
  parts: { x: number; z: number };
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  centre: FlatPoint;
  hx: number;
  hz: number;
  onWall: Record<GridfinityWall, boolean>;
  /** The bin's open sides it lies against (#682). */
  open: Record<GridfinityWall, boolean>;
  /** The bin's sides switched open it lies against, in full or partly (#455): no label there. */
  switched: Record<GridfinityWall, boolean>;
};

/**
 * The bin's compartments, counted from the back left row by row, with the dividers' top and thickness and
 * their middles in the shape's frame (centred, xs across and zs deep); null for a bin of one compartment.
 */
export function gridfinityCompartments(shape: GridfinityShapeFields) {
  const counts = compartmentCounts(shape);
  if (counts.x === 1 && counts.z === 1) return null;
  const plan = gridfinityPlan(shape);
  const { hx, hz } = labelInside(plan);
  const thickness = gridfinityDividerThickness(shape);
  const xs = gridfinityDividerPositions(shape, "x").map((p) => p - hx);
  const zs = gridfinityDividerPositions(shape, "z").map((p) => p - hz);
  // A compartment runs from the wall's inside or a divider's face to the next.
  const sides = (dividers: number[], half: number) => ({ from: [-half, ...dividers.map((d) => d + thickness / 2)], to: [...dividers.map((d) => d - thickness / 2), half] });
  const across = sides(xs, hx);
  const deep = sides(zs, hz);
  const splits = compartmentSplits(shape, counts, across, deep, thickness);
  const cells: GridfinityCompartment[] = [];
  for (let row = 0; row < counts.z; row += 1) {
    for (let column = 0; column < counts.x; column += 1) {
      const split = splits.get(`${column},${row}`);
      const parts = split ? { x: split.x, z: split.z } : { x: 1, z: 1 };
      // A compartment split further (#1799) is cut as its parts, each as wide as the others, with a divider between two,
      // unless its walls were moved and fit its parts.
      const partSides = (from: number, to: number, n: number, moved: readonly number[] | undefined) => {
        if (movedPositionsFit(moved, n)) {
          const walls = movedPositions(moved, to - from, thickness).map((p) => from + p);
          return Array.from({ length: n }, (_, i) => [i === 0 ? from : walls[i - 1] + thickness / 2, i === n - 1 ? to : walls[i] - thickness / 2] as const);
        }
        const width = (to - from - (n - 1) * thickness) / n;
        return Array.from({ length: n }, (_, i) => [from + i * (width + thickness), from + i * (width + thickness) + width] as const);
      };
      const xParts = partSides(across.from[column], across.to[column], parts.x, split?.positionsX);
      const zParts = partSides(deep.from[row], deep.to[row], parts.z, split?.positionsZ);
      zParts.forEach(([z0, z1], partRow) => xParts.forEach(([x0, x1], partColumn) => {
        // Only the parts along the compartment's sides that are the bin's wall lie against the wall.
        const onWall = {
          back: row === 0 && partRow === 0,
          front: row === counts.z - 1 && partRow === parts.z - 1,
          left: column === 0 && partColumn === 0,
          right: column === counts.x - 1 && partColumn === parts.x - 1,
        };
        cells.push({
          column, row, part: { column: partColumn, row: partRow }, parts, x0, x1, z0, z1,
          centre: { x: (x0 + x1) / 2, z: (z0 + z1) / 2 },
          hx: (x1 - x0) / 2,
          hz: (z1 - z0) / 2,
          onWall,
          open: { back: onWall.back && plan.open.back, front: onWall.front && plan.open.front, left: onWall.left && plan.open.left, right: onWall.right && plan.open.right },
          switched: { back: onWall.back && plan.switched.back, front: onWall.front && plan.switched.front, left: onWall.left && plan.switched.left, right: onWall.right && plan.switched.right },
        });
      }));
    }
  }
  return { top: plan.dividerHeightTop, thickness, xs, zs, cells };
}

/**
 * How many parts each compartment split further (#1799) is built with, with its walls' places as kept, by "column,row":
 * the first entry for a compartment counts, one the bin does not have is left out, and each way it takes at most 6
 * parts and no more than leave each 6 mm wide. With the bin's other compartments there are at most 40 in all; over
 * that, the compartments are taken from the back left row by row and the parts across are lowered first, then those
 * deep, so a file or an MCP call over it builds the same every time.
 */
function compartmentSplits(
  shape: GridfinityShapeFields,
  counts: { x: number; z: number },
  across: { from: number[]; to: number[] },
  deep: { from: number[]; to: number[] },
  thickness: number,
) {
  const built = new Map<string, { x: number; z: number; positionsX?: number[]; positionsZ?: number[] }>();
  const stored = shape.gridfinityCompartmentSplits;
  if (!Array.isArray(stored) || stored.length === 0) return built;
  const wanted = new Map<string, GridfinityCompartmentSplit>();
  stored.forEach((split) => {
    if (!split || !Number.isInteger(split.column) || !Number.isInteger(split.row)) return;
    if (split.column < 0 || split.row < 0 || split.column >= counts.x || split.row >= counts.z) return;
    const key = `${split.column},${split.row}`;
    if (!wanted.has(key)) wanted.set(key, split);
  });
  const along = (value: number | undefined, max: number) => (Number.isFinite(value) ? clamp(Math.round(value as number), 1, max) : 1);
  let total = counts.x * counts.z;
  for (let row = 0; row < counts.z; row += 1) {
    for (let column = 0; column < counts.x; column += 1) {
      const split = wanted.get(`${column},${row}`);
      if (!split) continue;
      const room = (length: number) => Math.max(1, Math.min(MAX_GRIDFINITY_COMPARTMENT_PARTS, compartmentsFit(length, thickness)));
      // This compartment counts once already; its parts take its place.
      const left = MAX_GRIDFINITY_COMPARTMENTS - total + 1;
      const z = along(split.z, Math.min(room(deep.to[row] - deep.from[row]), left));
      const x = along(split.x, Math.min(room(across.to[column] - across.from[column]), Math.floor(left / z)));
      if (x * z < 2) continue;
      built.set(`${column},${row}`, { x, z, positionsX: split.positionsX, positionsZ: split.positionsZ });
      total += x * z - 1;
    }
  }
  return built;
}

/** How many parts a compartment is built with across (x) and deep (z) (#1799): 1 and 1 for one not split, or one the bin does not have. */
export function gridfinityCompartmentParts(shape: GridfinityShapeFields, column: number, row: number) {
  return gridfinityCompartments(shape)?.cells.find((cell) => cell.column === column && cell.row === row)?.parts ?? { x: 1, z: 1 };
}

/**
 * The most parts the settings window offers for a compartment along an axis (#1799), beside the parts it has the other
 * way: at most 6, each 6 mm wide, and no more than keep 40 compartments in all with those the bin already has.
 */
export function gridfinityCompartmentPartsMax(shape: GridfinityShapeFields, column: number, row: number, axis: GridfinityAxis) {
  const compartments = gridfinityCompartments(shape);
  const parts = compartments?.cells.filter((cell) => cell.column === column && cell.row === row) ?? [];
  if (!compartments || parts.length === 0) return 1;
  const { thickness } = compartments;
  // The whole compartment, from its first part's side to its last part's.
  const length = axis === "x" ? Math.max(...parts.map((cell) => cell.x1)) - Math.min(...parts.map((cell) => cell.x0)) : Math.max(...parts.map((cell) => cell.z1)) - Math.min(...parts.map((cell) => cell.z0));
  const other = axis === "x" ? parts[0].parts.z : parts[0].parts.x;
  // The other compartments keep theirs: what is left of the 40, shared by this one's parts the other way.
  const rest = compartments.cells.length - parts.length;
  return Math.max(1, Math.min(MAX_GRIDFINITY_COMPARTMENT_PARTS, compartmentsFit(length, thickness), Math.floor((MAX_GRIDFINITY_COMPARTMENTS - rest) / other)));
}

/**
 * What a change of a compartment's parts writes (#1799): every other compartment's split as it is, this one's with the
 * new number along the axis, its moved walls kept along an axis whose number of parts stays, and none at all for one
 * left whole, so a bin with no split saves as before.
 */
export function gridfinityCompartmentSplitPatch(shape: GridfinityShapeFields, column: number, row: number, axis: GridfinityAxis, count: number): Pick<GridfinityShapeFields, "gridfinityCompartmentSplits"> {
  const current = gridfinityCompartmentParts(shape, column, row);
  const next = { ...current, [axis]: Math.max(1, Math.round(count)) };
  const stored = shape.gridfinityCompartmentSplits ?? [];
  const own = stored.find((split) => split.column === column && split.row === row);
  const rest = stored.filter((split) => split.column !== column || split.row !== row);
  // Moved walls stay along an axis whose parts stay; a new number of parts puts them back evenly spaced.
  const kept = (way: GridfinityAxis) => next[way] > 1 && next[way] === current[way];
  const entry: GridfinityCompartmentSplit = { column, row, ...(next.x > 1 ? { x: next.x } : {}), ...(next.z > 1 ? { z: next.z } : {}), ...(own?.positionsX && kept("x") ? { positionsX: own.positionsX } : {}), ...(own?.positionsZ && kept("z") ? { positionsZ: own.positionsZ } : {}) };
  const all = (next.x > 1 || next.z > 1 ? [...rest, entry] : rest).sort((a, b) => a.row - b.row || a.column - b.column);
  return { gridfinityCompartmentSplits: all.length > 0 ? all : undefined };
}

/**
 * A compartment's walls between its parts along an axis (#1799): each one's middle as it is built, in mm from the
 * compartment's left or back face, with the compartment's length and the dividers' thickness; null for a compartment not
 * split that way, or one the bin does not have.
 */
function compartmentWalls(shape: GridfinityShapeFields, column: number, row: number, axis: GridfinityAxis) {
  const compartments = gridfinityCompartments(shape);
  if (!compartments) return null;
  const own = compartments.cells.filter((cell) => cell.column === column && cell.row === row);
  if (own.length === 0 || own[0].parts[axis] < 2) return null;
  const { thickness } = compartments;
  const { start, end, walls } = gridfinityPartWalls(own, thickness, axis);
  // Moved walls are read from their list, as the dividers' places are, so moving one leaves the others exactly as put.
  const split = shape.gridfinityCompartmentSplits?.find((entry) => entry.column === column && entry.row === row);
  const moved = axis === "x" ? split?.positionsX : split?.positionsZ;
  const positions = movedPositionsFit(moved, own[0].parts[axis]) ? movedPositions(moved, end - start, thickness) : walls.map((wall) => wall - start);
  return { positions, length: end - start, thickness };
}

/**
 * A split compartment's sides and the middles of the walls between its parts along an axis, from its own parts (#1799):
 * the parts along its back row or left column each begin half a divider past a wall.
 */
export function gridfinityPartWalls(own: readonly GridfinityCompartment[], thickness: number, axis: GridfinityAxis) {
  const start = Math.min(...own.map((cell) => (axis === "x" ? cell.x0 : cell.z0)));
  const end = Math.max(...own.map((cell) => (axis === "x" ? cell.x1 : cell.z1)));
  const beyond = own.filter((cell) => (axis === "x" ? cell.part.row === 0 && cell.part.column > 0 : cell.part.column === 0 && cell.part.row > 0));
  return { start, end, walls: beyond.map((cell) => (axis === "x" ? cell.x0 : cell.z0) - thickness / 2) };
}

/** Each wall's middle between a compartment's parts along an axis as it is built, in mm from its left or back face (#1799); none for one not split that way. */
export function gridfinityPartPositions(shape: GridfinityShapeFields, column: number, row: number, axis: GridfinityAxis) {
  return compartmentWalls(shape, column, row, axis)?.positions ?? [];
}

/**
 * How far one wall between a compartment's parts can be moved with the others where they are, for its slider, as
 * gridfinityDividerLimits gives it for a divider of the bin; null for a wall the compartment does not have.
 */
export function gridfinityPartLimits(shape: GridfinityShapeFields, column: number, row: number, axis: GridfinityAxis, index: number) {
  const walls = compartmentWalls(shape, column, row, axis);
  return walls && positionLimits(walls.positions, index, walls.length, walls.thickness);
}

/**
 * What moving one wall between a compartment's parts writes (#1799): its axis's whole list, the others where they are
 * built and this one within the room they leave it, as gridfinityDividerPositionPatch does for the bin's dividers; the
 * other compartments' splits as they are. Nothing for a wall the compartment does not have.
 */
export function gridfinityPartPositionPatch(shape: GridfinityShapeFields, column: number, row: number, axis: GridfinityAxis, index: number, value: number): Pick<GridfinityShapeFields, "gridfinityCompartmentSplits"> {
  const walls = compartmentWalls(shape, column, row, axis);
  const limits = walls && positionLimits(walls.positions, index, walls.length, walls.thickness);
  if (!walls || !limits || !Number.isFinite(value)) return {};
  const stored = shape.gridfinityCompartmentSplits ?? [];
  // A compartment is built split only from its first entry.
  const at = stored.findIndex((split) => split.column === column && split.row === row);
  const positions = walls.positions.map((p, i) => (i === index ? clamp(value, limits.min, limits.max) : p));
  return { gridfinityCompartmentSplits: stored.map((split, i) => (i !== at ? split : axis === "x" ? { ...split, positionsX: positions } : { ...split, positionsZ: positions })) };
}

/**
 * Whether a compartment's part holds the compartment's label (#1799): the label stands in the part on its side that is
 * furthest left or furthest back, so a split compartment keeps one label, against the side it was set on.
 */
function labelPart(cell: Pick<GridfinityCompartment, "part" | "parts">, side: GridfinityWall) {
  const { part, parts } = cell;
  if (side === "back" || side === "front") return part.column === 0 && part.row === (side === "back" ? 0 : parts.z - 1);
  return part.row === 0 && part.column === (side === "left" ? 0 : parts.x - 1);
}

/** The part of a compartment a label on a side stands in (#1799): the compartment itself when it is not split. */
export function gridfinityCompartmentLabelCell(shape: GridfinityShapeFields, column: number, row: number, side: GridfinityWall) {
  return gridfinityCompartments(shape)?.cells.find((cell) => cell.column === column && cell.row === row && labelPart(cell, side)) ?? null;
}

/** How far each compartment's cutter reaches up into the cutter over the dividers' top, so their faces do not coincide. */
export const GRIDFINITY_DIVIDER_CUTTER_OVERLAP = 0.3;

export type GridfinityCompartmentPieces = {
  /** The dividers' top. */
  top: number;
  floor: number;
  thickness: number;
  /** Every compartment's floor edges are rounded as the inner corners, with a scoop or without, so the dividers meet the floor in a curve. */
  floorRounding: number;
  /** How far a compartment's cutter runs out through an open side (gridfinityOpenReach). */
  reach: number;
  /** Each compartment, its inside, its scoops and its label in its own frame, centred on its middle. */
  cells: Array<{ column: number; row: number; centre: FlatPoint; onWall: Record<GridfinityWall, boolean>; open: Record<GridfinityWall, boolean>; inside: { hx: number; hz: number; radius: number }; scoops: GridfinityScoopPieces | null; labels: GridfinityLabelPieces | null }>;
};

/** The largest scoop under dividers set lower (#1560): SCOOP_WALL_ABOVE under their top, as under the bin's. */
function compartmentScoopMaxRadius(plan: GridfinityPlan) {
  return plan.dividerHeightTop < plan.dividerTop ? plan.dividerHeightTop - plan.floor - SCOOP_WALL_ABOVE : Infinity;
}

/**
 * A compartment's finger scoops in its own frame: the bin's, each against the wall or the divider on its side, with
 * the radius made smaller where it would leave less than 2 mm of floor, as the bin's is. Where even the smallest
 * radius would leave less, that way's scoops are left out, both of a facing pair, as a bin too low has none. Under
 * dividers set lower (#1560) the radius is at most `maxRadius`, and where that is under the smallest, there are none.
 */
function compartmentScoops(pieces: GridfinityScoopPieces, hx: number, hz: number, wallThickness: number, maxRadius: number, open?: Record<GridfinityWall, boolean>): GridfinityScoopPieces | null {
  if (maxRadius < MIN_GRIDFINITY_SCOOP_RADIUS - 1e-9) return null;
  const walls = pieces.scoops.map((scoop) => scoop.wall);
  const ways = ([[hz, ["back", "front"]], [hx, ["left", "right"]]] as const).map(([half, pair]) => {
    const on = pair.filter((wall) => walls.includes(wall));
    return { on, room: on.length === 2 ? half - 1 : 2 * half - 2 };
  }).filter((way) => way.on.length > 0 && way.room >= MIN_GRIDFINITY_SCOOP_RADIUS - 1e-9);
  if (ways.length === 0) return null;
  const chosen = Math.min(pieces.radius, maxRadius, ...ways.map((way) => way.room));
  const corner = scoopCornerRadius(pieces.inside.radius);
  const radius = Math.abs(chosen - corner) < SCOOP_CORNER_CLEAR ? corner - SCOOP_CORNER_CLEAR : chosen;
  const scoops = walls.filter((wall) => ways.some((way) => (way.on as readonly GridfinityWall[]).includes(wall))).map((wall): GridfinityScoop => {
    const along = wall === "back" || wall === "front" ? hx : hz;
    // An end at the bin's open side runs past the outline, as the bin's own scoops do.
    const [start, end] = LABEL_SIDE_WALLS[wall].map((side) => (open?.[side] ? wallThickness : 0));
    return { wall, from: -along - start - LABEL_PAST, to: along + end + LABEL_PAST };
  });
  return { floor: pieces.floor, radius, centre: [radius - SCOOP_SINK, pieces.floor + radius - SCOOP_SINK], inside: { hx, hz, radius: pieces.inside.radius }, scoops };
}

/** A compartment label's shortest length, in per cent of its side. */
export const MIN_GRIDFINITY_COMPARTMENT_LABEL_LENGTH = 10;
/** A compartment label shorter than this (mm) would be a nub in the corner, and is not built. */
export const MIN_GRIDFINITY_COMPARTMENT_LABEL_MM = 4;
/** What a compartment label leaves open in front of it (mm), so it never closes the compartment off. */
const COMPARTMENT_LABEL_OPEN = 6;
/**
 * A label end, or its end piece's outer edge, this close to where the compartment's corner starts to round goes onto it:
 * a few thousandths of a millimetre off it left edges shorter than 0.01 mm in the exact body.
 */
const COMPARTMENT_LABEL_SNAP = 0.05;
/** How far (mm) a label's underside passes over dividers set lower (#1560) at the wall and where the corner rounds: up to 0.003 mm off their top left edges shorter than 0.01 mm in the exact body. */
const COMPARTMENT_LABEL_CLEAR = 0.05;

/** The rounding or chamfer of a compartment's label, in mm: the bin's, at most what keeps its narrowest label 1 mm from the middle, as the bin's own cap. */
export function gridfinityCompartmentCornerSize(shape: GridfinityShapeFields, cell: { hx: number; hz: number }) {
  return clamp(gridfinityLabelCornerSize(shape), 0, Math.max(0, Math.min(MAX_GRIDFINITY_LABEL_CORNER_SIZE, Math.min(cell.hx, cell.hz) - 1 - MIN_GRIDFINITY_LABEL_WIDTH)));
}

/**
 * The widest label a compartment takes on a side: its underside above the floor, and 6 mm of the compartment left open
 * in front of it and its corner. None on a side switched open, in full or in part, as on the bin's other shelves.
 */
export function gridfinityCompartmentLabelMaxWidth(shape: GridfinityShapeFields, cell: { hx: number; hz: number; onWall: Record<GridfinityWall, boolean>; switched?: Record<GridfinityWall, boolean> }, side: GridfinityWall) {
  if (cell.switched?.[side]) return 0;
  const across = 2 * (side === "back" || side === "front" ? cell.hz : cell.hx);
  const plan = gridfinityPlan(shape);
  const top = compartmentLabelTop(plan, cell, side);
  return Math.min(labelFloorWidth(plan, top, labelLand(shape, plan, top)), across - COMPARTMENT_LABEL_OPEN - gridfinityCompartmentCornerSize(shape, cell));
}

/** A compartment label's top: as high as the side it stands against, the wall's full height or a divider's top, set lower or not (#1560). */
function compartmentLabelTop(plan: GridfinityPlan, cell: { onWall: Record<GridfinityWall, boolean> }, side: GridfinityWall) {
  return cell.onWall[side] ? plan.dividerTop : plan.dividerHeightTop;
}

/**
 * A compartment's label as it is built, null when it has none or the compartment has no room for it: its side, its
 * length in per cent of that side (10 to 100), where it sits along the side and its width (14 mm unless set, within what
 * the compartment takes). The first label for a compartment counts.
 */
export function gridfinityCompartmentLabel(shape: GridfinityShapeFields, column: number, row: number) {
  if (!gridfinityLabelFits(shape)) return null;
  const label = shape.gridfinityCompartmentLabels?.find((l) => l.column === column && l.row === row);
  if (!label || !LABEL_WALLS.includes(label.side)) return null;
  const cell = gridfinityCompartmentLabelCell(shape, column, row, label.side);
  if (!cell) return null;
  const max = gridfinityCompartmentLabelMaxWidth(shape, cell, label.side);
  if (max < MIN_GRIDFINITY_LABEL_WIDTH) return null;
  return {
    side: label.side,
    length: clampLabel(label.length, 100, MIN_GRIDFINITY_COMPARTMENT_LABEL_LENGTH, 100),
    align: label.align ?? "middle",
    width: clampLabel(label.width, Math.min(DEFAULT_GRIDFINITY_LABEL_WIDTH, max), MIN_GRIDFINITY_LABEL_WIDTH, max),
  };
}

/**
 * A compartment's label as pieces in its own frame, as a bin's shelf on one wall: run into the corners where it nearly
 * reaches them, its free ends moved onto the corner's rounding when they land within COMPARTMENT_LABEL_SNAP of it, and
 * left out under MIN_GRIDFINITY_COMPARTMENT_LABEL_MM.
 */
function compartmentLabelPieces(shape: GridfinityShapeFields, cell: GridfinityCompartment): GridfinityLabelPieces | null {
  const label = gridfinityCompartmentLabel(shape, cell.column, cell.row);
  if (!label || !labelPart(cell, label.side)) return null;
  const plan = gridfinityPlan(shape);
  const { side } = label;
  const text = gridfinityLabelText(shape.gridfinityCompartmentLabels?.find((l) => l.column === cell.column && l.row === cell.row)?.text);
  const sideTop = compartmentLabelTop(plan, cell, side);
  const land = labelLand(shape, plan, sideTop);
  const size = gridfinityCompartmentCornerSize(shape, cell);
  const round = (shape.gridfinityLabelCorner ?? DEFAULT_GRIDFINITY_LABEL_CORNER) !== "chamfer";
  const along = side === "back" || side === "front" ? cell.hx : cell.hz;
  const length = (label.length / 100) * 2 * along;
  if (length < MIN_GRIDFINITY_COMPARTMENT_LABEL_MM) return null;
  // The lip's support leans into the bin only where the end meets the bin's wall, not a divider.
  const snapAt = (end: number) => LABEL_END_SNAP + (plan.lip && cell.onWall[LABEL_SIDE_WALLS[side][end]] ? labelLipLean(plan.wallThickness) : 0);
  const rounding = plan.innerRadius;
  const piecesAt = (top: number) => {
    // A shelf on the wall whose underside would meet the lower dividers' top at the wall or where the corner rounds is made
    // narrower, so it passes COMPARTMENT_LABEL_CLEAR over it there.
    const width = [plan.innerRadius, 0].reduce((w, from) => {
      const over = top - land - (w - from) * LABEL_RISE - plan.dividerHeightTop;
      return Math.abs(over) < COMPARTMENT_LABEL_CLEAR ? w - (COMPARTMENT_LABEL_CLEAR - over) / LABEL_RISE : w;
    }, label.width);
    // The end piece beside a free end, as labelPiecesIn makes it on a wall alone.
    const piece = Math.min(size, width - (round ? Math.min(size, width / 2, (length - LABEL_MIN_FRONT) / 2) : 0) - LABEL_CLEARANCE);
    const snapped = (gap: number) => {
      if (Math.abs(gap - rounding) < COMPARTMENT_LABEL_SNAP) return rounding;
      if (piece > 0 && gap - LABEL_CLEARANCE >= piece && Math.abs(gap - piece - rounding) < COMPARTMENT_LABEL_SNAP) return rounding + piece;
      return gap;
    };
    const spanOf = (wall: GridfinityWall, half: number): LabelSpan => {
      if (label.length >= 100 || length >= 2 * half - snapAt(0) - snapAt(1)) return { centre: 0, length: 2 * half, short: [false, false] };
      // Start and end are along the editor's axes: towards -x on the back and front sides, towards the back on the others.
      const sign = wall === "back" || wall === "right" ? 1 : -1;
      const centre = sign * (label.align === "start" ? -(half - length / 2) : label.align === "end" ? half - length / 2 : 0);
      const short = [centre - length / 2 > -half + snapAt(0), centre + length / 2 < half - snapAt(1)];
      const from = short[0] ? -half + snapped(half + centre - length / 2) : centre - length / 2;
      const to = short[1] ? half - snapped(half - centre - length / 2) : centre + length / 2;
      return { centre: (from + to) / 2, length: to - from, short };
    };
    // A divider stops at the shelf's top or under it, or up to 0.4 mm over a tray's shelf with a text: only the bin's wall has the lip's support leaning over the letters.
    return labelPiecesIn({ hx: cell.hx, hz: cell.hz, walls: [side], widthOf: () => width, spanOf, size, round, top, floor: plan.floor, land, open: cell.open, wallThickness: plan.wallThickness, lean: cell.onWall[side] ? labelTextLean(plan) : 0, catchHeight: gridfinityLabelCatches(shape).shelf });
  };
  // A text lowers a tray's shelf (#1501), unless it goes on a swappable label (Discussion #2509) because the shelf has a
  // slot at the full top; the shelf is narrowed over lowered dividers at the top it is built at. A shelf narrowed out of its
  // slot only at the full top is built lower, with one.
  const top = Math.min(sideTop, labelTop(plan, text !== ""));
  if (land !== LABEL_SWAP_LAND || top === sideTop) return piecesAt(top);
  const full = piecesAt(Math.min(sideTop, plan.dividerTop));
  return full.shelves[0].slot ? full : piecesAt(top);
}

/**
 * The compartments as pieces for the exact body and the mesh: each with the inner wall's corners and a rounded floor,
 * and the bin's finger scoops repeated against every divider that runs the same way as their wall; null for a bin of
 * one compartment.
 */
export function gridfinityCompartmentPieces(shape: GridfinityShapeFields): GridfinityCompartmentPieces | null {
  const compartments = gridfinityCompartments(shape);
  if (!compartments) return null;
  const plan = gridfinityPlan(shape);
  const scoops = gridfinityScoopPieces(shape);
  const maxRadius = compartmentScoopMaxRadius(plan);
  return {
    top: compartments.top,
    floor: plan.floor,
    thickness: compartments.thickness,
    floorRounding: gridfinityFloorInRimFoot(plan) ? 0 : plan.innerRadius,
    reach: plan.reach,
    cells: compartments.cells.map((cell) => ({
      column: cell.column,
      row: cell.row,
      centre: cell.centre,
      onWall: cell.onWall,
      open: cell.open,
      inside: { hx: cell.hx, hz: cell.hz, radius: plan.innerRadius },
      scoops: scoops && compartmentScoops(scoops, cell.hx, cell.hz, plan.wallThickness, maxRadius, cell.open),
      labels: compartmentLabelPieces(shape, cell),
    })),
  };
}


/** Each wall's text on its label shelf (#1308). */
export const GRIDFINITY_LABEL_TEXT_KEYS = { back: "gridfinityLabelBackText", front: "gridfinityLabelFrontText", left: "gridfinityLabelLeftText", right: "gridfinityLabelRightText" } as const;

/** A shelf's text as it is built, without the spaces at its ends; empty for none, also when nothing in it draws a letter. */
export function gridfinityLabelText(value: string | undefined) {
  const text = value?.trim() ?? "";
  return /[^\s\p{Cf}]/u.test(text) ? text : "";
}

/**
 * Whether a bin's settings carry a text (#1308), from the settings only: it builds nothing, so it is quick enough for the
 * keys the view draws a bin again by. gridfinityHasLabelText says whether a shelf that is built carries it.
 */
export function gridfinityLabelTextGiven(shape: GridfinityShapeFields) {
  return LABEL_WALLS.some((wall) => gridfinityLabelText(shape[GRIDFINITY_LABEL_TEXT_KEYS[wall]]) !== "") || (shape.gridfinityCompartmentLabels ?? []).some((label) => gridfinityLabelText(label.text) !== "");
}

/**
 * Whether a shelf that is built carries letters (#1308), which builds the shelves to find out; gridfinityLabelTextGiven
 * only reads the settings. The letters are drawn with the fonts, which live on the page.
 */
export function gridfinityHasLabelText(shape: GridfinityShapeFields) {
  return gridfinityLabelTextPlaces(shape).length > 0;
}

/**
 * Where a shelf's letters go (#1308), in the shape's x and z: the middle of the room on its top, the way the line reads
 * and the way the letters stand up as unit vectors, and how long and how high that room is. `shelf` is the wall of a
 * bin's shelf, or the column and row of a compartment's; a swappable label's slot can also be the pocket in a wall's
 * outside (Discussion #2509).
 */
export type GridfinityLabelTextPlace = {
  shelf: GridfinityWall | { column: number; row: number } | { outside: GridfinityWall };
  text: string;
  top: number;
  centre: FlatPoint;
  along: FlatPoint;
  up: FlatPoint;
  length: number;
  height: number;
};

/**
 * How a shelf's text lies on the finished bin: on the back and front shelves it reads from the bin's front, on a side
 * shelf along its wall, as seen from inside the bin, the letters standing up towards the wall.
 */
const LABEL_TEXT_FRAMES: Record<GridfinityWall, { along: FlatPoint; up: FlatPoint }> = {
  back: { along: { x: 1, z: 0 }, up: { x: 0, z: -1 } },
  front: { along: { x: 1, z: 0 }, up: { x: 0, z: -1 } },
  left: { along: { x: 0, z: -1 }, up: { x: -1, z: 0 } },
  right: { along: { x: 0, z: 1 }, up: { x: 1, z: 0 } },
};

/**
 * Where the letters of each shelf with a text go (#1308): the shelves of a bin or a tray, or its compartments', none on a
 * baseplate. A mirrored bin has its letters laid out for the wall each shelf ends up on and mirrored back, so they come
 * out of the mirror the right way round; turned upside down by a mirror, they read from below.
 */
export function gridfinityLabelTextPlaces(shape: GridfinityShapeFields): GridfinityLabelTextPlace[] {
  if (!gridfinityLabelTextGiven(shape)) return [];
  const [sx, sz] = [shape.mirrorX ? -1 : 1, shape.mirrorZ ? -1 : 1];
  const flip = shape.mirrorY ? -1 : 1;
  const frame = (wall: GridfinityWall) => {
    // The back and front shelves read the same way; a side shelf mirrored across x ends up on the other side, whose frame is its own turned round.
    const turn = (wall === "left" || wall === "right") && sx < 0 ? -1 : 1;
    const { along, up } = LABEL_TEXT_FRAMES[wall];
    return { along: { x: turn * flip * sx * along.x, z: turn * flip * sz * along.z }, up: { x: turn * sx * up.x, z: turn * sz * up.z } };
  };
  const places: GridfinityLabelTextPlace[] = [];
  // A shelf with a slot for a swappable label (Discussion #2509) has its letters on the label instead.
  const add = (pieces: GridfinityLabelPieces, { profile, room, slot }: GridfinityLabelPieces["shelves"][number], text: string, shelf: GridfinityLabelTextPlace["shelf"], offset: FlatPoint) => {
    if (!text || slot) return;
    const middle = labelPoint(profile.wall, pieces.inside.hx, pieces.inside.hz, (room.from + room.to) / 2, (room.near + room.far) / 2);
    places.push({ shelf, text, top: pieces.top, centre: { x: middle.x + offset.x, z: middle.z + offset.z }, ...frame(profile.wall), length: room.to - room.from, height: room.far - room.near });
  };
  const compartments = gridfinityCompartmentPieces(shape);
  if (compartments) {
    compartments.cells.forEach((cell) => {
      if (!cell.labels) return;
      const label = shape.gridfinityCompartmentLabels?.find((l) => l.column === cell.column && l.row === cell.row);
      add(cell.labels, cell.labels.shelves[0], gridfinityLabelText(label?.text), { column: cell.column, row: cell.row }, cell.centre);
    });
    return places;
  }
  const pieces = gridfinityLabelPieces(shape);
  pieces?.shelves.forEach((shelf) => add(pieces, shelf, gridfinityLabelText(shape[GRIDFINITY_LABEL_TEXT_KEYS[shelf.profile.wall]]), shelf.profile.wall, { x: 0, z: 0 }));
  return places;
}

/**
 * The labels for a bin's slots (Discussion #2509), in the order of its shelves or compartments and then of the pockets in
 * its walls' outsides, which take their wall's text: each one's shelf and text, the label's length along the slot and
 * width out from the wall, and the room its letters take on it: clear of the lips over its ends, under which the slot
 * leaves no room for them, and 0.4 mm in from its edges. The pockets have their labels without swappable labels set.
 */
export function gridfinitySwapLabels(shape: GridfinityShapeFields) {
  const under = LABEL_SWAP_LIP - LABEL_SWAP_PLAY;
  const label = ({ length, width }: { length: number; width: number }, text: string, shelf: GridfinityLabelTextPlace["shelf"]) => ({ shelf, text, length, width, room: { length: length - 2 * (under + LABEL_TEXT_EDGE), height: width - 2 * LABEL_TEXT_EDGE } });
  const wallText = (wall: GridfinityWall) => gridfinityLabelText(shape[GRIDFINITY_LABEL_TEXT_KEYS[wall]]);
  // The walls' labels on the outside in the walls' order, in pockets or on wedges alike.
  const outside = (shelves?: ReadonlySet<GridfinityWall>) => {
    const pieces = gridfinityLabelOutsidePieces(shape, shelves);
    const all = pieces ? [...pieces.pockets, ...pieces.labelWedges].sort((a, b) => LABEL_WALLS.indexOf(a.wall) - LABEL_WALLS.indexOf(b.wall)) : [];
    return all.map((piece) => label(piece.label, wallText(piece.wall), { outside: piece.wall }));
  };
  if (shape.gridfinityLabelSwap !== true) return outside();
  const slotted = ({ slot }: GridfinityLabelPieces["shelves"][number], text: string, shelf: GridfinityLabelTextPlace["shelf"]) => (slot ? [label(slot.label, text, shelf)] : []);
  const compartments = gridfinityCompartmentPieces(shape);
  const pieces = compartments ? null : gridfinityLabelPieces(shape);
  const shelves = compartments
    ? compartments.cells.flatMap((cell) => (cell.labels ? slotted(cell.labels.shelves[0], gridfinityLabelText(shape.gridfinityCompartmentLabels?.find((l) => l.column === cell.column && l.row === cell.row)?.text), { column: cell.column, row: cell.row }) : []))
    : pieces?.shelves.flatMap((shelf) => slotted(shelf, wallText(shelf.profile.wall), shelf.profile.wall)) ?? [];
  return [...shelves, ...outside(labelShelfWalls(compartments, pieces))];
}

/** Where a bin's labels lie: one under the other in front of its box, from its left, 4 mm apart, each one's middle. */
export function gridfinitySwapLabelPlaces(box: { minX: number; maxZ: number }, labels: Array<{ length: number; width: number }>) {
  let z = box.maxZ;
  return labels.map(({ length, width }) => {
    z += LABEL_SWAP_SPACING + width;
    return { x: box.minX + length / 2, z: z - width / 2 };
  });
}

/**
 * The scene with a bin's labels laid out: the labels laid out for it before give way, as a plate's keys do, except those
 * given a text of their own, which are the user's (Discussion #2509).
 */
export function gridfinitySceneWithLabels(shapes: WorkplaneShape[], binId: string, labels: WorkplaneShape[]) {
  return [...shapes.filter((shape) => shape.gridfinityLabelOf !== binId || shape.gridfinityLabelOwnText !== undefined), ...labels];
}

type GridfinityLabelTexts = Partial<Pick<GridfinityShapeFields, (typeof GRIDFINITY_LABEL_TEXT_KEYS)[GridfinityWall]>>;

/** The shelves' texts an MCP action gives (#1308), each kept as the settings window keeps it; an empty one removes it. */
export function gridfinityLabelTextPatch(params: Record<string, unknown>): GridfinityLabelTexts {
  const patch: GridfinityLabelTexts = {};
  LABEL_WALLS.forEach((wall) => {
    const key = GRIDFINITY_LABEL_TEXT_KEYS[wall];
    const value = params[key];
    if (typeof value === "string") patch[key] = sliceStartSafe(value, MAX_GRIDFINITY_LABEL_TEXT_LENGTH) || undefined;
  });
  return patch;
}

/** Whether a compartment is too narrow for some of the bin's finger scoops, or its dividers too low (#1560), and is built without them, which the settings window says under the radius. */
export function gridfinityScoopsLeftOut(shape: GridfinityShapeFields) {
  const scoops = gridfinityScoopPieces(shape);
  const compartments = scoops && gridfinityCompartments(shape);
  if (!scoops || !compartments) return false;
  const plan = gridfinityPlan(shape);
  const maxRadius = compartmentScoopMaxRadius(plan);
  return compartments.cells.some((cell) => (compartmentScoops(scoops, cell.hx, cell.hz, plan.wallThickness, maxRadius)?.scoops.length ?? 0) < scoops.scoops.length);
}

/**
 * The least volume the cutter over the dividers' top fused with the compartments' cutters can have, from their own
 * volumes: each compartment's cutter overlaps the one above by at most its section times the height it reaches over
 * the top, with the length it runs out through an open side. Less is a compartment the kernel's fuse lost.
 */
export function gridfinityCompartmentCutBound(pieces: GridfinityCompartmentPieces, volumes: { box: number; cutters: number[] }) {
  return pieces.cells.reduce((sum, { inside: { hx, hz, radius }, open }, i) => {
    const grown = gridfinityOpenGrown(hx, hz, open, pieces.reach);
    return sum + volumes.cutters[i] - (4 * grown.hx * grown.hz - (4 - Math.PI) * radius ** 2) * GRIDFINITY_DIVIDER_CUTTER_OVERLAP;
  }, volumes.box);
}

/**
 * The least volume the dividers add to a bin cut to its whole inside: the inside less the compartments, each with its
 * rounded corners, standing from the floor to where the lip's support leaves the wall, and from there up to their top
 * where they are clear of the support, which leans in as far as it rises. Less is a divider the kernel's cut took
 * away. A lost stretch between two others is caught only where the scoops add little.
 */
export function gridfinityDividerBound(plan: GridfinityPlan, pieces: GridfinityCompartmentPieces) {
  const { hx, hz } = labelInside(plan);
  const support = floorMaxHeight(plan);
  // A corner touching an open side is square: the inside's cutter and a compartment's run straight out there. What the
  // dividers add between the inner wall's line and the outline is left out.
  const rounded = (x: number, z: number, open: Record<GridfinityWall, boolean>) => 4 * x * z - ((4 - Math.PI) * plan.innerRadius ** 2 * Object.values(gridfinityOpenCorners(open)).filter((square) => !square).length) / 4;
  const area = pieces.cells.reduce((rest, cell) => rest - rounded(cell.inside.hx, cell.inside.hz, cell.open), rounded(hx, hz, plan.open));
  const lean = Math.max(0, pieces.top - support);
  // Above the support's foot: the inside kept clear of it less each compartment's rectangle there, and back the rounded
  // corners where two dividers meet, 6 mm or more from the walls.
  const span = (from: number, to: number, half: number) => Math.max(0, Math.min(to, half - lean) - Math.max(from, lean - half));
  const corner = ((4 - Math.PI) * plan.innerRadius ** 2) / 4;
  const inner: Array<[GridfinityWall, GridfinityWall]> = [["back", "left"], ["back", "right"], ["front", "left"], ["front", "right"]];
  const clear = pieces.cells.reduce((rest, { centre, inside, onWall }) => rest
    - span(centre.x - inside.hx, centre.x + inside.hx, hx) * span(centre.z - inside.hz, centre.z + inside.hz, hz)
    + inner.filter(([a, b]) => !onWall[a] && !onWall[b]).length * corner, 4 * (hx - lean) * (hz - lean));
  // In a rim's foot the inside narrows: counted from the foot's top.
  const from = gridfinityFloorInRimFoot(plan) ? rimFootTop(plan.wallThickness) : plan.floor;
  // Dividers that end inside the foot add nothing to the bound.
  return area * Math.max(0, Math.min(pieces.top, support) - from) + clear * lean;
}

/**
 * What notches down near the floor take of a divided bin's floor rounding (#455), at most its whole section along each
 * notch, along the wall and at the dividers' ends alike; the bound for the dividers' check is lowered by it. The
 * section draws the rounding in CORNER_STEPS chords, which take a little more than the arc.
 */
export function gridfinityOpeningFloorCut(plan: GridfinityPlan, pieces: GridfinityCompartmentPieces) {
  const r = pieces.floorRounding;
  const section = r * r * (1 - (CORNER_STEPS / 2) * Math.sin(Math.PI / (2 * CORNER_STEPS)));
  return plan.notches.reduce((sum, notch) => sum + (notch.bottom < pieces.floor + r ? section * (notch.to - notch.from) : 0), 0);
}

/** How much of a floor fillet's section of radius r lies under the height h above the floor. */
function filletUnder(r: number, h: number) {
  if (r <= 0) return 0;
  const a = r - Math.min(h, r);
  // r h less the part of a quarter circle from a up to r: the fillet's width at y is r - sqrt(r² - (r - y)²).
  return r * Math.min(h, r) - ((Math.PI * r * r) / 4 - (a * Math.sqrt(r * r - a * a) + r * r * Math.asin(a / r)) / 2);
}

/**
 * The least volume the compartments' floors add to a bin cut to its whole inside with a sharp floor: each compartment's
 * floor rounding, along the bin's walls only up to where the lip's support leaves them, and each scoop at least its
 * square less a quarter circle along its straight part, clear of the corners and of a scoop beside it. With the
 * dividers' bound, a divider the kernel's cut took away comes out under it, unless large scoops leave more in the
 * corners than the divider held.
 */
export function gridfinityCompartmentFloorBound(plan: GridfinityPlan, pieces: GridfinityCompartmentPieces) {
  const r = pieces.floorRounding;
  const under = floorMaxHeight(plan) - plan.floor;
  const fillet = filletUnder(r, r);
  const atWall = filletUnder(r, under);
  const corners: Array<[GridfinityWall, GridfinityWall]> = [["back", "left"], ["back", "right"], ["front", "left"], ["front", "right"]];
  return pieces.cells.reduce((sum, cell) => {
    // Along each side a fillet's section; in each corner a quarter column less an eighth of a ball, at a wall only the
    // part under the support's foot, where its section at y above the floor is a quarter circle of r - y.
    // An open side has a flat floor, rounded only beyond the outline, along it and in its corners.
    const sides = LABEL_WALLS.reduce((total, side) => total + (cell.open[side] ? 0 : cell.onWall[side] ? atWall : fillet) * (2 * (side === "back" || side === "front" ? cell.inside.hx : cell.inside.hz) - 2 * r), 0);
    const rounding = corners.reduce((total, [a, b]) => total + (cell.open[a] || cell.open[b] ? 0 : (Math.PI * (r ** 3 - (r - (cell.onWall[a] || cell.onWall[b] ? Math.min(under, r) : r)) ** 3)) / 12), sides);
    const scoops = cell.scoops;
    if (!scoops) return sum + rounding;
    const [cv, cy] = scoops.centre;
    const section = Math.max(0, cv * (Math.min(cy, pieces.top) - scoops.floor) - (Math.PI * scoops.radius ** 2) / 4 - fillet);
    const walls = scoops.scoops.map((scoop) => scoop.wall);
    const clear = (side: GridfinityWall) => Math.max(r, walls.includes(side) ? cv : 0);
    return scoops.scoops.reduce((total, { wall }) => {
      const along = wall === "back" || wall === "front" ? cell.inside.hx : cell.inside.hz;
      return total + section * Math.max(0, 2 * along - clear(LABEL_SIDE_WALLS[wall][0]) - clear(LABEL_SIDE_WALLS[wall][1]));
    }, sum + rounding);
  }, 0);
}

/** What a change of the compartments along an axis writes: 1 as unset, so a bin taken back to one compartment saves as before, and that axis's dividers evenly spaced again. */
export function gridfinityCompartmentCountPatch(axis: GridfinityAxis, count: number) {
  return axis === "x"
    ? { gridfinityCompartmentsX: count > 1 ? count : undefined, gridfinityDividerPositionsX: undefined }
    : { gridfinityCompartmentsZ: count > 1 ? count : undefined, gridfinityDividerPositionsZ: undefined };
}

/**
 * What moving one divider writes: its axis's whole list, the others where they are built and this one within the
 * room they leave it. From then on that axis keeps its places in mm when the bin is resized; nothing for a divider
 * the bin does not have.
 */
export function gridfinityDividerPositionPatch(shape: GridfinityShapeFields, axis: GridfinityAxis, index: number, value: number): Pick<GridfinityShapeFields, "gridfinityDividerPositionsX" | "gridfinityDividerPositionsZ"> {
  const limits = gridfinityDividerLimits(shape, axis, index);
  if (!limits || !Number.isFinite(value)) return {};
  const positions = gridfinityDividerPositions(shape, axis).map((p, i) => (i === index ? clamp(value, limits.min, limits.max) : p));
  return axis === "x" ? { gridfinityDividerPositionsX: positions } : { gridfinityDividerPositionsZ: positions };
}

/** The largest number a saved project takes in a setting; what the MCP gives is kept within it, so the project opens again. */
const MAX_SAVED_SETTING = 1e6;
/** The most dividers along an axis: 4 compartments a grid unit across the largest bin's 6 units. */
const MAX_GRIDFINITY_DIVIDERS = GRIDFINITY_COMPARTMENTS_PER_UNIT * MAX_GRIDFINITY_UNITS - 1;
/**
 * The most labels kept: one for each compartment any count could give (24 x 24), so labels of compartments a smaller
 * count leaves out come back with it; at most 40 of them are built.
 */
const MAX_GRIDFINITY_COMPARTMENT_LABELS = (MAX_GRIDFINITY_DIVIDERS + 1) ** 2;

/** Dividers' places from outside: a list's finite numbers, at most as many as the largest bin has dividers, within what a project saves; [] for evenly spaced, undefined for no list. */
export function normalizeGridfinityDividerPositions(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((p): p is number => typeof p === "number" && Number.isFinite(p)).slice(0, MAX_GRIDFINITY_DIVIDERS).map((p) => clamp(p, 0, MAX_SAVED_SETTING));
}

/**
 * Compartment labels from outside, a list of them: each with its compartment and a known side, its own length,
 * position and width where they are numbers or known words, and its text, at most 24 characters (#1308); at most 576,
 * one for each compartment any count could give.
 */
export function normalizeGridfinityCompartmentLabels(value: unknown): GridfinityCompartmentLabel[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const number = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
  const labels: GridfinityCompartmentLabel[] = [];
  (value as unknown[]).forEach((entry) => {
    if (!entry || typeof entry !== "object") return;
    const { column, row, side, length, align, width, text } = entry as Record<string, unknown>;
    // No bin has a column or row past MAX_GRIDFINITY_DIVIDERS.
    if (!number(column) || !number(row) || !LABEL_WALLS.includes(side as GridfinityWall)) return;
    const [c, r] = [Math.round(column), Math.round(row)];
    if (c < 0 || r < 0 || c > MAX_GRIDFINITY_DIVIDERS || r > MAX_GRIDFINITY_DIVIDERS) return;
    const label: GridfinityCompartmentLabel = { column: c, row: r, side: side as GridfinityWall };
    // Length and width within what the label is built with, so they are saved as they are built.
    if (number(length)) label.length = clamp(length, MIN_GRIDFINITY_COMPARTMENT_LABEL_LENGTH, 100);
    if (align === "start" || align === "middle" || align === "end") label.align = align;
    if (number(width)) label.width = clamp(width, MIN_GRIDFINITY_LABEL_WIDTH, MAX_SAVED_SETTING);
    if (typeof text === "string" && text) label.text = sliceStartSafe(text, MAX_GRIDFINITY_LABEL_TEXT_LENGTH);
    labels.push(label);
  });
  return labels.slice(0, MAX_GRIDFINITY_COMPARTMENT_LABELS);
}

/**
 * Compartments split further from outside (#1799), a list of them: each with its compartment and its parts across and
 * deep where they are numbers, whole and at least 1, and its moved walls along an axis split that way as the bin's
 * dividers are read; one with neither over 1 is left out, as is a second for the same compartment. At most one for each
 * compartment any count could give.
 */
export function normalizeGridfinityCompartmentSplits(value: unknown): GridfinityCompartmentSplit[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const number = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
  const splits: GridfinityCompartmentSplit[] = [];
  (value as unknown[]).forEach((entry) => {
    if (!entry || typeof entry !== "object") return;
    const { column, row, x, z, positionsX, positionsZ } = entry as Record<string, unknown>;
    if (!number(column) || !number(row)) return;
    const [c, r] = [Math.round(column), Math.round(row)];
    if (c < 0 || r < 0 || c > MAX_GRIDFINITY_DIVIDERS || r > MAX_GRIDFINITY_DIVIDERS) return;
    if (splits.some((split) => split.column === c && split.row === r)) return;
    // Within what a compartment is ever built with, so they are saved as they are built.
    const parts = (n: unknown) => (number(n) ? clamp(Math.round(n), 1, MAX_GRIDFINITY_COMPARTMENT_PARTS) : 1);
    const [px, pz] = [parts(x), parts(z)];
    if (px < 2 && pz < 2) return;
    // Moved walls as the bin's dividers are read, at most one fewer than the most parts; none for an axis not split.
    const walls = (list: unknown, n: number) => {
      const positions = n > 1 ? normalizeGridfinityDividerPositions(list)?.slice(0, MAX_GRIDFINITY_COMPARTMENT_PARTS - 1) : undefined;
      return positions && positions.length > 0 ? positions : undefined;
    };
    const [wx, wz] = [walls(positionsX, px), walls(positionsZ, pz)];
    splits.push({ column: c, row: r, ...(px > 1 ? { x: px } : {}), ...(pz > 1 ? { z: pz } : {}), ...(wx ? { positionsX: wx } : {}), ...(wz ? { positionsZ: wz } : {}) });
  });
  return splits.slice(0, MAX_GRIDFINITY_COMPARTMENT_LABELS);
}

/**
 * The dividers' places and the labels an MCP action gives, each list it has as it is kept; an empty one unsets it.
 * A count it gives is written as the settings window writes it, at most the 24 the largest bin builds, which puts
 * that axis's dividers back evenly spaced unless the same action places them.
 */
export function gridfinityListPatch(params: Record<string, unknown>): Pick<GridfinityShapeFields, "gridfinityCompartmentsX" | "gridfinityCompartmentsZ" | "gridfinityDividerPositionsX" | "gridfinityDividerPositionsZ" | "gridfinityCompartmentLabels" | "gridfinityCompartmentSplits" | "gridfinityOpenings"> {
  const patch: Pick<GridfinityShapeFields, "gridfinityCompartmentsX" | "gridfinityCompartmentsZ" | "gridfinityDividerPositionsX" | "gridfinityDividerPositionsZ" | "gridfinityCompartmentLabels" | "gridfinityCompartmentSplits" | "gridfinityOpenings"> = {};
  for (const [axis, key] of [["x", "gridfinityCompartmentsX"], ["z", "gridfinityCompartmentsZ"]] as const) {
    const count = params[key];
    if (typeof count === "number" && Number.isFinite(count)) Object.assign(patch, gridfinityCompartmentCountPatch(axis, clamp(Math.round(count), 1, MAX_GRIDFINITY_DIVIDERS + 1)));
  }
  for (const key of ["gridfinityDividerPositionsX", "gridfinityDividerPositionsZ"] as const) {
    const positions = normalizeGridfinityDividerPositions(params[key]);
    if (positions) patch[key] = positions.length > 0 ? positions : undefined;
  }
  const labels = normalizeGridfinityCompartmentLabels(params.gridfinityCompartmentLabels);
  if (labels) patch.gridfinityCompartmentLabels = labels.length > 0 ? labels : undefined;
  const splits = normalizeGridfinityCompartmentSplits(params.gridfinityCompartmentSplits);
  if (splits) patch.gridfinityCompartmentSplits = splits.length > 0 ? splits : undefined;
  const openings = normalizeGridfinityOpenings(params.gridfinityOpenings);
  if (openings) patch.gridfinityOpenings = openings.length > 0 ? openings : undefined;
  return patch;
}

export function gridfinityDividerPositionsEqual(a: readonly number[] | undefined, b: readonly number[] | undefined) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((p, i) => p === b[i]);
}

/**
 * Partial openings from outside (#455): one for each known side, the first counting, with its depth, width and distance
 * where they are numbers, kept within what a saved project takes, and its place where it is a known word; the plan
 * keeps them on the wall.
 */
export function normalizeGridfinityOpenings(value: unknown): GridfinityOpening[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const number = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
  const openings: GridfinityOpening[] = [];
  (value as unknown[]).forEach((entry) => {
    if (!entry || typeof entry !== "object") return;
    const { side, depth, width, align, distance } = entry as Record<string, unknown>;
    if (!LABEL_WALLS.includes(side as GridfinityWall) || openings.some((opening) => opening.side === side)) return;
    const opening: GridfinityOpening = { side: side as GridfinityWall };
    if (number(depth)) opening.depth = clamp(depth, 0, MAX_SAVED_SETTING);
    if (number(width)) opening.width = clamp(width, 0, MAX_SAVED_SETTING);
    if (align === "start" || align === "middle" || align === "end") opening.align = align;
    if (number(distance)) opening.distance = clamp(distance, 0, MAX_SAVED_SETTING);
    openings.push(opening);
  });
  return openings;
}

export function gridfinityOpeningsEqual(a: readonly GridfinityOpening[] | undefined, b: readonly GridfinityOpening[] | undefined) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((opening, i) => {
    const other = b[i];
    return opening.side === other.side && opening.depth === other.depth && opening.width === other.width && opening.align === other.align && opening.distance === other.distance;
  });
}

/**
 * A baseplate's outline as stored (#1061): finite points to 0.01 mm, none repeated in a row or on the line through its
 * neighbours, at least three and at most MAX_GRIDFINITY_OUTLINE_POINTS, always the same way round; undefined for
 * anything else.
 */
export function normalizeGridfinityOutline(value: unknown): GridfinityOutlinePoint[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const points: GridfinityOutlinePoint[] = [];
  (value as unknown[]).forEach((entry) => {
    if (!entry || typeof entry !== "object") return;
    const { x, z } = entry as Record<string, unknown>;
    if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z)) return;
    points.push({ x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 });
  });
  if (points.length > 1 && points[0].x === points[points.length - 1].x && points[0].z === points[points.length - 1].z) points.pop();
  // A point repeated, or on the line through its neighbours, changes nothing; kept to 0.01 mm a fine curve has many,
  // and the slab's caps cannot be cut where three lie in a line.
  for (let i = 0; points.length > 3 && i < points.length;) {
    const a = points[(i + points.length - 1) % points.length];
    const b = points[i];
    const c = points[(i + 1) % points.length];
    if (Math.abs((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x)) < 1e-9) {
      points.splice(i, 1);
      i = Math.max(0, i - 1);
    } else {
      i += 1;
    }
  }
  if (points.length < 3 || points.length > MAX_GRIDFINITY_OUTLINE_POINTS) return undefined;
  const area = outlineArea(points);
  if (Math.abs(area) < 1e-9) return undefined;
  return area > 0 ? points : points.reverse();
}

export function gridfinityOutlinesEqual(a: readonly GridfinityOutlinePoint[] | undefined, b: readonly GridfinityOutlinePoint[] | undefined) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((point, i) => point.x === b[i].x && point.z === b[i].z);
}

/**
 * A side's opening as the settings window shows it (#455): its depth from the lip's top, its width, its place and its
 * distance from that end, as built; the full depth and the full wall for a side open in full.
 */
export function gridfinityOpening(shape: GridfinityShapeFields, side: GridfinityWall) {
  const plan = gridfinityPlan(shape);
  const entry = normalizeGridfinityOpenings(shape.gridfinityOpenings)?.find((opening) => opening.side === side);
  const notch = plan.notches.find((n) => n.side === side);
  const { depth, width, distance } = gridfinityOpeningLimits(shape, side);
  return {
    depth: notch ? openingRound(openingTop(plan) - notch.bottom) : depth.max,
    // The whole wall reads as the row's highest, also where it runs out beside a side open in full.
    width: notch ? Math.min(openingRound(notch.to - notch.from), width.max) : width.max,
    align: entry?.align ?? "middle",
    // Clamped as the plan clamps it, to the straight part that runs out to the outline beside a side open in full.
    distance: notch && entry?.align && entry.align !== "middle" ? clamp(entry.distance ?? 0, 0, distance) : 0,
  };
}

/**
 * What a side's opening takes: its depth down to the floor, its width along the wall's straight part between its two
 * corners (the whole side within 0.5 mm of it, as the plan judges it), and how far it can move, out to the outline
 * beside a side open in full.
 */
export function gridfinityOpeningLimits(shape: GridfinityShapeFields, side: GridfinityWall) {
  const plan = gridfinityPlan(shape);
  const notch = plan.notches.find((n) => n.side === side);
  const corner = Math.max(GRIDFINITY_BIN_RADIUS, plan.wallThickness);
  const half = (side === "back" || side === "front" ? plan.size.width : plan.size.depth) / 2;
  const [start, end] = OPENING_ENDS[side];
  const length = 2 * half - (plan.open[start] ? 0 : corner) - (plan.open[end] ? 0 : corner);
  return {
    depth: { min: MIN_GRIDFINITY_OPENING_DEPTH, max: Math.max(MIN_GRIDFINITY_OPENING_DEPTH, openingRound(openingTop(plan) - plan.floor)) },
    width: { min: MIN_GRIDFINITY_OPENING_WIDTH, max: Math.max(MIN_GRIDFINITY_OPENING_WIDTH, openingRound(2 * half - 2 * corner)) },
    distance: notch ? openingRound(length - (notch.to - notch.from)) : 0,
  };
}

/** Whether a side switched open takes a partial opening (#455): not on a bin built solid, nor where the straight part between its corners has no room for the narrowest. */
export function gridfinityOpeningFits(shape: GridfinityShapeFields, side: GridfinityWall) {
  const plan = gridfinityPlan(shape);
  const corner = Math.max(GRIDFINITY_BIN_RADIUS, plan.wallThickness);
  const length = (side === "back" || side === "front" ? plan.size.width : plan.size.depth) - 2 * corner;
  return plan.type !== "baseplate" && plan.switched[side] && !plan.solid && length >= MIN_GRIDFINITY_OPENING_WIDTH;
}

/**
 * Why a compartment's label shelf on a side is left out (#455): the side is open in full and has no wall, or it is only
 * switched open, a partial opening that keeps its wall; nothing when the shelf is built.
 */
export function gridfinityCompartmentLabelLeftOut(cell: { open: Record<GridfinityWall, boolean>; switched: Record<GridfinityWall, boolean> }, side: GridfinityWall): "open" | "switched" | null {
  if (cell.open[side]) return "open";
  return cell.switched[side] ? "switched" : null;
}

/** What a change to one side's opening writes (#455): that side's entry with the change, the other sides' as they are. */
export function gridfinityOpeningPatch(shape: GridfinityShapeFields, side: GridfinityWall, changes: Partial<Omit<GridfinityOpening, "side">>) {
  const openings = normalizeGridfinityOpenings(shape.gridfinityOpenings) ?? [];
  const entry = { ...openings.find((opening) => opening.side === side), ...changes, side };
  return { gridfinityOpenings: [...openings.filter((opening) => opening.side !== side), entry] };
}

/**
 * A notch's section across its wall (#455), in insets from the outline and heights: from 2 mm outside up to the wall's
 * own inside, the lip, its support or the ledge, above the notch's bottom, then out over the top. With the floor's
 * rounding the inside follows it, so a notch down to the floor leaves no rounding standing across it. Both the display
 * mesh and the exact body cut this section along the notch, so they agree.
 */
export function gridfinityOpeningSection(plan: GridfinityPlan, notch: GridfinityNotch, rounding: number): Array<[number, number]> {
  // The inside from the floor up to the top, the highest point reached first: the lip's apex, its chamfer or the flat top.
  const inside = gridfinityWallProfile(plan, rounding).slice(1).reverse();
  const highest = inside.reduce((best, [, y], i) => (y > inside[best][1] + 1e-9 ? i : best), 0);
  const rising = inside.slice(0, highest + 1);
  const bottom = notch.bottom;
  let at = rising[0][0];
  for (let i = 0; i + 1 < rising.length; i += 1) {
    const [[u0, y0], [u1, y1]] = [rising[i], rising[i + 1]];
    if (y0 <= bottom && bottom <= y1 && y1 > y0) {
      at = u0 + ((u1 - u0) * (bottom - y0)) / (y1 - y0);
      break;
    }
  }
  const [uTop, yTop] = rising[highest];
  return [[-OPEN_CLEAR, bottom], [at, bottom], ...rising.filter(([, y]) => y > bottom + 1e-9), [uTop, yTop + 1], [-OPEN_CLEAR, yTop + 1]];
}

/**
 * Where a notch's section stands and runs (#455), in the shape's frame: its corner at the outline and the notch's start,
 * the way in from the wall and the way along it, turned so the three make a right-handed frame with up.
 */
export function gridfinityOpeningFrame(plan: GridfinityPlan, notch: GridfinityNotch) {
  const hx = plan.size.width / 2;
  const hz = plan.size.depth / 2;
  const across = notch.side === "back" || notch.side === "front";
  const inward = { back: { x: 0, z: 1 }, front: { x: 0, z: -1 }, left: { x: 1, z: 0 }, right: { x: -1, z: 0 } }[notch.side];
  const along = across ? { x: 1, z: 0 } : { x: 0, z: 1 };
  // inward x up . along > 0 keeps a mirror out of the transform: up x along is (along.z, 0, -along.x).
  const flip = inward.x * along.z - inward.z * along.x < 0;
  const start = flip ? notch.to : notch.from;
  const wallAt = { back: { x: 0, z: -hz }, front: { x: 0, z: hz }, left: { x: -hx, z: 0 }, right: { x: hx, z: 0 } }[notch.side];
  const origin = across ? { x: start, z: wallAt.z } : { x: wallAt.x, z: start };
  return { origin, inward, along: flip ? { x: -along.x, z: -along.z } : along, length: notch.to - notch.from };
}

/** What a notch's section and corners follow inside the bin (#455): the floor's rounding, a divided bin's or the bin's own, or none. */
export function gridfinityOpeningInside(plan: GridfinityPlan, compartments: GridfinityCompartmentPieces | null) {
  return { rounding: compartments ? compartments.floorRounding : plan.floorRounding };
}

export type GridfinityOpeningInside = ReturnType<typeof gridfinityOpeningInside>;

/**
 * How far a notch's corners are rounded or chamfered (#455), seen from outside the wall, at the end it starts from and
 * the one it runs to. The top corners take the size first, at most the straight part of the wall beyond that end and
 * the depth, and stay above the floor's rounding where the section has one, which the dividers' check counts on; the
 * bottom ones then take at most half the width and what the depth leaves. A wall lowered between the corners has no top
 * corners, and a notch run out to the outline beside a side open in full has no corners at that end. A corner set
 * OPENING_CORNER_SNAP under what the notch leaves takes all of it. Where a corner would end within OPENING_CORNER_CLEAR
 * of another corner or of the wall's end, or a crease of the wall's section would cross it that close to one of them,
 * it comes down 0.01 mm at a time, at most OPENING_CORNER_GIVE, and keeps its size if nothing within that is clear.
 * Under 0.5 mm a corner is square.
 */
export function gridfinityOpeningCorners(plan: GridfinityPlan, notch: GridfinityNotch, inside: GridfinityOpeningInside, size = plan.openingCornerSize) {
  const corner = Math.max(GRIDFINITY_BIN_RADIUS, plan.wallThickness);
  const half = (notch.side === "back" || notch.side === "front" ? plan.size.width : plan.size.depth) / 2;
  const [start, end] = OPENING_ENDS[notch.side];
  const top = openingTop(plan);
  const { bottom } = notch;
  const depth = top - bottom;
  const reach = depth - (bottom < plan.floor + inside.rounding ? inside.rounding : 0);
  const round = plan.openingCorner !== "chamfer";
  // A crease that close to the notch's bottom or top leaves a sliver with square corners as well, so it is not counted.
  // A rim foot also bends outside, under where the wall's section starts.
  const creases = [...gridfinityWallProfile(plan, inside.rounding).map(([, y]) => y), ...(plan.rim ? rimFootCreases(plan.wallThickness) : [])]
    .filter((y) => y - bottom > OPENING_CORNER_CLEAR && top - y > OPENING_CORNER_CLEAR);
  const ends = [
    { at: notch.from, out: -1, wall: start, room: notch.from + half - (plan.open[start] ? 0 : corner) },
    { at: notch.to, out: 1, wall: end, room: half - (plan.open[end] ? 0 : corner) - notch.to },
  ];
  // Where the wall's straight part ends beyond each end of the notch.
  const marks = ends.map(({ at, out, room }) => at + out * room);
  type Feature = { s: number; y: number; ours: boolean };
  // An end's corners: their ends, and where each crease of the section crosses them, the arcs or chamfers being ours.
  const features = ({ at, out }: (typeof ends)[number], upper: number, lower: number, ours: boolean) => {
    // How far from the end a corner of size r runs at dy from its centre's height: its arc, or its chamfer at 45 degrees.
    const offset = (r: number, dy: number) => (round ? r - Math.sqrt(Math.max(0, r * r - dy * dy)) : dy);
    const points: Feature[] = [];
    // A square corner is the one point where the end meets the top or the bottom.
    points.push(...(upper > 0 ? [{ s: at, y: top - upper, ours }, { s: at + out * upper, y: top, ours }] : [{ s: at, y: top, ours: false }]));
    points.push(...(lower > 0 ? [{ s: at, y: bottom + lower, ours }, { s: at - out * lower, y: bottom, ours }] : [{ s: at, y: bottom, ours: false }]));
    const crossings = creases.flatMap((h): Feature[] => {
      if (upper > 0 && h > top - upper + 1e-9 && h < top - 1e-9) return [{ s: at + out * offset(upper, h - top + upper), y: h, ours }];
      if (lower > 0 && h > bottom + 1e-9 && h < bottom + lower - 1e-9) return [{ s: at - out * offset(lower, bottom + lower - h), y: h, ours }];
      // Up the notch's straight end between them, as with square corners.
      return h >= bottom + lower - 1e-9 && h <= top - upper + 1e-9 ? [{ s: at, y: h, ours: false }] : [];
    });
    return { points, crossings };
  };
  type Drawn = ReturnType<typeof features>;
  const clash = (fixed: Drawn[], tried: Drawn) => {
    const points = [...fixed.flatMap((f) => f.points), ...tried.points];
    const crossings = [...fixed.flatMap((f) => f.crossings), ...tried.crossings];
    // Exactly the limit is too close too: the kernel measures it a hair under.
    const near = (d: number) => d > 1e-9 && d < OPENING_CORNER_CLEAR + 1e-6;
    return tried.points.some((p) => points.some((q) => q !== p && near(Math.hypot(p.s - q.s, p.y - q.y))) || marks.some((m) => near(Math.abs(p.s - m))))
      || crossings.some((c) => (c.ours && marks.some((m) => near(Math.abs(c.s - m))))
        || points.some((p) => (c.ours || p.ours) && near(Math.hypot(c.s - p.s, c.y - p.y)))
        || crossings.some((d) => d !== c && d.y === c.y && (c.ours || d.ours) && near(Math.abs(c.s - d.s))));
  };
  // The largest size within OPENING_CORNER_GIVE under what the corner takes that clashes with nothing, or that size.
  const fit = (build: (r: number) => Drawn, fixed: Drawn[], ...limits: number[]) => {
    const least = openingRound(Math.min(...limits));
    const largest = least - size > 0 && least - size < OPENING_CORNER_SNAP ? least : Math.min(size, least);
    if (largest < OPENING_CORNER_MIN - 1e-9) return 0;
    const lowest = Math.max(OPENING_CORNER_MIN, largest - OPENING_CORNER_GIVE) - 1e-9;
    for (let k = 0, r = largest; r >= lowest; k += 1, r = (Math.ceil(largest * 100 - 1e-6) - k) / 100) {
      if (!clash(fixed, build(r))) return r;
    }
    return largest;
  };
  const fixed: Drawn[] = [];
  const [first, last] = ends.map((e) => {
    if (plan.open[e.wall] && e.room < 1e-9) return { top: 0, bottom: 0 };
    const upper = e.room > 1e-9 ? fit((r) => features(e, r, 0, true), fixed, e.room, reach) : 0;
    const lower = fit((r) => features(e, upper, r, true), fixed, (notch.to - notch.from) / 2, depth - upper);
    fixed.push(features(e, upper, lower, false));
    return { top: upper, bottom: lower };
  });
  return { fromTop: first.top, fromBottom: first.bottom, toTop: last.top, toBottom: last.bottom };
}

/** The largest rounding or chamfer any corner of the bin's notches takes (#455), what the settings window offers. */
export function gridfinityOpeningMaxCornerSize(shape: GridfinityShapeFields) {
  const plan = gridfinityPlan(shape);
  const inside = gridfinityOpeningInside(plan, gridfinityCompartmentPieces(shape));
  return plan.notches.reduce((most, notch) => Math.max(most, ...Object.values(gridfinityOpeningCorners(plan, notch, inside, MAX_GRIDFINITY_LABEL_CORNER_SIZE))), 0);
}

/** The size set on the notches' corners, in mm to 0.01, within what the largest of them takes. */
export function gridfinityOpeningCornerSize(shape: GridfinityShapeFields) {
  return Math.min(gridfinityPlan(shape).openingCornerSize, gridfinityOpeningMaxCornerSize(shape));
}

/**
 * A notch with rounded or chamfered corners (#455), seen from outside the wall: the notch run on past the ends its top
 * corners reach, and the outline that cuts it, in its frame (along the notch from its start, and up), counter-clockwise,
 * with how far across the wall to run it. `outline` is the mesh's polygon; `segments` is the same outline for the
 * exact body, one line or one true arc (through its middle) each. Both kernels take the section along the longer notch
 * where it meets this outline run across the wall. Nothing for square corners, so a bin without them is built as
 * before. With the lip, the top corners are rounded or chamfered in full on the outer wall only (a little less under a
 * chamfered lip); further in, where the lip slopes down, less.
 */
export function gridfinityOpeningOutline(plan: GridfinityPlan, notch: GridfinityNotch, inside: GridfinityOpeningInside) {
  const { fromTop, fromBottom, toTop, toBottom } = gridfinityOpeningCorners(plan, notch, inside);
  if (fromTop + fromBottom + toTop + toBottom === 0) return null;
  const round = plan.openingCorner !== "chamfer";
  // A quarter about (cx, cy) from one angle to the other in `steps` straight pieces: a chamfer is its two ends, a square
  // corner its centre.
  const point = (r: number, cx: number, cy: number, angle: number): [number, number] => [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  const arc = (steps: number, r: number, cx: number, cy: number, a0: number, a1: number) => Array.from({ length: r > 0 ? steps + 1 : 1 }, (_, k) => point(r, cx, cy, a0 + ((a1 - a0) * k) / steps));
  const top = openingTop(plan);
  const over = top + 2;
  const { from, to, bottom } = notch;
  const longer: GridfinityNotch = { ...notch, from: from - fromTop, to: to + toTop };
  // A top corner that takes all the depth the bottom one leaves, rounded to 1e-6 as the notch is, may reach a hair past
  // it: it is drawn that hair smaller, so the outline never dips under the notch's bottom nor rises over the top.
  const [upperFrom, upperTo] = [Math.min(fromTop, top - bottom - fromBottom), Math.min(toTop, top - bottom - toBottom)];
  const corners = [
    ...(fromTop > 0 ? [[upperFrom, from - upperFrom, top - upperFrom, Math.PI / 2, 0]] : []),
    [fromBottom, from + fromBottom, bottom + fromBottom, Math.PI, 1.5 * Math.PI],
    [toBottom, to - toBottom, bottom + toBottom, 1.5 * Math.PI, 2 * Math.PI],
    ...(toTop > 0 ? [[upperTo, to + upperTo, top - upperTo, Math.PI, Math.PI / 2]] : []),
  ] as Array<[number, number, number, number, number]>;
  // Corners that meet, the top's arc ending where the bottom's starts, give one point: closer than openingRound keeps.
  const apart = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6;
  const polygon = [[longer.from, over] as [number, number], ...corners.flatMap(([r, cx, cy, a0, a1]) => arc(round ? CORNER_STEPS : 1, r, cx, cy, a0, a1)), [longer.to, over] as [number, number]]
    .filter((at, i, all) => i === 0 || apart(at, all[i - 1]));
  // For the exact body: lines between the corners, a rounded corner as one arc through its middle.
  type Segment = { from: [number, number]; to: [number, number]; middle?: [number, number] };
  const segments: Segment[] = [];
  let last: [number, number] = [longer.from, over];
  // A point as good as the last one is left out, so the next piece starts exactly where the last one ended.
  const lineTo = (at: [number, number]) => {
    if (!apart(at, last)) return;
    segments.push({ from: last, to: at });
    last = at;
  };
  corners.forEach(([r, cx, cy, a0, a1]) => {
    if (r > 0 && round) {
      lineTo(point(r, cx, cy, a0));
      segments.push({ from: last, middle: point(r, cx, cy, (a0 + a1) / 2), to: point(r, cx, cy, a1) });
      last = point(r, cx, cy, a1);
    } else arc(1, r, cx, cy, a0, a1).forEach(lineTo);
  });
  lineTo([longer.to, over]);
  lineTo([longer.from, over]);
  // A side whose frame runs against the side's own direction has the outline turned round, still counter-clockwise.
  const frame = gridfinityOpeningFrame(plan, longer);
  const reversed = frame.along.x + frame.along.z < 0;
  const place = ([t, y]: [number, number]): [number, number] => [reversed ? longer.to - t : t - longer.from, y];
  const outline = polygon.map(place);
  const placed = segments.map(({ from, to, middle }) => (reversed ? { from: place(to), to: place(from), middle: middle && place(middle) } : { from: place(from), to: place(to), middle: middle && place(middle) }));
  const section = gridfinityOpeningSection(plan, longer, inside.rounding);
  const across = Math.max(...section.map(([u]) => u)) + 1;
  return { notch: longer, outline: reversed ? outline.reverse() : outline, segments: reversed ? placed.reverse() : placed, across: [-OPEN_CLEAR - 1, across] as [number, number] };
}

export function gridfinityCompartmentLabelsEqual(a: readonly GridfinityCompartmentLabel[] | undefined, b: readonly GridfinityCompartmentLabel[] | undefined) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((label, i) => {
    const other = b[i];
    return label.column === other.column
      && label.row === other.row
      && label.side === other.side
      && label.length === other.length
      && label.align === other.align
      && label.width === other.width
      && label.text === other.text;
  });
}

export function gridfinityCompartmentSplitsEqual(a: readonly GridfinityCompartmentSplit[] | undefined, b: readonly GridfinityCompartmentSplit[] | undefined) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((split, i) => split.column === b[i].column && split.row === b[i].row && split.x === b[i].x && split.z === b[i].z && gridfinityDividerPositionsEqual(split.positionsX, b[i].positionsX) && gridfinityDividerPositionsEqual(split.positionsZ, b[i].positionsZ));
}

/** Lip stoppers (Discussion #2724): how far a stacked bin's feet stay from a stopper (mm), sideways at every height. */
const LIP_STOPPER_CLEARANCE = 0.3;
/** Half a stopper's length along the wall (mm): the gap between two cells' feet at the lip's outer face is 8 mm. */
const LIP_STOPPER_HALF = 3;
/** How far in from the outer face a stopper reaches (mm): where the lip's lower slope is 0.05 mm over its base, so its inner face rises from the slope. */
const LIP_STOPPER_REACH = 2.55;
/** The rounding of a stopper's upright corners (mm). */
const LIP_STOPPER_ROUND = 1;
/** How far under the lip's top a stopper ends (mm), or under a chamfer's inner edge, chamfer / sqrt 2 under the top, where that is lower. */
const LIP_STOPPER_DROP = 0.3;
/** How far under the inner edge of a lip chamfer a stopper ends (mm). */
const LIP_STOPPER_CHAMFER_DROP = 0.1;
/** How far a stopper's back lies inside the lip's face at its top (mm), so the two never meet. */
const LIP_STOPPER_INTO = 0.1;

/** A stop on the lip at a unit line: its outline seen from above, the arcs as `middle` points for the exact body and as points for the mesh, and the two cells beside it. */
export type GridfinityLipStopper = { wall: GridfinityWall; at: number; outline: FlatPoint[]; segments: Array<{ from: FlatPoint; to: FlatPoint; middle?: FlatPoint }>; cells: [FlatPoint, FlatPoint] };
/** The stoppers, standing from `bottom` to `top`, each less the feet of the cells beside it (`feet` of a cell reaching `cellHalf` either side of its middle) as a bin stacked on it has them, grown by the clearance. */
export type GridfinityLipStoppers = { bottom: number; top: number; cellHalf: number; feet: GridfinityStep[]; stoppers: GridfinityLipStopper[] };

/**
 * A bin's lip stoppers (Discussion #2724): at every unit line of every side with the lip, a block standing on the lip
 * from inside the wall inwards to LIP_STOPPER_REACH from the outer face, less the feet of a bin stacked on it
 * grown sideways by the clearance, so a bin of one unit cannot slide along a larger bin's lip, while a bin of its size,
 * or of one unit in either cell, still seats; on the half-size grid a bin of the 42 mm grid no longer does, and
 * with half feet only at the edge (Discussion #3249) a bin of its size does only with them on the same side. Its
 * underside lies in the lip and every face the feet leave faces up or stands upright, so it prints without supports.
 * None on a side switched open, on an overhung side unless its lip is kept on the grid, or at a line within
 * LIP_STOPPER_HALF of a partial opening, its top corners included, or of a wall label's pocket, which cut the lip away;
 * none without the lip or filled to its top. A tray's stacking rim takes none: a tray of the same size would no longer
 * seat on it.
 */
export function gridfinityLipStoppers(shape: GridfinityShapeFields): GridfinityLipStoppers | null {
  if (shape.gridfinityLipStoppers !== true) return null;
  const plan = gridfinityPlan(shape);
  if (plan.type !== "bin" || !plan.lip || plan.filled) return null;
  const lipTop = plan.top + GRIDFINITY_LIP_HEIGHT;
  const drop = Math.max(LIP_STOPPER_DROP, plan.lipChamfer * Math.SQRT1_2 + LIP_STOPPER_CHAMFER_DROP);
  const back = drop - LIP_STOPPER_INTO;
  const cellHalf = plan.pitch / 2 - GRIDFINITY_CLEARANCE;
  const lipOnGrid = shape.gridfinityOverhangLipOnGrid === true;
  const pockets = gridfinityLabelOutsidePieces(shape)?.pockets ?? [];
  // A notch's top corners, rounded or chamfered, cut the lip away further along than its ends.
  const inside = plan.notches.length > 0 ? gridfinityOpeningInside(plan, gridfinityCompartmentPieces(shape)) : null;
  const gaps = [...(inside ? plan.notches.map((notch) => {
    const { fromTop, toTop } = gridfinityOpeningCorners(plan, notch, inside);
    return { wall: notch.side, from: notch.from - fromTop, to: notch.to + toTop };
  }) : []), ...pockets];
  const lines = (feet: GridfinityLine[]) => feet.slice(1).map(({ at, half }) => at - half);
  const stoppers: GridfinityLipStopper[] = [];
  for (const wall of LABEL_WALLS) {
    if (plan.open[wall] || ((plan.overhang?.sides[wall] ?? 0) > 0 && !lipOnGrid)) continue;
    const across = wall === "back" || wall === "front";
    // The row of cells along the wall, and where its outer face is: the cells' outline, as the stacked bin's feet have it.
    // Cells of one pitch will do for larger feet too, as a stopper only meets their corners at its line.
    const feet = across ? plan.rows : plan.columns;
    const { normal, along } = OVERHANG_SIDE_FRAME[wall];
    const sign = normal[0] + normal[1];
    const edge = sign < 0 ? feet[0] : feet[feet.length - 1];
    const row = edge.at + sign * (edge.half - plan.pitch / 2);
    const face = sign * row + cellHalf;
    // A point `a` along the wall and `d` in from its outer face.
    const point = (a: number, d: number): FlatPoint => ({ x: normal[0] * (face - d) + along[0] * a, z: normal[1] * (face - d) + along[1] * a });
    const cuts = gaps.filter((gap) => gap.wall === wall);
    for (const at of lines(across ? plan.columns : plan.rows)) {
      if (cuts.some(({ from, to }) => at + LIP_STOPPER_HALF >= from && at - LIP_STOPPER_HALF <= to)) continue;
      const [a0, a1, r] = [at - LIP_STOPPER_HALF, at + LIP_STOPPER_HALF, LIP_STOPPER_REACH - LIP_STOPPER_ROUND];
      // In (along, in) order round the outline; a rounded corner gives its arc's centre and the angles it runs between.
      type Arc = { centre: [number, number]; start: number; end: number };
      const edges: Array<{ from: [number, number]; to: [number, number]; arc?: Arc }> = [
        { from: [a0, back], to: [a1, back] },
        { from: [a1, back], to: [a1, r] },
        { from: [a1, r], to: [a1 - LIP_STOPPER_ROUND, LIP_STOPPER_REACH], arc: { centre: [a1 - LIP_STOPPER_ROUND, r], start: 0, end: Math.PI / 2 } },
        { from: [a1 - LIP_STOPPER_ROUND, LIP_STOPPER_REACH], to: [a0 + LIP_STOPPER_ROUND, LIP_STOPPER_REACH] },
        { from: [a0 + LIP_STOPPER_ROUND, LIP_STOPPER_REACH], to: [a0, r], arc: { centre: [a0 + LIP_STOPPER_ROUND, r], start: Math.PI / 2, end: Math.PI } },
        { from: [a0, r], to: [a0, back] },
      ];
      const onArc = ({ centre: [ca, cd], start, end }: Arc, t: number) => {
        const angle = start + (end - start) * t;
        return point(ca + LIP_STOPPER_ROUND * Math.cos(angle), cd + LIP_STOPPER_ROUND * Math.sin(angle));
      };
      const segments = edges.map(({ from, to, arc }) => ({ from: point(...from), to: point(...to), ...(arc ? { middle: onArc(arc, 0.5) } : {}) }));
      // The arcs as the mesh draws a corner, in CORNER_STEPS a quarter.
      const outline = edges.flatMap(({ from, arc }) => (arc ? Array.from({ length: CORNER_STEPS }, (_, step) => onArc(arc, step / CORNER_STEPS)) : [point(...from)]));
      const beside = (sign: number): FlatPoint => (across ? { x: at + (sign * plan.pitch) / 2, z: row } : { x: row, z: at + (sign * plan.pitch) / 2 });
      stoppers.push({ wall, at, outline, segments, cells: [beside(-1), beside(1)] });
    }
  }
  if (stoppers.length === 0) return null;
  // The stacked bin's feet stand GRIDFINITY_FOOT_HEIGHT under its underside's place on the lip's top; grown sideways.
  const feet = GRIDFINITY_FOOT.map(([inset, y]): GridfinityStep => [inset - LIP_STOPPER_CLEARANCE, lipTop - GRIDFINITY_FOOT_HEIGHT + y]);
  return { bottom: plan.top, top: lipTop - drop, cellHalf, feet, stoppers };
}

/** Whether the bin has pieces joined to it, label shelves, finger scoops or dividers, pockets for labels in its walls, lip stoppers, or a side opened partly or on a tray with the rim, or the plate is fitted into an outline or has Swallowtail pockets, clip notches or half cells in its padding: all need Manifold for the display mesh. */
export function gridfinityHasPieces(shape: GridfinityShapeFields) {
  const plan = gridfinityPlan(shape);
  return Boolean(gridfinityLabelPieces(shape) || gridfinityScoopPieces(shape) || gridfinityCompartments(shape) || plan.notches.length > 0 || gridfinityRimOpen(plan) || plan.outline || plan.pockets.length > 0 || (plan.overhang && (plan.overhang.mode === "ring" || plan.overhang.chamfer > 0)) || plan.clips.length > 0 || plan.halfCells.length > 0 || gridfinityHasPuzzle(plan) || gridfinityLabelOutsidePieces(shape) || gridfinityLipStoppers(shape));
}

/** The highest a bin's overhang can be chamfered (mm), 0 for a bin without overhang. */
export function gridfinityOverhangChamferMax(shape: GridfinityShapeFields) {
  return gridfinityPlan(shape).overhang?.chamferMax ?? 0;
}

/** The overhang's chamfer as built: the setting kept to 0 and its room. */
export function gridfinityOverhangChamfer(shape: GridfinityShapeFields) {
  return gridfinityPlan(shape).overhang?.chamfer ?? 0;
}

/** The chamfered sides that may need supports: those whose slope, rising the chamfer over the side's reach, is flatter than 45 degrees. */
export function gridfinityOverhangSupportSides(shape: GridfinityShapeFields): GridfinityWall[] {
  const overhang = gridfinityPlan(shape).overhang;
  if (!overhang || overhang.chamfer <= 0) return [];
  return LABEL_WALLS.filter((wall) => overhang.growth[wall] > 0 && overhang.chamfer < overhang.growth[wall] - 1e-9);
}

/**
 * A wedge under a chamfered side: its section across the side, `u` out from the box's middle along the side's outward
 * normal, run `along` the side; `lift` is how far over the slope the skin's top is, a floor's thickness square to the
 * slope, and `skin` the section of everything under that top, run on down past where the slope starts until it is
 * below the floor's top, so the inside goes from the floor straight up the slope.
 */
export type GridfinityOverhangSection = { side: GridfinityWall; section: Array<[u: number, y: number]>; skin: Array<[u: number, y: number]>; along: [number, number]; lift: number };

/**
 * What a bin's overhang adds to the body built from its plan, in the box's frame (x across, z deep, y up, centred on
 * the box): the outer box (`envelope`), a solid ring between it and the bin without overhang (built in ring mode),
 * and under each chamfered side a wedge to cut away below the slope. The skin a floor thick over the slopes, so a hollow
 * overhang never opens through its underside, comes from each wedge's `skin`: joined to the body (within `skinClip`)
 * before the wedges are cut, so under a corner it follows the higher slope. After everything else.
 */
export type GridfinityOverhangPieces = {
  envelope: { hx: number; hz: number; radius: number; from: number; to: number };
  /**
   * The box the skins are kept to: the envelope set in by a third of the thinnest wall, inside the outer wall, which is
   * solid over the slope there, so no face of theirs lies on it; from inside the floor up to just under the wall's top,
   * so a steep slope's skin never reaches into the stacking lip's inside.
   */
  skinClip: { hx: number; hz: number; radius: number; from: number; to: number };
  /**
   * Where the skins go: everywhere (null) on a hollow overhang; on a solid one only on a side switched open, where the
   * ring is cut away above the floor and the floor over the slope is all that is left.
   */
  skinZones: GridfinityOverhangBox[] | null;
  /**
   * The solid ring: the box cut to `zones` (beyond the corner centres on each overhung side) less the bin without
   * overhang set in a little (`inner`), so it fills the bin's rounded corners out to the box and overlaps its wall;
   * above the floor it is cut away by `open` on a side switched open, so that side stays open. Under a lip it stops
   * where the lip is thick enough and a `cap`, set in only just past the lip's peak, takes it up past the peak; the
   * body joined to it is then cut flat at `trim`, the lip's edge with it, so the two are flush.
   */
  ring: { inner: GridfinityOverhangHole; zones: GridfinityOverhangBox[]; open: GridfinityOverhangBox[]; from: number; to: number; cap: { inner: GridfinityOverhangHole; from: number; to: number } | null; trim: number | null; keeper: GridfinityOverhangKeeper | null } | null;
  wedges: GridfinityOverhangSection[];
};

/**
 * What stays of a solid overhang's bin under the lip's chamfer run round the whole box (#780): a loft of the box's
 * outline, `steps` in from it at each height, its corners rounded `radius` less the inset, and, where the box's own
 * corners are rounded less than that, everything under `foot` as well. Without it the overhang's outer edge stayed
 * square and the lip's chamfer stopped short where the two met. A wall label's wedge reaches past the box, and a block
 * round it under the chamfer's foot keeps it (`labelWedges`, Discussion #2509).
 */
export type GridfinityOverhangKeeper = { radius: number; steps: GridfinityStep[]; foot: number | null; labelWedges: GridfinityOverhangBox[] };

/** Everything above `y` within the box and well past it: what a solid overhang's trim cuts away. */
export function overhangTrim(envelope: { hx: number; hz: number; to: number }, y: number): GridfinityOverhangBox {
  return { x0: -envelope.hx - OVERHANG_PAST, x1: envelope.hx + OVERHANG_PAST, z0: -envelope.hz - OVERHANG_PAST, z1: envelope.hz + OVERHANG_PAST, y0: y, y1: envelope.to + OVERHANG_PAST + 1 };
}

/** The bin without overhang set in, a rounded rectangle centred on (cx, cz): what the ring leaves open. */
export type GridfinityOverhangHole = { cx: number; cz: number; hx: number; hz: number; radius: number };

/** A box in the shape's frame: x from x0 to x1, z from z0 to z1, y from y0 to y1. */
export type GridfinityOverhangBox = { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number };

/** How far inside the box the skins stop (mm): within the outer wall, which is at least 0.8 mm and solid over the slope. */
const OVERHANG_SKIN_CLIP = 0.3;

/**
 * How far the ring reaches into the bin's own wall (mm): well inside the thinnest wall (0.8 mm), so the ring can start
 * right at the corners' centres with no cusp where a corner meets the side, and the outer face runs on without a seam.
 */
const OVERHANG_RING_INTO = 0.3;
/** Below the lip, the ring stops where the lip is at least this thick (mm), more than it reaches into the wall... */
const OVERHANG_RING_LIP_DEPTH = 0.35;
/** ...and a cap on it, set in only this far past the lip's peak (mm), goes on up past the peak... */
const OVERHANG_RING_CAP_INTO = 0.02;
/** ...and the whole bin is trimmed flat this far under the peak (mm): the knife edge is too thin to join to any closer. */
const OVERHANG_RING_TRIM = 0.05;

/** How far the ring's hole is set in from the bin without overhang, so the two overlap instead of sharing faces. */
const OVERHANG_RING_OVERLAP = 0.01;
/** How much lower the left and right slopes rise (mm), so two sides' slopes never meet through a corner's vertex. */
const OVERHANG_HIP_NUDGE = 0.001;
/** How far the cutters reach past the outline and below the underside (mm). */
const OVERHANG_PAST = 1;

export function gridfinityOverhangPieces(plan: GridfinityPlan, labelWedges: GridfinityLabelWedge[] = []): GridfinityOverhangPieces | null {
  const overhang = plan.overhang;
  if (!overhang) return null;
  const hx = overhang.outer.width / 2;
  const hz = overhang.outer.depth / 2;
  const top = plan.lip ? plan.top + GRIDFINITY_LIP_HEIGHT : plan.top;
  const envelope = { hx, hz, radius: plan.wallRadius, from: plan.base, to: Math.max(top, overhang.ringTop) };
  // The ring is the box beyond the bin without overhang's corner centres on each overhung side, less that bin set in by
  // OVERHANG_RING_INTO: it fills the bin's rounded corners out to the box and reaches into the bin's wall all round.
  const g = overhang.growth;
  const bin = { cx: overhang.offset.x, cz: overhang.offset.z, hx: hx - (g.left + g.right) / 2, hz: hz - (g.back + g.front) / 2 };
  const r = plan.wallRadius;
  // Where the zone on a side starts, in from the bin's own wall: at its corners' centres, and always into its wall.
  const into = Math.max(OVERHANG_RING_INTO, r);
  const far = OVERHANG_PAST;
  const y0 = plan.base - far;
  const y1 = overhang.ringTop + far;
  const zones: GridfinityOverhangBox[] = [];
  if (g.right > 0) zones.push({ x0: bin.cx + bin.hx - into, x1: hx + far, z0: -hz - far, z1: hz + far, y0, y1 });
  if (g.left > 0) zones.push({ x0: -hx - far, x1: bin.cx - bin.hx + into, z0: -hz - far, z1: hz + far, y0, y1 });
  if (g.front > 0) zones.push({ x0: -hx - far, x1: hx + far, z0: bin.cz + bin.hz - into, z1: hz + far, y0, y1 });
  if (g.back > 0) zones.push({ x0: -hx - far, x1: hx + far, z0: -hz - far, z1: bin.cz - bin.hz + into, y0, y1 });
  // A side switched open stays open across the ring: above the floor it is cut away from where it reaches into the bin's
  // wall, from just under the floor so the ring's top never lies on the bin's floor.
  const openFrom = plan.floor - OVERHANG_RING_OVERLAP;
  const openInto = OVERHANG_RING_INTO + OVERHANG_RING_OVERLAP;
  const open: GridfinityOverhangBox[] = [];
  const openTop = overhang.ringTop + far;
  if (plan.open.right && g.right > 0) open.push({ x0: bin.cx + bin.hx - openInto, x1: hx + far, z0: -hz - far, z1: hz + far, y0: openFrom, y1: openTop });
  if (plan.open.left && g.left > 0) open.push({ x0: -hx - far, x1: bin.cx - bin.hx + openInto, z0: -hz - far, z1: hz + far, y0: openFrom, y1: openTop });
  if (plan.open.front && g.front > 0) open.push({ x0: -hx - far, x1: hx + far, z0: bin.cz + bin.hz - openInto, z1: hz + far, y0: openFrom, y1: openTop });
  if (plan.open.back && g.back > 0) open.push({ x0: -hx - far, x1: hx + far, z0: -hz - far, z1: bin.cz - bin.hz + openInto, y0: openFrom, y1: openTop });
  const setIn = (inset: number) => ({ cx: bin.cx, cz: bin.cz, hx: bin.hx - inset, hz: bin.hz - inset, radius: Math.max(0, r - inset) });
  // Up into the lip the ring is in two layers: up to where the lip is thick enough for OVERHANG_RING_INTO, then a cap set
  // in only just past the lip's peak, up past it; then everything above the ring's top is trimmed away (`trim`), the
  // lip's knife edge with it, so the overhang is flush with the lip and nothing stands above it.
  const capped = overhang.mode === "ring" && plan.lip && overhang.ringTop > plan.top;
  const lipTop = plan.top + GRIDFINITY_LIP_HEIGHT;
  const deepTop = capped ? Math.round((lipTop - Math.max(plan.lipChamfer, OVERHANG_RING_LIP_DEPTH)) * 100) / 100 : overhang.ringTop;
  const cap = capped ? { inner: setIn(plan.lipChamfer * Math.SQRT1_2 + OVERHANG_RING_CAP_INTO), from: deepTop - OVERHANG_RING_OVERLAP, to: Math.round((lipTop + 0.01) * 100) / 100 } : null;
  // The lip's chamfer face, 1 in 1 + sqrt 2, from its foot on the outer wall, all round the box: trimmed as the top is,
  // OVERHANG_RING_TRIM lower, so it lies under the lip's own face along a side without overhang instead of on it. It
  // ends flat where it would reach the lip's top, above the trim, so the loft stays convex and nothing over it is left.
  const run = 1 + Math.SQRT2;
  const radius = Math.max(r, GRIDFINITY_BIN_RADIUS);
  const chamferFoot = lipTop - plan.lipChamfer - OVERHANG_RING_TRIM;
  // Each wedge's block, in the box as the body is moved into it: from inside the wall out past the wedge, up to the
  // chamfer's foot on the box's side, which the wedge's top stays under.
  const wedgeBlock = ({ wall, section, pull, along: [a0, a1] }: GridfinityLabelWedge): GridfinityOverhangBox => {
    const { normal, along } = OVERHANG_SIDE_FRAME[wall];
    const us = [...section, ...(pull ?? [])].map(([u]) => u);
    const corners = [Math.min(...us), Math.max(...us) + far].flatMap((u) => [a0 - far, a1 + far].map((a) => [normal[0] * u + along[0] * a + overhang.offset.x, normal[1] * u + along[1] * a + overhang.offset.z]));
    const [xs, zs] = [corners.map(([x]) => x), corners.map(([, z]) => z)];
    return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), y0: -far, y1: chamferFoot };
  };
  const blocks = labelWedges.map(wedgeBlock);
  const keeper: GridfinityOverhangKeeper | null = capped && plan.lipChamfer > 0
    ? {
        radius,
        steps: [[-far, -far], [-far, chamferFoot - far / run], [plan.lipChamfer * run, lipTop - OVERHANG_RING_TRIM]],
        foot: r < radius ? chamferFoot : null,
        labelWedges: blocks,
      }
    : null;
  // Without a lip the ring's top is the bin's: built a hair higher and trimmed flat, as under a lip, so the two tops
  // are one face and no seam stands along the bin's rounded corners.
  const flush = overhang.mode === "ring" && !plan.lip;
  const ring = overhang.mode === "ring" ? { inner: setIn(OVERHANG_RING_INTO), zones, open, from: plan.base, to: flush ? deepTop + OVERHANG_RING_OVERLAP : deepTop, cap, trim: capped || flush ? overhang.ringTop : null, keeper } : null;
  const wedges: GridfinityOverhangSection[] = [];
  if (overhang.chamfer > 0) {
    // Every side rises from its foot line, where the underside leaves the grid, straight up to the chamfer's height at the
    // outer wall: the shorter the side, the steeper.
    LABEL_WALLS.forEach((side) => {
      if (overhang.growth[side] <= 0) return;
      const chamfered = overhangChamferSide(overhang, side);
      // Two sides of the same reach meet on the corner's diagonal, through the rounded corners' vertices: the left and
      // right slopes rise OVERHANG_HIP_NUDGE less, so where they meet misses those vertices.
      const rise = side === "left" || side === "right" ? chamfered.rise - OVERHANG_HIP_NUDGE : chamfered.rise;
      const half = side === "left" || side === "right" ? hx : hz;
      const acrossHalf = side === "left" || side === "right" ? hz : hx;
      // A wall label's wedge reaches past the box beside the side: the cutter runs on under it, so where the wedge is in
      // front of the slope its foot follows the slope as the side's wall does, and none of it is left in the air.
      const along: [number, number] = side === "left" || side === "right" ? [Math.min(-acrossHalf - OVERHANG_PAST, ...blocks.map(({ z0 }) => z0)), Math.max(acrossHalf + OVERHANG_PAST, ...blocks.map(({ z1 }) => z1))] : [Math.min(-acrossHalf - OVERHANG_PAST, ...blocks.map(({ x0 }) => x0)), Math.max(acrossHalf + OVERHANG_PAST, ...blocks.map(({ x1 }) => x1))];
      const start = half - chamfered.reach;
      const slope = rise / chamfered.reach;
      const base = plan.base;
      // From the slope without the nudge, so two sides' skins as steep rise as high.
      const lift = GRIDFINITY_FLOOR * Math.hypot(1, chamfered.slope);
      // Well under the underside, so the wedge cuts the skins wherever they reach however steep the slope.
      const bottom = base - OVERHANG_PAST - lift;
      const outer: Array<[number, number]> = [[half + OVERHANG_PAST, bottom], [half + OVERHANG_PAST, base + rise + slope * OVERHANG_PAST]];
      const inner: Array<[number, number]> = [[start, base], [start, bottom]];
      // The skin's top, `lift` over the slope, runs on down the slope's line to the underside, well under the floor's top.
      const skinIn = start - (lift + OVERHANG_PAST) / slope;
      const skin: Array<[number, number]> = [[half + OVERHANG_PAST, base - OVERHANG_PAST], [half + OVERHANG_PAST, base + lift + rise + slope * OVERHANG_PAST], [skinIn, base - OVERHANG_PAST]];
      wedges.push({ side, along, section: [...outer, ...inner], skin, lift });
    });
  }
  // From half a floor over the underside, inside the floor: run on in over the feet, the skins' bottom never lies on
  // their tops.
  const skinClip = { ...envelope, hx: hx - OVERHANG_SKIN_CLIP, hz: hz - OVERHANG_SKIN_CLIP, radius: Math.max(0, envelope.radius - OVERHANG_SKIN_CLIP), from: plan.base + GRIDFINITY_FLOOR / 2, to: plan.top - OVERHANG_RING_OVERLAP };
  return { envelope, skinClip, skinZones: ring ? open : null, ring, wedges };
}

/**
 * The bin's wall from the outside over the top to the floor inside, as insets
 * from the outline: up the outer wall, over the lip (or the flat top of a bin
 * without one or filled to the lip's top), down the inside to the floor. The
 * lip rests on a 45 degree support that grows out of the wall below it; a wall
 * thicker than 1.75 mm stops at a flat ledge 0.85 mm under the top, where the
 * support starts. A chamfer on the lip's top takes `chamfer` off the outer wall
 * and off the slope, as the edge tool does.
 */
export function gridfinityWallProfile(plan: GridfinityPlan, floorRounding = plan.floorRounding, chamfer = plan.lipChamfer): GridfinityStep[] {
  const floor = plan.floor;
  const top = plan.top;
  const wallThickness = plan.wallThickness;
  // The wall down to the floor, with the floor's edge rounded along a quarter circle when there is a rounding.
  const toFloor = (): GridfinityStep[] => {
    // A tray's rim foot (Discussion #2399): the inside runs down it to the floor.
    if (gridfinityFloorInRimFoot(plan)) return rimInnerFoot(wallThickness, floor);
    if (floorRounding <= 0) return [[wallThickness, floor]];
    const r = floorRounding;
    return Array.from({ length: CORNER_STEPS + 1 }, (_, k): GridfinityStep => {
      const angle = (k / CORNER_STEPS) * (Math.PI / 2);
      return [wallThickness + r - r * Math.cos(angle), floor + r - r * Math.sin(angle)];
    });
  };
  if (!plan.lip) {
    // A solid bin's top ends half the smallest inside from the middle, so it is never a line.
    if (plan.solid) return [[0, plan.base], [0, top], [Math.min(wallThickness, Math.min(plan.size.width, plan.size.depth) / 2 - MIN_GRIDFINITY_INSIDE / 2), top]];
    return [[0, plan.base], [0, top], [wallThickness, top], ...toFloor()];
  }
  // Filled to the lip's top (#1126): up the outside and flat across, as a solid bin without the lip.
  if (plan.filled) return [[0, GRIDFINITY_FOOT_HEIGHT], [0, floor], [wallThickness, floor]];
  const profile: GridfinityStep[] = [[0, GRIDFINITY_FOOT_HEIGHT]];
  [...LIP].reverse().forEach(([inset, y]) => profile.push([inset, top + y]));
  if (chamfer > 0) profile.splice(1, 1, [0, top + GRIDFINITY_LIP_HEIGHT - chamfer], [chamfer * Math.SQRT1_2, top + GRIDFINITY_LIP_HEIGHT - chamfer * Math.SQRT1_2]);
  const support = LIP[0][0] - wallThickness;
  const ledge = top - LABEL_DROP;
  // A low bin has no straight wall inside: the support runs down to the floor, also within FLOOR_SNAP of it, and never
  // thinner than the wall. A wall over 1.75 mm stops at the ledge; a floor at the ledge ends the support on it.
  if (support >= LABEL_DROP) {
    if (top - support > floor + FLOOR_SNAP) profile.push([wallThickness, top - support], ...toFloor());
    else {
      const end = LIP[0][0] - (top - floor);
      profile.push([end < wallThickness - 1e-9 ? wallThickness : end, floor]);
    }
  } else if (floor < ledge) profile.push([GRIDFINITY_LEDGE_INSET, ledge], [wallThickness, ledge], ...toFloor());
  else profile.push([GRIDFINITY_LEDGE_INSET, floor]);
  return profile;
}

type LoopPoint = { x: number; z: number; nx: number; nz: number; wall?: GridfinityWall };

/**
 * A rounded rectangle centred on (cx, cz), half sizes hx and hz, corner
 * radius `radius`, set in by `inset` with its corner centres kept. The points
 * on the straight sides are the corner ends plus `breaksX` (on the two sides
 * along x) and `breaksZ`, so that outlines of one family match point for
 * point. With `open`, an open side stays on the outline at every inset and the
 * corners it touches are square, each point says which side it is on, and a
 * closed side keeps the same points at every inset, as its ends do not move
 * along it (#682).
 */
function roundedLoop(cx: number, cz: number, hx: number, hz: number, radius: number, inset: number, breaksX: number[] = [], breaksZ: number[] = [], open?: Record<GridfinityWall, boolean>): LoopPoint[] {
  // Set in past its radius, the rectangle has square corners and shorter sides: they keep every point of the outlines
  // of their family, those beyond the ends moved onto them, so neighbouring outlines still match point for point.
  const ax = Math.min(hx - radius, hx - inset);
  const az = Math.min(hz - radius, hz - inset);
  const r = Math.max(0, radius - inset);
  const shrink = Math.max(0, inset - radius);
  const points: LoopPoint[] = [];
  const side = (fromX: number, fromZ: number, toX: number, toZ: number, nx: number, nz: number, breaks: number[], wall: GridfinityWall) => {
    const tag = open ? { wall } : {};
    points.push({ x: fromX, z: fromZ, nx, nz, ...tag });
    const along = fromX !== toX;
    const [low, high] = along ? [Math.min(fromX, toX), Math.max(fromX, toX)] : [Math.min(fromZ, toZ), Math.max(fromZ, toZ)];
    const ordered = breaks.filter((b) => b > low - shrink + 1e-9 && b < high + shrink - 1e-9).map((b) => clamp(b, low, high));
    ordered.sort((a, b) => (along ? (toX > fromX ? a - b : b - a) : toZ > fromZ ? a - b : b - a));
    ordered.forEach((b) => points.push(along ? { x: b, z: fromZ, nx, nz, ...tag } : { x: fromX, z: b, nx, nz, ...tag }));
    points.push({ x: toX, z: toZ, nx, nz, ...tag });
  };
  const corner = (ox: number, oz: number, from: number) => {
    for (let k = 1; k < CORNER_STEPS; k += 1) {
      const angle = from + (k / CORNER_STEPS) * (Math.PI / 2);
      points.push({ x: ox + r * Math.cos(angle), z: oz + r * Math.sin(angle), nx: Math.cos(angle), nz: Math.sin(angle) });
    }
  };
  const [x0, x1, z0, z1] = [open?.left ? cx - hx : cx - ax - r, open?.right ? cx + hx : cx + ax + r, open?.back ? cz - hz : cz - az - r, open?.front ? cz + hz : cz + az + r];
  const square = gridfinityOpenCorners(open);
  side(square.backLeft ? x0 : cx - ax, z0, square.backRight ? x1 : cx + ax, z0, 0, -1, breaksX, "back");
  if (!square.backRight) corner(cx + ax, cz - az, -Math.PI / 2);
  side(x1, square.backRight ? z0 : cz - az, x1, square.frontRight ? z1 : cz + az, 1, 0, breaksZ, "right");
  if (!square.frontRight) corner(cx + ax, cz + az, 0);
  side(square.frontRight ? x1 : cx + ax, z1, square.frontLeft ? x0 : cx - ax, z1, 0, 1, breaksX, "front");
  if (!square.frontLeft) corner(cx - ax, cz + az, Math.PI / 2);
  side(x0, square.frontLeft ? z1 : cz + az, x0, square.backLeft ? z0 : cz - az, -1, 0, breaksZ, "left");
  if (!square.backLeft) corner(cx - ax, cz - az, Math.PI);
  return points;
}

type Vec3 = [number, number, number];
type Box = { x0: number; x1: number; z0: number; z1: number; edge: (sign: number, axis: "x" | "z") => boolean };

/** Twice the area under which a triangle counts as none, in mm². */
const NO_AREA = 1e-12;

/**
 * A flat face's triangles without those that have no area: three corners in one line, as the flat sides of six-sided
 * holes in a row have them (Discussion #2987). Left out, such a triangle leaves a gap along its long side, so the
 * triangle beyond that side is split at the corner between its ends instead.
 */
function withoutFlatFaces(points: ReadonlyArray<{ x: number; z: number }>, faces: number[][]) {
  const flat = ([a, b, c]: number[]) => Math.abs((points[b].x - points[a].x) * (points[c].z - points[a].z) - (points[b].z - points[a].z) * (points[c].x - points[a].x)) < NO_AREA;
  const length = (a: number, b: number) => Math.hypot(points[a].x - points[b].x, points[a].z - points[b].z);
  // Each split takes a flat face a corner further along its line, so a face is split at most once a corner.
  for (let left = points.length; left > 0; left -= 1) {
    const at = faces.findIndex(flat);
    if (at < 0) break;
    const [a, b, c] = faces[at];
    const [p, middle, q] = [[a, b, c], [b, c, a], [c, a, b]].reduce((long, face) => (length(face[0], face[2]) > length(long[0], long[2]) ? face : long));
    const beyond = faces.findIndex((face, index) => index !== at && face.includes(p) && face.includes(q));
    // No triangle beyond it: the line is the face's own edge, and the flat triangle goes.
    if (beyond < 0) {
      faces.splice(at, 1);
      continue;
    }
    const tip = faces[beyond].find((corner) => corner !== p && corner !== q)!;
    faces[at] = [p, middle, tip];
    faces[beyond] = [middle, q, tip];
  }
  return faces;
}

/**
 * The display body as closed, watertight triangles. Walls are strips between
 * outlines of one family; the flat parts (the bin's underside between its
 * feet, the baseplate's top and bottom) are the ring between each grid cell
 * and the foot or socket in it - a strip along each side and a fan from each
 * corner of the cell, both left out where they have no width.
 */
export function gridfinityTriangles(shape: GridfinityShapeFields) {
  const plan = gridfinityPlan(shape);
  const triangles: Vec3[][] = [];
  const push = (a: Vec3, b: Vec3, c: Vec3, want: Vec3) => {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    if (Math.hypot(n[0], n[1], n[2]) < NO_AREA) return;
    triangles.push(n[0] * want[0] + n[1] * want[1] + n[2] * want[2] >= 0 ? [a, b, c] : [a, c, b]);
  };
  const at = (p: { x: number; z: number }, y: number): Vec3 => [p.x, y, p.z];

  /** Strips between the outlines of a profile; `outside` is +1 where the material is inside the outline, -1 where it is outside (a socket). */
  const sweep = (loop: (inset: number) => LoopPoint[], profile: GridfinityStep[], outside: 1 | -1, wrap = true) => {
    for (let s = 0; s + 1 < profile.length; s += 1) {
      const [i0, y0] = profile[s];
      const [i1, y1] = profile[s + 1];
      if (Math.abs(i0 - i1) < 1e-12 && Math.abs(y0 - y1) < 1e-12) continue;
      const a = loop(i0);
      const b = loop(i1);
      // Walking the profile with the material on the left: the face points to the right of the walk.
      const dOut = -(i1 - i0);
      const dy = y1 - y0;
      const nOut = dy * outside;
      const nY = -dOut * outside;
      a.forEach((p, k) => {
        // A run of walls between open sides ends at its last point.
        if (!wrap && k + 1 === a.length) return;
        const q = a[(k + 1) % a.length];
        const pb = b[k];
        const qb = b[(k + 1) % b.length];
        const want: Vec3 = [p.nx * nOut, nY, p.nz * nOut];
        push(at(p, y0), at(q, y0), at(qb, y1), want);
        push(at(p, y0), at(qb, y1), at(pb, y1), want);
      });
    }
  };
  /** A flat face inside an outline, with holes. */
  const cap = (outline: Array<{ x: number; z: number }>, holes: Array<Array<{ x: number; z: number }>>, y: number, up: 1 | -1) => {
    const contour = outline.map((p) => new THREE.Vector2(p.x, p.z));
    const holeVectors = holes.map((hole) => hole.map((p) => new THREE.Vector2(p.x, p.z)));
    const all = [...outline, ...holes.flat()];
    const faces = withoutFlatFaces(all, THREE.ShapeUtils.triangulateShape(contour, holeVectors));
    faces.forEach(([a, b, c]) => push(at(all[a], y), at(all[b], y), at(all[c], y), [0, up, 0]));
  };
  /**
   * The ring between a grid cell and the rounded square in it, at height y:
   * a strip along each side where the square stays clear of the cell's edge,
   * a fan from each corner of the cell to the arc in front of it. Where the
   * cell's corner is the body's own rounded corner there is no point to fan
   * from: with `outer` (the body's outline in that cell) the strip between the
   * two arcs fills it, without it the arcs are the same and nothing is left.
   * A body corner made square by an open side is fanned like any other, and
   * one beside a padded side, or rounded less than the cell (#856), is filled
   * by paddedCorner.
   */
  const ring = (inner: LoopPoint[], box: Box, y: number, up: 1 | -1, outer?: LoopPoint[]) => {
    const per = inner.length / 4;
    const want: Vec3 = [0, up, 0];
    const project = (p: LoopPoint) => ({ x: p.nx > 0.5 ? box.x1 : p.nx < -0.5 ? box.x0 : p.x, z: p.nz > 0.5 ? box.z1 : p.nz < -0.5 ? box.z0 : p.z });
    const touches = (p: LoopPoint) => {
      const q = project(p);
      return Math.abs(q.x - p.x) < 1e-9 && Math.abs(q.z - p.z) < 1e-9;
    };
    for (let s = 0; s < 4; s += 1) {
      const a = inner[s * per];
      const b = inner[s * per + 1];
      if (!touches(a)) {
        push(at(a, y), at(b, y), at(project(b), y), want);
        push(at(a, y), at(project(b), y), at(project(a), y), want);
      }
      // The corner after this side: from its end round the arc to the next side's start.
      const end = inner[s * per + 1];
      const next = inner[((s + 1) % 4) * per];
      const arc = [end, ...inner.slice(s * per + 2, (s + 1) * per), next];
      const sx = end.nx + next.nx > 0 ? 1 : -1;
      const sz = end.nz + next.nz > 0 ? 1 : -1;
      if (box.edge(sx, "x") && box.edge(sz, "z") && !plan.open[sx > 0 ? "right" : "left"] && !plan.open[sz > 0 ? "front" : "back"]) {
        // A padded baseplate's corner, or an overhung bin's, is the body's own and no longer the cell's.
        if (plan.growth[sx > 0 ? "right" : "left"] > 0 || plan.growth[sz > 0 ? "front" : "back"] > 0 || plan.cornerRadius !== radius) {
          paddedCorner(arc, project(end), project(next), y, up);
          continue;
        }
        if (!outer) continue;
        const outerArc = [outer[s * per + 1], ...outer.slice(s * per + 2, (s + 1) * per), outer[((s + 1) % 4) * per]];
        for (let k = 0; k + 1 < arc.length; k += 1) {
          push(at(arc[k], y), at(outerArc[k], y), at(outerArc[k + 1], y), want);
          push(at(arc[k], y), at(outerArc[k + 1], y), at(arc[k + 1], y), want);
        }
        continue;
      }
      const cornerPoint = { x: sx > 0 ? box.x1 : box.x0, z: sz > 0 ? box.z1 : box.z0 };
      // A point of the body's outline on the box's edges into this corner, as where a less rounded bin's corners begin
      // off the grid's middle (an overhang beside an open side): the face is capped round it, so it meets the wall's.
      const from = project(end);
      const to = project(next);
      const between = (p: { x: number; z: number }, q: { x: number; z: number }) => openOutline(0).filter((o) => {
        const along = Math.abs(q.x - p.x) > 1e-9 ? (o.x - p.x) / (q.x - p.x) : (o.z - p.z) / (q.z - p.z);
        const off = Math.abs(q.x - p.x) > 1e-9 ? Math.abs(o.z - p.z) : Math.abs(o.x - p.x);
        return off < 1e-9 && along > 1e-9 && along < 1 - 1e-9;
      }).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      const onEdges = [...between(from, cornerPoint), ...between(cornerPoint, to)];
      if (onEdges.length > 0) {
        cap(distinctPoints([from, ...between(from, cornerPoint), cornerPoint, ...between(cornerPoint, to), to, ...[...arc].reverse()]), [], y, up);
        continue;
      }
      const fan: Array<{ x: number; z: number }> = [];
      if (!touches(end)) fan.push(from);
      fan.push(...arc);
      if (!touches(next)) fan.push(to);
      for (let k = 0; k + 1 < fan.length; k += 1) push(at(cornerPoint, y), at(fan[k], y), at(fan[k + 1], y), want);
    }
  };
  /**
   * A body corner of a padded baseplate (#455), or of one whose corners are
   * rounded less (#856), where the corner of the cell's rounded square no
   * longer meets the body's: the flat face from where the square's sides meet
   * the cell's box, along the body's outline round its corner, and back round
   * the square's arc. Also a bin's wall above its band (#856), against the
   * wall's outline (`body`).
   */
  const paddedCorner = (arc: LoopPoint[], from: { x: number; z: number }, to: { x: number; z: number }, y: number, up: 1 | -1, body = outline(0)) => {
    const same = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.abs(p.x - q.x) < 1e-9 && Math.abs(p.z - q.z) < 1e-9;
    const start = body.findIndex((p) => same(p, from));
    const stop = body.findIndex((p) => same(p, to));
    const along: Array<{ x: number; z: number }> = [];
    for (let k = start; k !== stop; k = (k + 1) % body.length) along.push(body[k]);
    along.push(body[stop]);
    cap(distinctPoints([...along, ...[...arc].reverse()]), [], y, up);
  };
  // A six-sided hole (Discussion #2987) has a corner towards +x, as Manifold's cylinder of six sides.
  const sides = plan.magnet.shape === "hex" ? 6 : MAGNET_SIDES;
  const circle = (c: { x: number; z: number }) => Array.from({ length: sides }, (_, k) => {
    const angle = (2 * Math.PI * k) / sides;
    return { x: c.x + (plan.magnet.widest / 2) * Math.cos(angle), z: c.z + (plan.magnet.widest / 2) * Math.sin(angle) };
  });
  /** A magnet's hole: its wall from the face it opens in, at `open`, to its end at `closed`. */
  const magnetHole = (hole: ReturnType<typeof circle>, open: number, closed: number) => {
    const centre = { x: hole.reduce((sum, h) => sum + h.x, 0) / hole.length, z: hole.reduce((sum, h) => sum + h.z, 0) / hole.length };
    hole.forEach((p, k) => {
      const q = hole[(k + 1) % hole.length];
      const want: Vec3 = [centre.x - p.x, 0, centre.z - p.z];
      push(at(p, open), at(q, open), at(q, closed), want);
      push(at(p, open), at(q, closed), at(p, closed), want);
    });
    cap(hole, [], closed, open > closed ? 1 : -1);
  };

  const { size, cells, columns, rows } = plan;
  /** The magnets' holes under a cell, as circles. */
  const holesIn = (cell: (typeof cells)[number]) => plan.magnetHoles.filter((hole) => Math.abs(hole.x - cell.x) < cell.hx && Math.abs(hole.z - cell.z) < cell.hz).map(circle);
  const clearance = plan.type === "bin" ? GRIDFINITY_CLEARANCE : 0;
  const radius = plan.type === "bin" ? GRIDFINITY_BIN_RADIUS : GRIDFINITY_BASEPLATE_RADIUS;
  // Points on the long sides: every grid line inside, and where each foot or socket's corner begins; off the middle with the grid of a padded baseplate.
  const breaks = (lines: typeof columns) => lines.flatMap(({ at: c, half }, i) => {
    const reach = half - clearance;
    return [c - reach + radius, c + reach - radius, ...(i < lines.length - 1 ? [c + half] : [])];
  });
  // A tray has no feet whose corners the outline must match.
  // A bin whose corners are rounded less (#856) also gets where the outline's corners begin: the wall's outline has its
  // corners further out and needs points there for the corners' flat faces and its sides to meet the outline's. On the
  // grid in the box's middle the feet's corners already begin there; with an overhang the grid is off the middle.
  const cornerEnds = (list: number[], half: number) => plan.wallRadius === plan.cornerRadius ? list
    : [...list, ...[-half + plan.cornerRadius, half - plan.cornerRadius].filter((end) => list.every((b) => Math.abs(b - end) > 1e-9))];
  const breaksX = plan.type === "tray" ? [] : cornerEnds(breaks(columns), size.width / 2);
  const breaksZ = plan.type === "tray" ? [] : cornerEnds(breaks(rows), size.depth / 2);
  const outline = (inset: number) => roundedLoop(0, 0, size.width / 2, size.depth / 2, plan.cornerRadius, inset, breaksX, breaksZ);
  const openOutline = (inset: number) => roundedLoop(0, 0, size.width / 2, size.depth / 2, plan.cornerRadius, inset, breaksX, breaksZ, plan.open);
  // A bin's outer wall above the band over its feet, rounded less (#856); it keeps the outline's points along the sides.
  const wallOutline = (inset: number) => roundedLoop(0, 0, size.width / 2, size.depth / 2, plan.wallRadius, inset, breaksX, breaksZ, plan.open);
  const cornered = plan.wallRadius !== plan.cornerRadius;
  const bandTop = plan.base + GRIDFINITY_BIN_CORNER_BAND;
  /** Each closed corner's flat face between the outline's rounding and the wall's above the band, at height y. */
  const wallCorners = (y: number, up: 1 | -1) => {
    const loop = openOutline(0);
    const body = wallOutline(0);
    const rounded = (p: LoopPoint) => Math.abs(p.nx) > 1e-9 && Math.abs(p.nz) > 1e-9;
    loop.forEach((p, k) => {
      if (rounded(p) || !rounded(loop[(k + 1) % loop.length])) return;
      let end = (k + 1) % loop.length;
      while (rounded(loop[end])) end = (end + 1) % loop.length;
      const arc = end > k ? loop.slice(k, end + 1) : [...loop.slice(k), ...loop.slice(0, end + 1)];
      paddedCorner(arc, p, loop[end], y, up, body);
    });
  };
  /** A bin's wall swept from its foot to the floor: up the band, the outer wall above it and the rest on the outline. */
  const sweepWall = (loop: (inset: number) => LoopPoint[], wallLoop: (inset: number) => LoopPoint[], wall: GridfinityStep[], wrap = true) => {
    if (!cornered) return sweep(loop, wall, 1, wrap);
    sweep(loop, [wall[0], [0, bandTop]], 1, wrap);
    sweep(wallLoop, [[0, bandTop], wall[1]], 1, wrap);
    sweep(loop, wall.slice(1), 1, wrap);
  };
  const cellOf = (cell: (typeof cells)[number], inset: number) => roundedLoop(cell.x, cell.z, cell.hx - clearance, cell.hz - clearance, radius, inset);
  // A cell's box, cut back to the body's outline at the edge; edge() says whether a side is the body's own.
  const cellBox = (cell: (typeof cells)[number]): Box => ({
    x0: cell.i === 0 ? -size.width / 2 : cell.x - cell.hx,
    x1: cell.i === columns.length - 1 ? size.width / 2 : cell.x + cell.hx,
    z0: cell.j === 0 ? -size.depth / 2 : cell.z - cell.hz,
    z1: cell.j === rows.length - 1 ? size.depth / 2 : cell.z + cell.hz,
    edge: (sign, axis) => (axis === "x" ? (sign > 0 ? cell.i === columns.length - 1 : cell.i === 0) : sign > 0 ? cell.j === rows.length - 1 : cell.j === 0),
  });

  /**
   * A bin with a side open (#682): the wall swept along each run of closed sides from a square corner on one open side
   * to one on the next, its end in the open side's plane together with the floor's edge there, and the floor out to
   * the open sides' outline.
   */
  const openBin = (wall: GridfinityStep[]) => {
    const closed = (p: LoopPoint) => !(p.wall && plan.open[p.wall]);
    const runsOf = (loop: LoopPoint[]) => {
      const start = loop.findIndex((p, k) => !closed(p) && closed(loop[(k + 1) % loop.length]));
      const turned = [...loop.slice(start + 1), ...loop.slice(0, start + 1)];
      const runs: LoopPoint[][] = [];
      turned.forEach((p, k) => {
        if (!closed(p)) return;
        if (k === 0 || !closed(turned[k - 1])) runs.push([]);
        runs[runs.length - 1].push(p);
      });
      return runs;
    };
    const runs = runsOf(openOutline(0)).length;
    for (let n = 0; n < runs; n += 1) sweepWall((inset) => runsOf(openOutline(inset))[n], (inset) => runsOf(wallOutline(inset))[n], wall, false);
    const [floorInset, floorY] = wall[wall.length - 1];
    const along = (inset: number, side: GridfinityWall) => openOutline(inset).filter((p) => p.wall === side);
    LABEL_WALLS.filter((side) => plan.open[side]).forEach((side) => {
      // From the foot's top along the open side, up the end of the wall beside it, over the top and down to the floor,
      // back along the floor's edge and down the other wall's end; straight up where the side beside it is open too.
      const steps: GridfinityStep[] = cornered ? [wall[0], [0, bandTop], ...wall.slice(1)] : wall;
      const end = (k: 0 | 1) => (plan.open[LABEL_SIDE_WALLS[side][k]] ? [] : steps.map(([inset, y]) => {
        const points = along(inset, side);
        return at(points[k === 0 ? 0 : points.length - 1], y);
      }));
      const points = [...along(0, side).map((p) => at(p, plan.base)), ...end(1), ...along(floorInset, side).map((p) => at(p, floorY)).reverse(), ...end(0).reverse()];
      const face = points.filter((p, k) => {
        const q = points[(k + 1) % points.length];
        return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-9;
      });
      const across = side === "back" || side === "front";
      const outward: Vec3 = across ? [0, 0, side === "front" ? 1 : -1] : [side === "right" ? 1 : -1, 0, 0];
      THREE.ShapeUtils.triangulateShape(face.map((p) => new THREE.Vector2(across ? p[0] : p[2], p[1])), []).forEach(([a, b, c]) => push(face[a], face[b], face[c], outward));
    });
    cap(distinctPoints(openOutline(floorInset)), [], floorY, 1);
  };

  if (plan.type !== "baseplate") {
    // A divided bin's floor is rounded by its compartments' cutters, as in the exact body: the bin is drawn without it.
    const counts = compartmentCounts(shape);
    const wall = gridfinityWallProfile(plan, counts.x > 1 || counts.z > 1 ? 0 : plan.floorRounding);
    // A tray with the rim (Discussion #2399) is drawn closed here, on its foot: Manifold takes its open sides off.
    const opened = !plan.rim && LABEL_WALLS.some((side) => plan.open[side]);
    if (opened) openBin(wall);
    else sweepWall(outline, wallOutline, plan.rim ? [...GRIDFINITY_FOOT.slice(0, -1), ...wall] : wall);
    if (cornered) {
      wallCorners(bandTop, -1);
      wallCorners(wall[1][1], 1);
    }
    const [floorInset, floorY] = wall[wall.length - 1];
    // A floor rounded as far as the inner corners' radius has corners of no radius, whose points coincide.
    if (!opened) cap(distinctPoints(outline(floorInset)), [], floorY, 1);
    // A tray's flat bottom, on the very points the wall starts on, or the rim foot's bottom.
    if (plan.rim) cap(distinctPoints(outline(GRIDFINITY_FOOT[0][0])), [], 0, -1);
    else if (plan.type === "tray") cap(distinctPoints(opened ? openOutline(0) : outline(0)), [], plan.base, -1);
    cells.forEach((cell) => {
      sweep((inset) => cellOf(cell, inset), GRIDFINITY_FOOT, 1);
      ring(cellOf(cell, 0), cellBox(cell), GRIDFINITY_FOOT_HEIGHT, -1);
      const holes = holesIn(cell);
      cap(cellOf(cell, GRIDFINITY_FOOT[0][0]), holes, 0, -1);
      holes.forEach((hole) => magnetHole(hole, 0, plan.magnet.depth));
    });
  } else if (plan.outline || plan.stripJoined) {
    // An outline plate (#1061), or a padding strip (Discussion #2236) square where it meets the next part, as its plain
    // slab: Manifold cuts the sockets, pockets and notches (gridfinityOutlineTriangles, gridfinitySwallowtailTriangles).
    const loop = plan.outline ?? distinctPoints(roundedLoop(0, 0, size.width / 2, size.depth / 2, plan.cornerRadius, 0, [], [], plan.stripJoined!));
    loop.forEach((p, k) => {
      const q = loop[(k + 1) % loop.length];
      const want: Vec3 = [q.z - p.z, 0, p.x - q.x];
      push(at(p, 0), at(q, 0), at(q, size.height), want);
      push(at(p, 0), at(q, size.height), at(p, size.height), want);
    });
    cap(loop, [], 0, -1);
    cap(loop, [], size.height, 1);
  } else {
    // On a plate's floor (Swallowtail's, #1061, or for magnets, Discussion #2236) each socket ends on it, and with
    // magnets a hole opens up in the floor in each of the socket's corners; Manifold cuts the pockets
    // (gridfinitySwallowtailTriangles).
    const floor = plan.plateFloor;
    sweep(outline, [[0, 0], [0, size.height]], 1);
    if (floor) cap(distinctPoints(outline(0)), [], 0, -1);
    cells.forEach((cell) => {
      sweep((inset) => cellOf(cell, inset), GRIDFINITY_SOCKET.map(([inset, y]) => [inset, y + floor]), -1);
      ring(cellOf(cell, 0), cellBox(cell), size.height, 1);
      if (floor) {
        const holes = holesIn(cell);
        cap(distinctPoints(cellOf(cell, GRIDFINITY_SOCKET[0][0])), holes, floor, 1);
        holes.forEach((hole) => magnetHole(hole, floor, floor - plan.magnet.depth));
      } else ring(cellOf(cell, GRIDFINITY_SOCKET[0][0]), cellBox(cell), 0, -1, cellOf(cell, 0));
    });
  }

  return triangles;
}

/** Segments round a full circle in the shelves' corners and in the bin's inside the pieces are cut to. */
const LABEL_CIRCLE_SEGMENTS = 32;
/** The inside the pieces are cut to reaches this far into the wall, below the floor and above the top, so no sliver is left between the two polygons of a round corner. */
const LABEL_INSIDE_OVERLAP = 0.05;
/**
 * In the display mesh the shelf and scoop pieces are moved together by this much, differently along each axis
 * (down, so the stacking gap only grows): whole-millimetre settings put a piece's edge exactly on an
 * edge or vertex of the bin's polygon (where the wall starts to curve, the top of the lip's support,
 * or a crease on the corner's 45 degree line, where two scoops meet), which Manifold resolves into a
 * pinch. Far below anything printed; the exact body has true arcs and is not moved. A tray's dividers end 0.0017 mm
 * under its top.
 */
const LABEL_MESH_NUDGE: Vec3 = [1.1e-3, -1.7e-3, 0.5e-3];
/**
 * A notch's section follows the bin's own inside, ledge and corners exactly, so in the display mesh it is moved in from
 * the wall, up and along it by this much (#455), into the air: faces lying on the bin's leave degenerate slivers.
 */
const OPENING_MESH_NUDGE: Vec3 = [1.3e-3, 0.9e-3, 0.7e-3];
/**
 * At an open side (#682) the pieces are cut off this far inside the outline: cut exactly at it, a moved piece's end
 * lies in the plane of the bin's open end and Manifold leaves a sliver between them.
 */
const LABEL_OPEN_TRIM = 1e-3;
/** Slivers thinner than this, left where pieces meet exactly on the bin's own vertices, are removed. */
const LABEL_SLIVER = 1e-4;
/** A rim tray's lofted inside is set in at most this much short of the corners' centres (mm), so no ring loses points there. */
const LOFT_CORNER_GAP = 1e-6;
/**
 * The letters on a bin's shelves (#1308), made from the fonts on the page (gridfinityLabelText.ts): each glyph's outline
 * and holes in the shape's x and z, inside by the even-odd rule, standing on `top`.
 */
export type GridfinityLabelLetters = Array<{ top: number; glyphs: Array<Array<Array<[x: number, z: number]>>> }>;

/**
 * The bin with its label shelves and finger scoops as closed triangles: the bin's own mesh, and the
 * shelves' convex pieces and the scoops' prisms joined to it by Manifold, which keeps the result
 * closed. Without any of them it is gridfinityTriangles. A bin with dividers is filled up to their top
 * and each compartment taken out of the fill, rounded and with its scoops, as the exact body is cut. A plate
 * fitted into an outline is gridfinityOutlineTriangles, a Swallowtail plate gridfinitySwallowtailTriangles. The letters on
 * the shelves (#1308) are joined last, each glyph on its own, so letters that run into one another stay whole.
 */
export function gridfinityLabelledTriangles(runtime: ManifoldToplevel, shape: GridfinityShapeFields, letters: GridfinityLabelLetters = []): Vec3[][] {
  const inner = gridfinityInnerLabelledTriangles(runtime, shape, letters);
  const plan = gridfinityPlan(shape);
  const pieces = plan.overhang ? gridfinityOverhangPieces(plan, gridfinityLabelOutsidePieces(shape)?.labelWedges) : null;
  if (!pieces || (!pieces.ring && pieces.wedges.length === 0)) return inner;
  return gridfinityOverhangTriangles(runtime, plan, pieces, inner);
}

/** A rounded rectangle centred on (cx, cz) as a polygon for Manifold.extrude, in its (x, -z) plane: stood up by a turn of -90 degrees about x. */
function overhangFootprint(cx: number, cz: number, hx: number, hz: number, radius: number): Array<[number, number]> {
  return roundedLoop(cx, cz, hx, hz, Math.min(radius, hx, hz), 0).map((p): [number, number] => [p.x, -p.z]);
}

/** Counter-clockwise, as Manifold fills a polygon. */
function counterClockwise(points: Array<[number, number]>) {
  const area = points.reduce((sum, [x, y], k) => {
    const [x2, y2] = points[(k + 1) % points.length];
    return sum + x * y2 - x2 * y;
  }, 0);
  return area < 0 ? [...points].reverse() : points;
}

/** Each side's frame for an overhang section: `u` out along its normal, the section's y up, `along` the side. */
export const OVERHANG_SIDE_FRAME: Record<GridfinityWall, { normal: [number, number]; along: [number, number] }> = {
  right: { normal: [1, 0], along: [0, 1] },
  left: { normal: [-1, 0], along: [0, 1] },
  front: { normal: [0, 1], along: [1, 0] },
  back: { normal: [0, -1], along: [1, 0] },
};

/** Keeps a Manifold object to be freed when the work is done. */
type KeepManifold = <T extends { delete: () => void }>(value: T) => T;

/** A polygon in Manifold.extrude's (x, -z) plane (overhangFootprint) as a prism standing from y = `from` to `to`. */
function standingPrism(Manifold: ManifoldToplevel["Manifold"], keep: KeepManifold, polygon: Array<[number, number]>, from: number, to: number) {
  return keep(keep(keep(Manifold.extrude([counterClockwise(polygon)], to - from)).rotate([-90, 0, 0])).translate([0, from, 0]));
}

/** A section across a side (u out from the middle along its normal, y up) as a Manifold prism pushed `along` it. */
function sideSection(Manifold: ManifoldToplevel["Manifold"], keep: KeepManifold, side: GridfinityWall, polygon: Array<[u: number, y: number]>, [a0, a1]: [number, number]) {
  const { normal, along } = OVERHANG_SIDE_FRAME[side];
  return keep(keep(Manifold.extrude([counterClockwise(polygon)], a1 - a0)).transform([normal[0], 0, normal[1], 0, 0, 1, 0, 0, along[0], 0, along[1], 0, along[0] * a0, 0, along[1] * a0, 1]));
}

/**
 * A bin's overhang joined to the body built from its plan (gridfinityOverhangPieces): in ring mode the body moved
 * to its place in the box and the solid ring joined round it; then the wedges under a chamfer cut away and the
 * skins over them joined, kept within the box.
 */
function gridfinityOverhangTriangles(runtime: ManifoldToplevel, plan: GridfinityPlan, pieces: GridfinityOverhangPieces, inner: Vec3[][]): Vec3[][] {
  const { Manifold } = runtime;
  const made: Array<{ delete: () => void }> = [];
  const keep = <T extends { delete: () => void }>(value: T) => {
    made.push(value);
    return value;
  };
  const standing = (polygon: Array<[number, number]>, from: number, to: number) => standingPrism(Manifold, keep, polygon, from, to);
  const section = (piece: GridfinityOverhangSection, polygon: Array<[number, number]>) => sideSection(Manifold, keep, piece.side, polygon, piece.along);
  try {
    let body = keep(manifoldOfTriangles(runtime, inner));
    const { envelope, skinClip, ring } = pieces;
    const box = standing(overhangFootprint(0, 0, skinClip.hx, skinClip.hz, skinClip.radius), skinClip.from, skinClip.to);
    const block = (b: GridfinityOverhangBox) => keep(keep(Manifold.cube([b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0])).translate([b.x0, b.y0, b.z0]));
    if (ring && plan.overhang) {
      body = keep(body.translate([plan.overhang.offset.x, 0, plan.overhang.offset.z]));
      const zones = keep(Manifold.union(ring.zones.map(block)));
      const layer = (inner: GridfinityOverhangHole, from: number, to: number) => {
        const outer = standing(overhangFootprint(0, 0, envelope.hx, envelope.hz, envelope.radius), from, to);
        const hole = standing(overhangFootprint(inner.cx, inner.cz, inner.hx, inner.hz, inner.radius), from - OVERHANG_PAST, to + OVERHANG_PAST);
        return keep(keep(outer.intersect(zones)).subtract(hole));
      };
      let solid = layer(ring.inner, ring.from, ring.to);
      if (ring.cap) solid = keep(Manifold.union([solid, layer(ring.cap.inner, ring.cap.from, ring.cap.to)]));
      if (ring.open.length > 0) solid = keep(solid.subtract(keep(Manifold.union(ring.open.map(block)))));
      body = keep(Manifold.union([body, solid]));
      if (ring.trim !== null) body = keep(body.subtract(block(overhangTrim(envelope, ring.trim))));
      if (ring.keeper) {
        const { radius, steps, foot, labelWedges } = ring.keeper;
        // Its corners' points half a step round from the bin's, so its face never runs along the bin's corner edges.
        const loop = (inset: number, y: number): Vec3[] => {
          const r = Math.max(0, radius - inset);
          const ax = envelope.hx - inset - r;
          const az = envelope.hz - inset - r;
          return [[ax, az], [-ax, az], [-ax, -az], [ax, -az]].flatMap(([ox, oz], q) => Array.from({ length: CORNER_STEPS }, (_, k): Vec3 => {
            const angle = (q + (k + 0.5) / CORNER_STEPS) * (Math.PI / 2);
            // Out to the arc's tangents, so the sides run straight on where the bin's do.
            const out = r / Math.cos(Math.PI / 4 / CORNER_STEPS);
            return [ox + out * Math.cos(angle), y, oz + out * Math.sin(angle)];
          }));
        };
        const points = steps.flatMap(([inset, y]) => loop(inset, y));
        let keeper = keep(Manifold.hull(points));
        if (foot !== null) keeper = keep(Manifold.union([keeper, block({ x0: -envelope.hx - OVERHANG_PAST, x1: envelope.hx + OVERHANG_PAST, z0: -envelope.hz - OVERHANG_PAST, z1: envelope.hz + OVERHANG_PAST, y0: steps[0][1], y1: foot })]));
        if (labelWedges.length > 0) keeper = keep(Manifold.union([keeper, ...labelWedges.map(block)]));
        body = keep(body.intersect(keeper));
      }
    }
    if (pieces.wedges.length > 0) {
      const wedges = keep(Manifold.union(pieces.wedges.map((wedge) => section(wedge, wedge.section))));
      // The skins joined first and every wedge cut once after, so one cut makes the slope and no face lies on another. A
      // solid overhang has nothing to keep closed but a side switched open, and elsewhere a skin would stand up through
      // its trimmed top and chamfered edge.
      const { skinZones } = pieces;
      if (skinZones === null || skinZones.length > 0) {
        const lifted = keep(Manifold.union(pieces.wedges.map((wedge) => section(wedge, wedge.skin))));
        // A side switched open has no outer wall: its floor over the slope runs out to the outline.
        const clip = skinZones === null ? box : standing(overhangFootprint(0, 0, envelope.hx, envelope.hz, envelope.radius), skinClip.from, skinClip.to);
        const kept = keep(lifted.intersect(clip));
        body = keep(Manifold.union([body, skinZones === null ? kept : keep(kept.intersect(keep(Manifold.union(skinZones.map(block)))))]));
      }
      body = keep(body.subtract(wedges));
    }
    const result = keep(body.simplify(LABEL_SLIVER));
    return result.status() === "NoError" ? withoutPinchedTriangles(trianglesOfManifold(result)) : inner;
  } catch {
    // The bin is drawn without its overhang's ring or chamfer rather than not at all.
    return inner;
  } finally {
    new Set(made).forEach((value) => freeManifold(value));
  }
}

/** The bin's triangles with its label shelves, finger scoops, dividers, notches, wall labels' pockets and lip stoppers, before any overhang. */
function gridfinityInnerLabelledTriangles(runtime: ManifoldToplevel, shape: GridfinityShapeFields, letters: GridfinityLabelLetters = []): Vec3[][] {
  const base = gridfinityTriangles(shape);
  const plan = gridfinityPlan(shape);
  if (plan.outline) return gridfinityOutlineTriangles(runtime, plan, base);
  if (plan.pockets.length > 0 || plan.clips.length > 0 || plan.halfCells.length > 0 || gridfinityHasPuzzle(plan)) return gridfinitySwallowtailTriangles(runtime, plan, base);
  const pieces = gridfinityLabelPieces(shape);
  const compartments = gridfinityCompartmentPieces(shape);
  // A bin with dividers has its scoops in its compartments.
  const scoopPieces = compartments ? null : gridfinityScoopPieces(shape);
  const { notches } = plan;
  const opened = gridfinityRimOpen(plan);
  const inFoot = gridfinityFloorInRimFoot(plan);
  const outside = gridfinityLabelOutsidePieces(shape, labelShelfWalls(compartments, pieces));
  const stoppers = gridfinityLipStoppers(shape);
  if (!pieces && !scoopPieces && !compartments && notches.length === 0 && !opened && !outside && !stoppers) return base;
  const { Manifold } = runtime;
  const made: Array<{ delete: () => void }> = [];
  const keep = <T extends { delete: () => void }>(value: T) => {
    made.push(value);
    return value;
  };
  try {
    // A ruled loft through steps of the outline as the mesh draws it, centred on (cx, cz). Its rings match point for point
    // and every face between two is flat, so it is written as one closed mesh: the sides, and a fan over each end. The
    // rounding's last ring lies on the corners' centres (Discussion #2766), where its points would fall together and leave
    // it shorter than the others; no other ring is set in that far.
    const lofted = (cx: number, cz: number, hx: number, hz: number, steps: GridfinityStep[], open?: Record<GridfinityWall, boolean>) => {
      const rings = steps.map(([inset, y]) => distinctPoints(roundedLoop(cx, cz, hx, hz, GRIDFINITY_BIN_RADIUS, Math.min(inset, GRIDFINITY_BIN_RADIUS - LOFT_CORNER_GAP), [], [], open)).map((p): Vec3 => [p.x, y, p.z]));
      const triangles: Vec3[][] = [];
      // Wound so the face points along `want`: out from the middle on the sides, down and up at the ends.
      const face = (a: Vec3, b: Vec3, c: Vec3, want: Vec3) => {
        const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        triangles.push((uy * vz - uz * vy) * want[0] + (uz * vx - ux * vz) * want[1] + (ux * vy - uy * vx) * want[2] >= 0 ? [a, b, c] : [a, c, b]);
      };
      rings.slice(1).forEach((upper, n) => rings[n].forEach((a, k) => {
        const [b, c, d] = [rings[n][(k + 1) % upper.length], upper[(k + 1) % upper.length], upper[k]];
        const out: Vec3 = [a[0] + b[0] - 2 * cx, 0, a[2] + b[2] - 2 * cz];
        face(a, b, c, out);
        face(a, c, d, out);
      }));
      const fan = (loop: Vec3[], up: number) => loop.forEach((a, k) => face([cx, loop[0][1], cz], a, loop[(k + 1) % loop.length], [0, up, 0]));
      fan(rings[0], -1);
      fan(rings[rings.length - 1], 1);
      return keep(manifoldOfTriangles(runtime, triangles));
    };
    // A tray with the rim (Discussion #2399): its inside, from the floor up the foot and over the lip's top (the wall's
    // second step, its third with a chamfer), run out through the open sides as the exact body's cutter is; `into` the
    // wall and `under` the floor by as much.
    const rimWall = plan.rim && (opened || inFoot) ? gridfinityWallProfile(plan, compartments ? 0 : plan.floorRounding) : null;
    const lipTop = plan.lipChamfer > 0 ? 2 : 1;
    const rimInside = (wall: GridfinityStep[], into: number, under: number) => {
      const inner = wall.slice(lipTop).reverse().map(([inset, y]): GridfinityStep => [inset - into, y]);
      const [[lowInset, floorY], [topInset, topY]] = [inner[0], inner[inner.length - 1]];
      const grown = gridfinityOpenGrown(plan.size.width / 2, plan.size.depth / 2, plan.open, plan.reach);
      const below: GridfinityStep[] = under > 0 ? [[lowInset, floorY - under]] : [];
      return lofted(grown.x, grown.z, grown.hx, grown.hz, [...below, ...inner, [topInset, topY + LABEL_INSIDE_OVERLAP]]);
    };
    // With a side open, its foot and its wall, square at the open side's corners as a bin's, less that inside.
    const rimBlock = rimWall && opened ? keep(Manifold.union([lofted(0, 0, plan.size.width / 2, plan.size.depth / 2, GRIDFINITY_FOOT), lofted(0, 0, plan.size.width / 2, plan.size.depth / 2, rimWall.slice(0, lipTop + 1), plan.open)])) : null;
    const bin = rimBlock && rimWall ? keep(rimBlock.subtract(rimInside(rimWall, 0, 0))) : keep(manifoldOfTriangles(runtime, base));
    // The shelves, the scoops and the dividers are cut to the same inside, from the floor up past the highest of them.
    const { floor, inside: { hx, hz, radius } } = pieces ?? scoopPieces ?? { floor: compartments?.floor ?? plan.floor, inside: { ...labelInside(plan), radius: plan.innerRadius } };
    const y0 = floor - LABEL_INSIDE_OVERLAP;
    // With dividers set lower (#1560) a compartment's label on the wall still stands at the full height.
    const height = Math.max(pieces?.top ?? 0, scoopPieces?.centre[1] ?? 0, compartments ? plan.dividerTop : 0) - y0 + LABEL_INSIDE_OVERLAP;
    // A cylinder standing on y = y0 at (x, z).
    const post = (x: number, z: number, radius: number) => {
      const lying = keep(Manifold.cylinder(height, radius, radius, LABEL_CIRCLE_SEGMENTS));
      const standing = keep(lying.rotate([-90, 0, 0]));
      return keep(standing.translate([x, y0, z]));
    };
    const r = radius + LABEL_INSIDE_OVERLAP;
    // Through an open side the inside runs out as the exact body's cutter does, and every piece is cut off at the outline (#682).
    const { open, size, reach } = plan;
    const grown = gridfinityOpenGrown(hx, hz, open, reach);
    // A rim's foot narrows it down to a floor in the foot: the pieces are cut to the rim's inside then, 0.05 mm into the
    // wall as the inside here, and into the floor unless a side is open, where the floor's edge stands back on the foot.
    const inside = rimWall && inFoot ? rimInside(rimWall, LABEL_INSIDE_OVERLAP, opened ? 0 : LABEL_INSIDE_OVERLAP) : keep(Manifold.hull([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => post(grown.x + sx * (grown.hx - radius), grown.z + sz * (grown.hz - radius), r))));
    const trim = LABEL_WALLS.some((wall) => open[wall]) ? keep(Manifold.cube([size.width - 2 * LABEL_OPEN_TRIM, 4 * size.height, size.depth - 2 * LABEL_OPEN_TRIM], true)) : null;
    // A convex section pushed from the one end to the other: the hull of the two.
    const pushed = ({ start, end }: { start: Vec3[]; end: Vec3[] }) => keep(Manifold.hull([...start, ...end]));
    const profileOf = (of: GridfinityLabelPieces) => (p: GridfinityLabelProfile) => pushed(gridfinityLabelProfileEnds(of, p));
    const cornerShape = (c: GridfinityLabelCornerShape) => {
      const { outline, circle } = gridfinityLabelCornerOutline(c);
      const block = keep(Manifold.hull(outline.flatMap((p): Vec3[] => [[p.x, y0, p.z], [p.x, y0 + height, p.z]])));
      return circle ? keep(block.subtract(post(circle.centre.x, circle.centre.z, circle.radius))) : block;
    };
    const scoopPrism = (of: GridfinityScoopPieces, scoop: GridfinityScoop) => {
      // The section is extruded along z and turned into the wall's frame: x out from the wall, z along it.
      const origin = gridfinityScoopPoint(of, scoop, scoop.from, [0, 0]);
      const outward = gridfinityScoopPoint(of, scoop, scoop.from, [1, 0]);
      const along = gridfinityScoopPoint(of, scoop, scoop.from + 1, [0, 0]);
      const prism = keep(Manifold.extrude(gridfinityScoopSection(of).outline, scoop.to - scoop.from));
      return keep(prism.transform([outward[0] - origin[0], 0, outward[2] - origin[2], 0, 0, 1, 0, 0, along[0] - origin[0], 0, along[2] - origin[2], 0, origin[0], 0, origin[2], 1]));
    };
    // The inside up to the dividers' top less each compartment: the hull of a ball in each bottom corner, so its floor is
    // rounded as much as its corners, and a post above each up past the top, less its scoops, moved into place.
    const dividers = (c: GridfinityCompartmentPieces) => {
      const r = c.floorRounding;
      const reach = c.top + GRIDFINITY_DIVIDER_CUTTER_OVERLAP - (c.floor + r);
      // One ball and one post shared by all compartments, moved to each one's corners: a divider drag draws the bin again at every step.
      const ball = r > 0 ? keep(Manifold.sphere(r, LABEL_CIRCLE_SEGMENTS)) : null;
      const column = r > 0 ? keep(keep(Manifold.cylinder(reach, r, r, LABEL_CIRCLE_SEGMENTS)).rotate([-90, 0, 0])) : null;
      // A floor in a rim's foot is not rounded, but the corners keep the inner wall's rounding: one post of
      // that radius, shared too, from as far under the floor as the inside it is cut from reaches.
      const rc = c.cells[0].inside.radius;
      const pillar = r === 0 && rc > 0 ? keep(keep(Manifold.cylinder(reach + LABEL_INSIDE_OVERLAP, rc, rc, LABEL_CIRCLE_SEGMENTS)).rotate([-90, 0, 0])) : null;
      const cutters = c.cells.map((cell) => {
        const grown = gridfinityOpenGrown(cell.inside.hx, cell.inside.hz, cell.open, c.reach);
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]): Vec3 => [grown.x + sx * (grown.hx - r), c.floor + r, grown.z + sz * (grown.hz - r)]);
        // Square inner corners (a wall of 3.75 mm or more) have no rounding: the hull of the corners' points.
        const cutter = keep(ball && column ? Manifold.hull([...corners.map((at) => keep(ball.translate(at))), ...corners.map((at) => keep(column.translate(at)))])
          : pillar ? Manifold.hull([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => keep(pillar.translate([grown.x + sx * (grown.hx - rc), c.floor - LABEL_INSIDE_OVERLAP, grown.z + sz * (grown.hz - rc)]))))
          : Manifold.hull([...corners, ...corners.map(([x, y, z]): Vec3 => [x, y + reach, z])]));
        const scooped = cell.scoops ? keep(cutter.subtract(keep(Manifold.union(cell.scoops.scoops.map((scoop) => scoopPrism(cell.scoops!, scoop)))))) : cutter;
        return keep(scooped.translate([cell.centre.x, 0, cell.centre.z]));
      });
      return keep(keep(inside.trimByPlane([0, -1, 0], -c.top)).subtract(keep(Manifold.union(cutters))));
    };
    const labelParts = (of: GridfinityLabelPieces) => {
      const profile = profileOf(of);
      return [
        ...of.shelves.map((shelf) => {
          const notched = shelf.notches.reduce((solid, notch) => keep(solid.subtract(cornerShape(notch))), profile(shelf.profile));
          // A swappable label's slot (Discussion #2509) is cut from its shelf alone: the corner pieces stand clear of it.
          const slotted = gridfinityLabelSlotCuts(of, shelf).reduce((solid, cut) => keep(solid.subtract(pushed(cut))), notched);
          const caught = gridfinityLabelSlotCatch(of, shelf);
          return caught ? keep(slotted.add(pushed(caught))) : slotted;
        }),
        ...of.corners.map((c) => keep(cornerShape(c).intersect(c.under.length === 1 ? profile(c.under[0]) : keep(Manifold.union(c.under.map(profile)))))),
      ];
    };
    // Each compartment's label, cut to its compartment's inside as the shelves are to the bin's, moved into place.
    const compartmentLabels = (c: GridfinityCompartmentPieces) => c.cells.flatMap((cell) => {
      if (!cell.labels) return [];
      const { radius: cr } = cell.inside;
      const { hx: cx, hz: cz, x: ox, z: oz } = gridfinityOpenGrown(cell.inside.hx, cell.inside.hz, cell.open, c.reach);
      const own = keep(Manifold.hull([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => post(ox + sx * (cx - cr), oz + sz * (cz - cr), cr + LABEL_INSIDE_OVERLAP))));
      return labelParts(cell.labels).map((part) => keep(keep(part.intersect(own)).translate([cell.centre.x, 0, cell.centre.z])));
    });
    const parts = [
      ...(pieces ? labelParts(pieces) : []),
      ...(scoopPieces?.scoops ?? []).map((scoop) => scoopPrism(scoopPieces!, scoop)),
      ...(compartments ? [dividers(compartments), ...compartmentLabels(compartments)] : []),
    ].map((part) => {
      const kept = keep(keep(part.intersect(inside)).translate(LABEL_MESH_NUDGE));
      // Under an open side a rim's floor stands back on its foot: the pieces are cut to the foot there too.
      const footed = rimBlock && inFoot ? keep(kept.intersect(rimBlock)) : kept;
      return trim ? keep(footed.intersect(trim)) : footed;
    });
    // A side opened partly has its notch's section cut out along it, as the exact body has (#455).
    const opening = gridfinityOpeningInside(plan, compartments);
    const notchPrisms = notches.map((notch) => {
      const outline = gridfinityOpeningOutline(plan, notch, opening);
      const cut = outline ? outline.notch : notch;
      const { origin, inward, along, length } = gridfinityOpeningFrame(plan, cut);
      let section = keep(Manifold.extrude(gridfinityOpeningSection(plan, cut, opening.rounding), length));
      if (outline) {
        // Its rounded or chamfered corners: the outline seen from outside the wall, run across the wall in the section's frame.
        const [u0, u1] = outline.across;
        section = keep(section.intersect(keep(keep(Manifold.extrude(outline.outline, u1 - u0)).transform([0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, u1, 0, 0, 1]))));
      }
      const prism = keep(section.translate(OPENING_MESH_NUDGE));
      return keep(prism.transform([inward.x, 0, inward.z, 0, 0, 1, 0, 0, along.x, 0, along.z, 0, origin.x, 0, origin.z, 1]));
    });
    // The pockets for labels on the walls' outsides (Discussion #2509): the pads joined to the walls behind them, then the
    // pockets and the lip over them cut with the notches.
    const pockets = outside?.pockets ?? [];
    const pocketPrism = (outline: FlatPoint[], from: number, to: number) => keep(standingPrism(Manifold, keep, outline.map(({ x, z }): [number, number] => [x, -z]), from, to).translate(LABEL_MESH_NUDGE));
    const pads = pockets.flatMap(({ wall, pad }) => (pad ? [keep(sideSection(Manifold, keep, wall, pad.section, pad.along).translate(LABEL_MESH_NUDGE))] : []));
    // The wedges outside the walls joined with them, and their channels cut down the slope. A wedge standing on the plate
    // is not moved down with the rest, or it would stand under the tray's underside.
    const labelWedges = outside?.labelWedges ?? [];
    const wedgeNudge: Vec3 = labelWedgeOnPlate(plan) ? [LABEL_MESH_NUDGE[0], 0, LABEL_MESH_NUDGE[2]] : LABEL_MESH_NUDGE;
    const wedgeBodies = labelWedges.map(({ wall, section, along }) => keep(sideSection(Manifold, keep, wall, section, along).translate(wedgeNudge)));
    const channels = labelWedges.map(({ channel: { outline, origin, across, out, down, length } }) => {
      const [x, y, z] = origin;
      return keep(keep(Manifold.extrude([counterClockwise(outline)], length)).transform([...across, 0, ...out, 0, ...down, 0, x + wedgeNudge[0], y + wedgeNudge[1], z + wedgeNudge[2], 1]));
    });
    // The lip stoppers (Discussion #2724), each less the feet of a bin stacked on it, grown by the clearance. The stoppers
    // along a wall are one shape moved along it: each wall's first is built and moved to the other lines.
    const firstOnWall = new Map<GridfinityWall, { origin: FlatPoint; body: InstanceType<ManifoldToplevel["Manifold"]> }>();
    const stopperBodies = stoppers ? stoppers.stoppers.map(({ wall, outline, cells }) => {
      const first = firstOnWall.get(wall);
      if (first) return keep(first.body.translate([outline[0].x - first.origin.x, 0, outline[0].z - first.origin.z]));
      const block = standingPrism(Manifold, keep, outline.map(({ x, z }): [number, number] => [x, -z]), stoppers.bottom, stoppers.top);
      const body = keep(block.subtract(keep(Manifold.union(cells.map(({ x, z }) => lofted(x, z, stoppers.cellHalf, stoppers.cellHalf, stoppers.feet))))));
      firstOnWall.set(wall, { origin: outline[0], body });
      return body;
    }) : [];
    const cuts = [...notchPrisms, ...pockets.flatMap(({ outline, bottom, above, notch }) => [pocketPrism(outline, bottom, above), ...(notch ? [pocketPrism(notch.outline, notch.from, above)] : [])]), ...channels];
    const joined = keep(Manifold.union([bin, ...parts, ...pads, ...wedgeBodies, ...stopperBodies]));
    const notched = cuts.length > 0 ? keep(joined.subtract(keep(Manifold.union(cuts)))) : joined;
    // The wedges' pulls after their channels, which they roof at the stop at steep angles.
    const pulls = labelWedges.flatMap(({ wall, pull, along }) => (pull ? [keep(sideSection(Manifold, keep, wall, pull, along).translate(wedgeNudge))] : []));
    // The label catch's ridges (Discussion #2509), each moved as the pocket or wedge it stands in is.
    const ridgesIn = (pieces: Array<GridfinityLabelPocket | GridfinityLabelWedge>, nudge: Vec3) => pieces.flatMap(({ wall, ridge }) => (ridge ? [keep(sideSection(Manifold, keep, wall, ridge.section, ridge.along).translate(nudge))] : []));
    const ridges = [...ridgesIn(pockets, LABEL_MESH_NUDGE), ...ridgesIn(labelWedges, wedgeNudge)];
    const caught = pulls.length + ridges.length > 0 ? keep(Manifold.union([notched, ...pulls, ...ridges])) : notched;
    // After every cut inside the bin, as the exact body fuses them (the wall labels' pockets never reach them): nothing
    // above the shelves' top would be left of them otherwise.
    const glyphs = letters.flatMap(({ top, glyphs: outlines }) => outlines.map((rings) => {
      const section = keep(new runtime.CrossSection(rings.map((ring) => ring.map(([x, z]): [number, number] => [x, -z])), "EvenOdd"));
      const standing = keep(keep(Manifold.extrude(section, GRIDFINITY_LABEL_TEXT_HEIGHT + GRIDFINITY_LABEL_TEXT_SINK)).rotate([-90, 0, 0]));
      return keep(standing.translate([0, top - GRIDFINITY_LABEL_TEXT_SINK, 0]));
    }));
    const lettered = glyphs.length > 0 ? keep(Manifold.union([caught, ...glyphs])) : caught;
    const result = keep(lettered.simplify(LABEL_SLIVER));
    return result.status() === "NoError" ? trianglesOfManifold(result) : base;
  } catch {
    // The bin is drawn without its shelves, scoops, notches, pockets and stoppers, a rim tray closed, rather than not at all.
    return base;
  } finally {
    new Set(made).forEach((value) => freeManifold(value));
  }
}

/** Triangles welded into an indexed mesh as a Manifold (meshDataToManifoldMesh would close an import cycle here). */
function manifoldOfTriangles(runtime: ManifoldToplevel, triangles: Vec3[][]) {
  // Numbered on a grid of 1/100000 mm without a text per corner; the numbers are the same.
  const positions = new Float64Array(triangles.length * 9);
  let k = 0;
  for (let t = 0; t < triangles.length; t += 1) {
    for (let c = 0; c < 3; c += 1) {
      const v = triangles[t][c];
      positions[k++] = v[0];
      positions[k++] = v[1];
      positions[k++] = v[2];
    }
  }
  const { ids, first } = weldFlatScaled(positions, 1e5);
  const vertProperties = new Float32Array(first.length * 3);
  for (let n = 0; n < first.length; n += 1) {
    const i = first[n] * 3;
    vertProperties[n * 3] = positions[i];
    vertProperties[n * 3 + 1] = positions[i + 1];
    vertProperties[n * 3 + 2] = positions[i + 2];
  }
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts: new Uint32Array(ids) });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

/**
 * The triangles less those with two corners on one point. Manifold can leave such a triangle, of no area, folded back
 * on another along an edge where two pieces of an overhang meet (a side switched open between solid overhangs, a bin
 * with square corners); its pair lies along the same edge, so each such edge seems to have four faces, which some
 * slicers call non-manifold. Without them every edge has its two faces.
 */
function withoutPinchedTriangles(triangles: Vec3[][]) {
  const same = (p: Vec3, q: Vec3) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2];
  return triangles.filter(([a, b, c]) => !same(a, b) && !same(b, c) && !same(c, a));
}

/** A Manifold's mesh as triangles, the other way from manifoldOfTriangles. */
function trianglesOfManifold(manifold: ReturnType<ManifoldToplevel["Manifold"]["cube"]>) {
  const out = manifold.getMesh();
  const triangles: Vec3[][] = [];
  for (let t = 0; t < out.triVerts.length; t += 3) {
    triangles.push([0, 1, 2].map((k) => {
      const i = out.triVerts[t + k] * out.numProp;
      return [out.vertProperties[i], out.vertProperties[i + 1], out.vertProperties[i + 2]] as Vec3;
    }));
  }
  return triangles;
}

/**
 * A body of closed triangles less a baseplate's socket in each cell, cut by Manifold as the exact body is: each socket is
 * what a square-cornered plate of one cell lacks of its block, standing on `bottom` and as tall as a baseplate. A body
 * that cannot be cut is given back as it is.
 */
export function gridfinityCutSockets(runtime: ManifoldToplevel, bodyTriangles: Vec3[][], cells: ReadonlyArray<GridfinityOutlinePoint>, bottom = 0): Vec3[][] {
  if (cells.length === 0) return bodyTriangles;
  const { Manifold } = runtime;
  const made: Array<{ delete: () => void }> = [];
  const keep = <T extends { delete: () => void }>(value: T) => {
    made.push(value);
    return value;
  };
  try {
    const body = keep(manifoldOfTriangles(runtime, bodyTriangles));
    const cell = keep(manifoldOfTriangles(runtime, gridfinityTriangles({ width: GRIDFINITY_GRID, depth: GRIDFINITY_GRID, height: GRIDFINITY_BASEPLATE_HEIGHT, gridfinityType: "baseplate", gridfinityCornerRadius: 0 })));
    const block = keep(keep(Manifold.cube([GRIDFINITY_GRID, GRIDFINITY_BASEPLATE_HEIGHT, GRIDFINITY_GRID], true)).translate([0, GRIDFINITY_BASEPLATE_HEIGHT / 2, 0]));
    const socket = keep(block.subtract(cell));
    const sockets = keep(Manifold.union(cells.map((c) => keep(socket.translate([c.x, bottom, c.z])))));
    const result = keep(keep(body.subtract(sockets)).simplify(LABEL_SLIVER));
    return result.status() === "NoError" ? trianglesOfManifold(result) : bodyTriangles;
  } catch {
    return bodyTriangles;
  } finally {
    new Set(made).forEach((value) => freeManifold(value));
  }
}

/**
 * An outline plate (#1061) as closed triangles: the outline's slab less a socket in each of its cells; the plain slab if
 * that fails.
 */
function gridfinityOutlineTriangles(runtime: ManifoldToplevel, plan: GridfinityPlan, slabTriangles: Vec3[][]): Vec3[][] {
  return gridfinityCutSockets(runtime, slabTriangles, plan.cells);
}

/**
 * A Swallowtail plate (#1061) or one with clip notches, the GridFlock puzzle or half cells (Discussion #2078) as closed
 * triangles: the plate less its pockets and notches, each cutter the hull of its outline's corners, less its half cells'
 * sockets and their magnets' holes, and with its puzzle (gridfinityPuzzleParts), cut and joined by Manifold as the exact
 * body is; the plate without them if that fails.
 */
function gridfinitySwallowtailTriangles(runtime: ManifoldToplevel, plan: GridfinityPlan, plateTriangles: Vec3[][]): Vec3[][] {
  const { Manifold } = runtime;
  const made: Array<{ delete: () => void }> = [];
  const keep = <T extends { delete: () => void }>(value: T) => {
    made.push(value);
    return value;
  };
  try {
    let plate = keep(manifoldOfTriangles(runtime, plateTriangles));
    const cutters = gridfinityPlateCuts(plan, SWALLOWTAIL_PAST).map(({ outline, y0, y1 }) => keep(Manifold.hull(outline.flatMap((p): Vec3[] => [[p.x, y0, p.z], [p.x, y1, p.z]]))));
    if (plan.halfCells.length > 0) {
      // One half socket (Discussion #2078), moved to each half cell: a hull from each of its outlines to the next, as one
      // hull of them all would fill in where its sides stand upright.
      const steps = gridfinitySocketSteps(plan.plateFloor, SWALLOWTAIL_PAST).map(([inset, y]): GridfinityStep => (inset > 0 ? [inset, y] : [HALF_SOCKET_LAND, y - HALF_SOCKET_LAND]));
      const loop = ([inset, y]: GridfinityStep) => roundedLoop(0, 0, HALF_CELL / 2, HALF_CELL / 2, GRIDFINITY_BASEPLATE_RADIUS, inset).map((p): Vec3 => [p.x, y, p.z]);
      const socket = keep(Manifold.union(steps.slice(1).map((step, k) => keep(Manifold.hull([...loop(steps[k]), ...loop(step)])))));
      plan.halfCells.forEach((cell) => cutters.push(keep(socket.translate([cell.x, 0, cell.z]))));
      // Their magnets' holes, from their bottom in the floor up into the socket's air; the whole cells' are in the triangles.
      const holes = plan.magnetHoles.filter((hole) => plan.cells.every((cell) => Math.abs(hole.x - cell.x) >= plan.pitch / 2 || Math.abs(hole.z - cell.z) >= plan.pitch / 2));
      if (holes.length > 0) {
        const { widest, depth, shape: pocket } = plan.magnet;
        const hole = keep(keep(Manifold.cylinder(depth + SWALLOWTAIL_PAST, widest / 2, widest / 2, pocket === "hex" ? 6 : MAGNET_SIDES)).rotate([-90, 0, 0]));
        holes.forEach((at) => cutters.push(keep(hole.translate([at.x, plan.plateFloor - depth, at.z]))));
      }
    }
    if (cutters.length > 0) plate = keep(plate.subtract(keep(Manifold.union(cutters))));
    const puzzle = gridfinityPuzzleParts(plan);
    if (puzzle.cuts.length > 0) {
      const height = plan.size.height;
      const standing = (polygon: Array<[number, number]>, from: number, to: number) => keep(keep(keep(Manifold.extrude([counterClockwise(polygon)], to - from)).rotate([-90, 0, 0])).translate([0, from, 0]));
      // The round on the corners of the socket's top as the mesh draws them, CORNER_STEPS to a quarter, so the two meet point
      // for point. One that reaches into the socket (grow below 0, a fill) has its corners halfway between the socket's, and
      // lies `grow` inside its polygon all round: with its corners on the socket's, its upright edges would meet the edges of
      // the socket's chamfer just below the top, which Manifold leaves as two sheets touching, each such edge on four faces (#2145).
      const roundOf = ({ x, y, r: radius, grow }: NonNullable<GridfinityPuzzlePart["round"]>) => {
        const step = Math.PI / (2 * CORNER_STEPS);
        const inside = grow < 0;
        const r = (inside ? radius * Math.cos(step / 2) : radius) + grow;
        return Array.from({ length: 4 * CORNER_STEPS }, (_, k): [number, number] => [x + r * Math.cos((k + (inside ? 0.5 : 0)) * step), y + r * Math.sin((k + (inside ? 0.5 : 0)) * step)]);
      };
      const far = 1e3;
      const solid = (part: GridfinityPuzzlePart, from: number, to: number) => {
        let made = standing(part.outline, from, to);
        if (part.round) made = keep(made.subtract(standing(roundOf(part.round), from - 1, to + 1)));
        if (part.along) {
          const { axis, from: a, to: b } = part.along;
          made = keep(made.intersect(standing(axis === 0 ? [[a, -far], [b, -far], [b, far], [a, far]] : [[-far, a], [far, a], [far, b], [-far, b]], from - 1, to + 1)));
        }
        return made;
      };
      if (puzzle.fills.length > 0) plate = keep(Manifold.union([plate, ...puzzle.fills.map((part) => solid(part, 0, height))]));
      plate = keep(plate.subtract(keep(Manifold.union(puzzle.cuts.map((part) => solid(part, -SWALLOWTAIL_PAST, height + SWALLOWTAIL_PAST))))));
      plate = keep(Manifold.union([plate, ...puzzle.adds.map((part) => solid(part, 0, height))]));
      // As one mesh, so that the simplify below may take out the slivers where a part's outline nearly meets the plate's
      // (a tab's tip on the point between two sockets, its neck at the round): it keeps the edges between triangles from
      // different meshes, and the export's welding then puts four faces on them (#2145).
      plate = keep(plate.asOriginal());
    }
    const result = keep(plate.simplify(LABEL_SLIVER));
    return result.status() === "NoError" ? trianglesOfManifold(result) : plateTriangles;
  } catch {
    // The plate is drawn on its floor without its pockets rather than not at all.
    return plateTriangles;
  } finally {
    new Set(made).forEach((value) => freeManifold(value));
  }
}

/**
 * The bin's triangles with its label shelves and finger scoops. They need Manifold: until it has
 * loaded the bin is drawn without them and asks for it, and the viewport draws it again once it is
 * there (manifoldRevision in its cache key).
 */
function gridfinityDisplayTriangles(shape: GridfinityShapeFields, letters?: GridfinityLabelLetters) {
  if (!gridfinityHasPieces(shape)) return gridfinityTriangles(shape);
  const runtime = loadedManifoldRuntime();
  if (!runtime) {
    try {
      requestManifoldRuntime();
    } catch {
      // Where the kernel cannot be fetched (a unit test), the bin is drawn without Manifold pieces.
    }
    return gridfinityTriangles(shape);
  }
  return gridfinityLabelledTriangles(runtime, shape, letters);
}

/** A closed, watertight bin or baseplate from y = 0 up, centred on x and z, with the letters on its shelves (#1308). */
export function createGridfinityGeometry(shape: GridfinityShapeFields, letters?: GridfinityLabelLetters): THREE.BufferGeometry {
  const positions: number[] = [];
  // A plate with the GridFlock puzzle, or a bin or a tray with a wall label's wedge, is built round its body's middle and
  // set off in its box, which takes the tabs or the wedges in.
  const { offset } = gridfinityPlan(shape);
  gridfinityDisplayTriangles(shape, letters).forEach((triangle) => triangle.forEach(([x, y, z]) => positions.push(x + offset.x, y, z + offset.z)));
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
