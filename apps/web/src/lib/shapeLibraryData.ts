/**
 * Plain data of the shape library shared between the editor (shapeLibrarySections.ts, shapeCatalog.ts)
 * and the user guide build (scripts/build-guide.mjs): sections, order, label keys and picture paths.
 *
 * Keep this module to plain data and pure functions with type-only imports so plain Node can import
 * it directly during `npm run guide` without pulling in Three.js or React.
 */
import type { MessageKey } from "./messages.en";

export type ShapeLibrarySectionId =
  | "basic"
  | "vessels"
  | "holes"
  | "connections"
  | "enclosure"
  | "mechanics"
  | "machineParts"
  | "systems"
  | "wallSystem"
  | "lettering"
  | "decorative"
  | "helpers"
  | "architecture"
  | "bricks"
  | "bricksBuild"
  | "bricksMotion"
  | "bricksHinge"
  | "bricksAdapter"
  | "other";

/**
 * The sections and their shapes, in the order they are listed. A shape belongs to one section only; words that would
 * put it into another one too (a tube is also a washer) are search words, not a second place. A shape of the library
 * that no section names lands in "other", at the end, so a new shape is never missing from the library.
 */
export const SHAPE_LIBRARY_SECTIONS: readonly { id: Exclude<ShapeLibrarySectionId, "other">; shapes: readonly string[] }[] = [
  { id: "basic", shapes: ["box", "roundedBox", "cylinder", "shapedCylinder", "slot", "ellipse", "polygon", "wedge", "cove", "profileBar", "sphere", "cone", "curvedCone", "pyramid", "trapezohedron", "gemstone", "roof", "round-roof", "half-sphere", "paraboloid", "head", "egg", "torus", "sector", "arrow"] },
  { id: "vessels", shapes: ["loft", "tube", "bentTube", "channelTee", "pipeFitting", "vase", "planter", "lampshade"] },
  { id: "holes", shapes: ["counterbore", "countersink", "teardrop", "port", "keyhole", "threadInsert", "magnetPocket", "drillJig"] },
  { id: "connections", shapes: ["thread", "washer", "finishingWasher", "turningKnob", "hinge", "foldingHandle", "dovetail", "pipeClamp"] },
  { id: "enclosure", shapes: ["screwBoss", "snapFit", "latch", "rib", "panelScale"] },
  { id: "mechanics", shapes: ["spring", "gear", "wormGearSet", "hirth", "pulley", "ropePulley", "knurl", "bearing", "tyre", "rim"] },
  // Bought parts true to size, to build a printer, a CNC router or a plotter around (PR #3160).
  { id: "machineParts", shapes: ["stepperMotor", "linearRail"] },
  { id: "systems", shapes: ["gridfinity", "toolInsert", "sbcBoard", "fan", "vesaPlate75", "energyChain", "drawerCabinet", "marbleTrack"] },
  // The hook, the box, the cup and the board for pegboards with 5 × 15 mm slots, the slot back with its peg for walls
  // on a 25 mm grid, openGrid's board, snap and connector, and the T-Clip with its seat: one kind (`skadis`), one section.
  { id: "wallSystem", shapes: ["skadis", "skadisBin", "skadisCup", "skadisBoard", "skadisRail", "skadisRailPeg", "skadisOpenGrid", "skadisOpenGridSnap", "skadisOpenGridConnector", "skadisTClip", "skadisTClipSeat", "skadisJoiner", "skadisEdgeJoiner", "skadisSnapPeg", "frenchCleat", "shelfConnector"] },
  { id: "lettering", shapes: ["text", "braille", "nameTag", "iconTag", "qrCode", "lightLetters", "tubeHolder"] },
  { id: "decorative", shapes: ["star", "heart", "crescent", "patties", "pictureFrame", "lithophane", "lithophaneStand"] },
  { id: "helpers", shapes: ["ruler"] },
  { id: "architecture", shapes: ["archPart-cottage", "archPart-brick", "archPart-victorian", "archPart-industrial", "archPart-western", "archPart-gothic", "archPart-signs", "archPart", "archPart-roof", "houseRoof", "corrugatedSheet", "windowFrame", "cagedLadder", "entryStairs", "gratingPlatform", "latticeTower"] },
  // Building bricks (brick.ts): one kind, an entry per type in a common size; flat ones first, then bricks, slopes, round ones and the rest.
  { id: "bricks", shapes: ["brick-plate", "brick-tile", "brick-jumper", "brick-corner", "brick-baseplate", "brick", "brick-slope", "brick-slopeFlat", "brick-slopeSteep", "brick-slopeInverted", "brick-ridge", "brick-round", "brick-roundPlate", "brick-cone", "brick-arch", "brick-steps", "brick-gutter", "brick-figure", "brick-movingFigure", "brick-pinHole", "brick-large", "brick-mini"] },
  // The parts that go with them: windows, doors and fences, and gears and wheels that turn on an axle of one's own, with
  // the plate with an axle hole straight down.
  { id: "bricksBuild", shapes: ["brick-window", "brick-windowWide", "brick-door", "brick-fence"] },
  { id: "bricksMotion", shapes: ["brick-gear", "brick-gearMedium", "brick-gearLarge", "brick-wheel", "brick-axleHole"] },
  { id: "bricksHinge", shapes: ["brick-hinge", "brick-hingeWide"] },
  // What makes a shape of one's own fit on bricks, or take bricks on top (Discussion #1865).
  { id: "bricksAdapter", shapes: ["brick-studHoles", "brick-undersideHole", "brick-looseStuds"] },
];

export const SHAPE_LIBRARY_SECTION_LABELS: Record<ShapeLibrarySectionId, MessageKey> = {
  basic: "library.section.basic",
  vessels: "library.section.vessels",
  holes: "library.section.holes",
  connections: "library.section.connections",
  enclosure: "library.section.enclosure",
  mechanics: "library.section.mechanics",
  machineParts: "library.section.machineParts",
  systems: "library.section.systems",
  wallSystem: "library.section.wallSystem",
  lettering: "library.section.lettering",
  decorative: "library.section.decorative",
  helpers: "library.section.helpers",
  architecture: "library.section.architecture",
  bricks: "library.section.bricks",
  bricksBuild: "library.section.bricksBuild",
  bricksMotion: "library.section.bricksMotion",
  bricksHinge: "library.section.bricksHinge",
  bricksAdapter: "library.section.bricksAdapter",
  other: "library.section.other",
};

export const SHAPE_LABEL_KEYS: Record<string, MessageKey> = {
  planter: "vase.purposePot",
  channelTee: "shape.channelTee",
  lampshade: "prop.vaseLamp",
  skadisBin: "shape.skadisBin",
  skadisCup: "shape.skadisCup",
  skadisBoard: "shape.skadisBoard",
  skadisRail: "shape.skadisRail",
  skadisRailPeg: "shape.skadisRailPeg",
  skadisOpenGrid: "shape.skadisOpenGrid",
  skadisOpenGridSnap: "shape.skadisOpenGridSnap",
  skadisOpenGridConnector: "shape.skadisOpenGridConnector",
  skadisTClip: "shape.skadisTClip",
  skadisTClipSeat: "shape.skadisTClipSeat",
  skadisJoiner: "shape.skadisJoiner",
  skadisEdgeJoiner: "shape.skadisEdgeJoiner",
  skadisSnapPeg: "shape.skadisSnapPeg",
  box: "shape.box",
  roundedBox: "shape.roundedBox",
  cylinder: "shape.cylinder",
  slot: "shape.slot",
  ellipse: "shape.ellipse",
  sphere: "shape.sphere",
  cone: "shape.cone",
  pyramid: "shape.pyramid",
  trapezohedron: "shape.trapezohedron",
  wedge: "shape.wedge",
  cove: "shape.cove",
  profileBar: "shape.profileBar",
  corrugatedSheet: "shape.corrugatedSheet",
  gemstone: "shape.gemstone",
  pictureFrame: "shape.pictureFrame",
  lithophane: "shape.lithophane",
  lithophaneStand: "shape.lithophaneStand",
  windowFrame: "shape.windowFrame",
  vesaPlate: "shape.vesaPlate",
  vesaPlate75: "shape.vesaPlate",
  vesaPlate100: "shape.vesaPlate100",
  pipeClamp: "shape.pipeClamp",
  cagedLadder: "shape.cagedLadder",
  entryStairs: "shape.entryStairs",
  houseRoof: "shape.houseRoof",
  marbleTrack: "shape.marbleTrack",
  gratingPlatform: "shape.gratingPlatform",
  latticeTower: "shape.latticeTower",
  panelScale: "shape.panelScale",
  tyre: "shape.tyre",
  rim: "shape.rim",
  // Building bricks (brick.ts): the kind's own entry is the 2 x 4 brick, every other entry is named after its type.
  brick: "shape.brick",
  braille: "shape.braille",
  "brick-plate": "brick.entry.plate",
  "brick-tile": "brick.entry.tile",
  "brick-jumper": "brick.entry.jumper",
  "brick-baseplate": "brick.entry.baseplate",
  "brick-corner": "brick.entry.corner",
  "brick-slope": "brick.entry.slope",
  "brick-slopeFlat": "brick.entry.slopeFlat",
  "brick-slopeSteep": "brick.entry.slopeSteep",
  "brick-slopeInverted": "brick.entry.slopeInverted",
  "brick-ridge": "brick.entry.ridge",
  "brick-round": "brick.entry.round",
  "brick-roundPlate": "brick.entry.roundPlate",
  "brick-cone": "brick.entry.cone",
  "brick-pinHole": "brick.entry.pinHole",
  "brick-arch": "brick.entry.arch",
  "brick-large": "brick.entry.large",
  "brick-mini": "brick.entry.mini",
  "brick-window": "brick.entry.window",
  "brick-windowWide": "brick.entry.windowWide",
  "brick-door": "brick.entry.door",
  "brick-fence": "brick.entry.fence",
  "brick-gear": "brick.entry.gear",
  "brick-gearMedium": "brick.entry.gearMedium",
  "brick-gearLarge": "brick.entry.gearLarge",
  "brick-wheel": "brick.entry.wheel",
  "brick-hinge": "brick.entry.hinge",
  "brick-hingeWide": "brick.entry.hingeWide",
  "brick-axleHole": "brick.entry.axleHole",
  "brick-gutter": "brick.entry.gutter",
  "brick-steps": "brick.entry.steps",
  "brick-figure": "brick.type.figure",
  "brick-movingFigure": "brick.type.movingFigure",
  "brick-studHoles": "brick.type.studHoles",
  "brick-undersideHole": "brick.type.undersideHole",
  "brick-looseStuds": "brick.type.looseStuds",
  // Building parts (archPartShape.ts): one entry per style of the catalogue, named after the style.
  archPart: "archPart.cat.klassisch",
  "archPart-cottage": "archPart.cat.cottage",
  "archPart-brick": "archPart.cat.klinker_stadthaus",
  "archPart-victorian": "archPart.cat.viktorianisch",
  "archPart-industrial": "archPart.cat.industrie",
  "archPart-western": "archPart.cat.western",
  "archPart-gothic": "archPart.cat.gotik",
  "archPart-signs": "archPart.cat.schilder",
  "archPart-roof": "archPart.cat.dach",
  text: "shape.text",
  nameTag: "shape.nameTag",
  iconTag: "shape.iconTag",
  qrCode: "shape.qrCode",
  lightLetters: "shape.lightLetters",
  tubeHolder: "shape.tubeHolder",
  toolInsert: "shape.toolInsert",
  sbcBoard: "shape.sbcBoard",
  fan: "shape.fan",
  stepperMotor: "shape.stepperMotor",
  linearRail: "shape.linearRail",
  linearCarriage: "shape.linearCarriage",
  foldingHandle: "shape.foldingHandle",
  frenchCleat: "shape.frenchCleat",
  drawerCabinet: "shape.drawerCabinet",
  energyChain: "shape.energyChain",
  roof: "shape.roof",
  "round-roof": "shape.roundRoof",
  roundRoof: "shape.roundRoof",
  "half-sphere": "shape.halfSphere",
  halfSphere: "shape.halfSphere",
  paraboloid: "shape.paraboloid",
  curvedCone: "shape.curvedCone",
  shapedCylinder: "shape.shapedCylinder",
  head: "shape.head",
  torus: "shape.torus",
  tube: "shape.tube",
  ring: "shape.tube",
  bentTube: "shape.bentTube",
  pipeFitting: "shape.pipeFitting",
  star: "shape.star",
  heart: "shape.heart",
  crescent: "shape.crescent",
  sector: "shape.sector",
  gear: "shape.gear",
  wormGearSet: "shape.wormGearSet",
  hirth: "shape.hirth",
  pulley: "shape.pulley",
  bearing: "shape.bearing",
  ropePulley: "shape.ropePulley",
  patties: "shape.patties",
  honeycomb: "shape.honeycomb",
  hinge: "shape.hinge",
  knurl: "shape.knurl",
  dovetail: "shape.dovetail",
  skadis: "shape.skadis",
  screwBoss: "shape.screwBoss",
  snapFit: "shape.snapFit",
  latch: "shape.latch",
  rib: "shape.rib",
  teardrop: "shape.teardrop",
  keyhole: "shape.keyhole",
  arrow: "shape.arrow",
  port: "shape.port",
  loft: "shape.loft",
  vase: "shape.vase",
  egg: "shape.egg",
  counterbore: "shape.counterbore",
  countersink: "shape.countersink",
  doubleCountersink: "shape.doubleCountersink",
  washer: "shape.washer",
  finishingWasher: "shape.finishingWasher",
  turningKnob: "shape.turningKnob",
  shelfConnector: "shape.shelfConnector",
  thread: "shape.thread",
  spring: "shape.spring",
  gridfinity: "shape.gridfinity",
  polygon: "shape.polygon",
  ruler: "shape.ruler",
};

/**
 * Library tiles whose label in the shape library differs from the object's own name:
 * thread and patties list extra search hints across lines, and threadInsert / magnetPocket / drillJig
 * are tools shown in the library under their tool titles.
 */
export const SHAPE_MENU_LABEL_KEYS: Record<string, MessageKey> = {
  thread: "shape.threadMenu",
  patties: "shape.pattiesMenu",
  threadInsert: "threadInsert.title",
  magnetPocket: "magnetPocket.title",
  drillJig: "drillJig.title",
};

/** Library entries whose icon file path differs from `assets/editor/shape-icons-gray/<id>.png`. */
export const SHAPE_ICON_OVERRIDES: Readonly<Record<string, string>> = {
  gear: "assets/editor/gear-types/spur.png",
  vesaPlate75: "assets/editor/shape-icons-gray/vesaPlate.png",
  vesaPlate100: "assets/editor/shape-icons-gray/vesaPlate.png",
  energyChain: "assets/editor/shape-icons-gray/energy-chain.png",
};

/** Relative path under `apps/web/public` of a library entry's icon picture. */
export function shapeLibraryIcon(id: string): string {
  return Object.prototype.hasOwnProperty.call(SHAPE_ICON_OVERRIDES, id)
    ? SHAPE_ICON_OVERRIDES[id]
    : `assets/editor/shape-icons-gray/${id}.png`;
}

/** Message key of a library entry's label, matching what the editor's shape library tile shows. */
export function shapeLibraryLabelKey(id: string): MessageKey | undefined {
  if (Object.prototype.hasOwnProperty.call(SHAPE_MENU_LABEL_KEYS, id)) return SHAPE_MENU_LABEL_KEYS[id];
  if (Object.prototype.hasOwnProperty.call(SHAPE_LABEL_KEYS, id)) return SHAPE_LABEL_KEYS[id];
  return undefined;
}
