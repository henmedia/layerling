"use client";

import { useEffect, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { stepChoice } from "@/lib/choiceKeys";
import { isNonTextControl, isTypingTarget } from "@/lib/editorKeyTargets";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { stepFieldByArrow } from "@/lib/wheelAnyField";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";

/**
 * Die Werkzeugtafeln oben rechts - Kanten verrunden und fasen, Aushoehlen,
 * Vervielfaeltigen - lassen sich an ihrer Titelleiste ueber die Arbeitsflaeche
 * ziehen. Sie stehen an derselben Stelle, also teilen sie sich auch den
 * gemerkten Platz. Ein Doppelklick auf die Titelleiste oder das Ablegen an der
 * alten Stelle bringt sie zurueck.
 */
const TOOL_PANEL: MovablePanelOptions = {
  floatingStyle: { right: "auto", bottom: "auto" },
  area: (panel) => panel.ownerDocument.querySelector<HTMLElement>(".workplane-stage"),
  keptHeight: toolPanelKeptHeight,
};

/** About three rows of fields. */
const KEPT_ROWS_HEIGHT = 120;
/** Below this height a picture that stays in sight would cover all the settings under it (Light letters). */
const LOW_PANEL_HEIGHT = 430;

/**
 * Dragged down, a tool panel keeps its title bar, a few rows and its buttons (Cancel, Apply) in view, and so does the
 * next tool that opens at that spot (Discussion #2158). The buttons stick to the panel's foot while it scrolls.
 */
export function toolPanelKeptHeight(panel: HTMLElement): number {
  const header = panel.querySelector<HTMLElement>(":scope > .movable");
  const footer = panel.querySelector<HTMLElement>(":scope > .edge-modifier-footer, :scope > .split-panel-footer, :scope > .top-action-body > .light-letters-footer");
  const headerBottom = header ? header.offsetTop + header.offsetHeight : 0;
  return panel.clientTop * 2 + headerBottom + KEPT_ROWS_HEIGHT + (footer?.offsetHeight ?? 0);
}

/**
 * Escape in a text field, a text box or a list leaves it, as it leaves a number field, and the next one closes the window:
 * these keep their keys from the editor, so Escape did nothing at all there. A field with an Escape of its own comes first.
 */
function leaveFieldOnEscape(event: ReactKeyboardEvent<HTMLElement>) {
  if (event.key !== "Escape" || event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229) return;
  const field = event.target;
  // What a field opens over the page (the list of fonts) is no part of the window, though React hands its keys on.
  if (!(field instanceof HTMLElement) || !event.currentTarget.contains(field) || !isTypingTarget(field)) return;
  if (isNonTextControl(field) && !(field instanceof HTMLSelectElement)) return;
  event.preventDefault();
  markEscapeHandled(event.nativeEvent);
  field.blur();
}

/** The keys a tool window uses itself, also where it is shown large (the tool insert). What a control inside has used already is left alone, and so is what a control opened over the page. */
export function onPanelKeyDown(event: ReactKeyboardEvent<HTMLElement>, arrowKeysTaken: boolean) {
  leaveFieldOnEscape(event);
  if (event.defaultPrevented || event.nativeEvent.isComposing || !(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
  if (!arrowKeysTaken && stepChoice(event.nativeEvent)) {
    event.preventDefault();
    // The editor's own arrow keys listen on the window: they would move the body.
    event.stopPropagation();
  } else if (stepFieldByArrow(event.nativeEvent)) {
    event.preventDefault();
  }
}

export type MovableHandleProps = ReturnType<typeof useMovablePanel>["handleProps"];

export function MovableToolPanel({
  className,
  ariaLabel,
  focusOnOpen = false,
  arrowKeysTaken = false,
  children,
}: {
  className: string;
  ariaLabel: string;
  /** The panel takes the keyboard focus when it opens and gives it back when it closes. */
  focusOnOpen?: boolean;
  /** The tool uses the arrow keys itself, as Split does to move its plane: on a choice too, they stay with it. */
  arrowKeysTaken?: boolean;
  /** Bekommt die Griffe fuer die Titelleiste. */
  children: (handleProps: MovableHandleProps) => ReactNode;
}) {
  const movable = useMovablePanel<HTMLElement>("layerling.editor.toolPanelPosition", TOOL_PANEL);
  const { panelRef } = movable;
  useEffect(() => {
    if (!focusOnOpen) return;
    const panel = panelRef.current;
    if (!panel) return;
    const active = document.activeElement;
    const previousFocus = active instanceof HTMLElement && active !== document.body && !panel.contains(active) ? active : null;
    if (!panel.contains(active)) panel.focus({ preventScroll: true });
    return () => {
      const now = document.activeElement;
      if (previousFocus?.isConnected && (!now || now === document.body || panel.contains(now))) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [focusOnOpen, panelRef]);
  const { maxHeight } = movable.style ?? {};
  return (
    <aside
      ref={movable.panelRef}
      className={`${className} ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
      style={movable.style}
      tabIndex={focusOnOpen ? -1 : undefined}
      aria-label={ariaLabel}
      data-help-panel={ariaLabel}
      data-low={typeof maxHeight === "number" && maxHeight < LOW_PANEL_HEIGHT ? "" : undefined}
      onKeyDown={(event) => onPanelKeyDown(event, arrowKeysTaken)}
    >
      {children(movable.handleProps)}
    </aside>
  );
}
