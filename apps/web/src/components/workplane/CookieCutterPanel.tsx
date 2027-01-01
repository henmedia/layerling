"use client";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { Check, LoaderCircle, X } from "lucide-react";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { useLanguage } from "@/lib/useLanguage";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

/**
 * What the panel sets before a cutter is built (#982, #3340): whether bridges, a backing plate or a separate stamp hold the
 * inner pattern, how thick the plate is, how big the fillets are, how much lower the inner walls are (bridges/plate), or
 * clearance, plate thickness, pattern height/style and handle (separate stamp), and whether the outline is mirrored. Wall,
 * height, rim and cutting edge stay under Properties, part by part, once it is built.
 */
export type CookieCutterSettings = {
  support: "bridges" | "plate" | "stamp";
  plate: number;
  fillet: number;
  imprint: number;
  mirror: boolean;
  stampClearance: number;
  stampThickness: number;
  stampRelief: number;
  stampPattern: "lines" | "filled";
  stampHandle: boolean;
  stampPocketFit: number;
};

export { COOKIE_CUTTER_SETTINGS_DEFAULTS } from "@/components/workplane/panelDefaults";

const SUPPORTS: readonly CookieCutterSettings["support"][] = ["bridges", "plate", "stamp"];
const STAMP_PATTERNS: readonly CookieCutterSettings["stampPattern"][] = ["lines", "filled"];

export function CookieCutterPanel({
  targetName,
  settings,
  workspace,
  busy,
  error,
  onChange,
  onApply,
  onCancel,
}: {
  targetName: string;
  settings: CookieCutterSettings;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  error: string | null;
  onChange: (patch: Partial<CookieCutterSettings>) => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const title = t("editor.tool.cookieCutter");
  const supportHintKey = settings.support === "plate"
    ? "cookieCutter.supportPlateHint"
    : settings.support === "stamp"
      ? "cookieCutter.supportStampHint"
      : "cookieCutter.supportBridgesHint";
  const patternHintKey = settings.stampPattern === "filled"
    ? "cookieCutter.stampPatternFilledHint"
    : "cookieCutter.stampPatternLinesHint";
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel offset-panel cookie-cutter-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("cookieCutter.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink chapter="solids" section="intersection" />
          <button type="button" aria-label={t("cookieCutter.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{targetName}</strong>
        <span>{t("cookieCutter.help")}</span>
      </div>

      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("cookieCutter.support")}>
        <span {...settingHintProps(t("cookieCutter.support"), t(supportHintKey))}>{t("cookieCutter.support")}</span>
        <div className="shell-opening-options">
          {SUPPORTS.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={settings.support === option}
              className={settings.support === option ? "active" : ""}
              disabled={busy}
              onClick={() => onChange({ support: option })}
            >
              {t(`cookieCutter.support.${option}`)}
            </button>
          ))}
        </div>
        <span className="shell-openings-summary">{t(supportHintKey)}</span>
      </div>

      {settings.support === "plate" ? (
        <EdgeModifierSlider
          label={t("cookieCutter.plate")}
          hint={t("cookieCutter.plateHint")}
          value={settings.plate}
          min={0.4}
          max={5}
          step={0.1}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onChange({ plate: value })}
        />
      ) : null}

      {settings.support === "stamp" ? (<>
        <EdgeModifierSlider
          label={t("cookieCutter.stampClearance")}
          hint={t("cookieCutter.stampClearanceHint")}
          value={settings.stampClearance}
          min={0}
          max={2}
          step={0.05}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onChange({ stampClearance: value })}
        />
        <span className="shell-openings-summary">{t("cookieCutter.stampClearanceHint")}</span>

        <EdgeModifierSlider
          label={t("cookieCutter.stampThickness")}
          hint={t("cookieCutter.stampThicknessHint")}
          value={settings.stampThickness}
          min={1}
          max={10}
          step={0.5}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onChange({ stampThickness: value })}
        />
        <span className="shell-openings-summary">{t("cookieCutter.stampThicknessHint")}</span>

        <EdgeModifierSlider
          label={t("cookieCutter.stampRelief")}
          hint={t("cookieCutter.stampReliefHint")}
          value={settings.stampRelief}
          min={0}
          max={8}
          step={0.5}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onChange({ stampRelief: value })}
        />
        <span className="shell-openings-summary">{t("cookieCutter.stampReliefHint")}</span>

        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("cookieCutter.stampPattern")}>
          <span {...settingHintProps(t("cookieCutter.stampPattern"), t(patternHintKey))}>{t("cookieCutter.stampPattern")}</span>
          <div className="shell-opening-options">
            {STAMP_PATTERNS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={settings.stampPattern === option}
                className={settings.stampPattern === option ? "active" : ""}
                disabled={busy}
                onClick={() => onChange({ stampPattern: option })}
              >
                {t(`cookieCutter.stampPattern.${option}`)}
              </button>
            ))}
          </div>
          <span className="shell-openings-summary">{t(patternHintKey)}</span>
        </div>

        <label className="edge-modifier-field offset-copy">
          <input type="checkbox" checked={settings.stampHandle} disabled={busy} onChange={(event) => onChange({ stampHandle: event.target.checked })} />
          <span {...settingHintProps(t("cookieCutter.stampHandle"), t("cookieCutter.stampHandleHint"))}>{t("cookieCutter.stampHandle")}</span>
        </label>

        {settings.stampHandle ? (
          <EdgeModifierSlider
            label={t("cookieCutter.stampPocketFit")}
            hint={t("cookieCutter.stampPocketFitHint")}
            value={settings.stampPocketFit}
            min={0}
            max={0.5}
            step={0.05}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onChange({ stampPocketFit: value })}
          />
        ) : null}
      </>) : null}

      <EdgeModifierSlider
        label={t("cookieCutter.fillet")}
        hint={t("cookieCutter.filletHint")}
        value={settings.fillet}
        min={0}
        max={3}
        step={0.1}
        workspace={workspace}
        length
        disabled={busy}
        onChange={(value) => onChange({ fillet: value })}
      />
      <span className="shell-openings-summary">{t("cookieCutter.filletHint")}</span>

      {settings.support !== "stamp" ? (<>
        <EdgeModifierSlider
          label={t("cookieCutter.imprint")}
          hint={t("cookieCutter.imprintHint")}
          value={settings.imprint}
          min={0}
          max={12}
          step={0.5}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onChange({ imprint: value })}
        />
        <span className="shell-openings-summary">{t("cookieCutter.imprintHint")}</span>
      </>) : null}

      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={settings.mirror} disabled={busy} onChange={(event) => onChange({ mirror: event.target.checked })} />
        <span {...settingHintProps(t("cookieCutter.mirror"), t("cookieCutter.mirrorHint"))}>{t("cookieCutter.mirror")}</span>
      </label>

      {error ? <div className="edge-modifier-error" role="alert">{error}</div> : null}
      <div className="edge-modifier-footer">
        <button type="button" className="secondary" onClick={onCancel}>{t("common.cancel")}</button>
        <button type="button" className="primary" disabled={busy} onClick={onApply}>
          {busy ? <LoaderCircle className="edge-modifier-spinner" size={17} /> : <Check size={17} />}
          {busy ? t("cookieCutter.working") : t("cookieCutter.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
