// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SecondViewWindowFailed } from "@/components/workplane/SecondViewWindowFailed";
import { t } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function makePopup() {
  const doc = document.implementation.createHTMLDocument("Second view");
  doc.body.innerHTML = "<p>Loading...</p>";
  const popup = {
    closed: false,
    document: doc,
    location: { href: "http://localhost/view.html", pathname: "/view.html" },
    close: vi.fn(function (this: { closed: boolean }) {
      this.closed = true;
    }),
  };
  return popup as unknown as Window & { close: ReturnType<typeof vi.fn> };
}

function mount(element: ReturnType<typeof createElement>) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(element));
  return container;
}

describe("Audit gp24-08: SecondViewWindowFailed popup lifecycle", () => {
  it("still closes the previous popup when switching to a new popup Window", () => {
    vi.useFakeTimers();
    const popupA = makePopup();
    const popupB = makePopup();

    mount(createElement(SecondViewWindowFailed, { popup: popupA, onClosed: () => {} }));
    expect(popupA.document.querySelector("p")?.textContent).toBe(t("lazyPanel.failed"));
    expect(popupA.document.querySelector("p")?.getAttribute("role")).toBe("alert");

    // Switch to popupB: popupA's close timer must NOT be cancelled by popupB's mount.
    mount(createElement(SecondViewWindowFailed, { popup: popupB, onClosed: () => {} }));
    act(() => {
      vi.runOnlyPendingTimers();
    });

    expect(popupA.close).toHaveBeenCalledTimes(1);
    expect(popupB.close).not.toHaveBeenCalled();
    expect(popupB.document.querySelector("p")?.textContent).toBe(t("lazyPanel.failed"));
  });

  it("closes the popup when the editor page unloads (pagehide) and still reports user-closed popup", () => {
    vi.useFakeTimers();
    const popup = makePopup();
    const onClosed = vi.fn();

    mount(createElement(SecondViewWindowFailed, { popup, onClosed }));
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(popup.close).toHaveBeenCalledTimes(1);

    // Separate popup closed by the user is detected on the poll tick and calls latest onClosed.
    const popup2 = makePopup();
    const onClosedLatest = vi.fn();
    mount(createElement(SecondViewWindowFailed, { popup: popup2, onClosed }));
    mount(createElement(SecondViewWindowFailed, { popup: popup2, onClosed: onClosedLatest }));
    (popup2 as unknown as { closed: boolean }).closed = true;
    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(onClosedLatest).toHaveBeenCalledTimes(1);
  });
});
