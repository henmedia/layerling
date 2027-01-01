import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { groupsToCollapse } from "@/lib/toolbarCollapse";
import { subscribeToToolbarSize } from "@/lib/toolbarSize";
import { editorStageActive } from "@/lib/editorKeyTargets";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";

/** Sent to the ribbon's content to shut every opened folded group and drop a pending one (a group's menu opens). */
export const CLOSE_FOLDED_GROUPS_EVENT = "layerling:close-folded-groups";

/** How long the pointer rests on a folded group before it opens, and how long it may be away before it closes, in ms. */
const OPEN_DELAY = 120;
const CLOSE_DELAY = 300;

/** The px left free at the end of the bar, so a group does not touch the window's edge. */
const SLACK = 6;

/**
 * Folds the groups of the ribbon the window has no room for (see `groupsToCollapse`): a group with `data-collapse` gets
 * `data-collapsed`, shows one button under its name, and opens its tools beneath it while the pointer rests on it or after a
 * tap (`data-open`, "start" or "end" by the side of the window it opens towards). The attributes are set on the elements
 * themselves, not through React, so the bar is measured and folded in the same frame, before it is drawn.
 *
 * The arrow under a group with buttons taken out (#3319, `data-more` in SecondaryToolbar) works the same way, folded or
 * not: `data-more-open` on the group shows its box of those buttons.
 */
export function useToolbarCollapse(contentRef: RefObject<HTMLElement | null>, enabled: boolean) {
  const signatureRef = useRef("");
  const widthRef = useRef<number | null>(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  // After every render: fit again when anything that changes the widths changed - the window, the tools, the language.
  // Width changes are driven by ResizeObserver below once measured, so ordinary editor updates (selection, typing,
  // colour change, hiding) do not read clientWidth and force a synchronous full-document reflow on every commit.
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const root = document.documentElement;
    // The folding chosen for each group (#1551) counts too: it changes in the settings while the bar stays as wide.
    const sections = content.getElementsByClassName("toolbar-section");
    let folds = "";
    for (let i = 0; i < sections.length; i += 1) {
      const section = sections[i] as HTMLElement;
      const group = section.dataset.group;
      if (group === undefined) continue;
      if (folds) folds += ",";
      folds += `${group}:${section.dataset.collapse ?? ""}:${section.dataset.fold ?? ""}`;
    }
    // The arrow was switched off, or its last button brought back, while its box was open: the mark goes with it.
    content.querySelectorAll<HTMLElement>(".toolbar-section[data-more-open]").forEach((section) => {
      if (!section.querySelector("[data-more]")) resetMoreBox(section);
    });
    // The buttons taken out and their arrow take no room: counted with the others, taking one out would
    // leave the number as it was, and the bar would not use the room it left (#3319).
    const buttonCount = content.getElementsByTagName("button").length - content.querySelectorAll("[data-more] button").length;
    const observeWidth = typeof ResizeObserver !== "undefined";
    const nonLayoutSignature = `${enabled}|${buttonCount}|${root.lang}|${root.dataset.toolbarSize ?? ""}|${folds}`;
    if (observeWidth && widthRef.current !== null && widthRef.current > 0 && nonLayoutSignature === signatureRef.current) {
      return;
    }
    const currentWidth = content.clientWidth;
    const signature = observeWidth ? nonLayoutSignature : `${nonLayoutSignature}|${currentWidth}`;
    if (signature === signatureRef.current && widthRef.current === currentWidth) return;
    widthRef.current = currentWidth;
    signatureRef.current = signature;
    fitToolbar(content, enabled);
  });

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    let width = widthRef.current ?? content.clientWidth;
    widthRef.current = width;
    const refit = () => {
      width = content.clientWidth;
      widthRef.current = width;
      signatureRef.current = "";
      fitToolbar(content, enabledRef.current);
    };
    // Only a new width counts: folding changes the bar's height, and that must not start it over.
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      const nextWidth = content.clientWidth;
      if (nextWidth === width) return;
      width = nextWidth;
      widthRef.current = nextWidth;
      refit();
    });
    observer?.observe(content);
    // A new control size makes every group wider or narrower while the window stays as it is: fit again at once, or the
    // bar keeps the folds of the size before - two rows on Large, groups folded for nothing on Small (Discussion #1502).
    const stopSizeChange = subscribeToToolbarSize(refit);
    // The labels are measured in the font they are drawn in.
    void document.fonts?.ready.then(refit);

    const timers = new Map<HTMLElement, number>();
    // Groups the resting pointer opened: the click that follows keeps them open instead of closing them again (#1148).
    const openedByHover = new WeakSet<HTMLElement>();
    const later = (section: HTMLElement, delay: number, action: () => void) => {
      window.clearTimeout(timers.get(section));
      timers.set(section, window.setTimeout(action, delay));
    };
    const folded = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>(".toolbar-section[data-collapsed]") : null);
    const closeAll = (except?: HTMLElement) => {
      content.querySelectorAll<HTMLElement>(".toolbar-section[data-open]").forEach((section) => {
        if (section !== except) close(section);
      });
      closeMores(except);
    };
    const open = (section: HTMLElement) => {
      window.clearTimeout(timers.get(section));
      closeAll(section);
      if (section.hasAttribute("data-open")) return;
      section.setAttribute("data-open", "start");
      section.querySelector("[data-collapse-trigger]")?.setAttribute("aria-expanded", "true");
      // Near the right edge the tools open towards the left, so none of them lies outside the window.
      const tools = section.querySelector<HTMLElement>(":scope > .toolbar-section-tools:not(.toolbar-collapse-box), :scope > .action-buttons");
      // Measured from its own place, never from a push left over from before.
      tools?.style.removeProperty("margin-right");
      if (tools && tools.getBoundingClientRect().right > window.innerWidth - 8) {
        section.setAttribute("data-open", "end");
        // Wider than the room left of its group's right edge (a long list of favourites on a narrow window), the box
        // ran out on the left: it is pushed right as far as the window allows.
        const left = tools.getBoundingClientRect().left;
        if (left < 8) tools.style.marginRight = `${Math.round(left - 8)}px`;
      }
    };
    function close(section: HTMLElement) {
      window.clearTimeout(timers.get(section));
      openedByHover.delete(section);
      closeMore(section);
      resetOpenBox(section);
    }

    // The arrow of the buttons taken out (#3319): its timers and its "opened by the resting pointer" are its own, as it
    // opens inside a group that may be open or folded.
    const moreTimers = new Map<HTMLElement, number>();
    const moreOpenedByHover = new WeakSet<HTMLElement>();
    const moreLater = (section: HTMLElement, delay: number, action: () => void) => {
      window.clearTimeout(moreTimers.get(section));
      moreTimers.set(section, window.setTimeout(action, delay));
    };
    const moreOf = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>("[data-more]") : null);
    const openMore = (section: HTMLElement) => {
      window.clearTimeout(moreTimers.get(section));
      closeAll(section);
      if (section.hasAttribute("data-more-open")) return;
      section.setAttribute("data-more-open", "");
      section.querySelector("[data-more-trigger]")?.setAttribute("aria-expanded", "true");
      // It opens centred under its arrow; near an edge of the window it is pushed back inside.
      const box = section.querySelector<HTMLElement>("[data-more-box]");
      if (!box) return;
      const { left, right } = box.getBoundingClientRect();
      const shift = left < 8 ? 8 - left : Math.min(0, window.innerWidth - 8 - right);
      if (shift) box.style.setProperty("--toolbar-more-shift", `${Math.round(shift)}px`);
    };
    function closeMore(section: HTMLElement) {
      window.clearTimeout(moreTimers.get(section));
      moreOpenedByHover.delete(section);
      resetMoreBox(section);
    }
    function closeMores(except?: HTMLElement) {
      // A box that waits to open under the resting mouse is called off too, or it opened after the press or Escape.
      moreTimers.forEach((timer, section) => {
        if (section !== except) window.clearTimeout(timer);
      });
      content!.querySelectorAll<HTMLElement>(".toolbar-section[data-more-open]").forEach((section) => {
        if (section !== except) closeMore(section);
      });
    }
    const moreOver = (event: PointerEvent) => {
      const section = moreOf(event.target)?.closest<HTMLElement>(".toolbar-section");
      if (!section) return;
      moreLater(section, section.hasAttribute("data-more-open") ? 0 : OPEN_DELAY, () => {
        if (!section.hasAttribute("data-more-open")) moreOpenedByHover.add(section);
        openMore(section);
      });
    };
    const moreOut = (event: PointerEvent) => {
      const more = moreOf(event.target);
      const section = more?.closest<HTMLElement>(".toolbar-section");
      if (!more || !section || (event.relatedTarget instanceof Node && more.contains(event.relatedTarget))) return;
      moreLater(section, CLOSE_DELAY, () => closeMore(section));
    };

    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      moreOver(event);
      const section = folded(event.target);
      if (!section) return;
      // A folded button that is a tool of its own is there to be clicked; the group opens from the tab under it.
      if (!section.hasAttribute("data-open") && event.target instanceof Element && event.target.closest("[data-collapse-action]")) return;
      later(section, section.hasAttribute("data-open") ? 0 : OPEN_DELAY, () => {
        if (!section.hasAttribute("data-open")) openedByHover.add(section);
        open(section);
      });
    };
    const onPointerOut = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      moreOut(event);
      const section = folded(event.target);
      if (!section || (event.relatedTarget instanceof Node && section.contains(event.relatedTarget))) return;
      later(section, CLOSE_DELAY, () => close(section));
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const moreSection = moreOf(target)?.closest<HTMLElement>(".toolbar-section");
      if (moreSection && target) {
        if (target.closest("[data-more-trigger]")) {
          if (moreOpenedByHover.has(moreSection)) moreOpenedByHover.delete(moreSection);
          else if (moreSection.hasAttribute("data-more-open")) closeMore(moreSection);
          else openMore(moreSection);
          return;
        }
        const picked = target.closest("button");
        if (picked && !picked.hasAttribute("aria-haspopup")) window.setTimeout(() => closeMore(moreSection), 0);
      }
      const section = folded(target);
      if (!section || !target) return;
      if (target.closest("[data-collapse-trigger]")) {
        if (openedByHover.has(section)) openedByHover.delete(section);
        else if (section.hasAttribute("data-open")) close(section);
        else open(section);
        return;
      }
      // A tool picked from an opened group closes it; a button that opens a menu of its own keeps it open.
      const button = target.closest("button");
      if (button && !button.hasAttribute("aria-haspopup") && section.hasAttribute("data-open")) window.setTimeout(() => close(section), 0);
    };
    const onOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || !content.contains(event.target)) closeAll();
      else {
        // A press in the box of the buttons taken out is the click that runs one of them.
        const more = moreOf(event.target)?.closest<HTMLElement>(".toolbar-section");
        if (!folded(event.target)) closeAll(more ?? undefined);
        else closeMores(more ?? undefined);
      }
    };
    // An Escape that closes an opened group is used up, so the tool or the selection behind it stays (round 35);
    // with no group open it goes on to the editor. On document, so it runs before the editor's listener on window.
    const onKey = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key !== "Escape" || event.defaultPrevented || escapeWasHandled(event) || !editorStageActive()) return;
      // The box of the buttons taken out shuts first, then the folded group it opened from.
      const more = content.querySelector<HTMLElement>(".toolbar-section[data-more-open]");
      if (!more && !content.querySelector(".toolbar-section[data-open]")) return;
      if (more) {
        const box = more.querySelector("[data-more-box]");
        if (box?.contains(document.activeElement)) more.querySelector<HTMLElement>("[data-more-trigger]")?.focus();
        closeMores();
      } else closeAll();
      markEscapeHandled(event);
    };
    const onCloseAll = () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      moreTimers.forEach((timer) => window.clearTimeout(timer));
      closeAll();
    };
    content.addEventListener(CLOSE_FOLDED_GROUPS_EVENT, onCloseAll);
    content.addEventListener("pointerover", onPointerOver);
    content.addEventListener("pointerout", onPointerOut);
    content.addEventListener("click", onClick);
    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("keydown", onKey);
    return () => {
      observer?.disconnect();
      stopSizeChange();
      timers.forEach((timer) => window.clearTimeout(timer));
      moreTimers.forEach((timer) => window.clearTimeout(timer));
      content.removeEventListener(CLOSE_FOLDED_GROUPS_EVENT, onCloseAll);
      content.removeEventListener("pointerover", onPointerOver);
      content.removeEventListener("pointerout", onPointerOut);
      content.removeEventListener("click", onClick);
      document.removeEventListener("pointerdown", onOutside, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [contentRef]);
}

/**
 * A group's opened box shut: its push back inside a narrow window goes with it, or unfolded on a wider window it
 * covered the next group, and opened again it was measured from where the push had left it.
 */
function resetOpenBox(section: HTMLElement) {
  resetMoreBox(section);
  section.removeAttribute("data-open");
  section.querySelector("[data-collapse-trigger]")?.setAttribute("aria-expanded", "false");
  section.querySelector<HTMLElement>(":scope > .toolbar-section-tools:not(.toolbar-collapse-box), :scope > .action-buttons")?.style.removeProperty("margin-right");
}

/** The box of a group's taken-out buttons shut (#3319), and its push back inside the window with it. */
function resetMoreBox(section: HTMLElement) {
  section.removeAttribute("data-more-open");
  section.querySelector("[data-more-trigger]")?.setAttribute("aria-expanded", "false");
  section.querySelector<HTMLElement>("[data-more-box]")?.style.removeProperty("--toolbar-more-shift");
}

/**
 * Opens every group, measures the bar and folds what does not fit. A group set to stay folded (`data-fold="always"`,
 * Discussion #1551) folds before the bar is measured, also while the pin keeps the others open: it was asked for.
 */
function fitToolbar(content: HTMLElement, enabled: boolean) {
  const sections = [...content.querySelectorAll<HTMLElement>(".toolbar-section")];
  sections.forEach((section) => {
    if (section.hasAttribute("data-open")) resetOpenBox(section);
    else if (section.hasAttribute("data-more-open")) resetMoreBox(section);
    if (section.dataset.fold === "always" && section.dataset.collapse) section.setAttribute("data-collapsed", "");
    else section.removeAttribute("data-collapsed");
  });
  if (!enabled || content.clientWidth === 0) return;
  const groups = sections
    .filter((section) => section.getClientRects().length > 0)
    .map((section, index) => {
      const style = getComputedStyle(section);
      const priority = section.hasAttribute("data-collapsed") ? Number.NaN : Number(section.dataset.collapse);
      return {
        key: String(index),
        width: section.getBoundingClientRect().width + (parseFloat(style.marginLeft) || 0) + (parseFloat(style.marginRight) || 0),
        priority: Number.isFinite(priority) && priority > 0 ? priority : null,
        section,
      };
    });
  const fold = new Set(groupsToCollapse(groups, content.clientWidth - SLACK));
  groups.forEach((group) => {
    if (group.section.hasAttribute("data-collapsed")) return;
    if (fold.has(group.key)) group.section.setAttribute("data-collapsed", "");
  });
}
