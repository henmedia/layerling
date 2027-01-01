"use client";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { Check, LoaderCircle, Shuffle, X } from "lucide-react";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { t } from "@/lib/i18n";
import { JIGSAW_TAB_SHAPES, jigsawEdge, pathPoints, type JigsawTabShape } from "@/lib/jigsawCurves";
import { MAX_JIGSAW_COUNT, MAX_JIGSAW_PIECES, MAX_JIGSAW_PLAY, MAX_JIGSAW_TAB_SIZE, MIN_JIGSAW_COUNT, MIN_JIGSAW_PLAY, MIN_JIGSAW_TAB_SIZE } from "@/lib/jigsawLayout";
import { MANY_JIGSAW_PIECES, MAX_JIGSAW_SEED, MAX_JIGSAW_SPREAD, type JigsawOptions } from "@/lib/jigsawPuzzle";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import { fromPrinterPlay } from "@/lib/printerPlay";
import { settingHintProps } from "@/lib/settingHelpCard";
import { useLanguage } from "@/lib/useLanguage";
import { usePrinterPlay } from "@/lib/usePrinterPlay";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

/** What the panel edits: the puzzle's options, with the gap kept while the pieces lie in place. */
export type JigsawToolSettings = Omit<JigsawOptions, "spread"> & { apart: boolean; spread: number };

/** What the preview of the cuts says about the puzzle, or why there is none. */
export type JigsawPreviewFacts = { pieces: number; joined: number; width: number; height: number; hollow?: boolean } | { problem: string } | null;

/** A piece whose shorter side is under this fits into a small child's mouth, in mm. */
const SMALL_PART = 45;

/** A stretch of a cut with one tab of this shape, as the tool cuts it. */
function TabPicture({ shape }: { shape: JigsawTabShape }) {
  const { path } = jigsawEdge([0, 0], [44, 0], { at: 22, width: 16, side: 1, lean: 0 }, shape, [0.1, 0.1]);
  return (
    <svg viewBox="-1 -21 46 25" aria-hidden="true">
      <polyline points={pathPoints(path).map(([x, y]) => `${x.toFixed(2)},${(-y).toFixed(2)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Jigsaw puzzle: a flat body of any outline cut into pieces with tabs that hold in one another, its cuts shown on the
 * body while the settings change.
 */
export function JigsawPanel({
  targetName,
  settings,
  facts,
  workspace,
  busy,
  error,
  onChange,
  onApply,
  onCancel,
}: {
  targetName: string;
  settings: JigsawToolSettings;
  facts: JigsawPreviewFacts;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  error: string | null;
  onChange: (patch: Partial<JigsawToolSettings>) => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const printerPlay = usePrinterPlay();
  const title = t("jigsaw.title");
  const problem = facts && "problem" in facts ? facts.problem : null;
  const puzzle = facts && "pieces" in facts ? facts : null;
  const length = (value: number) => formatLengthWithUnit(value, workspace);
  const most = (other: number) => Math.min(MAX_JIGSAW_COUNT, Math.floor(MAX_JIGSAW_PIECES / other));
  const check = (key: "numbers" | "tray" | "trayLines", label: string, hint: string) => (
    <label className="edge-modifier-field offset-copy">
      <input type="checkbox" checked={settings[key]} disabled={busy} onChange={(event) => onChange({ [key]: event.target.checked })} />
      <span {...settingHintProps(label, hint)}>{label}</span>
    </label>
  );
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel offset-panel jigsaw-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("jigsaw.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="jigsaw" />
          <button type="button" aria-label={t("jigsaw.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{targetName}</strong>
        <span>{t("jigsaw.help")}</span>
      </div>

      <EdgeModifierSlider
        label={t("jigsaw.columns")}
        hint={t("jigsaw.columnsHint")}
        value={settings.columns}
        min={MIN_JIGSAW_COUNT}
        max={most(settings.rows)}
        step={1}
        workspace={workspace}
        disabled={busy}
        onChange={(value) => onChange({ columns: Math.round(value) })}
      />
      <EdgeModifierSlider
        label={t("jigsaw.rows")}
        hint={t("jigsaw.rowsHint")}
        value={settings.rows}
        min={MIN_JIGSAW_COUNT}
        max={most(settings.columns)}
        step={1}
        workspace={workspace}
        disabled={busy}
        onChange={(value) => onChange({ rows: Math.round(value) })}
      />
      {puzzle ? (<>
        <span className="shell-openings-summary" role="status">
          <strong>{t("jigsaw.count", { count: puzzle.pieces, width: length(puzzle.width), height: length(puzzle.height) })}</strong>
          {puzzle.joined > 0 ? ` ${t("jigsaw.joined", { count: puzzle.joined })}` : ""}
          {puzzle.pieces >= MANY_JIGSAW_PIECES ? ` ${t("jigsaw.manyPieces")}` : ""}
        </span>
        {Math.min(puzzle.width, puzzle.height) < SMALL_PART ? <span className="shell-openings-summary">{t("jigsaw.smallParts")}</span> : null}
        {puzzle.hollow ? <span className="shell-openings-summary" role="alert">{t("jigsaw.hollowWarning")}</span> : null}
      </>) : null}

      <EdgeModifierSlider
        label={t("jigsaw.play")}
        hint={t("jigsaw.playHint")}
        picture="clearance"
        value={settings.play}
        min={MIN_JIGSAW_PLAY}
        max={MAX_JIGSAW_PLAY}
        step={0.05}
        workspace={workspace}
        length
        disabled={busy}
        onChange={(value) => onChange({ play: value })}
      />
      {fromPrinterPlay("jigsaw.play", settings.play, printerPlay) ? <span className="shell-openings-summary">{t("printerPlay.fromFitTest")}</span> : null}

      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("jigsaw.tabShape")}>
        <span {...settingHintProps(t("jigsaw.tabShape"), t("jigsaw.tabShapeHint"))}>{t("jigsaw.tabShape")}</span>
        <div className="shell-opening-options jigsaw-tab-shapes">
          {JIGSAW_TAB_SHAPES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={settings.tabShape === option}
              className={settings.tabShape === option ? "active" : ""}
              disabled={busy}
              onClick={() => onChange({ tabShape: option })}
            >
              <TabPicture shape={option} />
              {t(`jigsaw.tabShape.${option}`)}
            </button>
          ))}
        </div>
      </div>

      <EdgeModifierSlider
        label={t("jigsaw.tabSize")}
        hint={t("jigsaw.tabSizeHint")}
        value={Math.round(settings.tabSize * 100)}
        min={MIN_JIGSAW_TAB_SIZE * 100}
        max={MAX_JIGSAW_TAB_SIZE * 100}
        step={1}
        unit="%"
        workspace={workspace}
        disabled={busy}
        onChange={(value) => onChange({ tabSize: value / 100 })}
      />
      <EdgeModifierSlider
        label={t("jigsaw.irregular")}
        hint={t("jigsaw.irregularHint")}
        value={Math.round(settings.irregular * 100)}
        min={0}
        max={100}
        step={1}
        coarse={{ step: 5, max: 100 }}
        unit="%"
        workspace={workspace}
        disabled={busy}
        onChange={(value) => onChange({ irregular: value / 100 })}
      />
      <EdgeModifierSlider
        label={t("jigsaw.seed")}
        hint={t("jigsaw.seedHint")}
        value={settings.seed}
        min={1}
        max={MAX_JIGSAW_SEED}
        step={1}
        workspace={workspace}
        disabled={busy}
        onChange={(value) => onChange({ seed: Math.round(value) })}
      />
      <button type="button" className="split-position-pick split-swap-sides" disabled={busy} onClick={() => onChange({ seed: 1 + Math.floor(Math.random() * MAX_JIGSAW_SEED) })}>
        <Shuffle size={16} />
        {t("jigsaw.another")}
      </button>

      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("jigsaw.result")}>
        <span {...settingHintProps(t("jigsaw.result"), t("jigsaw.resultHint"))}>{t("jigsaw.result")}</span>
        <div className="shell-opening-options">
          {([false, true] as const).map((apart) => (
            <button
              key={String(apart)}
              type="button"
              role="radio"
              aria-checked={settings.apart === apart}
              className={settings.apart === apart ? "active" : ""}
              disabled={busy}
              onClick={() => onChange({ apart })}
            >
              {t(apart ? "jigsaw.result.apart" : "jigsaw.result.place")}
            </button>
          ))}
        </div>
      </div>
      {settings.apart ? (
        <EdgeModifierSlider
          label={t("jigsaw.spread")}
          hint={t("jigsaw.spreadHint")}
          value={settings.spread}
          min={1}
          max={MAX_JIGSAW_SPREAD}
          step={0.5}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onChange({ spread: value })}
        />
      ) : null}

      {check("numbers", t("jigsaw.numbers"), t("jigsaw.numbersHint"))}
      {check("tray", t("jigsaw.tray"), t("jigsaw.trayHint"))}
      {settings.tray ? check("trayLines", t("jigsaw.trayLines"), t("jigsaw.trayLinesHint")) : null}

      {error ?? problem ? <div className="edge-modifier-error" role="alert">{error ?? problem}</div> : null}
      <div className="edge-modifier-footer">
        <button type="button" className="secondary" onClick={onCancel}>{t("common.cancel")}</button>
        <button type="button" className="primary" disabled={busy || !puzzle} onClick={onApply}>
          {busy ? <LoaderCircle className="edge-modifier-spinner" size={17} /> : <Check size={17} />}
          {busy ? t("jigsaw.working") : t("jigsaw.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
