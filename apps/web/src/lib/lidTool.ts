import type { CrossSection, ManifoldToplevel, Mat4 } from "manifold-3d";
import { disposeManifold, restoreGroupedChildren, targetsToManifoldSolid, type GroupBuildResult, type RebuildStretchedGroup } from "@/lib/editorBooleans";
import { getManifoldRuntime, type ManifoldSolid } from "@/lib/editorMeshCore";
import { numberLocale, t } from "@/lib/i18n";
import { formatGapWithUnit, formatLengthWithUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { MeasurementAccuracy, WorkplaneWorkspaceSettings } from "@/types/layerling";
import { isProgramLoadErrorMessage } from "@/lib/programLoadError";
import { localizedErrorDetail } from "@/lib/userErrors";
import { CLONED_ID_END, createLocalId, localIdBase } from "@/lib/localIds";
import { DEFAULT_SNAP_FIT_THICKNESS } from "@/lib/snapFit";
import { DEFAULT_LID_DRAW_CLAMP, DRAW_LATCH_EMBED, DRAW_LATCH_TABS_OVERLAP, DRAW_LATCH_TAB_HEIGHT, DRAW_LATCH_TAB_WIDTH, MAX_LID_DRAW_CLAMP, MIN_LID_DRAW_CLAMP, lidDrawLatchMeasures, lidDrawLatchSections } from "@/lib/lidDrawLatch";
import { DEFAULT_LID_HINGE_DOT_REACH, LID_HINGE_DOT_WALL_GAP, lidHingeDotChoices, lidHingeDotHollows, lidHingeDotLow, lidHingeDotParts, lidHingeDotRadius, lidHingeDotRoom, MIN_LID_HINGE_DOT_REACH, normalizeLidHingeDotReach, type LidHingeDots } from "@/lib/lidHingeDots";
import { DEFAULT_LID_HOOK_LENGTH, MAX_LID_HOOK_LENGTH, MIN_LID_HOOK_LENGTH, lidHookClaspMeasures, lidHookClaspSection } from "@/lib/lidHookClasp";
import { DEFAULT_LID_TURN_LENGTH, MAX_LID_TURN_LENGTH, MIN_LID_TURN_LENGTH, lidTurnButtonLedge, lidTurnButtonMeasures } from "@/lib/lidTurnButton";
import { DEFAULT_LID_LATCH_GRIP, DEFAULT_LID_LATCH_WIDTH, MAX_LID_LATCHES, MAX_LID_LATCH_GRIP, MAX_LID_LATCH_WIDTH, MIN_LID_LATCH_GRIP, MIN_LID_LATCH_WIDTH, lidLatchClipProfile, lidLatchInPlaceMeasures, lidLatchInPlaceParts, lidLatchMeasures, type LidLatchMeasures } from "@/lib/lidLatch";
import { DEFAULT_LID_GASKET_DEPTH, DEFAULT_LID_GASKET_RISE, DEFAULT_LID_GASKET_WIDTH, MAX_LID_GASKET_DEPTH, MAX_LID_GASKET_RISE, MAX_LID_GASKET_WIDTH, MIN_LID_GASKET_DEPTH, MIN_LID_GASKET_RISE, MIN_LID_GASKET_WIDTH, lidGasketRing, lidGasketSolids, type LidGasketSolids } from "@/lib/lidGasket";
import { HINGE_PIN_GRIP, HINGE_PIN_GRIP_SHARE, HINGE_TEARDROP_WALL, filamentPinGrip } from "@/lib/hingeGeometry";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { magnetPocketWidest, normalizeMagnetPocketShape, type MagnetPocketShape } from "@/lib/magnetPocket";
import { printerPlayStart } from "@/lib/printerPlay";
import { DEFAULT_SHELL_STACK_HEIGHT, SHELL_STACK_FOOT_CHAMFER, SHELL_STACK_MIN_HEIGHT, SHELL_STACK_PLAY } from "@/lib/shellStackLimits";
import { displayShapeName, keepDefaultName, makeShapeFromAsset, sceneShape } from "@/lib/shapeCatalog";
import { roundSideCount } from "@/lib/roundSideCount";
import { tubeProfilesOf } from "@/lib/tubeProfile";
import { screwBossSize } from "@/lib/screwBoss";
import { screwHoleFields } from "@/lib/screwHoleSizes";
import { canonicalizeShape, isNonSolidShape, shapeDepth, shapeHasShapeDeform, shapeWidth, shellRebuildEntry, shellSizingBody } from "@/lib/workplaneShapes";
import { textLetterSize, textLetterSizePatch } from "@/lib/nameTag";
import { MAX_TEXT_SPACING, MIN_TEXT_SPACING } from "@/lib/textGeometry";
import { noteManifoldFault } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A lid for a body that is open at the top (#1009): a box hollowed with its top open, a pot, a tray. The body is cut just
 * below its rim; the outline of that cut is the body seen from above, the empty part inside it the opening. From these:
 * - plug: a plate as large as the body with a lip below it that goes into the opening, the gap smaller all round;
 * - cap: a plate a wall wider than the body with a rim below it that goes over the outside, the gap larger all round;
 * - both: the lip of the plug and the rim of the cap on one plate, so the body's wall sits in a groove between them (#1062);
 * - flat: only the plate, as large as the body, to glue on or lay on top;
 * - screw: like a jar (Discussion #1393), for a round body: a thread on the outside of its top, grouped with it, and a
 *   cap whose rim has the matching thread inside, the gap all round (see `screwPlan`); or a standard bottle's or jar's
 *   thread (`LID_THREAD_STANDARD_SPECS`), whose cap fits that bottle, the body getting the neck's thread only if it is
 *   one (`lidNeckFit`); with a flush base (Discussion #2148) the body is widened below the cap to the cap's width, so
 *   the two close flush (see `flushBaseSolid`);
 * - screwIn: the other way round (Discussion #1432), for a round body with a round opening: the same thread standing in
 *   from the wall inside the opening, grouped with the body, and a plate as large as the body with a threaded plug
 *   below it that screws into it, the gap all round (see `screwInPlan`); open through (Discussion #2519), the plug's
 *   hole goes on through the plate, so the lid is a threaded ring: on the end of a second tube, the two screw together
 *   end to end and stay open all the way through;
 * - bayonet: a twist lock (Discussion #1424), for a round body too: lugs standing out of the outside of its top, grouped
 *   with it, and a cap with an L-shaped slot inside its rim for each, pushed down over them and turned to lock, where a
 *   rib behind each lug makes it click (see `bayonetPlan`);
 * - bayonetIn: the other way round (Discussion #3267), for a round body with a round opening: the lugs stand in from the
 *   wall inside the opening, grouped with the body, whose outside stays as it is, and the lid is a plate as large as the
 *   body with a plug below it that has the L-shaped slots round its outside (see `bayonetInPlan`).
 * - slide: a plate that slides in through one wall of a box (Discussion #1443), like a wooden pencil box's: its edges are
 *   tongues that run in grooves in the other three walls, and the wall it slides in through is cut down to its
 *   underside, so it goes in over that wall; its end then fills the cut, flush with that wall's outside, and its top is
 *   flush with the rim (see `slidePlan`). With a frame, the lid sits lower, the walls keep their full height round it,
 *   and it slides in through a slot in that wall instead (Discussion #1443).
 * - slideOver: a roof that slides on over the outside of a box (asked in the drucktipps3d.de forum, for a box on a
 *   bicycle's rack): a plate as large as the body and a wall more all round, with a skirt down the outside of the two
 *   walls it slides along and of the wall it slides in from, and at the foot of each side skirt a tongue that runs in a
 *   groove in the outside of that wall. It cannot lift off, and rain runs off it: no groove or cut lies open at the top
 *   (see `slideOverPlan`).
 * A screw or bayonet cap can have a tether (asked in the Layerling User Group on Facebook), so it stays with the body
 * when it is off, as a drinks bottle's cap does: two open rings joined by a strap, printed flat beside the cap, one
 * turning round the cap under a collar, the other round the body below the cap on a bead (see `tetherPlan`).
 * Either cap can be a flip-top, as on a bottle of shampoo or ketchup: the cap stays on, and a flap in its plate opens a
 * round opening to pour from (see `flipTopPlan`).
 * With magnets, the lid holds by four round magnets in the corners: a pocket for each in the body's rim and one facing
 * it in the lid's plate. A wall too thin for a pocket gets a post in that corner, from the bottom up to the rim, which
 * the lid's lip then goes round.
 * The pockets are round, or six-sided (`magnetShape`, Discussion #2963) with room for glue in their corners.
 * With screws in the corners (Discussion #1938), the lid is screwed down instead: the same four places and posts, each
 * with a hole from the rim down for a heat-set insert or for a screw driven straight into the plastic, and a hole through
 * the lid's plate above it, countersunk for the screw's head or plain (see `cornerScrewPlan`).
 * With `twoCorners` (Discussion #2329), the magnets or screws go only into the two corners on the side the lid opens at:
 * opposite the hinge, or the front without one. Screws there go with a hinge outside the back wall, which holds the lid's
 * other side; magnets there go with a flush hinge too (Discussion #3093), whose knuckles take the corners at its own side.
 * With click bumps (#1234), small round bumps on the lip's outer face (a cap: its rim's inner face) snap into dimples cut
 * into the body's wall at the same places; how far they reach into it is a setting (#1220): less for a small box or a
 * stiff lip, more for a firmer click. A handle (#1230) is a pull tab on the plate's front edge, or a finger notch in
 * the body's front wall below the lid's edge: the front, or the side opposite the hinge. Without a hinge, `notches`
 * (Discussion #2378) gives a tight lid two finger notches, at the front and the back, or four, one on every side.
 * With latches (`latches`), clips like those on a camera battery box hold the lid down on the side it opens at (the front,
 * or the side opposite the hinge), and on the back too without a hinge (`latchBack`), and on the left and right sides
 * too without a hinge (`latchSides`, Discussion #2401): the body gets a pin between two
 * cheeks just below its rim, the lid a pin between two cheeks hanging from a nose at its plate's edge, and a clip snaps
 * over both (see `lidLatch.ts`). The clips lie beside the lid, on their side, as they print; with `latchInPlace`
 * (Discussion #2047) each clip is printed on its pin on the lid instead, closed as on the box with room to turn, its
 * socket on that pin a closed ring.
 * With a gasket, a groove runs all round in the body's rim, and a ring for it lies beside the lid, a part of its own to
 * print in a soft filament: it stands a little out of the groove, and the lid presses it down (see `lidGasket.ts`).
 * With a hinge, the lid swings open about an axis along a straight side of the body (the back, or the side picked), flush
 * with the lid's top, behind that side (outside) or in its wall (flush, see `LidHingeStyle`); or, as a pivot lid, it lies
 * in the opening and turns on two pins through the side walls. Outside and flush: knuckles
 * take turns along it, the outer ones the body's, those between the lid's, a gap apart, and a pin goes through them all
 * (a piece of filament, or a pin printed apart). The pin sits tight in the body's holes (a pivot lid's: in the side
 * walls) and turns in the lid's, which alone have its play (#1220): with the play in every hole, a piece of filament slid
 * out. A printed pin has a little more room in the body's holes than filament, or it would not go in at all. The body's knuckles stand out from its back wall on a 45 degree slope, so the body prints upright without
 * support; the lid's lie on the plate when it is printed turned over. A flush hinge can have end plugs (Discussion #1387):
 * the last few millimetres of the pin's hole at each end are a square pocket, and a square plug in each, its outer end
 * cut to the body's outline, closes the hole flush with the outside, so the pin is hidden and cannot slide out. On a box
 * with rounded corners a flush hinge's end knuckles run on into the corners, with end plugs or without, and the pin's
 * hole ends in the corners' round faces.
 * An opening that goes right through the body (Discussion #1988: a round box with a tube standing in its middle, open
 * at both ends) is no room to close: with `leaveOpenings` the lid's plate has the same opening over it, and the lip goes
 * round the tube rather than into it (see `throughOpenings`).
 * The lid comes out as a body of its own beside the one it closes, turned over with its plate on the plate, ready to
 * print. Everything is worked out with Manifold, in a frame where z is up (the scene's y).
 */

export type LidType = "plug" | "cap" | "both" | "flat" | "screw" | "screwIn" | "bayonet" | "bayonetIn" | "slide" | "slideOver";

/**
 * The side of the body a hinge goes along, or a slide-in lid slides in through, as seen in the starting view (the back
 * faces away, -z).
 */
export type LidHingeSide = "back" | "right" | "front" | "left";

/**
 * Where the hinge sits: `outside` behind the back wall (the lid opens all the way), `flush` in the back wall (the box
 * keeps its size; each part notched round the other's knuckles), or `pivot`: the lid lies in the opening and turns on
 * two pins through the side walls, held up by a ledge inside.
 */
export type LidHingeStyle = "outside" | "flush" | "pivot";

/**
 * A handle on the side the lid opens at (the front, or the side opposite the hinge): `tab` a pull tab on the plate's edge,
 * as thick as the plate; `notch` a finger recess in the body's outer wall just below the lid's edge.
 */
export type LidHandle = "none" | "tab" | "notch";
/** How many finger notches: one at the front, two at the front and the back, or four, one on every side. */
export type LidNotchCount = 1 | 2 | 4;
/** How the top rim of a screw or bayonet cap ends: square, rounded or chamfered (Discussion #1426). */
export type LidTopEdge = "square" | "round" | "chamfer";

/**
 * The kind of lid; the plate's thickness, the gap per side, how deep the lip or rim reaches down and how thick its wall
 * is, in mm. With `magnets`, pockets for four round magnets of that diameter and height, with `magnetGap` of play per
 * side (a little to press them in, more to glue them), round or six-sided (`magnetShape`). With `cornerScrews`, four screws of `cornerScrewSize` instead,
 * into heat-set inserts or straight into the plastic (`cornerScrewFastener`), their heads countersunk in the lid or lying
 * on it (`cornerScrewHead`). With `hinge`, a hinge along the `hingeSide` (the back unless
 * another is picked) for a pin of `hingePin` mm, `hingeGap` between its knuckles, `hingeKnuckles` of them (0: as many as
 * suit its length), and the pin printed apart with `hingePrintPin`. `hingePinPlay` is the pin's play per side in the
 * lid's holes, where it turns; in the body's it sits tight (hingePinGrip). With `hingeTeardrop` (the default) the pin's
 * holes have a point on top as each part is printed, so they do not droop. With `hingeEndPlugs`, a flush hinge's pin hole
 * ends in a square pocket at each end, for a plug that closes it flush with the body's outside; the pin is shorter by them.
 * With `hingeSnap` (Discussion #1969), an outside hinge's pin is printed on the body's knuckles and the lid's knuckles are
 * open clips that snap onto it, as on the hinge shape's snap style: the lid comes off and goes back on without a pin.
 * With `hingeDots` (Discussion #2924), an outside hinge has no pin at all: two half-round dots on the body's outer parts
 * click into hollows in the ends of the lid's part between them, for small boxes (see lidHingeDots.ts). `hingeDotReach`
 * is how far each reaches in past the gap, 0 for as far as suits the body, and `hingePinPlay` the hollows' play round them.
 * With `clickBumps`, bumps on the lip or rim and dimples for them in the body, so the lid clicks into place, each reaching
 * `clickBumpHeight` into the body's wall past the gap; `handle` a pull tab or a finger notch.
 * A screw lid's thread climbs `threadPitch` mm a turn and goes `threadTurns` times round: that is how far its cap's rim
 * reaches down. With a `threadOffset` above 0 the own thread starts that many mm lower (Discussion #1594): the wall stands
 * plain above it, and the cap's rim reaches down the offset further, as far as the thread's end. The gap is then the
 * thread's room per side, measured across the radius as a nut's clearance is (on the
 * 45 degree flanks that leaves about 0.7 of it), and the wall what the cap's rim keeps outside the thread. With a
 * `threadStandard` other than `own`, the thread is that standard's and pitch and turns do not count; the gap is then the
 * room all round the thread, square to its faces as well, and the body gets the thread only if its top is that
 * standard's neck (`lidNeckFit`): otherwise the cap is made alone. A standard's thread has its place on its neck, so
 * `threadOffset` does not count with it. The screw-in lid takes the same thread, on a plug that reaches as far down
 * into the opening, the offset included; its wall is the plug's, inside its thread, SCREW_MIN_WALL at least.
 * A bayonet lid has `bayonetLugs` lugs round the body's top, and its cap's rim reaches `bayonetDepth` down. The gap is the
 * room per side across the radius, round the lugs and along the body's wall; `bayonetAxialGap` is the room along the
 * axis between the lugs' undersides and the ledge of the cap under them, how far the locked cap lifts before it holds;
 * `bayonetDetent` how far the rib behind each locked lug reaches past the gap (0: none). The wall is the cap's rim's.
 * The bayonet lid inside the opening takes the same; its wall is the plug's, inside its slots, BAYONET_MIN_WALL at least.
 * A slide-in lid slides in through the `slideSide` wall, the front unless another is picked; its gap is the play per side
 * in the grooves and in the cut it slides in through, its thickness the plate's, and depth and wall do not count. Its
 * click bumps are one bump under its end at that wall, which clicks past the wall's inner edge, and its finger notch is
 * a row of grooves across its top there, for a thumb. With `slideFrame` above 0, the lid's top sits that many mm below the
 * rim, the walls standing their full height round it as a frame, and the wall it slides in through keeps its full height
 * above a slot the lid passes through, rather than being cut down (Discussion #1443). With `clickBumps` and `slideStops`,
 * two more bumps under its far end hold it at every wall across its way, a compartment further open each (#3000); with
 * `slideStopBumps` `one`, a single bump there clicks over each of them and over the wall it slides in through last, and
 * `slideStopHeight` is how far these bumps reach, softer than the one that keeps the lid shut.
 * `bayonetTurn` is how far the cap turns to lock, in degrees: 0 leaves it to the lugs (the function `bayonetTurn`), a
 * turn set by hand is held to what fits round the body (`bayonetPlan`).
 * With `flushBase`, a screw lid's body is widened below the cap to the cap's width (Discussion #2148): a ring from the
 * body's foot up to the gap under the cap's rim, grouped with the body as its thread is, so cap and body close flush.
 * With `openThrough`, a screw-in lid's plug is a ring whose hole goes on through the plate (Discussion #2519): a threaded
 * ring rather than a lid, for tubes that screw together end to end. It needs a plug wide enough to be hollow.
 * With `tether`, a screw or bayonet cap comes with a tether that keeps it on the body (see `tetherPlan`).
 * With `flipTop`, a screw or bayonet cap's plate has a round opening `flipTopOpening` mm across, closed by a flap printed
 * in it, the gap round it, and joined to the plate by a thin strip that bends as a hinge.
 * `latches` is how many latches go on the side the lid opens at, 0 for none, spread evenly along its straight stretch;
 * with `latchBack` as many on the side opposite it, without a hinge. `latchSides` is how many go on each of the left and
 * right sides, without a hinge, 0 for none (Discussion #2401). `latchWidth` is the clip's width, `latchGrip` how
 * much narrower its sockets open than the pins.
 * `topEdge` rounds or chamfers the outer top rim of a screw or bayonet cap by `topEdgeSize` mm, at most the plate's
 * thickness (Discussion #1426): the cap is one mesh with its thread, far too many triangles for the edge tool afterwards.
 * `gripNotches` gives a screw or bayonet cap that many finger notches round its rim (Discussion #2777), 0 for none, each
 * `gripWidth` mm wide and `gripDepth` mm deep, so it is easier to take hold of and turn (see `lidGripPlan`).
 * With `gasket`, the body's rim has a groove `gasketWidth` wide and `gasketDepth` deep all round, and a ring to print in a
 * soft filament goes into it, standing `gasketRise` out of it until the lid presses it down. A wall too thin for the
 * groove is thickened inwards round the rim.
 * With `leaveOpenings` (the default), an opening that goes right through the body stays open in the lid as well
 * (Discussion #1988), as long as the body has another opening for the lid to close.
 */
export type LidOptions = {
  type: LidType;
  thickness: number;
  gap: number;
  depth: number;
  wall: number;
  magnets: boolean;
  magnetDiameter: number;
  magnetHeight: number;
  magnetGap: number;
  /** Round pockets, or six-sided ones whose corners leave room for the glue (Discussion #2963). */
  magnetShape: MagnetPocketShape;
  cornerScrews: boolean;
  cornerScrewSize: LidCornerScrewSize;
  cornerScrewFastener: LidCornerScrewFastener;
  cornerScrewHead: LidCornerScrewHead;
  /** Magnets or screws only in the two corners on the side the lid opens at (Discussion #2329). */
  twoCorners: boolean;
  hinge: boolean;
  hingePin: number;
  hingeGap: number;
  hingePinPlay: number;
  hingeKnuckles: number;
  hingePrintPin: boolean;
  hingeSide: LidHingeSide;
  hingeTeardrop: boolean;
  hingeStyle: LidHingeStyle;
  hingeEndPlugs: boolean;
  /** A flush hinge: the wall it sits in is thickened inwards to the knuckles' depth, floor to rim (Discussion #2310). */
  hingeWallFill: boolean;
  /** An outside hinge: the pin grows out of the body's knuckles and the lid's knuckles snap onto it (Discussion #1969). */
  hingeSnap: boolean;
  /** An outside hinge without a pin: two dots on the body's outer parts click into hollows in the lid's (Discussion #2924). */
  hingeDots: boolean;
  /** How far those dots reach into the lid's part past the gap, in mm; 0 for as far as suits the body. */
  hingeDotReach: number;
  clickBumps: boolean;
  clickBumpHeight: number;
  /**
   * Which walls the click bumps of a lip go against (Discussion #2378): `all`, every side of every compartment, or
   * `dividers`, only the walls between two compartments, which leaves the outer walls free. A box with one opening has no
   * dividers and gets them all round either way, and so does a cap, whose rim goes round the outside.
   */
  clickBumpsOn: LidClickBumpsOn;
  /** Whether a slide-in lid with click bumps also clicks at every divider across its way (Discussion #3000, `slideStopPlan`). */
  slideStops: boolean;
  /**
   * How many bumps those stops take on a line: `two`, with the divider between them where the lid stops, or `one`, which
   * clicks over each divider and wears it less. One bump also stops the lid before it comes out of a box without dividers.
   */
  slideStopBumps: LidSlideStopBumps;
  /** How far the bumps of those stops reach past the gap, in mm; null for as far as the one at the slide-in end (`clickBumpHeight`). */
  slideStopHeight: number | null;
  handle: LidHandle;
  /** How many finger notches a lid without a hinge gets (Discussion #2378): front; front and back; or every side. */
  notches: LidNotchCount;
  threadPitch: number;
  threadTurns: number;
  threadOffset: number;
  threadStandard: LidThreadStandard;
  flushBase: boolean;
  /** A screw-in lid's plug hollow right through its plate (Discussion #2519): a threaded ring, open all the way through. */
  openThrough: boolean;
  bayonetLugs: number;
  bayonetDepth: number;
  bayonetAxialGap: number;
  bayonetDetent: number;
  bayonetTurn: number;
  tether: boolean;
  flipTop: boolean;
  flipTopOpening: number;
  topEdge: LidTopEdge;
  topEdgeSize: number;
  /** How many finger notches go round a screw or bayonet cap's rim (Discussion #2777), 0 for none; how wide and deep. */
  gripNotches: number;
  gripWidth: number;
  gripDepth: number;
  slideSide: LidHingeSide;
  slideFrame: number;
  latches: number;
  latchBack: boolean;
  latchSides: number;
  latchWidth: number;
  latchGrip: number;
  /**
   * Whether the clips are printed in place on the lid's pins (Discussion #2047) rather than beside the lid: each clip
   * stands on the lid as it closes, its socket round the lid's pin a closed ring with room to turn, so it cannot come
   * off. Only for clips on a lid that prints turned over (not a stacking top, which prints upright).
   */
  latchInPlace: boolean;
  /**
   * The latches' kind (Discussion #1587): `clip`, the camera-battery-box clips; `slider`, a slide latch as on a tool case:
   * a rail on the body's wall below the rim, a slider in it in front of a nose hanging from the lid's plate, its tongue
   * slid sideways into a pocket in the nose to hold the lid down, and slid back to let it go; `bolt`, a barrel bolt as on
   * a door, printed in place in a tube along the body's wall below the rim, slid sideways by its knob into a keeper
   * hanging from the lid, the knob tipped forward into a notch at either end to keep it there; `snap`, a snap-fit hook
   * as in the shape library (Discussion #2047), printed with the lid: it hangs from a nose at the plate's edge in front
   * of the wall and its barb clicks under a catch on the body's wall below the rim. A tab at its foot pulls it off again;
   * `draw`, a draw latch (over-centre toggle latch) as on a tool case, printed in place on the box (see lidDrawLatch.ts):
   * a lever on a pin between two cheeks below the rim, and a link from it whose hook goes over a pin at the lid's edge;
   * pushed down past dead centre, the lever pulls the lid down and stays shut; `turn`, a turn button as on a cupboard
   * door (see lidTurnButton.ts): a bar on a pin on a ledge just below the rim, printed in place, turned a quarter turn
   * over the lid's edge to hold it and back to let it go, a small detent keeping it where it is; `hook`, a hook clasp as on
   * an old jewellery box (Discussion #2348, see lidHookClasp.ts): a flat hook on a pin on a boss below the rim, printed in
   * place, swung up so the slot near its top goes round a stud on a nose hanging from the lid's edge, and to the left to
   * let it go.
   */
  latchStyle: LidLatchStyle;
  /** For turn buttons: the bar's length from end to end, in mm. */
  turnLength: number;
  /** For hook clasps: from the hook's pin up to the lid's stud, in mm. */
  hookLength: number;
  /** For draw latches: how much the link gives when the lever is shut, in mm, which pulls the lid down; `latchWidth` wide. */
  drawClamp: number;
  /** For snap hooks: how far the barb reaches under the catch, in mm; the hooks are `latchWidth` wide. */
  snapUndercut: number;
  /** The bolt's diameter, its play per side in the tube and how far it goes into the keeper, in mm (it slides 2 mm more). */
  boltDiameter: number;
  boltPlay: number;
  boltTravel: number;
  /** The slider's width along the wall and its play per side in the rail, in mm. */
  sliderWidth: number;
  sliderPlay: number;
  /** A text cut into the slider's front over an arrow pointing the way it opens, "OPEN" to begin with; empty for none. */
  latchLabel: string;
  stackTop: boolean;
  /**
   * A stacking top without the solid foot under it (Issue #3297): the lid's underside is that of the same lid without a
   * stacking top, so it takes less material and no room in the box, and is printed upright with supports.
   */
  stackNoFoot: boolean;
  /** A groove in the body's rim and a soft ring for it, so the closed box keeps water out (see lidGasket.ts). */
  gasket: boolean;
  /** The groove's width and depth, and how far the ring stands out of it before the lid presses it down, in mm. */
  gasketWidth: number;
  gasketDepth: number;
  gasketRise: number;
  leaveOpenings: boolean;
  /**
   * Where each compartment's label is cut into the lid: `outside` into the plate's top, `inside` into its underside over
   * the compartment; `none` for no labels. Cut in, never raised: the lid lies flat as it prints and stacks as before.
   */
  labelSide: LidLabelSide;
  /**
   * Which way the labels read, turned anticlockwise by this many degrees: 0, 90, 180 or 270. Looking at the face they are
   * cut into, outside on the closed box from above, inside on the lid opened over the back, as one hinged there opens
   * (and as it is turned over to print, before a lid hinged at the back or the front is laid half round): 0 reads from
   * the front as before, 90 from the right, 180 from the back, 270 from the left. Turned across, a label takes the
   * compartment's depth for its length and its width for its height.
   */
  labelTurn: LidLabelTurn;
  /**
   * How tall the labels' capitals stand, in mm, 1 to 30; 0 (the default) for as large as each compartment allows, as
   * before. A size too large for a compartment is made as small as fits it there.
   */
  labelSize: number;
  /** Room between the labels' letters on top of the font's own, in per cent of the letter size, -50 to 300 (the text shape's spacing). */
  labelSpacing: number;
  /** The labels, one for each compartment in `lidRooms` order (rows from the back, each from the left); empty for none. */
  labels: string[];
  /**
   * Whether Make lid moves the box, the new lid and their loose parts together into the middle of the plate the box
   * stands on (Discussion #2308), so a lid laid beside a box near the plate's edge does not reach past it. Only where
   * the lid is made the first time: one made again lies where the old one lay.
   */
  centreOnPlate: boolean;
  /**
   * Whether the lid is set on the box as it closes it, to see the fit, rather than laid beside it as it prints
   * (Discussion #3069). What prints loose stays beside the box; a cap that does not fit the body lies beside it too.
   */
  placeOnBox: boolean;
  /**
   * Whether the lid is split into several lids over the dividers of a box with compartments (asked in the drucktipps3d.de
   * forum): `none` one lid over the whole opening, `each` one lid for each compartment of the row, `custom` as many lids
   * as `splitCounts` has numbers, each over that many compartments of the row. The row runs along the side with the
   * hinge (left to right with the hinge at the back or the front, or without one; from the back to the front with it on
   * the left or the right); see `splitLidForStandingSolid`. `doors` splits it in two in the middle, as double doors
   * (Discussion #2907): each half has its own hinge on its outer side - on the left and the right with `hingeSide` left
   * or right, at the back and the front with it at the back or the front - so they open to both sides, and they meet in
   * the middle, over a divider there if the box has one near it. Magnets in the two corners each half opens at
   * (`twoCorners`) keep them shut; see `lidDoorsCut`.
   */
  split: LidSplit;
  /** With `split` `custom`: how many compartments of the row each lid goes over, in the row's order, e.g. [2, 1]. */
  splitCounts: number[];
};

/** Which walls a lip's click bumps go against (see `LidOptions.clickBumpsOn`). */
export type LidClickBumpsOn = "all" | "dividers";
export const LID_CLICK_BUMPS_ON: readonly LidClickBumpsOn[] = ["all", "dividers"];
/** How many bumps the stops of a slide-in lid take on a line (see `LidOptions.slideStopBumps`). */
export type LidSlideStopBumps = "two" | "one";
export const LID_SLIDE_STOP_BUMPS: readonly LidSlideStopBumps[] = ["two", "one"];
/** The step in mm in which `dividers` looks from a bump's place through the wall for another compartment. */
const DIVIDER_STEP = 0.2;
/** How far to each side of a bump's place `dividers` looks as well, in mm, past a divider running on behind the wall. */
const DIVIDER_LOOKS = [1.5, 3, 5];

/** How a lid is split over the compartments of a box (see `LidOptions.split`). */
export type LidSplit = "none" | "each" | "custom" | "doors";
export const LID_SPLITS: readonly LidSplit[] = ["none", "each", "custom", "doors"];
/**
 * How far from the box's middle a divider may be for double doors to meet over it rather than over the open middle, as a
 * share of the box's length across the doors (`lidDoorsCut`).
 */
export const LID_DOORS_DIVIDER_REACH = 0.15;
/** How thick the seam is that closes a split lid's piece along its cut, in mm (`splitLidForStandingSolid`). */
const SPLIT_SEAM = 0.05;

/** The most lids one lid is split into, and so the most numbers in `splitCounts`. */
export const MAX_LID_SPLIT_LIDS = 32;
/**
 * The room between two lids split over a divider, in mm: twice the gap per side, and at least this much, so the plates
 * neither touch nor print as one. Each lid rests on its half of the divider, less half of this.
 */
export const MIN_LID_SPLIT_GAP = 0.4;

/** The screws in the corners (Discussion #1938): metric sizes there are heat-set inserts for. */
export const LID_CORNER_SCREW_SIZES = ["M2", "M2.5", "M3", "M4", "M5"] as const;
export type LidCornerScrewSize = (typeof LID_CORNER_SCREW_SIZES)[number];
/** What a corner screw holds in: a heat-set insert melted into the post, or the post's plastic itself. */
export type LidCornerScrewFastener = "insert" | "selfTapping";
export const LID_CORNER_SCREW_FASTENERS: readonly LidCornerScrewFastener[] = ["insert", "selfTapping"];
/** The hole in the lid: countersunk at 90 degrees so the head lies flush, or plain for a head that lies on the lid. */
export type LidCornerScrewHead = "countersunk" | "flat";
export const LID_CORNER_SCREW_HEADS: readonly LidCornerScrewHead[] = ["countersunk", "flat"];

export type LidLabelSide = "none" | "outside" | "inside";
export const LID_LABEL_SIDES: readonly LidLabelSide[] = ["none", "outside", "inside"];
/** Which way a lid's labels read (see `LidOptions.labelTurn`). */
export type LidLabelTurn = 0 | 90 | 180 | 270;
export const LID_LABEL_TURNS: readonly LidLabelTurn[] = [0, 90, 180, 270];
/** The least and the most a lid's labels' capitals stand tall where their size is set, in mm (0 is automatic). */
export const MIN_LID_LABEL_SIZE = 1;
export const MAX_LID_LABEL_SIZE = 30;
export const MAX_LID_LABELS = 64;
export const MAX_LID_LABEL_LENGTH = 24;
/** How deep a label is cut into the plate, in mm, and how much of the plate it leaves at least. */
export const LID_LABEL_DEPTH = 0.6;
const LID_LABEL_KEEP = 0.4;
/** How far a label stays from the edge of its compartment, in mm. */
const LID_LABEL_MARGIN = 1.5;
/** A compartment smaller than this, in mm², is none: a sliver between two walls. */
const MIN_LID_ROOM_AREA = 4;
export type LidLatchStyle = "clip" | "slider" | "bolt" | "snap" | "draw" | "turn" | "hook";
export const LID_LATCH_STYLES: readonly LidLatchStyle[] = ["clip", "slider", "bolt", "snap", "draw", "turn", "hook"];
/** How far a snap hook's barb reaches under its catch, in mm (Discussion #2047): more holds firmer and bends the arm more. */
export const DEFAULT_LID_SNAP_UNDERCUT = 1;
export const MIN_LID_SNAP_UNDERCUT = 0.4;
export const MAX_LID_SNAP_UNDERCUT = 2.5;
export const MIN_LID_BOLT_DIAMETER = 5;
export const MAX_LID_BOLT_DIAMETER = 10;
export const MIN_LID_BOLT_PLAY = 0.15;
export const MAX_LID_BOLT_PLAY = 0.5;
/** Wall left between the tip of a bolt latch's teardrop bore and the outside of its tube or keeper (Discussion #2438). */
export const LID_BOLT_TEAR_WALL = 1.2;

/** The outside radius of a bolt latch's tube: the bore (bolt and play) and 1.6 mm of wall round it. */
export function lidBoltTubeRadius(boltDiameter: number, boltPlay: number) {
  return boltDiameter / 2 + boltPlay + 1.6;
}

/**
 * The tip of a teardrop round a bore of `radius`: its 45 degree roof meets `radius` times the square root of 2 from the
 * axis. Where that comes nearer than LID_BOLT_TEAR_WALL to the outside, the tip is cut off flat, `halfWidth` either side
 * of the middle - a short flat roof bridges, and the wall stays whole (#2438). The outside is a flat face `outer` from
 * the axis, or with `round` a cylinder of radius `outer` about it: then the flat roof's corners keep the wall too.
 */
export function lidBoltTearTip(radius: number, outer: number, round = false) {
  const full = radius * Math.SQRT2;
  const inner = outer - LID_BOLT_TEAR_WALL;
  if (full <= inner) return { height: full, halfWidth: 0 };
  // Round outside: the corner (full - height, height) lies on the circle of radius `inner` - but never below the bore's
  // own top, which would hang round there; for the largest bolts that leaves the corners down to 1.15 mm.
  const height = round ? Math.max(radius, (full + Math.sqrt(Math.max(0, 2 * inner * inner - full * full))) / 2) : inner;
  return { height, halfWidth: full - height };
}
export const MIN_LID_BOLT_TRAVEL = 3;
export const MAX_LID_BOLT_TRAVEL = 8;
export const MIN_LID_SLIDER_WIDTH = 16;
export const MAX_LID_SLIDER_WIDTH = 40;
export const MIN_LID_SLIDER_PLAY = 0.15;
export const MAX_LID_SLIDER_PLAY = 0.5;
export const MAX_LID_LATCH_LABEL = 12;

export const LID_TYPES: readonly LidType[] = ["plug", "cap", "both", "flat", "screw", "screwIn", "bayonet", "bayonetIn", "slide", "slideOver"];
export const LID_DEFAULTS: LidOptions = {
  type: "plug", thickness: 2, gap: 0.2, depth: 4, wall: 1.6, magnets: false, magnetDiameter: 6, magnetHeight: 2, magnetGap: 0.1, magnetShape: "round",
  cornerScrews: false, cornerScrewSize: "M3", cornerScrewFastener: "insert", cornerScrewHead: "countersunk", twoCorners: false,
  hinge: false, hingePin: 1.75, hingeGap: 0.3, hingePinPlay: 0.2, hingeKnuckles: 0, hingePrintPin: false, hingeSide: "back", hingeTeardrop: true, hingeStyle: "outside", hingeEndPlugs: false, hingeWallFill: false, hingeSnap: false, hingeDots: false, hingeDotReach: DEFAULT_LID_HINGE_DOT_REACH,
  clickBumps: false, clickBumpHeight: 0.4, clickBumpsOn: "all", slideStops: false, slideStopBumps: "two", slideStopHeight: null, handle: "none", notches: 1, threadPitch: 3, threadTurns: 2, threadOffset: 0, threadStandard: "own", flushBase: false, openThrough: false,
  bayonetLugs: 3, bayonetDepth: 8, bayonetAxialGap: 0.3, bayonetDetent: 0.3, bayonetTurn: 0, tether: false,
  flipTop: false, flipTopOpening: 8, topEdge: "square", topEdgeSize: 1, gripNotches: 0, gripWidth: 8, gripDepth: 1.5, slideSide: "front", slideFrame: 0,
  latches: 0, latchBack: false, latchSides: 0, latchWidth: DEFAULT_LID_LATCH_WIDTH, latchGrip: DEFAULT_LID_LATCH_GRIP, latchInPlace: false,
  latchStyle: "clip", turnLength: DEFAULT_LID_TURN_LENGTH, hookLength: DEFAULT_LID_HOOK_LENGTH, drawClamp: DEFAULT_LID_DRAW_CLAMP, snapUndercut: DEFAULT_LID_SNAP_UNDERCUT, boltDiameter: 6, boltPlay: 0.3, boltTravel: 4, sliderWidth: 22, sliderPlay: 0.3, latchLabel: "OPEN", stackTop: false, stackNoFoot: false, gasket: false, gasketWidth: DEFAULT_LID_GASKET_WIDTH, gasketDepth: DEFAULT_LID_GASKET_DEPTH, gasketRise: DEFAULT_LID_GASKET_RISE, leaveOpenings: true,
  labelSide: "none", labelTurn: 0, labelSize: 0, labelSpacing: 0, labels: [], centreOnPlate: true, placeOnBox: false, split: "none", splitCounts: [],
};
/**
 * What a lid starts from with this printer's play (printerPlay.ts): the gap per side and the hinge pin's play take it,
 * held within their fields; without a play, or for everything else, the built-in values.
 */
export function lidDefaults(play: number | null): LidOptions {
  const gap = printerPlayStart("lid.gap", play);
  const hingePinPlay = printerPlayStart("lid.hingePinPlay", play);
  return normalizeLidOptions({ ...LID_DEFAULTS, ...(gap === null ? {} : { gap }), ...(hingePinPlay === null ? {} : { hingePinPlay }) });
}
/**
 * The last choice of "Move box and lid to the middle of the plate" (Discussion #2308), remembered in this browser so
 * that a box whose user switched it off is not moved with the next lid either. It is on until it is switched off.
 */
export const LID_CENTRE_STORAGE_KEY = "layerling.lidCentreOnPlate";

export function readLidCentreOnPlate(): boolean {
  try {
    return globalThis.localStorage?.getItem(LID_CENTRE_STORAGE_KEY) !== "off";
  } catch {
    return LID_DEFAULTS.centreOnPlate;
  }
}

export function storeLidCentreOnPlate(on: boolean) {
  try {
    globalThis.localStorage?.setItem(LID_CENTRE_STORAGE_KEY, on ? "on" : "off");
  } catch {
    // Not remembered: the next lid starts from the built-in choice again.
  }
}
export const LID_FITS = [0.1, 0.2, 0.3] as const;
export const MIN_LID_THICKNESS = 0.4;
export const MAX_LID_THICKNESS = 10;
export const MAX_LID_GAP = 1;
export const MIN_LID_DEPTH = 1;
export const MAX_LID_DEPTH = 50;
export const MIN_LID_WALL = 0.4;
export const MAX_LID_WALL = 10;
/** Common round magnets, diameter by height in mm. */
export const LID_MAGNET_SIZES = [{ diameter: 6, height: 2 }, { diameter: 8, height: 3 }, { diameter: 10, height: 3 }] as const;
export const MIN_MAGNET_DIAMETER = 2;
export const MAX_MAGNET_DIAMETER = 25;
export const MIN_MAGNET_HEIGHT = 0.5;
export const MAX_MAGNET_HEIGHT = 10;
export const MAX_MAGNET_GAP = 0.5;
/** How much deeper a pocket is than its magnet, so the magnet never stands proud and the lid closes flat, in mm. */
const MAGNET_DEPTH_EXTRA = 0.2;
/** How much the plate keeps above a pocket in the lid, in mm: about three layers. */
const MAGNET_SKIN = 0.6;
/** How much material is kept round a pocket, and below it in the body, in mm. */
const MAGNET_WALL = 1.2;
/** How many sides a pocket's circle has, in the lid and in the body. */
const MAGNET_SIDES = 48;
/** How far a pocket reaches beyond the face it opens in, so the cut leaves no sheet of no thickness. */
const MAGNET_OVERCUT = 1;
/** How much straight hole the lid's plate keeps below a countersink, in mm: about two layers. */
const CORNER_SCREW_SEAT = 0.4;
/** How much of the lid's plate is kept round a screw's head, out to the plate's edge, in mm. */
const CORNER_SCREW_HEAD_EDGE = 0.8;
/**
 * The lid types a hinge goes with. A plug's or flat lid's axis is flush with its top; a cap's lies below its rim
 * (Discussion #1220), so the rim swings up and away from the body instead of into it. A lip and a rim together would
 * still hit the back wall from inside as the lid swings open.
 */
export const LID_HINGE_TYPES: readonly LidType[] = ["plug", "flat", "cap"];
export const LID_HINGE_SIDES: readonly LidHingeSide[] = ["back", "right", "front", "left"];
export const LID_HINGE_STYLES: readonly LidHingeStyle[] = ["outside", "flush", "pivot"];
/** How wide the ledge is that holds a pivot lid up inside the opening, in mm; its underside steps back at 45 degrees. */
const PIVOT_LEDGE = 1.2;
/** How deep a pivot pin goes into the lid's bar at most, in mm. */
const PIVOT_PIN_DEPTH = 6;
/** The thinnest side wall a pivot pin goes through, in mm. */
const PIVOT_MIN_WALL = 0.8;
/**
 * The turn about the up axis, in degrees, that brings each side to the back, where the hinge is worked out: the frame's
 * +y is the scene's -z (the back), +x the scene's +x (the right).
 */
/** How far a flush hinge's filling of its wall reaches into the wall round it, in mm. */
const WALL_FILL_OVERLAP = 0.05;
/**
 * How far a hinged cap is turned open, in degrees, while the body's top is cut out of its rim (Discussion #1220): by then
 * its front has risen by seven tenths of its distance from the axis, clear of the body for any rim less deep than that.
 */
const CAP_HINGE_SWEEP = 45;
/** How far, in mm, an outside hinge goes further back for a wall that stands out below the box's top. More is no rounded edge but something on the wall. */
const MAX_HINGE_BULGE = 20;
const HINGE_SIDE_TURN: Record<LidHingeSide, number> = { back: 0, right: 90, front: 180, left: -90 };
/**
 * Seen from above in the frame where z is up, the way to the side opposite a hinge on each side: the back is +y and the
 * right +x. Without a hinge the lid opens at the front, opposite the back.
 */
const OPEN_SIDE_DIRECTION: Record<LidHingeSide, Point> = { back: [0, -1], right: [-1, 0], front: [0, 1], left: [1, 0] };
export const MIN_HINGE_PIN = 1;
export const MAX_HINGE_PIN = 8;
export const MIN_HINGE_GAP = 0.1;
export const MAX_HINGE_GAP = 1;
export const MAX_HINGE_KNUCKLES = 15;
/**
 * How much play the pin may have in the lid's holes, where it turns, per side, in mm (0.2 to begin with: a 3 mm pin went
 * in hard at 0.15, #1220).
 */
export const MIN_HINGE_PIN_PLAY = 0.05;
export const MAX_HINGE_PIN_PLAY = 0.5;
/**
 * HINGE_PIN_GRIP, the least that the body's holes are larger than a piece of filament as the pin, per side, in mm, and
 * HINGE_PIN_GRIP_SHARE, the share of the pin's play they usually get (#1220), live with the hinge shape, which holds a
 * piece of filament the same way (#2405): see `filamentPinGrip`.
 */
export { HINGE_PIN_GRIP, HINGE_PIN_GRIP_SHARE };
/**
 * How much larger than the pin the body's holes are, per side, in mm, when the pin is printed apart: a printed pin comes
 * out at its full diameter and the holes a little smaller than drawn, so at HINGE_PIN_GRIP it hardly ever went in (a
 * 3 mm pin went in hard even at 0.15 in #1220). At this it still sits tight but can be pressed in. A piece of filament
 * keeps HINGE_PIN_GRIP.
 */
export const HINGE_PRINTED_PIN_GRIP = 0.15;
/**
 * How much a knuckle keeps round the lid's hole, in mm; round the body's tighter one it keeps the play less the grip more.
 * The knuckles' size stays that of the lid's.
 */
const HINGE_KNUCKLE_WALL = 1.6;
/** A knuckle is at least this wide along the axis, in mm. */
const MIN_KNUCKLE_WIDTH = 3;
/** A stacking top's flare is built up in steps this high and as wide, in mm: 45 degrees, finer than a layer. */
const STACK_TOP_STEP = 0.1;
/** The rim a stacking top's tray keeps round it at least where the tray takes a box's whole bottom, in mm. */
const STACK_TRAY_MIN_RIM = 0.8;
/** At most so many heights are looked at for the shape of a stacking top's tray, and how far off it its slopes may lie, in mm. */
const STACK_TRAY_MAX_STEPS = 60;
const STACK_TRAY_TOLERANCE = 0.03;
/**
 * A lip or a rim along a wall that leans (issue #1868) is cut to the body every this many mm of its reach, at most
 * LEAN_MAX_STEPS times; a wall that leans less than LEAN_MIN mm over that reach counts as upright.
 */
const LEAN_STEP = 0.25;
const LEAN_MAX_STEPS = 48;
const LEAN_MIN = 0.02;
/** How far a leaning wall goes sideways for each mm of height at most (some 76 degrees from upright): beyond it, it is a ledge. */
const LEAN_MAX_SLOPE = 4;
/** A rib's footprint under this many mm² is no rib: a grain the kernel's rounding leaves. */
const MIN_HANGING_RIB_AREA = 0.05;
/** How far the hinge stays from the ends of the straight back side, in mm (its corners may be rounded). */
const HINGE_END_MARGIN = 0.5;
/** How much of a knuckle a teardrop hole leaves above its point, in mm: a point that would reach closer is cut flat. */
const TEARDROP_WALL = HINGE_TEARDROP_WALL;
/**
 * A snap-in hinge (Discussion #1969): how much narrower the opening of the lid's clips is than the pin, in mm, as on the
 * hinge shape's snap style (DEFAULT_HINGE_SNAP_GRIP); how much wider their 45 degree lead-in is each side where it
 * meets the knuckle's round; and the narrowest opening, however small the pin.
 */
const HINGE_SNAP_GRIP = 0.3;
const HINGE_SNAP_LEAD_IN = 0.5;
const HINGE_SNAP_MIN_OPENING = 0.4;
/** How much of a printed pin's diameter is taken off underneath, so it lies on a flat and does not roll. */
const PIN_FLAT = 0.1;
/** How far a body's knuckles reach into a straight wall, in mm; on a round one, as far again as the wall falls away. */
const HINGE_WALL_REACH = 0.4;
/** How many sides a knuckle's and a pin's circle has. */
const HINGE_SIDES = 48;
/**
 * A flush hinge's end plugs (Discussion #1387): how far each reaches into the pin's hole from where the hinge's line
 * leaves the body, in mm, and how short it may become where an end knuckle is short. Its pocket stops END_PLUG_KEEP
 * short of the end knuckle's inner side, so the pin still runs into that knuckle and the lid's beside it turns on the
 * pin all along.
 */
const END_PLUG_DEPTH = 4;
const MIN_END_PLUG_DEPTH = 2;
const END_PLUG_KEEP = 1.5;
export const LID_HANDLES: readonly LidHandle[] = ["none", "tab", "notch"];
export const LID_NOTCH_COUNTS: readonly LidNotchCount[] = [1, 2, 4];
export const LID_TOP_EDGES: readonly LidTopEdge[] = ["square", "round", "chamfer"];
/** A click bump's radius, in mm: a piece of a ball standing out of the lip's or the rim's face. */
const BUMP_RADIUS = 1.5;
/** A snap hook's play beside and above its catch, its shortest arm, and the strain its root may take as it bends (PLA breaks above about 2 %). */
const SNAP_HOOK_PLAY = 0.2;
const SNAP_HOOK_MIN_ARM = 8;
const SNAP_HOOK_STRAIN = 0.015;

/** How long a snap hook's arm is, in mm, from the nose to the barb: long enough that the undercut strains its root by SNAP_HOOK_STRAIN at most. */
export function lidSnapHookArm(undercut: number) {
  return Math.max(SNAP_HOOK_MIN_ARM, Math.ceil(Math.sqrt((1.5 * DEFAULT_SNAP_FIT_THICKNESS * undercut) / SNAP_HOOK_STRAIN) * 2) / 2);
}
/**
 * How far a click bump may reach into the body's wall, past the gap, in mm: how firmly it holds (`clickBumpHeight`, 0.4 to
 * begin with). The walls of a small box and a stiff lip give way less, so there a bump reaching as far snaps in hard (#1220).
 * The dimple is DIMPLE_PLAY deeper whatever the height, and the checks for room below follow it.
 */
export const MIN_CLICK_BUMP_HEIGHT = 0.2;
export const MAX_CLICK_BUMP_HEIGHT = 0.8;
/** The bumps of a slide-in lid's stops may be lower still, for a soft click on the way (`slideStopHeight`, Discussion #3000). */
export const MIN_SLIDE_STOP_HEIGHT = 0.1;
/** How much larger a dimple's ball is than its bump's, in mm, so the bump sits in it without pressing. */
export const DIMPLE_PLAY = 0.1;
/** How much of the body's wall a dimple always leaves, in mm. */
const DIMPLE_SKIN = 0.4;
/** A straight side of the lip or rim at least this long gets a bump in its middle; one longer than BUMP_TWO_FROM two. */
const BUMP_MIN_SIDE = 12;
const BUMP_TWO_FROM = 80;
/** How many bumps go round a lip or rim without straight sides (a round pot). */
const BUMP_ROUND_COUNT = 4;
/** How far from the end of a straight side a bump moved off a finger notch stays, in mm: short of where the corner starts to turn. */
const BUMP_SIDE_KEEP = 3;
/**
 * How far a bump facing a thin divider moves along its side, in mm, the way the outline runs there: the two compartments'
 * outlines run opposite ways along their divider, so the bumps on its two sides come to lie twice that apart, and
 * each dimple has the divider's whole thickness behind it but DIMPLE_SKIN.
 */
const BUMP_ASIDE = 2;
/** How far inside the lip or rim a bump's cut-off back lies, in mm, so it does not lie in the lip's or rim's own face. */
const FACE_HAIR = 0.05;
/** How many sides a bump's and a dimple's ball has round. */
const BUMP_SIDES = 32;
/** A pull tab: how wide (at most half its side), how far it reaches beyond the plate and how round its outer corners are, in mm. */
const TAB_WIDTH = 20;
const TAB_REACH = 6;
const TAB_CORNER = 3;
/** A pull tab narrower than this is refused, in mm. */
const MIN_TAB_WIDTH = 8;
/** A finger notch: the radius of its round, how wide it is (at most the side less 2 mm at each end), in mm. */
const NOTCH_RADIUS = 5;
const NOTCH_WIDTH = 16;
/** How much of the wall a finger notch always leaves, in mm. */
const NOTCH_SKIN = 0.8;
/**
 * How much wall two finger notches next to each other leave between them at least, in mm (Discussion #2378): on a small
 * body, four notches of NOTCH_WIDTH would run into one cut, or a groove all the way round, so they are made narrower
 * until this much is left, down to twice NOTCH_RADIUS; closer than that they are refused.
 */
const NOTCH_APART = 1;
/** A finger notch shallower than this on average is no notch, in mm. */
const MIN_NOTCH_DEPTH = 0.4;
/**
 * A screw lid's thread pitch, in mm: 3 to begin with, as on a jar or a bottle (a PCO 1881 bottle neck has 2.7), within
 * the range the vase's screw lid takes.
 */
export const MIN_LID_THREAD_PITCH = 2;
export const MAX_LID_THREAD_PITCH = 8;
/** How many times a screw lid's thread goes round; two to begin with, enough for a cap that stays on. */
export const MIN_LID_THREAD_TURNS = 1;
export const MAX_LID_THREAD_TURNS = 8;
/**
 * How far below the rim a screw lid's own thread may start, in mm (Discussion #1594): 0 to begin with, the thread
 * beginning at the top as it always has. A plain piece of the wall stands above it and the cap's rim is that much longer.
 */
export const MIN_LID_THREAD_OFFSET = 0;
export const MAX_LID_THREAD_OFFSET = 20;
/** The deepest a screw lid's thread gets, in mm, however coarse its pitch: the vase's screw lid's limit too. */
const MAX_THREAD_DEPTH = 1.5;
/**
 * How far a round outline may stray from a circle and still take a screw lid, in mm: the largest distance from its middle
 * less the smallest. A cylinder of the editor's is round to a few thousandths; a pot squeezed out of round is not.
 */
const SCREW_ROUND = 0.2;
/** How closely a neck is looked at for a narrow bead, and how far one may stand out before it is in the lid's way. */
const ROUND_BODY_STEP = 1.5;
const ROUND_BODY_BEAD = 0.3;
/** The thinnest wall a screw lid's thread goes on, in mm: two lines of a 0.4 mm nozzle. */
export const SCREW_MIN_WALL = 0.8;
/** How far the thread on the body reaches into its wall, in mm (at most half the wall), so the two print as one. */
const SCREW_REACH = 0.8;
/** How far inside the body's outer face the thread's root lies, in mm, so no face of it lies on the body's. */
const SCREW_ROOT_INSET = 0.1;
/** How far below the rim the thread on the body ends, in mm, so its top lies inside the wall and not on the rim. */
const SCREW_TOP_INSET = 0.2;
/** How much of the body a screw lid's thread leaves below it, in mm. */
const SCREW_FLOOR = 0.4;
/** A flush base lower than this, in mm, is none: the cap's rim reaches down to the body's foot (Discussion #2148). */
const FLUSH_BASE_MIN_HEIGHT = 0.2;
/** How far what is left out of a flush base's ring reaches beyond the ring's top and underside, in mm. */
const FLUSH_BASE_OVERCUT = 1;
/** A flush base of less than this, in mm³, is none: the body is as wide as the cap already. */
const FLUSH_BASE_MIN_VOLUME = 1;
/** A screw lid's thread and cap are drawn round with a point every so many millimetres, at least 96 and at most 512. */
const SCREW_STEP = 0.5;
/** How many rows of points a pitch of the thread has, up the wall: as many as the vase's screw lid. */
const SCREW_ROWS_PER_PITCH = 16;

/**
 * A screw lid's thread: its own (`own`, sized by `threadPitch` and `threadTurns`), or a standard neck's, so that the cap
 * fits a bottle or jar from the shop and a body made as that neck takes a cap from the shop (see `LID_THREAD_STANDARD_SPECS`).
 */
export type LidThreadStandard = "own" | "pco1881" | "pco1810" | "gl45" | "mason70" | "mason86";
export const LID_THREAD_STANDARDS: readonly LidThreadStandard[] = ["own", "pco1881", "pco1810", "gl45", "mason70", "mason86"];

/**
 * A standard neck's thread and the cap for it, in mm. All of them are single-start right-hand threads, and their profile
 * is a trapezoid as the own thread's, but with the standard's flanks, which are steeper than 45 degrees.
 * - `name`: what the standard is called, the same in every language.
 * - `major`: the thread's outside diameter on the neck (T), `minor`: the neck's diameter under the thread (E). Where the
 *   standard gives tolerances, the largest it allows: a cap that clears these clears every neck of the standard, and a
 *   neck made to them fits every cap.
 * - `clear`: how close to the axis the cap's ridges may come, across, before the gap: the neck under the thread, or what
 *   the cap must pass above the thread when it is wider.
 * - `pitch`; `flank`: each flank's angle from the plane square to the axis, in degrees (half the angle between them);
 *   `crest`: how wide the thread is at its outside, along the axis.
 * - `start`: how far below the rim the thread on the neck begins; `turns`: how far it goes round there.
 * - `capDepth`: how far the cap reaches down from the rim, inside; no standard here sets it, it follows the caps sold.
 *
 * The standards' drawings are not free (ISBT, DIN, GPI), so the numbers are taken from where they are quoted, and where
 * none is published they are measured ones; each entry says which.
 */
export type LidThreadStandardSpec = {
  name: string;
  major: number;
  minor: number;
  clear: number;
  pitch: number;
  flank: number;
  crest: number;
  start: number;
  turns: number;
  capDepth: number;
};

export const LID_THREAD_STANDARD_SPECS: Record<Exclude<LidThreadStandard, "own">, LidThreadStandardSpec> = {
  /**
   * PCO 1881, the 28 mm neck of most water and soft-drink bottles (ISBT voluntary guideline, drawing 3784253; the
   * drawing itself is for members). The patents WO2016019321A1 and US20170210503A1 describe "the standard 28 mm PCO 1881
   * finish" as single-start, the thread starting 1.70 mm below the top, 2.70 mm pitch, 650 degrees of thread, 27.40 mm
   * across it (T); the OpenSCAD library BOSL2 (`pco1881_neck` in bottlecaps.scad) draws the same, its 15 degree flanks,
   * a lip 25.07 mm across above the thread and the tamper ring's bead from 11.2 mm down. Under the thread the neck is
   * 24.94 mm across (E), as the OpenSCAD threads library thread_profile.scad (`bottle_pco1881_neck_thread_dia`) and the
   * alpaco.it blog give it; BOSL2 draws the thread's root at 24.2, deeper than the cap's ridges go (25.5 in BOSL2's
   * `pco1881_cap`, 25.5 in thread_profile.scad), so it does not change what fits. Approximations: the flanks (BOSL2's 15
   * degrees; thread_profile.scad's thread has about 10) and the crest, as wide as the root's gap as BOSL2 draws it,
   * 1.02 mm (thread_profile.scad: 1.0). The cap reaches 10 mm down, above the bead.
   */
  pco1881: { name: "PCO 1881", major: 27.4, minor: 24.94, clear: 25.07, pitch: 2.7, flank: 15, crest: 1.02, start: 1.7, turns: 650 / 360, capDepth: 10 },
  /**
   * PCO 1810, the older 28 mm drinks bottle neck with a taller thread, which PCO 1881 replaced (ISBT). BOSL2's
   * `pco1810_neck`: 27.43 mm across the thread, 3.18 mm pitch, 810 degrees of thread from 1.70 mm below the top, 20
   * degree flanks, the thread's root 24.51 mm across, the lip above it 25.07 mm, the tamper ring's bead from 14.1 mm down;
   * the diameter and pitch as imajeenyus.com and alpaco.it give them. Approximations: the root (BOSL2's only) and the crest,
   * drawn as BOSL2 does, 1.06 mm. The cap reaches 13 mm down.
   */
  pco1810: { name: "PCO 1810", major: 27.43, minor: 24.51, clear: 25.07, pitch: 3.18, flank: 20, crest: 1.06, start: 1.7, turns: 810 / 360, capDepth: 13 },
  /**
   * GL 45, the thread of laboratory bottles (DIN 168-1:1998-04, as the bottles of ISO 4796-1 have it). Tabelle 1 and Bild
   * 1 as the OpenSCAD library din168-thread-scad records them from the standard (its docs/references.md), and the
   * tables of gewindebohrer.de and gewinde-normen.de: single-start, 4 mm pitch; on the glass 45.00 mm across the thread
   * (down to 44.30) and 42.30 under it (down to 41.60), in the cap 45.15 to 45.55 and 42.45 to 42.85; 60 degrees between
   * the glass's flanks, its tooth 0.675 of the pitch wide at the core, 2.7 mm. Approximation: the standard rounds the
   * crest (R 0.99), the trapezoid ends it flat, 1.14 mm wide, a little fuller, which only gives the cap more room. The
   * standard sets neither the thread's place on the neck nor the cap: the thread starts 3 mm down and goes round twice,
   * and the cap reaches 20 mm down, as DURAN's GL 45 cap (DWK: 25 mm high) less its top, which din168-thread-scad's
   * printed cap found to thread on cleanly.
   */
  gl45: { name: "GL 45", major: 45, minor: 42.3, clear: 42.3, pitch: 4, flank: 30, crest: 1.14, start: 3, turns: 2, capDepth: 20 },
  /**
   * The mason jar's regular mouth, 70-450 (Ball, Kerr). The Glass Packaging Institute does not publish its drawing, so
   * these are approximations from measured jars and a cap maker's drawing: BOSL2's `mason_neck` (70-450: 69.85 mm across
   * the thread, 4 threads per inch, the thread 3 mm below the top, 3.6 mm wide at its root and 1.8 deep with 60 degrees
   * between its flanks), Comet Tool's drawing of a 70-450 cap (1340-0109: 0.250 in pitch, 4 per inch, 1 1/4 turns, 13.4 mm
   * high, its ridges 68.6 mm across) and a printed cap tried on jars (canning_jar_lids.scad, a Thingiverse model: 1/4 in
   * pitch, its ridges best at about 67.2 mm across). The cap's ridges keep a millimetre more room than the neck under the
   * thread, as that cap's did; the thread on a neck goes round once, and the cap reaches 13 mm down, as a ring does.
   */
  mason70: { name: "Mason 70", major: 69.85, minor: 66.25, clear: 67.25, pitch: 6.35, flank: 30, crest: 1.52, start: 3, turns: 1, capDepth: 13 },
  /**
   * The mason jar's wide mouth, 86 mm (86-400 in BOSL2, 86-450 elsewhere): BOSL2's 85.85 mm across the thread, the same
   * thread as the regular mouth; the printed cap above went on best at 83.3 to 83.8 mm across its ridges. Approximations
   * as for the regular mouth.
   */
  mason86: { name: "Mason 86", major: 85.85, minor: 82.25, clear: 83.25, pitch: 6.35, flank: 30, crest: 1.52, start: 3, turns: 1, capDepth: 13 },
};

/**
 * How far a body's top may be from a standard's neck under the thread (`minor`) and still get its thread, across, in
 * mm: a millimetre smaller (the thread's ring then fills up to the neck), or a fifth of a millimetre larger, as round as
 * an editor's cylinder of the neck's size. A larger one would come near the cap's ridges, which keep the gap from the
 * standard's neck, not the body's.
 */
export const NECK_SMALLER = 1;
export const NECK_LARGER = 0.2;
/**
 * A screw-in lid's plug across at its thread's root, in mm, at least: a thinner one would twist off as it is turned. An
 * opening too small for that with the gap and the thread round it is refused.
 */
const SCREW_IN_MIN_PLUG = 4;
/**
 * A screw-in lid's plug is a ring, its wall inside the thread's root as thick as the lid's wall and SCREW_MIN_WALL at
 * least, which saves the filament of a solid one; where the hole in it would be narrower than this, in mm, it stays solid.
 */
const SCREW_IN_MIN_HOLE = 4;
/**
 * Under a rim that is rounded or chamfered (Discussion #1426), where a screw lid's thread or a bayonet's lugs go instead:
 * how far apart two heights are compared in looking for the straight wall below the rounding, in mm, and how much they may
 * differ, outside and inside, and still both lie on it (a slope of a tenth: a wall leaning more is no wall for a thread
 * anyway); how near the wall's outline must come at the height where the rounding begins (within the thread's root
 * inset, so the thread's top end still lies inside the wall there); and how closely that height is found.
 */
const SHOULDER_STEP = 0.5;
const SHOULDER_FLAT = 0.05;
const SHOULDER_FULL = 0.05;
const SHOULDER_PRECISION = 0.05;
/**
 * A bayonet lid's lugs (Discussion #1424): two to four round the body, three to begin with, which hold the cap evenly
 * and leave it a turn of 40 degrees between them.
 */
export const MIN_BAYONET_LUGS = 2;
export const MAX_BAYONET_LUGS = 4;
/**
 * How far a bayonet's cap reaches down the body, in mm: 8 to begin with, enough for the lugs and the ledge under them on
 * a pot of 60 to 100 mm, the rest a collar along the wall that keeps the cap straight; joined sections of a lamp take more.
 */
export const MIN_BAYONET_DEPTH = 3;
export const MAX_BAYONET_DEPTH = 30;
/**
 * The room along the axis between a lug's underside and the cap's ledge under it, in mm: how far the locked cap lifts
 * before it holds. Both faces slope at 45 degrees, so they are 0.7 of it apart, as much as the gap of 0.2 keeps round the
 * lugs. It keeps its own 0.3 rather than the printer's play: both faces are overhangs as they print, which sag a little.
 */
export const MIN_BAYONET_AXIAL_GAP = 0.05;
export const MAX_BAYONET_AXIAL_GAP = 1;
/**
 * How far the rib behind each locked lug reaches past the gap, in mm (0.3 to begin with, 0 for none): to pass it, the lug
 * pushes the body's rim in by as much, so the cap clicks shut and does not turn back by itself, and opens with a firm
 * turn. At most half a millimetre, so the rib always stands on the ledge, however large the gap.
 */
export const MAX_BAYONET_DETENT = 0.5;
/**
 * How far a bayonet's cap turns to lock when the turn is set by hand, in whole degrees (0 leaves it to the lugs): at
 * least 15, short of which the cap hardly moves from where it goes on to where it holds, and at most a quarter turn, as
 * far as a wrist turns in one go, like a cap that goes on with a 90 degree twist (asked in the Layerling User Group on
 * Facebook). Two lugs leave room for that on all but the smallest bodies; with more, or on a small body, the slots and
 * the stops between them leave less, and `bayonetPlan` holds it to what fits: four lugs turn 63 degrees at most on a pot
 * 40 mm across, 68 on one of 80.
 */
export const MIN_BAYONET_TURN = 15;
export const MAX_BAYONET_TURN = 90;
/** The thinnest wall a bayonet's lugs go on, in mm: as for a screw lid's thread. */
export const BAYONET_MIN_WALL = 0.8;
/**
 * How long the cap's ring stays at least between the stop at the end of one lug's turn and the next lug's slot, in mm
 * where it is nearest the axis: that piece of ring is the stop, and a turn set by hand that would leave less is cut back.
 */
const BAYONET_MIN_STOP = 3;
/** How far below the rim a lug's top lies, in mm, so it stays clear of the cap's plate resting on the rim. */
const LUG_TOP_INSET = 0.2;
/** How tall the cap's ledge is at least below its slope, at its inner edge, in mm. */
const BAYONET_MIN_LEDGE = 1;
/** How far the ledge's inner edge is cut back at 45 degrees at the cap's mouth, in mm, so the cap finds the body. */
const BAYONET_MOUTH = 0.4;
/** How much wider a slot is than its lug on each side, in mm, so the cap goes down over the lugs set on by eye. */
const BAYONET_ENTRY_PLAY = 0.5;
/** How much of the ledge a turned lug has past its slot at least, beyond the rib, in mm. */
const BAYONET_LEDGE_MARGIN = 0.5;
/** A lug narrower than this along the wall holds too little, in mm: the body is then refused for so many lugs. */
const MIN_LUG_WIDTH = 4;
/** How much deeper a slot reaches into the cap's rim than the channel the lug turns in, so their faces never lie together, in mm. */
const SLOT_EXTRA = 0.1;
/** The radius of the round rib behind a locked lug, seen from above, in mm: its flanks meet the lug's corner gently. */
const DETENT_RADIUS = 3;
/** How far the rib reaches into the cap round it, in mm, so the two are one. */
const DETENT_OVERLAP = 0.1;
/**
 * A slide-in lid's grooves (Discussion #1443): how deep they go into the walls from their inner faces at most, in mm, and
 * how much of a wall they leave behind them at least (two lines of a 0.4 mm nozzle, as SCREW_MIN_WALL). Within that, a
 * groove goes as deep as the plate allows (SLIDE_EDGE, SLIDE_LIP).
 */
export const SLIDE_MAX_GROOVE = 1.5;
export const SLIDE_WALL_KEEP = 0.8;
/** How tall a tongue's outer face is, at its tip, in mm: two layers, so its 45 degree top does not end in a knife edge. */
export const SLIDE_EDGE = 0.4;
/** How much of the wall stays above a groove at its inner face, in mm: three layers, so the rim is no knife edge there. */
export const SLIDE_LIP = 0.6;
/** How far a tongue reaches into its wall past the gap at least, in mm: less does not hold the lid. */
export const SLIDE_MIN_HOLD = 0.4;
/**
 * How far the walls may stray from upright between the rim and the grooves' floor, in mm, at the outline's and the
 * opening's sides: a box hollowed in the editor does not at all.
 */
const SLIDE_UPRIGHT = 0.1;
/**
 * A slide-in lid's frame (Discussion #1443): how far its top may sit below the rim at most, in mm, and how much of the wall
 * it slides in through stays above the slot it passes through at least: the slot's top is a bridge across the lid's width
 * as the box prints upright, and five layers over it keep that wall whole and stiff.
 */
export const MAX_SLIDE_FRAME = 5;
export const SLIDE_FRAME_KEEP = 1;
type SlideBumpOptions = Pick<LidOptions, "clickBumps" | "clickBumpHeight" | "slideStops" | "slideStopHeight">;
/** How far the bumps of a slide-in lid's stops reach past the gap, in mm: their own height, or that of its other bump. */
export function lidSlideStopHeight(options: Pick<LidOptions, "clickBumpHeight" | "slideStopHeight">) {
  return options.slideStopHeight ?? options.clickBumpHeight;
}
/**
 * How much room a slide-in lid with a frame has above its top in the slot it passes through, in mm: the gap, and with
 * click bumps the height of the highest, so the plate can bow up over the slot's floor as its bumps go out through the slot.
 */
export function slideSlotRoom(options: Pick<LidOptions, "gap"> & SlideBumpOptions) {
  if (!options.clickBumps) return options.gap;
  return options.gap + Math.max(options.clickBumpHeight, options.slideStops ? lidSlideStopHeight(options) : 0);
}

/**
 * The least frame a slide-in lid takes, in mm, a tenth rounded up: the room over the lid in the slot (`slideSlotRoom`),
 * and SLIDE_FRAME_KEEP of the wall above it.
 */
export function slideFrameNeeded(options: Pick<LidOptions, "gap"> & SlideBumpOptions) {
  return Math.ceil((slideSlotRoom(options) + SLIDE_FRAME_KEEP) * 10 - 1e-6) / 10;
}
/**
 * How far below the box's top the bumps of a slide-in lid's stops look for a wall to stop at, in mm (`slidePlan`): the
 * panel says with it whether a lower divider counts, before the lid is made.
 */
export function lidSlideStopReach(options: Pick<LidOptions, "slideFrame" | "thickness" | "gap" | "clickBumpHeight" | "slideStopHeight">) {
  return options.slideFrame + options.thickness + options.gap + Math.max(SLIDE_BELOW, lidSlideStopHeight(options) - SLIDE_STOP_CATCH);
}
/** How far below the grooves' floor the opening must still be whole, in mm, so the lid's underside does not lie on it. */
const SLIDE_BELOW = 0.05;
/** A wall inside the box counts as one a slide-in lid stops at if its bumps reach at least this far past the wall's top, in mm. */
const SLIDE_STOP_CATCH = 0.05;
/**
 * How much larger than the opening's hull a squared slide-in plate (`slidePlate`) must be, as a share of the hull's area,
 * before it is taken: a hollowed box's rounded inner corners differ from it by less, so its lid keeps them.
 */
const SLIDE_SQUARE_SHARE = 0.02;
/**
 * How much further than the gap the cut for a slide-in lid reaches into the walls, in mm, so that none of its faces lies
 * in the walls' inner faces: at a rounded corner the two are drawn alike but not quite the same, which left slivers.
 */
const SLIDE_HAIR = 0.01;
/** A tongue may fall short of SLIDE_MIN_HOLD by this much, in mm: what a mesh's corners in single precision stray by. */
const SLIDE_MESH_SLACK = 1e-5;
/**
 * A slide-in lid's finger grip: so many grooves across its top near its end at the slot, at 45 degrees to both sides so
 * they print on the plate without support, SLIDE_GRIP_DEPTH deep (a third of the plate at most) and a millimetre apart at
 * the top; SLIDE_GRIP_WIDTH long, or the plate less 2 mm at each end; shorter than MIN_SLIDE_GRIP_WIDTH is refused.
 */
const SLIDE_GRIP_GROOVES = 4;
const SLIDE_GRIP_DEPTH = 0.6;
const SLIDE_GRIP_WIDTH = 24;
const MIN_SLIDE_GRIP_WIDTH = 10;
/** How far behind the lid's end the grip's first groove starts, in mm. */
const SLIDE_GRIP_START = 2;
/**
 * With a click bump under that end, the grip starts this far behind the bump instead, in mm, as far as the lid is long
 * enough: a thumb on it would press the bump down onto the wall it has to come over (Discussion #3000).
 */
const SLIDE_GRIP_BEHIND_BUMP = 8;

/**
 * A tether's rings, in mm: how wide across the radius (three lines of a 0.4 mm nozzle) and how tall along the axis, as
 * they are printed lying flat. Thin enough to open a little and snap over a bead in PETG or TPU, and to bend back.
 */
const TETHER_RING_WIDTH = 1.2;
const TETHER_RING_HEIGHT = 2;
/** The strap between them, in mm: as wide as a finger's nail is long, and three layers of 0.2 mm thick, so it bends. */
const TETHER_STRAP_WIDTH = 5;
const TETHER_STRAP_THICKNESS = 0.6;
/** How far a bead reaches past the inner face of the ring it holds, in mm: how far the ring must open to pass it. */
const TETHER_HOLD = 0.5;
/** How tall the upright face of a bead is, between its flat top (the cap's: its crest) and its 45 degree slope, in mm. */
const TETHER_BEAD_FACE = 0.4;
/** How tall the collar round the cap's top is, in mm: the cap's ring sits under it. */
const TETHER_COLLAR = 1;
/** How wide the opening in each ring is, in mm, so its ends are not printed together. */
const TETHER_SLOT = 1.5;
/**
 * The least room a ring keeps round what it turns on, in mm, however tight the lid's gap: with none it would not turn.
 */
const TETHER_MIN_PLAY = 0.1;
/**
 * How far above the body's rim the cap's mouth is lifted before it tips aside, and how much longer than that reach the
 * strap is, in mm, for its bends at the rings and so the open cap hangs loose.
 */
const TETHER_LIFT = 1;
const TETHER_SLACK = 3;
/**
 * A flip-top's opening, in mm across where it is narrowest, at the plate's underside: 8 to begin with, enough to pour a
 * sauce or a shampoo; the body's opening must hold it and the flap's hinge (`flipTopPlan`).
 */
export const MIN_FLIP_TOP_OPENING = 4;
export const MAX_FLIP_TOP_OPENING = 40;
/** A cap's rounded or chamfered top rim, in mm (Discussion #1426); it is held to the plate's thickness when the cap is made. */
export const MIN_LID_TOP_EDGE = 0.2;
export const MAX_LID_TOP_EDGE = 5;
/**
 * A cap's finger notches (Discussion #2777): how many at most round its rim, and how wide and deep each one may be asked
 * for, in mm. A notch is never deeper than half its width, so it stays a shallow round hollow a fingertip fits into, and
 * the ridges between the notches keep at least GRIP_MIN_RIDGE of the room from one notch to the next.
 */
export const MAX_LID_GRIP_NOTCHES = 60;
export const MIN_LID_GRIP_WIDTH = 2;
export const MAX_LID_GRIP_WIDTH = 30;
export const MIN_LID_GRIP_DEPTH = 0.4;
export const MAX_LID_GRIP_DEPTH = 6;
const GRIP_MIN_RIDGE = 0.25;
/** How far the ridges reach into the cap's rim, and how far a notch reaches past the rim's own face, in mm, so they join. */
const GRIP_OVERLAP = 0.4;
const GRIP_OVERCUT = 0.05;
/**
 * How deep the flap's seat reaches into the plate, in mm: the flap narrows at 45 degrees from the plate's top down to the
 * opening, the plate's edge round it alike the gap further out, so pressed down it rests there and cannot be pushed in.
 */
const FLIP_SEAT = 0.6;
/**
 * How far the catch at the flap's front still reaches past the plate's edge above it when the flap is pushed back as far
 * as the slit under its hinge lets it, in mm: it clicks past that as the flap is lifted open or pressed shut, and holds
 * it shut.
 */
const FLIP_SNAP = 0.2;
/** How far the catch reaches round the flap's front to each side, in degrees. */
const FLIP_CATCH_HALF = 40;
/** A flip-top's flap and its room are drawn round with a point every so many millimetres, at least 128 and at most 512. */
const FLIP_STEP = 0.2;
/**
 * The hinge: a strip at the plate's top, flat on the bed as the cap prints, as wide as the flap's straight back, 0.4 mm
 * (two layers of 0.2) thick and 3 mm long between flap and plate. It bends over its whole length, so its faces stretch
 * and squeeze by about a seventh with the flap open upright and a fifth laid right back: PETG and PP take that many
 * times, PLA breaks after a few.
 */
export const FLIP_HINGE_THICKNESS = 0.4;
export const FLIP_HINGE_LENGTH = 3;
/** The flap's back is at least this much of its radius behind its middle, so the strip is not wider than the flap. */
const FLIP_MIN_BACK = 0.3;
/** How far behind the opening's back at the plate's underside the slit at the hinge lies at least, in mm. */
const FLIP_BACK_MARGIN = 0.1;
/**
 * The groove across the flap's top for a fingernail to lift it by: how deep (and as wide), and how far in front of the
 * flap's middle its upright front lies, as a share of the flap's radius, so a small flap still has a groove long enough.
 */
const FLIP_GROOVE = 0.8;
const FLIP_GROOVE_AT = 0.4;
/** How much of the flap the groove leaves at its ends, in mm. */
const FLIP_GROOVE_SKIN = 0.4;
/**
 * How far a corner may move, in mm, as `lidForStandingSolid` tidies the lid's slivers away: far less than anything
 * printed, enough for triangles whose corners lie a few millionths of a millimetre off a line.
 */
const LID_SLIVER_TOLERANCE = 1e-6;

/** How far inside the body's opening everything cut through the plate stays, in mm, so the cap still rests on the rim. */
const FLIP_RIM_MARGIN = 0.5;
/** How far the lid lies from a pin printed apart, in mm. */
const PIN_SPACING = 5;
/** How far apart the lid lies from the body it closes, in mm. */
const LID_SPACING = 10;
/** An opening smaller than this, in mm², is no opening: the body is closed at the top. */
const MIN_OPENING_AREA = 1;
/** For a rim open at a side (`rimOpenAtSide`): the most of its convex hull it covers. */
const OPEN_SIDE_SHARE = 0.7;
/** And how thick its walls are at most: twice this share of the smaller side of that hull. */
const OPEN_SIDE_WALL_SHARE = 0.2;

function finiteNumber(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * The options with a mistyped or out-of-range value replaced by the nearest allowed one, and a missing one by that of
 * `defaults` (the built-in ones, or `lidDefaults` with the printer's play).
 */
export function normalizeLidOptions(value?: Partial<Record<keyof LidOptions, unknown>> | null, defaults: LidOptions = LID_DEFAULTS): LidOptions {
  const result: LidOptions = { ...defaults };
  // In any case: "screwin" is the screw-in lid as well.
  const type = typeof value?.type === "string" ? value.type.trim().toLowerCase() : "";
  const kind = LID_TYPES.find((option) => option.toLowerCase() === type);
  if (kind) result.type = kind;
  const thickness = finiteNumber(value?.thickness);
  if (thickness !== null) result.thickness = clamp(thickness, MIN_LID_THICKNESS, MAX_LID_THICKNESS);
  const gap = finiteNumber(value?.gap);
  if (gap !== null) result.gap = clamp(gap, 0, MAX_LID_GAP);
  const depth = finiteNumber(value?.depth);
  if (depth !== null) result.depth = clamp(depth, MIN_LID_DEPTH, MAX_LID_DEPTH);
  const wall = finiteNumber(value?.wall);
  if (wall !== null) result.wall = clamp(wall, MIN_LID_WALL, MAX_LID_WALL);
  if (value?.magnets === true || value?.magnets === "true") result.magnets = true;
  const magnetDiameter = finiteNumber(value?.magnetDiameter);
  if (magnetDiameter !== null) result.magnetDiameter = clamp(magnetDiameter, MIN_MAGNET_DIAMETER, MAX_MAGNET_DIAMETER);
  const magnetHeight = finiteNumber(value?.magnetHeight);
  if (magnetHeight !== null) result.magnetHeight = clamp(magnetHeight, MIN_MAGNET_HEIGHT, MAX_MAGNET_HEIGHT);
  const magnetGap = finiteNumber(value?.magnetGap);
  if (magnetGap !== null) result.magnetGap = clamp(magnetGap, 0, MAX_MAGNET_GAP);
  if (value?.magnetShape !== undefined && value?.magnetShape !== null) result.magnetShape = normalizeMagnetPocketShape(value.magnetShape);
  if (value?.cornerScrews === true || value?.cornerScrews === "true") result.cornerScrews = true;
  // In any case, and "m3" as well as "M3".
  const cornerScrewSize = typeof value?.cornerScrewSize === "string" ? value.cornerScrewSize.trim().toUpperCase() : "";
  const screwSize = LID_CORNER_SCREW_SIZES.find((option) => option === cornerScrewSize);
  if (screwSize) result.cornerScrewSize = screwSize;
  const cornerScrewFastener = typeof value?.cornerScrewFastener === "string" ? value.cornerScrewFastener.trim().toLowerCase() : "";
  const screwFastener = LID_CORNER_SCREW_FASTENERS.find((option) => option.toLowerCase() === cornerScrewFastener);
  if (screwFastener) result.cornerScrewFastener = screwFastener;
  const cornerScrewHead = typeof value?.cornerScrewHead === "string" ? value.cornerScrewHead.trim().toLowerCase() : "";
  const screwHead = LID_CORNER_SCREW_HEADS.find((option) => option === cornerScrewHead);
  if (screwHead) result.cornerScrewHead = screwHead;
  if (value?.hinge === true || value?.hinge === "true") result.hinge = true;
  const hingePin = finiteNumber(value?.hingePin);
  if (hingePin !== null) result.hingePin = clamp(hingePin, MIN_HINGE_PIN, MAX_HINGE_PIN);
  const hingeGap = finiteNumber(value?.hingeGap);
  if (hingeGap !== null) result.hingeGap = clamp(hingeGap, MIN_HINGE_GAP, MAX_HINGE_GAP);
  const hingePinPlay = finiteNumber(value?.hingePinPlay);
  if (hingePinPlay !== null) result.hingePinPlay = clamp(hingePinPlay, MIN_HINGE_PIN_PLAY, MAX_HINGE_PIN_PLAY);
  // An odd number, so the body holds both ends; 0 leaves it to the hinge's length.
  const hingeKnuckles = finiteNumber(value?.hingeKnuckles);
  if (hingeKnuckles !== null) {
    const whole = Math.round(clamp(hingeKnuckles, 0, MAX_HINGE_KNUCKLES));
    result.hingeKnuckles = whole === 0 ? 0 : Math.max(3, whole % 2 ? whole : whole + 1);
  }
  if (value?.hingePrintPin === true || value?.hingePrintPin === "true") result.hingePrintPin = true;
  const hingeSide = typeof value?.hingeSide === "string" ? value.hingeSide.trim().toLowerCase() : "";
  if ((LID_HINGE_SIDES as readonly string[]).includes(hingeSide)) result.hingeSide = hingeSide as LidHingeSide;
  if (value?.hingeTeardrop === false || value?.hingeTeardrop === "false") result.hingeTeardrop = false;
  const hingeStyle = typeof value?.hingeStyle === "string" ? value.hingeStyle.trim().toLowerCase() : "";
  if ((LID_HINGE_STYLES as readonly string[]).includes(hingeStyle)) result.hingeStyle = hingeStyle as LidHingeStyle;
  if (value?.hingeEndPlugs === true || value?.hingeEndPlugs === "true") result.hingeEndPlugs = true;
  if (value?.hingeWallFill === true || value?.hingeWallFill === "true") result.hingeWallFill = true;
  if (value?.hingeSnap === true || value?.hingeSnap === "true") result.hingeSnap = true;
  if (value?.hingeDots === true || value?.hingeDots === "true") result.hingeDots = true;
  const hingeDotReach = finiteNumber(value?.hingeDotReach);
  if (hingeDotReach !== null) result.hingeDotReach = normalizeLidHingeDotReach(hingeDotReach);
  if (value?.twoCorners === true || value?.twoCorners === "true") result.twoCorners = true;
  if (value?.clickBumps === true || value?.clickBumps === "true") result.clickBumps = true;
  const clickBumpHeight = finiteNumber(value?.clickBumpHeight);
  if (clickBumpHeight !== null) result.clickBumpHeight = clamp(clickBumpHeight, MIN_CLICK_BUMP_HEIGHT, MAX_CLICK_BUMP_HEIGHT);
  const clickBumpsOn = typeof value?.clickBumpsOn === "string" ? value.clickBumpsOn.trim().toLowerCase() : "";
  if ((LID_CLICK_BUMPS_ON as readonly string[]).includes(clickBumpsOn)) result.clickBumpsOn = clickBumpsOn as LidClickBumpsOn;
  if (value?.slideStops === true || (value?.slideStops as unknown) === "true") result.slideStops = true;
  const slideStopBumps = typeof value?.slideStopBumps === "string" ? value.slideStopBumps.trim().toLowerCase() : "";
  if ((LID_SLIDE_STOP_BUMPS as readonly string[]).includes(slideStopBumps)) result.slideStopBumps = slideStopBumps as LidSlideStopBumps;
  const slideStopHeight = finiteNumber(value?.slideStopHeight);
  if (slideStopHeight !== null) result.slideStopHeight = clamp(slideStopHeight, MIN_SLIDE_STOP_HEIGHT, MAX_CLICK_BUMP_HEIGHT);
  const handle = typeof value?.handle === "string" ? value.handle.trim().toLowerCase() : "";
  if ((LID_HANDLES as readonly string[]).includes(handle)) result.handle = handle as LidHandle;
  const notches = finiteNumber(value?.notches);
  if (notches !== null && (LID_NOTCH_COUNTS as readonly number[]).includes(notches)) result.notches = notches as LidNotchCount;
  const threadPitch = finiteNumber(value?.threadPitch);
  if (threadPitch !== null) result.threadPitch = clamp(threadPitch, MIN_LID_THREAD_PITCH, MAX_LID_THREAD_PITCH);
  const threadTurns = finiteNumber(value?.threadTurns);
  if (threadTurns !== null) result.threadTurns = clamp(threadTurns, MIN_LID_THREAD_TURNS, MAX_LID_THREAD_TURNS);
  const threadOffset = finiteNumber(value?.threadOffset);
  if (threadOffset !== null) result.threadOffset = clamp(threadOffset, MIN_LID_THREAD_OFFSET, MAX_LID_THREAD_OFFSET);
  // Written as the standard is ("PCO 1881", "GL45", "mason-70") or as the list has it.
  const threadStandard = typeof value?.threadStandard === "string" ? value.threadStandard.toLowerCase().replace(/[\s_-]+/g, "") : "";
  if ((LID_THREAD_STANDARDS as readonly string[]).includes(threadStandard)) result.threadStandard = threadStandard as LidThreadStandard;
  const bayonetLugs = finiteNumber(value?.bayonetLugs);
  if (bayonetLugs !== null) result.bayonetLugs = Math.round(clamp(bayonetLugs, MIN_BAYONET_LUGS, MAX_BAYONET_LUGS));
  const bayonetDepth = finiteNumber(value?.bayonetDepth);
  if (bayonetDepth !== null) result.bayonetDepth = clamp(bayonetDepth, MIN_BAYONET_DEPTH, MAX_BAYONET_DEPTH);
  const bayonetAxialGap = finiteNumber(value?.bayonetAxialGap);
  if (bayonetAxialGap !== null) result.bayonetAxialGap = clamp(bayonetAxialGap, MIN_BAYONET_AXIAL_GAP, MAX_BAYONET_AXIAL_GAP);
  const bayonetDetent = finiteNumber(value?.bayonetDetent);
  if (bayonetDetent !== null) result.bayonetDetent = clamp(bayonetDetent, 0, MAX_BAYONET_DETENT);
  const slideSide = typeof value?.slideSide === "string" ? value.slideSide.trim().toLowerCase() : "";
  if ((LID_HINGE_SIDES as readonly string[]).includes(slideSide)) result.slideSide = slideSide as LidHingeSide;
  const slideFrame = finiteNumber(value?.slideFrame);
  if (slideFrame !== null) result.slideFrame = clamp(slideFrame, 0, MAX_SLIDE_FRAME);
  if (value?.stackTop === true || value?.stackTop === "true") result.stackTop = true;
  if (value?.stackNoFoot === true || value?.stackNoFoot === "true") result.stackNoFoot = true;
  else if (value?.stackNoFoot === false || value?.stackNoFoot === "false") result.stackNoFoot = false;
  if (value?.gasket === true || value?.gasket === "true") result.gasket = true;
  const gasketWidth = finiteNumber(value?.gasketWidth);
  if (gasketWidth !== null) result.gasketWidth = clamp(gasketWidth, MIN_LID_GASKET_WIDTH, MAX_LID_GASKET_WIDTH);
  const gasketDepth = finiteNumber(value?.gasketDepth);
  if (gasketDepth !== null) result.gasketDepth = clamp(gasketDepth, MIN_LID_GASKET_DEPTH, MAX_LID_GASKET_DEPTH);
  const gasketRise = finiteNumber(value?.gasketRise);
  if (gasketRise !== null) result.gasketRise = clamp(gasketRise, MIN_LID_GASKET_RISE, MAX_LID_GASKET_RISE);
  if (value?.leaveOpenings === false || value?.leaveOpenings === "false") result.leaveOpenings = false;
  else if (value?.leaveOpenings === true || value?.leaveOpenings === "true") result.leaveOpenings = true;
  // Whole degrees; 0 leaves the turn to the lugs, and one set by hand is MIN_BAYONET_TURN at least.
  const turn = finiteNumber(value?.bayonetTurn);
  if (turn !== null) {
    const whole = Math.round(clamp(turn, 0, MAX_BAYONET_TURN));
    result.bayonetTurn = whole === 0 ? 0 : Math.max(MIN_BAYONET_TURN, whole);
  }
  if (value?.tether === true || value?.tether === "true") result.tether = true;
  if (value?.flushBase === true || value?.flushBase === "true") result.flushBase = true;
  else if (value?.flushBase === false || value?.flushBase === "false") result.flushBase = false;
  if (value?.openThrough === true || value?.openThrough === "true") result.openThrough = true;
  else if (value?.openThrough === false || value?.openThrough === "false") result.openThrough = false;
  if (value?.flipTop === true || value?.flipTop === "true") result.flipTop = true;
  const flipTopOpening = finiteNumber(value?.flipTopOpening);
  if (flipTopOpening !== null) result.flipTopOpening = clamp(flipTopOpening, MIN_FLIP_TOP_OPENING, MAX_FLIP_TOP_OPENING);
  const topEdge = typeof value?.topEdge === "string" ? value.topEdge.trim().toLowerCase() : "";
  if ((LID_TOP_EDGES as readonly string[]).includes(topEdge)) result.topEdge = topEdge as LidTopEdge;
  const topEdgeSize = finiteNumber(value?.topEdgeSize);
  if (topEdgeSize !== null) result.topEdgeSize = clamp(topEdgeSize, MIN_LID_TOP_EDGE, MAX_LID_TOP_EDGE);
  const gripNotches = finiteNumber(value?.gripNotches);
  if (gripNotches !== null) result.gripNotches = Math.round(clamp(gripNotches, 0, MAX_LID_GRIP_NOTCHES));
  const gripWidth = finiteNumber(value?.gripWidth);
  if (gripWidth !== null) result.gripWidth = clamp(gripWidth, MIN_LID_GRIP_WIDTH, MAX_LID_GRIP_WIDTH);
  const gripDepth = finiteNumber(value?.gripDepth);
  if (gripDepth !== null) result.gripDepth = clamp(gripDepth, MIN_LID_GRIP_DEPTH, MAX_LID_GRIP_DEPTH);
  const latches = finiteNumber(value?.latches);
  if (latches !== null) result.latches = Math.round(clamp(latches, 0, MAX_LID_LATCHES));
  if (value?.latchBack === true || value?.latchBack === "true") result.latchBack = true;
  const latchSides = finiteNumber(value?.latchSides);
  if (latchSides !== null) result.latchSides = Math.round(clamp(latchSides, 0, MAX_LID_LATCHES));
  const latchWidth = finiteNumber(value?.latchWidth);
  if (latchWidth !== null) result.latchWidth = clamp(latchWidth, MIN_LID_LATCH_WIDTH, MAX_LID_LATCH_WIDTH);
  const latchGrip = finiteNumber(value?.latchGrip);
  if (latchGrip !== null) result.latchGrip = clamp(latchGrip, MIN_LID_LATCH_GRIP, MAX_LID_LATCH_GRIP);
  if (value?.latchInPlace === true || value?.latchInPlace === "true") result.latchInPlace = true;
  if (value?.centreOnPlate === false || value?.centreOnPlate === "false") result.centreOnPlate = false;
  else if (value?.centreOnPlate === true || value?.centreOnPlate === "true") result.centreOnPlate = true;
  if (value?.placeOnBox === false || value?.placeOnBox === "false") result.placeOnBox = false;
  else if (value?.placeOnBox === true || value?.placeOnBox === "true") result.placeOnBox = true;
  const latchStyle = typeof value?.latchStyle === "string" ? value.latchStyle.trim() : "";
  if ((LID_LATCH_STYLES as readonly string[]).includes(latchStyle)) result.latchStyle = latchStyle as LidLatchStyle;
  const turnLength = finiteNumber(value?.turnLength);
  if (turnLength !== null) result.turnLength = clamp(turnLength, MIN_LID_TURN_LENGTH, MAX_LID_TURN_LENGTH);
  const hookLength = finiteNumber(value?.hookLength);
  if (hookLength !== null) result.hookLength = clamp(hookLength, MIN_LID_HOOK_LENGTH, MAX_LID_HOOK_LENGTH);
  const drawClamp = finiteNumber(value?.drawClamp);
  if (drawClamp !== null) result.drawClamp = clamp(drawClamp, MIN_LID_DRAW_CLAMP, MAX_LID_DRAW_CLAMP);
  const snapUndercut = finiteNumber(value?.snapUndercut);
  if (snapUndercut !== null) result.snapUndercut = clamp(snapUndercut, MIN_LID_SNAP_UNDERCUT, MAX_LID_SNAP_UNDERCUT);
  const boltDiameter = finiteNumber(value?.boltDiameter);
  if (boltDiameter !== null) result.boltDiameter = clamp(boltDiameter, MIN_LID_BOLT_DIAMETER, MAX_LID_BOLT_DIAMETER);
  const boltPlay = finiteNumber(value?.boltPlay);
  if (boltPlay !== null) result.boltPlay = clamp(boltPlay, MIN_LID_BOLT_PLAY, MAX_LID_BOLT_PLAY);
  const boltTravel = finiteNumber(value?.boltTravel);
  if (boltTravel !== null) result.boltTravel = clamp(boltTravel, MIN_LID_BOLT_TRAVEL, MAX_LID_BOLT_TRAVEL);
  const sliderWidth = finiteNumber(value?.sliderWidth);
  if (sliderWidth !== null) result.sliderWidth = clamp(sliderWidth, MIN_LID_SLIDER_WIDTH, MAX_LID_SLIDER_WIDTH);
  const sliderPlay = finiteNumber(value?.sliderPlay);
  if (sliderPlay !== null) result.sliderPlay = clamp(sliderPlay, MIN_LID_SLIDER_PLAY, MAX_LID_SLIDER_PLAY);
  if (typeof value?.latchLabel === "string") result.latchLabel = value.latchLabel.replace(/\s+/g, " ").trim().slice(0, MAX_LID_LATCH_LABEL).trim();
  const labelSide = typeof value?.labelSide === "string" ? value.labelSide.trim().toLowerCase() : "";
  if ((LID_LABEL_SIDES as readonly string[]).includes(labelSide)) result.labelSide = labelSide as LidLabelSide;
  // Any angle goes to the nearest quarter turn, a negative one counted the other way round: -90 is 270.
  const labelTurn = finiteNumber(value?.labelTurn);
  if (labelTurn !== null) result.labelTurn = ((((Math.round(labelTurn / 90) * 90) % 360) + 360) % 360) as LidLabelTurn;
  // Nothing, or less than nothing, is the automatic size; a size is in tenths of a millimetre within its limits.
  const labelSize = finiteNumber(value?.labelSize);
  if (labelSize !== null) result.labelSize = labelSize <= 0 ? 0 : clamp(Math.round(labelSize * 10) / 10, MIN_LID_LABEL_SIZE, MAX_LID_LABEL_SIZE);
  const labelSpacing = finiteNumber(value?.labelSpacing);
  if (labelSpacing !== null) result.labelSpacing = clamp(Math.round(labelSpacing * 10) / 10, MIN_TEXT_SPACING, MAX_TEXT_SPACING);
  // Never the defaults' own list: one for each compartment, the empty ones at the end left out.
  const labels = (Array.isArray(value?.labels) ? value.labels : result.labels).slice(0, MAX_LID_LABELS)
    .map((label) => (typeof label === "string" || typeof label === "number" ? String(label).replace(/\s+/g, " ").trim().slice(0, MAX_LID_LABEL_LENGTH).trim() : ""));
  while (labels.length && !labels[labels.length - 1]) labels.pop();
  result.labels = labels;
  const split = typeof value?.split === "string" ? value.split.trim().toLowerCase() : "";
  if ((LID_SPLITS as readonly string[]).includes(split)) result.split = split as LidSplit;
  // Whole numbers of at least one compartment, given as a list or written as "2, 1"; anything else is left out.
  const counts = Array.isArray(value?.splitCounts) ? value.splitCounts : typeof value?.splitCounts === "string" ? value.splitCounts.split(/[\s,;+]+/) : result.splitCounts;
  result.splitCounts = counts
    .map((count) => (typeof count === "number" || typeof count === "string" ? finiteNumber(count) : null))
    .filter((count): count is number => count !== null && count >= 1)
    .map((count) => Math.round(Math.min(count, MAX_LID_LABELS)))
    .slice(0, MAX_LID_SPLIT_LIDS);
  // A cap's hinge sits below its rim, outside (Discussion #1220): the other styles do not go with a cap.
  result.hingeStyle = lidHingeStyle(result);
  return result;
}

/** Whether labels for the compartments go with this kind of lid: one with a plate over the opening that is pushed or laid on. */
export function lidLabelsFit(options: Pick<LidOptions, "type">) {
  return options.type === "plug" || options.type === "cap" || options.type === "both" || options.type === "flat";
}

/**
 * Whether magnets, a hinge, click bumps and a handle go with this kind of lid: a screw lid (screwed on or in) holds by its
 * thread and a bayonet lid by its lugs, all turned to close, so none of them does.
 */
export function lidTakesExtras(options: Pick<LidOptions, "type">) {
  return options.type !== "screw" && options.type !== "screwIn" && !lidIsBayonet(options);
}

/** Whether this is a bayonet lid, its lugs on the body's outside or inside its opening (Discussion #3267). */
export function lidIsBayonet(options: Pick<LidOptions, "type">) {
  return options.type === "bayonet" || options.type === "bayonetIn";
}

/**
 * Whether a flush base goes with this kind of lid (Discussion #2148): a screw lid's cap is wider than the body by its
 * thread, the gap and its wall, and the body can be widened below it to match.
 */
export function lidFlushBaseFits(options: Pick<LidOptions, "type">) {
  return options.type === "screw";
}

/**
 * Whether a lid can be open through (Discussion #2519): a screw-in lid's plug is a ring, and its hole can go on through
 * the plate, so the lid is a threaded ring for joining tubes end to end.
 */
export function lidOpenThroughFits(options: Pick<LidOptions, "type">) {
  return options.type === "screwIn";
}

/**
 * Whether a gasket goes with this lid: its plate has to lie on the rim and press the ring down all round. A screw-in or
 * bayonet lid's thread or lugs, a slide-in lid's grooves, a flush hinge's knuckles and a pivot lid's place in the opening
 * are where the groove would go, a standard's neck is as thin as the standard has it, and a stacking top's foot widens
 * above the rim. Click bumps are too weak to hold a lid down on the ring, and so are the two dots of a hinge without a pin
 * (Discussion #2924); lids split over the dividers would need a ring each.
 */
export function lidGasketFits(options: Pick<LidOptions, "type" | "threadStandard" | "hinge" | "hingeStyle" | "stackTop" | "split" | "clickBumps"> & Partial<Pick<LidOptions, "hingeDots">>) {
  const onRim = options.type === "plug" || options.type === "cap" || options.type === "both" || options.type === "flat" || (options.type === "screw" && options.threadStandard === "own");
  const hinged = options.hinge && LID_HINGE_TYPES.includes(options.type);
  return onRim && !(hinged && lidHingeStyle(options) !== "outside") && !lidHingeHasDots(options) && !(options.stackTop && lidStackTopFits(options))
    && !(options.split !== "none" && lidSplitFits(options)) && !(options.clickBumps && lidClickBumpsFit(options));
}

/** Whether this lid turns on two dots instead of a pin (Discussion #2924): a hinge that goes outside, with `hingeDots`. */
export function lidHingeHasDots(options: Pick<LidOptions, "type" | "hinge" | "hingeStyle"> & Partial<Pick<LidOptions, "hingeDots">>) {
  return options.hinge && options.hingeDots === true && LID_HINGE_TYPES.includes(options.type) && lidHingeStyle(options) === "outside";
}

/** Whether a tether goes with this kind of lid: it keeps a cap that is turned off the body, a screw or a bayonet cap. */
export function lidTetherFits(options: Pick<LidOptions, "type">) {
  return options.type === "screw" || options.type === "bayonet";
}

/**
 * Whether magnets go with this kind of lid: not where the extras do not (`lidTakesExtras`), nor with a slide-in lid, whose
 * plate lies between the walls with no rim under it for their pockets and slides out rather than lifting off. A hinge
 * goes only with the kinds in LID_HINGE_TYPES; click bumps and a handle do go with a slide-in lid.
 */
export function lidTakesMagnets(options: Pick<LidOptions, "type">) {
  return lidTakesExtras(options) && !lidSlides(options);
}

/** Whether the lid slides on rather than going on from above: slid in between the walls, or over them from outside. */
export function lidSlides(options: Pick<LidOptions, "type">) {
  return options.type === "slide" || options.type === "slideOver";
}


/**
 * Whether latches go with this kind of lid: those whose plate is as large as the body, so its edge lies over the body's
 * wall and the two pins line up: a plug lid and a flat one, as a hinge.
 */
export function lidLatchesFit(options: Pick<LidOptions, "type">) {
  return options.type === "plug" || options.type === "flat";
}

/**
 * Where the latches go along the front (least y) of an outline seen from above, and how far out the front is there.
 * `margin` keeps them that far from both ends of the straight stretch, so latches on two sides that meet at a corner do
 * not run into each other there (Discussion #2401).
 */
export function lidLatchPlaces(polygons: readonly (readonly Point[])[], count: number, span: number, margin = 0): { front: number; places: number[] } | null {
  const points = polygons.flat();
  if (!points.length || count < 1) return null;
  const front = Math.min(...points.map(([, y]) => y));
  // The straight stretch of the front, where the wall runs along x; the latches are spread evenly along it.
  const near = points.filter(([, y]) => y <= front + 0.05).map(([x]) => x);
  const from = Math.min(...near) + margin;
  const to = Math.max(...near) - margin;
  if (!(to > from)) return null;
  if ((to - from) / count < span + 1) return null;
  const places = Array.from({ length: count }, (_, index) => from + ((to - from) * (index + 0.5)) / count);
  // Each latch stands on the straight wall, its cheeks too.
  for (const middle of places) {
    for (const x of [middle - span / 2, middle, middle + span / 2]) {
      const y = frontAt(polygons, x);
      if (y === null || Math.abs(y - front) > 0.05) return null;
    }
  }
  return { front, places };
}

/**
 * The sides of the body the latches go on, each as the turn that brings it to the front (least y) and how many latches
 * it takes: the side the lid opens at; without a hinge also the back with `latchBack`, and the left and right sides with
 * `latchSides`, each with that many of their own (Discussion #2401). A hinge keeps its side and the ones beside it free.
 */
export function lidLatchSides(options: Pick<LidOptions, "latches" | "latchBack" | "latchSides" | "hinge">, frontTurn: number): { turn: number; count: number }[] {
  const sides = [{ turn: frontTurn, count: options.latches }];
  if (options.hinge || options.latches < 1) return sides;
  if (options.latchBack) sides.push({ turn: frontTurn + 180, count: options.latches });
  if (options.latchSides > 0) sides.push({ turn: frontTurn + 90, count: options.latchSides }, { turn: frontTurn + 270, count: options.latchSides });
  return sides;
}

/**
 * How far from the ends of each side's straight stretch the latches keep: with latches on the left and right sides too,
 * half a latch's span, so two latches either side of a corner stay clear of each other; otherwise nothing, as before.
 */
export function lidLatchMargin(sides: readonly { turn: number }[], span: number) {
  const turns = new Set(sides.map(({ turn }) => ((turn % 360) + 360) % 360));
  return sides.some(({ turn }) => turns.has((((turn + 90) % 360) + 360) % 360)) ? span / 2 : 0;
}

/**
 * How far a slider latch's dovetail slot sits below the middle of its 9 mm rail: none up to a play of 0.3 mm, then as much as
 * keeps 0.3 mm of the rail over the slot's deepest, widest point (the rail's slope below leaves far more there).
 */
export function sliderSlotDrop(play: number) {
  return Math.max(0, 2 * play - 0.6);
}

/**
 * Whether the top rim can be rounded or chamfered: a screw or bayonet cap, round as it is (Discussion #1426), but not with a
 * tether, whose collar stands on that rim and builds it square again, nor on a stacking top, whose tray rim stands there.
 */
export function lidTopEdgeFits(options: Pick<LidOptions, "type"> & { tether?: boolean; stackTop?: boolean }) {
  return (options.type === "screw" || options.type === "bayonet") && !options.tether && !options.stackTop;
}

/** How far a cap's top rim is rounded or chamfered: the size asked for, at most the plate's thickness so the rim stays whole. */
export function lidTopEdgeSize(options: Pick<LidOptions, "topEdgeSize" | "thickness">) {
  return Math.min(options.topEdgeSize, options.thickness);
}

/**
 * A screw or bayonet cap with its outer top rim rounded or chamfered (`topEdge`, Discussion #1426), in the frame where z
 * is up and the plate's top is `plateTop`: a ring turned about the cap's axis cuts the corner away, `size` down the side
 * and in across the top. It reaches no deeper than the plate, so the cap's thread and rim are left as they are; turned
 * over to print, that rim lies on the plate, where a chamfer prints cleanly and a small rounding does too.
 */
function capWithTopEdge(runtime: ManifoldToplevel, cap: ManifoldSolid, centre: Point, capRadius: number, plateTop: number, options: LidOptions, created: { delete?: () => void }[]) {
  if (options.topEdge === "square") return cap;
  const size = lidTopEdgeSize(options);
  if (!(size > 0)) return cap;
  const sides = Math.min(512, Math.max(96, 4 * Math.ceil((2 * Math.PI * capRadius) / SCREW_STEP / 4)));
  const out = capRadius + 1;
  // From the plate's top, round the corner and down the side, in (distance from the axis, height).
  const corner: [number, number][] = options.topEdge === "chamfer"
    ? [[capRadius, plateTop - size], [capRadius - size, plateTop]]
    : Array.from({ length: 17 }, (_unused, index): [number, number] => {
        const angle = (index / 16) * (Math.PI / 2);
        return [capRadius - size + size * Math.cos(angle), plateTop - size + size * Math.sin(angle)];
      });
  const points: [number, number][] = [[capRadius - size, plateTop + 1], [out, plateTop + 1], [out, plateTop - size], ...corner];
  const profile = keep(created, new runtime.CrossSection([points], "NonZero"));
  const ring = keep(created, keep(created, profile.revolve(sides)).translate([centre[0], centre[1], 0]));
  return keep(created, cap.subtract(ring));
}

/**
 * Whether finger notches go round the cap's rim (Discussion #2777): a screw or bayonet cap, which is turned by hand, but
 * not with a tether, whose collar goes round that rim, nor on a stacking top, which prints upright with its own foot.
 */
export function lidGripFits(options: Pick<LidOptions, "type"> & { tether?: boolean; stackTop?: boolean }) {
  return (options.type === "screw" || options.type === "bayonet") && !options.tether && !options.stackTop;
}

/**
 * A cap's finger notches as they are made (Discussion #2777): how many, how wide each is across at the ridges' outer face
 * and how deep, in mm, and how far that face reaches from the axis. Null without notches.
 */
export type LidGrip = { count: number; width: number; depth: number; outer: number };

/**
 * The finger notches round a cap whose rim reaches `capRadius` from the axis (Discussion #2777). They are not cut into the
 * rim, whose wall outside the thread or the lugs is only `wall` thick: ridges stand out of it `gripDepth` far instead, and
 * the notches lie between them, down to the rim's own face. So the notches can be as deep as a hand wants, and the cap is
 * as strong as without them. Each notch is a round hollow, an arc as wide as `gripWidth` at the ridges' outer face and
 * at most half as deep as it is wide. The width is held to what leaves GRIP_MIN_RIDGE of the room from one notch to the
 * next as a ridge; where that is less than MIN_LID_GRIP_WIDTH, there are as many notches as fit that wide instead.
 */
export function lidGripPlan(options: Pick<LidOptions, "gripNotches" | "gripWidth" | "gripDepth">, capRadius: number): LidGrip | null {
  let count = Math.round(options.gripNotches);
  if (!(count > 0) || !(capRadius > 0)) return null;
  // The straight distance between two neighbouring notches' middles on the ridges' outer face is 2 sin(180 / count)
  // times that face's radius, and a notch may take all but the ridge's share of it: `share` times the radius. The face
  // lies `depth` out from the rim, and the depth is held to half the width: where that holds, the width is what the
  // share of the rim's radius and half the width gives, w = share (r + w / 2).
  const share = (notches: number) => (1 - GRIP_MIN_RIDGE) * 2 * Math.sin(Math.PI / Math.max(notches, 2));
  const fit = (notches: number) => {
    const width = Math.min(options.gripWidth, share(notches) * (capRadius + options.gripDepth));
    if (options.gripDepth <= width / 2) return { width, depth: options.gripDepth };
    const held = Math.min(options.gripWidth, (share(notches) * capRadius) / (1 - share(notches) / 2));
    return { width: held, depth: held / 2 };
  };
  while (count > 2 && fit(count).width < MIN_LID_GRIP_WIDTH) count -= 1;
  const { width, depth } = fit(count);
  return { count, width, depth, outer: capRadius + depth };
}

/**
 * A screw or bayonet cap with its finger notches (`lidGripPlan`, Discussion #2777), in the frame where z is up: a ring of
 * ridges round the rim from the mouth at `low` to the plate's top at `plateTop`, reaching GRIP_OVERLAP (at most half of a
 * thin `wall`, so not into the thread or a bayonet's slot) into the rim so
 * the two are one, a round notch between each two ridges, the first on the x axis. The notches stand upright, so the cap
 * prints turned over on its plate without support.
 */
function capWithGrip(runtime: ManifoldToplevel, cap: ManifoldSolid, centre: Point, capRadius: number, low: number, plateTop: number, grip: LidGrip, wall: number, created: { delete?: () => void }[]) {
  const sides = Math.min(512, Math.max(96, 4 * Math.ceil((2 * Math.PI * grip.outer) / SCREW_STEP / 4)));
  // The notch is an arc through the ridges' outer face, `width` apart, that reaches GRIP_OVERCUT past the rim's face.
  const sag = grip.depth + GRIP_OVERCUT;
  const half = grip.width / 2;
  const radius = (half * half + sag * sag) / (2 * sag);
  const middle = grip.outer - sag + radius;
  const notchSides = Math.max(24, 4 * Math.ceil((2 * Math.PI * radius) / SCREW_STEP / 4));
  let ring = keep(created, keep(created, runtime.CrossSection.circle(grip.outer, sides)).subtract(keep(created, runtime.CrossSection.circle(capRadius - Math.min(GRIP_OVERLAP, wall / 2), sides))));
  const notches = Array.from({ length: grip.count }, (_unused, index) => {
    const angle = (index / grip.count) * 2 * Math.PI;
    return keep(created, keep(created, runtime.CrossSection.circle(radius, notchSides)).translate([middle * Math.cos(angle), middle * Math.sin(angle)]));
  });
  ring = keep(created, ring.subtract(keep(created, runtime.CrossSection.union(notches))));
  const ridges = keep(created, keep(created, ring.extrude(plateTop - low)).translate([centre[0], centre[1], low]));
  return keep(created, cap.add(ridges));
}

/**
 * Where a latch's pin sits on a lid with a stacking top, which prints upright: high enough over the lid's flare that its
 * cheeks, round the pin `reach` out from the face, grow out of the face above the flare at 45 degrees. Never lower than
 * on a lid without one.
 */
export function stackLatchPin(measures: Pick<LidLatchMeasures, "reach" | "cheekRadius" | "rim">, top: number, flareHeight: number, thickness: number) {
  return Math.max(top + thickness - measures.rim, top + flareHeight + measures.reach + measures.cheekRadius * Math.SQRT2 + 0.05);
}

/** Turned over about the x axis: y and z change sign, nothing is mirrored. */
const TURNED_OVER: Mat4 = [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1];

/** Moves done one after the other, the last one given first, as one matrix (by columns, as `Mat4` is). */
function movesJoined(...moves: readonly (readonly number[])[]): number[] {
  return moves.reduce<number[]>((left, right) => Array.from({ length: 16 }, (_, at) => {
    const [column, row] = [Math.floor(at / 4), at % 4];
    return [0, 1, 2, 3].reduce((sum, index) => sum + left[index * 4 + row] * right[column * 4 + index], 0);
  }), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

/** A shift as a matrix. */
const shifted = (x: number, y: number, z: number): Mat4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];

/** A turn, a matrix without a shift, the other way round. */
const turnedBack = (turn: readonly number[]): number[] => Array.from({ length: 16 }, (_, at) => turn[(at % 4) * 4 + Math.floor(at / 4)]);

/** The cross-section of a clip printed in place on the lid, its socket on the lid's pin closed (see `lidLatchInPlaceParts`), in the clip's frame. */
function latchInPlaceSection(runtime: ManifoldToplevel, parts: ReturnType<typeof lidLatchInPlaceParts>, created: { delete?: () => void }[]) {
  const rect = ({ v, n }: { v: [number, number]; n: [number, number] }) =>
    keep(created, keep(created, runtime.CrossSection.square([v[1] - v[0], n[1] - n[0]])).translate([v[0], n[0]]));
  // As many sides round the ring as the profile's arcs have, a side every 7.5 degrees.
  const circle = (radius: number) =>
    keep(created, keep(created, runtime.CrossSection.circle(radius, 48)).translate(parts.ring.centre));
  const clip = keep(created, new runtime.CrossSection([parts.profile], "NonZero"));
  const closed = keep(created, keep(created, clip.add(circle(parts.ring.outside))).subtract(circle(parts.ring.hole)));
  return keep(created, keep(created, closed.add(rect(parts.foot))).subtract(rect(parts.clear)));
}

/** The kinds of lid a stacking top goes with: all but the lids that turn in the opening (screwed in, a bayonet inside) and the slide-in lid, so far. */
export const LID_STACK_TOP_TYPES: readonly LidType[] = ["plug", "flat", "cap", "both", "screw", "bayonet"];
export function lidStackTopFits(options: Pick<LidOptions, "type">) {
  return LID_STACK_TOP_TYPES.includes(options.type);
}

/** Whether a stacking top has a solid foot that can be left out (Issue #3297): on all its kinds of lid but a flat one, which has none. */
export function lidStackNoFootFits(options: Pick<LidOptions, "type" | "stackTop">) {
  return options.stackTop && lidStackTopFits(options) && options.type !== "flat";
}

/** The kinds of lid that can be split over a box's compartments: those with a plate laid or pushed on, not a stacking top. */
export const LID_SPLIT_TYPES: readonly LidType[] = ["plug", "cap", "both", "flat"];
export function lidSplitFits(options: Pick<LidOptions, "type" | "stackTop">) {
  return LID_SPLIT_TYPES.includes(options.type) && !options.stackTop;
}

/**
 * Whether split lids are cut along x, the row of compartments running from the left to the right: with the hinge at the
 * back or the front, and without a hinge. With it on the left or the right, the row runs from the back to the front, so
 * every lid has its share of that side for its own hinge.
 */
export function lidSplitAlongX(options: Pick<LidOptions, "hinge" | "hingeSide"> & { split?: LidSplit }) {
  // Double doors are hinged on the two sides across from each other, so they are cut the other way: along the hinge.
  if (options.split === "doors") return options.hingeSide === "left" || options.hingeSide === "right";
  return !options.hinge || options.hingeSide === "back" || options.hingeSide === "front";
}

/**
 * Where double doors meet (`LidOptions.split` `doors`), along the row (`lidSplitAlongX`) from `low` to `high`, the
 * box's outline's ends: in the middle of the divider nearest the middle, as long as it is within
 * LID_DOORS_DIVIDER_REACH of the box's length from it, so each door rests on its half of it; otherwise in the middle of
 * the box, over the open compartment. `columns` are the compartments' stretches along the row (`lidSplitColumns`), in
 * any order.
 */
export function lidDoorsCut(columns: readonly (readonly [number, number])[], low: number, high: number): number {
  const middle = (low + high) / 2;
  const sorted = [...columns].sort((a, b) => a[0] - b[0]);
  let best: number | null = null;
  for (let index = 1; index < sorted.length; index += 1) {
    const divider = (sorted[index - 1][1] + sorted[index][0]) / 2;
    if (best === null || Math.abs(divider - middle) < Math.abs(best - middle)) best = divider;
  }
  return best !== null && Math.abs(best - middle) <= LID_DOORS_DIVIDER_REACH * (high - low) ? best : middle;
}

/**
 * The columns of compartments a split lid is cut between, in the order its lids are counted: the stretch each column
 * takes along the row, from its first compartment's start to its last one's end. `rooms` are the compartments seen from
 * above (`lidRooms`, x to the right and y to the back; the scene's z to the front does as well, `back` says which way
 * the back is: +1 for y, -1 for z), `alongX` the row's direction (`lidSplitAlongX`). Compartments whose stretches overlap
 * are one column, as the rows of a grid of 3 by 3 are three columns; the row runs from the left to the right, or from
 * the back to the front. A box without dividers across the row has one column; one without compartments none.
 */
export function lidSplitColumns(rooms: readonly { points: readonly (readonly [number, number])[] }[], alongX: boolean, back: 1 | -1 = 1): [number, number][] {
  const axis = alongX ? 0 : 1;
  const stretches = rooms
    .filter((room) => room.points.length >= 3)
    .map((room): [number, number] => {
      const values = room.points.map((point) => point[axis]);
      return [Math.min(...values), Math.max(...values)];
    })
    .sort((a, b) => a[0] - b[0]);
  const columns: [number, number][] = [];
  for (const stretch of stretches) {
    const last = columns[columns.length - 1];
    // Overlapping by more than a hair: the same column (rounding leaves neighbours a few millionths apart).
    if (last && stretch[0] < last[1] - LID_SPLIT_TOUCH) last[1] = Math.max(last[1], stretch[1]);
    else columns.push([stretch[0], stretch[1]]);
  }
  // From the back to the front: the larger y first, or the smaller z.
  return !alongX && back === 1 ? columns.reverse() : columns;
}

/** How far two compartments' stretches along the row may overlap and still be two columns, in mm. */
const LID_SPLIT_TOUCH = 0.01;

/**
 * The lids' compartment counts: one for each column with `each`, `splitCounts` with `custom`, and one lid over them all
 * with `none`.
 */
export function lidSplitCounts(options: Pick<LidOptions, "split" | "splitCounts">, columns: number): number[] {
  if (options.split === "each") return Array.from({ length: columns }, () => 1);
  if (options.split === "custom") return [...options.splitCounts];
  return [columns];
}

/**
 * Whether a flip-top goes with this kind of lid: a cap that stays on while the flap in its plate opens, a screw lid's or
 * a bayonet lid's. A lid that is lifted off has no need of one.
 */
export function lidFlipTopFits(options: Pick<LidOptions, "type">) {
  return options.type === "screw" || options.type === "bayonet";
}

/**
 * How far a bayonet's cap is turned to lock, in degrees, unless the turn is set by hand (`bayonetTurn` in the options): a
 * third of the way to the next lug and 45 at most, so one twist of the wrist does it - 45 for two lugs, 40 for three, 30
 * for four.
 */
export function bayonetTurn(lugs: number) {
  return Math.min(45, 120 / lugs);
}

/**
 * A bayonet lug's size for a body `diameter` mm across, in mm: how far it stands out of the wall (`height`, a fortieth of
 * the diameter to a tenth, 1.2 to 2.5) and how wide it is along it at most (`width`, 0.15 of the diameter, 6 to 20); a
 * turn too short for that width makes it narrower (`bayonetPlan`). Its outer face is as tall as it stands out.
 */
export function bayonetLugSize(diameter: number) {
  return { height: clamp(Math.round(diameter / 4) / 10, 1.2, 2.5), width: clamp(0.15 * diameter, 6, 20) };
}

/**
 * A screw lid's thread, in mm, as the vase's screw lid has it (`threadSize` and `threadProfile` in vase-geometry.mjs): a
 * trapezoid with flanks at 45 degrees, so it prints without support, 0.3 of the pitch deep and at most MAX_THREAD_DEPTH;
 * crest and root are as wide as each other, and the flanks take the rest of the pitch. `height` is how far the cap's
 * rim reaches down, and the thread on the body with it: the pitch times the turns.
 */
export function lidThread(options: Pick<LidOptions, "threadPitch" | "threadTurns">) {
  const pitch = options.threadPitch;
  const depth = Math.min(MAX_THREAD_DEPTH, 0.3 * pitch);
  return { pitch, depth, crest: (pitch - 2 * depth) / 2, height: pitch * options.threadTurns };
}

/**
 * A standard's thread as the lid draws it, in mm: its spec, how deep it is (`depth`, from the neck under it to its
 * outside), how wide its tooth is at the root (`root`), how much of the neck it takes up (`length`: its turns times the
 * pitch, and the tooth), where it ends below the rim (`end`), and which sizes of a body's top count as its neck
 * (`neckFrom` to `neckTo`, across).
 */
export function lidStandardThread(standard: Exclude<LidThreadStandard, "own">) {
  const spec = LID_THREAD_STANDARD_SPECS[standard];
  const depth = (spec.major - spec.minor) / 2;
  const root = spec.crest + 2 * depth * Math.tan((spec.flank * Math.PI) / 180);
  const length = spec.turns * spec.pitch + root;
  return { ...spec, depth, root, length, end: spec.start + length, neckFrom: spec.minor - NECK_SMALLER, neckTo: spec.minor + NECK_LARGER };
}

/** Why a body takes no standard's thread, and the cap is made alone: its top is not round, or not the neck's size. */
export type LidCapOnly = { reason: "notRound" } | { reason: "size"; diameter: number };

/**
 * Whether a body's top, as `roundOutline` finds it at the rim (null: not round), is the neck of `standard`: across it,
 * from `neckFrom` at its nearest to `neckTo` at its farthest. Null if it is; otherwise why not, with the top's diameter
 * (its farthest, to a tenth) when it is round.
 */
export function lidNeckFit(standard: Exclude<LidThreadStandard, "own">, round: { outer: number; inner: number } | null): LidCapOnly | null {
  if (!round) return { reason: "notRound" };
  const { neckFrom, neckTo } = lidStandardThread(standard);
  if (2 * round.inner >= neckFrom - 1e-9 && 2 * round.outer <= neckTo + 1e-9) return null;
  return { reason: "size", diameter: Math.round(20 * round.outer) / 10 };
}

/**
 * The size "Fit the body to the neck" makes a body's top, across, in mm (issue #1482): the middle of what counts as the
 * standard's neck (`neckFrom` to `neckTo`), 0.4 mm under the neck itself, so that a body a little off - a cylinder's
 * flat sides, a hollowed body's walls rebuilt by the CAD kernel - still lies well inside it. Its thread's ring is then
 * filled up to the neck's size, and the thread is the standard's all the same.
 */
export function lidNeckDiameter(standard: Exclude<LidThreadStandard, "own">) {
  const { neckFrom, neckTo } = lidStandardThread(standard);
  return Math.round(((neckFrom + neckTo) / 2) * 100) / 100;
}

/** The kinds "Fit the body to the neck" resizes: round across, as tall as they are, and sized by their width and depth. */
const NECK_FIT_KINDS: readonly WorkplaneShape["kind"][] = ["cylinder", "ellipse", "tube", "ring"];

/**
 * Whether a body stands upright, its top where the workplane's top is: turned about the vertical only, or upside down.
 */
function standsUpright(shape: WorkplaneShape) {
  return [shape.rotationX ?? 0, shape.rotationZ ?? 0].every((degrees) => Math.abs(Math.sin((degrees * Math.PI) / 180)) < 1e-6);
}

/** A round primitive the editor resizes exactly: not turned over on its side, not tapered, twisted or sloped. */
function neckFitPrimitive(shape: WorkplaneShape) {
  return NECK_FIT_KINDS.includes(shape.kind) && !shape.importedMesh && !shape.groupedShapes?.length && standsUpright(shape) && !shapeHasShapeDeform(shape) && roundTube(shape);
}

/**
 * A tube or ring is round across only with the round profile outside and a round bore or none (#2556 gave the straight
 * tube square, hexagonal and octagonal profiles); a washer is no neck. Other kinds pass.
 */
function roundTube(shape: WorkplaneShape) {
  if (shape.kind !== "tube" && shape.kind !== "ring") return true;
  const { profile, innerProfile } = tubeProfilesOf(shape);
  return !shape.washer && profile === "round" && (innerProfile === "round" || innerProfile === "none");
}

/**
 * How "Fit the body to the neck" resizes a body (issue #1482), so that Make lid gives it the standard's thread: its
 * width and depth made the neck's (`lidNeckDiameter`), its height kept. Only a body the editor resizes exactly is
 * fitted: a cylinder, an elliptic cylinder (which comes out round), a tube or a ring, standing upright and not
 * tapered, or one of these hollowed with nothing else done to its edges, which the editor hollows again at its new size,
 * the walls as thick as they were. Its sides must leave it round at that size, as `lidNeckFit` measures it (a cylinder
 * of six sides is not). Null for anything else - a mesh, a group, a cone, a body with a fillet round its rim - which the
 * panel only measures.
 */
export function lidNeckFitPatch(shape: WorkplaneShape, standard: Exclude<LidThreadStandard, "own">): { width: number; depth: number; size: number } | null {
  if (shape.hole || isNonSolidShape(shape)) return null;
  const history = shape.edgeTreatmentHistory ?? [];
  const hollowed = shape.importedMesh && history.length === 1 && history[0].feature.kind === "shell" && shellRebuildEntry(shape) === history[0];
  const source = hollowed ? history[0].before : shape;
  if (!neckFitPrimitive(source) || (hollowed && (!standsUpright(shape) || shape.groupedShapes?.length)) || (!hollowed && history.length)) return null;
  const diameter = lidNeckDiameter(standard);
  // Walls grown outward keep their thickness: a neck no wider than they are leaves no cavity (Discussion #2753).
  if (hollowed && diameter - (shapeWidth(shape) - shapeWidth(shellSizingBody(shape))) < 0.2) return null;
  // A polygon's corners lie on the circle, the middles of its sides inside it.
  const sides = roundSideCount(source.sides, diameter, diameter);
  const inner = (diameter / 2) * Math.cos(Math.PI / sides);
  if (diameter / 2 - inner > SCREW_ROUND || lidNeckFit(standard, { outer: diameter / 2, inner })) return null;
  return { width: diameter, depth: diameter, size: diameter };
}

/**
 * Whether the walls of the click bumps can be picked: a lip's bumps, under one lid or under each of a split lid's (each
 * piece's bumps then go only against the dividers, the ones it is cut along included); a cap's go round its outside.
 */
export function lidClickBumpsOnFits(options: Pick<LidOptions, "type">) {
  return options.type === "plug" || options.type === "both";
}

/** Whether a lid can click at every divider across its way (Discussion #3000): a slide-in lid with its click bump. */
export function lidSlideStopsFit(options: Pick<LidOptions, "type" | "clickBumps">) {
  return options.type === "slide" && options.clickBumps;
}

/**
 * Whether click bumps go with these options: they need a lip or a rim, and a pivot lid has neither; a screw lid holds by
 * its thread.
 */
export function lidClickBumpsFit(options: Pick<LidOptions, "type" | "hinge" | "hingeStyle">) {
  return options.type !== "flat" && lidTakesExtras(options) && !(options.hinge && LID_HINGE_TYPES.includes(options.type) && lidHingeStyle(options) === "pivot");
}

/**
 * Whether a pull tab or a finger notch goes with these options: a pivot lid lies in the opening, with no edge to take,
 * and a screw lid is turned, not lifted.
 */
export function lidHandleFits(options: Pick<LidOptions, "type" | "hinge" | "hingeStyle">) {
  return lidTakesExtras(options) && !(options.hinge && LID_HINGE_TYPES.includes(options.type) && lidHingeStyle(options) === "pivot");
}

/**
 * The hinge style a lid really gets: a cap's hinge is always outside, below its rim (Discussion #1220), as a cap has no
 * room in the body's wall for a flush hinge and no plate in the opening to turn on pins.
 */
export function lidHingeStyle(options: Pick<LidOptions, "type" | "hingeStyle">): LidHingeStyle {
  return options.type === "cap" ? "outside" : options.hingeStyle;
}

/**
 * A knuckle's radius for this pin: the lid's hole with the pin's play (the default's unless given) and a wall round it, in
 * mm. The body's knuckles are as large, round a tighter hole.
 */
export function hingeKnuckleRadius(options: Pick<LidOptions, "hingePin"> & Partial<Pick<LidOptions, "hingePinPlay">>) {
  return options.hingePin / 2 + (options.hingePinPlay ?? LID_DEFAULTS.hingePinPlay) + HINGE_KNUCKLE_WALL;
}

/**
 * How much larger than the pin the body's holes are, per side, in mm: for a piece of filament HINGE_PIN_GRIP_SHARE of
 * the pin's play, at least HINGE_PIN_GRIP; HINGE_PRINTED_PIN_GRIP for a pin printed apart. Never more than the pin's
 * play, so the body's holes are never looser than the lid's and its knuckles keep at least HINGE_KNUCKLE_WALL round them.
 */
export function hingePinGrip(options: Pick<LidOptions, "hingePinPlay"> & Partial<Pick<LidOptions, "hingePrintPin">>) {
  return options.hingePrintPin ? Math.min(HINGE_PRINTED_PIN_GRIP, options.hingePinPlay) : filamentPinGrip(options.hingePinPlay);
}

/**
 * The radius of the pin's hole in mm: in the lid's part of the hinge with the pin's play, so the lid turns on it; in the
 * body's only the grip larger than the pin (hingePinGrip), so it sits tight there and does not slide out (#1220).
 */
export function hingePinHoles(options: Pick<LidOptions, "hingePin" | "hingePinPlay"> & Partial<Pick<LidOptions, "hingePrintPin">>) {
  return { lidHole: options.hingePin / 2 + options.hingePinPlay, bodyHole: options.hingePin / 2 + hingePinGrip(options) };
}

/**
 * Where the hinge goes along the back side (the outline's largest y) of an outline seen from above: its axis (y along
 * the frame, z the height), the radius of the pin's hole in the lid's knuckles (with the pin's play, `lidHole`) and in
 * the body's (tight, `bodyHole`), its knuckles from end to end (even ones the body's, odd ones the lid's), how low the
 * body's knuckles reach down its back wall, and how far they reach into it (`reach`). Along a straight stretch long
 * enough for three knuckles, that is where it goes. A round back (a pot, a tube) has none: then the hinge runs along
 * the part of the outline that stays within a knuckle's radius of the back (`curved`), and the body's knuckles and the
 * lid's web reach as far in as the wall falls away there. An error when even that is too short for three knuckles, or
 * the body is too low for the slope under them. `bulge`: how far the body stands out behind that outline beside the
 * knuckles, below its top (a rounded top edge); an outside hinge's axis goes as much further back.
 * `within`: a flush knuckle's slope starts no further in than the knuckle reaches, however thick the wall.
 * `dots`: a dot hinge's sizes (`dotHingePlan`): three knuckles, the body's two as wide as those say and the lid's all
 * that is between them.
 */
export function hingePlan(polygons: readonly (readonly Point[])[], options: LidOptions, top: number, bottom: number, innerBack?: number, bulge = 0, within = false, dots: LidHingeDots | null = null):
  | { backY: number; axisY: number; axisZ: number; radius: number; lidHole: number; bodyHole: number; segments: [number, number][]; low: number; start: number; end: number; reach: number; curved: boolean; innerBack: number; dots?: LidHingeDots }
  | { error: LidError } {
  const back = Math.max(...polygons.flat().map(([, y]) => y));
  // The straight stretches along the back: edges whose both ends lie on it, joined where they meet.
  const stretches: [number, number][] = [];
  for (const polygon of polygons) {
    polygon.forEach((point, index) => {
      const next = polygon[(index + 1) % polygon.length];
      if (point[1] >= back - 0.05 && next[1] >= back - 0.05) stretches.push([Math.min(point[0], next[0]), Math.max(point[0], next[0])]);
    });
  }
  stretches.sort((a, b) => a[0] - b[0]);
  const joined: [number, number][] = [];
  for (const stretch of stretches) {
    const last = joined[joined.length - 1];
    if (last && stretch[0] <= last[1] + 1e-6) last[1] = Math.max(last[1], stretch[1]);
    else joined.push([...stretch]);
  }
  const longest = joined.reduce<[number, number] | null>((best, stretch) => (!best || stretch[1] - stretch[0] > best[1] - best[0] ? stretch : best), null);
  const gap = options.hingeGap;
  const radius = dots ? dots.radius : hingeKnuckleRadius(options);
  // In the wall, the knuckles run right into the corners: a strip of plate or wall left at an end would stand in the
  // other part's way as the lid turns.
  const margin = options.hingeStyle === "flush" ? 0 : HINGE_END_MARGIN;
  // How many knuckles a stretch takes, and how wide they are; none when not even three fit.
  const knuckles = (range: [number, number] | null) => {
    if (!range) return null;
    const length = range[1] - range[0] - 2 * margin;
    if (dots) {
      const between = length - 2 * (dots.width + gap);
      return between < Math.max(MIN_KNUCKLE_WIDTH, dots.between) ? null : { count: 3, width: between, start: range[0] + margin, end: range[1] - margin };
    }
    const width = (count: number) => (length - (count - 1) * gap) / count;
    let count = options.hingeKnuckles || Math.min(MAX_HINGE_KNUCKLES, Math.max(3, 2 * Math.round((length / 10 - 1) / 2) + 1));
    while (count > 3 && width(count) < MIN_KNUCKLE_WIDTH) count -= 2;
    return width(count) < MIN_KNUCKLE_WIDTH ? null : { count, width: width(count), start: range[0] + margin, end: range[1] - margin };
  };
  const straight = knuckles(longest);
  const roundBack = straight ? null : outlineCapAtBack(polygons, back, radius);
  const fit = straight ?? knuckles(roundBack);
  if (!fit) return { error: { code: "hingeNoBack" } };
  const { count, start, end } = fit;
  const curved = !straight;
  const reach = curved ? radius + HINGE_WALL_REACH : HINGE_WALL_REACH;
  // Flush with the lid's top: outside, behind the back side by the gap; flush, inside it, flush with its outer face.
  const flush = options.hingeStyle === "flush";
  // A cap's hinge (Discussion #1220) lies behind its rim and below it, the body's knuckles a gap under the rim's edge:
  // every part of the cap is then above the axis and swings up and back as it opens, away from the body, where a hinge
  // flush with its top would push the rim's back into the body's back wall.
  const cap = options.type === "cap";
  const out = cap ? options.gap + options.wall : 0;
  const axisY = flush ? back - radius : back + out + bulge + radius + gap;
  const axisZ = cap ? top - options.depth - gap - radius : top + options.thickness - radius;
  // A 45 degree slope from the wall to the bottom of the knuckle: outside, from the back face; flush, from the wall's
  // inner face, where a knuckle reaches into the opening past a wall thinner than it.
  const inner = within ? Math.max(innerBack ?? back - 2 * radius, back - 2 * radius) : innerBack ?? back - 2 * radius;
  const low = dots ? lidHingeDotLow(dots, axisZ, axisY - back, bottom) : flush ? axisZ - radius * Math.SQRT2 + (axisY - inner) : axisZ - (axisY - back) - radius * Math.SQRT2;
  if (!dots && low < bottom + 0.4) return { error: { code: "hingeTooLow" } };
  const w = fit.width;
  if (dots) {
    const segments: [number, number][] = [[start, start + dots.width], [start + dots.width + gap, end - dots.width - gap], [end - dots.width, end]];
    return { backY: back, axisY, axisZ, radius, ...hingePinHoles(options), segments, low, start, end, reach, curved, innerBack: inner, dots };
  }
  const segments = Array.from({ length: count }, (_, index): [number, number] => [start + index * (w + gap), start + index * (w + gap) + w]);
  return { backY: back, axisY, axisZ, radius, ...hingePinHoles(options), segments, low, start, end, reach, curved, innerBack: inner };
}

/**
 * `hingePlan` for a dot hinge (Discussion #2924): the best of `lidHingeDotChoices` that the side is long enough and the
 * body high enough for. An error when none is: how high the body has to be for dots that reach in as far as asked for
 * (or for the smallest), and how far they may reach in on this one, null for not at all.
 */
function dotHingePlan(polygons: readonly (readonly Point[])[], options: LidOptions, top: number, bottom: number, innerBack?: number, bulge = 0, within = false): ReturnType<typeof hingePlan> {
  // As in `hingePlan`: the axis is flush with the lid's top, or below a cap's rim.
  const above = (radius: number) => (options.type === "cap" ? top - options.depth - options.hingeGap : top + options.thickness) - radius;
  const room = (radius: number) => above(radius) - bottom;
  const best = (reach: number) => {
    let found: ReturnType<typeof hingePlan> | null = null;
    for (const dots of lidHingeDotChoices(reach, options.hingeGap, options.hingePinPlay, room)) {
      found = hingePlan(polygons, options, top, bottom, innerBack, bulge, within, dots);
      if (!("error" in found)) break;
    }
    return found;
  };
  // The side is too short for every one of them, or none is short enough for the body's height.
  const found = best(options.hingeDotReach);
  if (found) return found;
  const radius = lidHingeDotRadius(options.hingeDotReach || MIN_LID_HINGE_DOT_REACH, options.hingeGap, options.hingePinPlay);
  const height = Math.ceil((lidHingeDotRoom(options.hingeDotReach) + top - above(radius)) * 10 - 1e-6) / 10;
  const smaller = options.hingeDotReach > 0 ? best(0) : null;
  return { error: { code: "hingeDotsLow", height, fits: (smaller && !("error" in smaller) && smaller.dots?.reach) || null } };
}

/** Where a level line at `y` crosses the outline: its leftmost and rightmost crossing, or null when it does not. */
function acrossAt(polygons: readonly (readonly Point[])[], y: number): [number, number] | null {
  let left = Infinity;
  let right = -Infinity;
  for (const polygon of polygons) {
    polygon.forEach((point, index) => {
      const next = polygon[(index + 1) % polygon.length];
      if ((point[1] - y) * (next[1] - y) > 0 || point[1] === next[1]) return;
      const x = point[0] + ((y - point[1]) / (next[1] - point[1])) * (next[0] - point[0]);
      left = Math.min(left, x);
      right = Math.max(right, x);
    });
  }
  return Number.isFinite(left) && Number.isFinite(right) ? [left, right] : null;
}

/**
 * A pivot lid, worked out with the hinge's side at the back (largest y): the lid lies in the opening, its back edge a
 * round bar under the plate, turning about an axis just in front of the back wall; a pin goes through each side wall
 * into the bar's end. The side walls are where the opening and the outline are crossed level with the axis, and they
 * must run straight there for the bar's whole radius. The pins sit tight in the side walls (`bodyHole`) and the bar turns
 * on them (`lidHole`, with the pin's play). An error when there are no such walls or the body is too low.
 */
export function pivotPlan(outline: readonly (readonly Point[])[], opening: readonly (readonly Point[])[], options: LidOptions, top: number, bottom: number):
  | { axisY: number; axisZ: number; radius: number; lidHole: number; bodyHole: number; outer: [number, number]; inner: [number, number]; barFrom: number; barTo: number; depth: number; innerBack: number }
  | { error: LidError } {
  if (!opening.length) return { error: { code: "pivotNoSides" } };
  const radius = hingeKnuckleRadius(options);
  const innerBack = Math.max(...opening.flat().map(([, y]) => y));
  const axisY = innerBack - options.hingeGap - radius;
  const axisZ = top - radius;
  const outer = acrossAt(outline, axisY);
  const inner = acrossAt(opening, axisY);
  if (!outer || !inner) return { error: { code: "pivotNoSides" } };
  // Straight walls: the outline's and the opening's sides are crossed in the same place a bar's radius in front of the
  // axis and behind it, so the bar turns along them and the pins go through them square.
  for (const y of [axisY - radius, axisY + radius]) {
    const o = acrossAt(outline, y);
    const i = acrossAt(opening, y);
    if (!o || !i || [o[0] - outer[0], o[1] - outer[1], i[0] - inner[0], i[1] - inner[1]].some((d) => Math.abs(d) > 0.05)) return { error: { code: "pivotNoSides" } };
  }
  if (inner[0] - outer[0] < PIVOT_MIN_WALL || outer[1] - inner[1] < PIVOT_MIN_WALL) return { error: { code: "pivotNoSides" } };
  const barFrom = inner[0] + options.hingeGap;
  const barTo = inner[1] - options.hingeGap;
  if (barTo - barFrom < 4 * radius) return { error: { code: "pivotNoSides" } };
  if (axisZ - radius < bottom + 0.4 + PIVOT_LEDGE) return { error: { code: "hingeTooLow" } };
  const depth = Math.min(PIVOT_PIN_DEPTH, (barTo - barFrom) / 4);
  return { axisY, axisZ, radius, ...hingePinHoles(options), outer, inner, barFrom, barTo, depth, innerBack };
}

/**
 * Where a flush hinge's end plugs go (Discussion #1387), worked out with the hinge at the back (its line along x): `outer`,
 * where the hinge's line leaves the body at each end (`across`, the outline crossed at the axis's height: past the
 * knuckles where the back runs on into rounded corners, which the end knuckles then fill), how far each plug reaches in
 * from there (`depth`: END_PLUG_DEPTH, less where an end knuckle is short), and how long the pin is between them, half a
 * millimetre short of each, as a pin printed apart is of the hinge's ends. An error when an end knuckle leaves less than
 * MIN_END_PLUG_DEPTH.
 */
export function endPlugPlan(segments: readonly (readonly [number, number])[], across: readonly [number, number] | null):
  | { outer: [number, number]; depth: number; pinLength: number }
  | { error: LidError } {
  const first = segments[0];
  const last = segments[segments.length - 1];
  const outer = hingeLineEnds(segments, across);
  // Both alike: as deep as the shorter end allows.
  const depth = Math.min(END_PLUG_DEPTH, first[1] - outer[0] - END_PLUG_KEEP, outer[1] - last[0] - END_PLUG_KEEP);
  if (depth < MIN_END_PLUG_DEPTH - 1e-9) return { error: { code: "endPlugsShort" } };
  return { outer, depth, pinLength: outer[1] - outer[0] - 2 * depth - 1 };
}

/**
 * A flush hinge without end plugs on a box with rounded corners (Discussion #1387), worked out with the hinge at the back
 * (its line along x): where the outline crossed at the axis's height runs on past the end knuckles by more than the gap,
 * which used to be cut round the axis and left a notch in each corner, the end knuckles fill the corners as they do with
 * end plugs, out to where the hinge's line leaves the body (`outer`), and the pin's hole runs out through the corners'
 * round faces. A pin as long as that hole would stand out of the round behind the axis, where the corner falls away
 * soonest; so it ends half a millimetre inside where its hole is still whole, its circle (`hole` round) within the
 * outline both behind and in front of the axis, as a pin printed apart ends half a millimetre short of the hinge's ends
 * (`pinLength`). Null where the knuckles reach the ends of the back, as on a box with square corners: that hinge stays
 * as it was.
 */
export function cornerKnucklePlan(polygons: readonly (readonly Point[])[], segments: readonly (readonly [number, number])[], axisY: number, hole: number, gap: number):
  | { outer: [number, number]; pinLength: number }
  | null {
  const across = acrossAt(polygons, axisY);
  if (!across) return null;
  // Within the gap and a hundredth of the knuckles, the plate's room round the end knuckle already reaches past the
  // outline: no notch to fill.
  if (segments[0][0] - across[0] < gap + 0.01 && across[1] - segments[segments.length - 1][1] < gap + 0.01) return null;
  const outer = hingeLineEnds(segments, across);
  let [left, right] = outer;
  for (const y of [axisY - hole, axisY + hole]) {
    const crossed = acrossAt(polygons, y);
    if (!crossed) continue;
    left = Math.max(left, crossed[0]);
    right = Math.min(right, crossed[1]);
  }
  return { outer, pinLength: right - left - 1 };
}

/**
 * Where a flush hinge's line leaves the body at each end: where the outline is crossed at the axis's height (`across`),
 * past the knuckles where the back runs on into rounded corners, or else the knuckles' own ends.
 */
function hingeLineEnds(segments: readonly (readonly [number, number])[], across: readonly [number, number] | null): [number, number] {
  const first = segments[0];
  const last = segments[segments.length - 1];
  return [Math.min(across?.[0] ?? first[0], first[0]), Math.max(across?.[1] ?? last[1], last[1])];
}

/**
 * The stretch of x round the outline's backmost point where the outline stays within `dip` of the back: where it
 * crosses the line `dip` in front of it, to either side of that point. Null when it does not cross on both sides.
 */
function outlineCapAtBack(polygons: readonly (readonly Point[])[], back: number, dip: number): [number, number] | null {
  const level = back - dip;
  const backmost = polygons.flat().reduce<Point | null>((best, point) => (!best || point[1] > best[1] ? point : best), null);
  if (!backmost) return null;
  let left = -Infinity;
  let right = Infinity;
  for (const polygon of polygons) {
    polygon.forEach((point, index) => {
      const next = polygon[(index + 1) % polygon.length];
      if ((point[1] - level) * (next[1] - level) >= 0) return;
      const x = point[0] + ((level - point[1]) / (next[1] - point[1])) * (next[0] - point[0]);
      if (x <= backmost[0]) left = Math.max(left, x);
      else right = Math.min(right, x);
    });
  }
  return Number.isFinite(left) && Number.isFinite(right) ? [left, right] : null;
}

/**
 * The polygon with each straight stretch as one edge: a point that lies within `tolerance` of the line from where the
 * stretch began to the point after it is left out (a slice through a mesh has a point wherever it crosses a triangle's
 * edge, also along a flat wall). It begins at the sharpest corner, so no stretch runs on through the start.
 */
function straightened(polygon: readonly Point[], tolerance = 0.02): Point[] {
  const count = polygon.length;
  if (count < 4) return [...polygon];
  const turnAt = (index: number) => {
    const [px, py] = polygon[(index - 1 + count) % count];
    const [x, y] = polygon[index];
    const [nx, ny] = polygon[(index + 1) % count];
    const change = Math.atan2(ny - y, nx - x) - Math.atan2(y - py, x - px);
    return Math.abs(Math.atan2(Math.sin(change), Math.cos(change)));
  };
  let start = 0;
  for (let index = 1; index < count; index += 1) if (turnAt(index) > turnAt(start)) start = index;
  const ring = Array.from({ length: count + 1 }, (_, index) => polygon[(start + index) % count]);
  const onLine = (from: number, to: number) => {
    const [ax, ay] = ring[from];
    const [bx, by] = ring[to];
    const length = Math.hypot(bx - ax, by - ay);
    if (length < 1e-9) return true;
    for (let index = from + 1; index < to; index += 1) {
      if (Math.abs((bx - ax) * (ring[index][1] - ay) - (by - ay) * (ring[index][0] - ax)) / length > tolerance) return false;
    }
    return true;
  };
  const kept: Point[] = [ring[0]];
  for (let anchor = 0; anchor < count;) {
    let end = anchor + 1;
    while (end < count && onLine(anchor, end + 1)) end += 1;
    if (end < count) kept.push(ring[end]);
    anchor = end;
  }
  return kept;
}

/**
 * Where click bumps go on the face of a lip or a rim, given as the outline of what that face bounds seen from above (outer
 * contours anticlockwise, holes clockwise, as Manifold hands them): each place with the way out of that outline there.
 * One in the middle of each straight side of BUMP_MIN_SIDE mm or more, two (at a quarter and three quarters) on one longer
 * than BUMP_TWO_FROM. A side counts as straight where the outline turns sharply at both its ends or goes on there in pieces
 * much shorter than it: a box's sides do, with round corners too, a round pot's many short sides do not, however large
 * the pot. An outline without straight sides gets BUMP_ROUND_COUNT evenly round its largest contour, the first at its front
 * (the least y, in the middle across).
 */
export function clickBumpPlaces(polygons: readonly (readonly Point[])[]): { point: Point; outward: Point; along: Point; reach: number }[] {
  const places: { point: Point; outward: Point; along: Point; reach: number }[] = [];
  const sharp = (20 * Math.PI) / 180;
  const turn = (from: number, to: number) => Math.abs(Math.atan2(Math.sin(to - from), Math.cos(to - from)));
  const edgesOf = (points: readonly Point[]) => points.map((from, index) => {
    const to = points[(index + 1) % points.length];
    return { from, to, length: Math.hypot(to[0] - from[0], to[1] - from[1]), angle: Math.atan2(to[1] - from[1], to[0] - from[0]) };
  });
  // To the right along the outline: out of it, for an outer contour and a hole alike.
  const outwardOf = (angle: number): Point => [Math.sin(angle), -Math.cos(angle)];
  for (const polygon of polygons) {
    const edges = edgesOf(straightened(polygon));
    if (edges.length < 3) continue;
    edges.forEach((edge, index) => {
      const ends = (other: (typeof edges)[number]) => turn(other.angle, edge.angle) >= sharp || other.length <= edge.length / 3;
      if (edge.length < BUMP_MIN_SIDE || !ends(edges[(index - 1 + edges.length) % edges.length]) || !ends(edges[(index + 1) % edges.length])) return;
      for (const along of edge.length > BUMP_TWO_FROM ? [0.25, 0.75] : [0.5]) {
        // `along` runs on in the outline's direction, `reach` is how far the side goes on that way (for moving a bump).
        places.push({ point: [edge.from[0] + along * (edge.to[0] - edge.from[0]), edge.from[1] + along * (edge.to[1] - edge.from[1])], outward: outwardOf(edge.angle), along: [Math.cos(edge.angle), Math.sin(edge.angle)], reach: (1 - along) * edge.length });
      }
    });
  }
  if (places.length) return places;
  const largest = polygons.reduce<readonly Point[] | null>((best, polygon) => (signedArea(polygon) > (best ? signedArea(best) : 0) ? polygon : best), null);
  if (!largest || largest.length < 3) return [];
  const edges = edgesOf(largest);
  const total = edges.reduce((sum, edge) => sum + edge.length, 0);
  // The first at the front: where the line along y through the middle across meets the contour at its least y.
  const xs = largest.map(([x]) => x);
  const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
  let first = 0;
  let frontY = Infinity;
  let run = 0;
  for (const edge of edges) {
    if ((edge.from[0] - middle) * (edge.to[0] - middle) <= 0 && edge.from[0] !== edge.to[0]) {
      const along = (middle - edge.from[0]) / (edge.to[0] - edge.from[0]);
      const y = edge.from[1] + along * (edge.to[1] - edge.from[1]);
      if (y < frontY) {
        frontY = y;
        first = run + along * edge.length;
      }
    }
    run += edge.length;
  }
  for (let number = 0; number < BUMP_ROUND_COUNT; number += 1) {
    let distance = (first + (number * total) / BUMP_ROUND_COUNT) % total;
    for (const [index, edge] of edges.entries()) {
      if (distance <= edge.length || index === edges.length - 1) {
        const along = edge.length > 1e-9 ? Math.min(1, distance / edge.length) : 0;
        places.push({ point: [edge.from[0] + along * (edge.to[0] - edge.from[0]), edge.from[1] + along * (edge.to[1] - edge.from[1])], outward: outwardOf(edge.angle), along: [Math.cos(edge.angle), Math.sin(edge.angle)], reach: 0 });
        break;
      }
      distance -= edge.length;
    }
  }
  return places;
}

/** The front of an outline seen from above (its least y), the middle of its frontmost stretch, and how wide it is across. */
function frontOf(polygons: readonly (readonly Point[])[]) {
  const points = polygons.flat();
  const front = Math.min(...points.map(([, y]) => y));
  const near = points.filter(([, y]) => y <= front + 0.05).map(([x]) => x);
  const xs = points.map(([x]) => x);
  return { front, middle: (Math.min(...near) + Math.max(...near)) / 2, width: Math.max(...xs) - Math.min(...xs) };
}

/** Where the line along y at `x` first meets the outline from the front: the least y of its crossings, or null when it misses. */
function frontAt(polygons: readonly (readonly Point[])[], x: number) {
  let least = Infinity;
  for (const polygon of polygons) {
    polygon.forEach((point, index) => {
      const next = polygon[(index + 1) % polygon.length];
      if ((point[0] - x) * (next[0] - x) > 0 || point[0] === next[0]) return;
      least = Math.min(least, point[1] + ((x - point[0]) / (next[0] - point[0])) * (next[1] - point[1]));
    });
  }
  return Number.isFinite(least) ? least : null;
}

/**
 * A pull tab on the front (least y) of the lid's plate, seen from above: TAB_WIDTH wide, or half as wide as the plate if
 * that is less, reaching TAB_REACH beyond the plate's frontmost point, its outer corners rounded, and in past the plate's
 * edge over its whole width, so the two are one. An error when the plate is too narrow for one.
 */
function pullTabArea(runtime: ManifoldToplevel, plate: CrossSection, created: { delete?: () => void }[]): { area: CrossSection } | { error: LidError } {
  const polygons = plate.toPolygons() as Point[][];
  if (!polygons.length) return { error: { code: "handleSideShort" } };
  const { front, middle, width } = frontOf(polygons);
  const tabWidth = Math.min(TAB_WIDTH, width / 2);
  if (tabWidth < MIN_TAB_WIDTH) return { error: { code: "handleSideShort" } };
  const left = middle - tabWidth / 2;
  const right = middle + tabWidth / 2;
  const edges = [left, middle, right].map((x) => frontAt(polygons, x));
  if (edges.some((y) => y === null)) return { error: { code: "handleSideShort" } };
  const inward = Math.max(...(edges as number[])) + 1;
  const out = front - TAB_REACH;
  const corner = (x: number) => keep(created, keep(created, runtime.CrossSection.circle(TAB_CORNER, 32)).translate([x, out + TAB_CORNER]));
  const area = keep(created, runtime.CrossSection.hull([corner(left + TAB_CORNER), corner(right - TAB_CORNER), [[left, inward], [right, inward]]]));
  return { area };
}

/**
 * A finger notch in the body's outer wall at its front (least y): seen from the front, a half round of NOTCH_RADIUS drawn
 * out to NOTCH_WIDTH (less where the front is narrow), hanging from `edge`, the lid's lowest edge on the outside; cut in
 * along y as deep as the wall allows less NOTCH_SKIN, and NOTCH_RADIUS at most. `over` takes a millimetre above the edge
 * too, where the edge is the body's top, so the cut leaves no sheet of no thickness there. `widest` caps its width below
 * NOTCH_WIDTH, so that several notches on a small body keep apart (Discussion #2378). Its footprint from above comes
 * with it, the part of that in the wall, its width and how deep it is on average. An error when the front is too narrow
 * or the wall too thin for one.
 */
function fingerNotch(runtime: ManifoldToplevel, outline: CrossSection, opening: CrossSection | null, edge: number, over: boolean, widest: number, created: { delete?: () => void }[]):
  | { solid: ManifoldSolid; area: CrossSection; inWall: CrossSection; width: number; depth: number }
  | { error: LidError } {
  const polygons = outline.toPolygons() as Point[][];
  if (!polygons.length) return { error: { code: "handleSideShort" } };
  const { front, middle, width } = frontOf(polygons);
  const notchWidth = Math.min(NOTCH_WIDTH, widest, width - 4);
  if (notchWidth < 2 * NOTCH_RADIUS) return { error: { code: "handleSideShort" } };
  const left = middle - notchWidth / 2;
  // From above: from a millimetre in front of the wall in to NOTCH_RADIUS behind its front, less what lies within
  // NOTCH_SKIN of the opening, and of that only what opens to the front.
  const reach = keep(created, keep(created, runtime.CrossSection.square([notchWidth, NOTCH_RADIUS + 1])).translate([left, front - 1]));
  const clear = opening ? keep(created, reach.subtract(keep(created, opening.offset(NOTCH_SKIN, "Round", 2, 48)))) : reach;
  const pieces = clear.decompose().map((piece) => keep(created, piece)).filter((piece) => piece.bounds().min[1] < front - 0.5);
  if (!pieces.length) return { error: { code: "handleNotchNoRoom" } };
  const area = pieces.length === 1 ? pieces[0] : keep(created, runtime.CrossSection.union(pieces));
  const inWall = keep(created, area.intersect(outline));
  const depth = inWall.area() / notchWidth;
  if (depth < MIN_NOTCH_DEPTH) return { error: { code: "handleNotchNoRoom" } };
  // From the front (x across, then the height): the half round drawn out, below the edge.
  const round = (x: number) => keep(created, keep(created, runtime.CrossSection.circle(NOTCH_RADIUS, 48)).translate([x, edge]));
  const drawn = keep(created, runtime.CrossSection.hull([round(left + NOTCH_RADIUS), round(left + notchWidth - NOTCH_RADIUS)]));
  const below = keep(created, keep(created, runtime.CrossSection.square([notchWidth + 2, NOTCH_RADIUS + 1])).translate([left - 1, edge - NOTCH_RADIUS - 1]));
  let profile = keep(created, drawn.intersect(below));
  if (over) profile = keep(created, profile.add(keep(created, keep(created, runtime.CrossSection.square([notchWidth, 1])).translate([left, edge]))));
  // Drawn out along its own z and turned so that z runs along -y (its y becomes the height), from behind the reach to
  // in front of the wall.
  const along = NOTCH_RADIUS + 2;
  const cutter = keep(created, keep(created, keep(created, profile.extrude(along)).rotate([90, 0, 0])).translate([0, front + NOTCH_RADIUS + 0.5, 0]));
  const footprint = keep(created, keep(created, area.extrude(NOTCH_RADIUS + 4)).translate([0, 0, edge - NOTCH_RADIUS - 1]));
  return { solid: keep(created, cutter.intersect(footprint)), area, inWall, width: notchWidth, depth };
}

/**
 * Whether any two of the finger notches' parts in the wall, seen from above, come closer than NOTCH_APART (Discussion
 * #2378): each grown by half of it all round, any two that overlap.
 */
function notchesTouch(walls: readonly CrossSection[], created: { delete?: () => void }[]) {
  if (walls.length < 2) return false;
  const grown = walls.map((wall) => keep(created, wall.offset(NOTCH_APART / 2, "Round", 2, 48)));
  return grown.some((wall, index) => grown.slice(index + 1).some((other) => keep(created, wall.intersect(other)).area() > 1e-6));
}

/**
 * The turns about z, in degrees, that bring each side with a finger notch to the front (Discussion #2378): the front
 * alone; the front and the back; or all four sides. A lid on a hinge opens only on the side opposite it, so it keeps one.
 */
export function notchTurns(options: Pick<LidOptions, "notches" | "hinge">): number[] {
  if (options.hinge || options.notches === 1) return [0];
  return options.notches === 2 ? [0, 180] : [0, 90, 180, 270];
}

/** How deep a magnet's pocket is, in the body and in the lid, in mm. */
export function magnetPocketDepth(options: Pick<LidOptions, "magnetHeight">) {
  return options.magnetHeight + MAGNET_DEPTH_EXTRA;
}

/** The thinnest plate that holds a magnet's pocket with a skin above it, in mm (to a tenth, up). */
export function lidThicknessForMagnets(options: Pick<LidOptions, "magnetHeight">) {
  return Math.ceil((magnetPocketDepth(options) + MAGNET_SKIN) * 10 - 1e-6) / 10;
}

/**
 * The screws in the corners as the lid makes them, in mm (Discussion #1938). In the body: a hole `hole` wide and `depth`
 * deep from the rim down, with `wall` round it at least - for a heat-set insert the hole its sheet gives, a millimetre
 * deeper than the insert so the plastic it pushes aside has room; for a screw driven into the plastic a pilot hole of
 * 0.8 times the screw, 2.5 screws deep, as the screw boss has them (screwBoss.ts). In the lid: a clearance hole `shaft`
 * wide (ISO 273, medium) under a head `head` wide, countersunk at 90 degrees `sink` deep (ISO 15065; 0 for a plain hole).
 */
export type LidCornerScrews = { hole: number; depth: number; wall: number; shaft: number; head: number; sink: number };

export function cornerScrewPlan(options: Pick<LidOptions, "cornerScrewSize" | "cornerScrewFastener" | "cornerScrewHead">): LidCornerScrews {
  const tenth = (value: number) => Math.round(value * 10) / 10;
  const fields = screwHoleFields("countersink", options.cornerScrewSize, 0);
  const shaft = fields.screwHoleShaft;
  const head = fields.width;
  const sink = options.cornerScrewHead === "countersunk" ? (head - shaft) / 2 : 0;
  if (options.cornerScrewFastener === "insert") {
    const insert = screwBossSize("insert", options.cornerScrewSize);
    return { hole: insert.hole, depth: tenth(insert.length + 1), wall: insert.minWall, shaft, head, sink };
  }
  const diameter = Number(options.cornerScrewSize.slice(1));
  return { hole: tenth(0.8 * diameter), depth: tenth(2.5 * diameter), wall: tenth(0.6 * diameter), shaft, head, sink };
}

/** The thinnest plate that holds a corner screw's head: its countersink with some straight hole below (to a tenth, up). */
export function lidThicknessForCornerScrews(options: Pick<LidOptions, "cornerScrewSize" | "cornerScrewFastener" | "cornerScrewHead">) {
  const { sink } = cornerScrewPlan(options);
  return sink > 0 ? Math.ceil((sink + CORNER_SCREW_SEAT) * 10 - 1e-6) / 10 : MIN_LID_THICKNESS;
}

export type LidError =
  | { code: "cornerScrewsNoRoom" | "cornerScrewsMagnets" | "cornerScrewsHinge" }
  | { code: "cornerScrewsThinLid"; thickness: number }
  | { code: "notClosed" | "notOpen" | "sideOpen" | "rimNotLevel" | "tooSmall" | "tooShallow" | "empty" | "magnetsNoRoom" | "hingeLidType" | "hingeNoBack" | "hingeTooLow" | "hingeStyleStraight" | "hingeStyleMagnets" | "pivotNoSides" }
  | { code: "endPlugsFlush" | "endPlugsShort" | "hingeSnapOutside" | "hingeDotsOutside" }
  | { code: "hingeDotsLow"; height: number; fits: number | null }
  | { code: "stackTopType" | "stackTopExtras" }
  | { code: "clickBumpsNoLip" | "clickBumpsNoRoom" | "clickBumpsNoDivider" | "handlePivot" | "handleSideShort" | "handleNotchNoRoom" | "handleNotchesTouch" }
  | { code: "screwExtras" | "screwNotRound" | "screwThinWall" }
  | { code: "screwTooLow" | "screwRimRound"; height: number }
  | { code: "screwGapDeep" | "screwStandardGapDeep"; gap: number }
  | { code: "screwStandardTooLow"; standard: Exclude<LidThreadStandard, "own">; height: number }
  | { code: "screwStandardNeck"; standard: Exclude<LidThreadStandard, "own">; depth: number }
  | { code: "screwInNotRound" }
  | { code: "screwInShallow"; height: number }
  | { code: "screwInSmallOpening"; diameter: number }
  | { code: "bayonetExtras" | "bayonetNotRound" | "bayonetInNotRound" | "bayonetThinWall" | "bayonetNoRoom" | "bayonetInNoRoom" }
  | { code: "bayonetTooLow" | "bayonetInShallow" | "bayonetRimRound" | "bayonetInRimRound"; height: number }
  | { code: "bayonetGapDeep"; gap: number }
  | { code: "bayonetShallow" | "bayonetInShort"; depth: number }
  | { code: "slideExtras" | "slideNotBox" }
  | { code: "slideThinWall"; wall: number }
  | { code: "slideThinLid"; thickness: number }
  | { code: "slideShallow" | "slideFrameShallow"; depth: number }
  | { code: "slideThinFrame"; frame: number }
  | { code: "slideSlopeSteep"; most: number }
  | { code: "slideStopsNoDivider" }
  | { code: "slideStopsShort"; length: number }
  | { code: "tetherType" | "tetherThinWall" }
  | { code: "flushBaseType" | "flushBaseTether" }
  | { code: "openThroughType" }
  | { code: "openThroughSolid"; diameter: number }
  | { code: "tetherNoNeck"; length: number }
  | { code: "tetherCapShort"; depth: number }
  | { code: "flipTopType" | "flipTopNoRoom" }
  | { code: "gripType" }
  | { code: "gasketType" | "gasketDots" | "gasketNoRoom" | "gasketTooLow" | "gasketThinRing" }
  | { code: "flipTopThin"; thickness: number }
  | { code: "flipTopTooLarge"; opening: number }
  | { code: "magnetsThinLid"; thickness: number }
  | { code: "latchLidType" | "latchHandle" | "latchSideShort" | "sliderStackTop" }
  | { code: "latchBodyLow"; height: number }
  | { code: "splitType" | "splitHingeStyle" | "splitSides" | "splitDoorsHinge" | "splitDoorsSides" | "splitDoorsCap" }
  | { code: "splitCounts"; columns: number; given: number }
  | { code: "kernel"; message?: string };

/** The scene (y up) turned so that y points along z, Manifold's up; a turn about x, so nothing is mirrored. */
const SCENE_TO_UP: Mat4 = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1];
const UP_TO_SCENE: Mat4 = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1];

function signedArea(polygon: readonly (readonly [number, number])[]) {
  let area = 0;
  polygon.forEach(([x, y], index) => {
    const [nx, ny] = polygon[(index + 1) % polygon.length];
    area += x * ny - nx * y;
  });
  return area / 2;
}

/** The outline's points turned by `degrees` (whole quarter turns) about the up axis, counterclockwise seen from above. */
function turnedPolygons(polygons: readonly (readonly Point[])[], degrees: number): Point[][] {
  const cos = Math.round(Math.cos((degrees * Math.PI) / 180));
  const sin = Math.round(Math.sin((degrees * Math.PI) / 180));
  return polygons.map((polygon) => polygon.map(([x, y]): Point => [x * cos - y * sin, x * sin + y * cos]));
}

/**
 * Which points of a profile are its corners: [height, width, width, ...] from the bottom up, and straight lines between the
 * ones kept stay within `tolerance` of every width left out, measured across the line. The first and the last always are.
 */
function profileCorners(points: number[][], tolerance: number): number[] {
  const between = (from: number, to: number): number[] => {
    let worst = tolerance;
    let at = -1;
    for (let index = from + 1; index < to; index += 1) {
      const share = (points[index][0] - points[from][0]) / (points[to][0] - points[from][0]);
      for (let axis = 1; axis < points[index].length; axis += 1) {
        const run = points[to][axis] - points[from][axis];
        const rise = points[to][0] - points[from][0];
        const off = (Math.abs(points[index][axis] - points[from][axis] - share * run) * rise) / Math.hypot(rise, run);
        if (off > worst) [worst, at] = [off, index];
      }
    }
    return at < 0 ? [] : [...between(from, at), at, ...between(at, to)];
  };
  return points.length < 2 ? points.map((_, index) => index) : [0, ...between(0, points.length - 1), points.length - 1];
}

/**
 * Whether a body's bottom is the foot of a stackable box (Hollow, Stackable), from two cuts through it, `low` above its
 * chamfer and `high` under the shortest foot's top: it goes straight up and is the opening less SHELL_STACK_PLAY per side.
 * Measured by its bounds, so a finger recess in its sides does not count. A rounded bottom edge or a cup's narrower bottom
 * lies inside the opening as well, but is no such foot (Issue #3297).
 */
function stackableFoot(low: CrossSection, high: CrossSection, opening: CrossSection) {
  if (low.isEmpty() || high.isEmpty() || opening.isEmpty()) return false;
  const [lower, upper, open] = [low.bounds(), high.bounds(), opening.bounds()];
  return [0, 1].every((axis) => ([[lower.min, upper.min, open.min, 1], [lower.max, upper.max, open.max, -1]] as const).every(([a, b, rim, inward]) => {
    const play = (b[axis] - rim[axis]) * inward;
    // A corner sharper than a right angle moves in by more than the play of its sides.
    return Math.abs(a[axis] - b[axis]) < 0.02 && play > 0.5 * SHELL_STACK_PLAY && play < 3 * SHELL_STACK_PLAY;
  }));
}

/** The outline round a cut with every hole in it filled: the body as seen from above at that height. */
function filled(runtime: ManifoldToplevel, section: CrossSection, created: { delete?: () => void }[]) {
  const outer = section.toPolygons().filter((polygon) => signedArea(polygon as [number, number][]) > 0);
  const result = new runtime.CrossSection(outer as [number, number][][], "Positive");
  created.push(result);
  return result;
}

function keep<T extends { delete?: () => void }>(created: { delete?: () => void }[], value: T): T {
  created.push(value);
  return value;
}

type Point = readonly [number, number];

/** The point of the outlines nearest `spot`, and how far it is. */
function nearestOnOutline(polygons: readonly (readonly Point[])[], spot: Point) {
  let best: { point: Point; distance: number } = { point: spot, distance: Infinity };
  for (const polygon of polygons) {
    polygon.forEach((start, index) => {
      const end = polygon[(index + 1) % polygon.length];
      const dx = end[0] - start[0];
      const dy = end[1] - start[1];
      const length = dx * dx + dy * dy;
      const along = length > 1e-18 ? clamp(((spot[0] - start[0]) * dx + (spot[1] - start[1]) * dy) / length, 0, 1) : 0;
      const point: Point = [start[0] + along * dx, start[1] + along * dy];
      const distance = Math.hypot(point[0] - spot[0], point[1] - spot[1]);
      if (distance < best.distance) best = { point, distance };
    });
  }
  return best;
}

/** Whether `spot` lies inside the outlines (even-odd, so a hole in them is outside). */
function insideOutline(polygons: readonly (readonly Point[])[], [x, y]: Point) {
  let inside = false;
  for (const polygon of polygons) {
    polygon.forEach((start, index) => {
      const end = polygon[(index + 1) % polygon.length];
      if ((start[1] > y) !== (end[1] > y) && x < start[0] + ((y - start[1]) * (end[0] - start[0])) / (end[1] - start[1])) inside = !inside;
    });
  }
  return inside;
}

/** The points' convex hull, anticlockwise (Andrew's monotone chain). */
function convexHull(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (sorted.length < 3) return sorted;
  const cross = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Point[] = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop();
    lower.push(point);
  }
  const upper: Point[] = [];
  for (const point of [...sorted].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop();
    upper.push(point);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/**
 * The turn (in radians, 0 to a quarter turn) of the smallest rectangle round the points: a side of it lies along a side of
 * their hull. A body standing square has none, so a box turned on the plate gets its magnets in its own corners. Of the
 * turns whose rectangle is hardly larger (a round pot has many), the one nearest none.
 */
function snugTurn(points: readonly Point[]) {
  const hull = convexHull(points);
  const quarter = Math.PI / 2;
  const turns = [0, ...hull.map((start, index) => {
    const end = hull[(index + 1) % hull.length];
    return ((Math.atan2(end[1] - start[1], end[0] - start[0]) % quarter) + quarter) % quarter;
  })];
  const sized = turns.map((turn) => {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const us = hull.map(([x, y]) => x * cos + y * sin);
    const vs = hull.map(([x, y]) => -x * sin + y * cos);
    return { turn, area: (Math.max(...us) - Math.min(...us)) * (Math.max(...vs) - Math.min(...vs)) };
  });
  const smallest = Math.min(...sized.map(({ area }) => area));
  const offSquare = (turn: number) => Math.min(turn, quarter - turn);
  return sized
    .filter(({ area }) => area <= smallest * 1.01)
    .reduce((best, entry) => (offSquare(entry.turn) < offSquare(best.turn) ? entry : best)).turn;
}

/**
 * Where the magnets go, in the frame where z is up: one in each corner of the body as seen from above, as near the
 * corner as a circle of `reach` fits inside the outline. A corner is the point of the outline nearest a corner of the
 * smallest rectangle round it, and the magnet moves in from it at 45 degrees to that rectangle's sides, so in a box,
 * turned or not, it keeps the same distance to both sides and in a round pot it sits on a diagonal. Each comes with the
 * corner it was found from and the rectangle's turn. Null when four do not fit `apart` from one another.
 * Given `towards`, a direction as seen from above, only the two corners farthest that way are kept (Discussion #2329):
 * the two on the side the lid opens at, and only those two need to fit apart.
 */
export function magnetPlaces(polygons: readonly (readonly Point[])[], reach: number, apart: number, towards?: Point): { centre: Point; corner: Point; turn: number }[] | null {
  const points = polygons.flat();
  if (points.length < 3) return null;
  // Worked out with the rectangle square to the axes, then turned back.
  const turn = snugTurn(points);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const square = (point: Point): Point => [point[0] * cos + point[1] * sin, -point[0] * sin + point[1] * cos];
  const back = (point: Point): Point => [point[0] * cos - point[1] * sin, point[0] * sin + point[1] * cos];
  const squared = polygons.map((polygon) => polygon.map(square));
  const xs = squared.flat().map(([x]) => x);
  const ys = squared.flat().map(([, y]) => y);
  const min: Point = [Math.min(...xs), Math.min(...ys)];
  const max: Point = [Math.max(...xs), Math.max(...ys)];
  const furthest = Math.hypot(max[0] - min[0], max[1] - min[1]) / 2;
  const places: { centre: Point; corner: Point; turn: number }[] = [];
  const middle = back([(min[0] + max[0]) / 2, (min[1] + max[1]) / 2]);
  const ahead = (point: Point) => (towards ? (point[0] - middle[0]) * towards[0] + (point[1] - middle[1]) * towards[1] : 0);
  // The two corners kept, by how far the rectangle's corners lie that way, before a magnet is looked for in them.
  const kept = towards
    ? new Set(([[min[0], min[1]], [max[0], min[1]], [max[0], max[1]], [min[0], max[1]]] as Point[]).map((point, index) => ({ index, ahead: ahead(back(point)) })).sort((a, b) => b.ahead - a.ahead || a.index - b.index).slice(0, 2).map(({ index }) => index))
    : null;
  for (const [index, [cornerX, cornerY, signX, signY]] of ([[min[0], min[1], 1, 1], [max[0], min[1], -1, 1], [max[0], max[1], -1, -1], [min[0], max[1], 1, -1]] as const).entries()) {
    if (kept && !kept.has(index)) continue;
    const corner = nearestOnOutline(squared, [cornerX, cornerY]).point;
    let found: Point | null = null;
    for (let step = 0; step * 0.05 <= furthest + reach; step += 1) {
      const along = (step * 0.05) / Math.SQRT2;
      const centre: Point = [corner[0] + signX * along, corner[1] + signY * along];
      if (insideOutline(squared, centre) && nearestOnOutline(squared, centre).distance >= reach - 1e-6) {
        found = centre;
        break;
      }
    }
    if (!found) return null;
    places.push({ centre: back(found), corner: back(corner), turn });
  }
  for (let first = 0; first < places.length; first += 1) {
    for (let second = first + 1; second < places.length; second += 1) {
      if (Math.hypot(places[first].centre[0] - places[second].centre[0], places[first].centre[1] - places[second].centre[1]) < apart) return null;
    }
  }
  return places;
}

/** A polygon's centre of area. */
function centreOfArea(polygon: readonly Point[]): Point {
  let area = 0;
  let x = 0;
  let y = 0;
  polygon.forEach(([px, py], index) => {
    const [nx, ny] = polygon[(index + 1) % polygon.length];
    const cross = px * ny - nx * py;
    area += cross;
    x += (px + nx) * cross;
    y += (py + ny) * cross;
  });
  return Math.abs(area) > 1e-12 ? [x / (3 * area), y / (3 * area)] : polygon[0] ?? [0, 0];
}

/**
 * Whether an outline seen from above is round: one contour that stays within SCREW_ROUND of a circle round its middle,
 * or round `centre` when that is given (the rim's middle, for an outline further down). With it, how far its points lie
 * from that middle: `outer` the farthest (a corner of the polygon), `inner` the nearest (the middle of a side). A
 * contour's middle is its centre of area, which a regular polygon's is exactly, however many sides it has. Null for a
 * box, an oval, two pots side by side.
 */
export function roundOutline(polygons: readonly (readonly Point[])[], centre?: Point): { centre: Point; outer: number; inner: number } | null {
  if (polygons.length !== 1 || polygons[0].length < 3) return null;
  const middle = centre ?? centreOfArea(polygons[0]);
  const outer = Math.max(...polygons[0].map(([x, y]) => Math.hypot(x - middle[0], y - middle[1])));
  const inner = nearestOnOutline(polygons, middle).distance;
  return outer - inner <= SCREW_ROUND ? { centre: middle, outer, inner } : null;
}

/** A screw lid as `screwPlan` works it out, in the frame where z is up and the body's rim is at `top`. */
export type ScrewPlan = {
  centre: Point;
  /** How far the body's outer face reaches from the axis at most: the cap's thread keeps the gap from it. */
  radius: number;
  /** How near it comes: the thread on the body starts a little inside it. */
  inner: number;
  /** How far the thread on the body reaches into its wall, from `inner`. */
  reach: number;
  /**
   * Where the thread on the body starts and ends. The own thread's start is the height the cap's rim reaches down to
   * when screwed on, its end just below the rim, or `threadOffset` further down (Discussion #1594); a standard's lies
   * where the standard has it on its neck.
   */
  from: number;
  to: number;
  /**
   * How high the straight wall reaches, which the thread ends SCREW_TOP_INSET below: the top, or under a rim rounded or
   * chamfered where the rounding begins (Discussion #1426). The cap's plate rests on the top all the same.
   */
  wallTop: number;
  pitch: number;
  /** How many times the thread goes round: the turns asked for, or the standard's on its neck. */
  turns: number;
  depth: number;
  crest: number;
  /** How steeply the flanks fall from the crest: across the radius per mm along the axis, 1 at 45 degrees. */
  slope: number;
  /** The radius the thread stands on: the body's outer face (`radius`), or a standard's neck under its thread. */
  base: number;
  /** Where the cap's mouth is: the height its rim reaches down to. */
  mouth: number;
  /** How close to the axis the cap's ridges come: the gap outside the body, or outside a standard's `clear`. */
  clear: number;
  /**
   * How much wider each of the cap's grooves is than the thread at its crest, along the axis, each side, beyond what the
   * gap across the radius gives: 0 for the own thread, whose gap is a nut's, across the radius; for a standard's, whose
   * flanks are steep, as much more as keeps the gap square to them too.
   */
  widen: number;
  /** How far the cap's rim reaches from the axis: the thread, the gap and the wall. */
  capRadius: number;
  standard: LidThreadStandard;
  /** Null when the body gets the thread; otherwise why a standard's cap is made alone. */
  neck: LidCapOnly | null;
};

/**
 * A screw lid for a round body (Discussion #1393), like a jar's: a thread on the outside of the body's top, and a cap
 * whose rim has the same thread inside, the gap further out. `sliceAt` gives the body seen from above at a height: its
 * outer contours and the openings in them. At the rim and at four heights down to where the thread starts (the pitch
 * times the turns below the top), it must be one circle round the same middle, as large each time, within SCREW_ROUND:
 * a box, an oval or a pot that tapers there is refused. The thread is added to the outside of the wall, not cut into it,
 * so the wall keeps its strength and a thin one takes a thread too; it reaches SCREW_REACH into the wall (half the wall at
 * most), which must be SCREW_MIN_WALL thick where it is thinnest: from the farthest point of an opening to the nearest of
 * the outline. Below the thread, SCREW_FLOOR of the body stays. With a `threadOffset` the thread and the cap's rim both
 * reach that much further down (Discussion #1594): the body must be round that far, and have that much more height.
 * The gap may be at most half the thread's depth, so the threads still overlap by as much as they keep apart. With a standard's thread, see `standardScrewPlan`.
 * A rim rounded or chamfered, outside, inside or both, is no circle as large as the wall below it (Discussion #1426): a
 * vessel revolved from a stroke with round ends has one. Then the thread goes on the straight wall below the rounding,
 * as it would below a square rim there (`roundWall`), and the cap reaches over the rounding, its plate on the top.
 */
export function screwPlan(sliceAt: LidSlicer, options: LidOptions, top: number, bottom: number, rim: number): ScrewPlan | { error: LidError } {
  if (options.threadStandard !== "own") return standardScrewPlan(sliceAt, options, options.threadStandard, top, bottom, rim);
  const thread = lidThread(options);
  if (options.gap > thread.depth / 2 + 1e-9) return { error: { code: "screwGapDeep", gap: Math.floor((thread.depth / 2) * 100 + 1e-6) / 100 } };
  // How far the cap's rim reaches down from the top of the wall: the plain piece above the thread and the thread.
  const reach = options.threadOffset + thread.height;
  const height = Math.round(reach * 10) / 10;
  if (top - reach < bottom + SCREW_FLOOR) return { error: { code: "screwTooLow", height } };
  const found = roundWall(sliceAt, top, rim, reach, bottom + SCREW_FLOOR, SCREW_MIN_WALL, options.gap);
  if ("error" in found) return { error: found.error === "notRound" ? { code: "screwNotRound" } : found.error === "thinWall" ? { code: "screwThinWall" } : { code: "screwRimRound", height } };
  const { centre, radius, inner, wall } = found.body;
  return {
    centre, radius, inner, reach: Math.min(SCREW_REACH, wall / 2), from: found.wallTop - reach, to: found.wallTop - options.threadOffset - SCREW_TOP_INSET, wallTop: found.wallTop,
    pitch: thread.pitch, turns: options.threadTurns, depth: thread.depth, crest: thread.crest, slope: 1, base: radius, mouth: found.wallTop - reach, clear: radius + options.gap, widen: 0,
    capRadius: radius + options.gap + thread.depth + options.wall, standard: "own", neck: null,
  };
}

/**
 * A screw lid with a standard's thread (`LID_THREAD_STANDARD_SPECS`): the cap is made to the standard whatever the body,
 * so it fits a bottle or jar from the shop. Its inside is the standard neck's thread moved the gap away all round:
 * square to the steep flanks too, not only across the radius as the own thread's cap (`widen`), its ridges no nearer the
 * axis than the standard's `clear` and the gap, its grooves the standard's outside diameter and the gap; its rim reaches
 * the standard's `capDepth` down and its mouth widens at 45 degrees, as the own cap's does.
 * The body gets the neck's thread, at the standard's sizes and place, only if its top is that neck (`lidNeckFit`): round
 * and as wide as the neck under the thread. Otherwise it stays as it is and the cap is made alone (`neck` says why): a
 * stand-in for the bottle a cap is wanted for, or any other body. A body that is the neck must stay so - round and as
 * wide - as far down as the cap reaches (or to its bottom, for a ring shorter than that), have SCREW_FLOOR below the thread
 * and a wall of SCREW_MIN_WALL; else it is refused with a message. A body a little thinner than the neck gets the
 * thread's ring filled up to the neck's size; its ends, as the own thread's, are cut back at 45 degrees from the body's face.
 */
function standardScrewPlan(sliceAt: LidSlicer, options: LidOptions, standard: Exclude<LidThreadStandard, "own">, top: number, bottom: number, rim: number): ScrewPlan | { error: LidError } {
  const thread = lidStandardThread(standard);
  const gap = options.gap;
  if (gap > thread.depth / 2 + 1e-9) return { error: { code: "screwStandardGapDeep", gap: Math.floor((thread.depth / 2) * 100 + 1e-6) / 100 } };
  const flank = (thread.flank * Math.PI) / 180;
  const base = thread.minor / 2;
  const from = top - thread.end;
  const shared = {
    from, to: top - thread.start, wallTop: top, pitch: thread.pitch, turns: thread.turns, depth: thread.depth, crest: thread.crest, slope: 1 / Math.tan(flank), base,
    mouth: top - thread.capDepth, clear: thread.clear / 2 + gap, widen: gap * (1 / Math.cos(flank) - Math.tan(flank)), capRadius: thread.major / 2 + gap + options.wall, standard,
  };
  const atRim = sliceAt(rim);
  const round = roundOutline(atRim.outline);
  const neck = lidNeckFit(standard, round);
  if (neck) {
    // The cap alone: round a round top's middle, else the middle of the top's box; it is laid beside the body anyway.
    const points = atRim.outline.flat();
    const centre: Point = round?.centre ?? (points.length ? [(Math.min(...points.map(([x]) => x)) + Math.max(...points.map(([x]) => x))) / 2, (Math.min(...points.map(([, y]) => y)) + Math.max(...points.map(([, y]) => y))) / 2] : [0, 0]);
    return { ...shared, centre, radius: base, inner: base, reach: 0, neck };
  }
  if (from < bottom + SCREW_FLOOR) return { error: { code: "screwStandardTooLow", standard, height: Math.round(thread.end * 10) / 10 } };
  const lowest = Math.max(top - thread.capDepth, bottom + SCREW_FLOOR);
  const body = roundBody(sliceAt, rim, lowest + 0.05, gap);
  if (!body || lidNeckFit(standard, { outer: body.radius, inner: body.inner })) return { error: { code: "screwStandardNeck", standard, depth: Math.round((top - Math.max(top - thread.capDepth, bottom)) * 10) / 10 } };
  if (body.wall < SCREW_MIN_WALL - 1e-9) return { error: { code: "screwThinWall" } };
  const { centre, radius, inner, wall } = body;
  return { ...shared, centre, radius, inner, reach: Math.min(SCREW_REACH, wall / 2), neck: null };
}

/** The body seen from above at a height, as lidForSolid slices it: its outer contours and the openings in them. */
export type LidSlicer = (z: number) => { outline: readonly (readonly Point[])[]; opening: readonly (readonly Point[])[] };

/**
 * The round body a screw lid's thread or a bayonet's lugs go on: at the rim and at four heights down to `lowest` it must
 * be one circle round the same middle, as large each time, within SCREW_ROUND. Its middle, how far its outer face
 * reaches from the axis at most (`radius`) and how near it comes (`inner`), and how thick its wall is where it is
 * thinnest: from the farthest point of an opening to the nearest of the outline. Null for a box, an oval, a pot that
 * tapers there. With it the opening (`hole`), where it is a circle round the same middle at all those heights too, as
 * large each time: how far its face lies from the axis at most (`radius`) and how near it comes (`inner`); null for a
 * square opening, two side by side, one off the middle, one that narrows or ends. A bead between those heights is found
 * too, on the outside or, for a lid that goes `inside`, in the opening.
 */
function roundBody(sliceAt: LidSlicer, rim: number, lowest: number, gap: number, inside = false): (RoundBody & { hole: { radius: number; inner: number } | null }) | null {
  const atRim = sliceAt(rim);
  const round = roundOutline(atRim.outline);
  if (!round) return null;
  let radius = round.outer;
  let inner = round.inner;
  let opening = 0;
  const holeAtRim = roundOutline(atRim.opening, round.centre);
  let hole = holeAtRim ? { radius: holeAtRim.outer, inner: holeAtRim.inner } : null;
  for (const z of [rim, ...Array.from({ length: 4 }, (_, index) => lowest + ((rim - lowest) * index) / 4)]) {
    const level = z === rim ? atRim : sliceAt(z);
    const here = roundOutline(level.outline, round.centre);
    if (!here || Math.abs(here.outer - round.outer) > SCREW_ROUND || Math.abs(here.inner - round.inner) > SCREW_ROUND) return null;
    radius = Math.max(radius, here.outer);
    inner = Math.min(inner, here.inner);
    for (const point of level.opening.flat()) opening = Math.max(opening, Math.hypot(point[0] - round.centre[0], point[1] - round.centre[1]));
    const holeHere = holeAtRim && hole ? roundOutline(level.opening, round.centre) : null;
    hole = holeAtRim && hole && holeHere && Math.abs(holeHere.outer - holeAtRim.outer) <= SCREW_ROUND && Math.abs(holeHere.inner - holeAtRim.inner) <= SCREW_ROUND
      ? { radius: Math.max(hole.radius, holeHere.outer), inner: Math.min(hole.inner, holeHere.inner) }
      : null;
  }
  // Between those heights only what is in the lid's way counts: a bead round the neck, or one round the opening for a
  // plug. A groove, sunk lettering or a hole through the wall there takes the lid as well, and a bead within its play.
  const bead = Math.max(ROUND_BODY_BEAD, gap);
  const steps = Math.ceil((rim - lowest) / ROUND_BODY_STEP);
  for (let index = 1; steps > 4 && index < steps; index += 1) {
    const level = sliceAt(lowest + ((rim - lowest) * index) / steps);
    if (inside) {
      if (hole && level.opening.length && nearestOnOutline(level.opening, round.centre).distance < hole.inner - bead) hole = null;
    } else if (level.outline.some((contour) => contour.some(([x, y]) => Math.hypot(x - round.centre[0], y - round.centre[1]) > round.outer + bead))) return null;
  }
  return { centre: round.centre, radius, inner, wall: inner - opening, hole };
}

/** A screw-in lid as `screwInPlan` works it out, in the frame where z is up and the body's rim is at `top`. */
export type ScrewInPlan = {
  centre: Point;
  /** How far the body's outer face reaches from the axis at most: the lid's plate is as large. */
  radius: number;
  /** How near the opening's face comes to the axis: the thread's crest stands the depth further in, the plug the gap. */
  opening: number;
  /** How far the opening's face lies from the axis at most: the thread in the body starts a little beyond it, in the wall. */
  openingFar: number;
  /** How far the thread in the body reaches into its wall, from `openingFar`. */
  reach: number;
  /** Where the thread starts and ends: the height the plug's end reaches down to when screwed in, and just below where the thread stops, `threadOffset` under the rim. */
  from: number;
  to: number;
  pitch: number;
  depth: number;
  crest: number;
  /** How far the plug reaches from the axis, between the body's thread: the opening less the gap. */
  plugRadius: number;
  /** The hole in the plug, its wall inside the thread's root; 0 where the plug stays solid. */
  holeRadius: number;
};

/**
 * A screw-in lid for a round body (Discussion #1432), the other way round from `screwPlan`: the thread inside the body's
 * opening, like a nut's, and the lid a plate as large as the body, lying on its rim, with a plug below it that has the
 * same thread outside and screws into it, the gap further in. The thread is added inside the wall, standing in from the
 * opening's face, not cut into it: the wall keeps its strength, a thin one takes it as well as a thick one, and the
 * body's outside stays as it is; the opening is the thread's depth narrower over its height. The body must be round as
 * for a screw lid, from the rim down to where the thread starts (the pitch times the turns below the top), and so must
 * its opening, round the same middle, with SCREW_MIN_WALL of wall where it is thinnest. The opening must go on
 * SCREW_FLOOR below the plug's end, so the plug stays clear of a floor, and be wide enough for a plug SCREW_IN_MIN_PLUG
 * across at its thread's root. The plug is a ring with the lid's wall inside its thread's root, SCREW_MIN_WALL at least,
 * where the hole that leaves is SCREW_IN_MIN_HOLE across or more, and solid where it is not. The gap may be at most half
 * the thread's depth, as for a screw lid. Open through (Discussion #2519), the plug must be a ring: an error naming the
 * opening that takes one where it would be solid.
 */
export function screwInPlan(sliceAt: LidSlicer, options: LidOptions, top: number, bottom: number, rim: number): ScrewInPlan | { error: LidError } {
  const thread = lidThread(options);
  if (options.gap > thread.depth / 2 + 1e-9) return { error: { code: "screwGapDeep", gap: Math.floor((thread.depth / 2) * 100 + 1e-6) / 100 } };
  const from = top - options.threadOffset - thread.height;
  const height = Math.round((options.threadOffset + thread.height) * 10) / 10;
  if (from < bottom + SCREW_FLOOR) return { error: { code: "screwTooLow", height } };
  const body = roundBody(sliceAt, rim, from + 0.05, options.gap, true);
  if (!body) return { error: { code: "screwInNotRound" } };
  // The plug's end stays SCREW_FLOOR above a floor: below it, the opening is still there.
  if (!sliceAt(Math.max(from - SCREW_FLOOR, bottom + 0.01)).opening.length) return { error: { code: "screwInShallow", height } };
  if (!body.hole) return { error: { code: "screwInNotRound" } };
  if (body.wall < SCREW_MIN_WALL - 1e-9) return { error: { code: "screwThinWall" } };
  const opening = body.hole.inner;
  // A round opening is a many-sided one, and the plug fits inside its flats: the width a message names is the opening's
  // across its corners, as it is set, so a tube made that wide is taken. Never more than SCREW_ROUND wider on each side: a
  // small opening off the middle has far apart radii that are not its corners.
  const across = body.hole.inner > 0 ? body.hole.radius / body.hole.inner : Infinity;
  const named = (diameter: number) => Math.ceil(Math.min(diameter * across, diameter + 2 * SCREW_ROUND) * 10 - 1e-6) / 10;
  const plugRadius = opening - options.gap;
  const root = plugRadius - thread.depth;
  if (2 * root < SCREW_IN_MIN_PLUG - 1e-9) {
    return { error: { code: "screwInSmallOpening", diameter: named(SCREW_IN_MIN_PLUG + 2 * (options.gap + thread.depth)) } };
  }
  const hole = root - Math.max(options.wall, SCREW_MIN_WALL);
  if (options.openThrough && 2 * hole < SCREW_IN_MIN_HOLE - 1e-9) {
    return { error: { code: "openThroughSolid", diameter: named(SCREW_IN_MIN_HOLE + 2 * (Math.max(options.wall, SCREW_MIN_WALL) + options.gap + thread.depth)) } };
  }
  return {
    centre: body.centre, radius: body.radius, opening, openingFar: body.hole.radius, reach: Math.min(SCREW_REACH, body.wall / 2), from, to: top - options.threadOffset - SCREW_TOP_INSET,
    pitch: thread.pitch, depth: thread.depth, crest: thread.crest, plugRadius, holeRadius: 2 * hole >= SCREW_IN_MIN_HOLE - 1e-9 ? hole : 0,
  };
}

/** The round body as `roundBody` finds it. */
type RoundBody = { centre: Point; radius: number; inner: number; wall: number };

/** How far the farthest point of these contours lies from `centre`: 0 for none. */
function farthestFrom(polygons: readonly (readonly Point[])[], centre: Point) {
  return polygons.flat().reduce((farthest, [x, y]) => Math.max(farthest, Math.hypot(x - centre[0], y - centre[1])), 0);
}

/**
 * Where the straight wall ends under a rim that is rounded or chamfered, outside, inside or both (Discussion #1426): a
 * vessel revolved from a stroke with round ends has such a rim, and so has a pot whose top edge was filleted. Its ring
 * seen from above is narrower than the wall's: the outline smaller, the opening larger. Two heights SHOULDER_STEP apart are
 * compared further and further down, SHOULDER_STEP under the rim and twice as far each time, until they are as large
 * within SHOULDER_FLAT, outside and inside: there is the straight wall, as large as the lower of them. Between it and the
 * last height above still in the rounding, the highest height whose outline comes within SHOULDER_FULL of the wall's,
 * outside and inside, found to SHOULDER_PRECISION: there the rounding begins. Null where there is none: the rim is no
 * round outline or as large as the wall (a rim that flares out is one too, and `roundBody` refuses it from there), or no
 * straight wall is found down to `lowest` or the opening's bottom.
 */
function rimShoulder(sliceAt: LidSlicer, rim: number, lowest: number): number | null {
  const atRim = sliceAt(rim);
  const round = roundOutline(atRim.outline);
  if (!round) return null;
  const size = (z: number) => {
    const level = z === rim ? atRim : sliceAt(z);
    const here = roundOutline(level.outline, round.centre);
    return here && level.opening.length ? { outer: here.outer, opening: farthestFrom(level.opening, round.centre) } : null;
  };
  const rimSize = size(rim);
  if (!rimSize) return null;
  // The last height known to lie in the rounding.
  let above = rim;
  for (let depth = SHOULDER_STEP; rim - depth - SHOULDER_STEP >= lowest; depth *= 2) {
    const high = size(rim - depth);
    const wall = size(rim - depth - SHOULDER_STEP);
    if (!high || !wall) return null;
    if (Math.abs(high.outer - wall.outer) <= SHOULDER_FLAT && Math.abs(high.opening - wall.opening) <= SHOULDER_FLAT) {
      const full = (here: { outer: number; opening: number } | null) => here !== null && here.outer >= wall.outer - SHOULDER_FULL && here.opening <= wall.opening + SHOULDER_FULL;
      if (full(rimSize)) return null;
      let lower = rim - depth - SHOULDER_STEP;
      let upper = above;
      while (upper - lower > SHOULDER_PRECISION) {
        const middle = (lower + upper) / 2;
        if (full(size(middle))) lower = middle;
        else upper = middle;
      }
      return lower;
    }
    above = rim - depth;
  }
  return null;
}

/**
 * The round body a screw lid's thread or a bayonet's lugs go on, `reach` down from the top of its straight wall, and that
 * top (`wallTop`): as `roundBody` finds it from the rim down, with a wall of at least `minWall`; or else, under a rim
 * rounded or chamfered (`rimShoulder`), the same from where the rounding begins (Discussion #1426). What is refused says
 * why: not round, a wall too thin, or a rounding that leaves too little straight wall below it, down to `lowest`. For a
 * lid that goes `inside`, the opening must be round there as well, and comes with the body as its `hole`.
 */
function roundWall(sliceAt: LidSlicer, top: number, rim: number, reach: number, lowest: number, minWall: number, gap: number, inside = false):
  { body: RoundBody & { hole: { radius: number; inner: number } | null }; wallTop: number } | { error: "notRound" | "thinWall" | "rimRound" } {
  const roundFrom = (from: number, wallTop: number) => {
    const body = roundBody(sliceAt, from, wallTop - reach + 0.05, gap, inside);
    return inside && !body?.hole ? null : body;
  };
  const atRim = roundFrom(rim, top);
  if (atRim && atRim.wall >= minWall - 1e-9) return { body: atRim, wallTop: top };
  const shoulder = rimShoulder(sliceAt, rim, lowest);
  if (shoulder === null) return { error: atRim ? "thinWall" : "notRound" };
  if (shoulder - reach < lowest) return { error: "rimRound" };
  const below = roundFrom(shoulder, shoulder);
  if (!below) return { error: "notRound" };
  if (below.wall < minWall - 1e-9) return { error: "thinWall" };
  return { body: below, wallTop: shoulder };
}

/** A bayonet lid as `bayonetPlan` works it out, in the frame where z is up and the body's rim is at `top`. */
export type BayonetPlan = {
  centre: Point;
  /** How far the body's outer face reaches from the axis at most: the lugs stand out from it, the cap keeps the gap. */
  radius: number;
  /** How near it comes: the lugs start a little inside it. */
  inner: number;
  /** How far the lugs reach into the wall, from `inner`. */
  reach: number;
  /** Where the lugs' middles are with the cap locked, in degrees anticlockwise from the x axis seen from above. */
  angles: number[];
  /**
   * How far the cap turns clockwise from where it goes down over the lugs to where it is locked, in degrees: as the lugs
   * give, or as set by hand and held to what fits.
   */
  turn: number;
  /** How far a lug stands out of the wall, and how wide it is along it at its outer face. */
  height: number;
  width: number;
  /**
   * In degrees round the axis: half a lug, half a slot (the entry play wider each side), and how far the stop lies past
   * the locked lug; each play is kept where the cap's ring begins, nearest the axis, so it is no less anywhere.
   */
  half: number;
  slotHalf: number;
  stop: number;
  /** With a detent: how far from the axis the rib's round has its middle, and how far behind the locked lug, in degrees. */
  rib: { middle: number; behind: number } | null;
  /** The height of a lug's top, and of the bottom of its outer face, where its underside starts. */
  lugTop: number;
  lugLow: number;
  /** Where the cap's mouth is: the height its rim reaches down to. */
  from: number;
  /**
   * How high the straight wall reaches, which the lugs' tops stay LUG_TOP_INSET below: the top, or under a rim rounded or
   * chamfered where the rounding begins (Discussion #1426). The cap's plate rests on the top all the same.
   */
  wallTop: number;
  /** How far the cap's rim reaches from the axis: the lugs, the gap and the wall. */
  capRadius: number;
};

/**
 * A bayonet lid for a round body (Discussion #1424), a twist lock as on a lamp's bulb or a camera's lens: lugs on the
 * outside of the body's top, and a cap whose rim has an L-shaped slot inside for each. The cap goes down with its slots
 * over the lugs and is turned clockwise; a ledge in its rim then lies under each lug and holds the cap down, a stop
 * at the slot's end ends the turn, and a rib behind the lug keeps it there.
 * The body must be round from the rim down as far as the cap reaches (`bayonetDepth`), as for a screw lid, with a wall of
 * at least BAYONET_MIN_WALL; below the cap, SCREW_FLOOR of it stays. The lugs are sized from its diameter
 * (`bayonetLugSize`) and stand out of the wall, reaching into it as a screw lid's thread does, their tops LUG_TOP_INSET
 * below the rim, their outer faces as tall as they stand out and their undersides sloping at 45 degrees into the wall, so
 * the body prints upright without support. The ledge under them slopes alike, the axial gap lower; with
 * BAYONET_MIN_LEDGE of it below, that is how far the cap must reach down at least. The gap may be at most half a lug's
 * height, so the ledge still reaches under the lugs by as much as it keeps from them.
 * The turn is `bayonetTurn` for the lugs: the first lug at the front (the least y), the others evenly round. A lug is
 * narrowed to what the turn leaves past its slot (the slot's play, the rib with the gap before it, and
 * BAYONET_LEDGE_MARGIN); one narrower than MIN_LUG_WIDTH refuses the body for so many lugs. The stop after it is then
 * always a few millimetres long at least, for the turn is at most a third of the way to the next lug.
 * A turn set by hand (`bayonetTurn` in the options) is held to what fits round this body, in whole degrees: at least
 * what leaves a lug MIN_LUG_WIDTH wide, and at most what leaves BAYONET_MIN_STOP of the ring between the stop and the
 * next lug's slot - each lug's slot, its turn, the lug and the stop's gap take the rest of the way to the next lug. So
 * the slots never run into each other, and the rib and the stop go with the turn as they go with the lugs' own.
 * Under a rim rounded or chamfered (Discussion #1426), the lugs go below the rounding as below a square rim there, the
 * cap's rim reaching `bayonetDepth` down the straight wall from where it begins (`roundWall`), and over the rounding.
 */
export function bayonetPlan(sliceAt: LidSlicer, options: LidOptions, top: number, bottom: number, rim: number): BayonetPlan | { error: LidError } {
  const depth = options.bayonetDepth;
  if (top - depth < bottom + SCREW_FLOOR) return { error: { code: "bayonetTooLow", height: Math.round(depth * 10) / 10 } };
  const found = roundWall(sliceAt, top, rim, depth, bottom + SCREW_FLOOR, BAYONET_MIN_WALL, options.gap);
  if ("error" in found) return { error: found.error === "notRound" ? { code: "bayonetNotRound" } : found.error === "thinWall" ? { code: "bayonetThinWall" } : { code: "bayonetRimRound", height: Math.round(depth * 10) / 10 } };
  const { centre, radius, inner, wall } = found.body;
  const wallTop = found.wallTop;
  const from = wallTop - depth;
  const size = bayonetLugSize(2 * radius);
  const height = size.height;
  const gap = options.gap;
  if (gap > height / 2 + 1e-9) return { error: { code: "bayonetGapDeep", gap: Math.floor((height / 2) * 100 + 1e-6) / 100 } };
  const lugTop = wallTop - LUG_TOP_INSET;
  const lugLow = lugTop - height;
  // The ledge's slope is the axial gap under the lugs' and reaches in to the gap from the wall, height lower than out at
  // the lugs' outer faces.
  const needed = wallTop - (lugLow - options.bayonetAxialGap + gap - height - BAYONET_MIN_LEDGE);
  if (depth < needed - 1e-9) return { error: { code: "bayonetShallow", depth: Math.ceil(needed * 10 - 1e-6) / 10 } };
  const outer = radius + height;
  const rimInside = outer + gap;
  const lock = bayonetLock(options, size.width, { face: outer, back: rimInside, near: radius + gap, side: 1 });
  if (!lock) return { error: { code: "bayonetNoRoom" } };
  return { centre, radius, inner, reach: Math.min(SCREW_REACH, wall / 2), height, ...lock, lugTop, lugLow, from, wallTop, capRadius: rimInside + options.wall };
}

/** A bayonet lid inside a body's opening as `bayonetInPlan` works it out, in the frame where z is up and the body's rim is at `top`. */
export type BayonetInPlan = Omit<BayonetPlan, "inner" | "capRadius"> & {
  /** How near the opening's face comes to the axis: the lugs stand their height further in, the plug keeps the gap. */
  opening: number;
  /** How far it lies from the axis at most: the lugs start a little beyond it, in the wall. */
  openingFar: number;
  /** How far the plug reaches from the axis, between the lugs: the opening less the gap. */
  plugRadius: number;
  /** How far the plug reaches behind the lugs, at the back of its slots: their inner faces less the gap. */
  coreRadius: number;
  /** The hole in the plug, its wall inside the slots; 0 where the plug stays solid. */
  holeRadius: number;
};

/**
 * A bayonet lid inside a round body's opening (Discussion #3267), the other way round from `bayonetPlan` as `screwInPlan`
 * is from `screwPlan`: the lugs stand in from the opening's face and reach into the wall, and the lid is a plate as large
 * as the body, lying on its rim, with a plug below it that has the L-shaped slots round its outside. The body's outside
 * stays as it is, and its wall keeps its strength: nothing is cut out of it, so a thin one takes the lugs as well.
 * Lugs, slots, ledge, stop, rib and turn are those of a bayonet cap, turned inside out: the lugs' undersides slope at 45
 * degrees back into the wall, the ledge under them the axial gap lower, so both parts print without support. The play is
 * kept where the plug comes nearest the axis, at the back of its slots, so it is no less anywhere.
 * The body must be round as for a bayonet cap and its opening too, round the same middle, with BAYONET_MIN_WALL of wall;
 * the opening must go on SCREW_FLOOR below the plug's end, so the plug stays clear of a floor. The plug is a ring with the
 * lid's wall inside its slots, BAYONET_MIN_WALL at least, where the hole that leaves is SCREW_IN_MIN_HOLE across or more, and
 * solid where it is not.
 */
export function bayonetInPlan(sliceAt: LidSlicer, options: LidOptions, top: number, bottom: number, rim: number): BayonetInPlan | { error: LidError } {
  const depth = options.bayonetDepth;
  const reachDown = Math.round(depth * 10) / 10;
  if (top - depth < bottom + SCREW_FLOOR) return { error: { code: "bayonetInShallow", height: reachDown } };
  // Said before the opening's shape is: under a floor there is none, however round it is above.
  if (sliceAt(rim).opening.length && !sliceAt(Math.max(top - depth - SCREW_FLOOR, bottom + 0.01)).opening.length) return { error: { code: "bayonetInShallow", height: reachDown } };
  const found = roundWall(sliceAt, top, rim, depth, bottom + SCREW_FLOOR, BAYONET_MIN_WALL, options.gap, true);
  if ("error" in found) return { error: found.error === "notRound" ? { code: "bayonetInNotRound" } : found.error === "thinWall" ? { code: "bayonetThinWall" } : { code: "bayonetInRimRound", height: reachDown } };
  const { centre, radius, wall, hole } = found.body;
  if (!hole) return { error: { code: "bayonetInNotRound" } };
  const wallTop = found.wallTop;
  const from = wallTop - depth;
  if (!sliceAt(Math.max(from - SCREW_FLOOR, bottom + 0.01)).opening.length) return { error: { code: "bayonetInShallow", height: Math.round((top - from) * 10) / 10 } };
  const size = bayonetLugSize(2 * hole.inner);
  const height = size.height;
  const gap = options.gap;
  if (gap > height / 2 + 1e-9) return { error: { code: "bayonetGapDeep", gap: Math.floor((height / 2) * 100 + 1e-6) / 100 } };
  const lugTop = wallTop - LUG_TOP_INSET;
  const lugLow = lugTop - height;
  // As under a cap: the ledge is height lower out at the gap from the wall than in at the lugs' inner faces.
  const needed = wallTop - (lugLow - options.bayonetAxialGap + gap - height - BAYONET_MIN_LEDGE);
  if (depth < needed - 1e-9) return { error: { code: "bayonetInShort", depth: Math.ceil(needed * 10 - 1e-6) / 10 } };
  const face = hole.inner - height;
  const coreRadius = face - gap;
  if (2 * coreRadius < SCREW_IN_MIN_PLUG - 1e-9) return { error: { code: "bayonetInNoRoom" } };
  const lock = bayonetLock(options, size.width, { face, back: coreRadius, near: coreRadius, side: -1 });
  if (!lock) return { error: { code: "bayonetInNoRoom" } };
  const inside = coreRadius - Math.max(options.wall, BAYONET_MIN_WALL);
  return {
    centre, radius, opening: hole.inner, openingFar: hole.radius, reach: Math.min(SCREW_REACH, wall / 2), height, ...lock, lugTop, lugLow, from, wallTop,
    plugRadius: hole.inner - gap, coreRadius, holeRadius: 2 * inside >= SCREW_IN_MIN_HOLE - 1e-9 ? inside : 0,
  };
}

/** How a bayonet's lugs turn in their slots, as `bayonetLock` works it out: a part of a `BayonetPlan`. */
type BayonetLock = Pick<BayonetPlan, "angles" | "turn" | "width" | "half" | "slotHalf" | "stop" | "rib">;

/**
 * How wide a bayonet's lugs are and how far they turn, as `bayonetPlan` tells, for lugs whose free faces lie `face` from
 * the axis, at most `widest` wide: `back` is where the slots' back lies, the gap past those faces, and `near` the least
 * distance from the axis the play round the lugs must be kept at. The rib stands on the slots' back and into the lugs' way:
 * towards the axis in a cap (`side` 1), away from it on a plug (-1). Null where the lugs do not fit round with room to turn.
 */
function bayonetLock(options: LidOptions, widest: number, { face, back, near, side }: { face: number; back: number; near: number; side: 1 | -1 }): BayonetLock | null {
  const count = options.bayonetLugs;
  // Round the axis, in radians.
  const entry = BAYONET_ENTRY_PLAY / near;
  const stop = options.gap / near;
  // The rib's round stands `detent` past the gap into the lugs' way; it lies behind the locked lug so that the lug's
  // corner keeps the gap from it, and reaches on to where it meets the slots' back.
  const detent = options.bayonetDetent;
  const middle = face + side * (DETENT_RADIUS - detent);
  if (detent > 0 && middle <= 0) return null;
  const rib = detent > 0 ? (() => {
    const behind = Math.acos((face ** 2 + middle ** 2 - (DETENT_RADIUS + options.gap) ** 2) / (2 * face * middle));
    return { behind, far: behind + Math.acos((back ** 2 + middle ** 2 - DETENT_RADIUS ** 2) / (2 * back * middle)) };
  })() : null;
  // On a plug a few mm across, the rib's round is wider than the plug: there is no such corner, and no room.
  if (rib && !Number.isFinite(rib.far)) return null;
  // A locked lug's back is the turn less its width and the slot's play past the slot; there lie the rib and the margin.
  const lugWidth = (turn: number) => Math.min(widest, face * ((turn * Math.PI) / 180 - entry - (rib?.far ?? 0)) - BAYONET_LEDGE_MARGIN);
  const degrees = (radians: number) => (radians * 180) / Math.PI;
  let turn = bayonetTurn(count);
  if (options.bayonetTurn > 0) {
    // What a turn leaves of the ring between the end of a lug's channel and the next lug's slot, where the ring is
    // nearest the axis: the way to the next lug less the turn, the lug, the slot's play and the stop's gap.
    const stopLength = (turn: number) => near * ((2 * Math.PI) / count - (turn * Math.PI) / 180 - lugWidth(turn) / face - entry - stop);
    const least = Math.ceil(degrees(entry + (rib?.far ?? 0) + (MIN_LUG_WIDTH + BAYONET_LEDGE_MARGIN) / face) - 1e-9);
    let most = MAX_BAYONET_TURN;
    while (most > least && stopLength(most) < BAYONET_MIN_STOP - 1e-9) most -= 1;
    if (stopLength(most) < BAYONET_MIN_STOP - 1e-9) return null;
    turn = clamp(options.bayonetTurn, least, most);
  }
  const width = lugWidth(turn);
  if (width < MIN_LUG_WIDTH - 1e-9) return null;
  const half = degrees(width / 2 / face);
  return {
    angles: Array.from({ length: count }, (_, index) => -90 + (360 * index) / count), turn, width, half, slotHalf: half + degrees(entry), stop: degrees(stop),
    rib: rib ? { middle, behind: degrees(rib.behind) } : null,
  };
}

/**
 * A tether as `tetherPlan` works it out, in the frame where z is up and the body's rim is at `top`: heights, and
 * distances from the axis of the cap it keeps. The rings are where they sit with the cap closed.
 */
export type TetherPlan = {
  centre: Point;
  /** How far the body's outer face reaches from the axis below the cap at most, and how near it comes. */
  radius: number;
  inner: number;
  /** How far the bead reaches into the body's wall, from `inner`. */
  reach: number;
  /** The room a ring keeps round what it turns on, across the radius and along the axis. */
  play: number;
  /** The body's ring: from `neckInner` to `neckOuter` from the axis, from `neckLow` up to `neckHigh`, below the cap. */
  neckInner: number;
  neckOuter: number;
  neckLow: number;
  neckHigh: number;
  /** The bead under it: a flat top at `beadTop` out to `beadOuter`, an upright face down to `beadLow`, then a slope. */
  beadTop: number;
  beadOuter: number;
  beadLow: number;
  /** How far the cap reaches from the axis, and how far into its wall its collar and bead reach (to `capRoot`). */
  capRadius: number;
  capRoot: number;
  /** The collar round the cap's top, from `collarLow` up to the plate's top, standing out as far as the cap's bead. */
  collarLow: number;
  capBeadOuter: number;
  /** The cap's ring: from `capInner` to `capOuter` from the axis, from `capLow` up to `capHigh`, under the collar. */
  capInner: number;
  capOuter: number;
  capLow: number;
  capHigh: number;
  /** The cap's bead below its ring: its crest from `crestLow` to `crestHigh`, both flanks at 45 degrees. */
  crestLow: number;
  crestHigh: number;
  /** How long the strap is between the rings, in whole millimetres. */
  strap: number;
};

/**
 * A tether for a screw or bayonet cap (asked in the Layerling User Group on Facebook), as on a drinks bottle, where the
 * cap stays with the bottle when it is open: one part, two open rings joined by a strap, printed lying flat beside the
 * cap. A hinge does not do for a cap that turns, so each ring turns freely where it sits, and the cap screws or twists
 * on and off as it did without one.
 * - The body's ring goes round it just below the cap's mouth, above a bead round the body: the bead's top is flat, so
 *   the ring does not slide down off it, and its underside slopes into the wall at 45 degrees, as a lug's does, so the
 *   body prints upright without support. Above, the thread or the lugs stand in its way, so it stays on the neck; it goes
 *   on over them, opened a little, or from below over the bead.
 * - The cap's ring goes round the cap under a collar round its top, which stands out as far as a bead below the ring;
 *   the bead's flanks slope at 45 degrees both ways, so the ring snaps over it from the mouth, and the cap, turned over
 *   on its plate, still prints without support. Both reach into the cap's wall, half of it at most, outside the thread
 *   or the bayonet's slots, and above the cap's mouth: a cap whose rim is too short for them is refused.
 * Each ring keeps the play round what it turns on (the lid's gap, TETHER_MIN_PLAY at least), and above and below it
 * (on the cap's bead's slope, 0.7 of it); each bead stands TETHER_HOLD past its ring's inner face. The body must be
 * round, as wide as at its top, and its wall at least SCREW_MIN_WALL thick, as far down as the bead can reach (with the
 * most the bead's slope can need, before the body is known), and SCREW_FLOOR of it must stay below.
 * The strap joins the cap's ring at its lower edge and the body's ring at its upper edge, on the same side. It is as long
 * as the way between them with the cap lifted until its mouth is TETHER_LIFT above the body's rim, where it can tip
 * aside, and TETHER_SLACK more, so the open cap hangs beside the neck; with the cap on it bows out in a loop.
 */
export function tetherPlan(sliceAt: LidSlicer, options: LidOptions, top: number, bottom: number, rim: number, cap: { from: number; capRadius: number }): TetherPlan | { error: LidError } {
  const play = Math.max(options.gap, TETHER_MIN_PLAY);
  const { from, capRadius } = cap;
  const capRoot = capRadius - Math.min(SCREW_REACH, options.wall / 2);
  const capInner = capRadius + play;
  const capBeadOuter = capInner + TETHER_HOLD;
  const collarLow = top + options.thickness - TETHER_COLLAR;
  const capHigh = collarLow - play;
  const capLow = capHigh - TETHER_RING_HEIGHT;
  // The bead's upper flank is the play below the ring where it meets the ring's inner edge.
  const crestHigh = capLow - play - TETHER_HOLD;
  const crestLow = crestHigh - TETHER_BEAD_FACE;
  const capBeadBottom = crestLow - (capBeadOuter - capRoot);
  if (capBeadBottom < from - 1e-9) return { error: { code: "tetherCapShort", depth: Math.ceil((top - capBeadBottom) * 10 - 1e-6) / 10 } };
  const neckHigh = from - play;
  const neckLow = neckHigh - TETHER_RING_HEIGHT;
  const beadTop = neckLow - play;
  const beadLow = beadTop - TETHER_BEAD_FACE;
  // The bead's slope reaches from its outer face (the play and the hold out of the body) into the wall: at most so far.
  const lowest = beadLow - (play + TETHER_HOLD + SCREW_ROUND + SCREW_REACH);
  const noNeck = { error: { code: "tetherNoNeck" as const, length: Math.ceil((from - lowest) * 10 - 1e-6) / 10 } };
  if (lowest < bottom + SCREW_FLOOR) return noNeck;
  const body = roundBody(sliceAt, rim, lowest, options.gap);
  if (!body) return noNeck;
  if (body.wall < SCREW_MIN_WALL - 1e-9) return { error: { code: "tetherThinWall" } };
  const { centre, radius, inner, wall } = body;
  const neckInner = radius + play;
  const neckOuter = neckInner + TETHER_RING_WIDTH;
  const capOuter = capInner + TETHER_RING_WIDTH;
  // The strap's ends lie in the middle of its thickness, at the rings' outer faces.
  const lifted = capLow + TETHER_STRAP_THICKNESS / 2 + (top - from) + TETHER_LIFT;
  const reach = Math.hypot(capOuter - neckOuter, lifted - (neckHigh - TETHER_STRAP_THICKNESS / 2));
  return {
    centre, radius, inner, reach: Math.min(SCREW_REACH, wall / 2), play,
    neckInner, neckOuter, neckLow, neckHigh, beadTop, beadOuter: neckInner + TETHER_HOLD, beadLow,
    capRadius, capRoot, collarLow, capBeadOuter, capInner, capOuter, capLow, capHigh, crestLow, crestHigh,
    strap: Math.ceil(reach + TETHER_SLACK - 1e-6),
  };
}

/**
 * A flip-top as `flipTopPlan` works it out, in the frame where z is up, round the cap's axis (`centre`): the flap lies in
 * the plate, its top flush with the plate's, its hinge at its back (+y) and its catch at its front. Sizes in mm.
 */
export type FlipTopPlan = {
  centre: Point;
  /** The opening across where it is narrowest, at the plate's underside. */
  opening: number;
  /** The flap's radius at the plate's top; its seat narrows it by FLIP_SEAT at 45 degrees below. */
  radius: number;
  /** How much wider the catch at the flap's front makes it below the seat. */
  catchWidth: number;
  /** How far behind the middle the flap's straight back is at the plate's top, and how far it leans back below the strip. */
  back: number;
  lean: number;
  /** The strip that is the hinge: as wide as the flap's straight back, as long as the room behind it, and how thick. */
  hingeWidth: number;
  hingeLength: number;
  hingeThickness: number;
  /** How far from the axis what is cut out of the plate reaches. */
  reach: number;
};

/**
 * How deep the 45 degree seat under the flap's top reaches, in mm: FLIP_SEAT for ordinary gaps, and at least
 * FLIP_SNAP wider than the gap across the 45 degree slope (`gap * sqrt(2)`) so the flap stays wider than the
 * opening even above the catch cut and rests on the seat instead of falling through.
 */
function flipTopSeat(gap: number) {
  return Math.max(FLIP_SEAT, gap * Math.SQRT2 + FLIP_SNAP);
}

/**
 * How a flip-top's flap and hinge lie for an opening `opening` mm across with the lid's `gap`, round its middle, in mm:
 * see `flipTopPlan`. The flap's back is far enough back that the plate's top behind the strip is clear of the round
 * opening, the slit under the strip clear of the opening at the plate's underside, and at least FLIP_MIN_BACK of the
 * radius behind the middle; how far everything cut out of the plate reaches grows with the opening.
 */
function flipTopLayout(opening: number, gap: number) {
  const radius = opening / 2 + flipTopSeat(gap) - gap;
  const lean = (FLIP_HINGE_LENGTH - gap) / 2;
  const back = Math.max(radius + gap * Math.SQRT2 - FLIP_HINGE_LENGTH, opening / 2 + FLIP_BACK_MARGIN - lean - gap, FLIP_MIN_BACK * radius);
  const half = Math.sqrt(radius ** 2 - back ** 2);
  const catchWidth = gap * Math.SQRT2 + gap + FLIP_SNAP;
  // The round opening at the plate's top, the catch's room below the seat, and the slot's back corners at the top.
  const reach = Math.max(radius + gap * Math.SQRT2, opening / 2 + catchWidth, Math.hypot(half + gap, back + FLIP_HINGE_LENGTH));
  return { radius, lean, back, half, catchWidth, reach };
}

/**
 * The least gap round a flip-top's flap, in mm, however tight the lid's gap: printed where it closes, a flap without one
 * would be one piece with the plate.
 */
const FLIP_MIN_PLAY = 0.1;
function flipTopGap(options: Pick<LidOptions, "gap">) {
  return Math.max(options.gap, FLIP_MIN_PLAY);
}

/**
 * The thinnest plate a flip-top goes in with this gap, in mm (to a tenth, up): it holds the V under the strip down to the
 * slit, the seat and the catch below it, and the flap under its groove.
 */
export function flipTopThickness(options: Pick<LidOptions, "gap">) {
  const gap = flipTopGap(options);
  const needed = Math.max(FLIP_HINGE_THICKNESS + (FLIP_HINGE_LENGTH - gap) / 2, flipTopSeat(gap) + gap * Math.SQRT2 + gap + FLIP_SNAP, FLIP_GROOVE + FLIP_GROOVE_SKIN);
  return Math.ceil(needed * 10 - 1e-6) / 10;
}

/**
 * A flip-top for a screw or bayonet cap (as on a bottle of shampoo or ketchup): a round opening in the cap's plate, round
 * the cap's axis (`centre`), `flipTopOpening` across at the plate's underside, and a flap that closes it, joined to the
 * plate by a strip that bends as a hinge, so the cap stays on and the flap never comes off.
 * The cap prints on its plate. Whatever stood out of the flap's underside towards the opening - a plug, a ring - would
 * then lie against the bed, however it were hinged: a flap folded over from beside the cap lands upside down on the plate.
 * So the flap is printed where it closes, in the opening itself, flush with the plate's top, the gap round it, and it is
 * its own plug: its edge narrows at 45 degrees for FLIP_SEAT below the top (the seat), so it rests on the plate's edge
 * round the opening and cannot be pushed in; at its front a catch widens it again at 45 degrees below the seat, under the
 * plate's edge, so it clicks shut and stays shut (`catchWidth`: the gap at 45 degrees, the gap it may slide back, and
 * FLIP_SNAP). Every face slopes at 45 degrees or less, so it all prints without support.
 * Its back is straight, `back` behind the middle; the strip, FLIP_HINGE_THICKNESS thick at the plate's top, spans the
 * FLIP_HINGE_LENGTH from there to the plate. Under it flap and plate lean towards each other at 45 degrees, a V down to a
 * slit as wide as the gap, which keeps the flap from sliding back and its catch from slipping out; lifted at its front by
 * a fingernail in the groove across its top, it swings up about the strip, clear of the plate all the way, until it lies
 * on the plate behind the hinge. Nothing is cut through the plate where it rests on the body's rim: everything stays FLIP_RIM_MARGIN inside the
 * body's `opening` round the axis. An error when the plate is too thin for flap and hinge (`flipTopThickness`), or the
 * opening too large for the body (with the largest that fits, in half millimetres), or no opening fits at all.
 */
export function flipTopPlan(options: LidOptions, centre: Point, opening: readonly (readonly Point[])[]): FlipTopPlan | { error: LidError } {
  const thickness = flipTopThickness(options);
  if (options.thickness < thickness - 1e-9) return { error: { code: "flipTopThin", thickness } };
  const room = opening.length && insideOutline(opening, centre) ? nearestOnOutline(opening, centre).distance - FLIP_RIM_MARGIN : 0;
  const layout = flipTopLayout(options.flipTopOpening, flipTopGap(options));
  if (layout.reach > room + 1e-9) {
    for (let size = Math.floor(options.flipTopOpening * 2) / 2; size >= MIN_FLIP_TOP_OPENING; size -= 0.5) {
      if (flipTopLayout(size, flipTopGap(options)).reach <= room + 1e-9) return { error: { code: "flipTopTooLarge", opening: size } };
    }
    return { error: { code: "flipTopNoRoom" } };
  }
  return {
    centre, opening: options.flipTopOpening, radius: layout.radius, catchWidth: layout.catchWidth, back: layout.back, lean: layout.lean,
    hingeWidth: 2 * layout.half, hingeLength: FLIP_HINGE_LENGTH, hingeThickness: FLIP_HINGE_THICKNESS, reach: layout.reach,
  };
}

/**
 * A slide-in lid as `slidePlan` works it out, in the frame where z is up, turned so that the wall it slides in through is
 * at the front (the least y), the body's rim at `top`.
 */
export type SlidePlan = {
  /** The body seen from above at the rim, its outer contours: the lid's end is cut to them, flush with the wall's outside. */
  outline: Point[][];
  /**
   * The opening seen from above at the rim, as its convex hull, anticlockwise, squared up to the box where it does not
   * fill it (`slidePlate`): the plate is that, the gap smaller all round, so walls inside the box are cut down under the
   * lid as the front one is.
   */
  opening: Point[];
  /**
   * The body's openings below the grooves' floor: what stands between them in `opening` are the walls the lid passes over.
   * With click bumps, as far down as the bump at the slide-in end reaches, so it also keeps off a wall a little lower than
   * the lid's cut; `stopRooms` the same for the bumps of its stops, which click at such a wall too (Discussion #3000).
   */
  rooms: Point[][];
  stopRooms: Point[][];
  /** How thick the thinnest of the three walls with grooves is, and how deep the grooves go into them from their inner faces. */
  wall: number;
  depth: number;
  /**
   * The lid's top: the rim, or with a frame (`frame`, how far below the rim it sits) that much lower. The lid's underside,
   * flat under its plate and tongues alike, its thickness lower; and the grooves' floor, the gap lower still: the top of
   * the wall it slides in through where it is cut down, or with a frame the floor of the slot through that wall.
   */
  lidTop: number;
  frame: number;
  underside: number;
  floor: number;
};

/** The least and largest x and y of the outlines: [left, front, right, back]. */
function boundsOf(polygons: readonly (readonly Point[])[]): [number, number, number, number] {
  const points = polygons.flat();
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** Whether the segments from `a` to `b` and from `c` to `d` cross (touching counts). */
function segmentsCross(a: Point, b: Point, c: Point, d: Point) {
  if (Math.max(a[0], b[0]) < Math.min(c[0], d[0]) || Math.max(c[0], d[0]) < Math.min(a[0], b[0])
    || Math.max(a[1], b[1]) < Math.min(c[1], d[1]) || Math.max(c[1], d[1]) < Math.min(a[1], b[1])) return false;
  const side = (p: Point, q: Point, r: Point) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0;
}

/**
 * The thinnest wall between a convex opening (`hull`) and the outline behind the opening's front (`front`, its least y):
 * the least distance from the hull to the outline's edges there, so that neither the wall in front of the opening nor
 * the outline before it counts. 0 where the hull does not lie within the outline: a corner of it outside, an edge of the
 * outline through it (an L-shaped box, two boxes side by side).
 */
export function slideWall(outline: readonly (readonly Point[])[], hull: readonly Point[], front: number) {
  if (hull.some((point) => !insideOutline(outline, point))) return 0;
  let least = Infinity;
  for (const polygon of outline) {
    polygon.forEach((start, index) => {
      const end = polygon[(index + 1) % polygon.length];
      if (start[1] < front && end[1] < front) return;
      // The part of the edge behind the front.
      const behind = (from: Point, to: Point): Point => (from[1] >= front ? from : [from[0] + ((front - from[1]) / (to[1] - from[1])) * (to[0] - from[0]), front]);
      const a = behind(start, end);
      const b = behind(end, start);
      if (hull.some((point, corner) => segmentsCross(a, b, point, hull[(corner + 1) % hull.length]))) least = 0;
      least = Math.min(least, nearestOnOutline([hull], a).distance, nearestOnOutline([hull], b).distance, ...hull.map((point) => nearestOnOutline([[a, b]], point).distance));
    });
  }
  return Number.isFinite(least) ? least : 0;
}

/**
 * The plate of a slide-in lid seen from above, before the gap (Discussion #2757): the opening's convex hull (`hull`),
 * squared up to the box where the opening does not fill it. A box filled solid with shaped pockets has only the pockets
 * open at the rim, and their hull follows them, slanted or cut off at a corner, where the lid should be a plain one. So the
 * plate is the rectangle round the hull, kept as far from the outline's left, right and back as the nearest of those
 * three walls is thick: the outline's own convex hull moved in by that much cuts the rectangle's corners, so a box with
 * rounded corners keeps them. The front is not cut, as the lid's end runs on through that wall to its outside; nor any
 * other edge facing straight to the front. The hull is taken instead where the square plate is no more than
 * SLIDE_SQUARE_SHARE larger: a hollowed box's opening already is its plate, and so is a round pot's.
 */
export function slidePlate(hull: readonly Point[], outline: readonly (readonly Point[])[]): Point[] {
  if (hull.length < 3 || !outline.some((polygon) => polygon.length >= 3)) return [...hull];
  const [left, front, right, back] = boundsOf([hull]);
  const [outLeft, , outRight, outBack] = boundsOf(outline);
  const wall = Math.min(left - outLeft, outRight - right, outBack - back);
  if (!(wall > 1e-6)) return [...hull];
  let plate: Point[] = [[left, front], [right, front], [right, back], [left, back]];
  const around = convexHull(outline.flat());
  around.forEach((start, index) => {
    if (plate.length < 3) return;
    const end = around[(index + 1) % around.length];
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    if (length < 1e-9) return;
    // The hull runs anticlockwise, so the inside lies to the left of each edge.
    const inward: Point = [-(end[1] - start[1]) / length, (end[0] - start[0]) / length];
    if (inward[1] > 1 - 1e-6) return;
    const reach = (point: Point) => (point[0] - start[0]) * inward[0] + (point[1] - start[1]) * inward[1] - wall;
    const kept: Point[] = [];
    plate.forEach((point, corner) => {
      const next = plate[(corner + 1) % plate.length];
      const [here, there] = [reach(point), reach(next)];
      if (here >= 0) kept.push(point);
      if ((here >= 0) !== (there >= 0)) {
        const share = here / (here - there);
        kept.push([point[0] + share * (next[0] - point[0]), point[1] + share * (next[1] - point[1])]);
      }
    });
    plate = kept;
  });
  if (plate.length < 3) return [...hull];
  const squared = convexHull([...plate, ...hull]);
  if (signedArea(squared) <= Math.abs(signedArea(hull as [number, number][])) * (1 + SLIDE_SQUARE_SHARE)) return [...hull];
  // `around` is the outline's convex hull, which bridges over concave recesses in the walls: keep `hull` where the
  // squared plate would cut closer to the real outline (or step outside it) than `hull` and `wall`.
  if (slideWall(outline, squared, front) < Math.min(wall, slideWall(outline, hull, front)) - 1e-3) return [...hull];
  return squared;
}

/** A compartment of a box seen from above: its outline, a point well inside it, and how wide and deep it is through that point. */
export type LidRoom = { points: Point[]; centre: Point; width: number; depth: number };

/** Where the line through `at` along x (or along y, `upright`) lies inside `polygon`: the stretch round `at`, else the longest. */
function chordThrough(polygon: readonly Point[], at: Point, upright: boolean): [number, number] | null {
  const [along, across] = upright ? [1, 0] : [0, 1];
  const level = at[across];
  const cuts: number[] = [];
  polygon.forEach((start, index) => {
    const end = polygon[(index + 1) % polygon.length];
    if ((start[across] > level) === (end[across] > level)) return;
    cuts.push(start[along] + ((level - start[across]) / (end[across] - start[across])) * (end[along] - start[along]));
  });
  cuts.sort((a, b) => a - b);
  let best: [number, number] | null = null;
  for (let index = 0; index + 1 < cuts.length; index += 2) {
    const stretch: [number, number] = [cuts[index], cuts[index + 1]];
    if (stretch[0] <= at[along] && at[along] <= stretch[1]) return stretch;
    if (!best || stretch[1] - stretch[0] > best[1] - best[0]) best = stretch;
  }
  return best;
}

/**
 * The compartments of a box from its opening seen from above (the opening's polygons as `lidForSolid` cuts them, y to
 * the back): every outline that is no hole in another, slivers left out. In the order they are numbered and labelled:
 * rows from the back to the front, each row from the left to the right; two compartments are in one row when their
 * middles lie closer front to back than half the shallowest compartment is deep. A box without dividers has one.
 */
export function lidRooms(polygons: readonly (readonly Point[])[]): LidRoom[] {
  const rooms: LidRoom[] = [];
  for (const polygon of polygons) {
    const area = signedArea(polygon as [number, number][]);
    if (area < MIN_LID_ROOM_AREA) continue;
    let cx = 0;
    let cy = 0;
    polygon.forEach((start, index) => {
      const end = polygon[(index + 1) % polygon.length];
      const cross = start[0] * end[1] - end[0] * start[1];
      cx += (start[0] + end[0]) * cross;
      cy += (start[1] + end[1]) * cross;
    });
    let centre: Point = [cx / (6 * area), cy / (6 * area)];
    // An L or a wedge may have its middle outside or near an edge: the middle of the stretch through it, both ways.
    const across = chordThrough(polygon, centre, false);
    if (!across) continue;
    centre = [(across[0] + across[1]) / 2, centre[1]];
    const upright = chordThrough(polygon, centre, true);
    if (!upright) continue;
    centre = [centre[0], (upright[0] + upright[1]) / 2];
    const wide = chordThrough(polygon, centre, false) ?? across;
    rooms.push({ points: polygon.map(([x, y]): Point => [x, y]), centre, width: wide[1] - wide[0], depth: upright[1] - upright[0] });
  }
  if (!rooms.length) return rooms;
  const same = Math.min(...rooms.map((room) => room.depth)) / 2;
  const fromBack = [...rooms].sort((a, b) => b.centre[1] - a.centre[1]);
  const rows: LidRoom[][] = [];
  for (const room of fromBack) {
    const row = rows[rows.length - 1];
    if (row && row[0].centre[1] - room.centre[1] < same) row.push(room);
    else rows.push([room]);
  }
  return rows.flatMap((row) => row.sort((a, b) => a.centre[0] - b.centre[0]));
}

/**
 * How far a box stands turned on the plate about the up axis, in degrees from -45 to 45 (Discussion #1443): the turn of
 * the smallest rectangle round its opening seen from above, which lies along a box's straight walls, rounded corners or
 * not. A slide-in lid is worked out with the box turned back square by it, so a box set down at an angle takes one as a
 * square one does, and its walls facing most nearly the front, back, right and left are the sides to slide in through.
 * 0 for a box standing square, and for an opening of fewer than three corners.
 */
export function slideBoxTurn(opening: readonly (readonly Point[])[]) {
  const points = opening.flat();
  if (points.length < 3) return 0;
  const hull = convexHull(points);
  let best = { area: Infinity, angle: 0 };
  hull.forEach((start, index) => {
    const end = hull[(index + 1) % hull.length];
    if (Math.hypot(end[0] - start[0], end[1] - start[1]) < 1e-9) return;
    const angle = Math.atan2(end[1] - start[1], end[0] - start[0]);
    const along = hull.map(([x, y]) => x * Math.cos(angle) + y * Math.sin(angle));
    const across = hull.map(([x, y]) => -x * Math.sin(angle) + y * Math.cos(angle));
    const area = (Math.max(...along) - Math.min(...along)) * (Math.max(...across) - Math.min(...across));
    if (area < best.area - 1e-9) best = { area, angle };
  });
  // A box's walls are a quarter turn apart: the turn to the nearest of them, either way.
  const quarter = ((((best.angle * 180) / Math.PI) % 90) + 90) % 90;
  const turn = quarter > 45 ? quarter - 90 : quarter;
  return Math.abs(turn) < 1e-6 ? 0 : turn;
}

/** `polygons` turned `degrees` anticlockwise about the origin by any angle, where `turnedPolygons` takes quarter turns exactly. */
function turnedByAngle(polygons: readonly (readonly Point[])[], degrees: number): Point[][] {
  const cos = Math.cos((degrees * Math.PI) / 180);
  const sin = Math.sin((degrees * Math.PI) / 180);
  return polygons.map((polygon) => polygon.map(([x, y]): Point => [x * cos - y * sin, x * sin + y * cos]));
}

/**
 * A slide-in lid for a box (Discussion #1443), like a wooden pencil box's, worked out with the wall it slides in through
 * at the front (the least y; `sliceAt` gives the body turned so). The lid is a plate in the opening, its top flush with
 * the rim, the gap from the walls; along its sides and back its lower part reaches on into the walls as a tongue, which
 * runs in a groove there. Seen across a wall, the groove has a level floor the gap under the lid's underside, a short
 * upright end, and a top that slopes up at 45 degrees towards the opening, so the body prints upright without support;
 * the tongue is the same, the gap smaller all round: its underside level with the plate's, an upright tip SLIDE_EDGE
 * tall, and its top sloping up at 45 degrees to the plate's edge, so the lid prints turned over on its top. Above the
 * groove the wall keeps SLIDE_LIP at its inner face. The front wall is cut down to the grooves' floor where the lid passes
 * (`slideSolids`), and the lid's end fills that cut.
 * With a frame (`slideFrame`), all of that sits so much lower: the lid's top is that far below the rim, and the walls
 * stand their full height above the grooves, a frame round the lid. The front wall then keeps its full height too, but
 * for a slot the lid passes through, from the grooves' floor up to the gap above the lid's top (with click bumps, their
 * height more, `slideSlotRoom`); at least SLIDE_FRAME_KEEP of the wall must stay above that, or the frame is refused as
 * too low, with the frame it needs (`slideFrameNeeded`).
 * The body must be a box. Its opening is taken as its convex hull, so walls inside it are cut down under the lid too,
 * squared up to the box where only shaped pockets are open at the rim (`slidePlate`, Discussion #2757);
 * that must be as wide as it gets from at most a quarter of its length behind its front on to its back, so the walls the
 * lid slides along run straight (rounded corners at the front are filled by the lid's end, and round ones at the back
 * take the grooves round them; a round pot is refused), and lie within the outline. Outline and opening stand upright
 * from the rim down to below the grooves' floor, which the opening must reach. A groove goes SLIDE_MAX_GROOVE into the
 * thinnest of the three walls at most, leaving SLIDE_WALL_KEEP of it, and only as deep as the plate allows with the
 * tongue's tip and the lip above it; a tongue that would reach less than SLIDE_MIN_HOLD past the gap into the wall refuses
 * the body for its walls, or if they are thick enough, for the plate.
 */
export function slidePlan(sliceAt: LidSlicer, options: LidOptions, top: number, rim: number): SlidePlan | { error: LidError } {
  const atRim = sliceAt(rim);
  const points = atRim.opening.flat();
  if (points.length < 3) return { error: { code: "notOpen" } };
  const hull = convexHull(points);
  const gap = options.gap;
  const frame = options.slideFrame;
  const tenthUp = (value: number) => Math.ceil(value * 10 - 1e-6) / 10;
  if (frame > 0 && frame < slideFrameNeeded(options) - 1e-9) return { error: { code: "slideThinFrame", frame: slideFrameNeeded(options) } };
  const lidTop = top - frame;
  const underside = lidTop - options.thickness;
  const floor = underside - gap;
  const low = sliceAt(floor - SLIDE_BELOW);
  const lowPoints = low.opening.flat();
  if (lowPoints.length < 3) return { error: { code: frame > 0 ? "slideFrameShallow" : "slideShallow", depth: tenthUp(top - floor + SLIDE_BELOW) } };
  const near = (a: readonly number[], b: readonly number[]) => a.every((value, index) => Math.abs(value - b[index]) <= SLIDE_UPRIGHT);
  if (!near(boundsOf([hull]), boundsOf([convexHull(lowPoints)])) || !near(boundsOf(atRim.outline), boundsOf(low.outline))) return { error: { code: "slideNotBox" } };
  // A box filled solid round shaped pockets gets a plain plate over them, not one that follows them (Discussion #2757).
  const opening = slidePlate(hull, atRim.outline);
  const [left, front, right, back] = boundsOf([opening]);
  // How far behind the front the opening first reaches as wide as it gets, on the left and on the right.
  const wideFrom = (x: number) => Math.min(...opening.filter(([px]) => Math.abs(px - x) <= 0.05).map(([, y]) => y));
  if (Math.max(wideFrom(left), wideFrom(right)) - front > (back - front) / 4 + 1e-9) return { error: { code: "slideNotBox" } };
  const wall = slideWall(atRim.outline, opening, front);
  if (wall < 1e-6) return { error: { code: "slideNotBox" } };
  // At the wall's inner face, from the lid's underside up: the tongue's tip, its slope the depth less the gap, and the gap
  // above it upright on the 45 degree slope (the square root of 2 times it) to the groove's top; then the lip.
  const onSlope = gap * (Math.SQRT2 - 1);
  const fromWall = wall - SLIDE_WALL_KEEP;
  const fromPlate = options.thickness - SLIDE_EDGE - onSlope - SLIDE_LIP;
  // The walls first: a thicker plate does not help them.
  if (fromWall - gap < SLIDE_MIN_HOLD - SLIDE_MESH_SLACK) return { error: { code: "slideThinWall", wall: tenthUp(gap + SLIDE_MIN_HOLD + SLIDE_WALL_KEEP) } };
  if (fromPlate - gap < SLIDE_MIN_HOLD - SLIDE_MESH_SLACK) return { error: { code: "slideThinLid", thickness: tenthUp(gap + SLIDE_MIN_HOLD + SLIDE_EDGE + onSlope + SLIDE_LIP) } };
  const depth = Math.min(SLIDE_MAX_GROOVE, fromWall, fromPlate);
  // As deep as the bumps reach; where the box is no longer open there, just below the floor as without them.
  const roomsBelow = (reach: number) => {
    const deeper = reach > SLIDE_BELOW ? sliceAt(floor - reach).opening : [];
    return (deeper.flat().length < 3 ? low.opening : deeper).map((polygon) => [...polygon]);
  };
  const rooms = roomsBelow(options.clickBumps ? options.clickBumpHeight : 0);
  const stopRooms = options.clickBumps && options.slideStops ? roomsBelow(lidSlideStopHeight(options) - SLIDE_STOP_CATCH) : rooms;
  return { outline: atRim.outline.map((polygon) => [...polygon]), opening, rooms, stopRooms, wall, depth, lidTop, frame, underside, floor };
}

/**
 * A closed mesh round the up axis through `centre`, `sides` points round, as a Manifold: an outer face through the
 * heights `outer.rows` at `outer.radius(angle, z)` from the axis, and an inner one through `inner.rows`, joined to it by
 * a ring at the bottom (both start at the same height). At the top a ring as well where both end at the same height (a
 * tube), or else a disc closing each: a cup upside down, as a screw lid's cap is, its plate on top. Without an inner
 * face, a disc closes each end of the outer one: a round post, as a screw-in lid's plug too narrow for a hole is. The
 * angle runs anticlockwise seen from above from the x axis; every radius must keep the inner face inside the outer.
 */
function roundMesh(runtime: ManifoldToplevel, centre: Point, sides: number, outer: { rows: readonly number[]; radius: (angle: number, z: number) => number }, inner: { rows: readonly number[]; radius: (angle: number, z: number) => number } | null, created: { delete?: () => void }[]) {
  const positions: number[] = [];
  const triangles: number[] = [];
  const ring = (z: number, radius: (angle: number, z: number) => number) => {
    const start = positions.length / 3;
    for (let side = 0; side < sides; side += 1) {
      const angle = (2 * Math.PI * side) / sides;
      const distance = radius(angle, z);
      positions.push(centre[0] + distance * Math.cos(angle), centre[1] + distance * Math.sin(angle), z);
    }
    return start;
  };
  const point = (z: number) => {
    positions.push(centre[0], centre[1], z);
    return positions.length / 3 - 1;
  };
  const next = (side: number) => (side + 1) % sides;
  // Four corners in order round the outside of the solid, as two triangles.
  const quad = (a: number, b: number, c: number, d: number) => triangles.push(a, b, c, a, c, d);
  const outerRings = outer.rows.map((z) => ring(z, outer.radius));
  const innerRings = inner ? inner.rows.map((z) => ring(z, inner.radius)) : [];
  for (let row = 0; row + 1 < outerRings.length; row += 1) {
    for (let side = 0; side < sides; side += 1) quad(outerRings[row] + side, outerRings[row] + next(side), outerRings[row + 1] + next(side), outerRings[row + 1] + side);
  }
  for (let row = 0; row + 1 < innerRings.length; row += 1) {
    for (let side = 0; side < sides; side += 1) quad(innerRings[row] + side, innerRings[row + 1] + side, innerRings[row + 1] + next(side), innerRings[row] + next(side));
  }
  const [outerLow, innerLow] = [outerRings[0], innerRings[0]];
  const [outerHigh, innerHigh] = [outerRings[outerRings.length - 1], innerRings[innerRings.length - 1]];
  if (!inner) {
    const floor = point(outer.rows[0]);
    const plate = point(outer.rows[outer.rows.length - 1]);
    for (let side = 0; side < sides; side += 1) {
      triangles.push(floor, outerLow + next(side), outerLow + side);
      triangles.push(plate, outerHigh + side, outerHigh + next(side));
    }
  } else {
    for (let side = 0; side < sides; side += 1) quad(outerLow + side, innerLow + side, innerLow + next(side), outerLow + next(side));
    if (outer.rows[outer.rows.length - 1] === inner.rows[inner.rows.length - 1]) {
      for (let side = 0; side < sides; side += 1) quad(outerHigh + side, outerHigh + next(side), innerHigh + next(side), innerHigh + side);
    } else {
      const plate = point(outer.rows[outer.rows.length - 1]);
      const ceiling = point(inner.rows[inner.rows.length - 1]);
      for (let side = 0; side < sides; side += 1) {
        triangles.push(plate, outerHigh + side, outerHigh + next(side));
        triangles.push(ceiling, innerHigh + next(side), innerHigh + side);
      }
    }
  }
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(positions), triVerts: new Uint32Array(triangles) });
  return keep(created, runtime.Manifold.ofMesh(mesh));
}

/**
 * Heights from `low` to `high`, both included, and between them every `step` from `low` on. The thread on the body and
 * the cap take theirs from the same `low`, so where both are drawn their points lie at the same heights and angles and
 * the cap's are the gap further out than the body's, between them too.
 */
function rowsFrom(low: number, high: number, step: number) {
  const rows = [low];
  for (let index = 1; low + index * step < high - step * 1e-3; index += 1) rows.push(low + index * step);
  rows.push(high);
  return rows;
}

/**
 * The two parts of a screw lid, in the frame where z is up, as they sit screwed together: the thread on the body and the
 * cap. Each is drawn as the vase's screw lid is, by its distance from the axis at every angle and height. A right-hand
 * thread: the cap goes down as it is turned clockwise seen from above, its crest a pitch higher each turn anticlockwise.
 * - The thread on the body is a ring reaching `reach` into the wall, to be grouped with it. Its crest stands the depth
 *   out from the body's outer face; its flanks run at 45 degrees on down to its root, a hair inside that face, so no face
 *   of it lies on the body's. At both ends it is cut back at 45 degrees from the root, so it begins and ends gently and
 *   prints upright without support; at the top it stays SCREW_TOP_INSET below the rim, inside the wall (`threadOffset`
 *   further down, the wall plain above it, and the cap's rim as much longer): below where a
 *   rounded rim's rounding begins (`wallTop`), so it stands on the straight wall.
 * - The cap is the plate on the rim and a rim reaching down to where the thread starts, its inside the body's thread
 *   moved the gap further out all round, so the two never meet, its outside the wall further out. Its mouth widens at 45
 *   degrees to clear the thread's crest, so it finds the thread; turned over, it prints on its plate without support.
 * A standard's thread and cap are drawn otherwise (`standardScrewSolids`).
 *   Over a rounded rim its thread goes on up to the plate, the rounding inside it nearer the axis than the wall.
 */
function screwSolids(runtime: ManifoldToplevel, plan: ScrewPlan, options: LidOptions, top: number, created: { delete?: () => void }[]) {
  if (plan.standard !== "own") return standardScrewSolids(runtime, plan, options, top, created);
  const sides = Math.min(512, Math.max(96, 4 * Math.ceil((2 * Math.PI * plan.capRadius) / SCREW_STEP / 4)));
  const step = plan.pitch / SCREW_ROWS_PER_PITCH;
  // How far the crest stands out at this angle and height: the depth on the crest, less along the flanks; below 0 in
  // the root.
  const crestHeight = (angle: number, z: number) => {
    const turns = (z - top) / plan.pitch - angle / (2 * Math.PI);
    const along = Math.abs(turns - Math.round(turns)) * plan.pitch;
    return plan.depth - Math.max(0, along - plan.crest / 2);
  };
  const root = plan.inner - SCREW_ROOT_INSET;
  const to = plan.to;
  const thread = roundMesh(runtime, plan.centre, sides, {
    rows: rowsFrom(plan.from, to, step),
    radius: (angle, z) => Math.max(root, Math.min(plan.radius + crestHeight(angle, z), root + (z - plan.from), root + (to - z))),
  }, { rows: [plan.from, to], radius: () => plan.inner - plan.reach }, created);
  const gap = options.gap;
  const cap = roundMesh(runtime, plan.centre, sides, { rows: [plan.from, top + options.thickness], radius: () => plan.capRadius }, {
    rows: rowsFrom(plan.from, top, step),
    radius: (angle, z) => plan.radius + gap + Math.max(0, crestHeight(angle, z), plan.depth - (z - plan.from)),
  }, created);
  return { thread, cap };
}

/**
 * A flush base for a screw lid's body (Discussion #2148): the ring that widens the body below the cap to the cap's
 * width, in the frame where z is up, to be grouped with the body as the thread is. `body` is the body there. The ring
 * reaches from the body's foot at `bottom` up to the gap below the cap's mouth, so the screwed-on cap's rim comes down to
 * the gap above its shoulder while its plate lies on the body's rim, and out to the cap's rim (`capRadius`).
 * Inside, it follows the body: what the body's hull below the shoulder takes up is left out of it, drawn in towards the
 * axis by as much as the thread reaches into the wall, so the ring and the wall share that much and become one. A foot
 * rounded or chamfered, or a body that narrows towards its foot, is filled up to the ring's own straight face; where the
 * body is as wide as the cap or wider, nothing is added. Null when there is nothing to add at all.
 */
function flushBaseSolid(runtime: ManifoldToplevel, body: ManifoldSolid, plan: ScrewPlan, options: LidOptions, bottom: number, created: { delete?: () => void }[]): ManifoldSolid | null {
  const shoulder = plan.mouth - options.gap;
  if (shoulder - bottom < FLUSH_BASE_MIN_HEIGHT) return null;
  const sides = Math.min(512, Math.max(96, 4 * Math.ceil((2 * Math.PI * plan.capRadius) / SCREW_STEP / 4)));
  const [x, y] = plan.centre;
  const ring = keep(created, keep(created, runtime.Manifold.cylinder(shoulder - bottom, plan.capRadius, plan.capRadius, sides)).translate([x, y, bottom]));
  // The body up to a little above the shoulder, where it is the round wall the thread stands on, so that what is left
  // out of the ring passes through the ring's top; it is moved down as well, to pass through its underside.
  const lower = keep(created, body.trimByPlane([0, 0, -1], -(shoulder + FLUSH_BASE_OVERCUT)));
  const draw = (plan.inner - plan.reach) / plan.inner;
  const drawn = keep(created, keep(created, keep(created, keep(created, lower.hull()).translate([-x, -y, 0])).scale([draw, draw, 1])).translate([x, y, 0]));
  const core = keep(created, runtime.Manifold.hull([drawn, keep(created, drawn.translate([0, 0, -FLUSH_BASE_OVERCUT]))]));
  let base = keep(created, ring.subtract(core));
  if (base.volume() <= FLUSH_BASE_MIN_VOLUME) return null;
  // A bead or waist below the shoulder lets `lower.hull()` bridge the recess and trap a hollow cavity inside the base:
  // when `lower + base` contains an internal void (negative-volume shell), subtract actual body slices instead.
  const joined = keep(created, lower.add(base)).decompose().map((piece) => keep(created, piece));
  if (joined.some((piece) => piece.volume() < -1e-3)) {
    const height = shoulder + FLUSH_BASE_OVERCUT - bottom;
    const steps = Math.max(8, Math.ceil(height / 1));
    const slices = Array.from({ length: steps + 1 }, (_, index) => {
      const z = bottom + (height * index) / steps;
      const s = keep(created, lower.slice(Math.min(shoulder + FLUSH_BASE_OVERCUT - 0.02, Math.max(bottom + 0.02, z))));
      return s.area() > 0 ? filled(runtime, s, created) : null;
    });
    const slabs: ManifoldSolid[] = [];
    for (let index = 0; index < steps; index += 1) {
      const a = slices[index];
      const b = slices[index + 1];
      if (!a || !b) continue;
      const shrunk = keep(created, keep(created, a.intersect(b)).offset(-plan.reach, "Round", 2, 48));
      const z0 = bottom + (height * index) / steps;
      const z1 = bottom + (height * (index + 1)) / steps;
      if (shrunk.area() > 0) slabs.push(keep(created, keep(created, shrunk.extrude(z1 - z0 + 0.02)).translate([0, 0, z0 - 0.01])));
    }
    if (slabs.length) {
      const actualCore = slabs.length === 1 ? slabs[0] : keep(created, runtime.Manifold.union(slabs));
      base = keep(created, ring.subtract(actualCore));
    }
  }
  return base.volume() > FLUSH_BASE_MIN_VOLUME ? base : null;
}

/**
 * A solid that winds round the up axis through `centre` as a thread does, rising `pitch` a turn anticlockwise seen from
 * above, a crest's middle at `top` on the x axis: between `inner` from the axis and `outer(s)`, where s is how far along
 * the axis a point lies from the middle of the nearest crest, -pitch/2 to pitch/2. Its rows of points wind with it, one
 * at each of `corners` (values of s where the profile bends) in every pitch, so the profile is drawn exactly at every
 * angle; rows at fixed heights, as `roundMesh` draws, would cut its corners as they wind past them, by as much as a
 * steep flank falls between two rows. It reaches from below `low` to above `high` by more than a pitch, its two ends
 * winding as well, and is cut to length by the caller. Each sheet's points lie at the same angles, `sides` round.
 */
function windingMesh(runtime: ManifoldToplevel, centre: Point, sides: number, pitch: number, top: number, corners: readonly number[], outer: (s: number) => number, inner: number, low: number, high: number, created: { delete?: () => void }[]) {
  const offsets = Array.from(new Set([-pitch / 2, ...corners.filter((s) => s > -pitch / 2 + 1e-6 && s < pitch / 2 - 1e-6)])).sort((a, b) => a - b);
  const perPitch = offsets.length;
  // The rows, from more than two pitches below `low` to more than one above `high`: where each starts on the x axis and
  // where in the profile it lies.
  const rows: { start: number; s: number }[] = [];
  for (let turn = Math.floor((low - top) / pitch) - 2; turn <= Math.ceil((high - top) / pitch) + 2; turn += 1) {
    for (const s of offsets) rows.push({ start: top + turn * pitch + s, s });
  }
  const count = rows.length;
  const positions: number[] = [];
  for (const radius of [(s: number) => outer(s), () => inner]) {
    for (const row of rows) {
      for (let side = 0; side < sides; side += 1) {
        const angle = (2 * Math.PI * side) / sides;
        const distance = radius(row.s);
        positions.push(centre[0] + distance * Math.cos(angle), centre[1] + distance * Math.sin(angle), row.start + (pitch * side) / sides);
      }
    }
  }
  const at = (sheet: 0 | 1, side: number, row: number) => (sheet * count + row) * sides + side;
  const triangles: number[] = [];
  // An edge is the number from * corners + to, in the order the edges come (Antigravity, 04.12.2026: a fine thread
  // made some 740,000 texts here, each split again).
  const cornerCount = 2 * count * sides;
  const outerEdges = new Set<number>();
  const quad = (a: number, b: number, c: number, d: number) => triangles.push(a, b, c, a, c, d);
  for (let row = 0; row + 1 < count; row += 1) {
    for (let side = 0; side < sides; side += 1) {
      // Past the last side the row goes on as the row a pitch higher, at the first side again.
      const last = side === sides - 1;
      if (last && row + 1 + perPitch >= count) continue;
      const corners4 = [[side, row], last ? [0, row + perPitch] : [side + 1, row], last ? [0, row + 1 + perPitch] : [side + 1, row + 1], [side, row + 1]];
      const [a, b, c, d] = corners4.map(([s, r]) => at(0, s, r));
      quad(a, b, c, d);
      [[a, b], [b, c], [c, a], [a, c], [c, d], [d, a]].forEach(([from, to]) => outerEdges.add(from * cornerCount + to));
      const [ia, ib, ic, id] = corners4.map(([s, r]) => at(1, s, r));
      quad(ia, id, ic, ib);
    }
  }
  // The edges of the outer sheet that no other triangle of it shares are its two winding ends: a wall joins each to the
  // inner sheet's.
  for (const edge of outerEdges) {
    const from = Math.floor(edge / cornerCount), to = edge - from * cornerCount;
    if (outerEdges.has(to * cornerCount + from)) continue;
    quad(from, from + count * sides, to + count * sides, to);
  }
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(positions), triVerts: new Uint32Array(triangles) });
  return keep(created, runtime.Manifold.ofMesh(mesh));
}

/**
 * A screw lid's thread and cap with a standard's thread (`standardScrewPlan`), in the frame where z is up, as they sit
 * screwed together. Its flanks are steeper than 45 degrees, so both are drawn as `windingMesh`es, whose rows of points
 * follow the thread round, and cut to shape with the kernel; that keeps the gap square to the flanks to a few thousandths.
 * - The thread on the body (none when the cap is made alone) stands on the standard's neck under it (`base`), the
 *   standard's profile out to its outside, and reaches `reach` into the wall from the body's face; a body a little
 *   thinner than the neck has it filled up to the neck. From `from` to `to` it is cut back at 45 degrees from a hair
 *   inside the body's face at both ends, as the own thread is, so it begins and ends gently.
 * - The cap is the plate on the rim and a rim reaching down to `mouth`, `wall` thick outside the standard's outside and
 *   the gap. Inside, the standard's thread moved the gap away all round, square to the flanks too (`widen`), its ridges
 *   no nearer the axis than `clear`; its mouth widens at 45 degrees to clear the thread's crest, as the own cap's does.
 * Both overhang more than the own thread as they print: the thread's underside on the body, upright, and the ridges'
 * undersides in the cap, turned over, lie at the standard's flank angle.
 */
function standardScrewSolids(runtime: ManifoldToplevel, plan: ScrewPlan, options: LidOptions, top: number, created: { delete?: () => void }[]) {
  const sides = Math.min(512, Math.max(96, 4 * Math.ceil((2 * Math.PI * plan.capRadius) / SCREW_STEP / 4)));
  const gap = options.gap;
  const { pitch, depth, crest, slope, base, widen } = plan;
  // A revolved profile of (distance from the axis, height) points, `sides` round as the winding solids.
  const revolved = (points: [number, number][]) => {
    const profile = keep(created, new runtime.CrossSection([points], "NonZero"));
    return keep(created, keep(created, profile.revolve(sides)).translate([plan.centre[0], plan.centre[1], 0]));
  };
  let thread: ManifoldSolid | null = null;
  if (!plan.neck) {
    const foot = crest / 2 + depth / slope;
    const tooth = (s: number) => base + Math.max(0, depth - Math.max(0, Math.abs(s) - crest / 2) * slope);
    const inner = plan.inner - plan.reach;
    const winding = windingMesh(runtime, plan.centre, sides, pitch, top, [-foot, -crest / 2, crest / 2, foot], tooth, inner, plan.from, plan.to, created);
    // Cut to length, its ends cut back at 45 degrees from a hair inside the body's face, reaching up to a peak halfway.
    const root = plan.inner - SCREW_ROOT_INSET;
    const half = (plan.to - plan.from) / 2;
    const length = revolved([[inner - 1, plan.from], [root, plan.from], [root + half, plan.from + half], [root, plan.to], [inner - 1, plan.to]]);
    thread = keep(created, winding.intersect(length));
  }
  // The cap's inside: the thread's grooves, `widen` wider each side, and its ridges' tips at `clear`.
  const groove = crest / 2 + widen;
  const tip = groove + (base + gap + depth - plan.clear) / slope;
  const inside = (s: number) => Math.max(plan.clear, base + gap + depth - Math.max(0, Math.abs(s) - groove) * slope);
  const core = plan.clear - 0.5;
  const winding = windingMesh(runtime, plan.centre, sides, pitch, top, [-tip, -groove, groove, tip], inside, core, plan.mouth, top, created);
  const outside = base + gap + depth;
  const below = plan.mouth - 1;
  const lip = outside - core;
  const hollow = keep(created, runtime.Manifold.union([
    keep(created, winding.intersect(revolved([[0, below], [plan.capRadius + 1, below], [plan.capRadius + 1, top], [0, top]]))),
    revolved([[0, below], [core + 0.25, below], [core + 0.25, top], [0, top]]),
    // The mouth, widening at 45 degrees from inside the ridges out to clear the crest.
    revolved([[0, below], [outside + 1, below], [core, plan.mouth + lip], [0, plan.mouth + lip]]),
  ]));
  const cap = keep(created, revolved([[0, plan.mouth], [plan.capRadius, plan.mouth], [plan.capRadius, top + options.thickness], [0, top + options.thickness]]).subtract(hollow));
  return { thread, cap };
}

/**
 * The two parts of a screw-in lid, in the frame where z is up, as they sit screwed together: the thread in the body and
 * the lid. Drawn as `screwSolids` draws a screw lid's, on the same points, the same right-hand thread turned inside out:
 * the lid goes down as it is turned clockwise seen from above.
 * - The thread in the body is a ring reaching `reach` into the wall beyond the opening's face, to be grouped with the
 *   body. Its crest stands the depth in from the opening's face; its flanks run at 45 degrees on out to its root, a hair
 *   inside the wall, so no face of it lies on the opening's. At both ends it is cut back at 45 degrees towards the root,
 *   so it begins and ends gently and the body prints upright without support, the thread's undersides sloping at 45
 *   degrees; at the top it stays SCREW_TOP_INSET below the rim, `threadOffset` further down if that is set.
 * - The lid is a plate as large as the body, lying on the rim, and a plug below it down to where the thread starts, its
 *   outside the body's thread moved the gap further in all round, so the two never meet: a nut's bolt. Its end narrows
 *   at 45 degrees to clear the thread's crest, so it finds the thread. It is a ring with a hole up to the plate, or
 *   solid where the hole would be too narrow. Turned over, the lid prints on its plate with the plug standing up,
 *   without support.
 */
function screwInSolids(runtime: ManifoldToplevel, plan: ScrewInPlan, options: LidOptions, top: number, created: { delete?: () => void }[]) {
  const sides = Math.min(512, Math.max(96, 4 * Math.ceil((2 * Math.PI * plan.radius) / SCREW_STEP / 4)));
  const step = plan.pitch / SCREW_ROWS_PER_PITCH;
  // How far the crest stands in at this angle and height, as on a screw lid's thread: the depth on the crest, less along
  // the flanks; below 0 in the root.
  const crestHeight = (angle: number, z: number) => {
    const turns = (z - top) / plan.pitch - angle / (2 * Math.PI);
    const along = Math.abs(turns - Math.round(turns)) * plan.pitch;
    return plan.depth - Math.max(0, along - plan.crest / 2);
  };
  const root = plan.openingFar + SCREW_ROOT_INSET;
  const to = plan.to;
  const thread = roundMesh(runtime, plan.centre, sides, { rows: [plan.from, to], radius: () => plan.openingFar + plan.reach }, {
    rows: rowsFrom(plan.from, to, step),
    radius: (angle, z) => Math.min(root, Math.max(plan.opening - crestHeight(angle, z), root - (z - plan.from), root - (to - z))),
  }, created);
  // The plug reaches up into the plate by half its thickness, so the two are one.
  const into = top + options.thickness / 2;
  const plug = roundMesh(runtime, plan.centre, sides, {
    rows: rowsFrom(plan.from, into, step),
    radius: (angle, z) => plan.plugRadius - Math.max(0, crestHeight(angle, z), plan.depth - (z - plan.from)),
  }, plan.holeRadius > 0 ? { rows: [plan.from, into], radius: () => plan.holeRadius } : null, created);
  const plate = keep(created, keep(created, runtime.Manifold.cylinder(options.thickness, plan.radius, plan.radius, sides)).translate([plan.centre[0], plan.centre[1], top]));
  const lid = keep(created, plate.add(plug));
  if (!options.openThrough || plan.holeRadius <= 0) return { thread, lid };
  // Open through (Discussion #2519): the plug's hole goes on through the plate, so the lid is a threaded ring.
  const hole = keep(created, keep(created, runtime.Manifold.cylinder(options.thickness + 2, plan.holeRadius, plan.holeRadius, sides)).translate([plan.centre[0], plan.centre[1], top - 1]));
  return { thread, lid: keep(created, lid.subtract(hole)) };
}

/**
 * Draws parts turned about a body's axis at `centre`: a profile of (distance from the axis, height) points turned from
 * `start` degrees on by `degrees`, anticlockwise seen from above, with a point every SCREW_STEP or so round `radius`.
 */
function profilesTurned(runtime: ManifoldToplevel, centre: Point, radius: number, created: { delete?: () => void }[]) {
  const sides = Math.min(512, Math.max(96, 4 * Math.ceil((2 * Math.PI * radius) / SCREW_STEP / 4)));
  return (points: [number, number][], start: number, degrees: number) => {
    const profile = keep(created, new runtime.CrossSection([points], "NonZero"));
    const solid = keep(created, profile.revolve(Math.max(2, Math.ceil((sides * degrees) / 360)), degrees));
    return keep(created, keep(created, solid.rotate([0, 0, start])).translate([centre[0], centre[1], 0]));
  };
}

/** A bayonet's ribs as upright round bars behind each locked lug, from below the lid's mouth to above the rim: the caller keeps what lies in the channel. */
function bayonetRibs(runtime: ManifoldToplevel, plan: Pick<BayonetPlan, "angles" | "centre" | "from" | "half" | "rib">, top: number, created: { delete?: () => void }[]) {
  const { rib } = plan;
  if (!rib) return [];
  return plan.angles.map((angle) => {
    const at = ((angle - plan.half - rib.behind) * Math.PI) / 180;
    const disc = keep(created, keep(created, runtime.CrossSection.circle(DETENT_RADIUS, 48)).translate([plan.centre[0] + rib.middle * Math.cos(at), plan.centre[1] + rib.middle * Math.sin(at)]));
    return keep(created, keep(created, disc.extrude(top - plan.from + 2)).translate([0, 0, plan.from - 1]));
  });
}

/**
 * The two parts of a bayonet lid, in the frame where z is up, as they sit locked: the lugs for the body and the cap.
 * Each is a profile seen from the side (distance from the axis, height) turned about the axis, with a point every
 * SCREW_STEP or so round the cap, so the faces that come close keep their gap everywhere.
 * - Each lug stands from `reach` inside the wall out to `height` beyond it: a flat top, an outer face as tall as the lug
 *   stands out, and an underside at 45 degrees from that face's bottom back into the wall, so the body prints upright
 *   without support. All the lugs are one solid, to be grouped with the body.
 * - The cap is its plate on the rim and a rim reaching down to `from`, the gap outside the lugs, `wall` thick, with a
 *   ring inside it down to the cap's mouth that comes within the gap of the body's wall: there it is a collar that keeps
 *   the cap straight, its inner edge cut back at 45 degrees at the mouth. In the ring, for each lug, a slot from the mouth
 *   up to the plate, the entry play wider than the lug each side, and from it a channel the lug turns in, clockwise as
 *   the cap closes, ending the gap past the locked lug in the ring's full height: the stop. The channel's floor is the
 *   ledge, sloping at 45 degrees as the lug's underside does, the axial gap lower; turned over, the cap prints on its
 *   plate without support, the ledge an overhang of 45 degrees and every other face upright or level.
 * - With a detent, a round rib on the rim's inner face, standing upright from the ledge to the plate, just behind each
 *   locked lug, the gap behind it: it reaches the detent past the gap into the lug's way.
 */
function bayonetSolids(runtime: ManifoldToplevel, plan: BayonetPlan, options: LidOptions, top: number, created: { delete?: () => void }[]) {
  const turned = profilesTurned(runtime, plan.centre, plan.capRadius, created);
  const unionOf = (solids: ManifoldSolid[]) => (solids.length === 1 ? solids[0] : keep(created, runtime.Manifold.union(solids)));
  const gap = options.gap;
  const outer = plan.radius + plan.height;
  const inside = plan.radius + gap;
  const rimInside = outer + gap;
  const half = plan.half;
  const root = plan.inner - plan.reach;
  const lugs = unionOf(plan.angles.map((angle) => turned([[root, plan.lugTop], [root, plan.lugLow - (outer - root)], [outer, plan.lugLow], [outer, plan.lugTop]], angle - half, 2 * half)));
  // The ledge's slope at a distance from the axis: the lugs' underside, the axial gap lower.
  const ledge = (distance: number) => plan.lugLow - options.bayonetAxialGap + (distance - outer);
  const ring = turned([[inside, top], [inside, plan.from + BAYONET_MOUTH], [inside + BAYONET_MOUTH, plan.from], [plan.capRadius, plan.from], [plan.capRadius, top]], 0, 360);
  // The slot a lug goes down through, and the channel it turns in: from the slot's middle, inside the slot, to the stop
  // past the locked lug. The slot reaches a little further into the rim, so the two never share a face there.
  const cuts = plan.angles.flatMap((angle) => {
    const slot = angle - plan.turn;
    return [
      turned([[inside - 1, plan.from - 1], [rimInside + SLOT_EXTRA, plan.from - 1], [rimInside + SLOT_EXTRA, top + 1], [inside - 1, top + 1]], slot - plan.slotHalf, 2 * plan.slotHalf),
      turned([[inside - 1, ledge(inside - 1)], [rimInside, ledge(rimInside)], [rimInside, top + 1], [inside - 1, top + 1]], slot, plan.turn + half + plan.stop),
    ];
  });
  const plate = turned([[0, top], [plan.capRadius, top], [plan.capRadius, top + options.thickness], [0, top + options.thickness]], 0, 360);
  const parts = [keep(created, ring.subtract(unionOf(cuts))), plate];
  if (plan.rib) {
    // Upright, so it prints as it stands on the plate; kept to the channel, reaching DETENT_OVERLAP into the cap round it.
    const ribs = bayonetRibs(runtime, plan, top, created);
    const room = turned([[inside, ledge(inside) - DETENT_OVERLAP], [rimInside + DETENT_OVERLAP, ledge(rimInside + DETENT_OVERLAP) - DETENT_OVERLAP], [rimInside + DETENT_OVERLAP, top + DETENT_OVERLAP], [inside, top + DETENT_OVERLAP]], 0, 360);
    parts.push(keep(created, unionOf(ribs).intersect(room)));
  }
  return { lugs, cap: keep(created, runtime.Manifold.union(parts)) };
}

/**
 * The two parts of a bayonet lid inside the opening (Discussion #3267), in the frame where z is up, as they sit locked:
 * `bayonetSolids` turned inside out.
 * - Each lug stands from `reach` inside the wall in to `height` before the opening's face, with the same flat top, upright
 *   free face and underside at 45 degrees, to be grouped with the body.
 * - The lid is a plate as large as the body on its rim and a plug below it down to `from`, the gap from the opening's
 *   face, its end's edge cut back at 45 degrees. Round its outside it has, for each lug, a slot from its end up to the
 *   plate and from it the channel the lug turns in, with the ledge, the stop and the rib as in a cap. The plug is a ring
 *   with a hole up to the plate, or solid where the hole would be too narrow. Turned over, the lid prints on its plate.
 */
function bayonetInSolids(runtime: ManifoldToplevel, plan: BayonetInPlan, options: LidOptions, top: number, created: { delete?: () => void }[]) {
  const turned = profilesTurned(runtime, plan.centre, plan.radius, created);
  const unionOf = (solids: ManifoldSolid[]) => (solids.length === 1 ? solids[0] : keep(created, runtime.Manifold.union(solids)));
  const { half, plugRadius, coreRadius, holeRadius } = plan;
  const face = plan.opening - plan.height;
  const root = plan.openingFar + plan.reach;
  const lugs = unionOf(plan.angles.map((angle) => turned([[face, plan.lugTop], [face, plan.lugLow], [root, plan.lugLow - (root - face)], [root, plan.lugTop]], angle - half, 2 * half)));
  // The ledge's slope at a distance from the axis: the lugs' underside, the axial gap lower.
  const ledge = (distance: number) => plan.lugLow - options.bayonetAxialGap - (distance - face);
  const plug = turned([[holeRadius, top], [holeRadius, plan.from], [plugRadius - BAYONET_MOUTH, plan.from], [plugRadius, plan.from + BAYONET_MOUTH], [plugRadius, top]], 0, 360);
  // As in a cap, the slot reaches a little further into the plug than the channel, so the two never share a face there.
  const cuts = plan.angles.flatMap((angle) => {
    const slot = angle - plan.turn;
    return [
      turned([[coreRadius - SLOT_EXTRA, plan.from - 1], [plugRadius + 1, plan.from - 1], [plugRadius + 1, top + 1], [coreRadius - SLOT_EXTRA, top + 1]], slot - plan.slotHalf, 2 * plan.slotHalf),
      turned([[coreRadius, ledge(coreRadius)], [plugRadius + 1, ledge(plugRadius + 1)], [plugRadius + 1, top + 1], [coreRadius, top + 1]], slot, plan.turn + half + plan.stop),
    ];
  });
  const plate = turned([[0, top], [plan.radius, top], [plan.radius, top + options.thickness], [0, top + options.thickness]], 0, 360);
  const parts = [keep(created, plug.subtract(unionOf(cuts))), plate];
  if (plan.rib) {
    const room = turned([[coreRadius - DETENT_OVERLAP, ledge(coreRadius - DETENT_OVERLAP) - DETENT_OVERLAP], [plugRadius, ledge(plugRadius) - DETENT_OVERLAP], [plugRadius, top + DETENT_OVERLAP], [coreRadius - DETENT_OVERLAP, top + DETENT_OVERLAP]], 0, 360);
    parts.push(keep(created, unionOf(bayonetRibs(runtime, plan, top, created)).intersect(room)));
  }
  return { lugs, lid: keep(created, runtime.Manifold.union(parts)) };
}

/**
 * A line along the lid's way, at `x`, that its bumps may run on: where the box is open there from the wall the lid slides
 * in through (`front`) to the one at its far end (`back`), and the walls inside the box a bump meets between them.
 */
type SlideBumpColumn = { x: number; front: number; back: number; walls: [number, number][] };
/** Lines for a slide-in lid's bumps are looked at every this many mm out from the middle. */
const SLIDE_COLUMN_STEP = 1;
/**
 * How wide the bands are, in mm, that the walls inside the box are cut into before the lines are looked at: a line then
 * meets only the walls of its band, not those of the whole box, which took seconds over a tray with hundreds of pockets.
 */
const SLIDE_COLUMN_BAND = 16;
/** A wall's edge no further than this from the opening's front or back, in mm, is that wall's own, not a divider's. */
const SLIDE_COLUMN_EDGE = 0.2;
/** The least room, in mm, a line's mirror image must leave the bumps placed by the line itself, for bumps on it as well. */
const SLIDE_MIRROR_ROOM = 0.01;

/**
 * The lines along a slide-in lid's way for its bumps, the middle first, then ever further out to both sides, as far as a
 * bump `foot` wide each way stays the gap off the walls it slides along. The walls are taken as wide as the bump, so a
 * divider along the way counts as soon as the bump would touch it; one that runs the whole way leaves the line no room,
 * its front behind its back. What fills a box round shaped pockets counts to the front and back walls it stands at.
 * `openings` are the box's openings where the bumps reach (`SlidePlan.rooms` or `stopRooms`).
 */
function slideBumpColumns(runtime: ManifoldToplevel, plan: SlidePlan, openings: readonly (readonly Point[])[], middle: number, foot: number, gap: number, created: { delete?: () => void }[]): SlideBumpColumn[] {
  const opening = keep(created, new runtime.CrossSection([plan.opening as [number, number][]], "Positive"));
  const rooms = keep(created, new runtime.CrossSection(openings as [number, number][][], "EvenOdd"));
  const solid = keep(created, opening.subtract(rooms));
  const [left, front, right, back] = boundsOf([plan.opening]);
  // Turned over front to back, so that its back is found as its front is.
  const turned = [plan.opening.map(([x, y]): Point => [x, -y])];
  const across = (from: number, to: number) => keep(created, keep(created, runtime.CrossSection.square([to - from, back - front + 2])).translate([from, front - 1]));
  // A band reaches past its lines' bumps on both sides, so its own cuts never touch one.
  const bands = new Map<number, CrossSection>();
  const wallsNear = (x: number) => {
    const index = Math.floor((x - left) / SLIDE_COLUMN_BAND);
    let band = bands.get(index);
    if (!band) {
      const from = left + index * SLIDE_COLUMN_BAND;
      band = keep(created, solid.intersect(across(from - foot - 1, from + SLIDE_COLUMN_BAND + foot + 1)));
      bands.set(index, band);
    }
    return band;
  };
  const columns: SlideBumpColumn[] = [];
  const reach = (right - left) / 2 - foot - gap;
  for (let step = 0; step * SLIDE_COLUMN_STEP <= reach + 1e-6; step += 1) {
    for (const x of step ? [middle - step * SLIDE_COLUMN_STEP, middle + step * SLIDE_COLUMN_STEP] : [middle]) {
      const spans = keep(created, wallsNear(x).intersect(across(x - foot, x + foot))).decompose().map((piece) => keep(created, piece)).filter((piece) => !piece.isEmpty()).map((piece): [number, number] => {
        const { min, max } = piece.bounds();
        return [min[1], max[1]];
      }).sort((a, b) => a[0] - b[0]);
      // As far as the bump is wide, so it stays clear of round corners too.
      const under = [x - foot, x, x + foot];
      const column: SlideBumpColumn = {
        x,
        front: Math.max(...under.map((at) => frontAt([plan.opening], at) ?? front)),
        back: -Math.max(...under.map((at) => frontAt(turned, at) ?? -back)),
        walls: [],
      };
      const [first, last] = [column.front + SLIDE_COLUMN_EDGE, column.back - SLIDE_COLUMN_EDGE];
      for (const [from, to] of spans) {
        // A sliver at an outer wall, which may lean in a hair below the rim, moves neither of them.
        if (to <= first || from >= last) continue;
        const before = column.walls[column.walls.length - 1];
        if (from <= Math.max(first, column.front)) column.front = Math.max(column.front, to);
        else if (before && from <= before[1] + 1e-6) before[1] = Math.max(before[1], to);
        else column.walls.push([from, to]);
      }
      const end = column.walls[column.walls.length - 1];
      if (end && end[1] >= last) {
        column.back = end[0];
        column.walls.pop();
      }
      columns.push(column);
    }
  }
  return columns;
}

/**
 * The line, and its mirror image across the middle if the same walls cross both, so the lid is pushed on evenly. The walls
 * there may stand a little otherwise: `room` says how much room some lines leave the bumps together, and the mirror image
 * is left out where they would touch a wall for it.
 */
function slideColumnPair(columns: readonly SlideBumpColumn[], column: SlideBumpColumn, middle: number, room: (lines: readonly SlideBumpColumn[]) => number): SlideBumpColumn[] {
  const mirror = column.x === middle ? undefined : columns.find((other) => other !== column && Math.abs(other.x + column.x - 2 * middle) < 1e-6);
  const same = mirror && Math.abs(mirror.front - column.front) < SLIDE_COLUMN_EDGE && Math.abs(mirror.back - column.back) < SLIDE_COLUMN_EDGE
    && mirror.walls.length === column.walls.length
    && mirror.walls.every((wall, index) => wall.every((value, end) => Math.abs(value - column.walls[index][end]) < SLIDE_COLUMN_EDGE));
  return mirror && same && room([column, mirror]) >= Math.min(SLIDE_MIRROR_ROOM, room([column])) - 1e-6 ? [column, mirror] : [column];
}

/** The least room, in mm, the two bumps of a lid's stops have on all these lines at once: shut, and at every wall it stops at. */
function slideStopRoom(plan: SlidePlan, lines: readonly SlideBumpColumn[], [near, far]: readonly [number, number], touch: number): number {
  let room = Infinity;
  // How far the lid is out while the bumps are free: at the wall it is slid in through (-1), at each inside, and shut last.
  for (let stop = -1; stop <= lines[0].walls.length; stop += 1) {
    let [least, most] = [-Infinity, Infinity];
    for (const { x, front, back, walls } of lines) {
      const all: [number, number][] = [[frontAt(plan.outline, x) ?? front, front], ...walls];
      const before = all[stop];
      const at = all[stop + 1];
      const behind = all[stop + 2]?.[0];
      if (before) most = Math.min(most, near - before[1] - touch);
      least = Math.max(least, far - ((behind ?? back) - touch), at ? near - at[0] + touch : -Infinity);
      if (at) most = Math.min(most, far - at[1] - touch);
    }
    // Shut, the lid cannot be moved to where they are free: both ends count from there.
    room = Math.min(room, stop < lines[0].walls.length ? most - least : Math.min(most, -least));
  }
  return room;
}

/** The same for the single bump of `slideStopBumps` `one` at `place`: how far the lid can move while it lies between two walls. */
function slideOneStopRoom(lines: readonly SlideBumpColumn[], place: number, touch: number): number {
  let room = Infinity;
  // The walls it has clicked over, going out: from the one it is slid in through (0) to the last inside; behind that it is shut.
  for (let stop = 0; stop <= lines[0].walls.length; stop += 1) {
    let [least, most] = [-Infinity, Infinity];
    for (const { front, back, walls } of lines) {
      const before = stop ? walls[stop - 1][1] : front;
      most = Math.min(most, place - before - touch);
      least = Math.max(least, place - ((walls[stop]?.[0] ?? back) - touch));
    }
    room = Math.min(room, stop < lines[0].walls.length ? most - least : Math.min(most, -least));
  }
  return room;
}

/**
 * Where a slide-in lid's bumps for its stops go (Discussion #3000), a pillbox's lid that opens one compartment at a time:
 * the lines they run on, the places along them (y, with the lid shut; two, or one with `slideStopBumps` `one`), and how
 * many walls inside the box it stops at.
 */
type SlideStopPlan = { columns: SlideBumpColumn[]; places: number[]; stops: number };

/**
 * The stops of a slide-in lid. Two bumps sit one behind the other under its far end, the walls across its way between
 * them where it stops: the front one has clicked over the wall, the back one has not yet, so the lid stays there until it
 * is pushed on, or back, by enough for the plate to give. They stand as far apart as the thickest of the walls, the one
 * it slides in through counted too, needs with the gap on both sides (`clear`); at that wall they are the last stop
 * before the lid comes out. Shut, both lie in the last compartment, clear of everything.
 * They run on a line the most walls cross, the nearest to the middle whose every compartment is long enough for both
 * bumps, or the lid would rest on one of them where it stops. Round pockets and corners leave some lines shorter than
 * others, so one line too short does not speak for the rest.
 * With `one`, a single bump at the far end lies in one compartment after the other: it meets a wall where the lid stops,
 * and clicks over it when the lid is pushed on. A box without a wall across the lid's way takes it too, for the last stop.
 */
function slideStopPlan(plan: SlidePlan, columns: readonly SlideBumpColumn[], one: boolean, gap: number, foot: number, clear: number, touch: number): SlideStopPlan | { error: LidError } {
  const [left, , right] = boundsOf([plan.opening]);
  // A wall that runs the whole way leaves a line no room at all: its front lies behind its back.
  const open = columns.filter((column) => column.walls.length > 0 || (one && column.front < column.back));
  if (!open.length) return { error: { code: "slideStopsNoDivider" } };
  const most = Math.max(...open.map((column) => column.walls.length));
  let shortest = Infinity;
  // The columns come from the middle outwards, so the first that fits is the nearest to it.
  for (const column of open) {
    const { x, front, back, walls } = column;
    if (walls.length !== most) continue;
    const thickest = Math.max(front - (frontAt(plan.outline, x) ?? front), ...walls.map(([from, to]) => to - from));
    const apart = thickest + 2 * clear;
    const needed = one ? Math.max(gap + foot, clear) + clear : gap + foot + apart + clear;
    const edges = [front, ...walls.flat(), back];
    if (edges.some((edge, index) => index % 2 === 0 && edges[index + 1] - edge < needed - 1e-6)) {
      shortest = Math.min(shortest, needed);
      continue;
    }
    const last = back - gap - foot;
    if (one) return { columns: slideColumnPair(columns, column, (left + right) / 2, (lines) => slideOneStopRoom(lines, last, touch)), places: [last], stops: walls.length };
    const places: [number, number] = [last - apart, last];
    return { columns: slideColumnPair(columns, column, (left + right) / 2, (lines) => slideStopRoom(plan, lines, places, touch)), places, stops: walls.length };
  }
  return { error: { code: "slideStopsShort", length: Math.ceil(shortest * 10 - 1e-6) / 10 } };
}

/**
 * The two parts of a slide-in lid, in the frame where z is up, turned as `slidePlan` works it out (the wall it slides in
 * through at the front, the least y): the lid where it sits closed, and the cut for the body. Each is made of pieces that
 * are convex, each swept towards the front, out past the body: the hull of it where it is and moved that far.
 * - The lid: its plate, the opening the gap smaller all round, from its underside up to the rim; under it the tongue, the
 *   plate grown by the grooves' depth (round at the corners, so its 45 degree top is a cone there and nowhere flatter),
 *   SLIDE_EDGE upright, then sloping in at 45 degrees to the plate's edge. Swept to the front, the plate fills the cut in
 *   the front wall and the tongue the grooves' ends there; cut to the outline, its end is flush with the wall's outside.
 * - The cut: the same, the gap larger all round (the opening itself, and grown by the grooves' depth; each SLIDE_HAIR
 *   larger still), from the grooves' floor up past the rim. Within the walls it is the grooves; swept to the front, it cuts the front wall down to the
 *   floor where the lid passes, and walls inside the box under the lid. It ends a millimetre in front of the body.
 * - With a frame, the lid's top lies `plan.lidTop`, below the rim, and the cut is swept to the front only up to the gap
 *   above it (`slideSlotRoom`: with click bumps their height above that too, so the plate can bow up as its bump goes out):
 *   through the front wall that is a slot as tall as the lid where it passes and that room, with the wall whole above
 *   it, whose top is a level bridge across the lid's width as the box prints upright. Above the slot the cut is the
 *   opening where it stands, so walls inside the box are cut down there too and the walls round it keep their height.
 * - With click bumps, one bump under the lid's end, in the middle across, just behind the front wall's inner face: a piece
 *   of a ball standing the gap and `clickBumpHeight` out of the underside, the gap from the wall's top inner edge. To come
 *   out, the lid must go up over that edge, which the plate gives by bending a little, and in it clicks back down. The
 *   ball is at least as large as it stands out, so it narrows all the way and prints on the lid turned over. Where a wall
 *   inside the box runs along the middle, the bump goes beside it (`slideBumpColumns`).
 * - With stops (`slideStops`), two more such bumps, or one, at the lid's far end for every wall across its way
 *   (`slideStopPlan`), as high as `slideStopHeight` says.
 * - With a finger notch, SLIDE_GRIP_GROOVES grooves across the plate's top near its end (with a frame, behind the front
 *   wall, which covers its end; with a click bump, SLIDE_GRIP_BEHIND_BUMP behind that), at 45 degrees to both sides, so they print on the plate without support; with a pull
 *   tab, the tab on its end, as thick as the plate.
 */
function slideSolids(runtime: ManifoldToplevel, plan: SlidePlan, options: LidOptions, top: number, created: { delete?: () => void }[]):
  | { lid: ManifoldSolid; cuts: ManifoldSolid; bumps: number; stops: number; stopBumps: number }
  | { error: LidError } {
  const gap = options.gap;
  const { underside, floor, depth } = plan;
  const opening = keep(created, new runtime.CrossSection([plan.opening as [number, number][]], "Positive"));
  const plate = keep(created, opening.offset(-gap, "Miter", 2, 48));
  const tongue = keep(created, plate.offset(depth, "Round", 2, 48));
  // The cut's: the opening, and grown by the grooves' depth, each a hair larger.
  const room = keep(created, opening.offset(SLIDE_HAIR, "Round", 2, 48));
  const groove = keep(created, room.offset(depth, "Round", 2, 48));
  const outline = keep(created, new runtime.CrossSection(plan.outline as [number, number][][], "Positive"));
  const outlineFront = outline.bounds().min[1];
  const grooveBounds = groove.bounds();
  // Far enough that every piece, its back included, comes out past the body's front.
  const along = grooveBounds.max[1] - outlineFront + 2;
  // A convex piece given as areas at heights, swept to the front: the hull of their corners where they are and moved.
  const swept = (levels: readonly (readonly [CrossSection, number])[]) => {
    const points: [number, number, number][] = [];
    for (const [area, z] of levels) {
      for (const polygon of area.toPolygons()) for (const [x, y] of polygon) points.push([x, y, z], [x, y - along, z]);
    }
    return keep(created, runtime.Manifold.hull(points));
  };
  // An area standing upright from `low` to `high`, swept to the front. It starts SLIDE_HAIR down inside the sloping piece
  // under it: the hull may leave out a corner of an arc that is all but straight, and where the two met level it left a
  // ledge too thin to see.
  const sweptUpright = (area: CrossSection, low: number, high: number) => {
    const reach = keep(created, runtime.CrossSection.hull([area, keep(created, area.translate([0, -along]))]));
    return keep(created, keep(created, reach.extrude(high - low + SLIDE_HAIR)).translate([0, 0, low - SLIDE_HAIR]));
  };
  // The tongue's tip, and where its slope meets the plate's edge; the groove's end, the gap upright on the slope taller,
  // and where its slope meets the wall's inner face.
  const tip = underside + SLIDE_EDGE;
  const shoulder = tip + depth;
  const grooveEnd = floor + SLIDE_EDGE + gap * Math.SQRT2;
  const ceiling = grooveEnd + depth;
  const lidTop = plan.lidTop;
  const column = keep(created, keep(created, outline.extrude(top - floor + 2)).translate([0, 0, floor - 1]));
  let lid = keep(created, keep(created, runtime.Manifold.union([swept([[tongue, underside], [tongue, tip], [plate, shoulder]]), sweptUpright(plate, shoulder, lidTop)])).intersect(column));
  const front = keep(created, keep(created, runtime.Manifold.cube([grooveBounds.max[0] - grooveBounds.min[0] + 2, grooveBounds.max[1] - outlineFront + 2, top - floor + 3])).translate([grooveBounds.min[0] - 1, outlineFront - 1, floor - 1]));
  // With a frame, swept to the front only as high as the slot; above it, the opening where it stands, up past the rim.
  const framed = plan.frame > 0;
  const standing = framed ? [keep(created, keep(created, room.extrude(top + 1 - ceiling)).translate([0, 0, ceiling]))] : [];
  const cutPieces = [swept([[groove, floor], [groove, grooveEnd], [room, ceiling]]), sweptUpright(room, ceiling, framed ? lidTop + slideSlotRoom(options) : top + 1), ...standing];
  // A box with rounded corners at the front (drucktipps3d.de forum): the lid's end, cut to the outline, would lose its
  // corners to the rounding, and slivers of wall would stand beside it, the grooves breaking through them. Without a
  // frame, its end then reaches across the whole front instead, cut to the outline, so its corners are the box's; the
  // walls are cut down to the grooves' floor there too, the gap behind it larger. It only ever passes in front of the
  // box, so it slides as the rest does.
  // The end reaches back to the wall's inner face, or if that is further, to where the rounding leaves SLIDE_WALL_KEEP of
  // wall outside the grooves again, so they do not break through the wall's outside behind it. Measured from the front's
  // line through two points a quarter of the way in from each side, so a front standing turned a little, too little to
  // see, is not taken for a rounded one.
  const [low, high] = [grooveBounds.min[0] - SLIDE_WALL_KEEP + SLIDE_HAIR, grooveBounds.max[0] + SLIDE_WALL_KEEP - SLIDE_HAIR];
  const [quarterLow, quarterHigh] = [low + (high - low) / 4, high - (high - low) / 4];
  const [frontLow, frontHigh] = [frontAt(plan.outline, quarterLow) ?? outlineFront, frontAt(plan.outline, quarterHigh) ?? outlineFront];
  const frontLine = (x: number) => frontLow + ((x - quarterLow) / (quarterHigh - quarterLow)) * (frontHigh - frontLow);
  const rounded = [low, high].some((x) => (frontAt(plan.outline, x) ?? Infinity) > frontLine(x) + FACE_HAIR);
  const cutTo = Math.max(...[low, high].map((x) => frontAt(plan.outline, x) ?? Infinity));
  let endCut: ManifoldSolid | null = null;
  if (!framed && rounded) {
    const inner = Number.isFinite(cutTo) ? Math.max(opening.bounds().min[1], cutTo) : opening.bounds().min[1];
    const [outlineLow, outlineHigh] = [outline.bounds().min, outline.bounds().max];
    const strip = (to: number) => keep(created, keep(created, runtime.CrossSection.square([outlineHigh[0] - outlineLow[0] + 2, to - outlineFront + 1])).translate([outlineLow[0] - 1, outlineFront - 1]));
    const end = keep(created, outline.intersect(strip(inner - gap)));
    lid = keep(created, lid.add(keep(created, keep(created, end.extrude(lidTop - underside)).translate([0, 0, underside]))));
    endCut = keep(created, keep(created, strip(inner + SLIDE_HAIR).extrude(top - floor + 1)).translate([0, 0, floor]));
  }
  const kept = keep(created, keep(created, runtime.Manifold.union(cutPieces)).intersect(front));
  const cuts = endCut ? keep(created, kept.add(endCut)) : kept;
  const openingBounds = opening.bounds();
  const middle = (openingBounds.min[0] + openingBounds.max[0]) / 2;
  let bumps = 0;
  let stops = 0;
  let stopBumps = 0;
  // How far back the bumps under the lid's end reach, for the grip to keep behind them.
  let bumpsTo = -Infinity;
  if (options.clickBumps) {
    // A bump this high: a ball that keeps its middle `clear` from a wall's top edge to be the gap away from it, and
    // `touch` to just touch it. Its foot on the lid's underside reaches `foot` to each side.
    const bumpOf = (height: number) => {
      const radius = Math.max(BUMP_RADIUS, gap + height);
      const foot = Math.sqrt(Math.max(0, radius ** 2 - (radius - gap - height) ** 2));
      const clear = Math.sqrt((radius + gap) ** 2 - (radius - height) ** 2);
      const touch = Math.sqrt(Math.max(0, radius ** 2 - (radius - height) ** 2));
      const add = (x: number, y: number) => {
        const centre: [number, number, number] = [x, y, underside + radius - gap - height];
        const ball = keep(created, keep(created, runtime.Manifold.sphere(radius, BUMP_SIDES)).translate(centre));
        // What stands out of the underside, reaching FACE_HAIR into the plate, so the two are one.
        const below = keep(created, keep(created, runtime.Manifold.cube([2 * radius + 2, 2 * radius + 2, 2 * radius + 2])).translate([centre[0] - radius - 1, centre[1] - radius - 1, underside + FACE_HAIR - 2 * radius - 2]));
        lid = keep(created, lid.add(keep(created, ball.intersect(below))));
      };
      return { foot, clear, touch, add };
    };
    const { foot, clear, touch, add: addBump } = bumpOf(options.clickBumpHeight);
    const columns = slideBumpColumns(runtime, plan, plan.rooms, middle, foot, gap, created);
    const stopBump = bumpOf(lidSlideStopHeight(options));
    const oneStop = options.slideStopBumps === "one";
    let stopPlan: SlideStopPlan | null = null;
    if (options.slideStops && (oneStop || plan.stopRooms.length > 1)) {
      const planned = slideStopPlan(plan, slideBumpColumns(runtime, plan, plan.stopRooms, middle, stopBump.foot, gap, created), oneStop, gap, stopBump.foot, stopBump.clear, stopBump.touch);
      if ("error" in planned) return { error: planned.error };
      stopPlan = planned;
    }
    // In the middle, unless a wall inside the box stands there where the lid is shut: then beside it.
    const isFree = (column: SlideBumpColumn) => column.front + clear + foot + gap <= (column.walls[0]?.[0] ?? column.back) + 1e-6;
    // And at the front wall itself: a line that only comes free behind a divider along the way would put the bump there.
    const free = columns.filter(isFree);
    const nearest = Math.min(...columns.map((column) => column.front));
    // On the line of the stops where it can, as the bumps then ride in one track.
    const stopLine = stopPlan && columns.find((column) => Math.abs(column.x - stopPlan.columns[0].x) < 1e-6);
    const beside = [columns[0], stopLine, ...free].find((column) => column && free.includes(column) && column.front <= nearest + SLIDE_COLUMN_EDGE);
    // A box too short for it anywhere gets none, a bump that would reach into the walls.
    const frontRoom = (lines: readonly SlideBumpColumn[]) => Math.min(...lines.map(({ front: inner, back, walls }) => (walls[0]?.[0] ?? back) - touch - inner - clear));
    for (const { x, front: inner } of beside ? slideColumnPair(columns, beside, middle, frontRoom) : []) {
      addBump(x, inner + clear);
      bumps += 1;
      bumpsTo = Math.max(bumpsTo, inner + clear + foot);
    }
    if (stopPlan) {
      for (const column of stopPlan.columns) for (const y of stopPlan.places) stopBump.add(column.x, y);
      stops = stopPlan.stops;
      stopBumps = stopPlan.columns.length * stopPlan.places.length;
    }
  }
  if (options.handle === "notch") {
    const plateBounds = plate.bounds();
    const width = Math.min(SLIDE_GRIP_WIDTH, plateBounds.max[0] - plateBounds.min[0] - 4);
    const grip = Math.min(SLIDE_GRIP_DEPTH, options.thickness / 3);
    const pitch = 2 * grip + 1;
    // From the lid's end; with a frame from behind the front wall's inner face, for over the slot the wall covers the lid.
    const nearest = (framed ? frontAt([plan.opening], middle) ?? openingBounds.min[1] : frontAt(plan.outline, middle) ?? outlineFront) + SLIDE_GRIP_START;
    const furthest = plateBounds.max[1] - SLIDE_GRIP_START - SLIDE_GRIP_GROOVES * pitch;
    if (width < MIN_SLIDE_GRIP_WIDTH || nearest > furthest) return { error: { code: "handleSideShort" } };
    // Clear of the click bump, so the thumb does not press it down onto the wall; on a short lid as far back as there is
    // as much lid behind the grip as in front of it.
    const first = Math.max(nearest, Math.min(bumpsTo + SLIDE_GRIP_BEHIND_BUMP, (nearest + furthest) / 2));
    // Each a (y, z) profile drawn out along x over the grip's width: extruded along its own z, then turned so that z runs
    // along x (its x becomes -z, its y stays y).
    const grooves = Array.from({ length: SLIDE_GRIP_GROOVES }, (_, index) => {
      const y = first + grip + index * pitch;
      const points: [number, number][] = [[y - grip - 1, lidTop + 1], [y, lidTop - grip], [y + grip + 1, lidTop + 1]];
      const profile = keep(created, new runtime.CrossSection([points.map(([py, pz]): [number, number] => [-pz, py])], "NonZero"));
      return keep(created, keep(created, keep(created, profile.extrude(width)).rotate([0, 90, 0])).translate([middle - width / 2, 0, 0]));
    });
    lid = keep(created, lid.subtract(keep(created, runtime.Manifold.union(grooves))));
  } else if (options.handle === "tab") {
    // On the lid's end, as thick as the plate: the plate as it reaches the front, seen from above.
    const reach = keep(created, keep(created, runtime.CrossSection.hull([plate, keep(created, plate.translate([0, -along]))])).intersect(outline));
    const tab = pullTabArea(runtime, reach, created);
    if ("error" in tab) return { error: tab.error };
    lid = keep(created, lid.add(keep(created, keep(created, tab.area.extrude(options.thickness)).translate([0, 0, underside]))));
  }
  return { lid, cuts, bumps, stops, stopBumps };
}

/**
 * A lid that slides over a box (`slideOver`): how far its skirts reach below the rim besides the groove at least, in mm,
 * so the wall keeps a band above the groove for the click bump to ride on and the skirt holds the tongue firmly.
 */
export const SLIDE_OVER_ABOVE = 3;
/** How far behind the box's front face its click bumps sit, past their own radius, in mm: they click in at the end of the way. */
const SLIDE_OVER_BUMP_IN = 1.5;
/** A slide-over lid's click bump is a piece of a ball of this radius at least, in mm, so it fits the band above the groove. */
const SLIDE_OVER_BUMP_RADIUS = 1;
/** Where a slide-over lid's click bumps may sit is looked up every this many mm along the walls. */
const SLIDE_BUMP_STEP = 0.1;
/** A wall no further in than this, in mm, is as good as on the line through its outermost point. */
const SLIDE_BUMP_FLAT = 0.005;

/**
 * A lid that slides over the outside of a box (`slideOver`), worked out as `slidePlan` is, with the wall it slides in
 * from at the front (the least y; `sliceAt` gives the body turned so). The lid is a roof over the whole box, the gap above
 * the rim, with a skirt the gap outside the left and right walls and the front one. The skirts reach `depth` below the
 * rim, or as far as the groove needs (SLIDE_OVER_ABOVE above it) if that is more. At the foot of each side skirt a tongue
 * points in, into a groove in the outside of its wall that runs its whole length, open at both ends. Seen across the wall
 * the groove has a level floor, a short upright end in the wall and a top that slopes up at 45 degrees to the wall's
 * outer face, so the box prints upright without support; the tongue is the same, the gap smaller all round, so the lid
 * prints on its roof. The lid goes on from the front, its back end first, and stops when its front skirt meets the front
 * wall. Nothing of it reaches over the back wall, which it passes on its way.
 * The body must be a box seen from above: its outline fills BOX_OUTLINE_SHARE of the rectangle round it at least, and
 * stands upright from the rim down to below the grooves' floor. A groove goes SLIDE_MAX_GROOVE into the thinner of the
 * left and right walls at most, leaving SLIDE_WALL_KEEP of it; a tongue that would reach less than SLIDE_MIN_HOLD past
 * the gap refuses the body for its walls. The plan's `lidTop` is the roof's top, `underside` the roof's underside and
 * `floor` the grooves' floor; `outline` is the body's outline at the rim, `opening` the opening's convex hull.
 */
export function slideOverPlan(sliceAt: LidSlicer, options: LidOptions, top: number, rim: number, bottom: number): SlidePlan | { error: LidError } {
  const atRim = sliceAt(rim);
  const points = atRim.opening.flat();
  if (points.length < 3) return { error: { code: "notOpen" } };
  const opening = convexHull(points);
  const gap = options.gap;
  const tenthUp = (value: number) => Math.ceil(value * 10 - 1e-6) / 10;
  const [left, front, right, back] = boundsOf(atRim.outline);
  const rectangle = (right - left) * (back - front);
  const area = atRim.outline.reduce((sum, polygon) => sum + signedArea(polygon as [number, number][]), 0);
  if (!(rectangle > 0) || area < BOX_OUTLINE_SHARE * rectangle) return { error: { code: "slideNotBox" } };
  const [openLeft, , openRight] = boundsOf([opening]);
  const wall = Math.min(openLeft - left, right - openRight);
  if (!(wall > 1e-6)) return { error: { code: "slideNotBox" } };
  if (wall - SLIDE_WALL_KEEP - gap < SLIDE_MIN_HOLD - SLIDE_MESH_SLACK) return { error: { code: "slideThinWall", wall: tenthUp(gap + SLIDE_MIN_HOLD + SLIDE_WALL_KEEP) } };
  const depth = Math.min(SLIDE_MAX_GROOVE, wall - SLIDE_WALL_KEEP);
  // The groove's height at the wall's outer face, and the band above it.
  const groove = SLIDE_EDGE + gap * Math.SQRT2 + depth;
  const reach = Math.max(options.depth, tenthUp(groove + SLIDE_OVER_ABOVE));
  const floor = top - reach;
  if (floor - SLIDE_BELOW <= bottom) return { error: { code: "tooShallow" } };
  const low = sliceAt(floor - SLIDE_BELOW);
  if (!low.outline.length || boundsOf(low.outline).some((value, index) => Math.abs(value - [left, front, right, back][index]) > SLIDE_UPRIGHT)) return { error: { code: "slideNotBox" } };
  return { outline: atRim.outline.map((polygon) => [...polygon]), opening, rooms: [], stopRooms: [], wall, depth, lidTop: top + gap + options.thickness, frame: 0, underside: top + gap, floor };
}

/**
 * Where along the side walls (y) a slide-over lid's two click bumps sit, or null where they would not reach both walls.
 * The skirts run straight past whatever the walls do, so a bump only holds where its wall comes close to the outermost
 * line of its side. The place nearest the front is taken, SLIDE_OVER_BUMP_IN behind where the walls start to: first where
 * both stay on that line as far as the bump reaches, else where neither is further in than half the bump's height, else
 * the same without the room in front.
 */
function slideOverBumpPlace(outline: readonly (readonly Point[])[], radius: number, height: number): number | null {
  const [left, front, right, back] = boundsOf(outline);
  // How far in the walls are at one place, the worse of the two; a hair behind it, so an edge across is not its wall.
  const insetAt = (at: number) => {
    const y = at + 1e-6;
    let [low, high] = [Infinity, -Infinity];
    for (const polygon of outline) {
      polygon.forEach((a, index) => {
        const b = polygon[(index + 1) % polygon.length];
        if ((a[1] <= y) === (b[1] <= y)) return;
        const x = a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
        low = Math.min(low, x);
        high = Math.max(high, x);
      });
    }
    return Math.max(low - left, right - high);
  };
  const insets = Array.from({ length: Math.ceil((back - front) / SLIDE_BUMP_STEP) }, (_, index) => insetAt(front + index * SLIDE_BUMP_STEP));
  for (const [before, reach] of [[SLIDE_OVER_BUMP_IN, SLIDE_BUMP_FLAT], [SLIDE_OVER_BUMP_IN, height / 2], [0, height / 2]]) {
    const span = Math.ceil((before + 2 * radius) / SLIDE_BUMP_STEP - 1e-6);
    let good = 0;
    for (let index = 0; index < insets.length; index += 1) {
      good = insets[index] <= reach ? good + 1 : 0;
      if (good > span) return front + (index - span) * SLIDE_BUMP_STEP + before + radius;
    }
  }
  return null;
}

/**
 * The two parts of a lid that slides over a box (`slideOverPlan`), in the frame where z is up, turned as it works them
 * out (the wall the lid slides in from at the front, the least y): the lid where it sits closed, and the cut for the body.
 * - The lid: the roof, `options.wall` wider than the box and the gap all round but at the back, where it ends flush with
 *   the back wall, its corners rounded as the box's are; skirts that wall thick down the left, right and front, their
 *   inner faces the gap from the walls, round the box's corners too; at
 *   the foot of the left and right skirts a tongue the length of the lid, its underside level with the skirts' foot, an
 *   upright tip SLIDE_EDGE tall, and its top sloping up at 45 degrees to the skirt.
 * - The cut: a groove in the outside of the left wall and of the right one, along their whole length, the tongue's shape
 *   the gap larger: a level floor, an upright end `plan.depth` into the wall and a top sloping up at 45 degrees to the
 *   wall's outer face.
 * - With click bumps, one bump on the inner face of each side skirt near its front, in the middle of the band of wall
 *   above the groove, and a dimple for it in the wall: on the last millimetres of its way the skirt bends out as the bump
 *   rides on the wall, and it clicks in, so the lid does not slide out by itself on a bumpy road.
 *   There are none on a box whose walls leave them no place to hold (`slideOverBumpPlace`).
 * - With a finger notch, SLIDE_GRIP_GROOVES grooves across the roof near its front; with a pull tab, the tab on its front,
 *   as thick as the roof.
 */
function slideOverSolids(runtime: ManifoldToplevel, plan: SlidePlan, options: LidOptions, top: number, created: { delete?: () => void }[]):
  | { lid: ManifoldSolid; cuts: ManifoldSolid; bumps: number; stops: number; stopBumps: number }
  | { error: LidError } {
  const gap = options.gap;
  const skirt = options.wall;
  const { floor, depth, underside, lidTop } = plan;
  const [left, front, right, back] = boundsOf(plan.outline);
  const cube = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
    keep(created, keep(created, runtime.Manifold.cube([x1 - x0, y1 - y0, z1 - z0])).translate([x0, y0, z0]));
  // A profile across the right wall (x out from its outer face at 0, z up) drawn along y from `y0` to `y1`, moved to
  // that face, and its mirror at the left wall's.
  const alongWalls = (profile: [number, number][], y0: number, y1: number) => {
    const section = keep(created, new runtime.CrossSection([profile], "Positive"));
    // Extruded along its own z, then turned a quarter about x: z runs along -y and y becomes z.
    const drawn = keep(created, keep(created, keep(created, section.extrude(y1 - y0)).rotate([90, 0, 0])).translate([0, y1, 0]));
    const mirrored = keep(created, drawn.mirror([1, 0, 0]));
    return { right: keep(created, drawn.translate([right, 0, 0])), left: keep(created, mirrored.translate([left, 0, 0])) };
  };
  const tip = SLIDE_EDGE;
  const slant = gap * Math.SQRT2;
  const grooveProfile: [number, number][] = [[-depth, floor], [1, floor], [1, floor + tip + slant + depth + 1], [-depth, floor + tip + slant]];
  const foot = floor + gap;
  const tongueProfile: [number, number][] = [[gap - depth, foot], [gap + FACE_HAIR, foot], [gap + FACE_HAIR, floor + tip + depth + gap + FACE_HAIR], [gap - depth, foot + tip]];
  const grooves = alongWalls(grooveProfile, front - 1, back + 1);
  const tongues = alongWalls(tongueProfile, front - gap, back);
  const cutParts = [grooves.right, grooves.left];
  const outer = gap + skirt;
  // Seen from above, the roof is the body's outline grown by the skirt and the gap, moved that far to the front so that
  // its back ends flush with the back wall: on a box with rounded corners its corners are rounded as the box's are, the
  // same middle in front, and they do not stand out as square corners over round ones (drucktipps3d.de forum). Mitred,
  // so a square box keeps a square lid. The room inside the skirts is the outline the gap larger, open at the back.
  // Recesses in the walls are bridged: the skirts run straight past them, as thick as elsewhere, and slide on freely.
  const body = keep(created, runtime.CrossSection.hull([plan.outline.flat() as [number, number][]]));
  const grown = keep(created, body.offset(outer, "Miter", 2, 48));
  const roof = keep(created, grown.intersect(keep(created, grown.translate([0, -outer]))));
  const clear = keep(created, body.offset(gap, "Miter", 2, 48));
  const room = keep(created, runtime.CrossSection.hull([clear, keep(created, clear.translate([0, back - front + 2 * outer + 2]))]));
  const skirts = keep(created, roof.subtract(room));
  const lidParts = [
    keep(created, keep(created, roof.extrude(lidTop - underside)).translate([0, 0, underside])),
    keep(created, keep(created, skirts.extrude(underside + FACE_HAIR - foot)).translate([0, 0, foot])),
    // Kept within the roof seen from above, so where it is rounded they do not stand out at the corners.
    ...[tongues.right, tongues.left].map((tongue) => keep(created, tongue.intersect(keep(created, keep(created, roof.extrude(lidTop - floor + 2)).translate([0, 0, floor - 1]))))),
  ];
  let bumps = 0;
  if (options.clickBumps) {
    const height = options.clickBumpHeight;
    const radius = Math.max(SLIDE_OVER_BUMP_RADIUS, gap + height);
    const grooveTop = floor + tip + slant + depth;
    const z = (grooveTop + top) / 2;
    const place = slideOverBumpPlace(plan.outline, radius, height);
    const y = place ?? 0;
    for (const side of place === null ? [] : [1, -1] as const) {
      // The ball's middle outside the skirt's inner face, so that the gap and the bump's height of it stand in from it.
      const face = side > 0 ? right + gap : left - gap;
      const middle = face + side * (radius - gap - height);
      const ball = keep(created, keep(created, runtime.Manifold.sphere(radius, BUMP_SIDES)).translate([middle, y, z]));
      const inside = side > 0 ? cube(face - 2 * radius - 1, y - radius - 1, z - radius - 1, face + FACE_HAIR, y + radius + 1, z + radius + 1) : cube(face - FACE_HAIR, y - radius - 1, z - radius - 1, face + 2 * radius + 1, y + radius + 1, z + radius + 1);
      lidParts.push(keep(created, ball.intersect(inside)));
      // The dimple: the same ball the gap larger, in the wall.
      cutParts.push(keep(created, keep(created, runtime.Manifold.sphere(radius + gap, BUMP_SIDES)).translate([middle, y, z])));
    }
    bumps = place === null ? 0 : 2;
  }
  let lid = keep(created, runtime.Manifold.union(lidParts));
  const cuts = keep(created, runtime.Manifold.union(cutParts));
  const middle = (left + right) / 2;
  if (options.handle === "notch") {
    const width = Math.min(SLIDE_GRIP_WIDTH, right - left + 2 * outer - 4);
    const grip = Math.min(SLIDE_GRIP_DEPTH, options.thickness / 3);
    const pitch = 2 * grip + 1;
    const first = front - outer + SLIDE_GRIP_START;
    if (width < MIN_SLIDE_GRIP_WIDTH || first + SLIDE_GRIP_GROOVES * pitch > back - SLIDE_GRIP_START) return { error: { code: "handleSideShort" } };
    const grooves = Array.from({ length: SLIDE_GRIP_GROOVES }, (_, index) => {
      const y = first + grip + index * pitch;
      const points: [number, number][] = [[y - grip - 1, lidTop + 1], [y, lidTop - grip], [y + grip + 1, lidTop + 1]];
      const profile = keep(created, new runtime.CrossSection([points.map(([py, pz]): [number, number] => [-pz, py])], "NonZero"));
      return keep(created, keep(created, keep(created, profile.extrude(width)).rotate([0, 90, 0])).translate([middle - width / 2, 0, 0]));
    });
    lid = keep(created, lid.subtract(keep(created, runtime.Manifold.union(grooves))));
  } else if (options.handle === "tab") {
    const tab = pullTabArea(runtime, roof, created);
    if ("error" in tab) return { error: tab.error };
    lid = keep(created, lid.add(keep(created, keep(created, tab.area.extrude(lidTop - underside)).translate([0, 0, underside]))));
  }
  return { lid, cuts, bumps, stops: 0, stopBumps: 0 };
}

/**
 * The pieces of a tether, in the frame where z is up: the bead for the body (to be grouped with it) and the collar and
 * bead for the cap (to be joined to it), each a profile turned about the axis as a bayonet's cap is, as they sit with the
 * cap closed; and the tether itself as it is printed, lying flat with its lowest face at 0: the cap's ring, the strap
 * along x, then the body's ring, the cap's ring's middle at its outer radius in x and y. The strap lies along the bottom
 * of the rings, its ends reaching in to their inner faces; each ring's opening is on the side away from the strap.
 * Mounted, the cap's ring keeps that face down and the body's is turned over, so the strap leaves both on the same side,
 * from the cap's ring's lower edge to the body's ring's upper edge.
 */
function tetherSolids(runtime: ManifoldToplevel, plan: TetherPlan, options: LidOptions, top: number, created: { delete?: () => void }[]) {
  const sides = (radius: number) => Math.min(512, Math.max(96, 4 * Math.ceil((2 * Math.PI * radius) / SCREW_STEP / 4)));
  const turned = (points: [number, number][], radius: number) => {
    const profile = keep(created, new runtime.CrossSection([points], "NonZero"));
    return keep(created, keep(created, profile.revolve(sides(radius), 360)).translate([plan.centre[0], plan.centre[1], 0]));
  };
  const root = plan.inner - plan.reach;
  const bead = turned([[root, plan.beadTop], [root, plan.beadLow - (plan.beadOuter - root)], [plan.beadOuter, plan.beadLow], [plan.beadOuter, plan.beadTop]], plan.beadOuter);
  const plateTop = top + options.thickness;
  const slope = plan.capBeadOuter - plan.capRoot;
  const collar = turned([[plan.capRoot, plan.collarLow], [plan.capBeadOuter, plan.collarLow], [plan.capBeadOuter, plateTop], [plan.capRoot, plateTop]], plan.capBeadOuter);
  const capBead = turned([[plan.capRoot, plan.crestLow - slope], [plan.capBeadOuter, plan.crestLow], [plan.capBeadOuter, plan.crestHigh], [plan.capRoot, plan.crestHigh + slope]], plan.capBeadOuter);
  const capMiddle: Point = [plan.capOuter, plan.capOuter];
  const neckMiddle: Point = [2 * plan.capOuter + plan.strap + plan.neckOuter, plan.capOuter];
  const disc = (radius: number, [x, y]: Point) => keep(created, keep(created, runtime.CrossSection.circle(radius, sides(radius))).translate([x, y]));
  const box = (x0: number, x1: number, y: number, width: number) => keep(created, keep(created, runtime.CrossSection.square([x1 - x0, width])).translate([x0, y - width / 2]));
  const holes = keep(created, runtime.CrossSection.union([disc(plan.capInner, capMiddle), disc(plan.neckInner, neckMiddle)]));
  const openings = keep(created, runtime.CrossSection.union([
    box(capMiddle[0] - plan.capOuter - 1, capMiddle[0] - plan.capInner + 1, capMiddle[1], TETHER_SLOT),
    box(neckMiddle[0] + plan.neckInner - 1, neckMiddle[0] + plan.neckOuter + 1, neckMiddle[1], TETHER_SLOT),
  ]));
  const rings = keep(created, keep(created, keep(created, runtime.CrossSection.union([disc(plan.capOuter, capMiddle), disc(plan.neckOuter, neckMiddle)])).subtract(holes)).subtract(openings));
  const strap = keep(created, box(capMiddle[0], neckMiddle[0], capMiddle[1], TETHER_STRAP_WIDTH).subtract(holes));
  const part = keep(created, runtime.Manifold.union([keep(created, rings.extrude(TETHER_RING_HEIGHT)), keep(created, strap.extrude(TETHER_STRAP_THICKNESS))]));
  return { bead, collar, capBead, part };
}

/**
 * A flip-top's parts, in the frame where z is up, the cap's plate from `top` to its thickness above, as `flipTopPlan`
 * lays them out:
 * - `cut`, what comes out of the plate: round the flap the gap further out (at 45 degrees along its seat and its catch,
 *   and level with the seat's foot below), and behind it the slot the strip spans, the plate's side of the V under it;
 * - `flap`, lying in it: its seat, the catch round its front, its straight back with the flap's side of the V, and a
 *   groove across its top for a fingernail, upright at the front and sloping at 45 degrees behind;
 * - `strip`, the hinge, at the plate's top from a millimetre inside the flap to a millimetre inside the plate.
 */
function flipTopSolids(runtime: ManifoldToplevel, plan: FlipTopPlan, options: LidOptions, top: number, created: { delete?: () => void }[]) {
  const [x, y] = plan.centre;
  const gap = flipTopGap(options);
  const high = top + options.thickness;
  // Every turned part has its points at the same angles round the axis, a point every FLIP_STEP or so, so flap and plate
  // keep their gap between the points too.
  const sides = Math.min(512, Math.max(128, 4 * Math.ceil((2 * Math.PI * (plan.radius + 2)) / FLIP_STEP / 4)));
  const step = 360 / sides;
  // A profile of (distance from the axis, height) points turned about the axis from `start` degrees on to `end`,
  // anticlockwise seen from above, both whole steps.
  const turned = (points: [number, number][], start: number, end: number) => {
    const profile = keep(created, new runtime.CrossSection([points], "NonZero"));
    const solid = keep(created, profile.revolve(Math.round((end - start) / step), end - start));
    return keep(created, keep(created, solid.rotate([0, 0, start])).translate([x, y, 0]));
  };
  // A profile of (y, height) points drawn out along x from `from` to `to`: x of the profile becomes y, its y the height.
  const alongX = (from: number, to: number, points: [number, number][]) => {
    const profile = keep(created, new runtime.CrossSection([points], "NonZero"));
    return keep(created, keep(created, profile.extrude(to - from)).transform([0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, from, 0, 0, 1]));
  };
  const box = (from: [number, number, number], to: [number, number, number]) =>
    keep(created, keep(created, runtime.Manifold.cube([to[0] - from[0], to[1] - from[1], to[2] - from[2]])).translate(from));
  const seat = flipTopSeat(gap);
  const shank = plan.radius - seat;
  const foot = high - seat;
  const catchWidth = plan.catchWidth;
  const slope = gap * Math.SQRT2;
  const strip = FLIP_HINGE_THICKNESS;
  const back = y + plan.back;
  const lean = plan.lean;
  const half = plan.hingeWidth / 2;
  const reach = plan.radius + 5;
  // The catch round the front, the least y (-90 degrees round the axis); its room reaches the gap and a little more past
  // its ends.
  const catchFrom = step * Math.round((-90 - FLIP_CATCH_HALF) / step);
  const catchTo = step * Math.round((-90 + FLIP_CATCH_HALF) / step);
  const ends = (((gap + 0.05) / shank) * 180) / Math.PI;
  const flapRound = turned([[0, top], [shank, top], [shank, foot], [plan.radius, high], [0, high]], 0, 360);
  const flapCatch = turned([[shank - 0.2, top], [shank + catchWidth, top], [shank + catchWidth, foot - catchWidth], [shank, foot], [shank - 0.2, foot]], catchFrom, catchTo);
  // Behind its middle the flap is as wide as its straight back all the way down, and its back stops where the V begins:
  // upright through the strip, then leaning back at 45 degrees, then upright again.
  const flapBack = box([x - half, y, top], [x + half, back + lean + 1, high]);
  const behind = alongX(x - reach, x + reach, [[y - reach, top - 1], [back + lean, top - 1], [back + lean, high - strip - lean], [back, high - strip], [back, high + 1], [y - reach, high + 1]]);
  let flap = keep(created, keep(created, runtime.Manifold.union([flapRound, flapCatch, flapBack])).intersect(behind));
  // The groove for a fingernail: across the flap, at FLIP_GROOVE_AT of its radius in front of its middle, ending
  // FLIP_GROOVE_SKIN inside the flap's edge below the seat.
  const grooveAt = y - FLIP_GROOVE_AT * plan.radius;
  const grooveHalf = Math.sqrt(Math.max(0, (shank - FLIP_GROOVE_SKIN) ** 2 - (FLIP_GROOVE_AT * plan.radius) ** 2));
  if (grooveHalf > 0.5) flap = keep(created, flap.subtract(alongX(x - grooveHalf, x + grooveHalf, [[grooveAt, high + 1], [grooveAt, high - FLIP_GROOVE], [grooveAt + FLIP_GROOVE + 1, high + 1]])));
  const roundRoom = turned([[0, top - 1], [shank + gap, top - 1], [shank + gap, foot - slope + gap], [plan.radius + slope + 1, high + 1], [0, high + 1]], 0, 360);
  const catchRoom = turned([[shank, foot], [shank + slope, foot], [shank + catchWidth + gap, foot - catchWidth - gap + slope], [shank + catchWidth + gap, top - 1], [shank, top - 1]], step * Math.floor((catchFrom - ends) / step), step * Math.ceil((catchTo + ends) / step));
  const slot = alongX(x - half - gap, x + half + gap, [[y - gap, top - 1], [back + lean + gap, top - 1], [back + lean + gap, high - strip - lean], [back + FLIP_HINGE_LENGTH, high - strip], [back + FLIP_HINGE_LENGTH, high + 1], [y - gap, high + 1]]);
  return {
    cut: keep(created, runtime.Manifold.union([roundRoom, catchRoom, slot])),
    flap,
    strip: box([x - half, Math.max(y, back - 1), high - strip], [x + half, back + FLIP_HINGE_LENGTH + 1, high]),
  };
}

/** How far above the end of a foot that draws in the posts start, in mm, so that no face of theirs lies on its edge. */
const POST_FOOT_CLEARANCE = 0.1;

/**
 * The height the corner posts start at as upright pieces, in the frame where z is up, or null where they cannot be
 * upright. That is the body's bottom where the whole `column` stays within its `hull`. A Gridfinity bin draws in at its
 * foot: there it is just above the foot, as long as the body is solid under the posts at that height, so they stand on
 * its floor and leave the foot as it is. As one mesh cut to the hull they were left out of a STEP file, and filled the
 * foot's hollow profile in its corners (issue #2792). Above the foot there must be room for the pocket, `pocketDepth`
 * deep, with a wall under it: a deeper one would leave the post and pierce the floor beside the foot.
 */
function magnetPostFoot(up: ManifoldSolid, column: ManifoldSolid, hull: ManifoldSolid, bottom: number, top: number, pocketDepth: number, created: { delete?: () => void }[]): number | null {
  const outside = keep(created, column.subtract(hull));
  if (outside.volume() < 0.01) return bottom;
  const outsideAbove = (z: number) => keep(created, outside.trimByPlane([0, 0, 1], z)).volume();
  // The lowest height above which nothing sticks out, halved down to a hundredth of a millimetre.
  let low = bottom;
  let high = top;
  while (high - low > 0.01) {
    const middle = (low + high) / 2;
    if (outsideAbove(middle) < 0.001) high = middle;
    else low = middle;
  }
  const foot = high + POST_FOOT_CLEARANCE;
  if (foot + pocketDepth + MAGNET_WALL > top) return null;
  const slice = keep(created, keep(created, column.trimByPlane([0, 0, 1], foot)).trimByPlane([0, 0, -1], -(foot + POST_FOOT_CLEARANCE)));
  return keep(created, slice.subtract(up)).volume() < 0.001 ? foot : null;
}

/**
 * A pocket for a magnet in the body, in the scene's frame: a hole cylinder of this diameter whose bottom lies at
 * `elevation`. With `hex` a hexagon prism of this width across its flat sides, turned by `rotation` degrees.
 */
export type MagnetPocket = { x: number; z: number; elevation: number; height: number; diameter: number; hex?: { rotation: number } };

/**
 * A piece of a post, in the scene's frame, as a shape the CAD kernel knows exactly: the cylinder round a pocket, or the
 * box from it to its corner, turned by `rotation` degrees about the vertical.
 */
export type MagnetPostPart = { kind: "cylinder" | "box"; x: number; z: number; elevation: number; height: number; width: number; depth: number; rotation: number };

/**
 * With magnets: the pockets the body needs, and its posts - as exact pieces (`postParts`) where a cylinder and a box
 * fill each corner within the body, from its bottom or from its floor above a foot that draws in (magnetPostFoot), or
 * else as one mesh (`posts`) cut to the body's hull, for a tapering pot or an inner corner.
 */
export type LidMagnets = { posts: ManifoldSolid | null; postParts: MagnetPostPart[]; pockets: MagnetPocket[] };

/**
 * With a hinge: the body's knuckles with their slope (to be grouped with it), a pin printed apart if asked for, lying
 * beside the lid, both in the scene's frame, and how many knuckles the hinge has. With end plugs, the two plugs lying
 * beside the lid too, and how long the pin is between them; without them, where the end knuckles fill rounded corners,
 * how long the pin is within its hole (`pinLength`, otherwise null: the hinge's length less a millimetre). A hinge
 * without a pin has the sizes of its dots (`dots`).
 */
export type LidHinge = { knuckles: ManifoldSolid; pin: ManifoldSolid | null; count: number; cuts: ManifoldSolid | null; style: LidHingeStyle; plugs: ManifoldSolid | null; pinLength: number | null; dots?: LidHingeDots };

/** With click bumps: how many the lid has, and the dimples for them as one solid to cut out of the body, in the scene's frame. */
export type LidClickBumps = { count: number; dimples: ManifoldSolid };

/** With a handle: which, and for a finger notch the recess to cut out of the body, in the scene's frame. */
export type LidHandleResult = { style: Exclude<LidHandle, "none">; notch: ManifoldSolid | null };

/**
 * A screw lid's: the thread on the body (to be grouped with it, in the scene's frame), its pitch, turns and depth, and
 * how wide the cap is across, in mm; which thread it is, and for a standard's cap made alone (no thread, `capOnly`) why.
 * A screw-in lid's (`inside`) the same, with the thread inside the body's opening, how wide the plug is across its
 * thread, and whether the plug is a ring (`hollow`); a cap never is.
 * `rimRounding` is how far down a rounded or chamfered rim reaches, 0 for a square one: the thread sits that much lower, on the
 * straight wall, and the cap reaches that much further down (Discussion #1426).
 * With `flushBase`, the thread comes with the ring that widens the body below the cap to the cap's width, one solid
 * (Discussion #2148). A screw-in lid open through (Discussion #2519) has `openThrough`, how wide its hole is across.
 */
export type LidScrew = { thread: ManifoldSolid | null; pitch: number; turns: number; depth: number; diameter: number; standard: LidThreadStandard; capOnly: LidCapOnly | null; inside: boolean; hollow: boolean; rimRounding: number; flushBase?: boolean; openThrough?: number };

/**
 * A bayonet lid's: the lugs for the body (one solid, to be grouped with it, in the scene's frame), how many, how far the
 * cap turns to lock in degrees, how far a lug stands out and how wide it is, and how wide the cap is across, in mm;
 * `rimRounding` as for a screw lid. With its lugs `inside` the opening, `diameter` is how wide the plug is across, and
 * `hollow` whether it is a ring; a cap never is.
 */
export type LidBayonet = { lugs: ManifoldSolid; count: number; turn: number; height: number; width: number; diameter: number; inside: boolean; hollow: boolean; rimRounding: number };

/**
 * A slide-in lid's: the cut for the body (the grooves and where its wall is cut down, one solid to cut out of it, in the
 * scene's frame), the side the lid slides in through, how deep the grooves go into the walls and how thick the thinnest
 * of those is, in mm, and how many click bumps the lid has at the end it slides in with (`bumps`), how many walls its stops hold it at (`stops`) and
 * how many bumps those take (`stopBumps`); how far below the rim the lid's top sits, 0 without a
 * frame.
 */
export type LidSlide = { cuts: ManifoldSolid; side: LidHingeSide; depth: number; wall: number; bumps: number; stops: number; stopBumps: number; frame: number; slope?: number };

/**
 * With a tether: the tether itself, lying flat beside the cap, and the bead for the body, standing where it goes (to be
 * grouped with it), both in the scene's frame; how long its strap is, and how wide its rings are inside, the body's
 * (`neckRing`) and the cap's (`capRing`), in mm.
 */
export type LidTether = { part: ManifoldSolid; bead: ManifoldSolid; strap: number; neckRing: number; capRing: number };

/**
 * A flip-top's (part of the cap, nothing for the body): the opening across, the flap across at the plate's top, and the
 * strip that is its hinge, how wide, long and thick, in mm.
 */
export type LidFlipTop = { opening: number; flap: number; hingeWidth: number; hingeLength: number; hingeThickness: number };

/** With latches, the body's cheeks and pins (grouped with it, as a hinge's knuckles are), the clips beside the lid, and how many. */
/**
 * With latches, the body's cheeks and pins (or rails), the clips (or sliders) beside the lid, and how many; for sliders
 * `style` "slider", how far they slide, and where each slider's label goes (its middle on the slider's face, which lies on
 * the plate, in the scene's frame; its width and letter height).
 */
export type LidLatch = {
  /** The loose parts printed beside the lid (or the bolts in their tubes); none for snap hooks, which are part of the lid. */
  body: ManifoldSolid; clips?: ManifoldSolid; count: number; width: number; pin: number; style?: LidLatchStyle; travel?: number;
  /** For draw latches: how much the link gives when shut, mm. */
  clamp?: number;
  /** For snap hooks: the arm's free length in mm, from the nose to the barb. */
  arm?: number;
  /** For clips: printed in place on the lid's pins (`latchInPlace`) rather than beside the lid. */
  inPlace?: boolean;
  /** For sliders: where each label is cut into its slider as it lies, its room, and how far the slider lies turned about the up axis, in degrees (a box standing turned). */
  labels?: { point: [number, number, number]; width: number; height: number; turn?: number }[];
  /** For bolts: each label's right end on the body's wall and the wall's outward direction, in the scene's frame. */
  boltLabels?: { point: [number, number, number]; normal: [number, number, number]; height: number }[];
};

/**
 * `openings` is how many openings that go right through the body the lid leaves open (`throughOpenings`); the exact lid
 * closes them, so the mesh lid stays then.
 * `leaning` says that the lip or the rim follows a wall that leans (`leaningWalls` in `lidForSolid`): the exact lid, which
 * is upright, must not take this one's place.
 */
/**
 * A compartment's label on the lid as it lies beside the body: which compartment (`lidRooms` order) and its text, the
 * middle of the label on the lid's face (scene frame), how wide and how high (front to back) the room for it is, how
 * deep it is cut, and whether that face looks up as the lid lies (`up`) or lies on the plate, where the text is cut
 * mirrored front to back so it reads right once the lid is turned over. `turn`: how far the lid lies turned about the up
 * axis, in degrees (a box standing turned). `spin`: how far the label itself is turned on the lid as it lies, before
 * that, anticlockwise seen from above (`labelTurn`, the other way round in a face that lies on the plate). `size`: how
 * tall its capitals are asked to stand, in mm (`labelSize`; none for as large as the room allows); `spacing`: the room
 * between its letters, in per cent of their size (`labelSpacing`).
 */
export type LidLabel = { index: number; text: string; point: [number, number, number]; width: number; height: number; depth: number; up: boolean; turn?: number; spin?: number; size?: number; spacing?: number };

/**
 * With a gasket: the groove to cut out of the body, what thickens its wall round the rim (to be grouped with it, null for
 * a wall thick enough), and the ring lying beside the lid, all in the scene's frame; the ring's width and height and its
 * length along its middle, and how far the wall was thickened, in mm.
 */
export type LidGasket = { groove: ManifoldSolid; rim: ManifoldSolid | null; ring: ManifoldSolid; width: number; height: number; length: number; added: number };

/**
 * The move that takes the lid from where it lies to print to its place on the body as it closes it (Discussion #3069): a
 * turn and a shift in the scene's frame, a 4 by 4 matrix by columns. What is printed in place on the lid goes with it.
 */
export type LidClosed = readonly number[];

export type LidResult = { gasket?: LidGasket; lid: ManifoldSolid; lids?: number; labels?: LidLabel[]; rooms?: [number, number][]; leaning?: boolean; openings?: number; magnets?: LidMagnets; cornerScrews?: LidCornerScrews; hinge?: LidHinge; latch?: LidLatch; clickBumps?: LidClickBumps; handle?: LidHandleResult; screw?: LidScrew; bayonet?: LidBayonet; slide?: LidSlide; tether?: LidTether; flipTop?: LidFlipTop; grip?: LidGrip; closed?: LidClosed } | { error: LidError };

/** Where a lid cuts the body to find its top: just below the rim, so a rim that is a hair uneven still counts as the top. */
/**
 * The openings that go right through `up` (z up), top to bottom (Discussion #1988): the bore of a tube standing in a
 * round box, a slot through a tray's floor. Seen from above, they are the holes in the body's shadow, where there is no
 * material at any height; `open` is what is open at the rim, and only what of it goes through counts. Null where
 * nothing does, or where nothing else would be left for the lid to close: a pipe without a floor gets a plug as before.
 */
function throughOpenings(runtime: ManifoldToplevel, up: ManifoldSolid, open: CrossSection, created: { delete?: () => void }[]): { area: CrossSection; count: number } | null {
  const shadow = keep(created, up.project());
  const through = keep(created, keep(created, filled(runtime, shadow, created).subtract(shadow)).intersect(open));
  const pieces = through.decompose().map((piece) => keep(created, piece)).filter((piece) => piece.area() >= MIN_OPENING_AREA);
  if (!pieces.length) return null;
  const area = pieces.length === 1 ? pieces[0] : keep(created, runtime.CrossSection.union(pieces));
  if (keep(created, open.subtract(area)).area() < MIN_OPENING_AREA) return null;
  return { area, count: pieces.length };
}

function lidRimHeight(top: number, height: number) {
  return top - Math.min(0.3, height * 0.02);
}

/**
 * The top of `body` (in the scene's frame, y up) as a standard's screw lid measures it (`standardScrewPlan`), before the
 * lid is made (issue #1482): cut where `lidForSolid` cuts it, below the rim, its outline with the openings filled, and
 * `roundOutline` of that - how far it reaches from its middle at most (`outer`) and at least (`inner`) - or null when it
 * is not round. `lidNeckFit` of it says whether Make lid gives the body the neck's thread.
 */
export function lidTopRound(runtime: ManifoldToplevel, body: ManifoldSolid): { outer: number; inner: number } | null {
  const created: { delete?: () => void }[] = [];
  try {
    const up = keep(created, body.transform(SCENE_TO_UP));
    const box = up.boundingBox();
    const outline = filled(runtime, keep(created, up.slice(lidRimHeight(box.max[2], box.max[2] - box.min[2]))), created);
    const round = roundOutline(outline.toPolygons() as Point[][]);
    return round ? { outer: round.outer, inner: round.inner } : null;
  } finally {
    Array.from(new Set(created)).forEach((value) => value.delete?.());
  }
}

/**
 * The lid split over the dividers of a box with compartments (asked in the drucktipps3d.de forum: three compartments,
 * three lids, each with its hinge in its middle), or the one lid of `lidForStandingSolid` where it is not split. The
 * compartments of the row (`lidSplitColumns`) go to the lids as `lidSplitCounts` says, and the box is cut into a piece for
 * each lid in the middle of the divider between two of them, `MIN_LID_SPLIT_GAP` (or twice the gap) apart. Each piece
 * gets its own lid as a box of its own would: its plate over its share of the box, resting on its half of each divider,
 * its lip in its compartments, its hinge along its share of the side, its magnets, latches and handle. What goes onto
 * the body - knuckles, pockets and posts, latches, dimples - is put together; the lids and what prints loose beside them
 * lie in a row beside the box, as one lid with several parts. The knuckles of all the hinges are in one line, so one pin
 * goes through them all: a pin printed apart is one, as long as the row of hinges.
 * Only for a lid laid or pushed on (`lidSplitFits`) whose hinge, if any, is behind the side (a flush hinge's or a pivot
 * lid's pin goes in from an end of the side, which a piece in the middle has not), and without latches or finger notches
 * on the sides a lid is cut along: those would sit in a divider.
 */
function splitLidForStandingSolid(runtime: ManifoldToplevel, body: ManifoldSolid, given: LidOptions): LidResult {
  const options = normalizeLidOptions(given);
  if (options.split === "none") return lidForStandingSolid(runtime, body, given);
  if (!lidSplitFits(options)) return { error: { code: "splitType" } };
  // A gasket runs round the whole box's rim and does not go with split lids or double doors (`lidGasketFits`).
  if (options.gasket) return { error: { code: "gasketType" } };
  // Double doors swing open on their own hinges, one on each outer side, and meet in the middle, where there is no wall
  // for a latch or a finger notch on the side they open at: magnets keep them shut.
  const doors = options.split === "doors";
  // A cap's rim (alone or with a lip) would hang down on both sides of where the doors meet, into each other.
  if (doors && (options.type === "cap" || options.type === "both")) return { error: { code: "splitDoorsCap" } };
  if (doors && !options.hinge) return { error: { code: "splitDoorsHinge" } };
  if (options.hinge && options.hingeStyle !== "outside") return { error: { code: "splitHingeStyle" } };
  if (doors && (options.latches > 0 || options.handle !== "none")) return { error: { code: "splitDoorsSides" } };
  const alongX = lidSplitAlongX(options);
  // Without a hinge the lids are cut from the left to the right: latches on the left and right sides, and finger notches
  // on every side, would go into a divider.
  if (!options.hinge && (options.latchSides > 0 || (options.handle === "notch" && options.notches === 4))) return { error: { code: "splitSides" } };
  const created: { delete?: () => void }[] = [];
  const results: Exclude<LidResult, { error: LidError }>[] = [];
  try {
    const up = keep(created, body.transform(SCENE_TO_UP));
    const box = up.boundingBox();
    const top = box.max[2];
    const rim = lidRimHeight(top, top - box.min[2]);
    const section = keep(created, up.slice(rim));
    const outline = filled(runtime, section, created);
    const opening = keep(created, outline.subtract(section));
    // No opening: the one lid says why (or makes a flat one).
    if (opening.area() < MIN_OPENING_AREA) return lidForStandingSolid(runtime, body, given);
    const rooms = lidRooms(opening.toPolygons() as Point[][]);
    const columns = lidSplitColumns(rooms, alongX);
    if (doors) return doorLidsForStandingSolid(runtime, body, up, outline, opening, rooms, columns, options, alongX);
    const counts = lidSplitCounts(options, columns.length);
    const given_ = counts.reduce((sum, count) => sum + count, 0);
    if (given_ !== columns.length) return { error: { code: "splitCounts", columns: columns.length, given: given_ } };
    if (counts.length < 2) return lidForStandingSolid(runtime, body, { ...options, split: "none" });
    // Where each piece starts and ends along the row: in the middle of the divider between two lids, half the room
    // between the lids to each side; the outer ends past the box.
    const axis = alongX ? 0 : 1;
    const room = Math.max(MIN_LID_SPLIT_GAP, 2 * options.gap);
    const far = Math.max(box.max[0] - box.min[0], box.max[1] - box.min[1]) + 10;
    const ends: [number, number][] = [];
    let first = 0;
    counts.forEach((count, index) => {
      const last = first + count - 1;
      const before = index === 0 ? null : (columns[first - 1][1] + columns[first][0]) / 2;
      const after = index === counts.length - 1 ? null : (columns[last][1] + columns[last + 1][0]) / 2;
      // Columns run from the left to the right, or from the back (the larger y) to the front.
      const low = alongX ? before : after;
      const high = alongX ? after : before;
      ends.push([low === null ? box.min[axis] - far : low + room / 2, high === null ? box.max[axis] + far : high - room / 2]);
      first = last + 1;
    });
    // The labels go to the piece whose compartment they name, numbered there as that piece's own lid numbers them.
    const labelled = options.labelSide !== "none" && options.labels.some(Boolean) && lidLabelsFit(options);
    const outlineBounds = outline.bounds();
    const outlineMiddle: Point = [(outlineBounds.min[0] + outlineBounds.max[0]) / 2, (outlineBounds.min[1] + outlineBounds.max[1]) / 2];
    const owners: number[][] = [];
    for (const [low, high] of ends) {
      const min: [number, number, number] = [box.min[0] - 1, box.min[1] - 1, box.min[2] - 1];
      const max: [number, number, number] = [box.max[0] + 1, box.max[1] + 1, box.max[2] + 1];
      min[axis] = Math.max(min[axis], low);
      max[axis] = Math.min(max[axis], high);
      const cutter = keep(created, keep(created, runtime.Manifold.cube([max[0] - min[0], max[1] - min[1], max[2] - min[2]])).translate(min));
      let cut = keep(created, up.intersect(cutter));
      // At a cut the piece's rim is closed by its half of the divider. A box put together from parts that only touch
      // (a divider set against a wall, turned on the plate) can leave a hairline between them, which would leave the
      // piece's rim open there and the piece without an opening: a seam of SPLIT_SEAM along the cut, within the box's
      // outline and from just under the rim up, closes it. It lies in the divider, so it changes nothing else.
      for (const [at, inward] of [[low, 1], [high, -1]] as const) {
        if (at < box.min[axis] || at > box.max[axis]) continue;
        const from = inward > 0 ? at : at - SPLIT_SEAM;
        const across = alongX ? [box.min[1] - 1, box.max[1] + 1] : [box.min[0] - 1, box.max[0] + 1];
        const strip = alongX
          ? keep(created, keep(created, runtime.CrossSection.square([SPLIT_SEAM, across[1] - across[0]])).translate([from, across[0]]))
          : keep(created, keep(created, runtime.CrossSection.square([across[1] - across[0], SPLIT_SEAM])).translate([across[0], from]));
        const seam = keep(created, keep(created, keep(created, strip.intersect(outline)).extrude(top - rim + 1)).translate([0, 0, rim - 1]));
        cut = keep(created, cut.add(seam));
      }
      const piece = keep(created, cut.transform(UP_TO_SCENE));
      // The piece's compartments in its own lid's order, each with the box's compartment it is part of.
      let owner: number[] = [];
      let labels: string[] = [];
      if (labelled) {
        const strip = keep(created, keep(created, runtime.CrossSection.square([max[0] - min[0], max[1] - min[1]])).translate([min[0], min[1]]));
        const own = lidRooms(keep(created, opening.intersect(strip)).toPolygons() as Point[][]);
        owner = own.map((part) => rooms.findIndex((whole) => insideOutline([part.points], whole.centre) || insideOutline([whole.points], part.centre)));
        labels = owner.map((index) => (index >= 0 ? options.labels[index] ?? "" : ""));
      }
      owners.push(owner);
      // The piece's click bumps go into the whole divider at its cut, not just the half the piece has of it: they keep to
      // the whole box's outline, and clear of what is open beyond the piece's cuts, the other lids' compartments.
      const footprint = keep(created, keep(created, runtime.CrossSection.square([max[0] - min[0], max[1] - min[1]])).translate([min[0], min[1]]));
      const beyond = keep(created, opening.subtract(footprint));
      const result = lidForStandingSolid(runtime, piece, { ...options, split: "none", splitCounts: [], labels, labelSide: labelled ? options.labelSide : "none" }, undefined, { outline, beyond, cut: { axis, low, high }, up });
      if ("error" in result) return result;
      results.push(result);
    }
    return splitLidsJoined(runtime, body, results, owners, alongX, labelled ? rooms.map((part): [number, number] => [part.centre[0] - outlineMiddle[0], -(part.centre[1] - outlineMiddle[1])]) : [], options.placeOnBox);
  } finally {
    // What the pieces' lids handed back is joined into new solids: none of it is handed on.
    results.forEach((result) => lidResultSolids(result).forEach((solid) => disposeManifold(solid)));
    Array.from(new Set(created)).forEach((value) => disposeManifold(value));
  }
}

/**
 * Double doors (`LidOptions.split` `doors`, Discussion #2907) for the box `body` (in the scene's frame), handed the box
 * turned up (`up`), its outline and opening at the rim, its compartments and their columns along the row as
 * `splitLidForStandingSolid` found them. The box is cut in two where `lidDoorsCut` says, the doors MIN_LID_SPLIT_GAP
 * (or twice the gap) apart, and each half gets its lid as a box of its own would, with the hinge on its outer side: the
 * left and the right, or the back and the front. Each door keeps its own pin, as the two hinges are not in one line.
 */
function doorLidsForStandingSolid(runtime: ManifoldToplevel, body: ManifoldSolid, up: ManifoldSolid, outline: CrossSection, opening: CrossSection, rooms: ReturnType<typeof lidRooms>, columns: [number, number][], options: LidOptions, alongX: boolean): LidResult {
  const created: { delete?: () => void }[] = [];
  const results: Exclude<LidResult, { error: LidError }>[] = [];
  try {
    const box = up.boundingBox();
    const top = box.max[2];
    const rim = lidRimHeight(top, top - box.min[2]);
    const axis = alongX ? 0 : 1;
    const bounds = outline.bounds();
    const cut = lidDoorsCut(columns, bounds.min[axis], bounds.max[axis]);
    const room = Math.max(MIN_LID_SPLIT_GAP, 2 * options.gap);
    const far = Math.max(box.max[0] - box.min[0], box.max[1] - box.min[1]) + 10;
    // The left door hinged on the left and the right one on the right; seen from above y runs to the back, so the
    // door with the smaller y is the front one, hinged at the front.
    const halves: { low: number; high: number; side: LidHingeSide }[] = [
      { low: box.min[axis] - far, high: cut - room / 2, side: alongX ? "left" : "front" },
      { low: cut + room / 2, high: box.max[axis] + far, side: alongX ? "right" : "back" },
    ];
    const labelled = options.labelSide !== "none" && options.labels.some(Boolean) && lidLabelsFit(options);
    const outlineMiddle: Point = [(bounds.min[0] + bounds.max[0]) / 2, (bounds.min[1] + bounds.max[1]) / 2];
    const seamLow = options.type === "flat" ? rim - 1 : Math.max(box.min[2], Math.min(rim - 1, top - options.depth - 1));
    const envelope = seamLow < rim - 1 - 1e-6 ? keep(created, up.hull()) : null;
    const wholeThrough = options.leaveOpenings ? throughOpenings(runtime, up, opening, created) : null;
    const acrossAll = alongX ? [box.min[1] - 1, box.max[1] + 1] : [box.min[0] - 1, box.max[0] + 1];
    const splitBandLow = cut - room / 2 - SPLIT_SEAM - 1e-3;
    const splitBandSpan = room + 2 * SPLIT_SEAM + 2e-3;
    const splitBand = wholeThrough
      ? (alongX
        ? keep(created, keep(created, runtime.CrossSection.square([splitBandSpan, acrossAll[1] - acrossAll[0]])).translate([splitBandLow, acrossAll[0]]))
        : keep(created, keep(created, runtime.CrossSection.square([acrossAll[1] - acrossAll[0], splitBandSpan])).translate([acrossAll[0], splitBandLow])))
      : null;
    // Only forward the uncut body's through-openings when one lies on the doors' split band, so door lids without a
    // split-line through-opening keep the exact per-half path unchanged.
    const splitThrough = wholeThrough && splitBand && keep(created, wholeThrough.area.intersect(splitBand)).area() > 1e-6 ? wholeThrough : null;
    const keptThrough: CrossSection[] = [];
    let droppedThrough = false;
    const owners: number[][] = [];
    for (const { low, high, side } of halves) {
      const min: [number, number, number] = [box.min[0] - 1, box.min[1] - 1, box.min[2] - 1];
      const max: [number, number, number] = [box.max[0] + 1, box.max[1] + 1, box.max[2] + 1];
      min[axis] = Math.max(min[axis], low);
      max[axis] = Math.min(max[axis], high);
      const cutter = keep(created, keep(created, runtime.Manifold.cube([max[0] - min[0], max[1] - min[1], max[2] - min[2]])).translate(min));
      let half = keep(created, up.intersect(cutter));
      // Its rim is closed along the cut by a seam, as a split lid's piece is (`splitLidForStandingSolid`): over the open
      // middle it is all the piece has there, so it reaches past `options.depth` (kept inside the body's hull on a
      // tapered wall), keeping the door's opening closed for `leaningWalls`, full lip depth, and click bumps.
      const at = side === "left" || side === "front" ? high : low;
      const from = side === "left" || side === "front" ? at - SPLIT_SEAM : at;
      const across = alongX ? [box.min[1] - 1, box.max[1] + 1] : [box.min[0] - 1, box.max[0] + 1];
      const strip = alongX
        ? keep(created, keep(created, runtime.CrossSection.square([SPLIT_SEAM, across[1] - across[0]])).translate([from, across[0]]))
        : keep(created, keep(created, runtime.CrossSection.square([across[1] - across[0], SPLIT_SEAM])).translate([across[0], from]));
      let seam = keep(created, keep(created, keep(created, strip.intersect(outline)).extrude(top - seamLow)).translate([0, 0, seamLow]));
      if (envelope) seam = keep(created, seam.intersect(envelope));
      half = keep(created, half.add(seam));
      const piece = keep(created, half.transform(UP_TO_SCENE));
      const footprint = keep(created, keep(created, runtime.CrossSection.square([max[0] - min[0], max[1] - min[1]])).translate([min[0], min[1]]));
      let owner: number[] = [];
      let labels: string[] = [];
      if (labelled) {
        const own = lidRooms(keep(created, opening.intersect(footprint)).toPolygons() as Point[][]);
        owner = own.map((part) => rooms.findIndex((whole) => insideOutline([part.points], whole.centre) || insideOutline([whole.points], part.centre)));
        labels = owner.map((index) => (index >= 0 ? options.labels[index] ?? "" : ""));
      }
      owners.push(owner);
      const beyond = keep(created, opening.subtract(footprint));
      let through: CrossSection | null | undefined;
      if (splitThrough) {
        const share = keep(created, splitThrough.area.intersect(footprint));
        if (share.area() > 1e-6) {
          // Extend the clip box to `cut` (still clear of the other door, room/2 past this door's split edge) so cutting
          // the through-opening out of the plate is never coplanar with the door's split face.
          const cutMin: [number, number] = [min[0], min[1]];
          const cutMax: [number, number] = [max[0], max[1]];
          if (side === "left" || side === "front") cutMax[axis] = cut;
          else cutMin[axis] = cut;
          const cutFootprint = keep(created, keep(created, runtime.CrossSection.square([cutMax[0] - cutMin[0], cutMax[1] - cutMin[1]])).translate(cutMin));
          const halfThrough = keep(created, splitThrough.area.intersect(cutFootprint));
          // Match throughOpenings(): do not leave a half with no remaining opening to close (e.g. a floorless compartment next to a thin divider).
          const halfOpening = keep(created, opening.intersect(footprint));
          if (keep(created, halfOpening.subtract(halfThrough)).area() < MIN_OPENING_AREA) {
            through = null;
            droppedThrough = true;
          } else {
            through = halfThrough;
            keptThrough.push(halfThrough);
          }
        } else {
          through = null;
        }
      }
      const result = lidForStandingSolid(
        runtime,
        piece,
        { ...options, split: "none", splitCounts: [], hingeSide: side, labels, labelSide: labelled ? options.labelSide : "none" },
        undefined,
        through !== undefined ? { outline, beyond, through } : { outline, beyond }
      );
      if ("error" in result) return result;
      results.push(result);
    }
    let totalOpenings: number | undefined;
    if (splitThrough) {
      if (!droppedThrough) {
        totalOpenings = splitThrough.count;
      } else if (keptThrough.length) {
        const keptArea = keptThrough.length === 1 ? keptThrough[0] : keep(created, runtime.CrossSection.union(keptThrough));
        totalOpenings = splitThrough.area.decompose().map((piece) => keep(created, piece))
          .filter((piece) => keep(created, piece.intersect(keptArea)).area() > 1e-6).length;
      } else {
        totalOpenings = 0;
      }
    }
    return splitLidsJoined(runtime, body, results, owners, alongX, labelled ? rooms.map((part): [number, number] => [part.centre[0] - outlineMiddle[0], -(part.centre[1] - outlineMiddle[1])]) : [], options.placeOnBox, true, totalOpenings);
  } finally {
    // What the pieces' lids handed back is joined into new solids: none of it is handed on.
    results.forEach((result) => lidResultSolids(result).forEach((solid) => disposeManifold(solid)));
    Array.from(new Set(created)).forEach((value) => disposeManifold(value));
  }
}

/** Every solid a lid's result hands back, to be let go of once it has been joined into others. */
function lidResultSolids(result: Exclude<LidResult, { error: LidError }>): ManifoldSolid[] {
  return [
    result.lid, result.magnets?.posts, result.hinge?.knuckles, result.hinge?.pin, result.hinge?.cuts, result.hinge?.plugs,
    result.latch?.body, result.latch?.clips, result.clickBumps?.dimples, result.handle?.notch, result.screw?.thread,
    result.bayonet?.lugs, result.slide?.cuts, result.tether?.part, result.tether?.bead, result.gasket?.groove, result.gasket?.rim, result.gasket?.ring,
  ].filter((solid): solid is ManifoldSolid => Boolean(solid));
}

/**
 * The lids of the pieces of a split box (`splitLidForStandingSolid`) as one lid's result: what goes onto the body put
 * together where it is, and the lids with what prints loose beside each (a pin, clips or sliders, clips printed on the
 * lid) laid in a row beside the box, LID_SPACING apart: from the left to the right beyond its right side, or, cut from
 * the back to the front, one behind the other along its right side, the row's middle at the box's. The pins printed
 * apart become one, as long as the row of hinges, lying in front of everything else. `owners` gives for each piece's
 * compartments the box's compartment (its labels' numbers), `rooms` the box's compartments' middles for a labelled lid.
 * With `placeOnBox` the lids lie as they close the box instead of in a row, so one move sets them all on it.
 * Nothing handed in is handed back: the caller lets go of the pieces' results.
 */
function splitLidsJoined(runtime: ManifoldToplevel, body: ManifoldSolid, results: readonly Exclude<LidResult, { error: LidError }>[], owners: readonly number[][], alongX: boolean, rooms: [number, number][], placeOnBox: boolean, doors = false, totalOpenings?: number): LidResult {
  const created: { delete?: () => void }[] = [];
  const handed = new Set<unknown>();
  const joined = (solids: readonly (ManifoldSolid | null | undefined)[]): ManifoldSolid | null => {
    const list = solids.filter((solid): solid is ManifoldSolid => Boolean(solid));
    if (!list.length) return null;
    return list.length === 1 ? list[0].translate([0, 0, 0]) : runtime.Manifold.union(list);
  };
  const hand = (solid: ManifoldSolid | null) => {
    if (solid) handed.add(solid);
    return solid;
  };
  try {
    const bodyBox = body.boundingBox();
    // In the scene: x to the right, z to the front. The lids' row runs along x, or along z one behind the other.
    const movable = (result: Exclude<LidResult, { error: LidError }>) => {
      const style = result.latch?.style;
      // Clips and sliders lie beside the lid (or on it, printed in place); bolts, bars, levers and hooks are on the box.
      const clipsLoose = Boolean(result.latch?.clips) && (style === undefined || style === "clip" || style === "slider");
      return [result.lid, ...(clipsLoose ? [result.latch!.clips!] : [])];
    };
    const spans = results.map((result) => {
      const boxes = movable(result).map((solid) => solid.boundingBox());
      const axis = alongX ? 0 : 2;
      return [Math.min(...boxes.map((part) => part.min[axis])), Math.max(...boxes.map((part) => part.max[axis]))] as [number, number];
    });
    const total = spans.reduce((sum, [low, high]) => sum + high - low, 0) + LID_SPACING * (spans.length - 1);
    // From the left to the right, beyond the box's right side; along z, from the back, the row's middle at the box's.
    let start = alongX ? bodyBox.max[0] + LID_SPACING : (bodyBox.min[2] + bodyBox.max[2]) / 2 - total / 2;
    const shifts = spans.map(([low, high]) => {
      const shift: [number, number, number] = alongX ? [start - low, 0, 0] : [0, 0, start - low];
      start += high - low + LID_SPACING;
      return shift;
    });
    const moved = (solid: ManifoldSolid, index: number) => keep(created, solid.translate(shifts[index]));
    // Set on the box (Discussion #3069), the lids are one body turned over with a single move, so they lie to one another
    // as they close the box, not in a row: each where the first one's move takes it onto its own piece of the box. What
    // prints loose beside them stays in its row.
    const closed = results[0].closed;
    const lidShifts = placeOnBox && closed && results.every((result) => result.closed)
      ? results.map((result): [number, number, number] => {
        const by = movesJoined(turnedBack([...closed.slice(0, 12), 0, 0, 0, 1]), shifted(...([12, 13, 14].map((at) => result.closed![at] - closed[at]) as [number, number, number])));
        return [by[12], by[13], by[14]];
      })
      : shifts;
    const withLid = (solid: ManifoldSolid, index: number) => keep(created, solid.translate(lidShifts[index]));
    const lid = hand(joined(results.map((result, index) => withLid(result.lid, index))))!;
    // Labels: on the lid, moved with it, numbered as the box's compartments are.
    const labels: LidLabel[] = results.flatMap((result, index) => (result.labels ?? []).map((label) => ({
      ...label,
      index: owners[index][label.index] ?? label.index,
      point: [label.point[0] + lidShifts[index][0], label.point[1] + lidShifts[index][1], label.point[2] + lidShifts[index][2]] as [number, number, number],
    })));
    let latch: LidLatch | undefined;
    const latched = results.filter((result) => result.latch);
    if (latched.length) {
      const sample = latched[0].latch!;
      const clipsLoose = sample.style === undefined || sample.style === "clip" || sample.style === "slider";
      const clips = joined(results.map((result, index) => (result.latch?.clips ? (result.latch.inPlace ? withLid(result.latch.clips, index) : clipsLoose ? moved(result.latch.clips, index) : result.latch.clips) : null)));
      const sliderLabels = results.flatMap((result, index) => (result.latch?.labels ?? []).map((spot) => ({
        ...spot,
        point: [spot.point[0] + shifts[index][0], spot.point[1] + shifts[index][1], spot.point[2] + shifts[index][2]] as [number, number, number],
      })));
      const boltLabels = results.flatMap((result) => result.latch?.boltLabels ?? []);
      const { body: _body, clips: _clips, ...measures } = sample;
      latch = {
        ...measures,
        body: hand(joined(latched.map((result) => result.latch!.body)))!,
        ...(clips ? { clips: hand(clips)! } : {}),
        count: latched.reduce((sum, result) => sum + result.latch!.count, 0),
        ...(sample.labels ? { labels: sliderLabels } : {}),
        ...(sample.boltLabels ? { boltLabels } : {}),
      };
    }
    let hinge: LidHinge | undefined;
    const hinged = results.filter((result) => result.hinge);
    if (hinged.length) {
      const knuckles = hand(joined(hinged.map((result) => result.hinge!.knuckles)))!;
      // One pin through the knuckles of all the lids: as long as the row of hinges, less a millimetre as the lid's own.
      let pin: ManifoldSolid | null = null;
      const sample = hinged.find((result) => result.hinge!.pin)?.hinge!.pin ?? null;
      if (sample && doors) {
        // Double doors' hinges are on sides across from each other: each keeps its own pin, the two lying side by side
        // in front of the lids and everything lying beside them.
        const laid = results.flatMap((result, index) => movable(result).map((solid) => moved(solid, index).boundingBox()));
        const front = Math.max(...laid.map((part) => part.max[2]));
        let left = Math.min(...laid.map((part) => part.min[0]));
        const pins: ManifoldSolid[] = [];
        for (const result of hinged) {
          const own = result.hinge!.pin;
          if (!own) continue;
          const ownBox = own.boundingBox();
          pins.push(keep(created, own.translate([left - ownBox.min[0], 0, front + PIN_SPACING - ownBox.min[2]])));
          left += ownBox.max[0] - ownBox.min[0] + PIN_SPACING;
        }
        pin = hand(joined(pins));
      } else if (sample) {
        const knuckleBox = knuckles.boundingBox();
        const axis = alongX ? 0 : 2;
        const length = knuckleBox.max[axis] - knuckleBox.min[axis] - 1;
        const pinBox = sample.boundingBox();
        // Laid along x, its flat on the plate, and drawn out to that length.
        const lying = pinBox.max[0] - pinBox.min[0] >= pinBox.max[2] - pinBox.min[2] ? sample : keep(created, sample.rotate([0, 90, 0]));
        const lyingBox = lying.boundingBox();
        const drawn = keep(created, keep(created, lying.translate([-lyingBox.min[0], 0, 0])).scale([length / Math.max(1e-9, lyingBox.max[0] - lyingBox.min[0]), 1, 1]));
        // In front of the lids and everything lying beside them.
        const laid = results.flatMap((result, index) => movable(result).map((solid) => moved(solid, index).boundingBox()));
        const front = Math.max(...laid.map((part) => part.max[2]));
        const left = Math.min(...laid.map((part) => part.min[0]));
        const drawnBox = drawn.boundingBox();
        pin = hand(drawn.translate([left - drawnBox.min[0], 0, front + PIN_SPACING - drawnBox.min[2]]));
      }
      const first = hinged[0].hinge!;
      hinge = {
        knuckles, pin, count: hinged.reduce((sum, result) => sum + result.hinge!.count, 0),
        cuts: hand(joined(hinged.map((result) => result.hinge!.cuts))), style: first.style, plugs: null, pinLength: null, ...(first.dots ? { dots: first.dots } : {}),
      };
    }
    const bumped = results.filter((result) => result.clickBumps);
    const clickBumps: LidClickBumps | undefined = bumped.length
      ? { count: bumped.reduce((sum, result) => sum + result.clickBumps!.count, 0), dimples: hand(joined(bumped.map((result) => result.clickBumps!.dimples)))! }
      : undefined;
    const handled = results.filter((result) => result.handle);
    const handle: LidHandleResult | undefined = handled.length
      ? { style: handled[0].handle!.style, notch: hand(joined(handled.map((result) => result.handle!.notch))) }
      : undefined;
    const withMagnets = results.filter((result) => result.magnets);
    // Posts as exact pieces where every piece's are; one mesh where any piece needed one.
    const meshPosts = withMagnets.some((result) => result.magnets!.posts);
    const magnets: LidMagnets | undefined = withMagnets.length
      ? {
        posts: meshPosts ? hand(joined(withMagnets.map((result) => result.magnets!.posts))) : null,
        postParts: withMagnets.flatMap((result) => result.magnets!.postParts),
        pockets: withMagnets.flatMap((result) => result.magnets!.pockets),
      }
      : undefined;
    const cornerScrews = results.find((result) => result.cornerScrews)?.cornerScrews;
    const openings = totalOpenings ?? results.reduce((sum, result) => sum + (result.openings ?? 0), 0);
    return {
      lid,
      ...(placeOnBox && closed ? { closed } : {}),
      lids: results.length,
      ...(labels.length ? { labels, rooms } : {}),
      ...(results.some((result) => result.leaning) ? { leaning: true } : {}),
      ...(openings ? { openings } : {}),
      ...(magnets ? { magnets } : {}),
      ...(cornerScrews ? { cornerScrews } : {}),
      ...(hinge ? { hinge } : {}),
      ...(latch ? { latch } : {}),
      ...(clickBumps ? { clickBumps } : {}),
      ...(handle ? { handle } : {}),
    };
  } catch (error) {
    handed.forEach((solid) => disposeManifold(solid));
    throw error;
  } finally {
    Array.from(new Set(created)).forEach((value) => {
      if (!handed.has(value)) disposeManifold(value);
    });
  }
}

/**
 * The lid for `body` (in the scene's frame, y up), lying turned over beside it: its plate on the workplane at the
 * height of the body's bottom, the lip or rim pointing up. With magnets, also the pockets the body needs, and the posts
 * for the corners where its wall is too thin to hold one (both in the scene's frame, where the body stands). With screws
 * in the corners, the same as `magnets` - the pockets are then the holes for the inserts or screws - and their measures
 * as `cornerScrews`. A screw
 * lid comes with the thread for the body, standing where it goes (a screw-in lid's in the body's opening), a bayonet lid with its lugs, a slide-in lid with the grooves and the cut wall to take out of the body; with a tether, also its
 * bead for the body, and the tether lying beside the cap.
 */
export function lidForSolid(runtime: ManifoldToplevel, body: ManifoldSolid, given: LidOptions): LidResult {
  const options = normalizeLidOptions(given);
  // A hinge, latches and a handle go along a side that runs across or front to back, magnets into corners between such
  // sides. A box set down turned on the plate has none: it is worked out turned back square, and everything made for it
  // turned as the box stands. A slide-in lid does so itself (`slideBoxTurn`).
  // Labels read along the box's own sides too.
  const labelled = options.labelSide !== "none" && options.labels.some(Boolean);
  // Only a lid laid or pushed on is split; a slide-in lid would not even get as far as the split.
  if (options.split !== "none" && !lidSplitFits(options)) return { error: { code: "splitType" } };
  // A split lid is cut along the box's own sides too.
  const turn = (options.hinge || options.latches > 0 || options.handle !== "none" || options.magnets || options.cornerScrews || labelled || options.split !== "none") && !lidSlides(options) ? lidBoxTurn(runtime, body) : 0;
  if (!turn) return lidSlides(options) ? slideLidForSolid(runtime, body, given) : splitLidForStandingSolid(runtime, body, given);
  const square = body.rotate([0, -turn, 0]);
  try {
    return lidTurned(splitLidForStandingSolid(runtime, square, given), turn);
  } finally {
    square.delete?.();
  }
}

/** How steep a rim a slide-in lid follows at most, in degrees from level (`slideLidForSolid`). */
export const SLIDE_MAX_SLOPE = 30;

/** Faces tilted less than this from level, in degrees, count as level when `rimSlope` looks for the rim. */
const RIM_SLOPE_LEAST = 0.5;

/** Faces tilted more than this from level, in degrees, are walls, not a rim, to `rimSlope`. */
const RIM_SLOPE_MOST = 60;

/**
 * The plane of a rim that slopes (a top cut off at an angle, Discussion #2089), from `up` (z up): the largest face
 * that looks up and is tilted between RIM_SLOPE_LEAST and RIM_SLOPE_MOST from level, taken as the faces of its mesh
 * that share one direction. `a` and `b` are how much the rim rises per mm along x and along y, `degrees` how steep it
 * is; null when there is no such face.
 */
export function rimSlope(up: ManifoldSolid): { a: number; b: number; degrees: number } | null {
  const mesh = up.getMesh();
  const at = (vertex: number) => {
    const offset = vertex * mesh.numProp;
    return [mesh.vertProperties[offset], mesh.vertProperties[offset + 1], mesh.vertProperties[offset + 2]];
  };
  const least = Math.cos((RIM_SLOPE_LEAST * Math.PI) / 180);
  const most = Math.cos((RIM_SLOPE_MOST * Math.PI) / 180);
  const faces = new Map<number, { area: number; normal: [number, number, number] }>();
  for (let index = 0; index + 2 < mesh.triVerts.length; index += 3) {
    const [p, q, r] = [at(mesh.triVerts[index]), at(mesh.triVerts[index + 1]), at(mesh.triVerts[index + 2])];
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const cross: [number, number, number] = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const twice = Math.hypot(...cross);
    if (twice < 1e-9) continue;
    const normal = cross.map((value) => value / twice) as [number, number, number];
    if (normal[2] >= least || normal[2] <= most) continue;
    // Triangles of one flat face share their direction, to within rounding.
    // The rounded direction as one number (each part -1000 ... 1000), not a text per triangle (Antigravity, 04.12.2026).
    const key = ((Math.round(normal[0] * 1000) + 1000) * 2001 + (Math.round(normal[1] * 1000) + 1000)) * 2001 + (Math.round(normal[2] * 1000) + 1000);
    const face = faces.get(key) ?? { area: 0, normal: [0, 0, 0] };
    face.area += twice / 2;
    face.normal = [face.normal[0] + cross[0], face.normal[1] + cross[1], face.normal[2] + cross[2]];
    faces.set(key, face);
  }
  let best: { area: number; normal: [number, number, number] } | null = null;
  faces.forEach((face) => {
    if (!best || face.area > best.area) best = face;
  });
  if (!best) return null;
  const [nx, ny, nz] = (best as { normal: [number, number, number] }).normal;
  const length = Math.hypot(nx, ny, nz);
  return { a: -nx / nz, b: -ny / nz, degrees: (Math.acos(nz / length) * 180) / Math.PI };
}

/** Sheared in the up frame (z up) by `a` and `b`: every point's height less `a` times its x and `b` times its y. */
function slopeShear(a: number, b: number): Mat4 {
  return [1, 0, -a, 0, 0, 1, -b, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

/** Turned so a face that rises `a` per mm along x and `b` along y (in the up frame, z up) lies level. */
function slopeLevelled(a: number, b: number): Mat4 {
  const length = Math.hypot(a, b, 1);
  const [nx, ny, nz] = [-a / length, -b / length, 1 / length];
  // Rodrigues' turn about the axis across the slope, n times up, by the slope's angle: n onto up.
  const [kx, ky] = [ny, -nx];
  const sine = Math.hypot(kx, ky);
  if (sine < 1e-12) return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const c = nz;
  const f = (1 - c) / (sine * sine);
  // Rows of I + K + K * K * f, with K the cross product with (kx, ky, 0).
  const r = [
    [1 - f * ky * ky, f * kx * ky, ky],
    [f * kx * ky, 1 - f * kx * kx, -kx],
    [-ky, kx, 1 - f * (kx * kx + ky * ky)],
  ];
  return [r[0][0], r[1][0], r[2][0], 0, r[0][1], r[1][1], r[2][1], 0, r[0][2], r[1][2], r[2][2], 0, 0, 0, 0, 1];
}

/**
 * A slide-in lid for `body` (scene frame), also on a rim that slopes (Discussion #2089): a box with its top cut off at
 * an angle. There the body is sheared, every point lowered by the rim's rise at its place, so the rim lies level and the
 * walls still stand upright; the lid is worked out for that as for any box, and everything is sheared back. The grooves
 * then run down the slope, parallel to the rim, and the lid slides along them: a shear keeps straight lines straight
 * and parallel ones parallel, so the lid that slid level slides along the slope just as well. Seen across the walls the
 * lid slides along, the grooves keep their shape exactly: a shear only lifts each slice across them. The lid is laid
 * with its top level to print, turned over as ever. Only up to SLIDE_MAX_SLOPE, beyond which the gaps measured square to
 * the slope get too small and the grooves' ends too steep to print.
 */
function slideLidForSolid(runtime: ManifoldToplevel, body: ManifoldSolid, given: LidOptions): LidResult {
  const level = lidForStandingSolid(runtime, body, given);
  if (!("error" in level) || level.error.code !== "rimNotLevel") return level;
  const created: { delete?: () => void }[] = [];
  try {
    const up = keep(created, body.transform(SCENE_TO_UP));
    const slope = rimSlope(up);
    if (!slope) return level;
    if (slope.degrees > SLIDE_MAX_SLOPE + 1e-6) return { error: { code: "slideSlopeSteep", most: SLIDE_MAX_SLOPE } };
    const sheared = keep(created, keep(created, up.transform(slopeShear(slope.a, slope.b))).transform(UP_TO_SCENE));
    const result = lidForStandingSolid(runtime, sheared, given, slope);
    if ("error" in result) return result.error.code === "rimNotLevel" ? level : result;
    if (!result.slide) return result;
    // The lid lies beside the body on the plate, where the sheared body's bottom was: lifted onto the body's own.
    const lift = body.boundingBox().min[1] - sheared.boundingBox().min[1];
    // The level lid and its cuts are the caller's only once handed back: should a step below fail, they are freed
    // here, with what was made from them so far (Antigravity round 25).
    const pending: { delete?: () => void }[] = [result.lid, result.slide.cuts];
    try {
      const lid = keep(pending, result.lid.translate([0, lift, 0]));
      // The cuts go into the body where it stands: sheared back.
      const back = keep(created, keep(created, result.slide.cuts.transform(SCENE_TO_UP)).transform(slopeShear(-slope.a, -slope.b)));
      const cuts = back.transform(UP_TO_SCENE);
      result.lid.delete?.();
      result.slide.cuts.delete?.();
      const closed = result.closed ? movesJoined(result.closed, shifted(0, -lift, 0)) : undefined;
      return { ...result, lid, ...(closed ? { closed } : {}), slide: { ...result.slide, cuts, slope: Math.round(slope.degrees * 10) / 10 } };
    } catch (error) {
      pending.forEach((value) => value.delete?.());
      throw error;
    }
  } finally {
    created.forEach((value) => value.delete?.());
  }
}

/** A box's outline fills at least this share of the smallest rectangle round it, rounded corners and all. */
const BOX_OUTLINE_SHARE = 0.9;

/**
 * How far `body` (in the scene's frame) stands turned about the up axis if its top is a box's, in degrees from -45 to
 * 45, anticlockwise seen from above (`slideBoxTurn` of its outline below the rim); 0 for a box standing square and for
 * what is no box seen from above: a round pot, a hexagon, an L.
 */
export function lidBoxTurn(runtime: ManifoldToplevel, body: ManifoldSolid): number {
  const created: { delete?: () => void }[] = [];
  try {
    const up = keep(created, body.transform(SCENE_TO_UP));
    const box = up.boundingBox();
    const outline = filled(runtime, keep(created, up.slice(lidRimHeight(box.max[2], box.max[2] - box.min[2]))), created);
    const polygons = outline.toPolygons() as Point[][];
    const turn = slideBoxTurn(polygons);
    if (!turn) return 0;
    const points = turnedByAngle(polygons, -turn).flat();
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const rectangle = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    return rectangle > 0 && outline.area() >= BOX_OUTLINE_SHARE * rectangle ? turn : 0;
  } finally {
    Array.from(new Set(created)).forEach((value) => value.delete?.());
  }
}

/** A lid made for a box turned back square, turned `degrees` about the up axis as the box stands: its solids, and every place and direction given with them. */
function lidTurned(result: LidResult, degrees: number): LidResult {
  if ("error" in result) return result;
  const cos = Math.cos((degrees * Math.PI) / 180);
  const sin = Math.sin((degrees * Math.PI) / 180);
  const { lid, labels, magnets, hinge, latch, clickBumps, handle, screw, bayonet, slide, tether, gasket, closed, ...rest } = result;
  // Every solid is turned before any is handed on: if one fails, those turned and those still to turn are freed, none left behind.
  const given = [lid, magnets?.posts, hinge?.knuckles, hinge?.pin, hinge?.cuts, hinge?.plugs, latch?.body, latch?.clips, clickBumps?.dimples, handle?.notch, screw?.thread, bayonet?.lugs, slide?.cuts, tether?.part, tether?.bead, gasket?.groove, gasket?.rim, gasket?.ring]
    .filter((value): value is ManifoldSolid => Boolean(value));
  const turnedOf = new Map<ManifoldSolid, ManifoldSolid>();
  try {
    for (const value of given) if (!turnedOf.has(value)) turnedOf.set(value, value.rotate([0, degrees, 0]));
  } catch (error) {
    turnedOf.forEach((turned) => disposeManifold(turned));
    throw error;
  } finally {
    new Set(given).forEach((value) => disposeManifold(value));
  }
  const solid = <T extends ManifoldSolid | null>(value: T): T => (value ? (turnedOf.get(value) as T) : value);
  const place = <T extends { x: number; z: number }>(value: T): T => ({ ...value, x: value.x * cos + value.z * sin, z: -value.x * sin + value.z * cos });
  const point = ([x, y, z]: [number, number, number]): [number, number, number] => [x * cos + z * sin, y, -x * sin + z * cos];
  // Turned back square, closed there, and turned as the box stands again.
  const standing = [cos, 0, -sin, 0, 0, 1, 0, 0, sin, 0, cos, 0, 0, 0, 0, 1];
  return {
    ...rest,
    ...(closed ? { closed: movesJoined(standing, closed, turnedBack(standing)) } : {}),
    lid: solid(lid),
    ...(labels ? { labels: labels.map((label) => ({ ...label, point: point(label.point), turn: (label.turn ?? 0) + degrees })) } : {}),
    ...(magnets ? { magnets: { posts: solid(magnets.posts), postParts: magnets.postParts.map((part) => ({ ...place(part), rotation: part.rotation + degrees })), pockets: magnets.pockets.map((pocket) => ({ ...place(pocket), ...(pocket.hex ? { hex: { rotation: pocket.hex.rotation + degrees } } : {}) })) } } : {}),
    ...(hinge ? { hinge: { ...hinge, knuckles: solid(hinge.knuckles), pin: solid(hinge.pin), cuts: solid(hinge.cuts), plugs: solid(hinge.plugs) } } : {}),
    ...(latch ? { latch: {
      ...latch, body: solid(latch.body), ...(latch.clips ? { clips: solid(latch.clips) } : {}),
      ...(latch.labels ? { labels: latch.labels.map((label) => ({ ...label, point: point(label.point), turn: (label.turn ?? 0) + degrees })) } : {}),
      ...(latch.boltLabels ? { boltLabels: latch.boltLabels.map((label) => ({ ...label, point: point(label.point), normal: point(label.normal) })) } : {}),
    } } : {}),
    ...(clickBumps ? { clickBumps: { ...clickBumps, dimples: solid(clickBumps.dimples) } } : {}),
    ...(handle ? { handle: { ...handle, notch: solid(handle.notch) } } : {}),
    ...(screw ? { screw: { ...screw, thread: solid(screw.thread) } } : {}),
    ...(bayonet ? { bayonet: { ...bayonet, lugs: solid(bayonet.lugs) } } : {}),
    ...(slide ? { slide: { ...slide, cuts: solid(slide.cuts) } } : {}),
    ...(tether ? { tether: { ...tether, part: solid(tether.part), bead: solid(tether.bead) } } : {}),
    ...(gasket ? { gasket: { ...gasket, groove: solid(gasket.groove), rim: solid(gasket.rim), ring: solid(gasket.ring) } } : {}),
  };
}

/** How many heights `rimSlopes` cuts the body at, evenly between its floor and its top. */
const RIM_SLOPE_LEVELS = 8;

/** How much of a lower cut's outline the outline at a rim that slopes covers at most (`rimSlopes`). */
const RIM_SLOPE_SHARE = 0.9;

/**
 * Whether a body with no opening at its rim is open lower down under a rim that slopes: a top cut off at an angle
 * (Discussions #1544 and #2089). It is cut at heights from near the floor to near the top; it slopes when one cut has
 * an opening and its outline is clearly larger than the outline at the rim (`rimArea`), as where the cut-off top
 * takes part of the wall away. One cut halfway up missed a rim whose low end lies below that height (Discussion #2089):
 * there the wall is cut through and the cut has no opening. A body hollowed closed has openings in its cuts too, but its
 * outline at the rim is as large as theirs: it has no opening at the top, not a sloping rim.
 */
function rimSlopes(runtime: ManifoldToplevel, up: ManifoldSolid, bottom: number, height: number, rimArea: number, created: { delete?: () => void }[]) {
  for (let level = 1; level < RIM_SLOPE_LEVELS; level++) {
    const section = keep(created, up.slice(bottom + (height * level) / RIM_SLOPE_LEVELS));
    const outline = filled(runtime, section, created);
    const open = keep(created, outline.subtract(section)).area() >= MIN_OPENING_AREA;
    if (open && rimArea < RIM_SLOPE_SHARE * outline.area()) return true;
  }
  return false;
}

/**
 * A rim with no opening that is the walls of a body open at a side (#2287), as a box hollowed with its top and front
 * open has: it covers clearly less than its convex hull (under OPEN_SIDE_SHARE of it), and nothing of it is left once
 * it is taken in by OPEN_SIDE_WALL_SHARE of the hull's smaller side, so it is all walls. A solid top that only has a
 * notch or a step keeps something, and a solid one fills its hull.
 */
function rimOpenAtSide(rim: CrossSection, created: { delete?: () => void }[]) {
  const hull = keep(created, rim.hull());
  if (rim.area() >= OPEN_SIDE_SHARE * hull.area()) return false;
  const { min, max } = hull.bounds();
  const walls = OPEN_SIDE_WALL_SHARE * Math.min(max[0] - min[0], max[1] - min[1]);
  return keep(created, rim.offset(-walls, "Miter")).area() < MIN_OPENING_AREA;
}

/**
 * `lidForSolid` for a body as it stands: a box's sides run across and front to back. With `slope`, the body is a box with
 * a rim that slopes, sheared level (`slideLidForSolid`), and `tilt` that rim's rise per mm along x and y: the lid is
 * sheared back by it before it is laid down to print.
 * With `whole`, the body is one piece of a box split for several lids (`splitLidForStandingSolid`): `outline` is that
 * box's outline at the rim (z up) and `beyond` what is open of it outside the piece, the other lids' compartments. The
 * click bumps then reach into the dividers the piece was cut through as far as into any other wall, the dimples of the
 * lid on the other side kept apart from its own.
 */
function lidForStandingSolid(runtime: ManifoldToplevel, body: ManifoldSolid, given: LidOptions, tilt?: { a: number; b: number }, whole?: LidWhole): LidResult {
  const seen: LidSeen = { axis: null, buried: 0 };
  const usual = lidByWalls(runtime, body, given, tilt, whole, false, seen);
  if ("error" in usual || tilt || !lidMayFollowWalls(given)) return usual;
  const made: Exclude<LidResult, { error: LidError }>[] = [usual];
  let kept: LidResult | null = null;
  try {
    const before = lidFit(body, usual, seen);
    if (lidFits(before)) return (kept = usual);
    const seenThen: LidSeen = { axis: null, buried: 0 };
    const followed = lidByWalls(runtime, body, given, tilt, whole, true, seenThen);
    // Said where the lid could not close; one that only grazes the wall is made as it always was.
    if ("error" in followed) return (kept = before.closed + before.open > LID_GRAZES ? followed : usual);
    made.push(followed);
    return (kept = lidFitsBetter(lidFit(body, followed, seenThen), before) ? followed : usual);
  } catch (error) {
    kept = null;
    if (noteManifoldFault(error)) throw error;
    return { error: { code: "kernel", message: error instanceof Error ? error.message : String(error ?? "") } };
  } finally {
    made.filter((result) => result !== kept).forEach((result) => lidResultSolids(result).forEach((solid) => disposeManifold(solid)));
  }
}

/** The box a piece was cut from (`splitLidForStandingSolid`): `cut` is where the piece lies between its cuts, `up` the whole box, z up. */
type LidWhole = { outline: CrossSection; beyond: CrossSection; through?: CrossSection | null; cut?: { axis: 0 | 1; low: number; high: number }; up?: ManifoldSolid };

/** What `lidByWalls` tells besides its lid: the hinge's axis (z up, turned by `turn`), and how much of the latches' part on the body is sunk in a wall that stands out, 0 to 1. */
type LidSeen = { axis: { y: number; z: number; turn: number } | null; buried: number };
type LidFit = { loose: number; closed: number; open: number; buried: number };

/** A lid that runs into the body by no more than this, in mm³, closes all the same: a graze a print gives way to. */
const LID_GRAZES = 1;
/** Latches whose part on the body is sunk in the wall by more than this share cannot be worked. */
const LID_LATCH_SUNK = 0.3;

/** Whether a lid has parts beside the body's wall, or a foot far down its opening, that a wall which is not upright can be in the way of. */
function lidMayFollowWalls(given: LidOptions) {
  const options = normalizeLidOptions(given);
  return options.hinge || options.latches > 0 || options.type === "cap" || options.type === "both" || (options.type === "plug" && options.stackTop);
}

/** How a lid fits its body: parts of either that hang loose, and what of the lid lies in the body closed and as it opens, in mm³. */
function lidFit(body: ManifoldSolid, result: Exclude<LidResult, { error: LidError }>, seen: LidSeen): LidFit {
  const created: { delete?: () => void }[] = [];
  const pieces = (solid: ManifoldSolid) => solid.decompose().map((piece) => keep(created, piece)).length;
  const shared = (a: ManifoldSolid, b: ManifoldSolid) => keep(created, a.intersect(b)).volume();
  try {
    let still = body;
    if (result.hinge) still = keep(created, still.add(result.hinge.knuckles));
    if (result.hinge?.cuts) still = keep(created, still.subtract(result.hinge.cuts));
    // Without the latches: a barb or a slider is meant to hold the lid as it opens.
    const free = still;
    if (result.latch) still = keep(created, still.add(result.latch.body));
    if (result.handle?.notch) still = keep(created, still.subtract(result.handle.notch));
    if (result.clickBumps) still = keep(created, still.subtract(result.clickBumps.dimples));
    const lid = result.closed ? keep(created, result.lid.transform(result.closed as unknown as Parameters<ManifoldSolid["transform"]>[0])) : result.lid;
    const loose = Math.max(0, pieces(still) - pieces(body)) + Math.max(0, pieces(lid) - 1);
    let closed = shared(lid, still);
    const { latch } = result;
    if (latch?.clips && (latch.inPlace || ["bolt", "hook", "turn", "draw"].includes(latch.style ?? ""))) {
      const met = shared(latch.inPlace && result.closed ? keep(created, latch.clips.transform(result.closed as unknown as Parameters<ManifoldSolid["transform"]>[0])) : latch.clips, still);
      // A draw latch's break-off tabs reach into its lever on purpose (#3166).
      closed += latch.style === "draw" ? Math.max(0, met - DRAW_LATCH_TABS_OVERLAP * latch.count) : met;
    }
    let open = 0;
    const { axis } = seen;
    if (axis) {
      const standing = (solid: ManifoldSolid) => keep(created, keep(created, keep(created, solid.transform(SCENE_TO_UP)).rotate([0, 0, axis.turn])).translate([0, -axis.y, -axis.z]));
      const [turning, wall] = [standing(lid), standing(free)];
      // Click bumps are meant to rub on the wall as the lid starts to open.
      for (const angle of result.clickBumps ? [45, 90] : [2, 15, 45, 90]) open = Math.max(open, shared(keep(created, turning.rotate([-angle, 0, 0])), wall));
    } else if (!result.clickBumps) {
      for (const lift of [1, 4, 8]) open = Math.max(open, shared(keep(created, lid.translate([0, lift, 0])), free));
    }
    return { loose, closed, open, buried: seen.buried };
  } finally {
    Array.from(new Set(created)).forEach((value) => value.delete?.());
  }
}

function lidFits(fit: LidFit) {
  return fit.loose === 0 && fit.closed < 0.02 && fit.open < 0.05 && fit.buried <= LID_LATCH_SUNK;
}

function lidFitsBetter(now: LidFit, before: LidFit) {
  const sunk = (fit: LidFit) => (fit.buried > LID_LATCH_SUNK ? 1 : 0);
  const [met, metBefore] = [now.closed + now.open, before.closed + before.open];
  if (now.loose > before.loose || sunk(now) > sunk(before)) return false;
  return met < metBefore - 0.01 || (met <= metBefore + 0.02 && (now.loose < before.loose || sunk(now) < sunk(before)));
}

/**
 * The lid itself (`lidForStandingSolid`). `follow`: hinge, latches, foot and finger notches go by the wall as it stands
 * beside them, not by the rim alone - for a lid that did not fit the usual way, so one that fits stays as it always was.
 */
function lidByWalls(runtime: ManifoldToplevel, body: ManifoldSolid, given: LidOptions, tilt: { a: number; b: number } | undefined, whole: LidWhole | undefined, follow: boolean, seen: LidSeen): LidResult {
  const created: { delete?: () => void }[] = [];
  // What is handed back is not deleted with the rest.
  const handed = new Set<unknown>();
  try {
    const options = normalizeLidOptions(given);
    const up = keep(created, body.transform(SCENE_TO_UP));
    const box = up.boundingBox();
    const top = box.max[2];
    const height = top - box.min[2];
    const rim = lidRimHeight(top, height);
    let section = keep(created, up.slice(rim));
    const outline = filled(runtime, section, created);
    let opening = keep(created, outline.subtract(section));
    const hasOpening = opening.area() >= MIN_OPENING_AREA;
    // The compartments as the panel numbers them (`lidRoomsForShapes`), before anything is added in the corners
    // or an opening right through the body is taken out of the opening.
    const rooms = hasOpening && options.labelSide !== "none" ? lidRooms(opening.toPolygons() as Point[][]) : [];
    const outlineBounds = outline.bounds();
    const outlineMiddle: Point = [(outlineBounds.min[0] + outlineBounds.max[0]) / 2, (outlineBounds.min[1] + outlineBounds.max[1]) / 2];
    // An opening right through the body is left open (Discussion #1988): the lip goes into the rest, and the same
    // opening is cut through the lid at the end.
    let through = options.leaveOpenings && hasOpening
      ? (whole?.through !== undefined
        ? (whole.through ? { area: whole.through, count: whole.through.decompose().map((piece) => keep(created, piece)).length } : null)
        : throughOpenings(runtime, up, opening, created))
      : null;
    if (through) opening = keep(created, opening.subtract(through.area));
    // A standard's cap is made to the standard whatever the body: a stand-in for a bottle from the shop may be solid.
    const standardCap = options.type === "screw" && options.threadStandard !== "own";
    if (options.type !== "flat" && !hasOpening && !standardCap) {
      // Open lower down, under a rim that slopes (a top cut off at an angle, Discussion #1544): a lid follows a level rim.
      if (rimSlopes(runtime, up, box.min[2], height, outline.area(), created)) return { error: { code: "rimNotLevel" } };
      return { error: { code: rimOpenAtSide(outline, created) ? "sideOpen" : "notOpen" } };
    }
    // A screw lid's rim and a screw-in lid's plug reach down as far as their thread does, a bayonet's by its own depth, not by `depth`; a slide-in lid has neither lip nor rim.
    if (options.type !== "flat" && options.type !== "screw" && options.type !== "screwIn" && !lidIsBayonet(options) && !lidSlides(options) && options.depth >= height) return { error: { code: "tooShallow" } };
    // A screw lid holds by its thread alone, screwed on or in, and a bayonet lid by its lugs, all turned to close.
    if (!lidTakesExtras(options) && (options.magnets || options.cornerScrews || options.hinge || options.clickBumps || options.handle !== "none")) return { error: { code: lidIsBayonet(options) ? "bayonetExtras" : "screwExtras" } };
    // A slide-in lid holds in its grooves and slides out: no rim under its plate for magnets, nor a side to hinge on.
    if (!lidTakesMagnets(options) && lidTakesExtras(options) && (options.magnets || options.cornerScrews || options.hinge)) return { error: { code: "slideExtras" } };
    // Screws go where the magnets would: the corners hold one or the other.
    if (options.cornerScrews && options.magnets) return { error: { code: "cornerScrewsMagnets" } };
    // Four screws hold the lid down all round: it does not swing open on a hinge. Two on the side it opens at do, with
    // the hinge outside the back wall (Discussion #2329); a flush hinge or a pivot lid sits where their posts would be.
    if (options.cornerScrews && options.hinge && (!options.twoCorners || options.hingeStyle !== "outside")) return { error: { code: "cornerScrewsHinge" } };
    // A tether keeps a cap that is turned off the body.
    if (options.tether && !lidTetherFits(options)) return { error: { code: "tetherType" } };
    // A flush base widens the body below a screw cap; a tether's ring needs the body there narrower than the cap.
    if (options.flushBase && !lidFlushBaseFits(options)) return { error: { code: "flushBaseType" } };
    if (options.flushBase && options.tether) return { error: { code: "flushBaseTether" } };
    // A tether's collar stands on the cap's top rim, so that stays square.
    if (options.tether) options.topEdge = "square";
    // Only a screw-in lid's plug is a ring whose hole can go on through the plate.
    if (options.openThrough && !lidOpenThroughFits(options)) return { error: { code: "openThroughType" } };
    // A flip-top's flap opens in a cap that stays on.
    if (options.flipTop && !lidFlipTopFits(options)) return { error: { code: "flipTopType" } };
    // Finger notches go round a cap that is turned by hand, and not where a tether's collar or a stacking foot is.
    if (options.gripNotches > 0 && !lidGripFits(options)) return { error: { code: "gripType" } };
    if (options.hinge && !LID_HINGE_TYPES.includes(options.type)) return { error: { code: "hingeLidType" } };
    // A gasket's groove is in a rim that the lid's plate lies on, round an opening.
    if (options.gasket && !lidGasketFits(options)) return { error: { code: lidGasketFits({ ...options, hingeDots: false }) ? "gasketDots" : "gasketType" } };
    if (options.gasket && !hasOpening) return { error: { code: "notOpen" } };
    // A flush hinge's slots and a pivot lid's pins go where magnets' pockets would sit, in the corners. The two corners
    // opposite a flush hinge stay clear of it, so magnets go there (Discussion #3093); a pivot lid lies in the opening,
    // with none of its plate over the rim for a magnet to face.
    const style: LidHingeStyle = options.hinge ? options.hingeStyle : "outside";
    if (options.magnets && (style === "pivot" || (style === "flush" && !options.twoCorners))) return { error: { code: "hingeStyleMagnets" } };
    // Click bumps stand on a lip or a rim; a pivot lid lies in the opening, with no edge for a tab or a finger to take.
    if (options.clickBumps && !lidClickBumpsFit(options)) return { error: { code: "clickBumpsNoLip" } };
    if (options.handle !== "none" && !lidHandleFits(options)) return { error: { code: "handlePivot" } };
    // Latches need the lid's plate over the body's wall, and a handle would sit where they go.
    if (options.latches > 0 && (!lidLatchesFit(options) || (options.hinge && options.hingeStyle === "pivot"))) return { error: { code: "latchLidType" } };
    if (options.latches > 0 && options.handle !== "none") return { error: { code: "latchHandle" } };
    // A stacking top (variant A of stacking, the way Gridfinity bins stack): the lid prints upright as it closes, its lip
    // a solid foot with a small chamfer at the bottom, widening at 45 degrees above the rim to the body's outline, the
    // plate over that, and on the plate a rim like the body's round a tray the next box's foot goes into. With a hinge, the
    // lid is as tall as the knuckles need for a 45 degree slope from its back face, so they print without support.
    const stackTop = options.stackTop;
    if (stackTop && (!lidStackTopFits(options) || !hasOpening || (options.hinge && (options.hingeStyle !== "outside" || options.type === "cap")))) return { error: { code: "stackTopType" } };
    if (stackTop && (options.magnets || options.cornerScrews || options.clickBumps || options.handle !== "none" || options.tether || options.flipTop)) return { error: { code: "stackTopExtras" } };
    // A slider's nose hangs from the lid's plate as it prints turned over; a stacking lid prints upright.
    if (stackTop && options.latches > 0 && options.latchStyle !== "clip") return { error: { code: "sliderStackTop" } };
    // The tray's rim stands on the cap's top edge, so that stays square.
    if (stackTop) options.topEdge = "square";
    // The plug's own foot widens over the rim into the plate; without the foot the lid is the plain plug with a tray on it.
    const flaredPlug = stackTop && options.type === "plug" && !options.stackNoFoot;
    let flareHeight = 0;
    let lidTop = top + options.thickness;
    let stackOpening = opening;
    if (follow && flaredPlug && hasOpening) {
      const low = top - options.depth;
      const steps = Math.max(1, Math.min(LEAN_MAX_STEPS, Math.ceil((rim - low) / LEAN_STEP)));
      let free = opening;
      for (let index = 1; index <= steps; index += 1) {
        const z = rim - ((rim - low) * index) / steps;
        // Only what stands into the opening is taken off: a window in the wall or a slot does not narrow it.
        free = keep(created, free.subtract(keep(created, up.slice(z))));
      }
      if (keep(created, opening.subtract(keep(created, free.offset(LEAN_MIN, "Round", 2, 48)))).area() > 1e-3) {
        stackOpening = free;
      }
    }
    if (flaredPlug) {
      const lip = keep(created, stackOpening.offset(-options.gap, "Round", 2, 48));
      if (lip.area() < MIN_OPENING_AREA) return { error: { code: "tooSmall" } };
      // Grown with mitred corners, so a square corner is reached when the sides are, not a wall's width later.
      while (keep(created, outline.subtract(keep(created, lip.offset(flareHeight, "Miter", 2, 48)))).area() > 1e-3) {
        flareHeight += STACK_TOP_STEP;
        if (flareHeight > 30) return { error: { code: "tooSmall" } };
      }
    }
    if (stackTop) {
      const plateTop = top + flareHeight + options.thickness;
      lidTop = plateTop + DEFAULT_SHELL_STACK_HEIGHT;
      if (options.latches > 0) {
        // The latches' cheeks on the lid grow out of its face at 45 degrees as it prints upright, so its pin sits that
        // high; the lid is as tall as the cheeks round it.
        const measures = lidLatchMeasures(options.latchWidth, options.latchGrip);
        lidTop = Math.max(lidTop, stackLatchPin(measures, top, flareHeight, options.thickness) + measures.cheekRadius);
      }
      if (options.hinge) {
        const radius = lidHingeHasDots(options) ? lidHingeDotRadius(options.hingeDotReach, options.hingeGap, options.hingePinPlay) : hingeKnuckleRadius(options);
        lidTop = Math.max(lidTop, top + flareHeight + radius + options.hingeGap + radius * Math.SQRT2 + radius + 0.05);
      }
    }
    const hingeOptions = stackTop ? { ...options, thickness: lidTop - top } : options;
    // A hinge on another side is worked out with that side turned to the back, and its pieces turned back after.
    const turn = HINGE_SIDE_TURN[options.hingeSide];
    const turnedOutline = turnedPolygons(outline.toPolygons() as Point[][], turn);
    const turnedOpening = hasOpening ? turnedPolygons(opening.toPolygons() as Point[][], turn) : [];
    const innerBack = turnedOpening.length ? Math.max(...turnedOpening.flat().map(([, y]) => y)) : undefined;
    // A flush hinge's wall thickened to the knuckles' depth (Discussion #2310): its inner face then lies where the
    // knuckles end, and the slope under them starts there instead of at a thinner wall.
    const wallFillFace = options.hinge && style === "flush" && options.hingeWallFill && hasOpening
      ? Math.max(...turnedOutline.flat().map(([, y]) => y)) - 2 * hingeKnuckleRadius(hingeOptions)
      : null;
    const hingeInner = wallFillFace === null || innerBack === undefined ? innerBack : Math.min(innerBack, wallFillFace);
    // A hinge without a pin turns on two dots, which click in from above only behind the side (Discussion #2924).
    if (options.hinge && options.hingeDots && style !== "outside") return { error: { code: "hingeDotsOutside" } };
    const onDots = lidHingeHasDots(options);
    const hingePlanAt = (bulge: number): ReturnType<typeof hingePlan> => (onDots ? dotHingePlan : hingePlan)(turnedOutline, hingeOptions, top, box.min[2], hingeInner, bulge, follow);
    let plan = options.hinge && style !== "pivot" ? hingePlanAt(0) : null;
    let capBulge = 0;
    if (plan && !("error" in plan) && style === "outside" && (options.type === "plug" || options.type === "flat" || (follow && options.type === "cap"))) {
      // On a box with a rounded top edge the knuckles hang below its top, where the wall already stands further out than
      // the outline the plate has: they sat in the wall and the lid did not close. Only where the lid's own knuckles do
      // run into the body: a leaning wall or a rib they clear leaves the hinge where it always was.
      const at = plan;
      const low = at.axisZ - at.radius - options.hingeGap;
      if (low < top - 0.01) {
        const turnedUp = turn ? keep(created, up.rotate([0, 0, turn])) : up;
        const beside = keep(created, keep(created, runtime.Manifold.cube([at.end - at.start, 4000, top - low])).translate([at.start, at.backY - 2000, low]));
        const wall = keep(created, turnedUp.intersect(beside));
        const bulge = wall.isEmpty() ? 0 : wall.boundingBox().max[1] - at.backY;
        if (options.type === "cap") {
          const out = options.gap + options.wall;
          const rimLow = Math.max(low, top - options.depth);
          const atRim = keep(created, turnedUp.intersect(keep(created, keep(created, runtime.Manifold.cube([at.end - at.start, 4000, top - rimLow])).translate([at.start, at.backY - 2000, rimLow]))));
          const rimBulge = atRim.isEmpty() ? 0 : atRim.boundingBox().max[1] - at.backY;
          if ((bulge > out + options.hingeGap - 0.05 || (!at.curved && rimBulge > out - 0.35) || (at.curved && bulge > options.gap)) && bulge <= MAX_HINGE_BULGE) {
            capBulge = bulge;
            plan = hingePlanAt(bulge);
          }
        } else if (bulge > options.hingeGap && bulge <= MAX_HINGE_BULGE) {
          const met = at.segments.filter((_, index) => index % 2).reduce((sum, [from, to]) => {
            const round = keep(created, keep(created, keep(created, runtime.Manifold.cylinder(to - from, at.radius, at.radius, HINGE_SIDES)).rotate([0, 90, 0])).translate([from, at.axisY, at.axisZ]));
            return sum + keep(created, wall.intersect(round)).volume();
          }, 0);
          if (met > 1e-3) {
            const moved = hingePlanAt(bulge);
            // Too low a box for the longer slope: said where the lid could not close, let be where it only grazes.
            if (!("error" in moved) || met > 1) plan = moved;
          }
        }
      }
    }
    if (plan && !("error" in plan) && plan.dots) {
      // The leaves that carry the dots stand clear of the wall all the way down to their roots, wherever it stands out
      // further than at the rim: joined to it, they would not bend.
      const at = plan;
      const root = at.axisZ - plan.dots.length;
      const turnedUp = turn ? keep(created, up.rotate([0, 0, turn])) : up;
      const wall = root < top
        ? keep(created, turnedUp.intersect(keep(created, keep(created, runtime.Manifold.cube([at.end - at.start, 4000, top - root])).translate([at.start, at.backY - 2000, root]))))
        : null;
      const face = !wall || wall.isEmpty() ? 0 : wall.boundingBox().max[1] - at.backY;
      if (face > MAX_HINGE_BULGE) return { error: { code: "hingeNoBack" } };
      const missing = face + LID_HINGE_DOT_WALL_GAP - (at.axisY - at.radius - at.backY);
      if (missing > 1e-6) plan = hingePlanAt(at.axisY - at.radius - options.hingeGap - at.backY - (options.type === "cap" ? options.gap + options.wall : 0) + missing);
    }
    if (plan && !("error" in plan) && plan.dots && !plan.curved) {
      // On an outward-leaning box the back wall narrows below the rim: keep the two outer parts inside the wall's
      // span down to their base so their stops stay rooted on the wall instead of floating off the corners.
      const spanAt = (z: number): { from: number; to: number; back: number } | null => {
        const section = keep(created, up.slice(Math.min(rim, Math.max(box.min[2] + 0.05, z))));
        const polys = turnedPolygons(keep(created, section.hull()).toPolygons() as Point[][], turn);
        if (!polys.length) return null;
        const back = Math.max(...polys.flat().map(([, y]) => y));
        const xs = polys.flat().filter(([, y]) => y >= back - 0.1).map(([x]) => x);
        return xs.length >= 2 ? { from: Math.min(...xs), to: Math.max(...xs), back } : null;
      };
      const lowZ = Math.min(plan.low, stackTop ? Math.max(box.min[2] + 0.4, Math.min(plan.low, top - 2 * (plan.axisZ - top))) : plan.low);
      const rootSpan = spanAt(plan.axisZ - plan.dots.length);
      const lowSpan = spanAt(lowZ);
      const footZ = lowSpan && lowZ > box.min[2] + 1e-9 ? lowZ + (lowSpan.back - plan.backY) : box.min[2] + 0.05;
      const footSpan = spanAt(footZ);
      const spans = [rootSpan, lowSpan, footSpan].filter((entry): entry is NonNullable<typeof entry> => entry !== null);
      if (spans.length) {
        const start = Math.max(plan.start, ...spans.map((entry) => entry.from + HINGE_END_MARGIN));
        const end = Math.min(plan.end, ...spans.map((entry) => entry.to - HINGE_END_MARGIN));
        if (start > plan.start + 1e-6 || end < plan.end - 1e-6) {
          const { dots } = plan;
          const gap = options.hingeGap;
          if (end - start - 2 * (dots.width + gap) >= Math.max(MIN_KNUCKLE_WIDTH, dots.between)) {
            plan = { ...plan, start, end, segments: [[start, start + dots.width], [start + dots.width + gap, end - dots.width - gap], [end - dots.width, end]] };
          } else {
            return { error: { code: "hingeNoBack" } };
          }
        }
      }
    }
    if (plan && "error" in plan) return { error: plan.error };
    // In the wall, a knuckle needs the wall to run straight along it.
    if (plan && style === "flush" && plan.curved) return { error: { code: "hingeStyleStraight" } };
    // End plugs close a flush hinge's pin hole at both ends, where its line leaves the body (Discussion #1387).
    if (options.hinge && options.hingeEndPlugs && style !== "flush") return { error: { code: "endPlugsFlush" } };
    // The lid's clips snap onto a pin standing free between the body's knuckles: only behind the side is there room to
    // put the lid on from above (Discussion #1969).
    if (options.hinge && options.hingeSnap && style !== "outside") return { error: { code: "hingeSnapOutside" } };
    const snap = Boolean(options.hinge && options.hingeSnap && style === "outside" && !onDots);
    const endPlugs = plan && style === "flush" && options.hingeEndPlugs ? endPlugPlan(plan.segments, acrossAt(turnedOutline, plan.axisY)) : null;
    if (endPlugs && "error" in endPlugs) return { error: endPlugs.error };
    // Without them, the end knuckles fill rounded corners all the same, and the pin's hole ends in their round faces.
    const cornerKnuckles = plan && style === "flush" && !options.hingeEndPlugs ? cornerKnucklePlan(turnedOutline, plan.segments, plan.axisY, plan.bodyHole, options.hingeGap) : null;
    const pivot = options.hinge && style === "pivot" ? pivotPlan(turnedOutline, turnedOpening, options, top, box.min[2]) : null;
    if (pivot && "error" in pivot) return { error: pivot.error };
    let pivotWiden = false;
    let pivotLowOpen: CrossSection | null = null;
    if (pivot && follow) {
      // A pivot lid's plate sits inside the opening down to top - thickness, and its back bar turns at axisZ: if the
      // opening narrows past the plate's gap or past the bar's clearance, the lid would jam into the wall.
      const plateLow = Math.max(box.min[2] + 0.05, top - options.thickness);
      const checkSteps = Math.max(2, Math.ceil((rim - plateLow) / 0.5));
      const plateInset = keep(created, opening.offset(-options.gap, "Round", 2, 48));
      for (let i = 1; i <= checkSteps; i += 1) {
        const z = rim - ((rim - plateLow) * i) / checkSteps;
        if (keep(created, plateInset.intersect(keep(created, up.slice(z)))).area() > 0.05) return { error: { code: "pivotNoSides" } };
      }
      for (const barZ of [pivot.axisZ, pivot.axisZ - pivot.radius * 0.75]) {
        const axisCut = keep(created, up.slice(Math.max(box.min[2] + 0.05, barZ)));
        const axisOpen = keep(created, filled(runtime, axisCut, created).subtract(axisCut));
        const turnedAxisOpen = turnedPolygons(axisOpen.toPolygons() as Point[][], turn);
        const barSpan = acrossAt(turnedAxisOpen, pivot.axisY);
        const axisBack = turnedAxisOpen.length ? Math.max(...turnedAxisOpen.flat().map(([, y]) => y)) : -Infinity;
        const barHalfY = barZ === pivot.axisZ ? pivot.radius : Math.sqrt(Math.max(0, pivot.radius ** 2 - (pivot.axisZ - barZ) ** 2));
        if (!barSpan || barSpan[0] > pivot.barFrom - 0.02 || barSpan[1] < pivot.barTo + 0.02 || axisBack < pivot.axisY + barHalfY - 0.02) {
          return { error: { code: "pivotNoSides" } };
        }
      }
      // On an outward-leaning wall the opening widens below the rim, so the pivot ledge must reach outward into the wall.
      const ledgeLow = Math.max(box.min[2] + 0.05, top - options.thickness - PIVOT_LEDGE);
      const cutLedge = keep(created, up.slice(ledgeLow));
      const openLedge = keep(created, filled(runtime, cutLedge, created).subtract(cutLedge));
      if (keep(created, openLedge.subtract(keep(created, opening.offset(0.05, "Round", 2, 48)))).area() > 0.05) {
        pivotWiden = true;
        pivotLowOpen = openLedge;
      }
    }

    // The magnets: a pocket in each corner with a wall round it, and a post where the body's wall cannot hold that.
    // Screws in the corners (Discussion #1938) go the same way: the pocket is the hole for the insert or the screw, the
    // wall round it what holds that, and at least as wide as the screw's head in the lid above needs.
    const screws = options.cornerScrews ? cornerScrewPlan(options) : null;
    // A six-sided pocket counts with the circle round its corners, so the wall is as thick there as beside a round one.
    const hexPockets = !screws && options.magnetShape === "hex";
    const pocketWidth = screws ? screws.hole : options.magnetDiameter + 2 * options.magnetGap;
    const pocketRadius = magnetPocketWidest(hexPockets ? "hex" : "round", pocketWidth) / 2;
    const pocketDepth = screws ? screws.depth : magnetPocketDepth(options);
    let magnetCentres: Point[] = [];
    let posts: ManifoldSolid | null = null;
    let postParts: MagnetPostPart[] = [];
    let postFootprint: CrossSection | null = null;
    let postFoot: number | null = null;
    let postMeshUp: ManifoldSolid | null = null;
    if (options.magnets || screws) {
      if (screws && options.thickness < lidThicknessForCornerScrews(options) - 1e-9) return { error: { code: "cornerScrewsThinLid", thickness: lidThicknessForCornerScrews(options) } };
      if (!screws && options.thickness < lidThicknessForMagnets(options) - 1e-9) return { error: { code: "magnetsThinLid", thickness: lidThicknessForMagnets(options) } };
      const noRoom = screws ? "cornerScrewsNoRoom" as const : "magnetsNoRoom" as const;
      if (height < pocketDepth + MAGNET_WALL) return { error: { code: noRoom } };
      const reach = screws ? Math.max(pocketRadius + screws.wall, screws.head / 2 + CORNER_SCREW_HEAD_EDGE) : pocketRadius + MAGNET_WALL;
      const polygons = outline.toPolygons() as Point[][];
      // Only the two corners on the side the lid opens at, with `twoCorners`: away from the hinge, or at the front.
      const towards = options.twoCorners ? (options.hinge ? OPEN_SIDE_DIRECTION[options.hingeSide] : OPEN_SIDE_DIRECTION.back) : undefined;
      const places = magnetPlaces(polygons, reach, screws ? 2 * reach : 2 * pocketRadius + MAGNET_WALL, towards);
      if (!places) return { error: { code: noRoom } };
      // On a shallow body the corners opposite a flush hinge can still reach the room round its knuckles, where the wall
      // and the lid's plate are cut away.
      if (plan && style === "flush") {
        const hingeRoom = plan.axisY - plan.radius - options.hingeGap;
        if (turnedPolygons([places.map(({ centre }) => centre)], turn).flat().some(([, y]) => y + reach > hingeRoom)) return { error: { code: noRoom } };
      }
      magnetCentres = places.map(({ centre }) => centre);
      // Each post is the round wall of its pocket and the square from it to the corner, square to the box round the
      // body: a cylinder and a box, exact for the kernel, as long as they stay within the body.
      const pieces = places.map(({ centre, corner, turn }) => {
        const along = (point: Point) => point[0] * Math.cos(turn) + point[1] * Math.sin(turn);
        const across = (point: Point) => -point[0] * Math.sin(turn) + point[1] * Math.cos(turn);
        const square = { width: Math.abs(along(centre) - along(corner)), depth: Math.abs(across(centre) - across(corner)), middle: [(centre[0] + corner[0]) / 2, (centre[1] + corner[1]) / 2] as Point, turn };
        return { centre, square };
      });
      const exactAreas = pieces.flatMap(({ centre, square }) => [
        keep(created, keep(created, runtime.CrossSection.circle(reach, MAGNET_SIDES)).translate([centre[0], centre[1]])),
        ...(square.width > 0.01 && square.depth > 0.01
          ? [keep(created, keep(created, keep(created, runtime.CrossSection.square([square.width, square.depth], true)).rotate((square.turn * 180) / Math.PI)).translate([square.middle[0], square.middle[1]]))]
          : []),
      ]);
      const exactFootprint = keep(created, runtime.CrossSection.union(exactAreas));
      const exactInside = keep(created, exactFootprint.subtract(outline)).area() < 0.01;
      // Where they would not (an inner corner), the round wall drawn out to its corner and cut to the outline.
      const footprint = exactInside ? exactFootprint : keep(created, keep(created, runtime.CrossSection.union(places.map(({ centre, corner }) => keep(created, runtime.CrossSection.hull([
        keep(created, keep(created, runtime.CrossSection.circle(reach, MAGNET_SIDES)).translate([centre[0], centre[1]])),
        [[[corner[0], corner[1]]]],
      ]))))).intersect(outline));
      const added = keep(created, footprint.subtract(section));
      if (added.area() > 0.01) {
        section = keep(created, section.add(footprint));
        opening = keep(created, outline.subtract(section));
        if (through) opening = keep(created, opening.subtract(through.area));
        const column = keep(created, keep(created, footprint.extrude(height)).translate([0, 0, box.min[2]]));
        const hull = keep(created, up.hull());
        // Straight up from the bottom, the column stays within a body with upright walls; a pot that tapers cuts it. A
        // body that only draws in at its foot (a Gridfinity bin) has its posts stand on the floor above that.
        const foot = exactInside ? magnetPostFoot(up, column, hull, box.min[2], top, pocketDepth, created) : null;
        if (foot !== null) {
          postFootprint = footprint;
          postFoot = foot;
          const toScene = ([x, y]: Point) => ({ x, z: -y });
          postParts = pieces.flatMap(({ centre, square }) => [
            { kind: "cylinder" as const, ...toScene(centre), elevation: foot, height: top - foot, width: 2 * reach, depth: 2 * reach, rotation: 0 },
            ...(square.width > 0.01 && square.depth > 0.01
              ? [{ kind: "box" as const, ...toScene(square.middle), elevation: foot, height: top - foot, width: square.width, depth: square.depth, rotation: (square.turn * 180) / Math.PI }]
              : []),
          ]);
        } else {
          const within = keep(created, column.intersect(hull));
          if (!within.isEmpty()) {
            postMeshUp = within;
            posts = keep(created, within.transform(UP_TO_SCENE));
          }
        }
      }
    }

    // The gasket's groove, inside the magnets' pockets or the screws' holes; where the rim is thickened for it, the lip
    // goes into what is left of the opening.
    let gasket: LidGasketSolids | null = null;
    if (options.gasket) {
      const openAt = (z: number) => {
        const cut = keep(created, up.slice(z));
        let open = keep(created, filled(runtime, cut, created).subtract(cut));
        if (postFootprint && postFoot !== null && z >= postFoot - 1e-6) open = keep(created, open.subtract(postFootprint));
        else if (postMeshUp) open = keep(created, open.subtract(keep(created, postMeshUp.slice(z))));
        return open;
      };
      const outlineAt = (z: number) => filled(runtime, keep(created, up.slice(z)), created);
      const solids = lidGasketSolids(runtime, {
        outline, opening, openAt, outlineAt, through: through?.area ?? null, top, bottom: box.min[2],
        keepClear: magnetCentres.map((centre) => ({ centre, radius: pocketRadius + (screws ? screws.wall : MAGNET_WALL) })),
        measures: { width: options.gasketWidth, depth: options.gasketDepth, rise: options.gasketRise },
      }, created);
      if ("error" in solids) return { error: { code: solids.error } };
      gasket = solids;
      opening = solids.opening;
    }

    const prism = (area: CrossSection, low: number, high: number) => keep(created, keep(created, area.extrude(high - low)).translate([0, 0, low]));
    // A stacking top's foot: `area` from `depth` below the rim up to it, with a small chamfer at the bottom against the
    // first layer's spreading, in four steps.
    // A slope at 45 degrees from `low` (at `lowZ`) out to `high` (at `highZ`): the hull of the two where both are convex, so
    // its faces are true 45 degree faces; otherwise steps of STACK_TOP_STEP, as fine as the slope is steep.
    const convex = (area: CrossSection) => area.area() > 0 && keep(created, area.hull()).area() - area.area() < 1e-3 * area.area() + 0.01;
    const slope = (low: CrossSection, lowZ: number, high: CrossSection, highZ: number) => {
      if (convex(low) && convex(high)) return keep(created, runtime.Manifold.hull([prism(low, lowZ, lowZ + 0.001), prism(high, highZ - 0.001, highZ)]));
      const pieces: ManifoldSolid[] = [];
      for (let z = lowZ + STACK_TOP_STEP; z < highZ + 1e-9; z += STACK_TOP_STEP) {
        pieces.push(prism(keep(created, keep(created, low.offset(z - lowZ, "Miter", 2, 48)).intersect(high)), z - STACK_TOP_STEP, z));
      }
      return pieces.length ? keep(created, runtime.Manifold.union(pieces)) : prism(high, lowZ, highZ);
    };
    // A stacking top's foot: `area` from `bottom` (`depth` below the rim unless given) up to the rim, with a small chamfer at
    // the bottom against the first layer's spreading.
    const stackFoot = (area: CrossSection, bottom = top - options.depth) => {
      const chamfer = Math.min(SHELL_STACK_FOOT_CHAMFER, (top - bottom) / 4);
      return keep(created, runtime.Manifold.union([slope(keep(created, area.offset(-chamfer, "Round", 2, 48)), bottom, area, bottom + chamfer), prism(area, bottom + chamfer, top + 0.01)]));
    };
    // The rim round the tray on a stacking top, from the plate's top `low` up to the lid's, the lid's own top outline `own`
    // outside (Issue #2620): the next box stands in it. A stackable box's foot (Hollow, Stackable) goes into the opening, so
    // the tray is the opening, as the box below has it. A box without such a foot goes in with its whole bottom: the tray
    // then has that bottom's own shape, height by height, and the gap all round, so a rounded or chamfered bottom edge and
    // walls that lean out find their place as well (Issue #3297). That needs a lid wide enough to keep a rim of
    // STACK_TRAY_MIN_RIM round it (a cap's, a screw or bayonet lid's; a push-in or flat lid's where the box narrows
    // downwards); on a narrower one the tray is the opening. The bottom is the body's own, so the same box stands on this one.
    const stackRim = (own: CrossSection, low: number) => {
      const depth = lidTop - low;
      // Begun a hair inside the plate, so the two are one solid.
      const plain = (tray: CrossSection) => prism(keep(created, own.subtract(tray)), low - 0.01, lidTop);
      // A screw lid's flush base makes the body's bottom as wide as the cap, which never leaves a rim round the tray.
      if (screw?.flush) return plain(opening);
      const lowest = box.min[2];
      const bottomAt = (rise: number) => filled(runtime, keep(created, up.slice(Math.min(lowest + rise, top - 0.05))), created);
      // A stackable foot, as low as the shortest one goes, lies inside the opening: its flare above must not widen the tray.
      if (stackableFoot(bottomAt(SHELL_STACK_FOOT_CHAMFER + 0.05), bottomAt(SHELL_STACK_MIN_HEIGHT - 0.05), filled(runtime, opening, created))) return plain(opening);
      // The bottom reaches as far down as the tray is deep. It goes in from above, so what it has at one height the tray has
      // at every height over it. Each height takes the bottom one step further up, so a rounding that begins flat and a
      // ledge between two cuts stay clear. Several feet take the hull round them: the tray stays one open room.
      const steps = Math.min(STACK_TRAY_MAX_STEPS, Math.max(1, Math.ceil(depth / STACK_TOP_STEP - 1e-6)));
      const levels: { rise: number; area: CrossSection }[] = [];
      for (let index = 0; index <= steps; index += 1) {
        const cut = bottomAt((depth * (index + 1)) / steps);
        const here = cut.numContour() > 1 ? keep(created, cut.hull()) : cut;
        const below: CrossSection | undefined = levels[index - 1]?.area;
        // A bottom that only widens is its own outline at every height, free of the slivers a sum with the one below leaves.
        const area = !below || keep(created, below.subtract(here)).area() < 1e-4 ? here : keep(created, below.add(here));
        levels.push({ rise: (depth * index) / steps, area });
      }
      const reached = levels[levels.length - 1].area;
      if (reached.area() < MIN_OPENING_AREA) return plain(opening);
      // Where the lowest cuts find nothing (a tip finer than a cut shows), the tray begins with what the first one finds.
      const found = levels.findIndex(({ area }) => !area.isEmpty());
      for (let index = 0; index < found; index += 1) levels[index].area = levels[found].area;
      // Labels lie over the box's compartments, which reach as far as the opening: with them the tray is never smaller.
      const roomAt = (area: CrossSection) => {
        const room = keep(created, keep(created, area.offset(options.gap, "Round", 2, 48)).simplify(0.005));
        return options.labelSide === "none" ? room : keep(created, room.add(opening));
      };
      const widest = roomAt(reached);
      // Checked a little short of the rim, so a rim of exactly STACK_TRAY_MIN_RIM passes whatever rounding the lid's own
      // outline got on its way through the solid.
      if (keep(created, keep(created, widest.offset(STACK_TRAY_MIN_RIM - 0.05, "Round", 2, 48)).subtract(own)).area() >= 0.01) return plain(opening);
      // Walls that go straight up: one tray as wide all the way. Under a rim that slopes the bottom is worked on aslant, its
      // heights are not those it stands at: the widest all the way then, too.
      if (tilt || reached.area() - levels[0].area.area() < 0.01) return plain(widest);
      // Only the heights the shape needs: between them the tray slopes, so it stays smooth and light.
      const shown = profileCorners(levels.map(({ rise, area }) => {
        const { min, max } = area.bounds();
        return [rise, Math.sqrt(area.area() / Math.PI), -min[0], -min[1], max[0], max[1]];
      }), STACK_TRAY_TOLERANCE).map((index) => ({ rise: levels[index].rise, room: roomAt(levels[index].area) }));
      const pieces = shown.slice(1).map((upper, index) => {
        const lower = shown[index];
        // Two that are not convex get a step as wide as the upper one, which the bottom never touches either.
        return convex(lower.room) && convex(upper.room)
          ? keep(created, runtime.Manifold.hull([prism(lower.room, low + lower.rise, low + lower.rise + 0.001), prism(upper.room, low + upper.rise - 0.001, low + upper.rise)]))
          : prism(upper.room, low + lower.rise, low + upper.rise);
      });
      // Out through the top, and a hair into the plate, where the rim begins.
      pieces.push(prism(shown[shown.length - 1].room, lidTop - 0.001, lidTop + 1), prism(shown[0].room, low - 0.02, low + 0.001));
      return keep(created, prism(own, low - 0.01, lidTop).subtract(keep(created, runtime.Manifold.union(pieces))));
    };
    const parts: ManifoldSolid[] = [];
    // For split `cap` / `both` lids, the cap rim only wraps the whole box's real outer walls and ends cleanly at the
    // piece's cut bounds along the split axis instead of hanging down into the internal divider or adjacent lids.
    const splitCap = Boolean(whole?.cut && (options.type === "cap" || options.type === "both"));
    const splitClip2D = splitCap
      ? (() => {
        const { axis, low, high } = whole!.cut!;
        const wb = whole!.outline.bounds();
        const pad = Math.max(wb.max[0] - wb.min[0], wb.max[1] - wb.min[1]) + options.gap + options.wall + 40;
        const x0 = axis === 0 ? Math.max(wb.min[0] - pad, low) : wb.min[0] - pad;
        const x1 = axis === 0 ? Math.min(wb.max[0] + pad, high) : wb.max[0] + pad;
        const y0 = axis === 1 ? Math.max(wb.min[1] - pad, low) : wb.min[1] - pad;
        const y1 = axis === 1 ? Math.min(wb.max[1] + pad, high) : wb.max[1] + pad;
        return keep(created, keep(created, runtime.CrossSection.square([x1 - x0, y1 - y0])).translate([x0, y0]));
      })()
      : null;
    const capOutline = splitCap ? whole!.outline : outline;
    // The rim's inside and outside, for a cap and both.
    const inner = keep(created, capOutline.offset(options.gap, "Round", 2, 48));
    const outer = splitClip2D
      ? keep(created, keep(created, capOutline.offset(options.gap + options.wall, "Round", 2, 48)).intersect(splitClip2D))
      : keep(created, outline.offset(options.gap + options.wall, "Round", 2, 48));
    // A screw lid: the cap, and the thread for the body beside it; a screw-in lid: the plate with its plug, and the thread
    // for the body's opening; a bayonet lid: the cap, and the lugs for the body; a slide-in lid: the lid, and the cut for the body.
    let screw: { plan: ScrewPlan; thread: ManifoldSolid | null; flush: boolean } | null = null;
    let screwIn: { plan: ScrewInPlan; thread: ManifoldSolid } | null = null;
    let bayonet: { plan: BayonetPlan; lugs: ManifoldSolid } | null = null;
    let bayonetIn: { plan: BayonetInPlan; lugs: ManifoldSolid } | null = null;
    let grip: LidGrip | null = null;
    // A screw or bayonet cap with its finger notches, if it has any, and then its top rim rounded or chamfered: over the
    // ridges, so they are rounded too.
    const finishedCap = (cap: ManifoldSolid, centre: Point, capRadius: number, low: number) => {
      grip = lidGripPlan(options, capRadius);
      const plateTop = top + options.thickness;
      const gripped = grip ? capWithGrip(runtime, cap, centre, capRadius, low, plateTop, grip, options.wall, created) : cap;
      return capWithTopEdge(runtime, gripped, centre, grip ? grip.outer : capRadius, plateTop, options, created);
    };
    // An opening right through the body is cut through a lid with a plug that turns in it only within `clear` of the axis: one
    // that reaches into the plug's wall, its thread or its slots (a tube narrower lower down) would cut them away.
    const insidePlug = (area: CrossSection, centre: Point, clear: number) => farthestFrom(area.toPolygons() as Point[][], centre) <= clear + 1e-6;
    let slide: { plan: SlidePlan; cuts: ManifoldSolid; bumps: number; stops: number; stopBumps: number } | null = null;
    const sliceAt: LidSlicer = (z) => {
      const cut = keep(created, up.slice(z));
      const around = filled(runtime, cut, created);
      return { outline: around.toPolygons() as Point[][], opening: keep(created, around.subtract(cut)).toPolygons() as Point[][] };
    };
    /**
     * Where the body's walls lean within the lip's or the rim's reach (issue #1868): a pot that narrows towards its foot, a
     * tapered capsule. Cut every LEAN_STEP from the rim down to `depth` below the top, and at the height of the click
     * bumps: `free` is what of the opening is open at that height and at every one above it, so what goes down into it
     * from above; `clear` the outline with all those above it, what a rim must go round on its way down. `open` and
     * `outline` are the opening and the outline at that height alone. `lip` says that the opening narrows by more than
     * LEAN_MIN on the way down, `rim` that the outline widens by as much; null where neither does, and the lip and the rim
     * are upright as before. An opening that widens below the rim leaves the lip upright: one that followed it could
     * not be pushed in.
     */
    const leaningWalls = () => {
      const low = top - options.depth;
      const steps = Math.max(1, Math.min(LEAN_MAX_STEPS, Math.ceil((rim - low) / LEAN_STEP)));
      const heights = Array.from({ length: steps }, (_, index) => rim - ((rim - low) * (index + 1)) / steps);
      const middle = top - options.depth / 2;
      if (middle < rim - 1e-6 && heights.every((z) => Math.abs(z - middle) > 1e-6)) heights.push(middle);
      heights.sort((a, b) => b - a);
      const levels = [{ z: rim, free: opening, clear: capOutline, open: opening, outline }];
      for (const z of heights) {
        const cut = keep(created, up.slice(z));
        const around = filled(runtime, cut, created);
        const open = keep(created, around.subtract(cut));
        const capAround = splitCap && whole?.up ? filled(runtime, keep(created, whole.up.slice(z)), created) : around;
        const above = levels[levels.length - 1];
        levels.push({ z, free: keep(created, above.free.intersect(open)), clear: keep(created, above.clear.add(capAround)), open, outline: around });
      }
      const lowest = levels[levels.length - 1];
      // Only what this lid has counts: a plug has no rim, a cap no lip.
      const lip = options.type !== "cap" && hasOpening && keep(created, opening.subtract(keep(created, lowest.free.offset(LEAN_MIN, "Round", 2, 48)))).area() > 1e-3;
      const rimLeans = options.type !== "plug" && keep(created, lowest.clear.subtract(keep(created, capOutline.offset(LEAN_MIN, "Round", 2, 48)))).area() > 1e-3;
      return lip || rimLeans ? { levels, lip, rim: rimLeans } : null;
    };
    let lean: ReturnType<typeof leaningWalls> = null;
    let capRoom: ManifoldSolid | null = null;
    /**
     * A solid through `sections`, from the rim down (`leaningWalls`), and upright from the rim to the top: between two
     * heights the hull of the two sections where both are convex, so a leaning wall comes out flat; otherwise the lower
     * one, in steps as fine as the heights are apart. It ends where a section is too small to count. As a `hole`, to cut
     * out of such a solid, it reaches below the lowest height as well. Null where there is nothing at the rim.
     */
    const lofted = (sections: { z: number; area: CrossSection }[], hole: boolean) => {
      if (sections[0].area.area() < MIN_OPENING_AREA) return null;
      const pieces: ManifoldSolid[] = [prism(sections[0].area, sections[0].z, top)];
      let reached = sections[0];
      for (let index = 1; index < sections.length; index += 1) {
        const upper = sections[index - 1];
        const lower = sections[index];
        if (lower.area.area() < MIN_OPENING_AREA) break;
        // A ledge is no leaning wall (a filling below the rim with a pocket in it): where one section reaches further
        // than a wall leaning LEAN_MAX_SLOPE would between the two heights, the lower one goes straight up to the upper.
        const reach = LEAN_MAX_SLOPE * (upper.z - lower.z) + LEAN_MIN;
        const within = (inner: CrossSection, outer: CrossSection) => keep(created, inner.subtract(keep(created, outer.offset(reach, "Round", 2, 48)))).area() < 1e-3;
        pieces.push(convex(lower.area) && convex(upper.area) && within(upper.area, lower.area) && within(lower.area, upper.area)
          ? keep(created, runtime.Manifold.hull([prism(lower.area, lower.z, lower.z + 0.001), prism(upper.area, upper.z - 0.001, upper.z)]))
          : prism(lower.area, lower.z, upper.z));
        reached = lower;
      }
      if (hole && reached === sections[sections.length - 1]) pieces.push(prism(reached.area, reached.z - 1, reached.z + 0.001));
      return keep(created, runtime.Manifold.union(pieces));
    };
    /**
     * The lip's walls seen at each step of `heights` (the rim down, `leaningWalls`): what stands there without anything under
     * it one step up - more than a leaning wall reaches (LEAN_MAX_SLOPE) from what stands there - is carried up to the lip's
     * top in a column, so it prints from the plate and not in the air. A wall that leans stays as it is, being within reach.
     */
    const raiseHangingRibs = (shell: ManifoldSolid, heights: number[]) => {
      if (heights.length < 2 || top - rim < 1e-3) return shell;
      let aboveZ = (rim + top) / 2;
      let above = keep(created, shell.slice(aboveZ));
      const columns: ManifoldSolid[] = [];
      for (let index = 1; index < heights.length; index += 1) {
        const hereZ = (heights[index - 1] + heights[index]) / 2;
        const here = keep(created, shell.slice(hereZ));
        // A leaning wall reaches LEAN_MAX_SLOPE times the height between the two sections. Where the opening splits (a
        // divider) or is not convex, `lofted` makes steps of the lower level instead of a hull, so a section lies at its
        // level and not in the middle of its interval: the distance is the largest of the three that can be meant.
        const reach = LEAN_MAX_SLOPE * Math.max(aboveZ - hereZ, aboveZ - heights[index], heights[index - 1] - heights[index]) + LEAN_MIN;
        const hanging = keep(created, here.subtract(keep(created, above.offset(reach, "Round", 2, 48))));
        // Grown back over the rib where it comes within reach of the wall above, so the column has no step at its ends.
        if (hanging.area() > MIN_HANGING_RIB_AREA) columns.push(prism(keep(created, keep(created, hanging.offset(reach, "Round", 2, 48)).intersect(here)), heights[index], top));
        above = here;
        aboveZ = hereZ;
      }
      return columns.length ? keep(created, runtime.Manifold.union([shell, ...columns])) : shell;
    };
    if (options.type === "screw") {
      const plan = screwPlan(sliceAt, options, top, box.min[2], rim);
      if ("error" in plan) return { error: plan.error };
      const solids = screwSolids(runtime, plan, options, top, created);
      parts.push(finishedCap(solids.cap, plan.centre, plan.capRadius, Math.min(plan.from, plan.mouth)));
      // A flush base is for the body as the thread is: the two are handed on as one solid. A standard's cap made alone
      // leaves the body as it is, so it gets none.
      const base = options.flushBase && solids.thread ? flushBaseSolid(runtime, up, plan, options, box.min[2], created) : null;
      screw = { plan, thread: base && solids.thread ? keep(created, solids.thread.add(base)) : solids.thread, flush: base !== null };
    } else if (options.type === "screwIn") {
      const plan = screwInPlan(sliceAt, options, top, box.min[2], rim);
      if ("error" in plan) return { error: plan.error };
      const solids = screwInSolids(runtime, plan, options, top, created);
      parts.push(solids.lid);
      screwIn = { plan, thread: solids.thread };
      // Open through, only inside the ring's hole.
      if (through && !insidePlug(through.area, plan.centre, options.openThrough ? plan.holeRadius : plan.plugRadius - plan.depth - SCREW_MIN_WALL)) through = null;
    } else if (options.type === "bayonet") {
      const plan = bayonetPlan(sliceAt, options, top, box.min[2], rim);
      if ("error" in plan) return { error: plan.error };
      const solids = bayonetSolids(runtime, plan, options, top, created);
      parts.push(finishedCap(solids.cap, plan.centre, plan.capRadius, plan.from));
      bayonet = { plan, lugs: solids.lugs };
    } else if (options.type === "bayonetIn") {
      const plan = bayonetInPlan(sliceAt, options, top, box.min[2], rim);
      if ("error" in plan) return { error: plan.error };
      const solids = bayonetInSolids(runtime, plan, options, top, created);
      parts.push(solids.lid);
      bayonetIn = { plan, lugs: solids.lugs };
      if (through && !insidePlug(through.area, plan.centre, plan.coreRadius - BAYONET_MIN_WALL)) through = null;
    } else if (lidSlides(options)) {
      // Worked out with the box turned back square, if it stands turned on the plate (`slideBoxTurn`), and the wall it
      // slides in through at the front, then turned back: the side's turn to the back and half a turn more, and the box's.
      const atRim = sliceAt(rim);
      const outlineTurn = slideBoxTurn(atRim.outline);
      const outlinePoints = (outlineTurn ? turnedByAngle(atRim.outline, -outlineTurn) : atRim.outline).flat();
      const outlineArea = atRim.outline.reduce((sum, polygon) => sum + Math.abs(signedArea(polygon as [number, number][])), 0);
      const [oMinX, oMinY, oMaxX, oMaxY] = outlinePoints.length ? boundsOf([outlinePoints]) : [0, 0, 0, 0];
      const outlineRect = (oMaxX - oMinX) * (oMaxY - oMinY);
      const boxOutline = outlineRect > 0 && outlineArea >= BOX_OUTLINE_SHARE * outlineRect;
      const slideTurn = (HINGE_SIDE_TURN[options.slideSide] + 180) % 360;
      const planFor = (turnAngle: number) => {
        const square = (polygons: readonly (readonly Point[])[]) => turnedPolygons(turnAngle ? turnedByAngle(polygons, -turnAngle) : polygons, slideTurn);
        const turnedSlice: LidSlicer = (z) => {
          const level = sliceAt(z);
          return { outline: square(level.outline), opening: square(level.opening) };
        };
        return options.type === "slideOver" ? slideOverPlan(turnedSlice, options, top, rim, box.min[2]) : slidePlan(turnedSlice, options, top, rim);
      };
      // The opening's turn first, as released, so every slide lid that worked keeps its numbers. Only when that fails as
      // not a box (shaped pockets turned against straight walls, Discussion #2757), take the box outline's turn instead.
      const openingTurn = slideBoxTurn(atRim.opening);
      let boxTurn = openingTurn;
      let plan = planFor(boxTurn);
      if ("error" in plan && plan.error.code === "slideNotBox" && boxOutline && Math.abs(outlineTurn - openingTurn) > 1e-6) {
        const retry = planFor(outlineTurn);
        if (!("error" in retry)) {
          boxTurn = outlineTurn;
          plan = retry;
        }
      }
      if ("error" in plan) return { error: plan.error };
      const solids = options.type === "slideOver" ? slideOverSolids(runtime, plan, options, top, created) : slideSolids(runtime, plan, options, top, created);
      if ("error" in solids) return { error: solids.error };
      const back = (solid: ManifoldSolid) => (slideTurn || boxTurn ? keep(created, solid.rotate([0, 0, boxTurn - slideTurn])) : solid);
      parts.push(back(solids.lid));
      slide = { plan, cuts: back(solids.cuts), bumps: solids.bumps, stops: solids.stops, stopBumps: solids.stopBumps };
    } else if (options.type === "flat") {
      parts.push(prism(outline, top, top + options.thickness));
    } else if (flaredPlug) {
      const lip = keep(created, stackOpening.offset(-options.gap, "Round", 2, 48));
      parts.push(stackFoot(lip));
      parts.push(slope(lip, top, outline, top + flareHeight));
      parts.push(prism(outline, top + flareHeight, top + flareHeight + options.thickness));
      parts.push(stackRim(outline, top + flareHeight + options.thickness));
    } else {
      parts.push(prism(options.type === "plug" ? outline : outer, top, top + options.thickness));
      lean = leaningWalls();
      if (options.type !== "cap") {
        const lip = keep(created, opening.offset(-options.gap, "Round", 2, 48));
        if (lip.area() < MIN_OPENING_AREA) return { error: { code: "tooSmall" } };
        if (lean?.lip) {
          // The opening narrows below the rim: the lip follows it, the gap from the wall at every height.
          const hollow = lofted(lean.levels.map(({ z, free }) => ({ z, area: keep(created, free.offset(-(options.gap + options.wall), "Round", 2, 48)) })), true);
          const whole = lofted(lean.levels.map(({ z, free }) => ({ z, area: keep(created, free.offset(-options.gap, "Round", 2, 48)) })), false);
          if (!whole) return { error: { code: "tooSmall" } };
          const shell = hollow ? keep(created, whole.subtract(hollow)) : whole;
          // What does not reach up to the plate would hang loose (a ring down in a pocket, below a ledge): left out.
          const held = shell.decompose().map((piece) => keep(created, piece)).filter((piece) => piece.boundingBox().max[2] >= top - 1e-6);
          if (!held.length) return { error: { code: "tooSmall" } };
          const heldShell = held.length === 1 ? held[0] : keep(created, runtime.Manifold.union(held));
          // A divider lowered below the rim leaves guide ribs that begin only where it does: standing on the lip at their
          // ends and in the air over the plate between them (Issue #2682). Raised to the plate, they print from it.
          parts.push(raiseHangingRibs(heldShell, lean.levels.map((level) => level.z)));
        } else {
          const inside = keep(created, opening.offset(-(options.gap + options.wall), "Round", 2, 48));
          const ring = inside.area() >= MIN_OPENING_AREA ? keep(created, lip.subtract(inside)) : lip;
          parts.push(prism(ring, top - options.depth, top));
        }
      }
      if (options.type !== "plug") {
        const around = lean?.rim ? lofted(lean.levels.map(({ z, clear }) => ({ z, area: keep(created, clear.offset(options.gap + options.wall, "Round", 2, 48)) })), false) : null;
        const room = lean?.rim ? lofted(lean.levels.map(({ z, clear }) => ({ z, area: keep(created, clear.offset(options.gap, "Round", 2, 48)) })), true) : null;
        // The body widens below the rim: the cap's rim follows it, the gap from the wall at every height.
        if (around && room) {
          if (follow) capRoom = room;
          const splitClip3D = splitClip2D ? prism(splitClip2D, top - options.depth - 1, top + options.thickness + 1) : null;
          let rimShell = keep(created, around.subtract(room));
          if (splitClip3D) rimShell = keep(created, rimShell.intersect(splitClip3D));
          // A sharp outward step wider than the rim's wall detaches the lower ring from the plate: carry the widest
          // outer contour up to the plate's top so the cap stays one printable piece.
          const joined = follow ? keep(created, parts[0].add(rimShell)).decompose().map((piece) => keep(created, piece)) : [];
          if (joined.length > 1) {
            const fullOuter = keep(created, lean!.levels[lean!.levels.length - 1].clear.offset(options.gap + options.wall, "Round", 2, 48));
            rimShell = keep(created, prism(fullOuter, top - options.depth, top + options.thickness).subtract(room));
            if (splitClip3D) rimShell = keep(created, rimShell.intersect(splitClip3D));
          }
          parts.push(rimShell);
        } else {
          parts.push(prism(keep(created, outer.subtract(inner)), top - options.depth, top));
        }
      }
    }
    // A tether: the collar and the bead its ring sits between are joined to the cap; the bead for the body comes with it.
    let tether: { plan: TetherPlan; bead: ManifoldSolid; part: ManifoldSolid } | null = null;
    const turnedCap = screw?.plan ?? bayonet?.plan;
    if (options.tether && turnedCap) {
      const capMouth = "mouth" in turnedCap ? turnedCap.mouth : turnedCap.from;
      const plan = tetherPlan(sliceAt, options, top, box.min[2], rim, { from: capMouth, capRadius: turnedCap.capRadius });
      if ("error" in plan) return { error: plan.error };
      const solids = tetherSolids(runtime, plan, options, top, created);
      parts.push(solids.collar, solids.capBead);
      tether = { plan, bead: solids.bead, part: solids.part };
    }
    let made = parts.length === 1 ? parts[0] : keep(created, runtime.Manifold.union(parts));
    // A stacking top on any other lid that prints upright: a solid foot in the opening under a cap (so its plate does not
    // hang over the opening as it prints; only the groove over the body's wall is bridged), and on the plate a rim round
    // a tray as large as the opening, the lid's own top outline outside.
    if (stackTop && !flaredPlug) {
      const plateTop = top + options.thickness;
      if (options.type !== "flat" && !options.stackNoFoot) {
        // Down to the lid's lowest point, a cap's rim's (a screw cap's reaches as far as its thread): the foot and the rim
        // both stand on the plate as the lid prints upright, nothing over thin air.
        // A screw or bayonet cap's rim is as deep as its plan makes it, not `depth` (kept from another type, not shown for
        // these): its own lowest point.
        const turnedRim = options.type === "screw" || options.type === "bayonet";
        const footBottom = turnedRim ? made.boundingBox().min[2] : Math.min(top - options.depth, made.boundingBox().min[2]);
        // As deep as the opening stays as wide: cut at the foot's bottom too.
        const cutLow = keep(created, up.slice(footBottom + 0.01));
        const lower = keep(created, filled(runtime, cutLow, created).subtract(cutLow));
        const low = lower.area() >= MIN_OPENING_AREA ? lower : null;
        const area = keep(created, opening.offset(-options.gap, "Round", 2, 48));
        const foot = low ? keep(created, area.intersect(keep(created, low.offset(-options.gap, "Round", 2, 48)))) : area;
        if (foot.area() < MIN_OPENING_AREA) return { error: { code: "tooSmall" } };
        made = keep(created, made.add(stackFoot(foot, footBottom)));
      }
      const own = filled(runtime, keep(created, made.slice(plateTop - 0.05)), created);
      made = keep(created, made.add(stackRim(own, plateTop)));
    }
    // A flip-top: the opening and the flap's room cut out of the cap's plate, the flap and its hinge put in.
    let flipTop: FlipTopPlan | null = null;
    const capPlan = screw?.plan ?? bayonet?.plan;
    if (options.flipTop && capPlan) {
      const plan = flipTopPlan(options, capPlan.centre, opening.toPolygons() as Point[][]);
      if ("error" in plan) return { error: plan.error };
      const solids = flipTopSolids(runtime, plan, options, top, created);
      made = keep(created, keep(created, made.subtract(solids.cut)).add(keep(created, runtime.Manifold.union([solids.flap, solids.strip]))));
      flipTop = plan;
    }
    // A pivot lid is only a plate lying in the opening, the gap all round, its top level with the rim.
    if (pivot) {
      const inset = keep(created, opening.offset(-options.gap, "Round", 2, 48));
      if (inset.area() < MIN_OPENING_AREA) return { error: { code: "tooSmall" } };
      made = prism(inset, top - options.thickness, top);
    }
    if (made.isEmpty()) return { error: { code: "empty" } };
    // The hinge: the lid's knuckles join its plate by a web as thick as the plate; the body's stand on a slope from its
    // back wall (the hull of the knuckle and a strip of the wall), kept below the plate by the gap. The pin's hole goes
    // through them all: with the pin's play through the lid's, where it turns, and tight through the body's, so it stays.
    let bodyKnuckles: ManifoldSolid | null = null;
    // What a flush hinge or a pivot lid takes out of the body: the slots for the lid's knuckles, the pins' holes.
    let bodyCuts: ManifoldSolid | null = null;
    const along = (from: number, to: number, radius: number, y: number, z: number) =>
      keep(created, keep(created, keep(created, runtime.Manifold.cylinder(to - from, radius, radius, HINGE_SIDES)).rotate([0, 90, 0])).translate([from, y, z]));
    // A profile given as (y, z) points drawn out along x from `from` to `to`: extruded along its own z, then turned so
    // that z runs along x (its x becomes -z, its y stays y).
    const acrossAlong = (from: number, to: number, points: [number, number][]) => {
      const profile = keep(created, new runtime.CrossSection([points.map(([y, z]): [number, number] => [-z, y])], "NonZero"));
      if (profile.area() < 1e-6) return null;
      return keep(created, keep(created, keep(created, profile.extrude(to - from)).rotate([0, 90, 0])).translate([from, 0, 0]));
    };
    // A round hole with a point on the `tip` side (+1 up, -1 down) at 45 degrees, cut flat at `reach` from its middle.
    const teardropAlong = (from: number, to: number, radius: number, tip: 1 | -1, reach: number, y: number, z: number) => {
      const height = Math.max(radius, Math.min(radius * Math.SQRT2, reach));
      const half = radius * Math.SQRT2 - height;
      const point: [number, number][] = half > 1e-6 ? [[-tip * height, -half], [-tip * height, half]] : [[-tip * height, 0]];
      const profile = keep(created, runtime.CrossSection.hull([keep(created, runtime.CrossSection.circle(radius, HINGE_SIDES)), point]));
      return keep(created, keep(created, keep(created, profile.extrude(to - from)).rotate([0, 90, 0])).translate([from, y, z]));
    };
    const unturned = (solid: ManifoldSolid) => (turn ? keep(created, solid.rotate([0, 0, -turn])) : solid);
    const unionOf = (solids: ManifoldSolid[]) => (solids.length === 1 ? solids[0] : keep(created, runtime.Manifold.union(solids)));
    // A flush hinge's end plugs, worked out with the hinge at the back: laid beside the lid further down.
    const plugPieces: ManifoldSolid[] = [];
    const openingArcCut = (plan: Exclude<ReturnType<typeof hingePlan>, null | undefined | { error: unknown }>, lip?: ManifoldSolid) => {
      // As a hinged cap or plug swings up, the lower edge of its rim or lip in front moves towards the body's wall until
      // it rises past the body's top: what the body's top sweeps through, seen from the lid, is taken off so the lid opens
      // without catching (Discussion #1220). On a flush hinge, exclude the hinge zone behind the lip cut so the sweep
      // never touches the lid's knuckles and stays a simple wall slice.
      const band = keep(created, up.intersect(keep(created, keep(created, runtime.Manifold.cube([box.max[0] - box.min[0] + 2, box.max[1] - box.min[1] + 2, options.depth + 1])).translate([box.min[0] - 1, box.min[1] - 1, top - options.depth - 1]))));
      let turnedBand = turn ? keep(created, band.rotate([0, 0, turn])) : band;
      if (style === "flush") {
        const tb = turnedBand.boundingBox();
        const cutY = plan.axisY - plan.radius - options.hingeGap;
        if (cutY > tb.min[1]) {
          turnedBand = keep(created, turnedBand.intersect(keep(created, keep(created, runtime.Manifold.cube([tb.max[0] - tb.min[0] + 2, cutY - tb.min[1] + 1, options.depth + 3])).translate([tb.min[0] - 1, tb.min[1] - 1, top - options.depth - 2]))));
        }
      }
      const there = keep(created, turnedBand.translate([0, -plan.axisY, -plan.axisZ]));
      const swept: ManifoldSolid[] = [];
      for (let angle = 1; angle <= CAP_HINGE_SWEEP; angle += 1) {
        const wall = unturned(keep(created, keep(created, there.rotate([angle, 0, 0])).translate([0, plan.axisY, plan.axisZ])));
        // Only where it runs into the lip: ninety walls put together took seconds, and most lids open freely anyway.
        if (!lip) {
          swept.push(wall);
          continue;
        }
        const met = keep(created, lip.intersect(wall));
        if (met.volume() <= 1e-7) continue;
        // And of that wall only the stretch the lip runs into.
        for (const piece of met.decompose().map((part) => keep(created, part))) {
          const { min, max } = piece.boundingBox();
          swept.push(keep(created, wall.intersect(keep(created, keep(created, runtime.Manifold.cube([max[0] - min[0] + 0.2, max[1] - min[1] + 0.2, max[2] - min[2] + 0.2])).translate([min[0] - 0.1, min[1] - 0.1, min[2] - 0.1])))));
        }
      }
      if (!swept.length) return null;
      let cut = keep(created, runtime.Manifold.union(swept));
      if (options.type === "plug") {
        cut = keep(created, cut.intersect(keep(created, keep(created, runtime.Manifold.cube([box.max[0] - box.min[0] + 4, box.max[1] - box.min[1] + 4, top - box.min[2] + 2])).translate([box.min[0] - 2, box.min[1] - 2, box.min[2] - 2]))));
      }
      return cut;
    };
    const beforeHinge = made;
    if (plan && style === "flush") {
      // In the wall: the knuckles take turns as outside, flush with the back face and the lid's top. The body's grow out
      // of the wall's inner face on a 45 degree slope where they reach into the opening; the wall is cut round the lid's
      // and the lid's plate round the body's, by the gap, and behind the axis only the round knuckles stay. The lid's lip
      // stops short of the body's knuckles.
      const clearance = plan.radius + options.hingeGap;
      // Where the end knuckles end when they run on past the straight back: with end plugs, and without them on a box with
      // rounded corners (Discussion #1387).
      const ends = endPlugs ?? cornerKnuckles;
      const lidPieces: ManifoldSolid[] = [];
      const bodyPieces: ManifoldSolid[] = [];
      const notches: ManifoldSolid[] = [];
      const slots: ManifoldSolid[] = [];
      // The body's outline standing from below the bottom to above the lid's top, with the hinge at the back.
      const outlineColumn = ends ? prism(keep(created, outline.rotate(turn)), box.min[2] - 1, top + options.thickness + 1) : null;
      plan.segments.forEach(([from, to], index) => {
        const round = along(from, to, plan.radius, plan.axisY, plan.axisZ);
        const room = along(from - options.hingeGap + 0.01, to + options.hingeGap - 0.01, clearance, plan.axisY, plan.axisZ);
        if (index % 2) {
          lidPieces.push(round);
          slots.push(room);
        } else {
          // With end plugs, and on a box with rounded corners without them, the end knuckles run on to where the hinge's
          // line leaves the body, cut to its outline, so the pin's hole (and the plugs' pockets) end in the body's own outer
          // face: on a box with rounded corners, the end knuckles fill the corners instead of the wall being cut round the
          // axis there, which left a notch in each corner.
          const start = ends && index === 0 ? ends.outer[0] - 1 : from;
          const end = ends && index === plan.segments.length - 1 ? ends.outer[1] + 1 : to;
          const knuckle = start === from && end === to ? round : along(start, end, plan.radius, plan.axisY, plan.axisZ);
          const strip = keep(created, keep(created, runtime.Manifold.cube([end - start, 0.4, plan.axisZ - plan.low])).translate([start, plan.innerBack, plan.low]));
          const piece = keep(created, runtime.Manifold.hull([knuckle, strip]));
          bodyPieces.push(outlineColumn && knuckle !== round ? keep(created, piece.intersect(outlineColumn)) : piece);
          notches.push(room);
        }
      });
      // Where the back runs on past the straight stretch into rounded corners, the end knuckles fill them, and the plate is
      // cut round them there too, wherever the outline runs on past the knuckle at all: on into the room round the knuckle
      // along the straight stretch, so no sliver of the plate stays standing between the two cuts.
      const across = acrossAt(turnedOutline, plan.axisY);
      if (across && ends) {
        for (const [outer, knuckle, toward] of [[across[0] - 1, plan.start, -1], [across[1] + 1, plan.end, 1]] as const) {
          if ((outer - knuckle) * toward <= 1) continue;
          const span = (end: number) => along(Math.min(outer, end), Math.max(outer, end), clearance, plan.axisY, plan.axisZ);
          notches.push(span(knuckle + toward * (options.hingeGap - 0.02)));
        }
      }
      // The lip stops short of the knuckles; where they run on into the corners, of the end knuckles' slopes there too.
      const lipFrom = ends ? ends.outer[0] - 1 : plan.start - options.hingeGap - 0.5;
      const lipTo = ends ? ends.outer[1] + 1 : plan.end + options.hingeGap + 0.5;
      const lipCut = keep(created, keep(created, runtime.Manifold.cube([lipTo - lipFrom, plan.backY - (plan.axisY - clearance) + 1, top - box.min[2] + 1])).translate([lipFrom, plan.axisY - clearance, box.min[2] - 1]));
      // The pin's hole along the whole hinge, `radius` round: the lid's with the play, the body's tight; where the end
      // knuckles run on into the corners, out through their outer faces.
      const holeFrom = (ends ? ends.outer[0] : plan.start) - 1;
      const holeTo = (ends ? ends.outer[1] : plan.end) + 1;
      const holeFor = (radius: number, tip: 1 | -1) => unturned(options.hingeTeardrop ? teardropAlong(holeFrom, holeTo, radius, tip, plan.radius - TEARDROP_WALL, plan.axisY, plan.axisZ) : along(holeFrom, holeTo, radius, plan.axisY, plan.axisZ));
      const bodyHole = holeFor(plan.bodyHole, 1);
      // Behind the axis only the knuckles stay, round about it: a square corner of the plate there would swing down into
      // the wall as the lid opens.
      const behind = keep(created, keep(created, runtime.Manifold.cube([(across ? across[1] - across[0] : plan.end - plan.start) + 20, plan.backY - plan.axisY + 1, options.thickness + 2])).translate([(across ? across[0] : plan.start) - 10, plan.axisY, top - 1]));
      made = keep(created, keep(created, made.subtract(unturned(lipCut))).subtract(unturned(behind)));
      made = keep(created, keep(created, keep(created, made.add(unturned(unionOf(lidPieces)))).subtract(unturned(unionOf(notches)))).subtract(holeFor(plan.lidHole, -1)));
      let knuckleHoles = bodyHole;
      if (endPlugs && outlineColumn) {
        // End plugs: over the plug's depth at each end the hole is a square instead, `half` from its middle to each side,
        // standing on a corner so its top is a point at 45 degrees, as the teardrop's (which lies within it), and it prints
        // without droop; its corners are cut flat where they would leave less than TEARDROP_WALL of the knuckle, as the
        // teardrop's point is. The body's square is as tight round the pin as its round holes, so the pin goes in through it
        // before the plugs; each plug is that square HINGE_PIN_GRIP smaller all round (a little thicker than a piece of
        // filament, more so for a printed pin's roomier hole), so it sits tight and cannot turn, and its outer end is cut to the
        // body's outline, flush with it.
        const squareAlong = (from: number, to: number, half: number, corner: number) => {
          const square = keep(created, keep(created, runtime.CrossSection.square([2 * half, 2 * half], true)).rotate(45));
          const profile = keep(created, square.intersect(keep(created, runtime.CrossSection.square([2 * corner, 2 * corner], true))));
          return keep(created, keep(created, keep(created, profile.extrude(to - from)).rotate([0, 90, 0])).translate([from, plan.axisY, plan.axisZ]));
        };
        const corner = plan.radius - TEARDROP_WALL;
        const [left, right] = endPlugs.outer;
        const pockets = unionOf([squareAlong(left - 1, left + endPlugs.depth, plan.bodyHole, corner), squareAlong(right - endPlugs.depth, right + 1, plan.bodyHole, corner)]);
        const plugHalf = plan.bodyHole - HINGE_PIN_GRIP;
        for (const [from, to] of [[left - 1, left + endPlugs.depth], [right - endPlugs.depth, right + 1]] as const) {
          plugPieces.push(keep(created, squareAlong(from, to, plugHalf, corner - HINGE_PIN_GRIP).intersect(outlineColumn)));
        }
        knuckleHoles = keep(created, bodyHole.add(unturned(pockets)));
      }
      // The wall's filling: the opening behind the knuckles' depth, straight down to the floor and no further out than
      // the body's hull. It follows rounded inner corners, and the lid's knuckles get their slots in it as in the wall.
      if (wallFillFace !== null) {
        const turnedRoom = keep(created, opening.rotate(turn));
        const bounds = turnedRoom.bounds();
        if (bounds.max[1] > wallFillFace + 0.01) {
          const behindFace = keep(created, keep(created, runtime.CrossSection.square([bounds.max[0] - bounds.min[0] + 2, bounds.max[1] - wallFillFace + 1])).translate([bounds.min[0] - 1, wallFillFace]));
          // A hair into the wall all round, so the filling and the wall join instead of only touching.
          const room = keep(created, keep(created, turnedRoom.offset(WALL_FILL_OVERLAP, "Miter")).intersect(behindFace));
          const column = prism(room, box.min[2] + WALL_FILL_OVERLAP, top);
          bodyPieces.push(keep(created, column.intersect(keep(created, keep(created, up.hull()).rotate([0, 0, turn])))));
        }
      }
      bodyKnuckles = keep(created, unturned(unionOf(bodyPieces)).subtract(knuckleHoles));
      // The pin's hole runs through the wall too, where the knuckles reach into it: as tight, for these cuts are grouped
      // with the body and its knuckles and so cut them as well. So do the plugs' pockets.
      bodyCuts = keep(created, unturned(unionOf(slots)).add(knuckleHoles));
    } else if (pivot) {
      // The plate's back edge becomes a round bar the plate turns about, clear of the back wall by the gap; a pin from
      // outside through each side wall into the bar's end (teardrops, each pointing up as its part is printed), tight in
      // the wall and with the pin's play in the bar, so the bar turns on the pins and they stay in the walls. A ledge
      // round the opening's other sides, a plate's thickness down, holds the lid level; its underside steps back at
      // 45 degrees, so the body still prints upright without support.
      const back = keep(created, keep(created, runtime.Manifold.cube([pivot.outer[1] - pivot.outer[0] + 20, 100, top - box.min[2] + 20])).translate([pivot.outer[0] - 10, pivot.axisY, box.min[2] - 10]));
      const bar = along(pivot.barFrom, pivot.barTo, pivot.radius, pivot.axisY, pivot.axisZ);
      const pinHole = (from: number, to: number, radius: number, tip: 1 | -1) => (options.hingeTeardrop ? teardropAlong(from, to, radius, tip, pivot.radius - TEARDROP_WALL, pivot.axisY, pivot.axisZ) : along(from, to, radius, pivot.axisY, pivot.axisZ));
      const barHoles = unionOf([pinHole(pivot.barFrom - 1, pivot.barFrom + pivot.depth, pivot.lidHole, -1), pinHole(pivot.barTo - pivot.depth, pivot.barTo + 1, pivot.lidHole, -1)]);
      made = keep(created, keep(created, keep(created, made.subtract(unturned(back))).add(unturned(bar))).subtract(unturned(barHoles)));
      let pivotOuterLeft = pivot.outer[0];
      let pivotOuterRight = pivot.outer[1];
      if (pivotWiden) {
        const atAxis = acrossAt(turnedPolygons(filled(runtime, keep(created, up.slice(Math.max(box.min[2] + 0.05, pivot.axisZ))), created).toPolygons() as Point[][], turn), pivot.axisY);
        if (atAxis) {
          pivotOuterLeft = Math.min(pivotOuterLeft, atAxis[0]);
          pivotOuterRight = Math.max(pivotOuterRight, atAxis[1]);
        }
      }
      bodyCuts = unturned(unionOf([pinHole(pivotOuterLeft - 1, pivot.inner[0] + 0.5, pivot.bodyHole, 1), pinHole(pivot.inner[1] - 0.5, pivotOuterRight + 1, pivot.bodyHole, 1)]));
      // The ledge, in three steps of a third of its width each, kept clear of the bar's turn at the back.
      const ledgeTop = top - options.thickness;
      const steps: ManifoldSolid[] = [];
      for (let step = 0; step < 3; step += 1) {
        const width = PIVOT_LEDGE * (3 - step) / 3;
        const stepLow = ledgeTop - PIVOT_LEDGE * (step + 1) / 3;
        const ringOuter = pivotWiden && pivotLowOpen
          ? keep(created, keep(created, pivotLowOpen.offset(0.4, "Miter", 2, 48)).intersect(outline))
          : opening;
        const ring = keep(created, ringOuter.subtract(keep(created, opening.offset(-width, "Miter", 2, 48))));
        steps.push(prism(ring, stepLow, ledgeTop - PIVOT_LEDGE * step / 3));
      }
      const barRoom = keep(created, keep(created, runtime.Manifold.cube([pivot.outer[1] - pivot.outer[0] + 20, 100, top - box.min[2] + 20])).translate([pivot.outer[0] - 10, pivot.axisY - pivot.radius - options.hingeGap, box.min[2] - 10]));
      bodyKnuckles = keep(created, unionOf(steps).subtract(unturned(barRoom)));
    } else if (plan) {
      const lidPieces: ManifoldSolid[] = [];
      const bodyPieces: ManifoldSolid[] = [];
      const stripTop = Math.min(plan.axisZ, top - options.hingeGap);
      // As tall as the lid: its plate's, or with a stacking top up to the tray's rim.
      const lidThickness = lidTop - top;
      // With a stacking top the axis is high over the rim: the body's knuckles are then grown out of the back wall as far
      // below the rim as twice the axis is above it, so each stands on the wall with a broad, strong root (a strip just under
      // the rim left the arm over the rim about a millimetre thick, which breaks off).
      const stripLow = stackTop
        ? Math.max(box.min[2] + 0.4, Math.min(plan.low, top - 2 * (plan.axisZ - top)))
        : Math.min(plan.low, stripTop - 1);
      // On a round side the wall falls away from the hinge's line: the lid's web reaches in to its plate's edge, and
      // under each of the body's knuckles a block reaches in to the wall, its underside on the same 45 degree slope.
      const webReach = plan.curved ? plan.reach : 0.3;
      const blockLow = Math.max(box.min[2] + 0.4, stripLow - plan.reach);
      // On an inward-leaning or waisted wall the back face recedes behind plan.backY at the knuckles' height, so the
      // body's knuckles would float detached unless anchored back into the wall on a 45 degree slope.
      let recedeAnchor: { yTop: number; yLow: number; lowZ: number } | null = null;
      if (follow && !plan.curved) {
        const turnedUp = turn ? keep(created, up.rotate([0, 0, turn])) : up;
        const band = keep(created, keep(created, runtime.Manifold.cube([plan.end - plan.start, 4000, Math.max(0.1, stripTop - stripLow)])).translate([plan.start, plan.backY - 2000, stripLow]));
        const atStrip = keep(created, turnedUp.intersect(band));
        if (!atStrip.isEmpty()) {
          const yTop = atStrip.boundingBox().max[1];
          if (plan.backY - yTop > 0.15 && plan.backY - yTop <= MAX_HINGE_BULGE) {
            const reach = plan.backY - yTop + 0.4;
            const lowZ = Math.max(box.min[2] + 0.4, stripLow - reach);
            const lowBand = keep(created, keep(created, runtime.Manifold.cube([plan.end - plan.start, 4000, Math.max(0.5, stripLow - lowZ + 0.5)])).translate([plan.start, plan.backY - 2000, lowZ]));
            const atLow = keep(created, turnedUp.intersect(lowBand));
            const yLow = atLow.isEmpty() ? yTop : Math.min(yTop, atLow.boundingBox().min[1] < yTop ? atLow.boundingBox().max[1] : yTop);
            recedeAnchor = { yTop: yTop - 0.4, yLow: yLow - 0.4, lowZ: Math.max(box.min[2] + 0.4, stripLow - (plan.backY - (yLow - 0.4))) };
          }
        }
      }
      plan.segments.forEach(([from, to], index) => {
        const round = along(from, to, plan.radius, plan.axisY, plan.axisZ);
        if (index % 2) {
          if (options.type === "cap") {
            // A cap's knuckle (Discussion #1220): a fin behind its rim from the axis up to the plate's top, its outer face
            // straight up and its inner face sloping in to the rim, so it prints on the plate without support as the cap
            // lies turned over. On a round side it reaches in to the rim; what would reach into the body is taken off below.
            const rimBottom = top - options.depth;
            const rimOut = plan.backY + options.gap + options.wall;
            const fin = keep(created, keep(created, runtime.Manifold.cube([to - from, plan.axisY + plan.radius - (rimOut - webReach), lidTop - rimBottom])).translate([from, rimOut - webReach, rimBottom]));
            lidPieces.push(keep(created, runtime.Manifold.hull([round, fin])));
          } else if (stackTop) {
            // Printed upright: the knuckle on a 45 degree slope from the lid's back face above the flare.
            const strip = keep(created, keep(created, runtime.Manifold.cube([to - from, webReach, lidTop - top - flareHeight])).translate([from, plan.backY - webReach, top + flareHeight]));
            lidPieces.push(keep(created, runtime.Manifold.hull([round, strip])));
          } else {
            const web = keep(created, keep(created, runtime.Manifold.cube([to - from, plan.axisY - plan.backY + webReach, options.thickness])).translate([from, plan.backY - webReach, top]));
            lidPieces.push(round, web);
          }
        } else if (!plan.dots) {
          if (plan.curved) {
            const block = acrossAlong(from, to, [[plan.backY - plan.reach, blockLow], [plan.backY, stripLow], [plan.backY, stripTop], [plan.backY - plan.reach, stripTop]]);
            if (block) bodyPieces.push(block);
          }
          if (recedeAnchor) {
            const block = acrossAlong(from, to, [[recedeAnchor.yLow, recedeAnchor.lowZ], [plan.backY, stripLow], [plan.backY, stripTop], [recedeAnchor.yTop, stripTop]]);
            if (block) bodyPieces.push(block);
          }
          const strip = keep(created, keep(created, runtime.Manifold.cube([to - from, 0.4, stripTop - stripLow])).translate([from, plan.backY - 0.4, stripLow]));
          // The hull rises steeply from the strip to the knuckle, close past the plate's back edge: what lies within
          // the gap behind the back and above the gap below the plate is taken off, so the gap is kept there too.
          const clear = keep(created, keep(created, runtime.Manifold.cube([to - from + 2, options.hingeGap + 1, lidThickness + options.hingeGap + 2 * plan.radius])).translate([from - 1, plan.backY - 1, top - options.hingeGap]));
          bodyPieces.push(keep(created, keep(created, runtime.Manifold.hull([round, strip])).subtract(clear)));
        }
      });
      if (plan.dots) {
        // A dot hinge's outer parts (Discussion #2924) reach in to the wall's face at each height, the furthest in it is
        // beside them. Where the wall is open (a window), what lies behind the opening is not it: its hull is taken there.
        const wallAt = (z: number, from: number, to: number) => {
          const section = keep(created, up.slice(Math.min(rim, Math.max(box.min[2] + 0.05, z))));
          const faces = (polygons: Point[][]) => [from, (from + to) / 2, to].map((x) => Math.max(...polygons.flatMap((polygon) => polygon.flatMap((point, index) => {
            const next = polygon[(index + 1) % polygon.length];
            if ((point[0] - x) * (next[0] - x) > 0 || point[0] === next[0]) return [];
            return [point[1] + ((x - point[0]) / (next[0] - point[0])) * (next[1] - point[1])];
          }))));
          const hull = faces(turnedPolygons(keep(created, section.hull()).toPolygons() as Point[][], turn));
          const met = faces(turnedPolygons(section.toPolygons() as Point[][], turn)).map((face, index) => (hull[index] - face > 2 * plan.radius ? hull[index] : face)).filter(Number.isFinite);
          return met.length ? Math.min(...met) : plan.backY;
        };
        // Under a stacking top they grow out of the wall as far below the rim as the pin hinge's knuckles do.
        const low = Math.min(plan.low, stackTop ? stripLow : plan.low);
        const wallThickness = innerBack !== undefined ? plan.backY - innerBack : Infinity;
        const wallReach = wallThickness < 0.5 ? Math.max(0.1, wallThickness * 0.5) : undefined;
        bodyPieces.push(...lidHingeDotParts(runtime, plan.dots, { ...plan, low }, { bottom: box.min[2], wallTop: stripTop, clearFrom: top - options.hingeGap, top: lidTop, wallAt, wallReach }, (value) => keep(created, value)));
      }
      // A teardrop hole points up as each part is printed: the body stands upright, the lid lies turned over, so its
      // point faces the lid's inside. The pin turns in the lid's round part, with its play; in the body's it sits tight
      // (#1220). The body's point is the lower for its smaller round, so it keeps more than TEARDROP_WALL above it.
      const holeFor = (radius: number, tip: 1 | -1) => unturned(options.hingeTeardrop ? teardropAlong(plan.start - 1, plan.end + 1, radius, tip, plan.radius - TEARDROP_WALL, plan.axisY, plan.axisZ) : along(plan.start - 1, plan.end + 1, radius, plan.axisY, plan.axisZ));
      // With a stacking top the lid prints upright too, so its point faces up as well.
      let lidKnuckles = unturned(keep(created, runtime.Manifold.union(lidPieces)));
      // A cap's knuckles are kept out of the room inside its rim, where the body goes.
      if (options.type === "cap") {
        lidKnuckles = keep(created, lidKnuckles.subtract(prism(inner, box.min[2] - 1, top)));
        if (capRoom && keep(created, lidKnuckles.intersect(capRoom)).volume() > 1e-6) {
          lidKnuckles = keep(created, lidKnuckles.subtract(capRoom));
        }
        if (capBulge > 0) {
          const rimBottom = top - options.depth;
          const belowRim = keep(created, keep(created, runtime.Manifold.cube([plan.end - plan.start + 4, 2000 + capBulge + options.gap, rimBottom - (box.min[2] - 1)])).translate([plan.start - 2, plan.backY - 2000, box.min[2] - 1]));
          lidKnuckles = keep(created, lidKnuckles.subtract(unturned(belowRim)));
        }
      }
      const lidHoles = plan.dots ? unturned(unionOf(lidHingeDotHollows(runtime, plan.dots, plan, (value) => keep(created, value)))) : holeFor(plan.lidHole, stackTop ? 1 : -1);
      made = keep(created, keep(created, made.add(lidKnuckles)).subtract(lidHoles));
      if (options.type === "cap") {
        const cut = openingArcCut(plan);
        if (cut) {
          made = keep(created, made.subtract(cut));
          if (capBulge > 0) {
            const pieces = made.decompose().map((piece) => keep(created, piece));
            const held = pieces.filter((piece) => piece.boundingBox().max[2] > top + 1e-6);
            if (held.length && held.length < pieces.length) made = unionOf(held);
          }
        }
      }
      if (snap) {
        // A snap-in hinge (Discussion #1969): each of the lid's knuckles is a clip, open towards the back (+y) through a
        // slot a little narrower than the pin, with a 45 degree lead-in where it leaves the knuckle. Turned up to stand
        // upright the slot points down: the lid is set onto the pin from above and pressed until it clicks, and when it
        // is closed it does not lift off. The slot reaches past the knuckle's ends by half the gap, so no face lies flush.
        const half = Math.max(HINGE_SNAP_MIN_OPENING, options.hingePin - HINGE_SNAP_GRIP) / 2;
        const outer = plan.axisY + plan.radius + 0.05;
        const leadFrom = plan.axisY + Math.sqrt(Math.max(0, plan.radius ** 2 - half ** 2)) - HINGE_SNAP_LEAD_IN;
        const flare = outer - leadFrom;
        const slot: [number, number][] = [
          [plan.axisY, plan.axisZ - half], [leadFrom, plan.axisZ - half], [outer, plan.axisZ - half - flare],
          [outer, plan.axisZ + half + flare], [leadFrom, plan.axisZ + half], [plan.axisY, plan.axisZ + half],
        ];
        const slots = plan.segments
          .filter((_, index) => index % 2)
          .map(([from, to]) => acrossAlong(from - options.hingeGap / 2, to + options.hingeGap / 2, slot))
          .filter((solid): solid is ManifoldSolid => solid !== null);
        if (slots.length) made = keep(created, made.subtract(unturned(unionOf(slots))));
      }
      let knuckleBody = unturned(keep(created, runtime.Manifold.union(bodyPieces)));
      // A block reaching in past a thin round wall is kept out of the opening.
      if (plan.curved) knuckleBody = keep(created, knuckleBody.subtract(keep(created, keep(created, opening.extrude(top - box.min[2] + 2)).translate([0, 0, box.min[2] - 1]))));
      // With a snap-in hinge the pin is the body's, round, from its first knuckle to its last: printed upright, it spans
      // the lid's knuckles as a short bridge. Otherwise the body's knuckles take the pin tight, or have dots instead of it.
      bodyKnuckles = plan.dots ? knuckleBody : snap
        ? keep(created, knuckleBody.add(unturned(along(plan.start, plan.end, options.hingePin / 2, plan.axisY, plan.axisZ))))
        : keep(created, knuckleBody.subtract(holeFor(plan.bodyHole, 1)));
    }
    // A plug whose lip already clears the wall stays exactly as it is, down to its mesh.
    if (plan && options.type === "plug") {
      // The lip alone: what hangs down from the hinge stands behind the wall and never comes near its inside.
      const lip = keep(created, beforeHinge.trimByPlane([0, 0, -1], -top));
      const cut = openingArcCut(plan, lip);
      if (cut && keep(created, made.intersect(cut)).volume() > 1e-6) {
        made = keep(created, made.subtract(cut));
        // Slivers of the lip cut free of the plate would lie about the print bed: they go.
        const pieces = made.decompose().map((piece) => keep(created, piece));
        const held = pieces.filter((piece) => piece.boundingBox().max[2] > top + 1e-6);
        if (held.length && held.length < pieces.length) made = unionOf(held);
      }
    }
    // The latches, on the side the lid opens at (and the back without a hinge), each worked out with its side turned to the
    // front (least y), the wall facing -y, and turned back after. The body's cheeks stand out of its wall below the rim,
    // their round ends about the pin and their undersides sloping in to the wall at 45 degrees, so it prints upright
    // without support; the lid's hang from a nose at its plate's edge, clear of the body's wall, and rise from the plate as
    // the lid is printed turned over. The two pins are `spacing` apart, the lid's as high as the clip's socket allows.
    let latchBody: ManifoldSolid | null = null;
    let latchMeasures: LidLatchMeasures | null = null;
    // Clips printed in place on the lid's pins (Discussion #2047), as the lid closes.
    let clipsInPlace: ManifoldSolid | null = null;
    let latchCount = 0;
    // Slide latches (Discussion #1587), worked out in the same turned frame, `out` measured from the wall's face outward:
    // - the lid gets a nose in front of the wall, hanging from its plate, with a pocket in its front that is closed below
    //   at the left and open below further right;
    // - the body a rail below the nose with a dovetail slot along the wall, closed at the left end, open at the right one,
    //   its underside sloping to the wall at 45 degrees, and a small bump above and below the slot near the open end that
    //   keeps the slider in;
    // - the slider, printed flat beside the lid and slid into the rail from the right: a plate in front of rail and nose,
    //   a dovetail key behind it in the slot, a tongue at the top that goes into the nose's pocket when it is slid left
    //   (the lid is held) and comes out under the open part when slid right (the lid is free), grip ribs, and on its front
    //   an arrow pointing right, the way it opens, under the label the editor cuts in.
    let sliderSolid: ManifoldSolid | null = null;
    const sliderLabelSpots: { point: [number, number, number]; width: number; height: number }[] = [];
    let sliderMeasures: { width: number; travel: number; play: number } | null = null;
    // Barrel bolts (Discussion #1587), as on a door, in the same turned frame (`out` from the wall's face outward): a tube
    // along the wall just below the rim, its bore a teardrop pointing up and its underside sloping to the wall at 45
    // degrees, and the bolt in it printed in place, its knob standing up through a slot in the tube's top. Slid right by
    // `boltTravel` its end goes into a keeper hanging from the lid's plate in front of the wall, and the lid is held; at
    // either end of the slot the knob tips forward into a notch and keeps the bolt there. The bolts stay where they print,
    // a body of their own; the label stands raised on the wall below the tube under the knob's open place.
    let boltSolid: ManifoldSolid | null = null;
    const boltLabelSpots: { point: [number, number, number]; normal: [number, number, number]; height: number }[] = [];
    // Measure how far a non-straight wall stands out in front of `front` (to keep latches clear of rounded/chamfered/
    // outward-leaning walls) or recedes behind `latchFront` at a body piece's height (so body hardware stays anchored).
    const latchWallFor = (sideTurn: number) => (sideTurn ? keep(created, up.rotate([0, 0, sideTurn])) : up);
    const latchWallBulge = (turnedUp: ManifoldSolid, x0: number, x1: number, zLow: number, zHigh: number, front: number) => {
      const lo = Math.max(box.min[2], zLow);
      if (!follow || zHigh <= lo + 0.01) return 0;
      const slab = keep(created, keep(created, runtime.Manifold.cube([x1 - x0, MAX_HINGE_BULGE + 2, zHigh - lo])).translate([x0, front - MAX_HINGE_BULGE - 1, lo]));
      const wall = keep(created, turnedUp.intersect(slab));
      if (wall.isEmpty()) return 0;
      const b = front - wall.boundingBox().min[1];
      return b > 0.05 && b <= MAX_HINGE_BULGE ? b : 0;
    };
    const latchWallRecede = (turnedUp: ManifoldSolid, x0: number, x1: number, zLow: number, zHigh: number, latchFront: number) => {
      const lo = Math.max(box.min[2], zLow);
      if (!follow || zHigh <= lo + 0.01) return 0;
      const slab = keep(created, keep(created, runtime.Manifold.cube([x1 - x0, MAX_HINGE_BULGE + 3, zHigh - lo])).translate([x0, latchFront - 1, lo]));
      const wall = keep(created, turnedUp.intersect(slab));
      if (wall.isEmpty()) return 0;
      const r = wall.boundingBox().min[1] - latchFront;
      if (r <= 0.15 || r > MAX_HINGE_BULGE) return 0;
      // A window in the wall is no wall that recedes: what lies behind it is a divider or the back wall.
      const across = keep(created, keep(created, runtime.Manifold.cube([4000, MAX_HINGE_BULGE + 3, zHigh - lo])).translate([-2000, latchFront - 1, lo]));
      return r > keep(created, turnedUp.intersect(across)).boundingBox().min[1] - latchFront + 1 ? 0 : r;
    };
    if (options.latches > 0 && options.latchStyle === "bolt") {
      const rb = options.boltDiameter / 2;
      const g = options.boltPlay;
      const travel = options.boltTravel + 2;
      const rt = lidBoltTubeRadius(options.boltDiameter, g);
      const axisOut = rt - 0.4;
      const zc = top - g - rt;
      const knobW = 3;
      // The knob's slot is at least as wide as the bore's flat roof, so no ledge of it is left hanging along the slot.
      const boreTip = lidBoltTearTip(rb + g, rt, true);
      const knobT = Math.max(Math.min(3, rb), 2 * (boreTip.halfWidth - g));
      const knobUp = 4;
      const boltLength = Math.max(18, travel + knobW + 10);
      const tubeLength = boltLength + 1;
      const keeperLength = travel + 1;
      const span = tubeLength + 0.6 + keeperLength;
      // The tube's underside: a keel pointing down at 45 degrees under the tube, and from it a 45 degree slope to the wall
      // down to here, so nothing of it hangs flatter than that.
      const lowest = zc - rt * Math.SQRT2 - axisOut;
      const zb = box.min[2];
      if (lowest < zb) return { error: { code: "latchBodyLow", height: Math.ceil((top - lowest + 1) * 2) / 2 } };
      const frontTurn = options.hinge ? turn : 0;
      const sides = lidLatchSides(options, frontTurn);
      const bodyPieces: ManifoldSolid[] = [];
      const lidPieces: ManifoldSolid[] = [];
      const boltPieces: ManifoldSolid[] = [];
      let anyRecede = false;
      const cube = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => keep(created, keep(created, runtime.Manifold.cube([Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)])).translate([Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)]));
      for (const { turn: sideTurn, count: sideCount } of sides) {
        const places = lidLatchPlaces(turnedPolygons(outline.toPolygons() as Point[][], sideTurn), sideCount, span + 2, lidLatchMargin(sides, span + 2));
        if (!places) return { error: { code: "latchSideShort" } };
        const front = places.front;
        const turnedUp = latchWallFor(sideTurn);
        const sideBody: ManifoldSolid[] = [];
        const sideLid: ManifoldSolid[] = [];
        const sideBolt: ManifoldSolid[] = [];
        for (const m of places.places) {
          const xa = m - span / 2;
          const xb = xa + tubeLength;
          const k0 = xb + 0.6;
          const k1 = k0 + keeperLength;
          const bulge = latchWallBulge(turnedUp, xa, k1, zc - rt, top, front);
          const latchFront = front - bulge;
          const recede = latchWallRecede(turnedUp, xa, xb, zc - rt, zc + rt, latchFront);
          if (recede > 0) anyRecede = true;
          const ay = latchFront - axisOut;
          // A round rod along x from x0 to x1 about the tube's axis; with `tear`, a 45 degree roof over it (under it when
          // negative). Given `outer`, the outside that far from the axis, the roof is cut off flat where it would leave
          // less than LID_BOLT_TEAR_WALL of wall: its tip went through the tube's top at a large bolt (#2438).
          const rod = (x0: number, x1: number, radius: number, tear = 0, outer = Infinity, roundOutside = false) => {
            const round = keep(created, keep(created, keep(created, runtime.Manifold.cylinder(x1 - x0, radius, radius, HINGE_SIDES * 2)).rotate([0, 90, 0])).translate([x0, ay, zc]));
            if (!tear) return round;
            const { height, halfWidth } = lidBoltTearTip(radius, outer, roundOutside);
            const w = Math.max(0.01, halfWidth);
            const z = zc + tear * height;
            // Kept inside the tip's height, so neither the wall over it nor a keel's slope loses its hundredth.
            const tip = cube(x0, ay - w, tear > 0 ? z - 0.02 : z, x1, ay + w, tear > 0 ? z : z + 0.02);
            return keep(created, runtime.Manifold.hull([round, tip]));
          };
          const aboutAxis = (solid: ManifoldSolid, degrees: number) => keep(created, keep(created, keep(created, solid.translate([0, -ay, -zc])).rotate([degrees, 0, 0])).translate([0, ay, zc]));
          // The tube and the web to the wall under it, sloping at 45 degrees; the bore, and the slot for the knob with a
          // notch at each end the knob tips forward into.
          let tube = keep(created, runtime.Manifold.hull([rod(xa, xb, rt, -1), cube(xa, latchFront - 0.01, lowest - recede, xb, latchFront + 0.4 + recede, zc + rt)]));
          tube = keep(created, tube.subtract(rod(xa - 1, xb + 1, rb + g, 1, rt, true)));
          const knobOpen = xa + 4;
          const slot = cube(knobOpen - g, ay - knobT / 2 - g, zc, knobOpen + knobW + travel + g, ay + knobT / 2 + g, zc + rt + 1);
          tube = keep(created, tube.subtract(slot));
          for (const at of [knobOpen, knobOpen + travel]) {
            const band = cube(at - g, ay - knobT / 2 - g, zc, at + knobW + g, ay + knobT / 2 + g, zc + rt + 1);
            tube = keep(created, tube.subtract(keep(created, runtime.Manifold.union(Array.from({ length: 15 }, (_, step) => aboutAxis(band, (step + 1) * 5))))));
          }
          sideBody.push(tube);
          // The bolt, where it is open, with its knob standing up through the slot.
          sideBolt.push(keep(created, rod(xa, xa + boltLength, rb).add(cube(knobOpen, ay - knobT / 2, zc + rb - 0.5, knobOpen + knobW, ay + knobT / 2, zc + rt + knobUp))));
          // The keeper beside the tube's right end, hanging from the lid's plate in front of the wall to below the tube, its
          // hole a teardrop pointing down (up as the lid prints turned over), its mouth widened to lead the bolt in.
          let keeper = keep(created, cube(k0, ay - rt, zc - rt, k1, latchFront - g, top + options.thickness).add(cube(k0, ay - rt, top, k1, front + 1, top + options.thickness)));
          keeper = keep(created, keeper.subtract(rod(k0 - 1, k1 + 1, rb + 0.4, -1, rt)));
          // The mouth widens by the play only, so it does not eat into the keeper's wall round the hole (#2438).
          const lead = g + 0.01;
          keeper = keep(created, keeper.subtract(keep(created, keep(created, keep(created, runtime.Manifold.cylinder(lead, rb + 0.4 + lead, rb + 0.4, HINGE_SIDES * 2)).rotate([0, 90, 0])).translate([k0 - 0.01, ay, zc]))));
          sideLid.push(keeper);
          // The label's right end on the wall under the tube's slope, below the knob's open place.
          const labelZ = lowest - 3.5;
          if (labelZ - 3 > zb + 0.5) {
            const back = (point: [number, number, number]): [number, number, number] => {
              const a = (-sideTurn * Math.PI) / 180;
              return [point[0] * Math.cos(a) - point[1] * Math.sin(a), point[0] * Math.sin(a) + point[1] * Math.cos(a), point[2]];
            };
            const spot = back([knobOpen + knobW + 6, latchFront, labelZ]);
            const normal = back([0, -1, 0]);
            boltLabelSpots.push({ point: [spot[0], spot[2], -spot[1]], normal: [normal[0], normal[2], -normal[1]], height: 5 });
          }
          latchCount += 1;
        }
        const back = (solid: ManifoldSolid) => (sideTurn ? keep(created, solid.rotate([0, 0, -sideTurn])) : solid);
        bodyPieces.push(back(unionOf(sideBody)));
        lidPieces.push(back(unionOf(sideLid)));
        boltPieces.push(back(unionOf(sideBolt)));
      }
      let tubes = keep(created, anyRecede ? unionOf(bodyPieces).trimByPlane([0, 0, 1], box.min[2]) : unionOf(bodyPieces));
      if (hasOpening && !anyRecede) tubes = keep(created, tubes.subtract(prism(opening, box.min[2] - 1, top + 1)));
      latchBody = tubes;
      made = keep(created, made.add(unionOf(lidPieces)));
      boltSolid = unionOf(boltPieces);
    }
    // Snap hooks (Discussion #2047): the snap-fit from the shape library as a latch, in the same turned frame (`out` from
    // the wall's face outward). Each hook hangs from a nose in the plate's layer in front of the wall, its arm a gap clear
    // of the catch, and at its foot the barb points back at the wall: its top holds, its lead-in below slides over the
    // catch at 30 degrees from the way it goes. Under the barb a tab leans out at 45 degrees, to pull the hook off by. The
    // catch is a ledge on the wall below the rim, its underside level (it reaches out only by the undercut, which an
    // upright wall prints), its top falling back to the wall at 45 degrees. The arm is long enough that bending by the
    // undercut strains its root by no more than SNAP_HOOK_STRAIN, so PLA takes it, and the hooks print with the lid,
    // standing up from the plate as it lies turned over.
    let snapArm = 0;
    let snapHooks = false;
    if (options.latches > 0 && options.latchStyle === "snap") {
      const u = options.snapUndercut;
      const g = SNAP_HOOK_PLAY;
      const thick = DEFAULT_SNAP_FIT_THICKNESS;
      const w = options.latchWidth;
      const arm = lidSnapHookArm(u);
      const hold = top - arm;
      const land = 0.4;
      const barbLow = hold - land - u / Math.tan((30 * Math.PI) / 180);
      const tab = 2;
      const lowest = barbLow - tab;
      if (lowest < box.min[2]) return { error: { code: "latchBodyLow", height: Math.ceil((top - lowest + 1) * 2) / 2 } };
      const inner = u + g;
      const outer = inner + thick;
      const catchLow = hold + g;
      const frontTurn = options.hinge ? turn : 0;
      const sides = lidLatchSides(options, frontTurn);
      const bodyPieces: ManifoldSolid[] = [];
      const lidPieces: ManifoldSolid[] = [];
      // A prism along x of a profile in (out, z), out from the face at `front`.
      const along = (front: number, points: [number, number][], x0: number, x1: number) => keep(created, keep(created, keep(created, keep(created, new runtime.CrossSection([points.map(([o, z]): [number, number] => [front - o, z])], "NonZero")).extrude(x1 - x0)).rotate([90, 0, 90])).translate([x0, 0, 0]));
      // The hook's side: the nose over the wall's edge and out to the arm, the arm down its outer face to the tab, back up
      // the tab's inside and the barb's lead-in, the barb's holding face to the arm, and up the arm's inside to a small
      // chamfer at its root, under the nose.
      const hookFor = (bulge: number): [number, number][] => [
        [-(bulge + 1), top + options.thickness], [outer, top + options.thickness], [outer, barbLow], [outer + tab, lowest], [inner + tab, lowest],
        [inner, barbLow], [g, hold - land], [g, hold], [inner, hold], [inner, top - 1], [inner - 1, top], [-(bulge + 1), top],
      ];
      const ledgeFor = (recede: number): [number, number][] => recede > 0
        ? [[-(0.4 + recede), catchLow - recede], [0, catchLow], [u, catchLow], [u, catchLow + 0.6], [-(0.4 + recede), catchLow + 1 + u]]
        : [[-0.4, catchLow], [u, catchLow], [u, catchLow + 0.6], [-0.4, catchLow + 1 + u]];
      let anyRecede = false;
      for (const { turn: sideTurn, count: sideCount } of sides) {
        const places = lidLatchPlaces(turnedPolygons(outline.toPolygons() as Point[][], sideTurn), sideCount, w + 2, lidLatchMargin(sides, w + 2));
        if (!places) return { error: { code: "latchSideShort" } };
        const turnedUp = latchWallFor(sideTurn);
        const sideBody: ManifoldSolid[] = [];
        const sideLid: ManifoldSolid[] = [];
        for (const m of places.places) {
          const bulge = latchWallBulge(turnedUp, m - w / 2, m + w / 2, lowest, top, places.front);
          const latchFront = places.front - bulge;
          const recede = latchWallRecede(turnedUp, m - w / 2, m + w / 2, catchLow, catchLow + 1 + u, latchFront);
          if (recede > 0) anyRecede = true;
          sideLid.push(along(latchFront, hookFor(bulge), m - w / 2, m + w / 2));
          sideBody.push(along(latchFront, ledgeFor(recede), m - w / 2, m + w / 2));
          latchCount += 1;
        }
        const back = (solid: ManifoldSolid) => (sideTurn ? keep(created, solid.rotate([0, 0, -sideTurn])) : solid);
        bodyPieces.push(back(unionOf(sideBody)));
        lidPieces.push(back(unionOf(sideLid)));
      }
      let catches = keep(created, anyRecede ? unionOf(bodyPieces).trimByPlane([0, 0, 1], box.min[2]) : unionOf(bodyPieces));
      if (hasOpening && !anyRecede) catches = keep(created, catches.subtract(prism(opening, box.min[2] - 1, top + 1)));
      latchBody = catches;
      made = keep(created, made.add(unionOf(lidPieces)));
      snapArm = arm;
      snapHooks = true;
    }
    // Draw latches (Discussion #2047): an over-centre toggle latch printed in place on the box, worked out in the same
    // turned frame from the side view in lidDrawLatch.ts (o out from the wall's face, z up from the lid's pin, the parts
    // drawn out along the wall). The box gets two cheeks with the lever's pin between them, as a clip's, and a rest under
    // the lever's foot; the lid a pin between two cheeks hanging from a nose at its edge, as a clip's; and the lever with
    // the link on its cross pin print in place on the box, shut, a body of their own as the bolts are, together with the
    // loose support under each hook.
    let drawParts: ManifoldSolid | null = null;
    let drawWidth = 0;
    let drawPin = 0;
    if (options.latches > 0 && options.latchStyle === "draw") {
      const m = lidDrawLatchMeasures(options.latchWidth, options.drawClamp);
      // The lid's pin as high as lets the hook, pulled up onto it, stay below the lid's top.
      const zk = top + options.thickness - m.hookOutside;
      if (zk + m.lowest < box.min[2]) return { error: { code: "latchBodyLow", height: Math.ceil((top - zk - m.lowest) * 2) / 2 } };
      const sections = lidDrawLatchSections(runtime, m, created);
      const steps = HINGE_SIDES;
      const frontTurn = options.hinge ? turn : 0;
      const sides = lidLatchSides(options, frontTurn);
      const bodyPieces: ManifoldSolid[] = [];
      const lidPieces: ManifoldSolid[] = [];
      const partPieces: ManifoldSolid[] = [];
      const half = m.width / 2;
      const slot = m.linkWidth / 2 + m.play;
      let anyRecede = false;
      for (const { turn: sideTurn, count: sideCount } of sides) {
        const places = lidLatchPlaces(turnedPolygons(outline.toPolygons() as Point[][], sideTurn), sideCount, m.span, lidLatchMargin(sides, m.span));
        if (!places) return { error: { code: "latchSideShort" } };
        const front = places.front;
        const turnedUp = latchWallFor(sideTurn);
        const sideBody: ManifoldSolid[] = [];
        const sideLid: ManifoldSolid[] = [];
        const sideParts: ManifoldSolid[] = [];
        for (const middle of places.places) {
          const bulge = latchWallBulge(turnedUp, middle - m.span / 2, middle + m.span / 2, zk + m.lowest, top, front);
          const latchFront = front - bulge;
          // A side-view section drawn out along the wall from x0 to x1: o out from the face (less y), z up from the lid's pin.
          const along = (section: CrossSection, x0: number, x1: number) => keep(created, keep(created, section.extrude(x1 - x0)).transform([0, -1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, x1, latchFront, zk, 1]));
          const at = (x: number, o: number, z: number): [number, number, number] => [x, latchFront - o, zk + z];
          const disc = (x: number, [o, z]: [number, number], radius: number) => Array.from({ length: steps }, (_, step) => {
            const angle = (step / steps) * Math.PI * 2;
            return at(x, o + Math.sin(angle) * radius, z + Math.cos(angle) * radius);
          });
          // The box: a cheek on each side of the lever, round its pin and sloping back to the wall at 45 degrees below, the
          // pin between their middles, and the rest under the lever's foot.
          const bodyInside = half + m.sidePlay;
          const recedeCheek = latchWallRecede(turnedUp, middle - bodyInside - m.cheek, middle + bodyInside + m.cheek, zk + m.pivot[1] - m.cheekRadius, zk + m.pivot[1] + m.cheekRadius, latchFront);
          const cheekEmbed = DRAW_LATCH_EMBED + recedeCheek;
          const recedeRest = latchWallRecede(turnedUp, middle - half, middle + half, zk + m.lowest, zk + m.restTop, latchFront);
          if (recedeCheek > 0 || recedeRest > 0) anyRecede = true;
          for (const sign of [-1, 1]) {
            const ends = [middle + sign * bodyInside, middle + sign * (bodyInside + m.cheek)];
            sideBody.push(keep(created, runtime.Manifold.hull(ends.flatMap((x) => [
              ...disc(x, m.pivot, m.cheekRadius),
              at(x, -cheekEmbed, m.pivot[1] + m.cheekRadius),
              at(x, -cheekEmbed, m.pivot[1] - m.out - cheekEmbed - m.cheekRadius * Math.SQRT2),
            ]))));
          }
          const bodyPin = [middle - bodyInside - m.cheek / 2, middle + bodyInside + m.cheek / 2];
          sideBody.push(keep(created, runtime.Manifold.hull(bodyPin.flatMap((x) => disc(x, m.pivot, m.pin)))));
          sideBody.push(along(sections.rest, middle - half, middle + half));
          if (recedeRest > 0) {
            const restEmbed = DRAW_LATCH_EMBED + recedeRest;
            const restBack = keep(created, new runtime.CrossSection([[[-restEmbed, m.restTop], [0.1, m.restTop], [0.1, m.restTop - 1.1], [-restEmbed, m.restTop - 1 - restEmbed]]], "NonZero"));
            sideBody.push(along(restBack, middle - half, middle + half));
          }
          // The tabs that hold the lever upright while it prints and snap when it is first opened, one pair under each plate (#3166).
          for (const sign of [-1, 1]) {
            const x = middle + sign * (half - m.plate / 2);
            const [x0, x1] = [x - DRAW_LATCH_TAB_WIDTH / 2, x + DRAW_LATCH_TAB_WIDTH / 2];
            const recedeTab = latchWallRecede(turnedUp, x0, x1, zk + m.wallTabZ, zk + m.wallTabZ + DRAW_LATCH_TAB_HEIGHT, latchFront);
            if (recedeTab > 0) anyRecede = true;
            sideBody.push(along(sections.footTab, x0, x1), along(sections.wallTab(recedeTab), x0, x1));
          }
          // The lid: a cheek on each side of the link's hook, hanging from a nose in the plate's layer, and the pin.
          const lidInside = m.linkWidth / 2 + m.sidePlay;
          for (const sign of [-1, 1]) {
            const ends = [middle + sign * lidInside, middle + sign * (lidInside + m.cheek)];
            sideLid.push(keep(created, keep(created, runtime.Manifold.cube([m.cheek, m.out + m.cheekRadius + bulge + 1, options.thickness])).translate([Math.min(...ends), latchFront - m.out - m.cheekRadius, top])));
            sideLid.push(keep(created, runtime.Manifold.hull(ends.flatMap((x) => [
              ...disc(x, [m.out, 0], m.cheekRadius),
              at(x, m.out - m.cheekRadius, top + options.thickness - zk),
              at(x, m.out + m.cheekRadius, top + options.thickness - zk),
            ]))));
          }
          const lidPin = [middle - lidInside - m.cheek / 2, middle + lidInside + m.cheek / 2];
          sideLid.push(keep(created, runtime.Manifold.hull(lidPin.flatMap((x) => disc(x, [m.out, 0], m.pin)))));
          // The lever: its plates on both sides, the middle across the slot; the link in the slot.
          sideParts.push(along(sections.leverSide, middle - half, middle - slot), along(sections.leverSide, middle + slot, middle + half));
          sideParts.push(along(sections.leverMiddle, middle - slot, middle + slot));
          sideParts.push(along(sections.link, middle - m.linkWidth / 2, middle + m.linkWidth / 2));
          // The loose support under the hook's tip, as wide as the link, pulled out after printing (#3166).
          sideParts.push(along(sections.hookSupport, middle - m.linkWidth / 2, middle + m.linkWidth / 2));
          latchCount += 1;
        }
        const back = (solid: ManifoldSolid) => (sideTurn ? keep(created, solid.rotate([0, 0, -sideTurn])) : solid);
        bodyPieces.push(back(unionOf(sideBody)));
        lidPieces.push(back(unionOf(sideLid)));
        partPieces.push(back(unionOf(sideParts)));
      }
      let blocks = keep(created, unionOf(bodyPieces).trimByPlane([0, 0, 1], box.min[2]));
      if (hasOpening && !anyRecede) blocks = keep(created, blocks.subtract(prism(opening, box.min[2] - 1, top + 1)));
      latchBody = blocks;
      made = keep(created, made.add(unionOf(lidPieces)));
      drawParts = unionOf(partPieces);
      drawWidth = m.width;
      drawPin = 2 * m.pin;
    }
    // Turn buttons (Discussion #2047), in the same turned frame (o out from the wall's face, z up from the lid's top as it
    // lies closed): a ledge on the box's wall below the rim with a pin standing up from it and a detent bump on it, grouped
    // with the body; the bar printed in place on the pin along the wall, a body of its own as the bolts are. The lid
    // stays as it is: the bar goes over its edge.
    let turnBars: ManifoldSolid | null = null;
    let turnMeasures: ReturnType<typeof lidTurnButtonMeasures> | null = null;
    if (options.latches > 0 && options.latchStyle === "turn") {
      const m = lidTurnButtonMeasures(options.turnLength);
      const lidTop = top + options.thickness;
      const ledge = lidTurnButtonLedge(m, options.thickness);
      if (lidTop + ledge.lowest < box.min[2]) return { error: { code: "latchBodyLow", height: Math.ceil((top - lidTop - ledge.lowest) * 2) / 2 } };
      const profile = keep(created, new runtime.CrossSection([ledge.points], "NonZero"));
      const frontTurn = options.hinge ? turn : 0;
      const sides = lidLatchSides(options, frontTurn);
      const bodyPieces: ManifoldSolid[] = [];
      const barPieces: ManifoldSolid[] = [];
      const g = m.play;
      const half = m.length / 2;
      const end = half - m.width / 2;
      const cube = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => keep(created, keep(created, runtime.Manifold.cube([Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)])).translate([Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)]));
      // A round rod standing up at (x, y) from z0 to z1, its radius going from r0 to r1.
      const rod = (x: number, y: number, z0: number, z1: number, r0: number, r1 = r0) => keep(created, keep(created, runtime.Manifold.cylinder(z1 - z0, r0, r1, HINGE_SIDES * 2)).translate([x, y, z0]));
      for (const { turn: sideTurn, count: sideCount } of sides) {
        const places = lidLatchPlaces(turnedPolygons(outline.toPolygons() as Point[][], sideTurn), sideCount, m.span, lidLatchMargin(sides, m.span));
        if (!places) return { error: { code: "latchSideShort" } };
        const front = places.front;
        const y = front - m.out;
        const sideBody: ManifoldSolid[] = [];
        const sideBars: ManifoldSolid[] = [];
        for (const middle of places.places) {
          // The ledge under the bar, the pin with its head, and the bump on the ledge's top beside the pin (+x).
          sideBody.push(keep(created, keep(created, profile.extrude(m.length)).transform([0, -1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, middle + half, front, lidTop, 1])));
          sideBody.push(rod(middle, y, lidTop - 0.5, lidTop + m.headStart, m.pin));
          sideBody.push(rod(middle, y, lidTop + m.headStart, lidTop + m.headTop, m.pin, m.pin + m.headTop - m.headStart));
          const bump0 = middle + m.detent - m.bumpLength / 2;
          sideBody.push(keep(created, runtime.Manifold.hull([
            cube(bump0, y - m.bumpWidth / 2, lidTop - 0.2, bump0 + m.bumpLength, y + m.bumpWidth / 2, lidTop),
            cube(bump0, y - 0.1, lidTop + m.bumpHeight - 0.01, bump0 + m.bumpLength, y + 0.1, lidTop + m.bumpHeight),
          ])));
          // The bar along the wall, its ends round; its hole and countersink, and a groove under it a quarter turn apart
          // all round, one over the bump.
          let bar = keep(created, runtime.Manifold.hull([rod(middle - end, y, lidTop + m.barBottom, lidTop + m.barTop, m.width / 2), rod(middle + end, y, lidTop + m.barBottom, lidTop + m.barTop, m.width / 2)]));
          bar = keep(created, bar.subtract(rod(middle, y, lidTop + m.barBottom - 1, lidTop + m.barTop + 1, m.hole)));
          bar = keep(created, bar.subtract(rod(middle, y, lidTop + m.barTop - m.countersink, lidTop + m.barTop + 0.01, m.hole, m.hole + m.countersink + 0.01)));
          const groove = cube(m.detent - m.bumpLength / 2 - g, -m.bumpWidth / 2 - g, lidTop + m.barBottom - 0.1, m.detent + m.bumpLength / 2 + g, m.bumpWidth / 2 + g, lidTop + m.barBottom + m.bumpHeight);
          for (const quarter of [0, 90, 180, 270]) bar = keep(created, bar.subtract(keep(created, keep(created, groove.rotate([0, 0, quarter])).translate([middle, y, 0]))));
          sideBars.push(bar);
          latchCount += 1;
        }
        const back = (solid: ManifoldSolid) => (sideTurn ? keep(created, solid.rotate([0, 0, -sideTurn])) : solid);
        bodyPieces.push(back(unionOf(sideBody)));
        barPieces.push(back(unionOf(sideBars)));
      }
      let ledges = keep(created, unionOf(bodyPieces).trimByPlane([0, 0, 1], box.min[2]));
      if (hasOpening) ledges = keep(created, ledges.subtract(prism(opening, box.min[2] - 1, top + 1)));
      latchBody = ledges;
      turnBars = unionOf(barPieces);
      turnMeasures = m;
    }
    // Hook clasps (Discussion #2348), in the same turned frame (o out from the wall's face, z up from the lid's top as it
    // lies closed), the hook's front view from lidHookClasp.ts in (x, z) drawn out along o: a boss on the box's wall below
    // the rim with the hook's pin and its head, and a rest under the hook's foot, grouped with the body; a nose hanging
    // from the lid's edge with a stud standing out of it, part of the lid; the hook printed in place on its pin, shut, a
    // body of its own as the bolts are.
    let hookParts: ManifoldSolid | null = null;
    let hookMeasures: ReturnType<typeof lidHookClaspMeasures> | null = null;
    if (options.latches > 0 && options.latchStyle === "hook") {
      const m = lidHookClaspMeasures(options.hookLength, options.thickness);
      const lidTop = top + options.thickness;
      if (lidTop + m.lowest < box.min[2]) return { error: { code: "latchBodyLow", height: Math.ceil((top - lidTop - m.lowest) * 2) / 2 } };
      const section = lidHookClaspSection(runtime, m, created);
      const frontTurn = options.hinge ? turn : 0;
      const sides = lidLatchSides(options, frontTurn);
      const bodyPieces: ManifoldSolid[] = [];
      const lidPieces: ManifoldSolid[] = [];
      const hookPieces: ManifoldSolid[] = [];
      // A side view (o, z) drawn out along the wall from x0 to x1, as the turn button's ledge.
      const along = (points: [number, number][], x0: number, x1: number, front: number) => keep(created, keep(created, keep(created, new runtime.CrossSection([points], "NonZero")).extrude(x1 - x0)).transform([0, -1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, x1, front, lidTop, 1]));
      // Something in the front view (x, z) drawn out along o from o0, and a round rod along o at (x, z) from o0 to o1,
      // its radius going from r0 to r1: x along the wall, o out from its face (less y), z up from the lid's top.
      const outward = (solid: ManifoldSolid, x: number, z: number, o0: number, front: number) => keep(created, solid.transform([1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, x, front - o0, lidTop + z, 1]));
      const rod = (x: number, z: number, o0: number, o1: number, r0: number, r1: number, front: number) => outward(keep(created, runtime.Manifold.cylinder(o1 - o0, r0, r1, HINGE_SIDES * 2)), x, z, o0, front);
      const hookSolid = keep(created, section.extrude(m.thickness));
      let anyRecede = false;
      for (const { turn: sideTurn, count: sideCount } of sides) {
        const places = lidLatchPlaces(turnedPolygons(outline.toPolygons() as Point[][], sideTurn), sideCount, m.span, lidLatchMargin(sides, m.span));
        if (!places) return { error: { code: "latchSideShort" } };
        const front = places.front;
        const turnedUp = latchWallFor(sideTurn);
        const sideBody: ManifoldSolid[] = [];
        const sideLid: ManifoldSolid[] = [];
        const sideHooks: ManifoldSolid[] = [];
        for (const middle of places.places) {
          // The boss round the hook's pin, its underside falling back to the wall at 45 degrees, the pin with its head, and
          // the rest under the right half of the hook's foot, out under the whole hook.
          const bossTop = m.pivotZ + m.bossHalf;
          const bossBottom = m.pivotZ - m.bossHalf;
          const bulge = latchWallBulge(turnedUp, middle - m.left, middle + m.tabEnd, lidTop + m.footBottom, top, front);
          const latchFront = front - bulge;
          const recedeBoss = latchWallRecede(turnedUp, middle - m.bossHalf, middle + m.bossHalf, lidTop + bossBottom, lidTop + bossTop, latchFront);
          const recedeRest = latchWallRecede(turnedUp, middle, middle + m.ring, lidTop + m.lowest, lidTop + m.restTop, latchFront);
          if (recedeBoss > 0 || recedeRest > 0) anyRecede = true;
          const bossEmbed = 0.4 + recedeBoss;
          const restEmbed = 0.4 + recedeRest;
          sideBody.push(along([[-bossEmbed, bossBottom - (m.face + bossEmbed)], [m.face, bossBottom], [m.face, bossTop], [-bossEmbed, bossTop]], middle - m.bossHalf, middle + m.bossHalf, latchFront));
          sideBody.push(along([[-restEmbed, m.lowest - recedeRest], [m.front, m.restTop - 1], [m.front, m.restTop], [-restEmbed, m.restTop]], middle, middle + m.ring, latchFront));
          // Overlap the pin shaft slightly into its conical head so the transformed union stays one manifold piece.
          sideBody.push(rod(middle, m.pivotZ, m.face - 0.5, m.headStart + 0.05, m.pin, m.pin, latchFront));
          sideBody.push(rod(middle, m.pivotZ, m.headStart, m.headEnd, m.pin, m.pin + m.headEnd - m.headStart, latchFront));
          // The lid's nose: out over the wall in the plate's layer, then down in front of the wall, the stud out of it.
          const noseHalf = m.stud + 2.5;
          sideLid.push(along([[-(bulge + 1), -options.thickness], [m.face, -options.thickness], [m.face, 0], [-(bulge + 1), 0]], middle - noseHalf, middle + noseHalf, latchFront));
          sideLid.push(along([[m.wallGap, m.noseBottom], [m.face, m.noseBottom], [m.face, -options.thickness + 0.01], [m.wallGap, -options.thickness + 0.01]], middle - noseHalf, middle + noseHalf, latchFront));
          sideLid.push(rod(middle, m.studZ, m.face - 0.5, m.front + 0.8, m.stud, m.stud, latchFront));
          // The hook, its hole widening into a countersink at the front round the pin's head.
          let hook = outward(hookSolid, middle, 0, m.back, latchFront);
          hook = keep(created, hook.subtract(rod(middle, m.pivotZ, m.front - m.countersink, m.front + 0.01, m.hole, m.hole + m.countersink + 0.01, latchFront)));
          sideHooks.push(hook);
          latchCount += 1;
        }
        const back = (solid: ManifoldSolid) => (sideTurn ? keep(created, solid.rotate([0, 0, -sideTurn])) : solid);
        bodyPieces.push(back(unionOf(sideBody)));
        lidPieces.push(back(unionOf(sideLid)));
        hookPieces.push(back(unionOf(sideHooks)));
      }
      let bosses = keep(created, unionOf(bodyPieces).trimByPlane([0, 0, 1], box.min[2]));
      if (hasOpening && !anyRecede) bosses = keep(created, bosses.subtract(prism(opening, box.min[2] - 1, top + 1)));
      latchBody = bosses;
      made = keep(created, made.add(unionOf(lidPieces)));
      hookParts = unionOf(hookPieces);
      hookMeasures = m;
    }
    if (options.latches > 0 && options.latchStyle === "slider") {
      const g = options.sliderPlay;
      const sw = options.sliderWidth;
      const ts = 3;
      const travel = Math.round(Math.min(12, Math.max(6, sw * 0.4)) * 2) / 2;
      const noseOut = 4;
      const noseDown = 7;
      const pocketDepth = 1.6;
      // The dovetail key and its slot fit in the rail. The slot reaches keyW / 2 + keyD + 2 * play above its middle where it
      // is deepest, under the rail's flat top: 0.9 mm less twice the play to spare there (below, the rail's slope to the wall
      // leaves 2.7 mm less the play). From a play of 0.3 mm on, the slot moves down so that 0.3 mm stays above it; at 0.45 mm
      // and more it would cut through the rail's top otherwise.
      const keyW = 3.6;
      const keyD = 1.8;
      const railH = 9;
      const zN0 = top - noseDown;
      const zR1 = zN0 - g;
      const zR0 = zR1 - railH;
      // The rail's slope to the wall reaches as far down as it stands out.
      const lowest = zR0 - noseOut;
      if (lowest < box.min[2]) return { error: { code: "latchBodyLow", height: Math.ceil((top - lowest + 1) * 2) / 2 } };
      const frontTurn = options.hinge ? turn : 0;
      const sides = lidLatchSides(options, frontTurn);
      const bodyPieces: ManifoldSolid[] = [];
      const lidPieces: ManifoldSolid[] = [];
      const cube = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => keep(created, keep(created, runtime.Manifold.cube([Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)])).translate([Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)]));
      // A prism along x of a profile in (out, z), out from the face at `front`.
      const along = (front: number, points: [number, number][], x0: number, x1: number) => keep(created, keep(created, keep(created, keep(created, new runtime.CrossSection([points.map(([o, z]): [number, number] => [front - o, z])], "NonZero")).extrude(x1 - x0)).rotate([90, 0, 90])).translate([x0, 0, 0]));
      const slotMid = (zR0 + zR1) / 2 - sliderSlotDrop(g);
      // Straight from `back` in front of the rail's face to the face, then widening at exactly 45 degrees to the depth, so
      // the slot's upper flank prints without support.
      const dovetail = (front: number, grow: number, back: number, x0: number, x1: number) => {
        const mouth = keyW / 2 + grow;
        const deep = keyD + grow;
        return along(front, [
          [noseOut + back, slotMid - mouth], [noseOut + back, slotMid + mouth], [noseOut, slotMid + mouth],
          [noseOut - deep, slotMid + mouth + deep], [noseOut - deep, slotMid - mouth - deep], [noseOut, slotMid - mouth],
        ], x0, x1);
      };
      let sliderMade: ManifoldSolid | null = null;
      let anyRecede = false;
      for (const { turn: sideTurn, count: sideCount } of sides) {
        const halfSpan = sw / 2 + travel + 3;
        const places = lidLatchPlaces(turnedPolygons(outline.toPolygons() as Point[][], sideTurn), sideCount, 2 * halfSpan + 2, lidLatchMargin(sides, 2 * halfSpan + 2));
        if (!places) return { error: { code: "latchSideShort" } };
        const front = places.front;
        const turnedUp = latchWallFor(sideTurn);
        const sideBody: ManifoldSolid[] = [];
        const sideLid: ManifoldSolid[] = [];
        for (const m of places.places) {
          const rx0 = m - sw / 2 - 3;
          const rx1 = m + sw / 2 + travel + 3;
          const bulge = latchWallBulge(turnedUp, rx0, rx1, zR0, top, front);
          const latchFront = front - bulge;
          const recede = latchWallRecede(turnedUp, rx0, rx1, zR0, zR1, latchFront);
          if (recede > 0) anyRecede = true;
          // The nose and its pocket, closed below where the tongue locks, open below to the right of it.
          const pocketX0 = m - sw / 2 + 2.5;
          const pocketZ0 = zN0 + 1.6;
          const pocketZ1 = top - 1.4;
          let nose = keep(created, cube(m - sw / 2, front + 1, top, m + sw / 2, latchFront - noseOut, top + options.thickness).add(cube(m - sw / 2, latchFront - g, zN0, m + sw / 2, latchFront - noseOut, top + options.thickness)));
          nose = keep(created, nose.subtract(cube(pocketX0, latchFront - noseOut + pocketDepth, pocketZ0, m + sw / 2 + 1, latchFront - noseOut - 1, pocketZ1)));
          nose = keep(created, nose.subtract(cube(pocketX0 + travel - 1 + 2 * g, latchFront - noseOut + pocketDepth, zN0 - 1, m + sw / 2 + 1, latchFront - noseOut - 1, pocketZ1)));
          sideLid.push(nose);
          // The rail, its front the slider's play behind the slider's back, its underside sloping to the wall at 45 degrees.
          let rail = keep(created, runtime.Manifold.hull([
            cube(rx0, latchFront + 0.4 + recede, zR0, rx1, latchFront - noseOut, zR1),
            cube(rx0, latchFront + 0.4 + recede, zR0 - noseOut - recede, rx1, latchFront, zR1),
          ]));
          rail = keep(created, rail.subtract(dovetail(latchFront, g, 0.2, rx0 + 2, rx1 + 1)));
          // The bump near the open end: half a round rod on the rail's face above the slot's mouth and another below it,
          // none across the mouth, where the slider's key has to pass on its way in (Discussion #2170). The slider's back
          // can come forward by its play in the slot; the bumps stand 0.15 mm further out than that, so it clicks over
          // them going in and does not slide out by itself.
          const bumpOut = 2 * g + 0.15;
          const bumpRod = keep(created, keep(created, runtime.Manifold.cylinder(railH, bumpOut + 0.2, bumpOut + 0.2, 24)).translate([rx1 - 1.6, latchFront - noseOut + 0.2, zR0]));
          const mouth = keyW / 2 + g;
          const bumps = unionOf([
            cube(rx1 - 3.2, latchFront - noseOut, zR0, rx1, latchFront - noseOut - bumpOut - 0.1, slotMid - mouth),
            cube(rx1 - 3.2, latchFront - noseOut, slotMid + mouth, rx1, latchFront - noseOut - bumpOut - 0.1, zR1),
          ]);
          rail = keep(created, rail.add(keep(created, bumpRod.intersect(bumps))));
          sideBody.push(rail);
          // The slider, worked out once where it locks, in front of the first place: laid flat beside the lid afterwards.
          if (!sliderMade) {
            const sx0 = m - sw / 2 + 0.01;
            // The plate's bottom level with the key's, so no sliver of either stands below the other.
            const sz0 = slotMid - keyW / 2 - keyD;
            const sz1 = top + options.thickness - 0.2;
            const face = latchFront - noseOut - g - ts;
            let slider = cube(sx0, latchFront - noseOut - g, sz0, sx0 + sw - 2, face, sz1);
            slider = keep(created, slider.add(dovetail(latchFront, 0, g, sx0 + 1, sx0 + sw - 3)));
            slider = keep(created, slider.add(cube(pocketX0 + g, latchFront - noseOut + pocketDepth - g, pocketZ0 + g, pocketX0 + g + travel - 1, latchFront - noseOut - g, pocketZ1 - g)));
            // Grip grooves cut into the front, low down (the front lies on the plate as it prints, so nothing stands out of
            // it); the arrow pointing right cut in above them.
            const grooves = Array.from({ length: Math.max(2, Math.floor((sw - 8) / 3.5)) }, (_, k) => cube(sx0 + 4 + k * 3.5, face - 1, sz0 + 1.5, sx0 + 5.2 + k * 3.5, face + 0.8, sz0 + 6));
            slider = keep(created, slider.subtract(unionOf(grooves)));
            const arrowZ = sz0 + 8.5;
            const arrowX0 = sx0 + 3;
            const arrowX1 = sx0 + sw - 5;
            const arrow = keep(created, keep(created, keep(created, keep(created, new runtime.CrossSection([[[arrowX0, arrowZ - 0.6], [arrowX1 - 2.5, arrowZ - 0.6], [arrowX1 - 2.5, arrowZ - 1.8], [arrowX1, arrowZ], [arrowX1 - 2.5, arrowZ + 1.8], [arrowX1 - 2.5, arrowZ + 0.6], [arrowX0, arrowZ + 0.6]]], "NonZero")).extrude(1.2)).rotate([90, 0, 0])).translate([0, face + 0.6, 0]));
            slider = keep(created, slider.subtract(arrow));
            sliderMade = slider;
            // The label above the arrow, on the front: where the editor puts its text, in this frame.
            sliderLabelSpots.push({ point: [(sx0 + sx0 + sw - 2) / 2, face, (arrowZ + 2.4 + sz1 - 0.8) / 2], width: sw - 6, height: Math.min(5, sz1 - 0.8 - arrowZ - 2.4) });
          }
          latchCount += 1;
        }
        const back = (solid: ManifoldSolid) => (sideTurn ? keep(created, solid.rotate([0, 0, -sideTurn])) : solid);
        bodyPieces.push(back(unionOf(sideBody)));
        lidPieces.push(back(unionOf(sideLid)));
      }
      let rails = keep(created, anyRecede ? unionOf(bodyPieces).trimByPlane([0, 0, 1], box.min[2]) : unionOf(bodyPieces));
      if (hasOpening && !anyRecede) rails = keep(created, rails.subtract(prism(opening, box.min[2] - 1, top + 1)));
      latchBody = rails;
      made = keep(created, made.add(unionOf(lidPieces)));
      sliderSolid = sliderMade;
      sliderMeasures = { width: sw, travel, play: g };
    } else if (options.latches > 0 && options.latchStyle === "clip") {
      const standard = lidLatchMeasures(options.latchWidth, options.latchGrip);
      // The body's pin stays where it always is; with a stacking top the lid's is higher (see stackLatchPin) and the clip
      // that much longer.
      const bodyPin = top + options.thickness - standard.rim - standard.spacing;
      const lidPin = stackTop ? stackLatchPin(standard, top, flareHeight, options.thickness) : top + options.thickness - standard.rim;
      // Printed in place, both pins stand further out, so the clip swings past the wall and the lid's edge (Discussion #2047).
      const inPlaceClips = options.latchInPlace && !stackTop;
      const spaced = { ...standard, spacing: lidPin - bodyPin };
      const measures = inPlaceClips ? lidLatchInPlaceMeasures(spaced) : spaced;
      const lowest = bodyPin - measures.rim - measures.tab;
      if (lowest < box.min[2]) return { error: { code: "latchBodyLow", height: Math.ceil((top - lowest) * 2) / 2 } };
      const embed = 0.4;
      const steps = HINGE_SIDES;
      const frontTurn = options.hinge ? turn : 0;
      const sides = lidLatchSides(options, frontTurn);
      const bodyPieces: ManifoldSolid[] = [];
      const lidPieces: ManifoldSolid[] = [];
      const clipPieces: ManifoldSolid[] = [];
      // Printed in place (Discussion #2047): one clip standing on the lid as it closes, its profile (v up from the body's
      // pin, n out from the wall) drawn out across the wall by its width; set on each latch below.
      const inPlace = inPlaceClips
        ? keep(created, latchInPlaceSection(runtime, lidLatchInPlaceParts(measures, top - bodyPin), created).extrude(measures.width))
        : null;
      let anyRecede = false;
      for (const { turn: sideTurn, count: sideCount } of sides) {
        const places = lidLatchPlaces(turnedPolygons(outline.toPolygons() as Point[][], sideTurn), sideCount, measures.span, lidLatchMargin(sides, measures.span));
        if (!places) return { error: { code: "latchSideShort" } };
        const turnedUp = latchWallFor(sideTurn);
        const sideBody: ManifoldSolid[] = [];
        const sideLid: ManifoldSolid[] = [];
        const sideClips: ManifoldSolid[] = [];
        const inside = measures.width / 2 + measures.sidePlay;
        for (const middle of places.places) {
          const bulge = latchWallBulge(turnedUp, middle - measures.span / 2, middle + measures.span / 2, lowest, top, places.front);
          const latchFront = places.front - bulge;
          const recede = latchWallRecede(turnedUp, middle - inside - measures.cheek, middle + inside + measures.cheek, bodyPin - measures.cheekRadius, bodyPin + measures.cheekRadius, latchFront);
          if (recede > 0) anyRecede = true;
          const bodyEmbed = embed + recede;
          // A point at `along` across the wall, `out` from it and at height `z`, in the turned frame.
          const at = (along: number, out: number, z: number): [number, number, number] => [along, latchFront - out, z];
          const disc = (along: number, z: number, radius: number) => Array.from({ length: steps }, (_, step) => {
            const angle = (step / steps) * Math.PI * 2;
            return at(along, measures.reach + Math.sin(angle) * radius, z + Math.cos(angle) * radius);
          });
          for (const sign of [-1, 1]) {
            const ends = [middle + sign * inside, middle + sign * (inside + measures.cheek)];
            sideBody.push(keep(created, runtime.Manifold.hull(ends.flatMap((along) => [
              ...disc(along, bodyPin, measures.cheekRadius),
              at(along, -bodyEmbed, bodyPin + measures.cheekRadius),
              at(along, -bodyEmbed, bodyPin - measures.reach - bodyEmbed - measures.cheekRadius * Math.SQRT2),
            ]))));
            // The lid's cheek: a nose in the plate's layer out to the cheek's outside, and the cheek hanging from it.
            if (stackTop) {
              // Printed upright: the cheek grows out of the lid's face above its flare on a 45 degree slope.
              sideLid.push(keep(created, runtime.Manifold.hull(ends.flatMap((along) => [
                ...disc(along, lidPin, measures.cheekRadius),
                at(along, -(bulge + embed), top + flareHeight),
                at(along, -(bulge + embed), lidTop),
              ]))));
            } else {
              const nose = keep(created, keep(created, runtime.Manifold.cube([measures.cheek, measures.reach + measures.cheekRadius + bulge + 1, options.thickness])).translate([Math.min(...ends), latchFront - measures.reach - measures.cheekRadius, top]));
              const hanging = keep(created, runtime.Manifold.hull(ends.flatMap((along) => [
                ...disc(along, lidPin, measures.cheekRadius),
                at(along, measures.reach - measures.cheekRadius, top + options.thickness),
                at(along, measures.reach + measures.cheekRadius, top + options.thickness),
              ])));
              sideLid.push(nose, hanging);
            }
          }
          const pinEnds = [middle - inside - measures.cheek / 2, middle + inside + measures.cheek / 2];
          sideBody.push(keep(created, runtime.Manifold.hull(pinEnds.flatMap((along) => disc(along, bodyPin, measures.pin)))));
          sideLid.push(keep(created, runtime.Manifold.hull(pinEnds.flatMap((along) => disc(along, lidPin, measures.pin)))));
          // The profile's v goes up (z from the body's pin), its n out from the wall (less y) and its width along it.
          if (inPlace) sideClips.push(keep(created, inPlace.transform([0, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, middle - measures.width / 2, latchFront, bodyPin, 1])));
          latchCount += 1;
        }
        const back = (solid: ManifoldSolid) => (sideTurn ? keep(created, solid.rotate([0, 0, -sideTurn])) : solid);
        bodyPieces.push(back(unionOf(sideBody)));
        lidPieces.push(back(unionOf(sideLid)));
        if (sideClips.length) clipPieces.push(back(unionOf(sideClips)));
      }
      // Nothing of the body's below its bottom, nor in its opening.
      let latches = keep(created, unionOf(bodyPieces).trimByPlane([0, 0, 1], box.min[2]));
      if (hasOpening && !anyRecede) latches = keep(created, latches.subtract(prism(opening, box.min[2] - 1, top + 1)));
      latchBody = latches;
      made = keep(created, made.add(unionOf(lidPieces)));
      latchMeasures = measures;
      if (clipPieces.length) clipsInPlace = unionOf(clipPieces);
    }
    // The handle, on the side the lid opens at: worked out with that side turned to the front (least y), opposite the
    // hinge's, and turned back after.
    const handleTurn = options.hinge ? turn : 0;
    const handleUnturned = (solid: ManifoldSolid) => (handleTurn ? keep(created, solid.rotate([0, 0, -handleTurn])) : solid);
    // A finger notch's recess, its footprint seen from above and its heights: the click bumps keep clear of it. A slide-in
    // lid has its own tab, grip and bump (`slideSolids`).
    let notch: { solid: ManifoldSolid; area: CrossSection; low: number; high: number } | null = null;
    if (options.handle === "tab" && !slide) {
      // In the plate, as thick as it, so the lid still prints turned over without support.
      const plate = keep(created, (options.type === "plug" || options.type === "flat" ? outline : outer).rotate(handleTurn));
      const tab = pullTabArea(runtime, plate, created);
      if ("error" in tab) return { error: tab.error };
      made = keep(created, made.add(handleUnturned(prism(tab.area, top, top + options.thickness))));
    } else if (options.handle === "notch" && !slide) {
      // Below the lid's lowest edge on the outside: the plate's, lying on the rim, or a rim's that goes over the wall.
      const edge = options.type === "cap" || options.type === "both" ? top - options.depth : top;
      if (edge - NOTCH_RADIUS < box.min[2] + NOTCH_SKIN) return { error: { code: "handleNotchNoRoom" } };
      // Without a hinge, a tight lid may take two notches, front and back, or four, one on every side (Discussion
      // #2378): each worked out as the first is, with its side turned to the front. A hinged lid opens only opposite it.
      // On a small body, neighbouring notches of the full width would touch and run into one cut, so they get a
      // millimetre narrower at a time until NOTCH_APART of wall is left between them; at twice NOTCH_RADIUS wide and
      // still too close, they are refused.
      const turns = notchTurns(options).map((extra) => handleTurn + extra);
      // Below a rounded, chamfered, or leaning outer rim, a cap's finger notch sits at `edge` (`top - depth`): use the
      // body's outer contour there so the notch opens to the outside instead of cutting inside the wall.
      let notchOutline = outline;
      let notchOpening = hasOpening ? opening : null;
      if (follow && edge < top) {
        const edgeCut = keep(created, up.slice(edge));
        const atEdge = filled(runtime, edgeCut, created);
        const lowZ = Math.max(box.min[2] + 0.05, edge - NOTCH_RADIUS);
        const lowCut = keep(created, up.slice(lowZ));
        const atLow = filled(runtime, lowCut, created);
        const wider = keep(created, atEdge.add(atLow));
        if (keep(created, wider.subtract(keep(created, outline.offset(LEAN_MIN, "Round", 2, 48)))).area() > 1e-3 || keep(created, outline.subtract(keep(created, atEdge.offset(LEAN_MIN, "Round", 2, 48)))).area() > 1e-3) {
          notchOutline = wider;
          if (hasOpening) {
            const openEdge = keep(created, atEdge.subtract(edgeCut));
            const openLow = keep(created, atLow.subtract(lowCut));
            notchOpening = keep(created, openEdge.add(openLow));
          }
        }
      }
      let widest = NOTCH_WIDTH;
      let solids: ManifoldSolid[] = [];
      let areas: CrossSection[] = [];
      for (;;) {
        solids = [];
        areas = [];
        const walls: CrossSection[] = [];
        let width = 0;
        for (const notchTurn of turns) {
          const cut = fingerNotch(runtime, keep(created, notchOutline.rotate(notchTurn)), notchOpening ? keep(created, notchOpening.rotate(notchTurn)) : null, edge, edge >= top, widest, created);
          if ("error" in cut) return { error: cut.error };
          solids.push(notchTurn ? keep(created, cut.solid.rotate([0, 0, -notchTurn])) : cut.solid);
          areas.push(notchTurn ? keep(created, cut.area.rotate(-notchTurn)) : cut.area);
          walls.push(notchTurn ? keep(created, cut.inWall.rotate(-notchTurn)) : cut.inWall);
          width = Math.max(width, cut.width);
        }
        if (!notchesTouch(walls, created)) break;
        if (width <= 2 * NOTCH_RADIUS) return { error: { code: "handleNotchesTouch" } };
        widest = Math.max(2 * NOTCH_RADIUS, width - 1);
      }
      const area = areas.length === 1 ? areas[0] : keep(created, runtime.CrossSection.union(areas));
      notch = { solid: unionOf(solids), area, low: edge - NOTCH_RADIUS, high: edge };
    }
    // Click bumps: balls standing out of the lip's outer face into the body's wall (a cap's out of its rim's inner face,
    // pointing in), by `clickBumpHeight` past the gap, halfway down the lip or rim; the body gets a dimple a little larger
    // round each (DIMPLE_PLAY), as deep as the bump reaches and that play more, which always leaves DIMPLE_SKIN of its
    // wall. Where the wall is too thin for that, bump and dimple stop short, the bump that play short of the dimple.
    let dimples: ManifoldSolid | null = null;
    let bumpCount = 0;
    // Along a wall that leans (`leaningWalls`), the bumps stand on the lip or the rim as it is at their height, and the
    // dimples go into the wall as it is there: the opening and the outline cut at that height, not at the rim.
    const bumpLevel = lean?.levels.find(({ z }) => z <= top - options.depth / 2 + 1e-6) ?? null;
    const atBumps = {
      opening: bumpLevel ? (options.type !== "cap" && lean?.lip ? bumpLevel.free : bumpLevel.open) : opening,
      outline: bumpLevel ? bumpLevel.outline : outline,
      inner: bumpLevel && lean?.rim ? keep(created, bumpLevel.clear.offset(options.gap, "Round", 2, 48)) : inner,
      outer: bumpLevel && lean?.rim ? keep(created, bumpLevel.clear.offset(options.gap + options.wall, "Round", 2, 48)) : outer,
    };
    if (options.clickBumps && !slide) {
      const { opening, outline: own, inner, outer } = atBumps;
      const onLip = options.type !== "cap";
      // A piece of a split box: its cuts lie in the middle of dividers, which go on into the next piece. The bumps and
      // dimples are kept within the whole box's walls, and apart from the next piece's compartments beyond them.
      const split = onLip && whole && !bumpLevel ? whole : null;
      const outline = split ? split.outline : own;
      const neighbours = split ? split.beyond : null;
      const middle = top - options.depth / 2;
      const reach = options.clickBumpHeight;
      const inward = options.gap + reach - BUMP_RADIUS;
      const hingeWay: Point = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
      const round = (offset: number) => keep(created, opening.offset(offset, "Round", 2, 48));
      // The faces they stand on: the lip in each part of the opening, or the rim's inside. A bump facing a wall between two
      // parts stays in the side's middle where that wall keeps DIMPLE_SKIN with a dimple from the other side as well
      // (`others`). Where the wall is too thin for that, the bump moves BUMP_ASIDE along its side, so the dimples on the
      // wall's two sides do not meet, and the wall only has to keep DIMPLE_SKIN behind the one (`thin`).
      const pieces = onLip ? opening.decompose().map((piece) => keep(created, piece)) : [];
      // Every compartment of the whole box, this lid's first: a split lid's piece reckons with its neighbours' as well.
      const rooms = neighbours && neighbours.area() > 1e-6 ? [...pieces, ...neighbours.decompose().map((piece) => keep(created, piece))] : pieces;
      const everything = neighbours ? keep(created, opening.add(neighbours)) : opening;
      const wallsOf = (room: CrossSection) => {
        const rest = keep(created, everything.subtract(room));
        return { others: keep(created, rest.offset(DIMPLE_SKIN + reach + DIMPLE_PLAY, "Round", 2, 48)), thin: keep(created, rest.offset(DIMPLE_SKIN, "Round", 2, 48)) };
      };
      const faces: { contour: CrossSection; others: CrossSection | null; thin: CrossSection | null }[] = !onLip
        ? [{ contour: splitCap && splitClip2D ? keep(created, inner.intersect(splitClip2D)) : inner, others: null, thin: null }]
        : rooms.length > 1 && pieces.length
          ? pieces.map((piece) => ({ contour: pieces.length > 1 ? keep(created, piece.offset(-options.gap, "Round", 2, 48)) : round(-options.gap), ...wallsOf(piece) }))
          : [{ contour: round(-options.gap), others: null, thin: null }];
      const clearOfNotch = notch ? keep(created, notch.area.offset(NOTCH_SKIN, "Round", 2, 48)) : null;
      const dimpleReach = BUMP_RADIUS + DIMPLE_PLAY;
      const dimpleAt = (centre: Point) => keep(created, keep(created, runtime.CrossSection.circle(dimpleReach, BUMP_SIDES)).translate([centre[0], centre[1]]));
      const meets = (centre: Point, area: CrossSection | null) => !!area && keep(created, dimpleAt(centre).intersect(area)).area() > 1e-3;
      // Where a bump facing a thin divider goes: moved along its side, as far as the side goes on, or nowhere.
      const aside = (place: { point: Point; outward: Point; along: Point; reach: number }, walls: { others: CrossSection | null; thin: CrossSection | null }): Point | null => {
        if (!walls.thin || place.reach - BUMP_SIDE_KEEP < BUMP_ASIDE) return null;
        const centre: Point = [place.point[0] + place.along[0] * BUMP_ASIDE + place.outward[0] * inward, place.point[1] + place.along[1] * BUMP_ASIDE + place.outward[1] * inward];
        return meets(centre, walls.thin) ? null : centre;
      };
      // The bumps moved aside in every other compartment: where the sides of two compartments along one divider are not
      // as long as each other, two of them could still meet, and then both are left out. Found once, when first asked for.
      let movedAside: Point[][] | null = null;
      const asideElsewhere = (number: number) => {
        movedAside ??= rooms.map((room) => {
          const walls = wallsOf(room);
          return clickBumpPlaces(keep(created, room.offset(-options.gap, "Round", 2, 48)).toPolygons() as Point[][])
            .flatMap((place) => {
              const middle: Point = [place.point[0] + place.outward[0] * inward, place.point[1] + place.outward[1] * inward];
              const centre = meets(middle, walls.others) ? aside(place, walls) : null;
              return centre ? [centre] : [];
            });
        });
        return movedAside.flatMap((centres, room) => (room === number ? [] : centres));
      };
      const besideNotch = notch ? middle - dimpleReach < notch.high + NOTCH_SKIN && middle + dimpleReach > notch.low - NOTCH_SKIN : false;
      const centres: Point[] = [];
      // With `dividers` a bump stays only where another compartment lies across its wall: looking out from its place,
      // that compartment comes before the body's outline ends. A split lid's piece counts the other lids' compartments
      // too, so the divider it is cut along keeps its bumps and its outer walls stay free (Discussion #2378).
      const dividersOnly = options.clickBumpsOn === "dividers" && rooms.length > 1;
      const body = dividersOnly ? (outline.toPolygons() as Point[][]) : [];
      const far = dividersOnly ? Math.hypot(outline.bounds().max[0] - outline.bounds().min[0], outline.bounds().max[1] - outline.bounds().min[1]) : 0;
      for (const [number, face] of faces.entries()) {
        const beyond = dividersOnly ? (keep(created, everything.subtract(pieces[number])).toPolygons() as Point[][]) : [];
        const own = dividersOnly ? (pieces[number].toPolygons() as Point[][]) : [];
        // Looking out from `start` through the wall: another compartment comes before the body's outline ends and before
        // the compartment's own space again (a tongue of wall standing into it is no divider).
        const across = (start: Point, outward: Point) => {
          let left = false;
          for (let distance = DIVIDER_STEP; distance <= far; distance += DIVIDER_STEP) {
            const spot: Point = [start[0] + outward[0] * distance, start[1] + outward[1] * distance];
            if (insideOutline(beyond, spot)) return true;
            if (!insideOutline(body, spot)) return false;
            if (!insideOutline(own, spot)) left = true;
            else if (left) return false;
          }
          return false;
        };
        // Where another divider runs on behind the wall, the look straight out goes along its middle and meets no
        // compartment: then there must be one a little to each side. One side alone is an outer wall beside a step.
        const onDivider = (point: Point, outward: Point, along: Point, sideReach: number) => {
          const aside = (way: number) => DIVIDER_LOOKS.filter((look) => look <= sideReach - 0.5)
            .some((look) => across([point[0] + along[0] * way * look, point[1] + along[1] * way * look], outward));
          return across(point, outward) || (aside(1) && aside(-1));
        };
        const splitCapCut = splitCap && !onLip ? whole!.cut! : null;
        for (const place of clickBumpPlaces(face.contour.toPolygons() as Point[][])) {
          const { point, outward, along, reach: sideReach } = place;
          // On a split cap, skip the virtual cut edges along the divider (there is no cap rim there).
          if (splitCapCut && (Math.abs(point[splitCapCut.axis] - splitCapCut.low) < 0.1 || Math.abs(point[splitCapCut.axis] - splitCapCut.high) < 0.1)) continue;
          if (dividersOnly && !onDivider(point, outward, along, sideReach)) continue;
          // The lid turns on the hinge's side, so none goes there.
          if (options.hinge && outward[0] * hingeWay[0] + outward[1] * hingeWay[1] > Math.SQRT1_2) continue;
          const way = onLip ? outward : [-outward[0], -outward[1]];
          // `null` where it cannot go; `"notch"` where only a finger notch is in the way.
          const clear = (spot: Point): Point | null | "notch" => {
            const centre: Point = [spot[0] + way[0] * inward, spot[1] + way[1] * inward];
            if (meets(centre, face.others)) return null;
            // A dimple in the wall behind a finger notch would leave less of it than either keeps.
            if (besideNotch && meets(centre, clearOfNotch)) return "notch";
            return centre;
          };
          let found = clear(point);
          let centre: Point | null = found === "notch" || found === null ? null : found;
          // A divider too thin for a dimple from each side in one place: the bump goes aside, clear of a finger notch and of
          // the ones moved aside in the other compartments.
          if (found === null && onLip) {
            const moved = aside(place, face);
            if (moved && !(besideNotch && meets(moved, clearOfNotch)) && asideElsewhere(number).every((other) => Math.hypot(other[0] - moved[0], other[1] - moved[1]) >= 2 * dimpleReach + DIMPLE_SKIN)) centre = moved;
          }
          // A notch in the middle of this side: the bump moves along the side, the way the outline runs, to just clear of the
          // notch, so a lid with a notch in every side still has a bump on every side (Discussion #2378).
          for (let shift = 1; found === "notch" && !centre && shift <= sideReach - BUMP_SIDE_KEEP; shift += 0.5) {
            const moved = clear([point[0] + along[0] * shift, point[1] + along[1] * shift]);
            // Not onto a bump that is there already.
            if (moved && moved !== "notch" && centres.every((other) => Math.hypot(other[0] - moved[0], other[1] - moved[1]) >= 2 * dimpleReach + 0.5)) centre = moved;
          }
          if (centre) centres.push(centre);
        }
      }
      if (!centres.length) return { error: { code: dividersOnly ? "clickBumpsNoDivider" : "clickBumpsNoRoom" } };
      const balls = (radius: number) => unionOf(centres.map(([x, y]) => keep(created, keep(created, runtime.Manifold.sphere(radius, BUMP_SIDES)).translate([x, y, middle]))));
      const low = middle - dimpleReach - 1;
      const high = middle + dimpleReach + 1;
      let bumps = balls(BUMP_RADIUS);
      if (onLip) {
        // Within the lip's height, short of where a thin wall's dimple stops by the play, and out of the lid's inside (a
        // hair more, so the bump's back does not lie in the lip's inner face).
        bumps = keep(created, bumps.intersect(prism(keep(created, outline.offset(-(DIMPLE_SKIN + DIMPLE_PLAY), "Round", 2, 48)), top - options.depth, top)));
        const inside = round(-(options.gap + options.wall));
        if (inside.area() >= MIN_OPENING_AREA) bumps = keep(created, bumps.subtract(prism(keep(created, inside.offset(FACE_HAIR, "Round", 2, 48)), low, high)));
        dimples = keep(created, balls(dimpleReach).intersect(prism(keep(created, outline.offset(-DIMPLE_SKIN, "Round", 2, 48)), low, high)));
      } else {
        bumps = keep(created, keep(created, bumps.intersect(prism(keep(created, outer.offset(-FACE_HAIR, "Round", 2, 48)), top - options.depth, top))).subtract(prism(round(DIMPLE_SKIN + DIMPLE_PLAY), low, high)));
        dimples = keep(created, balls(dimpleReach).subtract(prism(round(DIMPLE_SKIN), low, high)));
      }
      made = keep(created, made.add(bumps));
      bumpCount = centres.length;
    }
    // A screw goes through the lid's plate: a clearance hole over each hole in the body, and for a countersunk head a cone
    // opening to the plate's top face, where the head then lies flush.
    if (magnetCentres.length && screws) {
      const plateTop = top + options.thickness;
      const holes = magnetCentres.flatMap(([x, y]) => [
        keep(created, keep(created, runtime.Manifold.cylinder(options.thickness + 2 * MAGNET_OVERCUT, screws.shaft / 2, screws.shaft / 2, MAGNET_SIDES)).translate([x, y, top - MAGNET_OVERCUT])),
        ...(screws.sink > 0 ? [
          keep(created, keep(created, runtime.Manifold.cylinder(screws.sink, screws.shaft / 2, screws.head / 2, MAGNET_SIDES)).translate([x, y, plateTop - screws.sink])),
          keep(created, keep(created, runtime.Manifold.cylinder(MAGNET_OVERCUT, screws.head / 2, screws.head / 2, MAGNET_SIDES)).translate([x, y, plateTop])),
        ] : []),
      ]);
      made = keep(created, made.subtract(keep(created, runtime.Manifold.union(holes))));
    }
    // The lid's pockets face the body's: they open in the plate's underside, where it lies on the rim.
    if (magnetCentres.length && !screws) {
      // A six-sided one is turned so its corners lie as the body's hexagon prisms have theirs, to the front and the back.
      const pockets = magnetCentres.map(([x, y]) => {
        const column = keep(created, runtime.Manifold.cylinder(pocketDepth + MAGNET_OVERCUT, pocketRadius, pocketRadius, hexPockets ? 6 : MAGNET_SIDES));
        return keep(created, (hexPockets ? keep(created, column.rotate([0, 0, 30])) : column).translate([x, y, top - MAGNET_OVERCUT]));
      });
      made = keep(created, made.subtract(keep(created, runtime.Manifold.union(pockets))));
    }
    // What goes right through the body goes through the lid too, whatever stands over it: the plate, a stacking top's tray.
    if (through) {
      const lidBounds = made.boundingBox();
      made = keep(created, made.subtract(prism(through.area, lidBounds.min[2] - 1, lidBounds.max[2] + 1)));
      if (made.isEmpty()) return { error: { code: "empty" } };
    }
    // The cuts leave slivers in the plate's flat faces, triangles a hair wide whose corners are all but in a line: turned
    // the wrong way by rounding, the editor drew their edges as lines across the lid (Discussion #1988, on the lids of an O
    // and a B). Tidied away here, the shape stays as it is to a millionth of a millimetre.
    made = keep(created, made.simplify(LID_SLIVER_TOLERANCE));
    // On a rim that slopes, the lid as it closes is sheared back onto the slope, then turned with its top level to print.
    if (tilt) made = keep(created, keep(created, made.transform(slopeShear(-tilt.a, -tilt.b))).transform(slopeLevelled(tilt.a, tilt.b)));
    // Turned over about the x axis (y and z change sign, nothing is mirrored), then laid beside the body on its bottom.
    // A stacking top prints upright, as it closes: its foot on the plate.
    const turned = stackTop ? made : keep(created, made.transform(TURNED_OVER));
    const lidBox = turned.boundingBox();
    const shift: [number, number, number] = [
      box.max[0] + LID_SPACING - lidBox.min[0],
      (box.min[1] + box.max[1]) / 2 - (lidBox.min[1] + lidBox.max[1]) / 2,
      box.min[2] - lidBox.min[2],
    ];
    const placed = keep(created, turned.translate(shift));
    // The way back from there onto the body (Discussion #3069): taken back beside it, turned over again and, on a rim that
    // slopes, tilted as the rim is.
    const closed: LidClosed = movesJoined(
      UP_TO_SCENE,
      ...(tilt ? [turnedBack(slopeLevelled(tilt.a, tilt.b))] : []),
      ...(stackTop ? [] : [TURNED_OVER]),
      shifted(-shift[0], -shift[1], -shift[2]),
      SCENE_TO_UP,
    );
    // The labels' places on the lid as it lies: over each compartment's middle, in the plate's top (on the plate as it
    // prints, to be cut mirrored) or in its underside, inside the compartment's lip or on a lip that is solid.
    const labels: LidLabel[] = [];
    if (rooms.length && lidLabelsFit(options)) {
      const cut = Math.min(LID_LABEL_DEPTH, Math.max(0.2, options.thickness - LID_LABEL_KEEP));
      const lipped = !pivot && !stackTop && (options.type === "plug" || options.type === "both");
      const ring = options.gap + options.wall + (gasket?.added ?? 0);
      rooms.forEach((room, index) => {
        const text = options.labels[index] ?? "";
        if (!text) return;
        const hollow = lipped && room.width > 2 * ring + 2 && room.depth > 2 * ring + 2;
        // A stacking lid prints as it closes, on its foot: only the tray on top is free.
        const outside = options.labelSide === "outside" || stackTop;
        const z = outside
          ? (pivot ? top : stackTop ? top + flareHeight + options.thickness : top + options.thickness)
          : pivot ? top - options.thickness : lipped && !hollow ? top - options.depth : top;
        const inset = (outside || !lipped ? 0 : hollow ? ring : options.gap + (gasket?.added ?? 0)) + LID_LABEL_MARGIN;
        const [x, y] = room.centre;
        const up: [number, number, number] = stackTop ? [x + shift[0], y + shift[1], z + shift[2]] : [x + shift[0], -y + shift[1], -z + shift[2]];
        const faceUp = stackTop || !outside;
        // Turned as read in the face it is cut into: in one that lies on the plate, seen from below, the other way round.
        const spin = options.labelTurn ? (faceUp ? options.labelTurn : 360 - options.labelTurn) : 0;
        labels.push({ index, text, point: [up[0], up[2], -up[1]], width: Math.max(0, room.width - 2 * inset), height: Math.max(0, room.depth - 2 * inset), depth: cut, up: faceUp, ...(spin ? { spin } : {}), ...(options.labelSize ? { size: options.labelSize } : {}), ...(options.labelSpacing ? { spacing: options.labelSpacing } : {}) });
      });
    }
    const lid = placed.transform(UP_TO_SCENE);
    handed.add(lid);
    let hinge: LidHinge | undefined;
    if ((plan || pivot) && bodyKnuckles) {
      const knuckles = bodyKnuckles.transform(UP_TO_SCENE);
      handed.add(knuckles);
      const cuts = bodyCuts ? bodyCuts.transform(UP_TO_SCENE) : null;
      if (cuts) handed.add(cuts);
      let pin: ManifoldSolid | null = null;
      const placedBox = placed.boundingBox();
      // The rows beside the lid, from its back edge out: the pins, then the end plugs.
      let row = placedBox.max[1] + PIN_SPACING;
      // With end plugs the pin is as long as the room between them less half a millimetre at each end; with the end
      // knuckles in rounded corners and no plugs, as long as its hole is whole, less half a millimetre at each end.
      const pinLength = (endPlugs ?? cornerKnuckles)?.pinLength ?? null;
      // A pin printed apart lies beside the lid, a millimetre shorter than the hinge, so it does not stand out; a pivot
      // lid's two lie side by side, each half a millimetre shorter than wall, gap and the bar's hole together.
      // A snap-in hinge's pin is the body's own, and a dot hinge has none: none is printed apart.
      if (options.hingePrintPin && !snap && !plan?.dots) {
        const radius = options.hingePin / 2;
        const lengths = pivot
          ? [pivot.inner[0] - pivot.outer[0], pivot.outer[1] - pivot.inner[1]].map((wall) => wall + options.hingeGap + pivot.depth - 0.5)
          : [pinLength ?? plan!.end - plan!.start - 1];
        // Lying on a flat a tenth of its diameter wide, so it does not roll and its underside prints clean.
        const flat = PIN_FLAT * 2 * radius;
        const pins = lengths.map((length, index) => {
          const y = row + radius + index * (2 * radius + PIN_SPACING);
          const round = along(placedBox.min[0], placedBox.min[0] + length, radius, y, box.min[2] + radius - flat);
          const above = keep(created, keep(created, runtime.Manifold.cube([length + 2, 2 * radius + 2, 2 * radius + 1])).translate([placedBox.min[0] - 1, y - radius - 1, box.min[2]]));
          return keep(created, round.intersect(above));
        });
        row += lengths.length * (2 * radius + PIN_SPACING);
        pin = unionOf(pins).transform(UP_TO_SCENE);
        handed.add(pin);
      }
      // The end plugs lie beside the lid in a row of their own, along x as the pin, each turned an eighth about its length
      // onto the side that faced the front: its outer end, cut to a corner that rounds towards the back, then leans up
      // rather than over, and both print without support.
      let plugs: ManifoldSolid | null = null;
      if (plugPieces.length) {
        let x = placedBox.min[0];
        const laid = plugPieces.map((piece) => {
          const lying = keep(created, piece.rotate([45, 0, 0]));
          const lyingBox = lying.boundingBox();
          const moved = keep(created, lying.translate([x - lyingBox.min[0], row - lyingBox.min[1], box.min[2] - lyingBox.min[2]]));
          x += lyingBox.max[0] - lyingBox.min[0] + PIN_SPACING;
          return moved;
        });
        plugs = unionOf(laid).transform(UP_TO_SCENE);
        handed.add(plugs);
      }
      hinge = { knuckles, pin, count: pivot ? 2 : plan!.segments.length, cuts, style, plugs, pinLength, ...(plan?.dots ? { dots: plan.dots } : {}) };
    }
    // The clips lie on their side in a row in front of the lid, their profile on the plate, as they print; printed in
    // place, they stand on the lid's pins and are turned over and laid down with it, a body of their own as the bolts are.
    let latch: LidLatch | undefined;
    if (latchBody && latchMeasures && clipsInPlace) {
      const body = latchBody.transform(UP_TO_SCENE);
      handed.add(body);
      const laid = keep(created, keep(created, clipsInPlace.transform(TURNED_OVER)).translate(shift)).transform(UP_TO_SCENE);
      handed.add(laid);
      latch = { body, clips: laid, count: latchCount, width: latchMeasures.width, pin: 2 * latchMeasures.pin, inPlace: true };
    } else if (latchBody && latchMeasures) {
      const profile = keep(created, new runtime.CrossSection([lidLatchClipProfile(latchMeasures)], "NonZero"));
      const clip = keep(created, profile.extrude(latchMeasures.width));
      const clipBox = clip.boundingBox();
      const placedBox = placed.boundingBox();
      const length = clipBox.max[0] - clipBox.min[0];
      const across = clipBox.max[1] - clipBox.min[1];
      const clips = Array.from({ length: latchCount }, (_, index) => keep(created, clip.translate([
        placedBox.min[0] - clipBox.min[0] + index * (length + PIN_SPACING),
        placedBox.min[1] - PIN_SPACING - across - clipBox.min[1],
        box.min[2] - clipBox.min[2],
      ])));
      const body = latchBody.transform(UP_TO_SCENE);
      handed.add(body);
      const laid = unionOf(clips).transform(UP_TO_SCENE);
      handed.add(laid);
      latch = { body, clips: laid, count: latchCount, width: latchMeasures.width, pin: 2 * latchMeasures.pin };
    }
    if (latchBody && boltSolid) {
      // The bolts stay in their tubes, where they print; a body of their own.
      const body = latchBody.transform(UP_TO_SCENE);
      handed.add(body);
      const bolts = boltSolid.transform(UP_TO_SCENE);
      handed.add(bolts);
      latch = {
        body, clips: bolts, count: latchCount, width: options.boltDiameter, pin: 0, style: "bolt", travel: options.boltTravel + 2,
        boltLabels: boltLabelSpots,
      };
    }
    if (latchBody && sliderSolid && sliderMeasures) {
      // One slider for each latch, laid flat on its front (the label and the arrow cut into the face on the plate) in a
      // row in front of the lid, its key and tongue up, as they print.
      const flat = keep(created, sliderSolid.rotate([90, 0, 0]));
      const flatBox = flat.boundingBox();
      const placedBox = placed.boundingBox();
      const length = flatBox.max[0] - flatBox.min[0];
      const across = flatBox.max[1] - flatBox.min[1];
      const sliders: ManifoldSolid[] = [];
      const labels: { point: [number, number, number]; width: number; height: number }[] = [];
      const spot = sliderLabelSpots[0];
      for (let index = 0; index < latchCount; index += 1) {
        const shift: [number, number, number] = [placedBox.min[0] - flatBox.min[0] + index * (length + PIN_SPACING), placedBox.min[1] - PIN_SPACING - across - flatBox.min[1], box.min[2] - flatBox.min[2]];
        sliders.push(keep(created, flat.translate(shift)));
        if (spot) {
          // The spot turned as the slider was (x, y, z) -> (x, -z, y), and moved with it; then into the scene's frame.
          const [x, y, z] = spot.point;
          const up: [number, number, number] = [x + shift[0], -z + shift[1], y + shift[2]];
          labels.push({ point: [up[0], up[2], -up[1]], width: spot.width, height: spot.height });
        }
      }
      const body = latchBody.transform(UP_TO_SCENE);
      handed.add(body);
      const laid = unionOf(sliders).transform(UP_TO_SCENE);
      handed.add(laid);
      latch = { body, clips: laid, count: latchCount, width: sliderMeasures.width, pin: 0, style: "slider", travel: sliderMeasures.travel, labels };
    }
    if (latchBody && hookParts && hookMeasures) {
      // The hooks stay where they print, on their pins; a body of their own.
      const body = latchBody.transform(UP_TO_SCENE);
      handed.add(body);
      const hooks = hookParts.transform(UP_TO_SCENE);
      handed.add(hooks);
      latch = { body, clips: hooks, count: latchCount, width: hookMeasures.length, pin: 2 * hookMeasures.pin, style: "hook" };
    }
    if (latchBody && turnBars && turnMeasures) {
      // The bars stay where they print, on their pins; a body of their own.
      const body = latchBody.transform(UP_TO_SCENE);
      handed.add(body);
      const bars = turnBars.transform(UP_TO_SCENE);
      handed.add(bars);
      latch = { body, clips: bars, count: latchCount, width: turnMeasures.length, pin: 2 * turnMeasures.pin, style: "turn" };
    }
    if (latchBody && drawParts) {
      // The levers and links stay where they print, on the box; a body of their own.
      const body = latchBody.transform(UP_TO_SCENE);
      handed.add(body);
      const parts = drawParts.transform(UP_TO_SCENE);
      handed.add(parts);
      latch = { body, clips: parts, count: latchCount, width: drawWidth, pin: drawPin, style: "draw", clamp: options.drawClamp };
    }
    if (latchBody && snapHooks) {
      // The hooks are part of the lid; only the catches go with the body.
      const body = latchBody.transform(UP_TO_SCENE);
      handed.add(body);
      latch = { body, count: latchCount, width: options.latchWidth, pin: 0, style: "snap", arm: snapArm };
    }
    if (plan) seen.axis = { y: plan.axisY, z: plan.axisZ, turn };
    else if (pivot) seen.axis = { y: pivot.axisY, z: pivot.axisZ, turn };
    if (latchBody) {
      // Beyond the outline at the rim there is wall only where it stands out below.
      const beyond = keep(created, latchBody.subtract(prism(keep(created, outline.offset(0.05, "Round", 2, 48)), box.min[2] - 1, top + 1)));
      const volume = beyond.volume();
      if (volume > 0) seen.buried = keep(created, beyond.intersect(up)).volume() / volume;
    }
    let clickBumps: LidClickBumps | undefined;
    if (dimples) {
      clickBumps = { count: bumpCount, dimples: dimples.transform(UP_TO_SCENE) };
      handed.add(clickBumps.dimples);
    }
    let handle: LidHandleResult | undefined;
    if (options.handle !== "none") {
      handle = { style: options.handle, notch: notch ? notch.solid.transform(UP_TO_SCENE) : null };
      if (handle.notch) handed.add(handle.notch);
    }
    // How wide the cap is across: its rim, or with a tether its collar.
    const capWidth = (capRadius: number) => 2 * (tether ? tether.plan.capBeadOuter : capRadius);
    let screwResult: LidScrew | undefined;
    if (screw) {
      const thread = screw.thread ? screw.thread.transform(UP_TO_SCENE) : null;
      if (thread) handed.add(thread);
      const { plan } = screw;
      screwResult = { thread, pitch: plan.pitch, turns: plan.turns, depth: plan.depth, diameter: capWidth(plan.capRadius), standard: plan.standard, capOnly: plan.neck, inside: false, hollow: false, rimRounding: top - plan.wallTop, flushBase: screw.flush };
    }
    if (screwIn) {
      const thread = screwIn.thread.transform(UP_TO_SCENE);
      handed.add(thread);
      const { plan } = screwIn;
      screwResult = {
        thread, pitch: plan.pitch, turns: options.threadTurns, depth: plan.depth, diameter: 2 * plan.plugRadius, inside: true, hollow: plan.holeRadius > 0, standard: "own", capOnly: null, rimRounding: 0,
        ...(options.openThrough && plan.holeRadius > 0 ? { openThrough: 2 * plan.holeRadius } : {}),
      };
    }
    let bayonetResult: LidBayonet | undefined;
    if (bayonet) {
      const lugs = bayonet.lugs.transform(UP_TO_SCENE);
      handed.add(lugs);
      const { plan } = bayonet;
      bayonetResult = { lugs, count: plan.angles.length, turn: plan.turn, height: plan.height, width: plan.width, diameter: capWidth(plan.capRadius), inside: false, hollow: false, rimRounding: top - plan.wallTop };
    }
    if (bayonetIn) {
      const lugs = bayonetIn.lugs.transform(UP_TO_SCENE);
      handed.add(lugs);
      const { plan } = bayonetIn;
      bayonetResult = { lugs, count: plan.angles.length, turn: plan.turn, height: plan.height, width: plan.width, diameter: 2 * plan.plugRadius, inside: true, hollow: plan.holeRadius > 0, rimRounding: top - plan.wallTop };
    }
    const flipTopResult: LidFlipTop | undefined = flipTop
      ? { opening: flipTop.opening, flap: 2 * flipTop.radius, hingeWidth: flipTop.hingeWidth, hingeLength: flipTop.hingeLength, hingeThickness: flipTop.hingeThickness }
      : undefined;
    // The tether lies in a row of its own beside the cap, beyond its back edge, as a printed hinge pin does.
    let tetherResult: LidTether | undefined;
    if (tether) {
      const placedBox = placed.boundingBox();
      const laid = keep(created, tether.part.translate([placedBox.min[0], placedBox.max[1] + PIN_SPACING, box.min[2]]));
      const part = laid.transform(UP_TO_SCENE);
      handed.add(part);
      const bead = tether.bead.transform(UP_TO_SCENE);
      handed.add(bead);
      const { plan } = tether;
      tetherResult = { part, bead, strap: plan.strap, neckRing: 2 * plan.neckInner, capRing: 2 * plan.capInner };
    }
    let slideResult: LidSlide | undefined;
    if (slide) {
      const cuts = slide.cuts.transform(UP_TO_SCENE);
      handed.add(cuts);
      slideResult = { cuts, side: options.slideSide, depth: slide.plan.depth, wall: slide.plan.wall, bumps: slide.bumps, stops: slide.stops, stopBumps: slide.stopBumps, frame: slide.plan.frame };
    }
    // The gasket's ring lies on the plate beyond the lid, a part of its own for another filament.
    let gasketResult: LidGasket | undefined;
    if (gasket) {
      const placedBox = placed.boundingBox();
      const ringBox = gasket.ring.boundingBox();
      const laid = keep(created, gasket.ring.translate([placedBox.max[0] + LID_SPACING - ringBox.min[0], 0, box.min[2] - ringBox.min[2]]));
      const ring = laid.transform(UP_TO_SCENE);
      handed.add(ring);
      const groove = gasket.groove.transform(UP_TO_SCENE);
      handed.add(groove);
      const rimPart = gasket.rim ? gasket.rim.transform(UP_TO_SCENE) : null;
      if (rimPart) handed.add(rimPart);
      const size = lidGasketRing({ width: options.gasketWidth, depth: options.gasketDepth, rise: options.gasketRise });
      gasketResult = { groove, rim: rimPart, ring, width: size.width, height: size.height, length: gasket.length, added: gasket.added };
    }
    // With labels, every compartment's middle from the middle of the box, x to the right and z to the front: `lidLabelsMoved`
    // finds each label's compartment again by it when the box has other compartments.
    const roomMiddles = labels.length ? rooms.map((room): [number, number] => [room.centre[0] - outlineMiddle[0], -(room.centre[1] - outlineMiddle[1])]) : [];
    const gripResult = grip as LidGrip | null;
    const extras = { closed, ...(gasketResult ? { gasket: gasketResult } : {}), ...(gripResult ? { grip: gripResult } : {}), ...(labels.length ? { labels, rooms: roomMiddles } : {}), ...(hinge ? { hinge } : {}), ...(latch ? { latch } : {}), ...(clickBumps ? { clickBumps } : {}), ...(handle ? { handle } : {}), ...(screwResult ? { screw: screwResult } : {}), ...(bayonetResult ? { bayonet: bayonetResult } : {}), ...(slideResult ? { slide: slideResult } : {}), ...(tetherResult ? { tether: tetherResult } : {}), ...(flipTopResult ? { flipTop: flipTopResult } : {}), ...(lean ? { leaning: true } : {}), ...(through ? { openings: through.count } : {}) };
    if (!options.magnets && !screws) return { lid, ...extras };
    handed.add(posts);
    // Back in the scene's frame: up is y, and the frame's y is the scene's z turned round.
    const pockets = magnetCentres.map(([x, y]): MagnetPocket => ({
      x,
      z: -y,
      elevation: top - pocketDepth,
      height: pocketDepth + MAGNET_OVERCUT,
      diameter: pocketWidth,
      ...(hexPockets ? { hex: { rotation: 0 } } : {}),
    }));
    return { lid, magnets: { posts, postParts, pockets }, ...(screws ? { cornerScrews: screws } : {}), ...extras };
  } catch (error) {
    // Nothing is handed back now: what was set aside for it goes too, here, as the rest below passes it over.
    const kernelFault = noteManifoldFault(error);
    handed.forEach((value) => disposeManifold(value));
    if (kernelFault) throw error;
    return { error: { code: "kernel", message: error instanceof Error ? error.message : String(error ?? "") } };
  } finally {
    Array.from(new Set(created)).forEach((value) => {
      if (!handed.has(value)) disposeManifold(value);
    });
  }
}

/** The message for why the lid could not be made. */
export function lidErrorMessage(error: LidError, workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE) {
  const lenWs = { ...workspace, accuracy: Math.max(workspace.accuracy, 2) as MeasurementAccuracy };
  const len = (value: number) => formatLengthWithUnit(value, lenWs);
  switch (error.code) {
    case "notClosed":
      return t("lid.error.notClosed");
    case "notOpen":
      return t("lid.error.notOpen");
    case "sideOpen":
      return t("lid.error.sideOpen", { hollow: t("editor.tool.hollow"), tray: t("shell.tray") });
    case "rimNotLevel":
      return t("lid.error.rimNotLevel");
    case "tooSmall":
      return t("lid.error.tooSmall");
    case "tooShallow":
      return t("lid.error.tooShallow");
    case "empty":
      return t("lid.error.empty");
    case "magnetsNoRoom":
      return t("lid.error.magnetsNoRoom");
    case "cornerScrewsNoRoom":
      return t("lid.error.cornerScrewsNoRoom");
    case "cornerScrewsMagnets":
      return t("lid.error.cornerScrewsMagnets");
    case "cornerScrewsHinge":
      return t("lid.error.cornerScrewsHinge");
    case "cornerScrewsThinLid":
      return t("lid.error.cornerScrewsThinLid", { thickness: len(error.thickness) });
    case "magnetsThinLid":
      return t("lid.error.magnetsThinLid", { thickness: len(error.thickness) });
    case "hingeLidType":
      return t("lid.error.hingeLidType");
    case "stackTopType":
      return t("lid.error.stackTopType");
    case "stackTopExtras":
      return t("lid.error.stackTopExtras");
    case "hingeNoBack":
      return t("lid.error.hingeNoBack");
    case "hingeTooLow":
      return t("lid.error.hingeTooLow");
    case "hingeStyleStraight":
      return t("lid.error.hingeStyleStraight");
    case "hingeStyleMagnets":
      return t("lid.error.hingeStyleMagnets");
    case "pivotNoSides":
      return t("lid.error.pivotNoSides");
    case "endPlugsFlush":
      return t("lid.error.endPlugsFlush");
    case "hingeSnapOutside":
      return t("lid.error.hingeSnapOutside");
    case "hingeDotsOutside":
      return t("lid.error.hingeDotsOutside");
    case "hingeDotsLow":
      return [t("lid.error.hingeDotsLow", { height: len(error.height) }), ...(error.fits === null ? [] : [t("lid.error.hingeDotsFits", { reach: len(error.fits) })])].join(" ");
    case "endPlugsShort":
      return t("lid.error.endPlugsShort");
    case "clickBumpsNoLip":
      return t("lid.error.clickBumpsNoLip");
    case "clickBumpsNoRoom":
      return t("lid.error.clickBumpsNoRoom");
    case "clickBumpsNoDivider":
      return t("lid.error.clickBumpsNoDivider");
    case "handlePivot":
      return t("lid.error.handlePivot");
    case "handleSideShort":
      return t("lid.error.handleSideShort");
    case "latchLidType":
      return t("lid.error.latchLidType");
    case "latchHandle":
      return t("lid.error.latchHandle");
    case "latchSideShort":
      return t("lid.error.latchSideShort");
    case "sliderStackTop":
      return t("lid.error.sliderStackTop");
    case "latchBodyLow":
      return t("lid.error.latchBodyLow", { height: len(error.height) });
    case "splitType":
      return t("lid.error.splitType");
    case "splitHingeStyle":
      return t("lid.error.splitHingeStyle");
    case "splitSides":
      return t("lid.error.splitSides");
    case "splitDoorsHinge":
      return t("lid.error.splitDoorsHinge");
    case "splitDoorsSides":
      return t("lid.error.splitDoorsSides");
    case "splitDoorsCap":
      return t("lid.error.splitDoorsCap");
    case "splitCounts":
      return t("lid.error.splitCounts", { columns: error.columns, given: error.given });
    case "handleNotchNoRoom":
      return t("lid.error.handleNotchNoRoom");
    case "handleNotchesTouch":
      return t("lid.error.handleNotchesTouch");
    case "screwExtras":
      return t("lid.error.screwExtras");
    case "screwNotRound":
      return t("lid.error.screwNotRound");
    case "screwThinWall":
      return t("lid.error.screwThinWall", { wall: len(SCREW_MIN_WALL) });
    case "screwTooLow":
      return t("lid.error.screwTooLow", { height: len(error.height) });
    case "screwRimRound":
      return t("lid.error.screwRimRound", { height: len(error.height) });
    case "screwGapDeep":
      return t("lid.error.screwGapDeep", { gap: formatGapWithUnit(error.gap, lenWs) });
    case "screwStandardGapDeep":
      return t("lid.error.screwStandardGapDeep", { gap: formatGapWithUnit(error.gap, lenWs) });
    case "screwStandardTooLow":
      return t("lid.error.screwStandardTooLow", { standard: LID_THREAD_STANDARD_SPECS[error.standard].name, height: len(error.height) });
    case "screwStandardNeck": {
      const thread = lidStandardThread(error.standard);
      return t("lid.error.screwStandardNeck", { standard: thread.name, neck: len(thread.minor), depth: len(error.depth) });
    }
    case "screwInNotRound":
      return t("lid.error.screwInNotRound");
    case "screwInShallow":
      return t("lid.error.screwInShallow", { height: len(error.height) });
    case "screwInSmallOpening":
      return t("lid.error.screwInSmallOpening", { diameter: len(error.diameter) });
    case "bayonetExtras":
      return t("lid.error.bayonetExtras");
    case "bayonetNotRound":
      return t("lid.error.bayonetNotRound");
    case "bayonetInNotRound":
      return t("lid.error.bayonetInNotRound");
    case "bayonetInShallow":
      return t("lid.error.bayonetInShallow", { height: len(error.height) });
    case "bayonetInRimRound":
      return t("lid.error.bayonetInRimRound", { height: len(error.height) });
    case "bayonetInShort":
      return t("lid.error.bayonetInShort", { depth: len(error.depth) });
    case "bayonetInNoRoom":
      return t("lid.error.bayonetInNoRoom");
    case "bayonetThinWall":
      return t("lid.error.bayonetThinWall", { wall: len(BAYONET_MIN_WALL) });
    case "bayonetTooLow":
      return t("lid.error.bayonetTooLow", { height: len(error.height) });
    case "bayonetRimRound":
      return t("lid.error.bayonetRimRound", { height: len(error.height) });
    case "bayonetGapDeep":
      return t("lid.error.bayonetGapDeep", { gap: formatGapWithUnit(error.gap, lenWs) });
    case "bayonetShallow":
      return t("lid.error.bayonetShallow", { depth: len(error.depth) });
    case "bayonetNoRoom":
      return t("lid.error.bayonetNoRoom");
    case "slideExtras":
      return t("lid.error.slideExtras");
    case "slideNotBox":
      return t("lid.error.slideNotBox");
    case "slideThinWall":
      return t("lid.error.slideThinWall", { wall: len(error.wall) });
    case "slideThinLid":
      return t("lid.error.slideThinLid", { thickness: len(error.thickness) });
    case "slideShallow":
      return t("lid.error.slideShallow", { depth: len(error.depth) });
    case "slideFrameShallow":
      return t("lid.error.slideFrameShallow", { depth: len(error.depth) });
    case "slideStopsNoDivider":
      return t("lid.error.slideStopsNoDivider");
    case "slideStopsShort":
      return t("lid.error.slideStopsShort", { length: len(error.length) });
    case "slideThinFrame":
      return t("lid.error.slideThinFrame", { frame: len(error.frame) });
    case "slideSlopeSteep":
      return t("lid.error.slideSlopeSteep", { most: error.most.toLocaleString(numberLocale()) });
    case "tetherType":
      return t("lid.error.tetherType");
    case "flushBaseType":
      return t("lid.error.flushBaseType");
    case "flushBaseTether":
      return t("lid.error.flushBaseTether");
    case "openThroughType":
      return t("lid.error.openThroughType");
    case "openThroughSolid":
      return t("lid.error.openThroughSolid", { diameter: len(error.diameter) });
    case "tetherThinWall":
      return t("lid.error.tetherThinWall", { wall: len(SCREW_MIN_WALL) });
    case "tetherNoNeck":
      return t("lid.error.tetherNoNeck", { length: len(error.length) });
    case "tetherCapShort":
      return t("lid.error.tetherCapShort", { depth: len(error.depth) });
    case "flipTopType":
      return t("lid.error.flipTopType");
    case "gripType":
      return t("lid.error.gripType");
    case "gasketType":
      return t("lid.error.gasketType");
    case "gasketDots":
      return t("lid.error.gasketDots");
    case "gasketNoRoom":
      return t("lid.error.gasketNoRoom");
    case "gasketTooLow":
      return t("lid.error.gasketTooLow");
    case "gasketThinRing":
      return t("lid.error.gasketThinRing");
    case "flipTopThin":
      return t("lid.error.flipTopThin", { thickness: len(error.thickness) });
    case "flipTopTooLarge":
      return t("lid.error.flipTopTooLarge", { opening: len(error.opening) });
    case "flipTopNoRoom":
      return t("lid.error.flipTopNoRoom", { opening: len(MIN_FLIP_TOP_OPENING) });
    default: {
      if (!error.message) return t("lid.error.kernelUnknown");
      const detail = localizedErrorDetail(error.message);
      if (isProgramLoadErrorMessage(error.message)) return detail;
      return detail === t("lid.error.kernelUnknown") ? detail : t("lid.error.kernel", { message: detail });
    }
  }
}

function positionsOf(mesh: ReturnType<ManifoldSolid["getMesh"]>) {
  const positions: number[] = [];
  for (let index = 0; index < mesh.triVerts.length; index += 1) {
    const offset = mesh.triVerts[index] * mesh.numProp;
    positions.push(mesh.vertProperties[offset], mesh.vertProperties[offset + 1], mesh.vertProperties[offset + 2]);
  }
  return positions;
}

/**
 * With magnets, what the body needs as well: the posts for its corners, if any (cylinders and boxes, or one mesh where
 * those would not fit) and the pockets (hole cylinders). With screws in the corners (`cornerScrews`), the pockets are the
 * holes for the inserts or the screws.
 */
export type LidShapeMagnets = { posts: WorkplaneShape[]; pockets: WorkplaneShape[]; cornerScrews?: LidCornerScrews };

/**
 * With a hinge, the body's knuckles (grouped with it, as the posts are) and the pin printed apart, if asked for; with end
 * plugs, the plugs as one body and how long the pin is between them, or without them how long it is where the end knuckles
 * fill rounded corners. Without a pin, the sizes of its dots.
 */
export type LidShapeHinge = { knuckles: WorkplaneShape; pin: WorkplaneShape | null; count: number; cuts: WorkplaneShape | null; style: LidHingeStyle; plugs: WorkplaneShape | null; pinLength: number | null; dots?: LidHingeDots };

/** With click bumps, how many the lid has and the dimples for them, a hole to group with the body. */
export type LidShapeClickBumps = { count: number; dimples: WorkplaneShape };

/** With a handle, which, and for a finger notch its recess, a hole to group with the body. */
export type LidShapeHandle = { style: Exclude<LidHandle, "none">; notch: WorkplaneShape | null };

/**
 * With a screw lid, the thread for the body (grouped with it, as the hinge's knuckles are) and its sizes, in mm; with a
 * standard's thread, which, and null for the thread when the cap is made alone (`capOnly` says why).
 * A screw-in lid's (`inside`) is the thread for its opening, the plug's size and whether it is hollow; open through, how
 * wide its hole is across (`openThrough`).
 */
export type LidShapeScrew = { thread: WorkplaneShape | null; pitch: number; turns: number; depth: number; diameter: number; standard: LidThreadStandard; capOnly: LidCapOnly | null; inside: boolean; hollow: boolean; rimRounding: number; flushBase?: boolean; openThrough?: number };

/** With a bayonet lid, the lugs for the body (one mesh, grouped with it as a screw lid's thread is), the turn and the sizes. */
export type LidShapeBayonet = { lugs: WorkplaneShape; count: number; turn: number; height: number; width: number; diameter: number; inside: boolean; hollow: boolean; rimRounding: number };

/**
 * With a slide-in lid, the cut for the body (a hole grouped with it, as a flush hinge's slots are), the side the lid slides
 * in through, the grooves' depth and the thinnest wall they are in, and how many click bumps the lid has.
 */
export type LidShapeSlide = { cuts: WorkplaneShape; side: LidHingeSide; depth: number; wall: number; bumps: number; stops: number; stopBumps: number; frame: number };

/**
 * With a tether, the tether (a body of its own beside the cap, as a hinge pin printed apart is) and the bead for the body
 * (grouped with it, as the thread is), the strap's length and the rings' inner diameters, in mm.
 */
export type LidShapeTether = { part: WorkplaneShape; bead: WorkplaneShape; strap: number; neckRing: number; capRing: number };

/** With latches, the body's cheeks and pins (grouped with it), the clips (a body of their own beside the lid) and how many. */
export type LidShapeLatch = { body: WorkplaneShape; clips?: WorkplaneShape; count: number; width: number; pin: number; style?: LidLatchStyle; travel?: number; arm?: number; clamp?: number; inPlace?: boolean; labels?: { point: [number, number, number]; width: number; height: number; turn?: number }[]; boltLabels?: { point: [number, number, number]; normal: [number, number, number]; height: number }[] };

/**
 * With a gasket, the groove (a hole grouped with the body), what thickens a thin wall round the rim (grouped with it as
 * the magnets' posts are) and the ring, a body of its own beside the lid, with its measures in mm.
 */
export type LidShapeGasket = { groove: WorkplaneShape; rim: WorkplaneShape | null; ring: WorkplaneShape; width: number; height: number; length: number; added: number };

export type LidShapeResult = { gasket?: LidShapeGasket; lid: WorkplaneShape; lids?: number; labels?: LidLabel[]; rooms?: [number, number][]; leaning?: boolean; openings?: number; magnets?: LidShapeMagnets; hinge?: LidShapeHinge; latch?: LidShapeLatch; clickBumps?: LidShapeClickBumps; handle?: LidShapeHandle; screw?: LidShapeScrew; bayonet?: LidShapeBayonet; slide?: LidShapeSlide; tether?: LidShapeTether; flipTop?: LidFlipTop; grip?: LidGrip; closed?: LidClosed } | { lid: null; error: string };

/**
 * What Make lid is asked for from the lid panel's settings: what the panel does not show is not asked for. Click bumps,
 * a handle and end plugs it does not show (a flat lid, a pivot lid, a hinge not flush), a snap-in hinge or one with two
 * dots but outside, only one of the two, and no pin printed apart with either, magnets and a hinge where it
 * shows them switched off (a screw, screw-in, bayonet or slide-in lid; a hinge only goes with a lid that pushes in or a
 * flat one), a flush base but on a screw lid without a tether, a tether without one, a flip-top with another lid, latches but on a plug or flat lid lying on the rim, a
 * stacking top, labels and a split where it does not show them. The panel's Apply and its live preview ask alike.
 */
export function lidPanelAsk(tool: LidOptions): LidOptions {
  // A cap's hinge is always outside: a flush or pivot setting left over from another lid type does not count.
  const hingeStyle = lidHingeStyle(tool);
  const hinge = tool.hinge && LID_HINGE_TYPES.includes(tool.type);
  return {
    ...tool,
    magnets: tool.magnets && lidTakesMagnets(tool),
    cornerScrews: tool.cornerScrews && lidTakesMagnets(tool),
    twoCorners: tool.twoCorners && (tool.magnets || tool.cornerScrews) && lidTakesMagnets(tool),
    hinge,
    hingeEndPlugs: tool.hingeEndPlugs && hingeStyle === "flush",
    hingeWallFill: tool.hingeWallFill && hingeStyle === "flush",
    hingeSnap: tool.hingeSnap && hingeStyle === "outside" && !tool.hingeDots,
    hingeDots: tool.hingeDots && hingeStyle === "outside",
    hingePrintPin: tool.hingePrintPin && !((tool.hingeSnap || tool.hingeDots) && hingeStyle === "outside"),
    clickBumps: tool.clickBumps && lidClickBumpsFit(tool),
    clickBumpsOn: tool.clickBumps && lidClickBumpsOnFits(tool) ? tool.clickBumpsOn : "all",
    slideStops: tool.slideStops && lidSlideStopsFit(tool),
    slideStopBumps: tool.slideStops && lidSlideStopsFit(tool) ? tool.slideStopBumps : "two",
    slideStopHeight: tool.slideStops && lidSlideStopsFit(tool) ? tool.slideStopHeight : null,
    handle: lidHandleFits(tool) ? tool.handle : "none",
    notches: lidHandleFits(tool) && tool.handle === "notch" && !hinge && !lidSlides(tool) ? tool.notches : 1,
    flushBase: tool.flushBase && lidFlushBaseFits(tool) && !tool.tether,
    openThrough: tool.openThrough && lidOpenThroughFits(tool),
    tether: tool.tether && lidTetherFits(tool),
    flipTop: tool.flipTop && lidFlipTopFits(tool),
    topEdge: lidTopEdgeFits(tool) ? tool.topEdge : "square",
    gripNotches: lidGripFits(tool) ? tool.gripNotches : 0,
    latches: lidLatchesFit(tool) && !(hinge && tool.hingeStyle === "pivot") ? tool.latches : 0,
    latchBack: tool.latchBack && !hinge,
    latchSides: hinge ? 0 : tool.latchSides,
    latchInPlace: tool.latchInPlace && !tool.stackTop,
    stackTop: tool.stackTop && lidStackTopFits(tool),
    stackNoFoot: tool.stackNoFoot && lidStackNoFootFits(tool),
    gasket: tool.gasket && lidGasketFits(tool),
    labelSide: lidLabelsFit(tool) ? tool.labelSide : "none",
    // The split shows only for a lid it fits: one left over from a plug lid does not split a screw cap.
    split: lidSplitFits(tool) ? tool.split : "none",
  };
}

/** Whether an id is that of the brick hinge from the shape library, which ends as a lid's knuckles do and is none of them. */
const BRICK_HINGE_ID = new RegExp(`^brick-hinge(?:-[0-9a-z]+){3,5}${CLONED_ID_END}$`);
export const isBrickHingeId = (id: string) => BRICK_HINGE_ID.test(localIdBase(id));

/** Whether a body has a hinge from an earlier lid: its knuckles stand over the rim, so no level rim is found under them. */
export function lidHingedBefore(shape: WorkplaneShape): boolean {
  return (shape.groupedShapes ?? []).some((part) => (/-hinge-[^/]*$/.test(part.id) && !isBrickHingeId(part.id) && !/-hinge-(pin|cuts|plugs)-/.test(part.id)) || lidHingedBefore(part));
}

/**
 * A part of the lid panel's live preview: the lid, a part printed loose beside it, one that goes onto the body, or one
 * that is cut out of the body.
 */
export type LidPreviewPart = { shape: WorkplaneShape; role: "lid" | "loose" | "body" | "cut" };

/**
 * What the lid panel's live preview shows of a lid worked out (Discussion #2130): the lid where Make lid puts it, the
 * parts that print loose beside it (a hinge's pin and end plugs, the clips or sliders, a tether), and what goes onto the
 * body (a hinge's knuckles, the latches' cheeks and pins, a screw lid's thread, a bayonet's lugs, the magnets' posts and a
 * tether's bead). Of what is cut into the body, the click bumps' dimples and the finger notches show too (Discussion
 * #2567): they belong to what the lid's bumps and its lifting edge need on the box side, and the box side looked as if
 * they were missing; so does the groove for a gasket. They come as holes and are drawn as such, not as solids. The hinge's slots, the magnets' pockets and
 * a slide-in lid's grooves stay out: they lie in the wall under the parts the preview shows already.
 */
export function lidPreviewParts(result: Extract<LidShapeResult, { lid: WorkplaneShape }>): LidPreviewPart[] {
  const parts: LidPreviewPart[] = [{ shape: result.lid, role: "lid" }];
  const add = (shape: WorkplaneShape | null | undefined, role: LidPreviewPart["role"]) => {
    if (shape && !shape.hole) parts.push({ shape, role });
  };
  add(result.hinge?.pin, "loose");
  add(result.hinge?.plugs, "loose");
  add(result.latch?.clips, "loose");
  add(result.tether?.part, "loose");
  add(result.hinge?.knuckles, "body");
  add(result.latch?.body, "body");
  add(result.screw?.thread, "body");
  add(result.bayonet?.lugs, "body");
  for (const post of result.magnets?.posts ?? []) add(post, "body");
  add(result.tether?.bead, "body");
  add(result.gasket?.ring, "loose");
  add(result.gasket?.rim, "body");
  for (const cut of [result.clickBumps?.dimples, result.handle?.notch, result.gasket?.groove]) if (cut) parts.push({ shape: cut, role: "cut" });
  return parts;
}

/**
 * The body a lid is made for, in the kernel: the solids among `targets` joined and the holes among them cut away. Null
 * when one of them is not a closed solid. What it makes goes into `created`, to be let go with the rest.
 */
function lidBody(runtime: ManifoldToplevel, targets: readonly WorkplaneShape[], created: ManifoldSolid[]): ManifoldSolid | null {
  return targetsToManifoldSolid(runtime, targets, created);
}

/**
 * The top of the selected bodies as Make lid measures it for a standard's thread (`lidTopRound`), the solids joined and
 * their holes cut away as `lidForShapes` does: the lid panel says with it, before the lid is made, whether the body gets
 * the neck's thread (issue #1482). `round` is null for a top that is not round; null for no body, or one that is not closed.
 */
export async function lidTopForShapes(targets: readonly WorkplaneShape[]): Promise<{ round: { outer: number; inner: number } | null } | null> {
  if (!targets.some((shape) => !shape.hidden && !shape.hole && !isNonSolidShape(shape))) return null;
  const created: ManifoldSolid[] = [];
  try {
    const runtime = await getManifoldRuntime();
    const body = lidBody(runtime, targets, created);
    return body ? { round: lidTopRound(runtime, body) } : null;
  } catch (error) {
    noteManifoldFault(error);
    return null;
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

/**
 * The compartments' labels as texts to cut into the lid `lidId` as it lies (`labels` from `lidForSolid`), made from
 * `asset`, the shape library's text: each a hole as deep as the label is cut, so it can be changed later as any text
 * can. A label in the face that lies on the plate is mirrored front to back, so it reads right once the lid is turned
 * over; one on a lid that lies turned (a box standing turned) is turned with it, and one turned to read from another side
 * (`spin`) by that as well. The letters are as high as half the compartment's depth and its width allow, between 2 and
 * 12 mm; for a label turned across, half its width and its depth. A label with a `size` has capitals that tall, its box
 * measured from its own letters, or as tall as fit the room where that is less; `spacing` moves its letters apart, and
 * without a `size` they stay as tall as they are without it, where the longer line still fits.
 */
export function lidLabelHoles(lidId: string, labels: readonly LidLabel[], asset: Parameters<typeof makeShapeFromAsset>[0]): WorkplaneShape[] {
  return labels.map((spot) => {
    const letters = Math.max(1, spot.text.length);
    const spin = spot.spin ?? 0;
    const across = spin % 180 !== 0;
    const [length, room] = across ? [spot.height, spot.width] : [spot.width, spot.height];
    const height = Math.max(2, Math.min(12, room * 0.5, length / (0.75 * letters)));
    const rotation = ((spot.turn ?? 0) + spin) % 360;
    const text = makeShapeFromAsset(asset, { x: spot.point[0], z: spot.point[2], elevation: spot.up ? spot.point[1] - spot.depth : spot.point[1] - 0.1 });
    const plain = canonicalizeShape({
      ...text, id: createLocalId(`${lidId}-label-${spot.index}`), text: spot.text, width: letters * height * 0.75, depth: height, height: spot.depth + 0.1, hole: true,
      ...(spot.up ? {} : { mirrorZ: true }), ...(rotation ? { rotation } : {}), name: spot.text,
    });
    if (!spot.size && !spot.spacing) return plain;
    // The size asked for, the box laid round the letters at that size; spacing alone keeps the letters as tall as they
    // are without it, and the line gets longer. Either way smaller where the room is not that large.
    const hole = spot.spacing ? canonicalizeShape({ ...plain, textSpacing: spot.spacing }) : plain;
    const want = spot.size ?? textLetterSize(plain);
    const sized = (size: number) => canonicalizeShape({ ...hole, ...textLetterSizePatch(hole, size) });
    const asked = sized(want);
    const fit = Math.min(1, length / Math.max(1e-6, shapeWidth(asked)), room / Math.max(1e-6, shapeDepth(asked)));
    return fit < 1 ? sized(want * fit) : asked;
  });
}

/**
 * The labels of a lid made again for a box whose compartments changed: `labels` were given to compartments with their
 * middles at `before` (from the middle of the box, as `lidForSolid` hands them out with a labelled lid), and `rooms` are
 * the compartments now (`lidRoomsForShapes`). Each label goes to the compartment its old middle lies in, else to the one
 * whose middle is nearest; of two labels that would meet in one compartment the first stays, the other goes to the nearest
 * compartment still free. So a wall put in or taken out leaves every other compartment its label.
 */
export function lidLabelsMoved(labels: readonly string[], before: readonly (readonly [number, number])[], rooms: { outline: readonly (readonly (readonly [number, number])[])[]; rooms: readonly { points: readonly (readonly [number, number])[]; centre: readonly [number, number] }[] }): string[] {
  const all = rooms.outline.flat();
  if (!all.length || !rooms.rooms.length) return [...labels];
  const xs = all.map(([x]) => x);
  const zs = all.map(([, z]) => z);
  const middle: [number, number] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  const moved: string[] = rooms.rooms.map(() => "");
  const taken = new Set<number>();
  labels.forEach((label, index) => {
    const from = before[index];
    if (!label || !from) return;
    const at: Point = [from[0] + middle[0], from[1] + middle[1]];
    const free = rooms.rooms.map((room, to) => ({ room, to })).filter(({ to }) => !taken.has(to));
    if (!free.length) return;
    const inside = free.find(({ room }) => insideOutline([room.points as Point[]], at));
    const nearest = free.reduce((best, entry) => (Math.hypot(entry.room.centre[0] - at[0], entry.room.centre[1] - at[1]) < Math.hypot(best.room.centre[0] - at[0], best.room.centre[1] - at[1]) ? entry : best));
    const to = (inside ?? nearest).to;
    taken.add(to);
    moved[to] = label;
  });
  while (moved.length && !moved[moved.length - 1]) moved.pop();
  return moved;
}

/** The step in mm in which `lowerDividersFrom` goes down a box: no divider is that low that it lies between two steps. */
const LOWER_DIVIDER_STEP = 0.5;
/**
 * How far below the top of `up` the first divider starts that parts its single compartment, in mm to about a hundredth;
 * undefined where none does before the box's floor or as deep as the bumps of a slide-in lid can reach (Discussion #3000).
 */
function lowerDividersFrom(runtime: ManifoldToplevel, up: ManifoldSolid, created: { delete?: () => void }[]): number | undefined {
  const box = up.boundingBox();
  const top = box.max[2];
  const roomsAt = (depth: number) => {
    const section = keep(created, up.slice(top - depth));
    const opening = keep(created, filled(runtime, section, created).subtract(section));
    return opening.area() < MIN_OPENING_AREA ? 0 : lidRooms(opening.toPolygons() as Point[][]).length;
  };
  const deepest = Math.min(top - box.min[2], MAX_SLIDE_FRAME + MAX_LID_THICKNESS + MAX_LID_GAP + MAX_CLICK_BUMP_HEIGHT);
  let above = 0;
  for (let depth = LOWER_DIVIDER_STEP; depth < deepest; depth += LOWER_DIVIDER_STEP) {
    const count = roomsAt(depth);
    if (!count) return undefined;
    if (count > 1) {
      let below = depth;
      while (below - above > 0.01) {
        const middle = (above + below) / 2;
        if (roomsAt(middle) > 1) below = middle;
        else above = middle;
      }
      return below;
    }
    above = depth;
  }
  return undefined;
}

/**
 * The compartments of the selected bodies as Make lid numbers them for their labels (`lidRooms`), for the lid panel's
 * plan: the body's outline below the rim and each compartment's outline and middle, seen from above, x to the right and z
 * to the front as in the scene, a box that stands turned drawn square (`lidBoxTurn`). Null for no body, one that is not
 * closed, or one without an opening at the top. Where the rim shows a single compartment, `dividersFrom` is how far below
 * the top, in mm, lower dividers part it, if they do within a slide-in lid's reach.
 */
export async function lidRoomsForShapes(targets: readonly WorkplaneShape[]): Promise<{ outline: [number, number][][]; rooms: { points: [number, number][]; centre: [number, number] }[]; dividersFrom?: number } | null> {
  if (!targets.some((shape) => !shape.hidden && !shape.hole && !isNonSolidShape(shape))) return null;
  const created: { delete?: () => void }[] = [];
  try {
    const runtime = await getManifoldRuntime();
    const body = lidBody(runtime, targets, created as ManifoldSolid[]);
    if (!body) return null;
    const turn = lidBoxTurn(runtime, body);
    const up = keep(created, (turn ? keep(created, body.rotate([0, -turn, 0])) : body).transform(SCENE_TO_UP));
    const box = up.boundingBox();
    const section = keep(created, up.slice(lidRimHeight(box.max[2], box.max[2] - box.min[2])));
    const outline = filled(runtime, section, created);
    const opening = keep(created, outline.subtract(section));
    if (opening.area() < MIN_OPENING_AREA) return null;
    const scene = ([x, y]: Point): [number, number] => [x, -y];
    const rooms = lidRooms(opening.toPolygons() as Point[][]);
    const dividersFrom = rooms.length === 1 ? lowerDividersFrom(runtime, up, created) : undefined;
    return {
      outline: (outline.toPolygons() as Point[][]).map((polygon) => polygon.map(scene)),
      rooms: rooms.map((room) => ({ points: room.points.map(scene), centre: scene(room.centre) })),
      ...(dividersFrom === undefined ? {} : { dividersFrom }),
    };
  } catch (error) {
    noteManifoldFault(error);
    return null;
  } finally {
    Array.from(new Set(created)).forEach((value) => disposeManifold(value as ManifoldSolid));
  }
}

/**
 * What an earlier lid left in a body's corners (Discussion #1985): a post, or a pocket - for a magnet, or the hole for an
 * insert or a screw. A gasket's groove counts as a pocket and the rim thickened for it as a post: a lip would go into the
 * groove just as well. Its id says so (see `lidForShapes`), and goes on saying it as the part is grouped and ungrouped.
 */
export function lidCornerPart(shape: Pick<WorkplaneShape, "id">): "post" | "pocket" | null {
  if (/-magnet-posts?-|-gasket-rim-/.test(shape.id)) return "post";
  return /-magnet-|-gasket-groove-/.test(shape.id) ? "pocket" : null;
}

/**
 * The bodies a lid is made for, without what an earlier lid left in their corners (Discussion #1985). A lid made again
 * for a box that had its pockets took each of them for an opening: a push-in lid stood a peg in every one, and new holes
 * for screws were cut where the wide pockets for magnets still lay open.
 *
 * `drop` says what goes. "all" for a lid that brings magnets or screws of its own: they take the old ones' place, posts
 * and all, so the body comes out as if the earlier lid had never been made. "pockets" for a lid that brings none: the
 * body keeps what it has, and these bodies are only what the lid is worked out for - its lip goes round the posts and
 * stays out of the pockets.
 *
 * The group the earlier lid made of a body is opened into its parts, as Ungroup opens it. Where it lies inside another
 * group - a hole cut into the box afterwards, or the group of a lid made after it - it is built again without them by
 * `rebuild`, the editor's, which keeps a group's id and name, and so is every group round it. A group that cannot be
 * built again says why, as `failure`.
 */
export async function lidTargetsWithoutCorners(targets: readonly WorkplaneShape[], drop: "all" | "pockets", rebuild: RebuildStretchedGroup): Promise<{ targets: WorkplaneShape[] } | { failure: string }> {
  const goes = (part: WorkplaneShape) => {
    const kind = lidCornerPart(part);
    return kind !== null && (drop === "all" || kind === "pocket");
  };
  const carries = (shape: WorkplaneShape): boolean => (shape.groupedShapes ?? []).some((part) => goes(part) || carries(part));
  let failure = "";
  const freed = async (shape: WorkplaneShape, selected: boolean): Promise<WorkplaneShape[] | null> => {
    if (!carries(shape)) return [shape];
    const children = shape.groupedShapes ?? [];
    const restored = restoreGroupedChildren(shape);
    const kept: WorkplaneShape[] = [];
    for (let index = 0; index < children.length; index += 1) {
      if (goes(children[index])) continue;
      const inner = await freed(restored[index], false);
      if (!inner) return null;
      kept.push(...inner);
    }
    // The lid's own group: its parts are the bodies the lid was made for, with what it added to them. Selected, they
    // are the bodies again; inside another group they stay one part of it, so a hole among them cuts no more than it did.
    const lidGroup = (!shape.groupOperation || shape.groupOperation === "group") && children.some(goes);
    if (lidGroup && (selected || kept.length === 1)) return kept;
    if (!kept.length) return [];
    const again = await rebuild(shape, kept);
    if ("error" in again) {
      failure = again.error;
      return null;
    }
    return [again];
  };
  const result: WorkplaneShape[] = [];
  for (const target of targets) {
    const parts = await freed(target, true);
    if (!parts) return { failure };
    result.push(...parts);
  }
  return { targets: result };
}

/**
 * The lid for the selected bodies: the solids joined and the holes among them cut away, then the lid made for what is
 * left. It is a mesh named after the first body, in its colour. With magnets, the posts and pockets for the body come
 * with it, standing where they go: grouped with the bodies, they cut the pockets into them.
 */
export async function lidForShapes(targets: readonly WorkplaneShape[], given: LidOptions, workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE): Promise<LidShapeResult> {
  const solids = targets.filter((shape) => !shape.hidden && !shape.hole && !isNonSolidShape(shape));
  if (!solids.length) return { lid: null, error: t("lid.error.needsBody") };
  const created: ManifoldSolid[] = [];
  try {
    const runtime = await getManifoldRuntime();
    const body = lidBody(runtime, targets, created);
    if (!body) return { lid: null, error: lidErrorMessage({ code: "notClosed" }) };
    const result = lidForSolid(runtime, body, given);
    if ("error" in result) return { lid: null, error: lidErrorMessage(result.error, workspace) };
    created.push(result.lid);
    if (result.magnets?.posts) created.push(result.magnets.posts);
    if (result.hinge) created.push(result.hinge.knuckles, ...[result.hinge.pin, result.hinge.cuts, result.hinge.plugs].filter((part): part is ManifoldSolid => part !== null));
    if (result.latch) created.push(result.latch.body, ...(result.latch.clips ? [result.latch.clips] : []));
    if (result.clickBumps) created.push(result.clickBumps.dimples);
    if (result.handle?.notch) created.push(result.handle.notch);
    if (result.screw?.thread) created.push(result.screw.thread);
    if (result.bayonet) created.push(result.bayonet.lugs);
    if (result.slide) created.push(result.slide.cuts);
    if (result.tether) created.push(result.tether.part, result.tether.bead);
    if (result.gasket) created.push(result.gasket.groove, result.gasket.ring, ...(result.gasket.rim ? [result.gasket.rim] : []));
    const source = solids[0];
    // What is found again in the body later (`lidCornerPart`, `lidGroupPart`, and the editor's look for a hinge) is named after
    // the body's first id: grouping names a part after that alone, so a mark behind a later one - a body that was once
    // ungrouped has one - would be lost with it.
    const partId = localIdBase(source.id);
    const shape = splitShapeFromWorldPositions(source, positionsOf(result.lid.getMesh()), createLocalId(`${partId}-lid`), t("lid.name", { name: displayShapeName(source) }));
    if (!shape) return { lid: null, error: lidErrorMessage({ code: "empty" }) };
    const lid = canonicalizeShape({ ...shape, hidden: false });
    let hinge: LidShapeHinge | undefined;
    if (result.hinge) {
      // A pivot lid's part for the body is the ledge it rests on.
      const knuckles = splitShapeFromWorldPositions(source, positionsOf(result.hinge.knuckles.getMesh()), createLocalId(`${partId}-hinge`), t(result.hinge.style === "pivot" ? "lid.pivotLedgeName" : "lid.hingeKnucklesName", { name: displayShapeName(source) }));
      if (!knuckles) return { lid: null, error: lidErrorMessage({ code: "empty" }) };
      const pin = result.hinge.pin ? splitShapeFromWorldPositions(source, positionsOf(result.hinge.pin.getMesh()), createLocalId(`${partId}-hinge-pin`), t("lid.hingePinName", { name: displayShapeName(source) })) : null;
      // The slots or pin holes are a hole grouped with the body, as the magnets' pockets are.
      const cutShape = result.hinge.cuts ? splitShapeFromWorldPositions(source, positionsOf(result.hinge.cuts.getMesh()), createLocalId(`${partId}-hinge-cuts`), t("lid.hingeCutsName", { name: displayShapeName(source) })) : null;
      const cuts = cutShape ? canonicalizeShape({ ...cutShape, hole: true, hidden: false }) : null;
      // The end plugs are a body of their own beside the lid, as a pin printed apart is.
      const plugs = result.hinge.plugs ? splitShapeFromWorldPositions(source, positionsOf(result.hinge.plugs.getMesh()), createLocalId(`${partId}-hinge-plugs`), t("lid.hingeEndPlugsName", { name: displayShapeName(source) })) : null;
      if (result.hinge.plugs && !plugs) return { lid: null, error: lidErrorMessage({ code: "empty" }) };
      hinge = {
        knuckles: canonicalizeShape({ ...knuckles, hidden: false }), pin: pin ? canonicalizeShape({ ...pin, hidden: false }) : null, count: result.hinge.count, cuts, style: result.hinge.style,
        plugs: plugs ? canonicalizeShape({ ...plugs, hidden: false }) : null, pinLength: result.hinge.pinLength, ...(result.hinge.dots ? { dots: result.hinge.dots } : {}),
      };
    }
    // The latches' cheeks and pins are grouped with the body as a hinge's knuckles are; the clips lie beside the lid.
    let latch: LidShapeLatch | undefined;
    if (result.latch) {
      const style = result.latch.style ?? "clip";
      const names = style === "slider" ? ["rails", "sliders", "lid.latchRailsName", "lid.latchSlidersName"] as const
        : style === "bolt" ? ["tubes", "bolts", "lid.latchTubesName", "lid.latchBoltsName"] as const
        : style === "snap" ? ["catches", "hooks", "lid.latchCatchesName", "lid.latchCatchesName"] as const
        : style === "draw" ? ["blocks", "levers", "lid.latchBlocksName", "lid.drawLatchesName"] as const
        : style === "turn" ? ["ledges", "buttons", "lid.latchLedgesName", "lid.turnButtonsName"] as const
        : style === "hook" ? ["bosses", "hooks", "lid.latchBossesName", "lid.hookClaspsName"] as const
        : ["cheeks", "clips", "lid.latchCheeksName", "lid.latchClipsName"] as const;
      const body = splitShapeFromWorldPositions(source, positionsOf(result.latch.body.getMesh()), createLocalId(`${partId}-latch-${names[0]}`), t(names[2], { name: displayShapeName(source) }));
      const clips = result.latch.clips ? splitShapeFromWorldPositions(source, positionsOf(result.latch.clips.getMesh()), createLocalId(`${partId}-latch-${names[1]}`), t(names[3], { name: displayShapeName(source) })) : null;
      if (!body || (result.latch.clips && !clips)) return { lid: null, error: lidErrorMessage({ code: "empty" }) };
      const { count, width, pin, travel, labels, boltLabels, inPlace, arm, clamp: pull } = result.latch;
      latch = { body: canonicalizeShape({ ...body, hidden: false }), ...(clips ? { clips: canonicalizeShape({ ...clips, hidden: false }) } : {}), count, width, pin, style, ...(travel !== undefined ? { travel } : {}), ...(arm !== undefined ? { arm } : {}), ...(pull !== undefined ? { clamp: pull } : {}), ...(inPlace ? { inPlace } : {}), ...(labels ? { labels } : {}), ...(boltLabels ? { boltLabels } : {}) };
    }
    // The dimples and the finger notch are holes grouped with the body too.
    const holeShape = (solid: ManifoldSolid, suffix: string, name: string) => {
      const shape = splitShapeFromWorldPositions(source, positionsOf(solid.getMesh()), createLocalId(`${partId}-${suffix}`), name);
      return shape ? canonicalizeShape({ ...shape, hole: true, hidden: false }) : null;
    };
    let clickBumps: LidShapeClickBumps | undefined;
    if (result.clickBumps) {
      const dimples = holeShape(result.clickBumps.dimples, "click-dimples", t("lid.clickDimplesName", { name: displayShapeName(source) }));
      if (!dimples) return { lid: null, error: lidErrorMessage({ code: "empty" }) };
      clickBumps = { count: result.clickBumps.count, dimples };
    }
    let handle: LidShapeHandle | undefined;
    if (result.handle) {
      const notch = result.handle.notch ? holeShape(result.handle.notch, "finger-notch", t("lid.fingerNotchName", { name: displayShapeName(source) })) : null;
      if (result.handle.notch && !notch) return { lid: null, error: lidErrorMessage({ code: "empty" }) };
      handle = { style: result.handle.style, notch };
    }
    let screw: LidShapeScrew | undefined;
    if (result.screw) {
      const thread = result.screw.thread ? splitShapeFromWorldPositions(source, positionsOf(result.screw.thread.getMesh()), createLocalId(`${partId}-thread`), t("lid.screwThreadName", { name: displayShapeName(source) })) : null;
      if (result.screw.thread && !thread) return { lid: null, error: lidErrorMessage({ code: "empty" }) };
      const { pitch, turns, depth, diameter, standard, capOnly, inside, hollow, rimRounding, flushBase, openThrough } = result.screw;
      screw = { thread: thread ? canonicalizeShape({ ...thread, hidden: false }) : null, pitch, turns, depth, diameter, standard, capOnly, inside, hollow, rimRounding, ...(flushBase ? { flushBase } : {}), ...(openThrough ? { openThrough } : {}) };
    }
    let bayonet: LidShapeBayonet | undefined;
    if (result.bayonet) {
      const lugs = splitShapeFromWorldPositions(source, positionsOf(result.bayonet.lugs.getMesh()), createLocalId(`${partId}-lugs`), t("lid.bayonetLugsName", { name: displayShapeName(source) }));
      if (!lugs) return { lid: null, error: lidErrorMessage({ code: "empty" }) };
      const { count, turn, height, width, diameter, inside, hollow, rimRounding } = result.bayonet;
      bayonet = { lugs: canonicalizeShape({ ...lugs, hidden: false }), count, turn, height, width, diameter, inside, hollow, rimRounding };
    }
    let tether: LidShapeTether | undefined;
    if (result.tether) {
      const part = splitShapeFromWorldPositions(source, positionsOf(result.tether.part.getMesh()), createLocalId(`${partId}-tether`), t("lid.tetherName", { name: displayShapeName(source) }));
      const bead = splitShapeFromWorldPositions(source, positionsOf(result.tether.bead.getMesh()), createLocalId(`${partId}-tether-bead`), t("lid.tetherBeadName", { name: displayShapeName(source) }));
      if (!part || !bead) return { lid: null, error: lidErrorMessage({ code: "empty" }) };
      const { strap, neckRing, capRing } = result.tether;
      tether = { part: canonicalizeShape({ ...part, hidden: false }), bead: canonicalizeShape({ ...bead, hidden: false }), strap, neckRing, capRing };
    }
    let slide: LidShapeSlide | undefined;
    if (result.slide) {
      const cuts = holeShape(result.slide.cuts, "slide-grooves", t("lid.slideGroovesName", { name: displayShapeName(source) }));
      if (!cuts) return { lid: null, error: lidErrorMessage({ code: "empty" }) };
      const { side, depth, wall, bumps, stops, stopBumps, frame } = result.slide;
      slide = { cuts, side, depth, wall, bumps, stops, stopBumps, frame };
    }
    let gasket: LidShapeGasket | undefined;
    if (result.gasket) {
      const { width, height, length, added } = result.gasket;
      const groove = splitShapeFromWorldPositions(source, positionsOf(result.gasket.groove.getMesh()), createLocalId(`${partId}-gasket-groove`), t("lid.gasketGrooveName", { name: displayShapeName(source) }));
      const ring = splitShapeFromWorldPositions(source, positionsOf(result.gasket.ring.getMesh()), createLocalId(`${partId}-gasket`), t("lid.gasketName", { name: displayShapeName(source) }));
      const rim = result.gasket.rim ? splitShapeFromWorldPositions(source, positionsOf(result.gasket.rim.getMesh()), createLocalId(`${partId}-gasket-rim`), t("lid.gasketRimName", { name: displayShapeName(source) })) : null;
      if (!groove || !ring || (result.gasket.rim && !rim)) return { lid: null, error: lidErrorMessage({ code: "empty" }) };
      gasket = { groove: canonicalizeShape({ ...groove, hole: true, hidden: false }), rim: rim ? canonicalizeShape({ ...rim, hidden: false }) : null, ring: canonicalizeShape({ ...ring, hidden: false }), width, height, length, added };
    }
    const extras = { ...(gasket ? { gasket } : {}), ...(result.lids ? { lids: result.lids } : {}), ...(result.labels ? { labels: result.labels, rooms: result.rooms ?? [] } : {}), ...(hinge ? { hinge } : {}), ...(latch ? { latch } : {}), ...(clickBumps ? { clickBumps } : {}), ...(handle ? { handle } : {}), ...(screw ? { screw } : {}), ...(bayonet ? { bayonet } : {}), ...(slide ? { slide } : {}), ...(tether ? { tether } : {}), ...(result.closed ? { closed: result.closed } : {}), ...(result.flipTop ? { flipTop: result.flipTop } : {}), ...(result.grip ? { grip: result.grip } : {}), ...(result.leaning ? { leaning: true } : {}), ...(result.openings ? { openings: result.openings } : {}) };
    if (!result.magnets) return { lid, ...extras };
    const screws = result.cornerScrews;
    const postName = t(screws ? "lid.cornerScrewPosts" : "lid.magnetPosts", { name: displayShapeName(source) });
    const meshPost = result.magnets.posts
      ? splitShapeFromWorldPositions(source, positionsOf(result.magnets.posts.getMesh()), createLocalId(`${partId}-magnet-posts`), postName)
      : null;
    // A split lid can have mesh posts from one piece (e.g. a tapered outer wall) and exact postParts from another.
    const posts = [
      ...(meshPost ? [canonicalizeShape({ ...meshPost, hidden: false })] : []),
      ...result.magnets.postParts.map((part) => sceneShape({
        id: createLocalId(`${partId}-magnet-post`),
        name: postName,
        kind: part.kind,
        color: source.color,
        x: part.x,
        z: part.z,
        elevation: part.elevation,
        width: part.width,
        depth: part.depth,
        height: part.height,
        rotation: part.rotation,
        ...(part.kind === "cylinder" ? { sides: MAGNET_SIDES } : {}),
      })),
    ];
    const pockets = result.magnets.pockets.map((pocket, index) => sceneShape({
      id: createLocalId(`${partId}-magnet`),
      name: t(screws ? "lid.cornerScrewHole" : "lid.magnetPocket", { number: index + 1 }),
      kind: pocket.hex ? "polygon" : "cylinder",
      color: source.color,
      hole: true,
      x: pocket.x,
      z: pocket.z,
      elevation: pocket.elevation,
      width: pocket.diameter,
      depth: magnetPocketWidest(pocket.hex ? "hex" : "round", pocket.diameter),
      height: pocket.height,
      ...(pocket.hex ? { sides: 6, rotation: pocket.hex.rotation } : { sides: MAGNET_SIDES }),
    }));
    return { lid, magnets: { posts, pockets, ...(screws ? { cornerScrews: screws } : {}) }, ...extras };
  } catch (error) {
    noteManifoldFault(error);
    return { lid: null, error: lidErrorMessage({ code: "kernel", message: error instanceof Error ? error.message : String(error ?? "") }) };
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

/**
 * The body grouped with its pockets and posts, by `build` (the editor's grouping, on or off the page). A body made of
 * solids and holes - a box with a box hole in it - is grouped on its own first: in one group its holes would cut the
 * posts standing in its opening too.
 */
export async function groupedWithMagnets(targets: readonly WorkplaneShape[], magnets: LidShapeMagnets, build: (shapes: WorkplaneShape[]) => Promise<GroupBuildResult>): Promise<GroupBuildResult> {
  let body: WorkplaneShape[] = [...targets];
  if (targets.some((shape) => shape.hole)) {
    const inner = await build(body);
    if (!inner.group) return inner;
    const solid = targets.find((shape) => !shape.hole);
    const grouped = canonicalizeShape({ ...inner.group, groupOperation: "group", name: solid?.name ?? inner.group.name });
    body = [solid ? keepDefaultName(solid, grouped) : grouped];
  }
  return build([...body, ...magnets.posts, ...magnets.pockets]);
}
