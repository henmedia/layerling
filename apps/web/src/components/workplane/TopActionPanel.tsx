"use client";

import { DEFAULT_STENCIL_BRIDGES, MAX_BRIDGE_COUNT, normalizedStencilBridges, type StencilBridgeOptions } from "@/lib/stencilBridges";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { DrawingDimensionsWindow, type DrawingDimensionSource } from "@/components/workplane/DrawingDimensionsWindow";
import { ArchiveRestore, CloudUpload, Download, ExternalLink, FileInput, Send, EyeOff, FilePlus2, FolderOpen, ImagePlus, Info, Server, X, RotateCcw } from "lucide-react";
import { TINKERCAD_IMPORTER_URL } from "@/components/WelcomeGuide";
import { OPEN_FILE_BACKUPS_EVENT } from "@/lib/fileBackups";
import { similarColorPairs } from "@/lib/exportColors";
import { exportFilamentRows, MAX_FILAMENT_NUMBER, type FilamentNumbers } from "@/lib/filamentNumbers";
import { DESIGN_SIDES_EVENT } from "@/lib/serverDesignParts";
import { DRAWING_INFO_MAX_LENGTH, drawingPrintPaper, readDesignDrawingInfo, readDrawingPrintPaper, readDrawnBy, writeDesignDrawingInfo, writeDrawingPrintPaper, writeDrawnBy, type DesignDrawingInfo, type DrawingInfo, type DrawingPrintPaper } from "@/lib/drawingInfo";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { t, tPlural, type MessageKey } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { formatCurrentLengthWithUnit, parseLengthInput } from "@/lib/measurementUnits";
import { useLanguage } from "@/lib/useLanguage";
import { ToolbarImportIcon } from "../icons";
import { AttachmentsPanel } from "./AttachmentsPanel";
import { ServerDesignPicker } from "./ServerDesignPicker";
import { DEFAULT_INFILL_PERCENT, DEFAULT_PRINT_MATERIAL, DEFAULT_WALLS, INFILL_CHOICES, PRINT_MATERIALS, WALL_CHOICES, formatPrintEstimateFilament, formatPrintEstimateGrams, formatPrintEstimateVolume, formatPrintEstimateWeight, normalizeInfillPercent, normalizePrintMaterial, normalizeWalls, printEstimateWithInfill, type PrintMaterial } from "@/lib/printEstimate";
import { type EditorHistoryExportLimit } from "@/lib/editorHistory";
import { exportNameAsksForNewFile, exportNameWithoutEnding, isUntitledName, projectExportFileName, readRecentExportNames, RECENT_EXPORT_NAMES_STORAGE_KEY, rememberExportName, suggestedExportName } from "@/lib/exportNames";
import { EXPORT_FORMATS, readExportFormat, writeExportFormat, type ExportFormat } from "@/lib/exportFormat";
import { DEFAULT_IMPORT_COLOR, readImportColor, readImportSvgSize, readKeepMeshPosition, readKeepSvgPage, setImportSvgSize, storeImportColor, storeKeepMeshPosition, storeKeepSvgPage } from "@/lib/importPreferences";
import { lylFileAccessSupported } from "@/lib/lylFileAccess";
import { hostAcceptsFile, type EmbedHost } from "@/lib/embedHost";
import { hasOwnShapeName } from "@/lib/shapeCatalog";
import { isRepeatedClick } from "@/lib/repeatedClick";
import type { ProjectAttachment, WorkplaneShape } from "@/types/layerling";
import { type ExportSolidVolume, PRINT_MATERIAL_STORAGE_KEY, PRINT_INFILL_STORAGE_KEY, PRINT_WALLS_STORAGE_KEY, formatEstimateNumber } from "@/lib/editorBooleans";


export type TopPanel = "import" | "export" | "attachments" | null;
export type { ExportFormat };
export type DirectExportFormat = Exclude<ExportFormat, "step" | "png" | "lyl" | "drawing">;
/** What an SVG shows: from above (silhouette, footprint, edges), or the current view as lines (Discussion #2103). */
export type SvgExportView = "silhouette" | "footprint" | "edges" | "view" | "viewHidden" | "viewOutline" | "viewMesh";
/** What a DXF for laser cutting shows (#774): the outline from above, or what stands on the workplane; never inner edges, which a laser would cut. */
export type DxfExportView = "silhouette" | "footprint";
export type ViewImageOptions = { plate: boolean; transparent: boolean };
export type LylHistoryLimit = EditorHistoryExportLimit;
/** "file" writes into the file the design is tied to (asking for one the first time), "fileAs" always asks (#251). */
export type LylExportTarget = "download" | "shared" | "file" | "fileAs";
/** Where a finished export goes: a download, the server's folder (#779), or the app that frames the editor (Discussion #2144). */
export type ExportDestination = "download" | "server" | "host";

export function TopActionPanel({
  panel,
  projectName,
  shapeCount,
  onlyBody = false,
  scopeLabel,
  selectionLeavesOut,
  plateScope,
  keepOverlaps,
  onSelectAll,
  onlyHoles,
  hiddenCount = 0,
  exportColors = [],
  exportFilaments,
  onSetExportFilament,
  onMergeExportColors,
  onReplaceExportColor,
  estimateShapes,
  onEstimatePrint,
  onClose,
  onExport,
  linkedFileNames = null,
  linkedRequestedNames = null,
  onExportLyl,
  lylSelectedCount = 0,
  onExportStep,
  onExportDrawing,
  drawingExporting,
  drawingProjectId = null,
  onLoadDrawingViews,
  drawingSourceKey,
  onExportImage,
  sharedProjectsEnabled,
  sendTarget = null,
  lylExporting,
  stepExporting,
  fileExporting = false,
  onImportFiles,
  onPickFile,
  onPickProjectFile,
  onPickInsertProjectFile,
  onInsertDesignFile,
  onPickReferenceImage,
  workspaceHistoryLimit,
  attachments,
  currentAttachments,
  attachmentsLocked,
  onAttachmentsChange,
  onAttachmentDownload,
  onAttachmentView,
  onAttachmentNotice,
}: {
  panel: Exclude<TopPanel, null>;
  projectName: string;
  shapeCount: number;
  /** The body to be exported is the only one in the design, hidden ones counted. */
  onlyBody?: boolean;
  scopeLabel: "selected" | "total";
  /** Set when a selection is exported that leaves out visible bodies: how many are selected, how many are visible. */
  selectionLeavesOut?: { selected: number; total: number } | null;
  /** With several build plates and nothing selected (#456): what to write - all plates, one file per plate, or one plate. */
  /** "Keep overlapping bodies as they are" for STL, 3MF and OBJ (#2489). */
  keepOverlaps?: { value: boolean; onChange: (value: boolean) => void } | null;
  plateScope?: { plates: readonly string[]; /** Each plate's own name, "" without one: what a plate's file is called (#1860). */ names?: readonly string[]; value: "all" | "each" | number; onChange: (value: "all" | "each" | number) => void } | null;
  onSelectAll?: () => void;
  onlyHoles?: boolean;
  /** Ausgeblendete Teile, die der Export auslaesst - gesagt, bevor er laeuft. */
  hiddenCount?: number;
  /** The colours of a 3MF in the order the slicer turns them into filaments 1, 2, 3 ... (exportColorOrder). */
  exportColors?: readonly string[];
  /** The design's filament numbers of its colours in a 3MF (#2636, filamentNumbers.ts). */
  exportFilaments?: FilamentNumbers;
  /**
   * Gives a colour the number of the filament it is on in the printer, 0 back to its place in the order; null for the
   * colour puts every colour of the list back in the order. Left out where nothing can change (History view).
   */
  onSetExportFilament?: (color: string | null, number: number) => void;
  /** Makes two colours that look nearly alike one, so they print with one filament; left out where nothing can change. */
  onMergeExportColors?: (a: string, b: string) => void;
  /**
   * Gives every body, part and paint stroke of one colour another, any two (Discussion #2210): a leftover of a colour
   * painted over almost everywhere, a few hidden triangles, still became a filament of its own.
   */
  onReplaceExportColor?: (from: string, to: string) => void;
  /** Was exportiert wuerde - daraus Volumen, Gewicht und Filament. */
  estimateShapes: readonly WorkplaneShape[];
  onEstimatePrint: (shapes: readonly WorkplaneShape[]) => Promise<ExportSolidVolume>;
  onClose: () => void;
  onExport: (format: DirectExportFormat, exportName: string, chooseFile?: boolean, svgView?: SvgExportView, destination?: ExportDestination, bridges?: StencilBridgeOptions | null) => void;
  /** The STL and 3MF files this design exports into, once one was chosen (Chrome and Edge). */
  linkedFileNames?: { stl: string | null; "3mf": string | null } | null;
  linkedRequestedNames?: { stl: string | null; "3mf": string | null } | null;
  onExportLyl: (exportName: string, historyLimit: LylHistoryLimit, target?: LylExportTarget, selectedOnly?: boolean) => void;
  /** How many objects are selected for the .lyl's "Selected only" choice; 0 offers only the whole design. */
  lylSelectedCount?: number;
  onExportStep: (exportName: string, destination?: ExportDestination) => void;
  onExportDrawing: (exportName: string, format: "svg" | "pdf", destination?: ExportDestination, info?: DrawingInfo, printPaper?: DrawingPrintPaper) => void;
  drawingExporting: boolean;
  /** The design whose drawing number and revision the 2D tab shows and keeps (forum, Lofo). */
  drawingProjectId?: string | null;
  /** The views the 2D export would draw now, for picking dimensions on them (forum, Lofo 628562). */
  onLoadDrawingViews?: () => Promise<DrawingDimensionSource>;
  /** Changes when what the export draws changes: the dimension window draws the views again. */
  drawingSourceKey?: unknown;
  onExportImage: (exportName: string, options: ViewImageOptions, destination?: ExportDestination) => void;
  sharedProjectsEnabled: boolean;
  /** The app that frames the editor, once it has said who it is (Discussion #2144): a target next to the download. */
  sendTarget?: EmbedHost | null;
  lylExporting: boolean;
  stepExporting: boolean;
  /** A direct export (STL, 3MF, OBJ, SVG, DXF) is being made: the export buttons wait for it. */
  fileExporting?: boolean;
  onImportFiles: (files: FileList | File[]) => void;
  onPickFile: () => void;
  onPickProjectFile: () => void;
  onPickInsertProjectFile: () => void;
  /** A design file fetched from the server, to insert like one picked on the computer (Discussion #1378). */
  onInsertDesignFile: (file: File) => void | Promise<void>;
  /** A reference image to line parts up on (#680). */
  onPickReferenceImage: () => void;
  workspaceHistoryLimit: LylHistoryLimit;
  /** The files kept with the design (#820), and what the panel may do with them. */
  attachments: readonly ProjectAttachment[];
  currentAttachments: () => readonly ProjectAttachment[];
  attachmentsLocked: boolean;
  onAttachmentsChange: (next: ProjectAttachment[]) => void;
  onAttachmentDownload: (attachment: ProjectAttachment) => void;
  onAttachmentView: (attachment: ProjectAttachment) => void;
  onAttachmentNotice: (message: string) => void;
}) {
  const [serverDesignsOpen, setServerDesignsOpen] = useState(false);
  const [keepSvgPage, setKeepSvgPage] = useState(false);
  const [combineFrom, setCombineFrom] = useState("");
  // The 3MF's filaments in their numbers (#2636): a colour each, null where no colour takes the number.
  const filamentSlotList = useMemo(() => exportFilamentRows(exportColors, exportFilaments), [exportColors, exportFilaments]);
  const filamentNumbers = useMemo(() => new Map(filamentSlotList.flatMap((color, index) => (color ? [[color, index + 1] as const] : []))), [filamentSlotList]);
  // At least the 16 filaments of four AMS units, and never fewer than the file has.
  const filamentChoices = useMemo(() => Array.from({ length: Math.min(MAX_FILAMENT_NUMBER, Math.max(16, filamentSlotList.length)) }, (_, index) => index + 1), [filamentSlotList.length]);
  const [combineTo, setCombineTo] = useState("");
  useEffect(() => setKeepSvgPage(readKeepSvgPage()), []);
  const [keepMeshPosition, setKeepMeshPosition] = useState(false);
  const [importColor, setImportColor] = useState(DEFAULT_IMPORT_COLOR);
  useEffect(() => setImportColor(readImportColor()), []);
  useEffect(() => setKeepMeshPosition(readKeepMeshPosition()), []);
  // The width a picture or an SVG comes in at; empty keeps its own size, and it counts for the next import only.
  const [svgWidthText, setSvgWidthText] = useState("");
  // The number is the drawing's height instead of its width, and it stays for the imports that follow (Discussion #2121).
  const [svgSizeIsHeight, setSvgSizeIsHeight] = useState(false);
  const [svgSizeKeep, setSvgSizeKeep] = useState(false);
  useEffect(() => {
    const size = readImportSvgSize();
    setSvgWidthText(size.value ? String(size.value) : "");
    setSvgSizeIsHeight(size.height);
    setSvgSizeKeep(size.keep);
  }, []);
  const storeSvgSize = (text: string, height: boolean, keep: boolean) => {
    const value = parseLengthInput(text);
    setImportSvgSize({ value: text.trim() && Number.isFinite(value) && value > 0 ? value : null, height, keep });
  };
  const [exportFormat, setExportFormat] = useState<ExportFormat>(() => readExportFormat());
  const chooseExportFormat = (format: ExportFormat) => {
    setExportFormat(format);
    writeExportFormat(format);
  };
  const [drawingFormat, setDrawingFormat] = useState<"svg" | "pdf">("pdf");
  // The paper the printer takes; kept in this browser. Only the PDF has pages, so only it asks.
  const [printPaper, setPrintPaper] = useState<DrawingPrintPaper>("A4");
  useEffect(() => setPrintPaper(readDrawingPrintPaper()), []);
  // The title block's number and revision belong to the design, the name to this browser; each is kept as it is typed.
  const [drawingInfo, setDrawingInfo] = useState<DesignDrawingInfo>(() => readDesignDrawingInfo(drawingProjectId));
  const [drawnBy, setDrawnBy] = useState(readDrawnBy);
  useEffect(() => {
    const read = () => setDrawingInfo(readDesignDrawingInfo(drawingProjectId));
    read();
    // Those of the server file were put to them: typed over the older ones, they would be gone again.
    const changed = (event: Event) => {
      if ((event as CustomEvent).detail === drawingProjectId) read();
    };
    window.addEventListener(DESIGN_SIDES_EVENT, changed);
    return () => window.removeEventListener(DESIGN_SIDES_EVENT, changed);
  }, [drawingProjectId]);
  const changeDrawingInfo = (patch: Partial<DesignDrawingInfo>) => {
    const next = { ...drawingInfo, ...patch };
    setDrawingInfo(next);
    writeDesignDrawingInfo(drawingProjectId, next);
  };
  // The window to put dimensions of one's own on the drawing; they belong to the design like the number.
  const [dimensionsOpen, setDimensionsOpen] = useState(false);
  const dimensionCount = drawingInfo.dimensions?.length ?? 0;
  const [svgView, setSvgView] = useState<SvgExportView>("silhouette");
  const [dxfView, setDxfView] = useState<DxfExportView>("silhouette");
  // Stencil bridges for the parts a cut would let fall out (the middle of an "o"): off unless asked for.
  const [bridgesOn, setBridgesOn] = useState(false);
  const [bridges, setBridges] = useState<StencilBridgeOptions>(DEFAULT_STENCIL_BRIDGES);
  // One body with a name of its own is exported under that name, unless it is all there is in the design; a design file keeps the design's name.
  // The loose holes that cut a selection come along with it (selectionExportShapes) and do not make it two.
  const namingShapes = selectionLeavesOut ? estimateShapes.filter((shape) => !shape.hole) : estimateShapes;
  const ownObjectName = namingShapes.length === 1 && hasOwnShapeName(namingShapes[0]) ? namingShapes[0].name!.trim() : null;
  // One build plate chosen (#1860): the file starts out under the plate's name, not the design's.
  const chosenPlate = plateScope && typeof plateScope.value === "number" && exportFormat !== "lyl" && exportFormat !== "png" ? plateScope.value : null;
  const suggestedName = suggestedExportName(
    projectName,
    exportFormat !== "lyl" ? ownObjectName : null,
    chosenPlate !== null && plateScope?.plates[chosenPlate] ? { label: plateScope.plates[chosenPlate], name: plateScope.names?.[chosenPlate] ?? "" } : null,
    onlyBody ? { untitled: isUntitledName(projectName, t("dashboard.untitledDesign")) } : null,
  );
  const [exportName, setExportName] = useState(suggestedName);
  const [recentExportNames, setRecentExportNames] = useState<string[]>([]);
  useEffect(() => {
    if (panel !== "export") return;
    setRecentExportNames(readRecentExportNames());
    const onStorage = (event: StorageEvent) => {
      if (event.key === RECENT_EXPORT_NAMES_STORAGE_KEY || event.key === null) {
        setRecentExportNames(readRecentExportNames());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [panel]);
  const recordExportName = (name: string) => setRecentExportNames((current) => rememberExportName(name, undefined, current));
  const previousSuggestedNameRef = useRef(suggestedName);
  // Ready to type a new name when Export opens: the field takes the focus with the name selected, so typing replaces it
  // (Discussion #1507) - except on a touch screen, where focusing it would pop up the keyboard. The name is selected here
  // too, as the field's focus handler does not run while the window itself is not focused.
  const exportNameRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (panel !== "export") return;
    const field = exportNameRef.current;
    const panelEl = field?.closest("aside") ?? null;
    const active = document.activeElement;
    const previousFocus = active instanceof HTMLElement && active !== document.body && (!panelEl || !panelEl.contains(active)) ? active : null;
    const touch = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
    if (!touch && field) {
      field.focus({ preventScroll: true });
      field.select();
    }
    return () => {
      const now = document.activeElement;
      if (previousFocus?.isConnected && (!now || now === document.body || panelEl?.contains(now))) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [panel]);
  // Starts at the history setting from the workspace settings, so a project
  // file carries what the editor keeps unless it is changed here.
  const [lylHistoryLimit, setLylHistoryLimit] = useState<LylHistoryLimit>(workspaceHistoryLimit);
  // The whole design (as before) or only the selected objects, as a design of their own; with nothing selected only
  // the whole design is there to save.
  const [lylScopeChoice, setLylScopeChoice] = useState<"all" | "selected">("all");
  const lylSelectedOnly = lylScopeChoice === "selected" && lylSelectedCount > 0;
  useEffect(() => setLylHistoryLimit(workspaceHistoryLimit), [workspaceHistoryLimit]);
  // A name that is still the one suggested follows a new suggestion; a typed one stays.
  useEffect(() => {
    const previousSuggestedName = previousSuggestedNameRef.current;
    setExportName((current) => current === previousSuggestedName ? suggestedName : current);
    previousSuggestedNameRef.current = suggestedName;
  }, [suggestedName]);
  // A custom number from the settings joins the usual stops in its place; the first stop, None,
  // saves the design with its current state only, for sharing a file without its undo steps (#246).
  // More history lies to the right, as on the slider in the workspace settings (#1631).
  const lylHistoryLimits = useMemo<readonly LylHistoryLimit[]>(() => {
    const presets: number[] = [30, 50, 100];
    const numbers = typeof workspaceHistoryLimit === "number" && !presets.includes(workspaceHistoryLimit)
      ? [...presets, workspaceHistoryLimit].sort((a, b) => a - b)
      : presets;
    return [0, ...numbers, "unlimited"];
  }, [workspaceHistoryLimit]);
  const lylHistoryLimitIndex = Math.max(0, lylHistoryLimits.indexOf(lylHistoryLimit));
  const [printMaterial, setPrintMaterial] = useState<PrintMaterial>(() => {
    try {
      return normalizePrintMaterial(window.localStorage.getItem(PRINT_MATERIAL_STORAGE_KEY));
    } catch {
      return DEFAULT_PRINT_MATERIAL;
    }
  });
  const [printVolume, setPrintVolume] = useState<ExportSolidVolume | null>(null);
  const [printInfill, setPrintInfill] = useState<number>(() => {
    try {
      return normalizeInfillPercent(window.localStorage.getItem(PRINT_INFILL_STORAGE_KEY));
    } catch {
      return DEFAULT_INFILL_PERCENT;
    }
  });
  const [printWalls, setPrintWalls] = useState<number>(() => {
    try {
      return normalizeWalls(window.localStorage.getItem(PRINT_WALLS_STORAGE_KEY));
    } catch {
      return DEFAULT_WALLS;
    }
  });
  const [imageOptions, setImageOptions] = useState<ViewImageOptions>({ plate: true, transparent: false });
  const showPrintEstimate = panel === "export" && exportFormat !== "drawing" && exportFormat !== "svg" && exportFormat !== "dxf" && exportFormat !== "png" && exportFormat !== "lyl" && shapeCount > 0;
  // A picture shows the view as it is, not the selection, so the notes about what goes along do not apply.
  const exportsBodies = exportFormat !== "lyl" && exportFormat !== "png";
  // The estimate is worked out on a click, not on every opening and every change of format: for a finely traced
  // multicolour model it takes as long as the export itself (#734). A change of the design or of the format asks again.
  const [printAsked, setPrintAsked] = useState(false);
  useEffect(() => {
    setPrintAsked(false);
    setPrintVolume(null);
  }, [showPrintEstimate, estimateShapes]);
  useEffect(() => {
    if (!showPrintEstimate || !printAsked) return;
    let cancelled = false;
    setPrintVolume(null);
    // Kurz warten: beim Tippen oder Ziehen im Hintergrund nicht jedes Mal neu verschmelzen.
    const timer = window.setTimeout(() => {
      onEstimatePrint(estimateShapes)
        .then((result) => { if (!cancelled) setPrintVolume(result); })
        .catch(() => {
          if (!cancelled) {
            setPrintVolume(null);
            setPrintAsked(false);
          }
        });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [showPrintEstimate, printAsked, estimateShapes, onEstimatePrint]);
  const choosePrintMaterial = (value: string) => {
    const material = normalizePrintMaterial(value);
    setPrintMaterial(material);
    try {
      window.localStorage.setItem(PRINT_MATERIAL_STORAGE_KEY, material);
    } catch {
      // Ohne Speicher gilt die Wahl nur bis zum Schliessen.
    }
  };
  const choosePrintInfill = (value: string) => {
    const infill = normalizeInfillPercent(value);
    setPrintInfill(infill);
    try {
      window.localStorage.setItem(PRINT_INFILL_STORAGE_KEY, String(infill));
    } catch {
      // Without storage the choice holds until the window closes.
    }
  };
  const choosePrintWalls = (value: string) => {
    const walls = normalizeWalls(value);
    setPrintWalls(walls);
    try {
      window.localStorage.setItem(PRINT_WALLS_STORAGE_KEY, String(walls));
    } catch {
      // See above.
    }
  };
  // Volume is the body's own; weight and filament count the walls and the infill, the solid numbers stand under them.
  const estimate = printVolume
    ? printEstimateWithInfill(printVolume.volumeMm3, { sideMm2: printVolume.sideMm2, flatMm2: printVolume.flatMm2 }, printMaterial, printInfill, printWalls, printVolume.parts)
    : null;
  const lylHistoryStop = (index: number) => ({ "--stop": index / (lylHistoryLimits.length - 1) }) as CSSProperties;
  useLanguage();
  const title = panel === "export" ? t("panel.export") : panel === "attachments" ? t("panel.attachments") : t("panel.import");

  const exportDetails: Record<ExportFormat, { label: string; description: string; note: string }> = {
    drawing: {
      label: t("export.drawing.label"),
      description: t("export.drawing.description"),
      note: t("export.drawing.note"),
    },
    stl: {
      label: "STL",
      description: t("export.stl.description"),
      note: t("export.stl.note"),
    },
    "3mf": {
      label: "3MF",
      description: t("export.3mf.description"),
      note: t("export.3mf.note"),
    },
    obj: {
      label: "OBJ",
      description: t("export.obj.description"),
      note: t("export.obj.note"),
    },
    step: {
      label: "STEP",
      description: t("export.step.description"),
      note: t("export.step.note"),
    },
    svg: {
      label: "SVG",
      description: t("export.svg.description"),
      note: t(svgView === "footprint" ? "export.svg.noteFootprint" : svgView === "edges" ? "export.svg.noteEdges" : svgView.startsWith("view") ? "export.svg.noteView" : "export.svg.note"),
    },
    dxf: {
      label: "DXF",
      description: t("export.dxf.description"),
      note: t(dxfView === "footprint" ? "export.dxf.noteFootprint" : "export.dxf.note"),
    },
    png: {
      label: "PNG",
      description: t("export.png.description"),
      note: t("export.png.note"),
    },
    lyl: {
      label: "LYL",
      description: t("export.lyl.description"),
      note: t("export.lyl.note"),
    },
  };
  const selectedExport = exportDetails[exportFormat];
  // The file the export window writes, by its extension: "One file per plate" puts the plates in a ZIP.
  const writtenExtension = exportFormat === "lyl" ? null
    : exportFormat === "drawing" ? drawingFormat
    : plateScope?.value === "each" && (exportFormat === "stl" || exportFormat === "3mf" || exportFormat === "obj") ? "zip"
    : exportFormat;
  // The STL or 3MF file the design writes into while that format is chosen, and with it "Save as…". A ZIP of plates is a download.
  const linkedSlicerFormat = (exportFormat === "stl" || exportFormat === "3mf") && writtenExtension === exportFormat ? exportFormat : null;
  const linkedFileName = linkedSlicerFormat ? linkedFileNames?.[linkedSlicerFormat] ?? null : null;
  const linkedRequestedName = linkedSlicerFormat ? linkedRequestedNames?.[linkedSlicerFormat] ?? null : null;
  const sendsToHost = sendTarget !== null && writtenExtension !== null && hostAcceptsFile(sendTarget, `file.${writtenExtension}`);
  const runSelectedExport = (destination: ExportDestination = "download") => {
    if (drawingExporting || stepExporting || lylExporting || fileExporting) return;
    recordExportName(exportName);
    // The fields as they stand go with the export, also for a design that has no place to keep them yet.
    if (exportFormat === "drawing") onExportDrawing(exportName, drawingFormat, destination, { ...drawingInfo, drawnBy }, printPaper);
    else if (exportFormat === "step") onExportStep(exportName, destination);
    else if (exportFormat === "png") onExportImage(exportName, imageOptions, destination);
    else if (exportFormat === "lyl") onExportLyl(exportName, lylHistoryLimit, lylFileAccessSupported() ? "fileAs" : "download", lylSelectedOnly);
    else {
      const view = exportFormat === "dxf" ? dxfView : svgView;
      // Bridges go into a cut outline: the DXF, or the SVG's silhouette.
      const withBridges = bridgesOn && (exportFormat === "dxf" || (exportFormat === "svg" && svgView === "silhouette"));
      onExport(exportFormat, exportName, false, view, destination, withBridges ? bridges : null);
    }
  };

  return (
    // Movable by its title bar like the other tool panels, so it never has to cover the design (as QrCodePanel).
    <MovableToolPanel className={`top-action-panel icon-tag-panel ${panel === "export" ? "export-action-panel" : panel === "import" || panel === "attachments" ? "import-action-panel" : ""}`} ariaLabel={title}>
      {(handleProps) => (<>
      <header className="movable" title={t("panel.moveHint")} {...handleProps}>
        <div className="top-action-heading">
          <strong>{title}</strong>
        </div>
        <div className="panel-header-actions">
          {panel === "attachments" ? <GuideHelpLink section="attachments" /> : <GuideHelpLink section={panel === "import" ? "importing" : "exporting"} />}
          <button aria-label={t("panel.close", { title })} onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </header>
      {panel === "attachments" ? (
        <AttachmentsPanel
          key={drawingProjectId ?? "none"}
          attachments={attachments}
          currentAttachments={currentAttachments}
          locked={attachmentsLocked}
          onChange={onAttachmentsChange}
          onDownload={onAttachmentDownload}
          onView={onAttachmentView}
          onNotice={onAttachmentNotice}
        />
      ) : null}
      {panel === "import" ? (
        <div className="top-action-body">
          <button className="open-lyl-project-button" type="button" onClick={onPickProjectFile}>
            <span className="open-lyl-project-icon"><FolderOpen size={18} /></span>
            <span>
              <strong>{t("import.openProject")}</strong>
              <small>{t("import.openProjectHint")}</small>
            </span>
          </button>
          <button className="open-lyl-project-button" type="button" onClick={onPickInsertProjectFile}>
            <span className="open-lyl-project-icon"><FilePlus2 size={18} /></span>
            <span>
              <strong>{t("import.insertProject")}</strong>
              <small>{t("import.insertProjectHint")}</small>
            </span>
          </button>
          <a
            className="open-lyl-project-button import-external-link"
            href={TINKERCAD_IMPORTER_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="import-from-tinkercad"
          >
            <span className="open-lyl-project-icon"><FileInput size={18} aria-hidden="true" /></span>
            <span>
              <strong>
                {t("import.fromTinkercad")}
                <ExternalLink className="import-external-link-icon" size={13} aria-hidden="true" />
              </strong>
              <small>{t("import.fromTinkercadHint", { openProject: t("import.openProject") })}</small>
            </span>
          </a>
          {sharedProjectsEnabled ? (
            <>
              <button className="open-lyl-project-button" type="button" onClick={() => setServerDesignsOpen((open) => !open)} aria-expanded={serverDesignsOpen} data-testid="import-insert-from-server">
                <span className="open-lyl-project-icon"><Server size={18} /></span>
                <span>
                  <strong>{t("import.insertFromServer")}</strong>
                  <small>{t("import.insertFromServerHint")}</small>
                </span>
              </button>
              {serverDesignsOpen ? <ServerDesignPicker onInsertFile={onInsertDesignFile} /> : null}
            </>
          ) : null}
          <button className="open-lyl-project-button" type="button" onClick={onPickReferenceImage} data-testid="import-reference-image">
            <span className="open-lyl-project-icon"><ImagePlus size={18} /></span>
            <span>
              <strong>{t("import.referenceImage")}</strong>
              <small>{t("import.referenceImageHint")}</small>
            </span>
          </button>
          <div className="import-kind-divider"><span>{t("import.divider")}</span></div>
          <button
            className="import-drop-zone"
            onClick={onPickFile}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
            }}
            onDrop={(event) => {
              event.preventDefault();
              if (event.dataTransfer.files.length > 0) {
                onImportFiles(event.dataTransfer.files);
              }
            }}
          >
            <ToolbarImportIcon />
            <strong>{t("import.dropZone")}</strong>
            <span>{t("import.dropZoneHint")}</span>
          </button>
          <label className="import-option" title={t("import.keepSvgPageHint")}>
            <input
              type="checkbox"
              checked={keepSvgPage}
              onChange={(event) => {
                setKeepSvgPage(event.currentTarget.checked);
                storeKeepSvgPage(event.currentTarget.checked);
              }}
            />
            <span {...settingHintProps(t("import.keepSvgPage"), t("import.keepSvgPageHint"))}>{t("import.keepSvgPage")}</span>
          </label>
          <label className="import-option" title={t("import.keepMeshPositionHint")}>
            <input
              type="checkbox"
              checked={keepMeshPosition}
              data-testid="import-keep-mesh-position"
              onChange={(event) => {
                setKeepMeshPosition(event.currentTarget.checked);
                storeKeepMeshPosition(event.currentTarget.checked);
              }}
            />
            <span {...settingHintProps(t("import.keepMeshPosition"), t("import.keepMeshPositionHint"))}>{t("import.keepMeshPosition")}</span>
          </label>
          {/* For files without colours of their own (Discussion #2079). */}
          <div className="import-option import-color-option" title={t("import.colorHint")}>
            <label>
              <input
                type="color"
                value={importColor}
                data-testid="import-color"
                onChange={(event) => {
                  setImportColor(event.currentTarget.value);
                  storeImportColor(event.currentTarget.value);
                }}
              />
              <span {...settingHintProps(t("import.color"), t("import.colorHint"))}>{t("import.color")}</span>
            </label>
            {importColor !== DEFAULT_IMPORT_COLOR ? (
              <button
                type="button"
                aria-label={t("import.colorReset")}
                title={t("import.colorReset")}
                onClick={() => {
                  setImportColor(DEFAULT_IMPORT_COLOR);
                  storeImportColor(DEFAULT_IMPORT_COLOR);
                }}
              >
                <RotateCcw size={15} strokeWidth={2.2} aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <label className="import-option import-width-option" title={t("import.svgWidthHint")}>
            <span {...settingHintProps(t("import.svgWidth"), t("import.svgWidthHint"))}>{t("import.svgWidth")}</span>
            <input
              type="text"
              inputMode="decimal"
              data-wheel-step="mm"
              data-wheel-min="0.1"
              value={svgWidthText}
              placeholder={t("import.svgWidthPlaceholder")}
              data-testid="import-svg-size"
              onChange={(event) => {
                const text = event.currentTarget.value;
                setSvgWidthText(text);
                storeSvgSize(text, svgSizeIsHeight, svgSizeKeep);
              }}
            />
          </label>
          <div className="import-option import-size-switches">
            <label title={t("import.svgSizeAsHeightHint")}>
              <input
                type="checkbox"
                checked={svgSizeIsHeight}
                data-testid="import-svg-size-height"
                onChange={(event) => {
                  setSvgSizeIsHeight(event.currentTarget.checked);
                  storeSvgSize(svgWidthText, event.currentTarget.checked, svgSizeKeep);
                }}
              />
              <span {...settingHintProps(t("import.svgSizeAsHeight"), t("import.svgSizeAsHeightHint"))}>{t("import.svgSizeAsHeight")}</span>
            </label>
            <label title={t("import.svgSizeKeepHint")}>
              <input
                type="checkbox"
                checked={svgSizeKeep}
                data-testid="import-svg-size-keep"
                onChange={(event) => {
                  setSvgSizeKeep(event.currentTarget.checked);
                  storeSvgSize(svgWidthText, svgSizeIsHeight, event.currentTarget.checked);
                }}
              />
              <span {...settingHintProps(t("import.svgSizeKeep"), t("import.svgSizeKeepHint"))}>{t("import.svgSizeKeep")}</span>
            </label>
          </div>
        </div>
      ) : null}
      {panel === "export" ? (
        <div className="export-dialog-body" data-help-section-all="exporting">
          <section className="export-setting-section export-file-section">
            <label htmlFor="export-file-name">{t("export.fileName")}</label>
            <div className="export-file-input-wrap">
              <input
                ref={exportNameRef}
                id="export-file-name"
                className="export-file-input"
                list={recentExportNames.length > 0 ? "export-file-name-suggestions" : undefined}
                value={exportName}
                maxLength={120}
                spellCheck={false}
                onChange={(event) => setExportName(event.target.value)}
                onFocus={(event) => event.currentTarget.select()}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return;
                  if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    markEscapeHandled(event.nativeEvent);
                    onClose();
                    return;
                  }
                  if (event.key === "Enter" && !event.repeat && (shapeCount > 0 || !exportsBodies) && !stepExporting && !lylExporting && !drawingExporting && !fileExporting) runSelectedExport();
                }}
              />
              <span>.{exportFormat === "drawing" ? drawingFormat : exportFormat}</span>
            </div>
            {recentExportNames.length > 0 ? (
              <datalist id="export-file-name-suggestions">
                {recentExportNames.map((name) => <option key={name} value={name} />)}
              </datalist>
            ) : null}
          </section>

          <section className="export-setting-section">
            <div className="export-section-heading">
              <div>
                <strong {...settingHintProps(t("export.format"), selectedExport.note)}>{t("export.format")}</strong>
              </div>
              <span className="export-scope-badge">{exportFormat === "lyl"
                  ? lylSelectedOnly ? t("export.lylSelectedBadge", { count: lylSelectedCount }) : t("export.fullProject")
                  : exportFormat === "png"
                  ? t("export.png.scope")
                  : t(scopeLabel === "selected" ? "export.scopeSelected" : "export.scopeTotal", { count: shapeCount })}</span>
            </div>
            <div className="export-format-slider" data-format={exportFormat} role="radiogroup" aria-label={t("export.formatLabel")}>
              {EXPORT_FORMATS.map((format) => (
                <button
                  key={format}
                  type="button"
                  role="radio"
                  aria-checked={exportFormat === format}
                  aria-label={`${exportDetails[format].label}: ${exportDetails[format].description}`}
                  title={format === "drawing" ? exportDetails[format].label : undefined}
                  onClick={() => chooseExportFormat(format)}
                >
                  {format === "drawing" ? t("export.drawing.short") : exportDetails[format].label}
                </button>
              ))}
            </div>
          </section>

          {exportFormat === "drawing" ? (
            <section className="export-setting-section">
              <label>
                <strong {...settingHintProps(t("export.drawing.fileFormat"), t("export.drawing.fileFormatHint"))}>{t("export.drawing.fileFormat")}</strong>{" "}
                <select aria-label={t("export.drawing.fileFormat")} value={drawingFormat} onChange={(event) => setDrawingFormat(event.target.value as "svg" | "pdf")}>
                  <option value="pdf">PDF</option>
                  <option value="svg">SVG</option>
                </select>
              </label>
              {drawingFormat === "pdf" ? (
                <>
                  <label>
                    <strong {...settingHintProps(t("export.drawing.paper"), t("export.drawing.paperHint"))}>{t("export.drawing.paper")}</strong>{" "}
                    <select aria-label={t("export.drawing.paper")} value={printPaper} data-testid="drawing-paper"
                      onChange={(event) => { const paper = drawingPrintPaper(event.target.value); setPrintPaper(paper); writeDrawingPrintPaper(paper); }}>
                      <option value="A4">A4</option>
                      <option value="A3">A3</option>
                      <option value="Letter">US Letter</option>
                      <option value="Tabloid">US Tabloid</option>
                    </select>
                  </label>
                  <p className="export-drawing-info-hint">{t("export.drawing.paperHint")}</p>
                </>
              ) : null}
              <div className="export-drawing-info" data-help-section="exporting">
                <label>
                  <span {...settingHintProps(t("export.drawing.number"), t("export.drawing.infoHint"))}>{t("export.drawing.number")}</span>
                  <input type="text" value={drawingInfo.number} maxLength={DRAWING_INFO_MAX_LENGTH} spellCheck={false} data-testid="drawing-number"
                    onChange={(event) => changeDrawingInfo({ number: event.currentTarget.value })} />
                </label>
                <label>
                  <span {...settingHintProps(t("export.drawing.revision"), t("export.drawing.infoHint"))}>{t("export.drawing.revision")}</span>
                  <input type="text" value={drawingInfo.revision} maxLength={DRAWING_INFO_MAX_LENGTH} spellCheck={false} data-testid="drawing-revision"
                    onChange={(event) => changeDrawingInfo({ revision: event.currentTarget.value })} />
                </label>
                <label>
                  <span {...settingHintProps(t("export.drawing.drawnBy"), t("export.drawing.infoHint"))}>{t("export.drawing.drawnBy")}</span>
                  <input type="text" value={drawnBy} maxLength={DRAWING_INFO_MAX_LENGTH} spellCheck={false} autoComplete="name" data-testid="drawing-drawn-by"
                    onChange={(event) => { setDrawnBy(event.currentTarget.value); writeDrawnBy(event.currentTarget.value); }} />
                </label>
                <p className="export-drawing-info-hint">{t("export.drawing.infoHint")}</p>
              </div>
              {onLoadDrawingViews ? (
                <div className="export-drawing-dimensions" data-help-section="drawingExport">
                  <button type="button" className="export-shared-button" data-testid="drawing-dimensions-open" disabled={shapeCount === 0} onClick={() => setDimensionsOpen(true)}>
                    {t("export.drawing.dimensions")}
                  </button>
                  <span className="export-drawing-info-hint">
                    {dimensionCount ? t("export.drawing.dimensionsCount", { count: dimensionCount }) : t("export.drawing.dimensionsHint")}
                  </span>
                </div>
              ) : null}
              {dimensionsOpen && onLoadDrawingViews ? (
                <DrawingDimensionsWindow
                  load={onLoadDrawingViews}
                  sourceKey={drawingSourceKey}
                  dimensions={drawingInfo.dimensions ?? []}
                  onChange={(dimensions) => changeDrawingInfo({ dimensions })}
                  onClose={() => setDimensionsOpen(false)}
                />
              ) : null}
            </section>
          ) : null}

          {exportFormat === "svg" ? (
            <section className="export-setting-section">
              <label>
                <strong {...settingHintProps(t("export.svg.view"), exportDetails.svg.note)}>{t("export.svg.view")}</strong>{" "}
                <select aria-label={t("export.svg.view")} value={svgView} onChange={(event) => setSvgView(event.target.value as SvgExportView)}>
                  <option value="silhouette">{t("export.svg.viewSilhouette")}</option>
                  <option value="footprint">{t("export.svg.viewFootprint")}</option>
                  <option value="edges">{t("export.svg.viewEdges")}</option>
                  <option value="view">{t("export.svg.viewCurrent")}</option>
                  <option value="viewHidden">{t("export.svg.viewCurrentHidden")}</option>
                  <option value="viewOutline">{t("export.svg.viewCurrentOutline")}</option>
                  <option value="viewMesh">{t("export.svg.viewCurrentMesh")}</option>
                </select>
              </label>
              {svgView === "silhouette" ? <StencilBridgeControls on={bridgesOn} options={bridges} onToggle={setBridgesOn} onChange={setBridges} /> : null}
            </section>
          ) : null}

          {exportFormat === "dxf" ? (
            <section className="export-setting-section">
              <label>
                <strong {...settingHintProps(t("export.svg.view"), exportDetails.dxf.note)}>{t("export.svg.view")}</strong>{" "}
                <select aria-label={t("export.svg.view")} value={dxfView} onChange={(event) => setDxfView(event.target.value as DxfExportView)}>
                  <option value="silhouette">{t("export.svg.viewSilhouette")}</option>
                  <option value="footprint">{t("export.svg.viewFootprint")}</option>
                </select>
              </label>
              <StencilBridgeControls on={bridgesOn} options={bridges} onToggle={setBridgesOn} onChange={setBridges} />
            </section>
          ) : null}

          {/* One colour shows here too when it goes in under a number of its own, so the unused filaments before it can be seen
              and numbered in order again (Antigravity round 37). */}
          {exportFormat === "3mf" && (exportColors.length > 1 || (exportColors.length === 1 && filamentSlotList.length > 1)) ? (
            <section className="export-setting-section export-colors-section" data-help-section="exporting">
              <div className="export-section-heading">
                <div>
                  <strong {...settingHintProps(t("export.colors.title"), exportColors.length > 1 ? (filamentSlotList.length > exportColors.length ? t("export.colors.hintNumbered", { count: exportColors.length }) : t("export.colors.hint", { count: exportColors.length })) : t("export.colors.filamentHint"))}>{t("export.colors.title")}</strong>
                  {/* With a number no colour takes, the colours are no longer filaments 1 to n (Antigravity, #2636). */}
                  {exportColors.length > 1 ? (
                    <span>{filamentSlotList.length > exportColors.length ? t("export.colors.hintNumbered", { count: exportColors.length }) : t("export.colors.hint", { count: exportColors.length })}</span>
                  ) : null}
                </div>
              </div>
              {/* Each colour as the filament it goes in as; a number no colour takes is an unused filament (#2636). */}
              <ol className="export-color-list">
                {filamentSlotList.map((color, index) => (color ? (
                  <li key={color} title={onSetExportFilament ? t("export.colors.filamentHint") : color}>
                    {/* A colour past the last number a select offers (more than 32 colours) shows its number as it is. */}
                    {onSetExportFilament && index + 1 <= MAX_FILAMENT_NUMBER ? (
                      <select
                        className="export-color-number-select"
                        aria-label={t("export.colors.filament", { color })}
                        value={index + 1}
                        onChange={(event) => onSetExportFilament(color, Number(event.target.value))}
                      >
                        {filamentChoices.map((number) => <option key={number} value={number}>{number}</option>)}
                      </select>
                    ) : (
                      <span className="export-color-number">{index + 1}</span>
                    )}
                    <span className="export-color-swatch" style={{ backgroundColor: color }} aria-hidden="true" />
                    <span className="export-color-code">{color}</span>
                  </li>
                ) : (
                  <li key={`unused-${index + 1}`} className="export-color-unused" title={t("export.colors.unusedHint")}>
                    <span className="export-color-number">{index + 1}</span>
                    <span className="export-color-code">{t("export.colors.unused")}</span>
                  </li>
                )))}
              </ol>
              {onSetExportFilament && exportFilaments && Object.keys(exportFilaments).length ? (
                <button type="button" className="export-select-all-button export-color-renumber" onClick={() => onSetExportFilament(null, 0)}>{t("export.colors.renumber")}</button>
              ) : null}
              {/* Two colours nearly alike become two filaments all the same: five colours on a printer with four heads. */}
              {similarColorPairs(exportColors).map(([a, b]) => (
                <div key={`${a}-${b}`} className="export-holes-only-warning export-color-similar" role="status">
                  <span>{t("export.colors.similar", { a, b })}</span>
                  {onMergeExportColors ? (
                    <button type="button" className="export-select-all-button" onClick={() => onMergeExportColors(a, b)}>{t("export.colors.merge")}</button>
                  ) : null}
                </div>
              ))}
              {onReplaceExportColor && exportColors.length > 1 ? (
                <div className="export-color-combine" title={t("export.colors.combineHint")}>
                  <span {...settingHintProps(t("export.colors.combine"), t("export.colors.combineHint"))}>{t("export.colors.combine")}</span>
                  <select aria-label={t("export.colors.combineFrom")} value={exportColors.includes(combineFrom) ? combineFrom : ""} onChange={(event) => setCombineFrom(event.target.value)}>
                    <option value="">{t("export.colors.pick")}</option>
                    {exportColors.map((color) => <option key={color} value={color}>{`${filamentNumbers.get(color) ?? ""}  ${color}`}</option>)}
                  </select>
                  <span aria-hidden="true">→</span>
                  <select aria-label={t("export.colors.combineTo")} value={exportColors.includes(combineTo) ? combineTo : ""} onChange={(event) => setCombineTo(event.target.value)}>
                    <option value="">{t("export.colors.pick")}</option>
                    {exportColors.filter((color) => color !== combineFrom).map((color) => <option key={color} value={color}>{`${filamentNumbers.get(color) ?? ""}  ${color}`}</option>)}
                  </select>
                  <button
                    type="button"
                    className="export-select-all-button"
                    disabled={!exportColors.includes(combineFrom) || !exportColors.includes(combineTo) || combineFrom === combineTo}
                    onClick={() => {
                      onReplaceExportColor(combineFrom, combineTo);
                      setCombineFrom("");
                      setCombineTo("");
                    }}
                  >
                    {t("export.colors.merge")}
                  </button>
                </div>
              ) : null}
            </section>
          ) : null}

          {exportsBodies && plateScope ? (
            <section className="export-setting-section export-plate-scope">
              <label>
                <strong {...settingHintProps(t("export.plates"), exportFormat === "3mf" ? `${t("export.platesHint")} ${t("export.platesArrange")}` : t("export.platesHint"))}>{t("export.plates")}</strong>{" "}
                <select
                  aria-label={t("export.plates")}
                  value={String(plateScope.value === "each" && !(exportFormat === "stl" || exportFormat === "3mf" || exportFormat === "obj") ? "all" : plateScope.value)}
                  onChange={(event) => {
                    const value = event.target.value;
                    plateScope.onChange(value === "all" || value === "each" ? value : Number(value));
                  }}
                >
                  <option value="all">{t("export.platesAll", { count: plateScope.plates.length })}</option>
                  {exportFormat === "stl" || exportFormat === "3mf" || exportFormat === "obj" ? <option value="each">{t("export.platesEach")}</option> : null}
                  {plateScope.plates.map((label, index) => <option key={index} value={String(index)}>{label}</option>)}
                </select>
              </label>
              <p className="export-plate-scope-hint">{t("export.platesHint")}{exportFormat === "3mf" ? ` ${t("export.platesArrange")}` : ""}</p>
            </section>
          ) : null}

          {keepOverlaps && (exportFormat === "stl" || exportFormat === "3mf" || exportFormat === "obj") ? (
            <section className="export-setting-section export-keep-overlaps">
              <label className="import-option">
                <input
                  type="checkbox"
                  checked={keepOverlaps.value}
                  data-testid="export-keep-overlaps"
                  onChange={(event) => keepOverlaps.onChange(event.currentTarget.checked)}
                />
                <span {...settingHintProps(t("export.keepOverlaps"), t("export.keepOverlapsHint"))}>{t("export.keepOverlaps")}</span>
              </label>
              <p className="export-plate-scope-hint">{t("export.keepOverlapsHint")}</p>
            </section>
          ) : null}

          {exportsBodies && selectionLeavesOut ? (
            <div className="export-holes-only-warning export-selection-note" role="status">
              <Info size={16} aria-hidden="true" />
              <span>
                {selectionLeavesOut.selected === 1
                  ? t("export.selectionOnlyOne", { total: selectionLeavesOut.total })
                  : tPlural(selectionLeavesOut.selected, "export.selectionOnlyOne", "export.selectionOnlyMany", { total: selectionLeavesOut.total })}
              </span>
              {onSelectAll ? (
                <button type="button" className="export-select-all-button" onClick={onSelectAll}>
                  {t("export.selectAll")}
                </button>
              ) : null}
            </div>
          ) : null}

          {exportsBodies && hiddenCount > 0 ? (
            <div className="export-holes-only-warning export-hidden-note" role="status">
              <EyeOff size={16} aria-hidden="true" />
              <span>{tPlural(hiddenCount, "export.hiddenOne", "export.hiddenMany")}</span>
            </div>
          ) : null}

          {exportsBodies && onlyHoles ? (
            <div className="export-holes-only-warning" role="status">
              <Info size={16} aria-hidden="true" />
              <span>{t("export.holesOnlyWarning")}</span>
            </div>
          ) : null}

          {showPrintEstimate ? (
            <section className="export-setting-section print-estimate-section" aria-live="polite">
              <div className="export-section-heading">
                <div>
                  <strong {...settingHintProps(t("export.estimateTitle"), t("export.estimateHint"))}>{t("export.estimateTitle")}</strong>
                  <span>{t("export.estimateHint")}</span>
                </div>
                <select
                  id="export-print-material"
                  className="print-estimate-material"
                  value={printMaterial}
                  aria-label={t("export.estimateMaterial")}
                  onChange={(event) => choosePrintMaterial(event.currentTarget.value)}
                >
                  {PRINT_MATERIALS.map((material) => (
                    <option key={material} value={material}>{t(`export.material.${material}` as MessageKey)}</option>
                  ))}
                </select>
              </div>
              <div className="print-estimate-settings">
                <label htmlFor="export-print-infill">
                  <span {...settingHintProps(t("export.estimateInfillLabel"), t("export.estimateInfillLabelHint"))}>{t("export.estimateInfillLabel")}</span>
                  <select id="export-print-infill" className="print-estimate-material" value={printInfill} onChange={(event) => choosePrintInfill(event.currentTarget.value)}>
                    {INFILL_CHOICES.map((percent) => (
                      <option key={percent} value={percent}>{percent} %</option>
                    ))}
                  </select>
                </label>
                <label htmlFor="export-print-walls" hidden={printInfill === 100}>
                  <span {...settingHintProps(t("export.estimateWallsLabel"), t("export.estimateWallsLabelHint"))}>{t("export.estimateWallsLabel")}</span>
                  <select id="export-print-walls" className="print-estimate-material" value={printWalls} onChange={(event) => choosePrintWalls(event.currentTarget.value)}>
                    {WALL_CHOICES.map((count) => (
                      <option key={count} value={count}>{count}</option>
                    ))}
                  </select>
                </label>
              </div>
              {estimate ? (
                <dl className="print-estimate-values">
                  <div>
                    <dt>{t("export.estimateVolume")}</dt>
                    <dd>{formatPrintEstimateVolume(estimate.solid.volumeMm3, formatEstimateNumber)}</dd>
                  </div>
                  <div>
                    <dt>{t("export.estimateWeight")}</dt>
                    <dd>{formatPrintEstimateWeight(estimate.printed.grams, formatEstimateNumber)}</dd>
                  </div>
                  <div>
                    <dt>{t("export.estimateFilament")}</dt>
                    <dd>{formatPrintEstimateFilament(estimate.printed.filamentMeters, formatEstimateNumber)}</dd>
                  </div>
                </dl>
              ) : printAsked ? (
                <span className="print-estimate-busy">{t("export.estimateBusy")}</span>
              ) : (
                <button type="button" className="print-estimate-material print-estimate-calculate" onClick={() => setPrintAsked(true)}>{t("export.estimateCalculate")}</button>
              )}
              {estimate ? (
                <span className="print-estimate-note print-estimate-infill">
                  {estimate.infillPercent === 100
                    ? t("export.estimateSolidNote")
                    : t("export.estimateInfill", {
                      walls: estimate.walls,
                      infill: estimate.infillPercent,
                      grams: formatPrintEstimateGrams(estimate.solid.grams, formatEstimateNumber),
                    })}
                </span>
              ) : null}
              {printVolume && printVolume.unionFailed > 0 ? (
                <span className="print-estimate-note">{t("export.estimateOverlap")}</span>
              ) : null}
            </section>
          ) : null}

          {exportFormat === "png" ? (
            <section className="export-setting-section export-image-section">
              <label className="export-image-option" htmlFor="export-image-plate">
                <input id="export-image-plate" type="checkbox" checked={imageOptions.plate} onChange={(event) => { const plate = event.currentTarget.checked; setImageOptions((current) => ({ ...current, plate })); }} />
                <span {...settingHintProps(t("export.png.plate"), t("export.png.plateHint"))}>{t("export.png.plate")}</span>
              </label>
              <label className="export-image-option" htmlFor="export-image-transparent">
                <input id="export-image-transparent" type="checkbox" checked={imageOptions.transparent} onChange={(event) => { const transparent = event.currentTarget.checked; setImageOptions((current) => ({ ...current, transparent })); }} />
                <span {...settingHintProps(t("export.png.transparent"), t("export.png.transparentHint"))}>{t("export.png.transparent")}</span>
              </label>
            </section>
          ) : null}

          {exportFormat === "lyl" ? (
            <section className="export-setting-section lyl-scope-section">
              <div className="export-section-heading">
                <div>
                  <strong {...settingHintProps(t("export.lylScope"), lylSelectedCount > 0 ? t("export.lylScopeHint") : t("export.lylScopeNoSelection"))}>{t("export.lylScope")}</strong>
                  <span>{lylSelectedCount > 0 ? t("export.lylScopeHint") : t("export.lylScopeNoSelection")}</span>
                </div>
              </div>
              <div className="shell-opening-options" role="radiogroup" aria-label={t("export.lylScope")}>
                {(["all", "selected"] as const).map((option) => {
                  const active = option === "selected" ? lylSelectedOnly : !lylSelectedOnly;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={active ? "active" : ""}
                      disabled={option === "selected" && lylSelectedCount === 0}
                      onClick={() => setLylScopeChoice(option)}
                    >
                      {option === "all" ? t("export.fullProject") : t("export.lylSelectedOption", { count: lylSelectedCount })}
                    </button>
                  );
                })}
              </div>
              {lylSelectedOnly ? <p className="export-plate-scope-hint">{t("export.lylSelectedNote")}</p> : null}
            </section>
          ) : null}

          {exportFormat === "lyl" && !lylSelectedOnly ? (
            <section className="export-setting-section lyl-history-section">
              <div className="export-section-heading">
                <div>
                  <strong {...settingHintProps(t("export.historyTitle"), t("export.historyHint"))}>{t("export.historyTitle")}</strong>
                  <span>{t("export.historyHint")}</span>
                </div>
              </div>
              <div className="lyl-history-range-control" data-limit={String(lylHistoryLimit)} style={lylHistoryStop(lylHistoryLimitIndex)}>
                <input
                  className="lyl-history-range"
                  type="range"
                  min={0}
                  max={lylHistoryLimits.length - 1}
                  step={1}
                  value={lylHistoryLimitIndex}
                  aria-label={t("export.historyLabel")}
                  aria-valuetext={lylHistoryLimit === "unlimited" ? t("export.unlimited") : lylHistoryLimit === 0 ? t("export.historyNone") : t("export.actionCount", { count: lylHistoryLimit })}
                  onChange={(event) => setLylHistoryLimit(lylHistoryLimits[Number(event.currentTarget.value)] ?? "unlimited")}
                />
              </div>
              <div className="lyl-history-range-labels" aria-hidden="true">
                {lylHistoryLimits.map((limit, index) => (
                  <span key={limit} className={lylHistoryLimit === limit ? "active" : undefined} style={lylHistoryStop(index)}>
                    {limit === "unlimited" ? t("export.unlimited") : limit === 0 ? t("export.historyNone") : limit}
                  </span>
                ))}
              </div>
            </section>
          ) : null}

          <div className="export-format-summary">
            <div>
              <strong>{selectedExport.label}</strong>
              <span>{selectedExport.description}</span>
            </div>
            <p>{selectedExport.note}</p>
          </div>

          <footer className="export-dialog-footer">
            {linkedSlicerFormat && linkedFileName ? (
              exportNameAsksForNewFile(exportName, projectName, linkedFileName, linkedSlicerFormat, linkedRequestedName)
                ? <span className="export-linked-file" title={exportName}>{t("export.stlNewFile", { name: projectExportFileName(exportNameWithoutEnding(exportName, linkedSlicerFormat), linkedSlicerFormat) })}</span>
                : <span className="export-linked-file" title={linkedFileName}>{t("export.stlLinkedFile", { name: linkedFileName })}</span>
            ) : null}
            <div>
              {linkedSlicerFormat && linkedFileName ? (
                <button className="export-shared-button" type="button" onClick={(event) => { if (!isRepeatedClick(event)) { recordExportName(exportName); onExport(linkedSlicerFormat, exportName, true); } }} disabled={shapeCount === 0 || stepExporting || lylExporting || drawingExporting || fileExporting}>
                  <span>{t("export.stlSaveAs")}</span>
                </button>
              ) : null}
              {exportFormat === "lyl" ? (
                <button className="export-shared-button" type="button" title={t("backups.openTitle")} onClick={() => window.dispatchEvent(new Event(OPEN_FILE_BACKUPS_EVENT))}>
                  <ArchiveRestore />
                  <span>{t("backups.title")}</span>
                </button>
              ) : null}
              {exportFormat === "lyl" && sharedProjectsEnabled ? (
                <button
                  className="export-shared-button"
                  type="button"
                  onClick={(event) => { if (!isRepeatedClick(event)) { recordExportName(exportName); onExportLyl(exportName, lylHistoryLimit, "shared", lylSelectedOnly); } }}
                  disabled={lylExporting || stepExporting || drawingExporting || fileExporting}
                >
                  <CloudUpload />
                  <span>{t("export.saveToShared")}</span>
                </button>
              ) : null}
              {exportFormat !== "lyl" && sharedProjectsEnabled ? (
                <button
                  className="export-shared-button"
                  type="button"
                  title={t("export.saveFileToServerHint")}
                  onClick={(event) => { if (!isRepeatedClick(event)) runSelectedExport("server"); }}
                  disabled={(shapeCount === 0 && exportsBodies) || stepExporting || lylExporting || drawingExporting || fileExporting}
                >
                  <CloudUpload />
                  <span>{t("export.saveToShared")}</span>
                </button>
              ) : null}
              {sendsToHost && sendTarget ? (
                <button
                  className="export-shared-button export-host-button"
                  type="button"
                  title={t("export.sendToHostHint", { name: sendTarget.name })}
                  onClick={(event) => { if (!isRepeatedClick(event)) runSelectedExport("host"); }}
                  disabled={(shapeCount === 0 && exportsBodies) || stepExporting || lylExporting || drawingExporting || fileExporting}
                >
                  <Send />
                  <span>{t("export.sendToHost", { name: sendTarget.name })}</span>
                </button>
              ) : null}
              <button className="export-primary-button" onClick={(event) => { if (!isRepeatedClick(event)) runSelectedExport(); }} disabled={(shapeCount === 0 && exportsBodies) || stepExporting || lylExporting || drawingExporting || fileExporting}>
                <Download />
                {exportFormat === "lyl" ? (lylExporting ? t("export.savingProject") : t("export.saveProject")) : null}
                <span hidden={exportFormat === "lyl"}>
                {drawingExporting && exportFormat === "drawing"
                  ? t("status.buildingDrawing")
                  : stepExporting && exportFormat === "step"
                  ? t("export.buildingStep")
                  : t("export.run", { format: selectedExport.label })}
                </span>
              </button>
            </div>
          </footer>
        </div>
      ) : null}
      </>)}
    </MovableToolPanel>
  );
}

const BRIDGE_WIDTHS = [0.5, 0.8, 1, 1.5, 2, 3] as const;

/** The stencil bridges' switch, and with it on, how wide the bridges are and how many hold each part. */
function StencilBridgeControls({ on, options, onToggle, onChange }: { on: boolean; options: StencilBridgeOptions; onToggle: (on: boolean) => void; onChange: (options: StencilBridgeOptions) => void }) {
  return (
    <>
      <label className="export-image-option" title={t("export.bridgesHint")}>
        <input type="checkbox" checked={on} onChange={(event) => onToggle(event.currentTarget.checked)} />
        <span {...settingHintProps(t("export.bridges"), t("export.bridgesHint"))}>{t("export.bridges")}</span>
      </label>
      {on ? (
        <>
          <span className="print-estimate-note">{t("export.bridgesHint")}</span>
          <label>
            <strong {...settingHintProps(t("export.bridgeWidth"), t("export.bridgeWidthHint"))}>{t("export.bridgeWidth")}</strong>{" "}
            <select aria-label={t("export.bridgeWidth")} value={String(options.width)} onChange={(event) => onChange(normalizedStencilBridges({ ...options, width: Number(event.target.value) }))}>
              {BRIDGE_WIDTHS.map((width) => <option key={width} value={String(width)}>{formatCurrentLengthWithUnit(width, 2)}</option>)}
            </select>
          </label>
          <label>
            <strong {...settingHintProps(t("export.bridgeCount"), t("export.bridgeCountHint"))}>{t("export.bridgeCount")}</strong>{" "}
            <select aria-label={t("export.bridgeCount")} value={String(options.count)} onChange={(event) => onChange(normalizedStencilBridges({ ...options, count: Number(event.target.value) }))}>
              {Array.from({ length: MAX_BRIDGE_COUNT }, (_, index) => index + 1).map((count) => <option key={count} value={String(count)}>{count}</option>)}
            </select>
          </label>
        </>
      ) : null}
    </>
  );
}
