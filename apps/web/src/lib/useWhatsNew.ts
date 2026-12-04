"use client";

import { useCallback, useEffect, useState } from "react";
import { compareVersions, lastSeenVersion, latestWhatsNew, loadWhatsNew, whatsNewSince, type WhatsNewEntry } from "@/lib/whatsNew";

const LAST_SEEN_KEY = "layerling.lastSeenVersion";
const PROJECTS_KEY = "layerling.projects";

/** Asks the start page to show the list again; the footer link sends it. */
export const SHOW_WHATS_NEW_EVENT = "layerling:show-whats-new";

export type WhatsNewView = {
  entries: WhatsNewEntry[];
  /** The version this browser last saw, or null when the list was opened by hand. */
  from: string | null;
};

const NO_ENTRIES: readonly WhatsNewEntry[] = [];

/** Every entry once loadWhatsNew has fetched them, none until then (a moment, the first time). */
export function useWhatsNewEntries() {
  const [all, setAll] = useState(NO_ENTRIES);
  useEffect(() => {
    let live = true;
    void loadWhatsNew().then((loaded) => {
      if (live) setAll(loaded);
    });
    return () => {
      live = false;
    };
  }, []);
  return all;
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
    void loadWhatsNew().then((all) => {
      if (!live) return;
      const entries = whatsNewSince(seen, current, all);
      // No entries also when the list could not be fetched: then nothing is remembered, so it comes next time.
      if (entries.length > 0) setView((previous) => previous ?? { entries, from: seen });
      else if (all.length > 0) rememberVersion(current);
    });
    return () => {
      live = false;
    };
  }, [current]);

  useEffect(() => {
    let live = true;
    const showAgain = () => {
      void loadWhatsNew().then((all) => {
        const entries = latestWhatsNew(current, all);
        if (live && entries.length > 0) setView((previous) => previous ?? { entries, from: null });
      });
    };
    window.addEventListener(SHOW_WHATS_NEW_EVENT, showAgain);
    return () => {
      live = false;
      window.removeEventListener(SHOW_WHATS_NEW_EVENT, showAgain);
    };
  }, [current]);

  const dismiss = useCallback(() => {
    const seen = readLastSeen();
    if (!seen || compareVersions(seen, current) < 0) rememberVersion(current);
    setView(null);
  }, [current]);

  return { view, dismiss };
}
