"use client";

import { editorKeysHeld } from "@/lib/editorKeyTargets";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { comboLabel } from "@/lib/keyNames";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";

export type ShapeContextMenuItem = {
  key: string;
  label: string;
  /** As the shortcuts list writes it, "Ctrl+D"; shown with Cmd on a Mac. */
  shortcut?: string;
  danger?: boolean;
  /** Shown greyed out with a reason tooltip; clicking still runs `onSelect` so it can report why. */
  disabled?: boolean;
  /** Native tooltip, e.g. why a disabled item cannot run. */
  title?: string;
  /** Draws a line above the item. */
  separated?: boolean;
  /** The menu stays open after the click, for an item that shows other items in its place. */
  keepOpen?: boolean;
  /** A colour dot before the label: the body a row of "Select other" stands for (#804). */
  color?: string;
  /** The row stands for a hole: the dot is striped as in the object list instead of the body's colour (#2184). */
  hole?: boolean;
  /** A short word on the right of the row, in place of a shortcut: "Solid" or "Hole" for "Select other" (#2184). */
  note?: string;
  /** The pointer or the focus is on the item (true) or has left it (false). */
  onHover?: (active: boolean) => void;
  /** `shift`: Shift was held, to add to the selection. */
  onSelect: (modifiers: { shift: boolean }) => void;
};

const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/**
 * The menu a right click on a body opens: the commands people otherwise look
 * for in the ribbon or know only as shortcuts. It stays inside the window and
 * closes on any press outside it, on Escape, on the wheel outside it and on
 * a resize.
 */
export function ShapeContextMenu({ x, y, label, items, onClose }: {
  x: number;
  y: number;
  label: string;
  items: ShapeContextMenuItem[];
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: x, top: y });
  // Remember what held focus before the menu opened (captured during initial render, before useLayoutEffect moves focus inside).
  const [before] = useState(() => (typeof document !== "undefined" && document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null));
  // Another set of items (the list of "Select other") is placed and focused anew.
  const itemsKey = items.map((item) => item.key).join(" ");

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const margin = 8;
    const { width, height } = menu.getBoundingClientRect();
    setPosition({
      left: Math.max(margin, Math.min(x, window.innerWidth - width - margin)),
      top: Math.max(margin, Math.min(y, window.innerHeight - height - margin)),
    });
    menu.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [x, y, itemsKey]);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) onClose();
    };
    // The wheel over the menu scrolls a long one (Discussion #1058); only the wheel elsewhere closes it.
    const closeOnWheel = (event: WheelEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) onClose();
    };
    const closeOnKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || escapeWasHandled(event) || editorKeysHeld()) return;
      event.preventDefault();
      // The editor, which listens later, would otherwise drop the tool or the selection with the same key (round 24).
      markEscapeHandled(event);
      onClose();
    };
    window.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("keydown", closeOnKey, true);
    window.addEventListener("wheel", closeOnWheel, { passive: true });
    window.addEventListener("resize", onClose);
    window.addEventListener("blur", onClose);
    return () => {
      window.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("keydown", closeOnKey, true);
      window.removeEventListener("wheel", closeOnWheel);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);

  useEffect(() => {
    const menu = menuRef.current;
    return () => {
      const now = document.activeElement;
      if (before?.isConnected && (!now || now === document.body || menu?.contains(now))) {
        before.focus({ preventScroll: true });
      }
    };
  }, [before]);

  const moveFocus = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const buttons = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    if (buttons.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.nativeEvent.stopPropagation();
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "ArrowDown" ? (index + 1) % buttons.length : (index - 1 + buttons.length) % buttons.length;
    buttons[next]?.focus();
  };

  const mac = isMac();
  return (
    <div
      ref={menuRef}
      className="shape-context-menu"
      role="menu"
      aria-label={label}
      style={{ left: position.left, top: position.top }}
      onKeyDown={moveFocus}
      onContextMenu={(event) => event.preventDefault()}
    >
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="menuitem"
          aria-disabled={item.disabled || undefined}
          title={item.title}
          className={`${item.danger ? "danger" : ""}${item.separated ? " separated" : ""}${item.disabled ? " disabled" : ""}`.trim() || undefined}
          onClick={(event) => {
            if (!item.keepOpen) onClose();
            item.onSelect({ shift: event.shiftKey });
          }}
          onPointerEnter={item.onHover ? () => item.onHover?.(true) : undefined}
          onPointerLeave={item.onHover ? () => item.onHover?.(false) : undefined}
          onFocus={item.onHover ? () => item.onHover?.(true) : undefined}
          onBlur={item.onHover ? () => item.onHover?.(false) : undefined}
        >
          <span>
            {item.hole
              ? <i className="shape-context-menu-swatch swatch-hole" aria-hidden="true" />
              : item.color ? <i className="shape-context-menu-swatch" style={{ backgroundColor: item.color }} aria-hidden="true" /> : null}
            {item.label}
          </span>
          {item.note ? <small className="shape-context-menu-note">{item.note}</small> : null}
          {item.shortcut ? <kbd>{mac ? item.shortcut.replace(/Ctrl\+/g, "⌘").replace(/Shift\+/g, "⇧").replace(/Alt\+/g, "⌥") : comboLabel(item.shortcut, false)}</kbd> : null}
        </button>
      ))}
    </div>
  );
}
