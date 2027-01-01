// @vitest-environment jsdom
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { useWhatsNew, type WhatsNewView } from "@/lib/useWhatsNew";
import { loadWhatsNew } from "@/lib/whatsNew";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/whatsNew", async (original) => ({
  ...(await original<typeof import("@/lib/whatsNew")>()),
  loadWhatsNew: vi.fn(async () => [{ version: "9.9.9", items: [] }]),
  latestWhatsNew: vi.fn(() => [{ version: "9.9.9", items: [] }]),
}));

// The footer of the guide's pages links to "/#whats-new": the start page opens the list and takes the mark off the
// address, so a reload does not open it again.
it("opens the list for #whats-new and clears the address", async () => {
  window.history.replaceState(null, "", "/?x=1#whats-new");
  let view: WhatsNewView | null = null;
  function Probe() {
    view = useWhatsNew("9.9.9").view;
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => {
    root.render(createElement(StrictMode, null, createElement(Probe)));
  });
  await act(async () => {
    await loadWhatsNew();
  });
  expect(view).toEqual({ entries: [{ version: "9.9.9", items: [] }], from: null });
  expect(window.location.hash).toBe("");
  expect(window.location.search).toBe("?x=1");
  act(() => root.unmount());
});

it("opens the list when an open start page is brought to #whats-new", async () => {
  window.history.replaceState(null, "", "/");
  let view: WhatsNewView | null = null;
  function Probe() {
    view = useWhatsNew("9.9.9").view;
    return null;
  }
  window.localStorage.setItem("layerling.lastSeenVersion", "9.9.9");
  const root = createRoot(document.createElement("div"));
  await act(async () => {
    root.render(createElement(Probe));
  });
  expect(view).toBeNull();
  await act(async () => {
    window.location.hash = "#whats-new";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    await loadWhatsNew();
  });
  expect(view).not.toBeNull();
  expect(window.location.hash).toBe("");
  act(() => root.unmount());
});
