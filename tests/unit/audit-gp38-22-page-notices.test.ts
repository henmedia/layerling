// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t, tPlural } from "@/lib/i18n";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { LEGACY_PROJECT_SHAPES_MIGRATED_KEY } from "@/lib/storageMigration";
import { zipSync } from "fflate";
import { SETTINGS_BACKUP_FILE } from "@/lib/projectBackup";
import { buildSettingsFile, readBrowserSettings, settingsFileText } from "@/lib/settingsFile";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({
  projectId: null as string | null,
  stored: new Map<string, { id: string; revision: number; lylPackage: Uint8Array }>(),
}));

vi.mock("@/components/LayerlingEditor", () => ({
  LayerlingEditor: ({ projectId }: { projectId: string | null }) => {
    seen.projectId = projectId;
    return null;
  },
}));
vi.mock("@/lib/textFonts", async (original) => ({ ...(await original<object>()), loadTextFonts: async () => undefined }));
vi.mock("@/lib/customFontStore", async (original) => ({ ...(await original<object>()), loadStoredCustomFonts: async () => undefined }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<object>()), getManifoldRuntime: async () => undefined }));
vi.mock("@/lib/sketchDraftStore", async (original) => ({
  ...(await original<object>()),
  loadSketchDraft: async () => null,
  saveSketchDraft: async () => undefined,
  deleteSketchDraft: async () => undefined,
}));
vi.mock("@/lib/fileBackups", async (original) => ({
  ...(await original<object>()),
  addFileBackup: async () => undefined,
}));
vi.mock("@/lib/projectShapesDb", async (original) => {
  const answer = (value: () => unknown, done: () => void) => {
    const request: { result?: unknown; onsuccess?: () => void; onerror?: () => void } = {};
    void Promise.resolve().then(() => {
      request.result = value();
      request.onsuccess?.();
      void Promise.resolve().then(done);
    });
    return request;
  };
  return {
    ...(await original<object>()),
    openProjectShapesDatabase: async () => ({
      close() {},
      transaction() {
        let open = 0;
        const transaction: Record<string, unknown> = {};
        const run = (value: () => unknown) => {
          open += 1;
          return answer(value, () => {
            open -= 1;
            if (open === 0) (transaction.oncomplete as (() => void) | undefined)?.();
          });
        };
        transaction.abort = () => (transaction.onabort as (() => void) | undefined)?.();
        transaction.objectStore = (name: string) => ({
          indexNames: { contains: () => false },
          get: (id: string) => run(() => (name === "projectShapes" ? seen.stored.get(id) : undefined)),
          getAllKeys: () => run(() => (name === "projectShapes" ? [...seen.stored.keys()] : [])),
          getAll: () => run(() => []),
          delete: (id: string) => run(() => void seen.stored.delete(id)),
          openCursor: () => run(() => null),
          index: () => ({ openCursor: () => run(() => null), getAllKeys: () => run(() => []) }),
          put: (record: { id: string; revision: number; lylPackage: Uint8Array }) => run(() => void seen.stored.set(record.id, record)),
        });
        return transaction;
      },
    }),
  };
});

import Home from "@/app/page";

const saved = { fetch: globalThis.fetch, matchMedia: window.matchMedia };
let root: Root | null = null;
let host: HTMLElement | null = null;

const pause = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(ready: () => unknown, what: string) {
  for (let turn = 0; turn < 200; turn += 1) {
    if (ready()) return;
    await act(async () => { await pause(25); });
  }
  throw new Error(`${what} never came; notice=${JSON.stringify(noticeText())}`);
}

const box = (id: string, width: number) => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 0, z: 0 }), id, name: id, width }) as WorkplaneShape;

async function makeLyl(name: string, createdAt: number, shapesCount = 1) {
  const { exportLylProject } = await import("@/lib/lylProject");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const shapes: WorkplaneShape[] = shapesCount > 0 ? [canonicalizeShape(box("a", 20))] : [];
  return exportLylProject({
    projectId: `p-${name}`, projectName: name, createdAt, modifiedAt: createdAt + 1, shapes, notes: [], attachments: [], assets: [],
    history: [editorHistoryEntry(shapes, [], [])], historyIndex: 0,
    workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  } as never);
}

async function seedLocalDesigns(entries: Array<{ id: string; name: string; createdAt: number; shapesCount?: number }>) {
  const list = [];
  for (const e of entries) {
    const bytes = await makeLyl(e.name, e.createdAt, e.shapesCount ?? 1);
    seen.stored.set(e.id, { id: e.id, revision: 1, lylPackage: bytes });
    list.push({
      id: e.id, name: e.name, createdAt: e.createdAt, updatedAt: e.createdAt + 1, revision: 1,
      shapes: e.shapesCount ?? 1, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
  }
  localStorage.setItem("layerling.projects", JSON.stringify(list));
}

async function openStartPage() {
  await act(async () => root?.unmount());
  host?.remove();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(createElement(Home)));
  await until(() => host!.querySelector(".project-card"), "the page");
  await act(async () => { await pause(60); });
}

async function openLocalCard(name: string) {
  const card = [...document.querySelectorAll<HTMLElement>(".project-card")].find((el) => el.textContent?.includes(name));
  if (!card) throw new Error(`card ${name} not found`);
  await act(async () => card.querySelector<HTMLButtonElement>(".project-card-open")!.click());
  await until(() => document.querySelector(".editor-stage.active"), `editor for ${name}`);
  await act(async () => { await pause(60); });
}

const designs = () => JSON.parse(localStorage.getItem("layerling.projects") ?? "[]") as { id: string; name: string; folderId?: string | null }[];
async function otherTab(change: (list: ReturnType<typeof designs>) => ReturnType<typeof designs>) {
  const next = JSON.stringify(change(designs()));
  localStorage.setItem("layerling.projects", next);
  await act(async () => void window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: next })));
  await act(async () => { await pause(60); });
}

const noticeText = () => [...document.querySelectorAll("[role=status], [role=alert]")].map((el) => el.textContent).join(" | ");

afterAll(() => {
  globalThis.fetch = saved.fetch;
  window.matchMedia = saved.matchMedia;
});
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia = ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  URL.createObjectURL ??= () => "blob:test";
  URL.revokeObjectURL ??= () => {};
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none here"); }, databases: async () => [] } });
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith("data:")) return saved.fetch(url);
    if (url.startsWith("/api/shared-projects")) return new Response(JSON.stringify({ enabled: false }), { status: 200 });
    return new Response("{}", { status: 404 });
  }) as typeof fetch;
  window.localStorage.clear();
  window.localStorage.setItem(LEGACY_PROJECT_SHAPES_MIGRATED_KEY, "1");
  window.history.replaceState(null, "", "/");
  seen.projectId = null;
  seen.stored.clear();
});
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
});

describe("Audit gp38-22: page.tsx two-tab deletion notice and backup restore notice", () => {
  it("handles start page open, rename/move, multi-delete, twice in a row, and unmarked older-tab deletion", async () => {
    await seedLocalDesigns([
      { id: "d1", name: "Alpha", createdAt: 1000 },
      { id: "d2", name: "Beta", createdAt: 2000 },
      { id: "d3", name: "Gamma", createdAt: 3000 },
      { id: "d4", name: "Delta", createdAt: 4000 },
    ]);
    await openStartPage();

    // Start page open: deleting d3 in another tab shows no deletion-closed-editor notice.
    localStorage.setItem("layerling.deletedDesign.d3", String(Date.now()));
    await otherTab((list) => list.filter((p) => p.id !== "d3"));
    expect(noticeText()).not.toContain(t("notice.deletedInOtherTab", { name: "Gamma" }));

    // Open Alpha, then another tab renames and moves it -> editor stays open, no notice.
    await openLocalCard("Alpha");
    await otherTab((list) => list.map((p) => (p.id === "d1" ? { ...p, name: "Alpha Renamed", folderId: "f1" } : p)));
    expect(document.querySelector(".editor-stage.active")).not.toBeNull();
    expect(noticeText()).not.toContain(t("notice.deletedInOtherTab", { name: "Alpha Renamed" }));

    // Another tab deletes Alpha without a deletion mark (older tab): checkKeptDesigns removes it and must say why the editor closed.
    seen.stored.delete("d1");
    await otherTab((list) => list.filter((p) => p.id !== "d1"));
    await until(() => !document.querySelector(".editor-stage.active"), "editor closed by checkKeptDesigns");
    expect(noticeText()).toContain(t("notice.deletedInOtherTab", { name: "Alpha Renamed" }));

    // Twice in a row + several deleted at once: open Beta, another tab deletes Beta and Delta together -> notice names Beta.
    await openLocalCard("Beta");
    localStorage.setItem("layerling.deletedDesign.d2", String(Date.now()));
    localStorage.setItem("layerling.deletedDesign.d4", String(Date.now()));
    await otherTab((list) => list.filter((p) => p.id !== "d2" && p.id !== "d4"));
    await until(() => !document.querySelector(".editor-stage.active"), "editor closed by marked deletion");
    expect(noticeText()).toContain(t("notice.deletedInOtherTab", { name: "Beta" }));
  }, 20_000);

  it("reports already-there designs when restoredCount is 0 alongside failed reads, and avoids double periods after empty design names", async () => {
    await seedLocalDesigns([{ id: "d1", name: "Existing", createdAt: 1000 }]);
    await openStartPage();

    // Backup with 1 already-there design + 1 unreadable design -> restoredCount === 0, failed === 1, alreadyThere === 1.
    const zipName1 = "layerling backup 2026-12-26 02-00-00.zip";
    const bytes1 = zipSync({
      "Existing.lyl": await makeLyl("Existing", 1000, 1),
      "Broken.lyl": new TextEncoder().encode("not a valid zip or json"),
    });
    const file1 = Object.assign(new File([bytes1 as unknown as BlobPart], zipName1, { type: "application/zip" }), {
      arrayBuffer: async () => bytes1.slice().buffer,
    });

    const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
    Object.defineProperty(input, "files", { configurable: true, value: [file1] });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
    await until(() => noticeText().includes(tPlural(0, "notice.backupRestoredPartly", "notice.backupRestoredPartly", { failed: 1, name: zipName1 })), "partial restore notice");
    expect(noticeText()).toContain(t("notice.backupAlreadyThere", { count: 1 }));

    // Backup with 1 empty design whose name ends with a period + backup settings (triggers emptyNote + shapesNote).
    const zipName2 = "layerling backup 2026-12-26 03-00-00.zip";
    const settingsJson = settingsFileText(buildSettingsFile(DEFAULT_WORKPLANE_WORKSPACE, DEFAULT_SNAP_GRID, readBrowserSettings(), new Date(5000)));
    const bytes2 = zipSync({
      "Empty v1..lyl": await makeLyl("Empty v1.", 5000, 0),
      [SETTINGS_BACKUP_FILE]: new TextEncoder().encode(settingsJson),
    });
    const file2 = Object.assign(new File([bytes2 as unknown as BlobPart], zipName2, { type: "application/zip" }), {
      arrayBuffer: async () => bytes2.slice().buffer,
    });
    Object.defineProperty(input, "files", { configurable: true, value: [file2] });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
    await until(() => document.querySelector(".dashboard-confirm-save"), "settings confirm dialog");
    await act(async () => document.querySelector<HTMLButtonElement>(".dashboard-confirm-save")!.click());
    await until(() => noticeText().includes(zipName2) && !noticeText().includes(t("notice.validatingFile", { name: zipName2 })), "empty-dot restore notice");
    expect(noticeText()).not.toContain("..");
    expect(noticeText()).toContain(t("notice.backupSettingsTaken"));
  }, 20_000);
});
