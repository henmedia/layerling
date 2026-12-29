"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { isAppleTouchDevice } from "@/lib/fileAccept";
import { ToolCardPicture } from "@/components/ToolCardPicture";
import { getLanguage } from "@/lib/i18n";
import { loadToolCards, toolWithCard, type ToolCard } from "@/lib/toolCardIndex";
import { holdTitle, hoverTipFor, hoverTitled, hoverTitleOf, PEN_TIP_HEIGHT, penTipPosition, sideTipPosition, type PenTipRect } from "@/lib/penHoverTip";

/** The pointer has to rest on a control this long before its name appears, as a mouse waits for a tooltip. */
const SHOW_DELAY_MS = 350;
/** And this long before a tool explains itself in a card (Discussion #3140): whoever knows the tool has clicked by then. */
const CARD_DELAY_MS = 1000;
/** Half of .tool-help-card's width. */
const CARD_HALF_WIDTH = 160;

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
    };
    hideRef.current = hide;
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch" || event.buttons !== 0) return;
      if (placingRef.current) {
        if (current) hide();
        return;
      }
      const found = hoverTitled(event.target);
      // Interactive Help explains the tools itself, on a click.
      const tool = found && cardsRef.current && !document.body.classList.contains("help-mode") ? toolWithCard(found.element) : "";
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
    window.addEventListener("pointerdown", quiet, true);
    window.addEventListener("dragstart", hide, true);
    window.addEventListener("pointercancel", hide, true);
    window.addEventListener("keydown", quiet, true);
    window.addEventListener("wheel", hide, { capture: true, passive: true });
    window.addEventListener("scroll", hide, true);
    window.addEventListener("blur", hide);
    document.addEventListener("pointerleave", hide);
    return () => {
      hide();
      hideRef.current = null;
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerdown", quiet, true);
      window.removeEventListener("dragstart", hide, true);
      window.removeEventListener("pointercancel", hide, true);
      window.removeEventListener("keydown", quiet, true);
      window.removeEventListener("wheel", hide, true);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("blur", hide);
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
    <div ref={bubble} className={`pen-hover-tip${tip.above ? " pen-hover-tip-above" : ""}${tip.card ? " tool-help-card" : ""}`} role="tooltip" style={{ left: tip.left, top: tip.top, ...(tip.maxWidth ? { width: tip.maxWidth } : {}) }}>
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
