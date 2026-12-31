// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FavoriteContextMenu } from "@/components/workplane/FavoritesBar";
import { RibbonGroupMenu } from "@/components/workplane/RibbonGroupMenu";
import { readFavoriteTools, writeFavoriteTools } from "@/lib/favoriteTools";
import { setLanguage, t } from "@/lib/i18n";
import { readRibbonOrder, RIBBON_GROUP_ORDER, writeRibbonOrder } from "@/lib/ribbonOrder";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(async () => {
  await setLanguage("en", false);
  window.localStorage.clear();
  document.documentElement.dir = "ltr";
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  document.documentElement.dir = "ltr";
  window.localStorage.clear();
});

function buttonByText(label: string) {
  return Array.from(document.body.querySelectorAll<HTMLButtonElement>(".favorite-context-menu button")).find(
    (btn) => btn.textContent?.trim() === label,
  );
}

describe("RibbonGroupMenu and FavoriteContextMenu in RTL", () => {
  it("moves ribbon groups visually left/right in RTL (index +1 is visually left)", async () => {
    document.documentElement.dir = "rtl";
    writeRibbonOrder([...RIBBON_GROUP_ORDER]);
    const group = RIBBON_GROUP_ORDER[0];
    const next = RIBBON_GROUP_ORDER[1];

    await act(async () => {
      root!.render(createElement(RibbonGroupMenu, {
        menu: { group, label: group, x: 20, y: 20, left: null, right: next },
        onClose: () => {},
      }));
    });

    const moveLeft = buttonByText(t("favorites.moveLeft"))!;
    const moveRight = buttonByText(t("favorites.moveRight"))!;
    expect(moveLeft.disabled).toBe(false);
    expect(moveRight.disabled).toBe(true);

    await act(async () => {
      moveLeft.click();
    });
    const after = readRibbonOrder();
    expect(after.indexOf(group)).toBeGreaterThan(after.indexOf(next));
  });

  it("moves horizontal favourites visually left/right in RTL", async () => {
    document.documentElement.dir = "rtl";
    writeFavoriteTools({ ids: ["a", "b", "c"], floating: false, columns: 0, x: 0, y: 0, collapsed: false });

    await act(async () => {
      root!.render(createElement(FavoriteContextMenu, {
        menu: { id: "a", label: "A", x: 20, y: 20, inBar: true },
        favorites: readFavoriteTools(),
        onClose: () => {},
      }));
    });

    const moveLeft = buttonByText(t("favorites.moveLeft"))!;
    const moveRight = buttonByText(t("favorites.moveRight"))!;
    expect(moveLeft.disabled).toBe(false);
    expect(moveRight.disabled).toBe(true);

    await act(async () => {
      moveLeft.click();
    });
    expect(readFavoriteTools().ids).toEqual(["b", "a", "c"]);
  });
});
