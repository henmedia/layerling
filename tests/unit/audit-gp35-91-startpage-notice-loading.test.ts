// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const frGate: { release: (() => void) | null; promise: Promise<void> | null } = {
  release: null,
  promise: null,
};

vi.mock("@/lib/messages.fr", async () => {
  const actual = await vi.importActual<typeof import("@/lib/messages.fr")>("@/lib/messages.fr");
  if (frGate.promise) await frGate.promise;
  return actual;
});

import { setLanguage, t } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PROJECTS_KEY = "layerling.projects";
const FOLDERS_KEY = "layerling.designFolders";
const LANGUAGE_KEY = "layerling.language";

const design = (id: string, more = {}) => ({
  id,
  name: id,
  createdAt: Date.now(),
  updatedAt: 1,
  revision: 1,
  shapes: 1,
  accent: "gold",
  ...more,
});

const folder = (id: string, more = {}) => ({
  id,
  name: id,
  parentId: null,
  createdAt: 1,
  ...more,
});

describe("Audit gp35-91: start-page notices survive pending language load and unsaved-backup warnings survive language switch", () => {
  let root: Root | null = null;
  let host: HTMLElement | null = null;

  beforeEach(async () => {
    localStorage.clear();
    await setLanguage("en", false);
    window.matchMedia = vi.fn().mockImplementation((media: string) => ({
      matches: false,
      media,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
  });

  afterEach(async () => {
    frGate.release?.();
    frGate.release = null;
    frGate.promise = null;
    if (root) {
      act(() => root?.unmount());
      root = null;
    }
    host?.remove();
    host = null;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    window.history.replaceState(null, "", "/");
    await setLanguage("en", false);
  });

  const noticeText = () => host?.querySelector(".dashboard-import-notice")?.textContent?.trim() ?? "";

  it("keeps a notice set while a requested language is still loading instead of clearing it unseen when the language arrives", async () => {
    frGate.promise = new Promise<void>((resolve) => { frGate.release = resolve; });
    localStorage.setItem(PROJECTS_KEY, JSON.stringify([design("a")]));
    localStorage.setItem(FOLDERS_KEY, JSON.stringify([folder("f")]));
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    const { default: Home } = await import("@/app/page");
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(Home));
    });
    await act(async () => {
      await new Promise((done) => setTimeout(done, 80));
    });

    // Start loading French (still pending on frGate); while it loads, an action sets a start-page notice.
    const loadingFr = setLanguage("fr", false);
    const cardOf = () => [...host!.querySelectorAll(".local-folder-card")].find(
      (entry) => entry.querySelector(".project-card-title")?.textContent === "f",
    );
    const click = (find: () => HTMLElement | null | undefined) => act(async () => {
      find()!.click();
      await new Promise((done) => setTimeout(done, 30));
    });
    await click(() => cardOf()?.querySelector<HTMLElement>(".project-menu-trigger"));
    await click(() => [...cardOf()!.querySelectorAll<HTMLElement>("[role=menuitem]")].at(-1));
    await click(() => document.querySelector<HTMLElement>(".dashboard-confirm-delete"));
    const expected = t("notice.folderDeleted", { name: "f" });
    expect(noticeText()).toContain(expected);

    // French now finishes loading: the notice set while it was loading must NOT vanish unseen.
    frGate.release?.();
    await act(async () => {
      await loadingFr;
      await new Promise((done) => setTimeout(done, 40));
    });
    expect(noticeText()).toContain(expected);

    // Switching to another language afterwards DOES clear the ordinary notice.
    await act(async () => {
      await setLanguage("de", false);
      await new Promise((done) => setTimeout(done, 30));
    });
    expect(noticeText()).toBe("");
  }, 20_000);

  it("keeps the unsaved-backup notice and its Save as download button across a language switch", async () => {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify([design("a")]));
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    vi.stubGlobal("showSaveFilePicker", vi.fn().mockRejectedValue(new DOMException("cancel", "AbortError")));

    const { default: Home } = await import("@/app/page");
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(Home));
    });
    await act(async () => {
      await new Promise((done) => setTimeout(done, 80));
    });

    const backupBtn = [...host.querySelectorAll<HTMLButtonElement>("button")].find(
      (btn) => btn.textContent?.includes(t("dashboard.backupAll")),
    );
    expect(backupBtn).toBeDefined();
    await act(async () => {
      backupBtn!.click();
      await new Promise((done) => setTimeout(done, 120));
    });

    const expected = t("notice.backupNothingChosen");
    const expectedLabel = t("status.saveAsDownload");
    expect(noticeText()).toContain(expected);
    expect(host.querySelector(".dashboard-notice-action")?.textContent).toContain(expectedLabel);

    // Switching language must NOT wipe the unsaved-backup warning or discard its download button.
    await act(async () => {
      await setLanguage("de", false);
      await new Promise((done) => setTimeout(done, 40));
    });
    expect(noticeText()).toContain(expected);
    expect(host.querySelector(".dashboard-notice-action")?.textContent).toContain(expectedLabel);
  }, 20_000);
});
