// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLanguage, t } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PROJECTS_KEY = "layerling.projects";
const FOLDERS_KEY = "layerling.designFolders";
const BACKUP_PROGRESS_KEY = "layerling.backupInProgress";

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

describe("Audit gp35-89: start page clears stale-language notices on language switch, keeping lost/unsaved warnings", () => {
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
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  });

  afterEach(async () => {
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

  const mountHome = async () => {
    const { default: Home } = await import("@/app/page");
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(Home));
      await new Promise((done) => setTimeout(done, 80));
    });
  };

  const noticeText = () => host?.querySelector(".dashboard-import-notice")?.textContent?.trim() ?? "";

  const deleteFolderCard = async (name: string) => {
    const cardOf = () => [...host!.querySelectorAll(".local-folder-card")].find(
      (entry) => entry.querySelector(".project-card-title")?.textContent === name,
    );
    const click = (find: () => HTMLElement | null | undefined) => act(async () => {
      find()!.click();
      await new Promise((done) => setTimeout(done, 30));
    });
    await click(() => cardOf()?.querySelector<HTMLElement>(".project-menu-trigger"));
    await click(() => [...cardOf()!.querySelectorAll<HTMLElement>("[role=menuitem]")].at(-1));
    await click(() => document.querySelector<HTMLElement>(".dashboard-confirm-delete"));
  };

  it("clears an ordinary notice when the language switches, and keeps a new notice set in the new language", async () => {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify([design("a")]));
    localStorage.setItem(FOLDERS_KEY, JSON.stringify([folder("f"), folder("g")]));
    await mountHome();

    await deleteFolderCard("f");
    expect(noticeText()).toContain(t("notice.folderDeleted", { name: "f" }));

    await act(async () => {
      await setLanguage("de", false);
      await new Promise((done) => setTimeout(done, 30));
    });
    expect(noticeText()).toBe("");

    // A fresh notice in the new language stays visible until the language switches again.
    await deleteFolderCard("g");
    expect(noticeText()).toContain(t("notice.folderDeleted", { name: "g" }));

    await act(async () => {
      await setLanguage("en", false);
      await new Promise((done) => setTimeout(done, 30));
    });
    expect(noticeText()).toBe("");
  }, 20_000);

  it("never clears a warning about unsaved work (projectListSaveFailed) on language switch", async () => {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify([design("a")]));
    localStorage.setItem(FOLDERS_KEY, JSON.stringify([folder("f")]));
    await mountHome();

    const origSetItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === FOLDERS_KEY) throw new DOMException("full", "QuotaExceededError");
      origSetItem.call(this, key, value);
    });

    await deleteFolderCard("f");
    const expected = t("notice.projectListSaveFailed");
    expect(noticeText()).toContain(expected);

    await act(async () => {
      await setLanguage("de", false);
      await new Promise((done) => setTimeout(done, 30));
    });
    expect(noticeText()).toContain(expected);
  }, 20_000);

  it("never clears a warning about an interrupted backup on language switch", async () => {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify([design("a")]));
    localStorage.setItem(BACKUP_PROGRESS_KEY, JSON.stringify({ index: 2, total: 5, name: "Widget" }));
    await mountHome();

    const expected = t("notice.backupInterrupted", { index: 2, total: 5, name: "Widget" });
    expect(noticeText()).toContain(expected);

    await act(async () => {
      await setLanguage("de", false);
      await new Promise((done) => setTimeout(done, 30));
    });
    expect(noticeText()).toContain(expected);
  }, 20_000);

  it("never clears a warning about missing design content (designContentMissing) on language switch", async () => {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify([design("lost", { shapes: 3 })]));
    localStorage.setItem("layerling.legacyProjectShapesMigrated", "1");
    // Minimal fake IndexedDB whose store returns undefined (lost design content).
    const fakeDb = {
      version: 4,
      objectStoreNames: { contains: () => true },
      transaction: () => ({
        objectStore: () => ({
          get: () => {
            const req: Record<string, unknown> = { result: undefined };
            queueMicrotask(() => (req.onsuccess as (() => void) | undefined)?.());
            return req;
          },
          getAllKeys: () => {
            const req: Record<string, unknown> = { result: [] };
            queueMicrotask(() => (req.onsuccess as (() => void) | undefined)?.());
            return req;
          },
        }),
      }),
      close: () => undefined,
    };
    vi.stubGlobal("indexedDB", {
      open: () => {
        const req: Record<string, unknown> = { result: fakeDb };
        queueMicrotask(() => (req.onsuccess as (() => void) | undefined)?.());
        return req;
      },
    });
    await mountHome();

    await act(async () => {
      host!.querySelector<HTMLElement>(".project-card-open")!.click();
    });
    const expected = t("notice.designContentMissing", { name: "lost" });
    for (let step = 0; step < 40 && !noticeText().includes(expected); step += 1) {
      await act(async () => {
        await new Promise((done) => setTimeout(done, 50));
      });
    }
    expect(noticeText()).toContain(expected);

    await act(async () => {
      await setLanguage("de", false);
      await new Promise((done) => setTimeout(done, 30));
    });
    expect(noticeText()).toContain(expected);
  }, 20_000);
});
