/**
 * Vase generator: a vase from a cross-section (circle, polygon, wave or drawn
 * by hand) and a body shape (preset or drawn by hand), twisted if wanted,
 * with a surface: grooves, stripes, Voronoi or low poly - also only in a
 * height range. A plain ES module without dependencies: the preview in the
 * browser, the STL export and the insert into Layerling all compute with
 * exactly this code.
 *
 * Structure: radius(angle, height) = largest radius x body shape(height) x
 * cross-section(angle - rotation(height)), minus the depth of the surface effect.
 * The mesh is a regular grid of angle and height: every height meets
 * grooves and edges at the same places.
 *
 * Coordinates: millimetres, Z up (like STL and every slicer), the vase
 * stands with its bottom on z = 0, its axis is the Z axis.
 */
import { MeshBuilder, capWithHoles, halveMesh, holeCeiling, holeWall, signedArea2, zipRings } from './mesh-tools.mjs'
import { CUTOUTS, CUTOUT_EDGES, cutoutPattern, wallZone } from './vase-cutout.mjs'
import { REINFORCE, slitBody } from './vase-slits.mjs'
import { OWN_TEXT_LENGTH, PICTURE_FITS, normalizeOwnPicture } from './vase-own-picture.mjs'
import { LEAF_LAYOUTS, LEAF_SHAPES, PATTERNS, isPicturePattern, isReliefPattern, normalizeLeafPoints, perHeight, reliefField } from './vase-patterns.mjs'

export { CUTOUTS, CUTOUT_EDGES, REINFORCE, LEAF_LAYOUTS, LEAF_SHAPES, PATTERNS, PICTURE_FITS, isPicturePattern, isReliefPattern }

/** Silhouettes as control points [height 0..1, radius 0..1 relative to the largest diameter]. */
export const PROFILES = {
  flasche: { label: 'Flasche', points: [[0, 0.93], [0.06, 1], [0.5, 1], [0.6, 0.95], [0.7, 0.7], [0.78, 0.46], [0.86, 0.37], [1, 0.4]] },
  bauchig: { label: 'Bauchig', points: [[0, 0.66], [0.1, 0.86], [0.32, 1], [0.55, 0.94], [0.75, 0.66], [0.9, 0.46], [1, 0.5]] },
  schale: { label: 'Schale mit Hals', points: [[0, 0.62], [0.08, 0.86], [0.2, 1], [0.3, 0.9], [0.4, 0.5], [0.55, 0.3], [0.85, 0.27], [1, 0.36]] },
  fass: { label: 'Fass', points: [[0, 0.88], [0.45, 1], [0.72, 0.97], [0.86, 0.8], [0.95, 0.66], [1, 0.64]] },
  zylinder: { label: 'Zylinder', points: [[0, 1], [1, 1]] },
  trichter: { label: 'Trichter', points: [[0, 0.62], [1, 1]] },
  // Lampshades, as they are printed: the carrier for the socket at the bottom (height 0), the open rim at the top; a
  // hanging one is turned over. None leans out by more than 45 degrees at its usual size (wider than tall), so they
  // print without supports; and each is wide enough at the bottom, at that size, for the common LED disc of 59 mm.
  schirmKegel: { label: 'Schirm: Kegel', points: [[0, 0.5], [1, 1]] },
  schirmGlocke: { label: 'Schirm: Glocke', points: [[0, 0.46], [0.12, 0.56], [0.4, 0.68], [0.75, 0.86], [1, 1]] },
  schirmKuppel: { label: 'Schirm: Kuppel', points: [[0, 0.46], [0.2, 0.74], [0.45, 0.91], [0.75, 0.985], [1, 1]] },
  schirmLaterne: { label: 'Schirm: Laterne', points: [[0, 0.46], [0.28, 0.84], [0.55, 1], [0.8, 0.94], [1, 0.78]] },
  schirmTrommel: { label: 'Schirm: Trommel', points: [[0, 0.9], [1, 1]] },
  // Straight in the middle and narrower at the ends only (Discussion #3246). Where the ends begin is set in mm, so its
  // points come from the settings (bodyProfilePoints); these are the ones of the default settings at 160 mm.
  schirmEnden: { label: 'Schirm: Gerade, Enden schmaler', points: [[0, 0.85, 2, 1.6], [0.1875, 1, 2, 0], [0.8125, 1, 2, 0], [1, 0.85, 2, -1.6]] },
  // Plant pots: a classic pot with a rim band, a rounded tub and a low bowl.
  topfKlassik: { label: 'Topf: Klassisch', points: [[0, 0.7], [0.88, 0.96], [0.92, 1], [1, 1]] },
  topfKuebel: { label: 'Topf: Kübel', points: [[0, 0.6], [0.35, 0.92], [0.65, 1], [1, 0.94]] },
  topfSchale: { label: 'Topf: Schale', points: [[0, 0.5], [0.3, 0.8], [0.7, 0.96], [1, 1]] },
}

/**
 * What the vase is for: a vase, a plant pot or a lampshade. The body is built the same; the editor shows what
 * belongs to the use (the socket's carrier, the drain holes) and starts each with fitting settings.
 */
export const PURPOSES = { vase: 'Vase', topf: 'Pflanztopf', lampe: 'Lampenschirm' }

export const RIB_SHAPES = { rund: 'Rund', v: 'Spitz (V)', flach: 'Flach' }
export const SECTIONS = { kreis: 'Kreis', vieleck: 'Vieleck', welle: 'Welle', gezeichnet: 'Gezeichnet' }
/** Cross-section transition: a second cross-section at the top that the first one blends into over the height. */
export const SECTIONS2 = { keiner: 'Keiner', ...SECTIONS }
/** Wave styles of the cross-section. Arches: round arcs, sharp notches (pumpkin, blossom). Fins: narrow ribs with a round edge, with a gap down to the core between them. */
export const WAVE_STYLES = { weich: 'Weich', spitz: 'Spitz', bogen: 'Bögen', lamellen: 'Lamellen' }
export const INNER_SHAPES = { folgt: 'Folgt der Form', rund: 'Rund' }
/** Edge of the rim at the top and of the bottom: straight, a quarter circle, or a 45° chamfer. */
export const EDGE_STYLES = { gerade: 'Gerade', rund: 'Rund', fase: 'Fase' }
/** Outside the height range the cross-section becomes round: on the mean radius, at the tips or at the troughs. */
export const SECTION_OUTSIDE = { mitte: 'Mitte', spitzen: 'Außen an den Spitzen', grund: 'Innen am Grund' }
export const LEG_MODES = { keine: 'Keine', stecken: 'Zum Einstecken', angeformt: 'Angeformt', staender: 'Ständer' }
export const LEG_SHAPES = { kegel: 'Kegel', zylinder: 'Zylinder', kantig: 'Kantig' }
/**
 * Saucer: a dish the pot stands in, a bowl docked flush under the pot (it carries on the pot's outline downwards and
 * holds by pins or magnets, so it also stays on a pot that hangs on the wall), or a dish hidden in the hollow foot.
 */
export const SAUCER_MODES = { keine: 'Keiner', schale: 'Schale', andock: 'Angedockt unter dem Topf', versteckt: 'Versteckt im Fuß' }
/** The dish's wall: straight and a little flared (a plate), or following the pot's outline at the gap's distance. */
export const SAUCER_FORMS = { teller: 'Teller', huelle: 'Anschmiegend' }
/** What holds a docked bowl under the pot: pins that centre it (the pot stands on it), or magnets glued into both. */
export const SAUCER_HOLDS = { zapfen: 'Zapfen', magnet: 'Magnete' }
/**
 * A pot for the wall: its back is flat, with a dovetail rail moulded on that slides from above into a holder screwed
 * to the wall (a part of its own, vase-parts.mjs).
 */
export const WALL_MOUNTS = { keine: 'Keine', schiene: 'Wandschiene' }
/** The wall rail's measures (mm): how deep the back is flattened, the rail's neck and head, the head's depth. */
export const WALL_RAIL = { flat: 7, neck: 7, head: 11, headDepth: 4 }
export const INSERT_MODES = { keine: 'Keiner', pflanze: 'Pflanzeinsatz', bewaesserung: 'Selbstbewässerung', stecker: 'Steckeinsatz', roehrchen: 'Wasserröhrchen' }
export const YES_NO = { ja: 'Ja', nein: 'Nein' }
/** Lampshade: hanging (hole for the socket in the bottom, turn it over to hang it), standing with the socket in the bottom, over an LED puck (without a bottom). */
export const LAMPS = { keine: 'Keiner', haengend: 'Hängend', stehend: 'Stehend mit Fassung', puck: 'Über LED-Puck', sockel: 'Auf einem Sockel', wand: 'An der Wand' }
/**
 * The base a lampshade stands on (lamp 'sockel'), a part of its own (vase-parts.mjs): how its wall runs from the
 * shade down to the table - bellied, straight, flared, drawn in, bell-shaped or in a step.
 */
export const LAMP_BASES = { bauch: 'Bauch', zylinder: 'Zylinder', kegel: 'Kegel', kelch: 'Kelch', glocke: 'Glocke', stufe: 'Stufe' }
/** What gives the light in the base: a flat LED disc laid in from the top, or a screw socket for a bulb. */
export const LAMP_BASE_LIGHTS = { scheibe: 'LED-Scheibe', fassung: 'Schraubfassung' }
/** Hole for the socket: approximate values for the shade ring - measure your own socket. */
export const LAMP_SOCKETS = { e27: 'E27 (≈ 41 mm)', e14: 'E14 (≈ 29 mm)', eigen: 'Eigenes Maß' }
const SOCKET_HOLES = { e27: 41, e14: 29 }
/** The bulb a lampshade is checked against: common forms with their widest diameter, or one's own measures. */
export const LAMP_BULBS = { keine: 'Nicht prüfen', a60: 'Birne A60 (Ø 60 mm)', g45: 'Tropfen G45 (Ø 45 mm)', kerze: 'Kerze C35 (Ø 35 mm)', g95: 'Globe G95 (Ø 95 mm)', g125: 'Globe G125 (Ø 125 mm)', eigen: 'Eigenes Maß' }
/** Their widest diameter and their length with the cap, mm. */
const BULB_SIZES = { a60: [60, 110], g45: [45, 78], kerze: [35, 100], g95: [95, 140], g125: [125, 175] }
/** How near a bulb may come to the shade's wall before the check speaks up, mm. */
const BULB_GAP = 15
/** Settings of the accessories: shape presets leave them as they are. */
export const PART_KEYS = ['legMode', 'legCount', 'legHeight', 'legDiameter', 'legShape', 'legSplay', 'legInset', 'fitClearance',
  'saucerMode', 'saucerRibs', 'saucerSpout', 'saucerGrip', 'saucerGap', 'saucerHeight', 'saucerWall',
  'saucerForm', 'saucerRise', 'saucerHold', 'magnetDiameter', 'magnetHeight', 'wallMount',
  'insertMode', 'insertWall', 'insertStandoff', 'reservoirHeight', 'tubeDiameter', 'frogHole',
  'lidMode', 'lidClearance', 'lidThickness', 'lidDepth', 'threadPitch', 'lidGrip', 'lidHeight', 'lidKnob']
/**
 * Lid: slip lid (a plate with a lip that sits in the opening), snap lid (a lip with a bead, a groove
 * in the inner wall), screw lid (internal thread in the neck, threaded spigot on the lid).
 */
export const LID_MODES = { keiner: 'Keiner', stuelp: 'Stülpdeckel', schnapp: 'Schnappdeckel', schraube: 'Schraubdeckel', kanne: 'Teekannendeckel' }
export const SYMMETRIES = { halb: 'Hälfte', viertel: 'Viertel', windmuehle: 'Windmühle', frei: 'Frei' }
export const EFFECTS = { keine: 'Keine', rillen: 'Rillen', streifen: 'Streifen', voronoi: 'Voronoi', lowpoly: 'Low Poly', ...PATTERNS }
/** Rotation of the cross-section over the height: even (twist + sway) or as a drawn curve. */
export const TWIST_MODES = { gleichmaessig: 'Gleichmäßig', kurve: 'Als Kurve' }
/** Material for weight and filament: density in g/cm^3 (manufacturer figures, rounded). */
export const MATERIALS = { pla: { label: 'PLA', density: 1.24 }, petg: { label: 'PETG', density: 1.27 }, abs: { label: 'ABS', density: 1.04 }, asa: { label: 'ASA', density: 1.07 }, tpu: { label: 'TPU', density: 1.21 } }
/** Filament for the length figure (mm diameter). */
export const FILAMENT_DIAMETER = 1.75
/** Bottom in the slicer's vase mode (mm): 3 to 5 layers are usual. */
export const VASE_MODE_BOTTOM = 1
/** What the rotation is spread along: the height, or the arc length of the body shape (contour). */
export const TWIST_ALONG = { hoehe: 'Nach der Höhe', kontur: 'Nach der Kontur' }

/** How the ends of the body shape 'schirmEnden' get narrower: in a curve that leaves the straight wall smoothly, or in a slant. */
export const END_FORMS = { rund: 'Rund', gerade: 'Gerade' }

/** Defaults for drawn cross-sections per symmetry (unit circle, points of the base piece). */
export const DRAW_PRESETS = Object.freeze({
  // Half: from the top (x = 0) round the right side down to the bottom (x = 0); gets mirrored.
  halb: [{ x: 0, y: 0.95 }, { x: 0.7, y: 0.75 }, { x: 0.95, y: 0 }, { x: 0.7, y: -0.75 }, { x: 0, y: -0.95 }],
  // Quarter: from the top (x = 0) to the side (y = 0); gets mirrored twice - a cloverleaf.
  viertel: [{ x: 0, y: 0.6 }, { x: 0.5, y: 0.95 }, { x: 0.95, y: 0.5 }, { x: 0.6, y: 0 }],
  // Windmill: one blade from the top, repeated rotated (no mirroring).
  windmuehle: [{ x: 0, y: 0.7 }, { x: 0.55, y: 0.85 }, { x: 0.7, y: 0.35 }],
  // Free: the whole outline.
  frei: [{ x: 0, y: 0.9 }, { x: 0.8, y: 0.6 }, { x: 0.7, y: -0.6 }, { x: -0.5, y: -0.85 }, { x: -0.9, y: 0.2 }],
})

/** Default for a drawn body shape: [height 0..1, radius 0..1]. */
export const DRAW_PROFILE = Object.freeze([[0, 0.7], [0.3, 1], [0.7, 0.75], [1, 0.55]])

// tol/maxStep: rows by curvature on smooth round bodies (at most tol mm chord deviation, at most maxStep mm per row).
const QUALITY = {
  entwurf: { perRib: 6, mmPerRow: 2, smoothSegments: 96, tol: 0.05, maxStep: 10 },
  standard: { perRib: 10, mmPerRow: 1, smoothSegments: 160, tol: 0.02, maxStep: 6 },
  fein: { perRib: 16, mmPerRow: 0.5, smoothSegments: 256, tol: 0.01, maxStep: 4 },
}
export const QUALITY_LABELS = { entwurf: 'Entwurf', standard: 'Standard', fein: 'Fein' }

/** Default: a minimal vase - bottle, 48 round grooves, body 'voll' (solid, for the slicer's vase mode). */
export const DEFAULTS = Object.freeze({
  profile: 'flasche',
  purpose: 'vase',
  /**
   * Body shape 'schirmEnden': how far from the top and from the bottom the wall starts to get narrower (mm, 0: that
   * end stays as wide as the middle), how wide each end is (share of the widest diameter), and in which form.
   */
  endTop: 30,
  endTopWidth: 0.85,
  endBottom: 30,
  endBottomWidth: 0.85,
  endForm: 'rund',
  height: 180,
  diameter: 90,
  ribCount: 48,
  ribDepth: 1.6,
  grooveWidth: 0.55,
  ribShape: 'rund',
  twist: 0,
  twistMode: 'gleichmaessig',
  /** Twist curve (twistMode = 'kurve'): [[height 0..1, angle in degrees, kind?, slope?], ...]; null = from twist and sway. */
  twistPoints: null,
  /** Sway: the cross-section and pattern swing back and forth over the height (amplitude in degrees, number of swings). */
  swayAngle: 0,
  swayCount: 3,
  /**
   * Rotation (twist, sway, twist curve) spread along the height or along the contour: with `kontur`
   * the arc length of the body shape counts - on a flat belly the wall then turns by the same amount
   * per mm of wall instead of crowding together there.
   */
  twistAlong: 'hoehe',
  /** Material for weight and filament (does not change the shape). */
  material: 'pla',
  /** Cross-section only in this height range (percent of the height), soft transition in mm; round outside it. */
  sectionZoneFrom: 0,
  sectionZoneTo: 100,
  sectionZoneFade: 10,
  sectionOutside: 'mitte',
  /**
   * Cross-section transition: a second cross-section at the top ('keiner' = off) with its own corners or waves;
   * between `section2From` and `section2To` (% of the height) the cross-section blends softly into it.
   * 'gezeichnet' takes the drawn outline (drawPoints).
   */
  section2: 'keiner',
  section2Sides: 5,
  section2Round: 0.2,
  section2Waves: 12,
  section2WaveAmp: 0.1,
  section2WaveStyle: 'bogen',
  section2From: 0,
  section2To: 100,
  waveAmplitude: 0,
  waveCount: 3,
  zoneFrom: 0,
  zoneTo: 100,
  zoneFade: 6,
  body: 'voll',
  wall: 2,
  bottom: 2,
  /** Hollow vase: the inner wall follows the cross-section or is round (e.g. for a tealight). */
  innerShape: 'folgt',
  // Edges the vase builds itself: the rim at the top (outside, and inside on a hollow vase) and the outer
  // edge of the bottom, each straight, round or chamfered, with its size in mm.
  rimEdge: 'gerade',
  rimEdgeSize: 1,
  baseEdge: 'gerade',
  baseEdgeSize: 1,
  // Bottom (hollow vase): drain holes, slope of the inner floor towards them, a hollow foot for
  // a hidden drip tray. Recesses for rubber feet also work with a solid body.
  drainHoles: 0,
  drainDiameter: 6,
  // The holes in detail (Discussion #2402): a hole in the middle or not and its own diameter, the circle the other
  // holes stand on (diameter through their middles, mm; 0: chosen from the bottom's size) and the angle the first of
  // them starts at (degrees, counterclockwise seen from above, 0 = to the right). `drainHoles` counts all of them.
  drainCenter: 'ja',
  drainCenterDiameter: 6,
  drainRingDiameter: 0,
  drainStartAngle: 0,
  floorSlope: 0,
  footHeight: 0,
  rubberFeet: 0,
  rubberFootDiameter: 10,
  rubberFootDepth: 1.5,
  // Where the recesses for feet sit (Discussion #2440), in the same way as the drain holes: the circle through their
  // middles (mm; 0: each recess as near the rim as the bottom allows, as before) and the angle the first of them
  // starts at (degrees, counterclockwise seen from above, 0 = to the right). Settings saved before keep the
  // recesses half a step round, between the places of a start angle of 0.
  rubberFootRingDiameter: 0,
  rubberFootStartAngle: 45,
  // Legs: none, plug-in (sockets in the bottom), integral (one object) or stand (a frame).
  legMode: 'keine',
  legCount: 3,
  legHeight: 35,
  legDiameter: 14,
  legShape: 'kegel',
  legSplay: 8,
  legInset: 0.2,
  /** Clearance for all fits (pegs, inserts, saucer) in mm. */
  fitClearance: 0.2,
  // Saucer: a dish following the cross-section, or a hidden dish in the hollow foot.
  saucerMode: 'keine',
  saucerRibs: 'ja',
  saucerSpout: 'ja',
  saucerGrip: 'ja',
  saucerGap: 4,
  saucerHeight: 16,
  saucerWall: 2,
  /** The dish's form, and how much higher its rim stands on one side than on the other (mm; 0: level all round). */
  saucerForm: 'teller',
  saucerRise: 0,
  /** A docked bowl: what holds it, and the magnets' size (mm). */
  saucerHold: 'zapfen',
  magnetDiameter: 6,
  magnetHeight: 3,
  /** A pot for the wall (WALL_MOUNTS); the holder's screw holes are `lampWallScrew` wide. */
  wallMount: 'keine',
  // Insert: plant insert, self-watering, plug-in insert for cut flowers, water tubes.
  insertMode: 'keine',
  insertWall: 1.6,
  insertStandoff: 5,
  reservoirHeight: 30,
  tubeDiameter: 24,
  frogHole: 7,
  // Lid (accessory): kind, clearance (FDM: 0.3-0.4 mm), plate thickness, length of the lip or thread,
  // pitch of the thread, knurled rim for grip.
  lidMode: 'keiner',
  lidClearance: 0.35,
  lidThickness: 2.4,
  lidDepth: 12,
  threadPitch: 4,
  lidGrip: 'ja',
  // Teapot lid: the top of the vase, this tall, is the lid (its own wall and pattern); a knob on top, printed apart.
  lidHeight: 30,
  lidKnob: 'ja',
  quality: 'standard',
  // Pierced wall (hollow vase): pattern, cell size, web width, height range (%), stretch, arrangement,
  // cut holes off at the edge of the range or only whole holes.
  cutout: 'keine',
  cutoutSize: 14,
  cutoutWeb: 3,
  cutoutFrom: 15,
  cutoutTo: 85,
  cutoutAspect: 1,
  cutoutSeed: 1,
  cutoutEdge: 'anschneiden',
  /** Must hold water: minimum wall and bottom, conflicts (holes) and slicer notes (vaseChecks). */
  watertight: 'nein',
  /**
   * How the editor draws a solid vase (the one for the slicer's vase mode): 'ja' as it is printed, one thin wall
   * open at the top; 'nein' as the solid body it is. The body itself is the same either way.
   */
  printView: 'ja',
  // Lampshade (hollow vase): kind, socket or hole size, LED puck, cable slot at the bottom (width 0 = none).
  lamp: 'keine',
  lampSocket: 'e27',
  lampHole: 41,
  /**
   * The shade carrier: with 2 to 6 spokes the plate round the socket's hole is a ring (`lampRing` mm wide) held by
   * that many spokes (`lampSpokeWidth` mm wide), open between them, so light and warm air get through; 0 leaves the
   * plate closed.
   */
  lampSpokes: 0,
  lampRing: 8,
  lampSpokeWidth: 6,
  /**
   * The base under a standing shade (lamp 'sockel'): its form, its height, how wide it is against the shade's
   * bottom (%; a bellied base at its belly, the others at their foot), and its light - an LED disc (`lampDisc` across, `lampDiscHeight` high) or a screw socket (the hole of
   * `lampSocket`). The cable leaves through a slot at the back of the foot (`lampNotch`, `lampNotchHeight`).
   */
  /** The bulb the shade is checked against (its widest diameter and its length with the cap); 'keine': no check. */
  lampBulb: 'keine',
  lampBulbDiameter: 60,
  lampBulbLength: 110,
  /** A shade for the wall (lamp 'wand'): the screw holes in its back plate, mm across. */
  lampWallScrew: 4.5,
  lampBaseShape: 'bauch',
  lampBaseLight: 'scheibe',
  lampBaseHeight: 45,
  lampBaseWidth: 100,
  /** Fine grooves up the base's wall, this many round it (0: smooth). */
  lampBaseRibs: 0,
  lampDisc: 59,
  lampDiscHeight: 8,
  puckDiameter: 70,
  lampNotch: 10,
  lampNotchHeight: 8,
  // Sturdier vase mode (solid body): ribs inside, or a double wall through fine slits.
  reinforce: 'keine',
  reinforceCount: 12,
  /** Ribs: how deep they reach inwards; double wall: distance between the two walls (mm). */
  reinforceDepth: 6,
  /** Width of the slits and line width in the slicer (mm) - whether the lines fuse depends on these. */
  slitWidth: 0.1,
  lineWidth: 0.45,
  // Cross-section
  section: 'kreis',
  polySides: 6,
  polyRound: 0.2,
  sectionWaves: 20,
  sectionWaveAmp: 0.06,
  sectionWaveStyle: 'weich',
  /** Fins: share of the spacing that one fin takes up. */
  sectionFinWidth: 0.45,
  drawSymmetry: 'viertel',
  drawRepeat: 5,
  /**
   * Points of the base piece: { x, y, corner, tx?, ty? } in the unit circle; null = the symmetry's
   * default. `tx`/`ty`: handle (tangent of the curve at the point, as in a Hermite spline); without a
   * handle the curve works out the tangent itself from the neighbours.
   */
  drawPoints: null,
  /** Drawn body shape (profile = 'gezeichnet'): [[height 0..1, radius 0..1], ...]. */
  profilePoints: null,
  // Surface: a new vase is smooth; a pattern is something you add.
  effect: 'keine',
  stripeStyle: 'einfach',
  stripeTurn: 180,
  stripeCount: 60,
  stripeWidth: 0.5,
  stripeDepth: 1,
  voronoiCell: 12,
  voronoiGap: 1.6,
  voronoiDepth: 1,
  voronoiSeed: 1,
  lowpolyAround: 24,
  lowpolyRows: 10,
  lowpolyJitter: 0.35,
  lowpolySeed: 1,
  // Relief patterns (vase-patterns.mjs): depth of the relief, motifs round the vase, lean of the pattern (degrees),
  // stretch of the cells up the vase, and for the wisp ribs the width of their channel and the ribs per bundle.
  reliefDepth: 1.6,
  patternCount: 12,
  patternTwist: 0,
  patternAspect: 1,
  patternWidth: 0.45,
  patternGroup: 4,
  /** A picture pattern turned inside out: what was raised is sunk. */
  patternInvert: 'nein',
  /**
   * One's own picture or a text as the relief (effect 'bild'): the picture as { width, height, data } (grey values as
   * Base64, light the raised relief; see vase-own-picture.mjs), `patternCount` times side by side round the vase, row
   * upon row ('kacheln'), as one row in the middle of the height range ('band') or one picture alone there
   * ('einmal'). `patternText` is the text the picture was drawn from, kept so it can be changed; the editor draws it.
   */
  patternImage: null,
  patternText: '',
  patternFit: 'kacheln',
  /**
   * Photos in the wall of a lampshade, which gets thinner and thicker after them. The core only carries them along: the
   * editor completes them, and builds the wall with a function it hands to buildVase (`photos`). null: none.
   */
  photoWall: null,
  // Leaves: shape, size (% of 32 mm wide), overlap of the rows (%), layout, lean (degrees), dome 0..1, veins,
  // stretch of the leaf, and the outline of one's own leaf ([along, half width] pairs).
  leafShape: 'tulpe',
  leafSize: 100,
  leafOverlap: 20,
  leafLayout: 'verstreut',
  leafTilt: 0,
  leafCurve: 0.7,
  leafVeins: 'ja',
  leafAspect: 1,
  leafPoints: null,
  /** Leaves keep their size up the vase: fewer round where it is narrow, instead of smaller ones. */
  leafFixed: 'nein',
  /** Print-friendly: lower edges of a relief slope at 45 degrees at most instead of overhanging. */
  printFriendly: 'ja',
})

/** Limits for every number; the page uses the same ones for its sliders. */
export const LIMITS = {
  height: [20, 400],
  diameter: [10, 300],
  endTop: [0, 400],
  endTopWidth: [0.2, 1],
  endBottom: [0, 400],
  endBottomWidth: [0.2, 1],
  ribCount: [0, 240],
  ribDepth: [0, 10],
  grooveWidth: [0.1, 1],
  twist: [-720, 720],
  swayAngle: [0, 90],
  swayCount: [0, 20],
  sectionZoneFrom: [0, 100],
  sectionZoneTo: [0, 100],
  sectionZoneFade: [0, 80],
  section2Sides: [3, 24],
  section2Round: [0, 1],
  section2Waves: [2, 80],
  section2WaveAmp: [0, 0.4],
  section2From: [0, 100],
  section2To: [0, 100],
  waveAmplitude: [0, 30],
  waveCount: [0, 20],
  zoneFrom: [0, 100],
  zoneTo: [0, 100],
  zoneFade: [0, 50],
  wall: [0.4, 10],
  // 0: no bottom - a tube open at both ends (a bell, a mouthpiece); else at least 0.4 mm.
  bottom: [0, 20],
  rimEdgeSize: [0.2, 10],
  baseEdgeSize: [0.2, 10],
  polySides: [3, 24],
  polyRound: [0, 1],
  sectionWaves: [2, 80],
  sectionWaveAmp: [0, 0.4],
  sectionFinWidth: [0.15, 0.85],
  drainHoles: [0, 25],
  drainDiameter: [3, 14],
  drainCenterDiameter: [3, 30],
  drainRingDiameter: [0, 400],
  drainStartAngle: [0, 359],
  floorSlope: [0, 8],
  footHeight: [0, 80],
  rubberFeet: [0, 8],
  rubberFootDiameter: [2, 20],
  rubberFootDepth: [0.4, 4],
  rubberFootRingDiameter: [0, 400],
  rubberFootStartAngle: [0, 359],
  legCount: [3, 8],
  legHeight: [4, 200],
  legDiameter: [6, 40],
  legSplay: [0, 25],
  legInset: [0.05, 0.45],
  fitClearance: [0, 0.8],
  saucerGap: [1.5, 15],
  saucerHeight: [6, 40],
  saucerWall: [1.2, 4],
  saucerRise: [0, 80],
  magnetDiameter: [3, 15],
  magnetHeight: [1, 6],
  insertWall: [1, 3],
  insertStandoff: [2, 20],
  reservoirHeight: [10, 120],
  tubeDiameter: [8, 60],
  frogHole: [3, 14],
  lidClearance: [0.1, 1],
  lidThickness: [1.2, 6],
  lidDepth: [5, 40],
  threadPitch: [2, 8],
  lidHeight: [5, 200],
  cutoutSize: [4, 60],
  cutoutWeb: [1, 20],
  cutoutFrom: [0, 100],
  cutoutTo: [0, 100],
  cutoutAspect: [0.5, 3],
  cutoutSeed: [1, 9999],
  reinforceCount: [3, 48],
  lampHole: [10, 80],
  lampSpokes: [0, 6],
  lampRing: [3, 30],
  lampSpokeWidth: [3, 30],
  lampWallScrew: [2.5, 8],
  lampBulbDiameter: [20, 200],
  lampBulbLength: [40, 300],
  lampBaseRibs: [0, 120],
  lampBaseHeight: [15, 150],
  lampBaseWidth: [40, 160],
  lampDisc: [20, 150],
  lampDiscHeight: [3, 40],
  puckDiameter: [20, 200],
  lampNotch: [0, 40],
  lampNotchHeight: [2, 30],
  reinforceDepth: [1, 40],
  slitWidth: [0.01, 0.5],
  lineWidth: [0.2, 1.2],
  drawRepeat: [2, 12],
  stripeTurn: [-720, 720],
  stripeCount: [2, 240],
  stripeWidth: [0.1, 1],
  stripeDepth: [0, 10],
  voronoiCell: [3, 60],
  voronoiGap: [0.3, 10],
  voronoiDepth: [0, 10],
  voronoiSeed: [1, 9999],
  lowpolyAround: [3, 96],
  lowpolyRows: [1, 80],
  lowpolyJitter: [0, 0.9],
  lowpolySeed: [1, 9999],
  reliefDepth: [0, 6],
  patternCount: [3, 96],
  patternTwist: [-75, 75],
  patternAspect: [0.4, 3],
  patternWidth: [0.15, 0.9],
  patternGroup: [1, 9],
  leafSize: [30, 250],
  leafOverlap: [0, 80],
  leafTilt: [-45, 45],
  leafCurve: [0, 1],
  leafAspect: [0.5, 2.5],
}

const MAX_SEGMENTS = 2400
/** Minimum wall and bottom (mm) for a hollow vase that must hold water. */
export const WATERTIGHT_MIN = 1.6
/** Nozzle the checks assume (mm): two lines = the thinnest sensible wall. */
const NOZZLE = 0.4
const MAX_ROWS = 1200

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

/** One's own picture chosen as the pattern while the vase has none yet: the wall stays smooth, and nothing is worked out for it. */
function reliefIsEmpty(p) {
  return p.effect === 'bild' && !p.patternImage
}

/** The angle (degrees) the ring of drain holes started at before it could be set: 0.4 rad. */
const OLD_DRAIN_START_ANGLE = (0.4 * 180) / Math.PI

/** Completes and clamps settings; unknown fields are dropped. */
export function normalizeParams(input = {}) {
  const p = { ...DEFAULTS }
  for (const key of Object.keys(DEFAULTS)) {
    if (key === 'drawPoints' || key === 'profilePoints' || key === 'twistPoints' || key === 'leafPoints' || key === 'patternImage' || key === 'photoWall') continue
    // Only plain values; an object (even one without a prototype) or an array counts as not given.
    const value = input?.[key]
    if (typeof value !== 'number' && typeof value !== 'string' && typeof value !== 'boolean') continue
    if (typeof DEFAULTS[key] === 'number') {
      const n = typeof value === 'string' && !value.trim() ? NaN : Number(value)
      if (Number.isFinite(n)) p[key] = n
    } else {
      p[key] = String(value)
    }
  }
  p.drawPoints = normalizeDrawPoints(input?.drawPoints)
  p.profilePoints = normalizeProfilePoints(input?.profilePoints)
  p.twistPoints = normalizeTwistPoints(input?.twistPoints)
  p.leafPoints = normalizeLeafPoints(input?.leafPoints)
  // Settings saved before the holes could be set in detail (Discussion #2402) keep the holes where they were: the
  // middle one as large as the others, the ring turned by 0.4 rad as it always was.
  if (input && typeof input === 'object' && input.drainHoles !== undefined) {
    if (input.drainCenterDiameter === undefined) p.drainCenterDiameter = p.drainDiameter
    if (input.drainStartAngle === undefined) p.drainStartAngle = OLD_DRAIN_START_ANGLE
  }
  p.patternImage = normalizeOwnPicture(input?.patternImage)
  p.photoWall = input?.photoWall && typeof input.photoWall === 'object' ? input.photoWall : null
  for (const [key, [min, max]] of Object.entries(LIMITS)) p[key] = clamp(p[key], min, max)
  p.ribCount = Math.round(p.ribCount)
  for (const key of ['polySides', 'section2Sides', 'section2Waves', 'sectionWaves', 'drawRepeat', 'stripeCount', 'lowpolyAround', 'lowpolyRows', 'voronoiSeed', 'lowpolySeed', 'drainHoles', 'rubberFeet', 'legCount', 'cutoutSeed', 'reinforceCount', 'patternCount', 'patternGroup', 'lampSpokes', 'lampBaseRibs']) p[key] = Math.round(p[key])
  // One spoke alone carries nothing: none, or two and more.
  if (p.lampSpokes === 1) p.lampSpokes = 2
  if (p.rubberFeet > 0 && p.rubberFeet < 3) p.rubberFeet = 3
  // Recesses saved without a start angle (before Discussion #2440) stay half a step round, where they always were.
  if (input && typeof input === 'object' && input.rubberFeet !== undefined && input.rubberFootStartAngle === undefined && p.rubberFeet > 0) p.rubberFootStartAngle = 180 / p.rubberFeet
  if (!LEG_MODES[p.legMode]) p.legMode = DEFAULTS.legMode
  if (!LEG_SHAPES[p.legShape]) p.legShape = DEFAULTS.legShape
  if (!SAUCER_MODES[p.saucerMode]) p.saucerMode = DEFAULTS.saucerMode
  if (!INSERT_MODES[p.insertMode]) p.insertMode = DEFAULTS.insertMode
  if (!SAUCER_FORMS[p.saucerForm]) p.saucerForm = DEFAULTS.saucerForm
  if (!SAUCER_HOLDS[p.saucerHold]) p.saucerHold = DEFAULTS.saucerHold
  if (!WALL_MOUNTS[p.wallMount]) p.wallMount = DEFAULTS.wallMount
  if (!LID_MODES[p.lidMode]) p.lidMode = DEFAULTS.lidMode
  if (!YES_NO[p.drainCenter]) p.drainCenter = DEFAULTS.drainCenter
  if (!YES_NO[p.lidGrip]) p.lidGrip = DEFAULTS.lidGrip
  if (!YES_NO[p.lidKnob]) p.lidKnob = DEFAULTS.lidKnob
  if (!YES_NO[p.leafVeins]) p.leafVeins = DEFAULTS.leafVeins
  if (!YES_NO[p.printFriendly]) p.printFriendly = DEFAULTS.printFriendly
  if (!YES_NO[p.printView]) p.printView = DEFAULTS.printView
  if (!YES_NO[p.patternInvert]) p.patternInvert = DEFAULTS.patternInvert
  if (!PICTURE_FITS[p.patternFit]) p.patternFit = DEFAULTS.patternFit
  p.patternText = p.patternText.slice(0, OWN_TEXT_LENGTH)
  if (!YES_NO[p.leafFixed]) p.leafFixed = DEFAULTS.leafFixed
  if (!LEAF_SHAPES[p.leafShape]) p.leafShape = DEFAULTS.leafShape
  if (!LEAF_LAYOUTS[p.leafLayout]) p.leafLayout = DEFAULTS.leafLayout
  for (const key of ['saucerRibs', 'saucerSpout', 'saucerGrip']) if (!YES_NO[p[key]]) p[key] = DEFAULTS[key]
  if (!PROFILES[p.profile] && p.profile !== 'gezeichnet') p.profile = DEFAULTS.profile
  if (!PURPOSES[p.purpose]) p.purpose = DEFAULTS.purpose
  if (!Object.hasOwn(END_FORMS, p.endForm)) p.endForm = DEFAULTS.endForm
  // An end that narrows does so over a millimetre at least; on less there is no wall to draw.
  for (const key of ['endTop', 'endBottom']) if (p[key] > 0 && p[key] < 1) p[key] = 1
  if (!SECTIONS[p.section]) p.section = DEFAULTS.section
  if (!SECTIONS2[p.section2]) p.section2 = DEFAULTS.section2
  if (!WAVE_STYLES[p.section2WaveStyle]) p.section2WaveStyle = DEFAULTS.section2WaveStyle
  if (p.section2To < p.section2From) [p.section2From, p.section2To] = [p.section2To, p.section2From]
  if (!SYMMETRIES[p.drawSymmetry]) p.drawSymmetry = DEFAULTS.drawSymmetry
  if (!EFFECTS[p.effect]) p.effect = DEFAULTS.effect
  if (!WAVE_STYLES[p.sectionWaveStyle]) p.sectionWaveStyle = DEFAULTS.sectionWaveStyle
  if (!INNER_SHAPES[p.innerShape]) p.innerShape = DEFAULTS.innerShape
  if (!EDGE_STYLES[p.rimEdge]) p.rimEdge = DEFAULTS.rimEdge
  if (!EDGE_STYLES[p.baseEdge]) p.baseEdge = DEFAULTS.baseEdge
  if (p.stripeStyle !== 'einfach' && p.stripeStyle !== 'doppelt') p.stripeStyle = DEFAULTS.stripeStyle
  if (!RIB_SHAPES[p.ribShape]) p.ribShape = DEFAULTS.ribShape
  if (!QUALITY[p.quality]) p.quality = DEFAULTS.quality
  if (!TWIST_MODES[p.twistMode]) p.twistMode = DEFAULTS.twistMode
  if (!TWIST_ALONG[p.twistAlong]) p.twistAlong = DEFAULTS.twistAlong
  if (!MATERIALS[p.material]) p.material = DEFAULTS.material
  if (p.body !== 'voll' && p.body !== 'hohl') p.body = DEFAULTS.body
  if (p.zoneTo < p.zoneFrom) [p.zoneFrom, p.zoneTo] = [p.zoneTo, p.zoneFrom]
  if (p.sectionZoneTo < p.sectionZoneFrom) [p.sectionZoneFrom, p.sectionZoneTo] = [p.sectionZoneTo, p.sectionZoneFrom]
  if (!CUTOUTS[p.cutout]) p.cutout = DEFAULTS.cutout
  if (!CUTOUT_EDGES[p.cutoutEdge]) p.cutoutEdge = DEFAULTS.cutoutEdge
  if (!REINFORCE[p.reinforce]) p.reinforce = DEFAULTS.reinforce
  if (!LAMPS[p.lamp]) p.lamp = DEFAULTS.lamp
  if (!YES_NO[p.watertight]) p.watertight = DEFAULTS.watertight
  // Watertight: wall and bottom of a hollow vase at least WATERTIGHT_MIN (four lines, or eight layers).
  if (p.watertight === 'ja' && p.body === 'hohl') {
    p.wall = Math.max(p.wall, WATERTIGHT_MIN)
    p.bottom = Math.max(p.bottom, WATERTIGHT_MIN)
  }
  if (!LAMP_SOCKETS[p.lampSocket]) p.lampSocket = DEFAULTS.lampSocket
  if (!LAMP_BASES[p.lampBaseShape]) p.lampBaseShape = DEFAULTS.lampBaseShape
  if (!LAMP_BASE_LIGHTS[p.lampBaseLight]) p.lampBaseLight = DEFAULTS.lampBaseLight
  if (SOCKET_HOLES[p.lampSocket]) p.lampHole = SOCKET_HOLES[p.lampSocket]
  if (!LAMP_BULBS[p.lampBulb]) p.lampBulb = DEFAULTS.lampBulb
  if (BULB_SIZES[p.lampBulb]) [p.lampBulbDiameter, p.lampBulbLength] = BULB_SIZES[p.lampBulb]
  if (p.cutoutTo < p.cutoutFrom) [p.cutoutFrom, p.cutoutTo] = [p.cutoutTo, p.cutoutFrom]
  if (!SECTION_OUTSIDE[p.sectionOutside]) p.sectionOutside = DEFAULTS.sectionOutside
  p.bottom = Math.min(p.bottom, p.height * 0.5)
  // A bottom thinner than one layer pair is no bottom: below 0.2 mm none, from there at least 0.4 mm.
  if (p.bottom > 0) p.bottom = p.bottom < 0.2 ? 0 : Math.max(p.bottom, 0.4)
  if (input && typeof input === 'object' && input.vaseV2 === true) p.vaseV2 = true
  return p
}

/**
 * The control points of the body shape these settings have: the drawn ones, a preset's, or for 'schirmEnden' the
 * ones worked out from where its ends begin. That depends on the height, as the ends are set in mm. Ends that
 * together are taller than the body are shortened alike, so they meet.
 */
export function bodyProfilePoints(p) {
  if (p.profile === 'gezeichnet') return p.profilePoints ?? DRAW_PROFILE.map((pt) => [...pt])
  if (p.profile !== 'schirmEnden') return PROFILES[p.profile]?.points ?? []
  const bottom = p.endBottomWidth < 1 ? p.endBottom : 0
  const top = p.endTopWidth < 1 ? p.endTop : 0
  const fit = Math.min(1, p.height / Math.max(bottom + top, 1e-9))
  const low = (bottom * fit) / p.height, high = 1 - (top * fit) / p.height
  // A round end is a parabola with its apex where the straight wall ends. Unlike a quarter circle it never lies flat
  // at the rim, so a gentle end prints without supports; and it is one cubic piece, so the exact body has it too.
  const slope = (width, span) => (p.endForm === 'rund' ? 2 : 1) * ((1 - width) / span)
  const wall = p.endForm === 'rund' ? [PROFILE_HANDLE, 0] : [PROFILE_CORNER]
  const points = []
  if (bottom > 0) points.push([0, p.endBottomWidth, PROFILE_HANDLE, slope(p.endBottomWidth, low)])
  // Where the ends meet there is one point and no straight wall between them.
  if (high - low > 1e-6) points.push([low, 1, ...wall], [high, 1, ...wall])
  else points.push([low, 1, ...wall])
  if (top > 0) points.push([1, p.endTopWidth, PROFILE_HANDLE, -slope(p.endTopWidth, 1 - high)])
  return points
}

/**
 * Monotone cubic interpolation (Fritsch-Carlson): round like a spline, but
 * without overshoot - a waist stays a waist, the neck does not get
 * thinner than its control points.
 */
export function profileFunction(points) {
  return profileSpline(points).at
}

/**
 * The curve of the body shape as Hermite pieces: knots `xs` (height 0..1), values `ys`,
 * slope per point for the piece before it (`mL`) and after it (`mR`), plus `at(x)`. Every piece
 * is a cubic curve - which is exactly how it becomes a Bezier curve (Layerling sketch).
 */
export function profileSpline(points) {
  const xs = points.map((pt) => pt[0])
  const ys = points.map((pt) => pt[1])
  const n = xs.length
  if (n === 1) return { xs, ys, mL: [0], mR: [0], at: () => ys[0] }
  const h = []
  const delta = []
  for (let i = 0; i < n - 1; i++) {
    const dh = xs[i + 1] - xs[i]
    h.push(dh)
    delta.push(dh > 0 ? (ys[i + 1] - ys[i]) / dh : 0)
  }
  // Slope per point, separately for the piece before it (mL) and after it (mR): round automatically
  // (Fritsch-Carlson), corner (on each side the straight line to the neighbour) or handle (fixed angle).
  const mL = new Array(n), mR = new Array(n)
  for (let i = 0; i < n; i++) {
    const kind = points[i][2] ?? PROFILE_ROUND
    let m
    if (i === 0) m = delta[0]
    else if (i === n - 1) m = delta[n - 2]
    else if (delta[i - 1] * delta[i] <= 0) m = 0
    else {
      const w1 = 2 * h[i] + h[i - 1]
      const w2 = h[i] + 2 * h[i - 1]
      m = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i])
    }
    mL[i] = mR[i] = m
    if (kind === PROFILE_CORNER) {
      mL[i] = i > 0 ? delta[i - 1] : delta[0]
      mR[i] = i < n - 1 ? delta[i] : delta[n - 2]
    } else if (kind === PROFILE_HANDLE) {
      // A fifth value is the slope before the point, on its own; null on either side: straight to that neighbour.
      const after = points[i][3]
      const before = points[i].length > 4 ? points[i][4] : after
      if (after === null) mR[i] = i < n - 1 ? delta[i] : delta[n - 2]
      else if (Number.isFinite(after)) mR[i] = after
      if (before === null) mL[i] = i > 0 ? delta[i - 1] : delta[0]
      else if (Number.isFinite(before)) mL[i] = before
    }
  }
  const at = (x) => {
    if (x <= xs[0]) return ys[0]
    if (x >= xs[n - 1]) return ys[n - 1]
    let i = 0
    while (i < n - 2 && x > xs[i + 1]) i++
    const t = (x - xs[i]) / h[i]
    const t2 = t * t
    const t3 = t2 * t
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h[i] * mR[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h[i] * mL[i + 1]
    )
  }
  return { xs, ys, mL, mR, at }
}

/**
 * Groove shape over one period: u in [0, 1), 1 = full depth in the
 * middle of the groove (u = 0.5), 0 = ridge. `width` is the share of the period
 * the groove takes up; the rest stays standing as a ridge.
 */
export function grooveShape(u, width, shape) {
  const x = (u - 0.5) / (width / 2)
  const ax = Math.abs(x)
  if (ax >= 1) return 0
  if (shape === 'v') return 1 - ax
  if (shape === 'flach') return clamp((1 - ax) / 0.25, 0, 1)
  return 0.5 * (1 + Math.cos(Math.PI * x))
}

function smoothstep(edge0, edge1, x) {
  if (edge1 <= edge0) return x < edge0 ? 0 : 1
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** 1 in the groove range, 0 outside it, soft transition over `zoneFade` mm. */
function zoneMask(z, p) {
  const a = (p.zoneFrom / 100) * p.height
  const b = (p.zoneTo / 100) * p.height
  if (b - a < 1e-6) return 0
  const fade = Math.min(p.zoneFade, (b - a) / 2)
  const lower = a <= 1e-6 ? 1 : smoothstep(a, a + fade, z)
  const upper = b >= p.height - 1e-6 ? 1 : 1 - smoothstep(b - fade, b, z)
  return lower * upper
}

/* ------------------------------------------------------------------ */
/* Checking drawn shapes                                              */
/* ------------------------------------------------------------------ */

const MAX_POINTS = 40
/** Cross-section: more points, so that imported SVG outlines stay exact (one point per Bezier corner). */
export const MAX_DRAW_POINTS = 120
/** Kinds of a body shape point (third value): round automatically, corner, handle with a fixed slope. */
export const PROFILE_ROUND = 0
export const PROFILE_CORNER = 1
export const PROFILE_HANDLE = 2
/** Slope (radius per height, both 0..1) at most this steep - nearly horizontal, but never stored as overhanging. */
export const MAX_PROFILE_SLOPE = 40

/**
 * Points of a drawn cross-section: { x, y, corner, tx?, ty?, ix?, iy? } in the range -1..1.
 * `tx`/`ty`: tangent after the point; `ix`/`iy` (optional): its own tangent before it - this makes a
 * Bezier corner with unequal handles exact (SVG import). Without `ix`, `tx` applies on both sides.
 */
export function normalizeDrawPoints(list) {
  if (!Array.isArray(list)) return null
  const out = []
  for (const pt of list.slice(0, MAX_DRAW_POINTS)) {
    const x = Number(pt?.x), y = Number(pt?.y)
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue
    const q = { x: clamp(x, -1.2, 1.2), y: clamp(y, -1.2, 1.2), corner: pt.corner === true }
    const tx = Number(pt.tx), ty = Number(pt.ty)
    // Handles only on round points; a corner has no tangent.
    if (!q.corner && pt.tx !== undefined && pt.tx !== null && Number.isFinite(tx) && Number.isFinite(ty)) {
      q.tx = clamp(tx, -4, 4)
      q.ty = clamp(ty, -4, 4)
      const ix = Number(pt.ix), iy = Number(pt.iy)
      if (pt.ix !== undefined && pt.ix !== null && Number.isFinite(ix) && Number.isFinite(iy)) {
        q.ix = clamp(ix, -4, 4)
        q.iy = clamp(iy, -4, 4)
      }
    }
    out.push(q)
  }
  return out.length >= 2 ? out : null
}

/**
 * A handle's kind and slopes, checked: [2, slope], or [2, slope after, slope before] where the two sides are split - null
 * on a side is a straight one, which stays straight when a neighbour moves; straight on both sides it is a corner. Empty
 * where there is no usable slope: a round point. A single slope of null reads as 0, as it did before there were two.
 */
function normalizeHandle(slope, before, limit) {
  if (before === undefined) return Number.isFinite(Number(slope)) ? [PROFILE_HANDLE, clamp(Number(slope), -limit, limit)] : []
  if (slope === null && before === null) return [PROFILE_CORNER]
  const usable = (value) => value === null || (value !== '' && typeof value !== 'boolean' && Number.isFinite(Number(value)))
  const side = (value) => (value === null ? null : clamp(Number(value), -limit, limit))
  if (usable(slope) && usable(before)) return [PROFILE_HANDLE, side(slope), side(before)]
  return slope !== null && usable(slope) ? [PROFILE_HANDLE, side(slope)] : []
}

/**
 * Points of a drawn body shape: [height 0..1, radius 0.03..1, kind?, slope?, slope before?], sorted by height. A handle
 * has one slope for both sides, or with the fifth value one for each (normalizeHandle).
 */
export function normalizeProfilePoints(list) {
  if (!Array.isArray(list)) return null
  const out = list
    .slice(0, MAX_POINTS)
    .map((pt) => (Array.isArray(pt) ? [Number(pt[0]), Number(pt[1]), Number(pt[2]), pt[3], pt[4]] : [Number(pt?.t), Number(pt?.r), Number(pt?.kind), pt?.slope, pt?.slopeBefore]))
    .filter(([t, r]) => Number.isFinite(t) && Number.isFinite(r))
    .map(([t, r, kind, slope, before]) => {
      const q = [clamp(t, 0, 1), clamp(r, 0.03, 1)]
      // Round stays short [height, radius] (as before); corner [.., 1]; handle [.., 2, slope] or, split, [.., 2, slope, slope before].
      if (kind === PROFILE_CORNER) q.push(PROFILE_CORNER)
      else if (kind === PROFILE_HANDLE) q.push(...normalizeHandle(slope, before, MAX_PROFILE_SLOPE))
      return q
    })
    .sort((a, b) => a[0] - b[0])
  if (out.length < 2) return null
  // There must be one point at the bottom and one at the top, otherwise the shape would have no bottom or rim.
  out[0][0] = 0
  out[out.length - 1][0] = 1
  for (let i = 1; i < out.length; i++) if (out[i][0] - out[i - 1][0] < 1e-3) out[i][0] = Math.min(1, out[i - 1][0] + 1e-3)
  for (let i = out.length - 2; i >= 1; i--) if (out[i + 1][0] - out[i][0] < 1e-3) out[i][0] = Math.max(0, out[i + 1][0] - 1e-3)
  return out
}

/** Largest angle of a twist curve (degrees) and largest slope (degrees per whole height). */
export const MAX_TWIST_ANGLE = 1080
export const MAX_TWIST_SLOPE = 40000

/** Points of a twist curve: [height 0..1, angle in degrees, kind?, slope?, slope before?], sorted by height, one each at the bottom and top. */
export function normalizeTwistPoints(list) {
  if (!Array.isArray(list)) return null
  const out = list
    .slice(0, MAX_POINTS)
    .map((pt) => (Array.isArray(pt) ? [Number(pt[0]), Number(pt[1]), Number(pt[2]), pt[3], pt[4]] : [Number(pt?.t), Number(pt?.angle), Number(pt?.kind), pt?.slope, pt?.slopeBefore]))
    .filter(([t, a]) => Number.isFinite(t) && Number.isFinite(a))
    .map(([t, a, kind, slope, before]) => {
      const q = [clamp(t, 0, 1), clamp(a, -MAX_TWIST_ANGLE, MAX_TWIST_ANGLE)]
      if (kind === PROFILE_CORNER) q.push(PROFILE_CORNER)
      else if (kind === PROFILE_HANDLE) q.push(...normalizeHandle(slope, before, MAX_TWIST_SLOPE))
      return q
    })
    .sort((a, b) => a[0] - b[0])
  if (out.length < 2) return null
  out[0][0] = 0
  out[out.length - 1][0] = 1
  for (let i = 1; i < out.length; i++) if (out[i][0] - out[i - 1][0] < 1e-3) out[i][0] = Math.min(1, out[i - 1][0] + 1e-3)
  for (let i = out.length - 2; i >= 1; i--) if (out[i + 1][0] - out[i][0] < 1e-3) out[i][0] = Math.max(0, out[i + 1][0] - 1e-3)
  return out
}

/**
 * Twist curve from even twist and sway: start, every turning point of the sway and
 * end, each with the slope at that place - so the curve looks as before when switching over.
 */
export function twistPointsFrom(input) {
  const p = input.twistMode === undefined ? normalizeParams(input) : input
  const sway = p.swayAngle > 0 && p.swayCount > 0
  const at = (t) => p.twist * t + (sway ? p.swayAngle * Math.sin(2 * Math.PI * p.swayCount * t) : 0)
  const slope = (t) => p.twist + (sway ? p.swayAngle * 2 * Math.PI * p.swayCount * Math.cos(2 * Math.PI * p.swayCount * t) : 0)
  const ts = [0]
  if (sway) for (let k = 1; k < 4 * p.swayCount && ts.length < MAX_POINTS - 1; k++) ts.push(k / (4 * p.swayCount))
  ts.push(1)
  return ts.map((t) => [t, Math.round(at(t) * 100) / 100, PROFILE_HANDLE, slope(t)])
}

/** Rotation (radians) of the cross-section at height t (0..1): even, or following the twist curve. */
export function rotationFunction(p) {
  if (p.twistMode === 'kurve') {
    const spline = profileSpline(p.twistPoints ?? twistPointsFrom(p))
    return (t) => (spline.at(t) * Math.PI) / 180
  }
  const twistRad = (p.twist * Math.PI) / 180
  const swayRad = (p.swayAngle * Math.PI) / 180
  return (t) => twistRad * t + (p.swayCount > 0 ? swayRad * Math.sin(2 * Math.PI * p.swayCount * t) : 0)
}

/* ------------------------------------------------------------------ */
/* Cross-section                                                      */
/* ------------------------------------------------------------------ */

const TABLE_SIZE = 4096

/** Outline of a rounded polygon (first corner at 0°, falls on a grid column), largest radius 1. */
function polygonOutline(n, round) {
  const half = Math.PI / n
  const d = round * Math.cos(half) // rounding radius
  const ri = 1 - d // corner radius of the inner polygon; corner + rounding = 1
  const pts = []
  const arc = d > 1e-6 ? 24 : 0
  for (let k = 0; k < n; k++) {
    const a = (2 * Math.PI * k) / n
    const cx = ri * Math.cos(a), cy = ri * Math.sin(a)
    if (arc === 0) pts.push([cx, cy])
    else for (let s = 0; s <= arc; s++) {
      const b = a - half + (2 * half * s) / arc
      pts.push([cx + d * Math.cos(b), cy + d * Math.sin(b)])
    }
  }
  return pts
}

/**
 * Catmull-Rom through a closed run of points; corner points get no tangent (a kink). A point
 * with its own tangent before it (`ix`, `iy`) uses it for the piece that runs into it.
 */
function smoothClosed(points, steps = null) {
  const n = points.length
  const out = []
  const tangent = (i, incoming) => {
    const p = points[(i + n) % n]
    if (p.corner) return [0, 0]
    if (incoming && p.ix !== undefined) return [p.ix, p.iy]
    if (p.tx !== undefined) return [p.tx, p.ty]
    const a = points[(i - 1 + n) % n], b = points[(i + 1) % n]
    return [(b.x - a.x) / 2, (b.y - a.y) / 2]
  }
  for (let i = 0; i < n; i++) {
    const p0 = points[i], p1 = points[(i + 1) % n]
    const m0 = tangent(i, false), m1 = tangent(i + 1, true)
    // Without a fixed count: samples by the length of the piece (control polygon), so that even a few
    // large arcs (a circle of four pieces) stay round - at most ~0.001 % off.
    let count = steps
    if (!count) {
      const ax = p0.x + m0[0] / 3, ay = p0.y + m0[1] / 3, bx = p1.x - m1[0] / 3, by = p1.y - m1[1] / 3
      const len = Math.hypot(m0[0], m0[1]) / 3 + Math.hypot(bx - ax, by - ay) + Math.hypot(m1[0], m1[1]) / 3
      count = Math.min(400, Math.max(16, Math.ceil(len * 160)))
    }
    for (let s = 0; s < count; s++) {
      const t = s / count, t2 = t * t, t3 = t2 * t
      const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2
      out.push([h00 * p0.x + h10 * m0[0] + h01 * p1.x + h11 * m1[0], h00 * p0.y + h10 * m0[1] + h01 * p1.y + h11 * m1[1]])
    }
  }
  return out
}

/**
 * Make the whole outline from the drawn base piece.
 * Half: right side from top to bottom, mirrored to the left. Quarter: from the top
 * to the right side, mirrored twice. Windmill: one blade, repeated
 * rotated. Free: the outline itself.
 */
export function drawnSectionPoints(p) {
  const base = (p.drawPoints ?? DRAW_PRESETS[p.drawSymmetry]).map((pt) => {
    const q = { x: pt.x, y: pt.y, corner: pt.corner === true }
    if (!q.corner && pt.tx !== undefined) Object.assign(q, { tx: pt.tx, ty: pt.ty })
    if (!q.corner && pt.tx !== undefined && pt.ix !== undefined) Object.assign(q, { ix: pt.ix, iy: pt.iy })
    return q
  })
  // Mirrored and in reverse order: the tangent is mirrored along and turns round; an
  // own tangent before the point becomes the tangent after it, and the other way round.
  const mirrored = (pt, f) => {
    const q = { ...pt, x: f[0] * pt.x, y: f[1] * pt.y }
    if (pt.tx === undefined) return q
    const out = pt.ix !== undefined ? [pt.ix, pt.iy] : [pt.tx, pt.ty]
    Object.assign(q, { tx: -f[0] * out[0], ty: -f[1] * out[1] })
    if (pt.ix !== undefined) Object.assign(q, { ix: -f[0] * pt.tx, iy: -f[1] * pt.ty })
    return q
  }
  const mirrorX = (pt) => mirrored(pt, [-1, 1])
  const mirrorY = (pt) => mirrored(pt, [1, -1])
  // On a mirror axis the tangent must be perpendicular to the axis, otherwise there would be a kink there.
  const symmetric = ({ ix, iy, ...pt }) => pt
  // Unless a kink is wanted: a tangent before the point that is the one after it, mirrored, makes a tip (a heart's).
  const near = (a, b) => Math.abs(a - b) < 1e-9
  const onYAxis = (pt) => (pt.tx === undefined ? { ...pt, x: 0 } : pt.ix !== undefined && near(pt.ix, pt.tx) && near(pt.iy, -pt.ty) ? { ...pt, x: 0 } : { ...symmetric(pt), x: 0, ty: 0 })
  const onXAxis = (pt) => (pt.tx === undefined ? { ...pt, y: 0 } : pt.ix !== undefined && near(pt.ix, -pt.tx) && near(pt.iy, pt.ty) ? { ...pt, y: 0 } : { ...symmetric(pt), y: 0, tx: 0 })
  if (p.drawSymmetry === 'frei') return base
  if (p.drawSymmetry === 'halb') {
    const right = base.map((pt, i) => (i === 0 || i === base.length - 1 ? onYAxis(pt) : pt))
    const left = right.slice(1, -1).reverse().map(mirrorX)
    return [...right, ...left]
  }
  if (p.drawSymmetry === 'viertel') {
    const q1 = base.map((pt, i) => (i === 0 ? onYAxis(pt) : i === base.length - 1 ? onXAxis(pt) : pt))
    const q4 = q1.slice(0, -1).reverse().map(mirrorY)
    const lowerHalf = [...q1, ...q4] // top -> right -> bottom
    const left = lowerHalf.slice(1, -1).reverse().map(mirrorX)
    return [...lowerHalf, ...left]
  }
  // Windmill: blade k rotated by k * 360/N (clockwise), tangents rotated with it.
  const n = p.drawRepeat
  const out = []
  for (let k = 0; k < n; k++) {
    const a = (-2 * Math.PI * k) / n
    const c = Math.cos(a), s = Math.sin(a)
    for (const pt of base) {
      const q = { x: pt.x * c - pt.y * s, y: pt.x * s + pt.y * c, corner: pt.corner }
      if (pt.tx !== undefined) Object.assign(q, { tx: pt.tx * c - pt.ty * s, ty: pt.tx * s + pt.ty * c })
      if (pt.ix !== undefined) Object.assign(q, { ix: pt.ix * c - pt.iy * s, iy: pt.ix * s + pt.iy * c })
      out.push(q)
    }
  }
  return out
}

/**
 * Closed outline of the cross-section (without waves - the table computes those directly).
 * `steps`: samples per piece of a drawn outline (fixed, e.g. 16 for the
 * drawing area); if not given, by length, as exact as needed.
 */
export function sectionOutline(p, steps = null) {
  if (p.section === 'vieleck') return polygonOutline(p.polySides, p.polyRound)
  if (p.section === 'gezeichnet') return smoothClosed(drawnSectionPoints(p), steps)
  return null
}

/** The outline's corners as flat numbers, for castMax and hasTwoHits. */
function flatOutline(outline) {
  const m = outline.length
  const xs = new Float64Array(m), ys = new Float64Array(m)
  for (let i = 0; i < m; i++) {
    xs[i] = outline[i][0]
    ys[i] = outline[i][1]
  }
  return { xs, ys, m }
}

/**
 * Ray from the centre in direction `th`: the outermost crossing with the edges (0 for none). With a small tolerance: a
 * ray exactly through a corner must not slip past both edges (otherwise the radius there drops to the fallback value).
 */
function castMax(flat, edges, th) {
  const dx = Math.cos(th), dy = Math.sin(th)
  const { xs, ys, m } = flat
  let best = 0
  for (const i of edges) {
    const j = i + 1 === m ? 0 : i + 1
    const x1 = xs[i], y1 = ys[i]
    const ex = xs[j] - x1, ey = ys[j] - y1
    const den = dx * ey - dy * ex
    if (Math.abs(den) < 1e-14) continue
    const r = (x1 * ey - y1 * ex) / den
    const s = (x1 * dy - y1 * dx) / den
    if (s >= -1e-9 && s <= 1 + 1e-9 && r > 0 && r > best) best = r
  }
  return best
}

/**
 * Whether the ray crosses the edges more than once, with castMax's tolerance; the same corner counts only once (a
 * crossing within 1e-9 of the first one found). Stops at the second.
 */
function hasTwoHits(flat, edges, th) {
  const dx = Math.cos(th), dy = Math.sin(th)
  const { xs, ys, m } = flat
  let first = NaN
  for (const i of edges) {
    const j = i + 1 === m ? 0 : i + 1
    const x1 = xs[i], y1 = ys[i]
    const ex = xs[j] - x1, ey = ys[j] - y1
    const den = dx * ey - dy * ex
    if (Math.abs(den) < 1e-14) continue
    const r = (x1 * ey - y1 * ex) / den
    const s = (x1 * dy - y1 * dx) / den
    if (s >= -1e-9 && s <= 1 + 1e-9 && r > 0) {
      if (first !== first) first = r
      else if (!(Math.abs(first - r) < 1e-9)) return true
    }
  }
  return false
}

const BUCKETS = 512

/** Sort edges by angle range, so that a ray only has to test a few edges. */
function bucketEdges(outline) {
  const m = outline.length
  const buckets = Array.from({ length: BUCKETS }, () => [])
  const bucketOf = (a) => Math.floor(((a / (2 * Math.PI)) % 1 + 1) % 1 * BUCKETS) % BUCKETS
  for (let i = 0; i < m; i++) {
    const [x1, y1] = outline[i], [x2, y2] = outline[(i + 1) % m]
    const a1 = Math.atan2(y1, x1)
    let span = Math.atan2(y2, x2) - a1
    if (span > Math.PI) span -= 2 * Math.PI
    if (span < -Math.PI) span += 2 * Math.PI
    // Edge through the centre (or nearly): test it everywhere.
    if (Math.abs(Math.abs(span) - Math.PI) < 1e-9) {
      for (const b of buckets) b.push(i)
      continue
    }
    const from = span >= 0 ? a1 : a1 + span
    const first = bucketOf(from)
    const count = Math.floor((Math.abs(span) / (2 * Math.PI)) * BUCKETS) + 2
    for (let k = 0; k <= count; k++) buckets[(first + k) % BUCKETS].push(i)
  }
  return { buckets, bucketOf }
}

/**
 * Edges by angle range for counting the crossings of a ray: every bucket holds, in rising order, at
 * least every edge that castMax can take as hit by a ray in that bucket - so the count is the same
 * as over all edges. (The buckets of bucketEdges are tighter: a ray just beside a corner can miss the
 * edge that only the tolerance in castMax would still take.)
 * The tolerance lets a ray pass an edge's end by a billionth of the edge; seen from the centre that is
 * a tiny angle as long as the line of the edge keeps away from the centre, and two buckets of room
 * on each side are far more than enough. An edge whose line runs close by the centre (or one without
 * a usable length) is tested everywhere.
 */
function bucketEdgesForCount(outline, bucketOf) {
  const m = outline.length
  const buckets = Array.from({ length: BUCKETS }, () => [])
  for (let i = 0; i < m; i++) {
    const [x1, y1] = outline[i], [x2, y2] = outline[(i + 1) % m]
    const ex = x2 - x1, ey = y2 - y1
    const size = Math.abs(x1) + Math.abs(y1) + Math.abs(x2) + Math.abs(y2)
    // Distance of the edge's line from the centre.
    const off = Math.abs(x1 * ey - y1 * ex) / Math.hypot(ex, ey)
    if (!(size > 1e-100 && size < 1e100 && off >= 1e-3 * size)) {
      for (const b of buckets) b.push(i)
      continue
    }
    const a1 = Math.atan2(y1, x1)
    let span = Math.atan2(y2, x2) - a1
    if (span > Math.PI) span -= 2 * Math.PI
    if (span < -Math.PI) span += 2 * Math.PI
    const from = span >= 0 ? a1 : a1 + span
    const first = bucketOf(from) - 2 + BUCKETS
    const count = Math.floor((Math.abs(span) / (2 * Math.PI)) * BUCKETS) + 5
    for (let k = 0; k <= count; k++) buckets[(first + k) % BUCKETS].push(i)
  }
  return buckets
}

/**
 * Radius of the cross-section per angle (largest value 1) as a function `at(angle)`,
 * computed exactly: waves straight from the formula, outlines by a ray from the
 * centre (outermost crossing) - so polygon corners lie exactly on
 * the grid columns and sides stay straight. A table of 4096 angles
 * only checks the shape: an outline that a ray crosses more than once (not
 * star-shaped) gets covered over at those places - this is reported as
 * `starShaped: false`. If the centre is not inside, it reports `valid: false`.
 */
export function sectionTable(p) {
  let raw, max = 1
  let starShaped = true
  if (p.section === 'welle') {
    const n = p.sectionWaves, a = p.sectionWaveAmp
    const style = p.sectionWaveStyle
    // Fins: half width as an angle (round the wave crest) and rounding of the edge,
    // both in the cross-section's measure (1 = radius); the edge is at most a half circle.
    const half = p.sectionFinWidth / 2
    const halfLen = (half * 2 * Math.PI) / n
    const tip = Math.min(halfLen, 2 * a)
    raw = (th) => {
      const phase = (n * th) / (2 * Math.PI)
      const f = phase - Math.floor(phase)
      if (style === 'lamellen') {
        // Distance to the middle of the fin (wave crest at f = 0) as a share of the spacing.
        const d = Math.min(f, 1 - f)
        if (d >= half) return 1 - a
        const e = d / half
        return 1 + a - tip + tip * Math.sqrt(1 - e * e)
      }
      const wave = style === 'spitz' ? 1 - 4 * Math.abs(f - 0.5) : style === 'bogen' ? 2 * Math.abs(Math.cos(Math.PI * f)) - 1 : Math.cos(2 * Math.PI * f)
      return 1 + a * wave
    }
    max = 1 + a
  } else if (p.section === 'vieleck' || p.section === 'gezeichnet') {
    const outline = sectionOutline(p)
    const { buckets, bucketOf } = bucketEdges(outline)
    const flat = flatOutline(outline)
    raw = (th) => castMax(flat, buckets[bucketOf(th)], th)
    // (Not Math.max(...): an outline can have more points than a call takes arguments.)
    max = -Infinity
    for (const [x, y] of outline) max = Math.max(max, Math.hypot(x, y))
    const near = bucketEdgesForCount(outline, bucketOf)
    for (let k = 0; k < TABLE_SIZE && starShaped; k++) {
      const th = (2 * Math.PI * k) / TABLE_SIZE
      if (hasTwoHits(flat, near[bucketOf(th)], th)) starShaped = false
    }
  } else raw = () => 1
  const table = new Float64Array(TABLE_SIZE)
  let min = Infinity, sum = 0
  for (let k = 0; k < TABLE_SIZE; k++) {
    table[k] = max > 0 ? raw((2 * Math.PI * k) / TABLE_SIZE) / max : 1
    min = Math.min(min, table[k])
    sum += table[k]
  }
  const mean = sum / TABLE_SIZE
  // The centre must lie inside; otherwise the bottom would not be closed.
  const valid = min > 0.02
  const at = (th) => Math.max(max > 0 ? raw(th) / max : 1, 0.02)
  return { table, at, starShaped, valid, min, mean }
}

/** Settings of the second cross-section (transition) in the form of the first - for sectionTable and the drawing area. */
export function secondSectionParams(p) {
  return { ...p, section: p.section2, polySides: p.section2Sides, polyRound: p.section2Round, sectionWaves: p.section2Waves, sectionWaveAmp: p.section2WaveAmp, sectionWaveStyle: p.section2WaveStyle }
}

/** Share of the second cross-section at height z: 0 at the bottom, 1 at the top, smoothstep in between (no kink). */
export function sectionBlend(z, p) {
  if (p.section2 === 'keiner') return 0
  const a = (p.section2From / 100) * p.height, b = (p.section2To / 100) * p.height
  if (b - a < 1e-6) return z < a ? 0 : 1
  const t = clamp((z - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/**
 * Weight of the cross-section at height z: 1 in the range `sectionZoneFrom`..`sectionZoneTo`, 0
 * outside it, in between a smooth transition (smoothstep, no kink) over `sectionZoneFade` mm.
 * If the range starts at the bottom or ends at the top, there is no transition there.
 */
export function sectionZoneWeight(z, p) {
  const H = p.height
  const a = (p.sectionZoneFrom / 100) * H, b = (p.sectionZoneTo / 100) * H
  if (p.sectionZoneFrom <= 0 && p.sectionZoneTo >= 100) return 1
  const fade = Math.max(1e-6, Math.min(p.sectionZoneFade, (b - a) / 2))
  const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
  const up = p.sectionZoneFrom <= 0 ? 1 : smooth((z - a) / fade)
  const down = p.sectionZoneTo >= 100 ? 1 : smooth((b - z) / fade)
  return Math.min(up, down)
}

/* ------------------------------------------------------------------ */
/* Surface effects                                                    */
/* ------------------------------------------------------------------ */

function hash2(i, j, seed) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  h ^= h >>> 16
  return (h >>> 0) / 4294967295
}

/** The seed point of a Voronoi cell (key from the wrapped column and the row), in the unrolled surface near `uRef`. */
function voronoiSeed(key, uRef, cellsAround, cellW, cellH, seed) {
  const wrapped = Math.floor(key / 100003), j = (key % 100003) - 50
  const i = wrapped + cellsAround * Math.round((Math.round(uRef / cellW) - wrapped) / cellsAround)
  return [(i + 0.1 + 0.8 * hash2(wrapped, j, seed)) * cellW, (j + 0.1 + 0.8 * hash2(wrapped, j, seed + 7919)) * cellH]
}

/**
 * Voronoi cells, seamless all round: one random point per grid cell, a whole number of cells round. Result: the
 * cell that (u, v) lies in (its key), and the distance to its border in mm - exactly: the smallest distance
 * to the perpendicular bisectors between its point and all others. (Only the second nearest point, as before,
 * made the value jump where three cells meet, and the joints there came out unequally wide.) Returns the
 * distance; it puts the cell's key into `voronoiCellKey` (no object per call - it runs
 * for every point of the wall).
 */
let voronoiCellKey = 0

const cellXs = new Float64Array(25)
const cellYs = new Float64Array(25)
const cellKeys = new Float64Array(25)

function voronoiCell(u, v, cellsAround, cellW, cellH, seed) {
  const ci = Math.floor(u / cellW), cj = Math.floor(v / cellH)
  let n = 0, near = 0, best = Infinity
  for (let di = -2; di <= 2; di++) {
    const i = ci + di
    const wrapped = ((i % cellsAround) + cellsAround) % cellsAround
    for (let dj = -2; dj <= 2; dj++) {
      const j = cj + dj
      const px = (i + 0.1 + 0.8 * hash2(wrapped, j, seed)) * cellW
      const py = (j + 0.1 + 0.8 * hash2(wrapped, j, seed + 7919)) * cellH
      const d = (px - u) * (px - u) + (py - v) * (py - v)
      if (d < best) { best = d; near = n }
      cellXs[n] = px
      cellYs[n] = py
      cellKeys[n] = wrapped * 100003 + j + 50
      n++
    }
  }
  const nx = cellXs[near], ny = cellYs[near]
  let edge = Infinity
  for (let k = 0; k < n; k++) {
    if (k === near) continue
    const dx = cellXs[k] - nx, dy = cellYs[k] - ny
    // Only points whose bisector can be nearer than the nearest so far: (d - best) / (2 len) < edge.
    const d = (cellXs[k] - u) * (cellXs[k] - u) + (cellYs[k] - v) * (cellYs[k] - v) - best
    if (d >= 2 * edge * Math.sqrt(dx * dx + dy * dy)) continue
    edge = d / (2 * (Math.sqrt(dx * dx + dy * dy) || 1))
  }
  voronoiCellKey = cellKeys[near]
  return edge
}

/**
 * Cuts the outer wall along the contour lines of its Voronoi joints: every line in `levels` (distances to the
 * cell border in mm, ascending, signed) becomes an edge of the mesh. The joints run at a slant to the grid;
 * without cutting they came out as steps. Every grid edge decides on its own: if its ends lie in one
 * cell, the distance to that cell's border counts; if they lie in two cells, the signed distance to the border
 * exactly between those two - a straight line, so the floor of the joint sits exactly as well. A triangle with two
 * cells measures signed (positive in the one with the smaller key); one where three cells or a further
 * border meet only takes up the points of its neighbours (one point in the middle, fanned out), and so does
 * one that must not be cut (`fixed`: at rows that other parts butt against). Shared edges
 * get the same points, so the mesh stays closed. New points lie on the surface itself
 * (`point(theta, z)` gives their number). If a cut lies closer than `eps` to a corner, it is dropped: the corner
 * counts as lying on the line.
 *   wall: { count, v (3 points), e (3 edges: a-b, b-c, c-a), p (theta, z per corner; unrolled), fixed } per triangle;
 *   site: { key, edge, u, z } per point number (cell, distance to its border, position in the unrolled surface);
 *   seedAt(key, uRef): seed point near uRef; around: circumference of the unrolled surface; edgeCount: number of edges.
 */
function sliceVoronoiJoints(wall, site, seedAt, around, edgeCount, levels, eps, point, tris) {
  const lists = new Array(edgeCount)
  const NONE = { lo: -1, signed: false, ids: [], fs: [] }
  const near = (u, uRef) => (u - uRef > around / 2 ? u - around : uRef - u > around / 2 ? u + around : u)
  /** Signed distance to the border between cells lo and hi (positive on lo's side) at (u, z), measured near uRef. */
  const across = (lo, hi, uRef, u, z) => {
    const [ax, ay] = seedAt(lo, uRef), [bx, by] = seedAt(hi, uRef)
    const len = Math.hypot(bx - ax, by - ay) || 1
    return ((u - bx) ** 2 + (z - by) ** 2 - (u - ax) ** 2 - (z - ay) ** 2) / (2 * len)
  }
  const { key: K, edge: E, u: U, z: Z } = site
  const outside = levels[levels.length - 1] + eps
  /** The cuts on edge `e` between a and b (stored from lo to hi); `create`: add the ones not known yet. */
  const pointsOn = (e, a, b, ta, za, tb, zb, create) => {
    let list = lists[e]
    if (list || !create) return list ?? NONE
    const lo = a < b ? a : b, hi = a < b ? b : a
    let f0, f1
    const signed = K[lo] !== K[hi]
    if (!signed) {
      f0 = E[lo]
      f1 = E[hi]
    } else {
      const kLo = Math.min(K[lo], K[hi]), kHi = Math.max(K[lo], K[hi])
      f0 = across(kLo, kHi, U[lo], U[lo], Z[lo])
      f1 = across(kLo, kHi, U[lo], near(U[hi], U[lo]), Z[hi])
    }
    const [tlo, zlo, thi, zhi] = a < b ? [ta, za, tb, zb] : [tb, zb, ta, za]
    const min = Math.min(f0, f1), max = Math.max(f0, f1)
    list = NONE
    for (let l = 0; l < levels.length; l++) {
      // Ordered along the way from lo to hi: the lines rise or fall with it.
      const L = f1 >= f0 ? levels[l] : levels[levels.length - 1 - l]
      if (!signed && L <= 0) continue
      if (L <= min + eps || L >= max - eps) continue
      if (list === NONE) list = { lo, signed, ids: [], fs: [] }
      const t = (L - f0) / (f1 - f0)
      list.ids.push(point(tlo + t * (thi - tlo), zlo + t * (zhi - zlo)))
      list.fs.push(L)
    }
    lists[e] = list
    return list
  }
  const bounds = [-Infinity, ...levels, Infinity]
  const ringId = [], ringF = [], poly = []
  const deferred = []
  const { v: W, e: WE, p: WP, fixed: WF } = wall
  for (let t = 0; t < wall.count; t++) {
    const a0 = W[t * 3], a1 = W[t * 3 + 1], a2 = W[t * 3 + 2]
    if (WF[t]) {
      deferred.push(t)
      continue
    }
    // Entirely in one cell and farther from its border than the joint: no cut (most triangles).
    const oneCell = K[a0] === K[a1] && K[a1] === K[a2]
    if (oneCell && E[a0] >= outside && E[a1] >= outside && E[a2] >= outside) {
      tris.push(a0, a1, a2)
      continue
    }
    const lo = Math.min(K[a0], K[a1], K[a2]), hi = Math.max(K[a0], K[a1], K[a2])
    // Three cells only take up points; so do two if a corner's distance is not the one to their shared
    // border (another border is nearer, the triangle does not measure linearly).
    if (!oneCell) {
      let skip = false
      for (const c of [a0, a1, a2]) {
        if ((K[c] !== lo && K[c] !== hi) || Math.abs(Math.abs(across(lo, hi, U[a0], near(U[c], U[a0]), Z[c])) - E[c]) > 1e-6) skip = true
      }
      if (skip) {
        deferred.push(t)
        continue
      }
    }
    let n = 0
    for (let k = 0; k < 3; k++) {
      const a = W[t * 3 + k], b = W[t * 3 + ((k + 1) % 3)]
      const sa = oneCell || K[a] === lo ? 1 : -1
      ringId[n] = a
      ringF[n++] = sa * E[a]
      const k2 = (k + 1) % 3
      const list = pointsOn(WE[t * 3 + k], a, b, WP[t * 6 + k * 2], WP[t * 6 + k * 2 + 1], WP[t * 6 + k2 * 2], WP[t * 6 + k2 * 2 + 1], true)
      const m = list.ids.length
      if (!m) continue
      const sg = list.signed ? 1 : sa
      const forward = list.lo === a
      for (let i = 0; i < m; i++) {
        const q = forward ? i : m - 1 - i
        ringId[n] = list.ids[q]
        ringF[n++] = sg * list.fs[q]
      }
    }
    if (n === 3) {
      tris.push(a0, a1, a2)
      continue
    }
    // Per strip between two lines: the boundary points inside it, in their order - a convex polygon.
    let fMin = Infinity, fMax = -Infinity
    for (let i = 0; i < n; i++) {
      if (ringF[i] < fMin) fMin = ringF[i]
      if (ringF[i] > fMax) fMax = ringF[i]
    }
    for (let sl = 0; sl + 1 < bounds.length; sl++) {
      const min = bounds[sl] - eps, max = bounds[sl + 1] + eps
      if (max < fMin || min > fMax) continue
      let m = 0
      for (let i = 0; i < n; i++) if (ringF[i] >= min && ringF[i] <= max) poly[m++] = ringId[i]
      for (let k = 1; k + 1 < m; k++) tris.push(poly[0], poly[k], poly[k + 1])
    }
  }
  for (const t of deferred) {
    const v = [W[t * 3], W[t * 3 + 1], W[t * 3 + 2]]
    const on = [0, 1, 2].map((k) => {
      const list = lists[WE[t * 3 + k]] ?? NONE
      return list.lo === v[k] ? list.ids : [...list.ids].reverse()
    })
    const used = on.filter((ids) => ids.length).length
    if (!used) {
      tris.push(v[0], v[1], v[2])
      continue
    }
    const ring = []
    for (let k = 0; k < 3; k++) ring.push(v[k], ...on[k])
    if (used === 1) {
      // A fan from the corner opposite the edge with points: no triangle lies on a line.
      const edge = on.findIndex((ids) => ids.length)
      const apex = ring.indexOf(v[(edge + 2) % 3])
      for (let k = 1; k + 1 < ring.length; k++) tris.push(ring[apex], ring[(apex + k) % ring.length], ring[(apex + k + 1) % ring.length])
    } else {
      // Several edges with points: one point in the middle, fanned out all round.
      const mid = point((WP[t * 6] + WP[t * 6 + 2] + WP[t * 6 + 4]) / 3, (WP[t * 6 + 1] + WP[t * 6 + 3] + WP[t * 6 + 5]) / 3)
      for (let k = 0; k < ring.length; k++) tris.push(mid, ring[k], ring[(k + 1) % ring.length])
    }
  }
}

/** Largest depth the effect reaches (for the inner wall). */
function effectDepth(p, ribsActive) {
  if (p.effect === 'rillen') return ribsActive ? p.ribDepth : 0
  if (p.effect === 'streifen') return p.stripeDepth
  if (p.effect === 'voronoi') return p.voronoiDepth
  if (isReliefPattern(p.effect)) return reliefIsEmpty(p) ? 0 : p.reliefDepth
  return 0
}

/** Pitch and depth of the thread (mm): flanks at 45 degrees (prints without supports), at most 1.5 mm deep. */
export function threadSize(p) {
  return { pitch: p.threadPitch, depth: Math.min(1.5, 0.3 * p.threadPitch) }
}

/**
 * Thread profile over one pitch (u 0..1): 0 = thread crest (material), 1 = root (the groove). A trapezoid with
 * flanks at 45 degrees: each flank takes as much of the pitch as the thread is deep.
 */
export function threadProfile(u, p) {
  const { pitch, depth } = threadSize(p)
  const f = depth / pitch
  const flat = (1 - 2 * f) / 2
  const x = u - Math.floor(u)
  if (x < flat) return 0
  if (x < flat + f) return (x - flat) / f
  if (x < 2 * flat + f) return 1
  return 1 - (x - 2 * flat - f) / f
}

/**
 * Lid zone in the inner wall (hollow vase only, snap and screw lids only): where the groove or thread
 * sits. Right-hand thread: turned clockwise (seen from above), the lid goes down - phase
 * u = z / pitch - angle / 2 pi. Run-in and run-out half a pitch each (depth from 0 to full).
 */
export function lidZone(p, floorTop) {
  if (p.body !== 'hohl' || p.lamp !== 'keine' || p.insertMode === 'stecker' || p.insertMode === 'roehrchen') return null
  const H = p.height
  const floor = Math.max(0, floorTop ?? ((p.footHeight ?? 0) + (p.bottom ?? 0)))
  const room = H - floor - 1
  if (room < 2) return null
  const L = Math.min(p.lidDepth, room)
  if (p.lidMode === 'schnapp') {
    if (L < 2.8) return null
    // Groove 3 mm above the lower end of the lip, 0.5 mm deep, 2.8 mm high (flat flanks, prints without supports).
    const zc = Math.max(floor + 1 + 1.4, H - L + Math.min(3, Math.max(L * 0.5, L - 2)))
    return { kind: 'schnapp', z0: zc - 1.4, z1: zc + 1.4, zc, half: 1.4, depth: 0.5, snap: 0.3 }
  }
  if (p.lidMode === 'schraube') {
    const { pitch, depth } = threadSize(p)
    return { kind: 'schraube', z0: H - L, z1: H, pitch, depth }
  }
  return null
}

/** Depth of the thread groove (0..1) at angle and height, with run-in and run-out at the ends of the zone. */
export function threadDepthAt(theta, z, zone, p) {
  if (z < zone.z0 || z > zone.z1) return 0
  const ramp = zone.pitch / 2
  const fade = Math.min(1, (z - zone.z0) / ramp, (zone.z1 - z) / ramp)
  return fade * threadProfile(z / zone.pitch - theta / (2 * Math.PI), p)
}

/**
 * Where the rotation stands at height z (0 at the bottom, 1 at the top): by the height z / H, or by the arc length
 * of the body shape (contour, like a sweep in SolidCraft) - a table of 1024 steps, linear in between.
 */
export function twistParameter(p, R, H) {
  if (p.twistAlong !== 'kontur') return (z) => z / H
  const N = 1024
  const s = new Float64Array(N + 1)
  let prev = R(0)
  for (let k = 1; k <= N; k++) {
    const r = R((k / N) * H)
    s[k] = s[k - 1] + Math.hypot(H / N, r - prev)
    prev = r
  }
  const total = s[N] || 1
  return (z) => {
    const x = clamp(z / H, 0, 1) * N
    const k = Math.min(N - 1, Math.floor(x))
    return (s[k] + (s[k + 1] - s[k]) * (x - k)) / total
  }
}

/**
 * Shape of the vase without the surface effect, for the bottom, accessories and inserts: radius per
 * angle and height (mm), rotation, cross-section. `outerAt(theta, z)` is the outer wall.
 */
export function vaseShape(input, floorTop) {
  const p = normalizeParams(input)
  const profilePts = bodyProfilePoints(p)
  const profileMax = Math.max(...profilePts.map((pt) => pt[1]))
  const radiusAt = profileFunction(profilePts)
  const maxR = p.diameter / 2
  const H = p.height
  // Rotation of the cross-section at height t (0..1): twist plus sway, or the twist curve. Patterns turn along with it.
  const rotation = rotationFunction(p)
  const first = sectionTable(p)
  // Cross-section transition: radius per angle mixed from both cross-sections. Both are star-shaped
  // (one ray per angle), so there is no matching of points and no twisting.
  const second = p.section2 !== 'keiner' ? sectionTable(secondSectionParams(p)) : null
  const section = second
    ? { table: first.table, at: first.at, starShaped: first.starShaped && second.starShaped, valid: first.valid && second.valid, min: Math.min(first.min, second.min), mean: Math.max(first.mean, second.mean) }
    : first
  // What depends on the height alone is remembered for the height asked last (perHeight): the wall is built and
  // checked a row at a time.
  const rawR = (z) => (maxR * Math.max(0.02, radiusAt(clamp(z / H, 0, 1)))) / profileMax
  const R = perHeight(rawR)
  const twistT = twistParameter(p, R, H)
  const turnedAt = perHeight((z) => rotation(twistT(z)))
  const blendAt = perHeight((z) => sectionBlend(z, p))
  const zoneWeightAt = perHeight((z) => sectionZoneWeight(z, p))
  // Outside the height range the cross-section turns into a circle (mean radius,
  // at the tips = 1 or at the troughs = smallest table value) - during a transition mixed like the cross-section.
  const roundOf = (s) => ({ mitte: s.mean, spitzen: 1, grund: s.min })[p.sectionOutside]
  const freeSectionAt = (theta, z) => {
    const th = theta - turnedAt(z)
    const b = second ? blendAt(z) : 0
    const v = b <= 0 ? first.at(th) : b >= 1 ? second.at(th) : first.at(th) + (second.at(th) - first.at(th)) * b
    const w = zoneWeightAt(z)
    if (w >= 1) return v
    const roundTo = b <= 0 ? roundOf(first) : roundOf(first) + (roundOf(second) - roundOf(first)) * b
    return roundTo + (v - roundTo) * w
  }
  // A pot for the wall: its back (towards +y) is cut flat, `WALL_RAIL.flat` in from its hindmost point, so it hangs
  // close to the wall and the rail has a plane to stand on. Whatever follows - inner wall, bottom, saucer - goes by
  // the cut outline. `plainAt` is 0 where the rail meets the wall (no pattern under it) and 1 elsewhere.
  let wall = null
  let sectionAt = freeSectionAt
  if (p.wallMount === 'schiene' && p.body === 'hohl' && p.lamp === 'keine' && p.effect !== 'lowpoly') {
    let back = 0
    for (let i = 0; i <= 48; i++) {
      const z = (H * i) / 48
      for (let k = 1; k < 48; k++) {
        const th = (Math.PI * k) / 48
        back = Math.max(back, R(z) * freeSectionAt(th, z) * Math.sin(th))
      }
    }
    const flat = back - WALL_RAIL.flat
    if (back >= 22 && H >= 50) {
      sectionAt = (theta, z) => {
        const v = freeSectionAt(theta, z)
        const s = Math.sin(theta)
        if (s <= 0) return v
        const cut = flat / (s * R(z))
        return cut < v ? cut : v
      }
      // The rail: about half the pot's height long, its lowest part a wedge (45 degrees). It sits where the pot's back
      // lies nearest the flat over that length - under the rim for a pot, at the belly for a bellied vase.
      const length = Math.min(clamp(0.45 * H, 40, 90), H - 10)
      const highest = H - Math.max(8, 0.1 * H)
      const gapAt = (z) => flat - R(z) * sectionAt(Math.PI / 2, z)
      let top = highest, least = Infinity
      for (let k = 0; highest - k * 0.02 * H - length >= 2; k++) {
        const t = highest - k * 0.02 * H
        let gap = 0
        for (let i = 0; i <= 12; i++) gap += gapAt(t - (length * i) / 12) / 13
        // (Among places that hold as well, the higher one.)
        if (gap + 0.03 * (highest - t) < least - 1e-9) {
          least = gap + 0.03 * (highest - t)
          top = t
        }
      }
      const bottom = Math.max(2, top - length)
      // How far the pot's back stays behind the flat along the rail: the rail reaches down that much further.
      let drop = 0
      for (let i = 0; i <= 24; i++) {
        const z = bottom + ((top - bottom) * i) / 24
        drop = Math.max(drop, flat - R(z) * sectionAt(Math.PI / 2, z))
      }
      const low = Math.max(0, bottom - drop - 3), high = top + 3, half = WALL_RAIL.head + 3
      const plainAt = (theta, z, base) => {
        if (z <= low - 2.5 || z >= high + 2.5 || Math.sin(theta) <= 0) return 1
        const x = Math.abs(base * Math.cos(theta))
        if (x >= half + 2.5) return 1
        const d = Math.max(0, x - half, low - z, z - high) / 2.5
        return d >= 1 ? 1 : d * d * (3 - 2 * d)
      }
      wall = { back, flat, top, bottom, plainAt }
    }
  }
  const outerAt = (theta, z) => R(z) * sectionAt(theta, z)
  /** Corner (row i, column j) of the facets, exactly as buildVase places it. */
  const lowpolyVertex = (i, j) => {
    const seg = p.lowpolyAround, rows = p.lowpolyRows
    const jj = ((j % seg) + seg) % seg
    let theta = (2 * Math.PI * jj) / seg
    let z = (H * i) / rows
    if (p.lowpolyJitter > 0) {
      theta += (hash2(jj, i, p.lowpolySeed) - 0.5) * p.lowpolyJitter * ((2 * Math.PI) / seg)
      if (i > 0 && i < rows) z += (hash2(jj, i, p.lowpolySeed + 31) - 0.5) * p.lowpolyJitter * (H / rows)
    }
    return { theta, z, r: R(z) * sectionAt(theta, z) }
  }
  /** Smallest radius of the outer wall at height z (over all angles). */
  const minOuterAt = (z) => R(z) * section.min
  // Inner wall (hollow vase): distance `wall` perpendicular to the surface behind the deepest point of the
  // effect; round = a circle through the narrowest place of the cross-section.
  const ribsActive = p.effect === 'rillen' && p.ribCount > 0 && p.ribDepth > 0
  const lowpoly = p.effect === 'lowpoly'
  const maxDepth = effectDepth(p, ribsActive)
  // Facets: every point of a facet lies inward of the smallest nearby corner by at most half the angle of a
  // (shifted) column - the inner wall stays below that.
  const lowpolyFloorAt = (theta, z) => {
    const seg = p.lowpolyAround, rows = p.lowpolyRows
    const jc = Math.floor((((theta / (2 * Math.PI)) % 1) + 1) % 1 * seg)
    const ic = Math.floor((Math.min(H, Math.max(0, z)) / H) * rows)
    let m = Infinity
    for (let j = jc - 1; j <= jc + 2; j++) for (let i = Math.max(0, ic - 1); i <= Math.min(rows, ic + 2); i++) m = Math.min(m, lowpolyVertex(i, j).r)
    return m * Math.cos(Math.min(1.4, ((1 + p.lowpolyJitter) * Math.PI) / seg))
  }
  // Bottom rim with facets: the polygon of the lowest corners, exactly.
  const lowpolyRim = lowpoly ? Array.from({ length: p.lowpolyAround }, (_, j) => { const v = lowpolyVertex(0, j); return [v.r * Math.cos(v.theta), v.r * Math.sin(v.theta)] }) : null
  const lowpolyRimEdges = lowpoly ? lowpolyRim.map((_, i) => i) : null
  const lowpolyRimFlat = lowpoly ? flatOutline(lowpolyRim) : null
  const slopeZ = (z) => (rawR(Math.min(H, z + 0.5)) - rawR(Math.max(0, z - 0.5))) / (Math.min(H, z + 0.5) - Math.max(0, z - 0.5))
  const tiltZAt = perHeight((z) => Math.sqrt(1 + slopeZ(z) ** 2))
  const dAngle = (2 * Math.PI) / TABLE_SIZE
  // (A pot for the wall has a flat back: its inner wall follows the outline, a round one would come through it.)
  const roundInner = p.innerShape === 'rund' && !lowpoly && !wall
  const innerSection = Math.max(0.02, section.min * 0.999)
  const capInner = (theta, z, r) => {
    const outer = outerAt(theta, z)
    const limit = outer > 0.45 ? outer - 0.4 : outer * 0.5
    return Math.min(limit, Math.max(Math.min(0.5, limit), r))
  }
  const baseInnerAt = (theta, z) => {
    const tiltZ = tiltZAt(z)
    const zoneDepth = maxDepth * (lowpoly ? 0 : zoneMask(z, p))
    const sec = roundInner ? innerSection : sectionAt(theta, z)
    // Tilt of the cross-section: measure the wall perpendicular to the contour, not only radially.
    const ds = roundInner ? 0 : (sectionAt(theta + dAngle, z) - sectionAt(theta - dAngle, z)) / (2 * dAngle)
    const tiltTheta = Math.sqrt(1 + (ds / Math.max(sec, 1e-6)) ** 2)
    const base = lowpoly ? lowpolyFloorAt(theta, z) : R(z) * sec
    return capInner(theta, z, base - Math.min(zoneDepth, base / 3) - p.wall * Math.min(3, tiltZ * tiltTheta))
  }
  // Lid: groove for the snap lid, or internal thread for the screw lid, below the rim. The
  // thread needs a round neck: there the narrowest place of the inner wall, below it a transition
  // at 45 degrees (no overhang inside).
  const lid = lidZone(p, floorTop)
  let neck = 0
  let threadFits = true
  let threadThin = Infinity
  if (lid?.kind === 'schraube') {
    neck = Infinity
    let minOuterNeck = Infinity
    for (let i = 0; i <= 16; i++) {
      const z = lid.z0 + ((H - lid.z0) * i) / 16
      for (let k = 0; k < 720; k++) {
        const th = (2 * Math.PI * k) / 720
        neck = Math.min(neck, baseInnerAt(th, z))
        minOuterNeck = Math.min(minOuterNeck, outerAt(th, z))
      }
    }
    threadThin = minOuterNeck - (neck + lid.depth)
    if (threadThin < 0.4) threadFits = false
  }
  const innerAt = !lid || (lid.kind === 'schraube' && !threadFits) ? baseInnerAt : lid.kind === 'schnapp'
    ? (theta, z) => {
      const d = Math.abs(z - lid.zc) / lid.half
      return capInner(theta, z, baseInnerAt(theta, z) + (d >= 1 ? 0 : lid.depth * (1 - d)))
    }
    : (theta, z) => {
      const r = z < lid.z0 ? Math.min(baseInnerAt(theta, z), neck + (lid.z0 - z)) : neck + lid.depth * threadDepthAt(theta, z, lid, p)
      return capInner(theta, z, r)
    }
  /** Outer rim of the bottom (with facets, the polygon of the lowest corners). */
  const rimAt = (theta) => (lowpoly ? castMax(lowpolyRimFlat, lowpolyRimEdges, theta) || outerAt(theta, 0) * 0.5 : outerAt(theta, 0))
  /** How far from the axis it is `depth` mm behind the outline, measured straight through the wall. */
  const behind = (theta, z, depth) => {
    const sec = sectionAt(theta, z)
    const ds = (sectionAt(theta + dAngle, z) - sectionAt(theta - dAngle, z)) / (2 * dAngle)
    return R(z) * sec - depth * Math.min(3, tiltZAt(z) * Math.sqrt(1 + (ds / Math.max(sec, 1e-6)) ** 2))
  }
  /** The inner wall where the wall is `thickness` mm thick and carries no pattern. */
  const innerBehind = (theta, z, thickness) => capInner(theta, z, behind(theta, z, thickness))
  return { p, H, maxR, R, rotation, twistT, turnedAt, behind, innerBehind, section, sectionAt, outerAt, minOuterAt, innerAt, baseInnerAt, rimAt, lowpolyVertex, lid, neck, threadFits, threadThin, wall }
}

/** Does a circle (cx, cy, r) with a margin of `margin` lie entirely inside the rim `radiusAt(angle)`? */
function circleFits(h, radiusAt, margin) {
  for (let k = 0; k < 96; k++) {
    const a = (2 * Math.PI * k) / 96
    const x = h.cx + (h.r + margin) * Math.cos(a), y = h.cy + (h.r + margin) * Math.sin(a)
    if (Math.hypot(x, y) > radiusAt(Math.atan2(y, x)) * 0.97) return false
  }
  // Sharp notches in the rim (arches, corners) can reach into the circle between two sample points:
  // sample the rim itself densely, within the circle's angle range.
  const d = Math.hypot(h.cx, h.cy)
  const need = h.r + margin
  const span = d > need ? Math.asin(Math.min(1, need / d)) + 0.05 : Math.PI
  const a0 = Math.atan2(h.cy, h.cx)
  for (let k = 0; k <= 720; k++) {
    const a = a0 - span + (2 * span * k) / 720
    const r = radiusAt(a)
    if (Math.hypot(r * Math.cos(a) - h.cx, r * Math.sin(a) - h.cy) < need) return false
  }
  return true
}
const apart = (a, b, gap) => Math.hypot(a.cx - b.cx, a.cy - b.cy) >= a.r + b.r + gap
const fmtMm = (v) => (Math.round(v * 10) / 10).toLocaleString('de-DE')

/** Peg of a plug-in leg: radius and length (mm) from the thickness of the leg. */
export function legPeg(p) {
  const r = clamp(p.legDiameter * 0.25, 2.5, 6)
  return { r, length: clamp(r * 2.4, 5, 12) }
}

/**
 * Whether the bulb a lampshade is checked against has room in it. The bulb is taken as a round head of its widest
 * diameter on a neck, screwed into a socket on the shade's plate: a hanging shade is held near the socket's mouth, so
 * the bulb's glass starts just inside; a socket that stands in the shade (standing, or in a base) lifts it by its own
 * height. Notes where the glass comes nearer to the wall than BULB_GAP, does not fit, or reaches out of the shade.
 */
function bulbNotes(p, shape, lamp, plate) {
  if (p.lampBulb === 'keine') return []
  const socketed = lamp === 'haengend' || lamp === 'stehend' || (lamp === 'sockel' && p.lampBaseLight === 'fassung')
  if (!socketed) return []
  const small = p.lampSocket === 'e14'
  // The cap sits in the socket; the socket stands this far into the shade.
  const cap = small ? 20 : 27
  const start = (lamp === 'sockel' ? 0 : plate) + (lamp === 'haengend' ? 15 : small ? 45 : 55)
  const length = Math.max(10, p.lampBulbLength - cap)
  const R = p.lampBulbDiameter / 2
  const neck = Math.min(R, small ? 9 : 14)
  const centre = start + Math.max(R, length - R)
  const end = start + length
  const bulbAt = (z) => {
    const dz = z - centre
    if (Math.abs(dz) <= R && dz >= -0.6 * R) return Math.sqrt(R * R - dz * dz)
    // The neck widens from the socket to the head.
    const from = centre - 0.6 * R
    return z >= from ? 0 : neck + ((0.8 * R - neck) * Math.max(0, z - start)) / Math.max(1e-6, from - start)
  }
  const insideAt = p.body === 'hohl' ? shape.innerAt : (a, z) => shape.outerAt(a, z) - p.lineWidth
  let gap = Infinity
  const top = Math.min(end, p.height)
  for (let k = 0; k <= 60; k++) {
    const z = start + ((top - start) * k) / 60
    let inner = Infinity
    for (let j = 0; j < 24; j++) inner = Math.min(inner, insideAt((2 * Math.PI * j) / 24, z))
    gap = Math.min(gap, inner - bulbAt(z))
  }
  // Photos in the wall make it thicker towards the inside.
  if (p.photoWall && p.body === 'hohl' && p.cutout === 'keine' && p.effect !== 'lowpoly') gap -= Math.max(0, (p.photoWall.thickest ?? 0) - p.wall)
  const notes = []
  if (!(start < p.height)) return notes
  if (gap < 0) notes.push(`Die Birne (Ø ${fmtMm(p.lampBulbDiameter)} mm) passt nicht in den Schirm – an der engsten Stelle fehlen ${fmtMm(Math.ceil(-gap))} mm.`)
  else if (gap < BULB_GAP) notes.push(`Die Birne (Ø ${fmtMm(p.lampBulbDiameter)} mm) kommt der Wand bis auf ${fmtMm(Math.floor(gap))} mm nahe – etwa 15 bis 20 mm Abstand lassen: den Schirm breiter oder die Birne kleiner wählen.`)
  if (end > p.height + 1) notes.push(`Die Birne ragt etwa ${fmtMm(Math.round(end - p.height))} mm aus dem Schirm heraus – den Schirm höher oder die Birne kürzer wählen.`)
  return notes
}

/**
 * The openings between the spokes of a lampshade's carrier: the plate that holds the socket, as a ring round the hole
 * (`lampRing` wide) and `lampSpokes` spokes with parallel sides (`lampSpokeWidth` wide) out to a rim along the wall.
 * `floorAt(angle)` is how far the plate reaches. Each opening is { points } (counter-clockwise, for capWithHoles) with
 * a middle and a radius for whoever asks where it lies; none where ring, spokes and rim leave no room.
 */
function windowsFit(windows, floorAt, margin = 0.5) {
  for (const win of windows) {
    const pts = win.points
    if (pts.length < 3 || signedArea2(pts) <= 1e-6) return false
    for (let i = 0; i < pts.length; i++) {
      const p0 = pts[i], p1 = pts[(i + 1) % pts.length]
      const a0 = Math.atan2(p0[1], p0[0]), a1 = Math.atan2(p1[1], p1[0])
      let da = a1 - a0
      if (da > Math.PI) da -= 2 * Math.PI
      else if (da < -Math.PI) da += 2 * Math.PI
      const steps = Math.min(64, Math.max(4, Math.ceil(Math.abs(da) / ((2 * Math.PI) / 720))))
      for (let s = 0; s <= steps; s++) {
        const t = s / steps
        const x = p0[0] + (p1[0] - p0[0]) * t
        const y = p0[1] + (p1[1] - p0[1]) * t
        if (Math.hypot(x, y) > floorAt(Math.atan2(y, x)) - margin) return false
      }
    }
  }
  return true
}

function spokeWindows(p, floorAt, refine = Boolean(p.vaseV2)) {
  const n = p.lampSpokes
  const inner = p.lampHole / 2 + p.lampRing
  // The plate's rim along the wall, so every spoke ends in the plate and not in the wall's corner.
  const rim = 2.4
  const half = Math.min(p.lampSpokeWidth / 2, inner * 0.8)
  const build = (dense, edgeRim) => {
    const outerAt = (a) => floorAt(a) - edgeRim
    const windows = []
    for (let k = 0; k < n; k++) {
      // Spokes at a0 and a1, the opening between them; the first spoke points to the back (+y), so with two or four
      // spokes they stand square to the front.
      const a0 = Math.PI / 2 + (2 * Math.PI * k) / n, a1 = a0 + (2 * Math.PI) / n
      const from = (r) => a0 + Math.asin(Math.min(0.95, half / r)), to = (r) => a1 - Math.asin(Math.min(0.95, half / r))
      const innerFrom = from(inner), innerTo = to(inner)
      let outerFrom = from(Math.max(inner, outerAt(a0))), outerTo = to(Math.max(inner, outerAt(a1)))
      if (dense) {
        const reachAlong = (side, spoke) => {
          const aInner = side(inner)
          if (outerAt(aInner) <= inner) return inner
          let rHi = outerAt(aInner)
          for (let s = 1; s <= 16; s++) {
            const a = aInner + ((spoke - aInner) * s) / 16
            rHi = Math.max(rHi, outerAt(a))
          }
          if (rHi <= inner) return inner
          const steps = 64
          let lo = inner, hi = rHi, crossed = false
          for (let s = 1; s <= steps; s++) {
            const r = inner + ((rHi - inner) * s) / steps
            if (r > outerAt(side(r))) {
              hi = r
              crossed = true
              break
            }
            lo = r
          }
          if (!crossed) return hi
          for (let it = 0; it < 12; it++) {
            const mid = (lo + hi) * 0.5
            if (mid > outerAt(side(mid))) hi = mid
            else lo = mid
          }
          return lo
        }
        const rStart = reachAlong(from, a0), rEnd = reachAlong(to, a1)
        if (rStart <= inner || rEnd <= inner) return []
        outerFrom = from(rStart)
        outerTo = to(rEnd)
      }
      if (innerTo - innerFrom < 0.2 || outerTo - outerFrom < 0.2) return []
      const points = []
      let least = Infinity, widest = 0, sx = 0, sy = 0
      const baseOuterSteps = Math.min(48, Math.max(8, Math.ceil(((outerTo - outerFrom) * outerAt((a0 + a1) / 2)) / 3)))
      const outerSteps = dense
        ? Math.min(360, Math.max(baseOuterSteps, Math.ceil(((outerTo - outerFrom) / (2 * Math.PI)) * Math.max(720, (p.sectionWaves || 0) * 24))))
        : baseOuterSteps
      for (let i = 0; i <= outerSteps; i++) {
        const a = outerFrom + ((outerTo - outerFrom) * i) / outerSteps
        const r = outerAt(a)
        least = Math.min(least, r)
        widest = Math.max(widest, r)
        points.push([r * Math.cos(a), r * Math.sin(a)])
      }
      // Room for an opening worth the name: 4 mm between ring and rim at least (dense sampling allows narrow wave cusps down to 1.5 mm).
      if (dense ? (least - inner < 1.5 || widest - inner < 4) : least - inner < 4) return []
      const innerSteps = Math.min(32, Math.max(6, Math.ceil(((innerTo - innerFrom) * inner) / 3)))
      for (let i = innerSteps; i >= 0; i--) {
        const a = innerFrom + ((innerTo - innerFrom) * i) / innerSteps
        points.push([inner * Math.cos(a), inner * Math.sin(a)])
      }
      for (const [x, y] of points) {
        sx += x / points.length
        sy += y / points.length
      }
      windows.push({ points, cx: sx, cy: sy, r: (least - inner) / 2, window: true })
    }
    return windows
  }
  const primary = build(false, rim)
  if (!refine || !primary.length || windowsFit(primary, floorAt, 0.5)) return primary
  const refined = build(true, rim)
  if (refined.length && windowsFit(refined, floorAt, 0.5)) return refined
  const inset = build(true, rim + 0.5)
  if (inset.length && windowsFit(inset, floorAt, 0.5)) return inset
  return []
}

/**
 * A bowl docked under the pot (saucer 'andock'): its measures, the same for the pot's bottom and for the bowl
 * (vase-parts.mjs). The bowl carries on the pot's bottom outline downwards: its wall is an arc, upright at the rim and
 * at 45 degrees where it meets the table, so it prints without supports. Three bosses stand in it and carry the pot,
 * 1.2 mm above the bowl's rim (a shadow gap, and the water can dry off). On each boss a pin, or a pocket for a magnet;
 * the pot's bottom has the recess for it. Null where the bottom is too small for the three bosses.
 */
export function dockLayout(p, rimAt) {
  const magnet = p.saucerHold === 'magnet'
  const height = p.saucerHeight
  const gap = 1.2, floor = 2
  const body = height - gap
  let narrowest = Infinity
  for (let k = 0; k < 180; k++) narrowest = Math.min(narrowest, rimAt((2 * Math.PI * k) / 180))
  // The arc: a quarter-eighth of a circle; drawn in by less where the bottom is small (the wall is steeper then).
  const rho = body / Math.SQRT1_2
  const share = Math.min(1, (0.4 * narrowest) / (rho * (1 - Math.SQRT1_2)))
  const insetAt = (h) => {
    const d = clamp((body - h) / rho, 0, 1)
    return share * rho * (1 - Math.sqrt(1 - d * d))
  }
  const pin = magnet ? { r: p.magnetDiameter / 2 + 0.1, depth: p.magnetHeight + 0.2 } : { r: 2.5 + p.fitClearance, depth: 3 }
  const bossR = magnet ? p.magnetDiameter / 2 + 1.8 : 4.5
  const points = []
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (2 * Math.PI * i) / 3
    let room = Infinity
    for (let s = -6; s <= 6; s++) room = Math.min(room, rimAt(a + s * 0.05) * Math.cos(s * 0.05))
    const r = room - insetAt(floor) - p.saucerWall * 1.42 - 0.8 - bossR
    if (r < bossR + 2.5) return null
    points.push({ a, cx: r * Math.cos(a), cy: r * Math.sin(a) })
  }
  return { magnet, height, gap, floor, body, wall: p.saucerWall, insetAt, bossR, pin, points }
}

/**
 * Where things sit in the bottom (mm, middle of the vase = 0): drain holes (through the bottom),
 * sockets for plug-in legs and recesses for rubber feet (from below, blind), plus the bottom
 * thickness they need and notes for the page. Everything fits into the bottom; what does not fit becomes
 * fewer or moves inwards - and is listed in `notes`.
 */
export function floorLayout(input, { refineSpokeWindows = false } = {}) {
  let shape = vaseShape(input)
  const p = shape.p
  const notes = []
  const hollow = p.body === 'hohl'
  // Lamp over an LED puck, or a bottom of 0 mm without a lamp: no bottom and no foot, open below.
  // A solid body (for the slicer's vase mode) can be a shade, too, where the shade needs no plate of its own: over an
  // LED puck or on a base. It is printed with no bottom layers, so it is open below; the body stays the solid the
  // slicer asks for.
  const vaseModeShade = !hollow && (p.lamp === 'puck' || p.lamp === 'sockel' || p.lamp === 'wand')
  const lamp = hollow || vaseModeShade ? p.lamp : 'keine'
  if (!hollow && p.lamp !== 'keine' && !vaseModeShade) notes.push('Ein Lampenschirm braucht eine hohle Vase (Bauart „Hohl mit Wand“).')
  if (vaseModeShade) notes.push('Lampenschirm im Vasenmodus: im Slicer 0 Bodenschichten einstellen, dann ist der Schirm unten offen.')
  // (A shade on a base is open below as well: it stands on the base's seat.)
  const open = hollow && (lamp === 'puck' || lamp === 'sockel' || lamp === 'wand' || (lamp === 'keine' && p.bottom === 0))
  const foot = hollow && !open ? Math.min(p.footHeight, p.height * 0.4) : 0
  const blind = []
  // Why drain holes are left out, also kept in `notes` (see below).
  const drainNotes = []
  // The hole for the lamp socket is made further down: sockets and recesses keep off it from the start.
  const socketHole = lamp === 'haengend' || lamp === 'stehend' ? { cx: 0, cy: 0, r: p.lampHole / 2 } : null
  const offSocket = (c) => !socketHole || apart(socketHole, c, 2)
  // A bowl docked under the pot takes the bottom for itself, so it is known before the recesses for feet.
  const dockable = p.saucerMode === 'andock' && hollow && lamp === 'keine' && !open && foot === 0 && p.legMode === 'keine' ? dockLayout(p, shape.rimAt) : null
  // Plug-in legs: sockets only in a hollow bottom without a foot (in the slicer's vase mode the bottom is thin).
  const legs = []
  if (p.legMode !== 'keine') {
    for (let k = 0; k < p.legCount; k++) {
      const a = (2 * Math.PI * k) / p.legCount + Math.PI / p.legCount
      const legR = p.legDiameter / 2
      // Measure the rim across the whole contact area of the leg (with fins: the core, not the rib).
      const reach = (legR + 2) / Math.max(5, shape.outerAt(a, 0))
      let rim = Infinity
      for (let s = -4; s <= 4; s++) rim = Math.min(rim, shape.outerAt(a + (reach * s) / 4, 0))
      // The middle of the leg sits `legInset` in from the rim; the leg does not stick out over the rim.
      const r = Math.max(legR * 0.6, Math.min(rim * (1 - p.legInset), rim - legR * 0.85))
      legs.push({ angle: a, x: r * Math.cos(a), y: r * Math.sin(a), rim })
    }
  }
  const peg = legPeg(p)
  if (p.legMode === 'stecken') {
    if (!hollow) notes.push('Steckbeine brauchen eine hohle Vase: Im Slicer-Vasenmodus ist der Boden zu dünn für Buchsen. Ohne Buchsen gebaut.')
    else if (foot > 0) notes.push('Mit hohlem Fuß gibt es keine Buchsen für Steckbeine – dort besser einen Ständer nehmen.')
    else {
      let dropped = 0
      for (const leg of legs) {
        // If the socket does not fit into the bottom or runs into the next one, it moves inwards.
        let h = null
        for (let f = 1; f >= 0.3 && !h; f -= 0.1) {
          const c = { kind: 'buchse', cx: leg.x * f, cy: leg.y * f, r: peg.r + p.fitClearance, depth: peg.length + 0.6 }
          if (circleFits(c, shape.rimAt, 1.5) && offSocket(c) && blind.every((b) => apart(b, c, 2))) h = c
        }
        if (h) { blind.push(h); leg.x = h.cx; leg.y = h.cy; leg.socket = true } else { leg.socket = false; dropped++ }
      }
      if (dropped) notes.push(`${dropped === 1 ? 'Eine Buchse passt' : `${dropped} Buchsen passen`} nicht in den Boden – ${dropped === 1 ? 'dieses Bein entfällt' : 'diese Beine entfallen'}. Weniger oder dünnere Beine wählen.`)
    }
  }
  if (p.rubberFeet > 0 && p.legMode === 'keine' && foot === 0 && open) {
    notes.push(lamp === 'puck' ? 'Ohne Boden (über einem LED-Puck) gibt es keine Buchsen und Mulden.' : 'Ohne Boden gibt es keine Buchsen und Mulden.')
  } else if (p.rubberFeet > 0 && dockable) {
    notes.push('Mit angedockter Schale gibt es keine Mulden für Gummifüße.')
  } else if (p.rubberFeet > 0 && p.legMode === 'keine' && foot === 0) {
    // The recesses stand evenly round, the first at the start angle (Discussion #2440). On a set foot circle they all
    // sit at its radius; at 0 each one sits as near the rim as the bottom allows there, as before.
    const fr = p.rubberFootDiameter / 2 + p.fitClearance
    const set = p.rubberFootRingDiameter > 0
    const start = (p.rubberFootStartAngle * Math.PI) / 180
    const before = blind.length
    let tooClose = false, outside = false
    for (let k = 0; k < p.rubberFeet; k++) {
      const a = (2 * Math.PI * k) / p.rubberFeet + start
      let r = p.rubberFootRingDiameter / 2
      if (!set) {
        const reach = (fr + 2) / Math.max(5, shape.outerAt(a, 0))
        let rim = Infinity
        for (let s = -4; s <= 4; s++) rim = Math.min(rim, shape.rimAt(a + (reach * s) / 4))
        r = Math.max(0, rim - fr - Math.max(3, rim * 0.08))
      }
      const c = { kind: 'mulde', cx: r * Math.cos(a), cy: r * Math.sin(a), r: fr, depth: p.rubberFootDepth }
      if (!circleFits(c, shape.rimAt, 1.5)) { outside = true; continue }
      if (!offSocket(c)) continue
      if (!blind.every((b) => apart(b, c, 2))) { tooClose = true; continue }
      blind.push(c)
    }
    const made = blind.length - before
    if (made < p.rubberFeet) notes.push(`Nur ${made} Mulden für Gummifüße passen in den Boden.`)
    if (set && tooClose) notes.push(`Auf dem Fußkreis stehen die Mulden zu dicht – den Fußkreis größer oder weniger Mulden wählen (mindestens ${fmtMm(Math.ceil((2 * fr + 2) / Math.sin(Math.PI / p.rubberFeet)))} mm).`)
    if (set && outside) notes.push('Der Fußkreis reicht über den Boden hinaus – den Fußkreis kleiner wählen.')
    if (!hollow) notes.push('Mulden für Gummifüße: die Vase normal drucken, nicht im Slicer-Vasenmodus (dort ist der Boden nur wenige Schichten dick).')
  }
  // A bowl docked under the pot: three bosses in the bowl carry the pot; their pins (or the magnets) sit in recesses
  // in the pot's bottom.
  let dock = null
  if (p.saucerMode === 'andock' && hollow && lamp === 'keine') {
    if (open) notes.push('Ohne Boden gibt es keine angedockte Schale.')
    else if (foot > 0 || p.legMode !== 'keine') notes.push('Die angedockte Schale sitzt direkt unter dem Boden – ohne hohlen Fuß und ohne Beine. Dort einen Untersetzer wählen.')
    else {
      dock = dockable
      if (!dock) notes.push('Der Boden ist zu klein für eine angedockte Schale – die Schale niedriger oder den Topf unten breiter wählen.')
      else {
        for (const point of dock.points) blind.push({ kind: 'andock', cx: point.cx, cy: point.cy, r: dock.pin.r, depth: dock.pin.depth })
      }
    }
  }
  if (p.wallMount === 'schiene' && !shape.wall) {
    notes.push(!hollow || lamp !== 'keine' ? 'Die Wandschiene gibt es für einen hohlen Topf (kein Lampenschirm, nicht im Vasenmodus).'
      : p.effect === 'lowpoly' ? 'Mit Low Poly gibt es keine Wandschiene – ein anderes Muster wählen.'
        : 'Für die Wandschiene ist der Topf zu klein (mindestens 50 mm hoch und etwa 45 mm breit).')
  } else if (shape.wall) {
    if (p.legMode !== 'keine') notes.push('An der Wand braucht der Topf keine Beine.')
    if (p.saucerMode === 'schale' || p.saucerMode === 'versteckt') notes.push('An der Wand hängt ein loser Untersetzer nicht mit – die angedockte Schale mit Magneten wählen, oder ohne Ablauflöcher gießen.')
    else if (p.saucerMode === 'andock' && p.saucerHold !== 'magnet') notes.push('An der Wand hält die angedockte Schale nur mit Magneten – „Magnete“ wählen.')
    else if (p.saucerMode === 'keine' && p.drainHoles > 0) notes.push('An der Wand tropft Wasser aus den Ablauflöchern – die angedockte Schale mit Magneten wählen, oder die Löcher abschalten.')
  }
  if (open && (blind.length || legs.some((l) => l.socket))) {
    blind.length = 0
    for (const leg of legs) leg.socket = false
    notes.push(lamp === 'puck' ? 'Ohne Boden (über einem LED-Puck) gibt es keine Buchsen und Mulden.' : 'Ohne Boden gibt es keine Buchsen und Mulden.')
  }
  const deepest = Math.max(0, ...blind.map((b) => b.depth))
  let floor = p.bottom
  if (hollow && !open && deepest + 1.2 > floor) {
    floor = deepest + 1.2
    notes.push(`Boden auf ${floor.toFixed(1).replace('.', ',')} mm verstärkt, damit die Buchsen bzw. Mulden nicht durchgehen.`)
  }
  // Lampshade with a socket: bottom at least 2.5 mm, in the middle the hole for the socket.
  if (lamp === 'haengend' || lamp === 'stehend') {
    if (floor < 2.5) { floor = 2.5; notes.push('Boden auf 2,5 mm verstärkt – er trägt den Schirm an der Fassung.') }
  }
  if (open) floor = 0
  // Rebuild lid zone if floorLayout's clamped foot + thickened floor differs from raw footHeight + bottom.
  const actualFloorTop = foot + floor
  if (hollow && (p.lidMode === 'schnapp' || p.lidMode === 'schraube') && Math.abs(actualFloorTop - Math.max(0, (p.footHeight ?? 0) + (p.bottom ?? 0))) > 1e-6) {
    shape = vaseShape(input, actualFloorTop)
  }
  // Drain holes in the middle and on a ring; the inner floor slopes down towards them.
  const drains = []
  let slope = 0
  if (lamp === 'haengend' || lamp === 'stehend') {
    const hole = { cx: 0, cy: 0, r: p.lampHole / 2 }
    const floorAt = (a) => Math.min(shape.innerAt(a, foot + floor), foot > 0 ? shape.innerAt(a, foot) : shape.rimAt(a))
    if (circleFits(hole, floorAt, 1.5)) {
      drains.push(hole)
      // The shade carrier: the plate opened between its spokes.
      if (p.lampSpokes >= 2) {
        if (blind.length) notes.push('Mit Buchsen oder Mulden im Boden bleibt die Platte um die Fassung geschlossen (keine Streben).')
        else {
          const windows = spokeWindows(p, floorAt, Boolean(p.vaseV2 || refineSpokeWindows))
          if (windows.length) drains.push(...windows)
          else notes.push(`Für ${p.lampSpokes} Streben ist zwischen Fassungsring und Wand zu wenig Platz – die Platte bleibt geschlossen.`)
        }
      }
    } else notes.push(`Das Loch für die Fassung (Ø ${fmtMm(p.lampHole)} mm) passt nicht in den Boden – die Vase unten breiter machen.`)
    if (p.drainHoles > 0) notes.push('Beim Lampenschirm gibt es statt Ablauflöchern das Loch für die Fassung.')
    if (lamp === 'haengend') notes.push(`Hängend: Zum Aufhängen umdrehen – die Platte mit dem Loch (Ø ${fmtMm(p.lampHole)} mm) kommt oben auf die Fassung und wird vom Schirmring gehalten. Lochmaß an der eigenen Fassung nachmessen.`)
    else notes.push(`Stehend: Fassung im Bodenloch (Ø ${fmtMm(p.lampHole)} mm) mit dem Schirmring befestigen, das Kabel läuft durch den hohlen Fuß${p.lampNotch > 0 ? ' und den Schlitz' : ''}. Fuß so hoch wählen, dass der Fassungskörper darunter Platz hat – nachmessen.`)
  } else if (lamp === 'puck') {
    // At the bottom on the inside, the puck must fit in.
    let inner = Infinity
    for (let k = 0; k < 72; k++) inner = Math.min(inner, shape.innerAt((2 * Math.PI * k) / 72, 0))
    if (2 * inner < p.puckDiameter + 2) notes.push(`Der LED-Puck (Ø ${fmtMm(p.puckDiameter)} mm) passt nicht hinein – unten innen sind es nur Ø ${fmtMm(2 * inner)} mm.`)
    if (p.drainHoles > 0) notes.push('Ohne Boden (über einem LED-Puck) gibt es keine Ablauflöcher.')
  }
  if (lamp !== 'keine') notes.push('Nur LED-Leuchtmittel verwenden: PLA wird ab etwa 55 °C weich, PETG ab etwa 80 °C.')
  if (lamp === 'wand') notes.push(hollow
    ? 'Wandleuchte: die vordere Hälfte des Schirms, oben und unten offen. Die Rückplatte mit den Schraublöchern ist ein eigenes Teil (Zubehör); der Schirm wird aufgesteckt und geklebt, das Licht – etwa eine LED-Scheibe – sitzt auf der Platte.'
    : 'Wandleuchte im Vasenmodus: der Slicer druckt die flache Rückwand mit. Zum Aufhängen die Rückwand bohren oder kleben.')
  notes.push(...bulbNotes(p, shape, lamp, foot + floor))
  if (open && lamp === 'keine' && p.drainHoles > 0) notes.push('Ohne Boden gibt es keine Ablauflöcher.')
  else if (lamp === 'keine' && hollow && p.drainHoles > 0) {
    const r = p.drainDiameter / 2
    // A drain hole goes through both sides of the bottom: it must fit into the inner floor on top and into the
    // underside (the outer rim, or the wall of the hollow foot).
    const top = (a) => shape.innerAt(a, foot + floor)
    const under = foot > 0 ? (a) => shape.innerAt(a, foot) : shape.rimAt
    const floorAt = (a) => Math.min(top(a), under(a))
    const innerMin = Math.max(5, Math.min(...Array.from({ length: 36 }, (_, k) => floorAt((2 * Math.PI * k) / 36))))
    // The hole in the middle (with its own diameter), then the others on a ring (Discussion #2402). The ring's
    // diameter runs through the holes' middles; 0 lets the bottom's size choose it, as before.
    const center = p.drainCenter === 'ja'
    const middle = center ? { cx: 0, cy: 0, r: p.drainCenterDiameter / 2 } : null
    const ring = p.drainHoles - (center ? 1 : 0)
    const set = p.drainRingDiameter > 0
    const rr = set ? p.drainRingDiameter / 2 : ring === 1 && !center ? 0 : Math.max(r * 2 + 2, innerMin * 0.45, middle ? middle.r + r + 2 : 0)
    const start = (p.drainStartAngle * Math.PI) / 180
    const around = []
    for (let k = 0; k < ring; k++) {
      const a = (2 * Math.PI * k) / ring + start
      around.push({ cx: rr * Math.cos(a), cy: rr * Math.sin(a), r })
    }
    // Why holes are left out, each said once: the middle and the ring run into each other, the holes on the ring stand
    // too close, or the ring reaches beyond the bottom.
    // A hole that runs into a recess for a foot is left out as well (Discussion #2440): the recesses are placed first.
    let tooClose = false, overMiddle = false, outside = false, overFoot = false
    const clear = (c) => {
      const hit = blind.find((b) => !apart(b, c, 2))
      if (hit?.kind === 'mulde') overFoot = true
      return !hit
    }
    if (middle && circleFits(middle, floorAt, 1.2) && clear(middle)) drains.push(middle)
    for (const c of around) {
      if (!circleFits(c, floorAt, 1.2)) { outside = true; continue }
      if (drains.some((b) => b === middle && !apart(b, c, 2))) { overMiddle = true; continue }
      if (drains.some((b) => b !== middle && !apart(b, c, 2))) { tooClose = true; continue }
      if (clear(c)) drains.push(c)
    }
    if (drains.length < p.drainHoles) notes.push(drains.length ? `Nur ${drains.length} Ablauflöcher passen in den Boden.` : 'Kein Ablaufloch passt in den Boden – kleiner wählen.')
    // The reasons also come back on their own (Discussion #2402), so the editor can show them right at the hole rows
    // and not only in the print report further down. A ring that the bottom's size chooses can be too tight as well.
    if (set && overMiddle) drainNotes.push(`Die Löcher auf dem Lochkreis laufen in das Mittelloch – den Lochkreis mindestens ${fmtMm(Math.ceil(2 * (middle.r + r + 2)))} mm groß wählen.`)
    if (tooClose) drainNotes.push(`Auf dem Lochkreis stehen die Löcher zu dicht – den Lochkreis größer oder weniger Löcher wählen (mindestens ${fmtMm(Math.ceil((2 * r + 2) / Math.sin(Math.PI / Math.max(2, ring))))} mm).`)
    if (set && outside) drainNotes.push('Der Lochkreis reicht über den Boden hinaus – den Lochkreis kleiner wählen.')
    if (overFoot) drainNotes.push('Ein Ablaufloch läuft in eine Mulde für Gummifüße und entfällt – Lochkreis, Fußkreis oder einen der Startwinkel anders wählen.')
    notes.push(...drainNotes)
    slope = Math.min(p.floorSlope, Math.max(0, floor - 1.2))
    if (p.floorSlope > slope + 1e-9) notes.push(`Gefälle auf ${slope.toFixed(1).replace('.', ',')} mm begrenzt (Boden ${floor.toFixed(1).replace('.', ',')} mm).`)
  } else if (!hollow && p.drainHoles > 0) notes.push('Ablauflöcher gibt es nur bei einer hohlen Vase.')
  // Cable slot at the bottom (standing: in the foot; over the puck: in the wall): a zone with an open edge.
  let notchZone = null
  if (hollow && (lamp === 'stehend' || lamp === 'puck') && p.lampNotch > 0) {
    const top = p.lampNotchHeight + 2
    if (lamp === 'stehend' && foot < top + 1) notes.push(`Für den Kabelschlitz (${fmtMm(p.lampNotchHeight)} mm hoch) braucht es einen hohlen Fuß von mindestens ${fmtMm(top + 1)} mm.`)
    else if (lamp === 'puck' && p.height < top + 1) notes.push(`Für den Kabelschlitz (${fmtMm(p.lampNotchHeight)} mm hoch) braucht es eine Höhe von mindestens ${fmtMm(top + 1)} mm.`)
    else notchZone = { z0: 0, z1: top, open: true, kind: 'notch' }
  }
  // Teapot lid: the top `lidHeight` of the vase is the lid, with the vase's own wall and pattern; the body ends
  // open at the cut, and the lid's lip reaches this far into it (not into the bottom).
  let teapot = null
  if (p.lidMode === 'kanne' && hollow && lamp === 'keine' && p.insertMode !== 'stecker' && p.insertMode !== 'roehrchen') {
    if (p.effect === 'lowpoly') notes.push('Der Teekannendeckel geht nicht zusammen mit Facetten.')
    else {
      const maxLidHeight = Math.min(p.height * 0.7, p.height - (foot + floor) - 2)
      if (maxLidHeight < p.lidThickness + 2) notes.push('Für den Teekannendeckel bleibt über dem Boden nicht genug Höhe.')
      else {
        const height = Math.min(Math.max(p.lidHeight, p.lidThickness + 2), maxLidHeight)
        const cut = p.height - height
        teapot = { cut, height, lip: Math.max(2, Math.min(p.lidDepth, cut - (foot + floor) - 2)) }
      }
    }
  }
  if (shape.lid?.kind === 'schraube' && !shape.threadFits) {
    notes.push('Der Hals ist zu eng für ein Gewinde – die Vase ist ohne Gewinde gebaut.')
  }
  // Pierced wall: height range above the bottom and below the rim, each with a solid band.
  let cutoutZone = null
  if (p.cutout !== 'keine') {
    if (!hollow) notes.push('Eine durchbrochene Wand gibt es nur bei einer hohlen Vase (Bauart „Hohl mit Wand“).')
    else if (p.effect === 'lowpoly') notes.push('Eine durchbrochene Wand geht nicht zusammen mit Facetten.')
    else {
      const band = Math.max(1.5, p.cutoutWeb)
      const z0 = Math.max((p.cutoutFrom / 100) * p.height, foot + floor + band, notchZone ? notchZone.z1 + band : 0)
      const lidFloor = shape.lid ? shape.lid.z0 - (shape.lid.kind === 'schraube' ? 12 : 0) - band : Infinity
      const z1 = Math.min((p.cutoutTo / 100) * p.height, p.height - band, teapot ? teapot.cut - teapot.lip - band : Infinity, lidFloor)
      if (z1 - z0 < 2 * p.cutoutWeb + 2) notes.push('Der Bereich für die Durchbrüche ist zu klein – „ab“ und „bis Höhe“ weiter auseinanderstellen.')
      else {
        cutoutZone = { z0, z1 }
        if (p.cutoutEdge === 'ganz' && p.cutout !== 'voronoi' && cutoutFieldFor(p, shape, cutoutZone).rows === 0) notes.push('Bei „Nur ganze Löcher“ passt keine Lochreihe in den Bereich – den Bereich höher oder die Zellen kleiner stellen.')
      }
    }
  }
  // Sturdier vase mode: only with a solid body; a double wall needs room for two walls and webs.
  let reinforce = null
  if (p.reinforce !== 'keine') {
    if (hollow) notes.push('Rippen und Doppelwand sind für den Slicer-Vasenmodus (Bauart „Voll“) – bei einer hohlen Vase ohne Wirkung.')
    else if (p.effect === 'lowpoly') notes.push('Rippen und Doppelwand gehen nicht zusammen mit Facetten.')
    else if (p.reinforce === 'doppelwand' && p.reinforceDepth < 4 * p.lineWidth + p.slitWidth) notes.push(`Die Wände stehen zu dicht für Stege – Abstand mindestens ${(4 * p.lineWidth + p.slitWidth).toFixed(1).replace('.', ',')} mm (vier Linienbreiten).`)
    else {
      reinforce = { floor: Math.max(0.6, p.bottom, deepest > 0 ? deepest + 1.2 : 0) }
      // Measured with PrusaSlicer 2.7 (spiral vase mode): gaps below 2 x "Slice gap closing radius"
      // (default 0.049 mm) are closed by the slicer - it then prints a single wall without ribs.
      const mm = (v, d = 2) => v.toFixed(d).replace('.', ',')
      const lw = `Slicer: Spiral-Vasenmodus an, Linienbreite außen ${mm(p.lineWidth)} mm (wie hier eingestellt).`
      if (p.slitWidth / 2 > 0.049) notes.push(`${lw} Die Schlitze (${mm(p.slitWidth)} mm) bleiben mit den Standardwerten erhalten; die beiden Linien einer Rippe liegen ${mm(p.slitWidth)} mm auseinander. Fest verschmolzen: Schlitzbreite 0,03 mm und im Slicer „Slice gap closing radius“ 0,01 mm (PrusaSlicer, OrcaSlicer, Bambu Studio).`)
      else notes.push(`${lw} Wichtig: „Slice gap closing radius“ (PrusaSlicer, OrcaSlicer, Bambu Studio) auf höchstens ${mm(Math.max(0.001, p.slitWidth / 2 - 0.005), 3)} mm stellen – sonst schließt der Slicer die ${mm(p.slitWidth)}-mm-Schlitze und druckt eine einfache Wand.`)
    }
  }
  return { shape, foot, floor, slope, drains, drainNotes, blind, legs, peg, notes, cutoutZone, notchZone, reinforce, lamp, teapot, dock, wall: shape.wall }
}

/**
 * Check printability and watertightness, as notes for the page and the command line:
 * overhang above 45 degrees (with its height), wall and bottom below two nozzle widths, conflicts with
 * "must hold water" (`watertight`) and slicer notes for it.
 */
export function vaseChecks(input) {
  const p = normalizeParams(input)
  const notes = []
  const shape = vaseShape(p)
  const H = p.height
  // Overhang of the outer wall: tilt of the surface from the derivatives by angle and height (rotation included).
  const N = 180, dz = 0.5
  const limit = Math.sin(Math.PI / 4)
  let worst = 0
  const ranges = []
  const closesIn = p.profile === 'schirmEnden'
  // With a teapot lid the body ends at the cut; the lid prints upside down and is checked as it lies (below).
  const teapot = p.lidMode === 'kanne' ? floorLayout(p).teapot : null
  const heights = []
  for (let z = dz; z < (teapot ? teapot.cut : H) - dz; z += 1) heights.push(z)
  // The steps stop short of the last millimetre, where a short end may have all of its slope.
  if (closesIn && !teapot) heights.push(H - dz)
  for (const z of heights) {
    let rowWorst = 0
    for (let k = 0; k < N; k++) {
      const th = (2 * Math.PI * k) / N
      const r = shape.outerAt(th, z)
      const rTheta = (shape.outerAt(th + 1e-3, z) - shape.outerAt(th - 1e-3, z)) / 2e-3
      const rZ = (shape.outerAt(th, z + dz) - shape.outerAt(th, z - dz)) / (2 * dz)
      // Normal (r, -r_theta, -r r_z) in the co-rotating frame; pointing down when r_z > 0.
      const nz = (-r * rZ) / Math.hypot(r, rTheta, r * rZ)
      if (-nz > rowWorst) rowWorst = -nz
      // A wall that closes in towards the top overhangs on its inside, and the end of a shade may close in over a few mm.
      if (closesIn && nz > rowWorst) rowWorst = nz
    }
    if (rowWorst > limit) {
      const last = ranges.at(-1)
      if (last && z - last.to <= 1.01) { last.to = z; last.max = Math.max(last.max, rowWorst) } else ranges.push({ from: z, to: z, max: rowWorst })
    }
    worst = Math.max(worst, rowWorst)
  }
  for (const r of ranges.slice(0, 3)) {
    const deg = Math.round((Math.asin(Math.min(1, r.max)) * 180) / Math.PI)
    notes.push(`Überhang bis ${deg}° zwischen ${fmtMm(r.from)} und ${fmtMm(r.to)} mm Höhe (mehr als 45°) – dort braucht es Stützen, oder die Form steiler machen.`)
  }
  if (teapot) {
    for (const r of teapotOverhangs(p, shape, teapot).slice(0, 3)) {
      const deg = Math.round((Math.asin(Math.min(1, r.max)) * 180) / Math.PI)
      const where = Math.abs(r.to - r.from) < 0.05 ? `bei ${fmtMm(r.from)} mm` : `zwischen ${fmtMm(r.from)} und ${fmtMm(r.to)} mm`
      notes.push(`Teekannendeckel, umgedreht gedruckt: Überhang bis ${deg}° ${where} Höhe der Vase (mehr als 45°) – dort braucht er Stützen, oder die Form dort steiler machen.`)
    }
  }
  notes.push(...reliefChecks(p, shape, teapot ? teapot.cut : H))
  if (p.body === 'hohl') {
    if (p.wall < 2 * NOZZLE) notes.push(`Wand nur ${fmtMm(p.wall)} mm – unter zwei Linien einer 0,4-mm-Düse druckt sie sich unsicher.`)
    if (p.bottom === 0 && p.lamp === 'keine') notes.push('Ohne Boden: unten offen wie ein Rohr. Auf dem Druckbett steht nur der Wandring – einen Rand (Brim) zum Haften nehmen.')
    else if (p.bottom < 2 * NOZZLE && p.lamp !== 'puck' && p.lamp !== 'sockel' && p.lamp !== 'wand') notes.push(`Boden nur ${fmtMm(p.bottom)} mm – unter 0,8 mm wird er leicht undicht oder reißt.`)
  }
  if (p.lidMode !== 'keiner') {
    if (p.lidMode === 'kanne' && p.body !== 'hohl') notes.push('Der Teekannendeckel braucht eine hohle Vase (Bauart „Hohl mit Wand“).')
    else if (p.lidMode !== 'stuelp' && p.body !== 'hohl') notes.push(`Ein ${LID_MODES[p.lidMode]} braucht eine hohle Vase (Nut bzw. Gewinde in der Wand).`)
    else if (p.lamp !== 'keine') notes.push('Ein Lampenschirm bekommt keinen Deckel.')
    else if (p.insertMode === 'stecker' || p.insertMode === 'roehrchen') notes.push('Deckel und Steckeinsatz bzw. Wasserröhrchen liegen beide auf dem Rand – nur eins von beiden.')
    else if (shape.lid) {
      // Wall beside the groove or thread: at least 1 mm of material.
      let thin = Infinity
      for (let i = 0; i <= 8; i++) for (let k = 0; k < 360; k++) {
        const th = (2 * Math.PI * k) / 360, z = shape.lid.z0 + ((shape.lid.z1 - shape.lid.z0) * i) / 8
        thin = Math.min(thin, shape.outerAt(th, z) - (shape.lid.kind === 'schraube' ? shape.neck + shape.lid.depth : shape.innerAt(th, z)))
      }
      if (thin < 1) notes.push(`Neben ${shape.lid.kind === 'schraube' ? 'dem Gewinde' : 'der Nut'} bleiben nur ${fmtMm(Math.max(0, thin))} mm Wand – dickere Wand oder ${shape.lid.kind === 'schraube' ? 'kleinere Steigung' : 'Schnapp gegen Stülpdeckel tauschen'}.`)
    }
  }
  if (p.cutout !== 'keine' && p.body === 'hohl' && p.cutout !== 'rauten') notes.push('Durchbrüche: Die Oberkante jedes Lochs überbrückt der Drucker frei; Rauten mit steilen Kanten drucken sich am saubersten.')
  if (p.watertight === 'ja') {
    const conflicts = []
    if (p.body === 'hohl' && p.drainHoles > 0 && p.lamp === 'keine') conflicts.push('Ablauflöcher')
    if (p.body === 'hohl' && p.cutout !== 'keine') conflicts.push('die durchbrochene Wand')
    if (p.body === 'hohl' && p.lamp !== 'keine') conflicts.push('der Lampenschirm')
    if (conflicts.length) notes.push(`„Muss Wasser halten“ und ${conflicts.join(', ')} widersprechen sich.`)
    if (p.body === 'hohl') notes.push(`Wasserdicht: Wand und Boden mindestens ${fmtMm(WATERTIGHT_MIN)} mm; im Slicer mindestens drei Wandlinien und fünf Bodenschichten, eher etwas mehr Fluss bzw. Temperatur. Erst mit Wasser über dem Spülbecken prüfen.`)
    else notes.push('Wasserdicht im Vasenmodus: eine breitere Linie (etwa 0,6–0,8 mm bei einer 0,4-mm-Düse) und etwas mehr Temperatur machen die eine Wand dicht; Rippen innen bzw. Doppelwand machen sie fester. Erst mit Wasser über dem Spülbecken prüfen.')
  }
  return notes
}

/** The share of the height (%) up to which a relief leaves the neck smooth for a lid: below the lid's lip. */
export function lidSafeZoneTo(input) {
  const p = normalizeParams(input)
  if (!['stuelp', 'schnapp', 'schraube'].includes(p.lidMode)) return null
  return Math.max(0, Math.floor(((p.height - p.lidDepth - 3) / p.height) * 100))
}

/**
 * Checks of a relief pattern: its lower edges that overhang more than 45 degrees (the profile's own overhang is
 * checked apart), details finer than about three lines of a 0.4 mm nozzle at the narrowest place, and a relief
 * up in the neck where a lid sits.
 */
function reliefChecks(p, shape, top) {
  const notes = []
  if (!isReliefPattern(p.effect) || p.reliefDepth <= 0 || reliefIsEmpty(p)) return notes
  const field = reliefField(p, shape, (z) => zoneMask(z, p))
  const N = 144, dz = 0.4
  // 45 degrees, with a degree and a half of room for the sampling.
  const limit = Math.sin((46.5 * Math.PI) / 180)
  const outer = (th, z) => {
    const base = shape.outerAt(th, z)
    return base - field.depthAt(th, z, base)
  }
  const tilt = (radius, th, z) => {
    const r = radius(th, z)
    const rTheta = (radius(th + 1e-3, z) - radius(th - 1e-3, z)) / 2e-3
    const rZ = (radius(th, z + dz) - radius(th, z - dz)) / (2 * dz)
    return (r * rZ) / Math.hypot(r, rTheta, r * rZ)
  }
  const ranges = []
  const from = (p.zoneFrom / 100) * p.height, to = Math.min(top, (p.zoneTo / 100) * p.height)
  // The first 2 mm stand on the bed: whatever leans out there is carried by it.
  for (let z = Math.max(2, from); z < to - dz; z += 1.2) {
    let rowWorst = 0
    for (let k = 0; k < N; k++) {
      const th = (2 * Math.PI * k) / N
      const down = tilt(outer, th, z)
      // Only where the relief makes it worse than the profile alone, and beyond 45 degrees.
      if (down > limit && down > tilt(shape.outerAt, th, z) + 0.05) rowWorst = Math.max(rowWorst, down)
    }
    if (rowWorst > limit) {
      const last = ranges.at(-1)
      if (last && z - last.to <= 1.7) { last.to = z; last.max = Math.max(last.max, rowWorst) } else ranges.push({ from: z, to: z, max: rowWorst })
    }
  }
  if (ranges.length) {
    const worst = ranges.reduce((a, b) => (b.max > a.max ? b : a))
    const deg = Math.round((Math.asin(Math.min(1, worst.max)) * 180) / Math.PI)
    const lo = Math.min(...ranges.map((r) => r.from)), hi = Math.max(...ranges.map((r) => r.to))
    notes.push(`Relief: Unterkanten bis ${deg}° überhängend zwischen ${fmtMm(lo)} und ${fmtMm(hi)} mm Höhe – „Druckfreundlich“ einschalten, das Relief flacher machen oder mit Stützen drucken.`)
  }
  // The narrowest cell, and the finest feature in it.
  let smallest = Infinity
  for (let k = 0; k <= 40; k++) {
    const z = from + ((to - from) * k) / 40
    if (z >= 0 && z <= p.height) smallest = Math.min(smallest, field.cellAt(z))
  }
  const fine = smallest / (2 * field.detail)
  if (Number.isFinite(fine) && fine < 1.2 && p.reliefDepth > 0.8) notes.push(`Feine Musterteile: an der engsten Stelle nur etwa ${fmtMm(fine)} mm breit – Spitzen und Rippen können abbrechen; ein größeres Muster oder weniger Wiederholungen nehmen.`)
  const safe = lidSafeZoneTo(p)
  if (safe !== null && p.body === 'hohl' && p.zoneTo > safe) notes.push(`Das Muster reicht bis in den Hals, wo der ${LID_MODES[p.lidMode]} sitzt – den Hals glatt lassen (Musterbereich bis ${safe} %), damit der Deckel sauber und dicht passt.`)
  return notes
}

/** How far (mm) an edge of size `s` sets the wall in at the distance `d` from its end: a quarter circle, or 45°. */
function edgeInset(kind, s, d) {
  if (s <= 0 || d >= s) return 0
  return kind === 'fase' ? s - d : s - Math.sqrt(s * s - (s - d) * (s - d))
}

/** Distances from an edge's end at which the wall needs a row: where a chamfer starts, or `steps` along the arc. */
function edgeRowDistances(kind, s, steps) {
  if (kind === 'fase') return [s]
  return Array.from({ length: steps }, (_, i) => s * (1 - Math.sin((Math.PI * i) / (2 * steps))))
}

/**
 * The sizes (mm) the vase's own edges really get: the rim at the top and the outer edge of the bottom. Each is
 * limited by what is there: on a hollow vase the rim takes at most half the wall from either side (a full round
 * lip), the bottom edge leaves the wall beside the inner floor standing, and holes in the bottom stay whole.
 * Facets and the slitted body for the slicer's vase mode keep their straight edges, and so does a rim that
 * carries a lid.
 */
function vaseEdgeSizes(layout, outerAt, Htop, segments) {
  const { shape, foot, floor, drains, blind, teapot, reinforce } = layout
  const p = shape.p
  const none = { rim: 0, base: 0 }
  if (p.effect === 'lowpoly' || reinforce) return none
  const hollow = p.body === 'hohl'
  const thetas = Array.from({ length: segments }, (_, j) => (2 * Math.PI * j) / segments)
  const least = (f) => thetas.reduce((m, th) => Math.min(m, f(th)), Infinity)
  const usable = (s) => (s >= 0.05 ? s : 0)
  let rim = 0
  if (p.rimEdge !== 'gerade' && !teapot && !(hollow && p.lidMode !== 'keiner')) {
    const room = hollow ? (least((th) => outerAt(th, Htop) - shape.innerAt(th, Htop)) - 0.1) / 2 : least((th) => outerAt(th, Htop)) - 1
    rim = usable(Math.min(p.rimEdgeSize, room))
  }
  let base = 0
  if (p.baseEdge !== 'gerade') {
    const floorTop = foot + floor
    let room = Math.min(least((th) => outerAt(th, 0)) - 1, Htop - rim - 0.5)
    if (hollow) {
      // A hollow foot or no bottom: the vase stands on the ring of its wall, and half of it stays.
      if (foot > 0 || floorTop === 0) room = Math.min(room, least((th) => outerAt(th, 0) - shape.innerAt(th, 0)) / 2)
      // A bottom: 0.8 mm of material stays between the edge and the corner of the inner floor.
      else room = Math.min(room, least((th) => outerAt(th, floorTop) - shape.innerAt(th, floorTop)) + floorTop - 1.2)
    }
    // Holes in the underside (drain holes, sockets, recesses) keep 0.6 mm of bottom around them.
    for (const h of foot > 0 ? [] : [...drains, ...blind]) {
      if (Array.isArray(h.points) && h.points.length) {
        for (const [px, py] of h.points) {
          room = Math.min(room, outerAt(Math.atan2(py, px), 0) - Math.hypot(px, py) - 0.6)
        }
      } else {
        for (let k = 0; k < 48; k++) {
          const a = (2 * Math.PI * k) / 48
          const x = h.cx + (h.r + 0.6) * Math.cos(a), y = h.cy + (h.r + 0.6) * Math.sin(a)
          room = Math.min(room, outerAt(Math.atan2(y, x), 0) - Math.hypot(x, y))
        }
      }
    }
    base = usable(Math.min(p.baseEdgeSize, room))
  }
  return { rim, base }
}

/**
 * Builds the vase. Returns a triangle-by-triangle mesh (9 numbers per triangle,
 * counter-clockwise seen from outside = normal pointing out) and key figures.
 * The body is closed (watertight): every edge belongs to exactly two
 * triangles - as slicers and Layerling require.
 */
/**
 * The vase's body as a closed mesh. With a teapot lid (`layout.teapot`) the body ends open at the cut, and
 * `part: 'lid'` builds the lid instead: the same wall from the cut to the rim, so pattern and twist run on across
 * the joint. `photos` makes the wall of a lampshade out of its photos (settings `photoWall`): a function that takes
 * the floor's layout and hands back how thick the wall is at each spot, and the grid it needs for that (or null).
 */
export function buildVase(input, { part = 'body', positions: withPositions = true, photos = null } = {}) {
  return buildVaseInternal(input, { part, positions: withPositions, photos }, { fineInner: false, refineSpokeWindows: false })
}

function buildVaseInternal(input, { part = 'body', positions: withPositions = true, photos = null } = {}, { fineInner = false, refineSpokeWindows = false } = {}) {
  const layout = floorLayout(input, { refineSpokeWindows })
  const { shape, teapot } = layout
  const { p, H, maxR, rotation, twistT, section, R, sectionAt } = shape
  const q = QUALITY[p.quality]
  // Where the body ends: at the rim, or with a teapot lid at the cut.
  const Htop = teapot ? teapot.cut : H

  const ribsActive = p.effect === 'rillen' && p.ribCount > 0 && p.ribDepth > 0
  const lowpoly = p.effect === 'lowpoly'
  // A relief pattern (vase-patterns.mjs): its depth over the surface, and the size of its cells for the grid.
  const relief = isReliefPattern(p.effect) && p.reliefDepth > 0 && !reliefIsEmpty(p) ? reliefField(p, shape, (z) => zoneMask(z, p)) : null
  // Photos in the wall of a lampshade: how thick the wall is at each spot.
  const photo = photos && part === 'body' && p.photoWall ? photos(layout) : null
  const photoOutside = photo?.settings.side === 'outside'

  // Columns round the vase: as many as the cross-section and effect need. Corners of
  // polygons and pointed waves fall exactly on columns.
  const scale = { entwurf: 0.6, standard: 1, fein: 1.6 }[p.quality]
  let segments
  if (lowpoly) segments = p.lowpolyAround
  else {
    const needs = [q.smoothSegments]
    for (const s of p.section2 !== 'keiner' ? [p, secondSectionParams(p)] : [p]) {
      if (s.section === 'vieleck') needs.push(s.polySides * Math.ceil(24 * scale))
      if (s.section === 'welle') needs.push(s.sectionWaves * Math.ceil((s.sectionWaveStyle === 'lamellen' ? 32 : 16) * scale))
      if (s.section === 'gezeichnet') needs.push(Math.ceil(720 * scale))
    }
    if (ribsActive) needs.push(p.ribCount * q.perRib)
    if (p.effect === 'streifen') needs.push(p.stripeCount * q.perRib)
    // Voronoi: the joints are cut along their contour lines (sliceVoronoiJoints) - the grid no longer has to
    // model them itself, one and a half points per joint width are enough.
    if (p.effect === 'voronoi') needs.push(Math.ceil((2 * Math.PI * maxR) / (p.voronoiGap / (1.5 * scale))))
    if (layout.cutoutZone) needs.push(Math.ceil((2 * Math.PI * maxR) / cutoutStep(p)))
    if (photo) needs.push(photo.columns)
    // A relief: enough columns per cell for its outlines, and at least one every 0.7 mm of the widest circumference (0.45 mm when fine).
    if (relief) needs.push(Math.min(MAX_SEGMENTS, Math.max(relief.around * Math.ceil(Math.max(28, 9 * relief.detail) * scale), Math.ceil(relief.maxCircumference / (0.7 / scale)))))
    segments = Math.min(MAX_SEGMENTS, Math.max(...needs))
    // This makes sharp places (corners, notches, fin edges) fall on columns - during a transition those of both
    // cross-sections (least common multiple, as long as it fits within the maximum count).
    const alignOf = (s) => {
      const sharp = { spitz: 2, bogen: 2, lamellen: 4 }[s.sectionWaveStyle]
      return s.section === 'vieleck' ? s.polySides : s.section === 'welle' && sharp ? sharp * s.sectionWaves : 1
    }
    let align = alignOf(p)
    if (p.section2 !== 'keiner') {
      const b = alignOf(secondSectionParams(p))
      const gcd = (x, y) => (y ? gcd(y, x % y) : x)
      const both = (align * b) / gcd(align, b)
      align = both <= MAX_SEGMENTS ? both : Math.max(align, b)
    }
    if (align > 1) {
      if (p.vaseV2) {
        const up = Math.ceil(segments / align) * align
        segments = up <= MAX_SEGMENTS ? up : Math.floor(MAX_SEGMENTS / align) * align
      } else {
        segments = Math.ceil(segments / align) * align
      }
    }
  }
  // Rows: height in mm steps; stripes with a spiral and Voronoi need more.
  let rows
  if (lowpoly) rows = p.lowpolyRows
  else {
    let mmPerRow = q.mmPerRow
    if (p.effect === 'voronoi') mmPerRow = Math.min(mmPerRow, p.voronoiGap / (1.5 * scale))
    // A relief: rows as fine as its columns at the narrowest cell, between 0.2 and 0.6 mm apart.
    if (relief) {
      let smallest = Infinity
      for (let k = 0; k <= 32; k++) smallest = Math.min(smallest, relief.cellAt((k / 32) * H))
      mmPerRow = Math.min(mmPerRow, Math.max(0.2, smallest / (Math.max(24, 7 * relief.detail) * scale)), 0.6 / scale)
    }
    rows = Math.ceil(H / mmPerRow)
    // Sway: at least 24 rows per swing, so that the folds swing smoothly; twist curve: 12 per point.
    if (p.twistMode === 'kurve') rows = Math.max(rows, (p.twistPoints?.length ?? 2) * 12)
    else if (p.swayAngle > 0 && p.swayCount > 0) rows = Math.max(rows, Math.ceil(p.swayCount * 24))
    if (p.effect === 'streifen' && p.stripeTurn !== 0) rows = Math.max(rows, Math.ceil((p.stripeCount * Math.abs(p.stripeTurn) * q.perRib) / 360))
    rows = Math.min(MAX_ROWS, Math.max(24, rows))
  }
  // A relief's or Voronoi's fine grid stays within a budget of points per quality, so a fine pattern on a large vase
  // still builds in a second or two: columns and rows shrink together.
  if (relief || p.effect === 'voronoi') {
    const budget = { entwurf: 200000, standard: 420000, fein: 800000 }[p.quality]
    if (segments * rows > budget) {
      const f = Math.sqrt(budget / (segments * rows))
      segments = Math.max(q.smoothSegments, Math.floor(segments * f))
      rows = Math.max(24, Math.floor(budget / segments))
    }
    // The pattern's edges softened to the spacing the grid really has.
    if (relief) relief.setGrid(Math.max(relief.maxCircumference / segments, Htop / rows), segments)
  }

  const zone = perHeight((z) => zoneMask(z, p))
  const turnedAt = perHeight((z) => rotation(twistT(z)))

  // Effect: depth (mm, inwards) at angle/height; turns along with the twist.
  const cellsAround = Math.max(3, Math.round((2 * Math.PI * maxR) / p.voronoiCell))
  const cellW = (2 * Math.PI * maxR) / cellsAround
  const effectAt = (theta, z, base) => {
    const t = z / H
    const turn = theta - turnedAt(z)
    if (ribsActive) {
      const depth = Math.min(p.ribDepth, base / 3) * zone(z)
      if (depth <= 0) return 0
      const shift = p.waveCount > 0 ? (p.waveAmplitude / base) * Math.sin(2 * Math.PI * p.waveCount * t) : 0
      const phase = (p.ribCount * (turn + shift)) / (2 * Math.PI)
      return depth * grooveShape(phase - Math.floor(phase), p.grooveWidth, p.ribShape)
    }
    if (p.effect === 'streifen') {
      const depth = Math.min(p.stripeDepth, base / 3) * zone(z)
      if (depth <= 0) return 0
      const spin = ((p.stripeTurn * Math.PI) / 180) * t
      const a = (p.stripeCount * (turn + spin)) / (2 * Math.PI)
      let g = grooveShape(a - Math.floor(a), p.stripeWidth, 'rund')
      if (p.stripeStyle === 'doppelt') {
        const b = (p.stripeCount * (turn - spin)) / (2 * Math.PI)
        g = Math.max(g, grooveShape(b - Math.floor(b), p.stripeWidth, 'rund'))
      }
      return depth * g
    }
    if (p.effect === 'voronoi') {
      const depth = Math.min(p.voronoiDepth, base / 3) * zone(z)
      if (depth <= 0) return 0
      const u = ((((turn / (2 * Math.PI)) % 1) + 1) % 1) * 2 * Math.PI * maxR
      const edge = voronoiCell(u, z, cellsAround, cellW, p.voronoiCell, p.voronoiSeed)
      const half = p.voronoiGap / 2
      return edge >= half ? 0 : depth * 0.5 * (1 + Math.cos((Math.PI * edge) / half))
    }
    if (relief) return relief.depthAt(theta, z, base)
    return 0
  }

  const verts = []
  const tris = []
  const addVertex = (x, y, z) => {
    verts.push(x, y, z)
    return verts.length / 3 - 1
  }

  // Outer wall: row i (height), column j (angle). Low poly: points shifted at random
  // (rim and bottom stay flat), the facets stay flat.
  // Zones of the wall that a module of their own meshes (cut-outs): their borders lie exactly on
  // rows, there are no grid rows in between.
  const zones = []
  const locked = []
  if (layout.cutoutZone) zones.push({ ...layout.cutoutZone, kind: 'cutout' })
  if (layout.notchZone) zones.push(layout.notchZone)
  // (Where a wall rail stands on the pot the wall stays plain: the rail needs the outline itself to hold on to.)
  const plainAt = shape.wall ? shape.wall.plainAt : null
  const plainOuter = (theta, z) => {
    const base = R(z) * sectionAt(theta, z)
    let depth = effectAt(theta, z, base)
    if (photo && (photoOutside || depth !== 0)) {
      // A photo takes the pattern away where it lies; with its relief outside the wall is cut in from the outline.
      const spot = photo.at(theta, z)
      depth *= 1 - spot.cover
      // (Never through the inner wall, which stays off the middle where a narrow shade has no room for it all.)
      if (photoOutside && spot.room > spot.wall) depth += base - Math.max(shape.behind(theta, z, spot.room - spot.wall), shape.innerBehind(theta, z, spot.room) + Math.min(spot.wall, 0.4))
    }
    return base - (plainAt && depth !== 0 ? depth * plainAt(theta, z, base) : depth)
  }
  const plainInner = photo ? (theta, z) => {
    const spot = photo.at(theta, z), { cover } = spot
    if (cover <= 0) return shape.innerAt(theta, z)
    const inner = shape.innerBehind(theta, z, photoOutside ? spot.room : spot.wall)
    return cover >= 1 ? inner : inner * cover + shape.innerAt(theta, z) * (1 - cover)
  } : shape.innerAt
  // Round or chamfered edges (Discussion #1965): the rim at the top and the outer edge of the bottom set the wall
  // in over their own height, the outer wall inwards and at the rim of a hollow vase the inner wall outwards.
  // The pattern on the wall runs on over them.
  const edge = vaseEdgeSizes(layout, plainOuter, Htop, segments)
  const outerRadius = (theta, z) => plainOuter(theta, z) - edgeInset(p.rimEdge, edge.rim, Htop - z) - edgeInset(p.baseEdge, edge.base, z)
  const innerRadius = (theta, z) => plainInner(theta, z) + edgeInset(p.rimEdge, edge.rim, Htop - z)
  /** Adds the rows the photos need between `a` and `b`: all over them where their relief is, else only along their edges. */
  const withPhotoRows = (zs, a, b, relieved) => {
    if (!photo) return zs
    const from = Math.max(a, photo.from), to = Math.min(b, photo.to)
    if (!(to > from)) return zs
    // Cut-outs mesh their own stretch of the wall between two rows of it: those stay, and none come between them.
    const out = zs.filter((z) => z <= from || z >= to || zones.some((zn) => zn.z0 === z || zn.z1 === z))
    const add = (z0, z1, step) => {
      const n = Math.max(1, Math.ceil((z1 - z0) / step))
      for (let k = 0; k <= n; k++) {
        const z = k === n ? z1 : z0 + ((z1 - z0) * k) / n
        if (!out.some((have) => Math.abs(have - z) < 1e-6) && !zones.some((zn) => z > zn.z0 - 0.05 && z < zn.z1 + 0.05)) out.push(z)
      }
    }
    let widest = 0
    for (let k = 1; k < zs.length; k++) widest = Math.max(widest, zs[k] - zs[k - 1])
    if (relieved) add(from, to, Math.min(photo.step, widest))
    else {
      add(from, Math.max(from, Math.min(to, photo.low)), 0.5)
      add(Math.min(to, Math.max(from, photo.low)), Math.max(from, Math.min(to, photo.high)), Math.min(2, widest))
      add(Math.min(to, Math.max(from, photo.high)), to, 0.5)
    }
    return out.sort((x, y) => x - y)
  }
  /** Adds the rows the edges need between `a` and `b` (`base`: also the bottom edge's); zones keep their borders. */
  const withEdgeRows = (zs, a, b, base) => {
    const steps = { entwurf: 4, standard: 8, fein: 12 }[p.quality]
    const wanted = edge.rim > 0 ? edgeRowDistances(p.rimEdge, edge.rim, steps).map((d) => Htop - d) : []
    if (base && edge.base > 0) wanted.push(...edgeRowDistances(p.baseEdge, edge.base, steps))
    const out = [...zs]
    for (const z of wanted) {
      if (z <= a + 1e-6 || z >= b - 1e-6) continue
      if (zones.some((zn) => z > zn.z0 - 1e-6 && z < zn.z1 + 1e-6)) continue
      if (!out.some((have) => Math.abs(have - z) < 1e-6)) out.push(z)
    }
    return out.sort((x, y) => x - y)
  }
  const slitted = Boolean(layout.reinforce) && !lowpoly
  if (part === 'lid') return teapot ? teapotLidMesh({ p, shape, H, segments, rows, outerRadius, teapot }) : null
  // Smooth round body (any pattern comes later, as a texture on top): rows by the curvature of
  // the body shape instead of every mm - a bulbous vase then needs 30 instead of 170 rows, and the
  // pattern on it a quarter of the triangles. Cross-sections with corners, twist or a height range
  // and the vase's own effects still need the fixed rows.
  const adaptive = !lowpoly && !slitted && p.effect === 'keine' && p.section === 'kreis' && p.section2 === 'keiner' && !shape.lid
  // With slits, vase-slits.mjs builds the whole solid body; here only the lowest ring, for the bottom.
  // A relief's pattern shrinks where the vase is narrow (its cells follow the circumference): its rows close up there by
  // as much, so a small scale at the neck gets as many rows as a large one on the belly and stays free of steps.
  const reliefRows = relief && !lowpoly && !zones.length ? reliefRowHeights(relief, Htop, H / rows) : null
  const wallRows = slitted ? [] : adaptive ? adaptiveRows((z) => R(z), 0, Htop, q.tol, q.maxStep, zones) : reliefRows ?? rowHeights(0, Htop, H / rows, zones)
  const zsOuter = slitted ? [] : withEdgeRows(photoOutside ? withPhotoRows(wallRows, 0, Htop, true) : wallRows, 0, Htop, true)
  if (adaptive) rows = zsOuter.length - 1
  // A relief's grid turns with its pattern lines (from the bottom up), so slanted ribs run along it.
  const gridTurn = reliefRows ? relief.turnUp : null
  const outer = []
  const outerAtZ = new Map()
  for (let i = 0; i < zsOuter.length; i++) {
    const row = new Array(segments)
    for (let j = 0; j < segments; j++) {
      let theta = (2 * Math.PI * j) / segments
      let z = zsOuter[i]
      let r
      if (lowpoly) ({ theta, z, r } = shape.lowpolyVertex(i, j))
      else {
        if (gridTurn) theta += gridTurn(z)
        r = outerRadius(theta, z)
      }
      row[j] = addVertex(r * Math.cos(theta), r * Math.sin(theta), z)
    }
    outer.push(row)
    outerAtZ.set(zsOuter[i], row)
  }
  // Voronoi: the outer wall is cut along the contour lines of its joints (sliceVoronoiJoints).
  // Edges on rows that other parts butt against (top rim, bottom, zones) stay whole.
  const voronoiCut = p.effect === 'voronoi' && !lowpoly && !slitted && p.voronoiDepth > 0
  const fixedRow = new Set(voronoiCut ? [0, zsOuter.length - 1, ...zsOuter.flatMap((z, i) => (zones.some((zn) => zn.z0 === z || zn.z1 === z) ? [i] : []))] : [])
  // The wall's triangles with their edges in the grid: horizontal H(i, j) between (i, j) and (i, j+1), vertical
  // V(i, j) between (i, j) and (i+1, j), diagonal D(i, j) between (i, j) and (i+1, j+1).
  const quads = zsOuter.length - 1
  const edgeH = (i, j) => i * segments + j
  const edgeV = (i, j) => (quads + 1) * segments + i * segments + j
  const edgeD = (i, j) => (2 * quads + 1) * segments + i * segments + j
  const wall = voronoiCut ? { count: 0, v: new Uint32Array(6 * quads * segments), e: new Uint32Array(6 * quads * segments), p: new Float64Array(12 * quads * segments), fixed: new Uint8Array(2 * quads * segments) } : null
  const addWall = (v, e, p, fixed) => {
    const t = wall.count++
    wall.v.set(v, t * 3)
    wall.e.set(e, t * 3)
    wall.p.set(p, t * 6)
    wall.fixed[t] = fixed ? 1 : 0
  }
  const rowRadii = []
  const radiiOfRow = (i) => {
    let radii = rowRadii[i]
    if (!radii) {
      radii = rowRadii[i] = new Float64Array(segments)
      const row = outer[i]
      for (let j = 0; j < segments; j++) radii[j] = Math.hypot(verts[row[j] * 3], verts[row[j] * 3 + 1])
      // The row before the one below is done with.
      if (i > 1) rowRadii[i - 2] = undefined
    }
    return radii
  }
  const reliefQuads = Boolean(relief) && !lowpoly && !wall
  /** A photo's quad (left and right corner below, left and right above) is split along the diagonal it bends least over. */
  const fromAxis = (v) => Math.hypot(verts[v * 3], verts[v * 3 + 1])
  const crossed = (a, b, d, c) => Math.abs(fromAxis(b) - fromAxis(d)) < Math.abs(fromAxis(a) - fromAxis(c)) - 1e-6
  for (let i = 0; i < zsOuter.length - 1; i++) {
    if (zones.some((zn) => zn.z0 === zsOuter[i] && zn.z1 === zsOuter[i + 1])) continue
    // What all quads of a row share is worked out once per row: the corners' distances from the axis (each corner
    // belongs to four quads), the grid's turn at the middle and the middle's height. Asked per quad, the two rows'
    // turns and the middle's pushed one another out of what is remembered per height (perHeight) every time.
    const low = reliefQuads ? radiiOfRow(i) : null, high = reliefQuads ? radiiOfRow(i + 1) : null
    const turn = reliefQuads && gridTurn ? (gridTurn(zsOuter[i]) + gridTurn(zsOuter[i + 1])) / 2 : 0
    const zMiddle = (zsOuter[i] + zsOuter[i + 1]) / 2
    for (let j = 0; j < segments; j++) {
      const k = (j + 1) % segments
      if (wall) {
        const t0 = (2 * Math.PI * j) / segments, t1 = (2 * Math.PI * (j + 1)) / segments
        const z0 = zsOuter[i], z1 = zsOuter[i + 1]
        const flat = zone(z0) === 0 && zone(z1) === 0
        addWall([outer[i][j], outer[i][k], outer[i + 1][k]], [edgeH(i, j), edgeV(i, k), edgeD(i, j)], [t0, z0, t1, z0, t1, z1], flat || fixedRow.has(i))
        addWall([outer[i][j], outer[i + 1][k], outer[i + 1][j]], [edgeD(i, j), edgeH(i + 1, j), edgeV(i, j)], [t0, z0, t1, z1, t0, z1], flat || fixedRow.has(i + 1))
        continue
      }
      // A relief: each quad is split along the diagonal that comes nearer the real surface in the quad's middle, so a
      // relief's edge runs along the triangles' sides instead of across them - no fine staircase where an edge crosses
      // the grid at a slant or in a curve. Facets keep their own split.
      if (reliefQuads) {
        // The diagonal whose middle lies nearer the real surface in the middle of the quad. Two middles that lie
        // within half the 1e-6 of one another can never differ by more than it in their distance from the surface
        // (|x - m| - |y - m| <= |x - y|), so a flat quad keeps the usual split without the surface being asked.
        const one = (low[j] + high[k]) / 2, other = (low[k] + high[j]) / 2
        if (Math.abs(one - other) > 5e-7) {
          const middle = outerRadius((2 * Math.PI * (j + 0.5)) / segments + turn, zMiddle)
          if (Math.abs(one - middle) > Math.abs(other - middle) + 1e-6) {
            tris.push(outer[i][j], outer[i][k], outer[i + 1][j])
            tris.push(outer[i][k], outer[i + 1][k], outer[i + 1][j])
            continue
          }
        }
      }
      if (photoOutside && crossed(outer[i][j], outer[i][k], outer[i + 1][j], outer[i + 1][k])) {
        tris.push(outer[i][j], outer[i][k], outer[i + 1][j])
        tris.push(outer[i][k], outer[i + 1][k], outer[i + 1][j])
        continue
      }
      tris.push(outer[i][j], outer[i][k], outer[i + 1][k])
      tris.push(outer[i][j], outer[i + 1][k], outer[i + 1][j])
    }
  }
  if (wall) {
    const around = 2 * Math.PI * maxR
    const size = verts.length / 3
    const site = { key: new Float64Array(size), edge: new Float64Array(size), u: new Float64Array(size), z: new Float64Array(size) }
    for (let i = 0; i < zsOuter.length; i++) {
      for (let j = 0; j < segments; j++) {
        const z = zsOuter[i]
        const turn = (2 * Math.PI * j) / segments - rotation(twistT(z))
        const u = ((((turn / (2 * Math.PI)) % 1) + 1) % 1) * around
        const id = outer[i][j]
        site.edge[id] = voronoiCell(u, z, cellsAround, cellW, p.voronoiCell, p.voronoiSeed)
        site.key[id] = voronoiCellKey
        site.u[id] = u
        site.z[id] = z
      }
    }
    const seedAt = (key, uRef) => voronoiSeed(key, uRef, cellsAround, cellW, p.voronoiCell, p.voronoiSeed)
    const half = p.voronoiGap / 2
    // Joint edge, flank (twice) and floor, on both sides of the border.
    const levels = [-1, -0.6, -0.25, 0, 0.25, 0.6, 1].map((share) => share * half)
    const point = (theta, z) => {
      const r = outerRadius(theta, z)
      return addVertex(r * Math.cos(theta), r * Math.sin(theta), z)
    }
    sliceVoronoiJoints(wall, site, seedAt, around, (3 * quads + 1) * segments, levels, 0.02, point, tris)
  }

  const { foot, floor, slope, drains, blind } = layout
  const top = outer[outer.length - 1]
  const bottomRing = outer[0]
  const xyOf = (i) => [verts[i * 3], verts[i * 3 + 1]]
  /** Blind holes (sockets, recesses): wall up to the depth, and a ceiling. */
  const blindHoles = (loops) => blind.forEach((h, k) => {
    const ceil = loops[k].map((i) => addVertex(verts[i * 3], verts[i * 3 + 1], h.depth))
    holeWall(loops[k], ceil, tris)
    holeCeiling(ceil, h, h.depth, tris, addVertex)
  })

  if (slitted) {
    // Solid body with slits (vase-slits.mjs), below it the bottom with recesses as usual.
    const deepestBlind = Math.max(0, ...blind.map((b) => b.depth))
    const zS = Math.min(H - 1, Math.max(deepestBlind > 0 ? deepestBlind + 0.6 : 0, Math.min(layout.reinforce.floor, H / 3)))
    const innerWall = p.reinforce === 'doppelwand' ? vaseShape({ ...p, body: 'hohl', wall: p.reinforceDepth, innerShape: 'folgt' }).innerAt : null
    const runSlits = (clampSlits) => slitBody({
      p, segments, rows: rowHeights(zS, H, H / rows, []), bottom: [0],
      outer: outerRadius, inner: innerWall, tris, addVertex, coords: (v) => verts.slice(v * 3, v * 3 + 3), locked, clampSlits,
    })
    let ring0
    if (p.vaseV2) {
      ring0 = runSlits(true)
    } else {
      const vLen = verts.length, tLen = tris.length, lLen = locked.length
      try {
        ring0 = runSlits(false)
      } catch {
        verts.length = vLen
        tris.length = tLen
        locked.length = lLen
        ring0 = runSlits(true)
      }
    }
    blindHoles(capWithHoles(ring0, 0, blind, true, verts, tris, addVertex))
  } else if (p.body === 'voll') {
    // Outer bottom (normal pointing down), with recesses for rubber feet.
    blindHoles(capWithHoles(bottomRing, 0, blind, true, verts, tris, addVertex))
    const topCenter = addVertex(0, 0, H)
    for (let j = 0; j < segments; j++) tris.push(topCenter, top[j], top[(j + 1) % segments])
  } else {
    // Inner wall: smooth, follows the cross-section and body shape (shape.innerAt).
    const innerRow = (z) => {
      const row = new Array(segments)
      for (let j = 0; j < segments; j++) {
        const theta = (2 * Math.PI * j) / segments
        const r = innerRadius(theta, z)
        row[j] = addVertex(r * Math.cos(theta), r * Math.sin(theta), z)
      }
      return row
    }
    const wallBetween = (rowsList) => {
      for (let i = 0; i < rowsList.length - 1; i++) {
        for (let j = 0; j < segments; j++) {
          const k = (j + 1) % segments
          if (photo && crossed(rowsList[i][j], rowsList[i][k], rowsList[i + 1][j], rowsList[i + 1][k])) {
            tris.push(rowsList[i][j], rowsList[i + 1][j], rowsList[i][k])
            tris.push(rowsList[i][k], rowsList[i + 1][j], rowsList[i + 1][k])
            continue
          }
          tris.push(rowsList[i][j], rowsList[i + 1][k], rowsList[i][k])
          tris.push(rowsList[i][j], rowsList[i + 1][j], rowsList[i + 1][k])
        }
      }
    }
    const inZone = (a, b) => zones.some((zn) => zn.z0 === a && zn.z1 === b)
    /** Inner wall from a to b: grid rows, zones (cut-out, cable slot) only with their borders. */
    const innerAtZ = new Map()
    const innerWall = (a, b, step) => {
      let zs = adaptive ? adaptiveRows((z) => shape.innerAt(0, z), a, b, q.tol, q.maxStep, zones) : rowHeights(a, b, step, zones)
      // Lid: groove or thread (with the transition below it) in fine rows - 16 per pitch, or 0.2 mm.
      if (shape.lid && (shape.lid.kind !== 'schraube' || shape.threadFits)) {
        const fine = shape.lid.kind === 'schraube' ? shape.lid.pitch / 16 : 0.2
        const z0 = Math.max(a, shape.lid.z0 - (shape.lid.kind === 'schraube' ? 12 : 0)), z1 = Math.min(b, shape.lid.z1)
        if (z1 > z0) {
          const keep = zs.filter((z) => z < z0 - 1e-6 || z > z1 + 1e-6)
          const n = Math.ceil((z1 - z0) / fine)
          zs = [...keep, ...Array.from({ length: n + 1 }, (_, i) => z0 + ((z1 - z0) * i) / n)].sort((x, y) => x - y)
        }
      }
      zs = withEdgeRows(withPhotoRows(zs, a, b, !photoOutside), a, b, false)
      const list = zs.map((z) => innerRow(z))
      zs.forEach((z, i) => innerAtZ.set(z, list[i]))
      for (let i = 0; i < list.length - 1; i++) if (!inZone(zs[i], zs[i + 1])) wallBetween([list[i], list[i + 1]])
      return list
    }
    // Inner floor at foot + bottom thickness; below it, with a hollow foot, a cavity for the drip tray.
    // Without a bottom (lamp over an LED puck, or a bottom of 0 mm): inner wall all the way down.
    const floorTop = foot + floor
    const innerRows = lowpoly || fineInner ? rows : Math.max(8, Math.ceil(rows / 4))
    const inner = innerWall(floorTop, Htop, (Htop - floorTop) / innerRows)
    const skirt = foot > 0 ? innerWall(0, foot, 4) : null
    // Zones: outer and inner wall with holes in between; open at the bottom for the cable slot.
    for (const zn of zones) {
      const thetas = Array.from({ length: segments }, (_, j) => (2 * Math.PI * j) / segments)
      const step = zn.kind === 'cutout' ? cutoutStep(p) : 0.5
      const n = Math.max(2, Math.ceil((zn.z1 - zn.z0) / step))
      const zs = Array.from({ length: n + 1 }, (_, i) => (i === n ? zn.z1 : zn.z0 + ((zn.z1 - zn.z0) * i) / n))
      const field = zn.kind === 'cutout' ? cutoutFieldFor(p, shape, zn) : notchFieldFor(p, shape, zn)
      const F = zs.map((z) => thetas.map((th) => field(th, z)))
      const at = (rad) => (th, z) => { const r = rad(th, z); return [r * Math.cos(th), r * Math.sin(th), z] }
      wallZone({
        thetas, zs, F, outer: at(outerRadius), inner: at(innerRadius),
        bottom: { outer: outerAtZ.get(zn.z0), inner: innerAtZ.get(zn.z0), open: Boolean(zn.open) },
        top: { outer: outerAtZ.get(zn.z1), inner: innerAtZ.get(zn.z1) },
        tris, addVertex, locked,
      })
    }
    const innerTop = inner[inner.length - 1]
    // The outer top row turned with a relief's grid: joined to the inner one by the nearest whole column.
    const shift = gridTurn ? ((Math.round(gridTurn(Htop) / ((2 * Math.PI) / segments)) % segments) + segments) % segments : 0
    for (let j = 0; j < segments; j++) {
      const k = (j + 1) % segments
      const a = top[(j - shift + segments) % segments], b = top[(k - shift + segments) % segments]
      tris.push(a, b, innerTop[k])
      tris.push(a, innerTop[k], innerTop[j])
    }
    const openBottom = zones.some((zn) => zn.open && zn.z0 === 0)
    if (floorTop === 0) {
      // No bottom: at the bottom only the rim between outer and inner wall (for the cable slot the zone makes it).
      if (!openBottom) {
        for (let j = 0; j < segments; j++) {
          const k = (j + 1) % segments
          tris.push(bottomRing[j], inner[0][k], bottomRing[k])
          tris.push(bottomRing[j], inner[0][j], inner[0][k])
        }
      }
    } else {
      try {
        let under
        if (foot > 0) {
          // Foot: inner wall from 0 to `foot`, at the bottom a ring between the outer wall and the foot wall.
          if (!openBottom) {
            const coords = []
            for (const i of [...skirt[0], ...bottomRing]) coords[i] = xyOf(i)
            for (const [a, b, c] of zipRings(skirt[0], bottomRing, coords)) tris.push(a, c, b)
          }
          under = capWithHoles(skirt[skirt.length - 1], foot, drains, true, verts, tris, addVertex)
        } else {
          // Outer bottom: drain holes go through, sockets and recesses are blind from below.
          const loops = capWithHoles(bottomRing, 0, [...drains, ...blind], true, verts, tris, addVertex)
          under = loops.slice(0, drains.length)
          blindHoles(loops.slice(drains.length))
        }
        // Inner floor on top; the drain holes sit lower by the slope, so the water runs to them.
        const upper = capWithHoles(inner[0], floorTop, drains.map((h) => ({ ...h, z: floorTop - slope })), false, verts, tris, addVertex)
        drains.forEach((_, k) => holeWall(under[k], upper[k], tris))
      } catch (error) {
        if (!p.vaseV2 && !refineSpokeWindows && (layout.lamp === 'haengend' || layout.lamp === 'stehend') && p.lampSpokes >= 2) {
          return buildVaseInternal(input, { part, positions: withPositions, photos }, { fineInner, refineSpokeWindows: true })
        }
        throw error
      }
    }
  }

  // With a teapot lid the body is lower than the vase, and the lid may be its widest part: the frame the editor fits
  // the vase into is the whole vase's, lid included.
  let extent = null
  if (teapot) {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, H]
    for (let i = 0; i < verts.length; i += 3) for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], verts[i + k])
      max[k] = Math.max(max[k], verts[i + k])
    }
    for (const z of rowHeights(teapot.cut, H, H / rows, [])) for (let j = 0; j < segments; j++) {
      const theta = (2 * Math.PI * j) / segments, r = outerRadius(theta, z)
      const x = r * Math.cos(theta), y = r * Math.sin(theta)
      min[0] = Math.min(min[0], x); max[0] = Math.max(max[0], x)
      min[1] = Math.min(min[1], y); max[1] = Math.max(max[1], y)
    }
    extent = { min, max }
  }

  // A shade for the wall: the front half of the body (towards -y, where a picture or a word faces), cut through the
  // axis and closed by a flat back. Any form, cross-section and pattern comes through: the cut goes through the mesh.
  let finalVerts = verts, finalTris = tris, finalLocked = locked
  if (layout.lamp === 'wand') {
    try {
      const half = halveMesh(verts, tris)
      finalVerts = half.vertices
      finalTris = half.indices
      finalLocked = []
    } catch (error) {
      if (!fineInner) return buildVaseInternal(input, { part, positions: withPositions, photos }, { fineInner: true, refineSpokeWindows })
      throw error
    }
  }
  const positions = withPositions ? new Float32Array(finalTris.length * 3) : new Float32Array(0)
  if (withPositions) {
    for (let t = 0; t < finalTris.length; t++) {
      const v = finalTris[t] * 3
      positions[t * 3] = finalVerts[v]
      positions[t * 3 + 1] = finalVerts[v + 1]
      positions[t * 3 + 2] = finalVerts[v + 2]
    }
  }
  return {
    params: p,
    positions,
    triangleCount: finalTris.length / 3,
    indices: Uint32Array.from(finalTris),
    vertices: Float64Array.from(finalVerts),
    size: { width: p.diameter, depth: p.diameter, height: H },
    flat: lowpoly,
    section: { starShaped: section.starShaped, valid: section.valid },
    grid: { segments, rows },
    // Bottom: where holes, sockets and recesses sit and what was adjusted (notes for the page).
    floor: { foot: layout.foot, thickness: layout.floor, slope: layout.slope, drains: layout.drains, blind: layout.blind, legs: layout.legs },
    notes: layout.notes,
    // The sizes the rim's and the bottom's edges really got (mm; 0: straight).
    edges: edge,
    // Triangles that are shape and should get no surface pattern (hole walls), 1 each.
    locked: lockedMask(finalTris.length / 3, finalLocked),
    extent,
    // The photos in the wall, the floor's layout they were laid out by, and how thick the wall is at a spot with its
    // pattern: for whoever draws the shade lit.
    photo,
    layout,
    wallAt: photo ? (theta, z) => (plainOuter(theta, z) - plainInner(theta, z)) / Math.max(1e-6, shape.outerAt(theta, z) - shape.behind(theta, z, 1)) : null,
  }
}

/**
 * Rows for a relief from 0 to top: `step` apart where its cells are widest, closer where they are smaller (down to a
 * third of that, and never under 0.12 mm), so the rows keep pace with the pattern. At most MAX_ROWS rows.
 */
function reliefRowHeights(relief, top, step) {
  let widest = 0
  for (let k = 0; k <= 64; k++) widest = Math.max(widest, relief.cellAt((k / 64) * top))
  const spacing = (z) => Math.max(0.12, step * clamp(relief.cellAt(z) / Math.max(1e-6, widest), 1 / 3, 1))
  // Count the rows first, then stretch them to end exactly at the top.
  const zs = [0]
  while (zs[zs.length - 1] < top - 1e-9 && zs.length < MAX_ROWS) zs.push(Math.min(top, zs[zs.length - 1] + spacing(zs[zs.length - 1])))
  zs[zs.length - 1] = top
  return zs
}

/** The knob of a teapot lid and the hole it sits in: as wide as the top allows, between 12 and 28 mm. */
export function teapotKnob(p, shape) {
  const d = clamp(0.9 * shape.minOuterAt(p.height), 12, 28)
  const peg = clamp(0.16 * d, 2, 3.5)
  // The hole goes into the lid's top, not through it: as deep as the top allows, the peg a little shorter.
  const depth = Math.max(0.8, Math.min(p.lidThickness - 0.8, 3))
  return { d, h: 0.75 * d, peg, hole: peg + 0.15, depth, pegLength: depth - 0.2 }
}

/**
 * The teapot lid: the vase's own wall from the cut up to the rim, closed at the top (`lidThickness`), hollow inside
 * as the vase is, and below the cut a lip (1.6 mm wall) that goes into the opening with `lidClearance` all round. It
 * rests on the body's rim with its own wall, flush. With a knob, a blind hole in the middle of the top for its peg.
 */
/**
 * The teapot lid's lip at `n` angles: its outer radius follows the opening (per angle the narrowest place along
 * the lip, less the clearance), its inner radius is 1.6 mm in from that and at least 0.6 mm inside the lid's inner
 * wall at the flange `zf`, which carries the lip; `zt` is the underside of the lid's top.
 */
function teapotLip(p, shape, teapot, n) {
  const { cut, lip } = teapot
  const LIP_WALL = 1.6, FLANGE = 1.6
  const zf = cut + FLANGE
  const zt = p.height - Math.min(p.lidThickness, teapot.height - 1)
  const lipO = new Float64Array(n), lipI = new Float64Array(n)
  for (let j = 0; j < n; j++) {
    const a = (2 * Math.PI * j) / n
    let m = Infinity
    for (let i = 0; i <= 8; i++) m = Math.min(m, shape.innerAt(a, cut - lip + (lip * i) / 8))
    lipO[j] = m - p.lidClearance
    lipI[j] = Math.min(lipO[j] - LIP_WALL, shape.innerAt(a, zf) - 0.6)
  }
  return { lipO, lipI, zf, zt }
}

/**
 * A ledge facing down that a printer still lays without supports: the flange under the lip is one when the lid
 * prints upside down, at least the lip's wall and the clearance wide (about 2 mm), wider where the vase widens
 * inside above the joint.
 */
const TEAPOT_LEDGE = 3

/**
 * Where the teapot lid overhangs more than 45 degrees as it is printed, upside down on its top: an outer wall that
 * narrows towards the rim leans out there, an inner wall that widens towards it leans in, and the flange that carries
 * the lip is a ledge facing down (counted from `TEAPOT_LEDGE` mm). Ranges in the vase's heights, as for the body,
 * each with its steepest share of the normal pointing down (the sine of the angle).
 */
function teapotOverhangs(p, shape, teapot) {
  const H = p.height, N = 180, dz = 0.5
  const limit = Math.sin(Math.PI / 4)
  const { lipI, zf, zt } = teapotLip(p, shape, teapot, N)
  // Share of a wall's normal that points down once the lid is turned over: the part pointing up on the vase.
  const turned = (at, th, z, sign) => {
    const r = at(th, z)
    const rTheta = (at(th + 1e-3, z) - at(th - 1e-3, z)) / 2e-3
    const rZ = (at(th, z + dz) - at(th, z - dz)) / (2 * dz)
    return (sign * -r * rZ) / Math.hypot(r, rTheta, r * rZ)
  }
  const rows = []
  for (let z = teapot.cut + dz; z < H - dz; z += 1) {
    let worst = 0
    for (let k = 0; k < N; k++) {
      const th = (2 * Math.PI * k) / N
      // The outer wall faces away from the axis, the inner wall towards it.
      worst = Math.max(worst, turned(shape.outerAt, th, z, 1))
      if (z - dz > zf && z + dz < zt) worst = Math.max(worst, turned(shape.innerAt, th, z, -1))
    }
    if (worst > limit) rows.push({ z, worst })
  }
  let ledge = 0
  for (let j = 0; j < N; j++) ledge = Math.max(ledge, shape.innerAt((2 * Math.PI * j) / N, zf) - lipI[j])
  if (ledge > TEAPOT_LEDGE) rows.push({ z: zf, worst: 1 })
  rows.sort((a, b) => a.z - b.z)
  const ranges = []
  for (const { z, worst } of rows) {
    const last = ranges.at(-1)
    if (last && z - last.to <= 1.01) { last.to = z; last.max = Math.max(last.max, worst) } else ranges.push({ from: z, to: z, max: worst })
  }
  return ranges
}

function teapotLidMesh({ p, shape, H, segments, rows, outerRadius, teapot }) {
  const b = new MeshBuilder()
  const n = segments
  const { cut, lip } = teapot
  const FLANGE = 1.6
  const angle = (j) => (2 * Math.PI * j) / n
  const ringOf = (table, z) => Array.from(table, (r, j) => b.addVertex(r * Math.cos(angle(j)), r * Math.sin(angle(j)), z))
  // Outer wall: the vase's own surface, at the body's angles - the joint's points are the body's rim.
  const outerRows = rowHeights(cut, H, H / rows, []).map((z) => b.ring(n, (a) => outerRadius(a, z), z))
  b.wall(outerRows)
  // The lip follows the opening.
  const { lipO, lipI, zf, zt } = teapotLip(p, shape, teapot, n)
  if (Math.min(...lipI) < 2) throw new Error('die Öffnung ist zu eng für eine Lippe')
  const steps = Math.max(2, Math.ceil(lip / 2))
  const lipOuter = Array.from({ length: steps + 1 }, (_, i) => ringOf(lipO, cut - lip + (lip * i) / steps))
  const lipInner = Array.from({ length: steps + 1 }, (_, i) => ringOf(lipI, cut - lip + ((lip + FLANGE) * i) / steps))
  b.wall(lipOuter)
  b.wall(lipInner, true)
  // The seat on the body's rim (facing down), and the lip's lower end.
  b.band(outerRows[0], lipOuter[steps], false)
  b.band(lipOuter[0], lipInner[0], false)
  // Inside: the vase's inner wall up to the top's underside, standing on a flange that carries the lip.
  if (zt - zf >= 1) {
    const k = Math.max(2, Math.ceil((zt - zf) / Math.max(1, H / rows)))
    const inner = Array.from({ length: k + 1 }, (_, i) => {
      const z = zf + ((zt - zf) * i) / k
      return b.ring(n, (a) => shape.innerAt(a, z), z)
    })
    b.band(inner[0], lipInner[steps], true)
    b.wall(inner, true)
    b.cap(inner[k], zt, [], true)
  } else {
    b.cap(lipInner[steps], zf, [], true)
  }
  // The top, with the knob's hole: a blind hole, its floor facing up (omitted when the neck is too narrow for the hole).
  const rawKnob = p.lidKnob === 'ja' ? teapotKnob(p, shape) : null
  const knob = rawKnob && shape.minOuterAt(p.height) >= rawKnob.hole + 0.8 ? rawKnob : null
  const loops = b.cap(outerRows[outerRows.length - 1], H, knob ? [{ cx: 0, cy: 0, r: knob.hole }] : [], false)
  if (knob) {
    const rim = loops[0]
    const floor = rim.map((v) => b.addVertex(b.verts[v * 3], b.verts[v * 3 + 1], H - knob.depth))
    holeWall(floor, rim, b.tris)
    const c = b.addVertex(0, 0, H - knob.depth)
    for (let k = 0; k < floor.length; k++) b.tris.push(c, floor[k], floor[(k + 1) % floor.length])
  }
  return { ...b.mesh(), knob }
}

/** The knob of a teapot lid, standing on the lid's top with its peg in the hole: turned, a waist and a round head. */
export function teapotKnobMesh(p, shape) {
  const { d, h, peg, pegLength } = teapotKnob(p, shape)
  const z = p.height
  const b = new MeshBuilder()
  // Profile counter-clockwise; printed upside down on its flat head, every flank at most about 45 degrees.
  b.lathe([
    [0, z - pegLength], [peg, z - pegLength], [peg, z], [0.4 * d, z], [0.4 * d, z + 0.1 * h], [0.22 * d, z + 0.38 * h],
    [0.38 * d, z + 0.58 * h], [0.48 * d, z + 0.76 * h], [0.44 * d, z + 0.88 * h], [0.36 * d, z + h], [0, z + h],
  ], 64)
  return { ...b.mesh(), d }
}

function lockedMask(count, list) {
  const out = new Uint8Array(count)
  for (const t of list) out[t] = 1
  return out
}

/**
 * Row heights from a to b, at most `step` apart; zones in `zones` ({ z0, z1 }) get
 * only their borders (the module meshes in between). Without zones exactly even.
 */
function rowHeights(a, b, step, zones) {
  const cuts = [a, b]
  for (const zn of zones) for (const z of [zn.z0, zn.z1]) if (z > a + 1e-9 && z < b - 1e-9) cuts.push(z)
  const sorted = [...new Set(cuts)].sort((x, y) => x - y)
  const out = []
  for (let k = 0; k < sorted.length - 1; k++) {
    const p = sorted[k], q = sorted[k + 1]
    if (zones.some((zn) => zn.z0 === p && zn.z1 === q)) { out.push(p); continue }
    // Without zones exactly the previous division; with zones at most `step` per row.
    const count = Math.max(1, zones.length ? Math.ceil((q - p) / step - 1e-9) : Math.round((q - p) / step))
    for (let i = 0; i < count; i++) out.push(p + ((q - p) * i) / count)
  }
  out.push(b)
  return out
}

/**
 * Row heights by curvature (Douglas-Peucker in the r-z plane): from a to b as few rows as
 * possible, while the chord between two rows deviates at most `tol` mm from the profile `radiusAt(z)`
 * and no row is taller than `maxStep`. Zones (cut-out, cable slot) only with their
 * borders, as in rowHeights.
 */
export function adaptiveRows(radiusAt, a, b, tol, maxStep, zones = []) {
  const cuts = [a, b]
  for (const zn of zones) for (const z of [zn.z0, zn.z1]) if (z > a + 1e-9 && z < b - 1e-9) cuts.push(z)
  const sorted = [...new Set(cuts)].sort((x, y) => x - y)
  const out = []
  for (let k = 0; k < sorted.length - 1; k++) {
    const p0 = sorted[k], p1 = sorted[k + 1]
    out.push(p0)
    if (zones.some((zn) => zn.z0 === p0 && zn.z1 === p1)) continue
    // Sample finely (every 0.25 mm), then insert rows where the chord deviates the most.
    const n = Math.max(2, Math.ceil((p1 - p0) / 0.25))
    const zs = Array.from({ length: n + 1 }, (_, i) => (i === n ? p1 : p0 + ((p1 - p0) * i) / n))
    const rs = zs.map((z) => radiusAt(z))
    const picked = new Set([0, n])
    const stack = [[0, n]]
    while (stack.length) {
      const [i0, i1] = stack.pop()
      if (i1 - i0 < 2) continue
      const dz = zs[i1] - zs[i0], dr = rs[i1] - rs[i0]
      const len = Math.hypot(dz, dr) || 1
      let worst = 0, at = (i0 + i1) >> 1
      for (let i = i0 + 1; i < i1; i++) {
        // Distance of the profile point from the chord in the r-z plane.
        const d = Math.abs(dr * (zs[i0] - zs[i]) - (rs[i0] - rs[i]) * dz) / len
        if (d > worst) { worst = d; at = i }
      }
      if (worst > tol || dz > maxStep) {
        picked.add(at)
        stack.push([i0, at], [at, i1])
      }
    }
    for (const i of [...picked].sort((x, y) => x - y).slice(1, -1)) out.push(zs[i])
  }
  out.push(b)
  return out
}

/** Grid spacing in the cut-out (mm): fine enough for webs of `cutoutWeb`. */
function cutoutStep(p) {
  const base = { entwurf: 1.2, standard: 0.7, fein: 0.45 }[p.quality]
  return Math.max(0.3, Math.min(base, p.cutoutWeb / 2.5))
}

/** Cable slot: a rectangle from the bottom (width measured as an arc on the outside), at 0 degrees; solid above it. */
function notchFieldFor(p, shape, zn) {
  return (theta, z) => {
    let a = theta % (2 * Math.PI)
    if (a > Math.PI) a -= 2 * Math.PI
    const s = Math.abs(a) * shape.R(z) * shape.section.mean
    return Math.max(s - p.lampNotch / 2, z - p.lampNotchHeight)
  }
}

/**
 * Hole field for a zone: cells by the largest circumference in it, webs equally wide at every height,
 * borders solid; with "only whole holes" (cutoutEdge 'ganz') cells cut by the border stay closed.
 * `rows` on the field: whole rows of holes.
 */
function cutoutFieldFor(p, shape, zn) {
  const mean = shape.section.mean
  let Rref = 0
  for (let k = 0; k <= 64; k++) Rref = Math.max(Rref, shape.R(zn.z0 + ((zn.z1 - zn.z0) * k) / 64) * mean)
  const band = 0.75 * p.cutoutWeb
  const whole = p.cutoutEdge === 'ganz' ? { z0: zn.z0 + band, z1: zn.z1 - band } : null
  const { field, rows } = cutoutPattern(p, { Rref, scale: (z) => Math.max(0.05, (shape.R(z) * mean) / Rref), whole })
  return Object.assign((theta, z) => Math.max(field(theta, z), band - (z - zn.z0), band - (zn.z1 - z)), { rows })
}

/**
 * Only the body, without the surface effect (facets stay, they are shape) - for the
 * vase mode of the surface tool, which applies the patterns itself. Returns the
 * triangles (9 numbers each), the settings used and, per triangle, whether it is locked
 * (hole walls: no pattern there).
 */
export function vaseBody(input) {
  const p = normalizeParams({ ...input, effect: input?.effect === 'lowpoly' ? 'lowpoly' : 'keine', quality: 'standard' })
  const mesh = buildVase(p)
  return { soup: mesh.positions, params: mesh.params, section: mesh.section, locked: mesh.locked }
}

/** Short name (for Layerling) and file name, e.g. "Vase 6-Eck, 48 Rillen" / "vase-flasche-6eck-48-rillen". */
export function describeVase(input) {
  const p = normalizeParams(input)
  const sec = {
    kreis: ['', ''],
    vieleck: [`${p.polySides}-Eck`, `${p.polySides}eck`],
    welle: [`${p.sectionWaves} ${{ lamellen: 'Lamellen', bogen: 'Bögen' }[p.sectionWaveStyle] ?? 'Wellen'}`, `${{ lamellen: 'lamellen', bogen: 'boegen' }[p.sectionWaveStyle] ?? 'welle'}${p.sectionWaves}`],
    gezeichnet: [`gezeichnet (${SYMMETRIES[p.drawSymmetry]})`, 'gezeichnet'],
  }[p.section]
  // Transition: "Kreis zu 5-Eck" / "kreis-zu-5eck".
  if (p.section2 !== 'keiner') {
    const q = secondSectionParams(p)
    const to = { kreis: ['Kreis', 'kreis'], vieleck: [`${q.polySides}-Eck`, `${q.polySides}eck`], welle: [`${q.sectionWaves} ${{ lamellen: 'Lamellen', bogen: 'Bögen' }[q.sectionWaveStyle] ?? 'Wellen'}`, `welle${q.sectionWaves}`], gezeichnet: ['gezeichnet', 'gezeichnet'] }[q.section]
    sec[0] = `${sec[0] || 'Kreis'} zu ${to[0]}`
    sec[1] = `${sec[1] || 'kreis'}-zu-${to[1]}`
  }
  const eff = {
    keine: ['glatt', 'glatt'],
    rillen: p.ribCount > 0 && p.ribDepth > 0 ? [`${p.ribCount} Rillen`, `${p.ribCount}-rillen`] : ['glatt', 'glatt'],
    streifen: [`${p.stripeCount} Streifen`, `${p.stripeCount}-streifen`],
    voronoi: ['Voronoi', 'voronoi'],
    lowpoly: ['Facetten', 'facetten'],
  }[p.effect] ?? [PATTERNS[p.effect] ?? p.effect, p.effect]
  const curve = p.twistMode === 'kurve'
  const twist = curve ? ['mit Drehkurve', 'drehkurve'] : p.twist ? [`${p.twist}° verdreht`, `${p.twist < 0 ? 'links' : ''}${Math.abs(p.twist)}grad`] : ['', '']
  const sway = !curve && p.swayAngle > 0 && p.swayCount > 0 ? ['pendelnd', 'pendel'] : ['', '']
  const name = ['Vase', [sec[0], eff[0], twist[0], sway[0]].filter(Boolean).join(', ')].join(' ')
  const slug = ['vase', p.profile, sec[1], eff[1], twist[1], sway[1]].filter(Boolean).join('-').replace(/[^a-z0-9-]/g, '')
  return { name, slug }
}

/**
 * Printed volume for weight and filament (computed without infill, walls solid).
 * Body 'hohl': the volume of the mesh. Body 'voll': in vase mode the slicer prints one line (`lineWidth`) along
 * the outer surface and a bottom of VASE_MODE_BOTTOM mm - so surface x line width + bottom area x
 * bottom thickness (slits for ribs count with both their sides: the line runs in there and back out).
 * Returns { mm3, mode } - printWeight works out grams and metres per material.
 */
export function printVolume(input, positions) {
  const p = normalizeParams(input)
  if (p.body === 'hohl') return { mm3: Math.abs(meshVolume(positions)), mode: 'hohl' }
  let zMin = Infinity, zMax = -Infinity
  for (let i = 2; i < positions.length; i += 3) {
    zMin = Math.min(zMin, positions[i])
    zMax = Math.max(zMax, positions[i])
  }
  const eps = 1e-4 * (zMax - zMin || 1)
  let side = 0, bottom = 0
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2]
    const ux = positions[i + 3] - ax, uy = positions[i + 4] - ay, uz = positions[i + 5] - az
    const wx = positions[i + 6] - ax, wy = positions[i + 7] - ay, wz = positions[i + 8] - az
    const nz = ux * wy - uy * wx
    const area = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, nz) / 2
    const lowest = Math.max(az, positions[i + 5], positions[i + 8]) <= zMin + eps
    const highest = Math.min(az, positions[i + 5], positions[i + 8]) >= zMax - eps
    if (lowest && nz < 0) bottom += area
    else if (!(highest && nz > 0)) side += area
  }
  return { mm3: side * p.lineWidth + bottom * VASE_MODE_BOTTOM, mode: 'vasenmodus' }
}

/** Grams and metres of filament (1.75 mm) for a printed volume in mm^3. */
export function printWeight(mm3, material = 'pla') {
  const m = MATERIALS[material] ?? MATERIALS.pla
  return { grams: (mm3 / 1000) * m.density, meters: mm3 / (Math.PI * (FILAMENT_DIAMETER / 2) ** 2) / 1000, material: m.label }
}

/** Volume in mm^3 (divergence theorem) - for weight and filament. */
export function meshVolume(positions) {
  let v = 0
  // Read in place: a view of nine numbers made for every triangle was most of the time, and a plain list has no subarray.
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2]
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5]
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8]
    v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)
  }
  return v / 6
}

/** Binary STL (Z up), as every slicer and Layerling reads it. */
export function toBinaryStl(positions, name = 'Vase') {
  const count = positions.length / 9
  const buffer = new ArrayBuffer(84 + count * 50)
  const view = new DataView(buffer)
  const header = `Vasen-Generator: ${name}`.slice(0, 80)
  for (let i = 0; i < header.length; i++) view.setUint8(i, header.charCodeAt(i) & 0x7f)
  view.setUint32(80, count, true)
  let o = 84
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2]
    const ux = positions[i + 3] - ax, uy = positions[i + 4] - ay, uz = positions[i + 5] - az
    const vx = positions[i + 6] - ax, vy = positions[i + 7] - ay, vz = positions[i + 8] - az
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const len = Math.hypot(nx, ny, nz) || 1
    nx /= len; ny /= len; nz /= len
    view.setFloat32(o, nx, true); view.setFloat32(o + 4, ny, true); view.setFloat32(o + 8, nz, true)
    o += 12
    for (let k = 0; k < 9; k++) {
      view.setFloat32(o, positions[i + k], true)
      o += 4
    }
    view.setUint16(o, 0, true)
    o += 2
  }
  return new Uint8Array(buffer)
}

/**
 * For Layerling's `import_mesh`: Y points up there. Rotation about X by
 * -90 degrees: (x, y, z) -> (x, z, -y). A true rotation, so the
 * winding of the triangles - and with it outside/inside - is kept.
 */
export function toLayerlingPositions(positions) {
  const out = new Array(positions.length)
  for (let i = 0; i < positions.length; i += 3) {
    out[i] = Math.round(positions[i] * 1000) / 1000
    out[i + 1] = Math.round(positions[i + 2] * 1000) / 1000
    out[i + 2] = Math.round(-positions[i + 1] * 1000) / 1000
  }
  return out
}

/** A ZIP without compression (method 0) - enough to pack an STL file. */
export function storedZip(files) {
  const crcTable = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crcTable[n] = c >>> 0
  }
  const crc32 = (data) => {
    let c = 0xffffffff
    for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const encoder = new TextEncoder()
  const parts = []
  const central = []
  let offset = 0
  for (const file of files) {
    const name = encoder.encode(file.name)
    const crc = crc32(file.data)
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(8, 0, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, file.data.length, true)
    local.setUint32(22, file.data.length, true)
    local.setUint16(26, name.length, true)
    parts.push(new Uint8Array(local.buffer), name, file.data)
    const entry = new DataView(new ArrayBuffer(46))
    entry.setUint32(0, 0x02014b50, true)
    entry.setUint16(4, 20, true)
    entry.setUint16(6, 20, true)
    entry.setUint32(16, crc, true)
    entry.setUint32(20, file.data.length, true)
    entry.setUint32(24, file.data.length, true)
    entry.setUint16(28, name.length, true)
    entry.setUint32(42, offset, true)
    central.push(new Uint8Array(entry.buffer), name)
    offset += 30 + name.length + file.data.length
  }
  const centralSize = central.reduce((s, a) => s + a.length, 0)
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, centralSize, true)
  end.setUint32(16, offset, true)
  const all = [...parts, ...central, new Uint8Array(end.buffer)]
  const out = new Uint8Array(all.reduce((s, a) => s + a.length, 0))
  let pos = 0
  for (const a of all) {
    out.set(a, pos)
    pos += a.length
  }
  return out
}
