import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { shownNumber, t } from "@/lib/i18n";
import { applyOnPressOutside, keepTypingOnPress } from "@/lib/blurActiveTextField";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { selectWholeValue } from "@/lib/numberField";

export const LETTER_SIZE_TAG_HALF_HEIGHT = 14;

/** About half the width the tag is drawn with, to place it clear of the numbers beside it. */
export function letterSizeTagHalfWidth(label: string) {
  return Math.min(150, (30 + 7 * t("nameTag.letterSize").length + 8.5 * Math.max(4, label.length)) / 2);
}

/**
 * The letter size of the selected text beside it (forum, 633052), with its name: the box of a text measures the word, and
 * a bare number would be taken for one more of its sizes. A click opens the field, as on the other numbers.
 */
export function LetterSizeTag({ x, y, label, formula, disabled, armed, accept, onCommit }: {
  x: number;
  y: number;
  label: string;
  /** The calculation the size was typed as, shown again in the field while it still gives the size. */
  formula?: string;
  disabled: boolean;
  /** With a finger the first tap only marks it (useTouchSecondTap). */
  armed: boolean;
  accept: () => boolean;
  onCommit: (text: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  // What the field holds and whether it was changed, read by the press outside and the blur that follows it: one of them applies it.
  const openRef = useRef<{ text: string; edited: boolean } | null>(null);
  if (disabled && draft !== null) {
    openRef.current = null;
    setDraft(null);
  }
  const editing = !disabled && draft !== null;
  const close = useCallback((apply: boolean) => {
    const open = openRef.current;
    openRef.current = null;
    setDraft(null);
    // Left as it opened, it changes nothing: the number shown is rounded.
    if (apply && open?.edited) onCommit(open.text);
  }, [onCommit]);
  useEffect(() => {
    if (!editing) return;
    // The 3D view takes no focus from the field, and a click on the empty plate drops the selection with it.
    return applyOnPressOutside(".letter-size-tag", () => close(true));
  }, [close, editing]);
  const place = { "--overlay-x": `${x}px`, "--overlay-y": `${y}px` } as CSSProperties;
  const name = t("nameTag.letterSize");
  if (!editing) {
    return (
      <button
        type="button"
        className={armed ? "letter-size-tag armed" : "letter-size-tag"}
        style={place}
        title={t("nameTag.letterSizeHint")}
        disabled={disabled}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => {
          if (!accept()) return;
          const text = formula ?? label;
          openRef.current = { text, edited: false };
          setDraft(text);
        }}
      >
        <span>{name}</span>
        <strong>{shownNumber(label)}</strong>
      </button>
    );
  }
  const change = (text: string) => {
    openRef.current = { text, edited: true };
    setDraft(text);
  };
  return (
    <label className="letter-size-tag editing" style={place} onPointerDown={(event) => event.stopPropagation()} onMouseDown={keepTypingOnPress}>
      <span>{name}</span>
      <input
        value={draft}
        autoFocus
        autoComplete="off"
        inputMode="text"
        data-wheel-step="length"
        onFocus={(event) => selectWholeValue(event.currentTarget)}
        onInput={(event) => change(event.currentTarget.value)}
        onChange={(event) => change(event.target.value)}
        onBlur={() => close(true)}
        onKeyDown={(event) => {
          if (event.key === "Enter") close(true);
          if (event.key === "Escape") {
            event.preventDefault();
            markEscapeHandled(event.nativeEvent);
            close(false);
          }
        }}
      />
    </label>
  );
}
