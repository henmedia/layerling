"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { appleKeyboard } from "@/lib/keyNames";

/**
 * A button in the presentation's corner with a small window below it: "Explode" (Discussion #3129), "Background"
 * (Discussion #3092) and "Text" (Discussion #3173). Whether it is open is the editor's to know, as Esc closes the
 * window first and the presentation after it.
 */
export function PresentationWindow({ open, onOpenChange, active = false, label, hint, icon, className = "", footer, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What the window sets is on, also while it is closed. */
  active?: boolean;
  label: string;
  hint: string;
  icon: ReactNode;
  className?: string;
  children: ReactNode;
  /** What shares the last row with the question mark. */
  footer: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const root = rootRef.current;
    root?.querySelector<HTMLElement>("[role=dialog] :is(textarea, input[type=range], button)")?.focus({ preventScroll: true });
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node && root?.contains(event.target))) onOpenChange(false);
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      // What had the focus is gone with the window: back to the button, so the keys go on from there.
      if (document.activeElement === document.body) buttonRef.current?.focus({ preventScroll: true });
    };
  }, [onOpenChange, open]);

  return (
    <div className="view-mode-background" ref={rootRef}>
      <button ref={buttonRef} type="button" className={active ? "active" : undefined} aria-haspopup="dialog" aria-expanded={open} title={hint} onClick={() => onOpenChange(!open)}>
        {icon}
        <span>{label}</span>
      </button>
      {open ? (
        <div
          className={`view-mode-background-menu${className ? ` ${className}` : ""}`}
          role="dialog"
          aria-label={label}
          onKeyDown={(event) => {
            const field = event.target instanceof HTMLTextAreaElement || (event.target instanceof HTMLInputElement && event.target.type !== "checkbox");
            if (event.key === "Escape") {
              // While an input method composes, Esc is its own.
              if (event.nativeEvent.isComposing) return;
              event.stopPropagation();
              onOpenChange(false);
            } else if (event.key.startsWith("Arrow")) {
              // The arrow keys move the colour here, not the view, and Alt+left leaves no page; on a Mac it goes a word
              // back in a field.
              event.stopPropagation();
              if (!field || (event.altKey && !appleKeyboard())) event.preventDefault();
            }
          }}
        >
          {children}
          <div className="workspace-color-popover-footer view-mode-background-footer">
            {footer}
            <GuideHelpLink section="viewMode" iconSize={16} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
