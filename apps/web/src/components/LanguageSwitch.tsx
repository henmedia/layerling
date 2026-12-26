"use client";

import { Check, ChevronDown, Globe, ListChecks } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LANGUAGES, LANGUAGE_NAMES, setLanguage, t } from "@/lib/i18n";
import { visibleLanguages, writeLanguageList } from "@/lib/languageList";
import { useLanguage } from "@/lib/useLanguage";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { newerModalHoldsKeys, openModalDialogs } from "@/lib/editorKeyTargets";
import { moveMenuFocus } from "@/lib/menuKeys";

/**
 * The language list sits at the top right, where one looks for it on a web page - on the start
 * page as in the editor. It is a list that opens, like the theme's next to it, so any number of
 * languages fit; each is named in its own language, as a person who cannot read the interface
 * yet has to find theirs. A language that is not built in is fetched when chosen; the list
 * shows the choice at once and the interface follows when its sentences have arrived.
 * Whoever needs only two or three of them picks those (Discussion #2432): the list then shows
 * just the chosen ones and the language in use, and one button brings all of them back.
 */
export function LanguageSwitch() {
  const language = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<readonly string[] | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const focusFooterRef = useRef<"done" | "choose" | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const shown = choice ?? language;

  useEffect(() => {
    if (isOpen) setChosen(visibleLanguages());
    else {
      focusFooterRef.current = null;
      setPicking(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !focusFooterRef.current) return;
    const target = focusFooterRef.current;
    focusFooterRef.current = null;
    if (target === "done") doneRef.current?.focus({ preventScroll: true });
    else chooseRef.current?.focus({ preventScroll: true });
  }, [isOpen, picking]);

  const toggleLanguage = (option: string) => {
    const now: readonly string[] = chosen ? [...chosen, language] : LANGUAGES;
    const next = LANGUAGES.filter((code) => (code === option ? !now.includes(code) : now.includes(code)));
    if (next.length === 0) return;
    const list = next.length === LANGUAGES.length ? null : next;
    setChosen(list);
    writeLanguageList(list);
  };

  useEffect(() => {
    if (!isOpen) return;
    // A list opened over a dialog (the editor's settings leave the title row free) is on top of it; one that opens later is not.
    const below = openModalDialogs();
    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setIsOpen(false);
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
    <div className="theme-switch language-switch" ref={containerRef} onKeyDown={(event) => {
      // An arrow that walks the list stays here, or the editor moved the selected body with it.
      if (!isOpen || !moveMenuFocus(menuRef.current, event)) return;
      event.stopPropagation();
      event.nativeEvent.stopPropagation();
    }}>
      <button
        ref={buttonRef}
        type="button"
        className={`theme-switch-button${isOpen ? " active" : ""}`}
        onClick={() => setIsOpen((open) => !open)}
        aria-label={t("common.language")}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        title={`${t("common.language")}: ${LANGUAGE_NAMES[language]}`}
      >
        <Globe size={14} className="theme-switch-icon" aria-hidden="true" />
        <span className="theme-switch-label">{language.toUpperCase()}</span>
        <ChevronDown size={11} className={`theme-chevron${isOpen ? " open" : ""}`} aria-hidden="true" />
      </button>

      {isOpen ? (
        <div ref={menuRef} className="theme-dropdown-menu language-dropdown-menu" role="menu" aria-label={t("common.language")}>
          {LANGUAGES.filter((option) => picking || !chosen || chosen.includes(option) || option === language).map((option) => {
            const isSelected = option === shown;
            const isListed = !chosen || chosen.includes(option) || option === language;
            return (
              <button
                key={option}
                type="button"
                role={picking ? "menuitemcheckbox" : "menuitemradio"}
                aria-checked={picking ? isListed : isSelected}
                disabled={picking && option === language}
                lang={option}
                className={`theme-dropdown-item${isSelected && !picking ? " active" : ""}`}
                onClick={() => {
                  if (picking) {
                    toggleLanguage(option);
                    return;
                  }
                  setChoice(option);
                  setIsOpen(false);
                  buttonRef.current?.focus({ preventScroll: true });
                  void setLanguage(option).finally(() => setChoice((current) => (current === option ? null : current)));
                }}
              >
                <span className="theme-item-label">{LANGUAGE_NAMES[option]}</span>
                {(picking ? isListed : isSelected) ? <Check size={13} className="theme-check" aria-hidden="true" /> : null}
              </button>
            );
          })}
          <div className="language-menu-footer">
            {picking ? (
              <>
                {chosen ? (
                  <button type="button" role="menuitem" className="theme-dropdown-item" onClick={() => { setChosen(null); writeLanguageList(null); doneRef.current?.focus(); }}>
                    <span className="theme-item-label">{t("common.languageShowAll")}</span>
                  </button>
                ) : null}
                <button type="button" role="menuitem" className="theme-dropdown-item active" ref={doneRef} onClick={() => { focusFooterRef.current = "choose"; setPicking(false); }}>
                  <span className="theme-item-label">{t("common.languageDone")}</span>
                </button>
              </>
            ) : (
              <button type="button" role="menuitem" className="theme-dropdown-item" ref={chooseRef} onClick={() => { focusFooterRef.current = "done"; setPicking(true); }}>
                <ListChecks size={13} aria-hidden="true" />
                <span className="theme-item-label">{t("common.languageChoose")}</span>
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
