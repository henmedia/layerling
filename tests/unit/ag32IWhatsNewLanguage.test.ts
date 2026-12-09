// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Antigravity round 32, 5.2: the start page's effects run while the detected language is still being fetched, so
 * getLanguage() still says English. The list of updates was fetched in English then, and again in German when the card
 * drew. It is asked for in the detected language from the start.
 */

const loadWhatsNew = vi.fn(async () => []);

vi.mock("@/lib/whatsNew", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/whatsNew")>();
  return { ...actual, loadWhatsNew: (language?: string) => loadWhatsNew(language as never) };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;

beforeEach(() => {
  window.localStorage.clear();
  loadWhatsNew.mockClear();
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

async function mountProbe() {
  const { useWhatsNew } = await import("@/lib/useWhatsNew");
  function Probe() {
    useWhatsNew("999.0.0");
    return null;
  }
  root = createRoot(document.createElement("div"));
  await act(async () => {
    root!.render(createElement(Probe));
  });
}

describe("the list of updates in the language the start page is about to show (round 32, 5.2)", () => {
  it("asks for German while the language still says English, when German was chosen", async () => {
    const { getLanguage } = await import("@/lib/i18n");
    expect(getLanguage()).toBe("en");
    window.localStorage.setItem("layerling.language", "de");
    window.localStorage.setItem("layerling.lastSeenVersion", "0.0.1");
    await mountProbe();
    expect(loadWhatsNew).toHaveBeenCalledTimes(1);
    expect(loadWhatsNew).toHaveBeenCalledWith("de");
  });

  it("asks for English when English was chosen", async () => {
    window.localStorage.setItem("layerling.language", "en");
    window.localStorage.setItem("layerling.lastSeenVersion", "0.0.1");
    await mountProbe();
    expect(loadWhatsNew).toHaveBeenCalledWith("en");
  });
});
