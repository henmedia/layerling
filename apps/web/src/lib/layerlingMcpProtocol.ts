import { effectiveEdgeChamferAngle } from "@/lib/cadOutwardEdge";
import { LAYER_CHECK_LIMITS } from "@/lib/layerCheck";
import { MAGNET_POCKET_SHAPES } from "@/lib/magnetPocket";
import { normalizeHexColor } from "@/lib/coloredImport";
import { colorWithoutName } from "@/lib/cssColorNames";
import type { PlacementWorkplane } from "@/lib/placementWorkplane";
import type { BlendDetail, GridSize, GroupResizeMode, ShapeKind, TagBack, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";
export type {
  LayerlingMcpSketchCircleInput,
  LayerlingMcpSketchPointInput,
  LayerlingMcpSketchProfileInput,
  LayerlingMcpSketchSegmentInput,
} from "@/lib/mcpSketchProfile";

export const LAYERLING_MCP_ROUTE = "/api/layerling-mcp";
export const LAYERLING_MCP_STALE_MS = 15_000;
/** The same for an editor that works on a command: several of the once-a-minute heartbeats of a hidden tab. */
export const LAYERLING_MCP_BUSY_STALE_MS = 300_000;
export const LAYERLING_MCP_HEARTBEAT_MS = 5_000;
export const LAYERLING_MCP_LONG_POLL_TIMEOUT_MS = 25_000;
export const LAYERLING_MCP_POLL_RETRY_MS = 1_000;

/** A face, or an edge or corner as faces joined with "-" ("front-right", "front-right-top"), as the view cube offers them. */
export type LayerlingMcpViewFace = "current" | "home" | "top" | "bottom" | "front" | "back" | "right" | "left" | `${string}-${string}`;

export type LayerlingMcpShapeSummary = {
  id: string;
  name: string;
  kind: ShapeKind;
  color: string;
  hole: boolean;
  locked: boolean;
  /** Lock shape (#1277): moves, turns and groups, but keeps its size, settings, name and body. */
  shapeLocked?: boolean;
  hidden: boolean;
  /** A reference image: a guide, never printed or exported. */
  referenceImage?: true;
  /** The folder of the object list the object lies in. */
  folder?: string;
  position: {
    x: number;
    z: number;
    elevation: number;
  };
  dimensions: {
    width: number;
    depth: number;
    height: number;
    size: number;
  };
  rotation: {
    x: number;
    y: number;
    z: number;
  };
  mirror: {
    x: boolean;
    y: boolean;
    z: boolean;
  };
  /** The body's own pivot, if it has one, in workplane coordinates. */
  rotationPivot: { x: number; z: number; elevation: number } | null;
  /** The build plate the object stands on, counted from 1; only while the design has several (Discussion #456). */
  plate?: number;
  edgeTreatments: unknown[];
  /**
   * Was diese Form ausmacht, ueber die Masse hinaus: Seitenzahl, Gewindegroesse,
   * Windungen, Beschriftung. Fehlt bei einem Quader, weil es dort nichts gibt.
   */
  settings?: Record<string, string | number | boolean>;
  groupedCount: number;
  /** Groups and bundles: what the group does with its parts when it is resized (Discussion #526). */
  groupResize?: GroupResizeMode;
  /** A hull: whether the holes and hollows of its parts stay open (Discussion #1440). */
  keepHoles?: boolean;
  /** A loft through three sketches or more: whether its walls run smoothly through them (Discussion #3164). */
  smooth?: boolean;
  /** A blend: over how many mm its parts flow into each other, and how finely (Discussion #2166). */
  blendRadius?: number;
  blendDetail?: BlendDetail;
  /** The lid of a U channel: whether it takes its settings from the channel, and the gap of its hooks in mm. */
  uChannelLid?: { follows: boolean; gap: number };
  importedTriangles: number;
  cadDisplayEdgeCount: number | null;
  sketchPointCount: number;
  sketchSegmentCount: number;
  /** How a sketch body was built (extrude, revolve or sweep); omitted on non-sketch shapes. */
  sketchOperation?: WorkplaneShape["sketchOperation"];
  /** Fineness of an exact revolved sketch body, when finer than standard. */
  revolveSmoothness?: NonNullable<WorkplaneShape["sketchRevolve"]>["smoothness"];
  /** A sketch body's fill (#197): its stroke or null, whether holes are left out, its inset. */
  sketchStroke?: NonNullable<WorkplaneShape["sketchProfile"]>["stroke"] | null;
  silhouette?: boolean;
  sketchInset?: NonNullable<WorkplaneShape["sketchProfile"]>["inset"] | null;
  /** A text's fill (#215) and lettering. */
  textStroke?: WorkplaneShape["textStroke"] | null;
  textSilhouette?: boolean;
  textStretch?: boolean;
  textVertical?: boolean;
  textTwoLines?: boolean;
  textPlate?: boolean;
  textSpacing?: number;
  textKerning?: boolean;
  textLetterWidth?: number;
  textFullCircle?: boolean;
  /** The curve of its own a text runs along (Discussion #1853); null on a circle or straight. */
  textPath?: WorkplaneShape["textPath"] | null;
  textEdge?: WorkplaneShape["textEdge"] | null;
  textKeyring?: WorkplaneShape["textKeyring"];
  textKeyring2?: WorkplaneShape["textKeyring2"];
  /** The cable channel on a name tag's underside (Discussion #2887). */
  textCable?: WorkplaneShape["textCable"];
  /** A layer of a name tag or icon tag laid in flush (#215). */
  textFlush?: WorkplaneShape["textFlush"];
  /** The text on a name tag's or an icon tag's back, on its bottom layer; `textBackFill` marks the part that fills it. */
  textBack?: TagBack;
  textBackFill?: boolean;
  /** Set on a body wrapped around a cylinder (#106). */
  cylinderWrap?: WorkplaneShape["cylinderWrap"];
  transparent?: boolean;
  /** The material look in the 3D view (Discussion #1529), when the object has one. */
  finish?: WorkplaneShape["finish"];
  multicolor?: boolean;
  /** The id of the body a lid or an insert was made for. */
  lidFor?: string;
  insertFor?: string;
  vaseAssembled?: number;
  /** A tyre or a rim: what is built differently from its settings or left out, and how it prints (wheelNotes). */
  wheelNotes?: string[];
  layeredText?: boolean;
  layeredIcon?: boolean;
  qrCode?: WorkplaneShape["qrCode"];
  sbcBoard?: WorkplaneShape["sbcBoard"];
  fan?: WorkplaneShape["fan"];
  stepperMotor?: WorkplaneShape["stepperMotor"];
  linearRail?: WorkplaneShape["linearRail"];
  linearCarriage?: WorkplaneShape["linearCarriage"];
  energyChain?: WorkplaneShape["energyChain"];
  foldingHandle?: WorkplaneShape["foldingHandle"];
  frenchCleat?: WorkplaneShape["frenchCleat"];
  /** A tool insert (Discussion #2427): the settings it was made with, and how many pockets it has. */
  toolInsert?: { settings: NonNullable<WorkplaneShape["toolInsert"]>["settings"]; pockets: number };
  /** A sign of light letters: the settings it was made with, and whether it was made from an outline. */
  lightLetters?: { settings: NonNullable<WorkplaneShape["lightLetters"]>["settings"]; outline?: true };
  /** A surface texture: its settings, the masks as a count, and whether it can still be changed. */
  surfaceTexture?: Record<string, unknown> & { masks: number; changeable: boolean };
  surfaceTextureLayers?: { pattern: unknown; faces: number; region?: number }[];
  /** Paint: how many strokes the body carries and the colours they show. */
  paint?: { strokes: number; colors: string[] };
  /** True on a keep-shape zone. */
  keepShapeZone?: boolean;
  /** A rounded box's own corner radii: back left, back right, front right, front left. */
  cornerFillets?: number[];
  /** A name tag's logo: where it stands, its size, and whether it is drawn with the letters or alone. */
  textLogo?: { place: string; size: number; draw: string };
  /** A group's parts. Of a group with many, the last `childrenInBrief` only say what names them. */
  children?: (LayerlingMcpShapeSummary | LayerlingMcpPartInBrief)[];
  childrenInBrief?: number;
};

export type LayerlingMcpPartInBrief = Pick<LayerlingMcpShapeSummary, "id" | "name" | "kind" | "hole"> & { groupedCount?: number };

export type LayerlingMcpSceneSummary = {
  projectId: string | null;
  projectName: string;
  notice: string;
  selectedIds: string[];
  shapeCount: number;
  workspace: WorkplaneWorkspaceSettings;
  snap: GridSize | null;
  shapes: LayerlingMcpShapeSummary[];
  /** The innermost group being edited, if any: its parts lie loose until it is closed. */
  openGroup?: { groupId: string; name: string; partIds: string[] } | null;
  /** Every group being edited, outermost first; each is a part of the one before. */
  openGroups?: { groupId: string; name: string; partIds: string[] }[];
  /** The active workplane: the base plate, or a plane set on a face; hidden means it still applies but is not drawn. */
  workplane?: { onBase: boolean; hidden: boolean; origin: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } };
  /** The files kept with the design (#820): what they are, never what they hold; layerling_get_attachment reads one. */
  attachments?: { id: string; name: string; mediaType: string; bytes: number; sha256: string }[];
  /** The selections kept under a name (layerling_select_objects with saveAs), with the ids each one remembers. */
  selectionSets?: { name: string; ids: string[] }[];
};

export type LayerlingMcpEditorSummary = {
  editorId: string;
  editorNumber: number;
  projectId: string | null;
  projectName: string;
  url: string;
  focused: boolean;
  shapeCount: number;
  selectedCount: number;
  notice: string;
  lastError: string | null;
  lastSeen: number;
};

export type LayerlingMcpCommandName =
  | "get_scene"
  | "list_objects"
  | "select_objects"
  | "hide_others"
  | "rename_project"
  | "delete_objects"
  | "move_object"
  | "create_shape"
  | "import_mesh"
  | "update_object"
  | "align_objects"
  | "match_threads"
  | "lay_flat"
  | "place_on_face"
  | "perforate_face"
  | "thread_insert"
  | "magnet_pocket"
  | "drilling_jig"
  | "sweep_sketch"
  | "push_face"
  | "paint_object"
  | "support_rib"
  | "stencil_bridges"
  | "scale_objects"
  | "mate_faces"
  | "open_group"
  | "close_group"
  | "add_to_group"
  | "take_out_of_group"
  | "group_objects"
  | "ungroup_objects"
  | "intersect_objects"
  | "hull_objects"
  | "blend_objects"
  | "cookie_cutter"
  | "make_adapter"
  | "flexi_joints"
  | "jigsaw_puzzle"
  | "make_lid"
  | "make_mold"
  | "make_cable_channel"
  | "bar_between_points"
  | "loft_sketches"
  | "boolean_cut"
  | "separate_parts"
  | "split_objects"
  | "wrap_around_cylinder"
  | "take_rotation_as_zero"
  | "texture_surface"
  | "simplify_mesh"
  | "make_exact"
  | "save_custom_shape"
  | "new_design_from_selection"
  | "list_custom_shapes"
  | "insert_custom_shape"
  | "delete_custom_shape"
  | "list_edges"
  | "apply_edge_treatment"
  | "change_edge_treatment"
  | "add_moulding"
  | "list_faces"
  | "delete_faces"
  | "hollow_object"
  | "offset_object"
  | "cut_out"
  | "punch"
  | "break_bricks"
  | "array_objects"
  | "inspect_errors"
  | "estimate_print"
  | "check_clearance"
  | "fit_piece"
  | "printer_play"
  | "brick_fit_test"
  | "pipe_test_rings"
  | "check_print"
  | "check_layers"
  | "split_bolt"
  | "add_reference_points"
  | "list_reference_points"
  | "remove_reference_points"
  | "add_guide_lines"
  | "list_guide_lines"
  | "remove_guide_lines"
  | "list_notes"
  | "add_note"
  | "update_note"
  | "remove_notes"
  | "show_overhangs"
  | "measure_section"
  | "bundle_objects"
  | "layer_text"
  | "text_block"
  | "layer_icon"
  | "create_qr_code"
  | "create_tool_insert"
  | "create_light_letters"
  | "create_sbc_board"
  | "create_fan"
  | "create_stepper_motor"
  | "create_linear_rail"
  | "create_linear_carriage"
  | "create_energy_chain"
  | "create_folding_handle"
  | "create_french_cleat"
  | "reference_image"
  | "set_section_view"
  | "set_history_view"
  | "restore_from_history"
  | "clear_history"
  | "delete_history_steps"
  | "list_backups"
  | "open_backup"
  | "open_project"
  | "show_workplane"
  | "focus_mode"
  | "view_mode"
  | "detail_level"
  | "saved_view"
  | "build_plates"
  | "measurements"
  | "measure_angle"
  | "export_section_svg"
  | "sketch_from_section"
  | "sketch_from_face"
  | "sketch_from_outline"
  | "export_drawing"
  | "export_mesh"
  | "save_project"
  | "list_attachments"
  | "get_attachment"
  | "add_attachment"
  | "rename_attachment"
  | "remove_attachment"
  | "import_file"
  | "add_font"
  | "list_fonts"
  | "set_workplane"
  | "capture_image";

export type LayerlingMcpCommand = {
  id: string;
  action: LayerlingMcpCommandName;
  params: Record<string, unknown>;
  createdAt: number;
};

export type LayerlingMcpCommandResult = {
  commandId: string;
  ok: boolean;
  data?: unknown;
  error?: string;
  completedAt?: number;
};

export type LayerlingMcpHeartbeatPayload = {
  type: "heartbeat";
  editor: Omit<LayerlingMcpEditorSummary, "lastSeen">;
};

/** The editor's page is being closed or reloaded. */
export type LayerlingMcpLeavePayload = {
  type: "leave";
  editorId: string;
};

export type LayerlingMcpPollPayload = {
  type: "poll";
  editorId: string;
};

export type LayerlingMcpResultPayload = {
  type: "result";
  editorId: string;
  result: LayerlingMcpCommandResult;
};

export type LayerlingMcpDispatchPayload = {
  type: "command";
  editorId?: string;
  editorNumber?: number;
  action: LayerlingMcpCommandName;
  params?: Record<string, unknown>;
  timeoutMs?: number;
};

export type LayerlingMcpApiPayload =
  | LayerlingMcpHeartbeatPayload
  | LayerlingMcpLeavePayload
  | LayerlingMcpPollPayload
  | LayerlingMcpResultPayload
  | LayerlingMcpDispatchPayload;

/**
 * Validates an explicit MCP id / ids parameter. Left out (undefined or null) returns [] so the caller can apply its
 * own default (selection, all items, or a required-parameter error); an empty array or any non-string / blank entry is
 * refused so malformed parameters never quietly act on the whole project or current selection.
 */
export function mcpExplicitIds(value: unknown, label = "object ids", name = "ids"): string[] {
  if (value === undefined || value === null) return [];
  const list: unknown[] = Array.isArray(value) ? value : [value];
  if (list.length === 0 || list.some((entry) => typeof entry !== "string" || entry.length === 0)) {
    throw new Error(`${name} must be a list of ${label}, and not an empty one`);
  }
  return [...new Set(list as string[])];
}

/** Validates an explicit MCP object id / ids parameter against the current pool of objects. */
export function mcpResolveObjectIds<T extends { id: string }>(value: unknown, pool: readonly T[], name = "ids"): string[] {
  const ids = mcpExplicitIds(value, "object ids", name);
  if (ids.length === 0) return [];
  const known = new Set(pool.map((shape) => shape.id));
  const unknownId = ids.find((entry) => !known.has(entry));
  if (unknownId !== undefined) throw new Error(`No object with the id ${unknownId}`);
  return ids;
}

/** The ids a tool was given, checked as above, or the selection when it was given none. An empty or wrong value is refused. */
export function mcpObjectIdsOrSelection<T extends { id: string }>(value: unknown, pool: readonly T[], selection: readonly string[]): string[] {
  const ids = mcpResolveObjectIds(value, pool);
  return ids.length ? ids : [...selection];
}

/** The fields of create_shape and update_object for which null is an answer of its own: it takes the pivot, the frame, the edge, the curve or a brick's own fits underneath and wall thickness off. */
const MCP_NULL_FIELDS = new Set(["rotationPivot", "stroke", "letterEdge", "textPath", "brickPlayUnder", "brickPlayPins", "brickPlayBore", "brickWall"]);

/**
 * The actions that take a null as a field left out. Not every one does: layer_text takes the cable channel off by null,
 * change_edge_treatment an end radius, and without ids the remove actions for points and guide lines remove them all.
 */
const MCP_NULL_LEFT_OUT = new Set(["create_shape", "update_object", "array_objects", "wrap_around_cylinder", "add_moulding", "break_bricks", "view_mode", "reference_image", "paint_object", "create_tool_insert", "create_light_letters", "make_mold", "make_adapter", "create_stepper_motor", "loft_sketches", "magnet_pocket", "drilling_jig", "texture_surface", "jigsaw_puzzle", "fit_piece",
  "select_objects", "align_objects", "match_threads", "mate_faces", "perforate_face", "thread_insert", "stencil_bridges", "push_face", "layer_icon", "create_qr_code", "create_sbc_board", "create_fan", "create_linear_rail", "create_linear_carriage",
  "create_folding_handle", "create_french_cleat", "create_energy_chain", "printer_play", "hull_objects", "make_cable_channel", "take_rotation_as_zero", "simplify_mesh", "split_objects", "hollow_object", "measure_section", "show_overhangs",
  "estimate_print", "check_clearance", "check_print", "focus_mode", "show_workplane", "detail_level", "measurements", "measure_angle", "set_section_view", "build_plates", "saved_view", "import_file", "export_section_svg", "sketch_from_section",
  "export_drawing", "export_mesh", "save_project", "split_bolt", "list_backups", "close_group", "ungroup_objects", "make_lid", "cookie_cutter"]);

/** The fields of texture_surface for which null is an answer of its own: it takes the drawn region or the upright text off. */
const MCP_NULL_TEXTURE_FIELDS = new Set(["region", "textVertical"]);

/** And of layer_icon: it takes the key ring, the text on the back or the inlay off, as layer_text does. */
const MCP_NULL_ICON_FIELDS = new Set(["keyring", "back", "flush"]);

export const MCP_LID_SWITCH_KEYS = [
  "fitNeck", "magnets", "cornerScrews", "twoCorners", "hinge", "hingePrintPin", "hingeTeardrop", "hingeEndPlugs",
  "hingeWallFill", "hingeSnap", "hingeDots", "clickBumps", "slideStops", "flushBase", "openThrough", "tether",
  "flipTop", "latchBack", "latchInPlace", "stackTop", "stackNoFoot", "gasket", "leaveOpenings", "centreOnPlate", "placeOnBox",
] as const;

/** The optional fields for which an empty text counts as left out: some assistants fill what they do not use with one. */
const MCP_BLANK_LEFT_OUT: Record<string, readonly string[]> = {
  flexi_joints: ["axis", "bend", "joints", "clearance", "swing", "size", "start", "end"],
  cookie_cutter: ["wall", "height", "rim", "rimHeight", "edge", "imprint", "bridgeCount", "bridge", "bridgeHeight", "plate", "fillet", "mirror", "inner", "innerEdge", "stamp", "stampClearance", "stampThickness", "stampRelief", "stampPattern", "stampHandle", "stampPocketFit"],
  push_face: ["inset", "radius", "depth", "separate"],
  make_cable_channel: ["shape", "diameter", "width", "minBend", "minWall", "upright", "level", "apply"],
  hollow_object: ["gridCells", "stackGrip", "stackGripAt", "pocketFill", "dividerWalls", "scoops", "pockets", "stackGripSides", "outward", "keepOriginal", "stackHollow", "gridFit", "gridMagnets", "gridMagnetDiameter", "gridMagnetHeight", "gridMagnetGap", "gridMagnetShape", "gridScrews", "dividerInsert", "shelfSlope", "openWall", "openWallSupportFree"],
  offset_object: ["shrink", "asHole", "sideways"],
  import_file: ["svgWidth", "svgHeight", "keepPagePosition", "keepFilePosition", "splitColourChanges"],
  measure_section: ["axis", "offset", "snapRadius"],
  list_edges: ["sharpAngle"],
  support_rib: ["height", "nozzle", "layerHeight", "firstLayer", "bridgeSpacing", "footWidth", "filletRadius", "topRadius", "thickness", "gap", "bridgeWidth", "bridgeGap", "footThickness", "point", "normal", "bundle"],
  stencil_bridges: ["width", "count", "height"],
  layer_icon: ["count"],
  layer_text: ["gap", "vertical", "twoLines", "plate", "names"],
  split_bolt: ["pins", "pinPlay", "filament"],
  show_overhangs: ["enabled"],
  set_section_view: ["enabled", "center", "flipped", "showPlane", "followView", "moveWithCamera"],
  saved_view: ["frame", "lookOntoWorkplane"],
  add_note: ["forAi", "at"],
  update_note: ["forAi"],
  select_objects: ["invert", "sameColor"],
  list_backups: ["all"],
  close_group: ["cancel"],
  ungroup_objects: ["allLevels"],
  create_qr_code: ["asHole", "quietZone"],
  create_sbc_board: ["ribbonUp", "ribbonSide", "gpioUp", "lensUp", "asHole"],
  create_fan: ["asHole"],
  create_stepper_motor: ["asHole"],
  create_linear_rail: ["asHole"],
  create_linear_carriage: ["asHole"],
  sketch_from_section: ["flipped"],
  export_drawing: ["corners"],
  export_mesh: ["keepOverlaps"],
  perforate_face: ["corners", "toCenter", "headOnFarSide", "centerHole", "rack", "topLayerColor"],
  make_lid: MCP_LID_SWITCH_KEYS,
  make_mold: [
    "kind", "dieMode", "dieDetail", "direction", "castMaterial", "outer", "output", "pieces", "pour", "boxShape", "moldMaterial",
    "wall", "gap", "floor", "above", "parting", "openTilt", "openTurn", "shrinkage", "density", "allowance", "mixA", "mixB", "price",
    "draftLimit", "keySize", "keyFit", "sprueDiameter", "ventDiameter", "sprueShiftX", "sprueShiftY", "wickDiameter", "boltDiameter",
    "screwDiameter", "drainDiameter", "material", "base", "depth", "rounding", "pinDiameter", "pinFit",
    "autoParting", "keys", "sprue", "vents", "ears", "prySlots", "pins", "screws", "bands", "wick", "seal", "shellSplit", "drain", "ownOpenings",
  ],
  align_objects: ["middleOnSide", "anchorId"],
  build_plates: ["others"],
};
const isBlank = (value: unknown) => typeof value === "string" && !value.trim();

/**
 * A colour as a body keeps it: "#rrggbb". A word that is none was stored as it came: the answer said done, the view drew
 * the body white and a file written had the default blue (audit gp34-77). An empty text stays what it is to each command.
 */
export function mcpColor(value: string, name = "color") {
  const color = colorWithoutName(value);
  if (!color.trim() || /^#[0-9a-f]{6}$/i.test(color)) return color;
  const hex = normalizeHexColor(color);
  if (!hex) throw new Error(`${name} must be a colour as #rrggbb or its English name, not "${color.slice(0, 40)}"`);
  return hex;
}

/**
 * The parameters of these actions without those sent as null: some assistants send null for every field they do not
 * use, and a width of null counted as given, so the body kept its old size beside its new teeth, and a spacingX of null
 * put every copy of a row on the same spot.
 * A colour given by its name ("red") becomes its "#rrggbb" in every action.
 */
export function mcpShapeParams(action: string, given: Record<string, unknown>): Record<string, unknown> {
  const color = typeof given.color === "string" ? mcpColor(given.color) : given.color;
  const coloured = color === given.color ? given : { ...given, color };
  const blanks = (MCP_BLANK_LEFT_OUT[action] ?? []).filter((key) => isBlank(coloured[key]));
  const params = blanks.length ? Object.fromEntries(Object.entries(coloured).filter(([key]) => !blanks.includes(key))) : coloured;
  if (!MCP_NULL_LEFT_OUT.has(action)) return params;
  const entries = Object.entries(params);
  const kept = entries.filter(([key, value]) => value !== null || (action === "texture_surface" ? MCP_NULL_TEXTURE_FIELDS : action === "layer_icon" ? MCP_NULL_ICON_FIELDS : MCP_NULL_FIELDS).has(key));
  return kept.length === entries.length ? params : Object.fromEntries(kept);
}

/**
 * Refuses non-finite or non-numeric values (such as numbers passed as text, NaN, Infinity) for numeric MCP fields
 * instead of silently falling back to defaults or leaving an object unchanged. Null counts as left out, as some
 * assistants send it for every field they do not use.
 */
export function mcpReadNumeric(value: unknown, allowNumericString: boolean): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (allowNumericString && typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function mcpCheckFiniteNumbers(
  params: Record<string, unknown>,
  keys: readonly string[],
  options?: { allowNumericString?: boolean },
) {
  const allowNumericString = options?.allowNumericString === true;
  for (const key of keys) {
    const value = params[key];
    if (value !== undefined && value !== null && mcpReadNumeric(value, allowNumericString) === null) {
      throw new Error(`${key} must be a finite number`);
    }
  }
}

/**
 * Refuses non-finite, non-numeric, or out-of-range (<= 0, or < 0 when `allowZero` is true) values for numeric MCP
 * fields so bad input fails cleanly instead of silently clamping to a minimum or falling back to a default.
 */
export function mcpCheckPositiveNumbers(
  params: Record<string, unknown>,
  keys: readonly string[],
  options?: { allowZero?: boolean; allowNumericString?: boolean },
) {
  const allowNumericString = options?.allowNumericString === true;
  mcpCheckFiniteNumbers(params, keys, { allowNumericString });
  const allowZero = options?.allowZero === true;
  for (const key of keys) {
    const value = params[key];
    if (value === undefined || value === null) continue;
    const numeric = mcpReadNumeric(value, allowNumericString);
    if (numeric !== null && (allowZero ? numeric < 0 : numeric <= 0)) {
      throw new Error(allowZero ? `${key} must be 0 or greater` : `${key} must be greater than 0`);
    }
  }
}

/**
 * Validates `check_layers` numeric parameters against their documented ranges (`minWall: 0` takes two lines of the nozzle).
 */
export function mcpValidateCheckLayersParams(params: Record<string, unknown>) {
  mcpCheckPositiveNumbers(params, ["layerHeight", "nozzle", "bridgeSpan"]);
  mcpCheckPositiveNumbers(params, ["minWall"], { allowZero: true });
  mcpCheckFiniteNumbers(params, ["overhangHint", "overhangProblem"]);
  for (const key of ["layerHeight", "nozzle", "overhangHint", "overhangProblem", "bridgeSpan", "minWall"] as const) {
    const value = params[key];
    if (typeof value !== "number") continue;
    const [min, max] = LAYER_CHECK_LIMITS[key];
    if (value < min || value > max) {
      throw new Error(`${key} must be from ${min} to ${max}`);
    }
  }
}

/**
 * Validates `make_lid` parameters while preserving `normalizeLidOptions` numeric-string coercion.
 */
const MCP_LID_SPLITS = ["none", "each", "custom", "doors"] as const;

export function mcpValidateMakeLidParams(params: Record<string, unknown>, lidTypes: readonly string[]) {
  mcpCheckEnum(params.type, lidTypes, "type", { caseInsensitive: true });
  mcpCheckEnum(params.split, MCP_LID_SPLITS, "split", { caseInsensitive: true });
  mcpCheckEnum(params.magnetShape, MAGNET_POCKET_SHAPES, "magnetShape", { caseInsensitive: true });
  mcpCheckPositiveNumbers(params, ["thickness", "depth", "wall", "gasketWidth", "gasketDepth", "gasketRise"], { allowNumericString: true });
  mcpCheckPositiveNumbers(params, ["gap"], { allowZero: true, allowNumericString: true });
  mcpCheckFiniteNumbers(
    params,
    ["magnetDiameter", "magnetHeight", "magnetGap", "hingePin", "hingeGap", "hingePinPlay", "hingeKnuckles", "hingeDotReach", "clickBumpHeight", "slideStopHeight", "notches", "threadPitch", "threadTurns", "threadOffset", "bayonetLugs", "bayonetDepth", "bayonetAxialGap", "bayonetDetent", "bayonetTurn", "flipTopOpening", "topEdgeSize", "gripNotches", "gripWidth", "gripDepth", "slideFrame", "latches", "latchSides", "latchWidth", "latchGrip", "turnLength", "hookLength", "drawClamp", "snapUndercut", "boltDiameter", "boltPlay", "boltTravel", "sliderWidth", "sliderPlay", "labelTurn", "labelSize", "labelSpacing"],
    { allowNumericString: true },
  );
}

/**
 * Refuses unknown enum values for optional string MCP fields instead of silently falling back to defaults.
 * Undefined and null count as omitted.
 */
export function mcpCheckEnum(
  value: unknown,
  allowed: readonly string[],
  name: string,
  options?: { caseInsensitive?: boolean },
) {
  if (value === undefined || value === null) return;
  const ok = typeof value === "string" && (options?.caseInsensitive
    ? allowed.some((entry) => entry.toLowerCase() === value.trim().toLowerCase())
    : allowed.includes(value));
  if (!ok) {
    throw new Error(`${name} must be ${allowed.length === 2 ? `${allowed[0]} or ${allowed[1]}` : `one of ${allowed.join(", ")}`}`);
  }
}

/**
 * Reports whether `change_edge_treatment` asks for the exact same size, direction, chamfer angle, and end radius
 * already stored on `feature`, so repeating the same call does not rebuild geometry or push a duplicate undo step.
 */
export function mcpEdgeTreatmentUnchanged(
  feature: {
    kind: string;
    amount: number;
    chamferAngle?: number;
    endAmount?: number;
    sideAmount?: number;
    concave?: boolean;
    outward?: boolean;
    outwardAngle?: true;
  },
  params: Record<string, unknown>,
  minAmount = 0.001,
): boolean {
  if (feature.kind !== "fillet" && feature.kind !== "chamfer" && feature.kind !== "chamfillet") return false;
  if (params.amount === "largest") return false;
  const rawAmount = params.amount === undefined || params.amount === null
    ? (feature.outward ? -feature.amount : feature.amount)
    : params.amount;
  if (typeof rawAmount !== "number" || !Number.isFinite(rawAmount) || rawAmount === 0) return false;
  const nextOutward = (feature.kind === "fillet" || feature.kind === "chamfer") && !feature.concave && rawAmount < 0;
  const nextAmount = Math.max(minAmount, Math.abs(rawAmount));
  if (Math.abs(nextAmount - feature.amount) > 1e-6 || nextOutward !== Boolean(feature.outward)) return false;
  if (feature.kind !== "fillet") {
    if (params.sideAmount !== undefined && params.sideAmount !== null && params.sideAmount !== 0) return false;
    const currentAngle = effectiveEdgeChamferAngle(feature);
    const rawAngle = params.chamferAngle === undefined || params.chamferAngle === null
      ? currentAngle
      : params.chamferAngle;
    if (typeof rawAngle !== "number" || !Number.isFinite(rawAngle)) return false;
    const clampedAngle = Math.max(feature.kind === "chamfillet" ? 15 : 5, Math.min(feature.kind === "chamfillet" ? 75 : 85, rawAngle));
    if (Math.abs(clampedAngle - currentAngle) > 1e-6) return false;
  } else {
    const clearsEnd = params.endAmount === null || params.endAmount === 0;
    const rawEnd = clearsEnd ? undefined : (params.endAmount ?? feature.endAmount);
    if (rawEnd !== undefined && (typeof rawEnd !== "number" || !Number.isFinite(rawEnd))) return false;
    const nextEnd = !feature.concave && !nextOutward && rawEnd !== undefined ? Math.max(minAmount, rawEnd) : undefined;
    if (nextEnd === undefined ? feature.endAmount !== undefined : feature.endAmount === undefined || Math.abs(nextEnd - feature.endAmount) > 1e-6) {
      return false;
    }
    const clearsSide = params.sideAmount === null || params.sideAmount === 0;
    if (!clearsSide && params.sideAmount !== undefined && (feature.concave || nextOutward)) return false;
    const rawSide = clearsSide ? undefined : (params.sideAmount ?? feature.sideAmount);
    if (rawSide !== undefined && (typeof rawSide !== "number" || !Number.isFinite(rawSide) || rawSide <= 0)) return false;
    const nextSide = !feature.concave && !nextOutward && rawSide !== undefined ? Math.max(minAmount, rawSide) : undefined;
    if (nextSide === undefined ? feature.sideAmount !== undefined : feature.sideAmount === undefined || Math.abs(nextSide - feature.sideAmount) > 1e-6) {
      return false;
    }
  }
  return true;
}

/**
 * Resolves a single MCP target object: when id is omitted (undefined or null), falls back to the single selected
 * object; when id is given, requires it to be a non-empty string matching an object in `pool` instead of falling back.
 */
export function mcpResolveTargetShape<T extends { id: string }>(
  id: unknown,
  pool: readonly T[],
  selectedIds: readonly string[],
): T | null {
  if (id === undefined || id === null) {
    return selectedIds.length === 1 ? pool.find((shape) => shape.id === selectedIds[0]) ?? null : null;
  }
  if (typeof id !== "string" || id.length === 0) {
    throw new Error(`No object with the id ${String(id)}`);
  }
  const found = pool.find((shape) => shape.id === id) ?? null;
  if (!found) throw new Error(`No object with the id ${id}`);
  return found;
}

export type LayerlingMcpLiveProjectRefs = {
  projectInfo: { projectId: string | null; projectName: string; projectCreatedAt: number };
  projectModifiedAt: number;
  snapGrid: GridSize;
  placementElevation: number;
  placementWorkplane: PlacementWorkplane;
};

export type LayerlingMcpHistoryViewPlacement = {
  placementElevation: number;
  placementWorkplane: PlacementWorkplane;
} | null;

/**
 * Resolves live project metadata, snap grid, and active workplane from editor refs for MCP export/save handlers so
 * `rename_project`, `set_grid`, and `set_workplane` changes take effect immediately without stale React closures.
 */
export function mcpLiveProjectSaveFields(
  refs: LayerlingMcpLiveProjectRefs,
  view: LayerlingMcpHistoryViewPlacement = null,
) {
  const workplane = view ? view.placementWorkplane : refs.placementWorkplane;
  return {
    projectName: refs.projectInfo.projectName,
    createdAt: refs.projectInfo.projectCreatedAt,
    modifiedAt: refs.projectModifiedAt,
    snapGrid: refs.snapGrid,
    placementElevation: view ? view.placementElevation : refs.placementElevation,
    placementWorkplane: workplane,
    sketchPlacementWorkplane: workplane,
  };
}
