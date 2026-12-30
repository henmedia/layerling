"use client";

import { t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { SPOT_CORNERS, type SpotCorner } from "@/lib/threadInsertGeometry";
import { useLanguage } from "@/lib/useLanguage";

/**
 * Under the spot's X and Y of the thread insert and the magnet pocket tool: the corner of the face they are measured
 * from, and one spot in each of the four corners at the same distances (Discussion #2520).
 */
export function SpotCornerFields({
  corner,
  allCorners,
  problem,
  busy,
  onCorner,
  onAllCorners,
}: {
  corner: SpotCorner;
  allCorners: boolean;
  /** Why the four spots cannot all be made: one does not fit, or they would run into each other. */
  problem: "blocked" | "close" | null;
  busy: boolean;
  onCorner: (corner: SpotCorner) => void;
  onAllCorners: (on: boolean) => void;
}) {
  useLanguage();
  return (
    <>
      <label className="edge-modifier-field">
        <span {...settingHintProps(t("threadInsert.corner"), t("threadInsert.cornerHint"))}>{t("threadInsert.corner")}</span>
        <select value={corner} disabled={busy} onChange={(event) => onCorner(event.target.value as SpotCorner)}>
          {SPOT_CORNERS.map((name) => (
            <option key={name} value={name}>{t(`threadInsert.corner.${name}`)}</option>
          ))}
        </select>
      </label>
      <label className="edge-modifier-check" title={t("threadInsert.allCornersHint")}>
        <input type="checkbox" checked={allCorners} disabled={busy} onChange={(event) => onAllCorners(event.currentTarget.checked)} />
        <span {...settingHintProps(t("threadInsert.allCorners"), t("threadInsert.allCornersHint"))}>{t("threadInsert.allCorners")}</span>
      </label>
      {allCorners && problem ? (
        <div className="edge-modifier-target">
          <span role="alert">{t(problem === "close" ? "threadInsert.cornersClose" : "threadInsert.cornersBlocked")}</span>
        </div>
      ) : null}
    </>
  );
}
