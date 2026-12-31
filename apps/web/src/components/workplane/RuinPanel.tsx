"use client";

import { Check, Dices, LoaderCircle, X } from "lucide-react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import type { RuinSettings } from "@/lib/brickRuin";
import { t, tPlural } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { useLanguage } from "@/lib/useLanguage";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

/** Ruin (Discussion #3107): the loose bricks another shape covers come off a wall, and the wall breaks along with them. */
export function RuinPanel({ houseName, shapeName, houseColor, shapeColor, settings, fallen, workspace, working, busy, error, onChange, onApply, onCancel }: {
  houseName: string;
  shapeName: string;
  houseColor?: string;
  shapeColor?: string;
  settings: RuinSettings;
  /** How many bricks fall in the preview; null while there is none. */
  fallen: number | null;
  workspace: WorkplaneWorkspaceSettings;
  /** The preview is being worked out. */
  working: boolean;
  busy: boolean;
  error: string | null;
  onChange: (patch: Partial<RuinSettings>) => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const title = t("ruin.title");
  const role = (label: string, name: string, color?: string) => (
    <span className="tool-role-row">
      <span className="outliner-swatch" style={color ? { backgroundColor: color } : undefined} aria-hidden="true" />
      <span>{label}: <strong>{name}</strong></span>
    </span>
  );
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel offset-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span role="status">{working ? t("ruin.working") : fallen === null ? t("ruin.subtitle") : tPlural(fallen, "ruin.fallenOne", "ruin.fallenMany")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="ruin" />
          <button type="button" aria-label={t("ruin.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-field tool-roles">
        {role(t("ruin.house"), houseName, houseColor)}
        {role(t("ruin.shape"), shapeName, shapeColor)}
      </div>
      <span className="shell-openings-summary">{t("ruin.help")}</span>

      <EdgeModifierSlider
        label={t("ruin.ragged")}
        hint={t("ruin.raggedHint")}
        value={Math.round(settings.ragged * 100)}
        min={0}
        max={100}
        step={1}
        unit="%"
        workspace={workspace}
        disabled={busy}
        onChange={(value) => onChange({ ragged: value / 100 })}
      />
      <EdgeModifierSlider
        label={t("ruin.rough")}
        hint={t("ruin.roughHint")}
        value={Math.round(settings.rough * 100)}
        min={0}
        max={100}
        step={1}
        unit="%"
        workspace={workspace}
        disabled={busy}
        onChange={(value) => onChange({ rough: value / 100 })}
      />
      <div className="edge-modifier-quick-actions">
        <button type="button" disabled={busy} title={t("ruin.anotherHint")} onClick={() => onChange({ seed: settings.seed + 1 })}>
          <Dices size={16} /> {t("ruin.another")}
        </button>
      </div>
      <label className="edge-modifier-check" title={t("ruin.wallHint")}>
        <input type="checkbox" checked={settings.wall} disabled={busy} onChange={(event) => onChange({ wall: event.currentTarget.checked })} />
        <span {...settingHintProps(t("ruin.wall"), t("ruin.wallHint"))}>{t("ruin.wall")}</span>
      </label>

      {error ? <div className="edge-modifier-error" role="alert">{error}</div> : null}
      <div className="edge-modifier-footer">
        <button type="button" className="secondary" onClick={onCancel}>{t("common.cancel")}</button>
        <button type="button" className="primary" disabled={busy || working || fallen === null} onClick={onApply}>
          {busy ? <LoaderCircle className="edge-modifier-spinner" size={17} /> : <Check size={17} />}
          {busy ? t("ruin.working") : t("ruin.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
