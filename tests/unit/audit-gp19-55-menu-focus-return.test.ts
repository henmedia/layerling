// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ShapeContextMenu } from "@/components/workplane/ShapeContextMenu";
import { SnapGridPointerMenu } from "@/components/workplane/SnapGridMenu";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function createOpenerButton() {
  const btn = document.createElement("button");
  btn.textContent = "Opener";
  document.body.appendChild(btn);
  btn.focus();
  cleanups.push(() => btn.remove());
  return btn;
}

describe("Audit gp19-55: ShapeContextMenu and SnapGridPointerMenu restore focus on Escape/close", () => {
  it("ShapeContextMenu returns focus to the previously focused element on Escape", () => {
    const opener = createOpenerButton();
    expect(document.activeElement).toBe(opener);

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    let closed = false;
    const unmount = () => {
      act(() => root.unmount());
      host.remove();
    };
    cleanups.push(() => {
      if (host.isConnected) unmount();
    });

    act(() => {
      root.render(createElement(ShapeContextMenu, {
        x: 40,
        y: 40,
        label: "Shape menu",
        items: [
          { key: "copy", label: "Copy", onSelect: () => {} },
          { key: "delete", label: "Delete", onSelect: () => {} },
        ],
        onClose: () => {
          closed = true;
        },
      }));
    });

    const firstItem = host.querySelector<HTMLButtonElement>("button")!;
    expect(document.activeElement).toBe(firstItem);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(closed).toBe(true);
    unmount();
    expect(document.activeElement).toBe(opener);
  });

  it("ShapeContextMenu does not steal focus if focus already moved outside before unmount", () => {
    const opener = createOpenerButton();
    const other = document.createElement("button");
    other.textContent = "Other";
    document.body.appendChild(other);
    cleanups.push(() => other.remove());

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => {
      root.render(createElement(ShapeContextMenu, {
        x: 40,
        y: 40,
        label: "Shape menu",
        items: [{ key: "copy", label: "Copy", onSelect: () => {} }],
        onClose: () => {},
      }));
    });

    other.focus();
    act(() => root.unmount());
    host.remove();
    expect(document.activeElement).toBe(other);
    expect(document.activeElement).not.toBe(opener);
  });

  it("SnapGridPointerMenu returns focus to the previously focused element on Escape", () => {
    const opener = createOpenerButton();
    expect(document.activeElement).toBe(opener);

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    let closed = false;
    const unmount = () => {
      act(() => root.unmount());
      host.remove();
    };
    cleanups.push(() => {
      if (host.isConnected) unmount();
    });

    act(() => {
      root.render(createElement(SnapGridPointerMenu, {
        x: 60,
        y: 60,
        units: "Metric (Default)",
        snap: "1 mm",
        onSnapChange: () => {},
        onClose: () => {
          closed = true;
        },
      }));
    });

    const menu = document.body.querySelector<HTMLElement>(".snap-menu-at-pointer")!;
    expect(menu.contains(document.activeElement)).toBe(true);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(closed).toBe(true);
    unmount();
    expect(document.activeElement).toBe(opener);
  });
});
