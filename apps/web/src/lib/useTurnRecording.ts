"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { projectExportFileName } from "@/lib/exportNames";
import { t } from "@/lib/i18n";
import type { PresentationText } from "@/lib/presentationText";
import { isProgramLoadError } from "@/lib/programLoadError";
import { recordTurn, TurnCancelledError, TurnNoVideoError, turnVideoKind, type TurnFormat, type TurnVideoKind } from "@/lib/turnRecording";
import { localizedThrownError } from "@/lib/userErrors";

export type TurnSaveState =
  | { phase: "idle" }
  | { phase: "running" }
  | { phase: "done" | "failed"; text: string };

export type TurnSaved = { fileName: string; format: string; bytes: number; width: number; height: number; seconds: number };

/** How long the presentation says what became of the file, in milliseconds. */
const RESULT_MS = 8000;

/**
 * How far the file is. Kept beside React: only the button that shows it is drawn again, not the whole editor for every
 * percent, which took longer than the pictures themselves.
 */
let percentNow = 0;
const percentReaders = new Set<() => void>();
function setPercent(percent: number) {
  if (percent === percentNow) return;
  percentNow = percent;
  percentReaders.forEach((read) => read());
}
const readPercent = () => percentNow;
function subscribePercent(read: () => void) {
  percentReaders.add(read);
  return () => { percentReaders.delete(read); };
}

/** How far the file being made is, 0 to 99. */
export function useTurnPercent() {
  return useSyncExternalStore(subscribePercent, readPercent, readPercent);
}

/**
 * "Save" beside the presentation's turntable (Discussion #3031): one turn as a video or a GIF into the downloads. It
 * belongs to the presentation: leaving that (`allowed` false) ends a recording under way, as the browser keeps Esc for
 * itself in the full screen.
 */
export function useTurnRecording({ allowed, projectName, plateIds, text, download }: {
  allowed: boolean;
  projectName: () => string;
  /** The parts on the current build plate with several plates; undefined for everything. */
  plateIds: () => readonly string[] | undefined;
  /** The text beside the model (Discussion #3173). */
  text?: () => PresentationText;
  download: (fileName: string, blob: Blob) => Promise<void>;
}) {
  const [state, setState] = useState<TurnSaveState>({ phase: "idle" });
  const [menuOpen, setMenuOpen] = useState(false);
  /** The video this browser can write; undefined until it was asked, or while that cannot be told. */
  const [videoKind, setVideoKind] = useState<TurnVideoKind | null | undefined>(undefined);
  const runningRef = useRef<AbortController | null>(null);
  const menuOpenRef = useRef(menuOpen);
  menuOpenRef.current = menuOpen;
  const latest = useRef({ projectName, plateIds, text, download });
  latest.current = { projectName, plateIds, text, download };

  useEffect(() => {
    if (!allowed) return;
    return () => {
      runningRef.current?.abort();
      setMenuOpen(false);
      setState({ phase: "idle" });
    };
  }, [allowed]);

  // Asked with the presentation, so the menu knows the format when it opens.
  useEffect(() => {
    if (!allowed) return;
    let current = true;
    void turnVideoKind().then((kind) => { if (current) setVideoKind(kind); });
    return () => { current = false; };
  }, [allowed]);

  useEffect(() => {
    if (state.phase !== "done" && state.phase !== "failed") return;
    const timer = window.setTimeout(() => setState({ phase: "idle" }), RESULT_MS);
    return () => window.clearTimeout(timer);
  }, [state]);

  /** Makes the file and hands it to the downloads. Throws what went wrong, in the reader's language. */
  const save = useCallback(async (format: TurnFormat): Promise<TurnSaved> => {
    if (runningRef.current) throw new Error(t("viewMode.saveBusy"));
    const abort = new AbortController();
    runningRef.current = abort;
    setMenuOpen(false);
    setPercent(0);
    setState({ phase: "running" });
    try {
      if (format === "video") {
        const kind = await turnVideoKind();
        // Asked again where the code had not loaded before: the menu then says what this browser writes.
        setVideoKind(kind);
        if (kind === null) throw new TurnNoVideoError();
      }
      await window.layerlingColorsDrawn?.();
      if (abort.signal.aborted) throw new TurnCancelledError();
      // One text for the whole film, also when it is changed while that is being made.
      const text = latest.current.text?.();
      const made = await recordTurn(format, {
        signal: abort.signal,
        onProgress: (share) => setPercent(Math.min(99, Math.floor(share * 100))),
        open: (side) => {
          const pictures = window.layerlingTurnPictures?.(side, latest.current.plateIds(), text);
          if (!pictures) throw new Error(t("viewMode.saveNothing"));
          return pictures;
        },
      });
      const fileName = projectExportFileName(latest.current.projectName(), made.extension);
      if (abort.signal.aborted) throw new TurnCancelledError();
      await latest.current.download(fileName, made.blob);
      // Left while the file was handed over: it is there, but nobody is in the presentation to be told.
      if (abort.signal.aborted) setState({ phase: "idle" });
      else setState({ phase: "done", text: t("viewMode.saved", { name: fileName }) });
      return { fileName, format: made.extension, bytes: made.blob.size, width: made.width, height: made.height, seconds: made.seconds };
    } catch (error) {
      if (error instanceof TurnCancelledError || abort.signal.aborted) {
        setState({ phase: "idle" });
        throw new Error(t("viewMode.saveCancelled"));
      }
      const nothing = error instanceof Error && error.message === t("viewMode.saveNothing");
      const loadFailed = isProgramLoadError(error);
      const known = nothing || error instanceof TurnNoVideoError || loadFailed;
      const text = nothing ? error.message : loadFailed ? localizedThrownError(error) : t(known ? "viewMode.saveNoVideo" : "viewMode.saveFailed");
      if (!known) console.error("Saving the turn failed", error);
      setState({ phase: "failed", text });
      throw new Error(text);
    } finally {
      if (runningRef.current === abort) runningRef.current = null;
    }
  }, []);

  const cancel = useCallback(() => runningRef.current?.abort(), []);

  /** Esc: closes the menu or ends the recording first, and says whether there was one of them. */
  const escape = useCallback(() => {
    if (menuOpenRef.current) {
      setMenuOpen(false);
      return true;
    }
    if (!runningRef.current) return false;
    runningRef.current.abort();
    return true;
  }, []);

  return { state, menuOpen, setMenuOpen, videoKind, save, cancel, escape };
}

export type TurnSaving = ReturnType<typeof useTurnRecording>;
