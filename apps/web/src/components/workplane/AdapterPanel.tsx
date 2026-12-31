"use client";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { Check, LoaderCircle, MousePointerClick, X } from "lucide-react";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { ADAPTER_INSIDES, ADAPTER_LIMITS, ADAPTER_SIDES, type AdapterOptions, type AdapterSide, type AdapterSideChoice } from "@/lib/adapterOptions";
import { t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { useLanguage } from "@/lib/useLanguage";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

/**
 * Adapter: which side of each of the two bodies it goes to, what it is like inside and how its walls run. The preview in the
 * viewport shows it as it would come out; `found` are the sides taken where they are left to it. While `picking`, a click on
 * either body in the viewport sets its side, as its list does.
 */
export function AdapterPanel({
  names,
  settings,
  found,
  picking,
  workspace,
  busy,
  error,
  onChange,
  onPicking,
  onApply,
  onCancel,
}: {
  names: readonly [string, string];
  settings: AdapterOptions;
  found: readonly [AdapterSide, AdapterSide] | null;
  picking: boolean;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  error: string | null;
  onChange: (patch: Partial<AdapterOptions>) => void;
  onPicking: (picking: boolean) => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const title = t("editor.tool.adapter");
  // Two boxes both called "Box" need telling apart in the two lists.
  const labels = names[0] === names[1] ? [`${names[0]} 1`, `${names[1]} 2`] : names;
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel offset-panel adapter-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("adapter.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink chapter="solids" section="intersection" />
          <button type="button" aria-label={t("adapter.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{labels.join(", ")}</strong>
        <span>{t("adapter.help")}</span>
      </div>

      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("adapter.inside")}>
        <span {...settingHintProps(t("adapter.inside"), t(`adapter.insideHint.${settings.inside}`))}>{t("adapter.inside")}</span>
        <div className="shell-opening-options">
          {ADAPTER_INSIDES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={settings.inside === option}
              className={settings.inside === option ? "active" : ""}
              disabled={busy}
              onClick={() => onChange({ inside: option })}
            >
              {t(`adapter.inside.${option}`)}
            </button>
          ))}
        </div>
        <span className="shell-openings-summary">{t(`adapter.insideHint.${settings.inside}`)}</span>
      </div>

      {settings.inside !== "solid" ? (
        <EdgeModifierSlider
          label={t("adapter.wall")}
          hint={t("adapter.wallHint")}
          picture="wall-thickness"
          value={settings.wall}
          min={ADAPTER_LIMITS.wall.min}
          max={ADAPTER_LIMITS.wall.max}
          step={0.1}
          coarse={{ step: 0.5, max: 10 }}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onChange({ wall: value })}
        />
      ) : null}

      <EdgeModifierSlider
        label={t("adapter.smooth")}
        hint={t("adapter.smoothHint")}
        value={settings.smooth}
        min={ADAPTER_LIMITS.smooth.min}
        max={ADAPTER_LIMITS.smooth.max}
        step={5}
        workspace={workspace}
        disabled={busy}
        onChange={(value) => onChange({ smooth: value })}
      />

      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={settings.keepSize} disabled={busy} onChange={(event) => onChange({ keepSize: event.currentTarget.checked })} />
        <span {...settingHintProps(t("adapter.keepSize"), t("adapter.keepSizeHint"))}>{t("adapter.keepSize")}</span>
      </label>
      <span className="shell-openings-summary">{t("adapter.keepSizeHint")}</span>

      <EdgeModifierSlider
        label={t("adapter.reach")}
        hint={t("adapter.reachHint")}
        value={settings.reach}
        min={ADAPTER_LIMITS.reach.min}
        max={ADAPTER_LIMITS.reach.max}
        step={0.1}
        coarse={{ step: 0.5, max: 20 }}
        workspace={workspace}
        length
        disabled={busy}
        onChange={(value) => onChange({ reach: value })}
      />
      <span className="shell-openings-summary">{t("adapter.reachHint")}</span>

      <div className="edge-modifier-field shell-openings adapter-pick">
        <div className="shell-opening-options">
          <button type="button" className={picking ? "active" : ""} aria-pressed={picking} disabled={busy} onClick={() => onPicking(!picking)}>
            <MousePointerClick size={16} aria-hidden="true" />{t("adapter.pick")}
          </button>
        </div>
        {picking ? <span className="cable-channel-picking" role="status">{t("adapter.pickNow")}</span> : null}
      </div>

      {(["sideA", "sideB"] as const).map((key, index) => (
        <label key={key} className="edge-modifier-field">
          <span {...settingHintProps(t("adapter.side", { name: labels[index] }), t("adapter.sideHint"))}>{t("adapter.side", { name: labels[index] })}</span>
          <select value={settings[key]} disabled={busy} onChange={(event) => onChange({ [key]: event.currentTarget.value as AdapterSideChoice })}>
            <option value="auto">
              {found && settings[key] === "auto" ? t("adapter.side.autoFound", { side: t(`adapter.side.${found[index]}`) }) : t("adapter.side.auto")}
            </option>
            {ADAPTER_SIDES.map((side) => <option key={side} value={side}>{t(`adapter.side.${side}`)}</option>)}
          </select>
        </label>
      ))}

      {error ? <div className="edge-modifier-error" role="alert">{error}</div> : null}
      <div className="edge-modifier-footer">
        <button type="button" className="secondary" onClick={onCancel}>{t("common.cancel")}</button>
        <button type="button" className="primary" disabled={busy} onClick={onApply}>
          {busy ? <LoaderCircle className="edge-modifier-spinner" size={17} /> : <Check size={17} />}
          {busy ? t("adapter.working") : t("adapter.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
