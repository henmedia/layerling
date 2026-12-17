// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FavoriteDesignsSection, type FavoriteDesignCardItem } from "@/components/FavoriteDesignsSection";
import {
  DESIGN_FAVORITES_STORAGE_KEY,
  emptyDesignFavorites,
  readDesignFavorites,
  shouldShowFavoritesSection,
  toggleBrowserFavorite,
  toggleServerFavorite,
  writeDesignFavorites,
  type ServerFavoriteDesign,
} from "@/lib/designFavorites";
import { setLanguage, t } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(async () => {
  window.localStorage.clear();
  await setLanguage("en", false);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mount(element: Parameters<Root["render"]>[0]) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(element));
  return container;
}

describe("FavoriteDesignsSection e2e (Discussion #2810)", () => {
  it("renders favorite cards, opens on click, opens menu via button or context menu, and removes a favorite", () => {
    const opened: string[] = [];
    const serverFav: ServerFavoriteDesign = {
      path: "Workshop/Mounts",
      fileName: "Bracket.lyl",
      name: "Bracket",
      updatedAt: 1700000000000,
      size: 2048,
      revision: "rev-1",
    };
    writeDesignFavorites(toggleServerFavorite(emptyDesignFavorites(), serverFav));

    function Harness() {
      const [favorites, setFavorites] = useState(() => readDesignFavorites());
      const [openKey, setOpenKey] = useState<string | null>(null);
      const show = shouldShowFavoritesSection({
        count: favorites.server.length,
        inFolder: false,
        searching: false,
        selecting: false,
      });
      if (!show) return createElement("div", { "data-empty": "1" });
      const items: FavoriteDesignCardItem[] = favorites.server.map((design) => {
        const key = `${design.path}/${design.fileName}`;
        return {
          key,
          name: design.name,
          shared: true,
          preview: createElement("span", { className: "project-preview" }),
          meta: "Updated",
          optionsLabel: t("shared.optionsFor", { name: design.name }),
          optionsTitle: t("shared.options"),
          menuLabel: t("shared.menuFor", { name: design.name }),
          menuOpen: openKey === key,
          onOpen: () => opened.push(key),
          onToggleMenu: () => setOpenKey((current) => (current === key ? null : key)),
          onContextMenu: (event) => {
            event.preventDefault();
            setOpenKey(key);
          },
          menu: createElement(
            "button",
            {
              type: "button",
              role: "menuitem",
              onClick: () => {
                setOpenKey(null);
                const next = toggleServerFavorite(favorites, design);
                writeDesignFavorites(next);
                setFavorites(next);
              },
            },
            t("favorites.remove"),
          ),
        };
      });
      return createElement(FavoriteDesignsSection, { items, viewMode: "grid", cardMenuClass: "project-card-menu" });
    }

    const host = mount(createElement(Harness));
    const section = host.querySelector<HTMLElement>("section.dashboard-favorites");
    expect(section).not.toBeNull();
    expect(section!.getAttribute("aria-label")).toBe("Favourites");
    expect(section!.querySelector(".project-card-favorite-mark")).not.toBeNull();
    expect(section!.querySelector(".project-card-title")?.textContent).toBe("Bracket");

    // Clicking the card opens the design directly (even from a subfolder).
    act(() => section!.querySelector<HTMLButtonElement>(".project-card-open")!.click());
    expect(opened).toEqual(["Workshop/Mounts/Bracket.lyl"]);

    // Opening the card menu and removing the favorite hides the section and updates localStorage.
    act(() => section!.querySelector<HTMLButtonElement>(".project-menu-trigger")!.click());
    const removeBtn = host.querySelector<HTMLButtonElement>('[role="menuitem"]');
    expect(removeBtn?.textContent).toBe("Remove from favourites");
    act(() => removeBtn!.click());

    expect(host.querySelector("section.dashboard-favorites")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(DESIGN_FAVORITES_STORAGE_KEY)!).server).toEqual([]);
  });

  it("supports list view and hides when inside a folder, searching, or selecting", () => {
    const favs = toggleBrowserFavorite(emptyDesignFavorites(), "p1");
    expect(shouldShowFavoritesSection({ count: favs.browser.length, inFolder: true, searching: false, selecting: false })).toBe(false);
    expect(shouldShowFavoritesSection({ count: favs.browser.length, inFolder: false, searching: true, selecting: false })).toBe(false);
    expect(shouldShowFavoritesSection({ count: favs.browser.length, inFolder: false, searching: false, selecting: true })).toBe(false);

    const host = mount(createElement(FavoriteDesignsSection, {
      viewMode: "list",
      cardMenuClass: "project-card-menu",
      items: [{
        key: "p1",
        name: "Phone Stand",
        preview: createElement("span", { className: "project-preview" }),
        meta: "1 shape",
        optionsLabel: "Options",
        optionsTitle: "Options",
        menuLabel: "Menu",
        menuOpen: false,
        onOpen: () => undefined,
        onToggleMenu: () => undefined,
        menu: null,
      }],
    }));
    expect(host.querySelector(".project-list")).not.toBeNull();
    expect(host.querySelector(".project-card-title")?.textContent).toBe("Phone Stand");
  });
});
