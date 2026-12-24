import { useCallback, useLayoutEffect } from "react";
import { flushSync } from "react-dom";
import { editorKeysHeld, isTypingTarget } from "@/lib/editorKeyTargets";
import { vaseStepsUnderWay, vasesWaiting } from "@/lib/vaseDraft";

/**
 * The drawing board and the vase's own cards in the panel (their ids: vase-form-…, vase-pattern-…): what they ask for is
 * laid over what is on its way. The rest of the panel works on the shape as any tool does.
 */
const VASE_CONTROLS = '.vase-drawing-window, .shape-inspector [id^="vase-"], .shape-inspector [aria-controls^="vase-"]';

/** What a click does something on, or a press begins a drag with. */
const CONTROLS = '.scrubbable, .outliner-drag-handle, [draggable="true"], button, a, input, select, textarea, label, summary, [role="button"], [role^="menuitem"], [role="option"], [role="tab"], [role="treeitem"]';

/**
 * Every press and every key has the vases let go of a moment ago finished first (vaseDraft.ts), ahead of whatever it
 * does. Only the cards and the drawing board of a vase go on without it, for that very vase: `selected` tells whose they
 * are. A press in the 3D view counts too: it picks a body, and a handle starts from the size it finds; but not another
 * button of the mouse, which turns the camera or opens a menu. The click counts besides the press: at the press a field
 * of the panel may still hold the vase, its blur comes in between. In Safari a button takes no focus and the field goes on
 * holding it: a press or a click on any control outside those cards has that vase let go of too, or the command, or a drag
 * that begins there, would take the vase as it was before. A click on no control does nothing: a slider let go of beside the panel ends in one. Behind the start
 * page or a dialog nothing is done.
 *
 * Returns what has them finished (`settle`) and drawn at once: whatever comes next in the same event, a command or a
 * listener that holds the shapes of the last render, finds the finished vase. Nothing is drawn where no vase waits.
 */
export function useVasesSettledFirst(settle: (but?: string, letGo?: boolean) => void, selected: { readonly current: readonly string[] }) {
  const settleDrawn = useCallback((but?: string) => {
    if (vasesWaiting(but)) flushSync(() => settle(but));
  }, [settle]);
  // A layout effect: ahead of the listeners the rest of the editor puts on the window, the keys of your own among them.
  useLayoutEffect(() => {
    const own = (target: Element | null, key: KeyboardEvent | null) => {
      if (selected.current.length !== 1 || !target?.closest(VASE_CONTROLS)) return undefined;
      if (key) {
        // A shortcut is for the design. So is Escape in the panel, and a plain key on one of its buttons.
        if (key.ctrlKey || key.metaKey) return undefined;
        const forControl = isTypingTarget(target) || /^(Enter| |Tab|Arrow.*)$/.test(key.key);
        if (!target.closest(".vase-drawing-window") && (key.key === "Escape" || !forControl)) return undefined;
      }
      return selected.current[0];
    };
    const onEvent = (event: Event) => {
      const held = event.type !== "keydown" && vaseStepsUnderWay();
      // First, as it holds for nearly every press and key: nothing waits, and nothing is looked up.
      if (!(held || vasesWaiting()) || (event instanceof MouseEvent && event.button !== 0) || editorKeysHeld()) return;
      const target = event.target instanceof Element ? event.target : null;
      const control = event.type !== "keydown" && Boolean(target?.closest(CONTROLS));
      if (event.type === "click" && !control) return;
      if (held && control && !target?.closest(VASE_CONTROLS)) flushSync(() => settle(undefined, true));
      else settleDrawn(own(target, event instanceof KeyboardEvent ? event : null));
    };
    window.addEventListener("pointerdown", onEvent, true);
    window.addEventListener("click", onEvent, true);
    window.addEventListener("keydown", onEvent, true);
    return () => {
      window.removeEventListener("pointerdown", onEvent, true);
      window.removeEventListener("click", onEvent, true);
      window.removeEventListener("keydown", onEvent, true);
    };
  }, [settle, settleDrawn, selected]);
  return settleDrawn;
}
