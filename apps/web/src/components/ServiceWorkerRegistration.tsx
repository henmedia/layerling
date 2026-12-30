"use client";

import { useEffect, useState } from "react";
import { detectLanguage, getRequestedLanguage, t } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { offlineAvailable } from "@/lib/offlineSupport";
import { LANGUAGES_SIGNAL, noteLanguageInUse } from "@/lib/offlineLanguages";
import { registerAndWatchOfflineReady } from "@/lib/offlineReady";

/** How long the "works offline now" card stays before it goes by itself. */
const OFFLINE_READY_VISIBLE_MS = 20000;

/**
 * Registers the service worker that keeps layerling on the visitor's computer
 * for offline use. It exists only in the static export (scripts/
 * generate-service-worker.mjs writes it), and browsers only allow one on
 * https or localhost - a plain-http address such as the home server simply
 * runs without it, as before. The first time the offline copy is complete, a
 * small card says so (Discussion #139).
 */
export function ServiceWorkerRegistration() {
  const language = useLanguage();
  const [readyShown, setReadyShown] = useState(false);
  useEffect(() => {
    if (!offlineAvailable()) return;
    let alive = true;
    // The language first: the service worker stores only those written down.
    void noteLanguageInUse(detectLanguage()).then(() => registerAndWatchOfflineReady(navigator.serviceWorker, () => {
      if (alive) setReadyShown(true);
    }));
    return () => {
      alive = false;
    };
  }, []);
  // At each start and after each choice: what the offline copy lacks of the languages in use is fetched.
  useEffect(() => {
    if (!offlineAvailable()) return;
    void noteLanguageInUse(getRequestedLanguage())
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => registration.active?.postMessage({ type: LANGUAGES_SIGNAL }))
      .catch(() => undefined);
  }, [language]);
  useEffect(() => {
    if (!readyShown) return;
    const timer = window.setTimeout(() => setReadyShown(false), OFFLINE_READY_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [readyShown]);
  if (!readyShown) return null;
  return (
    <div className="new-version-notice offline-ready-notice" role="status" aria-labelledby="offline-ready-title" aria-describedby="offline-ready-body">
      <strong id="offline-ready-title">{t("offlineReady.title")}</strong>
      <p id="offline-ready-body">{t("offlineReady.body")}</p>
      <div className="new-version-notice-actions">
        <button type="button" className="primary" onClick={() => setReadyShown(false)}>{t("offlineReady.ok")}</button>
      </div>
    </div>
  );
}
