"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { isLetterPressed } from "@/lib/keyPressed";

/**
 * Focus mode (Discussion #1554): the editor gives its title row and its footer to the work. On a small laptop screen
 * they take about a tenth of the height. The tabs, Home, the command search and the settings stay at hand in a small
 * bar over the view. It is switched on by a button, a key (Ctrl+Shift+F) or the command search, and comes by itself
 * while the browser fills the screen (F11). The browser's own full screen request is not used: there the browser keeps
 * Esc for itself, and Esc is what cancels a tool in layerling (Discussion #99).
 */

export const FOCUS_MODE_STORAGE_KEY = "layerling.editor.focusMode";
/** Tells the toolbar to measure its height again: the title row it counts in comes and goes. */
export const FOCUS_MODE_CHANGE_EVENT = "layerling:focus-mode-change";
export const FOCUS_MODE_SHORTCUT = "Ctrl+Shift+F";

/** Whether the key is the focus mode's: Ctrl+Shift+F, or Cmd+Shift+F on a Mac. */
export function isFocusModeKey(event: { key: string; code?: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }) {
  if (!(event.ctrlKey || event.metaKey) || !event.shiftKey || event.altKey) return false;
  return isLetterPressed(event, "f");
}

type ScreenLike = { width: number; height: number };
type WindowLike = { innerWidth: number; innerHeight: number; outerWidth?: number; screen?: ScreenLike | null; matchMedia?: (query: string) => { matches: boolean } };

/**
 * Whether the browser fills the screen by its own full screen, as F11 does. A maximised window still has the task bar
 * and the browser's own bars; one pixel of slack covers rounding.
 *
 * The page's size is counted in the screen's own pixels: the browser's zoom makes the page larger in its pixels while
 * the screen stays as it is, so a page zoomed out to 80 % looked as large as the screen and switched the mode on in an
 * ordinary window (Discussion #1738). The zoom is the window's outer width over the page's own.
 */
export function browserFillsScreen(win: WindowLike): boolean {
  try {
    if (win.matchMedia?.("(display-mode: fullscreen)").matches) return true;
  } catch {
    // An old browser without display-mode: the size decides.
  }
  const screen = win.screen;
  if (!screen || !(screen.width > 0) || !(screen.height > 0)) return false;
  const outer = win.outerWidth;
  const zoom = outer && outer > 0 && win.innerWidth > 0 && outer / win.innerWidth > 0.2 && outer / win.innerWidth < 5 ? outer / win.innerWidth : 1;
  return win.innerWidth * zoom >= screen.width - 1 && win.innerHeight * zoom >= screen.height - 1;
}

/** Shown when it was switched on, or while the browser fills the screen unless it was switched off in that full screen. */
export function focusModeShown(chosen: boolean, fullScreen: boolean, declinedInFullScreen: boolean) {
  return chosen || (fullScreen && !declinedInFullScreen);
}

/** How far the panels docked at the right edge reach in: a tool panel with its gap, and the properties, which follow the toolbar size. */
const TOOL_PANEL_REACH = 354;
const PROPERTIES_REACH = 320;
/** The room the bar takes below the ribbon with its gaps, as focusMode.css gives it to these panels. */
export const FOCUS_BAR_ROOM = 56;

/** Whether the bar, hung in the middle of the window, reaches over the panels docked at the right edge. */
export function focusBarReachesPanels(barWidth: number, windowWidth: number, toolbarScale = 1) {
  return barWidth > 0 && (windowWidth + barWidth) / 2 > windowWidth - Math.max(TOOL_PANEL_REACH, PROPERTIES_REACH * toolbarScale);
}

/** Whether the panels at the right edge stand below the bar just now. */
export function focusBarOverPanels() {
  return typeof document !== "undefined" && document.documentElement.getAttribute("data-focus-bar") === "over-panels";
}

function readChosen() {
  try {
    return window.localStorage.getItem(FOCUS_MODE_STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

function storeChosen(on: boolean) {
  try {
    if (on) window.localStorage.setItem(FOCUS_MODE_STORAGE_KEY, "on");
    else window.localStorage.removeItem(FOCUS_MODE_STORAGE_KEY);
  } catch {
    // Private windows and blocked storage: it still works for this visit.
  }
}

/**
 * The focus mode of the open editor: whether it shows, and `set` to switch it. The choice is kept in this browser.
 * While it shows, the page's root carries data-focus-mode="on", which takes the title row and the footer out of the
 * editor's measures; the attribute goes when the editor closes, so the start page keeps its own.
 */
export function useFocusMode() {
  const [chosen, setChosen] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [declined, setDeclined] = useState(false);

  useEffect(() => {
    setChosen(readChosen());
    const check = () => setFullScreen(browserFillsScreen(window));
    check();
    window.addEventListener("resize", check);
    let query: MediaQueryList | null = null;
    try {
      query = window.matchMedia("(display-mode: fullscreen)");
      query.addEventListener?.("change", check);
    } catch {
      query = null;
    }
    return () => {
      window.removeEventListener("resize", check);
      query?.removeEventListener?.("change", check);
    };
  }, []);

  // Leaving the full screen forgets that the mode was switched off in it: the next F11 brings it again.
  useEffect(() => {
    if (!fullScreen) setDeclined(false);
  }, [fullScreen]);

  const active = focusModeShown(chosen, fullScreen, declined);
  const activeRef = useRef(active);
  activeRef.current = active;
  const fullScreenRef = useRef(fullScreen);
  fullScreenRef.current = fullScreen;

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (active) root.setAttribute("data-focus-mode", "on");
    else root.removeAttribute("data-focus-mode");
    window.dispatchEvent(new Event(FOCUS_MODE_CHANGE_EVENT));
  }, [active]);
  useLayoutEffect(() => () => {
    document.documentElement.removeAttribute("data-focus-mode");
    window.dispatchEvent(new Event(FOCUS_MODE_CHANGE_EVENT));
  }, []);

  /** Switches it on or off (left out: the other way), and says how it is now. */
  const set = useCallback((next?: boolean) => {
    const on = next ?? !activeRef.current;
    if (on) {
      setChosen(true);
      storeChosen(true);
      setDeclined(false);
    } else {
      setChosen(false);
      storeChosen(false);
      if (fullScreenRef.current) setDeclined(true);
    }
    return on;
  }, []);

  return { active, fullScreen, set };
}

/** Bottom-edge trigger band (px) and dwell/hide delays (ms) for revealing the footer in focus mode. */
export const FOCUS_FOOTER_EDGE_PX = 12;
/** Lower edge band (px) that reveals the footer everywhere, even over controls. */
export const FOCUS_FOOTER_ALWAYS_EDGE_PX = 5;
export const FOCUS_FOOTER_SHOW_MS = 300;
export const FOCUS_FOOTER_HIDE_MS = 300;

/** Interactive controls that keep their own pointer area between FOCUS_FOOTER_ALWAYS_EDGE_PX and FOCUS_FOOTER_EDGE_PX. */
const FOCUS_FOOTER_CONTROL_SELECTOR = [
  "button",
  "a[href]",
  "input",
  "select",
  "textarea",
  "label",
  "summary",
  '[contenteditable="true"]',
  '[contenteditable=""]',
  '[role="button"]',
  '[role="link"]',
  '[role="scrollbar"]',
  '[role="slider"]',
  '[role="combobox"]',
  '[role="listbox"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="switch"]',
  '[role="tab"]',
  '[role="textbox"]',
  '[role="spinbutton"]',
  '[tabindex]:not([tabindex="-1"])',
  ".view-scrollbar",
  ".grid-settings",
  ".plate-bar",
  ".view-cube",
  ".camera-controls",
  ".shape-inspector",
].join(", ");

/** Only a mouse or hovering pen reveals the footer at the bottom edge; touch does not. */
export function isFocusFooterPointer(pointerType: string) {
  return pointerType === "mouse" || pointerType === "pen";
}

/** Whether the pointer sits in the bottom few pixels of the window. */
export function isAtBottomEdge(clientY: number, viewportHeight: number, edgePx = FOCUS_FOOTER_EDGE_PX) {
  return viewportHeight > 0 && Number.isFinite(clientY) && clientY >= viewportHeight - edgePx && clientY <= viewportHeight;
}

/** Whether `target` lies inside an interactive control that should not be interrupted by the outer edge band. */
export function isFocusFooterControlTarget(target: EventTarget | null): boolean {
  if (typeof Element === "undefined" || !target) return false;
  const element = target instanceof Element ? target : target instanceof Node ? target.parentElement : null;
  return element ? element.closest(FOCUS_FOOTER_CONTROL_SELECTOR) !== null : false;
}

/**
 * Whether a pointer at `clientY` over `target` should trigger the focus-mode footer reveal: always in the lower
 * 5 px, and between 5 and 12 px only when not over a control.
 */
export function shouldTriggerFocusFooter(clientY: number, viewportHeight: number, target: EventTarget | null): boolean {
  if (!isAtBottomEdge(clientY, viewportHeight, FOCUS_FOOTER_EDGE_PX)) return false;
  if (isAtBottomEdge(clientY, viewportHeight, FOCUS_FOOTER_ALWAYS_EDGE_PX)) return true;
  return !isFocusFooterControlTarget(target);
}

/**
 * Open windows and menus, which the footer never covers. Panels at the side are not among them: the lowest
 * FOCUS_FOOTER_ALWAYS_EDGE_PX reveal it over those too.
 */
const FOCUS_FOOTER_BLOCKED_SELECTOR = '[role="dialog"], [role="menu"], [role="listbox"], .workspace-modal, .guide-modal';

/** Whether the pointer is over an open window or menu. */
export function isFocusFooterBlockedTarget(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest(FOCUS_FOOTER_BLOCKED_SELECTOR));
}

/** Whether a sketch drawing stroke is actively in progress (click-move-click with no button held). */
function isSketchDrawingActive() {
  return typeof document !== "undefined" && Boolean(document.querySelector(".sketch-preview-line, .sketch-preview-curve, .sketch-plate .draft"));
}

/**
 * In focus mode (outside preview/presentation), reveals the editor footer as an overlay when a mouse or hovering pen
 * rests at the bottom edge of the window, keeps it while pointed at or holding keyboard focus, and hides it shortly
 * after leaving. Dragging with a pressed button, drawing in a sketch, or hovering an open window/menu never triggers it.
 */
export function useFocusFooterPeek(active: boolean, footerRef: RefObject<HTMLElement | null>) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!active) {
      setShown(false);
      return;
    }

    let visible = false;
    let pointerInsideFooter = false;
    let focusInsideFooter = false;
    let showTimer: number | null = null;
    let hideTimer: number | null = null;

    const clearShow = () => {
      if (showTimer !== null) {
        window.clearTimeout(showTimer);
        showTimer = null;
      }
    };

    const clearHide = () => {
      if (hideTimer !== null) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
    };

    const reveal = () => {
      clearShow();
      clearHide();
      if (!visible) {
        visible = true;
        setShown(true);
      }
    };

    const hideNow = () => {
      clearShow();
      clearHide();
      if (visible) {
        visible = false;
        setShown(false);
      }
    };

    const scheduleShow = () => {
      if (visible || showTimer !== null) return;
      showTimer = window.setTimeout(() => {
        showTimer = null;
        if (!document.documentElement.hasAttribute("data-view-mode") && footerRef.current && !isSketchDrawingActive()) {
          reveal();
        }
      }, FOCUS_FOOTER_SHOW_MS);
    };

    const scheduleHide = () => {
      if (!visible || pointerInsideFooter || focusInsideFooter || hideTimer !== null) return;
      hideTimer = window.setTimeout(() => {
        hideTimer = null;
        if (!pointerInsideFooter && !focusInsideFooter) hideNow();
      }, FOCUS_FOOTER_HIDE_MS);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!isFocusFooterPointer(event.pointerType)) return;
      if (document.documentElement.hasAttribute("data-view-mode")) {
        hideNow();
        return;
      }
      const footer = footerRef.current;
      if (!footer) {
        hideNow();
        return;
      }

      if (!visible) {
        pointerInsideFooter = false;
        if (event.buttons !== 0 || isFocusFooterBlockedTarget(event.target) || isSketchDrawingActive()) {
          clearShow();
          return;
        }
        if (shouldTriggerFocusFooter(event.clientY, window.innerHeight, event.target)) {
          scheduleShow();
        } else {
          clearShow();
        }
        return;
      }

      const insideFooter = event.target instanceof Node && footer.contains(event.target);
      if (event.buttons !== 0 && !insideFooter) {
        pointerInsideFooter = false;
        hideNow();
        return;
      }

      const footerHeight = footer.offsetHeight || 30;
      const overFooter =
        insideFooter ||
        isAtBottomEdge(event.clientY, window.innerHeight, Math.max(FOCUS_FOOTER_EDGE_PX, footerHeight));

      if (overFooter) {
        pointerInsideFooter = true;
        clearHide();
      } else {
        pointerInsideFooter = false;
        scheduleHide();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      clearShow();
      if (!visible) return;
      const footer = footerRef.current;
      if (!(event.target instanceof Node && footer?.contains(event.target))) {
        pointerInsideFooter = false;
        focusInsideFooter = false;
        if (document.activeElement instanceof HTMLElement && footer?.contains(document.activeElement)) {
          document.activeElement.blur();
        }
        hideNow();
      }
    };

    const onWindowLeave = () => {
      clearShow();
      pointerInsideFooter = false;
      if (visible) scheduleHide();
    };

    const onMouseOut = (event: MouseEvent) => {
      if (event.relatedTarget === null) onWindowLeave();
    };

    const onWindowBlur = () => {
      clearShow();
      pointerInsideFooter = false;
      if (!footerRef.current?.contains(document.activeElement)) {
        focusInsideFooter = false;
        if (visible) scheduleHide();
      }
    };

    const onFocusIn = (event: FocusEvent) => {
      const footer = footerRef.current;
      if (footer && event.target instanceof Node && footer.contains(event.target)) {
        focusInsideFooter = true;
        clearHide();
        if (!document.documentElement.hasAttribute("data-view-mode")) reveal();
      }
    };

    const onFocusOut = (event: FocusEvent) => {
      const footer = footerRef.current;
      if (footer && event.relatedTarget instanceof Node && footer.contains(event.relatedTarget)) {
        focusInsideFooter = true;
        return;
      }
      focusInsideFooter = false;
      scheduleHide();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onWindowLeave);
    window.addEventListener("mouseout", onMouseOut);
    window.addEventListener("blur", onWindowBlur);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);

    return () => {
      clearShow();
      clearHide();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.documentElement.removeEventListener("pointerleave", onWindowLeave);
      window.removeEventListener("mouseout", onMouseOut);
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      setShown(false);
    };
  }, [active, footerRef]);

  return shown;
}
