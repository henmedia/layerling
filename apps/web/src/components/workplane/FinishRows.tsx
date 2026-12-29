"use client";

import type { CSSProperties } from "react";
import { t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { FINISH_PRESETS, SHAPE_FINISHES, matchingFinishPreset, shapeFinish, type ShapeFinish } from "@/lib/shapeFinish";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The material look at the bottom of the colour card (Discussion #1529): the finish on its own (keeping the colour),
 * and ready materials that set a finish and a colour together. Display only, as the hint under it says.
 */
export function FinishRows({
  shape,
  disabled,
  onFinish,
  onPreset,
}: {
  shape: Pick<WorkplaneShape, "finish" | "hole" | "color">;
  disabled: boolean;
  onFinish: (finish: ShapeFinish | undefined) => void;
  onPreset: (finish: ShapeFinish, color: string) => void;
}) {
  const current = shapeFinish(shape);
  const preset = matchingFinishPreset(shape);
  return (
    <div className="color-recent finish-rows" data-testid="finish-rows">
      <span className="color-recent-label" {...settingHintProps(t("inspector.finish"), t("inspector.finishHint"))}>{t("inspector.finish")}</span>
      <div className="finish-choices" role="group" aria-label={t("inspector.finish")}>
        {[undefined, ...SHAPE_FINISHES].map((finish) => (
          <button
            key={finish ?? "standard"}
            type="button"
            className="finish-choice"
            data-finish={finish ?? "standard"}
            aria-pressed={current === finish}
            disabled={disabled}
            onClick={() => onFinish(finish)}
          >
            {t(finish ? `finish.${finish}` : "finish.standard")}
          </button>
        ))}
      </div>
      <div className="finish-presets" role="group" aria-label={t("inspector.finishPresets")}>
        {FINISH_PRESETS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className={preset?.id === entry.id ? "finish-preset selected" : "finish-preset"}
            data-finish={entry.finish}
            data-preset={entry.id}
            style={{ "--shape-swatch": entry.color } as CSSProperties}
            title={t(`finishPreset.${entry.id}`)}
            aria-pressed={preset?.id === entry.id}
            disabled={disabled}
            onClick={() => onPreset(entry.finish, entry.color)}
          >
            <span className="finish-preset-swatch" aria-hidden="true" />
            <span>{t(`finishPreset.${entry.id}`)}</span>
          </button>
        ))}
      </div>
      <small className="finish-hint">{t("inspector.finishHint")}</small>
    </div>
  );
}
