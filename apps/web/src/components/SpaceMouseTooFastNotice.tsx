"use client";

import { useSyncExternalStore } from "react";
import { t } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { closeSpaceMouseTooFast, onSpaceMouseTooFastChange, spaceMouseTooFastShown } from "@/lib/spaceMouseTooFast";

/** Says that 3DxWare moves the view too fast, and which of its settings to change (#2257). */
export function SpaceMouseTooFastNotice() {
  useLanguage();
  const shown = useSyncExternalStore(onSpaceMouseTooFastChange, spaceMouseTooFastShown, () => false);
  if (!shown) return null;
  return (
    <div className="new-version-notice space-mouse-too-fast-notice" role="status" aria-labelledby="space-mouse-too-fast-title" aria-describedby="space-mouse-too-fast-body">
      <strong id="space-mouse-too-fast-title">{t("spaceMouseTooFast.title")}</strong>
      <p id="space-mouse-too-fast-body">{t("spaceMouseTooFast.body")}</p>
      <div className="new-version-notice-actions">
        <button type="button" className="secondary" onClick={() => closeSpaceMouseTooFast(true)}>{t("status.bedOverhangOff")}</button>
        <button type="button" className="primary" onClick={() => closeSpaceMouseTooFast()}>{t("offlineReady.ok")}</button>
      </div>
    </div>
  );
}
