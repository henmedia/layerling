"use client";

import { FolderOpen, Maximize2, Minimize2, Minus, Plus, RotateCcw, Scan, Shapes, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { MovableToolPanel, onPanelKeyDown } from "@/components/workplane/MovableToolPanel";
import { TOOL_PHOTO_SIDE, toolDrawingFromSvg, toolDrawingPicture, toolInsertProblemText, toolPdfPage, toolPhotoSheet, type ToolDrawing } from "@/lib/editorToolInsert";
import { numberLocale, t } from "@/lib/i18n";
import { displayToMillimeters, formatFractionalInches, formatGapWithUnit, formatLengthsWithUnit, formatMeasurementNumber, lengthDisplayUnit, millimetersToDisplay, parseLengthInput, showsInchFractions } from "@/lib/measurementUnits";
import { isPdfFile } from "@/lib/pdfPicture";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";
import {
  MAX_PAPER_SIDE,
  MIN_PAPER_SIDE,
  PAPER_FORMAT_IDS,
  PAPER_FORMAT_NAMES,
  paperCornerReach,
  uprightPaperCorners,
  type PaperCorners,
  type PaperFormat,
} from "@/lib/paperPhoto";
import { MAX_PICTURE_ZOOM, PICTURE_ZOOM_STEP, partWithin, pictureZoomOf, scaledPart, zoomedPart, type PicturePart } from "@/lib/pictureZoom";
import { isPictureFile, PICTURE_FILE_ACCEPT, picturePixels } from "@/lib/pictureIcon";
import type { TracePoint } from "@/lib/pictureTrace";
import type { RasterPixels } from "@/lib/rasterTrace";
import {
  boxOfRings,
  defaultToolSensitivity,
  MAX_DRAWING_WIDTH,
  MAX_KEPT_POCKET_NODES,
  MAX_TOOL_INSERT_CHAMFER,
  MAX_TOOL_INSERT_CLEARANCE,
  MAX_TOOL_INSERT_CORNER_RADIUS,
  MAX_TOOL_INSERT_FLOOR,
  MAX_TOOL_INSERT_GRIP,
  MAX_TOOL_INSERT_GRIP_DEPTH,
  MAX_TOOL_INSERT_GRIPS,
  MAX_TOOL_INSERT_LABEL_DEPTH,
  MAX_TOOL_INSERT_LABEL_LENGTH,
  MAX_TOOL_INSERT_LABEL_SIZE,
  MAX_TOOL_INSERT_LABELS,
  MAX_TOOL_INSERT_POCKET_DEPTH,
  MAX_TOOL_INSERT_RIM,
  MAX_TOOL_INSERT_SIZE,
  MAX_TOOL_INSERT_SMOOTHING,
  MIN_DRAWING_WIDTH,
  MIN_TOOL_INSERT_CLEARANCE,
  MIN_TOOL_INSERT_FLOOR,
  MIN_TOOL_INSERT_GRIP,
  MIN_TOOL_INSERT_GRIP_DEPTH,
  MIN_TOOL_INSERT_LABEL_DEPTH,
  MIN_TOOL_INSERT_LABEL_SIZE,
  MIN_TOOL_INSERT_POCKET_DEPTH,
  MIN_TOOL_INSERT_RIM,
  MIN_TOOL_INSERT_SIZE,
  normalizeToolInsertGripDepth,
  outlinesPicture,
  pocketContains,
  pocketOutline,
  pocketPathData,
  TOOL_INSERT_DEFAULTS,
  TOOL_INSERT_GRIP_SHAPES,
  toolField,
  type PocketOutline,
  type PocketRing,
  type ToolField,
  type ToolInsertBase,
  type ToolInsertRecord,
  type ToolInsertSettings,
  type ToolPicture,
  toolInsertGripDepth,
} from "@/lib/toolInsert";
import {
  clashingPockets,
  correctedOutline,
  correctedWithout,
  foundPocket,
  labelsOfChangedCorrections,
  labelsOfChangedPocket,
  outlinePointsPathData,
  outlineSpotAt,
  outlineWithoutPoint,
  outlineWithPointAdded,
  outlineWithPointAt,
  scaledCorrections,
  withPocketCorrection,
  type PocketCorrection,
} from "@/lib/toolInsertOutline";
import { labelOfPocket, labelPathData, loadToolInsertLabelFonts, numberedPockets, pocketSpot, toolInsertLayout, withPocketLabel } from "@/lib/toolInsertLabels";
import {
  MAX_TOOL_INSERT_TEST_THICKNESS,
  MIN_TOOL_INSERT_TEST_THICKNESS,
  TOOL_INSERT_TEST_DEFAULTS,
  TOOL_INSERT_TEST_PARTS,
  toolInsertTestPlan,
  type ToolInsertTest,
} from "@/lib/toolInsertTest";
import { MAX_TOOL_INSERT_INLAY_GAP, MIN_TOOL_INSERT_INLAY_GAP, TOOL_INSERT_INLAY_DEFAULTS, type ToolInsertInlay } from "@/lib/toolInsertInlay";
import {
  deleteToolInsertPreset,
  MAX_TOOL_INSERT_PRESET_NAME,
  readToolInsertPaper,
  readToolInsertPresets,
  readToolInsertSettings,
  sameToolInsertBasics,
  saveToolInsertPreset,
  toolInsertBasics,
  toolInsertPresetName,
  writeToolInsertPaper,
  writeToolInsertSettings,
  type ToolInsertBasics,
} from "@/lib/toolInsertMemory";
import { useLanguage } from "@/lib/useLanguage";
import { settingHintProps } from "@/lib/settingHelpCard";
import { useModalDialog } from "@/lib/useModalDialog";
import { pointerIn, reachIn, usePictureZoom } from "@/lib/usePictureZoom";
import { localizedThrownError } from "@/lib/userErrors";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";
import { capturePointer } from "@/lib/pointerCapture";

const BASES: readonly ToolInsertBase[] = ["box", "gridfinity"];
type View = "sheet" | "pockets";
const VIEWS: readonly View[] = ["sheet", "pockets"];
/** What a click in the pockets' picture does: set a grip recess, take a pocket out (and put it back), or change the pockets' outlines. */
type ClickMode = "grip" | "pocket" | "outline";
const CLICK_MODES: readonly ClickMode[] = ["grip", "pocket", "outline"];

/** How long the settings must rest before the pockets are found again, in ms: a slider being dragged finds them once it stops. */
const OUTLINE_PAUSE = 90;
/** A grip recess moved by less than this many pixels was clicked, not dragged: the click takes it out. */
const CLICK_SLACK = 4;
/** How near an outline's point or line the pointer takes hold of it, in pixels: a finger hides more than a mouse's arrow. */
const OUTLINE_REACH = 9;
const OUTLINE_TOUCH_REACH = 18;

const errorText = (reason: unknown) => localizedThrownError(reason);
/** How many cells: a whole number, or one and a half. */
const formatCells = (value: number) => (Math.round(value * 100) / 100).toLocaleString(numberLocale(), { maximumFractionDigits: 2 });

/** Formats a stored millimetre length for the paper and drawing width inputs in the active workspace unit; bit-identical in mm. */
function formatToolInsertLength(valueMm: number, workspace: WorkplaneWorkspaceSettings): string {
  const unit = lengthDisplayUnit(workspace);
  if (unit.millimetersPerUnit === 1) return String(valueMm);
  const shown = millimetersToDisplay(valueMm, workspace);
  if (unit.label === "in" && showsInchFractions(workspace)) {
    const fraction = formatFractionalInches(shown);
    if (fraction !== "0" || Math.abs(shown) < 0.5e-6) return fraction;
  }
  return formatMeasurementNumber(shown, workspace.accuracy);
}

/** Parses a paper or drawing length typed in the active workspace unit back to millimetres; bit-identical in mm. */
function parseToolInsertLength(text: string, workspace: WorkplaneWorkspaceSettings): number {
  const parsed = parseLengthInput(text, workspace);
  if (!Number.isFinite(parsed)) return Number.NaN;
  const unit = lengthDisplayUnit(workspace);
  if (unit.millimetersPerUnit === 1) return parsed;
  const mm = displayToMillimeters(parsed, workspace);
  return mm === 0 ? 0 : Number(mm.toPrecision(12));
}

/** A picture's pixels as an address an image element shows; null where the browser draws no canvas. */
function pixelsUrl(pixels: RasterPixels) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = pixels.width;
    canvas.height = pixels.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.putImageData(new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height), 0, 0);
    return canvas.toDataURL("image/jpeg", 0.85);
  } catch {
    return null;
  }
}

type Source =
  | { kind: "photo"; photo: RasterPixels; url: string | null }
  | { kind: "drawing"; drawing: ToolDrawing }
  // True to scale as it comes (Discussion #3249): the first page of a PDF with its size in mm, or shapes of the design seen from above.
  | { kind: "sized"; picture: ToolPicture; page: { width: number; height: number } | null };

/** The shapes selected in the design, whose outlines from above can be the tools (Discussion #3249): a name for them, and the outlines in mm. */
export type ToolInsertSelection = { name: string; outlines: () => Promise<Array<Array<readonly [number, number]>>> };

/** What the window had chosen when it made an insert: the photo or drawing and how the sheet was read out of it. */
type Chosen = {
  fileName: string;
  source: Source;
  format: PaperFormat;
  paperWidthMm: number;
  paperHeightMm: number;
  corners: PaperCorners | null;
  sheetFound: boolean;
  drawingWidthMm: number | null;
  dropped: TracePoint[];
  corrections: PocketCorrection[];
};

/**
 * The photos and drawings the last inserts were made from, by the insert's id, for as long as the editor is open
 * (Discussion #2427): opened again, the window finds the pockets anew in the same photo, so the room round the tools
 * and the rest can still be changed. A project keeps only the pockets; a photo is large, so only the last few are held.
 */
const chosenFor = new Map<string, Chosen>();
const KEPT_CHOICES = 3;
const KEPT_CHOICES_BYTES = 32 * 1024 * 1024;

registerSessionCacheCleanup(() => {
  chosenFor.clear();
});

function chosenBytes(chosen: Chosen) {
  if (chosen.source.kind === "sized") return chosen.source.picture.pixels.data.byteLength + (chosen.source.picture.outside?.byteLength ?? 0);
  if (chosen.source.kind !== "photo") return 0;
  return chosen.source.photo.data.byteLength + (chosen.source.url?.length ?? 0) * 2;
}
function pocketRingsSignature(rings: readonly PocketRing[]): string {
  return rings.map((ring) => ring.nodes.map((node) => [
    node.x,
    node.y,
    node.corner ? 1 : 0,
    node.handleIn ? `${node.handleIn.x},${node.handleIn.y}` : "",
    node.handleOut ? `${node.handleOut.x},${node.handleOut.y}` : "",
  ].join(":")).join(";")).join("|");
}
function chosenKey(projectId: string | null | undefined, id: string, rings: readonly PocketRing[]): string {
  return `${projectId ?? ""}\0${id}\0${pocketRingsSignature(rings)}`;
}
function rememberChosen(key: string, chosen: Chosen) {
  chosenFor.delete(key);
  chosenFor.set(key, chosen);
  trimByteLru(chosenFor, KEPT_CHOICES, KEPT_CHOICES_BYTES, chosenBytes);
}

/**
 * The tool insert window: the shape library's Tool insert opens it. Browse for a photo of the tools lying
 * on a sheet of paper, for an SVG drawing of them or for a PDF, or take the shapes selected in the design (Discussion
 * #3249). A new insert starts with the settings of the last one, and sets of settings can be saved under a name. The sheet is found in the photo and gives the scale;
 * its corners can be dragged where it was not found well. The picture then shows the pockets as they will
 * be cut, with the room round each tool, the insert's edge, and the grip recesses: a click sets one, a
 * drag moves it, a click on it takes it out. Switched over, a click takes a pocket out where something was
 * taken for a tool that is none, and puts it back, or the pockets' outlines are changed point by point where the picture
 * did not give them well, as beside a shadow (Discussion #2427). Every pocket has a text field for its label, which is engraved beside
 * it and dragged in the picture to move it (Discussion #3084). Once a photo, drawing or PDF is chosen the window is shown
 * large over the editor, with the picture beside the settings (Discussion #2427); it can be made small again. The picture
 * can be zoomed into where many small tools lie close together. OK makes the insert on the plate.
 *
 * Opened again for an insert from its properties panel (`editing`, Discussion #2427), the window starts with the
 * settings and pockets the insert was made with, and its button makes the insert anew where it stands. While the editor
 * is open it still has the photo it was made from, so everything can be changed; from a saved project only the pockets
 * are kept, and choosing the photo again finds them anew.
 *
 * Under "Test print" it puts thin pieces on the plate, to try the tools' outlines and the insert's outside edge before
 * the insert itself is printed; the window stays open for that. Under "Coloured inlays" it puts loose pieces in the
 * pockets' own shape there, to print in another colour and lay in the pockets.
 */
export function ToolInsertPanel({ workspace, projectId = null, editing = null, selection = null, onClose, onCreate, onTestPrint, onInlays }: {
  workspace: WorkplaneWorkspaceSettings;
  projectId?: string | null;
  editing?: { id: string; record: ToolInsertRecord } | null;
  selection?: ToolInsertSelection | null;
  onClose: () => void;
  onCreate: (outline: PocketOutline, settings: ToolInsertSettings) => Promise<string | void>;
  /** Puts the test print on the plate; gives the sentence why it could not, or null. */
  onTestPrint?: (outline: PocketOutline, settings: ToolInsertSettings, test: ToolInsertTest) => Promise<string | null>;
  /** Puts the pockets' inlays on the plate; gives the sentence why it could not, or null. */
  onInlays?: (outline: PocketOutline, settings: ToolInsertSettings, inlay: ToolInsertInlay) => Promise<string | null>;
}) {
  useLanguage();
  // Taken once, when the window opens: the editor gives it a new key for another insert.
  const [start] = useState(() => (editing ? { record: editing.record, chosen: chosenFor.get(chosenKey(projectId, editing.id, editing.record.pockets.rings)) ?? null } : null));
  const [lastPaper] = useState(readToolInsertPaper);
  const inputRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<SVGSVGElement>(null);
  const pocketsRef = useRef<SVGSVGElement>(null);
  const [fileName, setFileName] = useState(start?.chosen?.fileName ?? "");
  const [source, setSource] = useState<Source | null>(start?.chosen?.source ?? null);
  const [format, setFormat] = useState<PaperFormat>(start?.chosen?.format ?? lastPaper.format);
  const [paperWidthMm, setPaperWidthMm] = useState(start?.chosen?.paperWidthMm ?? lastPaper.width);
  const [paperHeightMm, setPaperHeightMm] = useState(start?.chosen?.paperHeightMm ?? lastPaper.height);
  const [paperWidthDraft, setPaperWidthDraft] = useState<string | null>(null);
  const [paperHeightDraft, setPaperHeightDraft] = useState<string | null>(null);
  const [corners, setCorners] = useState<PaperCorners | null>(start?.chosen?.corners ?? null);
  const [sheetFound, setSheetFound] = useState(start?.chosen?.sheetFound ?? false);
  // The pockets an insert opened again was made with, when its photo is no longer at hand: used as they are, until a
  // photo or drawing is chosen.
  const [keptPockets, setKeptPockets] = useState<PocketOutline | null>(start && !start.chosen ? start.record.pockets : null);
  // A corner being dragged: the sheet is read out again when it is let go, not on every move.
  const [dragged, setDragged] = useState<{ index: number; corners: PaperCorners } | null>(null);
  const [drawingWidthMm, setDrawingWidthMm] = useState<number | null>(start?.chosen?.drawingWidthMm ?? null);
  const [drawingWidthDraft, setDrawingWidthDraft] = useState<string | null>(null);
  const [view, setView] = useState<View>("pockets");
  const [settings, setSettings] = useState<ToolInsertSettings>(() => start?.record.settings ?? readToolInsertSettings());
  const [presets, setPresets] = useState(readToolInsertPresets);
  // The set of settings last chosen or saved; the list shows it for as long as the settings are still the same.
  const [presetPicked, setPresetPicked] = useState("");
  const [presetName, setPresetName] = useState("");
  const [outline, setOutline] = useState<PocketOutline | null>(keptPockets);
  const [gripDrag, setGripDrag] = useState<{ id: string; startX: number; startY: number; moved: boolean } | null>(null);
  // Spots in the pockets taken out: a pocket with one in it is left out of the insert, however its outline is found again.
  const [dropped, setDropped] = useState<TracePoint[]>(start?.chosen?.dropped ?? []);
  // The pockets corrected by hand, and the corrections as they were before each step, to take the last one back.
  const [corrections, setCorrections] = useState<PocketCorrection[]>(start?.chosen?.corrections ?? []);
  const [correctionSteps, setCorrectionSteps] = useState<PocketCorrection[][]>([]);
  // An outline's point being dragged: the pocket's outline as it was shown, the one the point is moved in - with the point
  // just set, if one was -, where the point is, and the corrections, the labels and the picture's frame as they were.
  const [outlineDrag, setOutlineDrag] = useState<{ shown: PocketRing; ring: PocketRing; index: number; at: TracePoint; added: boolean; moved: boolean; startX: number; startY: number; dx: number; dy: number; corrections: PocketCorrection[]; labels: ToolInsertSettings["labels"]; frame: { left: number; top: number; width: number; height: number } } | null>(null);
  const [test, setTest] = useState<ToolInsertTest>(TOOL_INSERT_TEST_DEFAULTS);
  const [testOpen, setTestOpen] = useState(false);
  // Spots in the pockets chosen for the test print, as for those taken out: none stands for all pockets.
  const [testSpots, setTestSpots] = useState<TracePoint[]>([]);
  const [inlay, setInlay] = useState<ToolInsertInlay>(TOOL_INSERT_INLAY_DEFAULTS);
  const [inlayOpen, setInlayOpen] = useState(false);
  const [inlaySpots, setInlaySpots] = useState<TracePoint[]>([]);
  const [clickMode, setClickMode] = useState<ClickMode>("grip");
  // Large with the picture beside the settings, as soon as there is a picture to work in.
  const [enlarged, setEnlarged] = useState(Boolean(start?.chosen));
  const enlargeRef = useRef<HTMLButtonElement>(null);
  // The part of each picture that is shown, zoomed in on; null is the whole picture (Discussion #3084).
  const [sheetPart, setSheetPart] = useState<PicturePart | null>(null);
  const [pocketsPart, setPocketsPart] = useState<PicturePart | null>(null);
  // What a finger's press found, so a second finger, which makes a pinch of it, can take back what the first one did.
  const touchedRef = useRef<{ grips: ToolInsertSettings["grips"]; labels: ToolInsertSettings["labels"]; dropped: TracePoint[]; corrections: PocketCorrection[]; steps: PocketCorrection[][] } | null>(null);
  // Where the pointer is over the pockets: the recess a click would set, or the outline's point it would take, is drawn there.
  const [hover, setHover] = useState<TracePoint | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fieldRef = useRef<{ picture: ToolPicture; sensitivity: number; field: ToolField } | null>(null);
  // Past the recesses an insert opened again has, so a new one never takes the id of one already there.
  const gripCountRef = useRef(Math.max(0, ...(start?.record.settings.grips ?? []).map((grip) => Number(/^grip-(\d+)$/.exec(grip.id)?.[1] ?? 0))));
  const labelCountRef = useRef(Math.max(0, ...(start?.record.settings.labels ?? []).map((label) => Number(/^label-(\d+)$/.exec(label.id)?.[1] ?? 0))));
  // A label being dragged: which pocket's, how far the pointer lies from the label's middle, and the picture's frame as it
  // was, so the tray growing with the label does not slide the picture away under the pointer.
  const [labelDrag, setLabelDrag] = useState<{ ring: PocketRing; dx: number; dy: number; startX: number; startY: number; moved: boolean; frame: { left: number; top: number; width: number; height: number } } | null>(null);
  // The pocket whose label is being typed, shown in the picture.
  const [labelFocus, setLabelFocus] = useState<PocketRing | null>(null);
  const [lettersLoaded, setLettersLoaded] = useState(0);
  // The sheet read out when the photo was chosen: the picture below takes it as it is for the same photo, corners
  // and paper, instead of reading the sheet out of the photo a second time.
  const chosenSheetRef = useRef<{ photo: RasterPixels; corners: PaperCorners; format: PaperFormat; width: number; height: number; picture: ToolPicture | null } | null>(null);
  const change = (patch: Partial<ToolInsertSettings>) => {
    setError("");
    setSettings((current) => ({ ...current, ...patch }));
  };

  const changeTest = (patch: Partial<ToolInsertTest>) => {
    setError("");
    setTest((current) => ({ ...current, ...patch }));
  };
  const changeInlay = (patch: Partial<ToolInsertInlay>) => {
    setError("");
    setInlay((current) => ({ ...current, ...patch }));
  };

  const unit = lengthDisplayUnit(workspace);
  const unitKey = `${workspace.units}|${workspace.scale}|${workspace.inchFormat ?? ""}|${workspace.accuracy}`;
  const prevUnitRef = useRef({ key: unitKey, workspace });
  useEffect(() => {
    const prev = prevUnitRef.current;
    if (prev.key === unitKey) return;
    prevUnitRef.current = { key: unitKey, workspace };
    // Clear valid drafts on unit/format change so inputs re-format from the exact stored mm values without drift.
    setPaperWidthDraft((draft) => (draft !== null && !Number.isFinite(parseToolInsertLength(draft, prev.workspace)) ? draft : null));
    setPaperHeightDraft((draft) => (draft !== null && !Number.isFinite(parseToolInsertLength(draft, prev.workspace)) ? draft : null));
    setDrawingWidthDraft((draft) => (draft !== null && !Number.isFinite(parseToolInsertLength(draft, prev.workspace)) ? draft : null));
  }, [unitKey, workspace]);

  const paperWidth = paperWidthDraft ?? formatToolInsertLength(paperWidthMm, workspace);
  const paperHeight = paperHeightDraft ?? formatToolInsertLength(paperHeightMm, workspace);
  const drawingWidth = drawingWidthDraft ?? (drawingWidthMm !== null ? formatToolInsertLength(drawingWidthMm, workspace) : "");

  const customWidth = paperWidthDraft !== null ? parseToolInsertLength(paperWidthDraft, workspace) : paperWidthMm;
  const customHeight = paperHeightDraft !== null ? parseToolInsertLength(paperHeightDraft, workspace) : paperHeightMm;
  const customOk = format !== "custom" || [customWidth, customHeight].every((value) => Number.isFinite(value) && value >= MIN_PAPER_SIDE && value <= MAX_PAPER_SIDE);
  const widthValue = drawingWidthDraft !== null ? parseToolInsertLength(drawingWidthDraft, workspace) : (drawingWidthMm ?? Number.NaN);
  const drawingWidthOk = Number.isFinite(widthValue) && widthValue >= MIN_DRAWING_WIDTH && widthValue <= MAX_DRAWING_WIDTH;

  // The picture the pockets are found in: the sheet read out of the photo, or the drawing at its width.
  const picture = useMemo<ToolPicture | null>(() => {
    if (!source) return null;
    if (source.kind === "sized") return source.picture;
    try {
      if (source.kind === "drawing") return drawingWidthOk ? toolDrawingPicture(source.drawing, widthValue) : null;
      if (!corners || !customOk) return null;
      const chosen = chosenSheetRef.current;
      if (chosen && chosen.photo === source.photo && chosen.corners === corners && chosen.format === format && Object.is(chosen.width, customWidth) && Object.is(chosen.height, customHeight)) return chosen.picture;
      return toolPhotoSheet(source.photo, { format, width: customWidth, height: customHeight }, corners).picture;
    } catch {
      return null;
    }
  }, [source, corners, format, customOk, customWidth, customHeight, drawingWidthOk, widthValue]);
  const pictureUrl = useMemo(() => (picture ? pixelsUrl(picture.pixels) : null), [picture]);
  const pictureSize = picture ? { width: picture.pixels.width / picture.pixelsPerMm, height: picture.pixels.height / picture.pixelsPerMm } : null;

  // A label's spot is a place in the picture: at another scale it goes along with its pocket, so what was typed is not
  // lost with the drawing's width or the sheet's size.
  const labelScaleRef = useRef<{ source: Source; width: number; height: number } | null>(null);
  const sizeX = pictureSize?.width;
  const sizeY = pictureSize?.height;
  useEffect(() => {
    if (!source || !sizeX || !sizeY) return;
    const before = labelScaleRef.current;
    labelScaleRef.current = { source, width: sizeX, height: sizeY };
    if (!before || before.source !== source || (before.width === sizeX && before.height === sizeY)) return;
    setSettings((current) => (current.labels.length ? { ...current, labels: current.labels.map((label) => ({ ...label, x: (label.x * sizeX) / before.width, y: (label.y * sizeY) / before.height })) } : current));
    // The pockets corrected by hand go along in the same way; the steps before are outlines at the old scale.
    setCorrections((current) => (current.length ? scaledCorrections(current, sizeX / before.width, sizeY / before.height) : current));
    setCorrectionSteps([]);
    setPocketsPart((current) => scaledPart(current, sizeX / before.width, sizeY / before.height));
  }, [source, sizeX, sizeY]);
  // Letters of a typeface that is fetched when it is first needed, such as Japanese: the labels are measured again with them.
  const labelTexts = settings.labels.map((label) => label.text).join("\n");
  useEffect(() => {
    if (!labelTexts) return;
    let wanted = true;
    void loadToolInsertLabelFonts(settings.labels).then(() => { if (wanted) setLettersLoaded((count) => count + 1); }, () => undefined);
    return () => { wanted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the texts say which letters are needed
  }, [labelTexts]);

  const outlineInputsRef = useRef<{ picture: ToolPicture; sensitivity: number; clearance: number; smoothing: number } | null>(null);

  // The pockets, found again a moment after the picture, the sensitivity or the clearance last changed.
  useEffect(() => {
    if (!picture) {
      fieldRef.current = null;
      outlineInputsRef.current = null;
      setOutline(keptPockets);
      return;
    }
    const timer = window.setTimeout(() => {
      const kept = fieldRef.current;
      const field = kept && kept.picture === picture && kept.sensitivity === settings.sensitivity ? kept.field : toolField(picture, settings.sensitivity);
      fieldRef.current = { picture, sensitivity: settings.sensitivity, field };
      outlineInputsRef.current = { picture, sensitivity: settings.sensitivity, clearance: settings.clearance, smoothing: settings.smoothing };
      setOutline(pocketOutline(field, settings.clearance, settings.smoothing));
    }, OUTLINE_PAUSE);
    return () => window.clearTimeout(timer);
  }, [picture, settings.sensitivity, settings.clearance, settings.smoothing, keptPockets]);

  const mountedRef = useRef(true);
  const chooseRunRef = useRef(0);
  const creatingRef = useRef(false);
  // Set here, not only at the start: in the dev server React mounts every panel twice (strict mode), and the flag stayed false.
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);

  /** Takes other tools: `read` gives where they come from, with the sensitivity to start with, or nothing when another choice came first. */
  const chooseFrom = async (name: string, read: (wanted: () => boolean) => Promise<{ source: Source; sensitivity: number; show?: () => void } | null>) => {
    const run = ++chooseRunRef.current;
    const wanted = () => mountedRef.current && chooseRunRef.current === run;
    setFileName(name);
    // The window asks for the photo again to find a kept insert's pockets anew: its labels are for the same tools and stay.
    // Another picture shows other tools.
    const keepLabels = keptPockets !== null;
    setLabelFocus(null);
    setKeptPockets(null);
    setSource(null);
    setCorners(null);
    setOutline(null);
    setDropped([]);
    setTestSpots([]);
    setInlaySpots([]);
    setCorrections([]);
    setCorrectionSteps([]);
    setOutlineDrag(null);
    setSheetPart(null);
    setPocketsPart(null);
    setError("");
    setBusy(true);
    try {
      const found = await read(wanted);
      if (!found || !wanted()) return;
      setSource(found.source);
      setView("pockets");
      setEnlarged(true);
      found.show?.();
      setSettings((current) => ({ ...current, grips: [], ...(keepLabels ? {} : { labels: [] }), sensitivity: found.sensitivity }));
    } catch (reason) {
      if (wanted()) setError(errorText(reason));
    } finally {
      if (wanted()) setBusy(false);
    }
  };
  const choose = (file: File) => chooseFrom(file.name, async (wanted) => {
    if (isPictureFile(file)) {
      const photo = await picturePixels(file, TOOL_PHOTO_SIDE);
      if (!wanted()) return null;
      const sheet = toolPhotoSheet(photo, { format, width: customWidth, height: customHeight });
      return {
        source: { kind: "photo", photo, url: pixelsUrl(photo) },
        sensitivity: sheet.picture ? defaultToolSensitivity(sheet.picture) : TOOL_INSERT_DEFAULTS.sensitivity,
        show: () => {
          chosenSheetRef.current = { photo, corners: sheet.corners, format, width: customWidth, height: customHeight, picture: sheet.picture };
          setCorners(sheet.corners);
          setSheetFound(sheet.found);
          // A sheet that was not found is shown with its corners to set; a found one with its pockets.
          if (!sheet.found) setView("sheet");
        },
      };
    }
    if (isPdfFile(file)) {
      const { picture: page, width, height } = await toolPdfPage(new Uint8Array(await file.arrayBuffer()));
      return { source: { kind: "sized", picture: page, page: { width, height } }, sensitivity: defaultToolSensitivity(page) };
    }
    const drawing = toolDrawingFromSvg(await file.text());
    return { source: { kind: "drawing", drawing }, sensitivity: TOOL_INSERT_DEFAULTS.sensitivity, show: () => { setDrawingWidthMm(drawing.width); setDrawingWidthDraft(null); } };
  });
  const chooseSelection = (shapes: ToolInsertSelection) => chooseFrom("", async () => {
    const seen = outlinesPicture(await shapes.outlines());
    if (!seen) throw new Error(t("toolInsert.drawingUnreadable"));
    return { source: { kind: "sized", picture: seen, page: null }, sensitivity: TOOL_INSERT_DEFAULTS.sensitivity };
  });

  // Pockets kept without their picture are found no more, so a set of settings leaves their room and smoothing as they are.
  const basicsHere = (basics: ToolInsertBasics): ToolInsertBasics => (keptPockets ? { ...basics, clearance: settings.clearance, smoothing: settings.smoothing } : basics);
  const presetFits = (basics: ToolInsertBasics) => sameToolInsertBasics(basicsHere(basics), toolInsertBasics(settings));
  const shownPreset = presets.find((preset) => preset.name === presetPicked && presetFits(preset.settings)) ?? presets.find((preset) => presetFits(preset.settings)) ?? null;
  const pickPreset = (value: string) => {
    const preset = presets.find((entry) => `own:${entry.name}` === value);
    if (!preset && value !== "standard") return;
    setPresetPicked(preset?.name ?? "");
    change(basicsHere(preset?.settings ?? toolInsertBasics(TOOL_INSERT_DEFAULTS)));
  };
  const savePreset = () => {
    const name = toolInsertPresetName(presetName);
    if (!name) return;
    const saved = saveToolInsertPreset(name, settings);
    if (!saved) {
      setError(t("toolInsert.presetNotSaved"));
      return;
    }
    setError("");
    setPresets(saved);
    setPresetPicked(name);
    setPresetName("");
  };
  /** The sheet chosen, kept for the next insert too. */
  const choosePaper = (next: PaperFormat, widthDraft: string | null, heightDraft: string | null) => {
    setFormat(next);
    setPaperWidthDraft(widthDraft);
    setPaperHeightDraft(heightDraft);
    const nextW = widthDraft !== null ? parseToolInsertLength(widthDraft, workspace) : paperWidthMm;
    const nextH = heightDraft !== null ? parseToolInsertLength(heightDraft, workspace) : paperHeightMm;
    if (Number.isFinite(nextW)) setPaperWidthMm(nextW);
    if (Number.isFinite(nextH)) setPaperHeightMm(nextH);
    setError("");
    writeToolInsertPaper(next, nextW, nextH);
  };
  const changeDrawingWidth = (nextText: string) => {
    setDrawingWidthDraft(nextText);
    const nextMm = parseToolInsertLength(nextText, workspace);
    if (Number.isFinite(nextMm)) setDrawingWidthMm(nextMm);
  };

  // The pockets found, those corrected by hand in their places; and the ones the insert gets, without those taken out.
  const corrected = useMemo(() => (outline ? correctedOutline(outline, corrections) : null), [outline, corrections]);
  const kept = useMemo(() => (corrected ? correctedWithout(corrected, corrections, dropped) : null), [corrected, corrections, dropped]);
  const clashing = useMemo(() => (kept ? clashingPockets(kept.rings, corrections) : { rings: [], spots: [] }), [kept, corrections]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- measured again when a label's letters have loaded
  const { plan, labels: labelPlaces } = useMemo(() => toolInsertLayout(kept ?? { rings: [], box: null }, settings), [settings, kept, lettersLoaded]);
  const problem = kept ? toolInsertProblemText(plan, labelPlaces.length > 0) ?? (clashing.rings.length ? t("toolInsert.outlineClash") : null) : null;
  // The pockets with their numbers, as the label fields and the picture show them.
  const numbered = useMemo(() => (kept ? numberedPockets(kept.rings).slice(0, MAX_TOOL_INSERT_LABELS).map((index) => ({ ring: kept.rings[index], spot: pocketSpot(kept.rings[index]) })) : []), [kept]);
  const labelPocket = (ring: PocketRing, patch: Parameters<typeof withPocketLabel>[2]) => {
    if (!labelOfPocket(ring, settings.labels)) labelCountRef.current += 1;
    change(withPocketLabel(settings, ring, patch, `label-${labelCountRef.current}`));
  };
  const ready = Boolean(kept?.rings.length) && !problem && !busy;
  /** The pockets as they are set now: found anew when a setting changed a moment ago and they are not yet. Null when they cannot be made. */
  const pocketsNow = (): PocketOutline | null => {
    if (!kept || !ready) return null;
    const last = outlineInputsRef.current;
    if (!picture || (last && last.picture === picture && last.sensitivity === settings.sensitivity && last.clearance === settings.clearance && last.smoothing === settings.smoothing)) return kept;
    const cached = fieldRef.current;
    const field = cached && cached.picture === picture && cached.sensitivity === settings.sensitivity ? cached.field : toolField(picture, settings.sensitivity);
    fieldRef.current = { picture, sensitivity: settings.sensitivity, field };
    const fresh = pocketOutline(field, settings.clearance, settings.smoothing);
    outlineInputsRef.current = { picture, sensitivity: settings.sensitivity, clearance: settings.clearance, smoothing: settings.smoothing };
    setOutline(fresh);
    const found = correctedWithout(correctedOutline(fresh, corrections), corrections, dropped);
    return !found.rings.length || clashingPockets(found.rings, corrections).rings.length || toolInsertProblemText(toolInsertLayout(found, settings).plan) ? null : found;
  };
  /** The pockets with one of the spots in them, as their places among the outline's rings. */
  const pocketsAt = (pockets: PocketOutline, spots: readonly TracePoint[]) => pockets.rings.flatMap((ring, index) => (spots.some((spot) => pocketContains(ring, spot)) ? [index] : []));
  /** The test print as it is set, for the pockets given: the chosen ones by their places among them. */
  const testFor = (pockets: PocketOutline): ToolInsertTest => ({ ...test, pockets: pocketsAt(pockets, testSpots) });
  const testWanted = testOpen && kept?.box && !problem ? testFor(kept) : null;
  const testPlan = testWanted && kept ? toolInsertTestPlan(kept, settings, testWanted) : null;
  /** The pockets chosen in an open section, shown in the picture. */
  const chosenPockets = kept ? [...new Set([...(testWanted && testWanted.part !== "edge" ? testWanted.pockets : []), ...(inlayOpen && !problem ? pocketsAt(kept, inlaySpots) : [])])] : [];
  /** Places pieces beside the insert, which the window stays open for. */
  const makePieces = async (place: (pockets: PocketOutline) => Promise<string | null>) => {
    if (creatingRef.current) return;
    const pockets = pocketsNow();
    if (!pockets) return;
    creatingRef.current = true;
    setBusy(true);
    setError("");
    try {
      const failed = await place(pockets);
      if (!mountedRef.current) return;
      if (failed) setError(failed);
      // The large window would hide the pieces just put on the plate.
      else shrink();
    } catch (reason) {
      if (mountedRef.current) setError(errorText(reason));
    } finally {
      creatingRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  };
  const makeTest = () => makePieces(async (pockets) => (onTestPrint ? onTestPrint(pockets, settings, testFor(pockets)) : null));
  const makeInlays = () => makePieces(async (pockets) => (onInlays ? onInlays(pockets, settings, { ...inlay, pockets: pocketsAt(pockets, inlaySpots) }) : null));
  const create = async () => {
    if (creatingRef.current) return;
    const activeKept = pocketsNow();
    if (!activeKept) return;
    creatingRef.current = true;
    setBusy(true);
    setError("");
    try {
      const made = await onCreate(activeKept, settings);
      if (made) writeToolInsertSettings(settings);
      // The photo or drawing stays at hand for the insert made from it, to open the window again with it.
      if (made && source) rememberChosen(chosenKey(projectId, made, activeKept.rings), {
        fileName,
        source,
        format,
        paperWidthMm: Number.isFinite(customWidth) ? customWidth : paperWidthMm,
        paperHeightMm: Number.isFinite(customHeight) ? customHeight : paperHeightMm,
        corners,
        sheetFound,
        drawingWidthMm: Number.isFinite(widthValue) ? widthValue : drawingWidthMm,
        dropped: [...dropped],
        corrections,
      });
    } catch (reason) {
      if (mountedRef.current) setError(errorText(reason));
    } finally {
      creatingRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  };

  const shownCorners = dragged?.corners ?? corners;
  const photo = source?.kind === "photo" ? source.photo : null;
  const handle = photo ? Math.max(photo.width, photo.height) / 40 : 0;
  // Room round the photo: a corner of the sheet the photo cut off is dragged out to where it lies (#2427). A corner
  // found further out widens the room to it, so it can still be seen and grabbed; the view keeps that room while a
  // corner is dragged, as it is taken from the corners set, not the one moving.
  const reach = photo ? paperCornerReach(photo) : 0;
  const room = photo
    ? {
        left: Math.min(-reach, ...(corners ?? []).map((corner) => corner.x)),
        top: Math.min(-reach, ...(corners ?? []).map((corner) => corner.y)),
        right: Math.max(photo.width + reach, ...(corners ?? []).map((corner) => corner.x)),
        bottom: Math.max(photo.height + reach, ...(corners ?? []).map((corner) => corner.y)),
      }
    : null;
  // The room for the corners, and half a handle more, so a handle at its edge is seen whole.
  const sheetWhole = room ? { left: room.left - handle, top: room.top - handle, width: room.right - room.left + 2 * handle, height: room.bottom - room.top + 2 * handle } : null;
  const moveCorner = (event: React.PointerEvent) => {
    if (!dragged || !photo || !room || event.isPrimary === false) return;
    const spot = pointerIn(sheetRef.current, event);
    if (!spot) return;
    const next = [...dragged.corners] as PaperCorners;
    next[dragged.index] = { x: Math.min(room.right, Math.max(room.left, spot.x)), y: Math.min(room.bottom, Math.max(room.top, spot.y)) };
    setDragged({ index: dragged.index, corners: next });
  };
  const dropCorner = () => {
    if (!dragged) return;
    // Handles moved past each other make the same sheet read the other way round: the sheet is the same, so it is kept.
    setCorners(uprightPaperCorners(dragged.corners) ?? dragged.corners);
    setSheetFound(true);
    setDragged(null);
    setError("");
  };

  // What the pockets' picture shows: the sheet or the drawing, and the insert where it reaches past it.
  // Without a picture - the pockets kept with an insert opened again - the ground is the pockets' own box.
  const ground = pictureSize
    ? { x: 0, y: 0, width: pictureSize.width, height: pictureSize.height }
    : outline?.box ? { x: outline.box.minX, y: outline.box.minY, width: outline.box.maxX - outline.box.minX, height: outline.box.maxY - outline.box.minY } : null;
  const wholeFrame = useMemo(() => {
    if (!ground) return null;
    const left = Math.min(ground.x, kept?.box ? plan.centre.x - plan.width / 2 : ground.x) - 2;
    const top = Math.min(ground.y, kept?.box ? plan.centre.y - plan.depth / 2 : ground.y) - 2;
    const right = Math.max(ground.x + ground.width, kept?.box ? plan.centre.x + plan.width / 2 : 0) + 2;
    const bottom = Math.max(ground.y + ground.height, kept?.box ? plan.centre.y + plan.depth / 2 : 0) + 2;
    return { left, top, width: right - left, height: bottom - top };
  }, [ground?.x, ground?.y, ground?.width, ground?.height, kept, plan]);
  const frame = labelDrag?.frame ?? outlineDrag?.frame ?? wholeFrame;
  const showSheet = Boolean(photo) && view === "sheet";
  const pictureRef = showSheet ? sheetRef : pocketsRef;
  const pictureWhole = showSheet ? sheetWhole : frame;
  const setPicturePart = showSheet ? setSheetPart : setPocketsPart;
  const picturePart = showSheet ? sheetPart : pocketsPart;
  const shown = pictureWhole && picturePart ? partWithin(picturePart, pictureWhole) : pictureWhole;
  const zoom = pictureWhole ? pictureZoomOf(picturePart, pictureWhole) : 1;
  const zoomer = usePictureZoom({
    svgRef: pictureRef,
    pictureKey: `${showSheet}|${enlarged}|${Boolean(pictureWhole)}`,
    whole: pictureWhole,
    part: picturePart,
    setPart: setPicturePart,
    zoomSpeed: workspace.zoomSpeed,
    dragging: Boolean(dragged || gripDrag || labelDrag || outlineDrag),
    clickSlack: CLICK_SLACK,
    onZoom: () => setHover(null),
    onPinch: () => {
      setDragged(null);
      setGripDrag(null);
      setLabelDrag(null);
      setOutlineDrag(null);
      const before = touchedRef.current;
      touchedRef.current = null;
      if (!before) return;
      change({ grips: before.grips, labels: before.labels });
      setDropped(before.dropped);
      setCorrections(before.corrections);
      setCorrectionSteps(before.steps);
    },
  });
  const pressPicture = (event: React.PointerEvent) => {
    if (event.pointerType === "touch" && event.isPrimary) touchedRef.current = { grips: settings.grips, labels: settings.labels, dropped, corrections, steps: correctionSteps };
    zoomer.press(event);
    if (zoomer.holds()) setHover(null);
  };
  const zoomPicture = (factor: number) => {
    if (!pictureWhole) return;
    setHover(null);
    setPicturePart((current) => {
      const from = current ? partWithin(current, pictureWhole) : pictureWhole;
      return zoomedPart(current, pictureWhole, { x: from.left + from.width / 2, y: from.top + from.height / 2 }, factor);
    });
  };
  /** What both pictures have in common: the part shown, and the pointers that zoom and move it. */
  const pictureProps = {
    onPointerDownCapture: pressPicture,
    // The right button moves the picture, and the middle one would make the window scroll by itself.
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
    onMouseDown: (event: React.MouseEvent) => { if (event.button === 1) event.preventDefault(); },
  };
  const gripRadius = settings.gripDiameter / 2;
  // The pockets taken out, drawn faint, so a click on one puts it back.
  const droppedRings = useMemo(() => (corrected && kept && kept !== corrected ? corrected.rings.filter((ring) => !kept.rings.includes(ring)) : []), [corrected, kept]);
  /** Takes the pocket at a spot out or puts it back; false where there is none. */
  const togglePocket = (spot: TracePoint) => {
    const ring = corrected?.rings.find((candidate) => pocketContains(candidate, spot));
    if (!ring) return false;
    // A corrected pocket is taken out by where it was found: stretched over a spot taken out before, it stays.
    const found = foundPocket(ring, corrections);
    const inside = dropped.filter((point) => pocketContains(found, point));
    setError("");
    // The spot as clicked, not rounded: a rounded one can fall just outside the pocket it was meant for.
    setDropped(inside.length ? dropped.filter((point) => !inside.includes(point)) : [...dropped, pocketContains(found, spot) ? { x: spot.x, y: spot.y } : pocketSpot(found)]);
    return true;
  };
  // The spots are positions in the picture in mm: a new scale or a sheet read from other corners puts every pocket
  // elsewhere, so a spot kept from before could take out another pocket.
  // The first run is the window opening, with the spots it was made with.
  const droppedInputsRef = useRef<unknown[] | null>(null);
  useEffect(() => {
    const inputs = [format, customWidth, customHeight, widthValue, corners];
    const before = droppedInputsRef.current;
    droppedInputsRef.current = inputs;
    if (!before || inputs.every((value, index) => Object.is(value, before[index]))) return;
    setDropped((current) => (current.length ? [] : current));
    setTestSpots((current) => (current.length ? [] : current));
    setInlaySpots((current) => (current.length ? [] : current));
    // Another scale takes the corrected outlines along; a sheet read from other corners shows the tools elsewhere.
    if (corners !== before[4]) {
      setCorrections((current) => (current.length ? [] : current));
      setCorrectionSteps([]);
    }
  }, [format, customWidth, customHeight, widthValue, corners]);
  // The left button with Ctrl or Cmd moves the picture; with the whole picture shown it does nothing, rather than something else.
  const primaryPointer = (event: React.PointerEvent) => !zoomer.holds() && event.isPrimary !== false && (event.pointerType !== "mouse" || (event.button === 0 && !event.ctrlKey && !event.metaKey));
  const outlineReach = (event: React.PointerEvent) => reachIn(pocketsRef.current, event.pointerType === "touch" ? OUTLINE_TOUCH_REACH : OUTLINE_REACH);
  const takeOutline = (event: React.PointerEvent, spot: TracePoint) => {
    if (!kept || !frame || outlineDrag) return;
    const hold = outlineSpotAt(kept.rings, spot, outlineReach(event));
    // Pressed beside the outlines: the picture itself is moved.
    if (!hold) {
      zoomer.startPan(event);
      return;
    }
    // The line pressed between two points gets a new one there, which can be dragged on at once.
    const added = hold.share !== null;
    if (added && kept.rings.reduce((count, ring) => count + ring.nodes.length, 0) >= MAX_KEPT_POCKET_NODES) return;
    const ring = hold.share !== null ? outlineWithPointAdded(hold.ring, hold.index, hold.share) : hold.ring;
    capturePointer(event.currentTarget, event.pointerId);
    setHover(null);
    setError("");
    if (added) setCorrections(withPocketCorrection(corrections, hold.ring, ring));
    setOutlineDrag({ shown: hold.ring, ring, index: added ? hold.index + 1 : hold.index, at: { x: hold.x, y: hold.y }, added, moved: false, startX: event.clientX, startY: event.clientY, dx: hold.x - spot.x, dy: hold.y - spot.y, corrections, labels: settings.labels, frame });
  };
  /** The dragged outline's pocket with another outline, its labels kept with it; both from the start of the drag, not from the last move. */
  const setDraggedOutline = (drag: NonNullable<typeof outlineDrag>, ring: PocketRing) => {
    setCorrections(withPocketCorrection(drag.corrections, drag.shown, ring));
    change({ labels: labelsOfChangedPocket(drag.labels, drag.shown, ring) });
  };
  /** Where the pointer takes the dragged point: no further than the picture shows, so the point can always be taken again. */
  const draggedPointTo = (drag: NonNullable<typeof outlineDrag>, event: React.PointerEvent): TracePoint | null => {
    const spot = pointerIn(pocketsRef.current, event);
    if (!spot) return null;
    const { left, top, width, height } = drag.frame;
    return { x: Math.min(left + width, Math.max(left, spot.x + drag.dx)), y: Math.min(top + height, Math.max(top, spot.y + drag.dy)) };
  };
  const moveOutline = (event: React.PointerEvent) => {
    if (!outlineDrag || event.isPrimary === false) return;
    if (!outlineDrag.moved && Math.hypot(event.clientX - outlineDrag.startX, event.clientY - outlineDrag.startY) <= CLICK_SLACK) return;
    const to = draggedPointTo(outlineDrag, event);
    if (!to) return;
    setOutlineDrag({ ...outlineDrag, at: to, moved: true });
    setDraggedOutline(outlineDrag, outlineWithPointAt(outlineDrag.ring, outlineDrag.index, to));
  };
  /** The drag's end. A point clicked, not dragged, is taken out, unless it was only just set or the pointer was lost. */
  const dropOutline = (event?: React.PointerEvent) => {
    if (!outlineDrag) return;
    setOutlineDrag(null);
    // Measured again where it was let go: the last move may not have been drawn yet.
    const moved = outlineDrag.moved || (event !== undefined && Math.hypot(event.clientX - outlineDrag.startX, event.clientY - outlineDrag.startY) > CLICK_SLACK);
    if (!outlineDrag.added && !moved) {
      const ring = event ? outlineWithoutPoint(outlineDrag.ring, outlineDrag.index) : null;
      if (!ring) return;
      setDraggedOutline(outlineDrag, ring);
    } else if (event && moved) {
      // The point ends where it was let go, also when a quick drag came without a move in between.
      const to = draggedPointTo(outlineDrag, event);
      if (to) setDraggedOutline(outlineDrag, outlineWithPointAt(outlineDrag.ring, outlineDrag.index, to));
    }
    setCorrectionSteps((steps) => [...steps, outlineDrag.corrections]);
  };
  const cancelOutline = () => {
    if (!outlineDrag) return;
    setOutlineDrag(null);
    setCorrections(outlineDrag.corrections);
    change({ labels: outlineDrag.labels });
  };
  // A second finger lifted or taken by the browser leaves the first one's drag alone.
  const cancelPictureDrag = (event: React.PointerEvent) => {
    zoomer.release(event);
    if (event.isPrimary === false) return;
    setGripDrag(null);
    cancelOutline();
  };
  const setAllCorrections = (next: PocketCorrection[]) => {
    change({ labels: labelsOfChangedCorrections(settings.labels, corrections, next) });
    setCorrections(next);
  };
  /** Makes the window small again, and lets go of what is being dragged in the picture. */
  const shrink = () => {
    cancelOutline();
    setDragged(null);
    setGripDrag(null);
    setLabelDrag(null);
    setEnlarged(false);
  };
  // The button that made the window small is gone with the large one: the one that makes it large again takes the focus.
  const wasEnlargedRef = useRef(enlarged);
  useEffect(() => {
    if (wasEnlargedRef.current && !enlarged && (!document.activeElement || document.activeElement === document.body)) enlargeRef.current?.focus({ preventScroll: true });
    wasEnlargedRef.current = enlarged;
  }, [enlarged]);
  const undoCorrection = () => {
    const last = correctionSteps[correctionSteps.length - 1];
    if (!last) return;
    setAllCorrections(last);
    setCorrectionSteps(correctionSteps.slice(0, -1));
  };
  const resetCorrections = () => {
    setCorrectionSteps([...correctionSteps, corrections]);
    setAllCorrections([]);
  };
  const addGrip = (event: React.PointerEvent) => {
    if (busy || !primaryPointer(event)) return;
    const spot = pointerIn(pocketsRef.current, event);
    if (!spot) return;
    if (clickMode === "pocket") {
      if (!togglePocket(spot)) zoomer.startPan(event);
      return;
    }
    if (clickMode === "outline") {
      takeOutline(event, spot);
      return;
    }
    if (!kept?.box || settings.grips.length >= MAX_TOOL_INSERT_GRIPS) return;
    gripCountRef.current += 1;
    change({ grips: [...settings.grips, { id: `grip-${gripCountRef.current}`, x: Math.round(spot.x * 10) / 10, y: Math.round(spot.y * 10) / 10 }] });
  };
  const moveLabel = (event: React.PointerEvent) => {
    if (!labelDrag || event.isPrimary === false) return;
    if (!labelDrag.moved && Math.hypot(event.clientX - labelDrag.startX, event.clientY - labelDrag.startY) <= CLICK_SLACK) return;
    const spot = pointerIn(pocketsRef.current, event);
    const box = boxOfRings([labelDrag.ring]);
    if (!spot || !box) return;
    if (!labelDrag.moved) setLabelDrag({ ...labelDrag, moved: true });
    const tenth = (value: number) => Math.round(value * 10) / 10;
    labelPocket(labelDrag.ring, { offset: { x: tenth(spot.x + labelDrag.dx - (box.minX + box.maxX) / 2), y: tenth(spot.y + labelDrag.dy - (box.minY + box.maxY) / 2) } });
  };
  const moveGrip = (event: React.PointerEvent) => {
    if (zoomer.move(event)) return;
    if (labelDrag) {
      moveLabel(event);
      return;
    }
    if (outlineDrag) {
      moveOutline(event);
      return;
    }
    if (!gripDrag) {
      setHover(clickMode !== "pocket" && event.pointerType !== "touch" ? pointerIn(pocketsRef.current, event) : null);
      return;
    }
    if (event.isPrimary === false) return;
    const moved = gripDrag.moved || Math.hypot(event.clientX - gripDrag.startX, event.clientY - gripDrag.startY) > CLICK_SLACK;
    if (!moved) return;
    const spot = pointerIn(pocketsRef.current, event);
    if (!spot) return;
    if (!gripDrag.moved) setGripDrag({ ...gripDrag, moved: true });
    change({ grips: settings.grips.map((grip) => (grip.id === gripDrag.id ? { ...grip, x: Math.round(spot.x * 10) / 10, y: Math.round(spot.y * 10) / 10 } : grip)) });
  };
  const dropGrip = (event: React.PointerEvent) => {
    zoomer.release(event);
    if (event.isPrimary !== false) {
      setLabelDrag(null);
      dropOutline(event);
    }
    if (!gripDrag || event.isPrimary === false) return;
    if (!gripDrag.moved) change({ grips: settings.grips.filter((grip) => grip.id !== gripDrag.id) });
    setGripDrag(null);
  };

  const sheetNote = !shownCorners || !uprightPaperCorners(shownCorners) ? t("toolInsert.sheetBad") : sheetFound ? t("toolInsert.sheetFound") : t("toolInsert.sheetMissing");
  const widthAndDepth = (size: { width: number; depth: number }) => {
    const [width, depth] = formatLengthsWithUnit([size.width, size.depth], workspace);
    return { width, depth };
  };
  const [testHeight] = formatLengthsWithUnit([test.thickness], workspace);
  const [drawingMin, drawingMax] = formatLengthsWithUnit([MIN_DRAWING_WIDTH, MAX_DRAWING_WIDTH], workspace);
  const pageSize = source?.kind === "sized" && source.page ? formatLengthsWithUnit([source.page.width, source.page.height], workspace) : [];
  const [planWidth, planDepth, planHeight] = formatLengthsWithUnit([plan.width, plan.depth, plan.height], workspace);
  const sizeNote = !kept?.box ? null : plan.cells
    ? t("toolInsert.sizeGridfinity", { x: formatCells(plan.cells.x / (settings.halfGrid ? 2 : 1)), z: formatCells(plan.cells.z / (settings.halfGrid ? 2 : 1)), y: plan.cells.y, width: planWidth, depth: planDepth, height: planHeight })
    : t("toolInsert.sizeBox", { ...widthAndDepth(plan), height: planHeight });
  // A recess's own depth is held where it would go through the floor: said, as the field keeps the depth typed in.
  const gripDepth = toolInsertGripDepth(settings, plan);
  const gripDepthHeld = Boolean(kept?.box) && settings.gripDepth > 0 && settings.gripDepth > gripDepth;
  // As large in the picture whatever its scale and however far it is zoomed in, and never larger than the picture is good for.
  const shownSide = shown ? Math.max(shown.width, shown.height) : 0;
  const numberSize = shownSide / 24;
  const pictureHint = showSheet ? sheetNote : kept?.box || droppedRings.length ? t(clickMode === "outline" ? clashing.rings.length ? "toolInsert.outlineClash" : "toolInsert.outlineHint" : clickMode === "pocket" ? "toolInsert.pocketsHint" : "toolInsert.gripsHint") : null;
  // A click would set a recess where the pointer is: shown there, as large as it will be, unless one is there already.
  const ghost = hover && clickMode === "grip" && !gripDrag && !busy && kept?.box && settings.grips.length < MAX_TOOL_INSERT_GRIPS && !settings.grips.some((grip) => Math.hypot(grip.x - hover.x, grip.y - hover.y) <= gripRadius) ? hover : null;

  // The point of an outline a press would take, or where on its line it would set one.
  const hold = hover && clickMode === "outline" && !busy && kept ? outlineSpotAt(kept.rings, hover, reachIn(pocketsRef.current, OUTLINE_REACH)) : null;
  const held = outlineDrag?.at ?? hold;
  const picturePointer = zoomer.panning ? "panning" : clickMode === "pocket" ? "taking-out" : clickMode === "outline" ? `outlining${outlineDrag ? " dragging" : hold ? hold.share === null ? " on-point" : " on-line" : ""}` : undefined;
  const pointSize = shownSide / 170;

  const pictureView = showSheet && photo && shownCorners && sheetWhole && shown ? (
    <svg
      ref={sheetRef}
      viewBox={`${shown.left} ${shown.top} ${shown.width} ${shown.height}`}
      data-testid="tool-insert-sheet"
      className={zoomer.panning ? "panning" : undefined}
      {...pictureProps}
      // Beside the corners the picture itself is moved.
      onPointerDown={(event) => { if (primaryPointer(event)) zoomer.startPan(event); }}
      onPointerMove={(event) => { if (!zoomer.move(event)) moveCorner(event); }}
      onPointerUp={(event) => { zoomer.release(event); if (event.isPrimary !== false) dropCorner(); }}
      onPointerCancel={(event) => { zoomer.release(event); if (event.isPrimary !== false) setDragged(null); }}
      onLostPointerCapture={(event) => { zoomer.release(event); if (event.isPrimary !== false && !zoomer.holds()) dropCorner(); }}
    >
      <rect x={sheetWhole.left} y={sheetWhole.top} width={sheetWhole.width} height={sheetWhole.height} fill="#9aa1a8" opacity={0.35} />
      {source?.kind === "photo" && source.url ? <image href={source.url} x={0} y={0} width={photo.width} height={photo.height} preserveAspectRatio="none" /> : null}
      <polygon className="tool-insert-sheet-edge" points={shownCorners.map((corner) => `${corner.x},${corner.y}`).join(" ")} />
      {shownCorners.map((corner, index) => (
        <circle
          key={index}
          className="tool-insert-corner"
          cx={corner.x}
          cy={corner.y}
          r={handle / zoom}
          onPointerDown={(event) => {
            if (busy || !primaryPointer(event)) return;
            event.stopPropagation();
            capturePointer(event.currentTarget, event.pointerId);
            setDragged({ index, corners: shownCorners });
          }}
        />
      ))}
    </svg>
  ) : ground && frame && shown ? (
    <svg
      ref={pocketsRef}
      viewBox={`${shown.left} ${shown.top} ${shown.width} ${shown.height}`}
      data-testid="tool-insert-pockets"
      className={picturePointer}
      {...pictureProps}
      onPointerMove={moveGrip}
      onPointerLeave={() => setHover(null)}
      onPointerUp={dropGrip}
      onPointerCancel={cancelPictureDrag}
      onLostPointerCapture={(event) => { zoomer.release(event); setGripDrag(null); }}
    >
      <rect className="tool-insert-ground" x={frame.left} y={frame.top} width={frame.width} height={frame.height} onPointerDown={addGrip} onLostPointerCapture={() => { if (!zoomer.holds()) dropOutline(); }} />
      {pictureUrl && pictureSize ? <image href={pictureUrl} x={0} y={0} width={pictureSize.width} height={pictureSize.height} preserveAspectRatio="none" pointerEvents="none" /> : null}
      {kept?.box ? (
        <rect
          className="tool-insert-edge"
          x={plan.centre.x - plan.width / 2}
          y={plan.centre.y - plan.depth / 2}
          width={plan.width}
          height={plan.depth}
          rx={plan.cells ? 3.75 : Math.min(settings.cornerRadius, plan.width / 2, plan.depth / 2)}
          pointerEvents="none"
        />
      ) : null}
      {kept?.rings.length ? <path className="tool-insert-pocket" d={pocketPathData(kept)} data-testid="tool-insert-pocket" pointerEvents="none" /> : null}
      {droppedRings.length ? <path className="tool-insert-pocket dropped" d={pocketPathData({ rings: droppedRings })} data-testid="tool-insert-pocket-dropped" pointerEvents="none" /> : null}
      {clashing.rings.length ? <path className="tool-insert-pocket clash" d={pocketPathData(clashing)} data-testid="tool-insert-pocket-clash" pointerEvents="none" /> : null}
      {chosenPockets.length && kept ? <path className="tool-insert-pocket labelled" d={pocketPathData({ rings: chosenPockets.map((index) => kept.rings[index]) })} data-testid="tool-insert-pocket-tested" pointerEvents="none" /> : null}
      {labelFocus && kept?.rings.includes(labelFocus) ? <path className="tool-insert-pocket labelled" d={pocketPathData({ rings: [labelFocus] })} data-testid="tool-insert-pocket-labelled" pointerEvents="none" /> : null}
      {numbered.length > 1 ? numbered.map(({ spot }, index) => (
        <text key={index} className="tool-insert-number" x={spot.x} y={spot.y} fontSize={numberSize} textAnchor="middle" dominantBaseline="central" pointerEvents="none" aria-hidden="true">{index + 1}</text>
      )) : null}
      {settings.grips.map((grip) => (
        <g key={grip.id}>
          <circle
            className="tool-insert-grip"
            cx={grip.x}
            cy={grip.y}
            r={gripRadius}
            data-testid="tool-insert-grip"
            // While pockets are taken out or changed, a click goes through a recess to the pocket under it.
            pointerEvents={clickMode !== "grip" ? "none" : undefined}
            onPointerDown={(event) => {
              if (busy || !primaryPointer(event)) return;
              event.stopPropagation();
              capturePointer(event.currentTarget, event.pointerId);
              setHover(null);
              setGripDrag({ id: grip.id, startX: event.clientX, startY: event.clientY, moved: false });
            }}
          />
          {/* Its middle, so it can be set exactly where the pointer hides the circle. */}
          <circle className="tool-insert-grip-middle" cx={grip.x} cy={grip.y} r={Math.max(0.4, gripRadius * 0.07) / zoom} pointerEvents="none" />
        </g>
      ))}
      {labelPlaces.map((place) => (
        <g
          key={place.label.id}
          className={`tool-insert-label${place.clash ? " clash" : ""}`}
          data-testid="tool-insert-label"
          // While pockets are taken out or changed, a click goes through a label too.
          pointerEvents={clickMode !== "grip" ? "none" : undefined}
          onPointerCancel={(event) => { if (event.isPrimary !== false) setLabelDrag(null); }}
          onLostPointerCapture={() => setLabelDrag(null)}
          onPointerDown={(event) => {
            if (busy || !primaryPointer(event) || !kept || !frame) return;
            const spot = pointerIn(pocketsRef.current, event);
            if (!spot) return;
            event.stopPropagation();
            capturePointer(event.currentTarget, event.pointerId);
            setHover(null);
            setLabelDrag({ ring: kept.rings[place.pocket], dx: place.x - spot.x, dy: place.y - spot.y, startX: event.clientX, startY: event.clientY, moved: false, frame });
          }}
        >
          <rect x={place.x - place.width / 2 - 1} y={place.y - place.depth / 2 - 1} width={place.width + 2} height={place.depth + 2} rx={0.8} />
          <path d={labelPathData(place)} transform={`translate(${place.x} ${place.y})${place.label.turned ? " rotate(-90)" : ""}`} />
        </g>
      ))}
      {clickMode === "outline" && kept?.rings.length ? <path className="tool-insert-outline-points" d={outlinePointsPathData(kept.rings, pointSize)} data-testid="tool-insert-outline-points" pointerEvents="none" /> : null}
      {/* Where an outline crosses, so the spot is found in a long one. */}
      {clickMode === "outline" ? clashing.spots.map((spot, index) => <circle key={index} className="tool-insert-outline-crossing" cx={spot.x} cy={spot.y} r={pointSize * 2.5} data-testid="tool-insert-outline-crossing" pointerEvents="none" />) : null}
      {held ? <circle className="tool-insert-outline-held" cx={held.x} cy={held.y} r={pointSize * 1.5} data-testid="tool-insert-outline-held" pointerEvents="none" /> : null}
      {ghost ? <circle className="tool-insert-grip-ghost" cx={ghost.x} cy={ghost.y} r={gripRadius} data-testid="tool-insert-grip-ghost" pointerEvents="none" /> : null}
    </svg>
  ) : <span className="icon-tag-preview-empty" aria-hidden="true">A4</span>;
  const zoomButtons = pictureWhole ? (
    <div className="tool-insert-zoom">
      <button type="button" aria-label={t("camera.zoomIn")} title={t("camera.zoomIn")} disabled={zoom >= MAX_PICTURE_ZOOM} data-testid="tool-insert-zoom-in" onClick={() => zoomPicture(PICTURE_ZOOM_STEP)}><Plus size={16} /></button>
      <button type="button" aria-label={t("camera.zoomOut")} title={t("camera.zoomOut")} disabled={!picturePart} data-testid="tool-insert-zoom-out" onClick={() => zoomPicture(1 / PICTURE_ZOOM_STEP)}><Minus size={16} /></button>
      <button type="button" aria-label={t("toolInsert.zoomWhole")} title={t("toolInsert.zoomWhole")} disabled={!picturePart} data-testid="tool-insert-zoom-whole" onClick={() => setPicturePart(null)}><Scan size={16} /></button>
    </div>
  ) : null;
  const zoomHint = pictureWhole ? t("toolInsert.zoomHint") : null;
  const clickModeSwitch = corrected?.rings.length && !showSheet ? (<>
    <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("toolInsert.clickMode")}>
      <span {...settingHintProps(t("toolInsert.clickMode"), t("toolInsert.clickModeHint"))}>{t("toolInsert.clickMode")}</span>
      <div className="shell-opening-options">
        {CLICK_MODES.map((option) => (
          <button key={option} type="button" role="radio" aria-checked={clickMode === option} className={clickMode === option ? "active" : ""} disabled={busy} data-testid={`tool-insert-click-${option}`} onClick={() => { setClickMode(option); setHover(null); }}>
            {t(`toolInsert.clickMode.${option}`)}
          </button>
        ))}
      </div>
    </div>
    {clickMode === "outline" && (corrections.length || correctionSteps.length) ? (
      <div className="tool-insert-outline-steps">
        <button className="tool-insert-clear" type="button" disabled={busy || !correctionSteps.length} data-testid="tool-insert-outline-undo" onClick={undoCorrection}>{t("toolInsert.outlineUndo")}</button>
        <button className="tool-insert-clear" type="button" disabled={busy || !corrections.length} data-testid="tool-insert-outline-reset" onClick={resetCorrections}>{t("toolInsert.outlineReset")}</button>
      </div>
    ) : null}
  </>) : null;

  /** The numbers of the pockets to choose some of them for a section; none chosen stands for all. */
  const pocketChoice = (section: "test" | "inlay", spots: TracePoint[], setSpots: (next: TracePoint[]) => void, hint: string) => (numbered.length > 1 ? (
    <div className="tool-insert-test-pockets" role="group" aria-label={t("toolInsert.testPockets")}>
      <span {...settingHintProps(t("toolInsert.testPockets"), hint)}>{t("toolInsert.testPockets")}</span>
      <div>
        {numbered.map(({ ring, spot }, index) => {
          const inside = spots.filter((entry) => pocketContains(ring, entry));
          return (
            <button key={index} type="button" aria-pressed={inside.length > 0} aria-label={t("toolInsert.testPocket", { number: index + 1 })} disabled={busy} data-testid={`tool-insert-${section}-pocket-${index + 1}`} onClick={() => { setError(""); setSpots(inside.length ? spots.filter((entry) => !inside.includes(entry)) : [...spots, spot]); }}>
              {index + 1}
            </button>
          );
        })}
      </div>
      <small className="qr-code-note">{hint}</small>
    </div>
  ) : null);
  const alertLine = error || problem ? <p className="icon-tag-error" role="alert">{error || problem}</p> : null;
  const heading = (
    <div className="top-action-heading">
      <strong>{t("toolInsert.title")}</strong>
    </div>
  );
  const closeButtons = (<>
    <GuideHelpLink chapter="threads" section="toolInsert" />
    <button type="button" aria-label={t("panel.close", { title: t("toolInsert.title") })} onClick={onClose}>
      <X size={18} />
    </button>
  </>);
  /** Where the tools come from: above the picture in the small window. */
  const sourceSettings = (<>
    <p>{t("toolInsert.hint")}</p>
    <input
      ref={inputRef}
      type="file"
      accept={`.svg,image/svg+xml,.pdf,application/pdf,${PICTURE_FILE_ACCEPT}`}
      hidden
      data-testid="tool-insert-file"
      onChange={(event) => {
        const chosen = event.currentTarget.files?.[0] ?? null;
        event.currentTarget.value = "";
        if (chosen) void choose(chosen);
      }}
    />
    <button className="open-lyl-project-button" type="button" onClick={() => inputRef.current?.click()} disabled={busy}>
      <span className="open-lyl-project-icon"><FolderOpen size={18} /></span>
      <span>
        <strong>{t("toolInsert.browse")}</strong>
        <small>{fileName || t("toolInsert.noFile")}</small>
      </span>
    </button>
    <button className="open-lyl-project-button" type="button" data-testid="tool-insert-selection" onClick={() => { if (selection) void chooseSelection(selection); }} disabled={busy || !selection}>
      <span className="open-lyl-project-icon"><Shapes size={18} /></span>
      <span>
        <strong>{t("toolInsert.fromSelection")}</strong>
        <small>{selection ? selection.name : t("toolInsert.fromSelectionHint")}</small>
      </span>
    </button>
    {source?.kind === "sized" && source.page ? <small className="qr-code-note" role="status" data-testid="tool-insert-pdf-page">{t("toolInsert.pdfPage", { width: pageSize[0], height: pageSize[1] })}</small> : null}
    {keptPockets ? <small className="qr-code-note" role="status" data-testid="tool-insert-kept-pockets">{t("toolInsert.keptPockets")}</small> : null}
    {!keptPockets && (!source || source.kind === "photo") ? (
      <label className="icon-tag-width tool-insert-paper">
        <span {...settingHintProps(t("toolInsert.paper"), t("toolInsert.paperHint"))}>{t("toolInsert.paper")}</span>
        <select value={format} disabled={busy} data-testid="tool-insert-paper" onChange={(event) => choosePaper(event.currentTarget.value as PaperFormat, paperWidthDraft, paperHeightDraft)}>
          {PAPER_FORMAT_IDS.map((id) => <option key={id} value={id}>{id === "custom" ? t("toolInsert.paper.custom") : PAPER_FORMAT_NAMES[id]}</option>)}
        </select>
      </label>
    ) : null}
    {!keptPockets && (!source || source.kind === "photo") && format === "custom" ? (
      <div className="tool-insert-pair">
        <label className="icon-tag-width">
          <span>{t("toolInsert.paperWidth", { unit: unit.label })}</span>
          <input type="text" inputMode={unit.label === "in" ? "text" : "decimal"} data-wheel-step="length" data-wheel-min={millimetersToDisplay(MIN_PAPER_SIDE, workspace)} data-wheel-max={millimetersToDisplay(MAX_PAPER_SIDE, workspace)} value={paperWidth} disabled={busy} aria-invalid={!customOk} data-testid="tool-insert-paper-width" onChange={(event) => choosePaper(format, event.currentTarget.value, paperHeightDraft)} />
        </label>
        <label className="icon-tag-width">
          <span>{t("toolInsert.paperHeight", { unit: unit.label })}</span>
          <input type="text" inputMode={unit.label === "in" ? "text" : "decimal"} data-wheel-step="length" data-wheel-min={millimetersToDisplay(MIN_PAPER_SIDE, workspace)} data-wheel-max={millimetersToDisplay(MAX_PAPER_SIDE, workspace)} value={paperHeight} disabled={busy} aria-invalid={!customOk} data-testid="tool-insert-paper-height" onChange={(event) => choosePaper(format, paperWidthDraft, event.currentTarget.value)} />
        </label>
      </div>
    ) : null}
    {source?.kind === "drawing" ? (
      <label className="icon-tag-width">
        <span {...settingHintProps(t("toolInsert.drawingWidth", { unit: unit.label }), t("toolInsert.drawingWidthHint", { min: drawingMin, max: drawingMax }))}>{t("toolInsert.drawingWidth", { unit: unit.label })}</span>
        <input type="text" inputMode={unit.label === "in" ? "text" : "decimal"} data-wheel-step="length" data-wheel-min={millimetersToDisplay(MIN_DRAWING_WIDTH, workspace)} data-wheel-max={millimetersToDisplay(MAX_DRAWING_WIDTH, workspace)} value={drawingWidth} disabled={busy} aria-invalid={!drawingWidthOk} data-testid="tool-insert-drawing-width" onChange={(event) => changeDrawingWidth(event.currentTarget.value)} />
        <small>{t("toolInsert.drawingWidthHint", { min: drawingMin, max: drawingMax })}</small>
      </label>
    ) : null}
    {photo ? (
      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("toolInsert.view")}>
        <span {...settingHintProps(t("toolInsert.view"), t("toolInsert.viewHint"))}>{t("toolInsert.view")}</span>
        <div className="shell-opening-options">
          {VIEWS.map((option) => (
            <button key={option} type="button" role="radio" aria-checked={view === option} className={view === option ? "active" : ""} onClick={() => setView(option)}>
              {t(`toolInsert.view.${option}`)}
            </button>
          ))}
        </div>
      </div>
    ) : null}
  </>);
  /** Everything else, under the picture in the small window. */
  const insertSettings = (<>
    {/* Under the picture, whose numbers they go by. */}
    {numbered.length ? (
      <div className="tool-insert-labels" role="group" aria-label={t("toolInsert.labels")} data-testid="tool-insert-labels">
        <span {...settingHintProps(t("toolInsert.labels"), t("toolInsert.labelsHint"))}>{t("toolInsert.labels")}</span>
        <small className="qr-code-note">{t("toolInsert.labelsHint")}</small>
        <div className="tool-insert-label-list">
          {numbered.map(({ ring }, index) => {
            const label = labelOfPocket(ring, settings.labels);
            return (
              <div key={index} className="tool-insert-label-row">
                <span aria-hidden="true">{index + 1}</span>
                <input
                  type="text"
                  value={label?.text ?? ""}
                  maxLength={MAX_TOOL_INSERT_LABEL_LENGTH}
                  disabled={busy || (!label && settings.labels.length >= MAX_TOOL_INSERT_LABELS)}
                  aria-label={t("toolInsert.labelFor", { number: index + 1 })}
                  data-testid={`tool-insert-label-text-${index + 1}`}
                  onFocus={() => setLabelFocus(ring)}
                  onBlur={() => setLabelFocus(null)}
                  onChange={(event) => labelPocket(ring, { text: event.currentTarget.value })}
                />
                <button type="button" aria-pressed={label?.turned === true} aria-label={t("toolInsert.labelTurn", { number: index + 1 })} title={t("toolInsert.labelTurn", { number: index + 1 })} disabled={busy || !label} data-testid={`tool-insert-label-turn-${index + 1}`} onClick={() => labelPocket(ring, { turned: label?.turned !== true })}>
                  <RotateCcw size={15} />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    ) : null}
    {labelPlaces.length ? (<>
      <EdgeModifierSlider label={t("toolInsert.labelSize")} value={settings.labelSize} min={MIN_TOOL_INSERT_LABEL_SIZE} max={MAX_TOOL_INSERT_LABEL_SIZE} step={0.5} workspace={workspace} length disabled={busy} onChange={(value) => change({ labelSize: value })} />
      <EdgeModifierSlider label={t("toolInsert.labelDepth")} value={settings.labelDepth} min={MIN_TOOL_INSERT_LABEL_DEPTH} max={MAX_TOOL_INSERT_LABEL_DEPTH} step={0.1} workspace={workspace} length disabled={busy} onChange={(value) => change({ labelDepth: value })} />
    </>) : null}
    {labelPlaces.some((place) => place.clash) ? <small className="qr-code-note tool-insert-clash" role="status" data-testid="tool-insert-labels-clash">{t("toolInsert.labelsClash")}</small> : null}
    {source?.kind === "photo" || (source?.kind === "sized" && source.page) ? (
      <EdgeModifierSlider label={t("toolInsert.sensitivity")} hint={t("toolInsert.sensitivityHint")} value={settings.sensitivity} min={0} max={100} step={1} unit="%" workspace={workspace} disabled={busy} onChange={(value) => change({ sensitivity: value })} />
    ) : null}
    {source?.kind === "photo" || (source?.kind === "sized" && source.page) ? <small className="qr-code-note">{t("toolInsert.sensitivityHint")}</small> : null}
    <div className="tool-insert-presets" role="group" aria-label={t("toolInsert.presets")}>
      <span {...settingHintProps(t("toolInsert.presets"), t("toolInsert.presetsHint"))}>{t("toolInsert.presets")}</span>
      <div className="tool-insert-preset-row">
        <select value={shownPreset ? `own:${shownPreset.name}` : presetFits(toolInsertBasics(TOOL_INSERT_DEFAULTS)) ? "standard" : ""} disabled={busy} aria-label={t("toolInsert.presets")} data-testid="tool-insert-preset" onChange={(event) => pickPreset(event.currentTarget.value)}>
          <option value="" disabled>{t("toolInsert.presetOwn")}</option>
          <option value="standard">{t("toolInsert.presetStandard")}</option>
          {presets.map((preset) => <option key={preset.name} value={`own:${preset.name}`}>{preset.name}</option>)}
        </select>
        <button type="button" aria-label={t("toolInsert.presetDelete")} title={t("toolInsert.presetDelete")} disabled={busy || !shownPreset} data-testid="tool-insert-preset-delete" onClick={() => { if (shownPreset) setPresets(deleteToolInsertPreset(shownPreset.name)); }}>
          <Trash2 size={15} />
        </button>
      </div>
      <div className="tool-insert-preset-row">
        <input type="text" value={presetName} maxLength={MAX_TOOL_INSERT_PRESET_NAME} placeholder={t("toolInsert.presetName")} aria-label={t("toolInsert.presetName")} disabled={busy} data-testid="tool-insert-preset-name" onChange={(event) => setPresetName(event.currentTarget.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing && event.keyCode !== 229) { event.preventDefault(); savePreset(); } }} />
        <button type="button" disabled={busy || !toolInsertPresetName(presetName)} data-testid="tool-insert-preset-save" onClick={savePreset}>{t("common.save")}</button>
      </div>
      <small className="qr-code-note">{t("toolInsert.presetsHint")}</small>
    </div>
    {/* The pockets kept without their photo are found no more, so the room and the smoothing stay as they were made. */}
    <EdgeModifierSlider label={t("toolInsert.clearance")} hint={t("toolInsert.clearanceHint")} picture="clearance" value={settings.clearance} min={MIN_TOOL_INSERT_CLEARANCE} max={MAX_TOOL_INSERT_CLEARANCE} step={0.1} workspace={workspace} length disabled={busy || Boolean(keptPockets)} onChange={(value) => change({ clearance: value })} />
    <EdgeModifierSlider label={t("toolInsert.smoothing")} hint={t("toolInsert.smoothingHint")} value={settings.smoothing} min={0} max={MAX_TOOL_INSERT_SMOOTHING} step={0.1} workspace={workspace} length disabled={busy || Boolean(keptPockets)} onChange={(value) => change({ smoothing: value })} />
    <small className="qr-code-note">{t("toolInsert.smoothingHint")}</small>
    <EdgeModifierSlider label={t("toolInsert.pocketDepth")} value={settings.pocketDepth} min={MIN_TOOL_INSERT_POCKET_DEPTH} max={MAX_TOOL_INSERT_POCKET_DEPTH} step={0.5} coarse={{ step: 0.5, max: 50 }} workspace={workspace} length disabled={busy} onChange={(value) => change({ pocketDepth: value })} />
    <EdgeModifierSlider label={t("toolInsert.floor")} value={settings.floor} min={MIN_TOOL_INSERT_FLOOR} max={MAX_TOOL_INSERT_FLOOR} step={0.2} coarse={{ step: 0.2, max: 6 }} workspace={workspace} length disabled={busy} onChange={(value) => change({ floor: value })} />
    <EdgeModifierSlider label={t("toolInsert.chamfer")} hint={t("toolInsert.chamferHint")} picture="chamfer" value={settings.chamfer} min={0} max={MAX_TOOL_INSERT_CHAMFER} step={0.1} workspace={workspace} length disabled={busy} onChange={(value) => change({ chamfer: value })} />
    <small className="qr-code-note">{t("toolInsert.chamferHint")}</small>
    <EdgeModifierSlider label={t("toolInsert.gripDiameter")} value={settings.gripDiameter} min={MIN_TOOL_INSERT_GRIP} max={MAX_TOOL_INSERT_GRIP} step={1} workspace={workspace} length disabled={busy} onChange={(value) => change({ gripDiameter: value })} />
    <EdgeModifierSlider label={t("toolInsert.gripDepth")} hint={t("toolInsert.gripDepthHint")} value={settings.gripDepth} min={0} max={MAX_TOOL_INSERT_GRIP_DEPTH} gap={{ from: 0, to: MIN_TOOL_INSERT_GRIP_DEPTH }} step={0.5} coarse={{ step: 0.5, max: 50 }} workspace={workspace} length disabled={busy} onChange={(value) => change({ gripDepth: normalizeToolInsertGripDepth(value) })} />
    <small className="qr-code-note">{t("toolInsert.gripDepthHint")}</small>
    {gripDepthHeld ? <small className="qr-code-note" role="status" data-testid="tool-insert-grip-depth-held">{t("toolInsert.gripDepthHeld", { depth: formatLengthsWithUnit([gripDepth], workspace)[0], floor: formatGapWithUnit(MIN_TOOL_INSERT_FLOOR, workspace) })}</small> : null}
    <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("toolInsert.gripShape")}>
      <span {...settingHintProps(t("toolInsert.gripShape"), t("toolInsert.gripShapeHint"))}>{t("toolInsert.gripShape")}</span>
      <div className="shell-opening-options">
        {TOOL_INSERT_GRIP_SHAPES.map((option) => (
          <button key={option} type="button" role="radio" aria-checked={settings.gripShape === option} className={settings.gripShape === option ? "active" : ""} disabled={busy} data-testid={`tool-insert-grip-${option}`} onClick={() => change({ gripShape: option })}>
            {t(`toolInsert.gripShape.${option}`)}
          </button>
        ))}
      </div>
    </div>
    {settings.grips.length ? (
      <button className="tool-insert-clear" type="button" disabled={busy} onClick={() => change({ grips: [] })}>
        {t("toolInsert.gripsClear", { count: settings.grips.length })}
      </button>
    ) : null}
    <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("toolInsert.base")}>
      <span {...settingHintProps(t("toolInsert.base"), t("toolInsert.baseHint"))}>{t("toolInsert.base")}</span>
      <div className="shell-opening-options">
        {BASES.map((option) => (
          <button key={option} type="button" role="radio" aria-checked={settings.base === option} className={settings.base === option ? "active" : ""} disabled={busy} onClick={() => change({ base: option })}>
            {t(`toolInsert.base.${option}`)}
          </button>
        ))}
      </div>
    </div>
    {settings.base === "gridfinity" ? (
      <label className="qr-code-check">
        <input type="checkbox" checked={settings.halfGrid} disabled={busy} data-testid="tool-insert-half-grid" onChange={(event) => change({ halfGrid: event.currentTarget.checked })} />
        <span {...settingHintProps(t("prop.gridfinityHalfGrid"), t("toolInsert.halfGridHint"))}>{t("prop.gridfinityHalfGrid")}</span>
      </label>
    ) : null}
    {settings.base === "gridfinity" && settings.halfGrid ? <small className="qr-code-note">{t("toolInsert.halfGridHint")}</small> : null}
    {settings.base === "gridfinity" ? (
      <label className="qr-code-check">
        <input type="checkbox" checked={settings.magnets} disabled={busy} data-testid="tool-insert-magnets" onChange={(event) => change({ magnets: event.currentTarget.checked })} />
        <span {...settingHintProps(t("toolInsert.magnets"), t("toolInsert.magnetsHint"))}>{t("toolInsert.magnets")}</span>
      </label>
    ) : null}
    {settings.base === "gridfinity" && settings.magnets ? <small className="qr-code-note">{t("toolInsert.magnetsHint")}</small> : null}
    {settings.base === "box" ? (
      <label className="qr-code-check">
        <input type="checkbox" checked={settings.fixedSize} disabled={busy} onChange={(event) => change({ fixedSize: event.currentTarget.checked, ...(event.currentTarget.checked && kept?.box ? { width: Math.ceil(plan.width), depth: Math.ceil(plan.depth) } : {}) })} />
        <span {...settingHintProps(t("toolInsert.fixedSize"), t("toolInsert.fixedSizeHint"))}>{t("toolInsert.fixedSize")}</span>
      </label>
    ) : null}
    {settings.base === "box" && settings.fixedSize ? (<>
      <EdgeModifierSlider label={t("toolInsert.width")} value={settings.width} min={MIN_TOOL_INSERT_SIZE} max={MAX_TOOL_INSERT_SIZE} step={0.5} coarse={{ step: 1, max: 400 }} workspace={workspace} length disabled={busy} onChange={(value) => change({ width: value })} />
      <EdgeModifierSlider label={t("toolInsert.depth")} value={settings.depth} min={MIN_TOOL_INSERT_SIZE} max={MAX_TOOL_INSERT_SIZE} step={0.5} coarse={{ step: 1, max: 400 }} workspace={workspace} length disabled={busy} onChange={(value) => change({ depth: value })} />
    </>) : (
      <EdgeModifierSlider label={t("toolInsert.rim")} hint={t("toolInsert.rimHint")} value={settings.rim} min={MIN_TOOL_INSERT_RIM} max={MAX_TOOL_INSERT_RIM} step={0.5} coarse={{ step: 0.5, max: 20 }} workspace={workspace} length disabled={busy} onChange={(value) => change({ rim: value })} />
    )}
    {settings.base === "box" ? (
      <EdgeModifierSlider label={t("toolInsert.cornerRadius")} hint={t("prop.cornerFilletHint")} picture="corner-fillet" value={settings.cornerRadius} min={0} max={MAX_TOOL_INSERT_CORNER_RADIUS} step={0.5} workspace={workspace} length disabled={busy} onChange={(value) => change({ cornerRadius: value })} />
    ) : null}
    {sizeNote ? <small className="qr-code-note tool-insert-size" role="status" data-testid="tool-insert-size">{sizeNote}</small> : null}
    {enlarged ? null : alertLine}
    <button className="icon-tag-ok" type="button" disabled={!ready} data-testid="tool-insert-ok" onClick={() => void create()}>
      {busy && (source || keptPockets) ? t("toolInsert.building") : start ? t("toolInsert.update") : t("toolInsert.ok")}
    </button>
    {onTestPrint && kept?.rings.length ? (
      <details className="edge-modifier-field tool-insert-test" open={testOpen} data-testid="tool-insert-test" onToggle={(event) => setTestOpen(event.currentTarget.open)}>
        <summary>{t("toolInsert.test")}</summary>
        <div className="tool-insert-test-body">
          <small className="qr-code-note">{t("toolInsert.testHint")}</small>
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("toolInsert.testPart")}>
            <span {...settingHintProps(t("toolInsert.testPart"), t("toolInsert.testHint"))}>{t("toolInsert.testPart")}</span>
            <div className="shell-opening-options">
              {TOOL_INSERT_TEST_PARTS.map((option) => (
                <button key={option} type="button" role="radio" aria-checked={test.part === option} className={test.part === option ? "active" : ""} disabled={busy} data-testid={`tool-insert-test-${option}`} onClick={() => changeTest({ part: option })}>
                  {t(option === "pockets" ? "toolInsert.part.pockets" : `toolInsert.testPart.${option}`)}
                </button>
              ))}
            </div>
          </div>
          <EdgeModifierSlider label={t("toolInsert.testThickness")} value={test.thickness} min={MIN_TOOL_INSERT_TEST_THICKNESS} max={MAX_TOOL_INSERT_TEST_THICKNESS} step={0.2} workspace={workspace} length disabled={busy} onChange={(value) => changeTest({ thickness: value })} />
          {test.part !== "edge" ? (<>
            {pocketChoice("test", testSpots, setTestSpots, t("toolInsert.testPocketsHint"))}
            {settings.grips.length ? (
              <label className="qr-code-check">
                <input type="checkbox" checked={test.grips} disabled={busy} data-testid="tool-insert-test-grips" onChange={(event) => changeTest({ grips: event.currentTarget.checked })} />
                <span>{t("toolInsert.testGrips")}</span>
              </label>
            ) : null}
            {labelPlaces.length ? (
              <label className="qr-code-check">
                <input type="checkbox" checked={test.labels} disabled={busy} data-testid="tool-insert-test-labels" onChange={(event) => changeTest({ labels: event.currentTarget.checked })} />
                <span>{t("toolInsert.testLabels")}</span>
              </label>
            ) : null}
          </>) : null}
          {testPlan?.plate ? <small className="qr-code-note tool-insert-size" role="status" data-testid="tool-insert-test-plate">{t("toolInsert.testPlateSize", { ...widthAndDepth(testPlan.plate), height: testHeight })}</small> : null}
          {testPlan?.frame ? <small className="qr-code-note tool-insert-size" role="status" data-testid="tool-insert-test-frame">{t("toolInsert.testFrameSize", { ...widthAndDepth(testPlan.frame), height: testHeight })}</small> : null}
          <button className="tool-insert-clear" type="button" disabled={!ready} data-testid="tool-insert-test-ok" onClick={() => void makeTest()}>{t("toolInsert.testOk")}</button>
        </div>
      </details>
    ) : null}
    {onInlays && kept?.rings.length ? (
      <details className="edge-modifier-field tool-insert-test" open={inlayOpen} data-testid="tool-insert-inlay" onToggle={(event) => setInlayOpen(event.currentTarget.open)}>
        <summary>{t("toolInsert.inlay")}</summary>
        <div className="tool-insert-test-body">
          <small className="qr-code-note">{t("toolInsert.inlayHint")}</small>
          <EdgeModifierSlider label={t("toolInsert.testThickness")} value={inlay.thickness} min={MIN_TOOL_INSERT_TEST_THICKNESS} max={MAX_TOOL_INSERT_TEST_THICKNESS} step={0.2} workspace={workspace} length disabled={busy} onChange={(value) => changeInlay({ thickness: value })} />
          <EdgeModifierSlider label={t("toolInsert.inlayGap")} value={inlay.gap} min={MIN_TOOL_INSERT_INLAY_GAP} max={MAX_TOOL_INSERT_INLAY_GAP} step={0.05} workspace={workspace} length disabled={busy} onChange={(value) => changeInlay({ gap: value })} />
          {pocketChoice("inlay", inlaySpots, setInlaySpots, t("toolInsert.inlayPocketsHint"))}
          <label className="qr-code-check">
            <input type="checkbox" checked={inlay.plate} disabled={busy} data-testid="tool-insert-inlay-plate" onChange={(event) => changeInlay({ plate: event.currentTarget.checked })} />
            <span {...settingHintProps(t("toolInsert.inlayPlate"), t("toolInsert.inlayPlateHint"))}>{t("toolInsert.inlayPlate")}</span>
          </label>
          {inlay.plate ? <small className="qr-code-note">{t("toolInsert.inlayPlateHint")}</small> : null}
          <button className="tool-insert-clear" type="button" disabled={!ready} data-testid="tool-insert-inlay-ok" onClick={() => void makeInlays()}>{t("toolInsert.inlayOk")}</button>
        </div>
      </details>
    ) : null}
  </>);

  if (enlarged) {
    return (
      <ToolInsertLargeView heading={heading} closeButtons={closeButtons} onShrink={shrink} picture={<>{pictureView}{zoomButtons}</>} settings={<>{sourceSettings}{insertSettings}</>}>
        {pictureHint || zoomHint ? <small>{pictureHint} {zoomHint}</small> : null}
        {clickModeSwitch}
        {alertLine}
      </ToolInsertLargeView>
    );
  }
  return (
    <MovableToolPanel className="top-action-panel import-action-panel icon-tag-panel tool-insert-panel" ariaLabel={t("toolInsert.title")}>
      {(handleProps) => (<>
      <header className="movable" title={t("panel.moveHint")} {...handleProps}>
        {heading}
        <div className="panel-header-actions">{closeButtons}</div>
      </header>
      <div className="top-action-body">
        {sourceSettings}
        <div className="icon-tag-preview tool-insert-preview" aria-label={t("toolInsert.preview")}>
          {pictureView}
          {picture || photo || keptPockets ? (
            <button ref={enlargeRef} type="button" className="tool-insert-enlarge" aria-label={t("toolInsert.enlarge")} title={t("toolInsert.enlarge")} data-testid="tool-insert-enlarge" onClick={() => setEnlarged(true)}>
              <Maximize2 size={16} />
            </button>
          ) : null}
          {zoomButtons}
        </div>
        {pictureHint ? <small className="qr-code-note" role={showSheet ? "status" : undefined}>{pictureHint}</small> : null}
        {zoomHint ? <small className="qr-code-note">{zoomHint}</small> : null}
        {clickModeSwitch}
        {insertSettings}
      </div>
      </>)}
    </MovableToolPanel>
  );
}

/**
 * The window shown large over the editor (Discussion #2427): the picture with its zoom buttons at the left, and the
 * settings in a narrow column of their own at the right, so a change is seen in the picture at once. It is a modal window
 * (the editor leaves the keys alone while it is open), so it takes the focus and keeps Tab inside; Escape makes it small
 * again through the window's own listener, as its button does. `children` stand above the picture.
 */
function ToolInsertLargeView({ heading, closeButtons, picture, settings, children, onShrink }: {
  heading: React.ReactNode;
  closeButtons: React.ReactNode;
  picture: React.ReactNode;
  settings: React.ReactNode;
  children: React.ReactNode;
  onShrink: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const shrinkRef = useRef<HTMLButtonElement>(null);
  useModalDialog(dialogRef, { focusOnOpen: shrinkRef, onEscape: onShrink });
  return (
    <div ref={dialogRef} className="top-action-panel import-action-panel icon-tag-panel tool-insert-panel tool-insert-large" role="dialog" aria-modal="true" aria-label={t("toolInsert.title")} data-help-panel={t("toolInsert.title")} data-testid="tool-insert-large" onKeyDown={(event) => onPanelKeyDown(event, false)}>
      <header>
        {heading}
        <div className="panel-header-actions">
          <button ref={shrinkRef} type="button" aria-label={t("toolInsert.shrink")} title={t("toolInsert.shrink")} data-testid="tool-insert-shrink" onClick={onShrink}>
            <Minimize2 size={18} />
          </button>
          {closeButtons}
        </div>
      </header>
      <div className="tool-insert-large-work">
        <div className="tool-insert-large-bar">{children}</div>
        <div className="tool-insert-large-picture" aria-label={t("toolInsert.preview")}>{picture}</div>
      </div>
      <div className="top-action-body">{settings}</div>
    </div>
  );
}
