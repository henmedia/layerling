"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Eye, FileText, Search, X } from "lucide-react";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { useFavoriteTools } from "@/lib/favoriteTools";
import { t } from "@/lib/i18n";
import {
  MY_SHAPES_COLLAPSED_EVENT,
  RECENT_SHAPES_EVENT,
  SHAPE_LIBRARY_SECTION_LABELS,
  readClosedSections,
  readHiddenSections,
  readMyShapesCollapsed,
  readRecentShapes,
  resolveFavoriteShapes,
  resolveRecentShapes,
  searchShapeLibrary,
  shapeLibrarySections,
  storeClosedSections,
  storeHiddenSections,
  storeMyShapesCollapsed,
  type LibraryShape,
  type ShapeLibraryFoldableSectionId,
  type ShapeLibraryPanelSectionId,
  type ShapeLibrarySectionId,
} from "@/lib/shapeLibrarySections";
import type { Language } from "@/lib/languages";
import { useLanguage } from "@/lib/useLanguage";

/** Made by the release from the editor's own settings (scripts/shape-catalogue). */
export const shapeCatalogueUrl = (language: Language) =>
  `https://layerling.com/downloads/layerling-shapes${language === "en" ? "" : `-${language}`}.pdf`;

/**
 * The shape library in sections (#1170), in the one scrolling list it always was: a search field on top, the shapes
 * put in last, then each section with its count, open the first time; what is folded by hand stays folded. While
 * searching only the sections with a match show, open, each with how many of its shapes match; clearing the search
 * brings the folded sections back as they were. The tiles themselves (click, drag, touch) come from the toolbar.
 */
export function ShapeLibraryList<T extends LibraryShape, C extends { id: string } = { id: string }>({
  shapes,
  label,
  renderTile,
  customShapes = null,
  countCustomMatches,
  customShapeEntries,
  renderCustomTile,
}: {
  /** The shapes the library offers, in the catalogue's order. */
  shapes: readonly T[];
  /** A shape's name in the current language, as its tile shows it. */
  label: (shape: T) => string;
  renderTile: (shape: T) => ReactNode;
  /** The custom shapes' section, above the library's. While searching it is asked again with the query, and shows only the matches. */
  customShapes?: ReactNode | ((query: string) => ReactNode);
  /** How many custom shapes match a search (#1537), so "No shapes found" shows only when neither they nor the library match. */
  countCustomMatches?: (query: string) => number;
  /** Available custom shapes so "Recently used" can show recently inserted custom shapes alongside library ones (#2664). */
  customShapeEntries?: readonly C[];
  /** Renders a custom shape tile in "Recently used", reusing the custom-shapes tile button. */
  renderCustomTile?: (shape: C) => ReactNode;
}) {
  const language = useLanguage();
  const [query, setQuery] = useState("");
  const [closed, setClosed] = useState<ShapeLibraryFoldableSectionId[]>(() => (typeof window === "undefined" ? [] : readClosedSections()));
  const [hidden, setHidden] = useState<ShapeLibraryPanelSectionId[]>(() => (typeof window === "undefined" ? [] : readHiddenSections()));
  const [customChoice, setCustomChoice] = useState<boolean | null>(() => (typeof window === "undefined" ? null : readMyShapesCollapsed()));
  // The chooser for which sections show (Discussion #2743, #2809): it takes the place of the list while it is open.
  const [choosing, setChoosing] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>(() => (typeof window === "undefined" ? [] : readRecentShapes()));
  const favoriteTools = useFavoriteTools();

  // A pinned library stays open while shapes are put in: it shows each one under "Recently used" at once.
  useEffect(() => {
    const update = (event: Event) => setRecentIds((event as CustomEvent<string[]>).detail ?? readRecentShapes());
    window.addEventListener(RECENT_SHAPES_EVENT, update);
    return () => window.removeEventListener(RECENT_SHAPES_EVENT, update);
  }, []);

  // Stay in sync when Custom shapes is folded or opened directly.
  useEffect(() => {
    const onCustomCollapsed = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail;
      if (typeof detail === "boolean") setCustomChoice(detail);
    };
    window.addEventListener(MY_SHAPES_COLLAPSED_EVENT, onCustomCollapsed);
    return () => window.removeEventListener(MY_SHAPES_COLLAPSED_EVENT, onCustomCollapsed);
  }, []);

  // Ready to type into the search when the library opens, as the command search and the shortcuts are (Discussion #1276) -
  // except on a touch screen, where focusing it would pop up the keyboard. A pinned library stays mounted, so this is once per opening.
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const touch = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
    if (!touch) searchRef.current?.focus({ preventScroll: true });
  }, []);

  const sections = useMemo(() => shapeLibrarySections(shapes), [shapes]);
  const sectionLabel = (id: ShapeLibrarySectionId) => t(SHAPE_LIBRARY_SECTION_LABELS[id]);
  const searching = query.trim().length > 0;
  const matches = searching ? searchShapeLibrary(sections, query, label) : null;
  const customMatchCount = searching && countCustomMatches ? countCustomMatches(query) : 0;
  const customNode = typeof customShapes === "function" ? (searching ? customShapes(query) : customShapes("")) : customShapes;
  const recent = resolveRecentShapes(recentIds, shapes, renderCustomTile ? customShapeEntries : undefined);
  const favoriteShapes = useMemo(() => resolveFavoriteShapes(favoriteTools.ids, shapes), [favoriteTools.ids, shapes]);

  const toggle = (id: ShapeLibraryFoldableSectionId) => {
    setClosed((current) => {
      const next = current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id];
      storeClosedSections(next);
      return next;
    });
  };

  const hasCustom = customShapes != null;
  const customShown = hasCustom && !hidden.includes("custom");
  const recentShown = recent.length > 0 && !hidden.includes("recent");
  const favoritesShown = favoriteShapes.length > 0 && !hidden.includes("favorites");
  const shown = sections.filter((section) => !hidden.includes(section.id));
  const shownFoldableIds: ShapeLibraryFoldableSectionId[] = [
    ...(recentShown ? (["recent"] as const) : []),
    ...(favoritesShown ? (["favorites"] as const) : []),
    ...shown.map((section) => section.id),
  ];
  const customCollapsed = customChoice ?? (customShapeEntries ? customShapeEntries.length === 0 : true);
  // Fold all, or open all once everything shown is folded; the browser keeps it as it keeps a single fold.
  const anyFoldableShown = shownFoldableIds.length > 0 || customShown;
  const allFolded = anyFoldableShown
    && shownFoldableIds.every((id) => closed.includes(id))
    && (!customShown || customCollapsed);
  const foldAll = () => {
    const next = allFolded
      ? closed.filter((id) => !shownFoldableIds.includes(id))
      : [...new Set([...closed, ...shownFoldableIds])];
    setClosed(next);
    storeClosedSections(next);
    if (customShown) {
      setCustomChoice(!allFolded);
      storeMyShapesCollapsed(!allFolded);
    }
  };
  const setHiddenSections = (next: ShapeLibraryPanelSectionId[]) => {
    setHidden(next);
    storeHiddenSections(next);
  };
  const toggleHidden = (id: ShapeLibraryPanelSectionId) => setHiddenSections(hidden.includes(id) ? hidden.filter((entry) => entry !== id) : [...hidden, id]);
  const chooserEntries: { id: ShapeLibraryPanelSectionId; label: string; count: number }[] = [
    ...(hasCustom ? [{ id: "custom" as const, label: t("myShapes.title"), count: customShapeEntries?.length ?? 0 }] : []),
    { id: "recent", label: t("library.recent"), count: recent.length },
    { id: "favorites", label: t("library.favorites"), count: favoriteShapes.length },
    ...sections.map((section) => ({ id: section.id, label: sectionLabel(section.id), count: section.shapes.length })),
  ];
  const hiddenCount = chooserEntries.filter((entry) => hidden.includes(entry.id)).length;

  const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    // While an input method is composing, Esc takes the composition back and leaves what is typed.
    if (event.nativeEvent.isComposing) return;
    // Escape empties the search first; with nothing typed it goes on and closes the library as before.
    if (event.key === "Escape" && query) {
      event.preventDefault();
      event.stopPropagation();
      // The panel's own Esc listener on the document runs after this one and must leave the panel open.
      markEscapeHandled(event.nativeEvent);
      setQuery("");
    }
  };

  const grid = (list: readonly T[]) => <div className="shape-menu-list">{list.map((shape) => <Fragment key={shape.id}>{renderTile(shape)}</Fragment>)}</div>;
  const note = (id: ShapeLibrarySectionId) => (
    id === "helpers" ? <p className="shape-library-note">{t("library.helpersNote")}</p>
    // A funnel is asked for by its own name, and it is the Loft with a wall (Discussion #2561).
    : id === "vessels" ? <p className="shape-library-note">{t("library.vesselsNote")}</p> : null
  );

  return (
    <div className="shape-library">
      <div className="shape-library-search" role="search">
        <Search aria-hidden="true" />
        <input
          ref={searchRef}
          type="search"
          value={query}
          placeholder={t("library.search")}
          aria-label={t("library.search")}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onSearchKey}
        />
        {query ? (
          <button type="button" className="shape-library-clear" aria-label={t("library.clearSearch")} title={t("library.clearSearch")} onClick={() => { setQuery(""); searchRef.current?.focus(); }}>
            <X aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {!searching && !choosing ? (
        <div className="shape-library-tools">
          <button type="button" className="shape-library-tool" onClick={foldAll} data-testid="shape-library-fold-all">
            {allFolded ? <ChevronsUpDown aria-hidden="true" /> : <ChevronsDownUp aria-hidden="true" />}
            <span>{t(allFolded ? "library.openAll" : "library.foldAll")}</span>
          </button>
          <button type="button" className="shape-library-tool" onClick={() => setChoosing(true)} data-testid="shape-library-choose">
            <Eye aria-hidden="true" />
            <span>{t("library.chooseSections")}</span>
          </button>
        </div>
      ) : null}
      {!searching && !choosing ? (
        // Only layerling.com makes the catalogue, at each release: a self-hosted copy points there too.
        <a className="shape-library-catalogue" href={shapeCatalogueUrl(language)} target="_blank" rel="noopener noreferrer" data-testid="shape-library-catalogue">
          <FileText aria-hidden="true" />
          <span>{t("library.catalogue")}</span>
        </a>
      ) : null}

      {choosing && !searching ? (
        <div className="shape-library-choose" role="group" aria-label={t("library.chooseSections")} data-testid="shape-library-chooser">
          <p className="shape-library-note">{t("library.chooseSectionsHint")}</p>
          {chooserEntries.map((entry) => (
            <label key={entry.id} className="shape-library-choice">
              <input type="checkbox" checked={!hidden.includes(entry.id)} onChange={() => toggleHidden(entry.id)} />
              <span>{entry.label}</span>
              <span className="shape-library-count">{entry.count}</span>
            </label>
          ))}
          <div className="shape-library-tools">
            <button type="button" className="shape-library-tool" disabled={hiddenCount === 0} onClick={() => setHiddenSections([])} data-testid="shape-library-show-all">
              <span>{t("library.showAllSections")}</span>
            </button>
            <button type="button" className="shape-library-tool" onClick={() => setChoosing(false)} data-testid="shape-library-choose-done">
              <span>{t("library.chooseSectionsDone")}</span>
            </button>
          </div>
        </div>
      ) : matches ? (
        matches.length === 0 && customMatchCount === 0 ? (
          <p className="shape-library-empty" role="status">{t("library.noMatch")}</p>
        ) : (
          <>
          {customMatchCount > 0 ? customNode : null}
          {matches.map((section) => (
            <section key={section.id} className="shape-library-section" aria-label={sectionLabel(section.id)}>
              <div className="shape-library-heading">
                <span>{sectionLabel(section.id)}</span>
                <span className="shape-library-count">{t("library.countOf", { shown: section.shapes.length, total: section.total })}</span>
              </div>
              {note(section.id)}
              {grid(section.shapes)}
            </section>
          ))}
          </>
        )
      ) : (
        <>
          {customShown ? customNode : null}
          {recentShown ? (() => {
            const open = !closed.includes("recent");
            const id = "shape-library-section-recent";
            return (
              <section className="shape-library-section shape-library-recent" aria-label={t("library.recent")}>
                <button type="button" className="shape-library-toggle" aria-expanded={open} aria-controls={id} onClick={() => toggle("recent")}>
                  {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
                  <span>{t("library.recent")}</span>
                  <span className="shape-library-count">{recent.length}</span>
                </button>
                {open ? (
                  <div id={id} className="shape-menu-list">
                    {recent.map((entry) => (
                      <Fragment key={entry.key}>
                        {entry.kind === "custom" ? renderCustomTile?.(entry.shape) : renderTile(entry.shape)}
                      </Fragment>
                    ))}
                  </div>
                ) : null}
              </section>
            );
          })() : null}
          {favoritesShown ? (() => {
            const open = !closed.includes("favorites");
            const id = "shape-library-section-favorites";
            return (
              <section className="shape-library-section shape-library-favorites" aria-label={t("library.favorites")}>
                <button type="button" className="shape-library-toggle" aria-expanded={open} aria-controls={id} onClick={() => toggle("favorites")}>
                  {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
                  <span>{t("library.favorites")}</span>
                  <span className="shape-library-count">{favoriteShapes.length}</span>
                </button>
                {open ? <div id={id}>{grid(favoriteShapes)}</div> : null}
              </section>
            );
          })() : null}
          {shown.map((section) => {
            const open = !closed.includes(section.id);
            const id = `shape-library-section-${section.id}`;
            return (
              <section key={section.id} className="shape-library-section" aria-label={sectionLabel(section.id)}>
                <button type="button" className="shape-library-toggle" aria-expanded={open} aria-controls={id} onClick={() => toggle(section.id)}>
                  {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
                  <span>{sectionLabel(section.id)}</span>
                  <span className="shape-library-count">{section.shapes.length}</span>
                </button>
                {open ? <div id={id}>{note(section.id)}{grid(section.shapes)}</div> : null}
              </section>
            );
          })}
          {hiddenCount > 0 ? (
            <p className="shape-library-note shape-library-hidden-note" data-testid="shape-library-hidden-note">
              {t("library.hiddenSections", { count: hiddenCount })}{" "}
              <button type="button" className="shape-library-link" onClick={() => setChoosing(true)}>{t("library.chooseSections")}</button>
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
