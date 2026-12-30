"use client";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { NoticeHelpLink } from "@/components/NoticeHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { ArrowLeftRight, Check, LoaderCircle, X } from "lucide-react";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { MAX_PUNCH_CLEARANCE, MIN_PUNCH_DEPTH, PUNCH_AXES } from "@/lib/punchTool";
import { sectionAxisLetter, type SectionPlaneAxis } from "@/lib/sectionView";
import { useLanguage } from "@/lib/useLanguage";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const PUNCH_STEP = 0.05;

/**
 * Punch (#703): two solids, a punch and a body to punch. The punch's outline, seen along the chosen axis, is cut
 * straight through the other body or to a depth, wherever the punch stands; the punch stays, to be moved and used again.
 */
export function PunchPanel({
  punchName,
  targetName,
  punchColor,
  targetColor,
  axis,
  depthMode,
  depth,
  maxDepth,
  clearance,
  removeLoose = false,
  workspace,
  busy,
  error,
  onAxisChange,
  onDepthModeChange,
  onDepthChange,
  onClearanceChange,
  onRemoveLooseChange,
  onSwap,
  onApply,
  onCancel,
}: {
  punchName: string;
  targetName: string;
  punchColor?: string;
  targetColor?: string;
  axis: SectionPlaneAxis;
  depthMode: "through" | "depth";
  depth: number;
  maxDepth: number;
  clearance: number;
  removeLoose?: boolean;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  error: string | null;
  onAxisChange: (axis: SectionPlaneAxis) => void;
  onDepthModeChange: (mode: "through" | "depth") => void;
  onDepthChange: (value: number) => void;
  onClearanceChange: (value: number) => void;
  onRemoveLooseChange?: (removeLoose: boolean) => void;
  onSwap: () => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const title = t("punch.title");
  const safeMaxDepth = Math.max(MIN_PUNCH_DEPTH, Number.isFinite(maxDepth) ? maxDepth : MIN_PUNCH_DEPTH);
  const clampedDepth = Math.min(safeMaxDepth, Math.max(MIN_PUNCH_DEPTH, Number.isFinite(depth) ? depth : MIN_PUNCH_DEPTH));
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel offset-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("punch.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="punch" />
          <button type="button" aria-label={t("punch.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{punchName} → {targetName}</strong>
        <span>{t("punch.help")}</span>
      </div>

      <div className="edge-modifier-field tool-roles">
        <span className="tool-role-row">
          <span className="outliner-swatch" style={punchColor ? { backgroundColor: punchColor } : undefined} aria-hidden="true" />
          <span>{t("punch.punch")}: <strong>{punchName}</strong></span>
        </span>
        <span className="tool-role-row">
          <span className="outliner-swatch" style={targetColor ? { backgroundColor: targetColor } : undefined} aria-hidden="true" />
          <span>{t("punch.target")}: <strong>{targetName}</strong></span>
        </span>
        <button type="button" className="secondary" disabled={busy} title={t("punch.swapTooltip")} onClick={onSwap}>
          <ArrowLeftRight size={16} /> {t("punch.swap")}
        </button>
      </div>

      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("punch.axis")}>
        <span {...settingHintProps(t("punch.axis"), t("punch.axisHint"))}>{t("punch.axis")}</span>
        <div className="shell-opening-options punch-axis-options">
          {PUNCH_AXES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={axis === option}
              className={axis === option ? "active" : ""}
              disabled={busy}
              onClick={() => onAxisChange(option)}
            >
              {sectionAxisLetter(option)}
            </button>
          ))}
        </div>
      </div>
      <span className="shell-openings-summary">{t("punch.axisHint")}</span>

      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("punch.depth")}>
        <span {...settingHintProps(t("punch.depth"), t("punch.depthModeHint"))}>{t("punch.depth")}</span>
        <div className="shell-opening-options">
          <button
            type="button"
            role="radio"
            aria-checked={depthMode === "through"}
            className={depthMode === "through" ? "active" : ""}
            disabled={busy}
            onClick={() => onDepthModeChange("through")}
          >
            {t("punch.depthThrough")}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={depthMode === "depth"}
            className={depthMode === "depth" ? "active" : ""}
            disabled={busy}
            onClick={() => onDepthModeChange("depth")}
          >
            {t("punch.depthLimit")}
          </button>
        </div>
      </div>

      {depthMode === "depth" ? (
        <>
          <EdgeModifierSlider
            label={t("punch.depth")}
            hint={t("punch.depthHint")}
            value={clampedDepth}
            min={MIN_PUNCH_DEPTH}
            max={safeMaxDepth}
            step={PUNCH_STEP}
            workspace={workspace}
            length
            disabled={busy}
            onChange={onDepthChange}
          />
          <span className="shell-openings-summary">{t("punch.depthHint")}</span>
        </>
      ) : null}

      <EdgeModifierSlider
        label={t("punch.clearance")}
        hint={t("punch.clearanceHint")}
        picture="clearance"
        value={clearance}
        min={0}
        max={MAX_PUNCH_CLEARANCE}
        step={PUNCH_STEP}
        workspace={workspace}
        length
        disabled={busy}
        onChange={onClearanceChange}
      />
      <span className="shell-openings-summary">{t("punch.clearanceHint")}</span>

      {depthMode === "through" ? (
        <>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={removeLoose} disabled={busy} onChange={(event) => onRemoveLooseChange?.(event.currentTarget.checked)} />
            <span {...settingHintProps(t("cutOut.removeLoose"), t("cutOut.removeLooseHint"))}>{t("cutOut.removeLoose")}</span>
          </label>
          <span className="shell-openings-summary">{t("cutOut.removeLooseHint")}</span>
        </>
      ) : null}

      {error ? <div className="edge-modifier-error" role="alert">{cadModifierUserErrorMessage(error)} <NoticeHelpLink message={cadModifierUserErrorMessage(error)} /></div> : null}
      <div className="edge-modifier-footer">
        <button type="button" className="secondary" onClick={onCancel}>{t("common.cancel")}</button>
        <button type="button" className="primary" disabled={busy} onClick={onApply}>
          {busy ? <LoaderCircle className="edge-modifier-spinner" size={17} /> : <Check size={17} />}
          {busy ? t("punch.working") : t("punch.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
