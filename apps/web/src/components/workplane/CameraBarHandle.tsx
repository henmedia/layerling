"use client";

import { ChevronLeft, ChevronRight, GripHorizontal } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { t } from "@/lib/i18n";
import { dragHeldByAnotherPointer } from "@/lib/pointerCapture";
import type { MovablePanelOptions, useMovablePanel } from "@/lib/useMovablePanel";

/**
 * The view bar (once the camera bar) moves by its first button, which also folds it away: a click folds, a drag moves, a double click puts
 * the bar back where the stylesheet has it. It stays inside the editor area whole, so none of its buttons is lost.
 */
/** How far the pointer may wander over the fold button and still count as a click. */
const CLICK_SLOP = 4;

export const CAMERA_BAR_PANEL: MovablePanelOptions = {
  area: (panel) => panel.closest<HTMLElement>(".workplane-stage, .sketch-workspace-stage"),
  handleIgnores: "a, input, select, textarea",
  keepInside: true,
  // A press the fold button takes as a click moves nothing.
  dragSlop: CLICK_SLOP,
};

/** How long the pointer may be off a bar opened by hovering before it folds again, so a short slip does not fold it. */
const PEEK_FOLD_DELAY_MS = 400;

/**
 * "Open the view bar on hover" (Discussion #1552): a folded bar opens while the mouse is over its arrow and folds again
 * once the mouse has left it. A click on the arrow meanwhile keeps it open, as a click on a folded bar always did. It
 * stays open while `keepOpen` says one of its tools is in use. Mouse only: a touch or a pen opens it with a tap as before.
 */
export function useCameraBarPeek(options: { enabled: boolean; collapsed: boolean; onOpen: () => void; onFold: () => void; keepOpen?: () => boolean }) {
  const [peeking, setPeeking] = useState(false);
  const peekingRef = useRef(false);
  const pendingFoldRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const clearTimer = () => {
    if (timerRef.current === null) return;
    window.clearTimeout(timerRef.current);
    timerRef.current = null;
  };
  const setPeek = (next: boolean) => {
    peekingRef.current = next;
    setPeeking(next);
  };
  useEffect(() => clearTimer, []);
  // Switched off, or folded some other way (the arrow, a key): nothing left to fold.
  useEffect(() => {
    if (options.enabled && !options.collapsed) return;
    clearTimer();
    pendingFoldRef.current = false;
    if (peekingRef.current) setPeek(false);
  }, [options.enabled, options.collapsed]);
  // The pointer left past the fold delay while a tool or drag held the bar open: fold once keepOpen turns false.
  useEffect(() => {
    const current = optionsRef.current;
    if (!peekingRef.current || !pendingFoldRef.current || !current.enabled || current.collapsed || current.keepOpen?.()) return;
    pendingFoldRef.current = false;
    clearTimer();
    setPeek(false);
    current.onFold();
  });
  const onPointerEnter = (event: ReactPointerEvent) => {
    clearTimer();
    pendingFoldRef.current = false;
    const current = optionsRef.current;
    if (!current.enabled || !current.collapsed || event.pointerType !== "mouse" || event.buttons !== 0) return;
    setPeek(true);
    current.onOpen();
  };
  const onPointerLeave = (event: ReactPointerEvent) => {
    if (!peekingRef.current || event.pointerType !== "mouse") return;
    clearTimer();
    pendingFoldRef.current = false;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const current = optionsRef.current;
      if (!peekingRef.current) return;
      if (current.keepOpen?.()) {
        pendingFoldRef.current = true;
        return;
      }
      setPeek(false);
      current.onFold();
    }, PEEK_FOLD_DELAY_MS);
  };
  /** The arrow's click: on a bar opened by hovering it keeps the bar open; otherwise it folds or opens as before. */
  const toggle = (otherwise: () => void) => {
    if (!peekingRef.current) {
      otherwise();
      return;
    }
    clearTimer();
    pendingFoldRef.current = false;
    setPeek(false);
  };
  return { peeking, barProps: { onPointerEnter, onPointerLeave }, toggle };
}

/**
 * One button for two jobs, in the 3D view and in a sketch alike. The handle takes the press; the click comes up to it
 * from the button too, so the keyboard folds the bar as well.
 */
export function CameraBarHandle({ move, collapsed, onToggle, name, showLabel, hideLabel, showName = collapsed }: {
  move: ReturnType<typeof useMovablePanel>;
  collapsed: boolean;
  onToggle: () => void;
  /** What the bar is called; a folded bar shows it, so several bars can be told apart (Discussion #2073). */
  name: string;
  showLabel: string;
  hideLabel: string;
  /** The name is shown; a bar opened by hovering has its arrow as if folded, but no name. */
  showName?: boolean;
}) {
  const pressRef = useRef<{ pointerId: number; heldBy: Element | null; x: number; y: number } | null>(null);
  // Folded low in the view and opened there, the bar ran past the lower edge with most of its buttons. Opened by a click
  // it comes up as far as it needs, and folded it goes back to where it was put. Not while it is only open for the mouse
  // over its arrow (`collapsed` stays true then): it would move away from under the pointer.
  const { placeAgain } = move;
  useLayoutEffect(() => {
    placeAgain();
    // A bar that has too little height takes a second column a frame later and needs less room then.
    let frame = window.requestAnimationFrame(() => { frame = window.requestAnimationFrame(placeAgain); });
    return () => window.cancelAnimationFrame(frame);
  }, [collapsed, placeAgain]);
  return (
    <div
      className="camera-controls-handle"
      // The bar's name, so the word the guide and the forum use can be found in the editor (#1080).
      title={`${name}: ${collapsed ? t("camera.showShort") : t("camera.hideShort")} - ${t("camera.moveHint")}`}
      {...move.handleProps}
      onPointerDownCapture={(event) => {
        if (event.button !== 0 || dragHeldByAnotherPointer(pressRef.current, event.pointerId)) return;
        pressRef.current = { pointerId: event.pointerId, heldBy: event.currentTarget, x: event.clientX, y: event.clientY };
      }}
      onPointerCancelCapture={(event) => { if (pressRef.current?.pointerId === event.pointerId) pressRef.current = null; }}
      onClick={(event) => {
        const press = pressRef.current;
        pressRef.current = null;
        const keyboard = event.detail === 0 && event.clientX === 0 && event.clientY === 0;
        if (!keyboard && press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > CLICK_SLOP) return;
        onToggle();
      }}
    >
      <button className="camera-controls-toggle" type="button" aria-label={collapsed ? showLabel : hideLabel} aria-expanded={!collapsed}>
        <GripHorizontal size={14} strokeWidth={2.4} aria-hidden="true" />
        {collapsed ? <ChevronRight size={22} strokeWidth={2.25} aria-hidden="true" /> : <ChevronLeft size={22} strokeWidth={2.25} aria-hidden="true" />}
        {showName ? <span className="camera-controls-name" aria-hidden="true">{name}</span> : null}
      </button>
    </div>
  );
}
