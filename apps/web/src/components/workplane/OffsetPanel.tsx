"use client";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { NoticeHelpLink } from "@/components/NoticeHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { Check, LoaderCircle, X } from "lucide-react";
import { EdgeFeatureHistory, EdgeModifierSlider, type EdgeHistoryOption } from "@/components/workplane/EdgeModifierPanel";
import { t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import type { OffsetCopyRole } from "@/lib/offsetCopy";
import { useLanguage } from "@/lib/useLanguage";
import type { ShellEdges, WorkplaneWorkspaceSettings } from "@/types/layerling";

const OFFSET_EDGES: readonly ShellEdges[] = ["round", "sharp"];
const OFFSET_COPY_ROLES: readonly OffsetCopyRole[] = ["hole", "solid"];
export const MIN_OFFSET = 0.01;
export const MAX_OFFSET = 10;
const OFFSET_STEP = 0.05;

/**
 * Offset (#919): every face of a body moves along its normal by one distance - out for the clearance of a
 * press fit (the body grown, kept as a hole to cut with), in for a shrunk one. Hollowing's other half.
 */
export function OffsetPanel({
  targetName,
  distance,
  shrink,
  sideways,
  keepCopy,
  copyAs = "hole",
  edges,
  workspace,
  busy,
  cancelDisabled = false,
  error,
  onSimplify,
  appliedFeatureCount,
  reversibleFeatureCount,
  historyOptions,
  onRemoveFeature,
  onEditFeature,
  onDistanceChange,
  onShrinkChange,
  onSidewaysChange,
  onKeepCopyChange,
  onCopyAsChange,
  onEdgesChange,
  onApply,
  onCancel,
}: {
  targetName: string;
  distance: number;
  shrink: boolean;
  /** Only the sides move (#1057): the body keeps its height. */
  sideways: boolean;
  keepCopy: boolean;
  /** Role of the added body when `keepCopy` is ticked (#2559). */
  copyAs?: OffsetCopyRole;
  edges: ShellEdges;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  /** True only while an uninterruptible page-thread fallback runs. */
  cancelDisabled?: boolean;
  error: string | null;
  /** Opens Simplify mesh on the body that had too many triangles to be offset. */
  onSimplify?: () => void;
  /** The treatments the body already has, to revert or edit (#237). */
  appliedFeatureCount: number;
  reversibleFeatureCount: number;
  historyOptions: EdgeHistoryOption[];
  onRemoveFeature: (id: string) => void;
  onEditFeature?: (id: string) => void;
  onDistanceChange: (value: number) => void;
  onShrinkChange: (value: boolean) => void;
  onSidewaysChange: (value: boolean) => void;
  onKeepCopyChange: (value: boolean) => void;
  onCopyAsChange?: (value: OffsetCopyRole) => void;
  onEdgesChange: (value: ShellEdges) => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const title = t("offset.title");
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel offset-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("offset.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="offset" />
          <button type="button" aria-label={t("offset.cancel")} disabled={cancelDisabled} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{targetName}</strong>
        <span>{t("offset.help")}</span>
      </div>

      <EdgeFeatureHistory
        appliedFeatureCount={appliedFeatureCount}
        reversibleFeatureCount={reversibleFeatureCount}
        historyOptions={historyOptions}
        workspace={workspace}
        onRemoveFeature={onRemoveFeature}
        onEditFeature={onEditFeature}
      />

      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("offset.direction")}>
        <span {...settingHintProps(t("offset.direction"), t("offset.directionHint"))}>{t("offset.direction")}</span>
        <div className="shell-opening-options">
          {[false, true].map((option) => (
            <button
              key={String(option)}
              type="button"
              role="radio"
              aria-checked={shrink === option}
              className={shrink === option ? "active" : ""}
              disabled={busy}
              onClick={() => onShrinkChange(option)}
            >
              {t(option ? "offset.shrink" : "offset.grow")}
            </button>
          ))}
        </div>
      </div>

      <EdgeModifierSlider
        label={t("offset.distance")}
        hint={t("offset.distanceHint")}
        value={distance}
        min={MIN_OFFSET}
        max={MAX_OFFSET}
        step={OFFSET_STEP}
        workspace={workspace}
        length
        disabled={busy}
        onChange={onDistanceChange}
      />

      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("offset.edges")}>
        <span {...settingHintProps(t("offset.edges"), t("offset.edgesHint"))}>{t("offset.edges")}</span>
        <div className="shell-opening-options">
          {OFFSET_EDGES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={edges === option}
              className={edges === option ? "active" : ""}
              disabled={busy}
              onClick={() => onEdgesChange(option)}
            >
              {t(`shell.edges.${option}`)}
            </button>
          ))}
        </div>
        <span className="shell-openings-summary">{t("offset.edgesHint")}</span>
      </div>

      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={sideways} disabled={busy} onChange={(event) => onSidewaysChange(event.target.checked)} />
        <span {...settingHintProps(t("offset.sideways"), t("offset.sidewaysHint"))}>{t("offset.sideways")}</span>
      </label>

      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={keepCopy} disabled={busy} onChange={(event) => onKeepCopyChange(event.target.checked)} />
        <span {...settingHintProps(t("offset.copy"), t("offset.copyHint"))}>{t("offset.copy")}</span>
      </label>

      {keepCopy ? (
        <div className="edge-modifier-field shell-openings offset-copy-role" role="radiogroup" aria-label={t("offset.copyRole")}>
          <div className="shell-opening-options offset-copy-options">
            {OFFSET_COPY_ROLES.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={copyAs === option}
                className={copyAs === option ? "active" : ""}
                disabled={busy}
                {...settingHintProps(t(option === "solid" ? "offset.copyAsSolid" : "offset.copyAsHole"), t("offset.copyRoleHint"))}
                onClick={() => onCopyAsChange?.(option)}
              >
                {t(option === "solid" ? "offset.copyAsSolid" : "offset.copyAsHole")}
              </button>
            ))}
          </div>
          <span className="shell-openings-summary">{t("offset.copyRoleHint")}</span>
        </div>
      ) : null}

      {error ? <div className="edge-modifier-error" role="alert">{error} <NoticeHelpLink message={error} />
        {onSimplify ? (
          <div className="tool-next-step">
            <button type="button" data-testid="offset-simplify" disabled={busy} onClick={onSimplify}>{t("contextMenu.simplify")}</button>
          </div>
        ) : null}
      </div> : null}
      <div className="edge-modifier-footer">
        <button type="button" className="secondary" disabled={cancelDisabled} onClick={onCancel}>{t("common.cancel")}</button>
        <button type="button" className="primary" disabled={busy} onClick={onApply}>
          {busy ? <LoaderCircle className="edge-modifier-spinner" size={17} /> : <Check size={17} />}
          {busy ? t("offset.working") : t("offset.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
