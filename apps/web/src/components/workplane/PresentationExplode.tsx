"use client";

import { useId, useSyncExternalStore } from "react";
import { UnfoldVertical } from "lucide-react";
import { PresentationWindow } from "@/components/workplane/PresentationWindow";
import { EXPLODED_MOST, getExplodedView, setExplodedView, subscribeToExplodedView, TOGETHER } from "@/lib/explodedView";
import { t } from "@/lib/i18n";

const DIRECTIONS = [
  { direction: "all", name: "viewMode.explodeAll", short: null },
  { direction: "x", name: "camera.sectionAxisX", short: "X" },
  { direction: "y", name: "camera.sectionAxisY", short: "Y" },
  { direction: "z", name: "camera.sectionAxisZ", short: "Z" },
] as const;

/** "Explode" beside the presentation's turntable (Discussion #3129): a slider that pulls the parts apart, for the picture only. */
export function PresentationExplode({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { percent, direction, still } = useSyncExternalStore(subscribeToExplodedView, getExplodedView, () => TOGETHER);
  const sliderId = useId();
  const shown = `${Math.round(percent)} %`;
  return (
    <PresentationWindow
      open={open}
      onOpenChange={onOpenChange}
      active={percent > 0}
      label={t("viewMode.explode")}
      hint={t("viewMode.explodeHint")}
      icon={<UnfoldVertical size={16} strokeWidth={2.2} aria-hidden="true" />}
      className="view-mode-text-menu"
      footer={(
        <div className="view-mode-text-row view-mode-explode-directions" role="group" aria-label={t("viewMode.explodeDirection")}>
          {DIRECTIONS.map(({ direction: way, name, short }) => (
            <button key={way} type="button" title={t(name)} aria-label={t(name)} aria-pressed={direction === way} onClick={() => setExplodedView({ direction: way })}>
              {short ?? t(name)}
            </button>
          ))}
        </div>
      )}
    >
      <div className="view-mode-explode-amount">
        <label htmlFor={sliderId}>{t("viewMode.explode")}</label>
        <output htmlFor={sliderId}>{shown}</output>
        <input
          id={sliderId}
          type="range"
          min={0}
          max={EXPLODED_MOST}
          step={1}
          value={percent}
          aria-valuetext={shown}
          onChange={(event) => setExplodedView({ percent: event.currentTarget.valueAsNumber })}
        />
      </div>
      <p className="view-mode-explode-note" role="status" hidden={!still}>{still ? t("viewMode.explodeStill") : ""}</p>
    </PresentationWindow>
  );
}
