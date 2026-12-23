import { MAGNET_POCKET_DEFAULTS, magnetPocketMeasures, MAX_MAGNET_POCKET_DIAMETER, MAX_MAGNET_POCKET_HEIGHT, MIN_MAGNET_POCKET_DIAMETER, MIN_MAGNET_POCKET_HEIGHT } from "@/lib/magnetPocket";
import { printerPlayStart } from "@/lib/printerPlay";

/*
 * Connectors for the Split tool (Discussion #832): a part too big for the printer is split with a plane, and its two
 * halves have nothing that lines them up again. As in the cut tools of the slicers, the split can give them round
 * connectors through the cut face:
 * - a lip: a ring round the bore of a hollow cut face - a tube, a flute, a hollow box - that stands on one half and goes
 *   into a recess in the other (Discussion #2181). It is made of the inner part of the wall, so the bore stays smooth;
 * - dowels: a hole in each half, and loose pins printed apart that go into both - or, for a plate too thin for a
 *   printed dowel, pieces of 1.75 mm filament as the pins (Discussion #1986), see `dowelFilament`;
 * - plugs: round pegs that stand on one half and go into holes in the other;
 * - a dovetail: a tongue that widens away from the cut face, standing on one half and running straight across it from
 *   edge to edge, and the groove it slides into in the other half (as OrcaSlicer's cut tool has it). The halves are
 *   pushed together sideways along it, and then hold without glue: they cannot pull apart across the cut.
 * - magnets: a round pocket for a magnet in each half, face to face across the cut, with a narrower well below it for
 *   the glue (an inverted top hat, as figure painters set magnets into the joints of a multi-part figure), so the halves
 *   hold together and still come apart (magnetPocket.ts).
 * - grip fins: two thin fins side by side that stand on one half and go into a slot in the other. They bend towards each
 *   other on the way in, and a small bump on each snaps into a dimple in the slot's wall, so the halves hold without glue
 *   and the fit does not hang on the printer's play (see "The grip fins" below).
 * None, the default, splits as the tool always did.
 *
 * What is worked out here is plain arithmetic, the same on the page and in the worker: the settings and their limits,
 * the frame of the plane the section lies in, and where on the section the connectors go. The section itself, the
 * holes, the pegs and the pins are made with Manifold (manifoldSplit.ts).
 *
 * Where they go: each separate piece of the cut face - a split through the two legs of a stool has two - gets its own,
 * as many as its size suits or as asked. A connector needs a round patch of material about it, its diameter and a wall
 * (CONNECTOR_WALL) from every edge of the piece, holes in it included, and two connectors do not share theirs; a piece
 * without room for one gets none. Within that, they are spread over the piece the way its area divides best into as
 * many equal shares: each stands in the middle of its share, pulled inside where the middle lies too close to an edge.
 * Everything is worked out on a fixed grid in a fixed order, so the same cut gives the same connectors every time.
 * The tongues of a dovetail are laid out across the piece instead, see placeDovetailsOnPiece.
 */

export type SplitConnectorKind = "none" | "dowels" | "plugs" | "lip" | "dovetail" | "teeth" | "magnets" | "snaps";

export const SPLIT_CONNECTOR_KINDS: readonly SplitConnectorKind[] = ["none", "dowels", "plugs", "lip", "dovetail", "teeth", "magnets", "snaps"];

/** Shape of interlocking teeth along the cut seam (Discussion #2800): sawtooth triangles or square finger joints. */
export type SplitTeethShape = "triangle" | "square";

/**
 * `count` connectors on each piece of the cut face (0: as many as its size suits), `diameter` of the pin or peg, each
 * hole `depth` deep into its half, and `clearance` per side between a pin or peg and its hole, in mm. A dovetail's
 * tongues take `count` and `clearance` as well, and their own measures: `dovetailWidth` where the tongue leaves the cut
 * face, `dovetailDepth` how far it stands out of it into the other half, both in mm, `dovetailAngle` how far each flank
 * leans out from square to the face, and `dovetailTurn` how far the tongues are turned from the cut face's long way,
 * both in degrees; with `dovetailAutoTurn` the face chooses their way instead (placeSplitDovetails). `dovetailChamfers`
 * chamfers the tongue's ends and the groove's mouth so they find each other; without it they meet square and the joint
 * ends flush, as a dovetail in wood or one cut on a CNC router or plasma cutter would (Discussion #2258). `dovetailStop`
 * closes one end of the tongues: the groove stops that far, in mm, short of the face's edge, so the joint cannot be seen
 * from that side (a stopped dovetail, Discussion #2695); 0 leaves both ends open. `dovetailStopEnd` says which end
 * (closeSplitTongues). `dowelBase` stands the loose dowels on a breakaway base (breakawayBase.ts), for a printer whose bed
 * moves. `dowelFilament` takes pieces of 1.75 mm filament as the dowels instead (Discussion #1986): the holes are made
 * for filament whatever `diameter` says, they keep less material round them so that a 3 mm plate has room for one, and
 * nothing is printed beside the halves. Magnets take `count`, `clearance` (round the magnet, per side) and their own size: `magnetDiameter` and
 * `magnetHeight` in mm, and `magnetWell` for the glue well below each pocket. A lip takes `depth`, how far its recess
 * goes into its half, `clearance`, and `lipWidth`, how thick the ring is, in mm (0: half of the thinnest wall).
 * `spots` are places set by hand (Discussion #2695), world points on or near the plane: a piece of the cut face with a
 * spot on it gets its dowels, plugs, magnets or dovetail tongues there instead of spread by `count` (placeConnectorsAtSpots,
 * placeSplitDovetails); a piece without one keeps them spread. A lip has none. Grip fins take `count`, `clearance`,
 * `spots` and their own measures (snapFinMeasures): `snapDepth` how far the fins stand out of the cut face,
 * `snapThickness` how thick each fin is, and `snapHold` how far each bump catches behind the slot's wall, all in mm.
 */
/** Which end of a dovetail's tongues is closed: the one towards the plus or the minus side of the world axis they run most along. */
export type DovetailStopEnd = "plus" | "minus";

export type SplitConnectorOptions = {
  kind: SplitConnectorKind;
  count: number;
  diameter: number;
  depth: number;
  clearance: number;
  dovetailWidth: number;
  dovetailDepth: number;
  dovetailAngle: number;
  dovetailTurn: number;
  dovetailAutoTurn: boolean;
  dovetailChamfers: boolean;
  dovetailStop: number;
  dovetailStopEnd: DovetailStopEnd;
  dowelBase: boolean;
  dowelFilament: boolean;
  magnetDiameter: number;
  magnetHeight: number;
  magnetWell: boolean;
  lipWidth: number;
  teethShape: SplitTeethShape;
  teethDepth: number;
  teethTurn: number;
  /** Straight, toothless stretch at each end of the tooth row in mm; 0 = automatic (Discussion #2800). */
  teethEdge: number;
  snapDepth: number;
  snapThickness: number;
  snapHold: number;
  spots: Vec3[];
};

export const SPLIT_CONNECTOR_DEFAULTS: SplitConnectorOptions = {
  kind: "none",
  count: 0,
  diameter: 5,
  depth: 6,
  clearance: 0.2,
  dovetailWidth: 6,
  dovetailDepth: 4,
  dovetailAngle: 15,
  dovetailTurn: 0,
  dovetailAutoTurn: true,
  dovetailChamfers: true,
  dovetailStop: 0,
  dovetailStopEnd: "plus",
  dowelBase: false,
  dowelFilament: false,
  magnetDiameter: MAGNET_POCKET_DEFAULTS.diameter,
  magnetHeight: MAGNET_POCKET_DEFAULTS.height,
  magnetWell: MAGNET_POCKET_DEFAULTS.well,
  lipWidth: 0,
  teethShape: "triangle",
  teethDepth: 4,
  teethTurn: 0,
  teethEdge: 0,
  snapDepth: 8,
  snapThickness: 1.2,
  snapHold: 0.3,
  spots: [],
};
/** How far grip fins stand out of the cut face, in mm: shorter ones are too stiff to bend, longer ones too limp to hold. */
export const MIN_SNAP_DEPTH = 7;
export const MAX_SNAP_DEPTH = 14;
/** A fin's thickness, in mm: from two lines of a 0.4 mm nozzle. */
export const MIN_SNAP_THICKNESS = 0.8;
export const MAX_SNAP_THICKNESS = 1.6;
/** How far a fin's bump catches behind the slot's wall, in mm. */
export const MIN_SNAP_HOLD = 0.2;
export const MAX_SNAP_HOLD = 0.5;
/** A lip thinner than this snaps off, and a wall left thinner than this beside its recess splits, in mm: two lines of a 0.4 mm nozzle. */
export const MIN_LIP_WIDTH = 0.8;
export const MAX_LIP_WIDTH = 10;
/** The widest a lip gets when its width is left to the wall, in mm: a thick wall needs no thicker one. */
export const MAX_AUTO_LIP_WIDTH = 3;
/** Peak-to-valley tooth height for interlocking teeth, in mm (Discussion #2800). */
export const MIN_TEETH_DEPTH = 1.5;
export const MAX_TEETH_DEPTH = 20;
/** The longest straight stretch left at each end of a tooth row, in mm (Discussion #2800). */
export const MAX_TEETH_EDGE = 30;
/** Minimum printable width of a single tooth/finger after clearance, in mm (about three lines of a 0.4 mm nozzle). */
export const MIN_TOOTH_WIDTH = 1.2;
/** Minimum thickness across the cut face for interlocking teeth to be placed on a piece, in mm. */
export const MIN_TEETH_THICKNESS = 1.2;
/** Maximum tooth cycles chosen automatically when count is 0. */
const MAX_AUTO_TEETH = 16;

/**
 * How wide the lip of a cut face gets whose thinnest wall round the bore is `wall` mm, or null where none fits. Left to
 * the wall (`lipWidth` 0) it takes half of what the clearance leaves, so lip and outer wall are as thick as each other,
 * at most MAX_AUTO_LIP_WIDTH; a width asked for must leave an outer wall of MIN_LIP_WIDTH.
 */
export function lipWidthFor(wall: number, options: Pick<SplitConnectorOptions, "lipWidth" | "clearance">): number | null {
  const room = wall - options.clearance;
  const width = options.lipWidth > 0 ? options.lipWidth : Math.min(MAX_AUTO_LIP_WIDTH, room / 2);
  return width >= MIN_LIP_WIDTH - 1e-6 && room - width >= MIN_LIP_WIDTH - 1e-6 ? width : null;
}
export const MIN_CONNECTOR_DIAMETER = 2;
export const MAX_CONNECTOR_DIAMETER = 20;
export const MIN_CONNECTOR_DEPTH = 2;
export const MAX_CONNECTOR_DEPTH = 30;
/** On each piece of the cut face; 0 leaves it to the piece's size. */
export const MAX_CONNECTOR_COUNT = 16;
/** At most this many connector spots set by hand, all cuts together (Discussion #2695). */
export const MAX_CONNECTOR_SPOTS = 32;
export const MAX_CONNECTOR_CLEARANCE = 0.5;
/**
 * How much material a connector keeps round it beyond its own diameter, in mm: about three lines of a 0.4 mm nozzle, as
 * round a magnet's pocket in a lid. So a connector's middle stays a diameter and this far from every edge of the cut face.
 */
export const CONNECTOR_WALL = 1.2;
/** The filament a dowel is cut from with `dowelFilament`, in mm. */
export const DOWEL_FILAMENT_DIAMETER = 1.75;
/**
 * How much material a filament dowel keeps round it, from the filament itself to every edge of the cut face, in mm. A
 * piece of filament is exact and does not split a thin wall as a printed dowel pressed in can, so one good line beside
 * its hole is enough - and a 3 mm plate, the thinnest that is commonly split, has room for it (Discussion #1986).
 */
export const DOWEL_FILAMENT_WALL = 0.6;
/** The pieces of filament are cut to lengths in steps of this, in mm, as the pins of a split screw are (boltSplit.ts). */
const DOWEL_FILAMENT_STEP = 0.5;
/**
 * How much shorter a pin or a peg is than its holes at each end, in mm, so it never stands on a hole's floor and the
 * halves close fully even where a printed end came out a little long.
 */
export const CONNECTOR_END_PLAY = 0.3;
/**
 * The end play of a connector with the given clearance per side: the set end play at the usual clearance (0.2 mm, so
 * 1.5 times it) and less where the clearance is set smaller, none at 0 (Discussion #2387: "Clearance 0" left a 0.3 mm gap
 * at the end of a dovetail). A filament dowel keeps the full end play; its length is cut to steps of half a millimetre.
 */
export function connectorEndPlay(clearance: number) {
  return clearance > 0 ? Math.min(CONNECTOR_END_PLAY, clearance * 1.5) : 0;
}
/** How much skin a hole keeps below its floor in the half, at least, in mm; a half thinner than that there gets no connector. */
export const CONNECTOR_FLOOR_SKIN = 0.6;
/** Area of the cut face per connector, in diameters squared, when the number is left to its size: 2500 mm² for 5 mm. */
const AREA_PER_CONNECTOR = 100;
/** Without a number given, a piece gets at least two, so a half cannot turn about one, and at most this many. */
const MAX_AUTO_COUNT = 8;
/** About this many grid points cover a piece of the cut face, whatever its size. */
const GRID_POINTS = 6000;
/** How often the shares are worked out again before the connectors stand still. */
const SHARE_ROUNDS = 60;
export const MIN_DOVETAIL_WIDTH = 3;
export const MAX_DOVETAIL_WIDTH = 30;
export const MIN_DOVETAIL_DEPTH = 1.5;
export const MAX_DOVETAIL_DEPTH = 15;
/**
 * Each flank's lean from square to the cut face, in degrees. At 0 the tongue is square, a tongue and groove that goes
 * together straight across the cut (Discussion #2823) but does not lock; at 30 - the flaps angle
 * OrcaSlicer and PrusaSlicer start their dovetail cut with - its top is already well over half as wide again, and a
 * tongue printed upright leans out no further than a print manages without supports.
 */
export const MIN_DOVETAIL_ANGLE = 0;
export const MAX_DOVETAIL_ANGLE = 30;
/** The tongues' turn from the cut face's long way, either way, in degrees: 90 lies across it. */
export const MAX_DOVETAIL_TURN = 90;
/**
 * The least and most a closed dovetail end stops short of the face's edge, in mm (Discussion #2695). Less than the
 * least leaves too thin a wall over the groove's end to print or to hide it; 0 means open.
 */
export const MIN_DOVETAIL_STOP = 1.5;
export const MAX_DOVETAIL_STOP = 50;
/** The tongue's ends are chamfered so they find the groove, at most this much, in mm. */
const MAX_DOVETAIL_CHAMFER = 0.8;
/** Without a number given, a piece gets one tongue for every this many tongue widths across it, at least one and at most MAX_AUTO_DOVETAILS. */
const DOVETAIL_SHARE = 6;
const MAX_AUTO_DOVETAILS = 4;
/** How many lines across a piece of the cut face are tried for a tongue, whatever its size. */
const DOVETAIL_LINES = 400;
/**
 * How long a stretch of the cut face a tongue needs at least, in mm, where it is shorter than its own width: a tongue
 * run across a thin plate goes through it from face to face, as a puzzle piece's does, and holds there as well as on a
 * longer stretch - the groove grips its flanks, not its ends. 2 mm leaves a 3 mm plate, the thinnest commonly split, room
 * for a tongue of the size set, with something to spare where its edges are rounded (Discussion #1986).
 */
const MIN_DOVETAIL_HOLD = 2;
/** Pieces that spread less than this much more one way than the other have no long way; their tongues run along the frame's u. */
const LONG_WAY_SPREAD = 0.02;

type Vec2 = [number, number];
type Vec3 = [number, number, number];

/** A closed outline in the plane's frame, the outside of a piece or a hole in it; the last corner joins the first. */
export type SectionRing = ReadonlyArray<readonly [number, number]>;

function finiteNumber(value: unknown) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const raw = typeof value === "string" ? value.trim().replace(",", ".") : value;
  if (raw === "") return null;
  const number = Number(raw);
  return Number.isFinite(number) ? number : null;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * The options with a mistyped or out-of-range value replaced by the nearest allowed one, and a missing one by that of
 * `defaults` (the built-in ones, or `splitConnectorDefaults` with the printer's play).
 */
export function normalizeSplitConnectorOptions(value?: Partial<Record<keyof SplitConnectorOptions, unknown>> | null, defaults: SplitConnectorOptions = SPLIT_CONNECTOR_DEFAULTS): SplitConnectorOptions {
  const result: SplitConnectorOptions = { ...defaults };
  const kind = typeof value?.kind === "string" ? value.kind.trim().toLowerCase() : "";
  if ((SPLIT_CONNECTOR_KINDS as readonly string[]).includes(kind)) result.kind = kind as SplitConnectorKind;
  const count = finiteNumber(value?.count);
  if (count !== null) result.count = Math.round(clamp(count, 0, MAX_CONNECTOR_COUNT));
  const diameter = finiteNumber(value?.diameter);
  if (diameter !== null) result.diameter = clamp(diameter, MIN_CONNECTOR_DIAMETER, MAX_CONNECTOR_DIAMETER);
  const depth = finiteNumber(value?.depth);
  if (depth !== null) result.depth = clamp(depth, MIN_CONNECTOR_DEPTH, MAX_CONNECTOR_DEPTH);
  const clearance = finiteNumber(value?.clearance);
  if (clearance !== null) result.clearance = clamp(clearance, 0, MAX_CONNECTOR_CLEARANCE);
  const width = finiteNumber(value?.dovetailWidth);
  if (width !== null) result.dovetailWidth = clamp(width, MIN_DOVETAIL_WIDTH, MAX_DOVETAIL_WIDTH);
  const tongueDepth = finiteNumber(value?.dovetailDepth);
  if (tongueDepth !== null) result.dovetailDepth = clamp(tongueDepth, MIN_DOVETAIL_DEPTH, MAX_DOVETAIL_DEPTH);
  const angle = finiteNumber(value?.dovetailAngle);
  if (angle !== null) result.dovetailAngle = clamp(angle, MIN_DOVETAIL_ANGLE, MAX_DOVETAIL_ANGLE);
  const turn = finiteNumber(value?.dovetailTurn);
  if (turn !== null) result.dovetailTurn = clamp(turn, -MAX_DOVETAIL_TURN, MAX_DOVETAIL_TURN);
  if (typeof value?.dovetailAutoTurn === "boolean") result.dovetailAutoTurn = value.dovetailAutoTurn;
  if (typeof value?.dovetailChamfers === "boolean") result.dovetailChamfers = value.dovetailChamfers;
  const stop = finiteNumber(value?.dovetailStop);
  if (stop !== null) result.dovetailStop = stop > 0 ? clamp(stop, MIN_DOVETAIL_STOP, MAX_DOVETAIL_STOP) : 0;
  if (value?.dovetailStopEnd === "plus" || value?.dovetailStopEnd === "minus") result.dovetailStopEnd = value.dovetailStopEnd;
  if (typeof value?.dowelBase === "boolean") result.dowelBase = value.dowelBase;
  if (typeof value?.dowelFilament === "boolean") result.dowelFilament = value.dowelFilament;
  const magnetDiameter = finiteNumber(value?.magnetDiameter);
  if (magnetDiameter !== null) result.magnetDiameter = clamp(magnetDiameter, MIN_MAGNET_POCKET_DIAMETER, MAX_MAGNET_POCKET_DIAMETER);
  const magnetHeight = finiteNumber(value?.magnetHeight);
  if (magnetHeight !== null) result.magnetHeight = clamp(magnetHeight, MIN_MAGNET_POCKET_HEIGHT, MAX_MAGNET_POCKET_HEIGHT);
  if (typeof value?.magnetWell === "boolean") result.magnetWell = value.magnetWell;
  const lipWidth = finiteNumber(value?.lipWidth);
  if (lipWidth !== null) result.lipWidth = lipWidth <= 0 ? 0 : clamp(lipWidth, MIN_LIP_WIDTH, MAX_LIP_WIDTH);
  const teethShape = typeof value?.teethShape === "string" ? value.teethShape.trim().toLowerCase() : "";
  if (teethShape === "triangle" || teethShape === "square") result.teethShape = teethShape;
  const teethDepth = finiteNumber(value?.teethDepth);
  if (teethDepth !== null) result.teethDepth = clamp(teethDepth, MIN_TEETH_DEPTH, MAX_TEETH_DEPTH);
  const teethTurn = finiteNumber(value?.teethTurn);
  if (teethTurn !== null) result.teethTurn = clamp(teethTurn, -MAX_DOVETAIL_TURN, MAX_DOVETAIL_TURN);
  const teethEdge = finiteNumber(value?.teethEdge);
  if (teethEdge !== null) result.teethEdge = teethEdge <= 0 ? 0 : clamp(teethEdge, 0.5, MAX_TEETH_EDGE);
  const snapDepth = finiteNumber(value?.snapDepth);
  if (snapDepth !== null) result.snapDepth = clamp(snapDepth, MIN_SNAP_DEPTH, MAX_SNAP_DEPTH);
  const snapThickness = finiteNumber(value?.snapThickness);
  if (snapThickness !== null) result.snapThickness = clamp(snapThickness, MIN_SNAP_THICKNESS, MAX_SNAP_THICKNESS);
  const snapHold = finiteNumber(value?.snapHold);
  if (snapHold !== null) result.snapHold = clamp(snapHold, MIN_SNAP_HOLD, MAX_SNAP_HOLD);
  if (Array.isArray(value?.spots)) result.spots = normalizeConnectorSpots(value.spots);
  return result;
}

/** The connectors that can be set by hand (Discussion #2695): a lip and interlocking teeth run along the whole cut. */
export function connectorKindTakesSpots(kind: SplitConnectorKind) {
  return kind === "dowels" || kind === "plugs" || kind === "dovetail" || kind === "magnets" || kind === "snaps";
}

/**
 * Connector spots set by hand (Discussion #2695): each a point of three finite numbers, given as [x, y, z] or as
 * { x, y, z }, rounded to a thousandth of a millimetre; anything else is dropped, and only the first MAX_CONNECTOR_SPOTS
 * are kept.
 */
export function normalizeConnectorSpots(value: readonly unknown[]): Vec3[] {
  const spots: Vec3[] = [];
  for (const entry of value) {
    if (spots.length >= MAX_CONNECTOR_SPOTS) break;
    const raw = Array.isArray(entry) ? entry : entry && typeof entry === "object" ? [(entry as Record<string, unknown>).x, (entry as Record<string, unknown>).y, (entry as Record<string, unknown>).z] : null;
    if (!raw || raw.length !== 3) continue;
    const point = raw.map((part) => (typeof part === "number" && Number.isFinite(part) ? round3(part) : null));
    if (point.every((part): part is number => part !== null)) spots.push(point as Vec3);
  }
  return spots;
}

/**
 * What the connectors start from each time the Split tool opens: none, and a clearance per side that takes the printer's
 * play (printerPlay.ts) when it is measured, held within its field; without a play, the built-in 0.2.
 */
export function splitConnectorDefaults(play: number | null): SplitConnectorOptions {
  const clearance = printerPlayStart("split.connectorClearance", play);
  return normalizeSplitConnectorOptions(clearance === null ? {} : { clearance });
}

/** How far a connector's middle stays from every edge of the cut face, in mm: its diameter and a wall. */
export function connectorEdgeMargin(diameter: number) {
  return diameter + CONNECTOR_WALL;
}

/** Whether the dowels are pieces of filament: the switch counts with dowels only. */
export function filamentDowels(options: Partial<Pick<SplitConnectorOptions, "kind" | "dowelFilament">>) {
  return options.kind === "dowels" && options.dowelFilament === true;
}

/** How far a filament dowel's middle stays from every edge of the cut face, in mm: half the filament and its thin wall. */
export function filamentDowelEdgeMargin() {
  return DOWEL_FILAMENT_DIAMETER / 2 + DOWEL_FILAMENT_WALL;
}

/**
 * How much larger than the filament its hole is, per side, in mm: half the clearance of a printed dowel, at least 0.05,
 * the rule of the split screw's holes for filament (boltSplit.ts boltFilamentPlay). Filament is exact, a printed pin is not.
 */
export function filamentDowelPlay(clearance: number) {
  return Math.max(0.05, clearance / 2);
}

/** A hole's radius: the pin's or peg's with the clearance on each side, or the filament's with its smaller play. */
export function connectorHoleRadius(options: Pick<SplitConnectorOptions, "diameter" | "clearance"> & Partial<Pick<SplitConnectorOptions, "kind" | "dowelFilament">>) {
  if (filamentDowels(options)) return DOWEL_FILAMENT_DIAMETER / 2 + filamentDowelPlay(options.clearance);
  return options.diameter / 2 + options.clearance;
}

/** The magnets' pocket as magnetPocket.ts makes it, from the split's settings. */
export function splitMagnetPocket(options: Pick<SplitConnectorOptions, "magnetDiameter" | "magnetHeight" | "magnetWell" | "clearance">) {
  return magnetPocketMeasures({ shape: "round", diameter: options.magnetDiameter, height: options.magnetHeight, gap: options.clearance, well: options.magnetWell });
}

/**
 * The diameter connectors are spread by on the cut face: a pin's or peg's, or - magnets - the pocket's, so each pocket
 * keeps its wall to the edges and to the next one.
 */
export function connectorFootprint(options: Pick<SplitConnectorOptions, "kind" | "diameter" | "magnetDiameter" | "magnetHeight" | "magnetWell" | "clearance"> & Partial<Pick<SplitConnectorOptions, "dowelFilament" | "snapDepth" | "snapThickness" | "snapHold">>) {
  if (filamentDowels(options)) return DOWEL_FILAMENT_DIAMETER;
  // Grip fins: the slot's width across the fins, what a click on a spot's cross is measured by.
  if (options.kind === "snaps") return snapFinMeasures({
    snapDepth: options.snapDepth ?? SPLIT_CONNECTOR_DEFAULTS.snapDepth,
    snapThickness: options.snapThickness ?? SPLIT_CONNECTOR_DEFAULTS.snapThickness,
    snapHold: options.snapHold ?? SPLIT_CONNECTOR_DEFAULTS.snapHold,
    clearance: options.clearance,
  }).mouthWidth;
  return options.kind === "magnets" ? splitMagnetPocket(options).pocketDiameter : options.diameter;
}

/**
 * What the connectors are spread by on the cut face (placeSplitConnectors): their footprint and number, and for filament
 * dowels the smaller distance they keep from the edges.
 */
export function connectorPlacement(options: SplitConnectorOptions): ConnectorPlacement {
  return { diameter: connectorFootprint(options), count: options.count, ...(filamentDowels(options) ? { edgeMargin: filamentDowelEdgeMargin() } : {}) };
}

/** A loose dowel's length: both holes' depths, less the end play at each end, so each hole is deeper than half the pin. */
export function dowelLength(options: Pick<SplitConnectorOptions, "depth" | "clearance">, endPlay = connectorEndPlay(options.clearance)) {
  return 2 * (options.depth - endPlay);
}

/**
 * The piece of filament to cut for each pair of holes, in mm: a loose dowel's length, down to the next half millimetre,
 * so it is easy to measure and never longer than its holes.
 */
export function filamentDowelLength(options: Pick<SplitConnectorOptions, "depth">) {
  return Math.floor(dowelLength({ depth: options.depth, clearance: 0 }, CONNECTOR_END_PLAY) / DOWEL_FILAMENT_STEP + 1e-6) * DOWEL_FILAMENT_STEP;
}

/** How far a plug's peg stands out of the cut face: its hole's depth, less the end play. */
export function plugHeight(options: Pick<SplitConnectorOptions, "depth" | "clearance">) {
  return options.depth - connectorEndPlay(options.clearance);
}

/**
 * A connector's pin as the split's preview shows it, a see-through body standing through the cut face (Discussion #2251):
 * its radius, and how far it reaches from the plane into the half the plane's normal points to (`above`) and into the
 * other (`below`), in mm. A loose dowel and a piece of filament lie half in each half; a plug's peg stands on the half
 * named with a minus and reaches into the other. Magnets, a lip and a dovetail have no pin. A ring on the cut face is
 * hard to find where the face is seen from its edge, as a thin plate's is from above, and the ring of a hole for
 * filament is under 2 mm wide; the pin shows from every side where the dowels go and how deep.
 */
export function connectorPinGhost(options: Pick<SplitConnectorOptions, "kind" | "diameter" | "depth" | "clearance"> & Partial<Pick<SplitConnectorOptions, "dowelFilament">>): { radius: number; above: number; below: number } | null {
  if (options.kind === "plugs") return { radius: options.diameter / 2, above: plugHeight(options), below: 0 };
  if (options.kind !== "dowels") return null;
  const filament = filamentDowels(options);
  const half = (filament ? filamentDowelLength(options) : dowelLength(options)) / 2;
  return { radius: (filament ? DOWEL_FILAMENT_DIAMETER : options.diameter) / 2, above: half, below: half };
}

/** The chamfer on the ends of a pin or a peg, in mm: a tenth of its diameter, at most half a millimetre. */
export function connectorChamfer(diameter: number) {
  return Math.min(0.5, diameter / 10);
}

/**
 * How many connectors a piece of the cut face of this area (mm²) gets when the number is left to its size: one for every
 * AREA_PER_CONNECTOR diameters squared, at least two and at most MAX_AUTO_COUNT. A piece with room for fewer gets fewer.
 */
export function autoConnectorCount(area: number, diameter: number) {
  if (!(area > 0) || !(diameter > 0)) return 0;
  return Math.round(clamp(area / (AREA_PER_CONNECTOR * diameter * diameter), 2, MAX_AUTO_COUNT));
}

/**
 * The plane's own frame: `u` and `v` across it, `n` its normal, right-handed (u × v = n). `u` starts from the world axis
 * the normal leans on least, so a plane square to the axes gets a frame of whole axes and nothing is turned by a hair.
 */
export type SplitPlaneFrame = { u: Vec3; v: Vec3; n: Vec3 };

export function splitPlaneFrame(normal: readonly [number, number, number]): SplitPlaneFrame {
  const length = Math.hypot(normal[0], normal[1], normal[2]);
  const n: Vec3 = length > 0 ? [normal[0] / length, normal[1] / length, normal[2] / length] : [0, 1, 0];
  const lean = n.map(Math.abs);
  const axis = lean[0] <= lean[1] && lean[0] <= lean[2] ? 0 : lean[1] <= lean[2] ? 1 : 2;
  const helper: Vec3 = [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0];
  const along = helper[0] * n[0] + helper[1] * n[1] + helper[2] * n[2];
  const raw: Vec3 = [helper[0] - along * n[0], helper[1] - along * n[1], helper[2] - along * n[2]];
  const rawLength = Math.hypot(...raw);
  const clean = (value: number) => (Math.abs(value) < 1e-12 ? 0 : value);
  const u = raw.map((value) => clean(value / rawLength)) as Vec3;
  const v: Vec3 = [
    clean(n[1] * u[2] - n[2] * u[1]),
    clean(n[2] * u[0] - n[0] * u[2]),
    clean(n[0] * u[1] - n[1] * u[0]),
  ];
  return { u, v, n: n.map(clean) as Vec3 };
}

/** World to frame, for Manifold's `transform` (column-major): the frame's axes as rows. */
export function toSplitFrame({ u, v, n }: SplitPlaneFrame): [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number] {
  return [u[0], v[0], n[0], 0, u[1], v[1], n[1], 0, u[2], v[2], n[2], 0, 0, 0, 0, 1];
}

/** Frame to world: the frame's axes as columns. */
export function fromSplitFrame({ u, v, n }: SplitPlaneFrame): [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number] {
  return [u[0], u[1], u[2], 0, v[0], v[1], v[2], 0, n[0], n[1], n[2], 0, 0, 0, 0, 1];
}

/** The world point at (a, b) in the plane `position` along the normal. */
export function splitFramePoint({ u, v, n }: SplitPlaneFrame, point: readonly [number, number], position: number): Vec3 {
  const [a, b] = point;
  return [
    a * u[0] + b * v[0] + position * n[0],
    a * u[1] + b * v[1] + position * n[1],
    a * u[2] + b * v[2] + position * n[2],
  ];
}

/** The rings' area, holes taken off: the outside and its holes run opposite ways, so their signed areas add up to it. */
export function sectionArea(rings: readonly SectionRing[]) {
  let sum = 0;
  for (const ring of rings) {
    for (let index = 0; index < ring.length; index += 1) {
      const [x0, y0] = ring[index];
      const [x1, y1] = ring[(index + 1) % ring.length];
      sum += x0 * y1 - x1 * y0;
    }
  }
  return Math.abs(sum) / 2;
}

/** Whether the point lies in the material: inside an odd number of the rings, the outside and not one of its holes. */
function insideRings(rings: readonly SectionRing[], x: number, y: number) {
  let inside = false;
  for (const ring of rings) {
    for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index, index += 1) {
      const [xi, yi] = ring[index];
      const [xj, yj] = ring[previous];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** How far the point lies from the nearest edge of the rings. */
function edgeDistance(edges: Float64Array, x: number, y: number) {
  let nearest = Number.POSITIVE_INFINITY;
  for (let index = 0; index < edges.length; index += 4) {
    const ax = edges[index];
    const ay = edges[index + 1];
    const dx = edges[index + 2] - ax;
    const dy = edges[index + 3] - ay;
    const lengthSquared = dx * dx + dy * dy;
    const along = lengthSquared > 0 ? clamp(((x - ax) * dx + (y - ay) * dy) / lengthSquared, 0, 1) : 0;
    const ex = ax + along * dx - x;
    const ey = ay + along * dy - y;
    const distance = ex * ex + ey * ey;
    if (distance < nearest) nearest = distance;
  }
  return Math.sqrt(nearest);
}

/** From this many edges on, the nearest edge is looked up in a grid of cells; below it, going through them all is as quick. */
const EDGE_CELLS_FROM = 32;
/** About this many edges to a cell, and at most this many cells each way. */
const EDGES_PER_CELL = 8;
const MAX_EDGE_CELLS = 32;
/** A grid whose edges lie in more cells than this, all told, is not worth its memory: long edges all across the piece. */
const MAX_EDGE_CELL_ENTRIES = 2_000_000;

/**
 * edgeDistance for many points of one outline, with the same answers to the last bit: the edges are sorted into a grid
 * of cells over the outline's box, and a point asks the cells round its own, ring by ring, until no edge further out can
 * be nearer than the nearest found. The distance to each edge is worked out as edgeDistance does, and the smallest of
 * the same numbers is the same number whatever order they come in; a ring is only left out when it is further away than
 * the nearest by more than rounding could make up for.
 */
function edgeDistanceFinder(edges: Float64Array, minX: number, minY: number, width: number, height: number): (x: number, y: number) => number {
  const plain = (x: number, y: number) => edgeDistance(edges, x, y);
  const edgeCount = edges.length / 4;
  if (edgeCount < EDGE_CELLS_FROM || !(width > 0) || !(height > 0) || !Number.isFinite(minX + minY + width + height)) return plain;
  const cell = Math.sqrt((width * height * EDGES_PER_CELL) / edgeCount);
  const columns = clamp(Math.ceil(width / cell), 1, MAX_EDGE_CELLS);
  const rows = clamp(Math.ceil(height / cell), 1, MAX_EDGE_CELLS);
  const cellWidth = width / columns;
  const cellHeight = height / rows;
  const columnOf = (x: number) => clamp(Math.floor((x - minX) / cellWidth), 0, columns - 1);
  const rowOf = (y: number) => clamp(Math.floor((y - minY) / cellHeight), 0, rows - 1);
  // Each edge goes into every cell its own box reaches; first counted, then filed, a cell's edges side by side.
  const reach = new Int32Array(edgeCount * 4);
  const starts = new Int32Array(columns * rows + 1);
  let entries = 0;
  for (let edge = 0; edge < edgeCount; edge += 1) {
    const ax = edges[edge * 4];
    const ay = edges[edge * 4 + 1];
    const bx = edges[edge * 4 + 2];
    const by = edges[edge * 4 + 3];
    const column0 = columnOf(Math.min(ax, bx));
    const column1 = columnOf(Math.max(ax, bx));
    const row0 = rowOf(Math.min(ay, by));
    const row1 = rowOf(Math.max(ay, by));
    reach[edge * 4] = column0;
    reach[edge * 4 + 1] = column1;
    reach[edge * 4 + 2] = row0;
    reach[edge * 4 + 3] = row1;
    entries += (column1 - column0 + 1) * (row1 - row0 + 1);
    for (let row = row0; row <= row1; row += 1) {
      for (let column = column0; column <= column1; column += 1) starts[row * columns + column + 1] += 1;
    }
  }
  if (entries > MAX_EDGE_CELL_ENTRIES) return plain;
  for (let index = 0; index < columns * rows; index += 1) starts[index + 1] += starts[index];
  const filled = starts.slice(0, columns * rows);
  const filed = new Int32Array(entries);
  for (let edge = 0; edge < edgeCount; edge += 1) {
    for (let row = reach[edge * 4 + 2]; row <= reach[edge * 4 + 3]; row += 1) {
      for (let column = reach[edge * 4]; column <= reach[edge * 4 + 1]; column += 1) {
        filed[filled[row * columns + column]] = edge * 4;
        filled[row * columns + column] += 1;
      }
    }
  }
  // Far more than the rounding of the cells' borders and of a distance can come to, and far less than a cell.
  const slack = 1e-9 * (Math.abs(minX) + Math.abs(minY) + width + height);
  // An edge in several cells is worked out once for a point: `seen` holds the last point that asked for it.
  const seen = new Int32Array(edgeCount);
  let asked = 0;
  let x = 0;
  let y = 0;
  let nearest = Number.POSITIVE_INFINITY;
  const visit = (cellIndex: number) => {
    for (let entry = starts[cellIndex]; entry < starts[cellIndex + 1]; entry += 1) {
      const index = filed[entry];
      if (seen[index >> 2] === asked) continue;
      seen[index >> 2] = asked;
      const ax = edges[index];
      const ay = edges[index + 1];
      const dx = edges[index + 2] - ax;
      const dy = edges[index + 3] - ay;
      const lengthSquared = dx * dx + dy * dy;
      const along = lengthSquared > 0 ? clamp(((x - ax) * dx + (y - ay) * dy) / lengthSquared, 0, 1) : 0;
      const ex = ax + along * dx - x;
      const ey = ay + along * dy - y;
      const distance = ex * ex + ey * ey;
      if (distance < nearest) nearest = distance;
    }
  };
  return (pointX, pointY) => {
    if (!Number.isFinite(pointX) || !Number.isFinite(pointY)) return plain(pointX, pointY);
    asked += 1;
    x = pointX;
    y = pointY;
    nearest = Number.POSITIVE_INFINITY;
    const column = columnOf(x);
    const row = rowOf(y);
    for (let ring = 0; ; ring += 1) {
      const column0 = column - ring;
      const column1 = column + ring;
      const row0 = row - ring;
      const row1 = row + ring;
      for (let at = Math.max(row0, 0); at <= Math.min(row1, rows - 1); at += 1) {
        if (at === row0 || at === row1) {
          for (let across = Math.max(column0, 0); across <= Math.min(column1, columns - 1); across += 1) visit(at * columns + across);
        } else {
          if (column0 >= 0) visit(at * columns + column0);
          if (column1 <= columns - 1) visit(at * columns + column1);
        }
      }
      // Every edge not seen yet lies wholly beyond one side of the cells gone through: at least this far away.
      let beyond = Number.POSITIVE_INFINITY;
      if (column0 > 0) beyond = Math.min(beyond, x - (minX + column0 * cellWidth));
      if (column1 < columns - 1) beyond = Math.min(beyond, minX + (column1 + 1) * cellWidth - x);
      if (row0 > 0) beyond = Math.min(beyond, y - (minY + row0 * cellHeight));
      if (row1 < rows - 1) beyond = Math.min(beyond, minY + (row1 + 1) * cellHeight - y);
      if (beyond === Number.POSITIVE_INFINITY) break;
      const sure = beyond - slack;
      if (sure > 0 && sure * sure > nearest) break;
    }
    return Math.sqrt(nearest);
  };
}

type Candidate = { x: number; y: number; depth: number };

/**
 * What connectors are placed by: their `diameter` and `count` (0: as many as the piece's size suits), and `edgeMargin`
 * where they keep another distance from the edges than a printed connector's diameter and wall.
 */
export type ConnectorPlacement = Pick<SplitConnectorOptions, "diameter" | "count"> & {
  edgeMargin?: number;
  /** Spots where a connector was tried and did not fit its half (too thin there): none is put within `avoidRadius` of them (Discussion #2609). */
  avoid?: ReadonlyArray<Readonly<{ x: number; y: number }>>;
  avoidRadius?: number;
};

const squaredDistance = (a: { x: number; y: number }, b: { x: number; y: number }) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const round3 = (value: number) => {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? 0 : rounded;
};

/**
 * The shares: `count` middles that divide the points into as many groups of equal weight as well as they can, each the
 * middle of the points nearest it (Lloyd's rounds, begun from points as far from one another as the piece allows, the
 * deepest first). Ties go to the first, so the answer is always the same.
 *
 * State built once for one set of points so trying several counts (placeConnectorsOnPiece, placeSnapsOnPiece)
 * reuses the flat coordinate arrays and the prefix of farthest-point initial middles.
 */
function createShareMiddlesState(points: readonly Candidate[]) {
  const n = points.length;
  const px = new Float64Array(n);
  const py = new Float64Array(n);
  let deepestIndex = 0;
  let deepestDepth = n > 0 ? points[0].depth : 0;
  for (let i = 0; i < n; i += 1) {
    const point = points[i];
    px[i] = point.x;
    py[i] = point.y;
    if (point.depth > deepestDepth) {
      deepestDepth = point.depth;
      deepestIndex = i;
    }
  }
  const seedX: number[] = n > 0 ? [px[deepestIndex]] : [];
  const seedY: number[] = n > 0 ? [py[deepestIndex]] : [];
  let seedsExhausted = n === 0;
  const nearestMiddle = new Float64Array(n);
  if (n > 0) {
    const sx = seedX[0];
    const sy = seedY[0];
    for (let i = 0; i < n; i += 1) {
      const dx = px[i] - sx;
      const dy = py[i] - sy;
      nearestMiddle[i] = dx * dx + dy * dy;
    }
  }
  const owner = new Int32Array(n);

  return (count: number) => {
    if (!n) return [];
    while (!seedsExhausted && seedX.length < count) {
      let farthest = 0;
      let farthestDist = nearestMiddle[0];
      for (let i = 1; i < n; i += 1) {
        if (nearestMiddle[i] > farthestDist) {
          farthest = i;
          farthestDist = nearestMiddle[i];
        }
      }
      if (!(farthestDist > 0)) {
        seedsExhausted = true;
        break;
      }
      const nx = px[farthest];
      const ny = py[farthest];
      seedX.push(nx);
      seedY.push(ny);
      for (let i = 0; i < n; i += 1) {
        const dx = px[i] - nx;
        const dy = py[i] - ny;
        const d = dx * dx + dy * dy;
        if (d < nearestMiddle[i]) nearestMiddle[i] = d;
      }
    }
    const mCount = Math.min(count, seedX.length);
    const mx = new Float64Array(mCount);
    const my = new Float64Array(mCount);
    for (let m = 0; m < mCount; m += 1) {
      mx[m] = seedX[m];
      my[m] = seedY[m];
    }
    const sumX = new Float64Array(mCount);
    const sumY = new Float64Array(mCount);
    const sumW = new Int32Array(mCount);
    owner.fill(-1);
    for (let round = 0; round < SHARE_ROUNDS; round += 1) {
      let moved = false;
      sumX.fill(0);
      sumY.fill(0);
      sumW.fill(0);
      const m0x = mx[0];
      const m0y = my[0];
      for (let i = 0; i < n; i += 1) {
        const x = px[i];
        const y = py[i];
        let best = 0;
        let dx = x - m0x;
        let dy = y - m0y;
        let bestDistance = dx * dx + dy * dy;
        for (let m = 1; m < mCount; m += 1) {
          dx = x - mx[m];
          dy = y - my[m];
          const distance = dx * dx + dy * dy;
          if (distance < bestDistance) {
            best = m;
            bestDistance = distance;
          }
        }
        if (owner[i] !== best) {
          owner[i] = best;
          moved = true;
        }
        sumX[best] += x;
        sumY[best] += y;
        sumW[best] += 1;
      }
      if (!moved) break;
      for (let m = 0; m < mCount; m += 1) {
        const weight = sumW[m];
        if (weight > 0) {
          mx[m] = sumX[m] / weight;
          my[m] = sumY[m] / weight;
        }
      }
    }
    const middles: Array<{ x: number; y: number }> = new Array(mCount);
    for (let m = 0; m < mCount; m += 1) middles[m] = { x: mx[m], y: my[m] };
    return middles;
  };
}

/**
 * Prepares the grid, edge-distance finder, valid room points and memoized count tries for one piece so callers that
 * try several counts on the same piece (placeSnapsOnPiece) build the grid once and never recompute a count twice.
 */
function prepareConnectorPlacer(rings: readonly SectionRing[], options: ConnectorPlacement): ((wanted: number) => Vec2[]) | null {
  const usable = rings.filter((ring) => ring.length >= 3);
  if (!usable.length || !(options.diameter > 0)) return null;
  const margin = options.edgeMargin !== undefined && options.edgeMargin > 0 ? options.edgeMargin : connectorEdgeMargin(options.diameter);
  const edgeCount = usable.reduce((sum, ring) => sum + ring.length, 0);
  const edges = new Float64Array(edgeCount * 4);
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let offset = 0;
  for (const ring of usable) {
    for (let index = 0; index < ring.length; index += 1) {
      const [x, y] = ring[index];
      const [nextX, nextY] = ring[(index + 1) % ring.length];
      edges[offset] = x;
      edges[offset + 1] = y;
      edges[offset + 2] = nextX;
      edges[offset + 3] = nextY;
      offset += 4;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  const width = maxX - minX;
  const height = maxY - minY;
  // Too narrow for a connector across one way or the other: no grid is needed to see it.
  if (!(width > 2 * margin) || !(height > 2 * margin)) return null;
  const area = sectionArea(usable);

  // A grid of points over the piece, each in the middle of its cell, so a piece the same on both sides gets a grid that is too.
  const step = Math.sqrt((width * height) / GRID_POINTS);
  const columns = Math.max(1, Math.ceil(width / step));
  const rows = Math.max(1, Math.ceil(height / step));
  const depthAt = edgeDistanceFinder(edges, minX, minY, width, height);
  const inside: Candidate[] = [];
  // A row of the grid at a time: where the edges cross it is worked out once, as insideRings does for each point, and a
  // point lies inside when an odd number of the crossings lie beyond it - the same test, without asking every edge again.
  const crossings = new Float64Array(edgeCount);
  for (let row = 0; row < rows; row += 1) {
    const y = minY + ((row + 0.5) * height) / rows;
    let crossed = 0;
    for (let index = 0; index < edges.length; index += 4) {
      const xj = edges[index];
      const yj = edges[index + 1];
      const xi = edges[index + 2];
      const yi = edges[index + 3];
      if ((yi > y) !== (yj > y)) {
        const crossing = ((xj - xi) * (y - yi)) / (yj - yi) + xi;
        // No point lies before a crossing that is no number.
        if (!Number.isNaN(crossing)) {
          crossings[crossed] = crossing;
          crossed += 1;
        }
      }
    }
    if (!crossed) continue;
    crossings.subarray(0, crossed).sort();
    let passed = 0;
    for (let column = 0; column < columns; column += 1) {
      const x = minX + ((column + 0.5) * width) / columns;
      while (passed < crossed && !(x < crossings[passed])) passed += 1;
      if ((crossed - passed) % 2 === 1) inside.push({ x, y, depth: depthAt(x, y) });
    }
  }
  const blockedBy = options.avoid && options.avoid.length && options.avoidRadius && options.avoidRadius > 0 ? options.avoid : null;
  const blockedRadius2 = (options.avoidRadius ?? 0) ** 2;
  const blocked = (point: { x: number; y: number }) => !!blockedBy && blockedBy.some((spot) => squaredDistance(point, spot) < blockedRadius2);
  if (blockedBy) {
    const open = inside.filter((point) => !blocked(point));
    inside.length = 0;
    inside.push(...open);
    if (!inside.length) return null;
  }
  // The middle of the area as well: on a small round piece the only spot with room may fall between the grid's points.
  let centreX = 0;
  let centreY = 0;
  let signedArea = 0;
  for (const ring of usable) {
    for (let index = 0; index < ring.length; index += 1) {
      const [x0, y0] = ring[index];
      const [x1, y1] = ring[(index + 1) % ring.length];
      const cross = x0 * y1 - x1 * y0;
      signedArea += cross;
      centreX += (x0 + x1) * cross;
      centreY += (y0 + y1) * cross;
    }
  }
  const room = inside.filter((point) => point.depth >= margin);
  if (Math.abs(signedArea) > 1e-9) {
    const x = centreX / (3 * signedArea);
    const y = centreY / (3 * signedArea);
    const depth = insideRings(usable, x, y) ? depthAt(x, y) : -1;
    if (depth >= margin && !blocked({ x, y })) room.push({ x, y, depth });
  }
  if (!room.length) return null;

  const spacing = 2 * margin;
  const spacing2 = spacing * spacing - 1e-9;
  // Every chosen connector lies inside the piece at depth >= margin (hence within [minX+margin, maxX-margin] x
  // [minY+margin, maxY-margin]) and >= spacing from the others, so pairwise-disjoint disks of radius sqrt(spacing2)/2
  // around them lie wholly inside the bounding box. Counts above this (or above the 1D strip bound when narrow)
  // can never fit, regardless of ring count or winding.
  const diskArea = Math.PI * (Math.max(0, spacing2) / 4);
  let maxPossible = diskArea > 0 ? Math.floor((width * height) / diskArea + 1e-6) : Number.POSITIVE_INFINITY;
  const availW = width - 2 * margin;
  const availH = height - 2 * margin;
  if (availH * availH < spacing2) {
    const minDx = Math.sqrt(spacing2 - availH * availH);
    if (minDx > 0) maxPossible = Math.min(maxPossible, 1 + Math.floor(availW / minDx + 1e-6));
  }
  if (availW * availW < spacing2) {
    const minDy = Math.sqrt(spacing2 - availW * availW);
    if (minDy > 0) maxPossible = Math.min(maxPossible, 1 + Math.floor(availH / minDy + 1e-6));
  }
  const shareMiddles = createShareMiddlesState(inside.length ? inside : room);
  const tried = new Map<number, Vec2[] | null>();

  const tryExactCount = (count: number): Vec2[] | null => {
    if (count > maxPossible) return null;
    const cached = tried.get(count);
    if (cached !== undefined) return cached;
    const chosen: Candidate[] = [];
    const clear = (point: { x: number; y: number }) => {
      for (let i = 0; i < chosen.length; i += 1) {
        const dx = point.x - chosen[i].x;
        const dy = point.y - chosen[i].y;
        if (!(dx * dx + dy * dy >= spacing2)) return false;
      }
      return true;
    };
    for (const middle of shareMiddles(count)) {
      // The middle of its share where it has room, otherwise the nearest spot that has.
      const own = insideRings(usable, middle.x, middle.y) ? depthAt(middle.x, middle.y) : -1;
      if (own >= margin && clear(middle) && !blocked(middle)) {
        chosen.push({ ...middle, depth: own });
        continue;
      }
      let best: Candidate | null = null;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (let i = 0; i < room.length; i += 1) {
        const point = room[i];
        const dx = point.x - middle.x;
        const dy = point.y - middle.y;
        const distance = dx * dx + dy * dy;
        if (distance < bestDistance && clear(point)) {
          best = point;
          bestDistance = distance;
        }
      }
      if (best) chosen.push(best);
    }
    const result = chosen.length === count
      ? chosen
        .map((point): Vec2 => [round3(point.x), round3(point.y)])
        .sort((a, b) => a[1] - b[1] || a[0] - b[0])
      : null;
    tried.set(count, result);
    return result;
  };

  return (requestedCount: number): Vec2[] => {
    const wanted = requestedCount > 0 ? Math.round(requestedCount) : autoConnectorCount(area, options.diameter);
    for (let count = Math.max(1, wanted); count >= 1; count -= 1) {
      const hit = tryExactCount(count);
      if (hit) return hit;
    }
    return [];
  };
}

/**
 * Where the connectors go on one piece of the cut face, given by its outside and its holes in the plane's frame: up to
 * `count` points (0: as many as its size suits), each its diameter and a wall from every edge and twice that from the
 * others - or `edgeMargin` from every edge where one is given. An empty list when the piece has no room for one. When
 * fewer than asked fit, they are spread out for that many, not crowded into one end.
 */
export function placeConnectorsOnPiece(rings: readonly SectionRing[], options: ConnectorPlacement): Vec2[] {
  return prepareConnectorPlacer(rings, options)?.(options.count) ?? [];
}

/**
 * The spots set by hand (Discussion #2695) that belong to the cut at `position`, in the plane's frame: each world point
 * dropped square onto the plane. With `room` (a cut into several pieces, splitConnectorRoom) a spot belongs to the plane
 * nearest it: only those from `room.below` under the plane to `room.above` over it, so each spot is used by one cut.
 */
export function splitSpotsOnPlane(spots: readonly (readonly [number, number, number])[], frame: SplitPlaneFrame, position: number, room?: { above: number; below: number }): Vec2[] {
  const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return spots
    .filter((spot) => {
      if (!room) return true;
      const off = dot(spot, frame.n) - position;
      return off >= -room.below - 1e-9 && off < room.above - 1e-9;
    })
    .map((spot): Vec2 => [round3(dot(spot, frame.u)), round3(dot(spot, frame.v))]);
}

/**
 * The spots after a click at `point` on the plane (Discussion #2695): the spot the click lands on is taken away - within
 * the connector's radius and a millimetre, at least 2 mm - and otherwise a spot is set there. Null when nothing changes:
 * MAX_CONNECTOR_SPOTS are set already, or the point is no point. With `planes` the spots are measured where the view
 * draws them, each on the plane nearest it (connectorSpotsOnPlanes): a spot set before the plane was moved is still taken
 * away by a click on its cross (Antigravity round 1).
 */
export function toggleConnectorSpot(options: Pick<SplitConnectorOptions, "kind" | "spots" | "diameter" | "dovetailWidth" | "magnetDiameter" | "magnetHeight" | "magnetWell" | "clearance" | "dowelFilament"> & Partial<Pick<SplitConnectorOptions, "snapDepth" | "snapThickness" | "snapHold">>, point: readonly [number, number, number], planes: ReadonlyArray<{ normal: readonly [number, number, number]; position: number }> = []): Vec3[] | null {
  if (!point.every(Number.isFinite)) return null;
  const radius = options.kind === "dovetail" ? options.dovetailWidth / 2 : connectorFootprint(options) / 2;
  // A snap is long along its fins, and which way they run is not known here: a click within its tip's reach takes it away.
  const reach = Math.max(2, radius + 1, options.kind === "snaps" ? SNAP_TIP + 2 : 0);
  let nearest = -1;
  let nearestDistance = Number.POSITIVE_INFINITY;
  const shown = planes.length ? connectorSpotsOnPlanes(options.spots, planes) : options.spots;
  shown.forEach((spot, index) => {
    const distance = Math.hypot(spot[0] - point[0], spot[1] - point[1], spot[2] - point[2]);
    if (distance <= reach && distance < nearestDistance) {
      nearest = index;
      nearestDistance = distance;
    }
  });
  if (nearest >= 0) return options.spots.filter((_, index) => index !== nearest);
  if (options.spots.length >= MAX_CONNECTOR_SPOTS) return null;
  return [...options.spots, point.map(round3) as Vec3];
}

/**
 * Each spot dropped square onto the plane nearest it among `planes` (Discussion #2695), where the view marks it: a spot
 * stays on its plane when the plane is moved along its normal, and a cut into several pieces shows each on its own plane.
 */
export function connectorSpotsOnPlanes(spots: readonly (readonly [number, number, number])[], planes: ReadonlyArray<{ normal: readonly [number, number, number]; position: number }>): Vec3[] {
  if (!planes.length) return [];
  return spots.map((spot): Vec3 => {
    let off = Number.POSITIVE_INFINITY;
    let normal: readonly number[] = planes[0].normal;
    for (const plane of planes) {
      const length = Math.hypot(...plane.normal) || 1;
      const unit = plane.normal.map((value) => value / length);
      const distance = spot[0] * unit[0] + spot[1] * unit[1] + spot[2] * unit[2] - plane.position;
      if (Math.abs(distance) < Math.abs(off)) {
        off = distance;
        normal = unit;
      }
    }
    return [spot[0] - off * normal[0], spot[1] - off * normal[1], spot[2] - off * normal[2]];
  });
}

/** The spots that lie on this piece of the cut face, given by its outside and its holes: in its material, not in a hole. */
export function spotsOnPiece(rings: readonly SectionRing[], spots: readonly Vec2[]): Vec2[] {
  const usable = rings.filter((ring) => ring.length >= 3);
  return spots.filter(([x, y]) => insideRings(usable, x, y));
}

/**
 * Where the connectors go on a piece of the cut face when their spots are set by hand (Discussion #2695): at each spot
 * with room round it - its middle at least the connector's radius and a wall (or `edgeMargin`) from every edge, and the
 * connector's diameter and a wall from the spot kept before - in the order the spots were set. A spot without that room
 * is left out; it is not moved, so a connector never turns up anywhere but where it was asked for.
 */
export function placeConnectorsAtSpots(rings: readonly SectionRing[], spots: readonly Vec2[], options: Pick<ConnectorPlacement, "diameter" | "edgeMargin">): Vec2[] {
  const usable = rings.filter((ring) => ring.length >= 3);
  if (!usable.length || !(options.diameter > 0)) return [];
  const margin = options.edgeMargin !== undefined && options.edgeMargin > 0 ? options.edgeMargin : options.diameter / 2 + CONNECTOR_WALL;
  const spacing = options.diameter + CONNECTOR_WALL;
  const edges = new Float64Array(usable.reduce((sum, ring) => sum + ring.length, 0) * 4);
  let offset = 0;
  for (const ring of usable) {
    ring.forEach(([x, y], index) => {
      const [nextX, nextY] = ring[(index + 1) % ring.length];
      edges.set([x, y, nextX, nextY], offset);
      offset += 4;
    });
  }
  const kept: Vec2[] = [];
  for (const [x, y] of spots) {
    if (!insideRings(usable, x, y) || edgeDistance(edges, x, y) < margin - 1e-9) continue;
    if (kept.some((other) => squaredDistance({ x, y }, { x: other[0], y: other[1] }) < spacing * spacing - 1e-9)) continue;
    kept.push([round3(x), round3(y)]);
  }
  return kept;
}

/** What a split's connectors came to: how many were made, on how many pieces of cut face, and why some got none. */
export type SplitConnectorTally = {
  /** Connectors made, all pieces together. */
  placed: number;
  /** The separate pieces of the cut faces the plane made through solids. */
  faces: number;
  /** Pieces too small for even one. */
  tooSmall: number;
  /** Connectors left out where a half is thinner than the hole's depth and its floor. */
  tooThin: number;
  /** The shallowest lip depth actually used (mm), when at least one lip was made shallower than set. */
  lipDepth?: number;
  /**
   * Spots set by hand (Discussion #2695) that lay on a piece of this cut face, and of those the ones without room for a
   * connector: too near the face's edge or the spot before. A spot on no piece is counted by none of the cuts and bodies,
   * so the spots without a connector are worked out from all of them together (connectorSpotsWithout).
   */
  spotsOnFace?: number;
  spotsWithoutRoom?: number;
};

/**
 * How many of `spotCount` spots set by hand got no connector, other than for a half too thin there (that is `tooThin`):
 * those on no piece of any cut face and those without room on theirs. 0 without spots.
 */
export function connectorSpotsWithout(tally: Pick<SplitConnectorTally, "spotsOnFace" | "spotsWithoutRoom">, spotCount: number) {
  if (!(spotCount > 0)) return 0;
  return Math.max(0, spotCount - (tally.spotsOnFace ?? 0)) + (tally.spotsWithoutRoom ?? 0);
}

export const NO_CONNECTORS: SplitConnectorTally = { placed: 0, faces: 0, tooSmall: 0, tooThin: 0 };

export function addConnectorTallies(a: SplitConnectorTally, b: SplitConnectorTally): SplitConnectorTally {
  const lipDepth = a.lipDepth !== undefined && b.lipDepth !== undefined
    ? Math.min(a.lipDepth, b.lipDepth)
    : a.lipDepth ?? b.lipDepth;
  return {
    placed: a.placed + b.placed,
    faces: a.faces + b.faces,
    tooSmall: a.tooSmall + b.tooSmall,
    tooThin: a.tooThin + b.tooThin,
    ...(lipDepth !== undefined ? { lipDepth } : {}),
    ...(a.spotsOnFace !== undefined || b.spotsOnFace !== undefined ? { spotsOnFace: (a.spotsOnFace ?? 0) + (b.spotsOnFace ?? 0), spotsWithoutRoom: (a.spotsWithoutRoom ?? 0) + (b.spotsWithoutRoom ?? 0) } : {}),
  };
}

/** The pieces of a cut face that have an outline, in a fixed order whatever order they came in: by where they lie. */
export function orderedPieces(pieces: ReadonlyArray<readonly SectionRing[]>) {
  const corner = (rings: readonly SectionRing[]) => {
    let x = Number.POSITIVE_INFINITY;
    let y = Number.POSITIVE_INFINITY;
    rings.forEach((ring) => ring.forEach(([px, py]) => {
      if (py < y || (py === y && px < x)) {
        x = px;
        y = py;
      }
    }));
    return [x, y] as const;
  };
  return pieces
    .filter((rings) => rings.some((ring) => ring.length >= 3))
    .map((rings) => ({ rings, corner: corner(rings) }))
    .sort((a, b) => a.corner[1] - b.corner[1] || a.corner[0] - b.corner[0])
    .map(({ rings }) => rings);
}

/**
 * The connectors of every piece of the cut face, in a fixed order whatever order the pieces came in: by where they lie,
 * then each piece's own from front to back.
 */
export function placeSplitConnectors(pieces: ReadonlyArray<readonly SectionRing[]>, options: ConnectorPlacement) {
  const ordered = orderedPieces(pieces);
  const points: Vec2[] = [];
  let tooSmall = 0;
  for (const rings of ordered) {
    const placed = placeConnectorsOnPiece(rings, options);
    if (!placed.length) tooSmall += 1;
    points.push(...placed);
  }
  return { points, faces: ordered.length, tooSmall };
}

/*
 * The dovetail. A tongue stands on the half on the minus side of the plane and runs straight across its piece of the cut
 * face, from edge to edge; it widens away from the face, its flanks leaning out by the angle, so the groove it goes into in
 * the other half holds it from pulling out. The halves are pushed together sideways, along the tongue, and the groove is
 * open at both ends for that. One or more tongues lie side by side on each piece, all one way: along the cut face's long
 * way, or turned from it as asked. As for the dowels, a tongue keeps material round it, half its width and a wall beside
 * its wide top on either side (dovetailEdgeMargin), two tongues twice that apart; it needs a stretch at least its own width
 * long where that margin lies wholly in the face, and a piece without one gets none. Within that, the tongues share the
 * piece's area across them equally, each on the middle line of its share, moved aside where that line has no room.
 *
 * A tongue is laid out along lines across the piece: seen along it (s along the tongue, t across), a line t = constant
 * runs inside the piece in stretches, and a band about it lies wholly inside where no edge comes into it. That is worked
 * out exactly from the outline's edges, a few hundred lines across the piece, so again the same cut gives the same.
 */

type DovetailMeasures = Pick<SplitConnectorOptions, "dovetailWidth" | "dovetailDepth" | "dovetailAngle">;

/** The tongue's width at its top, where it is widest: its width at the cut face, and each flank leaning out over its depth. */
export function dovetailTopWidth(options: DovetailMeasures) {
  return options.dovetailWidth + 2 * options.dovetailDepth * Math.tan((options.dovetailAngle * Math.PI) / 180);
}

/**
 * How far a tongue's middle line stays from every edge of the cut face, in mm: half its top, then half its own width and a
 * wall, as a dowel keeps its diameter and a wall. So the groove keeps that much material beside it even where it is widest.
 */
export function dovetailEdgeMargin(options: DovetailMeasures) {
  return dovetailTopWidth(options) / 2 + options.dovetailWidth / 2 + CONNECTOR_WALL;
}

/** How deep the groove goes into the other half: the tongue's depth and the end play, so the tongue never stands on its floor. */
export function dovetailGrooveDepth(options: Pick<SplitConnectorOptions, "dovetailDepth" | "clearance">) {
  return options.dovetailDepth + connectorEndPlay(options.clearance);
}

/**
 * The chamfer round the tongue's ends, so its leading end finds the groove, in mm: a fifth of its depth, a sixth of its
 * width, at most 0.8. With the chamfers switched off it is 0, so the tongue ends square and flush (Discussion #2258).
 */
export function dovetailChamfer(options: Pick<SplitConnectorOptions, "dovetailWidth" | "dovetailDepth"> & Partial<Pick<SplitConnectorOptions, "dovetailChamfers">>) {
  if (options.dovetailChamfers === false) return 0;
  return Math.min(MAX_DOVETAIL_CHAMFER, options.dovetailDepth / 5, options.dovetailWidth / 6);
}

/**
 * How many tongues side by side a piece of the cut face gets when the number is left to its size: one for every
 * DOVETAIL_SHARE tongue widths it measures across them (`across`, its area over its length along them), at least one and
 * at most MAX_AUTO_DOVETAILS. A dovetail holds with one; more share the load on a wide face.
 */
export function autoDovetailCount(across: number, width: number) {
  if (!(across > 0) || !(width > 0)) return 0;
  return Math.round(clamp(across / (DOVETAIL_SHARE * width), 1, MAX_AUTO_DOVETAILS));
}

/** A line's direction in degrees, folded into (-90, 90] - a line turned half round is the same line - to a hundredth. */
export function foldLineAngle(degrees: number) {
  const rounded = Math.round(degrees * 100) / 100;
  const folded = Math.round(((((rounded + 90) % 180) + 180) % 180 - 90) * 100) / 100;
  if (folded === -90) return 90;
  return Object.is(folded, -0) ? 0 : folded;
}

/** The cosine and sine of a turn in degrees, exact for whole quarter turns, so a tongue square to the frame lies on whole axes. */
function turnOf(angle: number): Vec2 {
  const quarter = angle / 90;
  if (Number.isInteger(quarter)) return ([[1, 0], [0, 1], [-1, 0], [0, -1]] as Vec2[])[((quarter % 4) + 4) % 4];
  const radians = (angle * Math.PI) / 180;
  return [Math.cos(radians), Math.sin(radians)];
}

/** A point of the plane's frame as seen along tongues running `angle` degrees from u towards v: s along them, t across. */
export function alongTongues(angle: number, [a, b]: readonly [number, number]): Vec2 {
  const [cos, sin] = turnOf(angle);
  return [a * cos + b * sin, b * cos - a * sin];
}

/** The point of the plane's frame `s` along and `t` across tongues running `angle` degrees from u towards v. */
export function fromTongues(angle: number, s: number, t: number): Vec2 {
  const [cos, sin] = turnOf(angle);
  return [s * cos - t * sin, s * sin + t * cos];
}

/**
 * The way the pieces of a cut face are longest, as an angle in the plane's frame (degrees from u towards v, in (-90, 90]):
 * the main axis of their areas, each piece taken about its own middle. The pieces of one cut share it, so a half that
 * meets the other on several of them still slides on in one move. Pieces that spread about as far every way - a square,
 * a round face - have no long way and get 0, the frame's u, a whole axis for a plane square to the axes.
 */
export function cutFaceLongWay(pieces: ReadonlyArray<readonly SectionRing[]>) {
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const rings of pieces) {
    const usable = rings.filter((ring) => ring.length >= 3);
    if (!usable.length) continue;
    // Taken from a corner of the piece, so a piece far from the frame's origin loses nothing to rounding.
    const [ox, oy] = usable[0][0];
    let area = 0;
    let sx = 0;
    let sy = 0;
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    for (const ring of usable) {
      ring.forEach(([px, py], index) => {
        const [qx, qy] = ring[(index + 1) % ring.length];
        const x0 = px - ox;
        const y0 = py - oy;
        const x1 = qx - ox;
        const y1 = qy - oy;
        const cross = x0 * y1 - x1 * y0;
        area += cross / 2;
        sx += ((x0 + x1) * cross) / 6;
        sy += ((y0 + y1) * cross) / 6;
        sxx += ((x0 * x0 + x0 * x1 + x1 * x1) * cross) / 12;
        syy += ((y0 * y0 + y0 * y1 + y1 * y1) * cross) / 12;
        sxy += ((x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0) * cross) / 24;
      });
    }
    if (!(Math.abs(area) > 1e-9)) continue;
    // The outside and its holes run opposite ways; whichever way the outside runs, the sums carry its sign.
    const sign = Math.sign(area);
    xx += sign * (sxx - (sx * sx) / area);
    yy += sign * (syy - (sy * sy) / area);
    xy += sign * (sxy - (sx * sy) / area);
  }
  const spread = Math.hypot(xx - yy, 2 * xy);
  if (!(xx + yy > 0) || spread < LONG_WAY_SPREAD * (xx + yy)) return 0;
  return foldLineAngle((Math.atan2(2 * xy, xx - yy) * 90) / Math.PI);
}

/** Where the line t = `t` runs inside the outline (edges as s0, t0, s1, t1), from the edges' crossings: its stretches along s. */
function stretchesOnLine(edges: Float64Array, t: number): Vec2[] {
  const crossings: number[] = [];
  for (let index = 0; index < edges.length; index += 4) {
    const t0 = edges[index + 1];
    const t1 = edges[index + 3];
    if ((t0 > t) !== (t1 > t)) crossings.push(edges[index] + ((t - t0) * (edges[index + 2] - edges[index])) / (t1 - t0));
  }
  crossings.sort((a, b) => a - b);
  const stretches: Vec2[] = [];
  for (let index = 0; index + 1 < crossings.length; index += 2) {
    if (crossings[index + 1] > crossings[index]) stretches.push([crossings[index], crossings[index + 1]]);
  }
  return stretches;
}

/**
 * Where a band `half` to either side of the line t = `t` lies wholly inside the outline: the line's stretches, less
 * wherever an edge comes into the band. An edge that only touches the band's border leaves it whole.
 */
function bandStretches(edges: Float64Array, t: number, half: number): Vec2[] {
  const low = t - half + 1e-9;
  const high = t + half - 1e-9;
  // The free stretches as starts and ends in a row. They stay in order and apart, each longer than nothing, so the ones
  // an edge reaches into lie side by side and are found by halving; the edges are taken off in their own order.
  const free: number[] = [];
  for (const [f0, f1] of stretchesOnLine(edges, t)) free.push(f0, f1);
  const pieces: number[] = [];
  for (let index = 0; index < edges.length; index += 4) {
    const s0 = edges[index];
    const t0 = edges[index + 1];
    const s1 = edges[index + 2];
    const t1 = edges[index + 3];
    if (Math.max(t0, t1) < low || Math.min(t0, t1) > high) continue;
    let b0: number;
    let b1: number;
    if (t0 === t1) {
      b0 = Math.min(s0, s1);
      b1 = Math.max(s0, s1);
    } else {
      const at = (level: number) => s0 + ((clamp(level, Math.min(t0, t1), Math.max(t0, t1)) - t0) * (s1 - s0)) / (t1 - t0);
      const a = at(low);
      const b = at(high);
      b0 = Math.min(a, b);
      b1 = Math.max(a, b);
    }
    // The first stretch that ends beyond the edge's start; it and those after it that start before the edge's end are cut.
    let first = 0;
    let end = free.length / 2;
    while (first < end) {
      const middle = (first + end) >> 1;
      if (b0 >= free[middle * 2 + 1]) first = middle + 1;
      else end = middle;
    }
    let last = first;
    pieces.length = 0;
    while (last < free.length / 2 && !(b1 <= free[last * 2])) {
      const f0 = free[last * 2];
      const f1 = free[last * 2 + 1];
      if (b0 > f0) pieces.push(f0, b0);
      if (b1 < f1) pieces.push(b1, f1);
      last += 1;
    }
    if (last > first) free.splice(first * 2, (last - first) * 2, ...pieces);
  }
  const stretches: Vec2[] = [];
  for (let index = 0; index < free.length; index += 2) {
    if (free[index + 1] - free[index] > 1e-9) stretches.push([free[index], free[index + 1]]);
  }
  return stretches;
}

const longestStretch = (stretches: readonly Vec2[]) => stretches.reduce<Vec2>((best, stretch) => (stretch[1] - stretch[0] > best[1] - best[0] ? stretch : best), [0, 0]);

/**
 * A tongue of a dovetail on a piece of the cut face, seen along the tongues (alongTongues): the way they run, `angle`
 * degrees from the frame's u towards v; its middle line t = `offset`; the stretches of that line it stands on, from edge
 * to edge of the face, one for each time the line crosses the piece; and `hold`, the longest stretch where its whole margin
 * lies in the face, where the other half is probed for room for the groove.
 */
export type SplitTongue = { angle: number; offset: number; segments: Vec2[]; hold: Vec2; closed?: SplitTongueStop };

/**
 * A tongue's closed end (closeSplitTongues): at the `end` of its stretches (largest s) or at their `start`, where the
 * tongue now ends, `at` along it. The groove stops the end play past it, so the rest of the face's edge stays whole.
 */
export type SplitTongueStop = { side: "start" | "end"; at: number };

/**
 * Where the tongues of a dovetail go on one piece of the cut face, given by its outside and its holes in the plane's frame,
 * running `angle` degrees from u towards v: up to `count` (0: as many as its size suits), each with its margin from every
 * edge along a stretch at least its own width long - or, where no such stretch has room, MIN_DOVETAIL_HOLD long, as
 * through a thin plate - and twice the margin from the next. An empty list when the piece has no room for one; when fewer
 * than asked fit, they share the piece for that many. With `spots` set by hand (Discussion #2695) a tongue runs through
 * each spot instead, where it has its room there and keeps twice the margin from the one before; `count` is not read.
 */
export function placeDovetailsOnPiece(rings: readonly SectionRing[], options: Pick<SplitConnectorOptions, "count"> & DovetailMeasures, angle: number, spots?: readonly Vec2[]): SplitTongue[] {
  const usable = rings.filter((ring) => ring.length >= 3);
  if (!usable.length || !(options.dovetailWidth > 0)) return [];
  const placed = dovetailsOnPiece(usable, options, angle, options.dovetailWidth, spots);
  if (placed.length || !(options.dovetailWidth > MIN_DOVETAIL_HOLD)) return placed;
  return dovetailsOnPiece(usable, options, angle, MIN_DOVETAIL_HOLD, spots);
}

/** placeDovetailsOnPiece with the stretch each tongue needs at least, `holdLength` long, on rings with three corners or more. */
function dovetailsOnPiece(usable: readonly SectionRing[], options: Pick<SplitConnectorOptions, "count"> & DovetailMeasures, angle: number, holdLength: number, spots?: readonly Vec2[]): SplitTongue[] {
  const margin = dovetailEdgeMargin(options);
  const topHalf = dovetailTopWidth(options) / 2;
  const edgeCount = usable.reduce((sum, ring) => sum + ring.length, 0);
  const edges = new Float64Array(edgeCount * 4);
  let minS = Number.POSITIVE_INFINITY;
  let maxS = Number.NEGATIVE_INFINITY;
  let minT = Number.POSITIVE_INFINITY;
  let maxT = Number.NEGATIVE_INFINITY;
  let offset = 0;
  for (const ring of usable) {
    const turned = ring.map((point) => alongTongues(angle, point));
    turned.forEach(([s, t], index) => {
      const [nextS, nextT] = turned[(index + 1) % turned.length];
      edges.set([s, t, nextS, nextT], offset);
      offset += 4;
      minS = Math.min(minS, s);
      maxS = Math.max(maxS, s);
      minT = Math.min(minT, t);
      maxT = Math.max(maxT, t);
    });
  }
  const length = maxS - minS;
  const across = maxT - minT;
  // Too narrow across for a tongue and its margins, or too short along: no lines are needed to see it.
  if (!(across > 2 * margin) || !(length >= holdLength)) return [];
  const fits = (t: number) => {
    const [start, end] = longestStretch(bandStretches(edges, t, margin));
    return end - start >= holdLength - 1e-9;
  };

  // Lines across the piece, each in the middle of its strip: the area below each, and those with room for a tongue.
  const step = across / DOVETAIL_LINES;
  const below = new Float64Array(DOVETAIL_LINES + 1);
  const roomy: number[] = [];
  for (let line = 0; line < DOVETAIL_LINES; line += 1) {
    const t = minT + (line + 0.5) * step;
    const inside = stretchesOnLine(edges, t).reduce((sum, [start, end]) => sum + end - start, 0);
    below[line + 1] = below[line] + inside * step;
    if (t > minT + margin && t < maxT - margin && fits(t)) roomy.push(t);
  }
  const total = below[DOVETAIL_LINES];
  if (!(total > 0)) return [];
  /** The line below which this share of the piece's area lies. */
  const lineAt = (share: number) => {
    const target = share * total;
    let line = 0;
    while (line < DOVETAIL_LINES - 1 && below[line + 1] < target) line += 1;
    const within = below[line + 1] - below[line];
    return minT + (line + (within > 0 ? clamp((target - below[line]) / within, 0, 1) : 0.5)) * step;
  };
  const tongueOn = (t: number): SplitTongue => {
    const segments = bandStretches(edges, t, topHalf)
      .filter(([start, end]) => end - start >= holdLength - 1e-9)
      .map(([start, end]): Vec2 => [round3(start), round3(end)]);
    const [start, end] = longestStretch(bandStretches(edges, t, margin));
    return { angle, offset: round3(t), segments, hold: [round3(start), round3(end)] };
  };

  const spacing = 2 * margin;
  if (spots) {
    // Set by hand: the line through each spot, in the order the spots were set, where it has room and keeps clear of the
    // ones taken before (Discussion #2695).
    const chosen: number[] = [];
    for (const spot of spots) {
      const t = alongTongues(angle, spot)[1];
      if (!(t > minT + margin && t < maxT - margin) || !fits(t)) continue;
      if (chosen.some((other) => Math.abs(other - t) < spacing - 1e-9)) continue;
      chosen.push(t);
    }
    return chosen.map(tongueOn);
  }
  const wanted = options.count > 0 ? Math.round(options.count) : autoDovetailCount(total / length, options.dovetailWidth);
  for (let count = Math.max(1, wanted); count >= 1; count -= 1) {
    // The highest line each tongue may take and still leave room for the ones after it, from the last back to the first
    // (Discussion #2695): without it the first tongues took the lines nearest their own shares and could crowd out the
    // last, so a face got fewer than its mirror image, which is worked from its other end. Where the lines run out, the
    // tongues before are not held back: the middle of a share may still have room between the lines.
    const highest: number[] = new Array(count).fill(Number.POSITIVE_INFINITY);
    let above = Number.POSITIVE_INFINITY;
    for (let index = count - 1; index >= 0; index -= 1) {
      let top: number | null = null;
      for (const t of roomy) if (t <= above && (top === null || t > top)) top = t;
      if (top === null) break;
      highest[index] = top;
      above = top - spacing + 1e-9;
    }
    const chosen: number[] = [];
    for (let index = 0; index < count; index += 1) {
      // The middle line of its share where it has room, otherwise the nearest line that has, clear of the one before and
      // low enough to leave room for the rest.
      const ideal = lineAt((index + 0.5) / count);
      const lowest = chosen.length ? chosen[chosen.length - 1] + spacing - 1e-9 : Number.NEGATIVE_INFINITY;
      const top = highest[index] + 1e-9;
      if (ideal >= lowest && ideal <= top && fits(ideal)) {
        chosen.push(ideal);
        continue;
      }
      let best: number | null = null;
      for (const t of roomy) {
        if (t >= lowest && t <= top && (best === null || Math.abs(t - ideal) < Math.abs(best - ideal))) best = t;
      }
      if (best === null) break;
      chosen.push(best);
    }
    if (chosen.length === count) return chosen.map(tongueOn);
  }
  return [];
}

/** The steps a tongue left to its size is made smaller in, from the measures set down to the smallest, width and depth together. */
const DOVETAIL_SHRINK_STEPS = 6;

/**
 * The sizes a dovetail's tongue is tried in: as set, and - when the number is left to the face (count 0) - smaller in
 * DOVETAIL_SHRINK_STEPS steps, width and depth together, down to the smallest the panel allows (Discussion #2129). The
 * flank angle stays as set.
 */
export function dovetailSizesToTry(options: Pick<SplitConnectorOptions, "count" | "dovetailWidth" | "dovetailDepth">): Array<{ dovetailWidth: number; dovetailDepth: number }> {
  const sizes = [{ dovetailWidth: options.dovetailWidth, dovetailDepth: options.dovetailDepth }];
  if (options.count > 0) return sizes;
  const width = Math.max(options.dovetailWidth, MIN_DOVETAIL_WIDTH);
  const depth = Math.max(options.dovetailDepth, MIN_DOVETAIL_DEPTH);
  for (let step = 1; step <= DOVETAIL_SHRINK_STEPS; step += 1) {
    const share = step / DOVETAIL_SHRINK_STEPS;
    const next = {
      dovetailWidth: Math.round((width - (width - MIN_DOVETAIL_WIDTH) * share) * 10) / 10,
      dovetailDepth: Math.round((depth - (depth - MIN_DOVETAIL_DEPTH) * share) * 10) / 10,
    };
    const last = sizes[sizes.length - 1];
    if (next.dovetailWidth !== last.dovetailWidth || next.dovetailDepth !== last.dovetailDepth) sizes.push(next);
  }
  return sizes;
}

/** How far a cut face's normal may lean from level for the face to count as standing: up to 30 degrees from upright. */
const STANDING_FACE_LEAN = 0.5;

/**
 * The way up a cut face in the plane's frame, in degrees from u towards v, when the face stands - its normal within 30
 * degrees of level, so the face is within 30 degrees of upright - and null for a face that lies or leans further. Up is
 * the world's y, the plate's normal, the way the part prints (Discussion #2129).
 */
export function uprightTongueAngle(frame: SplitPlaneFrame): number | null {
  if (Math.abs(frame.n[1]) > STANDING_FACE_LEAN) return null;
  const a = frame.u[1];
  const b = frame.v[1];
  if (Math.hypot(a, b) < 1e-9) return null;
  return foldLineAngle((Math.atan2(b, a) * 180) / Math.PI);
}

/**
 * The tongues of every piece of the cut face, all running one way - the pieces' long way, turned by `dovetailTurn` - in
 * a fixed order whatever order the pieces came in: by where the pieces lie, then each piece's own across it. With
 * `dovetailAutoTurn` the turn is not read: it is chosen here; without it the turn holds as set, 0 for lengthwise
 * (Discussion #2201: 0 is a way a tongue may be asked to run, so it cannot also mean "automatic").
 *
 * Left to the face the tongues run lengthwise where they fit, and across where they do not - a narrow face has no room
 * beside a tongue along it, but plenty for one across it. With the number left to the face, a tongue too wide or too deep
 * for it is made smaller until it fits (dovetailSizesToTry). The size as set comes first, then the way: a tongue keeps its
 * size and turns across before it is made smaller. The first try that gives every piece a tongue is taken; when none
 * does, the one that gives the most pieces one. `dovetailWidth` and `dovetailDepth` say the size taken, `turned` whether
 * it runs across where lengthwise was asked.
 *
 * `upright`, given for a cut face that stands (uprightTongueAngle), is the way up the face in the plane's frame. Left to
 * the face, the tongues then run that way first, made smaller as far as needed (Discussion #2129): a tongue running up a
 * standing face prints as it is, one running across it stands out sideways and needs supports under it. Only when even
 * the smallest has no room upright are the ways above tried. `upright` in the answer says the tongues run up the face.
 *
 * `spots` are set by hand, in the plane's frame (Discussion #2695): a piece with a spot on it gets a tongue through each
 * spot that has room (placeDovetailsOnPiece), a piece without one keeps its tongues spread. `spotsOnFace` in the answer
 * counts the spots on a piece and `spotsWithoutRoom` those of them that got no tongue; between two tries that give the
 * same pieces tongues, the one that leaves out fewer spots is taken.
 */
export function placeSplitDovetails(pieces: ReadonlyArray<readonly SectionRing[]>, options: Pick<SplitConnectorOptions, "count" | "dovetailTurn" | "dovetailAutoTurn"> & DovetailMeasures, upright: number | null = null, spots: readonly Vec2[] = []) {
  const ordered = orderedPieces(pieces);
  const longWay = cutFaceLongWay(ordered);
  const turns = options.dovetailAutoTurn ? [0, 90] : [options.dovetailTurn];
  type Placed = { angle: number; tongues: SplitTongue[]; faces: number; tooSmall: number; dovetailWidth: number; dovetailDepth: number; turned: boolean; upright: boolean; spotsOnFace?: number; spotsWithoutRoom?: number };
  let best: Placed | null = null;
  const own = ordered.map((rings) => spotsOnPiece(rings, spots));
  const spotsOnFace = own.reduce((sum, list) => sum + list.length, 0);
  /** Every piece's tongues running `angle` degrees, with `measures`: the tongues, the pieces that got none and the spots left out. */
  const placeAll = (measures: Pick<SplitConnectorOptions, "count"> & DovetailMeasures, angle: number) => {
    const tongues: SplitTongue[] = [];
    let tooSmall = 0;
    let spotsWithoutRoom = 0;
    ordered.forEach((rings, index) => {
      const placed = placeDovetailsOnPiece(rings, measures, angle, own[index].length ? own[index] : undefined);
      // A piece with spots on it says so through them ("Spots without a connector"), as with dowels.
      if (!placed.length && !own[index].length) tooSmall += 1;
      spotsWithoutRoom += own[index].length ? own[index].length - placed.length : 0;
      tongues.push(...placed);
    });
    return { tongues, tooSmall, spots: spots.length ? { spotsOnFace, spotsWithoutRoom } : {} };
  };
  const better = (tried: Placed) => !best || tried.tooSmall < best.tooSmall || (tried.tooSmall === best.tooSmall && (tried.spotsWithoutRoom ?? 0) < (best.spotsWithoutRoom ?? 0));
  if (options.dovetailAutoTurn && upright !== null) {
    const angle = foldLineAngle(upright);
    for (const size of dovetailSizesToTry(options)) {
      const measures = { ...options, ...size };
      const all = placeAll(measures, angle);
      const tried: Placed = { angle, tongues: all.tongues, faces: ordered.length, tooSmall: all.tooSmall, ...size, turned: false, upright: true, ...all.spots };
      if (tried.tooSmall === 0 && !tried.spotsWithoutRoom) return tried;
      if (better(tried)) best = tried;
    }
  }
  for (const size of dovetailSizesToTry(options)) {
    for (const turn of turns) {
      const measures = { ...options, ...size };
      const angle = foldLineAngle(longWay + turn);
      const all = placeAll(measures, angle);
      const tried: Placed = { angle, tongues: all.tongues, faces: ordered.length, tooSmall: all.tooSmall, ...size, turned: options.dovetailAutoTurn && turn !== 0, upright: false, ...all.spots };
      if (tried.tooSmall === 0 && !tried.spotsWithoutRoom) return tried;
      if (better(tried)) best = tried;
    }
  }
  return best!;
}

/**
 * The tongues with one end closed, a stopped dovetail (Discussion #2695): each tongue ends `dovetailStop` short of the
 * face's edge on the end asked for, its stretches cut back to there, so its groove stops short of the edge as well and
 * the joint cannot be seen from that side; the halves slide together from the open end. Which end is `dovetailStopEnd`
 * of the world axis the tongues run most along - plus is the end towards larger x, y or z - so it stays the same for
 * every cut and whichever half gets the grooves. A stretch left shorter than MIN_DOVETAIL_HOLD is dropped, and a tongue
 * with none left is dropped with it. With `dovetailStop` 0 the tongues are returned as they are.
 */
export function closeSplitTongues(tongues: readonly SplitTongue[], frame: SplitPlaneFrame, options: Pick<SplitConnectorOptions, "dovetailStop" | "dovetailStopEnd">): SplitTongue[] {
  if (!(options.dovetailStop > 0)) return [...tongues];
  return tongues.flatMap((tongue) => {
    if (!tongue.segments.length) return [];
    const side = tongueStopSide(frame, tongue.angle, options.dovetailStopEnd);
    const edge = side === "end" ? Math.max(...tongue.segments.map(([, end]) => end)) : Math.min(...tongue.segments.map(([start]) => start));
    const at = round3(side === "end" ? edge - options.dovetailStop : edge + options.dovetailStop);
    const cut = (stretch: Vec2): Vec2 => (side === "end" ? [stretch[0], Math.min(stretch[1], at)] : [Math.max(stretch[0], at), stretch[1]]);
    const segments = tongue.segments.map(cut).filter(([start, end]) => end - start >= MIN_DOVETAIL_HOLD - 1e-9);
    if (!segments.length) return [];
    const [holdStart, holdEnd] = cut(tongue.hold);
    const hold: Vec2 = holdEnd - holdStart >= MIN_DOVETAIL_HOLD - 1e-9 ? [holdStart, holdEnd] : longestStretch(segments);
    return [{ ...tongue, segments, hold, closed: { side, at } }];
  });
}

/** Which end of tongues running `angle` degrees in the frame lies towards the plus or minus side of the world axis they run most along. */
export function tongueStopSide(frame: SplitPlaneFrame, angle: number, end: DovetailStopEnd): "start" | "end" {
  const [a, b] = fromTongues(angle, 1, 0);
  const way = [0, 1, 2].map((axis) => frame.u[axis] * a + frame.v[axis] * b);
  const most = way.reduce((best, value, axis) => (Math.abs(value) > Math.abs(way[best]) + 1e-9 ? axis : best), 0);
  return (way[most] >= 0) === (end === "plus") ? "end" : "start";
}

/**
 * The outline of a tongue's stretch on the plane, in the world: its foot, as wide as it leaves the cut face, and its wide
 * top above it, both drawn on the plane; `rise` is how far and which way the top stands out of the plane, into the other
 * half, so the preview can show the tongue as the body it is. `pressed` marks one that is pressed straight in (snap
 * fins): the view then leaves out the arrows that show which way a dovetail slides.
 */
export type SplitTongueOutline = { foot: Vec3[]; top: Vec3[]; rise: Vec3; pressed?: boolean };

/** The outlines a tongue's stretches leave on the plane, for the preview: each as its foot and its wide top, four corners each. */
export function tongueOutlines(frame: SplitPlaneFrame, position: number, tongue: SplitTongue, options: DovetailMeasures): SplitTongueOutline[] {
  const corners = (start: number, end: number, half: number) => ([[start, -half], [end, -half], [end, half], [start, half]] as const)
    .map(([s, t]) => splitFramePoint(frame, fromTongues(tongue.angle, s, tongue.offset + t), position));
  const rise: Vec3 = [frame.n[0] * options.dovetailDepth, frame.n[1] * options.dovetailDepth, frame.n[2] * options.dovetailDepth];
  return tongue.segments.map(([start, end]) => ({
    foot: corners(start, end, options.dovetailWidth / 2),
    top: corners(start, end, dovetailTopWidth(options) / 2),
    rise,
  }));
}

/*
 * The grip fins. Two thin fins stand side by side on the half on the minus side of the plane, a gap between them, and go
 * into one slot in the other half. Seen from the side a fin is a trapezoid: as long as the slot at the cut face and
 * narrowing at 45 degrees to a short tip, so on a standing cut face - the fins then run up the face - neither the fin
 * nor the slot's roof needs supports. Each fin carries a low round bump on its outer side, and the slot's walls have a
 * dimple for it: on the way in the fins bend towards each other, into the gap, and the bumps snap into the dimples.
 *
 * A dimple lies a little deeper in the slot than its bump (`seat`), so a bump comes to rest on the dimple's edge towards
 * the mouth with its fin still bent by a good half of its hold (SNAP_PRELOAD): the two fins press outwards against the
 * slot, which centres them across it and leaves the halves no play. That press, not the clearance, is what makes the
 * fit: a printer that runs a tenth tight or loose bends the fins a little more or less, and they still press. The slope
 * a bump rests on is flat, so the press holds the cut faces where they were pushed shut more than it pulls them there.
 * The bumps hold the halves together without glue; pulled hard, they let go again.
 *
 * The fins run the way up a cut face that stands or leans (uprightTongueAngle), and the long way of one that lies
 * (cutFaceLongWay). Only within about 10 degrees of upright do they print as drawn (snapUprightAngle).
 * Each snap needs its slot's mouth, its dimples and a wall round them on the cut face (snapFitsPiece); the snaps are
 * spread as the dowels are, on the face seen with the fins' long way pressed together until a snap's room is as long as
 * it is wide (placeSnapsOnPiece).
 */

/** The flat tip of a grip fin along it, in mm. */
export const SNAP_TIP = 2;
/** How far from a fin's tip its bump's middle lies, in mm: near the tip, where the fin bends most for the least strain at its root. */
const SNAP_BUMP_FROM_TIP = 1.6;
/**
 * The radius of a bump's foot on its fin, in mm: 2.5 times its height, within these bounds. Up to a height of 0.6 mm its
 * slope at the foot so stays under 45 degrees; a higher bump - a deep hold with a wide clearance - is steeper there, up
 * to 67 degrees, as its foot may not reach the fin's tip.
 */
const SNAP_BUMP_RADIUS_MIN = 1.2;
const SNAP_BUMP_RADIUS_MAX = 1.5;
const SNAP_BUMP_SLOPE = 2.5;
/** A dimple's ball is larger than its bump's by this, in mm. */
export const SNAP_DIMPLE_PLAY = 0.05;
/**
 * How far a fin stays bent once its bump is seated, as a share of its hold: 0.18 mm of the 0.3 it starts with. More than
 * a printer is off by, so the press is still there when a bump comes out a tenth low.
 */
export const SNAP_PRELOAD = 0.6;
/** The least clearance grip fins are made with, in mm: at none the fins would fill their slot on every side and the bumps press as well. */
export const MIN_SNAP_CLEARANCE = 0.1;
/** The chamfer round the slot's mouth across the fins, and the gusset at each fin's root that lies in it, in mm. */
export const SNAP_MOUTH_CHAMFER = 0.5;
export const SNAP_ROOT_GUSSET = 0.4;
/** The room between the two fins beyond what both tips bend into it, in mm: for bumps that print a tenth too high. */
const SNAP_GAP_SPARE = 0.4;
/** Area of the cut face per snap, in mm², when the number is left to its size; at least two, so the halves cannot turn. */
const AREA_PER_SNAP = 1500;
/** The most snaps a piece gets when the number is left to its size: every one must be pressed in at the same moment. */
const MAX_AUTO_SNAPS = 4;
/**
 * How far a cut face's normal may lean from level for grip fins to print as drawn: about 10 degrees. The fins' 45 degree
 * slopes lie in the plane the face leans in, so the lean comes straight off them; past this the panel says so.
 */
const SNAP_STANDING_LEAN = 0.17;
/** The most rows and columns of snap rooms tried on a piece (snapGrids). */
const SNAP_GRID_MOST = 32;

type SnapMeasureOptions = Pick<SplitConnectorOptions, "snapDepth" | "snapThickness" | "snapHold" | "clearance">;

/**
 * The measures of one snap, in mm, from its settings. s runs along the fins, t across them, z out of the cut face.
 * `width` is across both fins and the `gap` between them, `foot` a fin's length at the cut face. A bump stands
 * `bumpHeight` out of its fin - the clearance to the slot's wall and the hold behind it - with its middle `bumpAt` from
 * the cut face; `bumpRadius` is its foot's on the fin and `bumpSphere` that of the ball it is a cap of. A fin's tip lies
 * past its bump and bends further, by `tipBend` while the bump passes the wall: the gap takes that of both fins.
 * The slot is `slotWidth` across, `slotLength` long at the cut face and `slotDepth` deep; `mouthWidth` is its chamfered
 * mouth across. A dimple is the cap of a ball of `dimpleSphere`, its middle `seat` deeper in the slot than the bump's;
 * it is `dimpleEdge` wide to each side where it opens into the slot's wall and reaches `dimpleReach` past the wall, so
 * the slot takes `roomWidth` across in its half. Seated, a fin stays bent by `preload`. `faceLength` is how long a cut
 * face must be along the fins for one snap, walls included. `clearance` is the one used, never under MIN_SNAP_CLEARANCE.
 * `strain` is what a fin's root takes while the bump passes the wall, about 1.5 * thickness * hold / bumpAt² (a
 * cantilever of even thickness, as snapFit.ts reckons): PLA takes about 2 %, PETG and ABS about 4 %.
 */
export function snapFinMeasures(options: SnapMeasureOptions) {
  const depth = options.snapDepth;
  const thickness = options.snapThickness;
  const hold = options.snapHold;
  const clearance = Math.max(options.clearance, MIN_SNAP_CLEARANCE);
  const bumpHeight = clearance + hold;
  const bumpAt = depth - SNAP_BUMP_FROM_TIP;
  const bumpRadius = clamp(SNAP_BUMP_SLOPE * bumpHeight, SNAP_BUMP_RADIUS_MIN, SNAP_BUMP_RADIUS_MAX);
  const bumpSphere = (bumpRadius * bumpRadius + bumpHeight * bumpHeight) / (2 * bumpHeight);
  // The tip, past the bump, swings further than the bump is pushed: by the fin's slope there, about 1.5 / bumpAt for a
  // fin of even width and more for one that narrows, so twice the way to the tip is reckoned with.
  const tipBend = hold * (1 + (2 * SNAP_BUMP_FROM_TIP) / bumpAt);
  const gap = Math.max(thickness, 2 * tipBend + SNAP_GAP_SPARE);
  const width = 2 * thickness + gap;
  const foot = 2 * depth + SNAP_TIP;
  const endPlay = connectorEndPlay(clearance);
  const slotWidth = width + 2 * clearance;
  const slotLength = foot + 2 * endPlay;
  const slotDepth = depth + endPlay;
  const mouthWidth = slotWidth + 2 * SNAP_MOUTH_CHAMFER;
  // The dimple: where the slot's wall cuts the bump's ball, `toWall` from its middle, the dimple's edge towards the mouth
  // lies where the bump's own would with the fin bent by the preload - as far as the slot's floor leaves room for it.
  const dimpleSphere = bumpSphere + SNAP_DIMPLE_PLAY;
  const toWall = bumpSphere - hold;
  const dimpleEdge = Math.sqrt(dimpleSphere * dimpleSphere - toWall * toWall);
  const bumpEdge = (bent: number) => Math.sqrt(Math.max(0, bumpSphere * bumpSphere - (toWall + bent) * (toWall + bent)));
  const seat = Math.max(0, Math.min(dimpleEdge - bumpEdge(SNAP_PRELOAD * hold), slotDepth - bumpAt - dimpleEdge));
  const preload = Math.max(0, Math.sqrt(Math.max(0, bumpSphere * bumpSphere - (dimpleEdge - seat) * (dimpleEdge - seat))) - toWall);
  const dimpleReach = hold + SNAP_DIMPLE_PLAY;
  const roomWidth = Math.max(mouthWidth, slotWidth + 2 * dimpleReach);
  const faceLength = slotLength + 2 * CONNECTOR_WALL;
  const strain = (1.5 * thickness * hold) / (bumpAt * bumpAt);
  return { depth, thickness, hold, clearance, gap, width, foot, bumpHeight, bumpAt, bumpRadius, bumpSphere, tipBend, endPlay, slotWidth, slotLength, slotDepth, mouthWidth, dimpleSphere, dimpleEdge, seat, preload, dimpleReach, roomWidth, faceLength, strain };
}

export type SnapFinMeasures = ReturnType<typeof snapFinMeasures>;

/** How far a snap's middle stays from the face's edges along the fins and across them, in mm: half its slot's room and a wall. */
export function snapEdgeMargins(measures: Pick<SnapFinMeasures, "slotLength" | "roomWidth">) {
  return { along: measures.slotLength / 2 + CONNECTOR_WALL, across: measures.roomWidth / 2 + CONNECTOR_WALL };
}

/** How many snaps a piece of the cut face of this area (mm²) gets when the number is left to its size. */
export function autoSnapCount(area: number) {
  if (!(area > 0)) return 0;
  return Math.round(clamp(area / AREA_PER_SNAP, 2, MAX_AUTO_SNAPS));
}

/**
 * The way up a cut face, in degrees from u towards v, when the face stands within about 10 degrees of upright, where
 * grip fins print as drawn; null otherwise.
 */
export function snapUprightAngle(frame: SplitPlaneFrame): number | null {
  return Math.abs(frame.n[1]) > SNAP_STANDING_LEAN ? null : uprightTongueAngle(frame);
}

/**
 * The way grip fins run on a cut face, in degrees from u towards v: up a face that stands or leans, as a dovetail's
 * tongues do (uprightTongueAngle, within 30 degrees of upright), and the long way of one that lies. On a leaning face
 * running up is still the better way: one edge of the fins or the slot's roof then hangs over by 45 degrees and the
 * lean, while fins across it would lie nearly flat in the air.
 */
export function snapFinAngle(frame: SplitPlaneFrame, pieces: ReadonlyArray<readonly SectionRing[]>) {
  return uprightTongueAngle(frame) ?? cutFaceLongWay(pieces);
}

/** The piece as the snaps are spread on it: seen along the fins, their long way pressed together by `squeeze`. */
function squeezedAlong(rings: readonly SectionRing[], angle: number, squeeze: number): SectionRing[] {
  return rings.map((ring) => ring.map((point) => {
    const [s, t] = alongTongues(angle, point);
    return [s * squeeze, t] as const;
  }));
}

/** Slack in the room a snap is checked for, in mm: a snap set exactly a wall from the edge still counts as fitting. */
const SNAP_ROOM_SLACK = 0.01;

/**
 * Whether a snap at `middle` fits the piece: the room of its slot and a wall round it - a rectangle along the fins -
 * lies wholly on the piece. Its middle lies inside and no edge of the piece, a hole's included, touches the rectangle.
 */
export function snapFitsPiece(rings: readonly SectionRing[], angle: number, middle: Vec2, measures: Pick<SnapFinMeasures, "slotLength" | "roomWidth">) {
  const margins = snapEdgeMargins(measures);
  const halfS = margins.along - SNAP_ROOM_SLACK;
  const halfT = margins.across - SNAP_ROOM_SLACK;
  if (!insideRings(rings, middle[0], middle[1])) return false;
  const [cos, sin] = turnOf(angle);
  const s0 = middle[0] * cos + middle[1] * sin;
  const t0 = middle[1] * cos - middle[0] * sin;
  for (const ring of rings) {
    const last = ring[ring.length - 1];
    let fromS = last[0] * cos + last[1] * sin;
    let fromT = last[1] * cos - last[0] * sin;
    for (let i = 0; i < ring.length; i += 1) {
      const point = ring[i];
      const toS = point[0] * cos + point[1] * sin;
      const toT = point[1] * cos - point[0] * sin;
      if (segmentMeetsBox(fromS - s0, fromT - t0, toS - s0, toT - t0, halfS, halfT)) return false;
      fromS = toS;
      fromT = toT;
    }
  }
  return true;
}

/** Whether the stretch from (ax, ay) to (bx, by) touches the box of half sizes `halfX`, `halfY` about the origin. */
function segmentMeetsBox(ax: number, ay: number, bx: number, by: number, halfX: number, halfY: number) {
  if (halfX >= 0 && ((ax < -halfX && bx < -halfX) || (ax > halfX && bx > halfX))) return false;
  if (halfY >= 0 && ((ay < -halfY && by < -halfY) || (ay > halfY && by > halfY))) return false;
  let enter = 0;
  let leave = 1;
  const dx = bx - ax;
  if (Math.abs(dx) < 1e-12) {
    if (Math.abs(ax) > halfX) return false;
  } else {
    const first = (-halfX - ax) / dx;
    const second = (halfX - ax) / dx;
    enter = Math.max(enter, Math.min(first, second));
    leave = Math.min(leave, Math.max(first, second));
    if (enter > leave) return false;
  }
  const dy = by - ay;
  if (Math.abs(dy) < 1e-12) {
    if (Math.abs(ay) > halfY) return false;
  } else {
    const first = (-halfY - ay) / dy;
    const second = (halfY - ay) / dy;
    enter = Math.max(enter, Math.min(first, second));
    leave = Math.min(leave, Math.max(first, second));
    if (enter > leave) return false;
  }
  return true;
}

/** Pre-rotated piece edges and bounds in the fins' (s, t) frame so many candidates are checked without re-rotating every vertex. */
function prepareSnapPiece(rings: readonly SectionRing[], angle: number, margins: ReturnType<typeof snapEdgeMargins>) {
  const [cos, sin] = turnOf(angle);
  let edgeCount = 0;
  for (let r = 0; r < rings.length; r += 1) edgeCount += rings[r].length;
  const rotEdges = new Float64Array(edgeCount * 4);
  let minS = Number.POSITIVE_INFINITY;
  let maxS = Number.NEGATIVE_INFINITY;
  let minT = Number.POSITIVE_INFINITY;
  let maxT = Number.NEGATIVE_INFINITY;
  let offset = 0;
  for (let r = 0; r < rings.length; r += 1) {
    const ring = rings[r];
    const last = ring[ring.length - 1];
    let fromS = last[0] * cos + last[1] * sin;
    let fromT = last[1] * cos - last[0] * sin;
    for (let i = 0; i < ring.length; i += 1) {
      const point = ring[i];
      const toS = point[0] * cos + point[1] * sin;
      const toT = point[1] * cos - point[0] * sin;
      if (toS < minS) minS = toS;
      if (toS > maxS) maxS = toS;
      if (toT < minT) minT = toT;
      if (toT > maxT) maxT = toT;
      rotEdges[offset] = fromS;
      rotEdges[offset + 1] = fromT;
      rotEdges[offset + 2] = toS;
      rotEdges[offset + 3] = toT;
      offset += 4;
      fromS = toS;
      fromT = toT;
    }
  }
  const halfS = margins.along - SNAP_ROOM_SLACK;
  const halfT = margins.across - SNAP_ROOM_SLACK;
  const fitsAt = (x: number, y: number, s0: number, t0: number) => {
    if (!insideRings(rings, x, y)) return false;
    for (let i = 0; i < rotEdges.length; i += 4) {
      if (segmentMeetsBox(rotEdges[i] - s0, rotEdges[i + 1] - t0, rotEdges[i + 2] - s0, rotEdges[i + 3] - t0, halfS, halfT)) return false;
    }
    return true;
  };
  return { cos, sin, minS, maxS, minT, maxT, fitsAt };
}

export type SnapPlacement = Pick<SplitConnectorOptions, "count"> & SnapMeasureOptions & {
  /** Spots where a snap was tried and its slot did not fit the other half: none is put near them again. */
  avoid?: ReadonlyArray<Readonly<{ x: number; y: number }>>;
};

/**
 * Where the snaps go on one piece of the cut face, fins running `angle` degrees from u towards v: up to `count` middles
 * (0: as many as its size suits), each with its slot's room and a wall inside the piece and clear of the others'. An
 * empty list when the piece has no room for one. The piece is pressed together along the fins until a snap's room is as
 * long as it is wide, and the snaps are spread on that as round connectors are (placeConnectorsOnPiece). That spreads
 * them well but answers for a round room, not the snap's long one, so each spot is then checked as the rectangle it is.
 * Where the number asked does not come out whole, rows and columns of rooms are tried (snapGrids) and a few other
 * numbers are spread; of the try that fits the most, the snaps furthest apart are kept, up to the number asked. So a face with
 * room for one gets one, and asking for more never gives fewer.
 */
export function placeSnapsOnPiece(rings: readonly SectionRing[], options: SnapPlacement, angle: number): Vec2[] {
  const usable = rings.filter((ring) => ring.length >= 3);
  if (!usable.length) return [];
  const measures = snapFinMeasures(options);
  const margins = snapEdgeMargins(measures);
  const piece = prepareSnapPiece(usable, angle, margins);
  // No room for one snap's rectangle in the piece's own box along and across the fins: nothing to spread.
  const grids = snapGridsFromBounds(piece.minS, piece.maxS, piece.minT, piece.maxT, piece.cos, piece.sin, margins);
  if (!grids.length) return [];

  const squeeze = margins.across / margins.along;
  const asked = Math.max(1, options.count > 0 ? Math.round(options.count) : autoSnapCount(sectionArea(usable)));
  const minApartS = 2 * margins.along - 1e-9;
  const minApartT = 2 * margins.across - 1e-9;
  const { cos, sin } = piece;
  const avoidST = options.avoid?.map(({ x, y }): Vec2 => [x * cos + y * sin, y * cos - x * sin]);
  const avoidedST = (s0: number, t0: number) => {
    if (!avoidST) return false;
    for (let i = 0; i < avoidST.length; i += 1) {
      if (!(Math.abs(s0 - avoidST[i][0]) >= minApartS || Math.abs(t0 - avoidST[i][1]) >= minApartT)) return true;
    }
    return false;
  };
  const fitting = (middles: readonly Vec2[]) => {
    const kept: Vec2[] = [];
    const keptS: number[] = [];
    const keptT: number[] = [];
    for (let i = 0; i < middles.length; i += 1) {
      const middle = middles[i];
      const s0 = middle[0] * cos + middle[1] * sin;
      const t0 = middle[1] * cos - middle[0] * sin;
      if (avoidedST(s0, t0)) continue;
      if (!piece.fitsAt(middle[0], middle[1], s0, t0)) continue;
      let apart = true;
      for (let k = 0; k < kept.length; k += 1) {
        if (!(Math.abs(s0 - keptS[k]) >= minApartS || Math.abs(t0 - keptT[k]) >= minApartT)) {
          apart = false;
          break;
        }
      }
      if (apart) {
        kept.push(middle);
        keptS.push(s0);
        keptT.push(t0);
      }
    }
    return kept;
  };

  const squeezedAvoid = avoidST?.map(([s, t]) => ({ x: s * squeeze, y: t }));
  const squeezed = squeezedAlong(usable, angle, squeeze);
  const placer = prepareConnectorPlacer(squeezed, {
    diameter: measures.roomWidth,
    count: asked,
    edgeMargin: margins.across,
    ...(squeezedAvoid?.length ? { avoid: squeezedAvoid, avoidRadius: 2 * margins.across } : {}),
  });
  const fittedByRaw = new Map<Vec2[], Vec2[]>();
  const spread = (count: number) => {
    if (!placer) return [];
    const raw = placer(count);
    const cached = fittedByRaw.get(raw);
    if (cached) return cached;
    const unsqueezed = raw.map(([x, y]): Vec2 => {
      const s = x / squeeze;
      return [s * cos - y * sin, s * sin + y * cos];
    });
    const kept = fitting(unsqueezed);
    fittedByRaw.set(raw, kept);
    return kept;
  };

  let best = spread(asked);
  if (best.length < asked) {
    for (const grid of grids) {
      const kept = fitting(grid);
      if (kept.length > best.length) best = kept;
    }
    // A few more than asked - a spread of four may fit where one of three did not - then fewer, while that could still
    // gain. Where nothing fitted at all, in rows and columns either, no more is tried: the face has no room for one.
    const counts = best.length ? [asked + 1, asked + 2, asked + 3, ...Array.from({ length: asked - 1 }, (_, index) => asked - 1 - index)] : [];
    for (const count of counts) {
      if (best.length >= asked || (count < asked && count <= best.length)) break;
      const kept = spread(count);
      if (kept.length > best.length) best = kept;
    }
  }
  return furthestApart(best, asked).map(([a, b]): Vec2 => [round3(a), round3(b)]);
}

/**
 * Rows and columns of snap rooms over the piece, as many as its box along and across the fins takes, laid out two ways:
 * spread evenly over the box, which fills a face with straight sides, and packed room against room about the box's
 * middle, which fits a round face where the spread ones reach over its rim. No list when the box takes no room at all.
 */
function snapGridsFromBounds(minS: number, maxS: number, minT: number, maxT: number, cos: number, sin: number, margins: ReturnType<typeof snapEdgeMargins>): Vec2[][] {
  const rows = Math.min(SNAP_GRID_MOST, Math.floor((maxS - minS + 2 * SNAP_ROOM_SLACK) / (2 * margins.along)));
  const columns = Math.min(SNAP_GRID_MOST, Math.floor((maxT - minT + 2 * SNAP_ROOM_SLACK) / (2 * margins.across)));
  if (rows < 1 || columns < 1) return [];
  const midS = (minS + maxS) / 2;
  const midT = (minT + maxT) / 2;
  const laid = (inRows: number, inColumns: number, pitchS: number, pitchT: number) => {
    const middles: Vec2[] = [];
    for (let row = 0; row < inRows; row += 1) {
      const s = midS + (row - (inRows - 1) / 2) * pitchS;
      for (let column = 0; column < inColumns; column += 1) {
        const t = midT + (column - (inColumns - 1) / 2) * pitchT;
        middles.push([s * cos - t * sin, s * sin + t * cos]);
      }
    }
    return middles;
  };
  const grids = [laid(rows, columns, (maxS - minS) / rows, (maxT - minT) / columns)];
  // Packed, with all the rows and columns the box takes and with one fewer of each: a round face is narrower than its
  // box where the outermost would lie.
  for (const inRows of new Set([rows, Math.max(1, rows - 1)])) for (const inColumns of new Set([columns, Math.max(1, columns - 1)])) {
    grids.push(laid(inRows, inColumns, 2 * margins.along, 2 * margins.across));
  }
  return grids;
}

/** `count` of these points, chosen to lie as far from each other as can be: the first, then each time the one furthest from those taken. */
function furthestApart(points: readonly Vec2[], count: number): Vec2[] {
  if (points.length <= count) return [...points];
  const taken: Vec2[] = [points[0]];
  const left = points.slice(1);
  while (taken.length < count && left.length) {
    let pick = 0;
    let far = -1;
    left.forEach((point, index) => {
      const near = Math.min(...taken.map((other) => Math.hypot(point[0] - other[0], point[1] - other[1])));
      if (near > far) {
        far = near;
        pick = index;
      }
    });
    taken.push(left.splice(pick, 1)[0]);
  }
  return taken;
}

/**
 * Where the snaps go on a piece when their spots are set by hand (Discussion #2695): at each spot whose slot's room and
 * wall lie inside the piece and clear of the spots kept before, in the order the spots were set. A spot without that
 * room is left out, never moved.
 */
export function placeSnapsAtSpots(rings: readonly SectionRing[], spots: readonly Vec2[], options: SnapMeasureOptions, angle: number): Vec2[] {
  const usable = rings.filter((ring) => ring.length >= 3);
  if (!usable.length) return [];
  const measures = snapFinMeasures(options);
  const margins = snapEdgeMargins(measures);
  const piece = prepareSnapPiece(usable, angle, margins);
  const minApartS = 2 * margins.along - 1e-9;
  const minApartT = 2 * margins.across - 1e-9;
  const { cos, sin } = piece;
  const kept: Vec2[] = [];
  const keptS: number[] = [];
  const keptT: number[] = [];
  for (const spot of spots) {
    const middle: Vec2 = [round3(spot[0]), round3(spot[1])];
    const s0 = middle[0] * cos + middle[1] * sin;
    const t0 = middle[1] * cos - middle[0] * sin;
    if (!piece.fitsAt(middle[0], middle[1], s0, t0)) continue;
    let apart = true;
    for (let k = 0; k < kept.length; k += 1) {
      if (!(Math.abs(s0 - keptS[k]) >= minApartS || Math.abs(t0 - keptT[k]) >= minApartT)) {
        apart = false;
        break;
      }
    }
    if (apart) {
      kept.push(middle);
      keptS.push(s0);
      keptT.push(t0);
    }
  }
  return kept;
}

/**
 * The outline of a snap on the plane, in the world, for the preview, as a dovetail's tongue is shown (tongueOutlines):
 * the fins' foot at the cut face and their tip above it, `rise` how far and which way they stand out of the plane.
 * `pressed` tells the view that the halves are pressed straight together, not slid along the outline.
 */
export function snapOutlines(frame: SplitPlaneFrame, position: number, middle: readonly [number, number], angle: number, options: SnapMeasureOptions): SplitTongueOutline {
  const measures = snapFinMeasures(options);
  const [s0, t0] = alongTongues(angle, middle);
  const corners = (halfS: number) => ([[-halfS, -measures.width / 2], [halfS, -measures.width / 2], [halfS, measures.width / 2], [-halfS, measures.width / 2]] as const)
    .map(([s, t]) => splitFramePoint(frame, fromTongues(angle, s0 + s, t0 + t), position));
  return {
    foot: corners(measures.foot / 2),
    top: corners(SNAP_TIP / 2),
    rise: [frame.n[0] * measures.depth, frame.n[1] * measures.depth, frame.n[2] * measures.depth],
    pressed: true,
  };
}

/*
 * Interlocking teeth (Discussion #2800): the cut seam becomes an alternating row of teeth along the long way of each
 * piece of the cut face (like a crocodile jaw for triangle teeth, or finger joints for square teeth), standing out
 * perpendicular to the cut plane by half the tooth depth on each side (total engagement = `teethDepth`) and running
 * straight through the piece's thickness across it, so halves printed flat need no supports. Each mating flank and tip
 * is offset inward by half `clearance` on each half, leaving a perpendicular gap of `clearance` everywhere along the seam.
 */

export type SplitTeethPiece = {
  /** Angle of the tooth row in the plane's frame, degrees from u towards v. */
  angle: number;
  /** Bounds along the tooth row (s) and across the thickness (t), in the rotated frame. */
  sMin: number;
  sMax: number;
  tMin: number;
  tMax: number;
  /** The row starts / ends short of the face's own end, so the wave steps back to the flat cut plane there (Discussion #2800). */
  flatStart?: boolean;
  flatEnd?: boolean;
  /** Number of full tooth cycles (each cycle has one tooth per half). */
  count: number;
  shape: SplitTeethShape;
  depth: number;
  clearance: number;
  rings: SectionRing[];
};

/** The 3D ribbon of a piece's interlocking teeth for the viewport preview: wave polylines along the front and back edges. */
export type SplitTeethRibbon = { front: Vec3[]; back: Vec3[] };

/**
 * Normal-to-cut-plane z-shift per half for a given perpendicular flank clearance: half `clearance` for square teeth
 * (at their flat tips/floors), or `(clearance / 2) * sqrt(1 + slope^2)` for triangle teeth so the perpendicular gap
 * between every pair of sloped flanks equals `clearance`.
 */
export function teethClearanceShift(pitch: number, depth: number, clearance: number, shape: SplitTeethShape) {
  if (!(clearance > 0)) return 0;
  if (shape === "square") return clearance / 2;
  const slope = pitch > 1e-9 ? (2 * depth) / pitch : 0;
  return (clearance / 2) * Math.hypot(1, slope);
}

/**
 * Smallest tooth pitch (one full cycle = two alternating teeth) that leaves printable teeth and enough engagement after
 * clearance, in mm.
 */
export function minTeethPitch(depth: number, clearance: number, shape: SplitTeethShape) {
  const base = 2 * (MIN_TOOTH_WIDTH + clearance);
  if (shape === "square") return base;
  // Keep triangle flank angle reasonable (~43°+ tip) and ensure clearance shift does not eat more than 60% of half-depth.
  let pitch = Math.max(base, depth * 0.8);
  if (clearance > 0) {
    const maxDz = (depth / 2) * 0.6;
    if (clearance / 2 >= maxDz) return Number.POSITIVE_INFINITY;
    const maxSlope = Math.sqrt((maxDz / (clearance / 2)) ** 2 - 1);
    if (maxSlope > 1e-9) pitch = Math.max(pitch, (2 * depth) / maxSlope);
  }
  return pitch;
}

/**
 * Lays out interlocking teeth along one piece of the cut face, running along its long way turned by `teethTurn`.
 * Returns null when the piece is too narrow or too short for even one tooth cycle. `teethEdge` leaves a straight stretch
 * at each end of the row, and `sLimit` keeps the teeth between two positions along the row (the part of the face where
 * both halves are tall enough for a tooth).
 */
export function placeTeethOnPiece(
  rings: readonly SectionRing[],
  options: Pick<SplitConnectorOptions, "count" | "clearance" | "teethShape" | "teethDepth" | "teethTurn"> & Partial<Pick<SplitConnectorOptions, "teethEdge">>,
  sLimit?: readonly [number, number],
): SplitTeethPiece | null {
  const usable = rings.filter((ring) => ring.length >= 3);
  if (!usable.length || !(options.teethDepth > 0)) return null;
  const angle = foldLineAngle(cutFaceLongWay([usable]) + options.teethTurn);
  let sMin = Number.POSITIVE_INFINITY;
  let sMax = Number.NEGATIVE_INFINITY;
  let tMin = Number.POSITIVE_INFINITY;
  let tMax = Number.NEGATIVE_INFINITY;
  for (const ring of usable) {
    for (const point of ring) {
      const [s, t] = alongTongues(angle, point);
      if (s < sMin) sMin = s;
      if (s > sMax) sMax = s;
      if (t < tMin) tMin = t;
      if (t > tMax) tMax = t;
    }
  }
  const width = tMax - tMin;
  if (!(width >= MIN_TEETH_THICKNESS - 1e-6)) return null;
  const minPitch = minTeethPitch(options.teethDepth, options.clearance, options.teethShape);
  if (!Number.isFinite(minPitch) || !(sMax - sMin >= minPitch - 1e-6)) return null;
  // Straight ends (Discussion #2800): the teeth start only after a toothless stretch at each end of the row - as asked
  // for, and where `sLimit` says the halves are too low for a tooth (the rim of a round part) - never leaving less than
  // one tooth cycle in between.
  const rawMin = sMin;
  const rawMax = sMax;
  const lo = sLimit ? Math.max(rawMin, sLimit[0]) : rawMin;
  const hi = sLimit ? Math.min(rawMax, sLimit[1]) : rawMax;
  if (!(hi - lo >= minPitch - 1e-6)) return null;
  // `teethEdge` counts from the face's own ends; where the limit already cuts deeper, the limit rules.
  const edge = options.teethEdge && options.teethEdge > 0 ? round3(Math.min(options.teethEdge, Math.max(0, Math.min((rawMax - rawMin - minPitch) / 2, hi - rawMin - minPitch, rawMax - lo - minPitch)))) : 0;
  sMin = Math.max(rawMin + edge, lo);
  sMax = Math.min(rawMax - edge, hi);
  const length = sMax - sMin;
  const maxCount = Math.max(1, Math.floor((length + 1e-6) / minPitch));
  let count: number;
  if (options.count > 0) {
    count = Math.min(Math.round(options.count), maxCount);
  } else {
    const targetPitch = Math.max(minPitch, (options.teethShape === "triangle" ? 2 : 2.5) * options.teethDepth);
    count = Math.round(clamp(length / targetPitch, 1, Math.min(maxCount, MAX_AUTO_TEETH)));
  }
  if (count < 1) return null;
  return {
    angle,
    sMin: round3(sMin),
    sMax: round3(sMax),
    tMin: round3(tMin),
    tMax: round3(tMax),
    ...(sMin > rawMin + 1e-3 ? { flatStart: true } : {}),
    ...(sMax < rawMax - 1e-3 ? { flatEnd: true } : {}),
    count,
    shape: options.teethShape,
    depth: options.teethDepth,
    clearance: options.clearance,
    rings: usable,
  };
}

/** Nominal 2D (s, z) dividing wave points for a toothed piece, centered at z = 0 with peak-to-valley = depth. */
export function teethWavePoints(piece: Pick<SplitTeethPiece, "sMin" | "sMax" | "count" | "shape" | "depth" | "flatStart" | "flatEnd">): Vec2[] {
  const { sMin, sMax, count, shape, depth } = piece;
  const pitch = (sMax - sMin) / count;
  const half = depth / 2;
  const points: Vec2[] = [];
  if (shape === "square" && piece.flatStart) points.push([sMin, 0]);
  if (shape === "triangle") {
    points.push([sMin, 0]);
    for (let index = 0; index < count; index += 1) {
      points.push([sMin + (index + 0.25) * pitch, half]);
      points.push([sMin + (index + 0.75) * pitch, -half]);
    }
    points.push([sMax, 0]);
    return points;
  }
  const finger = pitch / 2;
  points.push([sMin, half]);
  for (let index = 0; index < count * 2; index += 1) {
    const z = index % 2 === 0 ? half : -half;
    const nextS = sMin + (index + 1) * finger;
    points.push([nextS, z]);
    if (index + 1 < count * 2) points.push([nextS, -z]);
  }
  if (piece.flatEnd) points.push([sMax, 0]);
  return points;
}

/** World-space 3D wave ribbon for previewing a piece's interlocking teeth on the split plane. */
export function teethRibbon(frame: SplitPlaneFrame, position: number, piece: Pick<SplitTeethPiece, "angle" | "sMin" | "sMax" | "tMin" | "tMax" | "count" | "shape" | "depth" | "flatStart" | "flatEnd">): SplitTeethRibbon {
  const wave = teethWavePoints(piece);
  const atT = (t: number) => wave.map(([s, z]) => splitFramePoint(frame, fromTongues(piece.angle, s, t), position + z));
  return { front: atT(piece.tMin), back: atT(piece.tMax) };
}
