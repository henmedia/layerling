"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BUILD_MISMATCH_EVENT } from "@/lib/buildStamp";
import { designSaveState, designsSettled, releaseLeaveGuard } from "@/lib/leaveGuard";
import {
  fetchVersionInfo,
  isNewBuild,
  isNewerThanRunning,
  looksLikeMissingProgramFile,
  PROGRAM_FILE_MISSING_EVENT,
  VERSION_CHECK_INTERVAL_MS,
  VERSION_LATER_MS,
  type VersionInfo,
} from "@/lib/newVersionWatch";
import { repairProgramFile } from "@/lib/programFileRepair";

const RUNNING_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "";

/** The editor listens for this and writes the design to the browser at once. */
export const SAVE_NOW_EVENT = "layerling:save-now";

/** Why the reload is offered: the server has a newer build, or a part of this page is from another one. */
export type NewVersionReason = "update" | "mismatch";

/**
 * The offer to reload, or null. Two things bring it. In the published program (the static export)
 * the first answer of the server is what the page started with, and every later one is compared
 * to it - while the page is visible, when it comes back to the front or the connection returns,
 * and at once when a program file it asks for is gone. And everywhere, a worker that reports
 * another build than the page (lib/buildStamp.ts) means a stored or half-updated file.
 */
export function useNewVersionNotice() {
  const [offer, setOffer] = useState<{ latest: VersionInfo; reason: NewVersionReason } | null>(null);
  const [hiddenUntil, setHiddenUntil] = useState(0);
  const [state, setState] = useState<"idle" | "saving" | "notSaved">("idle");
  const stateRef = useRef(state);
  const updateState = useCallback((next: "idle" | "saving" | "notSaved") => {
    stateRef.current = next;
    setState(next);
  }, []);
  const started = useRef<VersionInfo | null>(null);
  const announced = useRef<NewVersionReason | null>(null);

  // Two questions can be on their way at once (back to the tab, and online again): an answer older than one taken already counts for nothing.
  const asked = useRef(0);
  const taken = useRef(0);
  const ask = useCallback(async () => {
    const turn = ++asked.current;
    const info = await fetchVersionInfo();
    if (!info || turn < taken.current) return null;
    taken.current = turn;
    return info;
  }, []);

  const check = useCallback(async () => {
    const info = await ask();
    if (!info) return;
    if (announced.current) {
      // The server went back to the build this page runs: nothing to get any more. Once Reload was clicked the card stays until
      // the save is through, as its state belongs to that click; the next answer takes it away.
      if (announced.current === "update" && (!started.current || !isNewBuild(started.current, info)) && !isNewerThanRunning(RUNNING_VERSION, info)) {
        if (stateRef.current !== "idle") return;
        if (!started.current) started.current = info;
        announced.current = null;
        setOffer(null);
        setHiddenUntil(0);
        return;
      }
      // Offered already, and perhaps long ago in a page left open: the card names what the server has now (#3328).
      setOffer((previous) => previous && previous.latest.build !== info.build ? { ...previous, latest: info } : previous);
      return;
    }
    if (!started.current) {
      if (isNewerThanRunning(RUNNING_VERSION, info)) {
        announced.current = "update";
        setOffer({ latest: info, reason: "update" });
      } else {
        started.current = info;
      }
      return;
    }
    if (isNewBuild(started.current, info)) {
      announced.current = "update";
      setOffer({ latest: info, reason: "update" });
    }
  }, [ask]);

  useEffect(() => {
    const onMismatch = () => {
      setHiddenUntil(0);
      if (announced.current === "mismatch") return;
      announced.current = "mismatch";
      setOffer((previous) => ({
        latest: previous?.latest ?? { version: "", build: "", highlights: [] },
        reason: "mismatch",
      }));
      // What the server has now makes the offer concrete; without an answer it is made all the same.
      void ask().then((info) =>
        setOffer((previous) => ({
          latest: info ?? previous?.latest ?? { version: "", build: "", highlights: [] },
          reason: "mismatch",
        })),
      );
    };
    window.addEventListener(BUILD_MISMATCH_EVENT, onMismatch);
    return () => window.removeEventListener(BUILD_MISMATCH_EVENT, onMismatch);
  }, [ask]);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_STATIC_EXPORT !== "true") return;
    void check();
    // A test can ask more often; nobody else needs to.
    const override = (window as unknown as { __layerlingVersionCheckMs?: number }).__layerlingVersionCheckMs;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void check();
    }, override ?? VERSION_CHECK_INTERVAL_MS);
    const whenBack = () => {
      if (document.visibilityState === "visible") void check();
    };
    // A missing chunk or worker after "Later" cannot wait out the snooze: bring the reload offer back at once.
    // A file damaged on this computer is replaced as well, so the next try finds it whole (Issue #3036).
    const onMissing = (message: string) => {
      void repairProgramFile(message);
      if (announced.current) setHiddenUntil(0);
      else void check();
    };
    const onError = (event: ErrorEvent) => {
      const text = `${event.message} ${event.error?.name ?? ""}`;
      if (looksLikeMissingProgramFile(text)) onMissing(text);
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason as { name?: string; message?: string } | string | undefined;
      const text = typeof reason === "string" ? reason : `${reason?.name ?? ""} ${reason?.message ?? ""}`;
      if (looksLikeMissingProgramFile(text)) onMissing(text);
    };
    const onTold = (event: Event) => onMissing(String((event as CustomEvent<unknown>).detail ?? ""));
    document.addEventListener("visibilitychange", whenBack);
    window.addEventListener("online", whenBack);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    window.addEventListener(PROGRAM_FILE_MISSING_EVENT, onTold);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", whenBack);
      window.removeEventListener("online", whenBack);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener(PROGRAM_FILE_MISSING_EVENT, onTold);
    };
  }, [check]);

  // "Later" holds the offer back for a while; it comes again, as staying on the old version is the risk.
  const [, tick] = useState(0);
  useEffect(() => {
    if (!hiddenUntil) return;
    const timer = window.setTimeout(() => {
      setHiddenUntil(0);
      tick((value) => value + 1);
    }, Math.max(0, hiddenUntil - Date.now()));
    return () => window.clearTimeout(timer);
  }, [hiddenUntil]);

  const later = useCallback(() => {
    if (stateRef.current === "saving") return;
    setHiddenUntil(Date.now() + VERSION_LATER_MS);
    updateState("idle");
  }, [updateState]);

  /**
   * Saves what is open, then loads the page again; the address still names the open design. It waits for the save
   * itself rather than a fixed moment, and a design the browser would not store is not thrown away by the reload
   * (#1639): the notice says so and leaves the choice, with "Reload anyway".
   */
  const reload = useCallback(async () => {
    if (stateRef.current === "saving") return;
    updateState("saving");
    window.dispatchEvent(new Event(SAVE_NOW_EVENT));
    if (!(await designsSettled())) {
      updateState("notSaved");
      return;
    }
    releaseLeaveGuard();
    window.location.reload();
  }, [updateState]);
  // Once a save gets through after all, the offer is the plain one again.
  useEffect(() => {
    if (state !== "notSaved") return;
    const timer = window.setInterval(() => {
      const { saving, unsaved } = designSaveState();
      if (!saving && !unsaved) updateState("idle");
    }, 1000);
    return () => window.clearInterval(timer);
  }, [state, updateState]);
  const reloadAnyway = useCallback(() => {
    releaseLeaveGuard();
    window.location.reload();
  }, []);

  const visible = offer !== null && hiddenUntil <= Date.now();
  return { latest: visible ? offer.latest : null, reason: offer?.reason ?? "update", later, reload, reloadAnyway, state };
}
