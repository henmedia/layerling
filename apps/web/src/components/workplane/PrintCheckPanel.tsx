"use client";

import { AlertTriangle, CircleCheck, CircleSlash, Download, Eye, EyeOff, LoaderCircle, RefreshCw, Wrench, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import type { ClearanceBox } from "@/lib/clearanceCheck";
import { COMMAND_SHORTCUTS } from "@/lib/commandKeywords";
import { formatEstimateNumber } from "@/lib/editorBooleans";
import { formatTriangleCount } from "@/lib/editorMeshCore";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { t } from "@/lib/i18n";
import { parseLengthInput } from "@/lib/measurementUnits";
import { comboLabel } from "@/lib/keyNames";
import { overhangFiguresText } from "@/lib/overhangFigures";
import {
  PRINT_CHECK_CONTACT_MM2_PER_MM,
  PRINT_CHECK_FOOTPRINT_HEIGHT_MM,
  PRINT_CHECK_MIN_THIN_AREA_MM2,
  PRINT_CHECK_NOZZLE_LIMITS,
  PRINT_CHECK_NOZZLES,
  PRINT_CHECK_TOUCH_MM,
  normalizePrintCheckOptions,
  printCheckFloating,
  printCheckMinimumWall,
  printCheckSmallContacts,
  printCheckWarnings,
  type PrintCheckResult,
} from "@/lib/printCheck";
import { mmFieldSteps } from "@/lib/wheelAnyField";
import { useLanguage } from "@/lib/useLanguage";
import { settingHintProps } from "@/lib/settingHelpCard";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

export type PrintCheckSettings = { nozzle: number };

/** The five lines of the panel, in their order. */
export const PRINT_CHECK_LINES = ["thin", "floating", "contact", "overhang", "openMesh"] as const;
export type PrintCheckLine = (typeof PRINT_CHECK_LINES)[number];

/** The open panel: its nozzle, the last result, what it was found for (to see when the design changed) and the lines shown. */
export type PrintCheckToolState = {
  settings: PrintCheckSettings;
  result: PrintCheckResult | null;
  running: boolean;
  error: string | null;
  /** The objects as they were checked, by id; null before the first result. */
  checked: ReadonlyMap<string, unknown> | null;
  /** The overhang limit of the settings the result was counted at; another limit since then makes it stale. */
  checkedOverhangAngle?: number;
  /** The selection the panel was opened for, or null for every visible object; Check again checks the same. */
  scopeIds: readonly string[] | null;
  /** The lines put in the view (see printCheckShownLines): the thin walls from the start, any other by its Show. */
  put: readonly PrintCheckLine[];
  /** What the camera frames for the line shown last. */
  focus: ClearanceBox | null;
  /** Counts the clicks on Show: each one brings the camera to the place. */
  request: number;
};

/**
 * One line of the result: its title, what was found and where ("detail"), and what that means for the print. "ok"
 * lines say in their detail that nothing was found; "unchecked" says why the check could not be made.
 */
export type PrintCheckRow = {
  line: PrintCheckLine;
  state: "ok" | "warning" | "unchecked";
  title: string;
  detail: string;
  meaning: string | null;
};

/** At most this many parts are named in a line; the rest are counted. */
const NAMED_PARTS = 3;

export { formatPrintCheckArea, printCheckLineFocus, printCheckLineIds } from "@/components/workplane/checkResultPlaces";
import { formatPrintCheckArea, formatClearanceLength } from "@/components/workplane/checkResultPlaces";

function namedList(items: string[]) {
  if (items.length <= NAMED_PARTS) return items.join(", ");
  return `${items.slice(0, NAMED_PARTS).join(", ")} ${t("printCheck.more", { count: items.length - NAMED_PARTS })}`;
}

/** The result as the lines of the panel: thin walls, floating parts, small contact, overhangs and open meshes. */
export function printCheckRows(result: PrintCheckResult, workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale">): PrintCheckRow[] {
  const length = (mm: number) => formatClearanceLength(mm, workspace);
  const wall = length(result.minimumWallMm);
  const rows: PrintCheckRow[] = [];

  const thin = result.thinWalls;
  const thinnest = thin?.places[0];
  rows.push(!thin
    ? { line: "thin", state: "unchecked", title: t("printCheck.thin.title"), detail: t("printCheck.thin.tooMany", { triangles: formatTriangleCount(result.wallTriangles) }), meaning: null }
    : thinnest
      ? {
        line: "thin",
        state: "warning",
        title: t("printCheck.thin.title"),
        detail: t("printCheck.thin.found", { thickness: length(thinnest.thinnestMm), name: thinnest.name, area: formatPrintCheckArea(thin.places.reduce((sum, place) => sum + place.areaMm2, 0)), wall }),
        meaning: t("printCheck.thin.meaning"),
      }
      : { line: "thin", state: "ok", title: t("printCheck.thin.title"), detail: t("printCheck.thin.ok", { wall }), meaning: null });

  // A part below the plate is named in the words of the print analysis: it is not in the air, it is not printed at all.
  const floating = printCheckFloating(result);
  const sunk = floating.filter((piece) => piece.belowPlate);
  rows.push(floating.length
    ? {
      line: "floating",
      state: "warning",
      title: sunk.length === floating.length ? t("finding.kind.inBed") : t("printCheck.floating.title"),
      detail: namedList(floating.map((piece) => (piece.belowPlate
        ? `"${piece.name}": ${sunk.length === floating.length ? "" : `${t("finding.kind.inBed")}, `}${t("finding.value.deep", { length: length(-piece.box.min[1]) })}`
        : t("printCheck.floating.item", { name: piece.name, height: length(Math.max(0, piece.box.min[1])) })))),
      meaning: [
        ...(sunk.length < floating.length ? [t("printCheck.floating.meaning")] : []),
        ...(sunk.length ? [t("finding.remedy.inBed")] : []),
      ].join(" "),
    }
    : { line: "floating", state: "ok", title: t("printCheck.floating.title"), detail: t("printCheck.floating.ok"), meaning: null });

  const contact = printCheckSmallContacts(result);
  rows.push(contact.length
    ? {
      line: "contact",
      state: "warning",
      title: t("printCheck.contact.title"),
      detail: namedList(contact.map((piece) => t("printCheck.contact.item", { name: piece.name, area: formatPrintCheckArea(piece.footprintMm2 ?? 0), height: length(piece.heightMm) }))),
      meaning: t("printCheck.contact.meaning"),
    }
    : { line: "contact", state: "ok", title: t("printCheck.contact.title"), detail: t("printCheck.contact.ok"), meaning: null });

  // The same line "Show overhangs" writes under the view.
  rows.push({
    line: "overhang",
    state: result.overhang.areaMm2 > 0 ? "warning" : "ok",
    title: t("printCheck.overhang.title"),
    detail: overhangFiguresText(result.overhang),
    meaning: result.overhang.areaMm2 > 0 ? t("printCheck.overhang.meaning", { angle: result.overhang.angle }) : null,
  });

  rows.push(result.openMeshes.length
    ? {
      line: "openMesh",
      state: "warning",
      title: t("printCheck.openMesh.title"),
      detail: namedList(result.openMeshes.map((mesh) => t("printCheck.openMesh.item", { name: mesh.name, open: mesh.openEdges, shared: mesh.nonManifoldEdges }))),
      meaning: t("printCheck.openMesh.meaning"),
    }
    : { line: "openMesh", state: "ok", title: t("printCheck.openMesh.title"), detail: t("printCheck.openMesh.ok"), meaning: null });
  return rows;
}

/** The status summary line: counts only checks that actually ran, and never claims all-clear when checks or bodies were skipped. */
export function printCheckSummary(result: PrintCheckResult): string | null {
  const warnings = printCheckWarnings(result);
  const checkedTotal = PRINT_CHECK_LINES.length - (result.thinWalls === null ? 1 : 0);
  if (warnings > 0) return t("printCheck.warnings", { count: warnings, total: checkedTotal });
  if (result.thinWalls === null || result.unchecked.length > 0) return null;
  return t("printCheck.allClear");
}

const ROW_ICON = { ok: CircleCheck, warning: AlertTriangle, unchecked: CircleSlash } as const;

/** The nozzle: the usual sizes as buttons, and a field for any other, taken on Enter or when the field is left. */
function NozzleChoice({ nozzle, disabled, workspace, onChange }: { nozzle: number; disabled: boolean; workspace: WorkplaneWorkspaceSettings; onChange: (nozzle: number) => void }) {
  const format = (value: number) => formatEstimateNumber(value, 2);
  const [draft, setDraft] = useState(format(nozzle));
  const [editing, setEditing] = useState(false);
  const cancelledRef = useRef(false);
  useEffect(() => {
    if (!editing) setDraft(format(nozzle));
  }, [editing, nozzle]);
  const take = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      return;
    }
    setEditing(false);
    const typed = parseLengthInput(draft);
    if (!Number.isFinite(typed) || typed <= 0) {
      setDraft(format(nozzle));
      return;
    }
    const next = normalizePrintCheckOptions({ nozzle: typed }).nozzle;
    setDraft(format(next));
    if (Math.abs(next - nozzle) > 1e-9) onChange(next);
  };
  return (
    <div className="edge-modifier-field shell-openings print-check-nozzle" role="group" aria-label={t("printCheck.nozzle")}>
      <span {...settingHintProps(t("printCheck.nozzle"), t("printCheck.nozzleHint", { wall: formatClearanceLength(printCheckMinimumWall(nozzle), workspace) }))}>{t("printCheck.nozzle")}</span>
      <div className="shell-opening-options print-check-nozzles">
        {PRINT_CHECK_NOZZLES.map((size) => (
          <button key={size} type="button" aria-pressed={Math.abs(nozzle - size) < 1e-9} className={Math.abs(nozzle - size) < 1e-9 ? "active" : ""} disabled={disabled} onClick={() => onChange(size)}>
            {format(size)}
          </button>
        ))}
        <label className="print-check-nozzle-field">
          <input
            type="text"
            inputMode="decimal"
            {...mmFieldSteps(...PRINT_CHECK_NOZZLE_LIMITS)}
            aria-label={t("printCheck.nozzleField")}
            value={draft}
            disabled={disabled}
            onFocus={() => {
              cancelledRef.current = false;
              setEditing(true);
            }}
            onChange={(event) => setDraft(event.currentTarget.value)}
            onBlur={take}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.blur();
              } else if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                markEscapeHandled(event.nativeEvent);
                cancelledRef.current = true;
                setDraft(format(nozzle));
                setEditing(false);
                event.currentTarget.blur();
                cancelledRef.current = false;
              }
            }}
          />
          <span aria-hidden="true">mm</span>
        </label>
      </div>
      <small className="print-check-nozzle-hint">{t("printCheck.nozzleHint", { wall: formatClearanceLength(printCheckMinimumWall(nozzle), workspace) })}</small>
    </div>
  );
}

/**
 * The print check (Druck prüfen): what would go wrong when the bodies are printed as they stand. It only reads;
 * closing it leaves the design as it was. Each line that found something has a button that shows its finding and hides
 * it again, whatever the other lines show, so one of them can be looked at alone (Discussion #3226): the thin walls are
 * painted red on the bodies, from the start; the parts in the air, on too little of the plate or with an open mesh are
 * selected; the overhangs switch "Show overhangs". Show also brings the camera there.
 */
/** A shortcut as the reader's keyboard names it: Strg+E in German, ⌘E on a Mac. */
function localShortcut(shortcut: string) {
  if (typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) {
    return shortcut.replace(/Ctrl\+/g, "⌘").replace(/Shift\+/g, "⇧");
  }
  return comboLabel(shortcut, false);
}

export function PrintCheckPanel({
  scope,
  settings,
  workspace,
  result,
  running,
  stale,
  error,
  shown,
  onChange,
  onCheck,
  onShow,
  canCloseOpenMeshes = false,
  openMeshRepairNote = null,
  onCloseSmallHoles,
  onExport,
  onClose,
}: {
  /** What is checked, in words: the selection or every visible body. */
  scope: string;
  settings: PrintCheckSettings;
  workspace: WorkplaneWorkspaceSettings;
  result: PrintCheckResult | null;
  running: boolean;
  /** The design changed since the result was found. */
  stale: boolean;
  error: string | null;
  /** The lines whose finding is in the view now: their button hides it. */
  shown: readonly PrintCheckLine[];
  onChange: (patch: Partial<PrintCheckSettings>) => void;
  onCheck: () => void;
  /** Puts a line's finding in the view, or takes it out again. */
  onShow: (line: PrintCheckLine, show: boolean) => void;
  /** Whether at least one reported open mesh can have its small/flat holes closed automatically. */
  canCloseOpenMeshes?: boolean;
  /** Optional note shown under the open-mesh finding (beforehand loss warning or why holes cannot be closed). */
  openMeshRepairNote?: string | null;
  /** Closes small/flat holes on closeable open meshes as one undo step and re-checks. */
  onCloseSmallHoles?: () => void;
  /** Closes the check and opens the export window. */
  onExport: () => void;
  onClose: () => void;
}) {
  useLanguage();
  const title = t("printCheck.title");
  const rows = result ? printCheckRows(result, workspace) : [];
  const summary = result ? printCheckSummary(result) : null;
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel clearance-panel print-check-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("printCheck.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="printCheck" />
          <button type="button" aria-label={t("printCheck.close")} onClick={onClose}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{scope}</strong>
        <span>{t("printCheck.help")}</span>
      </div>

      {/* Someone looking for the way to the printer lands here by the printer icon (Discussion #1715): say that
          this only checks, and open the export from here. */}
      <div className="print-check-export">
        <span>{t("printCheck.exportHint", { shortcut: localShortcut(COMMAND_SHORTCUTS.export) })}</span>
        <button type="button" className="print-check-show" onClick={onExport}>
          <Download size={14} aria-hidden="true" />
          {t("printCheck.openExport")}
        </button>
      </div>

      <NozzleChoice nozzle={settings.nozzle} disabled={running} workspace={workspace} onChange={(nozzle) => onChange({ nozzle })} />

      {error ? <p className="edge-modifier-error" role="alert">{error}</p> : null}

      <div className="clearance-status" role="status" aria-live="polite">
        {running ? (
          <span><LoaderCircle className="edge-modifier-spinner" size={16} aria-hidden="true" />{t("printCheck.running")}</span>
        ) : stale ? (
          <button type="button" className="clearance-stale" onClick={onCheck}><RefreshCw size={15} aria-hidden="true" />{t("printCheck.stale")}</button>
        ) : summary ? (
          <span>{summary}</span>
        ) : null}
      </div>

      {rows.length ? (
        <ul className={`clearance-list print-check-list${stale ? " stale" : ""}`} aria-label={t("printCheck.listLabel")}>
          {rows.map((row) => {
            const Icon = ROW_ICON[row.state];
            const inView = row.state === "warning" && shown.includes(row.line);
            const label = inView ? t("printCheck.hide") : t("printCheck.show");
            const ShowIcon = inView ? EyeOff : Eye;
            return (
              <li key={row.line} className={`print-check-row ${row.state}${inView ? " active" : ""}`} data-line={row.line}>
                <Icon size={16} aria-hidden="true" />
                <span className="clearance-row-text">
                  <strong>{row.title}</strong>
                  <span>{row.detail}</span>
                  {row.meaning ? <span className="print-check-meaning">{row.meaning}</span> : null}
                  {row.line === "openMesh" && row.state === "warning" && openMeshRepairNote ? (
                    <span className="print-check-repair-note">{openMeshRepairNote}</span>
                  ) : null}
                  {row.line === "openMesh" && row.state === "warning" && canCloseOpenMeshes && onCloseSmallHoles ? (
                    <span className="print-check-row-inline-actions">
                      <button
                        type="button"
                        className="print-check-show"
                        aria-label={`${t("printCheck.openMesh.closeHoles")}: ${row.title}`}
                        disabled={stale || running}
                        onClick={onCloseSmallHoles}
                      >
                        <Wrench size={14} aria-hidden="true" />
                        {t("printCheck.openMesh.closeHoles")}
                      </button>
                    </span>
                  ) : null}
                </span>
                {/* The label says what a click does, so it needs no pressed state beside it. Once the design changed, Show
                    would point at what is gone, but what is still in the view can always be put away. */}
                {row.state === "warning" ? (
                  <button
                    type="button"
                    className={`print-check-show${inView ? " shown" : ""}`}
                    aria-label={`${label}: ${row.title}`}
                    disabled={(stale || running) && !inView}
                    onClick={() => onShow(row.line, !inView)}
                  >
                    <ShowIcon size={14} aria-hidden="true" />
                    {label}
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      {result ? (
        <p className="clearance-hint">
          {t("printCheck.hint", {
            area: formatPrintCheckArea(PRINT_CHECK_MIN_THIN_AREA_MM2),
            touch: formatClearanceLength(PRINT_CHECK_TOUCH_MM, workspace),
            ratio: formatEstimateNumber(PRINT_CHECK_CONTACT_MM2_PER_MM, 1),
            height: formatClearanceLength(PRINT_CHECK_FOOTPRINT_HEIGHT_MM, workspace),
          })}
          {result.unchecked.length ? ` ${t("printCheck.unchecked", { names: namedList(result.unchecked.map((entry) => entry.name)) })}` : ""}
          {result.joined ? "" : ` ${t("printCheck.notJoined")}`}
        </p>
      ) : null}

      <div className="edge-modifier-footer">
        <button type="button" className="secondary" onClick={onClose}>{t("printCheck.close")}</button>
        <button type="button" className="primary" disabled={running} onClick={onCheck}>
          <RefreshCw size={17} aria-hidden="true" />
          {result ? t("printCheck.checkAgain") : t("printCheck.check")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
