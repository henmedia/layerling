"use client";

import { useCallback, useEffect, useState } from "react";
import { chosenLanguage, detectLanguage, getLanguage, type Language } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { compareVersions, lastSeenVersion, latestWhatsNew, loadedWhatsNewEntries, loadWhatsNew, whatsNewSince, type WhatsNewEntry } from "@/lib/whatsNew";

const LAST_SEEN_KEY = "layerling.lastSeenVersion";
const PROJECTS_KEY = "layerling.projects";

/** Asks the start page to show the list again; the footer link sends it. */
export const SHOW_WHATS_NEW_EVENT = "layerling:show-whats-new";

export type WhatsNewView = {
  entries: WhatsNewEntry[];
  /** The version this browser last saw, or null when the list was opened by hand. */
  from: string | null;
};

/**
 * The language the list is fetched in. On the first visit the start page's effects run while the detected language is
 * still being fetched (every language but English is a file of its own), so `getLanguage()` still says English: asking
 * for that would fetch en.json and then, when the card draws in German, de.json too (Antigravity round 32).
 */
function whatsNewLanguage(): Language {
  const language = getLanguage();
  // English chosen by hand is English, also where the browser stores nothing (Antigravity round 33).
  return language === "en" && chosenLanguage() !== "en" ? detectLanguage() : language;
}

const NO_ENTRIES: readonly WhatsNewEntry[] = [];

export type WhatsNewEntries = { all: readonly WhatsNewEntry[]; status: "loading" | "ready" | "failed" };

/**
 * Every entry once loadWhatsNew has fetched them, at once when that happened before; none while they come (a moment, the
 * first time) or when they could not be fetched, which `status` tells apart.
 */
export function useWhatsNewEntries(): WhatsNewEntries {
  // In the interface language: each language is fetched on its own (with English for the cards it has not written),
  // and changing the language fetches that one.
  const language = useLanguage();
  const [state, setState] = useState<WhatsNewEntries & { language: string }>(() => {
    const loaded = loadedWhatsNewEntries(language);
    return loaded ? { all: loaded, status: "ready", language } : { all: NO_ENTRIES, status: "loading", language };
  });
  const ready = state.status === "ready" && state.language === language;
  useEffect(() => {
    if (ready) return;
    let live = true;
    void loadWhatsNew(language).then(() => {
      const loaded = loadedWhatsNewEntries(language);
      if (live) setState(loaded ? { all: loaded, status: "ready", language } : { all: NO_ENTRIES, status: "failed", language });
    });
    return () => {
      live = false;
    };
  }, [ready, language]);
  // While another language comes, the list stays in the one it had.
  return { all: state.all, status: state.status === "failed" && state.language !== language ? "loading" : state.status };
}

function readLastSeen() {
  try {
    return window.localStorage.getItem(LAST_SEEN_KEY);
  } catch {
    return null;
  }
}

function rememberVersion(version: string) {
  try {
    window.localStorage.setItem(LAST_SEEN_KEY, version);
  } catch {
    // Without storage the list comes back with the next visit, which is harmless.
  }
}

function hasStoredDesigns() {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(PROJECTS_KEY) ?? "[]");
    return Array.isArray(parsed) && parsed.length > 0;
  } catch {
    return false;
  }
}

/**
 * What came with the versions since this browser last looked. The last version
 * seen is kept in the browser: a first-time visitor is told nothing and only
 * has the current version remembered, a returning one gets the list until they
 * close it. Opened by hand it lists the latest versions instead.
 */
export function useWhatsNew(current: string) {
  const [view, setView] = useState<WhatsNewView | null>(null);

  useEffect(() => {
    const seen = lastSeenVersion(readLastSeen(), hasStoredDesigns());
    if (seen === null) {
      rememberVersion(current);
      return;
    }
    if (compareVersions(seen, current) >= 0) return;
    let live = true;
    void loadWhatsNew(whatsNewLanguage()).then((all) => {
      if (!live) return;
      const entries = whatsNewSince(seen, current, all);
      // No entries also when the list could not be fetched: then nothing is remembered, so it comes next time.
      if (entries.length > 0) setView({ entries, from: seen });
      else if (all.length > 0) rememberVersion(current);
    });
    return () => {
      live = false;
    };
  }, [current]);

  useEffect(() => {
    let live = true;
    const showAgain = () => {
      void loadWhatsNew(whatsNewLanguage()).then((all) => {
        // Only an effect that is still there takes the mark off: one cleaned up while loading leaves it for the next.
        if (live && window.location.hash === "#whats-new") {
          window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
        }
        const entries = latestWhatsNew(current, all);
        if (live && entries.length > 0) setView((previous) => previous ?? { entries, from: null });
      });
    };
    window.addEventListener(SHOW_WHATS_NEW_EVENT, showAgain);
    // The guide's footer links here with #whats-new; an installed app may bring an open start page to that address.
    const showForAddress = () => {
      if (window.location.hash === "#whats-new") showAgain();
    };
    window.addEventListener("hashchange", showForAddress);
    showForAddress();
    return () => {
      live = false;
      window.removeEventListener(SHOW_WHATS_NEW_EVENT, showAgain);
      window.removeEventListener("hashchange", showForAddress);
    };
  }, [current]);

  const dismiss = useCallback(() => {
    const seen = readLastSeen();
    if (!seen || compareVersions(seen, current) < 0) rememberVersion(current);
    setView(null);
  }, [current]);

  return { view, dismiss };
}
