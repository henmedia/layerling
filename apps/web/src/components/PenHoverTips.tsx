"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { isNonTextControl, isTypingTarget } from "@/lib/editorKeyTargets";
import { isAppleTouchDevice } from "@/lib/fileAccept";
import { ToolCardPicture } from "@/components/ToolCardPicture";
import { getLanguage } from "@/lib/i18n";
import { inlineHelpCardFor, settingCardOf } from "@/lib/settingHelpCard";
import { loadToolCards, toolWithCard, type ToolCard } from "@/lib/toolCardIndex";
import { holdTitle, hoverTipFor, hoverTitled, hoverTitleOf, PEN_TIP_HEIGHT, penTipPosition, sideTipPosition, type PenTipRect } from "@/lib/penHoverTip";

/** The pointer has to rest on a control this long before its name appears, as a mouse waits for a tooltip. */
const SHOW_DELAY_MS = 350;
/** And this long before a tool explains itself in a card (Discussion #3140): whoever knows the tool has clicked by then. */
const CARD_DELAY_MS = 1000;
/** Half of .tool-help-card's width. */
const CARD_HALF_WIDTH = 160;

/** How long after a key press or wheel turn setting cards stay quiet so typing/scrolling is undisturbed. */
const TYPING_QUIET_MS = 2000;

/** `height` is the bubble's height the place was worked out for; `anchor`, `bar` and `preferAbove` work it out again. */
type Tip = { text: string; left: number; top: number; above: boolean; height: number; maxWidth?: number; anchor: PenTipRect; bar?: PenTipRect; preferAbove: boolean; card?: ToolCard };

/**
 * Where a card hangs: for a vertical bar (the view bar, measure bar or vertical favourites bar), beside the whole bar
 * so neighbouring buttons stay clear; for a ribbon row or horizontal bar, at its button's middle under the whole row.
 */
function cardAnchor(element: Element): { anchor: PenTipRect; bar?: PenTipRect } {
  const box = element.getBoundingClientRect();
  const rect = { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
  const library = element.closest(".shape-menu-dropdown")?.getBoundingClientRect();
  if (library && library.width > 0 && library.height > 0) {
    return { anchor: rect, bar: { left: library.left, right: library.right, top: library.top, bottom: library.bottom } };
  }
  const panel = element.closest(".shape-inspector, .edge-modifier-panel, .split-panel, .top-action-panel, .mesh-compare, .mesh-compare-panel, .workspace-modal-card, [data-help-panel]")?.getBoundingClientRect();
  if (panel && panel.width > 0 && panel.height > 0) {
    return { anchor: rect, bar: { left: panel.left, right: panel.right, top: panel.top, bottom: panel.bottom } };
  }
  const bar = element.closest(".camera-controls")?.getBoundingClientRect();
  if (bar && bar.width > 0 && bar.height > 0) {
    // A floating favourites bar laid out as a single horizontal row behaves like a ribbon row.
    if (bar.width > bar.height * 1.4 && bar.height < 120) {
      return { anchor: { left: box.left, right: box.right, top: bar.top, bottom: bar.bottom } };
    }
    return { anchor: rect, bar: { left: bar.left, right: bar.right, top: bar.top, bottom: bar.bottom } };
  }
  const row = element.closest(".toolbar-section-tools")?.getBoundingClientRect();
  const beside = row && row.height > 0 && row.height < 200 ? row : box;
  return { anchor: { left: box.left, right: box.right, top: beside.top, bottom: beside.bottom } };
}

function isRtlDocument() {
  return document.documentElement.dir === "rtl" || getComputedStyle(document.documentElement).direction === "rtl";
}

function cardPosition(
  anchor: PenTipRect,
  bar: PenTipRect | undefined,
  viewport: { width: number; height: number },
  height: number,
  width = CARD_HALF_WIDTH * 2,
): { left: number; top: number; above: boolean; maxWidth?: number } {
  return bar
    ? sideTipPosition(anchor, bar, viewport, height, width, isRtlDocument())
    : penTipPosition(anchor, viewport, false, height, width / 2);
}

function runsAsInstalledApp() {
  return window.matchMedia("(display-mode: standalone)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/**
 * On an iPad the Apple Pencil hovers above the screen, and Safari reports it as a pen that moves without
 * a button down - but it shows no title text for it, which a mouse does (#495). So a pen resting on a
 * control with a title shows that text in a small bubble, after a moment. In layerling installed as an
 * app the browser's own tooltip comes late or not at all (#1013), so there the mouse gets the bubble too.
 * While the bubble is in charge of a control its title is held back, or the browser's tooltip would
 * come up as well.
 *
 * A tool of the ribbon goes on from its name to a card that says what it does, with a picture (Discussion #3140). For those
 * the bubble is in charge in every browser: a tooltip of the browser would lie over the card.
 */
/** `skip`: controls that get no bubble, as the hover hints are off over them (the workplane, Discussion #2459). */
export function PenHoverTips({ skip, cards = false, placing = false }: { skip?: (element: Element) => boolean; cards?: boolean; placing?: boolean } = {}) {
  const [tip, setTip] = useState<Tip | null>(null);
  const skipRef = useRef(skip);
  skipRef.current = skip;
  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const placingRef = useRef(placing);
  placingRef.current = placing;
  const hideRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (placing) hideRef.current?.();
  }, [placing]);

  useEffect(() => {
    const place = {
      appleTouch: isAppleTouchDevice(navigator.userAgent, navigator.maxTouchPoints ?? 0),
      installedApp: runsAsInstalledApp(),
    };
    let current: HTMLElement | null = null;
    let release: (() => void) | null = null;
    let timer: number | undefined;
    let cardTimer: number | undefined;
    let selectOpen = false;
    let openSelect: HTMLSelectElement | null = null;
    let ignoreNextSelectClick = false;
    let lastEditActivityAt = -Infinity;
    let keyboardNav = false;
    let focusedTarget: HTMLElement | null = null;
    const isEditingField = () => selectOpen || (Date.now() - lastEditActivityAt < TYPING_QUIET_MS);
    const clearSelect = () => {
      selectOpen = false;
      openSelect = null;
      ignoreNextSelectClick = false;
    };
    const quiet = () => {
      window.clearTimeout(timer);
      window.clearTimeout(cardTimer);
      cardTimer = undefined;
      setTip(null);
    };
    const hide = () => {
      quiet();
      release?.();
      release = null;
      current = null;
      focusedTarget = null;
    };
    hideRef.current = hide;
    const onPointerDown = (event: PointerEvent) => {
      keyboardNav = false;
      const sel = event.target instanceof Element ? event.target.closest("select") : null;
      if (sel) {
        if (selectOpen && openSelect === sel) {
          clearSelect();
          ignoreNextSelectClick = true;
        } else {
          selectOpen = true;
          openSelect = sel;
          ignoreNextSelectClick = true;
        }
        hide();
        return;
      }
      clearSelect();
      quiet();
    };
    const onClick = (event: MouseEvent) => {
      const sel = event.target instanceof Element ? event.target.closest("select") : null;
      if (!sel) {
        if (selectOpen) clearSelect();
        return;
      }
      if (ignoreNextSelectClick) {
        ignoreNextSelectClick = false;
        return;
      }
      if (selectOpen) clearSelect();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        keyboardNav = true;
        clearSelect();
        quiet();
        return;
      }
      lastEditActivityAt = Date.now();
      if (event.target instanceof HTMLSelectElement) {
        if (selectOpen && (event.key === "Enter" || event.key === "Escape" || event.key === "Tab")) {
          clearSelect();
          quiet();
          return;
        }
        if (event.key === " " || event.key === "Enter" || event.key === "ArrowDown" || event.key === "ArrowUp") {
          selectOpen = true;
          openSelect = event.target;
          ignoreNextSelectClick = false;
          hide();
          return;
        }
      }
      if (event.key === "Escape") clearSelect();
      quiet();
    };
    const onInput = (event: Event) => {
      if (isTypingTarget(event.target) && !isNonTextControl(event.target)) {
        lastEditActivityAt = Date.now();
        hide();
      }
    };
    const onWheel = () => {
      lastEditActivityAt = Date.now();
      hide();
    };
    const onChange = () => {
      clearSelect();
      hide();
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!keyboardNav || !cardsRef.current || placingRef.current || selectOpen) return;
      if (document.body.classList.contains("help-mode")) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (!target) return;
      const inline = inlineHelpCardFor(target);
      if (!inline || skipRef.current?.(inline.element)) {
        if (focusedTarget) hide();
        return;
      }
      hide();
      current = inline.element;
      focusedTarget = target;
      const prevDescribedBy = target.getAttribute("aria-describedby");
      const tokens = prevDescribedBy ? prevDescribedBy.split(/\s+/).filter(Boolean) : [];
      if (!tokens.includes("pen-hover-tip")) {
        target.setAttribute("aria-describedby", [...tokens, "pen-hover-tip"].join(" "));
      }
      release = () => {
        if (prevDescribedBy === null) target.removeAttribute("aria-describedby");
        else target.setAttribute("aria-describedby", prevDescribedBy);
      };
      const { anchor, bar } = cardAnchor(inline.element);
      const position = cardPosition(anchor, bar, { width: window.innerWidth, height: window.innerHeight }, PEN_TIP_HEIGHT);
      setTip({ text: inline.title, left: position.left, top: position.top, above: position.above, height: PEN_TIP_HEIGHT, maxWidth: position.maxWidth, anchor, bar, preferAbove: false, card: inline.card });
    };
    const onFocusOut = (event: FocusEvent) => {
      if (event.target instanceof HTMLSelectElement) clearSelect();
      if (focusedTarget && event.target === focusedTarget) hide();
    };
    // A field reached with Tab is often rolled into view only then: its card goes along instead of going away at once.
    // On viewport rotation/resize, a keyboard-focused card repositions for the new screen while a hovered card closes.
    const onScrollOrResize = () => {
      if (!focusedTarget || !current || !current.isConnected) {
        hide();
        return;
      }
      const { anchor, bar } = cardAnchor(current);
      setTip((shown) => {
        if (!shown) return shown;
        const position = cardPosition(anchor, bar, { width: window.innerWidth, height: window.innerHeight }, shown.height);
        return { ...shown, left: position.left, top: position.top, above: position.above, maxWidth: position.maxWidth, anchor, bar };
      });
    };
    const onWindowBlur = () => {
      clearSelect();
      hide();
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch" || event.buttons !== 0) return;
      if (placingRef.current) {
        if (current) hide();
        return;
      }
      const helpMode = document.body.classList.contains("help-mode");
      const inline = cardsRef.current && !helpMode ? settingCardOf(event.target) : null;
      if (inline) {
        if (isEditingField() || skipRef.current?.(inline.element)) {
          if (current) hide();
          return;
        }
        if (inline.element === current) return;
        hide();
        current = inline.element;
        const holdTarget = inline.element;
        const labelOwner = holdTarget.closest("label[title]") as HTMLElement | null;
        const releaseSelf = holdTitle(holdTarget);
        const releaseLabel = labelOwner && labelOwner !== holdTarget ? holdTitle(labelOwner) : null;
        release = () => {
          releaseLabel?.();
          releaseSelf();
        };
        if (hoverTitleOf(holdTarget) && hoverTipFor(event.pointerType, place)) {
          timer = window.setTimeout(() => {
            const text = hoverTitleOf(holdTarget);
            if (!text || !holdTarget.isConnected || isEditingField()) return;
            const box = holdTarget.getBoundingClientRect();
            const anchor = { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
            const preferAbove = event.pointerType === "mouse";
            const position = penTipPosition(anchor, { width: window.innerWidth, height: window.innerHeight }, preferAbove);
            setTip({ text, left: position.left, top: position.top, above: position.above, height: PEN_TIP_HEIGHT, anchor, preferAbove });
          }, SHOW_DELAY_MS);
        }
        cardTimer = window.setTimeout(() => {
          if (current !== holdTarget || !holdTarget.isConnected || isEditingField()) return;
          const fresh = settingCardOf(holdTarget);
          if (!fresh) return;
          const { anchor, bar } = cardAnchor(holdTarget);
          const position = cardPosition(anchor, bar, { width: window.innerWidth, height: window.innerHeight }, PEN_TIP_HEIGHT);
          setTip({ text: fresh.title, left: position.left, top: position.top, above: position.above, height: PEN_TIP_HEIGHT, maxWidth: position.maxWidth, anchor, bar, preferAbove: false, card: fresh.card });
        }, CARD_DELAY_MS);
        return;
      }
      const found = hoverTitled(event.target);
      // Interactive Help explains the tools itself, on a click.
      const tool = found && cardsRef.current && !helpMode ? toolWithCard(found.element) : "";
      if (!found || (!tool && !hoverTipFor(event.pointerType, place)) || skipRef.current?.(found.element)) {
        if (current) hide();
        return;
      }
      if (found.element === current) return;
      hide();
      current = found.element;
      release = holdTitle(found.element);
      timer = window.setTimeout(() => {
        // The text is read now: a control may have changed its title while the pointer waited.
        const text = hoverTitleOf(found.element);
        if (!text || !found.element.isConnected) return;
        const box = found.element.getBoundingClientRect();
        const anchor = { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
        const preferAbove = event.pointerType === "mouse";
        const position = penTipPosition(anchor, { width: window.innerWidth, height: window.innerHeight }, preferAbove);
        setTip({ text, left: position.left, top: position.top, above: position.above, height: PEN_TIP_HEIGHT, anchor, preferAbove });
      }, SHOW_DELAY_MS);
      if (!tool) return;
      const loading = loadToolCards(getLanguage());
      cardTimer = window.setTimeout(() => {
        const asked = cardTimer;
        void loading.then((index) => {
          const card = index?.[tool];
          const text = hoverTitleOf(found.element);
          // Meanwhile the pointer may have moved on, or a click put the bubble away.
          if (!card || !text || cardTimer !== asked || current !== found.element || !found.element.isConnected) return;
          const { anchor, bar } = cardAnchor(found.element);
          const position = cardPosition(anchor, bar, { width: window.innerWidth, height: window.innerHeight }, PEN_TIP_HEIGHT);
          setTip({ text, left: position.left, top: position.top, above: position.above, height: PEN_TIP_HEIGHT, maxWidth: position.maxWidth, anchor, bar, preferAbove: false, card });
        });
      }, CARD_DELAY_MS);
    };
    // A click or a key only puts the bubble away: like the browser's tooltip it stays away until the
    // pointer moves on to another control, and so does the title.
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("dragstart", hide, true);
    window.addEventListener("pointercancel", hide, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("input", onInput, true);
    window.addEventListener("change", onChange, true);
    window.addEventListener("focusin", onFocusIn, true);
    window.addEventListener("focusout", onFocusOut, true);
    window.addEventListener("wheel", onWheel, { capture: true, passive: true });
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("orientationchange", onScrollOrResize);
    window.addEventListener("blur", onWindowBlur);
    document.addEventListener("pointerleave", hide);
    return () => {
      hide();
      hideRef.current = null;
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("dragstart", hide, true);
      window.removeEventListener("pointercancel", hide, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("input", onInput, true);
      window.removeEventListener("change", onChange, true);
      window.removeEventListener("focusin", onFocusIn, true);
      window.removeEventListener("focusout", onFocusOut, true);
      window.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("orientationchange", onScrollOrResize);
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("pointerleave", hide);
    };
  }, []);

  // A long name runs over several lines: its place is worked out again with the height it really has,
  // before it is painted, so a tall bubble at the top of the window goes below its control (#1333).
  const bubble = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!tip || !bubble.current) return;
    const rect = bubble.current.getBoundingClientRect();
    const height = Math.ceil(rect.height);
    if (!height || height === tip.height) return;
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    const position = tip.card
      ? cardPosition(tip.anchor, tip.bar, viewport, height, CARD_HALF_WIDTH * 2)
      : { ...penTipPosition(tip.anchor, viewport, tip.preferAbove, height), maxWidth: undefined };
    setTip({ ...tip, left: position.left, top: position.top, above: position.above, maxWidth: position.maxWidth, height });
  }, [tip]);

  if (!tip) return null;
  return (
    <div id="pen-hover-tip" ref={bubble} className={`pen-hover-tip${tip.above ? " pen-hover-tip-above" : ""}${tip.card ? " tool-help-card" : ""}`} role="tooltip" style={{ left: tip.left, top: tip.top, ...(tip.maxWidth ? { width: tip.maxWidth } : {}) }}>
      {tip.card ? (
        <>
          <strong>{tip.text}</strong>
          <ToolCardPicture card={tip.card} key={tip.card.p} />
          <p>{tip.card.t}</p>
        </>
      ) : tip.text}
    </div>
  );
}
