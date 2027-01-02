import { BLEND_DETAILS } from "@/lib/blendLimits";
import { normalizeTagCable } from "@/lib/tagCable";
import { CAGED_LADDER_KEYS } from "@/lib/cagedLadder";
import { isMarbleTrackChoice, MARBLE_TRACK_CHOICES, MARBLE_TRACK_KEYS } from "@/lib/marbleTrack";
import { HOUSE_ROOF_KEYS, HOUSE_ROOF_TYPES } from "@/lib/houseRoof";
import { ENTRY_STAIRS_KEYS, ENTRY_STAIRS_RAILINGS, ENTRY_STAIRS_STYLES } from "@/lib/entryStairs";
import { isLatticeTowerChoice, LATTICE_TOWER_CHOICES, LATTICE_TOWER_KEYS } from "@/lib/latticeTower";
import { isPanelScaleChoice, isPanelScaleSwitch, isPanelScaleText, PANEL_SCALE_CHOICES, PANEL_SCALE_KEYS, PANEL_SCALE_SIGNED_KEYS } from "@/lib/panelScale";
import { isWheelChoice, isWheelSwitch, isWheelText, WHEEL_CHOICES, WHEEL_SIGNED_KEYS, wheelKeysOf } from "@/lib/modelWheel";
import { GRATING_PLATFORM_BARS_ALONG, GRATING_PLATFORM_GRATINGS, GRATING_PLATFORM_KEYS, GRATING_PLATFORM_OPENINGS, GRATING_PLATFORM_SWITCHES } from "@/lib/gratingPlatform";
import { BRICK_ALL_TYPES, BRICK_KEYS, BRICK_LIMITS, BRICK_SCALE_CHOICES, BRICK_STUDS, BRICK_WALL_LIMITS, type BrickNumberKey } from "@/lib/brick";
import { BRAILLE_KEYS, BRAILLE_LIMITS, BRAILLE_PLATE_MAX_SIZE, isValidBrailleCells, type BrailleNumberKey } from "@/lib/braille";
import { LYL_CREATED_WITH_VERSION, LYL_MAX_DIMENSION, LYL_MEDIA_TYPE, LYL_THUMBNAIL_FILE } from "@/lib/lylConstants";
import { customFontEntry, readingPassingFonts, registerCustomFont } from "@/lib/textFonts";
// webpack takes a name for the file's own when its import stands below this line, and the build fails.
export { readingPassingFonts, LYL_CREATED_WITH_VERSION, LYL_MEDIA_TYPE, LYL_THUMBNAIL_FILE };
import { checkedTypefaceData, customFontName, isCustomFontId, repairedTypefaceData, sanitizeStoredTypefaceData, textCharacters, typefaceSubset } from "@/lib/customFonts";
import { normalizeFlushLayer } from "@/lib/flushLayers";
import { loadRepairing } from "@/lib/programFileRepair";
import { ensureVasePatternMaps, historyNeedsVasePatternMaps, shapesNeedVasePatternMaps } from "@/lib/vasePatternMaps";
import { AsyncInflate, strFromU8, strToU8 } from "fflate";
import { inflateBounded, MAX_DEFLATE_RATIO } from "@/lib/boundedUnzip";
import { boundedProjectZip, forgetDeflatedProjectEntries, type LazyZipFile } from "@/lib/boundedProjectZip";
import { canonicalShapeList, editorHistoryEntry, forgetStringSignatures, hydrateEditorHistoryState, normalizeHistoryPlateChange, onHistoryMeshAdoption, withHistoryPlateChange, type EditorHistoryEntry, type HistoryPlateChange } from "@/lib/editorHistory";
import { normalizePlacementWorkplane, placementWorkplaneIsBase, type PlacementWorkplane } from "@/lib/placementWorkplane";
import { normalizeProjectAsset, sha256Hex } from "@/lib/projectAssets";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { MAX_THREAD_DIAMETER, MAX_THREAD_QUALITY, MIN_THREAD_DIAMETER, MIN_THREAD_QUALITY } from "@/lib/threadDiameterLimits";
import { curvedTextMovedOver } from "@/lib/textGeometry";
import { normalizeSketchStroke, SKETCH_STROKE_JOINS } from "@/lib/sketchStroke";
import { SURFACE_TEXTURE_DEFAULTS } from "@/lib/surfaceTexture";
import { KERNING_LETTERS } from "@/lib/textKerning";
import { isTextEdgeSide, normalizeTextEdge } from "@/lib/textEdge";
import { normalizeTagBack } from "@/lib/tagBack";
import { normalizeTextLogo } from "@/lib/textLogo";
import { isTextKeyring } from "@/lib/textGeometry";
import { normalizeNotes } from "@/lib/workplaneNotes";
import { designSidesOf, type DesignPartsList, type DesignSides } from "@/lib/serverDesignParts";
import {
  attachmentListProblem,
  attachmentProblemText,
  attachmentTypeForFileName,
  attachmentTypeForMediaType,
  attachmentsFormatVersion,
} from "@/lib/projectAttachments";
import { normalizeQrSettings } from "@/lib/qrCode";
import { isStoredLightLetters } from "@/lib/lightLetters";
import { normalizeToolInsertRecord } from "@/lib/toolInsert";
import { FAN_ORDER, MAX_FAN_CLEARANCE, MAX_FAN_REACH } from "@/lib/fans";
import { LINEAR_CARRIAGE_TYPES, LINEAR_RAIL_ORDER, linearFirstHoleRange, MAX_LINEAR_CLEARANCE, MAX_LINEAR_SLOT_GAP, MIN_LINEAR_SLOT_GAP, MAX_LINEAR_RAIL_LENGTH, MAX_LINEAR_REACH, MIN_LINEAR_RAIL_LENGTH } from "@/lib/linearRails";
import { MAX_STEPPER_CLEARANCE, MAX_STEPPER_CONNECTOR_CLEARANCE, MAX_STEPPER_REACH, MAX_STEPPER_SHAFT, MIN_STEPPER_SHAFT, STEPPER_MOTOR_ORDER } from "@/lib/stepperMotors";
import { FOLDING_HANDLE_LIMITS, FOLDING_HANDLE_MOUNTS } from "@/lib/foldingHandle";
import { FRENCH_CLEAT_LIMITS, FRENCH_CLEAT_PARTS } from "@/lib/frenchCleat";
import { pattiesSettingsProblem } from "@/lib/pattiesSettings";
import { MAX_SBC_BUTTON_REACH, MAX_SBC_CLEARANCE, MAX_SBC_REACH, MAX_SBC_UP_REACH, MIN_SBC_UP_REACH, SBC_BOARD_ORDER } from "@/lib/sbcBoards";
import { importedShapeFromStl, stlReadBeforeZUp, type StlReadOptions } from "@/lib/stlImport";
import { MAX_TEXT_PATH_POINTS, normalizeTextPath } from "@/lib/textPath";
import type { SvgReadOptions } from "@/lib/svgImport";
import type { ThreeMfReadOptions } from "@/lib/threemfImport";
import { normalizeSelectionSets, readSelectionSets, type SelectionSet } from "@/lib/selectionSets";
import { normalizeDesignView, normalizeSavedViews, readDesignView, readSavedViews, type DesignView, type SavedDesignViews } from "@/lib/designView";
import { normalizeDesignDrawingInfo, readDesignDrawingInfo, type DesignDrawingInfo } from "@/lib/drawingInfo";
import { normalizePresentationText, readPresentationText, type PresentationText } from "@/lib/presentationText";
import { normalizeDesignDescription, readDesignDescription } from "@/lib/designDescription";
import { normalizeSavedCornerRulers, readCornerRulers, type SavedCornerRuler } from "@/lib/cornerRulerStore";
import { normalizeSavedTape, readTape, type SavedTape } from "@/lib/tapeStore";
import { isSketchKeyring } from "@/lib/sketchKeyring";
import { isSweepEndSize, MAX_SWEEP_END_SIZE, MIN_SWEEP_END_SIZE } from "@/lib/sweepSketch";
import { findSketchOutlineIntersection } from "@/lib/sketchProfileValidation";
import { isReferenceImageOpacity } from "@/lib/referenceImage";
import { isThreadProfile } from "@/lib/threadProfiles";
import { PORT_PROFILES } from "@/lib/portGeometry";
import { normalizePaintStroke, type PaintStroke } from "@/lib/paint";
import { PAINT_MAX_STORED_STROKES, paintFileParts, paintInHexColors, paintStrokeLength } from "@/lib/paintFiles";
import { MAX_GEAR_TEETH, MIN_GEAR_TEETH } from "@/lib/gearGeometry";
import { GRIDFINITY_LABEL_FONTS, GRIDFINITY_LABEL_OUTSIDE_KEYS, GRIDFINITY_LABEL_TEXT_KEYS, MAX_GRIDFINITY_LABEL_TEXT_LENGTH, MAX_GRIDFINITY_OUTLINE_POINTS, normalizeGridfinityLabelOutside, withoutStaleBaseplateMagnets } from "@/lib/gridfinityGeometry";
import type { PortProfile } from "@/types/layerling";
import { normalizeSnapGrid, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import { FLARE_KINDS, MAX_SKADIS_HOOK_MARK_COLUMNS, MAX_SKADIS_DIVIDERS, MAX_SKADIS_HOOK_MARK_ROWS, normalizeSkadisCompartmentWidths, normalizeSkadisHookMarks } from "@/lib/shapeSettingLimits";
import type { CadDisplayEdge, GridSize, ProjectAsset, ProjectAssetSourceFormat, ProjectAttachment, SketchOperation, SketchRevolveSettings, WorkplaneNote, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

export const LYL_SCHEMA_ID = "com.layerling.project";
/** Written before the rename. Such a package is still opened - and saved back
 *  as a .lyl file with the current identifier. */
export const LEGACY_LYL_SCHEMA_ID = "com.sketchforge.project";

function knownSchema(schema: unknown) {
  return schema === LYL_SCHEMA_ID || schema === LEGACY_LYL_SCHEMA_ID;
}
// Version 2 stores display edges as deduplicated archive assets instead of repeating
// them inside every undo state. Version 1 packages are still read and migrated.
// This is the version a design is written with, unless it has attachments.
export const LYL_FORMAT_VERSION = 2;
export const LYL_MINIMUM_READER_VERSION = 2;
// Version 3 adds the files a design carries (#820). It is written only for a design that has
// some, so every other design stays a version 2 file, and a layerling that knows version 2 only
// refuses a version 3 package instead of opening it and dropping the files at its next save.
export const LYL_ATTACHMENTS_FORMAT_VERSION = 3;
// Version 4 adds attachment types beyond text (pictures and PDF, #820). A layerling that reads
// version 3 refuses a package with a type it does not know, so a design with such a file is written
// as version 4 and an older layerling says the design needs a newer one. A design whose attachments
// are all text stays a version 3 file. Which version each type needs is the `formatVersion` column
// of ATTACHMENT_TYPES in projectAttachments.ts.
export const LYL_FILE_TYPES_FORMAT_VERSION = 4;
// Version 5 keeps one's own height picture of a surface texture or a vase (settings `imageOwn` and `patternImage`,
// up to 350 KB of text each) as a file of the package, stored once, instead of in every body that has it in every
// undo state: a hundred states with one such body were 70 MB of project.json, past its limit. A layerling that
// reads version 4 would find the settings without their picture, so it refuses the package. Written only for a
// design that has such a picture; every other design stays the version it was.
export const LYL_SETTING_PICTURES_FORMAT_VERSION = 5;
// Version 6 keeps the paint of a finely painted body in files of the package, each stored once, for the same
// reason: an imported model in colours has some megabytes of paint, written into every undo state
// and packed again at every save. Written only for a design with that much paint (PAINT_FILES_FROM_CHARS).
export const LYL_PAINT_FILES_FORMAT_VERSION = 6;
// Version 7 writes each node of the undo history once (Discussion #3224): `nodePool` holds the different nodes, their
// ids without the state they stand in, and a state lists them by number. A history step used to write every body again,
// 45 MB for 28 steps of a design of 800 parts, of which all but a handful were the same from step to step, and it was
// packed again at every save. Written only for a design whose states are longer than LYL_NODE_POOL_FROM_CHARS in all.
export const LYL_NODE_POOL_FORMAT_VERSION = 7;
export const LYL_NODE_POOL_FROM_CHARS = 8 * 1024 * 1024;
/** The newest format this layerling reads. */
export const LYL_NEWEST_READABLE_FORMAT_VERSION = LYL_NODE_POOL_FORMAT_VERSION;
export const LYL_OLDEST_READABLE_FORMAT_VERSION = 1;
// Exported via lylConstants.ts so lightweight start-page UI does not pull the full packer.

export const LYL_LIMITS = {
  archiveBytes: 512 * 1024 * 1024,
  expandedBytes: 1024 * 1024 * 1024,
  projectJsonDepth: 500,
  projectJsonBytes: 64 * 1024 * 1024,
  assetBytes: 256 * 1024 * 1024,
  entries: 4096,
  states: 5001,
  // Nodes of all states of a pooled package together: each is restored on opening, so their number bounds that work.
  nodeRefs: 150_000,
  // Fields copied for those listings together: a body has a few dozen, a crafted one could name thousands.
  nodeFields: 150_000 * 64,
  objectsPerState: 100_000,
  features: 300_000,
  meshNumbers: 30_000_000,
  displayEdgeNumbers: 30_000_000,
} as const;

/** The panels and the assistant's commands end at 512 sides, 256 steps and 24 segments; well above that a body can still be built. */
const MAX_DIVISIONS = [["sides", 2048], ["segments", 128], ["steps", 512]] as const;

const SHAPE_KINDS = new Set([
  "box", "roundedBox", "cylinder", "slot", "ellipse", "sphere", "sketch", "scribble", "cone", "pyramid", "trapezohedron", "roof", "text", "roundRoof",
  "halfSphere", "paraboloid", "curvedCone", "shapedCylinder", "head", "egg", "torus", "tube", "bentTube", "pipeFitting", "star", "heart", "crescent", "sector", "gear", "hirth", "pulley", "bearing", "patties", "honeycomb", "hinge", "knurl", "dovetail", "skadis", "screwBoss", "snapFit", "latch", "rib", "counterbore", "countersink", "doubleCountersink", "finishingWasher", "turningKnob", "shelfConnector", "teardrop", "keyhole", "arrow", "port", "loft", "vase", "thread", "spring", "gridfinity", "ring", "wedge", "cove", "profileBar", "corrugatedSheet", "gemstone", "archPart", "pictureFrame", "lithophane", "lithophaneStand", "windowFrame", "vesaPlate", "pipeClamp", "cagedLadder", "entryStairs", "houseRoof", "marbleTrack", "gratingPlatform", "latticeTower", "panelScale", "tyre", "rim", "brick", "braille", "polygon", "icosahedron", "ruler", "mesh",
]);

/** A pulley's number settings (types/layerling.ts), checked on reading a design. */
const PULLEY_NUMBER_KEYS = [
  "pulleyDiameter", "pulleyGrooveAngle", "pulleyGrooveDepth", "pulleyGrooveWidth", "pulleyRopeDiameter", "pulleyThrustRingHeight",
  "pulleyThrustRingDiameter", "pulleyBearingCount", "pulleyBeltWidth", "pulleyFlange", "pulleyFlangeRise", "pulleyHubHeight", "pulleyHubDiameter",
] as const;

/** A print-in-place bearing's number settings (types/layerling.ts), checked on reading a design. */
const BEARING_NUMBER_KEYS = [
  "bearingBore", "bearingOuterDiameter", "bearingWidth", "bearingClearance", "bearingRidgeDepth",
] as const;

const FEATURE_TYPES = new Set([
  "group", "boolean-subtraction", "boolean-intersection", "mirror", "sketch-extrusion", "sketch-revolve", "sketch-sweep", "fillet", "chamfer", "chamfillet", "shell", "delete-face", "offset",
]);

type LylAssetKind = "source" | "derived-mesh" | "brep" | "image" | "display-edges" | "attachment" | "paint";

const LYL_ASSET_KINDS: readonly LylAssetKind[] = ["source", "derived-mesh", "brep", "image", "display-edges", "attachment", "paint"];

/** A file the design carries: its name, and the asset that holds its bytes (two names may share one asset). */
export type LylAttachmentV3 = { id: string; fileName: string; assetId: string };

export type LylAssetRecordV1 = {
  id: string;
  kind: LylAssetKind;
  path: string;
  mediaType: string;
  byteLength: number;
  sha256: string;
  fileName?: string;
  sourceFormat?: ProjectAssetSourceFormat;
};

export type LylImportedMeshReferenceV1 = {
  sourceAssetId?: string;
  meshAssetId?: string;
  brepStepAssetId?: string;
  baseWidth: number;
  baseDepth: number;
  baseHeight: number;
  triangleCount: number;
  sourceFormat: NonNullable<WorkplaneShape["importedMesh"]>["sourceFormat"];
};

export type LylShapeNodeV1 = {
  nodeId: string;
  objectId: string;
  objectType: "native" | "imported" | "group" | "sketch";
  workplaneId: string;
  definition: Record<string, unknown>;
  importedMesh?: LylImportedMeshReferenceV1;
  groupedShapeNodeIds?: string[];
  edgeTreatmentHistory?: Array<{
    id: string;
    createdAt: number;
    feature: Record<string, unknown>;
    appliedFrame?: Record<string, unknown>;
    beforeNodeId: string;
  }>;
  cadBrepAssetId?: string;
  // Format version 2 and later. Version 1 nodes keep their display edges inline
  // in `definition.cadDisplayEdges`.
  cadDisplayEdgesAssetId?: string;
};

export type LylStateV1 = {
  id: string;
  rootNodeIds: string[];
  nodes: LylShapeNodeV1[];
  /**
   * Die Notizen dieses Standes. Sie sind kein Koerper und stehen deshalb neben
   * den Knoten, nicht darin. Ein aelterer Leser uebergeht das Feld - er oeffnet
   * die Datei, zeigt aber keine Notizen und schreibt sie beim naechsten Sichern
   * auch nicht zurueck.
   */
  notes?: WorkplaneNote[];
};

export type LylFeatureV1 = {
  id: string;
  type: string;
  outputObjectId: string;
  inputObjectIds: string[];
  dependsOnFeatureIds: string[];
  parameters?: Record<string, unknown>;
};

export type LylFontV1 = { id: string; name: string; typeface: unknown };

/** At most this many fonts of one's own travel with a design. */
const LYL_MAX_FONTS = 64;

/**
 * The letters each font of one's own needs in these states: A to Z and a to z, on which its letters are sized and spaced,
 * and every character of every text, of the text on a tag's back, of a text stuck on a body and of every Gridfinity bin's
 * shelves that use it, in every undo state, so going back in the history still finds its letters.
 */
function embeddedFonts(states: WorkplaneShape[][]): LylFontV1[] {
  const characters = customFontCharacters(states);
  const fonts: LylFontV1[] = [];
  for (const [id, used] of characters) {
    const entry = customFontEntry(id);
    if (entry) fonts.push({ id, name: entry.name, typeface: typefaceSubset(entry.data, used) });
  }
  return fonts.sort((a, b) => a.id.localeCompare(b.id)).slice(0, LYL_MAX_FONTS);
}

/**
 * The letters of the fonts of one's own that copied shapes use, for the clipboard: pasted in another tab or after a
 * reload, a text in a font that came with an opened design (and was never kept in this browser) kept its font
 * (Antigravity round 31).
 */
export function clipboardFonts(shapes: WorkplaneShape[]): LylFontV1[] {
  return embeddedFonts([shapes]);
}

/** Registers the fonts a pasted clipboard brought along, as letters only; anything malformed is left out. */
export function registerClipboardFonts(fonts: unknown[] | undefined) {
  if (!fonts?.length) return;
  try {
    validateFonts(fonts).forEach((font) => registerCustomFont(font, false));
  } catch {
    // A clipboard written by hand or by another version: the texts fall back to the default font as before.
  }
}

/** The fonts of one's own these states use (all of them, the undo states too): removing one of them from the browser keeps it for the design. */
export function customFontIdsUsed(states: WorkplaneShape[][]): Set<string> {
  return new Set(customFontCharacters(states).keys());
}

function customFontCharacters(states: WorkplaneShape[][]) {
  const characters = new Map<string, Set<string>>();
  const use = (font: string, texts: string[]) => {
    const glyphs = customFontEntry(font)?.data.glyphs as Record<string, unknown> | undefined;
    // Many texts are sized or spaced on the font's H, and kerning measures its usual distance on all its Latin letters: on
    // a computer without the font, Sans's would stand in.
    const used = characters.get(font) ?? new Set(KERNING_LETTERS);
    texts.forEach((text) => textCharacters(text.trim() || " ", glyphs).forEach((character) => used.add(character)));
    characters.set(font, used);
  };
  // The text a swappable label of a bin carries as its own (Discussion #2509): it is drawn in the bin's font.
  let ownTexts = new Map<string, string[]>();
  const visit = (shape: WorkplaneShape) => {
    // A text or bin stood up or turned is a mesh that keeps its fields and its parametricSource: turning it back builds
    // its letters again, so they travel too.
    const kindOrSource = (kind: WorkplaneShape["kind"]) => shape.kind === kind || shape.parametricSource?.kind === kind;
    if (isCustomFontId(shape.font) && kindOrSource("text")) use(shape.font, [shape.text ?? "TEXT"]);
    // The text on a tag's back has a font of its own, or the tag's: its letters travel with the design as well, also where
    // the same font is on both sides (the letters of both are kept).
    if (shape.textBack && isCustomFontId(shape.textBack.font)) use(shape.textBack.font, [shape.textBack.text]);
    // A layered sketch or icon tag keeps the text of its back in its sketch.
    if (shape.sketchProfile?.back && isCustomFontId(shape.sketchProfile.back.font)) use(shape.sketchProfile.back.font, [shape.sketchProfile.back.text]);
    // A text stuck on a body, on the texture's first layer or a further one: changing the texture draws its letters anew.
    // A file written by hand may hold anything here; a value that is no text is drawn as the default, as in the panel.
    for (const texture of [shape.surfaceTexture, ...(Array.isArray(shape.surfaceTextureLayers) ? shape.surfaceTextureLayers : [])]) {
      if (texture?.pattern === "text" && isCustomFontId(texture.textFont)) use(texture.textFont, [typeof texture.textContent === "string" ? texture.textContent : SURFACE_TEXTURE_DEFAULTS.textContent]);
    }
    // A bin's letters (#1308).
    if (isCustomFontId(shape.gridfinityLabelFont) && kindOrSource("gridfinity")) {
      use(shape.gridfinityLabelFont, [...Object.values(GRIDFINITY_LABEL_TEXT_KEYS).map((key) => shape[key] ?? ""), ...(shape.gridfinityCompartmentLabels ?? []).map((label) => label.text ?? ""), ...(ownTexts.get(shape.id) ?? [])]);
    }
    // Light letters are drawn again from their words whenever their settings change.
    if (shape.lightLetters?.settings?.source === "text" && isCustomFontId(shape.lightLetters.settings.font)) use(shape.lightLetters.settings.font, String(shape.lightLetters.settings.text ?? "").split("\n"));
    shape.groupedShapes?.forEach(visit);
    // The body as it was before a fillet or chamfer: taking the edges back, or changing them, builds its text again.
    shape.edgeTreatmentHistory?.forEach((entry) => visit(entry.before));
  };
  states.forEach((shapes) => {
    ownTexts = new Map();
    // Also a label inside a group or bundle, or as it was before a fillet: taking it out builds its letters again.
    const collect = (shape: WorkplaneShape) => {
      if (shape.gridfinityLabelOf && shape.gridfinityLabelOwnText) ownTexts.set(shape.gridfinityLabelOf, [...(ownTexts.get(shape.gridfinityLabelOf) ?? []), shape.gridfinityLabelOwnText]);
      shape.groupedShapes?.forEach(collect);
      shape.edgeTreatmentHistory?.forEach((entry) => collect(entry.before));
    };
    shapes.forEach(collect);
    shapes.forEach(visit);
  });
  return characters;
}

function validateFonts(fonts: unknown) {
  if (fonts === undefined) return [] as Array<{ id: string; name: string; data: ReturnType<typeof checkedTypefaceData> }>;
  if (!Array.isArray(fonts) || fonts.length > LYL_MAX_FONTS) throw new Error("project.json has an invalid font list");
  return fonts.map((raw, index) => {
    const font = objectRecord(raw, `fonts[${index}]`);
    if (!isCustomFontId(font.id)) throw new Error(`fonts[${index}].id is invalid`);
    const name = customFontName(stringValue(font.name, `fonts[${index}].name`), "Font");
    const label = `fonts[${index}].typeface`;
    let checked: ReturnType<typeof checkedTypefaceData>;
    try {
      checked = checkedTypefaceData(font.typeface, label);
    } catch {
      // Designs saved before the stricter check may carry `ascender: null` (a NaN written as JSON) or one
      // oversized glyph; mend them as the browser's font store does instead of refusing the whole design
      // (Antigravity round 33). A font with no drawable glyph left is still refused.
      checked = checkedTypefaceData(sanitizeStoredTypefaceData(font.typeface), label);
    }
    // Letters written by an earlier version may have filled counters; they are put right as they come in.
    return { id: font.id, name, data: repairedTypefaceData(checked) };
  });
}

export type LylProjectDocumentV1 = {
  schema: typeof LYL_SCHEMA_ID | typeof LEGACY_LYL_SCHEMA_ID;
  formatVersion: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  minimumReaderVersion: number;
  createdWithVersion: string;
  metadata: {
    projectId?: string;
    projectName: string;
    /** A few lines about the design, shown on its card (Discussion #2278); older readers pass over it. */
    description?: string;
    units: string;
    createdAt: string;
    modifiedAt: string;
  };
  assets: LylAssetRecordV1[];
  sceneStateId: string;
  states: LylStateV1[];
  history: {
    entries: Array<{
      stateId: string;
      selectedObjectIds: string[];
      workplane?: PlacementWorkplane;
      /** When the state was recorded, ISO 8601. States from before this field exists have none. */
      recordedAt?: string;
      /** The build plates' names before and after this step, for a step that changed them with the bodies; most have none. */
      plates?: HistoryPlateChange;
    }>;
    index: number;
  };
  sketches: Array<{ id: string; nodeId: string; objectId: string; operation?: SketchOperation; extrusionDepth: number; revolve?: SketchRevolveSettings }>;
  features: LylFeatureV1[];
  groups: Array<{ id: string; nodeId: string; objectId: string; memberNodeIds: string[]; operation: string }>;
  workplanes: Array<{ id: string; kind: "base" | "offset"; elevation: number }>;
  exactCad: Array<{ nodeId: string; objectId: string; brepAssetId?: string; importedStepAssetId?: string }>;
  /** The files kept with the design (#820), in the order they are listed; a version 3 package only. */
  attachments?: LylAttachmentV3[];
  /**
   * Fonts of one's own the texts and Gridfinity bins' letters use (#customFonts): only A to Z, a to z and
   * the other letters they use, as outlines in the three.js typeface format - never the font file. Older readers pass
   * over them and draw those texts in the default font; 1.145.0 refuses a bin in such a font.
   */
  fonts?: LylFontV1[];
  editor: {
    workspace: WorkplaneWorkspaceSettings;
    snapGrid: GridSize;
    selectedWorkplaneId: string;
    placementElevation: number;
    placementWorkplane?: PlacementWorkplane;
    sketchPlacementWorkplane?: PlacementWorkplane;
    /** Where the camera looked when the design was saved (#220); older readers pass over it. */
    view?: DesignView;
    /** The views saved under 7, 8, 9 and 0, null where a slot is empty; older readers pass over them. */
    savedViews?: SavedDesignViews;
    /** The named selections (Discussion #1472); older readers pass over them. */
    selectionSets?: SelectionSet[];
    /** The drawing number and revision of its 2D drawings (forum, Lofo); older readers pass over them. */
    drawingInfo?: DesignDrawingInfo;
    /** The text of its presentation (Discussion #3173); older readers pass over it. */
    presentationText?: PresentationText;
    /** The framing square where it was set (#829); older readers pass over it. */
    cornerRulers?: SavedCornerRuler[];
    /** The tape measure's measurements and whether they are shown (#881); older readers pass over it. */
    tapeMeasurements?: SavedTape;
  };
};

export type LylProjectExportInput = {
  projectId?: string | null;
  projectName: string;
  /** The design's description (Discussion #2278); when left out, the one the browser keeps for this design goes in. */
  description?: string | null;
  createdAt: number;
  modifiedAt: number;
  shapes: WorkplaneShape[];
  notes?: WorkplaneNote[];
  history: EditorHistoryEntry[];
  historyIndex: number;
  assets: ProjectAsset[];
  /** The files kept with the design (#820). A design with any is written as a version 3 package. */
  attachments?: ProjectAttachment[];
  workspace: WorkplaneWorkspaceSettings;
  snapGrid: GridSize;
  placementElevation: number;
  placementWorkplane?: PlacementWorkplane;
  sketchPlacementWorkplane?: PlacementWorkplane;
  /** The camera's view; when left out, the one the browser keeps for this design goes in. */
  view?: DesignView | null;
  /** The views saved under 7 to 0; when left out, the ones the browser keeps for this design go in. */
  savedViews?: SavedDesignViews | null;
  /** The named selections; when left out, the ones the browser keeps for this design go in. */
  selectionSets?: SelectionSet[] | null;
  /** The drawing number and revision; when left out, the ones the browser keeps for this design go in. */
  drawingInfo?: DesignDrawingInfo | null;
  /** The text of the presentation; when left out, the one the browser keeps for this design goes in (Discussion #3173). */
  presentationText?: PresentationText | null;
  /** The framing square; when left out, the one the browser keeps for this design goes in (#829). */
  cornerRulers?: SavedCornerRuler[] | null;
  /** The tape measure's measurements; when left out, the ones the browser keeps for this design go in (#881). */
  tapeMeasurements?: SavedTape | null;
  compressionLevel?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  /** Weitere Dateien im Paket, etwa der Fehlerbericht; ein Leser uebergeht sie. */
  extraFiles?: Record<string, Uint8Array>;
};

export type LylRestoredProject = {
  sourceProjectId?: string;
  projectName: string;
  /** The design's description, when the file has one (Discussion #2278). */
  description?: string;
  createdAt: number;
  modifiedAt: number;
  shapes: WorkplaneShape[];
  notes?: WorkplaneNote[];
  history: EditorHistoryEntry[];
  historyIndex: number;
  assets: ProjectAsset[];
  /** The files the design carried, when the file has any. */
  attachments?: ProjectAttachment[];
  workspace: WorkplaneWorkspaceSettings;
  snapGrid: GridSize;
  placementElevation: number;
  placementWorkplane: PlacementWorkplane;
  sketchPlacementWorkplane: PlacementWorkplane;
  /** The view the design was saved in, when the file has one. */
  view?: DesignView;
  /** The views saved under 7 to 0, when the file has any. */
  savedViews?: SavedDesignViews;
  /** The named selections, when the file has any. */
  selectionSets?: SelectionSet[];
  /** The drawing number and revision, when the file has them. */
  drawingInfo?: DesignDrawingInfo;
  /** The text of the presentation, when the file has one. */
  presentationText?: PresentationText;
  /** The framing square, when the file has one (#829). */
  cornerRulers?: SavedCornerRuler[];
  /** The tape measure's measurements, when the file has them (#881). */
  tapeMeasurements?: SavedTape;
  migratedFromVersion?: number;
  /** Set when a newer layerling saved the design: its version, for a hint that an update helps. */
  savedWithNewerVersion?: string;
};

export type LylProjectPackageSummary = {
  projectName: string;
  createdAt: number;
  modifiedAt: number;
  formatVersion: number;
};

/** One body in the active scene that could not be read during partial recovery. */
export type LylMissingBody = {
  objectId?: string;
  name?: string;
};

/** Result of opening only the readable bodies from a partially damaged .lyl package. */
export type LylRecoveredProject = {
  project: LylRestoredProject;
  missingBodies: LylMissingBody[];
  droppedHistorySteps: number;
  droppedAttachments: number;
};

/** Reads an imported file again. `stl.yUp` reads an STL as it was read before 1.151.0 (Issue #1518). */
export type LylSourceImporter = (asset: ProjectAsset, options?: { stl?: StlReadOptions; threemf?: ThreeMfReadOptions; svg?: SvgReadOptions }) => Promise<NonNullable<WorkplaneShape["importedMesh"]>>;

export type ImportLylOptions = {
  sourceImporter?: LylSourceImporter;
  /**
   * Only the current state, without the undo history (#1157). The earlier states are neither
   * unpacked nor rebuilt, so a design whose history grew too large to open in the browser
   * opens again; it comes back with a history of one entry, as after "Delete history".
   */
  currentStateOnly?: boolean;
  /** The design is stored or compared, not opened: its fonts are there until the end of readingPassingFonts. */
  inPassing?: boolean;
};

type ArchiveFiles = Record<string, Uint8Array>;

function exactArrayBuffer(bytes: Uint8Array) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function finiteNumber(value: unknown, label: string) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${label} must be a finite number`);
  return value;
}

const MAX_DATE_MS = 8.64e15;

function safeTimestamp(value: number, fallback: number) {
  return Number.isFinite(value) && value > 0 && value <= MAX_DATE_MS ? value : fallback;
}

function safeIsoTimestamp(value: number, fallback: number) {
  return new Date(safeTimestamp(value, fallback)).toISOString();
}

function parseIsoTimestamp(value: unknown, label: string) {
  if (typeof value !== "string") throw new Error(`${label} is missing`);
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) throw new Error(`${label} is invalid`);
  return parsed;
}

function safeNodeToken(value: string) {
  return encodeURIComponent(value).replace(/%/g, "~");
}

function safeArchivePath(path: string) {
  return typeof path === "string" && Boolean(path)
    && !path.startsWith("/")
    && !path.startsWith("\\")
    && !/^[a-z]:/i.test(path)
    && !path.includes("\\")
    && path.split("/").every((part) => part && part !== "." && part !== "..");
}

/** One's own height picture of a setting, as the text the setting holds (Base64 of its grey values). */
const SETTING_PICTURE_MEDIA_TYPE = "application/vnd.layerling.setting-picture";
/** The settings that hold such a picture, wherever they lie in a body's definition (a texture's layers, a vase, a lithophane). */
const SETTING_PICTURE_KEYS = new Set(["imageOwn", "patternImage", "photo"]);
/** A shorter text stays where it is: a file of its own would not be worth its entry. */
const SETTING_PICTURE_MIN_CHARS = 2048;

/**
 * Synchronous pre-check for `withSettingPicturesStored`: avoids creating millions of Promises and
 * object copies when a shape definition (for example dense `paint` stroke arrays) contains no
 * inline setting picture waiting to be extracted into a package asset.
 */
function hasSettingPicture(root: unknown): boolean {
  if (!root || typeof root !== "object" || ArrayBuffer.isView(root)) return false;
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const value = stack.pop();
    if (!value || typeof value !== "object" || ArrayBuffer.isView(value)) continue;
    if (Array.isArray(value)) {
      for (let index = 0; index < value.length; index += 1) {
        const item = value[index];
        if (item && typeof item === "object" && !ArrayBuffer.isView(item)) stack.push(item);
      }
      continue;
    }
    const record = value as Record<string, unknown>;
    for (const key in record) {
      if (!Object.prototype.hasOwnProperty.call(record, key)) continue;
      const entry = record[key];
      if (!entry || typeof entry !== "object" || ArrayBuffer.isView(entry)) continue;
      if (SETTING_PICTURE_KEYS.has(key) && !Array.isArray(entry)) {
        const picture = entry as Record<string, unknown>;
        if (typeof picture.data === "string" && picture.data.length >= SETTING_PICTURE_MIN_CHARS && picture.dataAssetId === undefined) return true;
      }
      stack.push(entry);
    }
  }
  return false;
}

/**
 * `value` with the text of every picture of a setting taken out into a file of the package (`dataAssetId` names it).
 * What holds no such picture comes back as it is, the very object; nothing given is changed.
 */
async function withSettingPicturesStored<T>(value: T, builder: LylArchiveBuilder): Promise<T> {
  if (!hasSettingPicture(value)) return value;
  return storeSettingPictures(value, builder);
}

type SettingPictureFrame = {
  source: Record<string, unknown> | unknown[];
  isArray: boolean;
  keys: string[];
  index: number;
  copy: Record<string, unknown> | unknown[] | null;
  parentKey: string | number | null;
};

function makeSettingPictureFrame(value: Record<string, unknown> | unknown[], parentKey: string | number | null): SettingPictureFrame {
  const isArray = Array.isArray(value);
  return { source: value, isArray, keys: isArray ? [] : Object.keys(value), index: 0, copy: null, parentKey };
}

async function storeSettingPictures<T>(value: T, builder: LylArchiveBuilder): Promise<T> {
  if (!value || typeof value !== "object" || ArrayBuffer.isView(value)) return value;
  const stack: SettingPictureFrame[] = [makeSettingPictureFrame(value as Record<string, unknown> | unknown[], null)];
  while (stack.length > 0) {
    const frame = stack[stack.length - 1];
    if (frame.isArray) {
      const items = frame.source as unknown[];
      if (frame.index < items.length) {
        const itemIndex = frame.index++;
        const item = items[itemIndex];
        if (item && typeof item === "object" && !ArrayBuffer.isView(item)) {
          stack.push(makeSettingPictureFrame(item as Record<string, unknown> | unknown[], itemIndex));
        }
        continue;
      }
    } else if (frame.index < frame.keys.length) {
      const key = frame.keys[frame.index++];
      const record = frame.source as Record<string, unknown>;
      const entry = record[key];
      if (!entry || typeof entry !== "object" || ArrayBuffer.isView(entry)) continue;
      const picture = SETTING_PICTURE_KEYS.has(key) && !Array.isArray(entry) ? entry as Record<string, unknown> : null;
      if (picture && typeof picture.data === "string" && picture.data.length >= SETTING_PICTURE_MIN_CHARS && picture.dataAssetId === undefined) {
        const { data, ...rest } = picture;
        const next = { ...rest, dataAssetId: (await builder.addTextAsset("image", data as string, SETTING_PICTURE_MEDIA_TYPE)).id };
        if (key === "photo") builder.photoSettingPicture = true;
        ((frame.copy ??= { ...record }) as Record<string, unknown>)[key] = next;
        continue;
      }
      stack.push(makeSettingPictureFrame(entry as Record<string, unknown> | unknown[], key));
      continue;
    }
    stack.pop();
    const result = frame.copy ?? frame.source;
    if (stack.length === 0) return result as T;
    if (result !== frame.source) {
      const parent = stack[stack.length - 1];
      if (parent.isArray) {
        ((parent.copy ??= (parent.source as unknown[]).slice()) as unknown[])[frame.parentKey as number] = result;
      } else {
        ((parent.copy ??= { ...(parent.source as Record<string, unknown>) }) as Record<string, unknown>)[frame.parentKey as string] = result;
      }
    }
  }
  return value;
}

const PAINT_MEDIA_TYPE = "application/vnd.layerling.paint-strokes";
/**
 * From this many characters of paint in all undo states together on, it goes into files. That is what every save has to
 * write and pack, some 200 ms for so much. A design below it, and one passed on with its current state only, is a file
 * every layerling with paint can read.
 */
const PAINT_FILES_FROM_CHARS = 2 * 1024 * 1024;
/** A package has 4,096 files at most, and the bodies need theirs. Paint past this many files stays inline. */
const PAINT_FILES_MAX = 1000;

/** How long the paint of a state is; the states of a history stay the same lists from save to save. */
const paintCharsOfState = new WeakMap<readonly WorkplaneShape[], number>();

function paintLengthOf(shapes: readonly WorkplaneShape[]): number {
  const known = paintCharsOfState.get(shapes);
  if (known !== undefined) return known;
  let chars = 0;
  for (const shape of shapes) {
    for (const stroke of shape.paint ?? []) chars += paintStrokeLength(stroke);
    if (shape.groupedShapes) chars += paintLengthOf(shape.groupedShapes);
    for (const entry of shape.edgeTreatmentHistory ?? []) chars += paintLengthOf([entry.before]);
  }
  paintCharsOfState.set(shapes, chars);
  return chars;
}

/** A body's paint with the strokes in files of the package, as far as they fill one; `strokesAssetId` stands for the strokes in it. */
async function withPaintStored(paint: readonly PaintStroke[], builder: LylArchiveBuilder): Promise<Array<PaintStroke | { strokesAssetId: string }>> {
  const { files, rest } = paintFileParts(paint);
  const stored: Array<PaintStroke | { strokesAssetId: string }> = [];
  for (const { strokes } of files) {
    const file = await builder.addPaintStrokes(strokes);
    if (file) stored.push({ strokesAssetId: file.id });
    else stored.push(...strokes);
  }
  return [...stored, ...rest];
}

function extensionForAsset(kind: LylAssetKind, mediaType: string, sourceFormat?: ProjectAssetSourceFormat) {
  if (kind === "source" && sourceFormat) return sourceFormat === "step" ? "step" : sourceFormat;
  if (kind === "derived-mesh") return "lylmesh";
  if (kind === "display-edges") return "lyledges";
  if (kind === "brep") return "brep";
  if (kind === "paint") return "lylpaint";
  if (kind === "attachment") return attachmentTypeForMediaType(mediaType)?.extension ?? "bin";
  if (mediaType.includes("png")) return "png";
  if (mediaType.includes("jpeg")) return "jpg";
  if (mediaType.includes("webp")) return "webp";
  if (mediaType.includes("svg")) return "svg";
  if (mediaType.includes("gif")) return "gif";
  if (mediaType === SETTING_PICTURE_MEDIA_TYPE) return "lylpicture";
  return "bin";
}

const LITTLE_ENDIAN = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;

function encodeMeshCache(mesh: NonNullable<WorkplaneShape["importedMesh"]>) {
  if (mesh.positions.length > LYL_LIMITS.meshNumbers || (mesh.normals?.length ?? 0) > LYL_LIMITS.meshNumbers) {
    throw new Error("Imported mesh is too large for a layerling project file");
  }
  const normalLength = mesh.normals?.length ?? 0;
  const bytes = new Uint8Array(16 + (mesh.positions.length + normalLength) * 8);
  bytes.set(strToU8("LYLMSH1\0"), 0);
  const view = new DataView(bytes.buffer);
  view.setUint32(8, mesh.positions.length, true);
  view.setUint32(12, normalLength, true);
  if (LITTLE_ENDIAN) {
    const out = new Float64Array(bytes.buffer, 16, mesh.positions.length + normalLength);
    let at = 0;
    for (const value of mesh.positions) {
      if (!Number.isFinite(value)) throw new Error("Imported mesh contains an invalid coordinate");
      out[at++] = value;
    }
    for (const value of mesh.normals ?? []) {
      if (!Number.isFinite(value)) throw new Error("Imported mesh contains an invalid normal");
      out[at++] = value;
    }
    return bytes;
  }
  let offset = 16;
  for (const value of mesh.positions) {
    if (!Number.isFinite(value)) throw new Error("Imported mesh contains an invalid coordinate");
    view.setFloat64(offset, value, true);
    offset += 8;
  }
  for (const value of mesh.normals ?? []) {
    if (!Number.isFinite(value)) throw new Error("Imported mesh contains an invalid normal");
    view.setFloat64(offset, value, true);
    offset += 8;
  }
  return bytes;
}

function decodeMeshCache(bytes: Uint8Array) {
  if (bytes.byteLength < 16 || !["LYLMSH1\0", "SKFMSH1\0"].includes(strFromU8(bytes.subarray(0, 8)))) {
    throw new Error("A derived mesh asset has an invalid header");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const positionLength = view.getUint32(8, true);
  const normalLength = view.getUint32(12, true);
  if (positionLength > LYL_LIMITS.meshNumbers || normalLength > LYL_LIMITS.meshNumbers) {
    throw new Error("A derived mesh asset exceeds the supported coordinate limit");
  }
  const expected = 16 + (positionLength + normalLength) * 8;
  if (expected !== bytes.byteLength) throw new Error("A derived mesh asset is truncated or malformed");
  const positions = new Array<number>(positionLength);
  const normals = normalLength ? new Array<number>(normalLength) : undefined;
  let offset = 16;
  for (let index = 0; index < positionLength; index += 1) {
    const value = view.getFloat64(offset, true);
    if (!Number.isFinite(value)) throw new Error("A derived mesh asset contains an invalid coordinate");
    positions[index] = value;
    offset += 8;
  }
  for (let index = 0; index < normalLength; index += 1) {
    const value = view.getFloat64(offset, true);
    if (!Number.isFinite(value)) throw new Error("A derived mesh asset contains an invalid normal");
    (normals as number[])[index] = value;
    offset += 8;
  }
  return { positions, normals };
}

function encodeDisplayEdges(edges: CadDisplayEdge[]) {
  let numbers = 0;
  for (const edge of edges) {
    if (!Array.isArray(edge?.points)) throw new Error("A display edge is missing its point list");
    numbers += edge.points.length;
  }
  if (numbers > LYL_LIMITS.displayEdgeNumbers) throw new Error("Display edges are too large for a layerling project file");
  const bytes = new Uint8Array(16 + edges.length * 4 + numbers * 8);
  bytes.set(strToU8("LYLEDG1\0"), 0);
  const view = new DataView(bytes.buffer);
  view.setUint32(8, edges.length, true);
  view.setUint32(12, numbers, true);
  let offset = 16 + edges.length * 4;
  edges.forEach((edge, index) => {
    view.setUint32(16 + index * 4, edge.points.length, true);
    for (const value of edge.points) {
      if (!Number.isFinite(value)) throw new Error("A display edge contains an invalid coordinate");
      view.setFloat64(offset, value, true);
      offset += 8;
    }
  });
  return bytes;
}

function decodeDisplayEdges(bytes: Uint8Array): CadDisplayEdge[] {
  if (bytes.byteLength < 16 || !["LYLEDG1\0", "SKFEDG1\0"].includes(strFromU8(bytes.subarray(0, 8)))) {
    throw new Error("A display edge asset has an invalid header");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const edgeCount = view.getUint32(8, true);
  const numbers = view.getUint32(12, true);
  if (numbers > LYL_LIMITS.displayEdgeNumbers) throw new Error("A display edge asset exceeds the supported coordinate limit");
  if (bytes.byteLength !== 16 + edgeCount * 4 + numbers * 8) throw new Error("A display edge asset is truncated or malformed");
  const edges = new Array<CadDisplayEdge>(edgeCount);
  let offset = 16 + edgeCount * 4;
  let counted = 0;
  for (let index = 0; index < edgeCount; index += 1) {
    const length = view.getUint32(16 + index * 4, true);
    counted += length;
    if (counted > numbers) throw new Error("A display edge asset is truncated or malformed");
    const points = new Array<number>(length);
    for (let point = 0; point < length; point += 1) {
      const value = view.getFloat64(offset, true);
      if (!Number.isFinite(value)) throw new Error("A display edge asset contains an invalid coordinate");
      points[point] = value;
      offset += 8;
    }
    edges[index] = { points };
  }
  if (counted !== numbers) throw new Error("A display edge asset is truncated or malformed");
  return edges;
}

function decodeDataUrl(dataUrl: string) {
  if (typeof dataUrl !== "string") throw new Error("Embedded image has an invalid data URL");
  const match = dataUrl.match(/^data:([^;,]+)?((?:;[^;,]+)*),([\s\S]*)$/);
  if (!match) throw new Error("Embedded image has an invalid data URL");
  const mediaType = match[1] || "application/octet-stream";
  const params = match[2] ?? "";
  if (/(?:^|;)base64$/i.test(params)) {
    let binary: string;
    try {
      binary = globalThis.atob(match[3].replace(/\s/g, ""));
    } catch {
      throw new Error("Embedded image has an invalid data URL");
    }
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return { mediaType, bytes };
  }
  let text = match[3];
  try {
    text = decodeURIComponent(text);
  } catch {
    // Keep raw text when an inline non-base64 data URL (such as an SVG with width="100%") contains an unescaped '%'.
  }
  return { mediaType, bytes: strToU8(text) };
}

function bytesToDataUrl(bytes: Uint8Array, mediaType: string) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(bytes.length, offset + 0x8000)));
  }
  return `data:${mediaType};base64,${globalThis.btoa(binary)}`;
}

type EncodedAssetPayload = { bytes: Uint8Array | LazyZipFile; sha256: string };

/**
 * From this size on, the file of a mesh or of its edges is not held between saves (500,000 triangles are 36 MB, and
 * every step of the history with a mesh of its own held one): only its hash and length stay, and the file is made
 * again when a save needs it - which is seldom, as its deflated form is kept (boundedProjectZip).
 */
const LAZY_ASSET_BYTES = 2 * 1024 * 1024;

function lazyAssetFile(bytes: Uint8Array, encode: () => Uint8Array): LazyZipFile {
  // The file made for the hash serves the save that asked for it, while nothing else has needed the memory.
  let made: WeakRef<Uint8Array> | null = new WeakRef(bytes);
  return {
    byteLength: bytes.byteLength,
    read: () => {
      const kept = made?.deref();
      made = null;
      return kept ?? encode();
    },
  };
}

// Encoding and hashing a resource is the most expensive part of an autosave, and
// shapes keep the same immutable mesh, edge, and asset objects across every undo
// state. Keying the result on the resource itself means an unchanged resource is
// encoded and hashed exactly once, no matter how many states reference it or how
// often the project is saved again.
const encodedAssetPayloads = new WeakMap<object, Promise<EncodedAssetPayload>>();

function encodedAssetPayload(resource: object, encode: () => Uint8Array, lazy = false) {
  const cached = encodedAssetPayloads.get(resource);
  if (cached) return cached;
  const pending = (async (): Promise<EncodedAssetPayload> => {
    const bytes = encode();
    const sha256 = await sha256Hex(bytes);
    return { bytes: lazy && bytes.byteLength >= LAZY_ASSET_BYTES ? lazyAssetFile(bytes, encode) : bytes, sha256 };
  })();
  encodedAssetPayloads.set(resource, pending);
  // A failure is forgotten here, after the entry is in place: `encode` runs before the first await, so a
  // handler inside the function above ran before the entry existed and the failed one stayed for every later save.
  pending.catch(() => {
    if (encodedAssetPayloads.get(resource) === pending) encodedAssetPayloads.delete(resource);
  });
  return pending;
}

/**
 * A large mesh that an old history step keeps smaller is a new object there (historyMeshRelief.ts), and so is the
 * plain mesh made of it again on Undo. Their numbers are bit for bit those of the mesh, so its encoded payload holds
 * for them: without this the first save after each change unpacked the whole mesh again, encoded and hashed it
 * (a save with a 300,000-triangle mesh took 133–148 ms instead of 4–7 ms, measured in Node). Only the hash and size are taken over; the file itself is encoded from
 * the new object when the save writes it, so the old mesh is not held here.
 */
function adoptEncodedMeshPayload(from: object, to: object) {
  if (encodedAssetPayloads.has(to)) return;
  const known = encodedAssetPayloads.get(from);
  if (!known) return;
  const mesh = to as NonNullable<WorkplaneShape["importedMesh"]>;
  const pending = known.then(({ bytes, sha256 }): EncodedAssetPayload => ({
    sha256,
    bytes: { byteLength: bytes.byteLength, read: () => encodeMeshCache(mesh) },
  }));
  encodedAssetPayloads.set(to, pending);
  pending.catch(() => {
    if (encodedAssetPayloads.get(to) === pending) encodedAssetPayloads.delete(to);
  });
}

onHistoryMeshAdoption(adoptEncodedMeshPayload);

// The exact-CAD text of a body (its B-rep) is a string, which a WeakMap cannot
// key, yet every undo state of an unchanged body carries the very same string.
// Without this each state encoded and hashed it again on every autosave. The
// cache keeps the most recently used ones. It once held only six: an autosave
// walks the bodies of the new state in the same order every time, so with seven
// exact bodies or more each one had pushed out the next before it was asked for,
// and nothing was ever found. Now it holds as many as fit in a budget of text,
// so a design full of large bodies does not keep copies of all of them either.
// The count was 256, which an imported assembly of a few hundred small parts
// passed in the same way (#1794); the budget of text is what bounds the memory.
const TEXT_PAYLOAD_CACHE_LIMIT = 4096;
const TEXT_PAYLOAD_CACHE_CHARS = 48 * 1024 * 1024;
const encodedTextPayloads = new Map<string, Promise<EncodedAssetPayload>>();
let encodedTextChars = 0;
// A text over the whole budget has a place of its own, for the newest such one. In the cache above it pushed
// out every other text, and the next of those pushed it out in turn, so no save of such a design found anything.
let oversizedTextPayload: { text: string; pending: Promise<EncodedAssetPayload> } | null = null;

function forgetTextPayload(text: string) {
  if (encodedTextPayloads.delete(text)) encodedTextChars -= text.length;
}

async function encodeTextPayload(text: string): Promise<EncodedAssetPayload> {
  const bytes = strToU8(text);
  const sha256 = await sha256Hex(bytes);
  // A large text (the B-rep of an exact body) is not held as bytes beside the text itself: each history step that
  // has its own keeps its payload through the remembered state, and 20 steps of a 15 MB body held 300 MB of copies.
  // As for meshes, only the hash and length stay and the bytes are made again from the text when a save needs them
  // (Antigravity round 40).
  return { bytes: bytes.byteLength >= LAZY_ASSET_BYTES ? lazyAssetFile(bytes, () => strToU8(text)) : bytes, sha256 };
}

function encodedTextPayload(text: string) {
  if (text.length > TEXT_PAYLOAD_CACHE_CHARS) {
    if (oversizedTextPayload?.text === text) return oversizedTextPayload.pending;
    const entry = { text, pending: encodeTextPayload(text) };
    oversizedTextPayload = entry;
    entry.pending.catch(() => {
      if (oversizedTextPayload === entry) oversizedTextPayload = null;
    });
    return entry.pending;
  }
  const cached = encodedTextPayloads.get(text);
  if (cached) {
    encodedTextPayloads.delete(text);
    encodedTextPayloads.set(text, cached);
    return cached;
  }
  const pending = encodeTextPayload(text);
  encodedTextPayloads.set(text, pending);
  encodedTextChars += text.length;
  // Only the entry that failed is forgotten: the text may have been pushed out and encoded anew since.
  pending.catch(() => {
    if (encodedTextPayloads.get(text) === pending) forgetTextPayload(text);
  });
  while (encodedTextPayloads.size > TEXT_PAYLOAD_CACHE_LIMIT || encodedTextChars > TEXT_PAYLOAD_CACHE_CHARS) {
    const oldest = encodedTextPayloads.keys().next();
    if (oldest.done) break;
    forgetTextPayload(oldest.value);
  }
  return pending;
}

/**
 * Lets go of what packing kept to save work on the next save: the encoded texts of exact bodies and the
 * deflated files, up to some 150 MB together. They belong to the design that was open; the page calls this
 * when another one is opened, whose saves would only push them out piece by piece.
 */
export function forgetProjectPackingCaches() {
  encodedTextPayloads.clear();
  encodedTextChars = 0;
  oversizedTextPayload = null;
  forgetDeflatedProjectEntries();
  // The history keeps the texts of exact bodies too, for their fingerprints.
  forgetStringSignatures();
}

const STATES_PLACEHOLDER = "@@layerling-states-placeholder-7f3a1c@@";
const NODE_POOL_PLACEHOLDER = "@@layerling-node-pool-placeholder-2c8e4b@@";
const projectTooLargeText = (limit: string) => `Project data exceeds the ${limit} project file limit. Export with fewer history steps or simplify the project.`;
const PROJECT_TOO_LARGE_TEXT = projectTooLargeText("64 MB");

/**
 * Stands in a remembered state's text where the id of the state goes. A state is called by its place in the
 * history ("state-7"), and its id is in the id of each of its nodes. A history at its limit drops its oldest
 * step with every new one, so each state moves down a place with every change: remembered under its id, not
 * one of a hundred states was ever found again and all were serialized anew at every save. The text is kept
 * with this in place of the id and the id of the day is put in when the file is written, which gives the very
 * text as before.
 */
const STATE_ID_PLACEHOLDER = "@@layerling-state-id-5b9e2d@@";

/** What restoring a pooled node copies, in fields: the writer and the reader count the same (LYL_LIMITS.nodeFields). */
function nodeFieldCount(node: LylShapeNodeV1) {
  const fieldsOf = (value: unknown) => {
    if (!value || typeof value !== "object") return 0;
    let count = 0;
    // A field without a value is not written.
    for (const key of Object.keys(value)) if ((value as Record<string, unknown>)[key] !== undefined) count += 1;
    return count;
  };
  const steps = Array.isArray(node.edgeTreatmentHistory) ? node.edgeTreatmentHistory : [];
  return steps.reduce<number>((count, entry) => count + fieldsOf(entry), fieldsOf(node) + fieldsOf(node.definition));
}

/** The number in the pool of a node put into a state, so that what is the same in two states is restored once. */
const poolNumbers = new WeakMap<object, number>();

/**
 * The nodes of pooled states (LYL_NODE_POOL_FORMAT_VERSION) put back into each of them, as every other reader of a
 * package expects them. Each state gets its own node and definition: reading restores paint and settings in place.
 * `lenient` leaves out what cannot be read instead of refusing, for the salvage of a damaged package.
 */
function statesFromNodePool(document: Record<string, unknown>, states: readonly unknown[], lenient = false) {
  const pool = document.nodePool;
  if (pool === undefined) return;
  const formatVersion = document.formatVersion;
  if (!Array.isArray(pool) || typeof formatVersion !== "number" || formatVersion < LYL_NODE_POOL_FORMAT_VERSION) {
    if (lenient) return;
    throw new Error("project.json has an invalid node list");
  }
  let references = 0;
  // The child ids of each listing are copied as well. In a written package every one of them has a node of its own.
  let links = 0;
  let fields = 0;
  const fieldCounts = new Map<number, number>();
  for (const value of states) {
    const state = value as LylStateV1 & { nodes: unknown };
    if (!state || !Array.isArray(state.nodes) || typeof state.id !== "string") continue;
    references += state.nodes.length;
    if (references > LYL_LIMITS.nodeRefs) throw new Error("Project has too many stored objects for the project format");
    const nodes: LylShapeNodeV1[] = [];
    for (const index of state.nodes as unknown[]) {
      const pooled = Number.isInteger(index) ? (pool[index as number] as LylShapeNodeV1 | undefined) : undefined;
      if (!pooled || typeof pooled !== "object" || typeof pooled.nodeId !== "string") {
        if (lenient) continue;
        throw new Error(`State '${state.id}' references a missing node`);
      }
      links += (Array.isArray(pooled.groupedShapeNodeIds) ? pooled.groupedShapeNodeIds.length : 0)
        + (Array.isArray(pooled.edgeTreatmentHistory) ? pooled.edgeTreatmentHistory.length : 0);
      if (links > LYL_LIMITS.nodeRefs) throw new Error("Project has too many stored objects for the project format");
      let count = fieldCounts.get(index as number);
      if (count === undefined) {
        count = nodeFieldCount(pooled);
        fieldCounts.set(index as number, count);
      }
      fields += count;
      if (fields > LYL_LIMITS.nodeFields) throw new Error("Project has too many stored objects for the project format");
      const node: LylShapeNodeV1 = {
        ...pooled,
        // What is no object is left as it is, for the check of the node to refuse: a long text would be copied letter by letter for every listing.
        definition: pooled.definition && typeof pooled.definition === "object" ? { ...pooled.definition } : pooled.definition,
        ...(Array.isArray(pooled.groupedShapeNodeIds) ? { groupedShapeNodeIds: [...pooled.groupedShapeNodeIds] } : {}),
        ...(Array.isArray(pooled.edgeTreatmentHistory) ? { edgeTreatmentHistory: pooled.edgeTreatmentHistory.map((entry) => (entry && typeof entry === "object" ? { ...entry } : entry)) } : {}),
      };
      poolNumbers.set(node, index as number);
      nodes.push(node);
    }
    state.nodes = nodes;
    if (!Array.isArray(state.rootNodeIds)) continue;
    renameSerializedState(state, "", state.id);
  }
}

/** Immutable history shape arrays already verified to have unique root and grouped object IDs. */
const cleanGroupedObjectIds = new WeakSet<readonly WorkplaneShape[]>();

/**
 * A serialized state in pieces: its root ids, each node by itself (so equal ones are written once) and the notes.
 * `chars` is the length of all of it without the placeholders of its id, `ids` how many of those there are, and
 * `fields` what its nodes come to in LYL_LIMITS.nodeFields.
 */
type StateParts = { roots: string; nodes: string[]; tail: string; chars: number; ids: number; fields: number; hasPhotoPicture: boolean };

const placeholdersIn = (text: string) => text.split(STATE_ID_PLACEHOLDER).length - 1;

const stateText = (parts: StateParts) => `{"id":${JSON.stringify(STATE_ID_PLACEHOLDER)},"rootNodeIds":${parts.roots},"nodes":[${parts.nodes.join(",")}]${parts.tail}}`;

/** The serialized text of a history state and the assets it used, remembered per history entry. */
const serializedStateCache = new WeakMap<object, {
  sourceKey: string;
  /** The texts of the state with STATE_ID_PLACEHOLDER where its id stands. */
  parts: StateParts;
  used: Array<{ record: LylAssetRecordV1; bytes: Uint8Array | LazyZipFile }>;
  /** The indexes of the project file when this state is the active one, worked out the first time it is under an id. */
  indexes?: { stateId: string; value: ReturnType<typeof activeProjectIndexes> };
}>();

/** Gives a state serialized under one id another: its own id and the ids of its nodes, which begin with it. */
function renameSerializedState(state: LylStateV1, from: string, to: string) {
  const renamed = (nodeId: string) => (typeof nodeId === "string" && nodeId.startsWith(from) ? to + nodeId.slice(from.length) : nodeId);
  state.id = to;
  state.rootNodeIds = state.rootNodeIds.map(renamed);
  for (const node of state.nodes) {
    node.nodeId = renamed(node.nodeId);
    // What is not a list is left as it is, for the check of the node to refuse: the salvage drops that body only.
    if (Array.isArray(node.groupedShapeNodeIds)) node.groupedShapeNodeIds = node.groupedShapeNodeIds.map(renamed);
    if (Array.isArray(node.edgeTreatmentHistory)) {
      for (const entry of node.edgeTreatmentHistory) {
        if (entry && typeof entry === "object") entry.beforeNodeId = renamed(entry.beforeNodeId);
      }
    }
  }
}

class LylArchiveBuilder {
  readonly files: Record<string, Uint8Array | LazyZipFile> = {};
  readonly assets: LylAssetRecordV1[] = [];
  /** Set when a `photo` setting picture (lithophane or lampshade photoWall) is extracted as a file. */
  photoSettingPicture = false;
  readonly sourceIdMap = new Map<string, string>();
  private readonly recordByKindAndHash = new Map<string, LylAssetRecordV1>();
  private paintFiles = 0;
  /** Whether the design has so much paint that it goes into files (PAINT_FILES_FROM_CHARS). */
  paintInFiles = false;
  private recorded: Array<{ record: LylAssetRecordV1; bytes: Uint8Array | LazyZipFile }> | null = null;

  /** Runs `work` and returns which assets it registered, so a later save can register them again without redoing the work. */
  async recording<T>(work: () => Promise<T>) {
    const previous = this.recorded;
    const used: Array<{ record: LylAssetRecordV1; bytes: Uint8Array | LazyZipFile }> = [];
    this.recorded = used;
    try {
      return { result: await work(), used };
    } finally {
      this.recorded = previous;
    }
  }

  /** Registers assets that a remembered state used; the first registration of an asset wins, as when it is made fresh. */
  adopt(used: Array<{ record: LylAssetRecordV1; bytes: Uint8Array | LazyZipFile }>) {
    for (const { record, bytes } of used) {
      const key = record.kind === "attachment" ? `${record.kind}:${record.mediaType}:${record.sha256}` : `${record.kind}:${record.sha256}`;
      if (this.recordByKindAndHash.has(key)) continue;
      this.files[record.path] = bytes;
      this.assets.push(record);
      this.recordByKindAndHash.set(key, record);
      if (record.kind === "paint") this.paintFiles += 1;
    }
  }

  private registerAsset(
    kind: LylAssetKind,
    payload: EncodedAssetPayload,
    mediaType: string,
    options: { fileName?: string; sourceFormat?: ProjectAssetSourceFormat },
  ) {
    const { bytes, sha256 } = payload;
    if (bytes.byteLength > LYL_LIMITS.assetBytes) throw new Error(`${options.fileName ?? kind} exceeds the per-asset size limit`);
    const key = kind === "attachment" ? `${kind}:${mediaType}:${sha256}` : `${kind}:${sha256}`;
    const existing = this.recordByKindAndHash.get(key);
    if (existing) {
      this.recorded?.push({ record: existing, bytes: this.files[existing.path] ?? bytes });
      return existing;
    }
    const extension = extensionForAsset(kind, mediaType, options.sourceFormat);
    const baseId = `${kind}-${sha256.slice(0, 32)}`;
    const id = this.assets.some((asset) => asset.id === baseId) ? `${kind}-${extension}-${sha256.slice(0, 32)}` : baseId;
    const path = `assets/${kind}/${sha256}.${extension}`;
    const record: LylAssetRecordV1 = {
      id,
      kind,
      path,
      mediaType,
      byteLength: bytes.byteLength,
      sha256,
      ...(options.fileName ? { fileName: options.fileName } : {}),
      ...(options.sourceFormat ? { sourceFormat: options.sourceFormat } : {}),
    };
    this.files[path] = bytes;
    this.assets.push(record);
    this.recordByKindAndHash.set(key, record);
    if (kind === "paint") this.paintFiles += 1;
    this.recorded?.push({ record, bytes });
    return record;
  }

  async addAsset(
    kind: LylAssetKind,
    bytes: Uint8Array,
    mediaType: string,
    options: { fileName?: string; sourceFormat?: ProjectAssetSourceFormat } = {},
  ) {
    return this.registerAsset(kind, { bytes, sha256: await sha256Hex(bytes) }, mediaType, options);
  }

  async addTextAsset(kind: LylAssetKind, text: string, mediaType: string) {
    return this.registerAsset(kind, await encodedTextPayload(text), mediaType, {});
  }

  private async addCachedAsset(
    resource: object,
    kind: LylAssetKind,
    encode: () => Uint8Array,
    mediaType: string,
    options: { fileName?: string; sourceFormat?: ProjectAssetSourceFormat } = {},
    lazy = false,
  ) {
    return this.registerAsset(kind, await encodedAssetPayload(resource, encode, lazy), mediaType, options);
  }

  async addSources(assets: ProjectAsset[], referencedIds: Set<string>) {
    const referenced = assets
      .filter((asset) => referencedIds.has(asset.id))
      .sort((a, b) => a.id.localeCompare(b.id));
    for (const asset of referenced) {
      const options = { fileName: asset.name, sourceFormat: asset.sourceFormat };
      const encode = () => normalizeProjectAsset(asset).bytes;
      const source: object | null = typeof asset.bytes === "object" && asset.bytes !== null ? asset.bytes : null;
      const record = source
        ? await this.addCachedAsset(source, "source", encode, asset.mediaType, options)
        : await this.addAsset("source", encode(), asset.mediaType, options);
      this.sourceIdMap.set(asset.id, record.id);
    }
  }

  /**
   * Registers the files a design carries and lists each under its own name. Bytes that are the same
   * are stored once, and hashed once however often the design is saved, as the sources are.
   */
  async addAttachments(attachments: readonly ProjectAttachment[]) {
    const records: LylAttachmentV3[] = [];
    for (const attachment of attachments) {
      const asset = await this.addCachedAsset(attachment.bytes, "attachment", () => attachment.bytes, attachment.mediaType);
      records.push({ id: attachment.id, fileName: attachment.name, assetId: asset.id });
    }
    return records;
  }

  addDerivedMesh(mesh: NonNullable<WorkplaneShape["importedMesh"]>) {
    return this.addCachedAsset(mesh, "derived-mesh", () => encodeMeshCache(mesh), "application/vnd.layerling.mesh", {}, true);
  }

  /** Null where the package has its share of such files. */
  async addPaintStrokes(strokes: readonly PaintStroke[]) {
    const payload = await encodedAssetPayload(strokes, () => strToU8(JSON.stringify(strokes)), true);
    if (this.paintFiles >= PAINT_FILES_MAX && !this.recordByKindAndHash.has(`paint:${payload.sha256}`)) return null;
    return this.registerAsset("paint", payload, PAINT_MEDIA_TYPE, {});
  }

  addDisplayEdges(edges: CadDisplayEdge[]) {
    return this.addCachedAsset(edges, "display-edges", () => encodeDisplayEdges(edges), "application/vnd.layerling.edges", {}, true);
  }
}

function assertUniqueRuntimeObjectIds(shapes: WorkplaneShape[], stateLabel: string) {
  const ids = new Set<string>();
  const visit = (shape: WorkplaneShape) => {
    if (!shape.id || ids.has(shape.id)) throw new Error(`${stateLabel} contains duplicate object ID '${shape.id || "(empty)"}'`);
    ids.add(shape.id);
    shape.groupedShapes?.forEach(visit);
  };
  shapes.forEach(visit);
}

function repairDuplicateGroupedObjectIds(shapes: WorkplaneShape[]) {
  const rootIds = new Set<string>();
  for (const shape of shapes) {
    if (!shape.id || rootIds.has(shape.id)) {
      throw new Error(`Project state contains duplicate root object ID '${shape.id || "(empty)"}'`);
    }
    rootIds.add(shape.id);
  }

  const reservedIds = new Set<string>();
  const collectIds = (shape: WorkplaneShape) => {
    if (shape.id) reservedIds.add(shape.id);
    shape.groupedShapes?.forEach(collectIds);
  };
  shapes.forEach(collectIds);

  const seenIds = new Set(rootIds);
  let repairedIndex = 0;
  const freshRepairId = (shape: WorkplaneShape) => {
    let candidate = "";
    do {
      repairedIndex += 1;
      candidate = `${shape.kind || "object"}-repaired-${repairedIndex}`;
    } while (reservedIds.has(candidate) || seenIds.has(candidate));
    reservedIds.add(candidate);
    return candidate;
  };

  const repairChild = (shape: WorkplaneShape): WorkplaneShape => {
    const id = shape.id && !seenIds.has(shape.id) ? shape.id : freshRepairId(shape);
    seenIds.add(id);
    const groupedShapes = shape.groupedShapes?.map(repairChild);
    const childrenChanged = groupedShapes?.some((child, index) => child !== shape.groupedShapes?.[index]) ?? false;
    if (id === shape.id && !childrenChanged) {
      return shape;
    }
    return { ...shape, id, ...(groupedShapes ? { groupedShapes } : {}) };
  };

  return shapes.map((shape) => {
    const groupedShapes = shape.groupedShapes?.map(repairChild);
    const childrenChanged = groupedShapes?.some((child, index) => child !== shape.groupedShapes?.[index]) ?? false;
    return childrenChanged ? { ...shape, groupedShapes } : shape;
  });
}

function referencedSourceAssetIds(states: WorkplaneShape[][]) {
  const ids = new Set<string>();
  const visit = (shape: WorkplaneShape) => {
    if (shape.importedMesh?.assetId) ids.add(shape.importedMesh.assetId);
    shape.groupedShapes?.forEach(visit);
    shape.edgeTreatmentHistory?.forEach((entry) => visit(entry.before));
  };
  states.flat().forEach(visit);
  return ids;
}

async function serializeShapeNode(
  shape: WorkplaneShape,
  nodeId: string,
  nodes: LylShapeNodeV1[],
  builder: LylArchiveBuilder,
  sourceAssetsByArchiveId: Map<string, LylAssetRecordV1>,
): Promise<string> {
  const {
    importedMesh,
    groupedShapes,
    edgeTreatmentHistory,
    cadBrep,
    imagePlate,
    sketchProfile,
    cadDisplayEdges,
    ...baseDefinition
  } = canonicalizeShape(shape);
  const definition: Record<string, unknown> = await withSettingPicturesStored({ ...baseDefinition } as Record<string, unknown>, builder);
  if (shape.paint?.length) {
    const paint = paintInHexColors(shape.paint);
    if (builder.paintInFiles) definition.paint = await withPaintStored(paint, builder);
    else if (paint !== shape.paint) definition.paint = paint;
  }
  // Display edges are the largest part of a CAD object and stay identical across
  // undo states, so they live in a deduplicated asset instead of in every state.
  const cadDisplayEdgesAssetId = cadDisplayEdges?.length ? (await builder.addDisplayEdges(cadDisplayEdges)).id : undefined;
  if (cadDisplayEdges && !cadDisplayEdges.length) definition.cadDisplayEdges = [];

  if (imagePlate) {
    const { dataUrl, ...plateDefinition } = imagePlate;
    const decoded = decodeDataUrl(dataUrl);
    const asset = await builder.addAsset("image", decoded.bytes, decoded.mediaType, { fileName: `${shape.name}-image` });
    definition.imagePlate = { ...plateDefinition, assetId: asset.id };
  }

  if (sketchProfile) {
    const images = await Promise.all((sketchProfile.images ?? []).map(async (image) => {
      const { dataUrl, ...imageDefinition } = image;
      const decoded = decodeDataUrl(dataUrl);
      const asset = await builder.addAsset("image", decoded.bytes, decoded.mediaType, { fileName: image.name });
      return { ...imageDefinition, assetId: asset.id };
    }));
    definition.sketchProfile = {
      points: sketchProfile.points,
      segments: sketchProfile.segments,
      ...(images.length ? { images } : {}),
      ...(sketchProfile.stroke ? { stroke: sketchProfile.stroke } : {}),
      ...(sketchProfile.silhouette ? { silhouette: true } : {}),
      ...(sketchProfile.keyring ? { keyring: sketchProfile.keyring } : {}),
      ...(sketchProfile.flush ? { flush: sketchProfile.flush } : {}),
      ...(sketchProfile.back ? { back: sketchProfile.back } : {}),
      ...(sketchProfile.backFill ? { backFill: true } : {}),
      ...(sketchProfile.inset ? { inset: sketchProfile.inset } : {}),
      ...(sketchProfile.sweepAnchor && sketchProfile.sweepAnchor !== "center" ? { sweepAnchor: sketchProfile.sweepAnchor } : {}),
      ...(sketchProfile.sweepEndSize !== undefined && sketchProfile.sweepEndSize !== 100 ? { sweepEndSize: sketchProfile.sweepEndSize } : {}),
    };
  }

  let importedReference: LylImportedMeshReferenceV1 | undefined;
  if (importedMesh) {
    const archiveSourceId = importedMesh.assetId ? builder.sourceIdMap.get(importedMesh.assetId) : undefined;
    const archiveSource = archiveSourceId ? sourceAssetsByArchiveId.get(archiveSourceId) : undefined;
    const canRegenerate = Boolean(
      archiveSource
      && importedMesh.sourceFormat !== "json"
      && archiveSource?.sourceFormat === importedMesh.sourceFormat,
    );
    let meshAssetId: string | undefined;
    let brepStepAssetId: string | undefined;
    if (!canRegenerate) {
      meshAssetId = (await builder.addDerivedMesh(importedMesh)).id;
      if (importedMesh.brepStep) {
        brepStepAssetId = (await builder.addTextAsset("brep", importedMesh.brepStep, "application/step")).id;
      }
    }
    importedReference = {
      ...(canRegenerate && archiveSourceId ? { sourceAssetId: archiveSourceId } : {}),
      ...(meshAssetId ? { meshAssetId } : {}),
      ...(brepStepAssetId ? { brepStepAssetId } : {}),
      baseWidth: importedMesh.baseWidth,
      baseDepth: importedMesh.baseDepth,
      baseHeight: importedMesh.baseHeight,
      triangleCount: importedMesh.triangleCount,
      sourceFormat: importedMesh.sourceFormat,
    };
  }

  let cadBrepAssetId: string | undefined;
  if (cadBrep) cadBrepAssetId = (await builder.addTextAsset("brep", cadBrep, "application/vnd.layerling.brep")).id;

  const groupedShapeNodeIds: string[] = [];
  for (const child of groupedShapes ?? []) {
    const childNodeId = `${nodeId}/group/${safeNodeToken(child.id)}`;
    groupedShapeNodeIds.push(await serializeShapeNode(child, childNodeId, nodes, builder, sourceAssetsByArchiveId));
  }

  const serializedEdgeHistory: NonNullable<LylShapeNodeV1["edgeTreatmentHistory"]> = [];
  for (const entry of edgeTreatmentHistory ?? []) {
    const beforeNodeId = `${nodeId}/edge/${safeNodeToken(entry.id)}/before`;
    await serializeShapeNode(entry.before, beforeNodeId, nodes, builder, sourceAssetsByArchiveId);
    serializedEdgeHistory.push({
      id: entry.id,
      createdAt: entry.createdAt,
      feature: await withSettingPicturesStored({ ...entry.feature }, builder),
      ...(entry.appliedFrame ? { appliedFrame: { ...entry.appliedFrame } } : {}),
      beforeNodeId,
    });
  }

  const objectType = groupedShapeNodeIds.length
    ? "group"
    : sketchProfile
      ? "sketch"
    : importedReference
      ? "imported"
      : shape.kind === "sketch"
        ? "sketch"
        : "native";
  nodes.push({
    nodeId,
    objectId: shape.id,
    objectType,
    workplaneId: "base",
    definition,
    ...(importedReference ? { importedMesh: importedReference } : {}),
    ...(groupedShapeNodeIds.length ? { groupedShapeNodeIds } : {}),
    ...(serializedEdgeHistory.length ? { edgeTreatmentHistory: serializedEdgeHistory } : {}),
    ...(cadBrepAssetId ? { cadBrepAssetId } : {}),
    ...(cadDisplayEdgesAssetId ? { cadDisplayEdgesAssetId } : {}),
  });
  return nodeId;
}

async function serializeState(
  id: string,
  shapes: WorkplaneShape[],
  builder: LylArchiveBuilder,
  sourceAssetsByArchiveId: Map<string, LylAssetRecordV1>,
  notes: WorkplaneNote[] = [],
  /** What the state is called in an error, when `id` is a placeholder. */
  label = id,
): Promise<LylStateV1> {
  assertUniqueRuntimeObjectIds(shapes, label);
  const nodes: LylShapeNodeV1[] = [];
  const rootNodeIds: string[] = [];
  for (const shape of shapes) {
    const nodeId = `${id}/object/${safeNodeToken(shape.id)}`;
    rootNodeIds.push(await serializeShapeNode(shape, nodeId, nodes, builder, sourceAssetsByArchiveId));
  }
  nodes.sort((a, b) => a.nodeId.localeCompare(b.nodeId));
  const state: LylStateV1 = { id, rootNodeIds, nodes };
  if (notes.length > 0) state.notes = notes;
  return state;
}

function nodeGroupOperation(node: LylShapeNodeV1, nodeById: Map<string, LylShapeNodeV1>) {
  if (node.definition.groupOperation === "intersection") return "boolean-intersection";
  if (node.definition.groupOperation === "bundle") return "group";
  // A hull keeps its parts as a group does; the operation itself travels in the definition (#863).
  if (node.definition.groupOperation === "hull" || node.definition.groupOperation === "blend" || node.definition.groupOperation === "loft") return "group";
  const children = (node.groupedShapeNodeIds ?? []).map((id) => nodeById.get(id)).filter(Boolean) as LylShapeNodeV1[];
  const hasHole = children.some((child) => child.definition.hole === true);
  const hasSolid = children.some((child) => child.definition.hole !== true);
  return hasHole && hasSolid ? "boolean-subtraction" : "group";
}

function activeProjectIndexes(state: LylStateV1) {
  const nodeById = new Map(state.nodes.map((node) => [node.nodeId, node]));
  const features: LylFeatureV1[] = [];
  const groups: LylProjectDocumentV1["groups"] = [];
  const sketches: LylProjectDocumentV1["sketches"] = [];
  const exactCad: LylProjectDocumentV1["exactCad"] = [];
  const lastFeatureByNode = new Map<string, string>();
  const visited = new Set<string>();

  const visit = (nodeId: string) => {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    const node = nodeById.get(nodeId);
    if (!node) return;
    (node.groupedShapeNodeIds ?? []).forEach(visit);
    let previous: string | undefined;
    if (node.definition.sketchProfile) {
      const operation = node.definition.sketchOperation === "revolve" ? "revolve" : node.definition.sketchOperation === "sweep" ? "sweep" : "extrude";
      const featureType = operation === "revolve" ? "sketch-revolve" : operation === "sweep" ? "sketch-sweep" : "sketch-extrusion";
      const featureId = `feature/${safeNodeToken(node.nodeId)}/${featureType}`;
      features.push({
        id: featureId,
        type: featureType,
        outputObjectId: node.objectId,
        inputObjectIds: [],
        dependsOnFeatureIds: [],
        parameters: operation === "revolve"
          ? { ...(node.definition.sketchRevolve as Record<string, unknown> | undefined), axis: "vertical-sketch-axis", mode: "create" }
          : operation === "sweep"
            ? { path: "construction-line", mode: "create" }
            : { depth: node.definition.height, direction: "positive-y", mode: "create" },
      });
      sketches.push({
        id: `sketch/${safeNodeToken(node.objectId)}`,
        nodeId: node.nodeId,
        objectId: node.objectId,
        operation,
        extrusionDepth: operation === "extrude" ? Number(node.definition.height) : 0,
        ...(operation === "revolve" && node.definition.sketchRevolve ? { revolve: node.definition.sketchRevolve as SketchRevolveSettings } : {}),
      });
      previous = featureId;
    }
    if (node.groupedShapeNodeIds?.length) {
      const operation = nodeGroupOperation(node, nodeById);
      const featureId = `feature/${safeNodeToken(node.nodeId)}/${operation}`;
      const dependencies = node.groupedShapeNodeIds.flatMap((childId) => {
        const dependency = lastFeatureByNode.get(childId);
        return dependency ? [dependency] : [];
      });
      features.push({
        id: featureId,
        type: operation,
        outputObjectId: node.objectId,
        inputObjectIds: node.groupedShapeNodeIds.map((childId) => nodeById.get(childId)?.objectId ?? ""),
        dependsOnFeatureIds: dependencies,
      });
      groups.push({
        id: `group/${safeNodeToken(node.objectId)}`,
        nodeId: node.nodeId,
        objectId: node.objectId,
        memberNodeIds: [...node.groupedShapeNodeIds],
        operation,
      });
      previous = featureId;
    }
    const treatments = Array.isArray(node.definition.edgeTreatments) ? node.definition.edgeTreatments as Array<Record<string, unknown>> : [];
    treatments.forEach((treatment, index) => {
      const type = treatment.kind === "fillet" || treatment.kind === "chamfillet" || treatment.kind === "shell" || treatment.kind === "offset" ? treatment.kind : treatment.kind === "deleteFace" ? "delete-face" : "chamfer";
      const featureId = `feature/${safeNodeToken(node.nodeId)}/${type}/${index}`;
      features.push({
        id: featureId,
        type,
        outputObjectId: node.objectId,
        inputObjectIds: [node.objectId],
        dependsOnFeatureIds: previous ? [previous] : [],
        parameters: { ...treatment },
      });
      previous = featureId;
    });
    if (node.definition.mirrorX || node.definition.mirrorY || node.definition.mirrorZ) {
      const featureId = `feature/${safeNodeToken(node.nodeId)}/mirror`;
      features.push({
        id: featureId,
        type: "mirror",
        outputObjectId: node.objectId,
        inputObjectIds: [node.objectId],
        dependsOnFeatureIds: previous ? [previous] : [],
        parameters: { x: Boolean(node.definition.mirrorX), y: Boolean(node.definition.mirrorY), z: Boolean(node.definition.mirrorZ) },
      });
      previous = featureId;
    }
    if (previous) lastFeatureByNode.set(node.nodeId, previous);
    if (node.cadBrepAssetId || node.importedMesh?.sourceAssetId && node.importedMesh.sourceFormat === "step") {
      exactCad.push({
        nodeId: node.nodeId,
        objectId: node.objectId,
        ...(node.cadBrepAssetId ? { brepAssetId: node.cadBrepAssetId } : {}),
        ...(node.importedMesh?.sourceAssetId && node.importedMesh.sourceFormat === "step" ? { importedStepAssetId: node.importedMesh.sourceAssetId } : {}),
      });
    }
  };
  state.rootNodeIds.forEach(visit);
  return { features, groups, sketches, exactCad };
}

function zipAsync(files: Record<string, Uint8Array | LazyZipFile>, level: NonNullable<LylProjectExportInput["compressionLevel"]> = 6, stored?: ReadonlySet<string>, unchanging?: ReadonlySet<string>) {
  return boundedProjectZip(files, level, stored, unchanging);
}

/** At most this many large entries are inflated in workers at the same time. */
const UNZIP_WORKERS = 4;
/** Compressed slice size streamed to each worker so an entry that expands past its directory size is stopped early. */
const UNZIP_CHUNK_BYTES = 16 * 1024;

/**
 * The files of a package (checked by inspectZipBeforeExpansion first), as fflate's `unzip` gives them, `wanted` ones
 * only. fflate hands every entry of 512 KB and more to a worker of its own, all at once, as a view on the whole
 * package that is cloned without a transfer list: each worker got a copy of the whole file, 35 workers x 80 MB for a
 * large design (Antigravity round 31). Here each such entry goes as a copy of its own packed bytes, handed over, and
 * no more than UNZIP_WORKERS at a time. Small or barely packed entries are inflated here, as fflate does.
 */
function unzipArchive(bytes: Uint8Array, wanted?: (name: string) => boolean) {
  return new Promise<ArchiveFiles>((resolve, reject) => {
    const files: ArchiveFiles = Object.create(null);
    const large: Array<{ name: string; packed: Uint8Array; expanded: number }> = [];
    const running = new Set<() => void>();
    let failed = false;
    const fail = (error: unknown) => {
      if (failed) return;
      failed = true;
      running.forEach((terminate) => terminate());
      running.clear();
      reject(error instanceof Error ? error : new Error(String(error)));
    };
    try {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      let eocd = bytes.byteLength - 22;
      while (eocd >= 0 && view.getUint32(eocd, true) !== 0x06054b50) eocd -= 1;
      if (eocd < 0) throw new Error("invalid zip data");
      const entryCount = view.getUint16(eocd + 10, true);
      let offset = view.getUint32(eocd + 16, true);
      const seen = new Set<string>();
      for (let index = 0; index < entryCount; index += 1) {
        const method = view.getUint16(offset + 10, true);
        const packedSize = view.getUint32(offset + 20, true);
        const expanded = view.getUint32(offset + 24, true);
        const nameLength = view.getUint16(offset + 28, true);
        const local = view.getUint32(offset + 42, true);
        // As fflate reads a name: UTF-8 only where the entry says so.
        const name = strFromU8(bytes.subarray(offset + 46, offset + 46 + nameLength), !(view.getUint16(offset + 8, true) & 2048));
        offset += 46 + nameLength + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
        if (wanted && !wanted(name)) continue;
        // The same checks as unzipBounded (Antigravity round 32): a local header where the directory points, the packed
        // bytes inside the file, a stored entry as long as the directory says (its limits were checked on that size),
        // and no name twice (inspectZipBeforeExpansion reads names as UTF-8, here a name without the flag is Latin-1).
        if (local + 30 > bytes.byteLength || view.getUint32(local, true) !== 0x04034b50) throw new Error(`'${name}' is damaged`);
        const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
        if (start + packedSize > bytes.byteLength) throw new Error(`'${name}' is damaged`);
        if (method === 0 && packedSize !== expanded) throw new Error(`'${name}' holds more than its directory says`);
        if (seen.has(name)) throw new Error(".lyl package contains an unsafe or duplicate file path");
        seen.add(name);
        if (method === 0) files[name] = bytes.slice(start, start + packedSize);
        else if (method !== 8) throw new Error(`unknown compression type ${method}`);
        else if (expanded < 524_288 || packedSize > 0.8 * expanded) files[name] = inflateBounded(bytes.subarray(start, start + packedSize), expanded, name);
        else large.push({ name, packed: bytes.slice(start, start + packedSize), expanded });
      }
    } catch (error) {
      fail(error);
      return;
    }
    let next = 0;
    const startNext = () => {
      if (failed) return;
      if (next >= large.length) {
        if (running.size === 0) resolve(files);
        return;
      }
      const entry = large[next++];
      if (entry.packed.byteLength === 0) {
        if (entry.expanded > 0) {
          fail(new Error(`'${entry.name}' is damaged`));
          return;
        }
        files[entry.name] = new Uint8Array(0);
        startNext();
        return;
      }
      // Stream through AsyncInflate in bounded slices instead of one-shot inflate({ size }): fflate's one-shot inflate
      // truncates to `size` without failing after decompressing the entire bomb stream.
      // fflate's browser worker wrapper attaches no `onerror`, so a worker killed by OOM or blocked by policy would hang
      // opening forever; if it stalls past the budget, fall back to bounded synchronous inflation on the intact bytes.
      const workerTimeoutMs = 60_000 + Math.ceil(entry.expanded / (1024 * 1024)) * 1000;
      let done = false;
      let filled = 0;
      const chunks: Uint8Array[] = [];
      let inflater: AsyncInflate;
      let watchdog: ReturnType<typeof setTimeout> | null = null;
      const clearWatchdog = () => {
        if (watchdog !== null) {
          clearTimeout(watchdog);
          watchdog = null;
        }
      };
      const terminate = () => {
        clearWatchdog();
        if (done) return;
        done = true;
        inflater.terminate();
      };
      const armWatchdog = () => {
        clearWatchdog();
        watchdog = setTimeout(() => {
          if (done || failed) return;
          done = true;
          running.delete(terminate);
          inflater.terminate();
          try {
            files[entry.name] = inflateBounded(entry.packed, entry.expanded, entry.name);
            startNext();
          } catch (error) {
            fail(error);
          }
        }, workerTimeoutMs);
      };
      try {
        inflater = new AsyncInflate((error, chunk, final) => {
          if (done || failed) return;
          if (error) {
            clearWatchdog();
            done = true;
            running.delete(terminate);
            inflater.terminate();
            fail(error);
            return;
          }
          if (chunk && chunk.byteLength > 0) {
            if (filled + chunk.byteLength > entry.expanded) {
              clearWatchdog();
              done = true;
              running.delete(terminate);
              inflater.terminate();
              fail(new Error(`'${entry.name}' holds more than its directory says`));
              return;
            }
            chunks.push(chunk);
            filled += chunk.byteLength;
          }
          if (final) {
            clearWatchdog();
            done = true;
            running.delete(terminate);
            inflater.terminate();
            let out: Uint8Array;
            if (chunks.length === 1 && chunks[0] instanceof Uint8Array) {
              out = chunks[0];
            } else {
              out = new Uint8Array(filled);
              let cursor = 0;
              for (const part of chunks) {
                out.set(part, cursor);
                cursor += part.byteLength;
              }
            }
            files[entry.name] = out;
            startNext();
          } else {
            armWatchdog();
          }
        });
      } catch (error) {
        fail(error);
        return;
      }
      let at = 0;
      const pump = () => {
        if (done || failed) return;
        const end = Math.min(entry.packed.byteLength, at + UNZIP_CHUNK_BYTES);
        // AsyncInflate transfers the chunk's ArrayBuffer to its worker, so each slice must own its buffer.
        const piece = entry.packed.slice(at, end);
        at = end;
        try {
          armWatchdog();
          inflater.push(piece, at >= entry.packed.byteLength);
        } catch (error) {
          clearWatchdog();
          done = true;
          running.delete(terminate);
          inflater.terminate();
          fail(error);
        }
      };
      inflater.ondrain = () => {
        if (!done && !failed && at < entry.packed.byteLength) pump();
      };
      running.add(terminate);
      pump();
    };
    for (let slot = 0; slot < Math.min(UNZIP_WORKERS, large.length); slot += 1) startNext();
    if (large.length === 0) resolve(files);
  });
}

function unzipAsync(bytes: Uint8Array) {
  return unzipArchive(bytes);
}

/** Only the project.json of a package, or nothing when it cannot be read; the rest stays packed. */
function unzipProjectJson(bytes: Uint8Array) {
  return new Promise<Uint8Array | null>((resolve) => {
    try {
      inspectZipBeforeExpansion(bytes);
    } catch {
      resolve(null);
      return;
    }
    unzipArchive(bytes, (name) => name === "project.json").then((files) => resolve(files["project.json"] ?? null), () => resolve(null));
  });
}

function parseJsonBytes(bytes: Uint8Array): unknown {
  return JSON.parse(strFromU8(bytes).replace(/^\uFEFF/, ""));
}

// Count containers, including the root. Check the entire document before selecting a
// state or rebuilding history (#3256). Keep only the active path, even for long arrays.
function parseProjectJson(bytes: Uint8Array, label = "project.json"): unknown {
  let root: unknown;
  try {
    root = parseJsonBytes(bytes);
  } catch {
    throw new Error(`${label} is malformed`);
  }

  const path: { items: unknown[]; index: number }[] = [];
  const enter = (value: unknown) => {
    if (value === null || typeof value !== "object") return;
    if (path.length >= LYL_LIMITS.projectJsonDepth) throw new Error("This project is nested too deeply");
    path.push({ items: Array.isArray(value) ? value : Object.values(value), index: 0 });
  };
  enter(root);
  while (path.length) {
    const frame = path[path.length - 1];
    const { items } = frame;
    // Long lists of numbers are most of a big project: pass over them here, not one call each.
    let index = frame.index;
    while (index < items.length && (items[index] === null || typeof items[index] !== "object")) index += 1;
    frame.index = index + 1;
    if (index < items.length) enter(items[index]);
    else path.pop();
  }
  return root;
}

type PackagedCard = { metadata?: { projectName?: unknown; description?: unknown }; editor?: Record<string, unknown> };

function packagedLylCard(projectJson: Uint8Array | null): PackagedCard | null {
  if (!projectJson) return null;
  try {
    const card = parseProjectJson(projectJson) as PackagedCard | null;
    return card?.metadata && typeof card.metadata === "object" ? card : null;
  } catch {
    return null;
  }
}

/** What a design has beside its bodies that is stored without its package: on its card, and under its id in the browser. */
export type LylBesideBodies = { projectId: string; workspace: unknown; snapGrid: unknown };

/**
 * What of it a package does not have as it is here. What is here no more stays in the package: it may be all there is of it.
 * The camera is left out, which every look at a design moves, the workplane, which is a step of the history, and the view
 * habits, which are the browser's (lib/viewHabits.ts): a habit changed would have every design packed anew, every time.
 */
function changedBesideBodies(editor: Record<string, unknown>, { projectId, workspace, snapGrid }: LylBesideBodies): Record<string, unknown> {
  const { flushFaces, viewCubeSideLock, viewCentredOnOpenArea } = normalizeWorkspaceSettings(editor.workspace);
  const parts: [string, (value: unknown) => unknown, unknown][] = [
    ["workspace", normalizeWorkspaceSettings, workspace === undefined ? undefined : { ...normalizeWorkspaceSettings(workspace), flushFaces, viewCubeSideLock, viewCentredOnOpenArea }],
    ["snapGrid", normalizeSnapGrid, snapGrid],
    ["savedViews", normalizeSavedViews, readSavedViews(projectId)],
    ["selectionSets", normalizeSelectionSets, readSelectionSets(projectId)],
    ["drawingInfo", normalizeDesignDrawingInfo, readDesignDrawingInfo(projectId)],
    ["presentationText", normalizePresentationText, readPresentationText(projectId)],
    ["cornerRulers", normalizeSavedCornerRulers, readCornerRulers(projectId)],
    ["tapeMeasurements", normalizeSavedTape, readTape(projectId)],
  ];
  return Object.fromEntries(parts.flatMap(([name, normalized, value]) => {
    const here = value === undefined ? undefined : normalized(value);
    return here && JSON.stringify(here) !== JSON.stringify(normalized(editor[name])) ? [[name, here]] : [];
  }));
}

/**
 * What a card of the start page says that lies inside a packaged design: its name and its description. Only
 * project.json is read. Null for anything that is not such a package.
 */
export async function readLylCardText(input: ArrayBuffer | Uint8Array): Promise<{ projectName: string; description: string } | null> {
  if (!input.byteLength) return null;
  const metadata = packagedLylCard(await unzipProjectJson(projectInputBytes(input)))?.metadata;
  if (!metadata || typeof metadata.projectName !== "string" || !metadata.projectName.trim()) return null;
  return { projectName: metadata.projectName, description: normalizeDesignDescription(metadata.description) };
}

/**
 * The files (without their bytes) and the notes a package made here holds, for the page to know what a design it put on
 * the server has there (lib/serverDesignParts.ts). Only project.json is read. Null when it cannot be.
 */
export async function packagedDesignParts(input: ArrayBuffer | Uint8Array): Promise<DesignPartsList & { sides: DesignSides } | null> {
  if (!input.byteLength) return null;
  const projectJson = await unzipProjectJson(projectInputBytes(input));
  if (!projectJson) return null;
  try {
    const document = parseProjectJson(projectJson) as LylProjectDocumentV1;
    const assets = new Map(document.assets.map((asset) => [asset.id, asset]));
    return {
      attachments: (document.attachments ?? []).map(({ id, fileName, assetId }) => {
        const { mediaType, sha256 } = assets.get(assetId) as LylAssetRecordV1;
        return { id, name: fileName, mediaType, sha256 };
      }),
      notes: normalizeNotes(document.states.find((state) => state.id === document.sceneStateId)?.notes),
      sides: designSidesOf(document.editor),
    };
  } catch {
    return null;
  }
}

export async function exportLylProject(input: LylProjectExportInput) {
  const placementElevation = Number.isFinite(input.placementElevation) ? input.placementElevation : 0;
  const placementWorkplane = normalizePlacementWorkplane(input.placementWorkplane, placementElevation);
  const hydrated = hydrateEditorHistoryState(input.shapes, input.history, input.historyIndex, "unlimited", normalizeNotes(input.notes), placementWorkplane);
  if (hydrated.entries.length > LYL_LIMITS.states) throw new Error("Project has too many undo states for the project format");
  const exportEntries = hydrated.entries.map((entry) => {
    if (cleanGroupedObjectIds.has(entry.shapes)) return entry;
    const repaired = repairDuplicateGroupedObjectIds(entry.shapes);
    // `hydrated` entries are already canonical and fingerprinted; only a state that
    // needed an ID repair has to be measured again.
    const idsWereRepaired = repaired.some((shape, index) => shape !== entry.shapes[index]);
    if (!idsWereRepaired) {
      cleanGroupedObjectIds.add(entry.shapes);
      return entry;
    }
    return withHistoryPlateChange(editorHistoryEntry(repaired, entry.selectedIds, normalizeNotes(entry.notes), entry.placementWorkplane, entry.at), entry.plateChange);
  });
  const builder = new LylArchiveBuilder();
  const stateShapes = exportEntries.map((entry) => entry.shapes);
  // States of the same content are written once, and so counted once.
  const paintedStates = new Map(exportEntries.map((entry) => [entry.fingerprint, entry.shapes]));
  builder.paintInFiles = [...paintedStates.values()].reduce((chars, shapes) => chars + paintLengthOf(shapes), 0) >= PAINT_FILES_FROM_CHARS;
  const designFonts = embeddedFonts(stateShapes);
  await builder.addSources(input.assets, referencedSourceAssetIds(stateShapes));
  // The files of the design (#820) become assets of the kind "attachment", and the document lists them
  // below under their own names. The list is checked first with what a reader would check, so a
  // package that would not open again is never written.
  const attachments = input.attachments ?? [];
  const attachmentProblem = attachmentListProblem(attachments);
  if (attachmentProblem) throw new Error(attachmentProblemText(attachmentProblem.problem, attachmentProblem.fileName));
  const attachmentRecords = await builder.addAttachments(attachments);
  const sourceAssetsByArchiveId = new Map(builder.assets.filter((asset) => asset.kind === "source").map((asset) => [asset.id, asset]));
  // A state is serialized once and its text remembered on its history entry: the
  // states of an unchanged history come out the same on every save, and a long
  // history of a design with many bodies took most of a second to rebuild.
  const sourceKey = [...builder.sourceIdMap].map(([id, archiveId]) => `${id}>${archiveId}`).join(",")
    + "|" + [...sourceAssetsByArchiveId].map(([id, record]) => `${id}:${record.sourceFormat ?? ""}`).join(",")
    + (builder.paintInFiles ? "|paint" : "");
  const states: Array<{ id: string; parts: StateParts; numbers: number[] }> = [];
  const freshStates = new Map<string, LylStateV1>();
  const stateIdByFingerprint = new Map<string, string>();
  const historyEntries: LylProjectDocumentV1["history"]["entries"] = [];
  const reusedStates = new Map<string, NonNullable<ReturnType<typeof serializedStateCache.get>>>();
  const sceneFingerprint = exportEntries[hydrated.index]?.fingerprint;
  // The different nodes of all states, by their text. They are told apart as each state comes in, so a long history is
  // never held as the full text of all its states.
  const numbers = new Map<string, number>();
  const different: string[] = [];
  let differentChars = 0;
  let stateChars = 0;
  let references = 0;
  let fields = 0;
  let hasPhotoSettingPicture = false;
  const poolFits = () => references <= LYL_LIMITS.nodeRefs && fields <= LYL_LIMITS.nodeFields;
  const addState = (id: string, parts: StateParts) => {
    // More bodies than the reader takes: refused here, not written and then refused on opening.
    if (parts.nodes.length > LYL_LIMITS.objectsPerState) throw new Error(PROJECT_TOO_LARGE_TEXT);
    if (parts.hasPhotoPicture) hasPhotoSettingPicture = true;
    const listed = parts.nodes.map((text, index) => {
      let number = numbers.get(text);
      if (number === undefined) {
        number = different.push(text) - 1;
        numbers.set(text, number);
        differentChars += text.length - placeholdersIn(text) * STATE_ID_PLACEHOLDER.length;
      } else {
        // The cache of this state keeps the same text as the others, not a copy of its own.
        parts.nodes[index] = different[number];
      }
      return number;
    });
    states.push({ id, parts, numbers: listed });
    stateChars += parts.chars + parts.ids * id.length;
    references += parts.nodes.length;
    fields += parts.fields;
    // Text is never fewer bytes than characters: a history already past the limit in either form is refused here,
    // before the rest of its states is serialized.
    if (differentChars > LYL_LIMITS.projectJsonBytes || (stateChars > LYL_LIMITS.projectJsonBytes && !poolFits())) throw new Error(PROJECT_TOO_LARGE_TEXT);
  };

  for (const entry of exportEntries) {
    let stateId = stateIdByFingerprint.get(entry.fingerprint);
    if (!stateId) {
      stateId = `state-${states.length + 1}`;
      const cached = serializedStateCache.get(entry);
      if (cached && cached.sourceKey === sourceKey) {
        builder.adopt(cached.used);
        addState(stateId, cached.parts);
        reusedStates.set(stateId, cached);
      } else {
        const hadPhotoBefore = builder.photoSettingPicture;
        builder.photoSettingPicture = false;
        const { result: state, used } = await builder.recording(() => serializeState(STATE_ID_PLACEHOLDER, entry.shapes, builder, sourceAssetsByArchiveId, normalizeNotes(entry.notes), stateId as string));
        const hasPhotoPicture = builder.photoSettingPicture;
        builder.photoSettingPicture = hadPhotoBefore || hasPhotoPicture;
        const roots = JSON.stringify(state.rootNodeIds);
        const nodes = state.nodes.map((node) => JSON.stringify(node));
        const tail = state.notes ? `,"notes":${JSON.stringify(state.notes)}` : "";
        const ids = state.nodes.reduce((count, node) => count + 1 + (node.groupedShapeNodeIds?.length ?? 0) + (node.edgeTreatmentHistory?.length ?? 0), state.rootNodeIds.length);
        const parts: StateParts = {
          roots,
          nodes,
          tail,
          chars: nodes.reduce((chars, node) => chars + node.length + 1, roots.length + tail.length) - ids * STATE_ID_PLACEHOLDER.length,
          ids,
          fields: state.nodes.reduce((count, node) => count + nodeFieldCount(node), 0),
          hasPhotoPicture,
        };
        serializedStateCache.set(entry, { sourceKey, parts, used });
        addState(stateId, parts);
        // Only the current state is asked for its objects again, for the indexes below.
        if (entry.fingerprint === sceneFingerprint) {
          renameSerializedState(state, STATE_ID_PLACEHOLDER, stateId);
          freshStates.set(stateId, state);
        }
      }
      stateIdByFingerprint.set(entry.fingerprint, stateId);
    }
    historyEntries.push({
      stateId,
      selectedObjectIds: [...entry.selectedIds],
      ...(entry.placementWorkplane ? { workplane: entry.placementWorkplane } : {}),
      ...(typeof entry.at === "number" && Number.isFinite(entry.at) && Math.abs(entry.at) <= MAX_DATE_MS ? { recordedAt: new Date(entry.at).toISOString() } : {}),
      ...(entry.plateChange ? { plates: entry.plateChange } : {}),
    });
  }

  // One state has nothing to share with another: it is written as ever, so a design passed on without its steps
  // stays readable for an older layerling. So is a history a reader would not restore from the pool, when it fits.
  const pooled = states.length > 1 && stateChars > LYL_NODE_POOL_FROM_CHARS && poolFits();
  if (!pooled && stateChars > LYL_LIMITS.projectJsonBytes) throw new Error(PROJECT_TOO_LARGE_TEXT);
  const stateTexts = states.map(({ id, parts, numbers: listed }) => (pooled
    ? `{"id":"${id}","rootNodeIds":${parts.roots.replaceAll(STATE_ID_PLACEHOLDER, "")},"nodes":[${listed.join(",")}]${parts.tail}}`
    : stateText(parts).replaceAll(STATE_ID_PLACEHOLDER, id)));
  const nodePoolText = pooled ? different.join(",").replaceAll(STATE_ID_PLACEHOLDER, "") : "";

  const sceneStateId = historyEntries[hydrated.index]?.stateId;
  const activeStateIndex = sceneStateId ? Number(sceneStateId.slice("state-".length)) - 1 : -1;
  if (!sceneStateId || states[activeStateIndex] === undefined) throw new Error("Could not identify the active project state");
  const activeState = () => JSON.parse(stateText(states[activeStateIndex].parts).replaceAll(STATE_ID_PLACEHOLDER, sceneStateId)) as LylStateV1;
  // A state kept from an earlier save (after an undo, say) is not parsed again on every autosave: its indexes are kept with it.
  const freshActive = freshStates.get(sceneStateId);
  const reusedActive = freshActive ? undefined : reusedStates.get(sceneStateId);
  const indexes = freshActive
    ? activeProjectIndexes(freshActive)
    : reusedActive
      ? (reusedActive.indexes?.stateId === sceneStateId
        ? reusedActive.indexes
        : (reusedActive.indexes = { stateId: sceneStateId, value: activeProjectIndexes(activeState()) })).value
      : activeProjectIndexes(activeState());
  const now = Date.now();
  const sketchPlacementWorkplane = normalizePlacementWorkplane(input.sketchPlacementWorkplane);
  const view = input.view === undefined ? readDesignView(input.projectId) : normalizeDesignView(input.view);
  const savedViews = normalizeSavedViews(input.savedViews === undefined ? readSavedViews(input.projectId) : input.savedViews);
  const selectionSets = normalizeSelectionSets(input.selectionSets === undefined ? readSelectionSets(input.projectId) : input.selectionSets);
  const drawingInfo = normalizeDesignDrawingInfo(input.drawingInfo === undefined ? readDesignDrawingInfo(input.projectId) : input.drawingInfo);
  const presentationText = normalizePresentationText(input.presentationText === undefined ? (input.projectId ? readPresentationText(input.projectId) : null) : input.presentationText);
  const description = normalizeDesignDescription(input.description === undefined ? readDesignDescription(input.projectId) : input.description);
  const cornerRulers = normalizeSavedCornerRulers(input.cornerRulers === undefined ? readCornerRulers(input.projectId) : input.cornerRulers);
  const tapeMeasurements = normalizeSavedTape(input.tapeMeasurements === undefined ? readTape(input.projectId) : input.tapeMeasurements);
  const selectedWorkplaneId = placementWorkplaneIsBase(placementWorkplane) ? "workplane-base" : "workplane-active";
  // Readers up to format 6 (1.220.0) only restore `imageOwn` and `patternImage` setting pictures;
  // a `photo` asset (lampshade photoWall / lithophane) needs a format-7 reader so 1.220.0 refuses it
  // instead of opening without the photo and dropping the asset on its next save.
  const settingPicturesVersion = hasPhotoSettingPicture
    ? LYL_NODE_POOL_FORMAT_VERSION
    : builder.assets.some((asset) => asset.mediaType === SETTING_PICTURE_MEDIA_TYPE)
      ? LYL_SETTING_PICTURES_FORMAT_VERSION
      : 0;
  const paintVersion = builder.assets.some((asset) => asset.kind === "paint") ? LYL_PAINT_FILES_FORMAT_VERSION : 0;
  const filesVersion = Math.max(settingPicturesVersion, paintVersion);
  const poolVersion = pooled ? LYL_NODE_POOL_FORMAT_VERSION : 0;
  const document: Omit<LylProjectDocumentV1, "states"> & { states: typeof STATES_PLACEHOLDER; nodePool?: typeof NODE_POOL_PLACEHOLDER } = {
    schema: LYL_SCHEMA_ID,
    // Only a design that has attachments is a version 3 package, or version 4 when one of them is of a
    // type that came with version 4: a layerling that does not know them refuses it (see
    // LYL_ATTACHMENTS_FORMAT_VERSION and LYL_FILE_TYPES_FORMAT_VERSION) instead of dropping the files
    // at its next save. Every other design is written exactly as before.
    // A design with a picture of a setting kept as a file is a version 5 package (LYL_SETTING_PICTURES_FORMAT_VERSION),
    // one with a body's paint kept in files a version 6 package (LYL_PAINT_FILES_FORMAT_VERSION).
    formatVersion: Math.max(attachmentsFormatVersion(attachments) ?? LYL_FORMAT_VERSION, filesVersion, poolVersion) as LylProjectDocumentV1["formatVersion"],
    minimumReaderVersion: Math.max(attachmentsFormatVersion(attachments) ?? LYL_MINIMUM_READER_VERSION, filesVersion, poolVersion),
    createdWithVersion: LYL_CREATED_WITH_VERSION,
    metadata: {
      ...(input.projectId ? { projectId: input.projectId } : {}),
      projectName: input.projectName.trim() || "layerling design",
      ...(description ? { description } : {}),
      units: normalizeWorkspaceSettings(input.workspace).units,
      createdAt: safeIsoTimestamp(input.createdAt, now),
      modifiedAt: safeIsoTimestamp(input.modifiedAt, now),
    },
    assets: builder.assets.sort((a, b) => a.id.localeCompare(b.id)),
    sceneStateId,
    states: STATES_PLACEHOLDER,
    ...(pooled ? { nodePool: NODE_POOL_PLACEHOLDER } : {}),
    history: { entries: historyEntries, index: hydrated.index },
    sketches: indexes.sketches,
    features: indexes.features,
    groups: indexes.groups,
    workplanes: [
      { id: "workplane-base", kind: "base", elevation: 0 },
      ...(selectedWorkplaneId === "workplane-active" ? [{ id: "workplane-active" as const, kind: "offset" as const, elevation: placementElevation }] : []),
    ],
    exactCad: indexes.exactCad,
    ...(attachmentRecords.length > 0 ? { attachments: attachmentRecords } : {}),
    ...(designFonts.length ? { fonts: designFonts } : {}),
    editor: {
      workspace: normalizeWorkspaceSettings(input.workspace),
      snapGrid: normalizeSnapGrid(input.snapGrid),
      selectedWorkplaneId,
      placementElevation,
      placementWorkplane,
      sketchPlacementWorkplane,
      ...(view ? { view } : {}),
      ...(savedViews ? { savedViews } : {}),
      ...(selectionSets ? { selectionSets } : {}),
      ...(drawingInfo ? { drawingInfo } : {}),
      ...(presentationText ? { presentationText } : {}),
      ...(cornerRulers ? { cornerRulers } : {}),
      ...(tapeMeasurements ? { tapeMeasurements } : {}),
    },
  };
  // The states are already text; put them in where the placeholder stands. The
  // result is the same text JSON.stringify would give for the whole document.
  const encodeProjectJson = () => strToU8(JSON.stringify(document)
    .replace(`"states":${JSON.stringify(STATES_PLACEHOLDER)}`, () => `"states":[${stateTexts.join(",")}]`)
    .replace(`"nodePool":${JSON.stringify(NODE_POOL_PLACEHOLDER)}`, () => `"nodePool":[${nodePoolText}]`));
  let projectJson: Uint8Array | null = encodeProjectJson();
  const projectJsonBytes = projectJson.byteLength;
  if (projectJsonBytes > LYL_LIMITS.projectJsonBytes) throw new Error(PROJECT_TOO_LARGE_TEXT);
  // First read hands over the buffer without copying; a level-6 retry below encodes it again if a worker took it.
  builder.files["project.json"] = {
    byteLength: projectJsonBytes,
    read: () => {
      const current = projectJson;
      projectJson = null;
      return current ?? encodeProjectJson();
    },
  };
  for (const [path, bytes] of Object.entries(input.extraFiles ?? {})) {
    if (path in builder.files || !safeArchivePath(path)) throw new Error(`Cannot add '${path}' to the project package`);
    builder.files[path] = bytes;
  }
  if (Object.keys(builder.files).length > LYL_LIMITS.entries) {
    throw new Error("Project has too many stored assets for the project format. Export with fewer history steps.");
  }
  // Unpacked or packed, a package past these limits does not open again (inspectZipBeforeExpansion): a save like any other
  // too large for the format, which is tried with fewer history steps (historyTrim.ts), not one that seems to have worked.
  const unpackedBytes = Object.values(builder.files).reduce((bytes, file) => bytes + file.byteLength, 0);
  if (unpackedBytes > LYL_LIMITS.expandedBytes) throw new Error(projectTooLargeText("1 GB"));
  // Attached pictures and PDF files are compressed already: they go in as they are (see `compressed`).
  const stored = new Set(builder.assets.filter((asset) => asset.kind === "attachment" && attachmentTypeForMediaType(asset.mediaType)?.compressed).map((asset) => asset.path));
  // An asset's path is the hash of its bytes, so the same path is the same file in every save: deflated once (#1794).
  const unchanging = new Set(builder.assets.map((asset) => asset.path));
  const sortedFiles = Object.fromEntries(Object.entries(builder.files).sort(([a], [b]) => a.localeCompare(b)));
  let packed = await zipAsync(sortedFiles, input.compressionLevel, stored, unchanging);
  // Level 1 is faster for autosaves, but a design that fits the 512 MB archive limit at level 6 (Ctrl+S, server save)
  // must not drop history or fail to open just because level 1 packed larger.
  if (packed.byteLength > LYL_LIMITS.archiveBytes && (input.compressionLevel ?? 6) < 6) {
    packed = await zipAsync(sortedFiles, 6, stored, unchanging);
  }
  if (packed.byteLength > LYL_LIMITS.archiveBytes) throw new Error(projectTooLargeText("512 MB"));
  return packed;
}

/**
 * The directory of a package checked before anything is unpacked. It returns the size each file has once unpacked. With
 * `totalByCaller` the 1 GB limit on their sum is left to the caller, who adds up only the files it unpacks (a design opened
 * with its current state only, #2626: the earlier states it drops no longer count).
 */
function inspectZipBeforeExpansion(bytes: Uint8Array, options: { totalByCaller?: boolean } = {}) {
  if (bytes.byteLength > LYL_LIMITS.archiveBytes) throw new Error(".lyl file exceeds the 512 MB archive limit");
  if (bytes.byteLength < 22) throw new Error(".lyl file is not a valid package");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const minimum = Math.max(0, bytes.byteLength - 65_557);
  for (let offset = bytes.byteLength - 22; offset >= minimum; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) throw new Error(".lyl package is missing its ZIP directory");
  const entryCount = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  if (entryCount === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) {
    throw new Error("ZIP64 .lyl packages are not supported");
  }
  if (entryCount === 0 || entryCount > LYL_LIMITS.entries) throw new Error(".lyl package has an invalid number of files");
  if (centralOffset + centralSize > bytes.byteLength) throw new Error(".lyl package directory is truncated");
  let offset = centralOffset;
  let expandedBytes = 0;
  let hasProject = false;
  const names = new Set<string>();
  const sizes = new Map<string, number>();
  // The files the package holds without deflate (attached photos and PDF files, see exportLylProject), by the name
  // they are unpacked under: a package written again keeps them so instead of deflating them for nothing.
  const stored = new Set<string>();
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > bytes.byteLength || view.getUint32(offset, true) !== 0x02014b50) throw new Error(".lyl package directory is malformed");
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const expanded = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const end = offset + 46 + nameLength + extraLength + commentLength;
    if (end > bytes.byteLength) throw new Error(".lyl package directory entry is truncated");
    if (flags & 1) throw new Error("Encrypted .lyl packages are not supported");
    if (method !== 0 && method !== 8) throw new Error(".lyl package uses an unsupported compression method");
    const name = strFromU8(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if (!safeArchivePath(name) || names.has(name)) throw new Error(".lyl package contains an unsafe or duplicate file path");
    names.add(name);
    // The checks above read a name as UTF-8, as they always did. unzipArchive reads one without the UTF-8 flag as Latin-1,
    // so the sizes are kept under that name, added up where two entries come to the same one (#2626, Antigravity).
    const unpackedAs = flags & 2048 ? name : strFromU8(bytes.subarray(offset + 46, offset + 46 + nameLength), true);
    sizes.set(unpackedAs, (sizes.get(unpackedAs) ?? 0) + expanded);
    if (method === 0) stored.add(unpackedAs);
    if (expanded > LYL_LIMITS.assetBytes && name !== "project.json") throw new Error(`Asset '${name}' exceeds the expansion limit`);
    if (name === "project.json") {
      hasProject = true;
      if (expanded > LYL_LIMITS.projectJsonBytes) throw new Error("project.json exceeds the supported size limit");
    }
    expandedBytes += expanded;
    if (expandedBytes > LYL_LIMITS.expandedBytes && !options.totalByCaller) throw new Error(EXPANDED_LIMIT_MESSAGE);
    offset = end;
  }
  if (!hasProject) throw new Error(".lyl package is missing project.json");
  return { sizes, expandedBytes, stored };
}

const EXPANDED_LIMIT_MESSAGE = ".lyl package expands beyond the 1 GB safety limit";

/** The 1 GB limit on what is unpacked, for the named files only (with no names, for the whole package). */
function checkExpandedTotal(inspected: { sizes: Map<string, number>; expandedBytes: number }, names: Iterable<string> | null) {
  let total = inspected.expandedBytes;
  if (names) {
    total = 0;
    for (const name of names) total += inspected.sizes.get(name) ?? 0;
  }
  if (total > LYL_LIMITS.expandedBytes) throw new Error(EXPANDED_LIMIT_MESSAGE);
}

/**
 * The files of a package (checked by inspectZipBeforeExpansion first), unpacked without trusting the sizes its directory
 * gives. fflate writes no more than the size given into the file, but it inflates the whole stream behind it to find
 * its end: an entry that says 100 bytes in front of a stream of hundreds of gigabytes keeps the thread busy for an hour.
 * Here each stream is fed in small pieces and given up as soon as it yields more than its entry says. For the server,
 * where one upload would otherwise hold every other request: in the browser the packages are unpacked by fflate's
 * workers, and a file only hurts the page that opened it.
 */
function unzipBounded(bytes: Uint8Array): ArchiveFiles {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = bytes.byteLength - 22;
  while (eocd >= 0 && view.getUint32(eocd, true) !== 0x06054b50) eocd -= 1;
  if (eocd < 0) throw new Error(".lyl package is missing its ZIP directory");
  const entryCount = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  const files: ArchiveFiles = Object.create(null);
  const certain = new Set<string>();
  for (let index = 0; index < entryCount; index += 1) {
    const method = view.getUint16(offset + 10, true);
    const packed = view.getUint32(offset + 20, true);
    const expanded = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const local = view.getUint32(offset + 42, true);
    const nameBytes = bytes.subarray(offset + 46, offset + 46 + nameLength);
    const name = strFromU8(nameBytes);
    // A name without the UTF-8 flag is read as Latin-1, as unzipArchive reads it: a package another program packed again
    // opened in the browser and was refused here for a missing file. It is found under its UTF-8 reading as well, as it
    // was before, unless another file has that name for certain.
    const marked = Boolean(view.getUint16(offset + 8, true) & 2048);
    const readAs = marked ? name : strFromU8(nameBytes, true);
    offset += 46 + nameLength + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
    if (local + 30 > bytes.byteLength || view.getUint32(local, true) !== 0x04034b50) throw new Error(`'${name}' is damaged`);
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    if (start + packed > bytes.byteLength) throw new Error(`'${name}' is damaged`);
    const data = bytes.subarray(start, start + packed);
    let content: Uint8Array;
    if (method === 0) {
      // Stored as it is: it must be as long as the directory says, or its limits would be checked on a size it is not
      // (Antigravity, round 21, review round 1).
      if (packed !== expanded) throw new Error(`'${name}' holds more than its directory says`);
      content = data.slice();
    } else {
      content = inflateBounded(data, expanded, name);
    }
    if (marked || !certain.has(readAs)) files[readAs] = content;
    certain.add(readAs);
    files[name] ??= content;
  }
  return files;
}

function objectRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} must be an object`);
  return value as Record<string, unknown>;
}

function stringValue(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label} must be a non-empty string`);
  return value;
}

/** The time a history entry was recorded, if the package carries one that parses. */
function historyRecordedAt(value: string | undefined): number | undefined {
  if (typeof value !== "string") return undefined;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function stringArray(value: unknown, label: string) {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string" || !entry)) throw new Error(`${label} must be a string array`);
  return value as string[];
}

function validateSketchProfile(value: unknown, label: string) {
  const profile = objectRecord(value, label);
  if (!Array.isArray(profile.points) || !Array.isArray(profile.segments)) throw new Error(`${label} is missing points or segments`);
  const pointIds = new Set<string>();
  profile.points.forEach((rawPoint, index) => {
    const point = objectRecord(rawPoint, `${label}.points[${index}]`);
    const id = stringValue(point.id, `${label}.points[${index}].id`);
    if (pointIds.has(id)) throw new Error(`${label} contains duplicate point ID '${id}'`);
    pointIds.add(id);
    finiteNumber(point.x, `${label}.points[${index}].x`);
    finiteNumber(point.z, `${label}.points[${index}].z`);
    if (point.locked !== undefined && typeof point.locked !== "boolean") throw new Error(`${label}.points[${index}].locked must be true or false`);
  });
  const segmentIds = new Set<string>();
  const dangling = new Set<unknown>();
  profile.segments.forEach((rawSegment, index) => {
    const segment = objectRecord(rawSegment, `${label}.segments[${index}]`);
    const id = stringValue(segment.id, `${label}.segments[${index}].id`);
    if (segmentIds.has(id)) throw new Error(`${label} contains duplicate segment ID '${id}'`);
    segmentIds.add(id);
    const startId = stringValue(segment.startId, `${label}.segments[${index}].startId`);
    const endId = stringValue(segment.endId, `${label}.segments[${index}].endId`);
    if (!pointIds.has(startId) || !pointIds.has(endId)) dangling.add(rawSegment);
    if (segment.construction !== undefined && typeof segment.construction !== "boolean") throw new Error(`${label}.segments[${index}].construction must be true or false`);
  });
  // A line that ends at a point the sketch does not have (#2259: the editor once saved such lines)
  // never drew anything. It is left out here, so the project opens instead of being refused whole.
  if (dangling.size) profile.segments = profile.segments.filter((segment) => !dangling.has(segment));
  if (profile.images !== undefined) {
    if (!Array.isArray(profile.images)) throw new Error(`${label}.images must be a list`);
    const imageIds = new Set<string>();
    profile.images.forEach((rawImage, index) => {
      const imageLabel = `${label}.images[${index}]`;
      const image = objectRecord(rawImage, imageLabel);
      const id = stringValue(image.id, `${imageLabel}.id`);
      if (imageIds.has(id)) throw new Error(`${label} contains duplicate image ID '${id}'`);
      imageIds.add(id);
      if (image.name !== undefined && typeof image.name !== "string") throw new Error(`${imageLabel}.name must be a string`);
      if (image.mimeType !== undefined && typeof image.mimeType !== "string") throw new Error(`${imageLabel}.mimeType must be a string`);
      finiteNumber(image.x, `${imageLabel}.x`);
      finiteNumber(image.z, `${imageLabel}.z`);
      if (finiteNumber(image.width, `${imageLabel}.width`) <= 0 || finiteNumber(image.depth, `${imageLabel}.depth`) <= 0) {
        throw new Error(`${imageLabel} has non-positive dimensions`);
      }
      // A picture without its own pixel size (an SVG reports 0 x 0) is drawn as 1 x 1 pixels everywhere: it stays readable.
      if (finiteNumber(image.pixelWidth, `${imageLabel}.pixelWidth`) < 0 || finiteNumber(image.pixelHeight, `${imageLabel}.pixelHeight`) < 0) {
        throw new Error(`${imageLabel} has negative pixel dimensions`);
      }
      if (image.lockAspect !== undefined && typeof image.lockAspect !== "boolean") throw new Error(`${imageLabel}.lockAspect must be true or false`);
      if (image.locked !== undefined && typeof image.locked !== "boolean") throw new Error(`${imageLabel}.locked must be true or false`);
      if (image.opacity !== undefined) finiteNumber(image.opacity, `${imageLabel}.opacity`);
    });
  }
  if (profile.silhouette !== undefined && typeof profile.silhouette !== "boolean") throw new Error(`${label}.silhouette must be true or false`);
  if (profile.flush !== undefined && !normalizeFlushLayer(profile.flush)) throw new Error(`${label}.flush must be { depth, height } above 0 and, if it has one, a pocket { grow, join, silhouette }`);
  // Text on an icon tag's back, and the part that fills it.
  if (profile.back !== undefined && !normalizeTagBack(profile.back)) throw new Error(`${label}.back must be { text, size, depth } with some text`);
  if (profile.backFill !== undefined && typeof profile.backFill !== "boolean") throw new Error(`${label}.backFill must be true or false`);
  if (profile.keyring !== undefined && !isSketchKeyring(profile.keyring)) throw new Error(`${label}.keyring must be { side, diameter, x, z } and a free place (#598) with corners of -1 or 1 if it has one`);
  if (profile.sweepAnchor !== undefined && profile.sweepAnchor !== "left" && profile.sweepAnchor !== "center" && profile.sweepAnchor !== "right") throw new Error(`${label}.sweepAnchor must be left, center or right`);
  if (profile.sweepEndSize !== undefined && !isSweepEndSize(profile.sweepEndSize)) throw new Error(`${label}.sweepEndSize must be ${MIN_SWEEP_END_SIZE} to ${MAX_SWEEP_END_SIZE}`);
  if (profile.inset !== undefined) {
    const inset = objectRecord(profile.inset, `${label}.inset`);
    const distance = finiteNumber(inset.distance, `${label}.inset.distance`);
    const radius = finiteNumber(inset.radius, `${label}.inset.radius`);
    if (distance < 0 || radius < 0 || distance > 1e6 || radius > 1e6) throw new Error(`${label}.inset is outside the supported range`);
  }
}

const BENT_TUBE_PROFILE_VALUES = new Set(["round", "square", "hexagon", "octagon", "rectangle"]);
// The U channel (Discussion #2929) is a bent tube's profile only: a straight tube has no open side.
const BENT_TUBE_ONLY_PROFILE_VALUES = new Set(["uChannel"]);
const BENT_TUBE_INNER_PROFILE_VALUES = new Set(["round", "square", "hexagon", "octagon"]);

/**
 * Missing values are allowed - the geometry falls back to its defaults. A value
 * the geometry could not interpret is not: the same ranges the editor clamps to.
 */
function validateBentTubeDefinition(definition: Record<string, unknown>, label: string) {
  if (definition.bentTubeProfile !== undefined && !BENT_TUBE_PROFILE_VALUES.has(definition.bentTubeProfile as string) && !BENT_TUBE_ONLY_PROFILE_VALUES.has(definition.bentTubeProfile as string)) {
    throw new Error(`${label}.bentTubeProfile is invalid`);
  }
  if (definition.bentTubeLid !== undefined) {
    const lid = objectRecord(definition.bentTubeLid, `${label}.bentTubeLid`);
    if (lid.of !== undefined && (typeof lid.of !== "string" || !lid.of)) throw new Error(`${label}.bentTubeLid.of must be the channel's id`);
    const play = finiteNumber(lid.play, `${label}.bentTubeLid.play`);
    if (play < 0 || play > 5) throw new Error(`${label}.bentTubeLid.play is outside the supported range`);
    if (lid.own !== undefined && lid.own !== true) throw new Error(`${label}.bentTubeLid.own must be true`);
    if (definition.bentTubeProfile !== "uChannel") throw new Error(`${label}.bentTubeLid needs bentTubeProfile uChannel`);
  }
  if (definition.bentTubeInnerProfile !== undefined && definition.bentTubeInnerProfile !== "none" && !BENT_TUBE_INNER_PROFILE_VALUES.has(definition.bentTubeInnerProfile as string)) {
    throw new Error(`${label}.bentTubeInnerProfile is invalid`);
  }
  if (definition.bentTubeSize !== undefined) {
    const size = finiteNumber(definition.bentTubeSize, `${label}.bentTubeSize`);
    if (size <= 0 || size > 1e6) throw new Error(`${label}.bentTubeSize is outside the supported range`);
  }
  if (definition.bentTubeProfileWidth !== undefined) {
    const width = finiteNumber(definition.bentTubeProfileWidth, `${label}.bentTubeProfileWidth`);
    if (width <= 0 || width > 1e6) throw new Error(`${label}.bentTubeProfileWidth is outside the supported range`);
  }
  if (definition.bentTubeWall !== undefined) {
    const wall = finiteNumber(definition.bentTubeWall, `${label}.bentTubeWall`);
    if (wall < 0 || wall > 1e6) throw new Error(`${label}.bentTubeWall is outside the supported range`);
  }
  if (definition.bentTubeQuality !== undefined) {
    const quality = finiteNumber(definition.bentTubeQuality, `${label}.bentTubeQuality`);
    if (!Number.isInteger(quality) || quality < 4 || quality > 256) throw new Error(`${label}.bentTubeQuality is outside the supported range`);
  }
  if (definition.bentTubeSegments !== undefined) {
    if (!Array.isArray(definition.bentTubeSegments)) throw new Error(`${label}.bentTubeSegments must be an array`);
    const segments = definition.bentTubeSegments as unknown[];
    if (segments.length < 1 || segments.length > 64) throw new Error(`${label}.bentTubeSegments has an unsupported number of segments`);
    segments.forEach((raw, index) => {
      const segmentLabel = `${label}.bentTubeSegments[${index}]`;
      const segment = objectRecord(raw, segmentLabel);
      const length = finiteNumber(segment.length, `${segmentLabel}.length`);
      const bendAngle = finiteNumber(segment.bendAngle, `${segmentLabel}.bendAngle`);
      const bendRadius = finiteNumber(segment.bendRadius, `${segmentLabel}.bendRadius`);
      const roll = finiteNumber(segment.roll, `${segmentLabel}.roll`);
      if (length < 0 || length > 1e6) throw new Error(`${segmentLabel}.length is outside the supported range`);
      if (Math.abs(bendAngle) > 360) throw new Error(`${segmentLabel}.bendAngle is outside the supported range`);
      if (bendRadius <= 0 || bendRadius > 1e6) throw new Error(`${segmentLabel}.bendRadius is outside the supported range`);
      if (Math.abs(roll) > 360) throw new Error(`${segmentLabel}.roll is outside the supported range`);
    });
  }
  validateBellEndDefinition(definition, label);
}

function validateBellEndDefinition(definition: Record<string, unknown>, label: string) {
  // Forward-compatible: accept any bellEnd string name (unknown names from newer versions are treated as no bell by normalizeBellEnd).
  if (definition.bellEnd !== undefined && definition.bellEnd !== null && typeof definition.bellEnd !== "string") {
    throw new Error(`${label}.bellEnd must be a name`);
  }
  if (definition.bellDepth !== undefined && definition.bellDepth !== null) {
    const depth = finiteNumber(definition.bellDepth, `${label}.bellDepth`);
    if (depth < 0 || depth > 1e6) throw new Error(`${label}.bellDepth is outside the supported range`);
  }
  if (definition.bellClearance !== undefined && definition.bellClearance !== null) {
    const clearance = finiteNumber(definition.bellClearance, `${label}.bellClearance`);
    if (clearance < 0 || clearance > 100) throw new Error(`${label}.bellClearance is outside the supported range`);
  }
  // The U channel's dovetail ends likewise: a name this version does not know is no dovetail (normalizeChannelDovetail).
  if (definition.channelDovetail !== undefined && definition.channelDovetail !== null && typeof definition.channelDovetail !== "string") {
    throw new Error(`${label}.channelDovetail must be a name`);
  }
  if (definition.channelDovetailGap !== undefined && definition.channelDovetailGap !== null) {
    const gap = finiteNumber(definition.channelDovetailGap, `${label}.channelDovetailGap`);
    if (gap < 0 || gap > 100) throw new Error(`${label}.channelDovetailGap is outside the supported range`);
  }
  // A branch end this version does not know is no branch (normalizeChannelBranch).
  if (definition.channelBranch !== undefined && definition.channelBranch !== null && typeof definition.channelBranch !== "string") {
    throw new Error(`${label}.channelBranch must be a name`);
  }
  if (definition.channelBranchLength !== undefined && definition.channelBranchLength !== null) {
    const length = finiteNumber(definition.channelBranchLength, `${label}.channelBranchLength`);
    if (length < 0 || length > 100_000) throw new Error(`${label}.channelBranchLength is outside the supported range`);
  }
}

function validateShapeDefinition(definition: Record<string, unknown>, label: string) {
  const id = stringValue(definition.id, `${label}.id`);
  // An emptied name is a name too: the editor shows the shape's default name for it, so a design
  // renamed to nothing must still open (it is what the object list stores when its field is cleared).
  if (typeof definition.name !== "string") throw new Error(`${label}.name must be a string`);
  const kind = stringValue(definition.kind, `${label}.kind`);
  if (!SHAPE_KINDS.has(kind)) throw new Error(`${label} has unknown shape type '${kind}'`);
  stringValue(definition.color, `${label}.color`);
  ["x", "z", "size", "width", "depth", "height", "rotation"].forEach((field) => finiteNumber(definition[field], `${label}.${field}`));
  // (null as well as left out: a number that was not finite came out of JSON as null, and such a file opened before.)
  for (const field of ["y", "rotationX", "rotationZ"] as const) {
    if (definition[field] !== undefined && definition[field] !== null) finiteNumber(definition[field], `${label}.${field}`);
  }
  // How finely a round body is divided: a count far beyond what any control gives kept the page busy for good.
  // What is no number counts as not set, so the other bodies of the design still open.
  for (const [field, most] of MAX_DIVISIONS) {
    const value = definition[field];
    if (value === undefined || value === null) continue;
    if (typeof value !== "number") delete definition[field];
    else if (value > most) definition[field] = most;
  }
  // A height above the plate that is no number is read as a missing one is, which a number without a value is saved as.
  if (definition.elevation !== undefined && !Number.isFinite(definition.elevation)) definition.elevation = null;
  if ((definition.width as number) <= 0 || (definition.depth as number) <= 0 || (definition.height as number) <= 0) {
    throw new Error(`${label} has non-positive dimensions`);
  }
  if ([definition.width, definition.depth, definition.height].some((value) => Math.abs(value as number) > LYL_MAX_DIMENSION)) {
    throw new Error(`${label} dimensions exceed the supported range`);
  }
  if (definition.importedMesh || definition.groupedShapes || definition.edgeTreatmentHistory || definition.cadBrep) {
    throw new Error(`${label} contains inline package-only geometry fields`);
  }
  if (definition.formulas !== undefined) {
    // The calculations typed into number fields (#180): short texts by field id, nothing else.
    const formulas = objectRecord(definition.formulas, `${label}.formulas`);
    for (const [field, text] of Object.entries(formulas)) {
      if (typeof text !== "string" || text.length > 80) throw new Error(`${label}.formulas.${field} must be a short text`);
    }
  }
  // Paint on the body (paint.ts): strokes, each of which must be one.
  if (definition.paint !== undefined) {
    if (!Array.isArray(definition.paint) || definition.paint.length > PAINT_MAX_STORED_STROKES || definition.paint.some((stroke) => !soundStoredStrokes.has(stroke as object) && !normalizePaintStroke(stroke))) {
      throw new Error(`${label}.paint must be a list of at most ${PAINT_MAX_STORED_STROKES} paint strokes`);
    }
  }
  // Marks and switches the editor writes as true or false, and the id of the body a rib was made for (lib/supportRib).
  for (const field of ["breakawayBase", "stencilBridge", "hullKeepHoles", "sketchLoftSmooth", "multicolor", "multicolorFromPaint", "shapeLocked"] as const) {
    if (definition[field] !== undefined && typeof definition[field] !== "boolean") throw new Error(`${label}.${field} must be true or false`);
  }
  // A blend's width and fineness (lib/blendShapes.ts).
  if (definition.blendRadius !== undefined && !(typeof definition.blendRadius === "number" && Number.isFinite(definition.blendRadius) && definition.blendRadius > 0)) throw new Error(`${label}.blendRadius must be a positive number`);
  if (definition.blendDetail !== undefined && !(BLEND_DETAILS as readonly unknown[]).includes(definition.blendDetail)) throw new Error(`${label}.blendDetail must be one of ${BLEND_DETAILS.join(", ")}`);
  // The folder of the object list it lies in (lib/listFolders).
  if (definition.listFolder !== undefined && typeof definition.listFolder !== "string") throw new Error(`${label}.listFolder must be a name`);
  if (definition.supportRibFor !== undefined && typeof definition.supportRibFor !== "string") throw new Error(`${label}.supportRibFor must be an id`);
  // The other links to one body the editor writes as an id (a vase part, a texture fill, a bin's key, clip and swap label).
  for (const field of ["vasePartOf", "surfaceFillOf", "gridfinityKeyOf", "gridfinityClipOf", "gridfinityLabelOf"] as const) {
    if (definition[field] !== undefined && typeof definition[field] !== "string") throw new Error(`${label}.${field} must be an id`);
  }
  // The slot a swap label was laid out for: a wall, or a compartment as "column,row".
  if (definition.gridfinityLabelShelf !== undefined && typeof definition.gridfinityLabelShelf !== "string") throw new Error(`${label}.gridfinityLabelShelf must be a name`);
  // A swap label's own text, in place of its shelf's.
  if (definition.gridfinityLabelOwnText !== undefined && (typeof definition.gridfinityLabelOwnText !== "string" || definition.gridfinityLabelOwnText.length > MAX_GRIDFINITY_LABEL_TEXT_LENGTH)) {
    throw new Error(`${label}.gridfinityLabelOwnText must be a string of at most ${MAX_GRIDFINITY_LABEL_TEXT_LENGTH} characters`);
  }
  // A Rounded box's own corner radii (Discussion #1470), also on a box frame made of one.
  if (definition.cornerFillets !== undefined) {
    const corners = definition.cornerFillets;
    if (!Array.isArray(corners) || corners.length !== 4 || !corners.every((radius) => typeof radius === "number" && Number.isFinite(radius) && radius >= 0 && radius <= 1e6)) {
      throw new Error(`${label}.cornerFillets must be four radii`);
    }
  }
  // A mold part's master, group and settings (lib/moldTool).
  if (definition.moldOf !== undefined) {
    const mold = objectRecord(definition.moldOf, `${label}.moldOf`);
    if (typeof mold.master !== "string" || typeof mold.group !== "string") throw new Error(`${label}.moldOf must name its master and group`);
    objectRecord(mold.settings, `${label}.moldOf.settings`);
  }
  // What a group does with its parts when it is resized (Discussion #526).
  if (definition.groupResize !== undefined && definition.groupResize !== "stretch" && definition.groupResize !== "keepParts") {
    throw new Error(`${label}.groupResize must be stretch or keepParts`);
  }
  // A text's fill mode (#215): a stroke like a sketch's, and the silhouette switch.
  if (definition.textStroke !== undefined && !normalizeSketchStroke(definition.textStroke)) {
    throw new Error(`${label}.textStroke must be a stroke with a width above 0`);
  }
  if (definition.textSilhouette !== undefined && typeof definition.textSilhouette !== "boolean") {
    throw new Error(`${label}.textSilhouette must be true or false`);
  }
  // A name tag layer laid in flush (#215).
  if (definition.textFlush !== undefined && !normalizeFlushLayer(definition.textFlush)) {
    throw new Error(`${label}.textFlush must be { depth, height } above 0 and, if it has one, a pocket { grow, join, silhouette }`);
  }
  // Text on a name tag's back, and the part that fills it.
  if (definition.textBack !== undefined && !normalizeTagBack(definition.textBack)) {
    throw new Error(`${label}.textBack must be { text, size, depth } with some text`);
  }
  if (definition.textCable !== undefined && !normalizeTagCable(definition.textCable)) {
    throw new Error(`${label}.textCable must be { diameter, grip, play } in millimetres`);
  }
  if (definition.textBackFill !== undefined && typeof definition.textBackFill !== "boolean") {
    throw new Error(`${label}.textBackFill must be true or false`);
  }
  // A name tag's logo (Discussion #2604).
  if (definition.textLogo !== undefined && !normalizeTextLogo(definition.textLogo)) {
    throw new Error(`${label}.textLogo must be { rings, size, place, draw } with an outline`);
  }
  if (definition.textStretch !== undefined && typeof definition.textStretch !== "boolean") {
    throw new Error(`${label}.textStretch must be true or false`);
  }
  if (definition.textVertical !== undefined && typeof definition.textVertical !== "boolean") {
    throw new Error(`${label}.textVertical must be true or false`);
  }
  if (definition.textTwoLines !== undefined && typeof definition.textTwoLines !== "boolean") {
    throw new Error(`${label}.textTwoLines must be true or false`);
  }
  if (definition.textPlate !== undefined && typeof definition.textPlate !== "boolean") {
    throw new Error(`${label}.textPlate must be true or false`);
  }
  if (definition.textKerning !== undefined && typeof definition.textKerning !== "boolean") {
    throw new Error(`${label}.textKerning must be true or false`);
  }
  // The space between a text's letters (#594), in per cent of the letter size.
  if (definition.textSpacing !== undefined && !(typeof definition.textSpacing === "number" && Number.isFinite(definition.textSpacing) && definition.textSpacing >= -50 && definition.textSpacing <= 300)) {
    throw new Error(`${label}.textSpacing must be a number from -50 to 300`);
  }
  // How wide curved text's letters are drawn (#1196), in per cent of their own width.
  if (definition.textLetterWidth !== undefined && !(typeof definition.textLetterWidth === "number" && Number.isFinite(definition.textLetterWidth) && definition.textLetterWidth >= 25 && definition.textLetterWidth <= 400)) {
    throw new Error(`${label}.textLetterWidth must be a number from 25 to 400`);
  }
  // Curved text that closes its circle (#1840).
  if (definition.textFullCircle !== undefined && typeof definition.textFullCircle !== "boolean") {
    throw new Error(`${label}.textFullCircle must be true or false`);
  }
  // A text's own curve (Discussion #1853).
  if (definition.textPath !== undefined && !normalizeTextPath(definition.textPath)) {
    throw new Error(`${label}.textPath must have 2 to ${MAX_TEXT_PATH_POINTS} points and some length`);
  }
  // The edge of a text's letters (#225): round or chamfer, with a size, on the top unless its side says the bottom or both.
  if (definition.textEdge !== undefined && !normalizeTextEdge(definition.textEdge)) {
    throw new Error(`${label}.textEdge must be a round or chamfer edge with a size`);
  }
  if (definition.textEdge !== undefined && (definition.textEdge as { side?: unknown }).side !== undefined && !isTextEdgeSide((definition.textEdge as { side?: unknown }).side)) {
    throw new Error(`${label}.textEdge.side must be top, bottom or both`);
  }
  if (definition.layeredText !== undefined && typeof definition.layeredText !== "boolean") {
    throw new Error(`${label}.layeredText must be true or false`);
  }
  if (definition.layeredIcon !== undefined && typeof definition.layeredIcon !== "boolean") {
    throw new Error(`${label}.layeredIcon must be true or false`);
  }
  if (definition.keyringTab !== undefined && typeof definition.keyringTab !== "boolean") {
    throw new Error(`${label}.keyringTab must be true or false`);
  }
  // A reference image's see-through (#680): 0.1 to 1, or none on an old picture plate.
  if (definition.imagePlate !== undefined) {
    const plate = objectRecord(definition.imagePlate, `${label}.imagePlate`);
    if (!isReferenceImageOpacity(plate.opacity)) {
      throw new Error(`${label}.imagePlate.opacity must be a number from 0.1 to 1`);
    }
    if (plate.mimeType !== undefined && typeof plate.mimeType !== "string") {
      throw new Error(`${label}.imagePlate.mimeType must be a string`);
    }
    if (plate.pixelWidth !== undefined && finiteNumber(plate.pixelWidth, `${label}.imagePlate.pixelWidth`) < 0) {
      throw new Error(`${label}.imagePlate has negative pixel dimensions`);
    }
    if (plate.pixelHeight !== undefined && finiteNumber(plate.pixelHeight, `${label}.imagePlate.pixelHeight`) < 0) {
      throw new Error(`${label}.imagePlate has negative pixel dimensions`);
    }
  }
  // A pattern plate's settings: an object of known choices and numbers. Each is clamped where it is read, so only
  // what could not be read at all is refused.
  if (definition.patties !== undefined) {
    const problem = pattiesSettingsProblem(definition.patties);
    if (problem) throw new Error(`${label}.patties${problem}`);
  }
  // A picture frame's settings (Discussion #2448): an object; each value is brought within its limits when the frame is
  // built (lib/pictureFrame/frameSettings), so only what is not an object at all is refused.
  if (definition.pictureFrame !== undefined && (definition.pictureFrame === null || typeof definition.pictureFrame !== "object" || Array.isArray(definition.pictureFrame))) {
    throw new Error(`${label}.pictureFrame must be an object of frame settings`);
  }
  // A lithophane's settings and its stand's (Discussion #2976), the same way: lib/lithophane/settings and stand.
  for (const key of ["lithophane", "lithophaneStand"] as const) {
    const settings = definition[key];
    if (settings !== undefined && (settings === null || typeof settings !== "object" || Array.isArray(settings))) throw new Error(`${label}.${key} must be an object of settings`);
  }
  // A QR code's settings (#553): a text and known choices. Old projects have none.
  if (definition.qrCode !== undefined && !normalizeQrSettings(definition.qrCode)) {
    throw new Error(`${label}.qrCode must hold the code's text`);
  }
  // An SBC board's settings (#1098): a known board, a clearance of 0 to 2 mm and a reach of 0 to 10 mm;
  // the openings up and out as true or false, and how far up as 20 to 100 mm. Old projects have none.
  if (definition.sbcBoard !== undefined) {
    const board = definition.sbcBoard as { board?: unknown; clearance?: unknown; reach?: unknown; ribbonUp?: unknown; ribbonSide?: unknown; gpioUp?: unknown; lensUp?: unknown; upReach?: unknown; buttonReach?: unknown } | null;
    if (!board || typeof board !== "object" || !SBC_BOARD_ORDER.includes(board.board as never)) {
      throw new Error(`${label}.sbcBoard.board must be one of ${SBC_BOARD_ORDER.join(", ")}`);
    }
    if (board.clearance !== undefined && (typeof board.clearance !== "number" || !Number.isFinite(board.clearance) || board.clearance < 0 || board.clearance > MAX_SBC_CLEARANCE)) {
      throw new Error(`${label}.sbcBoard.clearance is outside the supported range`);
    }
    if (board.reach !== undefined && (typeof board.reach !== "number" || !Number.isFinite(board.reach) || board.reach < 0 || board.reach > MAX_SBC_REACH)) {
      throw new Error(`${label}.sbcBoard.reach is outside the supported range`);
    }
    for (const key of ["ribbonUp", "ribbonSide", "gpioUp", "lensUp"] as const) {
      if (board[key] !== undefined && typeof board[key] !== "boolean") throw new Error(`${label}.sbcBoard.${key} must be true or false`);
    }
    if (board.upReach !== undefined && (typeof board.upReach !== "number" || !Number.isFinite(board.upReach) || board.upReach < MIN_SBC_UP_REACH || board.upReach > MAX_SBC_UP_REACH)) {
      throw new Error(`${label}.sbcBoard.upReach is outside the supported range`);
    }
    if (board.buttonReach !== undefined && (typeof board.buttonReach !== "number" || !Number.isFinite(board.buttonReach) || board.buttonReach < 0 || board.buttonReach > MAX_SBC_BUTTON_REACH)) {
      throw new Error(`${label}.sbcBoard.buttonReach is outside the supported range`);
    }
  }
  // A fan's settings (Discussion #1962): a known fan, a clearance of 0 to 2 mm, reaches of 0 to 50 mm. Old projects have none.
  if (definition.fan !== undefined) {
    const fan = definition.fan as { fan?: unknown; clearance?: unknown; inletReach?: unknown; outletReach?: unknown; screwReach?: unknown } | null;
    if (!fan || typeof fan !== "object" || !FAN_ORDER.includes(fan.fan as never)) {
      throw new Error(`${label}.fan.fan must be one of ${FAN_ORDER.join(", ")}`);
    }
    if (fan.clearance !== undefined && (typeof fan.clearance !== "number" || !Number.isFinite(fan.clearance) || fan.clearance < 0 || fan.clearance > MAX_FAN_CLEARANCE)) {
      throw new Error(`${label}.fan.clearance is outside the supported range`);
    }
    for (const key of ["inletReach", "outletReach", "screwReach"] as const) {
      const value = fan[key];
      if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > MAX_FAN_REACH)) {
        throw new Error(`${label}.fan.${key} is outside the supported range`);
      }
    }
  }
  // A stepper motor's settings: a known motor, everything within its limits. Old projects have none.
  if (definition.stepperMotor !== undefined) {
    const motor = definition.stepperMotor as Record<string, unknown> | null;
    if (!motor || typeof motor !== "object" || !STEPPER_MOTOR_ORDER.includes(motor.motor as never)) {
      throw new Error(`${label}.stepperMotor.motor must be one of ${STEPPER_MOTOR_ORDER.join(", ")}`);
    }
    for (const [key, min, max] of [
      ["clearance", 0, MAX_STEPPER_CLEARANCE],
      ["shaftLength", MIN_STEPPER_SHAFT, MAX_STEPPER_SHAFT],
      ["pilotReach", 0, MAX_STEPPER_REACH],
      ["screwReach", 0, MAX_STEPPER_REACH],
      ["connectorReach", 0, MAX_STEPPER_REACH],
      ["connectorClearance", 0, MAX_STEPPER_CONNECTOR_CLEARANCE],
    ] as const) {
      const value = motor[key];
      if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max)) {
        throw new Error(`${label}.stepperMotor.${key} is outside the supported range`);
      }
    }
  }
  // A linear rail's and a carriage's settings: a known size, everything within its limits. Old projects have none.
  for (const key of ["linearRail", "linearCarriage"] as const) {
    if (definition[key] === undefined) continue;
    const settings = definition[key] as Record<string, unknown> | null;
    if (!settings || typeof settings !== "object" || !LINEAR_RAIL_ORDER.includes(settings.size as never)) {
      throw new Error(`${label}.${key}.size must be one of ${LINEAR_RAIL_ORDER.join(", ")}`);
    }
    const isRail = key === "linearRail";
    if (!isRail && !LINEAR_CARRIAGE_TYPES.includes(settings.type as never)) {
      throw new Error(`${label}.${key}.type must be one of ${LINEAR_CARRIAGE_TYPES.join(", ")}`);
    }
    const first = linearFirstHoleRange(settings.size as (typeof LINEAR_RAIL_ORDER)[number]);
    for (const [name, value, min, max] of [
      ["clearance", settings.clearance, 0, MAX_LINEAR_CLEARANCE],
      ["holeReach", settings.holeReach, 0, MAX_LINEAR_REACH],
      ...(isRail ? [["length", settings.length, MIN_LINEAR_RAIL_LENGTH, MAX_LINEAR_RAIL_LENGTH], ["firstHole", settings.firstHole, first.min, first.max]] as const : [["slotGap", settings.slotGap, MIN_LINEAR_SLOT_GAP, MAX_LINEAR_SLOT_GAP]] as const),
    ] as const) {
      if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max)) {
        throw new Error(`${label}.${key}.${name} is outside the supported range`);
      }
    }
    if (settings.cut !== undefined && typeof settings.cut !== "boolean") throw new Error(`${label}.${key}.cut must be true or false`);
    const on = settings.rail as Record<string, unknown> | null | undefined;
    if (!isRail && on !== undefined && (!on || typeof on !== "object" || typeof on.of !== "string" || typeof on.at !== "number" || !Number.isFinite(on.at) || on.at < 0 || on.at > MAX_LINEAR_RAIL_LENGTH)) {
      throw new Error(`${label}.${key}.rail is not a place on a rail`);
    }
  }
  // A folding handle's settings (Discussion #1897): a known mount and every measure within its limits. Old projects have none.
  if (definition.foldingHandle !== undefined) {
    const handle = definition.foldingHandle as Record<string, unknown> | null;
    if (!handle || typeof handle !== "object" || !FOLDING_HANDLE_MOUNTS.includes(handle.mount as never)) {
      throw new Error(`${label}.foldingHandle.mount must be one of ${FOLDING_HANDLE_MOUNTS.join(", ")}`);
    }
    for (const [key, limits] of Object.entries(FOLDING_HANDLE_LIMITS)) {
      const value = handle[key];
      if (typeof value !== "number" || !Number.isFinite(value) || value < limits.min || value > limits.max) {
        throw new Error(`${label}.foldingHandle.${key} is outside the supported range`);
      }
    }
  }
  // A French cleat's settings (Discussion #1625): known rails, every measure within its limits, whole screws. Old projects have none.
  if (definition.frenchCleat !== undefined) {
    const cleat = definition.frenchCleat as Record<string, unknown> | null;
    if (!cleat || typeof cleat !== "object" || !FRENCH_CLEAT_PARTS.includes(cleat.part as never)) {
      throw new Error(`${label}.frenchCleat.part must be one of ${FRENCH_CLEAT_PARTS.join(", ")}`);
    }
    for (const [key, limits] of Object.entries(FRENCH_CLEAT_LIMITS)) {
      const value = cleat[key];
      if (typeof value !== "number" || !Number.isFinite(value) || value < limits.min || value > limits.max || (key === "screws" && !Number.isInteger(value))) {
        throw new Error(`${label}.frenchCleat.${key} is outside the supported range`);
      }
    }
  }
  // An energy chain's settings: a known size, a whole number of links, and two switches.
  if (definition.energyChain !== undefined) {
    const chain = definition.energyChain as { size?: unknown; links?: unknown; windows?: unknown; ends?: unknown } | null;
    if (!chain || typeof chain !== "object" || Array.isArray(chain) || !["10x15", "15x20"].includes(chain.size as string)) throw new Error(`${label}.energyChain.size must be one of 10x15, 15x20`);
    if (!(Number.isInteger(chain.links) && (chain.links as number) >= 2 && (chain.links as number) <= 200)) throw new Error(`${label}.energyChain.links is outside the supported range`);
    if (typeof chain.windows !== "boolean" || typeof chain.ends !== "boolean") throw new Error(`${label}.energyChain.windows and ends must be true or false`);
    const pinPlay = (chain as { pinPlay?: unknown }).pinPlay;
    if (pinPlay !== undefined && !(typeof pinPlay === "number" && Number.isFinite(pinPlay) && pinPlay >= 0.2 && pinPlay <= 0.4)) throw new Error(`${label}.energyChain.pinPlay is outside the supported range`);
  }
  // A chain piece's note of what it is and where it lay, for its exact body.
  if (definition.energyChainPart !== undefined) {
    const part = definition.energyChainPart as { piece?: unknown; origin?: unknown; place?: unknown; settings?: unknown } | null;
    const numbers = (value: unknown, count: number) => Array.isArray(value) && value.length === count && value.every((item) => typeof item === "number" && Number.isFinite(item));
    const place = part?.place as { x?: unknown; y?: unknown; angle?: unknown; upright?: unknown } | null | undefined;
    const placeOk = Boolean(place && typeof place === "object" && !Array.isArray(place))
      && typeof place!.x === "number" && Number.isFinite(place!.x)
      && typeof place!.y === "number" && Number.isFinite(place!.y)
      && typeof place!.angle === "number" && Number.isFinite(place!.angle)
      && (place!.upright === undefined || typeof place!.upright === "boolean");
    const settings = part?.settings as { size?: unknown; links?: unknown; windows?: unknown; ends?: unknown; pinPlay?: unknown } | null | undefined;
    const settingsOk = Boolean(settings && typeof settings === "object" && !Array.isArray(settings))
      && ["10x15", "15x20"].includes(settings!.size as string)
      && Number.isInteger(settings!.links) && (settings!.links as number) >= 2 && (settings!.links as number) <= 200
      && typeof settings!.windows === "boolean" && typeof settings!.ends === "boolean"
      && (settings!.pinPlay === undefined || (typeof settings!.pinPlay === "number" && Number.isFinite(settings!.pinPlay) && settings!.pinPlay >= 0.2 && settings!.pinPlay <= 0.4));
    if (!part || typeof part !== "object" || Array.isArray(part) || !["link", "start", "end", "door"].includes(part.piece as string) || !numbers(part.origin, 3) || !placeOk || !settingsOk) {
      throw new Error(`${label}.energyChainPart is not a chain piece`);
    }
  }
  // A tool insert's settings and pockets (Discussion #2427): at least one closed pocket of finite points. Old projects have none.
  if (definition.toolInsert !== undefined && !normalizeToolInsertRecord(definition.toolInsert)) {
    throw new Error(`${label}.toolInsert must hold the insert's settings and its pockets`);
  }
  // A glowing sign's settings, and its outline when it is made from one. Old projects have none.
  if (definition.lightLetters !== undefined && !isStoredLightLetters(definition.lightLetters)) {
    throw new Error(`${label}.lightLetters must hold the sign's settings, and the outline it is made from`);
  }
  // The corners of a text's line (#215): a layer of a name tag can be bevelled or sharp now, so an
  // unknown corner is refused rather than read as sharp.
  const textJoin = (definition.textStroke as { join?: unknown } | undefined)?.join;
  if (textJoin !== undefined && !SKETCH_STROKE_JOINS.includes(textJoin as never)) {
    throw new Error(`${label}.textStroke.join must be miter, round or bevel`);
  }
  // A name tag's key ring hole (#215): a known side, a diameter within range, how far beyond the letters it sits; where it was put freely (#598).
  if (definition.textKeyring !== undefined && !isTextKeyring(definition.textKeyring)) {
    throw new Error(`${label}.textKeyring must be a side (left, right or top), a diameter of 1 to 20 mm and an offset, and a free place (#598) with corners of -1 or 1 if it has one`);
  }
  if (definition.textKeyring2 !== undefined && !isTextKeyring(definition.textKeyring2)) {
    throw new Error(`${label}.textKeyring2 must be a side (left, right or top), a diameter of 1 to 20 mm and an offset, and a free place (#598) with corners of -1 or 1 if it has one`);
  }
  if (definition.parametricSource !== undefined) {
    // Was der Koerper vor dem Drehen war. Fehlt oder stimmt hier etwas nicht,
    // ist der Koerper immer noch da - nur seine Bauwerte waeren nicht mehr zu
    // erreichen. Ein Paket deswegen abzulehnen waere der groessere Schaden.
    const source = objectRecord(definition.parametricSource, `${label}.parametricSource`);
    const sourceKind = stringValue(source.kind, `${label}.parametricSource.kind`);
    if (!SHAPE_KINDS.has(sourceKind)) throw new Error(`${label}.parametricSource has unknown shape type '${sourceKind}'`);
    ["width", "depth", "height", "size", "rotation", "rotationX", "rotationZ"].forEach((field) => {
      finiteNumber(source[field], `${label}.parametricSource.${field}`);
    });
    if ([source.width, source.depth, source.height].some((value) => (value as number) <= 0 || Math.abs(value as number) > LYL_MAX_DIMENSION)) {
      throw new Error(`${label}.parametricSource dimensions are outside the supported range`);
    }
  }
  if (definition.sketchProfile) validateSketchProfile(definition.sketchProfile, `${label}.sketchProfile`);
  if (definition.sketchOperation !== undefined && definition.sketchOperation !== "extrude" && definition.sketchOperation !== "revolve" && definition.sketchOperation !== "sweep") {
    throw new Error(`${label}.sketchOperation is invalid`);
  }
  if (definition.sketchRevolve !== undefined) {
    const settings = objectRecord(definition.sketchRevolve, `${label}.sketchRevolve`);
    ["startAngle", "sweepAngle", "sides", "quality"].forEach((field) => finiteNumber(settings[field], `${label}.sketchRevolve.${field}`));
    if (settings.pitch !== undefined) finiteNumber(settings.pitch, `${label}.sketchRevolve.pitch`);
  }
  if (kind === "thread") {
    // Fehlende Werte sind erlaubt: der Geometriebauer setzt dann seine
    // Vorgaben ein. Verboten ist nur ein Wert, den er nicht deuten kann - ein
    // Paket, das sich nicht mehr speichern laesst, waere der groessere Schaden.
    if (definition.threadRole !== undefined && !["rod", "screw", "nut", "bore"].includes(definition.threadRole as string)) {
      throw new Error(`${label}.threadRole is invalid`);
    }
    if (definition.threadHead !== undefined && !["cylinder", "countersunk", "hex", "square", "flange", "wing", "knob", "round", "hammer"].includes(definition.threadHead as string)) {
      throw new Error(`${label}.threadHead is invalid`);
    }
    if (definition.threadHand !== undefined && definition.threadHand !== "right" && definition.threadHand !== "left") {
      throw new Error(`${label}.threadHand is invalid`);
    }
    if (definition.threadProfile !== undefined && !isThreadProfile(definition.threadProfile)) {
      throw new Error(`${label}.threadProfile is invalid`);
    }
    if (definition.threadTaper !== undefined && typeof definition.threadTaper !== "boolean") {
      throw new Error(`${label}.threadTaper is invalid`);
    }
    if (definition.threadDiameter !== undefined) {
      const threadDiameter = finiteNumber(definition.threadDiameter, `${label}.threadDiameter`);
      if (threadDiameter < MIN_THREAD_DIAMETER || threadDiameter > MAX_THREAD_DIAMETER) throw new Error(`${label}.threadDiameter is outside the supported range`);
    }
    if (definition.threadPitch !== undefined) {
      const threadPitch = finiteNumber(definition.threadPitch, `${label}.threadPitch`);
      if (threadPitch < 0.2 || threadPitch > 12) throw new Error(`${label}.threadPitch is outside the supported range`);
    }
    if (definition.threadClearance !== undefined) {
      const threadClearance = finiteNumber(definition.threadClearance, `${label}.threadClearance`);
      if (threadClearance < 0 || threadClearance > 1.5) throw new Error(`${label}.threadClearance is outside the supported range`);
    }
    if (definition.threadBoltClearance !== undefined) {
      const threadBoltClearance = finiteNumber(definition.threadBoltClearance, `${label}.threadBoltClearance`);
      if (threadBoltClearance < 0 || threadBoltClearance > 1) throw new Error(`${label}.threadBoltClearance is outside the supported range`);
    }
    if (definition.threadAxialClearance !== undefined) {
      const threadAxialClearance = finiteNumber(definition.threadAxialClearance, `${label}.threadAxialClearance`);
      if (threadAxialClearance < 0 || threadAxialClearance > 1) throw new Error(`${label}.threadAxialClearance is outside the supported range`);
    }
    // Starts (#1348): a whole number of threads side by side.
    if (definition.threadStarts !== undefined) {
      const threadStarts = finiteNumber(definition.threadStarts, `${label}.threadStarts`);
      if (!Number.isInteger(threadStarts) || threadStarts < 1 || threadStarts > 8) throw new Error(`${label}.threadStarts is outside the supported range`);
    }
    if (definition.threadStartAngle !== undefined) {
      const threadStartAngle = finiteNumber(definition.threadStartAngle, `${label}.threadStartAngle`);
      if (threadStartAngle < 0 || threadStartAngle >= 360) throw new Error(`${label}.threadStartAngle is outside the supported range`);
    }
    if (definition.threadDepth !== undefined) {
      const threadDepth = finiteNumber(definition.threadDepth, `${label}.threadDepth`);
      if (threadDepth <= 0 || threadDepth > 3 * MAX_THREAD_DIAMETER) throw new Error(`${label}.threadDepth is outside the supported range`);
    }
    if (definition.threadFlankAngle !== undefined) {
      const threadFlankAngle = finiteNumber(definition.threadFlankAngle, `${label}.threadFlankAngle`);
      if (threadFlankAngle < 10 || threadFlankAngle > 90) throw new Error(`${label}.threadFlankAngle is outside the supported range`);
    }
    if (definition.threadQuality !== undefined) {
      const threadQuality = finiteNumber(definition.threadQuality, `${label}.threadQuality`);
      if (!Number.isInteger(threadQuality) || threadQuality < MIN_THREAD_QUALITY || threadQuality > MAX_THREAD_QUALITY) {
        throw new Error(`${label}.threadQuality is outside the supported range`);
      }
    }
    if (definition.threadQualityAuto !== undefined && definition.threadQualityAuto !== null && typeof definition.threadQualityAuto !== "boolean") throw new Error(`${label}.threadQualityAuto must be true or false`);
    if (definition.threadHeadHeight !== undefined) {
      const threadHeadHeight = finiteNumber(definition.threadHeadHeight, `${label}.threadHeadHeight`);
      if (threadHeadHeight < 0 || threadHeadHeight > 3 * MAX_THREAD_DIAMETER) throw new Error(`${label}.threadHeadHeight is outside the supported range`);
    }
    if (definition.threadChamferBottom !== undefined) {
      const threadChamferBottom = finiteNumber(definition.threadChamferBottom, `${label}.threadChamferBottom`);
      if (threadChamferBottom < 0 || threadChamferBottom > 3 * MAX_THREAD_DIAMETER) throw new Error(`${label}.threadChamferBottom is outside the supported range`);
    }
    if (definition.threadChamfer !== undefined) {
      const threadChamfer = finiteNumber(definition.threadChamfer, `${label}.threadChamfer`);
      if (threadChamfer < 0 || threadChamfer > 3 * MAX_THREAD_DIAMETER) throw new Error(`${label}.threadChamfer is outside the supported range`);
    }
    if (definition.threadHeadChamfer !== undefined) {
      const threadHeadChamfer = finiteNumber(definition.threadHeadChamfer, `${label}.threadHeadChamfer`);
      if (threadHeadChamfer < 0 || threadHeadChamfer > 3 * MAX_THREAD_DIAMETER) throw new Error(`${label}.threadHeadChamfer is outside the supported range`);
    }
    if (definition.threadDrive !== undefined && !["hex", "torx", "phillips", "slot", "robertson", "none"].includes(definition.threadDrive as string)) {
      throw new Error(`${label}.threadDrive is invalid`);
    }
    for (const field of ["threadHeadDiameter", "threadNutSize", "threadWingWidth", "threadKnobNotch", "threadDriveSize", "threadDriveDepth", "threadCollarHeight", "threadCollarDiameter"] as const) {
      if (definition[field] === undefined) continue;
      const value = finiteNumber(definition[field], `${label}.${field}`);
      // Grips and collars go up to eight times the largest thread.
      if (value < 0 || value > 8 * MAX_THREAD_DIAMETER) throw new Error(`${label}.${field} is outside the supported range`);
    }
    if (definition.threadKnobLobes !== undefined) {
      const lobes = finiteNumber(definition.threadKnobLobes, `${label}.threadKnobLobes`);
      if (!Number.isInteger(lobes) || lobes < 3 || lobes > 12) throw new Error(`${label}.threadKnobLobes is outside the supported range`);
    }
  }
  if (kind === "pyramid") {
    if (definition.pyramidCentred !== undefined && typeof definition.pyramidCentred !== "boolean") {
      throw new Error(`${label}.pyramidCentred must be true or false`);
    }
    ["topWidth", "topDepth"].forEach((field) => {
      if (definition[field] === undefined) return;
      const value = finiteNumber(definition[field], `${label}.${field}`);
      if (value < 0 || value > 1e6) throw new Error(`${label}.${field} is outside the supported range`);
    });
  }
  if (kind === "spring") {
    // Fehlende Werte sind erlaubt: der Geometriebauer setzt seine Vorgaben ein.
    // Verboten ist nur ein Wert, den er nicht deuten kann.
    if (definition.springTurns !== undefined) {
      const springTurns = finiteNumber(definition.springTurns, `${label}.springTurns`);
      if (!Number.isInteger(springTurns) || springTurns < 1 || springTurns > 60) {
        throw new Error(`${label}.springTurns is outside the supported range`);
      }
    }
    if (definition.springWire !== undefined) {
      const springWire = finiteNumber(definition.springWire, `${label}.springWire`);
      if (springWire <= 0 || springWire > 480) throw new Error(`${label}.springWire is outside the supported range`);
    }
    if (definition.springHand !== undefined && definition.springHand !== "right" && definition.springHand !== "left") {
      throw new Error(`${label}.springHand is invalid`);
    }
    if (definition.springForm !== undefined && definition.springForm !== "coil" && definition.springForm !== "flat") {
      throw new Error(`${label}.springForm is invalid`);
    }
    if (definition.springPattern !== undefined && !["round", "zigzag", "square", "spiral"].includes(definition.springPattern as string)) {
      throw new Error(`${label}.springPattern is invalid`);
    }
    if (definition.springInner !== undefined) {
      const springInner = finiteNumber(definition.springInner, `${label}.springInner`);
      if (springInner <= 0 || springInner > 480) throw new Error(`${label}.springInner is outside the supported range`);
    }
    if (definition.springEnds !== undefined && !["eye", "tab", "none"].includes(definition.springEnds as string)) {
      throw new Error(`${label}.springEnds is invalid`);
    }
    if (definition.springQuality !== undefined) {
      const springQuality = finiteNumber(definition.springQuality, `${label}.springQuality`);
      if (!Number.isInteger(springQuality) || springQuality < 12 || springQuality > 96) {
        throw new Error(`${label}.springQuality is outside the supported range`);
      }
    }
  }
  if (kind === "gear") {
    const teeth = finiteNumber(definition.teeth, `${label}.teeth`);
    if (!Number.isInteger(teeth) || teeth < MIN_GEAR_TEETH || teeth > MAX_GEAR_TEETH) throw new Error(`${label}.teeth is outside the supported range`);
    const toothSize = finiteNumber(definition.toothSize, `${label}.toothSize`);
    if (toothSize <= 0) throw new Error(`${label}.toothSize must be positive`);
    if (definition.toothWidth !== undefined) {
      const toothWidth = finiteNumber(definition.toothWidth, `${label}.toothWidth`);
      if (toothWidth <= 0) throw new Error(`${label}.toothWidth must be positive`);
    }
    if (definition.centerHoleSize !== undefined) {
      const centerHoleSize = finiteNumber(definition.centerHoleSize, `${label}.centerHoleSize`);
      if (centerHoleSize < 0) throw new Error(`${label}.centerHoleSize cannot be negative`);
    }
    if (!["spur", "helical", "herringbone", "bevel", "internal", "rack", "worm", "wormWheel", "ratchet"].includes(definition.gearType as string)) throw new Error(`${label}.gearType is invalid`);
    if (definition.gearRim !== undefined) {
      const rim = finiteNumber(definition.gearRim, `${label}.gearRim`);
      if (rim <= 0) throw new Error(`${label}.gearRim must be positive`);
    }
    if (definition.wormStarts !== undefined) {
      const starts = finiteNumber(definition.wormStarts, `${label}.wormStarts`);
      if (!Number.isInteger(starts) || starts < 1 || starts > 4) throw new Error(`${label}.wormStarts is outside the supported range`);
    }
    if (definition.wormDiameterFactor !== undefined) {
      const factor = finiteNumber(definition.wormDiameterFactor, `${label}.wormDiameterFactor`);
      if (factor < 6 || factor > 24) throw new Error(`${label}.wormDiameterFactor is outside the supported range`);
    }
    if (definition.wormHand !== undefined && definition.wormHand !== "right" && definition.wormHand !== "left") {
      throw new Error(`${label}.wormHand is invalid`);
    }
    if (definition.wormThroated !== undefined && typeof definition.wormThroated !== "boolean") {
      throw new Error(`${label}.wormThroated must be a boolean`);
    }
    if (definition.ratchetToothDepth !== undefined) {
      const depth = finiteNumber(definition.ratchetToothDepth, `${label}.ratchetToothDepth`);
      if (depth < 0.15 || depth > 1) throw new Error(`${label}.ratchetToothDepth is outside the supported range`);
    }
    if (definition.ratchetDirection !== undefined && definition.ratchetDirection !== "clockwise" && definition.ratchetDirection !== "anticlockwise") {
      throw new Error(`${label}.ratchetDirection is invalid`);
    }
    if (definition.helixAngle !== undefined) {
      const helixAngle = finiteNumber(definition.helixAngle, `${label}.helixAngle`);
      if (helixAngle < -45 || helixAngle > 45) throw new Error(`${label}.helixAngle is outside the supported range`);
    }
    if (definition.bevelHelixAngle !== undefined) {
      const bevelHelixAngle = finiteNumber(definition.bevelHelixAngle, `${label}.bevelHelixAngle`);
      if (bevelHelixAngle < -45 || bevelHelixAngle > 45) throw new Error(`${label}.bevelHelixAngle is outside the supported range`);
    }
    if (definition.ringRackHelixAngle !== undefined) {
      const ringRackHelixAngle = finiteNumber(definition.ringRackHelixAngle, `${label}.ringRackHelixAngle`);
      if (ringRackHelixAngle < -45 || ringRackHelixAngle > 45) throw new Error(`${label}.ringRackHelixAngle is outside the supported range`);
    }
    if (definition.ringRackHerringbone !== undefined && typeof definition.ringRackHerringbone !== "boolean") {
      throw new Error(`${label}.ringRackHerringbone must be a boolean`);
    }
    if (definition.helixQuality !== undefined) {
      const helixQuality = finiteNumber(definition.helixQuality, `${label}.helixQuality`);
      if (!Number.isInteger(helixQuality) || helixQuality < 4 || helixQuality > 32) {
        throw new Error(`${label}.helixQuality is outside the supported range`);
      }
    }
    if (definition.gearProfile !== undefined && !["involute", "round", "simple"].includes(definition.gearProfile as string)) throw new Error(`${label}.gearProfile is invalid`);
    if (definition.gearPressureAngle !== undefined) {
      const pressureAngle = finiteNumber(definition.gearPressureAngle, `${label}.gearPressureAngle`);
      if (pressureAngle < 14.5 || pressureAngle > 30) throw new Error(`${label}.gearPressureAngle is outside the supported range`);
    }
    if (definition.gearBacklash !== undefined) {
      const backlash = finiteNumber(definition.gearBacklash, `${label}.gearBacklash`);
      if (backlash < 0 || backlash > 2) throw new Error(`${label}.gearBacklash is outside the supported range`);
    }
  }
  if (kind === "star") {
    if (definition.starPoints !== undefined) {
      const starPoints = finiteNumber(definition.starPoints, `${label}.starPoints`);
      if (!Number.isInteger(starPoints) || starPoints < 3 || starPoints > 32) {
        throw new Error(`${label}.starPoints is outside the supported range`);
      }
    }
    if (definition.starInnerSize !== undefined) {
      const starInnerSize = finiteNumber(definition.starInnerSize, `${label}.starInnerSize`);
      if (starInnerSize <= 0 || starInnerSize > 1e6) throw new Error(`${label}.starInnerSize is outside the supported range`);
    }
    if (definition.starOuterFillet !== undefined) {
      const starOuterFillet = finiteNumber(definition.starOuterFillet, `${label}.starOuterFillet`);
      if (starOuterFillet < 0 || starOuterFillet > 1e6) throw new Error(`${label}.starOuterFillet is outside the supported range`);
    }
    if (definition.starInnerFillet !== undefined) {
      const starInnerFillet = finiteNumber(definition.starInnerFillet, `${label}.starInnerFillet`);
      if (starInnerFillet < 0 || starInnerFillet > 1e6) throw new Error(`${label}.starInnerFillet is outside the supported range`);
    }
    if (definition.starQuality !== undefined) {
      const starQuality = finiteNumber(definition.starQuality, `${label}.starQuality`);
      if (!Number.isInteger(starQuality) || starQuality < 4 || starQuality > 48) {
        throw new Error(`${label}.starQuality is outside the supported range`);
      }
    }
  }
  if (kind === "heart") {
    if (definition.heartTipFront !== undefined && typeof definition.heartTipFront !== "boolean") {
      throw new Error(`${label}.heartTipFront must be true or false`);
    }
    if (definition.heartTipFillet !== undefined) {
      const heartTipFillet = finiteNumber(definition.heartTipFillet, `${label}.heartTipFillet`);
      if (heartTipFillet < 0 || heartTipFillet > 1e6) throw new Error(`${label}.heartTipFillet is outside the supported range`);
    }
    if (definition.heartQuality !== undefined) {
      const heartQuality = finiteNumber(definition.heartQuality, `${label}.heartQuality`);
      if (!Number.isInteger(heartQuality) || heartQuality < 16 || heartQuality > 64) {
        throw new Error(`${label}.heartQuality is outside the supported range`);
      }
    }
  }
  if (kind === "sector") {
    if (definition.sectorAngle !== undefined) {
      const sectorAngle = finiteNumber(definition.sectorAngle, `${label}.sectorAngle`);
      if (sectorAngle < 1 || sectorAngle > 360) throw new Error(`${label}.sectorAngle is outside the supported range`);
    }
    for (const field of ["sectorInnerDiameter", "sectorEndRadius"] as const) {
      if (definition[field] !== undefined) {
        const value = finiteNumber(definition[field], `${label}.${field}`);
        if (value < 0 || value > 1e6) throw new Error(`${label}.${field} is outside the supported range`);
      }
    }
  }
  if (kind === "crescent") {
    if (definition.crescentThickness !== undefined) {
      const crescentThickness = finiteNumber(definition.crescentThickness, `${label}.crescentThickness`);
      if (crescentThickness <= 0 || crescentThickness > 1e6) throw new Error(`${label}.crescentThickness is outside the supported range`);
    }
    if (definition.crescentTipFillet !== undefined) {
      const crescentTipFillet = finiteNumber(definition.crescentTipFillet, `${label}.crescentTipFillet`);
      if (crescentTipFillet < 0 || crescentTipFillet > 1e6) throw new Error(`${label}.crescentTipFillet is outside the supported range`);
    }
    if (definition.crescentQuality !== undefined) {
      const crescentQuality = finiteNumber(definition.crescentQuality, `${label}.crescentQuality`);
      if (!Number.isInteger(crescentQuality) || crescentQuality < 16 || crescentQuality > 64) {
        throw new Error(`${label}.crescentQuality is outside the supported range`);
      }
    }
  }
  if (kind === "counterbore" || kind === "countersink" || kind === "doubleCountersink" || kind === "finishingWasher") {
    // Lenient on purpose: the geometry clamps the values itself; only nonsense is refused.
    for (const key of ["screwHoleShaft", "screwHoleHeadDepth", "screwHoleAngle", "screwHoleRecess", "screwHoleChamfer", "screwHoleBridge"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < 0 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
  }
  if ((kind === "counterbore" || kind === "countersink" || kind === "doubleCountersink") && definition.screwHoleSlot !== undefined && typeof definition.screwHoleSlot !== "boolean") {
    // A slotted screw hole (Discussion #1531): on or off.
    throw new Error(`${label}.screwHoleSlot must be true or false`);
  }
  if ((kind === "cylinder" || kind === "counterbore" || kind === "countersink" || kind === "doubleCountersink") && definition.drillPointAngle !== undefined) {
    // The drill point (Discussion #621). Lenient on purpose: 0 is a flat bottom and the geometry clamps the rest.
    const drillPointAngle = finiteNumber(definition.drillPointAngle, `${label}.drillPointAngle`);
    if (drillPointAngle < 0 || drillPointAngle > 1e6) throw new Error(`${label}.drillPointAngle is outside the supported range`);
  }
  if (kind === "box" && definition.cornerRelief !== undefined) {
    // Corner relief (Discussion #2296). Lenient on purpose: 0 is none and the geometry clamps the rest.
    const cornerRelief = finiteNumber(definition.cornerRelief, `${label}.cornerRelief`);
    if (cornerRelief < 0 || cornerRelief > 1e6) throw new Error(`${label}.cornerRelief is outside the supported range`);
  }
  if (FLARE_KINDS.has(kind)) {
    // A flare at the foot or top (#2486). Lenient on purpose: 0 is none and the geometry clamps the rest.
    for (const key of ["flareBottom", "flareTop"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < 0 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
    if (definition.flareChamfer !== undefined && typeof definition.flareChamfer !== "boolean") throw new Error(`${label}.flareChamfer must be true or false`);
  }
  if (kind === "arrow") {
    // Lenient on purpose: the geometry clamps the values itself; only nonsense is refused.
    if (definition.arrowStyle !== undefined && definition.arrowStyle !== "straight" && definition.arrowStyle !== "curved") throw new Error(`${label}.arrowStyle is not a known style`);
    for (const key of ["arrowShaft", "arrowHead", "arrowHeadWidth", "arrowAngle"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < -1e6 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
    for (const key of ["arrowDouble", "arrowReverse"] as const) {
      if (definition[key] !== undefined && typeof definition[key] !== "boolean") throw new Error(`${label}.${key} must be true or false`);
    }
  }
  if (kind === "keyhole") {
    // Lenient on purpose: the geometry clamps the values itself; only nonsense is refused.
    for (const key of ["keyholeShank", "keyholeLip"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < -1e6 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
  }
  if (kind === "head") {
    // Lenient on purpose: the geometry clamps the values itself; only nonsense is refused.
    for (const key of ["headCrown", "headJaw", "headNeck", "headTop"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < -1e6 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
    if (definition.headNeckStraight !== undefined && definition.headNeckStraight !== null && typeof definition.headNeckStraight !== "boolean") {
      throw new Error(`${label}.headNeckStraight must be true or false`);
    }
  }
  if (kind === "curvedCone") {
    // Lenient on purpose: the geometry clamps the values itself; only nonsense is refused.
    for (const key of ["curvedConeTop", "curvedConeBend"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < -1e6 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
  }
  if (kind === "trapezohedron") {
    // Lenient on purpose: the geometry clamps the values itself; only nonsense is refused.
    for (const key of ["trapezohedronTopFlat", "trapezohedronBottomFlat"] as const) {
      if (definition[key] === undefined || definition[key] === null) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < -1e6 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
  }
  if (kind === "shapedCylinder") {
    // Lenient on purpose: the plan clamps the values itself; only nonsense is refused.
    for (const key of ["shapedTop", "shapedBottom", "shapedTopRim", "shapedBottomRim", "shapedWall", "shapedSide", "shapedWidest", "shapedFullness"] as const) {
      if (definition[key] === undefined || definition[key] === null) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < -1e6 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
    if (definition.shapedBottomMode !== undefined && definition.shapedBottomMode !== null && typeof definition.shapedBottomMode !== "string") throw new Error(`${label}.shapedBottomMode must be a name`);
  }
  if (kind === "turningKnob") {
    // Lenient on purpose: missing values allowed and the plan clamps/resolves conflicts; only nonsense is refused.
    for (const key of [
      "turningKnobDiameter", "turningKnobLobes", "turningKnobNotchDepth", "turningKnobTipRadius",
      "turningKnobLength", "turningKnobHubDiameter", "turningKnobArmWidth", "turningKnobArmTipWidth",
      "turningKnobFlutes", "turningKnobFluteDepth", "turningKnobCollarHeight", "turningKnobCollarDiameter",
      "turningKnobChamfer", "turningKnobHexAcrossFlats", "turningKnobHexHoleDiameter", "turningKnobPocketDepth",
      "turningKnobPocketRoom", "turningKnobInsertDiameter", "turningKnobInsertLength", "turningKnobHoleDepth",
      "centerHoleSize", "boreFlat", "boreTeeth", "boreKeyWidth", "boreClearance", "boreRotation",
    ] as const) {
      if (definition[key] === undefined || definition[key] === null) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < -1e6 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
    for (const key of ["turningKnobGrip", "turningKnobCenter", "turningKnobHexSize", "turningKnobPocketSide", "turningKnobInsertSize", "boreForm"] as const) {
      if (definition[key] !== undefined && definition[key] !== null && typeof definition[key] !== "string") {
        throw new Error(`${label}.${key} must be a name`);
      }
    }
  }
  if (kind === "shelfConnector") {
    // Lenient on purpose: missing values allowed and the plan clamps/resolves conflicts; only nonsense is refused.
    for (const key of [
      "shelfConnectorBoardThickness", "shelfConnectorBoardRight", "shelfConnectorBoardLeft",
      "shelfConnectorBoardFront", "shelfConnectorBoardBack", "shelfConnectorBoardBottom", "shelfConnectorBoardSide",
      "shelfConnectorClearance", "shelfConnectorArmLength", "shelfConnectorGripDepth", "shelfConnectorWall",
      "shelfConnectorBase", "shelfConnectorBraceSize", "shelfConnectorScrewHole", "shelfConnectorScrewHead",
    ] as const) {
      if (definition[key] === undefined || definition[key] === null) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < -1e6 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
    for (const key of ["shelfConnectorType", "shelfConnectorAlign", "shelfConnectorBrace"] as const) {
      if (definition[key] !== undefined && definition[key] !== null && typeof definition[key] !== "string") {
        throw new Error(`${label}.${key} must be a name`);
      }
    }
    for (const key of ["shelfConnectorPerArm", "shelfConnectorBaseScrews", "shelfConnectorSideScrews", "shelfConnectorStandOnCorner", "shelfConnectorCountersinkInside"] as const) {
      if (definition[key] !== undefined && definition[key] !== null && typeof definition[key] !== "boolean") {
        throw new Error(`${label}.${key} must be true or false`);
      }
    }
  }
  if (kind === "pipeFitting") {
    // Lenient on purpose: missing values allowed and the plan clamps/resolves conflicts; only nonsense is refused.
    for (const key of [
      "pipeFittingAngle", "pipeFittingBendRadius", "pipeFittingMiddleLength", "pipeFittingWall", "pipeFittingClearance",
      "pipeFittingEndADiameter", "pipeFittingEndALength", "pipeFittingEndACentre",
      "pipeFittingEndBDiameter", "pipeFittingEndBLength", "pipeFittingEndBCentre",
      "pipeFittingEndCDiameter", "pipeFittingEndCLength",
      "pipeFittingEndDDiameter", "pipeFittingEndDLength",
    ] as const) {
      if (definition[key] === undefined || definition[key] === null) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < -1e6 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
    for (const key of ["pipeFittingType", "pipeFittingEndAConnection", "pipeFittingEndBConnection", "pipeFittingEndCConnection", "pipeFittingEndDConnection"] as const) {
      if (definition[key] !== undefined && definition[key] !== null && typeof definition[key] !== "string") {
        throw new Error(`${label}.${key} must be a name`);
      }
    }
    if (definition.pipeFittingCurvedBranch !== undefined && definition.pipeFittingCurvedBranch !== null && typeof definition.pipeFittingCurvedBranch !== "boolean") {
      throw new Error(`${label}.pipeFittingCurvedBranch must be true or false`);
    }
  }
  if (kind === "screwBoss" || kind === "snapFit") {
    // Lenient on purpose: the geometry clamps the values itself; only nonsense is refused.
    for (const key of ["screwBossHole", "screwBossHoleDepth", "screwBossDiameter", "screwBossGussets", "screwBossGussetHeight", "screwBossGussetThickness", "snapFitThickness", "snapFitUndercut", "snapFitClearance", "snapFitLeadAngle", "snapFitRetainAngle", "snapFitFoot"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < -1e6 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
  }
  if (kind === "latch") {
    // Lenient on purpose: the geometry clamps the values itself; only nonsense is refused.
    if (definition.latchPart !== undefined && definition.latchPart !== "both" && definition.latchPart !== "pins" && definition.latchPart !== "clip") throw new Error(`${label}.latchPart must be "both", "pins" or "clip"`);
    if (definition.latchPinsFitBox !== undefined && typeof definition.latchPinsFitBox !== "boolean") throw new Error(`${label}.latchPinsFitBox must be boolean`);
    for (const key of ["latchWidth", "latchGrip", "latchSpacing"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < -1e6 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
  }
  if (kind === "rib") {
    // The foot (Discussion #1307). Lenient on purpose: the geometry clamps the values itself; only nonsense is refused.
    if (definition.ribFoot !== undefined && typeof definition.ribFoot !== "boolean") throw new Error(`${label}.ribFoot must be true or false`);
    if (definition.ribFootShape !== undefined && definition.ribFootShape !== "square" && definition.ribFootShape !== "oval") throw new Error(`${label}.ribFootShape must be "square" or "oval"`);
    for (const key of ["ribThickness", "ribFootThickness"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < -1e6 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
  }
  if (kind === "knurl") {
    // Lenient on purpose: the geometry clamps the values itself; only nonsense is refused.
    for (const key of ["knurlCount", "knurlDepth", "knurlAngle", "knurlChamfer"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < 0 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
    if (definition.knurlPattern !== undefined && definition.knurlPattern !== "straight" && definition.knurlPattern !== "diamond" && definition.knurlPattern !== "round") {
      throw new Error(`${label}.knurlPattern must be straight, diamond or round`);
    }
  }
  if (kind === "gridfinity") {
    // The size is rounded to whole grid units on loading (a tray's is kept to its limits), and the geometry clamps the label shelf's, the finger scoop's, the floor's, the lip chamfer's, the wall's, the corners' (a baseplate's and a bin's), the keys' clearance and the dividers' values; only nonsense is refused.
    if (definition.gridfinityType !== undefined && definition.gridfinityType !== "bin" && definition.gridfinityType !== "baseplate" && definition.gridfinityType !== "tray") {
      throw new Error(`${label}.gridfinityType is invalid`);
    }
    for (const key of ["gridfinityLip", "gridfinityMagnets", "gridfinityHalfGrid", "gridfinityHalfAtEdge", "gridfinityLargePlate", "gridfinitySwallowtail", "gridfinitySwallowtailCorners", "gridfinityTrayRim", "gridfinityLipStoppers", "gridfinityClipNotches", "gridfinityHalfCells", "gridfinityPuzzle", "gridfinityLabelBack", "gridfinityLabelFront", "gridfinityLabelLeft", "gridfinityLabelRight", "gridfinityLabelSwap", "gridfinityLabelCatch", "gridfinityScoopBack", "gridfinityScoopFront", "gridfinityScoopLeft", "gridfinityScoopRight", "gridfinityOpenBack", "gridfinityOpenFront", "gridfinityOpenLeft", "gridfinityOpenRight", "gridfinityOverhangSolid", "gridfinityOverhangLipOnGrid"] as const) {
      if (definition[key] !== undefined && typeof definition[key] !== "boolean") throw new Error(`${label}.${key} must be true or false`);
    }
    for (const key of ["gridfinityMagnetDiameter", "gridfinityMagnetHeight", "gridfinityMagnetGap", "gridfinityLabelBackWidth", "gridfinityClipCount", "gridfinityPuzzleFit", "gridfinityLabelCatchShelf", "gridfinityLabelCatchWall", "gridfinityLabelBackLength", "gridfinityLabelBackOffset", "gridfinityLabelFrontWidth", "gridfinityLabelFrontLength", "gridfinityLabelFrontOffset", "gridfinityLabelLeftWidth", "gridfinityLabelLeftLength", "gridfinityLabelLeftOffset", "gridfinityLabelRightWidth", "gridfinityLabelRightLength", "gridfinityLabelRightOffset", "gridfinityLabelCornerSize", "gridfinityLabelTextSize", "gridfinityLabelWedgeAngle", "gridfinityLabelWedgePullBack", "gridfinityLabelWedgePullFront", "gridfinityLabelWedgePullLeft", "gridfinityLabelWedgePullRight", "gridfinityLabelOutsideLengthBack", "gridfinityLabelOutsideLengthFront", "gridfinityLabelOutsideLengthLeft", "gridfinityLabelOutsideLengthRight", "gridfinityLabelOutsideWidthBack", "gridfinityLabelOutsideWidthFront", "gridfinityLabelOutsideWidthLeft", "gridfinityLabelOutsideWidthRight", "gridfinityOverhangBack", "gridfinityOverhangFront", "gridfinityOverhangLeft", "gridfinityOverhangRight", "gridfinityOverhangChamfer", "gridfinityScoopRadius", "gridfinityFloorHeight", "gridfinityLipChamfer", "gridfinityWallThickness", "gridfinityOpeningCornerSize", "gridfinityPaddingBack", "gridfinityPaddingFront", "gridfinityPaddingLeft", "gridfinityPaddingRight", "gridfinityCornerRadius", "gridfinityBinCornerRadius", "gridfinitySwallowtailClearance", "gridfinityCompartmentsX", "gridfinityCompartmentsZ", "gridfinityDividerThickness", "gridfinityDividerHeight"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      // Only an offset runs both ways along a wall, and a magnet's play goes below 0 for a press fit.
      if ((!key.endsWith("Offset") && key !== "gridfinityMagnetGap" && value < 0) || Math.abs(value) > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
    if (definition.gridfinityMagnetShape !== undefined && definition.gridfinityMagnetShape !== "round" && definition.gridfinityMagnetShape !== "hex") {
      throw new Error(`${label}.gridfinityMagnetShape is invalid`);
    }
    if (definition.gridfinityHalfAtEdgeX !== undefined && definition.gridfinityHalfAtEdgeX !== "left" && definition.gridfinityHalfAtEdgeX !== "right") {
      throw new Error(`${label}.gridfinityHalfAtEdgeX is invalid`);
    }
    if (definition.gridfinityHalfAtEdgeZ !== undefined && definition.gridfinityHalfAtEdgeZ !== "back" && definition.gridfinityHalfAtEdgeZ !== "front") {
      throw new Error(`${label}.gridfinityHalfAtEdgeZ is invalid`);
    }
    if (definition.gridfinityLabelCorner !== undefined && definition.gridfinityLabelCorner !== "round" && definition.gridfinityLabelCorner !== "chamfer") {
      throw new Error(`${label}.gridfinityLabelCorner is invalid`);
    }
    for (const key of Object.values(GRIDFINITY_LABEL_OUTSIDE_KEYS)) {
      if (definition[key] !== undefined && normalizeGridfinityLabelOutside(definition[key]) === undefined) throw new Error(`${label}.${key} is invalid`);
    }
    // The letters on the shelves (#1308): a text as long as a text shape's, in a built-in font or a font of one's own, whose letters the design brings along.
    for (const key of Object.values(GRIDFINITY_LABEL_TEXT_KEYS)) {
      if (definition[key] !== undefined && (typeof definition[key] !== "string" || definition[key].length > MAX_GRIDFINITY_LABEL_TEXT_LENGTH)) throw new Error(`${label}.${key} must be a string of at most ${MAX_GRIDFINITY_LABEL_TEXT_LENGTH} characters`);
    }
    if (definition.gridfinityLabelFont !== undefined && !GRIDFINITY_LABEL_FONTS.includes(definition.gridfinityLabelFont as string) && !isCustomFontId(definition.gridfinityLabelFont)) {
      throw new Error(`${label}.gridfinityLabelFont is invalid`);
    }
    if (definition.gridfinityLabelColor !== undefined && (typeof definition.gridfinityLabelColor !== "string" || !/^#[0-9a-f]{6}$/i.test(definition.gridfinityLabelColor))) {
      throw new Error(`${label}.gridfinityLabelColor must be a colour as #rrggbb`);
    }
    if (definition.gridfinityOpeningCorner !== undefined && definition.gridfinityOpeningCorner !== "round" && definition.gridfinityOpeningCorner !== "chamfer") {
      throw new Error(`${label}.gridfinityOpeningCorner is invalid`);
    }
    for (const key of ["gridfinityDividerPositionsX", "gridfinityDividerPositionsZ"] as const) {
      if (definition[key] === undefined) continue;
      if (!Array.isArray(definition[key])) throw new Error(`${label}.${key} must be an array`);
      const positions = definition[key] as unknown[];
      if (positions.length > 64) throw new Error(`${label}.${key} has an unsupported number of dividers`);
      positions.forEach((raw, index) => {
        const position = finiteNumber(raw, `${label}.${key}[${index}]`);
        if (position < 0 || position > 1e6) throw new Error(`${label}.${key}[${index}] is outside the supported range`);
      });
    }
    if (definition.gridfinityCompartmentLabels !== undefined) {
      if (!Array.isArray(definition.gridfinityCompartmentLabels)) throw new Error(`${label}.gridfinityCompartmentLabels must be an array`);
      const labels = definition.gridfinityCompartmentLabels as unknown[];
      if (labels.length > 576) throw new Error(`${label}.gridfinityCompartmentLabels has an unsupported number of labels`);
      labels.forEach((raw, index) => {
        const entryLabel = `${label}.gridfinityCompartmentLabels[${index}]`;
        const entry = objectRecord(raw, entryLabel);
        for (const key of ["column", "row"] as const) {
          const value = finiteNumber(entry[key], `${entryLabel}.${key}`);
          if (value < 0 || value > 1e6) throw new Error(`${entryLabel}.${key} is outside the supported range`);
        }
        if (entry.side !== "back" && entry.side !== "front" && entry.side !== "left" && entry.side !== "right") throw new Error(`${entryLabel}.side is invalid`);
        for (const key of ["length", "width"] as const) {
          if (entry[key] === undefined) continue;
          const value = finiteNumber(entry[key], `${entryLabel}.${key}`);
          if (value < 0 || value > 1e6) throw new Error(`${entryLabel}.${key} is outside the supported range`);
        }
        if (entry.align !== undefined && entry.align !== "start" && entry.align !== "middle" && entry.align !== "end") throw new Error(`${entryLabel}.align is invalid`);
        if (entry.text !== undefined && (typeof entry.text !== "string" || entry.text.length > MAX_GRIDFINITY_LABEL_TEXT_LENGTH)) throw new Error(`${entryLabel}.text must be a string of at most ${MAX_GRIDFINITY_LABEL_TEXT_LENGTH} characters`);
      });
    }
    if (definition.gridfinityCompartmentSplits !== undefined) {
      if (!Array.isArray(definition.gridfinityCompartmentSplits)) throw new Error(`${label}.gridfinityCompartmentSplits must be an array`);
      const splits = definition.gridfinityCompartmentSplits as unknown[];
      if (splits.length > 576) throw new Error(`${label}.gridfinityCompartmentSplits has an unsupported number of entries`);
      splits.forEach((raw, index) => {
        const entryLabel = `${label}.gridfinityCompartmentSplits[${index}]`;
        const entry = objectRecord(raw, entryLabel);
        for (const key of ["column", "row"] as const) {
          const value = finiteNumber(entry[key], `${entryLabel}.${key}`);
          if (value < 0 || value > 1e6) throw new Error(`${entryLabel}.${key} is outside the supported range`);
        }
        for (const key of ["x", "z"] as const) {
          if (entry[key] === undefined) continue;
          const value = finiteNumber(entry[key], `${entryLabel}.${key}`);
          if (value < 0 || value > 1e6) throw new Error(`${entryLabel}.${key} is outside the supported range`);
        }
        for (const key of ["positionsX", "positionsZ"] as const) {
          if (entry[key] === undefined) continue;
          if (!Array.isArray(entry[key])) throw new Error(`${entryLabel}.${key} must be an array`);
          const positions = entry[key] as unknown[];
          if (positions.length > 64) throw new Error(`${entryLabel}.${key} has an unsupported number of walls`);
          positions.forEach((raw, index) => {
            const position = finiteNumber(raw, `${entryLabel}.${key}[${index}]`);
            if (position < 0 || position > 1e6) throw new Error(`${entryLabel}.${key}[${index}] is outside the supported range`);
          });
        }
      });
    }
    if (definition.gridfinityPuzzleSides !== undefined) {
      const sides = definition.gridfinityPuzzleSides;
      if (!Array.isArray(sides) || sides.length > 4 || sides.some((side) => side !== "back" && side !== "front" && side !== "left" && side !== "right") || new Set(sides).size !== sides.length) {
        throw new Error(`${label}.gridfinityPuzzleSides must list back, front, left or right at most once each`);
      }
    }
    if (definition.gridfinityStrip !== undefined) {
      const strip = definition.gridfinityStrip;
      if (!strip || typeof strip !== "object" || Array.isArray(strip) || Object.entries(strip).some(([side, places]) => !["back", "front", "left", "right"].includes(side) || !Array.isArray(places) || places.length > 64 || places.some((place) => typeof place !== "number" || !Number.isFinite(place) || Math.abs(place) > 1e6))) {
        throw new Error(`${label}.gridfinityStrip must give back, front, left or right each a list of at most 64 places`);
      }
    }
    if (definition.gridfinityOpenings !== undefined) {
      if (!Array.isArray(definition.gridfinityOpenings)) throw new Error(`${label}.gridfinityOpenings must be an array`);
      const openings = definition.gridfinityOpenings as unknown[];
      if (openings.length > 4) throw new Error(`${label}.gridfinityOpenings has an unsupported number of openings`);
      const sides = new Set<unknown>();
      openings.forEach((raw, index) => {
        const entryLabel = `${label}.gridfinityOpenings[${index}]`;
        const entry = objectRecord(raw, entryLabel);
        if (entry.side !== "back" && entry.side !== "front" && entry.side !== "left" && entry.side !== "right") throw new Error(`${entryLabel}.side is invalid`);
        if (sides.has(entry.side)) throw new Error(`${entryLabel}.side is given twice`);
        sides.add(entry.side);
        for (const key of ["depth", "width", "distance"] as const) {
          if (entry[key] === undefined) continue;
          const value = finiteNumber(entry[key], `${entryLabel}.${key}`);
          if (value < 0 || value > 1e6) throw new Error(`${entryLabel}.${key} is outside the supported range`);
        }
        if (entry.align !== undefined && entry.align !== "start" && entry.align !== "middle" && entry.align !== "end") throw new Error(`${entryLabel}.align is invalid`);
      });
    }
    if (definition.gridfinityOutline !== undefined) {
      if (!Array.isArray(definition.gridfinityOutline)) throw new Error(`${label}.gridfinityOutline must be an array`);
      const outline = definition.gridfinityOutline as unknown[];
      if (outline.length > MAX_GRIDFINITY_OUTLINE_POINTS) throw new Error(`${label}.gridfinityOutline has too many points`);
      const points = outline.map((raw, index) => {
        const entryLabel = `${label}.gridfinityOutline[${index}]`;
        const entry = objectRecord(raw, entryLabel);
        return { x: finiteNumber(entry.x, `${entryLabel}.x`), y: finiteNumber(entry.z, `${entryLabel}.z`) };
      });
      if (findSketchOutlineIntersection([points])) throw new Error(`${label}.gridfinityOutline crosses itself`);
    }
  }
  if (kind === "hinge") {
    // Lenient on purpose: the geometry clamps the values itself; only nonsense is refused.
    for (const key of ["hingeKnuckles", "hingeKnuckleWidth", "hingeConeSize", "hingeSnapGrip", "hingePinDiameter", "hingeLeafThickness", "hingeClearance", "hingeAngle", "hingeScrewHoles", "hingeScrewDiameter", "hingeScrewSpacing", "hingeScrewAcross", "hingeCornerRadius", "hingeNutWidth"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      // The opening angle may fold the leaf down below lying flat (#1259).
      if ((key !== "hingeAngle" && value < 0) || Math.abs(value) > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
    for (const key of ["hingeTeardrop", "hingePinTight", "hingePinless", "hingeScrewCountersink"] as const) {
      if (definition[key] !== undefined && typeof definition[key] !== "boolean") throw new Error(`${label}.${key} must be true or false`);
    }
    // A style or screw head it does not know reads as the default (lib/hingeGeometry), so only what is no name is refused (Antigravity round 38).
    for (const key of ["hingeStyle", "hingeLeafStyle", "hingeScrewHead"] as const) {
      if (definition[key] !== undefined && definition[key] !== null && typeof definition[key] !== "string") throw new Error(`${label}.${key} must be a name`);
    }
  }
  if (kind === "pulley" || kind === "hirth" || kind === "gear") {
    // The centre hole's form (lib/shaftBore) and a Hirth joint's or pulley's teeth are brought within their limits, and a form it
    // does not know reads as round, when the body is built; so only a value of the wrong type is refused (Antigravity round 38).
    // Null reads as not set (a number that was NaN is written as null). A gear's teeth and hole are checked above.
    const numbers = kind === "gear" ? (["boreFlat", "boreTeeth", "boreKeyWidth", "boreClearance", "boreRotation"] as const) : (["teeth", "toothSize", "centerHoleSize", "boreFlat", "boreTeeth", "boreKeyWidth", "boreClearance", "boreRotation", "hirthSteepFlank"] as const);
    for (const key of numbers) {
      if (definition[key] !== undefined && definition[key] !== null) finiteNumber(definition[key], `${label}.${key}`);
    }
    if (definition.boreForm !== undefined && definition.boreForm !== null && typeof definition.boreForm !== "string") throw new Error(`${label}.boreForm must be a name`);
    if (definition.hirthReverse !== undefined && definition.hirthReverse !== null && typeof definition.hirthReverse !== "boolean") {
      throw new Error(`${label}.hirthReverse must be true or false`);
    }
  }
  if (kind === "torus" && definition.torusTubeRatio !== undefined) {
    // Up to 1, not 0.5: a design from before #981 carries its height as the tube, and that may have been taller than the hole allowed.
    const ratio = finiteNumber(definition.torusTubeRatio, `${label}.torusTubeRatio`);
    if (ratio <= 0 || ratio > 1) throw new Error(`${label}.torusTubeRatio is outside the supported range`);
  }
  if (kind === "torus" && definition.torusAngle !== undefined) {
    const angle = finiteNumber(definition.torusAngle, `${label}.torusAngle`);
    if (angle < 1 || angle > 360) throw new Error(`${label}.torusAngle is outside the supported range`);
  }
  if (kind === "cylinder" && definition.cylinderAngle !== undefined) {
    const angle = finiteNumber(definition.cylinderAngle, `${label}.cylinderAngle`);
    if (angle < 1 || angle > 360) throw new Error(`${label}.cylinderAngle is outside the supported range`);
  }
  if ((kind === "box" || kind === "roundedBox") && definition.boxFrame !== undefined && typeof definition.boxFrame !== "boolean") {
    throw new Error(`${label}.boxFrame must be true or false`);
  }
  for (const field of ["boxFrameEven", "boxFrameInnerOwn", "boxFrameInnerEach"] as const) {
    if ((kind === "box" || kind === "roundedBox") && definition[field] !== undefined && typeof definition[field] !== "boolean") {
      throw new Error(`${label}.${field} must be true or false`);
    }
  }
  for (const field of ["boxFrameX", "boxFrameY", "boxFrameZ", "boxFrameInnerRadius", "boxFrameInnerTop", "boxFrameInnerFront", "boxFrameInnerSide"] as const) {
    if ((kind === "box" || kind === "roundedBox") && definition[field] !== undefined && finiteNumber(definition[field], `${label}.${field}`) < 0) {
      throw new Error(`${label}.${field} must not be below 0`);
    }
  }
  if (kind === "torus" && definition.torusRingAngle !== undefined) {
    const angle = finiteNumber(definition.torusRingAngle, `${label}.torusRingAngle`);
    if (angle < 1 || angle > 360) throw new Error(`${label}.torusRingAngle is outside the supported range`);
  }
  if (kind === "torus" && definition.torusWall !== undefined && finiteNumber(definition.torusWall, `${label}.torusWall`) < 0) {
    throw new Error(`${label}.torusWall must not be below 0`);
  }
  if (kind === "torus" && definition.torusHollow !== undefined && typeof definition.torusHollow !== "boolean") {
    throw new Error(`${label}.torusHollow must be true or false`);
  }
  // A cove's radius (lib/coveGeometry): any size above 0; one the sides do not allow is brought within them when the body is built.
  if (kind === "cove" && definition.coveRadius !== undefined && finiteNumber(definition.coveRadius, `${label}.coveRadius`) <= 0) {
    throw new Error(`${label}.coveRadius must be above 0`);
  }
  if (kind === "cove" && definition.coveLand !== undefined && finiteNumber(definition.coveLand, `${label}.coveLand`) < 0) {
    throw new Error(`${label}.coveLand must not be below 0`);
  }
  if (kind === "pulley") {
    // A pulley (lib/pulleyGeometry): its numbers are brought within their limits, and a groove or bearing it does not
    // know reads as the default, when it is built; so only a value of the wrong type is refused: a setting that is no
    // number, a switch that is no boolean, a groove or bearing that is no name (Antigravity round 37). Null reads as
    // not set, as the pulley reads it (a number that was NaN is written as null).
    for (const key of PULLEY_NUMBER_KEYS) {
      if (definition[key] !== undefined && definition[key] !== null) finiteNumber(definition[key], `${label}.${key}`);
    }
    if (definition.pulleyThrustRing !== undefined && definition.pulleyThrustRing !== null && typeof definition.pulleyThrustRing !== "boolean") {
      throw new Error(`${label}.pulleyThrustRing must be a boolean`);
    }
    if (definition.pulleyV2 !== undefined && definition.pulleyV2 !== null && typeof definition.pulleyV2 !== "boolean") throw new Error(`${label}.pulleyV2 must be true or false`);
    for (const key of ["pulleyGroove", "pulleyBearing"] as const) {
      if (definition[key] !== undefined && definition[key] !== null && typeof definition[key] !== "string") throw new Error(`${label}.${key} must be a name`);
    }
  }
  if (kind === "egg") {
    // Lenient on purpose: eggPlan clamps the values itself, and an unknown kind of halves reads as a whole egg; only nonsense is refused.
    for (const key of ["eggWidth", "eggHeight", "eggWidest", "eggBase", "eggHole", "eggWall", "eggGap", "eggNeck", "eggPitch", "eggBead", "eggOpenWallCell", "eggOpenWallWeb", "eggOpenWallSeed", "eggTeeth", "eggToothHeight", "eggCrackAt", "eggCrackWidth", "eggCrackDepth"] as const) {
      if (definition[key] !== undefined && definition[key] !== null) finiteNumber(definition[key], `${label}.${key}`);
    }
    if (definition.eggParts !== undefined && definition.eggParts !== null && typeof definition.eggParts !== "string") throw new Error(`${label}.eggParts must be a name`);
    if (definition.eggPointedCeiling !== undefined && definition.eggPointedCeiling !== null && typeof definition.eggPointedCeiling !== "boolean") throw new Error(`${label}.eggPointedCeiling must be true or false`);
    if (definition.eggOpenWall !== undefined && definition.eggOpenWall !== null && typeof definition.eggOpenWall !== "boolean") throw new Error(`${label}.eggOpenWall must be true or false`);
    if (definition.eggOpenWallSupportFree !== undefined && definition.eggOpenWallSupportFree !== null && typeof definition.eggOpenWallSupportFree !== "boolean") throw new Error(`${label}.eggOpenWallSupportFree must be true or false`);
    if (definition.eggV2 !== undefined && typeof definition.eggV2 !== "boolean") throw new Error(`${label}.eggV2 must be true or false`);
  }
  if (kind === "bearing") {
    for (const key of BEARING_NUMBER_KEYS) {
      if (definition[key] !== undefined && definition[key] !== null) finiteNumber(definition[key], `${label}.${key}`);
    }
    if (definition.bearingV2 !== undefined && definition.bearingV2 !== null && typeof definition.bearingV2 !== "boolean") throw new Error(`${label}.bearingV2 must be true or false`);
  }
  if (kind === "corrugatedSheet") {
    // Its measures too are brought within what the section takes when it is built (lib/corrugatedSheet).
    if (definition.corrugatedType !== undefined && definition.corrugatedType !== null && typeof definition.corrugatedType !== "string") throw new Error(`${label}.corrugatedType must be a name`);
    for (const key of ["corrugatedThickness", "corrugatedPitch"] as const) {
      if (definition[key] !== undefined && finiteNumber(definition[key], `${label}.${key}`) < 0) throw new Error(`${label}.${key} must not be below 0`);
    }
  }
  if (kind === "gemstone") {
    if (definition.gemCut !== undefined && definition.gemCut !== null && typeof definition.gemCut !== "string") throw new Error(`${label}.gemCut must be a name`);
    for (const key of ["gemTable", "gemCrown", "gemGirdle"] as const) {
      if (definition[key] !== undefined && finiteNumber(definition[key], `${label}.${key}`) < 0) throw new Error(`${label}.${key} must not be below 0`);
    }
    if (definition.gemFlatBack !== undefined && definition.gemFlatBack !== null && typeof definition.gemFlatBack !== "boolean") throw new Error(`${label}.gemFlatBack must be true or false`);
  }
  if (kind === "profileBar") {
    // A profile bar (lib/profileBar): its measures are brought within what the section takes when it is built; only nonsense is refused.
    if (definition.profileBarType !== undefined && definition.profileBarType !== null && typeof definition.profileBarType !== "string") throw new Error(`${label}.profileBarType must be a name`);
    if (definition.profileBarDouble !== undefined && definition.profileBarDouble !== null && typeof definition.profileBarDouble !== "boolean") throw new Error(`${label}.profileBarDouble must be true or false`);
    if (definition.profileBarFill !== undefined && definition.profileBarFill !== null) {
      // The fill of a slotted bar (lib/profileBarFill): the bar's section and the play; the measures are brought within limits when it is built.
      const fill = objectRecord(definition.profileBarFill, `${label}.profileBarFill`);
      if (fill.of !== undefined && (typeof fill.of !== "string" || !fill.of)) throw new Error(`${label}.profileBarFill.of must be the bar's id`);
      const play = finiteNumber(fill.play, `${label}.profileBarFill.play`);
      if (play < 0 || play > 5) throw new Error(`${label}.profileBarFill.play is outside the supported range`);
      if (fill.snap !== undefined) {
        const snap = finiteNumber(fill.snap, `${label}.profileBarFill.snap`);
        if (snap < 0 || snap > 5) throw new Error(`${label}.profileBarFill.snap is outside the supported range`);
      }
      const bar = objectRecord(fill.bar, `${label}.profileBarFill.bar`);
      for (const key of ["width", "height", "web", "flange", "slot"] as const) {
        if (finiteNumber(bar[key], `${label}.profileBarFill.bar.${key}`) <= 0) throw new Error(`${label}.profileBarFill.bar.${key} must be above 0`);
      }
      if (bar.double !== undefined && typeof bar.double !== "boolean") throw new Error(`${label}.profileBarFill.bar.double must be true or false`);
      if (definition.profileBarType !== "insert") throw new Error(`${label}.profileBarFill needs profileBarType insert`);
    }
    for (const key of ["profileBarWeb", "profileBarFlange", "profileBarRadius", "profileBarSlot", "profileBarBore", "profileBarClearance"] as const) {
      if (definition[key] !== undefined && finiteNumber(definition[key], `${label}.${key}`) < 0) throw new Error(`${label}.${key} must not be below 0`);
    }
  }
  if (kind === "vesaPlate") {
    // A VESA plate (lib/vesaPlate): the pattern is 75 or 100 (anything else reads as 75), the hole and the corner are brought within their limits when it is built; only what is no number or is out of sense is refused.
    if (definition.vesaSpacing !== undefined && finiteNumber(definition.vesaSpacing, `${label}.vesaSpacing`) <= 0) throw new Error(`${label}.vesaSpacing must be above 0`);
    if (definition.vesaHole !== undefined && finiteNumber(definition.vesaHole, `${label}.vesaHole`) <= 0) throw new Error(`${label}.vesaHole must be above 0`);
    if (definition.vesaCorner !== undefined && finiteNumber(definition.vesaCorner, `${label}.vesaCorner`) < 0) throw new Error(`${label}.vesaCorner must not be below 0`);
  }
  if (kind === "windowFrame") {
    // A window frame (lib/windowFrameGeometry): counts and widths are brought within their limits when it is built; only what is no positive number is refused.
    for (const key of ["windowFrameColumns", "windowFrameRows", "windowFrameBorder", "windowFrameDivider"] as const) {
      if (definition[key] !== undefined && finiteNumber(definition[key], `${label}.${key}`) <= 0) throw new Error(`${label}.${key} must be above 0`);
    }
  }
  if (kind === "cagedLadder") {
    // A caged ladder (lib/cagedLadder): its numbers are brought within their limits when it is built; only what is no number at all, or below 0, is refused.
    for (const key of CAGED_LADDER_KEYS) {
      if (definition[key] === undefined) continue;
      if (key === "ladderCage") {
        if (typeof definition[key] !== "boolean") throw new Error(`${label}.${key} must be a boolean`);
      } else if (finiteNumber(definition[key], `${label}.${key}`) < 0) throw new Error(`${label}.${key} must not be below 0`);
    }
  }
  if (kind === "houseRoof") {
    // A house roof (lib/houseRoof): its pitches follow its box and may lie beyond what the panel takes; only what is no number at all, or below 0, and a type it does not know are refused.
    for (const key of HOUSE_ROOF_KEYS) {
      const value = definition[key];
      if (value === undefined) continue;
      if (key === "houseRoofType") {
        if (!HOUSE_ROOF_TYPES.includes(value as never)) throw new Error(`${label}.${key} must be one of ${HOUSE_ROOF_TYPES.join(", ")}`);
      } else if (finiteNumber(value, `${label}.${key}`) < 0) throw new Error(`${label}.${key} must not be below 0`);
    }
  }
  if (kind === "entryStairs") {
    // Entry stairs (lib/entryStairs): the numbers are brought within their limits when they are built; only what is no number at all, or below 0, and a style or railing it does not know are refused.
    for (const key of ENTRY_STAIRS_KEYS) {
      const value = definition[key];
      if (value === undefined) continue;
      if (key === "stairsStyle") {
        if (!ENTRY_STAIRS_STYLES.includes(value as never)) throw new Error(`${label}.${key} must be one of ${ENTRY_STAIRS_STYLES.join(", ")}`);
      } else if (key === "stairsRailing") {
        if (!ENTRY_STAIRS_RAILINGS.includes(value as never)) throw new Error(`${label}.${key} must be one of ${ENTRY_STAIRS_RAILINGS.join(", ")}`);
      } else if (finiteNumber(value, `${label}.${key}`) < 0) throw new Error(`${label}.${key} must not be below 0`);
    }
  }
  if (kind === "marbleTrack") {
    // A marble track (lib/marbleTrack): the numbers are brought within their limits when it is built; only what is no number at all, or below 0, a switch that is no boolean and a choice it does not know are refused.
    for (const key of MARBLE_TRACK_KEYS) {
      const value = definition[key];
      if (value === undefined) continue;
      if (isMarbleTrackChoice(key)) {
        if (!(MARBLE_TRACK_CHOICES[key] as readonly unknown[]).includes(value)) throw new Error(`${label}.${key} must be one of ${MARBLE_TRACK_CHOICES[key].join(", ")}`);
      } else if (key === "marbleTrackSolid") {
        if (typeof value !== "boolean") throw new Error(`${label}.${key} must be true or false`);
      } else if (finiteNumber(value, `${label}.${key}`) < 0) throw new Error(`${label}.${key} must not be below 0`);
    }
  }
  if (kind === "latticeTower") {
    // A lattice tower part (lib/latticeTower): the numbers are brought within their limits when it is built; only what is no number at all, or below 0, and a choice it does not know are refused.
    for (const key of LATTICE_TOWER_KEYS) {
      const value = definition[key];
      if (value === undefined) continue;
      if (isLatticeTowerChoice(key)) {
        if (!(LATTICE_TOWER_CHOICES[key] as readonly unknown[]).includes(value)) throw new Error(`${label}.${key} must be one of ${LATTICE_TOWER_CHOICES[key].join(", ")}`);
      } else if (finiteNumber(value, `${label}.${key}`) < 0) throw new Error(`${label}.${key} must not be below 0`);
    }
  }
  if (kind === "tyre" || kind === "rim") {
    // A tyre or a rim (lib/modelWheel, Discussion #2875): the numbers are brought within their limits when it is built. Only what
    // is no number at all, or below 0 where a measure cannot be, a switch that is no boolean, a line that is no text and a
    // choice it does not know are refused. A setting of the other shape of the two is carried along unread.
    for (const key of wheelKeysOf(kind)) {
      const value = definition[key];
      if (value === undefined) continue;
      if (isWheelChoice(key)) {
        if (!(WHEEL_CHOICES[key] as readonly unknown[]).includes(value)) throw new Error(`${label}.${key} must be one of ${WHEEL_CHOICES[key].join(", ")}`);
      } else if (isWheelSwitch(key)) {
        if (typeof value !== "boolean") throw new Error(`${label}.${key} must be a boolean`);
      } else if (isWheelText(key)) {
        if (typeof value !== "string") throw new Error(`${label}.${key} must be a string`);
      } else if (finiteNumber(value, `${label}.${key}`) < 0 && !WHEEL_SIGNED_KEYS.has(key)) throw new Error(`${label}.${key} must not be below 0`);
    }
  }
  if (kind === "panelScale") {
    // A panel scale (lib/panelScale, Discussion #2731): numbers are brought within limits when built; panelScaleFrom/To may be negative, other numbers must not be below 0.
    for (const key of PANEL_SCALE_KEYS) {
      const value = definition[key];
      if (value === undefined) continue;
      if (isPanelScaleChoice(key)) {
        if (!(PANEL_SCALE_CHOICES[key] as readonly unknown[]).includes(value)) throw new Error(`${label}.${key} must be one of ${PANEL_SCALE_CHOICES[key].join(", ")}`);
      } else if (isPanelScaleSwitch(key)) {
        if (typeof value !== "boolean") throw new Error(`${label}.${key} must be a boolean`);
      } else if (isPanelScaleText(key)) {
        if (typeof value !== "string") throw new Error(`${label}.${key} must be a text`);
      } else {
        const parsed = finiteNumber(value, `${label}.${key}`);
        if (!PANEL_SCALE_SIGNED_KEYS.has(key) && parsed < 0) throw new Error(`${label}.${key} must not be below 0`);
      }
    }
  }
  if (kind === "gratingPlatform") {
    // A grating platform (lib/gratingPlatform): the numbers are brought within their limits when it is built; only what is no number at all, or below 0, a switch that is no boolean and a choice it does not know are refused.
    const choices: Record<string, readonly string[]> = { platformGrating: GRATING_PLATFORM_GRATINGS, platformBarsAlong: GRATING_PLATFORM_BARS_ALONG, platformOpening: GRATING_PLATFORM_OPENINGS };
    for (const key of GRATING_PLATFORM_KEYS) {
      const value = definition[key];
      if (value === undefined) continue;
      if (choices[key]) {
        if (!choices[key].includes(value as never)) throw new Error(`${label}.${key} must be one of ${choices[key].join(", ")}`);
      } else if ((GRATING_PLATFORM_SWITCHES as readonly string[]).includes(key)) {
        if (typeof value !== "boolean") throw new Error(`${label}.${key} must be a boolean`);
      } else if (finiteNumber(value, `${label}.${key}`) < 0) throw new Error(`${label}.${key} must not be below 0`);
    }
    if (definition.platformV2 !== undefined && typeof definition.platformV2 !== "boolean") {
      throw new Error(`${label}.platformV2 must be true or false`);
    }
  }
  if (kind === "brick") {
    // A building brick (lib/brick): the numbers are brought within their limits when it is built; what is no number, a
    // play outside its limits or a count below 1, a hollow that is no boolean and a type, studs or scale it does not know are refused.
    const choices: Record<string, readonly string[]> = { brickType: BRICK_ALL_TYPES, brickStuds: BRICK_STUDS, brickScale: BRICK_SCALE_CHOICES };
    for (const key of BRICK_KEYS) {
      const value = definition[key];
      if (value === undefined) continue;
      if (choices[key]) {
        if (!choices[key].includes(value as never)) throw new Error(`${label}.${key} must be one of ${choices[key].join(", ")}`);
      } else if (key === "brickHollow") {
        if (typeof value !== "boolean") throw new Error(`${label}.${key} must be a boolean`);
      } else {
        const number = finiteNumber(value, `${label}.${key}`);
        const limits = BRICK_LIMITS[key as BrickNumberKey];
        if (key === "brickPlay" ? number < limits.min || number > limits.max : number < 1) throw new Error(`${label}.${key} must be ${key === "brickPlay" ? `between ${limits.min} and ${limits.max}` : "at least 1"}`);
      }
    }
    // The free scale's distance between studs is brought within its limits when the brick is built.
    if (definition.brickPitch !== undefined && finiteNumber(definition.brickPitch, `${label}.brickPitch`) <= 0) throw new Error(`${label}.brickPitch must be above 0`);
    // A gear's turned cross hole (lib/shaftBore), as on the other gears; null reads as not set.
    if (definition.boreRotation !== undefined && definition.boreRotation !== null) finiteNumber(definition.boreRotation, `${label}.boreRotation`);
    // The own fits of the underside and its pins, within the limits of the fit, and the wall thickness within its own;
    // null reads as not set, so they follow brickPlay, or are the usual hole and wall.
    for (const [key, { min, max }] of [["brickPlayUnder", BRICK_LIMITS.brickPlay], ["brickPlayPins", BRICK_LIMITS.brickPlay], ["brickPlayBore", BRICK_LIMITS.brickPlay], ["brickWall", BRICK_WALL_LIMITS]] as const) {
      if (definition[key] === undefined || definition[key] === null) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < min || value > max) throw new Error(`${label}.${key} must be between ${min} and ${max}`);
    }
    if (definition.brickV2 !== undefined && typeof definition.brickV2 !== "boolean") {
      throw new Error(`${label}.brickV2 must be true or false`);
    }
  }
  if (kind === "braille") {
    for (const key of BRAILLE_KEYS) {
      const value = definition[key];
      if (value === undefined) continue;
      if (key === "brailleText") {
        if (typeof value !== "string") throw new Error(`${label}.brailleText must be a string`);
      } else if (key === "brailleGrade") {
        if (value !== "grade1" && value !== "grade2" && value !== "ascii") throw new Error(`${label}.brailleGrade must be "grade1", "grade2" or "ascii"`);
      } else if (key === "brailleCells") {
        if (typeof value !== "string" || !isValidBrailleCells(value)) {
          throw new Error(`${label}.brailleCells must be a string of 6-dot Unicode braille cells`);
        }
      } else if (key === "braillePlate") {
        if (typeof value !== "boolean") throw new Error(`${label}.braillePlate must be a boolean`);
      } else if (key === "braillePlateWidth" || key === "braillePlateDepth") {
        const number = finiteNumber(value, `${label}.${key}`);
        if (number < 0 || number > BRAILLE_PLATE_MAX_SIZE) {
          throw new Error(`${label}.${key} must be between 0 and ${BRAILLE_PLATE_MAX_SIZE}`);
        }
      } else {
        const number = finiteNumber(value, `${label}.${key}`);
        const limits = BRAILLE_LIMITS[key as BrailleNumberKey];
        if (number < limits.min || number > limits.max) {
          throw new Error(`${label}.${key} must be between ${limits.min} and ${limits.max}`);
        }
      }
    }
  }
  if (kind === "pipeClamp") {
    for (const key of ["pipeClampDiameter", "pipeClampWall", "pipeClampGap"] as const) {
      if (definition[key] !== undefined && finiteNumber(definition[key], `${label}.${key}`) <= 0) throw new Error(`${label}.${key} must be above 0`);
    }
    if (definition.pipeClampPlay !== undefined && finiteNumber(definition.pipeClampPlay, `${label}.pipeClampPlay`) < 0) {
      throw new Error(`${label}.pipeClampPlay must not be below 0`);
    }
    if (definition.pipeClampEarLength !== undefined && finiteNumber(definition.pipeClampEarLength, `${label}.pipeClampEarLength`) < 0) {
      throw new Error(`${label}.pipeClampEarLength must not be below 0`);
    }
    if (definition.pipeClampScrewSize !== undefined && (typeof definition.pipeClampScrewSize !== "string" || !["M3", "M4", "M5", "M6", "M8"].includes(definition.pipeClampScrewSize))) {
      throw new Error(`${label}.pipeClampScrewSize must be M3, M4, M5, M6 or M8`);
    }
    if (definition.pipeClampParts !== undefined && definition.pipeClampParts !== "onePiece" && definition.pipeClampParts !== "twoHalves" && definition.pipeClampParts !== "strap" && definition.pipeClampParts !== "pClip") {
      throw new Error(`${label}.pipeClampParts must be onePiece, twoHalves, strap or pClip`);
    }
    if (definition.pipeClampDiameter2 !== undefined && finiteNumber(definition.pipeClampDiameter2, `${label}.pipeClampDiameter2`) < 0) {
      throw new Error(`${label}.pipeClampDiameter2 must not be below 0`);
    }
    if (definition.pipeClampScrewRows !== undefined && finiteNumber(definition.pipeClampScrewRows, `${label}.pipeClampScrewRows`) < 1) {
      throw new Error(`${label}.pipeClampScrewRows must be at least 1`);
    }
    if (definition.pipeClampSinkHead !== undefined && typeof definition.pipeClampSinkHead !== "boolean") {
      throw new Error(`${label}.pipeClampSinkHead must be a boolean`);
    }
    if (definition.pipeClampNutPocket !== undefined && typeof definition.pipeClampNutPocket !== "boolean") {
      throw new Error(`${label}.pipeClampNutPocket must be a boolean`);
    }
    if (definition.pipeClampSingleEar !== undefined && typeof definition.pipeClampSingleEar !== "boolean") {
      throw new Error(`${label}.pipeClampSingleEar must be a boolean`);
    }
    if (definition.pipeClampSpacer !== undefined && typeof definition.pipeClampSpacer !== "boolean") {
      throw new Error(`${label}.pipeClampSpacer must be a boolean`);
    }
    if (definition.pipeClampSlots !== undefined && typeof definition.pipeClampSlots !== "boolean") {
      throw new Error(`${label}.pipeClampSlots must be a boolean`);
    }
    for (const key of ["pipeClampSpacerThickness", "pipeClampSlotWidth", "pipeClampSlotPitch", "pipeClampSlotDepth"] as const) {
      if (definition[key] !== undefined && finiteNumber(definition[key], `${label}.${key}`) <= 0) {
        throw new Error(`${label}.${key} must be above 0`);
      }
    }
  }
  if (kind === "archPart") {
    // Lenient on purpose: the generator brings every value within its limits itself (lib/archPartShape); only nonsense is refused.
    for (const key of ["archPartWidth", "archPartHeight", "archPartRelief", "archPartScale", "archPartPanes", "archPartArch", "archPartSmokeDia", "archPartBarWidth", "archPartRoofAngle", "archPartWall", "archPartClearance"]) {
      if (definition[key] === undefined) continue;
      if (Math.abs(finiteNumber(definition[key], `${label}.${key}`)) > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
    for (const key of ["archPartModel", "archPartText"]) {
      if (definition[key] !== undefined && (typeof definition[key] !== "string" || (definition[key] as string).length > 200)) throw new Error(`${label}.${key} must be a short text`);
    }
    if (definition.archPartPose !== undefined && definition.archPartPose !== "mount" && definition.archPartPose !== "print") throw new Error(`${label}.archPartPose must be mount or print`);
    for (const key of ["archPartOpenPanes", "archPartLightHole", "archPartHollow", "archPartPotUpright", "archPartBevel", "archPartCutout", "archPartSmoothTexture", "archPartTextBothSides"]) {
      if (definition[key] !== undefined && typeof definition[key] !== "boolean") throw new Error(`${label}.${key} must be true or false`);
    }
  }
  if (kind === "slot" && definition.slotEndRatio !== undefined) {
    const ratio = finiteNumber(definition.slotEndRatio, `${label}.slotEndRatio`);
    if (ratio <= 0 || ratio > 1) throw new Error(`${label}.slotEndRatio is outside the supported range`);
  }
  if (kind === "loft") {
    // Lenient on purpose: the geometry clamps the values itself; only nonsense is refused.
    for (const key of ["loftBottomWidth", "loftBottomDepth", "loftTopWidth", "loftTopDepth", "loftBottomCorner", "loftTopCorner", "loftBottomSides", "loftTopSides", "loftOffsetX", "loftOffsetZ", "loftWall", "loftTopWall", "loftBottomLip", "loftTopLip", "loftTwist", "loftTiltX", "loftTiltZ", "loftSmooth", "loftSegments"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (Math.abs(value) > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
    for (const key of ["loftBottomOutline", "loftTopOutline"] as const) {
      const value = definition[key];
      if (value !== undefined && value !== "round" && value !== "rectangle" && value !== "polygon") {
        throw new Error(`${label}.${key} must be round, rectangle or polygon`);
      }
    }
    // Sections between the ends (#1034): a list of plain sections; the geometry sorts and clamps them.
    if (definition.loftSections !== undefined) {
      if (!Array.isArray(definition.loftSections)) throw new Error(`${label}.loftSections must be a list`);
      definition.loftSections.forEach((section: unknown, index: number) => {
        const at = `${label}.loftSections[${index}]`;
        if (!section || typeof section !== "object") throw new Error(`${at} must be an object`);
        const entry = section as Record<string, unknown>;
        if (entry.outline !== "round" && entry.outline !== "rectangle" && entry.outline !== "polygon") throw new Error(`${at}.outline must be round, rectangle or polygon`);
        for (const key of ["at", "width", "depth", "corner", "sides", "offsetX", "offsetZ"]) {
          if (entry[key] === undefined && key !== "at" && key !== "width" && key !== "depth") continue;
          const value = finiteNumber(entry[key], `${at}.${key}`);
          if (Math.abs(value) > 1e6) throw new Error(`${at}.${key} is outside the supported range`);
        }
      });
    }
    if (definition.loftThrough !== undefined && definition.loftThrough !== "smooth" && definition.loftThrough !== "straight") {
      throw new Error(`${label}.loftThrough must be smooth or straight`);
    }
  }
  if (definition.insertFor !== undefined) {
    const link = definition.insertFor as { body?: unknown } | null;
    if (!link || typeof link !== "object" || Array.isArray(link) || typeof link.body !== "string" || !link.body) throw new Error(`${label}.insertFor.body must be an object id`);
  }
  if (definition.lidFor !== undefined) {
    const link = definition.lidFor as { body?: unknown; options?: unknown; parts?: unknown; rooms?: unknown } | null;
    if (!link || typeof link !== "object" || Array.isArray(link)) throw new Error(`${label}.lidFor must be an object`);
    if (typeof link.body !== "string" || !link.body) throw new Error(`${label}.lidFor.body must be an object id`);
    if (!link.options || typeof link.options !== "object" || Array.isArray(link.options)) throw new Error(`${label}.lidFor.options must be an object`);
    if (link.parts !== undefined && (!Array.isArray(link.parts) || link.parts.length > 16 || link.parts.some((id) => typeof id !== "string"))) throw new Error(`${label}.lidFor.parts must be a list of object ids`);
    if (link.rooms !== undefined && (!Array.isArray(link.rooms) || link.rooms.length > 256 || link.rooms.some((at) => !Array.isArray(at) || at.length !== 2 || !at.every((value) => typeof value === "number" && Number.isFinite(value))))) throw new Error(`${label}.lidFor.rooms must be a list of points`);
    const up = (link as { up?: unknown }).up;
    if (up !== undefined && (!Array.isArray(up) || up.length !== 3 || !up.every((value) => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 1))) throw new Error(`${label}.lidFor.up must be a direction`);
  }
  if (kind === "dovetail") {
    // Lenient on purpose: the geometry clamps the values itself; only nonsense is refused.
    for (const key of ["dovetailNeckWidth", "dovetailClearance"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < 0 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
  }
  if (kind === "skadis") {
    // Lenient as the dovetail's: the geometry clamps the room, the roundings and the holder itself; only nonsense is
    // refused. A design saved before them has none of them: sharp corners and edges and no holder, as it was.
    if (definition.skadisHookStyle !== undefined && !["standard", "j", "double", "fork", "shelf", "pins"].includes(definition.skadisHookStyle as string)) {
      throw new Error(`${label}.skadisHookStyle must be standard, j, double, fork, shelf or pins`);
    }
    for (const key of ["skadisClearance", "skadisFillet", "skadisRound", "skadisArm", "skadisArmThickness", "skadisTip", "skadisOpening", "skadisForkGap"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < 0 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
  }
  if (kind === "skadis") {
    // The bin, cup and board beside the hook; lenient the same way, the geometry clamps the values.
    if (definition.skadisPart !== undefined && !["hook", "bin", "cup", "board", "label", "rail", "railPeg", "openGrid", "openGridSnap", "openGridConnector", "tClip", "tClipSeat", "joiner", "edgeJoiner", "snapPeg"].includes(definition.skadisPart as string)) {
      throw new Error(`${label}.skadisPart must be hook, bin, cup, board, label, rail, railPeg, openGrid, openGridSnap, openGridConnector, tClip, tClipSeat, joiner, edgeJoiner or snapPeg`);
    }
    for (const key of ["skadisWall", "skadisFloor", "skadisCornerRadius", "skadisBoard", "skadisLabelWidth", "skadisLabelHeight", "skadisLabelThickness", "skadisNotchWidth", "skadisNotchDepth", "skadisSlotChamfer", "skadisSplitBed", "skadisScrewSpacing", "tClipSeatWall", "skadisScrewSize", "skadisPatternRib", "skadisDividersX", "skadisDividersZ", "skadisDividerThickness", "skadisDividerHeight", "skadisHookCount"] as const) {
      if (definition[key] === undefined) continue;
      const value = finiteNumber(definition[key], `${label}.${key}`);
      if (value < 0 || value > 1e6) throw new Error(`${label}.${key} is outside the supported range`);
    }
    // The board's open edges (Discussion #1427): a comma-separated list of left, right, top and bottom.
    // Read as normalizeSkadisOpenEdges reads it: words split at commas or spaces, any case; empty is a closed board.
    if (definition.skadisOpenEdges !== undefined && (typeof definition.skadisOpenEdges !== "string" || definition.skadisOpenEdges.split(/[\s,]+/).filter(Boolean).some((edge) => !["left", "right", "top", "bottom"].includes(edge.toLowerCase())))) {
      throw new Error(`${label}.skadisOpenEdges must list left, right, top or bottom, comma-separated`);
    }
    // The slot back's slots (Discussion #2844): round or eight-sided.
    if (definition.skadisRailSlot !== undefined && !["round", "octagon"].includes(definition.skadisRailSlot as string)) {
      throw new Error(`${label}.skadisRailSlot must be round or octagon`);
    }
    // The board's open pattern: solid, a diamond mesh, octagons or Voronoi cells.
    if (definition.skadisBoardPattern !== undefined && !["solid", "mesh", "octagon", "voronoi"].includes(definition.skadisBoardPattern as string)) {
      throw new Error(`${label}.skadisBoardPattern must be solid, mesh, octagon or voronoi`);
    }
    if (definition.skadisScrewHoles !== undefined && typeof definition.skadisScrewHoles !== "boolean") throw new Error(`${label}.skadisScrewHoles must be true or false`);
    // The label holder, the grip notches and the snap lock: a design saved before them has none, off as it was.
    for (const key of ["skadisLabel", "skadisNotchLeft", "skadisNotchFront", "skadisNotchRight", "skadisDividerInsert", "skadisHookEveryRow", "skadisSnapLock", "skadisPieceScrews", "skadisBoardHooks"] as const) {
      if (definition[key] !== undefined && typeof definition[key] !== "boolean") throw new Error(`${label}.${key} must be true or false`);
    }
    // The box's compartment widths (Discussion #3303): a design saved before them has none, its dividers evenly spaced.
    if (definition.skadisCompartmentWidths !== undefined && normalizeSkadisCompartmentWidths(definition.skadisCompartmentWidths) === null) {
      throw new Error(`${label}.skadisCompartmentWidths must be numbers above 0 split by spaces, at most ${MAX_SKADIS_DIVIDERS + 1}`);
    }
    // Hooks and pegs placed by hand on the back: a design saved before them places them itself, as it did.
    if (definition.skadisHookMarks !== undefined && normalizeSkadisHookMarks(definition.skadisHookMarks) === null) {
      throw new Error(`${label}.skadisHookMarks must be rows of H, P or - split by /, at most ${MAX_SKADIS_HOOK_MARK_ROWS} rows of ${MAX_SKADIS_HOOK_MARK_COLUMNS}`);
    }
  }
  if (kind === "honeycomb") {
    if (definition.honeycombCellSize !== undefined) {
      const honeycombCellSize = finiteNumber(definition.honeycombCellSize, `${label}.honeycombCellSize`);
      if (honeycombCellSize <= 0 || honeycombCellSize > 1e6) throw new Error(`${label}.honeycombCellSize is outside the supported range`);
    }
    if (definition.honeycombWallThickness !== undefined) {
      const honeycombWallThickness = finiteNumber(definition.honeycombWallThickness, `${label}.honeycombWallThickness`);
      if (honeycombWallThickness <= 0 || honeycombWallThickness > 1e6) throw new Error(`${label}.honeycombWallThickness is outside the supported range`);
    }
    if (definition.honeycombFrameWidth !== undefined) {
      const honeycombFrameWidth = finiteNumber(definition.honeycombFrameWidth, `${label}.honeycombFrameWidth`);
      if (honeycombFrameWidth < 0 || honeycombFrameWidth > 1e6) throw new Error(`${label}.honeycombFrameWidth is outside the supported range`);
    }
  }
  // A rotated bent tube is stored baked as a mesh but keeps its parameters,
  // so they are checked for either form.
  const parametricKind = definition.parametricSource && typeof definition.parametricSource === "object"
    ? (definition.parametricSource as Record<string, unknown>).kind
    : undefined;
  if (kind === "bentTube" || parametricKind === "bentTube") {
    validateBentTubeDefinition(definition, label);
  }
  if (kind === "tube" || kind === "ring" || parametricKind === "tube" || parametricKind === "ring") {
    if (definition.bentTubeProfile !== undefined && !BENT_TUBE_PROFILE_VALUES.has(definition.bentTubeProfile as string)) {
      throw new Error(`${label}.bentTubeProfile is invalid`);
    }
    // The opening keeps a regular profile, as on the bent tube: the inspector and the AI connection never offer a rectangle.
    if (definition.bentTubeInnerProfile !== undefined && definition.bentTubeInnerProfile !== "none" && !BENT_TUBE_INNER_PROFILE_VALUES.has(definition.bentTubeInnerProfile as string)) {
      throw new Error(`${label}.bentTubeInnerProfile is invalid`);
    }
    if (definition.washer !== undefined && typeof definition.washer !== "boolean") {
      throw new Error(`${label}.washer must be true or false`);
    }
    validateBellEndDefinition(definition, label);
  }
  if (kind === "port" && definition.portProfile !== undefined && !PORT_PROFILES.includes(definition.portProfile as PortProfile)) {
    throw new Error(`${label}.portProfile is not supported`);
  }
  if (kind === "port" && definition.portClearance !== undefined) {
    const portClearance = finiteNumber(definition.portClearance, `${label}.portClearance`);
    if (portClearance < 0 || portClearance > 2) throw new Error(`${label}.portClearance is outside the supported range`);
  }
  if (kind === "polygon" && definition.polygonFlat !== undefined && typeof definition.polygonFlat !== "boolean") {
    // A polygon with a flat side in front (Discussion #1787): on or off.
    throw new Error(`${label}.polygonFlat must be true or false`);
  }
  if ((kind === "port" || kind === "polygon") && definition.cornerFillet !== undefined) {
    const cornerFillet = finiteNumber(definition.cornerFillet, `${label}.cornerFillet`);
    if (cornerFillet < 0 || cornerFillet > 1e6) throw new Error(`${label}.cornerFillet is outside the supported range`);
  }
  if (kind === "roundedBox") {
    if (definition.cornerFillet !== undefined) {
      const cornerFillet = finiteNumber(definition.cornerFillet, `${label}.cornerFillet`);
      if (cornerFillet < 0 || cornerFillet > 1e6) throw new Error(`${label}.cornerFillet is outside the supported range`);
    }
    if (definition.topBottomFillet !== undefined) {
      const topBottomFillet = finiteNumber(definition.topBottomFillet, `${label}.topBottomFillet`);
      if (topBottomFillet < 0 || topBottomFillet > 1e6) throw new Error(`${label}.topBottomFillet is outside the supported range`);
    }
    if (definition.bottomFillet !== undefined) {
      const bottomFillet = finiteNumber(definition.bottomFillet, `${label}.bottomFillet`);
      if (bottomFillet < 0 || bottomFillet > 1e6) throw new Error(`${label}.bottomFillet is outside the supported range`);
    }
    if (definition.roundedBoxQuality !== undefined) {
      const roundedBoxQuality = finiteNumber(definition.roundedBoxQuality, `${label}.roundedBoxQuality`);
      if (!Number.isInteger(roundedBoxQuality) || roundedBoxQuality < 1 || roundedBoxQuality > 64) {
        throw new Error(`${label}.roundedBoxQuality is outside the supported range`);
      }
    }
  }
  return id;
}

function validateFeatureGraph(features: unknown, activeObjectIds: Set<string>) {
  if (!Array.isArray(features) || features.length > LYL_LIMITS.features) throw new Error("features is invalid or too large");
  const byId = new Map<string, Record<string, unknown>>();
  features.forEach((rawFeature, index) => {
    const feature = objectRecord(rawFeature, `features[${index}]`);
    const id = stringValue(feature.id, `features[${index}].id`);
    if (byId.has(id)) throw new Error(`Duplicate feature ID '${id}'`);
    const type = stringValue(feature.type, `features[${index}].type`);
    if (!FEATURE_TYPES.has(type)) throw new Error(`Unknown operation type '${type}'`);
    const output = stringValue(feature.outputObjectId, `features[${index}].outputObjectId`);
    if (!activeObjectIds.has(output)) throw new Error(`Feature '${id}' references missing output object '${output}'`);
    stringArray(feature.inputObjectIds, `features[${index}].inputObjectIds`).forEach((input) => {
      if (!activeObjectIds.has(input)) throw new Error(`Feature '${id}' references missing input object '${input}'`);
    });
    stringArray(feature.dependsOnFeatureIds, `features[${index}].dependsOnFeatureIds`);
    byId.set(id, feature);
  });
  byId.forEach((feature, id) => {
    (feature.dependsOnFeatureIds as string[]).forEach((dependency) => {
      if (!byId.has(dependency)) throw new Error(`Feature '${id}' references missing dependency '${dependency}'`);
    });
  });
  const visiting = new Set<string>();
  const visited = new Set<string>();
  for (const startId of byId.keys()) {
    if (visited.has(startId)) continue;
    const stack: Array<{ id: string; depIndex: number; deps: string[] }> = [
      { id: startId, depIndex: 0, deps: (byId.get(startId)?.dependsOnFeatureIds as string[] | undefined) ?? [] },
    ];
    visiting.add(startId);
    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      if (frame.depIndex < frame.deps.length) {
        const dep = frame.deps[frame.depIndex++];
        if (visiting.has(dep)) throw new Error(`Cyclic feature dependency detected at '${dep}'`);
        if (visited.has(dep)) continue;
        visiting.add(dep);
        stack.push({ id: dep, depIndex: 0, deps: (byId.get(dep)?.dependsOnFeatureIds as string[] | undefined) ?? [] });
      } else {
        visiting.delete(frame.id);
        visited.add(frame.id);
        stack.pop();
      }
    }
  }
}

/** Strokes read from a file of the package and found to be such; every undo state has the same objects. */
const soundStoredStrokes = new WeakSet<object>();
const archiveStrokes = new WeakMap<ArchiveFiles, Map<string, PaintStroke[]>>();

function archivePaintStrokes(files: ArchiveFiles, record: LylAssetRecordV1, label: string): PaintStroke[] {
  let known = archiveStrokes.get(files);
  if (!known) archiveStrokes.set(files, known = new Map());
  let strokes = known.get(record.path);
  if (!strokes) {
    let read: unknown;
    try {
      read = parseJsonBytes(files[record.path]);
    } catch {
      // Not a list of strokes either.
    }
    if (!Array.isArray(read) || read.length > PAINT_MAX_STORED_STROKES) throw new Error(`Object '${label}' has damaged paint`);
    const normalized = paintInHexColors(read as PaintStroke[]);
    if (!normalized.every(normalizePaintStroke)) throw new Error(`Object '${label}' has damaged paint`);
    strokes = normalized as PaintStroke[];
    for (const stroke of strokes) soundStoredStrokes.add(stroke);
    known.set(record.path, strokes);
  }
  return strokes;
}

/**
 * Puts the strokes that were stored in files back into a body's paint; see withPaintStored. A colour kept by its name comes
 * back as the one it was drawn in (paintInHexColors). Of a file that is only listed
 * (validateDocumentAndAssets) no more is checked than that it is one.
 */
function restorePaint(definition: Record<string, unknown>, formatVersion: number, assetById: ReadonlyMap<string, LylAssetRecordV1>, files: ArchiveFiles, label: string) {
  const { paint } = definition;
  const isFile = (stroke: unknown): stroke is { strokesAssetId: unknown } => Boolean(stroke) && typeof stroke === "object" && (stroke as { strokesAssetId?: unknown }).strokesAssetId !== undefined;
  if (!Array.isArray(paint)) return;
  if (!paint.some(isFile)) {
    definition.paint = paintInHexColors(paint);
    return;
  }
  if (formatVersion < LYL_PAINT_FILES_FORMAT_VERSION) throw new Error(`Project format ${formatVersion} does not carry paint in files`);
  if (paint.length > PAINT_MAX_STORED_STROKES) throw new Error(`Object '${label}' has too many paint strokes`);
  definition.paint = paintInHexColors(paint.flatMap((stroke) => {
    if (!isFile(stroke)) return [stroke];
    const record = typeof stroke.strokesAssetId === "string" ? assetById.get(stroke.strokesAssetId) : undefined;
    if (!record || record.kind !== "paint") throw new Error(`Object '${label}' is missing some of its paint`);
    return files[record.path] ? archivePaintStrokes(files, record, label) : [];
  }));
}

/** Validates a single shape node against `assetById` and restores file-backed paint into its definition. */
function validateSingleShapeNode(
  node: LylShapeNodeV1,
  stateId: string,
  stateIndex: number,
  nodeIndex: number,
  formatVersion: number,
  assetById: ReadonlyMap<string, LylAssetRecordV1>,
  files: ArchiveFiles,
): { nodeId: string; objectId: string } {
  const nodeId = stringValue(node?.nodeId, `states[${stateIndex}].nodes[${nodeIndex}].nodeId`);
  const definition = objectRecord(node.definition, `node '${nodeId}'.definition`);
  restorePaint(definition, formatVersion, assetById, files, nodeId);
  const objectId = validateShapeDefinition(definition, `node '${nodeId}'`);
  if (node.objectId !== objectId) throw new Error(`Node '${nodeId}' objectId does not match its shape definition`);
  if (node.importedMesh) {
    const source = node.importedMesh.sourceAssetId ? assetById.get(node.importedMesh.sourceAssetId) : undefined;
    const mesh = node.importedMesh.meshAssetId ? assetById.get(node.importedMesh.meshAssetId) : undefined;
    if (!source && !mesh) throw new Error(`Imported object '${objectId}' is missing its source or mesh asset`);
    if (source && source.kind !== "source" || mesh && mesh.kind !== "derived-mesh") throw new Error(`Imported object '${objectId}' has an invalid asset reference`);
    if (node.importedMesh.brepStepAssetId && assetById.get(node.importedMesh.brepStepAssetId)?.kind !== "brep") throw new Error(`Imported object '${objectId}' has a missing STEP B-Rep asset`);
    for (const field of ["baseWidth", "baseDepth", "baseHeight"] as const) {
      const dimension = finiteNumber(node.importedMesh[field], `object '${objectId}'.${field}`);
      if (dimension <= 0 || dimension > 1e9) throw new Error(`object '${objectId}'.${field} is outside the supported range`);
    }
    const triangleCount = finiteNumber(node.importedMesh.triangleCount, `object '${objectId}'.triangleCount`);
    if (!Number.isInteger(triangleCount) || triangleCount < 0) {
      throw new Error(`object '${objectId}'.triangleCount must be a non-negative integer`);
    }
  }
  if (node.cadBrepAssetId && assetById.get(node.cadBrepAssetId)?.kind !== "brep") throw new Error(`Object '${objectId}' has a missing exact B-Rep asset`);
  if (node.cadDisplayEdgesAssetId && assetById.get(node.cadDisplayEdgesAssetId)?.kind !== "display-edges") {
    throw new Error(`Object '${objectId}' has a missing display edge asset`);
  }
  const plate = definition.imagePlate as { assetId?: unknown } | undefined;
  if (plate) {
    const record = typeof plate.assetId === "string" ? assetById.get(plate.assetId) : undefined;
    if (!record || record.kind !== "image") throw new Error(`Object '${objectId}' has a missing image asset`);
  }
  const sketchProfile = definition.sketchProfile as { images?: Array<{ assetId?: unknown }> } | undefined;
  if (sketchProfile?.images) {
    for (const image of sketchProfile.images) {
      const record = typeof image.assetId === "string" ? assetById.get(image.assetId) : undefined;
      if (!record || record.kind !== "image") throw new Error(`Sketch '${objectId}' has a missing image asset`);
    }
  }
  if (node.groupedShapeNodeIds != null) {
    stringArray(node.groupedShapeNodeIds, `node '${nodeId}'.groupedShapeNodeIds`);
  }
  if (node.edgeTreatmentHistory != null) {
    if (!Array.isArray(node.edgeTreatmentHistory)) throw new Error(`node '${nodeId}'.edgeTreatmentHistory must be a list`);
    node.edgeTreatmentHistory.forEach((entry, entryIndex) => {
      const record = objectRecord(entry, `node '${nodeId}'.edgeTreatmentHistory[${entryIndex}]`);
      stringValue(record.beforeNodeId, `node '${nodeId}'.edgeTreatmentHistory[${entryIndex}].beforeNodeId`);
    });
  }
  void stateId;
  return { nodeId, objectId };
}

/** With `listed` (lylPackageFitsItsDirectory) only how long each file is is known of all; `files` holds those kept without deflate. */
async function validateDocumentAndAssets(raw: unknown, files: ArchiveFiles, listed: ReadonlyMap<string, number> | null = null) {
  const document = objectRecord(raw, "project.json") as unknown as LylProjectDocumentV1;
  if (!knownSchema(document.schema)) throw new Error("This file is not a layerling project");
  if (!Number.isInteger(document.formatVersion)) throw new Error("layerling formatVersion is missing");
  if (document.formatVersion > LYL_NEWEST_READABLE_FORMAT_VERSION) {
    throw new Error(`This project uses project format ${document.formatVersion}, which requires a newer layerling version`);
  }
  if (document.formatVersion < LYL_OLDEST_READABLE_FORMAT_VERSION) {
    throw new Error(`Packaged project format ${document.formatVersion} requires migration support that is not available`);
  }
  if (!Number.isInteger(document.minimumReaderVersion) || document.minimumReaderVersion > LYL_NEWEST_READABLE_FORMAT_VERSION) {
    throw new Error("This project requires a newer layerling reader and was not opened");
  }
  const metadata = objectRecord(document.metadata, "metadata");
  stringValue(metadata.projectName, "metadata.projectName");
  parseIsoTimestamp(metadata.createdAt, "metadata.createdAt");
  parseIsoTimestamp(metadata.modifiedAt, "metadata.modifiedAt");
  if (!Array.isArray(document.assets) || !Array.isArray(document.states) || !Array.isArray(document.history?.entries)) {
    throw new Error("project.json is missing assets, states, or history");
  }
  if (document.states.length === 0 || document.states.length > LYL_LIMITS.states) throw new Error("Project contains an invalid number of states");
  if (document.history.entries.length > LYL_LIMITS.states) throw new Error("Project has too many undo states for the project format");
  statesFromNodePool(document as unknown as Record<string, unknown>, document.states);
  validateFonts(document.fonts);

  const assetById = new Map<string, LylAssetRecordV1>();
  const assetPaths = new Set<string>();
  const checkedAssets: Array<{ asset: LylAssetRecordV1; bytes: Uint8Array }> = [];
  for (let index = 0; index < document.assets.length; index += 1) {
    const asset = document.assets[index];
    const id = stringValue(asset?.id, `assets[${index}].id`);
    if (assetById.has(id)) throw new Error(`Duplicate asset ID '${id}'`);
    if (!asset || !LYL_ASSET_KINDS.includes(asset.kind)) throw new Error(`Asset '${id}' has an unknown type`);
    if (!safeArchivePath(asset.path) || assetPaths.has(asset.path)) throw new Error(`Asset '${id}' has an unsafe or duplicate path`);
    assetPaths.add(asset.path);
    const bytes = files[asset.path];
    const length = listed ? listed.get(asset.path) : bytes instanceof Uint8Array ? bytes.byteLength : undefined;
    if (length === undefined) throw new Error(`Missing asset '${asset.path}'`);
    if (typeof asset.byteLength !== "number" || length !== asset.byteLength) throw new Error(`Asset '${asset.path}' has an invalid size`);
    assetById.set(id, asset);
    checkedAssets.push({ asset, bytes });
  }
  const assetHashes = await Promise.all(checkedAssets.map(({ bytes }) => (listed && !bytes ? null : sha256Hex(bytes))));
  for (let index = 0; index < checkedAssets.length; index += 1) {
    const { asset, bytes } = checkedAssets[index];
    const id = asset.id;
    // Of a file that is not at hand it can only be told whether the document names a hash at all.
    const intact = assetHashes[index] === null ? typeof asset.sha256 === "string" && /^[0-9a-f]{64}$/.test(asset.sha256) : assetHashes[index] === asset.sha256;
    if (!intact) throw new Error(`Asset '${asset.path}' failed its integrity check`);
    if (asset.kind === "source" && !["stl", "obj", "svg", "step", "3mf"].includes(asset.sourceFormat ?? "")) {
      throw new Error(`Source asset '${id}' has an unknown source format`);
    }
    if (asset.kind === "image" && (typeof asset.mediaType !== "string" || !asset.mediaType.trim() || /[;,\s]/.test(asset.mediaType))) {
      throw new Error(`Image asset '${id}' has an invalid media type`);
    }
    // An attachment's bytes are checked again here, whatever the package says about them: its type has to
    // be one that may be attached and its content has to be what that type is (see projectAttachments.ts).
    if (asset.kind === "attachment") {
      if (listed) throw new Error(`Attachment asset '${id}' is checked by its content`);
      const type = attachmentTypeForMediaType(asset.mediaType);
      if (!type) throw new Error(`Attachment asset '${id}' has a file type that cannot be attached`);
      if (bytes.byteLength > type.maxBytes) throw new Error(`Attachment asset '${id}' is larger than ${type.maxBytes / (1024 * 1024)} MB`);
      const problem = bytes.byteLength === 0 ? "empty" : type.check(bytes);
      if (problem) throw new Error(`Attachment asset '${id}': ${attachmentProblemText(problem)}`);
    }
  }
  // The list of files comes after the assets: it is checked against them.
  const attachments = validateAttachments(document, assetById);

  const stateById = new Map<string, LylStateV1>();
  const activeObjectIds = new Set<string>();
  // A node of the pool is checked at its first listing, for all of them: with a large sketch in it each check takes a
  // while, and a long history lists it hundreds of times. The others take its definition, with the paint put back.
  const checkedPoolNodes = new Map<number, LylShapeNodeV1["definition"]>();
  for (let stateIndex = 0; stateIndex < document.states.length; stateIndex += 1) {
    const state = document.states[stateIndex];
    const stateId = stringValue(state?.id, `states[${stateIndex}].id`);
    if (stateById.has(stateId)) throw new Error(`Duplicate state ID '${stateId}'`);
    if (!Array.isArray(state.nodes) || state.nodes.length > LYL_LIMITS.objectsPerState) throw new Error(`State '${stateId}' has too many objects`);
    const nodeById = new Map<string, LylShapeNodeV1>();
    state.nodes.forEach((node, nodeIndex) => {
      const number = node && typeof node === "object" ? poolNumbers.get(node) : undefined;
      const checked = number === undefined ? undefined : checkedPoolNodes.get(number);
      if (checked) node.definition = checked;
      else {
        validateSingleShapeNode(node, stateId, stateIndex, nodeIndex, document.formatVersion, assetById, files);
        if (number !== undefined) checkedPoolNodes.set(number, node.definition);
      }
      const { nodeId } = node;
      if (nodeById.has(nodeId)) throw new Error(`State '${stateId}' contains duplicate node ID '${nodeId}'`);
      nodeById.set(nodeId, node);
    });
    const roots = stringArray(state.rootNodeIds, `state '${stateId}'.rootNodeIds`);
    const visiting = new Set<string>();
    const historySubtreeSize = new Map<string, number>();
    const primaryObjectIds = new Set<string>();
    let expandedTotal = 0;
    const expandedLimit = LYL_LIMITS.objectsPerState;
    for (const root of roots) {
      const rootNode = nodeById.get(root);
      if (!rootNode) throw new Error(`State '${stateId}' references missing node '${root}'`);
      if (primaryObjectIds.has(rootNode.objectId)) throw new Error(`State '${stateId}' contains duplicate object ID '${rootNode.objectId}'`);
      primaryObjectIds.add(rootNode.objectId);
      const stack: Array<{ nodeId: string; primary: boolean; node: LylShapeNodeV1; groupIndex: number; historyIndex: number; size: number }> = [
        { nodeId: root, primary: true, node: rootNode, groupIndex: 0, historyIndex: 0, size: 1 },
      ];
      visiting.add(root);
      while (stack.length > 0) {
        const frame = stack[stack.length - 1];
        const groups = frame.node.groupedShapeNodeIds ?? [];
        const history = frame.node.edgeTreatmentHistory ?? [];
        let childId: string | undefined;
        let childPrimary = false;
        if (frame.groupIndex < groups.length) {
          childId = groups[frame.groupIndex++];
          childPrimary = frame.primary;
        } else if (frame.historyIndex < history.length) {
          childId = history[frame.historyIndex++].beforeNodeId;
          childPrimary = false;
        }
        if (childId !== undefined) {
          if (visiting.has(childId)) throw new Error(`Cyclic group or history reference detected at '${childId}'`);
          if (!childPrimary) {
            const cachedSize = historySubtreeSize.get(childId);
            if (cachedSize !== undefined) {
              frame.size += cachedSize;
              if (frame.size > expandedLimit) throw new Error(`State '${stateId}' has too many objects`);
              continue;
            }
          }
          const childNode = nodeById.get(childId);
          if (!childNode) throw new Error(`State '${stateId}' references missing node '${childId}'`);
          if (childPrimary) {
            if (primaryObjectIds.has(childNode.objectId)) throw new Error(`State '${stateId}' contains duplicate object ID '${childNode.objectId}'`);
            primaryObjectIds.add(childNode.objectId);
          }
          visiting.add(childId);
          stack.push({ nodeId: childId, primary: childPrimary, node: childNode, groupIndex: 0, historyIndex: 0, size: 1 });
        } else {
          visiting.delete(frame.nodeId);
          if (!frame.primary) historySubtreeSize.set(frame.nodeId, frame.size);
          stack.pop();
          if (stack.length > 0) {
            const parent = stack[stack.length - 1];
            parent.size += frame.size;
            if (parent.size > expandedLimit) throw new Error(`State '${stateId}' has too many objects`);
          } else {
            expandedTotal += frame.size;
            if (expandedTotal > expandedLimit) throw new Error(`State '${stateId}' has too many objects`);
          }
        }
      }
    }
    if (stateId === document.sceneStateId) primaryObjectIds.forEach((id) => activeObjectIds.add(id));
    stateById.set(stateId, state);
  }
  if (!stateById.has(document.sceneStateId)) throw new Error("Active scene state is missing");
  if (!Number.isInteger(document.history.index) || document.history.index < 0 || document.history.index >= document.history.entries.length) {
    throw new Error("Undo history index is invalid");
  }
  document.history.entries.forEach((rawEntry, index) => {
    const entry = objectRecord(rawEntry, `history.entries[${index}]`);
    const stateId = stringValue(entry.stateId, `history.entries[${index}].stateId`);
    if (!stateById.has(stateId)) throw new Error(`History entry ${index} references missing state '${stateId}'`);
    stringArray(entry.selectedObjectIds, `history.entries[${index}].selectedObjectIds`);
    if (entry.recordedAt !== undefined && typeof entry.recordedAt !== "string") {
      throw new Error(`history.entries[${index}].recordedAt must be a string`);
    }
  });
  if (document.history.entries[document.history.index]?.stateId !== document.sceneStateId) throw new Error("Active scene and undo history index do not match");
  validateFeatureGraph(document.features, activeObjectIds);
  const editor = objectRecord(document.editor, "editor");
  finiteNumber(editor.placementElevation, "editor.placementElevation");
  for (const fieldName of ["placementWorkplane", "sketchPlacementWorkplane"] as const) {
    if (editor[fieldName] === undefined) continue;
    const workplane = objectRecord(editor[fieldName], `editor.${fieldName}`);
    for (const field of ["origin", "normal", "xAxis", "zAxis"] as const) {
      const coordinates = objectRecord(workplane[field], `editor.${fieldName}.${field}`);
      finiteNumber(coordinates.x, `editor.${fieldName}.${field}.x`);
      finiteNumber(coordinates.y, `editor.${fieldName}.${field}.y`);
      finiteNumber(coordinates.z, `editor.${fieldName}.${field}.z`);
    }
  }
  return { document, assetById, stateById, attachments };
}

/** The list of files a package carries, checked: each has its file, a name that suits its type, and the whole is within the limits. */
function validateAttachments(document: LylProjectDocumentV1, assetById: Map<string, LylAssetRecordV1>) {
  if (document.attachments === undefined) return [];
  if (document.formatVersion < LYL_ATTACHMENTS_FORMAT_VERSION) throw new Error(`Project format ${document.formatVersion} does not carry attachments`);
  if (!Array.isArray(document.attachments)) throw new Error("project.json attachments must be a list");
  const ids = new Set<string>();
  const records = document.attachments.map((entry, index): LylAttachmentV3 => {
    const record = objectRecord(entry, `attachments[${index}]`);
    const id = stringValue(record.id, `attachments[${index}].id`);
    const fileName = stringValue(record.fileName, `attachments[${index}].fileName`);
    const assetId = stringValue(record.assetId, `attachments[${index}].assetId`);
    if (ids.has(id)) throw new Error(`Duplicate attachment ID '${id}'`);
    ids.add(id);
    const asset = assetById.get(assetId);
    if (!asset || asset.kind !== "attachment") throw new Error(`Attachment '${fileName}' is missing its file`);
    const type = attachmentTypeForFileName(fileName);
    if (type?.mediaType !== asset.mediaType) throw new Error(`Attachment '${fileName}' does not match the type of its file`);
    // A package that says it is older than its files: a hand-made one, or one changed by hand.
    if (type.formatVersion > document.formatVersion) throw new Error(`Project format ${document.formatVersion} does not carry ${type.label} attachments`);
    return { id, fileName, assetId };
  });
  const problem = attachmentListProblem(records.map((record) => ({ name: record.fileName, byteLength: assetById.get(record.assetId)?.byteLength ?? 0 })));
  if (problem) throw new Error(attachmentProblemText(problem.problem, problem.fileName));
  // More files, or more bytes, than version 3 allowed: such a list is written as version 4 only.
  const needed = attachmentsFormatVersion(records.map((record) => assetById.get(record.assetId)!));
  if (needed !== undefined && needed > document.formatVersion) throw new Error(`Project format ${document.formatVersion} does not carry this many attachments`);
  return records;
}

type ImportedMesh = NonNullable<WorkplaneShape["importedMesh"]>;

// Undo states mostly reference the same few meshes. Handing every state the
// same immutable mesh object - not just the same coordinate arrays - is what
// lets the history fingerprint and the autosave encoder, which both remember
// their work per object, do that work once instead of once per undo state.
const sharedImportedMeshes = new WeakMap<object, Map<string, ImportedMesh>>();

/**
 * The text of a stored body or the address of a stored picture, made once for each archive that is read. Every
 * history state names the same file, and each made its own copy of the text: a body of a few megabytes stood in
 * memory a hundred times after loading a design with a full history. The archive's files are the key, so the
 * texts go when the archive does.
 */
const archiveTexts = new WeakMap<ArchiveFiles, Map<string, string>>();

function archiveText(files: ArchiveFiles, key: string, make: () => string) {
  let texts = archiveTexts.get(files);
  if (!texts) archiveTexts.set(files, texts = new Map());
  let text = texts.get(key);
  if (text === undefined) texts.set(key, text = make());
  return text;
}

const archiveBrepText = (files: ArchiveFiles, record: LylAssetRecordV1) => archiveText(files, `text:${record.path}`, () => strFromU8(files[record.path]));
const archiveSettingPicture = (files: ArchiveFiles, record: LylAssetRecordV1) => archiveText(files, `text:${record.path}`, () => strFromU8(files[record.path]));

function hasRestorableSettingPicture(root: unknown): boolean {
  if (!root || typeof root !== "object" || ArrayBuffer.isView(root)) return false;
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const value = stack.pop();
    if (!value || typeof value !== "object" || ArrayBuffer.isView(value)) continue;
    if (Array.isArray(value)) {
      for (let index = 0; index < value.length; index += 1) {
        const item = value[index];
        if (item && typeof item === "object" && !ArrayBuffer.isView(item)) stack.push(item);
      }
      continue;
    }
    const record = value as Record<string, unknown>;
    for (const key in record) {
      if (!Object.prototype.hasOwnProperty.call(record, key)) continue;
      const entry = record[key];
      if (!entry || typeof entry !== "object" || ArrayBuffer.isView(entry)) continue;
      if (SETTING_PICTURE_KEYS.has(key) && !Array.isArray(entry) && (entry as Record<string, unknown>).dataAssetId !== undefined) return true;
      stack.push(entry);
    }
  }
  return false;
}

/** `value` with every picture of a setting that was stored as a file given its text back; see withSettingPicturesStored. */
function withSettingPicturesRestored<T>(value: T, assetById: Map<string, LylAssetRecordV1>, files: ArchiveFiles, label: string): T {
  if (!hasRestorableSettingPicture(value)) return value;
  const stack: SettingPictureFrame[] = [makeSettingPictureFrame(value as Record<string, unknown> | unknown[], null)];
  while (stack.length > 0) {
    const frame = stack[stack.length - 1];
    if (frame.isArray) {
      const items = frame.source as unknown[];
      if (frame.index < items.length) {
        const itemIndex = frame.index++;
        const item = items[itemIndex];
        if (item && typeof item === "object" && !ArrayBuffer.isView(item)) {
          stack.push(makeSettingPictureFrame(item as Record<string, unknown> | unknown[], itemIndex));
        }
        continue;
      }
    } else if (frame.index < frame.keys.length) {
      const key = frame.keys[frame.index++];
      const recordObj = frame.source as Record<string, unknown>;
      const entry = recordObj[key];
      if (!entry || typeof entry !== "object" || ArrayBuffer.isView(entry)) continue;
      const picture = SETTING_PICTURE_KEYS.has(key) && !Array.isArray(entry) ? entry as Record<string, unknown> : null;
      if (picture && picture.dataAssetId !== undefined) {
        const record = typeof picture.dataAssetId === "string" ? assetById.get(picture.dataAssetId) : undefined;
        if (!record || record.kind !== "image" || record.mediaType !== SETTING_PICTURE_MEDIA_TYPE || !files[record.path]) throw new Error(`Object '${label}' has a missing picture of a setting`);
        const { dataAssetId: _dataAssetId, ...rest } = picture;
        const next = { ...rest, data: archiveSettingPicture(files, record) };
        ((frame.copy ??= { ...recordObj }) as Record<string, unknown>)[key] = next;
        continue;
      }
      stack.push(makeSettingPictureFrame(entry as Record<string, unknown> | unknown[], key));
      continue;
    }
    stack.pop();
    const result = frame.copy ?? frame.source;
    if (stack.length === 0) return result as T;
    if (result !== frame.source) {
      const parent = stack[stack.length - 1];
      if (parent.isArray) {
        ((parent.copy ??= (parent.source as unknown[]).slice()) as unknown[])[frame.parentKey as number] = result;
      } else {
        ((parent.copy ??= { ...(parent.source as Record<string, unknown>) }) as Record<string, unknown>)[frame.parentKey as string] = result;
      }
    }
  }
  return value;
}

const archiveDataUrl = (files: ArchiveFiles, record: LylAssetRecordV1) => archiveText(files, `url:${record.mediaType}:${record.path}`, () => bytesToDataUrl(files[record.path], record.mediaType));

function sharedImportedMesh(decoded: object, reference: string, create: () => ImportedMesh) {
  let byReference = sharedImportedMeshes.get(decoded);
  if (!byReference) {
    byReference = new Map();
    sharedImportedMeshes.set(decoded, byReference);
  }
  let mesh = byReference.get(reference);
  if (!mesh) {
    mesh = create();
    byReference.set(reference, mesh);
  }
  return mesh;
}

type MeshBase = { baseWidth: number; baseDepth: number; baseHeight: number };

/** Whether two readings of a source file have the same size, within a thousandth. */
function sameMeshBase(a: MeshBase, b: MeshBase) {
  const same = (one: number, other: number) => Math.abs(one - other) <= Math.max(1e-6, Math.abs(other) * 0.001);
  return same(a.baseWidth, b.baseWidth) && same(a.baseDepth, b.baseDepth) && same(a.baseHeight, b.baseHeight);
}

async function defaultSourceImporter(asset: ProjectAsset, options: { stl?: StlReadOptions; threemf?: ThreeMfReadOptions; svg?: SvgReadOptions } = {}) {
  // `saved`: the file comes from a design that was saved with it. Whatever an import refuses today, the design must open.
  if (asset.sourceFormat === "stl") {
    const stl = { ...options.stl, saved: true };
    // In the browser the file is read off the page (lib/geometryWorker.ts); the server reads it here.
    if (typeof window !== "undefined") {
      const { importedShapeFromStlOffThread } = await loadRepairing(() => import("@/lib/geometryWorker"));
      return (await importedShapeFromStlOffThread(asset.name, exactArrayBuffer(asset.bytes), stl)).importedMesh as NonNullable<WorkplaneShape["importedMesh"]>;
    }
    return importedShapeFromStl(asset.name, exactArrayBuffer(asset.bytes), stl).importedMesh as NonNullable<WorkplaneShape["importedMesh"]>;
  }
  // The readers are loaded only when a mesh has to be built again from its file (Antigravity round 31): every other
  // reader of a package (backups, the start page's cards, custom shapes) does without them.
  if (asset.sourceFormat === "obj") {
    const { importedShapeFromObj } = await loadRepairing(() => import("@/lib/objImport"));
    return importedShapeFromObj(asset.name, strFromU8(asset.bytes), true, true).importedMesh as NonNullable<WorkplaneShape["importedMesh"]>;
  }
  // Read as on import: CorelDRAW and some Windows tools save UTF-16 (#317), and the design keeps the file as it came.
  if (asset.sourceFormat === "svg") {
    const { decodeSvgBytes, importedShapeFromSvg } = await loadRepairing(() => import("@/lib/svgImport"));
    return importedShapeFromSvg(asset.name, decodeSvgBytes(asset.bytes), {
      legacyNestedSvg: true,
      legacyRotatedArcs: true,
      legacyMarkup: true,
      ...options.svg,
    }).importedMesh as NonNullable<WorkplaneShape["importedMesh"]>;
  }
  if (asset.sourceFormat === "3mf") {
    const { importedShapeFrom3mf } = await loadRepairing(() => import("@/lib/threemfImport"));
    return importedShapeFrom3mf(asset.name, exactArrayBuffer(asset.bytes), { ...options.threemf, saved: true }).importedMesh as NonNullable<WorkplaneShape["importedMesh"]>;
  }
  if (asset.sourceFormat === "step") {
    const { importedShapeFromStep } = await loadRepairing(() => import("@/lib/stepImport"));
    return (await importedShapeFromStep(asset.name, exactArrayBuffer(asset.bytes))).importedMesh as NonNullable<WorkplaneShape["importedMesh"]>;
  }
  throw new Error("Layerling cannot reconstruct this source asset format");
}

async function restoreShapeFromNode(
  nodeId: string,
  nodeById: Map<string, LylShapeNodeV1>,
  assetById: Map<string, LylAssetRecordV1>,
  files: ArchiveFiles,
  runtimeAssetByArchiveId: Map<string, ProjectAsset>,
  sourceMeshCache: Map<string, Promise<NonNullable<WorkplaneShape["importedMesh"]>>>,
  derivedMeshCache: Map<string, ReturnType<typeof decodeMeshCache>>,
  displayEdgeCache: Map<string, CadDisplayEdge[]>,
  sourceImporter: LylSourceImporter,
  restoring = new Set<string>(),
): Promise<WorkplaneShape> {
  if (restoring.has(nodeId)) throw new Error(`Cyclic shape dependency detected at '${nodeId}'`);
  const node = nodeById.get(nodeId);
  if (!node) throw new Error(`Missing shape node '${nodeId}'`);
  restoring.add(nodeId);
  if (restoring.size > 0 && restoring.size % 64 === 0) await Promise.resolve();
  const definition = withSettingPicturesRestored({ ...node.definition } as Record<string, unknown>, assetById, files, node.objectId);
  // A name tag's logo comes back as the normal form, so a file with a short ring or a wild size cannot reach the layout (Discussion #2604).
  if (definition.textLogo !== undefined) definition.textLogo = normalizeTextLogo(definition.textLogo);
  // A text's own curve too: points written as [x, z] are read as such, but the layout only knows { x, z } (Discussion #1853).
  if (definition.textPath !== undefined) definition.textPath = normalizeTextPath(definition.textPath);
  const serializedPlate = definition.imagePlate as (Record<string, unknown> & { assetId?: unknown }) | undefined;
  if (serializedPlate) {
    const record = typeof serializedPlate.assetId === "string" ? assetById.get(serializedPlate.assetId) : undefined;
    if (!record || record.kind !== "image") throw new Error(`Object '${node.objectId}' has a missing image asset`);
    const { assetId: _assetId, ...plate } = serializedPlate;
    definition.imagePlate = { ...plate, dataUrl: archiveDataUrl(files, record) };
  }
  const serializedProfile = definition.sketchProfile as (Record<string, unknown> & { images?: Array<Record<string, unknown> & { assetId?: unknown }> }) | undefined;
  if (serializedProfile?.images) {
    definition.sketchProfile = {
      ...serializedProfile,
      images: serializedProfile.images.map((image) => {
        const record = typeof image.assetId === "string" ? assetById.get(image.assetId) : undefined;
        if (!record || record.kind !== "image") throw new Error(`Sketch '${node.objectId}' has a missing image asset`);
        const { assetId: _assetId, ...rest } = image;
        return { ...rest, dataUrl: archiveDataUrl(files, record) };
      }),
    };
  }

  if (node.cadDisplayEdgesAssetId) {
    const edgeRecord = assetById.get(node.cadDisplayEdgesAssetId);
    if (!edgeRecord) throw new Error(`Object '${node.objectId}' is missing its display edges`);
    let edges = displayEdgeCache.get(edgeRecord.id);
    if (!edges) {
      edges = decodeDisplayEdges(files[edgeRecord.path]);
      displayEdgeCache.set(edgeRecord.id, edges);
    }
    // Every state that references the asset shares one immutable edge list, which
    // keeps restored history cheap in memory and in later autosaves.
    definition.cadDisplayEdges = edges;
  }

  let importedMesh: WorkplaneShape["importedMesh"];
  if (node.importedMesh?.sourceAssetId) {
    const sourceAsset = runtimeAssetByArchiveId.get(node.importedMesh.sourceAssetId);
    if (!sourceAsset) throw new Error(`Object '${node.objectId}' is missing its imported source asset`);
    let promise = sourceMeshCache.get(sourceAsset.id);
    if (!promise) {
      promise = sourceImporter(sourceAsset);
      sourceMeshCache.set(sourceAsset.id, promise);
    }
    let regenerated = await promise;
    let meshKey = sourceAsset.id;
    // An STL imported before 1.151.0 may have been read Y-up; read Z-up now, it would open turned and stretched (Issue #1518).
    if (sourceAsset.sourceFormat === "stl" && stlReadBeforeZUp(regenerated, node.importedMesh, definition as { width?: number; depth?: number; height?: number })) {
      meshKey = `${sourceAsset.id}#y-up`;
      let legacy = sourceMeshCache.get(meshKey);
      if (!legacy) {
        legacy = sourceImporter(sourceAsset, { stl: { yUp: true } });
        sourceMeshCache.set(meshKey, legacy);
      }
      regenerated = await legacy;
    }
    // A 3MF in inches, metres or centimetres was read as millimetres before its unit counted. A part saved with that
    // reading keeps it: its mesh and its size stay as they were saved, whatever was done to the part since.
    if (sourceAsset.sourceFormat === "3mf" && !sameMeshBase(regenerated, node.importedMesh)) {
      const unitlessKey = `${sourceAsset.id}#no-unit`;
      let unitless = sourceMeshCache.get(unitlessKey);
      if (!unitless) {
        unitless = sourceImporter(sourceAsset, { threemf: { ignoreUnit: true } });
        sourceMeshCache.set(unitlessKey, unitless);
      }
      const legacyMesh = await unitless;
      if (sameMeshBase(legacyMesh, node.importedMesh)) {
        regenerated = legacyMesh;
        meshKey = unitlessKey;
      }
    }
    // Stored SVGs reopen with legacyNestedSvg and legacyRotatedArcs above so older designs open identically; a
    // source-backed design saved with the modern reading whose size or triangle count differs falls back to it.
    if (sourceAsset.sourceFormat === "svg" && (!sameMeshBase(regenerated, node.importedMesh) || regenerated.triangleCount !== node.importedMesh.triangleCount)) {
      const modernKey = `${sourceAsset.id}#modern-svg`;
      let modern = sourceMeshCache.get(modernKey);
      if (!modern) {
        modern = sourceImporter(sourceAsset, { svg: { legacyNestedSvg: false, legacyRotatedArcs: false } });
        sourceMeshCache.set(modernKey, modern);
      }
      const modernMesh = await modern;
      if (sameMeshBase(modernMesh, node.importedMesh) && (!sameMeshBase(regenerated, node.importedMesh) || modernMesh.triangleCount === node.importedMesh.triangleCount)) {
        regenerated = modernMesh;
        meshKey = modernKey;
      }
    }
    const mesh = regenerated;
    importedMesh = sharedImportedMesh(mesh, meshKey, () => ({ ...mesh, assetId: sourceAsset.id }));
  } else if (node.importedMesh?.meshAssetId) {
    const meshRecord = assetById.get(node.importedMesh.meshAssetId);
    if (!meshRecord) throw new Error(`Object '${node.objectId}' is missing its derived mesh`);
    let decoded = derivedMeshCache.get(meshRecord.id);
    if (!decoded) {
      decoded = decodeMeshCache(files[meshRecord.path]);
      derivedMeshCache.set(meshRecord.id, decoded);
    }
    const brepRecord = node.importedMesh.brepStepAssetId ? assetById.get(node.importedMesh.brepStepAssetId) : undefined;
    const reference = node.importedMesh;
    importedMesh = sharedImportedMesh(decoded, JSON.stringify(reference), () => ({
      ...decoded,
      baseWidth: reference.baseWidth,
      baseDepth: reference.baseDepth,
      baseHeight: reference.baseHeight,
      triangleCount: reference.triangleCount,
      sourceFormat: reference.sourceFormat,
      ...(brepRecord ? { brepStep: archiveBrepText(files, brepRecord) } : {}),
    }));
  }

  const singleGroupChild = node.groupedShapeNodeIds?.length === 1 && !node.edgeTreatmentHistory?.length;
  const singleHistoryChild = !node.groupedShapeNodeIds?.length && node.edgeTreatmentHistory?.length === 1;
  const groupedShapes = node.groupedShapeNodeIds?.length
    ? await Promise.all(node.groupedShapeNodeIds.map((childId) => restoreShapeFromNode(childId, nodeById, assetById, files, runtimeAssetByArchiveId, sourceMeshCache, derivedMeshCache, displayEdgeCache, sourceImporter, singleGroupChild ? restoring : new Set(restoring))))
    : undefined;
  const edgeTreatmentHistory = node.edgeTreatmentHistory?.length
    ? await Promise.all(node.edgeTreatmentHistory.map(async (entry) => ({
        id: entry.id,
        createdAt: entry.createdAt,
        feature: withSettingPicturesRestored(entry.feature, assetById, files, node.objectId) as NonNullable<WorkplaneShape["edgeTreatmentHistory"]>[number]["feature"],
        before: await restoreShapeFromNode(entry.beforeNodeId, nodeById, assetById, files, runtimeAssetByArchiveId, sourceMeshCache, derivedMeshCache, displayEdgeCache, sourceImporter, singleHistoryChild ? restoring : new Set(restoring)),
        ...(entry.appliedFrame ? { appliedFrame: entry.appliedFrame as NonNullable<WorkplaneShape["edgeTreatmentHistory"]>[number]["appliedFrame"] } : {}),
      })))
    : undefined;
  const cadBrepRecord = node.cadBrepAssetId ? assetById.get(node.cadBrepAssetId) : undefined;
  restoring.delete(nodeId);
  // Curved text saved before #2196 had a box symmetric about its circle's centre: it opens with a box of its own
  // letters, the letters where they were. The design's fonts are registered before its shapes are restored.
  return curvedTextMovedOver(canonicalizeShape(withoutStaleBaseplateMagnets({
    ...(definition as WorkplaneShape),
    ...(importedMesh ? { importedMesh } : {}),
    ...(groupedShapes ? { groupedShapes } : {}),
    ...(edgeTreatmentHistory ? { edgeTreatmentHistory } : {}),
    ...(cadBrepRecord ? { cadBrep: archiveBrepText(files, cadBrepRecord) } : {}),
  })));
}

async function restoreV1(document: LylProjectDocumentV1, assetById: Map<string, LylAssetRecordV1>, files: ArchiveFiles, options: ImportLylOptions) {
  const runtimeAssetByArchiveId = new Map<string, ProjectAsset>();
  for (const record of document.assets.filter((asset) => asset.kind === "source")) {
    const bytes = new Uint8Array(files[record.path]);
    const asset: ProjectAsset = normalizeProjectAsset({
      id: record.id,
      name: record.fileName ?? `Imported ${record.sourceFormat?.toUpperCase() ?? "asset"}`,
      mediaType: record.mediaType,
      sourceFormat: record.sourceFormat as ProjectAssetSourceFormat,
      bytes,
      byteLength: bytes.byteLength,
      sha256: record.sha256,
    });
    runtimeAssetByArchiveId.set(record.id, asset);
  }
  const sourceMeshCache = new Map<string, Promise<NonNullable<WorkplaneShape["importedMesh"]>>>();
  const derivedMeshCache = new Map<string, ReturnType<typeof decodeMeshCache>>();
  const displayEdgeCache = new Map<string, CadDisplayEdge[]>();
  const sourceImporter = options.sourceImporter ?? defaultSourceImporter;
  const restoredStates = new Map<string, WorkplaneShape[]>();
  const restoredNotes = new Map<string, WorkplaneNote[]>();
  // A body that is the same in several states of a pooled package is restored once and shared between them, as the
  // steps of the editor's history share what they did not change: 120 steps of 800 parts took four seconds otherwise.
  const restoredRoots = new Map<string, Promise<WorkplaneShape>>();
  for (const state of document.states) {
    const nodeById = new Map(state.nodes.map((node) => [node.nodeId, node]));
    // A body's numbers in the pool, those of its parts and earlier forms included.
    const keys = new Map<string, string | null>();
    const keyOf = (nodeId: string): string | null => {
      let key = keys.get(nodeId);
      if (key !== undefined) return key;
      const node = nodeById.get(nodeId);
      const number = node ? poolNumbers.get(node) : undefined;
      key = null;
      if (node && number !== undefined) {
        const parts = (node.groupedShapeNodeIds ?? []).map(keyOf);
        const earlier = (node.edgeTreatmentHistory ?? []).map((entry) => keyOf(entry.beforeNodeId));
        if (![...parts, ...earlier].includes(null)) key = `${number}(${parts.join(",")};${earlier.join(",")})`;
      }
      keys.set(nodeId, key);
      return key;
    };
    const shapes = await Promise.all(state.rootNodeIds.map((nodeId) => {
      const key = keyOf(nodeId);
      const known = key === null ? undefined : restoredRoots.get(key);
      if (known) return known;
      const restoring = restoreShapeFromNode(
        nodeId,
        nodeById,
        assetById,
        files,
        runtimeAssetByArchiveId,
        sourceMeshCache,
        derivedMeshCache,
        displayEdgeCache,
        sourceImporter,
      );
      if (key !== null) restoredRoots.set(key, restoring);
      return restoring;
    }));
    restoredStates.set(state.id, canonicalShapeList(shapes));
    restoredNotes.set(state.id, normalizeNotes(state.notes));
  }
  // A plate change that cannot be read is left out: the step then leaves the plates, as every step of an older file does.
  const history = document.history.entries.map((entry) => withHistoryPlateChange(editorHistoryEntry(
    restoredStates.get(entry.stateId) ?? [],
    entry.selectedObjectIds,
    restoredNotes.get(entry.stateId) ?? [],
    entry.workplane,
    historyRecordedAt(entry.recordedAt),
  ), normalizeHistoryPlateChange(entry.plates)));
  const shapes = restoredStates.get(document.sceneStateId) ?? [];
  const notes = restoredNotes.get(document.sceneStateId) ?? [];
  const placementWorkplane = normalizePlacementWorkplane(document.editor.placementWorkplane, document.editor.placementElevation);
  const hydrated = hydrateEditorHistoryState(shapes, history, document.history.index, "unlimited", notes, placementWorkplane);
  const restoredView = normalizeDesignView(document.editor.view);
  const restoredSavedViews = normalizeSavedViews(document.editor.savedViews);
  const restoredSelectionSets = normalizeSelectionSets(document.editor.selectionSets);
  const restoredDrawingInfo = normalizeDesignDrawingInfo(document.editor.drawingInfo);
  const restoredPresentationText = normalizePresentationText(document.editor.presentationText);
  const restoredCornerRulers = normalizeSavedCornerRulers(document.editor.cornerRulers);
  const restoredTape = normalizeSavedTape(document.editor.tapeMeasurements);
  // The files were checked with the document; each is copied out of the archive.
  const attachments = (document.attachments ?? []).map((record): ProjectAttachment => {
    const asset = assetById.get(record.assetId) as LylAssetRecordV1;
    const bytes = new Uint8Array(files[asset.path]);
    return { id: record.id, name: record.fileName, mediaType: asset.mediaType, bytes, byteLength: bytes.byteLength, sha256: asset.sha256 };
  });
  if (hydrated.entries.length !== history.length || hydrated.index !== document.history.index) throw new Error("Undo history could not be restored without data loss");
  return {
    sourceProjectId: document.metadata.projectId,
    projectName: document.metadata.projectName,
    ...(normalizeDesignDescription(document.metadata.description) ? { description: normalizeDesignDescription(document.metadata.description) } : {}),
    createdAt: parseIsoTimestamp(document.metadata.createdAt, "metadata.createdAt"),
    modifiedAt: parseIsoTimestamp(document.metadata.modifiedAt, "metadata.modifiedAt"),
    shapes: hydrated.entries[hydrated.index]?.shapes ?? shapes,
    notes: hydrated.entries[hydrated.index]?.notes ?? notes,
    history: hydrated.entries,
    historyIndex: hydrated.index,
    assets: [...runtimeAssetByArchiveId.values()],
    ...(attachments.length > 0 ? { attachments } : {}),
    workspace: normalizeWorkspaceSettings(document.editor.workspace),
    snapGrid: normalizeSnapGrid(document.editor.snapGrid),
    placementElevation: document.editor.placementElevation,
    placementWorkplane: normalizePlacementWorkplane(document.editor.placementWorkplane, document.editor.placementElevation),
    sketchPlacementWorkplane: normalizePlacementWorkplane(document.editor.sketchPlacementWorkplane),
    ...(restoredView ? { view: restoredView } : {}),
    ...(restoredSavedViews ? { savedViews: restoredSavedViews } : {}),
    ...(restoredSelectionSets ? { selectionSets: restoredSelectionSets } : {}),
    ...(restoredDrawingInfo ? { drawingInfo: restoredDrawingInfo } : {}),
    ...(restoredPresentationText ? { presentationText: restoredPresentationText } : {}),
    ...(restoredCornerRulers ? { cornerRulers: restoredCornerRulers } : {}),
    ...(restoredTape ? { tapeMeasurements: restoredTape } : {}),
    ...(document.formatVersion < LYL_FORMAT_VERSION ? { migratedFromVersion: document.formatVersion } : {}),
  } satisfies LylRestoredProject;
}

function migrateV0(raw: Record<string, unknown>): LylRestoredProject {
  const project = objectRecord(raw.project, "project");
  const shapes = Array.isArray(raw.shapes) ? raw.shapes as WorkplaneShape[] : [];
  assertUniqueRuntimeObjectIds(shapes, "Legacy project");
  shapes.forEach((shape, index) => validateLegacyRuntimeShape(shape, `shapes[${index}]`));
  let historyRaw = Array.isArray(raw.history) ? raw.history as EditorHistoryEntry[] : undefined;
  // The shapes are sound: a damaged history is left out, and the design opens as it stands.
  try {
    historyRaw?.forEach((rawEntry, index) => {
      const entry = objectRecord(rawEntry, `history[${index}]`);
      if (!Array.isArray(entry.shapes)) throw new Error(`history[${index}].shapes must be a list`);
      (entry.shapes as WorkplaneShape[]).forEach((shape, shapeIndex) => validateLegacyRuntimeShape(shape, `history[${index}].shapes[${shapeIndex}]`));
    });
  } catch {
    historyRaw = undefined;
  }
  const requestedIndex = typeof raw.historyIndex === "number" ? raw.historyIndex : undefined;
  const placementElevation = typeof raw.placementElevation === "number" && Number.isFinite(raw.placementElevation) ? raw.placementElevation : 0;
  const placementWorkplane = normalizePlacementWorkplane(
    raw.placementWorkplane,
    placementElevation,
  );
  const hydrated = hydrateEditorHistoryState(shapes.map((shape) => canonicalizeShape(withoutStaleBaseplateMagnets(shape))), historyRaw?.map((entry) => ({ ...entry, shapes: entry.shapes?.map(withoutStaleBaseplateMagnets) })), requestedIndex, "unlimited", [], placementWorkplane);
  const now = Date.now();
  return {
    sourceProjectId: typeof project.id === "string" ? project.id : undefined,
    projectName: typeof project.name === "string" && project.name.trim() ? project.name : "Imported Layerling project",
    createdAt: safeTimestamp(typeof project.createdAt === "number" ? project.createdAt : now, now),
    modifiedAt: safeTimestamp(typeof project.modifiedAt === "number" ? project.modifiedAt : now, now),
    shapes: hydrated.entries[hydrated.index]?.shapes ?? shapes,
    history: hydrated.entries,
    historyIndex: hydrated.index,
    assets: [],
    workspace: normalizeWorkspaceSettings(raw.workspace),
    snapGrid: normalizeSnapGrid(raw.snapGrid),
    placementElevation,
    placementWorkplane,
    sketchPlacementWorkplane: normalizePlacementWorkplane(raw.sketchPlacementWorkplane),
    migratedFromVersion: 0,
  };
}

function validateLegacyRuntimeShape(shape: WorkplaneShape, label: string) {
  const definition = { ...shape } as Record<string, unknown>;
  const importedMesh = definition.importedMesh;
  const groupedShapes = definition.groupedShapes;
  const edgeHistory = definition.edgeTreatmentHistory;
  const cadBrep = definition.cadBrep;
  delete definition.importedMesh;
  delete definition.groupedShapes;
  delete definition.edgeTreatmentHistory;
  delete definition.cadBrep;
  validateShapeDefinition(definition, label);
  const plate = definition.imagePlate as { dataUrl?: unknown } | undefined;
  if (plate) decodeDataUrl(plate.dataUrl as string);
  const sketchProfile = definition.sketchProfile as { images?: Array<{ dataUrl?: unknown }> } | undefined;
  if (sketchProfile?.images) {
    sketchProfile.images.forEach((image) => {
      decodeDataUrl(image.dataUrl as string);
    });
  }
  if (importedMesh) {
    const mesh = objectRecord(importedMesh, `${label}.importedMesh`);
    if (!Array.isArray(mesh.positions) || mesh.positions.length > LYL_LIMITS.meshNumbers || mesh.positions.some((value) => typeof value !== "number" || !Number.isFinite(value))) {
      throw new Error(`${label}.importedMesh has invalid positions`);
    }
  }
  if (Array.isArray(groupedShapes)) groupedShapes.forEach((child, index) => validateLegacyRuntimeShape(child as WorkplaneShape, `${label}.groupedShapes[${index}]`));
  if (Array.isArray(edgeHistory)) edgeHistory.forEach((entry, index) => validateLegacyRuntimeShape((entry as { before: WorkplaneShape }).before, `${label}.edgeTreatmentHistory[${index}].before`));
  if (cadBrep !== undefined && typeof cadBrep !== "string") throw new Error(`${label}.cadBrep is invalid`);
}

/**
 * The package as bytes to read. Nothing here writes into them or hands their buffer over, and every file unpacked from
 * them is a copy of its own: a copy of the whole package first only cost its size again (Antigravity round 31).
 */
function projectInputBytes(input: ArrayBuffer | Uint8Array) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (!bytes.byteLength) throw new Error(".lyl file is empty");
  return bytes;
}

/** Whether version `saved` (like "1.58.0") is newer than `current`. Anything unreadable is not. */
export function isNewerLayerlingVersion(saved: unknown, current: string) {
  if (typeof saved !== "string") return false;
  const parts = (value: string) => value.split(/[.-]/).slice(0, 3).map((part) => Number.parseInt(part, 10));
  const a = parts(saved);
  const b = parts(current);
  if (a.some((part) => !Number.isFinite(part))) return false;
  for (let index = 0; index < 3; index += 1) {
    if ((a[index] ?? 0) !== (b[index] ?? 0)) return (a[index] ?? 0) > (b[index] ?? 0);
  }
  return false;
}

/**
 * A design saved by a newer layerling may hold what this one does not know yet - a new shape,
 * a new setting, fonts of one's own. Where that stops it from opening, the reason says so, with
 * both versions, instead of the bare technical one (userErrors.ts turns it into the user's
 * language).
 */
function newerDesignError(saved: unknown, error: unknown) {
  if (!isNewerLayerlingVersion(saved, LYL_CREATED_WITH_VERSION)) return error;
  const detail = error instanceof Error ? error.message : String(error);
  return new Error(`This design was saved with layerling ${saved as string}, newer than this layerling ${LYL_CREATED_WITH_VERSION}, and holds something this version does not know yet (${detail})`);
}

/** Every string anywhere in a value: the asset ids a state refers to, whatever field holds them. */
function collectStrings(root: unknown, into: Set<string>) {
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const value = stack.pop();
    if (typeof value === "string") {
      into.add(value);
    } else if (Array.isArray(value)) {
      for (let index = 0; index < value.length; index += 1) stack.push(value[index]);
    } else if (value && typeof value === "object" && !ArrayBuffer.isView(value)) {
      const record = value as Record<string, unknown>;
      for (const key in record) {
        if (Object.prototype.hasOwnProperty.call(record, key)) stack.push(record[key]);
      }
    }
  }
}

/**
 * The document cut down to its current state (#1157): one state, one history entry, and only the
 * assets that state, the attached files and the editor settings refer to. Null when the document
 * is not shaped well enough to cut; it is then read whole and checked as usual.
 */
function sceneOnlyLylDocument(raw: unknown): { document: Record<string, unknown>; paths: Set<string> } | null {
  if (!raw || typeof raw !== "object") return null;
  const document = raw as Partial<LylProjectDocumentV1> & { nodePool?: unknown };
  if (!Array.isArray(document.states) || !Array.isArray(document.assets) || !Array.isArray(document.history?.entries)) return null;
  const scene = document.states.find((state) => state?.id === document.sceneStateId);
  if (!scene) return null;
  // Only this state is put together from the pool; what the others hold stays where it is and goes unread.
  // A newer format, or a list that cannot be read, is left to the check of the whole document, which says so.
  if (document.nodePool !== undefined) {
    if ((document.formatVersion ?? 0) > LYL_NEWEST_READABLE_FORMAT_VERSION || (document.minimumReaderVersion ?? 0) > LYL_NEWEST_READABLE_FORMAT_VERSION) return null;
    try {
      statesFromNodePool(document as unknown as Record<string, unknown>, [scene]);
    } catch {
      return null;
    }
  }
  const entries = document.history.entries;
  const atIndex = entries[document.history.index];
  const entry = atIndex?.stateId === scene.id ? atIndex : [...entries].reverse().find((candidate) => candidate?.stateId === scene.id);
  const referenced = new Set<string>();
  collectStrings(scene, referenced);
  collectStrings(document.attachments, referenced);
  collectStrings(document.editor, referenced);
  const assets = document.assets.filter((asset) => typeof asset?.id === "string" && referenced.has(asset.id));
  return {
    document: {
      ...document,
      nodePool: undefined,
      assets,
      states: [scene],
      history: { entries: [entry ? { ...entry, stateId: scene.id } : { stateId: scene.id, selectedObjectIds: [] }], index: 0 },
    },
    paths: new Set(assets.map((asset) => asset.path)),
  };
}

function unzipOnly(bytes: Uint8Array, paths: Set<string>) {
  return unzipArchive(bytes, (name) => paths.has(name));
}

async function readPackagedLyl(bytes: Uint8Array, currentStateOnly = false, bounded = false) {
  // With the current state only, the earlier states are not unpacked, so the 1 GB limit counts what is (#2626).
  const inspected = inspectZipBeforeExpansion(bytes, { totalByCaller: currentStateOnly && !bounded });
  let files: ArchiveFiles;
  try {
    if (bounded) {
      files = unzipBounded(bytes);
    } else if (currentStateOnly) {
      // project.json first: it says which files the current state needs, and only those are unpacked.
      files = await unzipOnly(bytes, new Set(["project.json"]));
    } else {
      files = await unzipAsync(bytes);
    }
  } catch (error) {
    throw new Error(`Could not expand .lyl package: ${error instanceof Error ? error.message : "corrupt ZIP data"}`);
  }
  let raw = parseProjectJson(files["project.json"]);
  if (currentStateOnly) {
    const cut = sceneOnlyLylDocument(raw);
    // The files that are unpacked: project.json and what the current state uses, or all of them when it cannot be cut.
    checkExpandedTotal(inspected, cut ? ["project.json", ...cut.paths] : null);
    try {
      files = cut ? (cut.paths.size === 0 ? Object.create(null) : await unzipOnly(bytes, cut.paths)) : await unzipAsync(bytes);
    } catch (error) {
      throw new Error(`Could not expand .lyl package: ${error instanceof Error ? error.message : "corrupt ZIP data"}`);
    }
    if (cut) raw = cut.document;
  }
  try {
    return { files, validated: await validateDocumentAndAssets(raw, files) };
  } catch (error) {
    throw newerDesignError((raw as { createdWithVersion?: unknown } | null)?.createdWithVersion, error);
  }
}

/**
 * `bounded` (the server, on an upload): the package is read as it is, without a copy of it, and unpacked by
 * unzipBounded, which stops at the sizes its directory gives.
 */
export async function inspectLylProjectPackage(input: ArrayBuffer | Uint8Array, options: { bounded?: boolean } = {}): Promise<LylProjectPackageSummary> {
  const bytes = options.bounded && input instanceof Uint8Array && input.byteLength ? input : projectInputBytes(input);
  const prefix = strFromU8(bytes.subarray(0, Math.min(bytes.length, 64))).trimStart();
  if (prefix.startsWith("{")) throw new Error("Shared storage accepts packaged .lyl files, not legacy JSON projects");
  const { validated } = await readPackagedLyl(bytes, false, options.bounded);
  return {
    projectName: validated.document.metadata.projectName,
    createdAt: Date.parse(validated.document.metadata.createdAt),
    modifiedAt: Date.parse(validated.document.metadata.modifiedAt),
    formatVersion: validated.document.formatVersion,
  };
}

/**
 * Whether a package is sound as far as it can be told without unpacking it: no name stands for two files, every file lies
 * where the directory says and is as long as the document says, those kept without deflate have the content the document
 * names, and the document passes the checks each design gets. Nothing but project.json is unpacked, so a package of many
 * megabytes takes no longer than a small one; what is wrong inside a deflated file shows in a checksum of the whole
 * package, which the caller has, or when the package is opened. False says that the package has to be read to tell.
 */
export async function lylPackageFitsItsDirectory(bytes: Uint8Array): Promise<boolean> {
  try {
    const { sizes } = inspectZipBeforeExpansion(bytes);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = bytes.byteLength - 22;
    while (eocd >= 0 && view.getUint32(eocd, true) !== 0x06054b50) eocd -= 1;
    let offset = view.getUint32(eocd + 16, true);
    const entryCount = view.getUint16(eocd + 10, true);
    // Two names that come to the same one are one size here, both added up.
    if (sizes.size !== entryCount) return false;
    let project: Uint8Array | null = null;
    const kept: ArchiveFiles = Object.create(null);
    for (let left = entryCount; left > 0; left -= 1) {
      const flags = view.getUint16(offset + 8, true);
      const method = view.getUint16(offset + 10, true);
      const packed = view.getUint32(offset + 20, true);
      const expanded = view.getUint32(offset + 24, true);
      const nameLength = view.getUint16(offset + 28, true);
      const local = view.getUint32(offset + 42, true);
      // As unzipArchive reads it: UTF-8 only where the entry says so.
      const name = strFromU8(bytes.subarray(offset + 46, offset + 46 + nameLength), !(flags & 2048));
      offset += 46 + nameLength + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
      if (local + 30 > bytes.byteLength || view.getUint32(local, true) !== 0x04034b50) return false;
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      if (start + packed > bytes.byteLength || (method === 0 && packed !== expanded)) return false;
      const data = bytes.subarray(start, start + packed);
      if (name === "project.json") project = method === 0 ? data : inflateBounded(data, expanded, name);
      else if (method === 0) kept[name] = data;
      // Deflate makes no more than this of so many bytes: the size given cannot be true.
      else if (expanded > packed * MAX_DEFLATE_RATIO) return false;
    }
    if (!project) return false;
    await validateDocumentAndAssets(parseProjectJson(project), kept, sizes);
    return true;
  } catch {
    return false;
  }
}

/**
 * The package with another design name inside. Renaming a design on the start page changes its card only; the
 * saved package keeps the old name until the design is changed again, so whatever hands the package on writes the
 * card's name in first (#689). The description written on the start page goes in the same way, when it is given
 * (Discussion #2278), and so does what was changed beside the bodies since it was stored (`beside`). Everything else
 * stays as it was; a package that already has all of it comes back as is.
 */
export async function withLylProjectName(input: ArrayBuffer | Uint8Array, projectName: string, description?: string, beside?: LylBesideBodies): Promise<Uint8Array> {
  const bytes = projectInputBytes(input);
  const name = projectName.trim();
  const text = description === undefined ? undefined : normalizeDesignDescription(description);
  const prefix = strFromU8(bytes.subarray(0, Math.min(bytes.length, 64))).trimStart();
  if (!name || prefix.startsWith("{")) return bytes;
  const besideIn = (editor: unknown) => (beside && editor && typeof editor === "object" ? changedBesideBodies(editor as Record<string, unknown>, beside) : {});
  const matches = (card: PackagedCard | null) => card?.metadata?.projectName === name
    && (text === undefined || normalizeDesignDescription(card.metadata.description) === text) && Object.keys(besideIn(card.editor)).length === 0;
  // Only project.json is read to compare: unpacking and checking every mesh of every design
  // made backing up many large designs slow (#991). The whole package is opened only to change it.
  if (matches(packagedLylCard(await unzipProjectJson(bytes)))) return bytes;
  const { files, validated } = await readPackagedLyl(bytes);
  if (matches(validated.document as unknown as PackagedCard)) return bytes;
  const raw = parseProjectJson(files["project.json"]) as { metadata: { projectName: string; description?: string; units?: unknown }; editor?: Record<string, unknown> };
  raw.metadata.projectName = name;
  const changed = besideIn(raw.editor);
  if (raw.editor) Object.assign(raw.editor, changed);
  if (changed.workspace) raw.metadata.units = (changed.workspace as WorkplaneWorkspaceSettings).units;
  if (text !== undefined) {
    if (text) raw.metadata.description = text;
    else delete raw.metadata.description;
  }
  const nextProjectJson = strToU8(JSON.stringify(raw));
  if (nextProjectJson.byteLength > LYL_LIMITS.projectJsonBytes) throw new Error(PROJECT_TOO_LARGE_TEXT);
  // What went in without deflate (attached photos and PDF files) goes in so again (Antigravity round 40).
  const { sizes, expandedBytes, stored } = inspectZipBeforeExpansion(bytes);
  if (expandedBytes - (sizes.get("project.json") ?? 0) + nextProjectJson.byteLength > LYL_LIMITS.expandedBytes) {
    throw new Error(projectTooLargeText("1 GB"));
  }
  files["project.json"] = nextProjectJson;
  stored.delete("project.json");
  const sortedFiles = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
  let packed = await zipAsync(sortedFiles, 1, stored);
  if (packed.byteLength > LYL_LIMITS.archiveBytes) packed = await zipAsync(sortedFiles, 6, stored);
  if (packed.byteLength > LYL_LIMITS.archiveBytes) throw new Error(projectTooLargeText("512 MB"));
  return packed;
}

/** The package with this description in it under the name it has; the same bytes when it says so already, null when it cannot be read. */
export async function withLylDescription(input: Uint8Array, description: string): Promise<Uint8Array | null> {
  const card = await readLylCardText(input);
  if (!card) return null;
  return card.description === normalizeDesignDescription(description) ? input : withLylProjectName(input, card.projectName, description);
}

/**
 * Where a package carries the picture of its design, the one on the design's card: other programs, a file manager or a
 * library of models, show it without building the design (Discussion #1226). layerling itself does not read it.
 */
// LYL_THUMBNAIL_FILE is re-exported from lylConstants.ts at top of file.

/** The picture as an extra file of the package (`extraFiles`), or nothing when there is none. */
export function lylThumbnailFiles(png: Uint8Array | null | undefined): Record<string, Uint8Array> | undefined {
  return png && png.byteLength > 0 ? { [LYL_THUMBNAIL_FILE]: png } : undefined;
}

/**
 * The package with the picture of its design in it, in place of one it had; without a picture, as it is. For a package
 * written before, as the browser keeps it, on its way to the server.
 */
export async function withLylThumbnail(input: ArrayBuffer | Uint8Array, png: Uint8Array | null | undefined): Promise<Uint8Array> {
  const bytes = projectInputBytes(input);
  const prefix = strFromU8(bytes.subarray(0, Math.min(bytes.length, 64))).trimStart();
  if (!png || png.byteLength === 0 || png.byteLength > LYL_LIMITS.assetBytes || prefix.startsWith("{")) return bytes;
  const { sizes, expandedBytes, stored } = inspectZipBeforeExpansion(bytes);
  const priorBytes = sizes.get(LYL_THUMBNAIL_FILE);
  if (
    (priorBytes === undefined && sizes.size >= LYL_LIMITS.entries)
    || expandedBytes - (priorBytes ?? 0) + png.byteLength > LYL_LIMITS.expandedBytes
  ) {
    return bytes;
  }
  const files = await unzipAsync(bytes);
  files[LYL_THUMBNAIL_FILE] = png;
  stored.delete(LYL_THUMBNAIL_FILE);
  // What went in without deflate (attached photos and PDF files) goes in so again (Antigravity round 40).
  const sortedFiles = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
  let packed = await zipAsync(sortedFiles, 1, stored);
  if (packed.byteLength > LYL_LIMITS.archiveBytes) packed = await zipAsync(sortedFiles, 6, stored);
  return packed.byteLength > LYL_LIMITS.archiveBytes ? bytes : packed;
}

export async function importLylProject(input: ArrayBuffer | Uint8Array, options: ImportLylOptions = {}): Promise<LylRestoredProject> {
  const bytes = projectInputBytes(input);
  const prefix = strFromU8(bytes.subarray(0, Math.min(bytes.length, 64))).trimStart();
  if (prefix.startsWith("{")) {
    if (bytes.byteLength > LYL_LIMITS.projectJsonBytes) throw new Error("Legacy JSON project exceeds the supported size limit");
    const raw = parseProjectJson(bytes, "Legacy JSON project");
    const document = objectRecord(raw, "Legacy .lyl project");
    if (!knownSchema(document.schema)) throw new Error("This file is not a layerling project");
    if (document.formatVersion === 0) {
      const migrated = migrateV0(document);
      if (shapesNeedVasePatternMaps(migrated.shapes) || historyNeedsVasePatternMaps(migrated.history)) await ensureVasePatternMaps();
      return migrated;
    }
    if (typeof document.formatVersion === "number" && document.formatVersion > LYL_FORMAT_VERSION) {
      throw new Error(`This project uses project format ${document.formatVersion}, which requires a newer layerling version`);
    }
    throw new Error("This legacy project version is not supported");
  }

  const { files, validated } = await readPackagedLyl(bytes, options.currentStateOnly === true);
  // The letters a design brought along: its texts draw in their own font, even where the font
  // is not installed. A complete font kept in this browser wins over them.
  validateFonts(validated.document.fonts).forEach((font) => registerCustomFont(font, false, options.inPassing));
  const savedWith = validated.document.createdWithVersion;
  let restored: LylRestoredProject;
  try {
    restored = await restoreV1(validated.document, validated.assetById, files, options);
  } catch (error) {
    throw newerDesignError(savedWith, error);
  }
  if (shapesNeedVasePatternMaps(restored.shapes) || historyNeedsVasePatternMaps(restored.history)) {
    await ensureVasePatternMaps();
  }
  // Opened, but saved by a newer layerling: what it added may look different here.
  return isNewerLayerlingVersion(savedWith, LYL_CREATED_WITH_VERSION) ? { ...restored, savedWithNewerVersion: savedWith } : restored;
}

function rawMissingBodyInfo(node: unknown): LylMissingBody {
  if (!node || typeof node !== "object") return {};
  const record = node as { objectId?: unknown; definition?: unknown };
  const objectId = typeof record.objectId === "string" && record.objectId.trim() ? record.objectId : undefined;
  const def = record.definition && typeof record.definition === "object" ? record.definition as { name?: unknown } : null;
  const name = typeof def?.name === "string" && def.name.trim() ? def.name.trim() : undefined;
  return { ...(objectId ? { objectId } : {}), ...(name ? { name } : {}) };
}

function rawLegacyMissingBodyInfo(shape: unknown): LylMissingBody {
  if (!shape || typeof shape !== "object") return {};
  const record = shape as { id?: unknown; name?: unknown };
  const objectId = typeof record.id === "string" && record.id.trim() ? record.id : undefined;
  const name = typeof record.name === "string" && record.name.trim() ? record.name.trim() : undefined;
  return { ...(objectId ? { objectId } : {}), ...(name ? { name } : {}) };
}

function collectRuntimeObjectIds(shapes: readonly WorkplaneShape[], out = new Set<string>()): Set<string> {
  for (const shape of shapes) {
    out.add(shape.id);
    if (shape.groupedShapes) collectRuntimeObjectIds(shape.groupedShapes, out);
  }
  return out;
}

function validateRecoverableRootSubtree(
  rootId: string,
  nodeById: ReadonlyMap<string, LylShapeNodeV1>,
  existingPrimaryIds: ReadonlySet<string>,
  historySubtreeSize: Map<string, number>,
  expandedAlready: number,
): { ok: true; addedPrimaryIds: Set<string>; size: number } | { ok: false; limitExceeded: boolean } {
  const expandedLimit = LYL_LIMITS.objectsPerState;
  const rootNode = nodeById.get(rootId);
  if (!rootNode) return { ok: false, limitExceeded: false };
  if (existingPrimaryIds.has(rootNode.objectId)) return { ok: false, limitExceeded: false };
  const addedPrimaryIds = new Set<string>([rootNode.objectId]);
  const visiting = new Set<string>([rootId]);
  const localHistorySizes = new Map<string, number>();
  const stack: Array<{ nodeId: string; primary: boolean; node: LylShapeNodeV1; groupIndex: number; historyIndex: number; size: number }> = [
    { nodeId: rootId, primary: true, node: rootNode, groupIndex: 0, historyIndex: 0, size: 1 },
  ];
  let rootSize = 0;
  while (stack.length > 0) {
    const frame = stack[stack.length - 1];
    const groups = frame.node.groupedShapeNodeIds ?? [];
    const history = frame.node.edgeTreatmentHistory ?? [];
    let childId: string | undefined;
    let childPrimary = false;
    if (frame.groupIndex < groups.length) {
      childId = groups[frame.groupIndex++];
      childPrimary = frame.primary;
    } else if (frame.historyIndex < history.length) {
      childId = history[frame.historyIndex++].beforeNodeId;
      childPrimary = false;
    }
    if (childId !== undefined) {
      if (visiting.has(childId)) return { ok: false, limitExceeded: false };
      if (!childPrimary) {
        const cachedSize = localHistorySizes.get(childId) ?? historySubtreeSize.get(childId);
        if (cachedSize !== undefined) {
          frame.size += cachedSize;
          if (expandedAlready + frame.size > expandedLimit) return { ok: false, limitExceeded: true };
          continue;
        }
      }
      const childNode = nodeById.get(childId);
      if (!childNode) return { ok: false, limitExceeded: false };
      if (childPrimary) {
        if (existingPrimaryIds.has(childNode.objectId) || addedPrimaryIds.has(childNode.objectId)) {
          return { ok: false, limitExceeded: false };
        }
        addedPrimaryIds.add(childNode.objectId);
      }
      visiting.add(childId);
      stack.push({ nodeId: childId, primary: childPrimary, node: childNode, groupIndex: 0, historyIndex: 0, size: 1 });
    } else {
      visiting.delete(frame.nodeId);
      if (!frame.primary) localHistorySizes.set(frame.nodeId, frame.size);
      stack.pop();
      if (stack.length > 0) {
        const parent = stack[stack.length - 1];
        parent.size += frame.size;
        if (expandedAlready + parent.size > expandedLimit) return { ok: false, limitExceeded: true };
      } else {
        rootSize = frame.size;
        if (expandedAlready + rootSize > expandedLimit) return { ok: false, limitExceeded: true };
      }
    }
  }
  for (const [id, size] of localHistorySizes) historySubtreeSize.set(id, size);
  return { ok: true, addedPrimaryIds, size: rootSize };
}

/**
 * Attempts to recover all readable bodies from a partially damaged .lyl file while keeping every
 * archive, size, path, schema, and version guard strictly in force. Returns null when the file is
 * not a valid .lyl container, violates any size/security guard, or has no readable bodies left.
 */
export async function recoverReadableLylProject(
  input: ArrayBuffer | Uint8Array,
  options: ImportLylOptions = {},
): Promise<LylRecoveredProject | null> {
  let bytes: Uint8Array;
  try {
    bytes = projectInputBytes(input);
  } catch {
    return null;
  }
  const prefix = strFromU8(bytes.subarray(0, Math.min(bytes.length, 64))).trimStart();
  if (prefix.startsWith("{")) {
    if (bytes.byteLength > LYL_LIMITS.projectJsonBytes) return null;
    let raw: unknown;
    try {
      raw = parseProjectJson(bytes);
    } catch {
      return null;
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const doc = raw as Record<string, unknown>;
    if (!knownSchema(doc.schema) || doc.formatVersion !== 0) return null;
    if (!doc.project || typeof doc.project !== "object" || Array.isArray(doc.project)) return null;
    const project = doc.project as Record<string, unknown>;
    const rawShapes = Array.isArray(doc.shapes) ? doc.shapes : [];
    if (rawShapes.length > LYL_LIMITS.objectsPerState) return null;
    const keptShapes: WorkplaneShape[] = [];
    const seenIds = new Set<string>();
    const missingBodies: LylMissingBody[] = [];
    for (let index = 0; index < rawShapes.length; index += 1) {
      const candidate = rawShapes[index] as WorkplaneShape;
      try {
        validateLegacyRuntimeShape(candidate, `shapes[${index}]`);
        const ownIds = collectRuntimeObjectIds([candidate]);
        for (const id of ownIds) {
          if (seenIds.has(id)) throw new Error("Duplicate object ID");
        }
        ownIds.forEach((id) => seenIds.add(id));
        keptShapes.push(canonicalizeShape(withoutStaleBaseplateMagnets(candidate)));
      } catch {
        missingBodies.push(rawLegacyMissingBodyInfo(candidate));
      }
    }
    if (rawShapes.length > 0 && keptShapes.length === 0) return null;
    let droppedHistorySteps = 0;
    const rawHistory = Array.isArray(doc.history) ? doc.history : undefined;
    if (rawHistory && rawHistory.length > LYL_LIMITS.states) return null;
    let keptHistory: EditorHistoryEntry[] | undefined;
    if (rawHistory) {
      keptHistory = [];
      for (let index = 0; index < rawHistory.length; index += 1) {
        try {
          const entry = objectRecord(rawHistory[index], `history[${index}]`);
          if (!Array.isArray(entry.shapes) || entry.shapes.length > LYL_LIMITS.objectsPerState) throw new Error("Invalid history shapes");
          const entryShapes = entry.shapes as WorkplaneShape[];
          assertUniqueRuntimeObjectIds(entryShapes, `history[${index}]`);
          entryShapes.forEach((shape, shapeIndex) => validateLegacyRuntimeShape(shape, `history[${index}].shapes[${shapeIndex}]`));
          keptHistory.push({
            ...(entry as unknown as EditorHistoryEntry),
            shapes: entryShapes.map((shape) => canonicalizeShape(withoutStaleBaseplateMagnets(shape))),
          });
        } catch {
          droppedHistorySteps += 1;
        }
      }
    }
    if (keptShapes.length === 0 && missingBodies.length === 0 && droppedHistorySteps === 0) return null;
    const placementElevation = typeof doc.placementElevation === "number" && Number.isFinite(doc.placementElevation) ? doc.placementElevation : 0;
    const placementWorkplane = normalizePlacementWorkplane(doc.placementWorkplane, placementElevation);
    const hydrated = hydrateEditorHistoryState(keptShapes, keptHistory?.length ? keptHistory : undefined, undefined, "unlimited", [], placementWorkplane);
    const now = Date.now();
    const restored: LylRestoredProject = {
      sourceProjectId: undefined,
      projectName: typeof project.name === "string" && project.name.trim() ? project.name : "Imported Layerling project",
      createdAt: safeTimestamp(typeof project.createdAt === "number" ? project.createdAt : now, now),
      modifiedAt: safeTimestamp(typeof project.modifiedAt === "number" ? project.modifiedAt : now, now),
      shapes: hydrated.entries[hydrated.index]?.shapes ?? keptShapes,
      history: hydrated.entries,
      historyIndex: hydrated.index,
      assets: [],
      workspace: normalizeWorkspaceSettings(doc.workspace),
      snapGrid: normalizeSnapGrid(doc.snapGrid),
      placementElevation,
      placementWorkplane,
      sketchPlacementWorkplane: normalizePlacementWorkplane(doc.sketchPlacementWorkplane),
      migratedFromVersion: 0,
    };
    if (shapesNeedVasePatternMaps(restored.shapes) || historyNeedsVasePatternMaps(restored.history)) await ensureVasePatternMaps();
    return { project: restored, missingBodies, droppedHistorySteps, droppedAttachments: 0 };
  }

  // Packaged .lyl: all zip size, entry, ratio, and path guards stay strictly in force.
  let files: ArchiveFiles;
  let raw: unknown;
  try {
    inspectZipBeforeExpansion(bytes);
    let partial = false;
    try {
      files = await unzipAsync(bytes);
    } catch {
      // A single corrupt compressed asset entry must not block recovering the rest of the archive:
      // unpack project.json alone first, then recover each listed asset entry individually.
      const metaFiles = await unzipOnly(bytes, new Set(["project.json"]));
      partial = true;
      files = Object.assign(Object.create(null), { "project.json": metaFiles["project.json"] }) as ArchiveFiles;
    }
    raw = parseProjectJson(files["project.json"]);
    if (partial) {
      const rawAssets = raw && typeof raw === "object" && Array.isArray((raw as { assets?: unknown }).assets)
        ? (raw as { assets: unknown[] }).assets
        : [];
      // A corrupt entry several assets name is tried once: each try reads the archive's directory again.
      const tried = new Set<string>();
      for (const entry of rawAssets) {
        const entryPath = entry && typeof entry === "object" && typeof (entry as { path?: unknown }).path === "string"
          ? (entry as { path: string }).path
          : null;
        if (!entryPath || !safeArchivePath(entryPath) || files[entryPath] || tried.has(entryPath)) continue;
        tried.add(entryPath);
        try {
          const single = await unzipOnly(bytes, new Set([entryPath]));
          if (single[entryPath] instanceof Uint8Array) files[entryPath] = single[entryPath];
        } catch {
          // Leave corrupt entry out so only dependent bodies are dropped cleanly.
        }
      }
    }
  } catch {
    return null;
  }

  let document: LylProjectDocumentV1;
  let createdAt: number;
  let modifiedAt: number;
  try {
    document = objectRecord(raw, "project.json") as unknown as LylProjectDocumentV1;
    if (!knownSchema(document.schema)) return null;
    if (!Number.isInteger(document.formatVersion)) return null;
    if (document.formatVersion > LYL_NEWEST_READABLE_FORMAT_VERSION || document.formatVersion < LYL_OLDEST_READABLE_FORMAT_VERSION) return null;
    if (!Number.isInteger(document.minimumReaderVersion) || document.minimumReaderVersion > LYL_NEWEST_READABLE_FORMAT_VERSION) return null;
    const metadata = objectRecord(document.metadata, "metadata");
    stringValue(metadata.projectName, "metadata.projectName");
    createdAt = parseIsoTimestamp(metadata.createdAt, "metadata.createdAt");
    modifiedAt = parseIsoTimestamp(metadata.modifiedAt, "metadata.modifiedAt");
    if (!Array.isArray(document.assets) || !Array.isArray(document.states) || !Array.isArray(document.history?.entries)) return null;
    if (document.states.length === 0 || document.states.length > LYL_LIMITS.states) return null;
    if (document.history.entries.length > LYL_LIMITS.states) return null;
    if (Array.isArray(document.features) && document.features.length > LYL_LIMITS.features) return null;
    const editor = objectRecord(document.editor, "editor");
    finiteNumber(editor.placementElevation, "editor.placementElevation");
    for (const fieldName of ["placementWorkplane", "sketchPlacementWorkplane"] as const) {
      if (editor[fieldName] === undefined) continue;
      const workplane = objectRecord(editor[fieldName], `editor.${fieldName}`);
      for (const field of ["origin", "normal", "xAxis", "zAxis"] as const) {
        const coordinates = objectRecord(workplane[field], `editor.${fieldName}.${field}`);
        finiteNumber(coordinates.x, `editor.${fieldName}.${field}.x`);
        finiteNumber(coordinates.y, `editor.${fieldName}.${field}.y`);
        finiteNumber(coordinates.z, `editor.${fieldName}.${field}.z`);
      }
    }
  } catch {
    return null;
  }

  // Per-asset checks: security/size guards fail the whole file; missing/corrupt asset files are left out so only dependent bodies drop.
  const assetById = new Map<string, LylAssetRecordV1>();
  const seenAssetIds = new Set<string>();
  const seenAssetPaths = new Set<string>();
  const candidateAssets: Array<{ asset: LylAssetRecordV1; bytes: Uint8Array }> = [];
  for (let index = 0; index < document.assets.length; index += 1) {
    const asset = document.assets[index];
    if (!asset || typeof asset !== "object") continue;
    if (typeof asset.id !== "string" || !asset.id.trim()) continue;
    if (seenAssetIds.has(asset.id)) return null;
    seenAssetIds.add(asset.id);
    if (typeof asset.path !== "string" || !safeArchivePath(asset.path) || seenAssetPaths.has(asset.path)) return null;
    seenAssetPaths.add(asset.path);
    if (typeof asset.byteLength === "number" && asset.byteLength > LYL_LIMITS.assetBytes) return null;
    if (!LYL_ASSET_KINDS.includes(asset.kind)) continue;
    const entryBytes = files[asset.path];
    if (!(entryBytes instanceof Uint8Array)) continue;
    if (entryBytes.byteLength > LYL_LIMITS.assetBytes) return null;
    if (typeof asset.byteLength !== "number" || entryBytes.byteLength !== asset.byteLength) continue;
    candidateAssets.push({ asset, bytes: entryBytes });
  }
  const hashes = await Promise.all(candidateAssets.map(({ bytes: entryBytes }) => sha256Hex(entryBytes)));
  for (let index = 0; index < candidateAssets.length; index += 1) {
    const { asset, bytes: entryBytes } = candidateAssets[index];
    if (hashes[index] !== asset.sha256) continue;
    if (asset.kind === "source" && !["stl", "obj", "svg", "step", "3mf"].includes(asset.sourceFormat ?? "")) continue;
    if (asset.kind === "image" && (typeof asset.mediaType !== "string" || !asset.mediaType.trim() || /[;,\s]/.test(asset.mediaType))) continue;
    if (asset.kind === "attachment") {
      const type = attachmentTypeForMediaType(asset.mediaType);
      if (!type || entryBytes.byteLength === 0 || entryBytes.byteLength > type.maxBytes || type.check(entryBytes)) continue;
    }
    assetById.set(asset.id, asset);
  }

  // Fonts: register whichever embedded fonts are valid; ignore corrupt fonts so texts fall back to default.
  if (Array.isArray(document.fonts) && document.fonts.length <= LYL_MAX_FONTS) {
    for (const rawFont of document.fonts) {
      try {
        validateFonts([rawFont]).forEach((font) => registerCustomFont(font, false, options.inPassing));
      } catch {
        // Leave out unreadable custom font.
      }
    }
  }

  // Attachments: keep valid attachments whose files passed integrity checks; drop missing or broken ones.
  let droppedAttachments = 0;
  const keptAttachmentRecords: LylAttachmentV3[] = [];
  if (document.attachments !== undefined) {
    if (document.formatVersion >= LYL_ATTACHMENTS_FORMAT_VERSION && Array.isArray(document.attachments)) {
      const attachmentIds = new Set<string>();
      for (const entry of document.attachments) {
        try {
          const record = objectRecord(entry, "attachment");
          const id = stringValue(record.id, "attachment.id");
          const fileName = stringValue(record.fileName, "attachment.fileName");
          const assetId = stringValue(record.assetId, "attachment.assetId");
          if (attachmentIds.has(id)) throw new Error("Duplicate attachment ID");
          const asset = assetById.get(assetId);
          if (!asset || asset.kind !== "attachment") throw new Error("Missing attachment file");
          const type = attachmentTypeForFileName(fileName);
          if (!type || type.mediaType !== asset.mediaType || type.formatVersion > document.formatVersion) throw new Error("Invalid attachment type");
          attachmentIds.add(id);
          keptAttachmentRecords.push({ id, fileName, assetId });
        } catch {
          droppedAttachments += 1;
        }
      }
      if (keptAttachmentRecords.length > 0) {
        const listProblem = attachmentListProblem(keptAttachmentRecords.map((record) => ({ name: record.fileName, byteLength: assetById.get(record.assetId)?.byteLength ?? 0 })));
        const neededVersion = attachmentsFormatVersion(keptAttachmentRecords.map((record) => assetById.get(record.assetId)!));
        if (listProblem || (neededVersion !== undefined && neededVersion > document.formatVersion)) {
          droppedAttachments += keptAttachmentRecords.length;
          keptAttachmentRecords.length = 0;
        }
      }
    } else if (Array.isArray(document.attachments)) {
      droppedAttachments = document.attachments.length;
    }
  }

  try {
    statesFromNodePool(document as unknown as Record<string, unknown>, document.states, true);
  } catch {
    return null;
  }
  // Map states by id and locate the active scene state.
  const rawStateById = new Map<string, { state: LylStateV1; index: number }>();
  for (let index = 0; index < document.states.length; index += 1) {
    const state = document.states[index];
    if (!state || typeof state !== "object" || typeof state.id !== "string" || !state.id.trim()) continue;
    if (rawStateById.has(state.id)) return null;
    if (Array.isArray(state.nodes) && state.nodes.length > LYL_LIMITS.objectsPerState) return null;
    rawStateById.set(state.id, { state, index });
  }
  const sceneRecord = rawStateById.get(document.sceneStateId);
  if (!sceneRecord || !Array.isArray(sceneRecord.state.nodes) || !Array.isArray(sceneRecord.state.rootNodeIds)) return null;

  const runtimeAssetByArchiveId = new Map<string, ProjectAsset>();
  for (const asset of assetById.values()) {
    if (asset.kind !== "source") continue;
    const entryBytes = new Uint8Array(files[asset.path]);
    runtimeAssetByArchiveId.set(asset.id, normalizeProjectAsset({
      id: asset.id,
      name: asset.fileName ?? `Imported ${asset.sourceFormat?.toUpperCase() ?? "asset"}`,
      mediaType: asset.mediaType,
      sourceFormat: asset.sourceFormat as ProjectAssetSourceFormat,
      bytes: entryBytes,
      byteLength: entryBytes.byteLength,
      sha256: asset.sha256,
    }));
  }

  const sourceMeshCache = new Map<string, Promise<NonNullable<WorkplaneShape["importedMesh"]>>>();
  const derivedMeshCache = new Map<string, ReturnType<typeof decodeMeshCache>>();
  const displayEdgeCache = new Map<string, CadDisplayEdge[]>();
  const sourceImporter = options.sourceImporter ?? defaultSourceImporter;

  // As in validateDocumentAndAssets, a node of the pool is checked once for all its listings; null when it cannot be read.
  const checkedPoolNodes = new Map<number, LylShapeNodeV1["definition"] | null>();
  const validateStateNodes = (state: LylStateV1, stateIndex: number) => {
    const validNodes = new Map<string, LylShapeNodeV1>();
    const seenNodeIds = new Set<string>();
    const duplicateNodeIds = new Set<string>();
    const rawNodesById = new Map<string, unknown>();
    for (let nodeIndex = 0; nodeIndex < state.nodes.length; nodeIndex += 1) {
      const rawNode = state.nodes[nodeIndex];
      const rawNodeId = rawNode && typeof rawNode === "object" && typeof rawNode.nodeId === "string" ? rawNode.nodeId : null;
      if (rawNodeId && !rawNodesById.has(rawNodeId)) rawNodesById.set(rawNodeId, rawNode);
      if (rawNodeId) {
        if (seenNodeIds.has(rawNodeId)) {
          duplicateNodeIds.add(rawNodeId);
          validNodes.delete(rawNodeId);
          continue;
        }
        seenNodeIds.add(rawNodeId);
      }
      const number = rawNode && typeof rawNode === "object" ? poolNumbers.get(rawNode) : undefined;
      const checked = number === undefined ? undefined : checkedPoolNodes.get(number);
      if (checked === null) continue;
      try {
        // Clone definition shallowly (and its paint array) so restorePaint does not mutate the parsed JSON.
        const rawDef = rawNode && typeof rawNode === "object" && rawNode.definition && typeof rawNode.definition === "object"
          ? { ...(rawNode.definition as Record<string, unknown>) }
          : rawNode?.definition;
        const clonedNode: LylShapeNodeV1 = { ...rawNode, definition: checked ?? rawDef as Record<string, unknown> };
        if (!checked) {
          if (number !== undefined) checkedPoolNodes.set(number, null);
          validateSingleShapeNode(clonedNode, state.id, stateIndex, nodeIndex, document.formatVersion, assetById, files);
          if (number !== undefined) checkedPoolNodes.set(number, clonedNode.definition);
        }
        const { nodeId } = clonedNode;
        if (duplicateNodeIds.has(nodeId) || validNodes.has(nodeId)) {
          duplicateNodeIds.add(nodeId);
          validNodes.delete(nodeId);
          continue;
        }
        validNodes.set(nodeId, clonedNode);
      } catch {
        // Unreadable node: omitted from validNodes so any root or group depending on it is dropped cleanly.
      }
    }
    return { validNodes, rawNodesById };
  };

  // Active scene: recover every readable root body; drop any unreadable root or group cleanly.
  const { validNodes: sceneValidNodes, rawNodesById: sceneRawNodesById } = validateStateNodes(sceneRecord.state, sceneRecord.index);
  const scenePrimaryIds = new Set<string>();
  const sceneHistorySizes = new Map<string, number>();
  let sceneExpandedTotal = 0;
  const recoveredSceneShapes: WorkplaneShape[] = [];
  const missingBodies: LylMissingBody[] = [];
  for (const rawRootId of sceneRecord.state.rootNodeIds) {
    if (typeof rawRootId !== "string" || !rawRootId.trim()) {
      missingBodies.push({});
      continue;
    }
    const subtree = validateRecoverableRootSubtree(rawRootId, sceneValidNodes, scenePrimaryIds, sceneHistorySizes, sceneExpandedTotal);
    if (!subtree.ok) {
      if (subtree.limitExceeded) return null;
      missingBodies.push(rawMissingBodyInfo(sceneRawNodesById.get(rawRootId)));
      continue;
    }
    try {
      const shape = await restoreShapeFromNode(
        rawRootId,
        sceneValidNodes,
        assetById,
        files,
        runtimeAssetByArchiveId,
        sourceMeshCache,
        derivedMeshCache,
        displayEdgeCache,
        sourceImporter,
      );
      subtree.addedPrimaryIds.forEach((id) => scenePrimaryIds.add(id));
      sceneExpandedTotal += subtree.size;
      recoveredSceneShapes.push(shape);
    } catch {
      missingBodies.push(rawMissingBodyInfo(sceneRawNodesById.get(rawRootId)));
    }
  }
  // All bodies in the active scene are broken -> nothing readable to offer.
  if (sceneRecord.state.rootNodeIds.length > 0 && recoveredSceneShapes.length === 0) return null;

  const restoredStates = new Map<string, WorkplaneShape[]>();
  const restoredNotes = new Map<string, WorkplaneNote[]>();
  const canonicalSceneShapes = canonicalShapeList(recoveredSceneShapes);
  restoredStates.set(document.sceneStateId, canonicalSceneShapes);
  restoredNotes.set(document.sceneStateId, normalizeNotes(sceneRecord.state.notes));

  // Restore non-active history states: a history step that needs any broken body or group is dropped cleanly as a whole.
  const referencedHistoryStateIds = new Set<string>();
  for (const rawEntry of document.history.entries) {
    if (rawEntry && typeof rawEntry === "object" && typeof rawEntry.stateId === "string" && rawEntry.stateId !== document.sceneStateId) {
      referencedHistoryStateIds.add(rawEntry.stateId);
    }
  }
  for (const stateId of referencedHistoryStateIds) {
    const record = rawStateById.get(stateId);
    if (!record || !Array.isArray(record.state.nodes) || !Array.isArray(record.state.rootNodeIds)) continue;
    const { validNodes } = validateStateNodes(record.state, record.index);
    const primaryIds = new Set<string>();
    const historySizes = new Map<string, number>();
    let expandedTotal = 0;
    const stateShapes: WorkplaneShape[] = [];
    let stateOk = true;
    for (const rawRootId of record.state.rootNodeIds) {
      if (typeof rawRootId !== "string" || !rawRootId.trim()) {
        stateOk = false;
        break;
      }
      const subtree = validateRecoverableRootSubtree(rawRootId, validNodes, primaryIds, historySizes, expandedTotal);
      if (!subtree.ok) {
        if (subtree.limitExceeded) return null;
        stateOk = false;
        break;
      }
      try {
        const shape = await restoreShapeFromNode(
          rawRootId,
          validNodes,
          assetById,
          files,
          runtimeAssetByArchiveId,
          sourceMeshCache,
          derivedMeshCache,
          displayEdgeCache,
          sourceImporter,
        );
        subtree.addedPrimaryIds.forEach((id) => primaryIds.add(id));
        expandedTotal += subtree.size;
        stateShapes.push(shape);
      } catch {
        stateOk = false;
        break;
      }
    }
    if (stateOk) {
      restoredStates.set(stateId, canonicalShapeList(stateShapes));
      restoredNotes.set(stateId, normalizeNotes(record.state.notes));
    }
  }

  // Rebuild history cleanly without broken steps, keeping the active scene selected.
  const keptHistory: EditorHistoryEntry[] = [];
  let droppedHistorySteps = 0;
  let activeHistoryIndex = -1;
  const originalIndex = Number.isInteger(document.history.index) ? document.history.index : -1;
  for (let index = 0; index < document.history.entries.length; index += 1) {
    const rawEntry = document.history.entries[index];
    if (!rawEntry || typeof rawEntry !== "object" || typeof rawEntry.stateId !== "string") {
      droppedHistorySteps += 1;
      continue;
    }
    const stateShapes = restoredStates.get(rawEntry.stateId);
    if (!stateShapes) {
      droppedHistorySteps += 1;
      continue;
    }
    const validIds = collectRuntimeObjectIds(stateShapes);
    const selectedObjectIds = Array.isArray(rawEntry.selectedObjectIds)
      ? rawEntry.selectedObjectIds.filter((id): id is string => typeof id === "string" && validIds.has(id))
      : [];
    const recordedAt = typeof rawEntry.recordedAt === "string" ? historyRecordedAt(rawEntry.recordedAt) : undefined;
    keptHistory.push(withHistoryPlateChange(
      editorHistoryEntry(stateShapes, selectedObjectIds, restoredNotes.get(rawEntry.stateId) ?? [], rawEntry.workplane, recordedAt),
      normalizeHistoryPlateChange(rawEntry.plates),
    ));
    if (index === originalIndex && rawEntry.stateId === document.sceneStateId) {
      activeHistoryIndex = keptHistory.length - 1;
    } else if (activeHistoryIndex < 0 && rawEntry.stateId === document.sceneStateId) {
      activeHistoryIndex = keptHistory.length - 1;
    }
  }
  const placementWorkplane = normalizePlacementWorkplane(document.editor.placementWorkplane, document.editor.placementElevation);
  if (activeHistoryIndex < 0) {
    keptHistory.push(editorHistoryEntry(canonicalSceneShapes, [], restoredNotes.get(document.sceneStateId) ?? [], placementWorkplane));
    activeHistoryIndex = keptHistory.length - 1;
  }
  if (canonicalSceneShapes.length === 0 && missingBodies.length === 0 && droppedHistorySteps === 0 && droppedAttachments === 0) return null;

  const hydrated = hydrateEditorHistoryState(canonicalSceneShapes, keptHistory, activeHistoryIndex, "unlimited", restoredNotes.get(document.sceneStateId) ?? [], placementWorkplane);
  const restoredView = normalizeDesignView(document.editor.view);
  const restoredSavedViews = normalizeSavedViews(document.editor.savedViews);
  const restoredSelectionSets = normalizeSelectionSets(document.editor.selectionSets);
  const restoredDrawingInfo = normalizeDesignDrawingInfo(document.editor.drawingInfo);
  const restoredPresentationText = normalizePresentationText(document.editor.presentationText);
  const restoredCornerRulers = normalizeSavedCornerRulers(document.editor.cornerRulers);
  const restoredTape = normalizeSavedTape(document.editor.tapeMeasurements);
  const attachments: ProjectAttachment[] = keptAttachmentRecords.map((record) => {
    const asset = assetById.get(record.assetId) as LylAssetRecordV1;
    const entryBytes = new Uint8Array(files[asset.path]);
    return { id: record.id, name: record.fileName, mediaType: asset.mediaType, bytes: entryBytes, byteLength: entryBytes.byteLength, sha256: asset.sha256 };
  });
  // Only retain source assets referenced by surviving shapes so broken/unused assets do not bloat the copy.
  const usedSourceAssetIds = new Set<string>();
  const collectUsedSources = (shapes: readonly WorkplaneShape[]) => {
    for (const shape of shapes) {
      if (shape.importedMesh?.assetId) usedSourceAssetIds.add(shape.importedMesh.assetId);
      if (shape.groupedShapes) collectUsedSources(shape.groupedShapes);
      shape.edgeTreatmentHistory?.forEach((entry) => collectUsedSources([entry.before]));
    }
  };
  hydrated.entries.forEach((entry) => collectUsedSources(entry.shapes));
  const keptAssets = [...runtimeAssetByArchiveId.values()].filter((asset) => usedSourceAssetIds.has(asset.id));

  const savedWith = document.createdWithVersion;
  const restored: LylRestoredProject = {
    sourceProjectId: undefined,
    projectName: document.metadata.projectName,
    ...(normalizeDesignDescription(document.metadata.description) ? { description: normalizeDesignDescription(document.metadata.description) } : {}),
    createdAt,
    modifiedAt,
    shapes: hydrated.entries[hydrated.index]?.shapes ?? canonicalSceneShapes,
    notes: hydrated.entries[hydrated.index]?.notes ?? restoredNotes.get(document.sceneStateId) ?? [],
    history: hydrated.entries,
    historyIndex: hydrated.index,
    assets: keptAssets,
    ...(attachments.length > 0 ? { attachments } : {}),
    workspace: normalizeWorkspaceSettings(document.editor.workspace),
    snapGrid: normalizeSnapGrid(document.editor.snapGrid),
    placementElevation: document.editor.placementElevation,
    placementWorkplane,
    sketchPlacementWorkplane: normalizePlacementWorkplane(document.editor.sketchPlacementWorkplane),
    ...(restoredView ? { view: restoredView } : {}),
    ...(restoredSavedViews ? { savedViews: restoredSavedViews } : {}),
    ...(restoredSelectionSets ? { selectionSets: restoredSelectionSets } : {}),
    ...(restoredDrawingInfo ? { drawingInfo: restoredDrawingInfo } : {}),
    ...(restoredPresentationText ? { presentationText: restoredPresentationText } : {}),
    ...(restoredCornerRulers ? { cornerRulers: restoredCornerRulers } : {}),
    ...(restoredTape ? { tapeMeasurements: restoredTape } : {}),
    ...(document.formatVersion < LYL_FORMAT_VERSION ? { migratedFromVersion: document.formatVersion } : {}),
    ...(isNewerLayerlingVersion(savedWith, LYL_CREATED_WITH_VERSION) ? { savedWithNewerVersion: savedWith } : {}),
  };
  if (shapesNeedVasePatternMaps(restored.shapes) || historyNeedsVasePatternMaps(restored.history)) {
    await ensureVasePatternMaps();
  }
  return { project: restored, missingBodies, droppedHistorySteps, droppedAttachments };
}
