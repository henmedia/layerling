// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { useWhatsNew, useWhatsNewEntries, type WhatsNewEntries, type WhatsNewView } from "@/lib/useWhatsNew";
import { loadWhatsNew } from "@/lib/whatsNew";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The list of updates could not be fetched (offline without the stored program, or a page older than the files on the
// server): the start page shows nothing and remembers nothing, so it comes next time; the editor's window says so.
vi.mock("@/lib/whatsNewEntries", () => {
  throw new Error("chunk failed");
});

it("shows nothing, remembers nothing and tells the window the list failed", async () => {
  window.localStorage.setItem("layerling.lastSeenVersion", "1.0.0");
  let view: WhatsNewView | null = null;
  let entries: WhatsNewEntries | null = null;
  function Probe() {
    view = useWhatsNew("9.9.9").view;
    entries = useWhatsNewEntries();
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => {
    root.render(createElement(Probe));
  });
  await act(async () => {
    await loadWhatsNew();
    await loadWhatsNew();
  });
  expect(await loadWhatsNew()).toEqual([]);
  expect(view).toBeNull();
  expect(entries).toEqual({ all: [], status: "failed" });
  expect(window.localStorage.getItem("layerling.lastSeenVersion")).toBe("1.0.0");
  act(() => root.unmount());
});
