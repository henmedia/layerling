// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { zipSync } from "fflate";

/*
 * Discussion #3188: Restoring a backup into a fresh browser must not flash red "not one backup yet"
 * warnings, the "Your designs, your backup" card or the red "Backup problem" shield while running,
 * and every design restored whole (or found identical) counts as backed up until it changes.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const database = vi.hoisted(() => ({
  stored: new Map<string, { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }>(),
  unreadableIds: new Set<string>(),
  pausePutCount: 0,
  putCount: 0,
  onPutPaused: null as null | (() => void),
  releasePut: null as null | (() => void),
}));

vi.mock("@/components/LayerlingEditor", () => ({ LayerlingEditor: () => null }));
vi.mock("@/lib/textFonts", async (original) => ({ ...(await original<object>()), loadTextFonts: async () => undefined }));
vi.mock("@/lib/customFontStore", async (original) => ({ ...(await original<object>()), loadStoredCustomFonts: async () => undefined }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<object>()), getManifoldRuntime: async () => undefined }));
vi.mock("@/lib/fileBackups", async (original) => ({
  ...(await original<typeof import("@/lib/fileBackups")>()),
  addFileBackup: vi.fn(async () => ({ backup: { id: "snap-1" }, folder: "none" as const })),
}));

vi.mock("@/lib/projectShapesDb", async (original) => ({
  ...(await original<object>()),
  openProjectShapesDatabase: async () => ({
    close() {},
    transaction() {
      let open = 0;
      let aborted = false;
      const transaction: { error?: unknown; oncomplete?: () => void; onerror?: () => void; onabort?: () => void; abort: () => void; objectStore: (name: string) => unknown } = {
        abort() { aborted = true; },
        objectStore: () => null,
      };
      const run = (value: () => unknown) => {
        open += 1;
        const request: { result?: unknown; error?: unknown; onsuccess?: () => void; onerror?: () => void } = {};
        void Promise.resolve().then(() => {
          try {
            request.result = value();
            request.onsuccess?.();
          } catch (error) {
            aborted = true;
            request.error = error;
            transaction.error = error;
            request.onerror?.();
            transaction.onerror?.();
            return;
          }
          void Promise.resolve().then(() => {
            open -= 1;
            if (open === 0 && !aborted) transaction.oncomplete?.();
          });
        });
        return request;
      };
      const runAsync = (work: () => Promise<unknown>) => {
        open += 1;
        const request: { result?: unknown; error?: unknown; onsuccess?: () => void; onerror?: () => void } = {};
        void work().then(
          (result) => {
            request.result = result;
            request.onsuccess?.();
            void Promise.resolve().then(() => {
              open -= 1;
              if (open === 0 && !aborted) transaction.oncomplete?.();
            });
          },
          (error) => {
            aborted = true;
            request.error = error;
            transaction.error = error;
            request.onerror?.();
            transaction.onerror?.();
          },
        );
        return request;
      };
      transaction.objectStore = (name) => ({
        indexNames: { contains: () => false },
        get: (id: string) => run(() => {
          if (name === "projectShapes" && database.unreadableIds.has(id)) throw new Error("Unreadable record");
          return name === "projectShapes" ? database.stored.get(id) : undefined;
        }),
        getAllKeys: () => run(() => (name === "projectShapes" ? [...database.stored.keys()] : [])),
        getAll: () => run(() => []),
        openCursor: () => run(() => null),
        put: (record: { id: string; revision: number; updatedAt: number; lylPackage: Uint8Array }) => runAsync(async () => {
          if (name === "projectShapes") {
            database.putCount += 1;
            if (database.pausePutCount > 0 && database.putCount === database.pausePutCount) {
              await new Promise<void>((resolve) => {
                database.releasePut = resolve;
                database.onPutPaused?.();
              });
            }
            database.stored.set(record.id, record);
          }
        }),
        delete: (id: string) => run(() => {
          if (name === "projectShapes") database.stored.delete(id);
        }),
      });
      return transaction;
    },
  }),
}));

import Home from "@/app/page";
import { readDesignBackups, readLastFolderBackup, readLastFullBackup } from "@/lib/backupState";
import { t } from "@/lib/i18n";
import { exportLylProject, forgetProjectPackingCaches } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

const box = (x: number) => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x, z: 0 }, {}), id: `box-${x}` });

const packDesign = (id: string, projectName: string, createdAt: number, shapes = [box(0)], modifiedAt = createdAt) => exportLylProject({
  projectId: id,
  projectName,
  createdAt,
  modifiedAt,
  shapes,
  history: [],
  historyIndex: 0,
  assets: [],
  workspace: DEFAULT_WORKPLANE_WORKSPACE,
  snapGrid: DEFAULT_SNAP_GRID,
  placementElevation: 0,
  compressionLevel: 1,
});

function makeFile(bytes: Uint8Array, name: string, onRead?: () => Promise<void>): File {
  const file = new File([bytes as BlobPart], name);
  Object.defineProperty(file, "arrayBuffer", {
    value: async () => {
      if (onRead) await onRead();
      return bytes.slice().buffer;
    },
    configurable: true,
  });
  return file;
}

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  window.history.replaceState(null, "", "/");
  database.stored.clear();
  database.unreadableIds.clear();
  database.pausePutCount = 0;
  database.putCount = 0;
  database.onPutPaused = null;
  database.releasePut = null;
  forgetProjectPackingCaches();
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none"); }, databases: async () => [] } });
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
});

afterEach(() => {
  database.releasePut?.();
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  forgetProjectPackingCaches();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  window.matchMedia = saved.matchMedia;
  globalThis.fetch = saved.fetch;
  delete (window as { indexedDB?: unknown }).indexedDB;
});

const settle = (ms = 25) => act(async () => { await new Promise((done) => setTimeout(done, ms)); });
async function until(check: () => void, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    await settle(20);
    try {
      check();
      return;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error("Condition not met within timeout");
}

async function openStartPage() {
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => { root!.render(createElement(Home)); });
  await until(() => expect(document.querySelector("button.dashboard-action-tile")).toBeTruthy());
}

async function triggerRestore(file: File) {
  const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
}

const storedCards = () => JSON.parse(window.localStorage.getItem("layerling.projects") ?? "[]") as Array<{
  id: string; name: string; revision?: number; updatedAt: number;
}>;

describe("Discussion #3188: backup notice and recording during and after restoreBackup", () => {
  const CREATED = 1_700_000_000_000;
  const ZIP_NAME = "layerling backup 2026-12-28 12-00-00.zip";

  it("hides note, card and problem shield while restoring into a fresh browser, records incrementally, and shows calm current state afterwards", async () => {
    const entries: Record<string, Uint8Array> = {};
    for (let i = 1; i <= 5; i += 1) {
      entries[`Part ${i}.lyl`] = await packDesign(`src-${i}`, `Part ${i}`, CREATED + i * 1_000, [box(i * 10)]);
    }
    const zip = zipSync(entries);

    let paused!: () => void;
    const hitPause = new Promise<void>((resolve) => { paused = resolve; });
    database.pausePutCount = 5;
    database.onPutPaused = paused;

    await openStartPage();
    await triggerRestore(makeFile(zip, ZIP_NAME));
    await act(async () => { await hitPause; });
    await settle(40);

    // Four designs are already on the list (> URGENT_DESIGN_COUNT = 3), yet warnings stay quiet while restore runs.
    expect(storedCards()).toHaveLength(4);
    expect(host!.querySelector("[role='status']")?.textContent).toContain("5");
    expect(host!.querySelector(".browser-backup-note")).toBeNull();
    expect(host!.querySelector(".your-backup-card")).toBeNull();
    expect(host!.querySelector("button.backup-status-button.problem")).toBeNull();

    // Designs already stored are recorded immediately so a cut-off restore keeps what it noted.
    const midCopies = readDesignBackups().copies;
    for (const card of storedCards()) {
      expect(midCopies[card.id]).toBe(card.revision ?? card.updatedAt);
    }

    // Finish the 5th design.
    await act(async () => { database.releasePut!(); });
    await until(() => {
      expect(storedCards()).toHaveLength(5);
      expect(host!.querySelector(".browser-backup-note.backed-up")).toBeTruthy();
    });

    // Calm current state without reload; no problem shield, no full/folder backup timestamp written.
    expect(host!.querySelector(".browser-backup-note.urgent")).toBeNull();
    expect(host!.querySelector("button.backup-status-button.problem")).toBeNull();
    expect(readLastFullBackup()).toBeNull();
    expect(readLastFolderBackup()).toBeNull();
    const finalCopies = readDesignBackups().copies;
    for (const card of storedCards()) {
      expect(finalCopies[card.id]).toBe(card.revision ?? card.updatedAt);
    }
  }, 30_000);

  it("clears the restoring state when a restore fails with an unreadable file", async () => {
    const cards = Array.from({ length: 4 }, (_, index) => ({
      id: `d${index + 1}`,
      name: `Existing ${index + 1}`,
      createdAt: CREATED + index * 1_000,
      updatedAt: CREATED + index * 1_000,
      revision: CREATED + index * 1_000,
      shapes: 1,
      accent: "cyan",
      thumbnailUrl: null,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      folderId: null,
    }));
    window.localStorage.setItem("layerling.projects", JSON.stringify(cards));

    await openStartPage();
    await until(() => {
      expect(host!.querySelector(".browser-backup-note.urgent")).toBeTruthy();
      expect(host!.querySelector(".your-backup-card")).toBeTruthy();
      expect(host!.querySelector("button.backup-status-button.problem")).toBeTruthy();
    });

    // A valid backup ZIP header for zipHoldsDesigns check, then fail on the second arrayBuffer() read inside restoreBackup.
    const validZip = zipSync({ "Dummy.lyl": await packDesign("x", "Dummy", CREATED) });
    let reads = 0;
    let releaseRead!: () => void;
    let readStarted!: () => void;
    const hitRead = new Promise<void>((resolve) => { readStarted = resolve; });
    const failingFile = new File([validZip as BlobPart], ZIP_NAME);
    Object.defineProperty(failingFile, "arrayBuffer", {
      value: async () => {
        reads += 1;
        if (reads === 1) return validZip.slice().buffer;
        readStarted();
        await new Promise<void>((resolve) => { releaseRead = resolve; });
        throw new Error("Disk read failed");
      },
      configurable: true,
    });

    await triggerRestore(failingFile);
    await act(async () => { await hitRead; });
    await settle(40);

    // While restoreBackup is running, note, card and problem shield are all hidden.
    expect(host!.querySelector(".browser-backup-note")).toBeNull();
    expect(host!.querySelector(".your-backup-card")).toBeNull();
    expect(host!.querySelector("button.backup-status-button.problem")).toBeNull();

    // Release the failure: finally must clear restoreRunning so the warnings return.
    await act(async () => { releaseRead(); });
    await until(() => {
      expect(host!.querySelector("[role='status']")?.textContent).toContain(t("notice.backupNotReadable", { name: ZIP_NAME }));
      expect(host!.querySelector(".browser-backup-note.urgent")).toBeTruthy();
      expect(host!.querySelector(".your-backup-card")).toBeTruthy();
      expect(host!.querySelector("button.backup-status-button.problem")).toBeTruthy();
    });
  }, 30_000);

  it("records matching same designs, skips unreadable/newerHere/empty designs, and updates the note without reload", async () => {
    const sameBytes = await packDesign("same-1", "SamePart", CREATED + 1_000, [box(10)], CREATED + 5_000);
    const unreadableBytes = await packDesign("unread-1", "UnreadablePart", CREATED + 2_000, [box(20)], CREATED + 5_000);
    const localNewerBytes = await packDesign("newer-1", "NewerPart", CREATED + 3_000, [box(30), box(40)], CREATED + 9_000);
    const backupOlderBytes = await packDesign("newer-1", "NewerPart", CREATED + 3_000, [box(30)], CREATED + 4_000);
    const emptyBytes = await packDesign("empty-1", "EmptyPart", CREATED + 4_000, [], CREATED + 5_000);

    const initialCards = [
      { id: "same-1", name: "SamePart", createdAt: CREATED + 1_000, updatedAt: CREATED + 5_000, revision: CREATED + 5_000, shapes: 1, accent: "cyan", thumbnailUrl: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null },
      { id: "unread-1", name: "UnreadablePart", createdAt: CREATED + 2_000, updatedAt: CREATED + 5_000, revision: CREATED + 5_000, shapes: 1, accent: "cyan", thumbnailUrl: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null },
      { id: "newer-1", name: "NewerPart", createdAt: CREATED + 3_000, updatedAt: CREATED + 9_000, revision: CREATED + 9_000, shapes: 2, accent: "cyan", thumbnailUrl: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null },
    ];
    window.localStorage.setItem("layerling.projects", JSON.stringify(initialCards));
    database.stored.set("same-1", { id: "same-1", revision: CREATED + 5_000, updatedAt: CREATED + 5_000, lylPackage: sameBytes });
    database.stored.set("newer-1", { id: "newer-1", revision: CREATED + 9_000, updatedAt: CREATED + 9_000, lylPackage: localNewerBytes });
    database.unreadableIds.add("unread-1");

    await openStartPage();
    const zip = zipSync({
      "SamePart.lyl": sameBytes,
      "UnreadablePart.lyl": unreadableBytes,
      "NewerPart.lyl": backupOlderBytes,
      "EmptyPart.lyl": emptyBytes,
    });
    await triggerRestore(makeFile(zip, ZIP_NAME));

    await until(() => {
      expect(host!.querySelector("[role='status']")?.textContent).toContain(ZIP_NAME);
      expect(host!.querySelector("[role='status']")?.textContent).not.toContain(t("notice.validatingFile", { name: ZIP_NAME }));
      expect(host!.querySelector(".browser-backup-note")).toBeTruthy();
    });

    const copies = readDesignBackups().copies;
    expect(copies["same-1"]).toBe(CREATED + 5_000);
    expect(copies["unread-1"]).toBeUndefined();
    expect(copies["newer-1"]).toBeUndefined();
    const emptyCard = storedCards().find((card) => card.name === "EmptyPart");
    expect(emptyCard).toBeTruthy();
    expect(copies[emptyCard!.id]).toBeUndefined();
    // React state was refreshed without reload: the note shows "changed" (not "never"), naming the missing designs, not SamePart.
    const noteText = host!.querySelector(".browser-backup-note")?.textContent ?? "";
    expect(noteText).not.toContain("SamePart");
    expect(noteText).toContain("UnreadablePart");
  }, 30_000);

  it("records refilled empty cards, replaced designs, and kept copies, while leaving skipped designs unrecorded", async () => {
    const oldBytes = await packDesign("diff-1", "Bracket", CREATED + 1_000, [box(10)], CREATED + 2_000);
    const newerBackupBytes = await packDesign("diff-1", "Bracket", CREATED + 1_000, [box(10), box(25)], CREATED + 9_000);
    const oldBytes2 = await packDesign("diff-2", "Gear", CREATED + 3_000, [box(12)], CREATED + 4_000);
    const newerBackupBytes2 = await packDesign("diff-2", "Gear", CREATED + 3_000, [box(12), box(28)], CREATED + 9_500);
    const refillBytes = await packDesign("empty-card", "LostBracket", CREATED + 2_000, [box(15)], CREATED + 5_000);

    const initialCards = [
      { id: "empty-card", name: "LostBracket", createdAt: CREATED + 2_000, updatedAt: CREATED + 3_000, revision: CREATED + 3_000, shapes: 1, accent: "cyan", thumbnailUrl: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null },
      { id: "diff-1", name: "Bracket", createdAt: CREATED + 1_000, updatedAt: CREATED + 2_000, revision: CREATED + 2_000, shapes: 1, accent: "cyan", thumbnailUrl: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null },
      { id: "diff-2", name: "Gear", createdAt: CREATED + 3_000, updatedAt: CREATED + 4_000, revision: CREATED + 4_000, shapes: 1, accent: "cyan", thumbnailUrl: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, folderId: null },
    ];
    window.localStorage.setItem("layerling.projects", JSON.stringify(initialCards));
    // empty-card has no IDB record (lost content -> refilled); diff-1 and diff-2 have older versions.
    database.stored.set("diff-1", { id: "diff-1", revision: CREATED + 2_000, updatedAt: CREATED + 2_000, lylPackage: oldBytes });
    database.stored.set("diff-2", { id: "diff-2", revision: CREATED + 4_000, updatedAt: CREATED + 4_000, lylPackage: oldBytes2 });

    await openStartPage();
    const clickButton = async (label: string) => {
      await until(() => {
        const btn = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find((entry) => entry.textContent?.trim() === label);
        expect(btn).toBeTruthy();
      });
      const btn = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find((entry) => entry.textContent?.trim() === label)!;
      await act(async () => void btn.click());
    };

    // 1. Skip differing design: refilled card is recorded, skipped design is not.
    await triggerRestore(makeFile(zipSync({ "LostBracket.lyl": refillBytes, "Bracket.lyl": newerBackupBytes }), ZIP_NAME));
    await clickButton(t("backupDiffers.skip"));
    await until(() => {
      expect(host!.querySelector("[role='status']")?.textContent).toContain(ZIP_NAME);
      expect(host!.querySelector(".browser-backup-note")).toBeTruthy();
    });
    const refilled = storedCards().find((card) => card.id === "empty-card")!;
    expect(readDesignBackups().copies["empty-card"]).toBe(refilled.revision);
    expect(readDesignBackups().copies["diff-1"]).toBeUndefined();

    // 2. Keep both ("copy"): new copy is recorded at its revision, original older design stays unrecorded.
    await triggerRestore(makeFile(zipSync({ "Bracket.lyl": newerBackupBytes }), ZIP_NAME));
    await clickButton(t("backupDiffers.copy"));
    await until(() => {
      expect(storedCards()).toHaveLength(4);
      expect(host!.querySelector(".browser-backup-note")).toBeTruthy();
    });
    const copyCard = storedCards().find((card) => !["empty-card", "diff-1", "diff-2"].includes(card.id))!;
    expect(readDesignBackups().copies[copyCard.id]).toBe(copyCard.revision);
    expect(readDesignBackups().copies["diff-1"]).toBeUndefined();

    // 3. Replace diff-2: replaced card is recorded at its new revision without reload.
    await triggerRestore(makeFile(zipSync({ "Gear.lyl": newerBackupBytes2 }), ZIP_NAME));
    await clickButton(t("backupDiffers.replace"));
    await until(() => {
      const replaced = storedCards().find((card) => card.id === "diff-2")!;
      expect(replaced.revision).toBeGreaterThan(CREATED + 4_000);
      expect(host!.querySelector(".browser-backup-note")).toBeTruthy();
    });
    const replaced = storedCards().find((card) => card.id === "diff-2")!;
    expect(readDesignBackups().copies["diff-2"]).toBe(replaced.revision);
    expect(host!.querySelector(".browser-backup-note")?.textContent).not.toContain("Gear");
  }, 30_000);

  it("updates the backup note when another tab records restored backups via storage event", async () => {
    const cards = Array.from({ length: 4 }, (_, index) => ({
      id: `t${index + 1}`,
      name: `TabDesign ${index + 1}`,
      createdAt: CREATED + index * 1_000,
      updatedAt: CREATED + index * 1_000,
      revision: CREATED + index * 1_000,
      shapes: 1,
      accent: "cyan",
      thumbnailUrl: null,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      folderId: null,
    }));
    window.localStorage.setItem("layerling.projects", JSON.stringify(cards));

    await openStartPage();
    await until(() => {
      expect(host!.querySelector(".browser-backup-note.urgent")).toBeTruthy();
      expect(host!.querySelector("button.backup-status-button.problem")).toBeTruthy();
    });

    const copies = Object.fromEntries(cards.map((card) => [card.id, card.revision]));
    window.localStorage.setItem("layerling.designBackups", JSON.stringify({ copies, seen: {} }));
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: "layerling.designBackups" }));
    });
    await until(() => {
      expect(host!.querySelector(".browser-backup-note.backed-up")).toBeTruthy();
      expect(host!.querySelector("button.backup-status-button.problem")).toBeNull();
    });
  }, 30_000);
});
