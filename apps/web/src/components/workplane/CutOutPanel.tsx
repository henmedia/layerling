"use client";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { NoticeHelpLink } from "@/components/NoticeHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { ArrowLeftRight, Check, LoaderCircle, X } from "lucide-react";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { t } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

export const MAX_CUT_OUT_CLEARANCE = 10;
const CUT_OUT_STEP = 0.05;

/**
 * Cut out (#927): two solids, one of them a part that has to fit into the other (a shaft in a collar, a
 * bolt in a case). A copy of the part, grown by the clearance, is cut out of the other body; the part stays.
 * With Keep both pieces (Facebook group, 30.11.2026) the part is a cutting shape instead: the body comes out in two
 * pieces in place, the one with the cavity and the piece the cutting shape held, and the cutting shape goes.
 */
export function CutOutPanel({
  partName,
  hostName,
  partColor,
  hostColor,
  clearance,
  keepBoth,
  workspace,
  busy,
  error,
  onClearanceChange,
  onKeepBothChange,
  onSwap,
  onSimplify,
  onApply,
  onCancel,
}: {
  partName: string;
  hostName: string;
  partColor?: string;
  hostColor?: string;
  clearance: number;
  keepBoth: boolean;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  error: string | null;
  onClearanceChange: (value: number) => void;
  onKeepBothChange: (keepBoth: boolean) => void;
  onSwap: () => void;
  /** Opens Simplify mesh on the part, when it had too many triangles to be grown. */
  onSimplify?: () => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const title = t("cutOut.title");
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel offset-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t(keepBoth ? "cutOut.keepBothSubtitle" : "cutOut.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="cutOut" />
          <button type="button" aria-label={t("cutOut.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{partName} → {hostName}</strong>
        <span>{t(keepBoth ? "cutOut.keepBothHelp" : "cutOut.help")}</span>
      </div>

      <div className="edge-modifier-field tool-roles">
        <span className="tool-role-row">
          <span className="outliner-swatch" style={partColor ? { backgroundColor: partColor } : undefined} aria-hidden="true" />
          <span>{t(keepBoth ? "cutOut.cutter" : "cutOut.part")}: <strong>{partName}</strong></span>
        </span>
        <span className="tool-role-row">
          <span className="outliner-swatch" style={hostColor ? { backgroundColor: hostColor } : undefined} aria-hidden="true" />
          <span>{t("cutOut.host")}: <strong>{hostName}</strong></span>
        </span>
        <button type="button" className="secondary" disabled={busy} title={t("cutOut.swapTooltip")} onClick={onSwap}>
          <ArrowLeftRight size={16} /> {t("cutOut.swap")}
        </button>
      </div>

      <EdgeModifierSlider
        label={t("cutOut.clearance")}
        value={clearance}
        min={0}
        max={MAX_CUT_OUT_CLEARANCE}
        step={CUT_OUT_STEP}
        workspace={workspace}
        length
        disabled={busy}
        onChange={onClearanceChange}
      />
      <span className="shell-openings-summary">{t("cutOut.clearanceHint")}</span>

      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={keepBoth} disabled={busy} onChange={(event) => onKeepBothChange(event.currentTarget.checked)} />
        <span>{t("cutOut.keepBoth")}</span>
      </label>

      {error ? <div className="edge-modifier-error" role="alert">{cadModifierUserErrorMessage(error)} <NoticeHelpLink message={cadModifierUserErrorMessage(error)} />
        {onSimplify ? (
          <div className="tool-next-step">
            <button type="button" data-testid="cut-out-simplify" disabled={busy} onClick={onSimplify}>{t("contextMenu.simplify")}</button>
          </div>
        ) : null}
      </div> : null}
      <div className="edge-modifier-footer">
        <button type="button" className="secondary" onClick={onCancel}>{t("common.cancel")}</button>
        <button type="button" className="primary" disabled={busy} onClick={onApply}>
          {busy ? <LoaderCircle className="edge-modifier-spinner" size={17} /> : <Check size={17} />}
          {busy ? t("cutOut.working") : t("cutOut.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
