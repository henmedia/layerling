"use client";

import { t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { SPOT_CORNERS, type SpotCorner } from "@/lib/threadInsertGeometry";
import { useLanguage } from "@/lib/useLanguage";

/**
 * Under the spot's X and Y of the thread insert, the magnet pocket and the drilling jig: the corner of the face they are
 * measured from (Discussion #2520). One in each of the four corners is an arrangement (SpotPatternFields).
 */
export function SpotCornerFields({
  corner,
  busy,
  onCorner,
}: {
  corner: SpotCorner;
  busy: boolean;
  onCorner: (corner: SpotCorner) => void;
}) {
  useLanguage();
  return (
    <label className="edge-modifier-field">
      <span {...settingHintProps(t("threadInsert.corner"), t("threadInsert.cornerHint"))}>{t("threadInsert.corner")}</span>
      <select value={corner} disabled={busy} onChange={(event) => onCorner(event.target.value as SpotCorner)}>
        {SPOT_CORNERS.map((name) => (
          <option key={name} value={name}>{t(`threadInsert.corner.${name}`)}</option>
        ))}
      </select>
    </label>
  );
}
