"use client";

import { useEffect, useState } from "react";
import { LANGUAGE_NAMES, LANGUAGE_NOT_LOADED_EVENT, isLanguage, t, type Language } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";

/**
 * Says that a language could not be fetched and the one in use stays. The offline copy holds only the languages used
 * on this computer (lib/offlineLanguages.ts), so another one chosen without a connection is not there. At the left,
 * so the offer to reload after an update can stand beside it.
 */
export function LanguageNotLoadedNotice() {
  const language = useLanguage();
  const [missing, setMissing] = useState<Language | null>(null);
  useEffect(() => {
    const onMissing = (event: Event) => {
      const code = (event as CustomEvent<unknown>).detail;
      if (typeof code === "string" && isLanguage(code)) setMissing(code);
    };
    window.addEventListener(LANGUAGE_NOT_LOADED_EVENT, onMissing);
    return () => window.removeEventListener(LANGUAGE_NOT_LOADED_EVENT, onMissing);
  }, []);
  // Another language was chosen since and is there: the message is out of date.
  useEffect(() => setMissing(null), [language]);
  if (!missing) return null;
  return (
    <div className="new-version-notice lazy-panel-failed" role="alert">
      <p>{t("common.languageNotLoaded", { language: LANGUAGE_NAMES[missing] })}</p>
      <div className="new-version-notice-actions">
        <button type="button" className="primary" onClick={() => setMissing(null)}>{t("offlineReady.ok")}</button>
      </div>
    </div>
  );
}
