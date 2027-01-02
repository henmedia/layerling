"use client";

import type { MouseEvent, ReactNode } from "react";
import { EllipsisVertical, Star } from "lucide-react";
import { UnsavedCardBadge } from "@/components/UnsavedCardBadge";
import { t } from "@/lib/i18n";

export type FavoriteDesignCardItem = {
  key: string;
  name: string;
  preview: ReactNode;
  meta: ReactNode;
  popover?: ReactNode;
  title?: string;
  description?: string;
  shared?: boolean;
  unsaved?: boolean;
  opening?: boolean;
  disabled?: boolean;
  optionsLabel: string;
  optionsTitle: string;
  menuLabel: string;
  menuOpen: boolean;
  onOpen: () => void;
  onToggleMenu: () => void;
  onContextMenu?: (event: MouseEvent<HTMLElement>) => void;
  menu: ReactNode;
};

/** Small star badge shown on every favorited design card (in both the Favorites section and its folder). */
export function FavoriteStarMark() {
  return (
    <span className="project-card-favorite-mark" aria-hidden="true" title={t("favorites.marked")}>
      <Star size={14} fill="currentColor" strokeWidth={2.2} />
    </span>
  );
}

/**
 * Shortcuts to favorited designs at the top level of the start page (Discussion #2810).
 * Only shows designs of the active tab; no folders, no creation, and hidden inside folders,
 * while searching, or in select mode.
 */
export function FavoriteDesignsSection({
  items,
  viewMode,
  cardMenuClass,
}: {
  items: FavoriteDesignCardItem[];
  viewMode: "grid" | "list";
  cardMenuClass: string;
}) {
  if (items.length === 0) return null;
  return (
    <section className="dashboard-favorites" aria-label={t("favorites.title")}>
      <h2 className="dashboard-favorites-heading">
        <Star size={16} className="dashboard-favorites-heading-icon" aria-hidden="true" />
        <span>{t("favorites.title")}</span>
      </h2>
      <div className={viewMode === "grid" ? "project-grid" : "project-list"}>
        {items.map((item) => (
          <article
            key={item.key}
            className={`project-card favorite-design-card${item.shared ? " shared-project-card" : ""}${item.opening ? " is-opening" : ""}`}
            title={item.title}
            onContextMenu={item.onContextMenu}
          >
            <button
              className="project-card-open"
              type="button"
              disabled={item.disabled}
              aria-busy={item.opening ? "true" : undefined}
              aria-description={item.description || undefined}
              onClick={item.onOpen}
            >
              {item.preview}
              <span className="project-card-title" translate="no" dir="auto">{item.name}</span>
              <span className="project-card-meta">{item.meta}</span>
            </button>
            {item.unsaved ? <UnsavedCardBadge /> : null}
            <FavoriteStarMark />
            {item.popover}
            <button
              className="project-menu-trigger"
              type="button"
              aria-label={item.optionsLabel}
              aria-haspopup="menu"
              aria-expanded={item.menuOpen}
              title={item.optionsTitle}
              onClick={item.onToggleMenu}
            >
              <EllipsisVertical size={19} strokeWidth={2.5} />
            </button>
            {item.menuOpen ? (
              <div className={cardMenuClass} role="menu" aria-label={item.menuLabel}>
                {item.menu}
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}
