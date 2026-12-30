"use client";

import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { t } from "@/lib/i18n";
import { MOULDING_PROFILES, mouldingProfile, mouldingProfilePoints, type MouldingProfileId } from "@/lib/mouldingProfile";
import { MOULDING_SIZE, type MouldingSettings } from "@/lib/mouldingSettings";
import { displayShapeName } from "@/lib/shapeCatalog";
import { settingHintProps } from "@/lib/settingHelpCard";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/** The profile seen from its end: the wall on the left, the edge at the top. */
function ProfilePicture({ id }: { id: MouldingProfileId }) {
  const outline = mouldingProfilePoints(mouldingProfile(id, 14, 18)).map(([p, q]) => `${(p + 6).toFixed(2)},${(q + 3).toFixed(2)}`).join(" ");
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path d="M5 3v19" stroke="currentColor" strokeWidth="1.5" opacity="0.5" />
      <polygon points={outline} fill="currentColor" />
    </svg>
  );
}

/** What a moulding is set to, in the edge panel (Discussion #3106). */
export function MouldingFields({ settings, sketches, workspace, disabled, onChange }: {
  settings: MouldingSettings;
  /** The bodies whose sketch can be the profile. */
  sketches: WorkplaneShape[];
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onChange: (patch: Partial<MouldingSettings>) => void;
}) {
  return (
    <>
      <div className="edge-modifier-field moulding-profiles" role="radiogroup" aria-label={t("moulding.profile")}>
        <span>{t("moulding.profile")}</span>
        <div className="moulding-profile-options">
          {MOULDING_PROFILES.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={settings.profile === id}
              className={settings.profile === id ? "active" : ""}
              disabled={disabled}
              onClick={() => onChange({ profile: id })}
            >
              <ProfilePicture id={id} />
              <span>{t(`moulding.profile.${id}`)}</span>
            </button>
          ))}
        </div>
      </div>
      <label className="edge-modifier-field" title={t("moulding.sketchHint")}>
        <span {...settingHintProps(t("moulding.sketch"), t("moulding.sketchHint"))}>{t("moulding.sketch")}</span>
        <select
          value={settings.profile === "sketch" ? settings.sketchId ?? "" : ""}
          disabled={disabled || sketches.length === 0}
          onChange={(event) => {
            const sketchId = event.currentTarget.value;
            onChange(sketchId ? { profile: "sketch", sketchId } : { profile: "ogee", sketchId: null });
          }}
        >
          <option value="">{t(sketches.length ? "moulding.sketchNone" : "moulding.sketchMissing")}</option>
          {sketches.map((shape) => <option key={shape.id} value={shape.id}>{displayShapeName(shape)}</option>)}
        </select>
      </label>
      {settings.profile === "sketch" ? <p className="edge-modifier-note" role="note">{t("moulding.sketchHint")}</p> : null}
      {(["width", "height"] as const).map((key) => (
        <EdgeModifierSlider
          key={key}
          label={t(`moulding.${key}`)}
          value={settings[key]}
          min={MOULDING_SIZE.min}
          max={MOULDING_SIZE.max}
          step={0.001}
          coarse={{ step: 0.1, max: 20 }}
          workspace={workspace}
          length
          disabled={disabled}
          onChange={(value) => onChange({ [key]: value })}
        />
      ))}
      <label className="edge-modifier-check" title={t("moulding.otherFaceHint")}>
        <input type="checkbox" checked={settings.otherFace} disabled={disabled} onChange={(event) => onChange({ otherFace: event.currentTarget.checked })} />
        <span {...settingHintProps(t("moulding.otherFace"), t("moulding.otherFaceHint"))}>{t("moulding.otherFace")}</span>
      </label>
    </>
  );
}
