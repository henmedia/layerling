"use client";

import { FolderOpen, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { TOOL_PHOTO_SIDE, toolDrawingFromSvg, toolDrawingPicture, toolInsertProblemText, toolPhotoSheet, type ToolDrawing } from "@/lib/editorToolInsert";
import { t } from "@/lib/i18n";
import { parseMeasurementInput } from "@/lib/measurementUnits";
import {
  DEFAULT_PAPER_FORMAT,
  MAX_PAPER_SIDE,
  MIN_PAPER_SIDE,
  PAPER_FORMAT_IDS,
  PAPER_FORMAT_NAMES,
  PAPER_FORMATS,
  paperCornerReach,
  uprightPaperCorners,
  type PaperCorners,
  type PaperFormat,
  type PaperPoint,
} from "@/lib/paperPhoto";
import { isPictureFile, PICTURE_FILE_ACCEPT, picturePixels } from "@/lib/pictureIcon";
import type { RasterPixels } from "@/lib/rasterTrace";
import {
  defaultToolSensitivity,
  MAX_DRAWING_WIDTH,
  MAX_TOOL_INSERT_CHAMFER,
  MAX_TOOL_INSERT_CLEARANCE,
  MAX_TOOL_INSERT_CORNER_RADIUS,
  MAX_TOOL_INSERT_FLOOR,
  MAX_TOOL_INSERT_GRIP,
  MAX_TOOL_INSERT_GRIPS,
  MAX_TOOL_INSERT_POCKET_DEPTH,
  MAX_TOOL_INSERT_RIM,
  MAX_TOOL_INSERT_SIZE,
  MIN_DRAWING_WIDTH,
  MIN_TOOL_INSERT_CLEARANCE,
  MIN_TOOL_INSERT_FLOOR,
  MIN_TOOL_INSERT_GRIP,
  MIN_TOOL_INSERT_POCKET_DEPTH,
  MIN_TOOL_INSERT_RIM,
  MIN_TOOL_INSERT_SIZE,
  pocketOutline,
  pocketPathData,
  TOOL_INSERT_DEFAULTS,
  TOOL_INSERT_GRIP_SHAPES,
  toolField,
  toolInsertPlan,
  type PocketOutline,
  type ToolField,
  type ToolInsertBase,
  type ToolInsertSettings,
  type ToolPicture,
} from "@/lib/toolInsert";
import { useLanguage } from "@/lib/useLanguage";
import { localizedError } from "@/lib/userErrors";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const BASES: readonly ToolInsertBase[] = ["box", "gridfinity"];
type View = "sheet" | "pockets";
const VIEWS: readonly View[] = ["sheet", "pockets"];

/** How long the settings must rest before the pockets are found again, in ms: a slider being dragged finds them once it stops. */
const OUTLINE_PAUSE = 90;
/** A grip recess moved by less than this many pixels was clicked, not dragged: the click takes it out. */
const CLICK_SLACK = 4;

const errorText = (reason: unknown) => (reason instanceof Error ? localizedError(reason.message) : String(reason));
const formatMm = (value: number) => (Math.round(value * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 });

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

/** Where a pointer is in a drawing's own measures. */
function pointerIn(svg: SVGSVGElement | null, event: { clientX: number; clientY: number }): PaperPoint | null {
  const matrix = svg?.getScreenCTM();
  if (!svg || !matrix) return null;
  const spot = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return { x: spot.x, y: spot.y };
}

type Source =
  | { kind: "photo"; photo: RasterPixels; url: string | null }
  | { kind: "drawing"; drawing: ToolDrawing };

/**
 * The tool insert window: the shape library's Tool insert opens it. Browse for a photo of the tools lying
 * on a sheet of paper, or for an SVG drawing of them. The sheet is found in the photo and gives the scale;
 * its corners can be dragged where it was not found well. The picture then shows the pockets as they will
 * be cut, with the room round each tool, the insert's edge, and the grip recesses: a click sets one, a
 * drag moves it, a click on it takes it out. OK makes the insert on the plate.
 */
export function ToolInsertPanel({ workspace, onClose, onCreate }: {
  workspace: WorkplaneWorkspaceSettings;
  onClose: () => void;
  onCreate: (outline: PocketOutline, settings: ToolInsertSettings) => Promise<void>;
}) {
  useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<SVGSVGElement>(null);
  const pocketsRef = useRef<SVGSVGElement>(null);
  const [fileName, setFileName] = useState("");
  const [source, setSource] = useState<Source | null>(null);
  const [format, setFormat] = useState<PaperFormat>(DEFAULT_PAPER_FORMAT);
  const [paperWidth, setPaperWidth] = useState(String(PAPER_FORMATS.a4.short));
  const [paperHeight, setPaperHeight] = useState(String(PAPER_FORMATS.a4.long));
  const [corners, setCorners] = useState<PaperCorners | null>(null);
  const [sheetFound, setSheetFound] = useState(false);
  // A corner being dragged: the sheet is read out again when it is let go, not on every move.
  const [dragged, setDragged] = useState<{ index: number; corners: PaperCorners } | null>(null);
  const [drawingWidth, setDrawingWidth] = useState("");
  const [view, setView] = useState<View>("pockets");
  const [settings, setSettings] = useState<ToolInsertSettings>(TOOL_INSERT_DEFAULTS);
  const [outline, setOutline] = useState<PocketOutline | null>(null);
  const [gripDrag, setGripDrag] = useState<{ id: string; startX: number; startY: number; moved: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fieldRef = useRef<{ picture: ToolPicture; sensitivity: number; field: ToolField } | null>(null);
  const gripCountRef = useRef(0);
  const change = (patch: Partial<ToolInsertSettings>) => {
    setError("");
    setSettings((current) => ({ ...current, ...patch }));
  };

  const customWidth = parseMeasurementInput(paperWidth);
  const customHeight = parseMeasurementInput(paperHeight);
  const customOk = format !== "custom" || [customWidth, customHeight].every((value) => Number.isFinite(value) && value >= MIN_PAPER_SIDE && value <= MAX_PAPER_SIDE);
  const widthValue = parseMeasurementInput(drawingWidth);
  const drawingWidthOk = Number.isFinite(widthValue) && widthValue >= MIN_DRAWING_WIDTH && widthValue <= MAX_DRAWING_WIDTH;

  // The picture the pockets are found in: the sheet read out of the photo, or the drawing at its width.
  const picture = useMemo<ToolPicture | null>(() => {
    if (!source) return null;
    try {
      if (source.kind === "drawing") return drawingWidthOk ? toolDrawingPicture(source.drawing, widthValue) : null;
      if (!corners || !customOk) return null;
      return toolPhotoSheet(source.photo, { format, width: customWidth, height: customHeight }, corners).picture;
    } catch {
      return null;
    }
  }, [source, corners, format, customOk, customWidth, customHeight, drawingWidthOk, widthValue]);
  const pictureUrl = useMemo(() => (picture ? pixelsUrl(picture.pixels) : null), [picture]);
  const pictureSize = picture ? { width: picture.pixels.width / picture.pixelsPerMm, height: picture.pixels.height / picture.pixelsPerMm } : null;

  // The pockets, found again a moment after the picture, the sensitivity or the clearance last changed.
  useEffect(() => {
    if (!picture) {
      fieldRef.current = null;
      setOutline(null);
      return;
    }
    const timer = window.setTimeout(() => {
      const kept = fieldRef.current;
      const field = kept && kept.picture === picture && kept.sensitivity === settings.sensitivity ? kept.field : toolField(picture, settings.sensitivity);
      fieldRef.current = { picture, sensitivity: settings.sensitivity, field };
      setOutline(pocketOutline(field, settings.clearance));
    }, OUTLINE_PAUSE);
    return () => window.clearTimeout(timer);
  }, [picture, settings.sensitivity, settings.clearance]);

  const choose = async (file: File) => {
    setFileName(file.name);
    setSource(null);
    setCorners(null);
    setOutline(null);
    setError("");
    setBusy(true);
    try {
      if (isPictureFile(file)) {
        const photo = await picturePixels(file, TOOL_PHOTO_SIDE);
        const sheet = toolPhotoSheet(photo, { format, width: customWidth, height: customHeight });
        setSource({ kind: "photo", photo, url: pixelsUrl(photo) });
        setCorners(sheet.corners);
        setSheetFound(sheet.found);
        // A sheet that was not found is shown with its corners to set; a found one with its pockets.
        setView(sheet.found ? "pockets" : "sheet");
        setSettings((current) => ({ ...current, grips: [], sensitivity: sheet.picture ? defaultToolSensitivity(sheet.picture) : TOOL_INSERT_DEFAULTS.sensitivity }));
      } else {
        const drawing = toolDrawingFromSvg(await file.text());
        setSource({ kind: "drawing", drawing });
        setDrawingWidth(String(drawing.width));
        setView("pockets");
        setSettings((current) => ({ ...current, grips: [], sensitivity: TOOL_INSERT_DEFAULTS.sensitivity }));
      }
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  };

  const plan = useMemo(() => toolInsertPlan(settings, outline?.box ?? null), [settings, outline]);
  const problem = outline ? toolInsertProblemText(plan) : null;
  const ready = Boolean(outline?.rings.length) && !problem && !busy;
  const create = async () => {
    if (!outline || !ready) return;
    setBusy(true);
    setError("");
    try {
      await onCreate(outline, settings);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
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
  const moveCorner = (event: React.PointerEvent) => {
    if (!dragged || !photo || !room) return;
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
  const frame = useMemo(() => {
    if (!pictureSize) return null;
    const left = Math.min(0, outline?.box ? plan.centre.x - plan.width / 2 : 0) - 2;
    const top = Math.min(0, outline?.box ? plan.centre.y - plan.depth / 2 : 0) - 2;
    const right = Math.max(pictureSize.width, outline?.box ? plan.centre.x + plan.width / 2 : 0) + 2;
    const bottom = Math.max(pictureSize.height, outline?.box ? plan.centre.y + plan.depth / 2 : 0) + 2;
    return { left, top, width: right - left, height: bottom - top };
  }, [pictureSize?.width, pictureSize?.height, outline, plan]);
  const gripRadius = settings.gripDiameter / 2;
  const addGrip = (event: React.PointerEvent) => {
    if (busy || !outline?.box || settings.grips.length >= MAX_TOOL_INSERT_GRIPS) return;
    const spot = pointerIn(pocketsRef.current, event);
    if (!spot) return;
    gripCountRef.current += 1;
    change({ grips: [...settings.grips, { id: `grip-${gripCountRef.current}`, x: Math.round(spot.x * 10) / 10, y: Math.round(spot.y * 10) / 10 }] });
  };
  const moveGrip = (event: React.PointerEvent) => {
    if (!gripDrag) return;
    const moved = gripDrag.moved || Math.hypot(event.clientX - gripDrag.startX, event.clientY - gripDrag.startY) > CLICK_SLACK;
    if (!moved) return;
    const spot = pointerIn(pocketsRef.current, event);
    if (!spot) return;
    if (!gripDrag.moved) setGripDrag({ ...gripDrag, moved: true });
    change({ grips: settings.grips.map((grip) => (grip.id === gripDrag.id ? { ...grip, x: Math.round(spot.x * 10) / 10, y: Math.round(spot.y * 10) / 10 } : grip)) });
  };
  const dropGrip = () => {
    if (!gripDrag) return;
    if (!gripDrag.moved) change({ grips: settings.grips.filter((grip) => grip.id !== gripDrag.id) });
    setGripDrag(null);
  };

  const sheetNote = !shownCorners || !uprightPaperCorners(shownCorners) ? t("toolInsert.sheetBad") : sheetFound ? t("toolInsert.sheetFound") : t("toolInsert.sheetMissing");
  const sizeNote = !outline?.box ? null : plan.cells
    ? t("toolInsert.sizeGridfinity", { x: plan.cells.x, z: plan.cells.z, y: plan.cells.y, width: formatMm(plan.width), depth: formatMm(plan.depth), height: formatMm(plan.height) })
    : t("toolInsert.sizeBox", { width: formatMm(plan.width), depth: formatMm(plan.depth), height: formatMm(plan.height) });
  const showSheet = Boolean(photo) && view === "sheet";

  return (
    <MovableToolPanel className="top-action-panel import-action-panel icon-tag-panel tool-insert-panel" ariaLabel={t("toolInsert.title")}>
      {(handleProps) => (<>
      <header className="movable" title={t("panel.moveHint")} {...handleProps}>
        <div className="top-action-heading">
          <strong>{t("toolInsert.title")}</strong>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink chapter="threads" section="toolInsert" />
          <button type="button" aria-label={t("panel.close", { title: t("toolInsert.title") })} onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </header>
      <div className="top-action-body">
        <p>{t("toolInsert.hint")}</p>
        <input
          ref={inputRef}
          type="file"
          accept={`.svg,image/svg+xml,${PICTURE_FILE_ACCEPT}`}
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
        {source?.kind !== "drawing" ? (
          <label className="icon-tag-width tool-insert-paper">
            <span>{t("toolInsert.paper")}</span>
            <select value={format} disabled={busy} data-testid="tool-insert-paper" onChange={(event) => { setFormat(event.currentTarget.value as PaperFormat); setError(""); }}>
              {PAPER_FORMAT_IDS.map((id) => <option key={id} value={id}>{id === "custom" ? t("toolInsert.paper.custom") : PAPER_FORMAT_NAMES[id]}</option>)}
            </select>
          </label>
        ) : null}
        {source?.kind !== "drawing" && format === "custom" ? (
          <div className="tool-insert-pair">
            <label className="icon-tag-width">
              <span>{t("toolInsert.paperWidth")}</span>
              <input type="text" inputMode="decimal" value={paperWidth} disabled={busy} aria-invalid={!customOk} onChange={(event) => setPaperWidth(event.currentTarget.value)} />
            </label>
            <label className="icon-tag-width">
              <span>{t("toolInsert.paperHeight")}</span>
              <input type="text" inputMode="decimal" value={paperHeight} disabled={busy} aria-invalid={!customOk} onChange={(event) => setPaperHeight(event.currentTarget.value)} />
            </label>
          </div>
        ) : null}
        {source?.kind === "drawing" ? (
          <label className="icon-tag-width">
            <span>{t("toolInsert.drawingWidth")}</span>
            <input type="text" inputMode="decimal" value={drawingWidth} disabled={busy} aria-invalid={!drawingWidthOk} data-testid="tool-insert-drawing-width" onChange={(event) => setDrawingWidth(event.currentTarget.value)} />
            <small>{t("toolInsert.drawingWidthHint", { min: MIN_DRAWING_WIDTH, max: MAX_DRAWING_WIDTH })}</small>
          </label>
        ) : null}
        {photo ? (
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("toolInsert.view")}>
            <span>{t("toolInsert.view")}</span>
            <div className="shell-opening-options">
              {VIEWS.map((option) => (
                <button key={option} type="button" role="radio" aria-checked={view === option} className={view === option ? "active" : ""} onClick={() => setView(option)}>
                  {t(`toolInsert.view.${option}`)}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div className="icon-tag-preview tool-insert-preview" aria-label={t("toolInsert.preview")}>
          {showSheet && photo && shownCorners && room ? (
            <svg
              ref={sheetRef}
              // The room for the corners, and half a handle more, so a handle at its edge is seen whole.
              viewBox={`${room.left - handle} ${room.top - handle} ${room.right - room.left + 2 * handle} ${room.bottom - room.top + 2 * handle}`}
              data-testid="tool-insert-sheet"
              onPointerMove={moveCorner}
              onPointerUp={dropCorner}
              onPointerCancel={dropCorner}
            >
              <rect x={room.left - handle} y={room.top - handle} width={room.right - room.left + 2 * handle} height={room.bottom - room.top + 2 * handle} fill="#9aa1a8" opacity={0.35} />
              {source?.kind === "photo" && source.url ? <image href={source.url} x={0} y={0} width={photo.width} height={photo.height} preserveAspectRatio="none" /> : null}
              <polygon className="tool-insert-sheet-edge" points={shownCorners.map((corner) => `${corner.x},${corner.y}`).join(" ")} />
              {shownCorners.map((corner, index) => (
                <circle
                  key={index}
                  className="tool-insert-corner"
                  cx={corner.x}
                  cy={corner.y}
                  r={handle}
                  onPointerDown={(event) => {
                    if (busy) return;
                    event.currentTarget.setPointerCapture?.(event.pointerId);
                    setDragged({ index, corners: shownCorners });
                  }}
                />
              ))}
            </svg>
          ) : pictureSize && frame ? (
            <svg
              ref={pocketsRef}
              viewBox={`${frame.left} ${frame.top} ${frame.width} ${frame.height}`}
              data-testid="tool-insert-pockets"
              onPointerMove={moveGrip}
              onPointerUp={dropGrip}
              onPointerCancel={dropGrip}
            >
              <rect className="tool-insert-ground" x={0} y={0} width={pictureSize.width} height={pictureSize.height} onPointerDown={addGrip} />
              {pictureUrl ? <image href={pictureUrl} x={0} y={0} width={pictureSize.width} height={pictureSize.height} preserveAspectRatio="none" pointerEvents="none" /> : null}
              {outline?.box ? (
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
              {outline?.rings.length ? <path className="tool-insert-pocket" d={pocketPathData(outline)} data-testid="tool-insert-pocket" pointerEvents="none" /> : null}
              {settings.grips.map((grip) => (
                <circle
                  key={grip.id}
                  className="tool-insert-grip"
                  cx={grip.x}
                  cy={grip.y}
                  r={gripRadius}
                  data-testid="tool-insert-grip"
                  onPointerDown={(event) => {
                    if (busy) return;
                    event.stopPropagation();
                    event.currentTarget.setPointerCapture?.(event.pointerId);
                    setGripDrag({ id: grip.id, startX: event.clientX, startY: event.clientY, moved: false });
                  }}
                />
              ))}
            </svg>
          ) : <span className="icon-tag-preview-empty" aria-hidden="true">A4</span>}
        </div>
        {showSheet ? <small className="qr-code-note" role="status">{sheetNote}</small> : null}
        {!showSheet && outline?.box ? <small className="qr-code-note">{t("toolInsert.gripsHint")}</small> : null}
        {source?.kind === "photo" ? (
          <EdgeModifierSlider label={t("toolInsert.sensitivity")} value={settings.sensitivity} min={0} max={100} step={1} unit="%" workspace={workspace} disabled={busy} onChange={(value) => change({ sensitivity: value })} />
        ) : null}
        {source?.kind === "photo" ? <small className="qr-code-note">{t("toolInsert.sensitivityHint")}</small> : null}
        <EdgeModifierSlider label={t("toolInsert.clearance")} value={settings.clearance} min={MIN_TOOL_INSERT_CLEARANCE} max={MAX_TOOL_INSERT_CLEARANCE} step={0.1} workspace={workspace} length disabled={busy} onChange={(value) => change({ clearance: value })} />
        <EdgeModifierSlider label={t("toolInsert.pocketDepth")} value={settings.pocketDepth} min={MIN_TOOL_INSERT_POCKET_DEPTH} max={MAX_TOOL_INSERT_POCKET_DEPTH} step={0.5} coarse={{ step: 0.5, max: 50 }} workspace={workspace} length disabled={busy} onChange={(value) => change({ pocketDepth: value })} />
        <EdgeModifierSlider label={t("toolInsert.floor")} value={settings.floor} min={MIN_TOOL_INSERT_FLOOR} max={MAX_TOOL_INSERT_FLOOR} step={0.2} coarse={{ step: 0.2, max: 6 }} workspace={workspace} length disabled={busy} onChange={(value) => change({ floor: value })} />
        <EdgeModifierSlider label={t("toolInsert.chamfer")} value={settings.chamfer} min={0} max={MAX_TOOL_INSERT_CHAMFER} step={0.1} workspace={workspace} length disabled={busy} onChange={(value) => change({ chamfer: value })} />
        <small className="qr-code-note">{t("toolInsert.chamferHint")}</small>
        <EdgeModifierSlider label={t("toolInsert.gripDiameter")} value={settings.gripDiameter} min={MIN_TOOL_INSERT_GRIP} max={MAX_TOOL_INSERT_GRIP} step={1} workspace={workspace} length disabled={busy} onChange={(value) => change({ gripDiameter: value })} />
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("toolInsert.gripShape")}>
          <span>{t("toolInsert.gripShape")}</span>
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
          <span>{t("toolInsert.base")}</span>
          <div className="shell-opening-options">
            {BASES.map((option) => (
              <button key={option} type="button" role="radio" aria-checked={settings.base === option} className={settings.base === option ? "active" : ""} disabled={busy} onClick={() => change({ base: option })}>
                {t(`toolInsert.base.${option}`)}
              </button>
            ))}
          </div>
        </div>
        {settings.base === "box" ? (
          <label className="qr-code-check">
            <input type="checkbox" checked={settings.fixedSize} disabled={busy} onChange={(event) => change({ fixedSize: event.currentTarget.checked, ...(event.currentTarget.checked && outline?.box ? { width: Math.ceil(plan.width), depth: Math.ceil(plan.depth) } : {}) })} />
            <span>{t("toolInsert.fixedSize")}</span>
          </label>
        ) : null}
        {settings.base === "box" && settings.fixedSize ? (<>
          <EdgeModifierSlider label={t("toolInsert.width")} value={settings.width} min={MIN_TOOL_INSERT_SIZE} max={MAX_TOOL_INSERT_SIZE} step={0.5} coarse={{ step: 1, max: 400 }} workspace={workspace} length disabled={busy} onChange={(value) => change({ width: value })} />
          <EdgeModifierSlider label={t("toolInsert.depth")} value={settings.depth} min={MIN_TOOL_INSERT_SIZE} max={MAX_TOOL_INSERT_SIZE} step={0.5} coarse={{ step: 1, max: 400 }} workspace={workspace} length disabled={busy} onChange={(value) => change({ depth: value })} />
        </>) : (
          <EdgeModifierSlider label={t("toolInsert.rim")} value={settings.rim} min={MIN_TOOL_INSERT_RIM} max={MAX_TOOL_INSERT_RIM} step={0.5} coarse={{ step: 0.5, max: 20 }} workspace={workspace} length disabled={busy} onChange={(value) => change({ rim: value })} />
        )}
        {settings.base === "box" ? (
          <EdgeModifierSlider label={t("toolInsert.cornerRadius")} value={settings.cornerRadius} min={0} max={MAX_TOOL_INSERT_CORNER_RADIUS} step={0.5} workspace={workspace} length disabled={busy} onChange={(value) => change({ cornerRadius: value })} />
        ) : null}
        {sizeNote ? <small className="qr-code-note tool-insert-size" role="status" data-testid="tool-insert-size">{sizeNote}</small> : null}
        {error || problem ? <p className="icon-tag-error" role="alert">{error || problem}</p> : null}
        <button className="icon-tag-ok" type="button" disabled={!ready} data-testid="tool-insert-ok" onClick={() => void create()}>
          {busy && source ? t("toolInsert.building") : t("toolInsert.ok")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
