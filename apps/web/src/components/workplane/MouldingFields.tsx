"use client";

import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { GUTTER_PIPES, GUTTER_SHAPES, gutterLimits, normalizeGutter, type GutterSettings } from "@/lib/gutter";
import { t } from "@/lib/i18n";
import { MOULDING_PROFILES, mouldingProfile, mouldingProfilePoints, type MouldingProfileId } from "@/lib/mouldingProfile";
import { MOULDING_SIZE, type MouldingSettings } from "@/lib/mouldingSettings";
import { displayShapeName } from "@/lib/shapeCatalog";
import { settingHintProps } from "@/lib/settingHelpCard";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/** The profile seen from its end: the wall on the left, the edge at the top. */
function ProfilePicture({ id }: { id: MouldingProfileId | "gutter" }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path d="M5 3v19" stroke="currentColor" strokeWidth="1.5" opacity="0.5" />
      {id === "gutter"
        ? <path d="M6 7h2.5a5.5 5.5 0 0 0 11 0H22a8 8 0 0 1-16 0z" fill="currentColor" />
        : <polygon points={mouldingProfilePoints(mouldingProfile(id, 14, 18)).map(([p, q]) => `${(p + 6).toFixed(2)},${(q + 3).toFixed(2)}`).join(" ")} fill="currentColor" />}
    </svg>
  );
}

/** The sizes of a roof gutter and what stands under it (Discussion #3130). */
function GutterFields({ gutter, missingPipes, workspace, disabled, onChange }: {
  gutter: GutterSettings;
  missingPipes: number;
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onChange: (gutter: GutterSettings) => void;
}) {
  const limits = gutterLimits(gutter);
  const change = (patch: Partial<GutterSettings>) => onChange(normalizeGutter({ ...gutter, ...patch }));
  const size = (key: "width" | "height" | "wall" | "pipe", label: string) => (
    <EdgeModifierSlider
      key={key}
      label={label}
      value={gutter[key]}
      min={limits[key].min}
      max={limits[key].max}
      step={0.001}
      coarse={{ step: 0.1, max: 20 }}
      workspace={workspace}
      length
      disabled={disabled}
      onChange={(value) => change({ [key]: value })}
    />
  );
  return (
    <>
      <label className="edge-modifier-field">
        <span>{t("moulding.gutterShape")}</span>
        <select value={gutter.shape} disabled={disabled} onChange={(event) => change({ shape: event.currentTarget.value as GutterSettings["shape"] })}>
          {GUTTER_SHAPES.map((shape) => <option key={shape} value={shape}>{t(`moulding.gutterShape.${shape}`)}</option>)}
        </select>
      </label>
      {size("width", t("moulding.width"))}
      {gutter.shape === "box" ? size("height", t("moulding.height")) : null}
      {size("wall", t("moulding.wall"))}
      <label className="edge-modifier-field" title={t("moulding.pipesHint")}>
        <span {...settingHintProps(t("moulding.pipe"), t("moulding.pipesHint"))}>{t("moulding.pipe")}</span>
        <select value={gutter.pipes} disabled={disabled} onChange={(event) => change({ pipes: event.currentTarget.value as GutterSettings["pipes"] })}>
          {GUTTER_PIPES.map((pipes) => <option key={pipes} value={pipes}>{t(`moulding.pipes.${pipes}`)}</option>)}
        </select>
      </label>
      {gutter.pipes === "none" ? null : (
        <>
          {missingPipes ? <p className="edge-modifier-note" role="note">{t("status.gutterNoWall", { count: missingPipes })}</p> : null}
          {size("pipe", t("moulding.pipeSize"))}
          {([["hollow", "moulding.pipeHollow"], ["brackets", "moulding.pipeBrackets"]] as const).map(([key, label]) => (
            <label key={key} className="edge-modifier-check">
              <input type="checkbox" checked={gutter[key]} disabled={disabled} onChange={(event) => change({ [key]: event.currentTarget.checked })} />
              <span>{t(label)}</span>
            </label>
          ))}
        </>
      )}
    </>
  );
}

/** What a moulding is set to, in the edge panel (Discussion #3106). */
export function MouldingFields({ settings, sketches, workspace, disabled, missingPipes = 0, onChange }: {
  settings: MouldingSettings;
  /** The bodies whose sketch can be the profile. */
  sketches: WorkplaneShape[];
  workspace: WorkplaneWorkspaceSettings;
  disabled: boolean;
  /** Downpipes the last preview left out, as no wall is there for them. */
  missingPipes?: number;
  onChange: (patch: Partial<MouldingSettings>) => void;
}) {
  return (
    <>
      <div className="edge-modifier-field moulding-profiles" role="radiogroup" aria-label={t("moulding.profile")}>
        <span>{t("moulding.profile")}</span>
        <div className="moulding-profile-options">
          {([...MOULDING_PROFILES, "gutter"] as const).map((id) => (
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
      {settings.profile === "gutter" ? (
        <GutterFields gutter={normalizeGutter(settings.gutter)} missingPipes={missingPipes} workspace={workspace} disabled={disabled} onChange={(gutter) => onChange({ gutter })} />
      ) : (
        <>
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
      )}
    </>
  );
}
