"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MarkdownView } from "@/components/workplane/MarkdownView";
import { designDescriptionBlocks } from "@/lib/designDescriptionMarkdown";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { modalHoldsKeys } from "@/lib/editorKeyTargets";
import { parseMarkdown } from "@/lib/markdownView";

/** The pointer rests this long on a card before its description opens, and may be away this long before it closes. */
const OPEN_DELAY_MS = 350;
const CLOSE_DELAY_MS = 250;
const WIDTH = 340;
const MAX_HEIGHT = 360;
const MARGIN = 8;
const GAP = 4;

type Place = { left: number; width: number; maxHeight: number; top?: number; bottom?: number };

/** Below the card where there is room for it, otherwise above, and always within the window. */
function placeBeside(card: DOMRect): Place {
  const viewWidth = document.documentElement.clientWidth;
  const viewHeight = window.innerHeight;
  const width = Math.min(WIDTH, viewWidth - 2 * MARGIN);
  const left = Math.max(MARGIN, Math.min(card.left + card.width / 2 - width / 2, viewWidth - MARGIN - width));
  const below = viewHeight - card.bottom - GAP - MARGIN;
  const above = card.top - GAP - MARGIN;
  if (below >= 180 || below >= above) {
    return { left, width, top: Math.max(MARGIN, card.bottom + GAP), maxHeight: Math.max(80, Math.min(MAX_HEIGHT, below)) };
  }
  return { left, width, bottom: Math.max(MARGIN, viewHeight - card.top + GAP), maxHeight: Math.max(80, Math.min(MAX_HEIGHT, above)) };
}

/**
 * A design's full name and its description beside its card on the start page, as formatted text, while the mouse or the
 * keyboard is on the card (Discussion #2278). It goes inside the card, and watches the card from there.
 * The box itself hangs on the page's body: a card can be dragged, and a link inside its button could not
 * be clicked. The pointer may move onto it, to scroll a long text or to open a link. A finger opens
 * nothing; on a tablet the description is read in the card's menu.
 */
export function DesignDescriptionPopover({ name, text, disabled = false }: { name?: string; text: string; disabled?: boolean }) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const blocks = useMemo(() => designDescriptionBlocks(text).map((block) => parseMarkdown(block)), [text]);

  const wait = useCallback((then: (() => void) | null, delay = 0) => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = then ? window.setTimeout(then, delay) : null;
  }, []);
  const close = useCallback(() => {
    wait(null);
    setPlace(null);
  }, [wait]);

  useEffect(() => {
    const card = anchorRef.current?.parentElement;
    if (!card || disabled || !text) {
      close();
      return;
    }
    const open = () => setPlace(placeBeside(card.getBoundingClientRect()));
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== "touch" && event.buttons === 0) wait(open, OPEN_DELAY_MS);
    };
    const leave = () => wait(close, CLOSE_DELAY_MS);
    const focus = (event: FocusEvent) => {
      // Only for the keyboard: a click or a tap gives the card the focus too.
      if (event.target instanceof HTMLElement && event.target.matches(".project-card-open:focus-visible")) wait(open, OPEN_DELAY_MS);
    };
    const blur = (event: FocusEvent) => {
      if (!(event.relatedTarget instanceof Node && boxRef.current?.contains(event.relatedTarget))) leave();
    };
    // A click opens the design, a right click the menu, and a drag carries the card away.
    const gone = ["pointerdown", "contextmenu", "dragstart"] as const;
    card.addEventListener("pointerenter", enter);
    card.addEventListener("pointerleave", leave);
    card.addEventListener("focusin", focus);
    card.addEventListener("focusout", blur);
    gone.forEach((type) => card.addEventListener(type, close));
    return () => {
      card.removeEventListener("pointerenter", enter);
      card.removeEventListener("pointerleave", leave);
      card.removeEventListener("focusin", focus);
      card.removeEventListener("focusout", blur);
      gone.forEach((type) => card.removeEventListener(type, close));
      wait(null);
    };
  }, [close, disabled, text, wait]);

  const shown = place !== null;
  useEffect(() => {
    if (!shown) return;
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || escapeWasHandled(event) || modalHoldsKeys()) return;
      event.preventDefault();
      markEscapeHandled(event);
      close();
    };
    // The box stays where it was put, so it closes when the page under it moves; its own text may scroll.
    const scroll = (event: Event) => {
      if (!(event.target instanceof Node && boxRef.current?.contains(event.target))) close();
    };
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", close);
    };
  }, [close, shown]);

  return (
    <>
      <span ref={anchorRef} hidden />
      {place ? createPortal(
        <div
          ref={boxRef}
          className="design-description-popover"
          style={place}
          translate="no"
          dir="auto"
          onPointerEnter={() => wait(null)}
          onPointerLeave={() => wait(close, CLOSE_DELAY_MS)}
          onBlur={(event) => {
            const next = event.relatedTarget;
            if (next instanceof Node && (boxRef.current?.contains(next) || anchorRef.current?.parentElement?.contains(next))) return;
            wait(close, CLOSE_DELAY_MS);
          }}
          // Events of a portal travel on to the card in React: a right click here must not open its menu.
          onContextMenu={(event) => event.stopPropagation()}
          onDragStart={(event) => event.stopPropagation()}
        >
          {/* Its own direction: the box takes the one of the description, past an element with a dir. */}
          {name ? <p className="design-description-name" dir="auto">{name}</p> : null}
          {blocks.map((block, index) => <MarkdownView key={index} blocks={block} />)}
        </div>,
        document.body,
      ) : null}
    </>
  );
}
