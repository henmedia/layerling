"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { isLetterPressed } from "@/lib/keyPressed";
import { FOCUS_MODE_CHANGE_EVENT } from "@/lib/focusMode";
import type { PickOnlySelection } from "@/components/workplane/viewportPicking";

/**
 * Preview and presentation (Discussion #2858): two views that give the screen to the model for a while.
 *
 * - The preview takes away the ribbon, the title row, the footer, the object list, the properties, the camera bar and
 *   the snap row. The workplane, its grid and the view cube stay, and so do the panels of a tool that is open.
 * - The presentation takes away everything but the model: the workplane and the view cube go as well, and the
 *   browser fills the screen.
 *
 * In an open sketch (Discussion #2954) the preview keeps the sheet, its grid, the measures and the panel of a tool, and
 * one goes on drawing; the presentation keeps the drawing alone, which can be moved and zoomed but not changed.
 *
 * Neither is kept: a new visit starts in the usual editor. Both end by the same key, by Esc, or by the small button
 * that stays in a corner. While one is on, the page's root carries data-view-mode="preview" or "presentation", and
 * focusMode.css takes the bars out of the editor's measures.
 */

export type ViewMode = "preview" | "presentation";

export const VIEW_MODE_ATTRIBUTE = "data-view-mode";
export const PREVIEW_SHORTCUT = "Ctrl+Alt+P";
export const PRESENTATION_SHORTCUT = "Ctrl+Alt+F";
/** The turntable of the presentation: the view turns slowly round the model, for showing it or a short screen video. */
export const TURNTABLE_SHORTCUT = "T";

type KeyLike = { key: string; code?: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean };

/** Whether a key press is T on its own, the presentation's turntable (the letter's place counts on other keyboards). */
export function isTurntableKey(event: KeyLike) {
  return !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && isLetterPressed(event, "t");
}

/**
 * Which view a key press asks for: Ctrl+Alt+P the preview, Ctrl+Alt+F the presentation (Cmd+Option on a Mac). Tab, as
 * drawing programs have it, moves between the fields and buttons here and is the sketch's own key for typed lengths;
 * Ctrl+Tab and Ctrl+Shift+P are the browser's.
 */
export function viewModeForKey(event: KeyLike): ViewMode | null {
  if (!(event.ctrlKey || event.metaKey) || !event.altKey || event.shiftKey) return null;
  const letter = isLetterPressed(event, "p") ? "p" : isLetterPressed(event, "f") ? "f" : null;
  const asked: ViewMode | null = letter === "p" ? "preview" : letter === "f" ? "presentation" : null;
  // On Windows AltGr comes as Ctrl+Alt: where it types a sign of its own on P or F ("ö" with US international, "[" on
  // a Hungarian or Czech keyboard), the press is that sign and no shortcut (Antigravity, review of #2858). A letter of
  // another script (Cyrillic, Greek) is the key's place and counts. A Mac's Cmd+Option is never AltGr: there Option+F
  // gives ƒ and Option+P π, and the key counts (Antigravity, round 2).
  if (asked && !event.metaKey && event.key.length === 1 && event.key.toLowerCase() !== letter && !OTHER_SCRIPT.test(event.key)) return null;
  return asked;
}

/** A letter of a script other than the Latin one, as keyPressed.ts reads it. */
const OTHER_SCRIPT = /^(?=.*[\p{L}\p{M}])[^\p{Script=Latin}]+$/u;

/** Where a view can come: the 3D view, an open sketch (Discussion #2954), or nowhere (null). */
export function viewModeSpace(editorOpen: boolean, toolbarMode: "geometry" | "sketch", sketchActive: boolean): "3d" | "sketch" | null {
  if (!editorOpen) return null;
  if (toolbarMode === "geometry" && !sketchActive) return "3d";
  return toolbarMode === "sketch" && sketchActive ? "sketch" : null;
}

/** The view after asking for `asked`: the same one again ends it, the other one takes its place. */
export function nextViewMode(current: ViewMode | null, asked: ViewMode | null): ViewMode | null {
  if (asked === null) return null;
  return current === asked ? null : asked;
}

/** The presentation's pick: nothing is picked, and a click or a drag on the model only turns the view. */
const PRESENTATION_PICK: PickOnlySelection = { ids: [], onPick: () => undefined };

/**
 * What the view picks with (the History view's picking, else the editor's own): the presentation shows the model
 * without selection, so there a click selects nothing and a drag on the model turns the view instead of moving it,
 * as in the History view (audit gp17-08).
 */
export function viewPickOnly(mode: ViewMode | null, pickOnly: PickOnlySelection | null): PickOnlySelection | null {
  return pickOnly ?? (mode === "presentation" ? PRESENTATION_PICK : null);
}

type FullScreenDocument = {
  fullscreenElement?: Element | null;
  documentElement: { requestFullscreen?: () => Promise<void> };
  exitFullscreen?: () => Promise<void>;
};

/** Asks the browser for its full screen; a browser that refuses (an iPhone, a frame) leaves the window as it is. */
function enterFullScreen(doc: FullScreenDocument, onEntered: () => void, onRefused: () => void) {
  try {
    if (doc.fullscreenElement) return false;
    const asked = doc.documentElement.requestFullscreen?.();
    // A refusal comes later (no click before it, as from MCP, or a frame that may not): the full screen is not ours then.
    asked?.then(onEntered, onRefused);
    return Boolean(asked);
  } catch {
    return false;
  }
}

function leaveFullScreen(doc: FullScreenDocument) {
  try {
    if (doc.fullscreenElement) doc.exitFullscreen?.()?.catch(() => undefined);
  } catch {
    // Nothing to give back.
  }
}

/**
 * The view of the open editor and `set` to change it (null: the usual editor). The presentation asks for the full
 * screen, and leaving the full screen (Esc, which the browser keeps for itself there, or F11) ends the presentation.
 */
export function useViewMode() {
  const [mode, setMode] = useState<ViewMode | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  /** Whether the full screen is the presentation's, so that ending it gives the full screen back as well. */
  const ownFullScreenRef = useRef(false);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (mode) root.setAttribute(VIEW_MODE_ATTRIBUTE, mode);
    else root.removeAttribute(VIEW_MODE_ATTRIBUTE);
    // The ribbon measures its height again, as for the focus mode.
    window.dispatchEvent(new Event(FOCUS_MODE_CHANGE_EVENT));
  }, [mode]);
  useLayoutEffect(() => () => {
    modeRef.current = null;
    document.documentElement.removeAttribute(VIEW_MODE_ATTRIBUTE);
    if (ownFullScreenRef.current) leaveFullScreen(document);
    ownFullScreenRef.current = false;
  }, []);

  useEffect(() => {
    const onChange = () => {
      if (document.fullscreenElement) return;
      const wasOwn = ownFullScreenRef.current;
      ownFullScreenRef.current = false;
      if (wasOwn && modeRef.current === "presentation") setMode(null);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  /** Changes the view (null: back to the usual editor) and says which one is on now. */
  const set = useCallback((next: ViewMode | null) => {
    const before = modeRef.current;
    if (next === before) return next;
    if (next === "presentation") {
      ownFullScreenRef.current = enterFullScreen(
        document,
        () => {
          // Presentation ended (or unmounted) before the browser settled requestFullscreen: give fullscreen back.
          if (modeRef.current !== "presentation") {
            ownFullScreenRef.current = false;
            leaveFullScreen(document);
          }
        },
        () => {
          ownFullScreenRef.current = false;
        },
      ) || ownFullScreenRef.current;
    } else if (before === "presentation" && ownFullScreenRef.current) {
      ownFullScreenRef.current = false;
      leaveFullScreen(document);
    }
    modeRef.current = next;
    setMode(next);
    return next;
  }, []);

  return { mode, set };
}
