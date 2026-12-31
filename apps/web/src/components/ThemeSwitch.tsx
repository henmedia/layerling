"use client";

import { Check, ChevronDown, Palette } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { APP_THEME_OPTIONS, setAppTheme, type AppThemePreference } from "@/lib/appTheme";
import { t, type MessageKey } from "@/lib/i18n";
import { useAppTheme } from "@/lib/useAppTheme";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { newerModalHoldsKeys, openModalDialogs } from "@/lib/editorKeyTargets";
import { moveMenuFocus } from "@/lib/menuKeys";

const THEME_LABEL_KEYS: Record<AppThemePreference, MessageKey> = {
  system: "workspace.themeSystem",
  light: "workspace.themeLight",
  silver: "workspace.themeSilver",
  dark: "workspace.themeDark",
  graphite: "workspace.themeGraphite",
};

const THEME_SHORT_KEYS: Record<AppThemePreference, MessageKey> = {
  system: "theme.short.system",
  light: "theme.short.light",
  silver: "theme.short.silver",
  dark: "theme.short.dark",
  graphite: "theme.short.graphite",
};

export function ThemeSwitch() {
  const theme = useAppTheme();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    // A list opened over a dialog (the editor's settings leave the title row free) is on top of it; one that opens later is not.
    const below = openModalDialogs();
    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    // Ahead of the editor (capture), which would otherwise take the selection away with the same key; the focus goes
    // back to the button when it was in the list (Antigravity, round 21).
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || escapeWasHandled(event) || newerModalHoldsKeys(below)) return;
      event.preventDefault();
      markEscapeHandled(event);
      if (containerRef.current?.contains(document.activeElement)) buttonRef.current?.focus();
      setIsOpen(false);
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isOpen]);

  return (
    <div className="theme-switch" ref={containerRef} onKeyDown={(event) => {
      // An arrow that walks the list stays here, or the editor moved the selected body with it.
      if (!isOpen || !moveMenuFocus(menuRef.current, event)) return;
      event.stopPropagation();
      event.nativeEvent.stopPropagation();
    }}>
      <button
        ref={buttonRef}
        type="button"
        className={`theme-switch-button${isOpen ? " active" : ""}`}
        data-tool-card="top-theme"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={t("common.theme")}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        title={`${t("common.theme")}: ${t(THEME_LABEL_KEYS[theme])}`}
      >
        <Palette size={14} className="theme-switch-icon" aria-hidden="true" />
        <span className="theme-switch-label">{t(THEME_SHORT_KEYS[theme])}</span>
        <ChevronDown size={11} className={`theme-chevron${isOpen ? " open" : ""}`} aria-hidden="true" />
      </button>

      {isOpen && (
        <div ref={menuRef} className="theme-dropdown-menu" role="menu" aria-label={t("common.theme")}>
          {APP_THEME_OPTIONS.map((option) => {
            const isSelected = option.value === theme;
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                className={`theme-dropdown-item${isSelected ? " active" : ""}`}
                onClick={() => {
                  setAppTheme(option.value);
                  setIsOpen(false);
                  buttonRef.current?.focus({ preventScroll: true });
                }}
              >
                <span className="theme-item-label">{t(THEME_LABEL_KEYS[option.value])}</span>
                {isSelected ? <Check size={13} className="theme-check" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
