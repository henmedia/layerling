"use client";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { NoticeHelpLink } from "@/components/NoticeHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { ArrowLeftRight, Check, LoaderCircle, X } from "lucide-react";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { t, tPlural } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { useLanguage } from "@/lib/useLanguage";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

export const MAX_CUT_OUT_CLEARANCE = 10;
const CUT_OUT_STEP = 0.05;
const MAX_SHOWN_PARTS = 5;

export type CutOutBodyItem = { id: string; name: string; color?: string };

/**
 * Cut out (#927, #3098): two or more solids, one of them getting cavities for all the others (a shaft in a
 * collar, a log lying across two others). A copy of each part, grown by the clearance, is cut out of the host;
 * the parts stay. With two bodies and Keep both pieces (Facebook group, 30.11.2026) the part is a cutting shape
 * instead: the body comes out in two pieces in place, and the cutting shape goes.
 */
export function CutOutPanel({
  partName,
  hostName,
  partColor,
  hostColor,
  parts,
  hostId,
  options,
  clearance,
  keepBoth,
  removeLoose = false,
  workspace,
  busy,
  error,
  onClearanceChange,
  onKeepBothChange,
  onRemoveLooseChange,
  onSwap,
  onHostChange,
  onSimplify,
  onApply,
  onCancel,
}: {
  partName: string;
  hostName: string;
  partColor?: string;
  hostColor?: string;
  /** When three or more bodies are selected, all parts that stay as they are. */
  parts?: CutOutBodyItem[];
  /** Selected host id when choosing among three or more bodies. */
  hostId?: string;
  /** All selected bodies in stable order for the host selector. */
  options?: CutOutBodyItem[];
  clearance: number;
  keepBoth: boolean;
  removeLoose?: boolean;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  error: string | null;
  onClearanceChange: (value: number) => void;
  onKeepBothChange: (keepBoth: boolean) => void;
  onRemoveLooseChange?: (removeLoose: boolean) => void;
  onSwap: () => void;
  onHostChange?: (hostId: string) => void;
  /** Opens Simplify mesh on the part, when it had too many triangles to be grown. */
  onSimplify?: () => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const isMany = Boolean(parts && parts.length > 1);
  const title = t(isMany ? "cutOut.titleMany" : "cutOut.title");
  const effectiveKeepBoth = isMany ? false : keepBoth;
  const shownParts = isMany && parts ? parts.slice(0, MAX_SHOWN_PARTS) : [];
  const hiddenPartsCount = isMany && parts ? Math.max(0, parts.length - MAX_SHOWN_PARTS) : 0;
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel offset-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{isMany ? t("cutOut.subtitleMany") : t(effectiveKeepBoth ? "cutOut.keepBothSubtitle" : "cutOut.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="cutOut" />
          <button type="button" aria-label={t("cutOut.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{isMany && parts ? `${tPlural(parts.length, "cutOut.partCount", "cutOut.partCount", { count: parts.length })} → ${hostName}` : `${partName} → ${hostName}`}</strong>
        <span>{isMany ? t("cutOut.helpMany") : t(effectiveKeepBoth ? "cutOut.keepBothHelp" : "cutOut.help")}</span>
      </div>

      <div className="edge-modifier-field tool-roles">
        {isMany ? (
          <>
            <label className="tool-role-row tool-role-select-row">
              <span className="outliner-swatch" style={hostColor ? { backgroundColor: hostColor } : undefined} aria-hidden="true" />
              <span {...settingHintProps(t("cutOut.host"), t("cutOut.hostHint"))}>{t("cutOut.host")}:</span>
              <select
                aria-label={t("cutOut.host")}
                value={hostId ?? ""}
                disabled={busy}
                onChange={(event) => onHostChange?.(event.currentTarget.value)}
              >
                {(options ?? []).map((option) => (
                  <option key={option.id} value={option.id}>{option.name}</option>
                ))}
              </select>
            </label>
            <span className="tool-role-row">
              <span>{t("cutOut.parts")}:</span>
            </span>
            <ul className="cut-out-parts-list">
              {shownParts.map((part) => (
                <li key={part.id} className="tool-role-row">
                  <span className="outliner-swatch" style={part.color ? { backgroundColor: part.color } : undefined} aria-hidden="true" />
                  <strong>{part.name}</strong>
                </li>
              ))}
              {hiddenPartsCount > 0 ? (
                <li className="tool-role-row cut-out-parts-more">
                  <span>{tPlural(hiddenPartsCount, "cutOut.moreParts", "cutOut.moreParts", { count: hiddenPartsCount })}</span>
                </li>
              ) : null}
            </ul>
          </>
        ) : (
          <>
            <span className="tool-role-row">
              <span className="outliner-swatch" style={partColor ? { backgroundColor: partColor } : undefined} aria-hidden="true" />
              <span>{t(effectiveKeepBoth ? "cutOut.cutter" : "cutOut.part")}: <strong>{partName}</strong></span>
            </span>
            <span className="tool-role-row">
              <span className="outliner-swatch" style={hostColor ? { backgroundColor: hostColor } : undefined} aria-hidden="true" />
              <span>{t("cutOut.host")}: <strong>{hostName}</strong></span>
            </span>
            <button type="button" className="secondary" disabled={busy} title={t("cutOut.swapTooltip")} onClick={onSwap}>
              <ArrowLeftRight size={16} /> {t("cutOut.swap")}
            </button>
          </>
        )}
      </div>

      <EdgeModifierSlider
        label={t("cutOut.clearance")}
        hint={t(isMany ? "cutOut.clearanceHintMany" : "cutOut.clearanceHint")}
        picture="clearance"
        value={clearance}
        min={0}
        max={MAX_CUT_OUT_CLEARANCE}
        step={CUT_OUT_STEP}
        workspace={workspace}
        length
        disabled={busy}
        onChange={onClearanceChange}
      />
      <span className="shell-openings-summary">{t(isMany ? "cutOut.clearanceHintMany" : "cutOut.clearanceHint")}</span>

      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={effectiveKeepBoth} disabled={busy || isMany} onChange={(event) => { if (!isMany) onKeepBothChange(event.currentTarget.checked); }} />
        <span {...settingHintProps(t("cutOut.keepBoth"), t(isMany ? "cutOut.keepBothOnlyTwo" : "cutOut.keepBothHelp"))}>{t("cutOut.keepBoth")}</span>
      </label>
      {isMany ? <span className="shell-openings-summary">{t("cutOut.keepBothOnlyTwo")}</span> : null}

      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={removeLoose} disabled={busy} onChange={(event) => onRemoveLooseChange?.(event.currentTarget.checked)} />
        <span {...settingHintProps(t("cutOut.removeLoose"), t("cutOut.removeLooseHint"))}>{t("cutOut.removeLoose")}</span>
      </label>
      <span className="shell-openings-summary">{t("cutOut.removeLooseHint")}</span>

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
