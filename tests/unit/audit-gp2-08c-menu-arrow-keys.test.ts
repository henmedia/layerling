// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FavoriteContextMenu } from "@/components/workplane/FavoritesBar";
import { ShapeContextMenu } from "@/components/workplane/ShapeContextMenu";
import { SnapGridPointerMenu } from "@/components/workplane/SnapGridMenu";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

describe("Context and snap menus do not leak navigation keys to window", () => {
  it("ShapeContextMenu keeps ArrowDown/ArrowUp from reaching window listeners", () => {
    const windowKey = vi.fn();
    window.addEventListener("keydown", windowKey);
    cleanups.push(() => window.removeEventListener("keydown", windowKey));

    const host = mount(createElement(ShapeContextMenu, {
      x: 40,
      y: 40,
      label: "Shape menu",
      items: [
        { key: "copy", label: "Copy", onSelect: () => {} },
        { key: "delete", label: "Delete", onSelect: () => {} },
      ],
      onClose: () => {},
    }));

    const buttons = Array.from(host.querySelectorAll<HTMLButtonElement>("button"));
    expect(buttons).toHaveLength(2);
    expect(document.activeElement).toBe(buttons[0]);

    act(() => {
      buttons[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    });
    expect(document.activeElement).toBe(buttons[1]);
    expect(windowKey).not.toHaveBeenCalled();

    act(() => {
      buttons[1].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
    });
    expect(document.activeElement).toBe(buttons[0]);
    expect(windowKey).not.toHaveBeenCalled();
  });

  it("SnapGridPointerMenu keeps ArrowDown/ArrowUp from reaching window listeners", () => {
    const windowKey = vi.fn();
    window.addEventListener("keydown", windowKey);
    cleanups.push(() => window.removeEventListener("keydown", windowKey));

    mount(createElement(SnapGridPointerMenu, {
      x: 60,
      y: 60,
      units: "Metric (Default)",
      snap: "1 mm",
      onSnapChange: () => {},
      onClose: () => {},
    }));

    const menu = document.body.querySelector<HTMLElement>(".snap-menu-at-pointer")!;
    const buttons = Array.from(menu.querySelectorAll<HTMLButtonElement>("button"));
    expect(buttons.length).toBeGreaterThan(1);
    const initial = document.activeElement as HTMLButtonElement;
    expect(buttons).toContain(initial);

    act(() => {
      initial.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    });
    expect(document.activeElement).not.toBe(initial);
    expect(windowKey).not.toHaveBeenCalled();
  });

  it("FavoriteContextMenu keeps ArrowDown/ArrowUp/Home/End from reaching window listeners", () => {
    const windowKey = vi.fn();
    window.addEventListener("keydown", windowKey);
    cleanups.push(() => window.removeEventListener("keydown", windowKey));

    mount(createElement(FavoriteContextMenu, {
      menu: { id: "fillet", label: "Fillet", x: 50, y: 50, inBar: true },
      favorites: { ids: ["align", "fillet", "mirror"], floating: false, collapsed: false, columns: 0 },
      onClose: () => {},
    }));

    const menu = document.body.querySelector<HTMLElement>(".favorite-context-menu")!;
    const items = Array.from(menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'));
    expect(items.length).toBeGreaterThan(1);
    expect(document.activeElement).toBe(items[0]);

    for (const key of ["ArrowDown", "End", "Home", "ArrowUp"]) {
      act(() => {
        (document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      });
    }
    expect(windowKey).not.toHaveBeenCalled();
  });
});
