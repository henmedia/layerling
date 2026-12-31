"use client";

import { AlertTriangle, CircleCheck, CircleSlash, LoaderCircle, RefreshCw, X } from "lucide-react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { FitPieceSection } from "@/components/workplane/FitPieceSection";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { fromPrinterPlay } from "@/lib/printerPlay";
import { usePrinterPlay } from "@/lib/usePrinterPlay";
import { CLEARANCE_SEARCH_MM, clearancePairKey, type ClearanceResult } from "@/lib/clearanceCheck";
import { formatEstimateNumber } from "@/lib/editorBooleans";
import { t } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { settingHintProps } from "@/lib/settingHelpCard";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

export type ClearanceSettings = { threshold: number; splitParts: boolean };

/** The open panel: its settings, the last result, what it was found for (to see when the design changed) and the row shown. */
export type ClearanceToolState = {
  settings: ClearanceSettings;
  result: ClearanceResult | null;
  running: boolean;
  error: string | null;
  /** The objects as they were checked, by id; null before the first result. */
  checked: ReadonlyMap<string, WorkplaneShape> | null;
  /** The selection that was checked, or null for every visible object. */
  scopeIds: readonly string[] | null;
  /** The fit pieces placed since: the result still holds with them on the plate. */
  fitPieceIds: readonly string[];
  activeRow: string | null;
  /** Counts the clicks on rows: each one brings the camera to the place. */
  request: number;
};

/** One line of the result: what kind, which two parts, and what was found. */
export type ClearanceRow = {
  key: string;
  kind: "overlap" | "touching" | "tight" | "fine" | "unchecked";
  a: string;
  b: string;
  detail: string;
};

export { clearanceMarkFor, clearanceRowIds, formatClearanceLength } from "@/components/workplane/checkResultPlaces";
import { formatClearanceLength } from "@/components/workplane/checkResultPlaces";

/** The result as the rows of the list, in its order: overlaps, touching, too tight, fine, then what was not checked. */
export function clearanceRows(result: ClearanceResult, workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale">): ClearanceRow[] {
  const names = new Map(result.parts.map((part) => [part.key, part.name]));
  const name = (key: string) => names.get(key) ?? key;
  const pair = (a: string, b: string) => ({ key: clearancePairKey(a, b), a: name(a), b: name(b) });
  const gap = (value: number, direction: "layer" | "side") => t("clearance.gap", { gap: formatClearanceLength(value, workspace), direction: t(`clearance.direction.${direction}`) });
  const volume = (value: number) => formatEstimateNumber(value, value < 10 ? 2 : 1);
  return [
    // Each lid as it closes its box comes first: a lid beside its box has no other row.
    ...result.lids.map((lid): ClearanceRow => ({
      key: lid.key,
      a: lid.lidName,
      b: lid.bodyName,
      kind: lid.unchecked ? "unchecked" : lid.overlap ? "overlap" : lid.tight ? "tight" : "fine",
      detail: lid.unchecked
        ? t(`clearance.unchecked.${lid.unchecked}`)
        : lid.overlap ? t("clearance.lid.overlap", { volume: volume(lid.overlap.volumeMm3) })
          : lid.gapMm === null ? t("clearance.lid.flat") : t(lid.tight ? "clearance.lid.tight" : "clearance.lid.gap", { gap: formatClearanceLength(lid.gapMm, workspace) }),
    })),
    ...result.overlaps.map((overlap) => ({ ...pair(overlap.a, overlap.b), kind: "overlap" as const, detail: t("clearance.overlap", { volume: volume(overlap.volumeMm3) }) })),
    ...result.touching.map((touch) => ({ ...pair(touch.a, touch.b), kind: "touching" as const, detail: t("clearance.touching") })),
    ...result.tight.map((entry) => ({ ...pair(entry.a, entry.b), kind: "tight" as const, detail: gap(entry.gapMm, entry.direction) })),
    ...result.fine.map((entry) => ({ ...pair(entry.a, entry.b), kind: "fine" as const, detail: gap(entry.gapMm, entry.direction) })),
    ...result.unchecked.map((entry) => ({ ...pair(entry.a, entry.b), kind: "unchecked" as const, detail: t(`clearance.unchecked.${entry.reason}`) })),
  ];
}

const ROW_ICON = {
  overlap: AlertTriangle,
  touching: AlertTriangle,
  tight: AlertTriangle,
  fine: CircleCheck,
  unchecked: CircleSlash,
} as const;

/**
 * The clearance check (Spiel prüfen): which parts overlap, touch or come too close, measured on what would be printed.
 * It only reads; closing it leaves the design as it was. A row shows its place in the view.
 */
export function ClearancePanel({
  scope,
  settings,
  workspace,
  result,
  running,
  stale,
  error,
  activeRow,
  checked,
  onFitPiece,
  onChange,
  onCheck,
  onRow,
  onClose,
}: {
  /** What is checked, in words: the selection or every visible body. */
  scope: string;
  settings: ClearanceSettings;
  workspace: WorkplaneWorkspaceSettings;
  result: ClearanceResult | null;
  running: boolean;
  /** The design changed since the result was found. */
  stale: boolean;
  error: string | null;
  activeRow: string | null;
  checked: ReadonlyMap<string, WorkplaneShape> | null;
  onFitPiece: (pieces: readonly [WorkplaneShape, WorkplaneShape]) => string | null;
  onChange: (patch: Partial<ClearanceSettings>) => void;
  onCheck: () => void;
  onRow: (key: string) => void;
  onClose: () => void;
}) {
  useLanguage();
  // The minimum gap says when it is still the one the printer's play gave it (printerPlay.ts).
  const printerPlay = usePrinterPlay();
  const title = t("clearance.title");
  const rows = result ? clearanceRows(result, workspace) : [];
  const count = (kind: ClearanceRow["kind"]) => rows.filter((row) => row.kind === kind).length;
  const problems = count("overlap") + count("touching") + count("tight");
  const summary = !result
    ? null
    : result.tooFew && !result.lids.length
      ? t("clearance.tooFew")
      : problems === 0 && count("unchecked") === 0 && !result.tooFew
        ? t("clearance.allClear", { count: result.parts.length })
        : [
          ...(["overlap", "touching", "tight", "fine"] as const).filter((kind) => count(kind) > 0).map((kind) => t(`clearance.count.${kind}`, { count: count(kind) })),
          ...(count("unchecked") > 0 ? [`${t("clearance.kind.unchecked")}: ${count("unchecked")}`] : []),
        ].join(" · ");
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel clearance-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("clearance.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="clearanceCheck" />
          <button type="button" aria-label={t("clearance.close")} onClick={onClose}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{scope}</strong>
        <span>{t("clearance.help")}</span>
      </div>

      <EdgeModifierSlider
        label={t("clearance.threshold")}
        hint={t("clearance.thresholdHint")}
        picture="clearance"
        value={settings.threshold}
        min={0.05}
        max={2}
        step={0.05}
        decimals={2}
        length
        workspace={workspace}
        onChange={(value) => onChange({ threshold: value })}
      />
      {fromPrinterPlay("clearance.threshold", settings.threshold, printerPlay) ? <span className="shell-openings-summary">{t("printerPlay.fromFitTest")}</span> : null}

      <label className="edge-modifier-check">
        <input type="checkbox" checked={settings.splitParts} disabled={running} onChange={(event) => onChange({ splitParts: event.currentTarget.checked })} />
        <span {...settingHintProps(t("clearance.splitParts"), t("clearance.splitPartsHint"))}>{t("clearance.splitParts")}</span>
      </label>

      {error ? <p className="edge-modifier-error" role="alert">{error}</p> : null}

      <div className="clearance-status" role="status" aria-live="polite">
        {running ? (
          <span><LoaderCircle className="edge-modifier-spinner" size={16} aria-hidden="true" />{t("clearance.running")}</span>
        ) : stale ? (
          <button type="button" className="clearance-stale" onClick={onCheck}><RefreshCw size={15} aria-hidden="true" />{t("clearance.stale")}</button>
        ) : summary ? (
          <span>{summary}</span>
        ) : null}
      </div>

      {rows.length ? (
        <ul className={`clearance-list${stale ? " stale" : ""}`} aria-label={t("clearance.listLabel")}>
          {rows.map((row) => {
            const Icon = ROW_ICON[row.kind];
            return (
              <li key={`${row.kind}-${row.key}`}>
                <button
                  type="button"
                  className={`clearance-row ${row.kind}${activeRow === row.key ? " active" : ""}`}
                  aria-pressed={activeRow === row.key}
                  onClick={() => onRow(row.key)}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span className="clearance-row-text">
                    <strong>{row.a} ↔ {row.b}</strong>
                    <span>{t(`clearance.kind.${row.kind}`)} · {row.detail}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {result?.notClosed.length ? <p className="clearance-hint">{t("clearance.notClosed", { names: result.notClosed.join(", ") })}</p> : null}

      {result && checked && activeRow && !stale && !running && rows.some((row) => row.key === activeRow) ? (
        <FitPieceSection result={result} row={activeRow} source={checked} workspace={workspace} onPlace={onFitPiece} />
      ) : null}

      {result && !result.tooFew ? (
        <p className="clearance-hint">{t("clearance.hint", { search: formatClearanceLength(CLEARANCE_SEARCH_MM, workspace) })}</p>
      ) : null}

      <div className="edge-modifier-footer">
        <button type="button" className="secondary" onClick={onClose}>{t("clearance.close")}</button>
        <button type="button" className="primary" disabled={running} onClick={onCheck}>
          <RefreshCw size={17} aria-hidden="true" />
          {result ? t("clearance.checkAgain") : t("clearance.check")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
