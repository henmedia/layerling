// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { zipSync } from "fflate";

/*
 * Where a new design goes, with the real start page, a server in memory and a browser database in memory: an editor
 * opened at a bare address, a folder made before the server has answered, "Keep both" of a backup, and a double click.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const database = vi.hoisted(() => ({ stored: new Map<string, { id: string; lylPackage: Uint8Array }>() }));
const editor = vi.hoisted(() => ({ projectIds: [] as (string | null)[] }));

vi.mock("@/components/LayerlingEditor", () => ({
  LayerlingEditor: ({ projectId }: { projectId: string | null }) => {
    if (editor.projectIds.at(-1) !== projectId) editor.projectIds.push(projectId);
    return null;
  },
}));
vi.mock("@/lib/textFonts", async (original) => ({ ...(await original<object>()), loadTextFonts: async () => undefined }));
vi.mock("@/lib/customFontStore", async (original) => ({ ...(await original<object>()), loadStoredCustomFonts: async () => undefined }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<object>()), getManifoldRuntime: async () => undefined }));
vi.mock("@/lib/projectShapesDb", async (original) => ({
  ...(await original<object>()),
  openProjectShapesDatabase: async () => ({
    close() {},
    transaction() {
      let open = 0;
      const transaction: { oncomplete?: () => void; abort: () => void; objectStore: (name: string) => unknown } = { abort() {}, objectStore: () => null };
      const run = (value: () => unknown) => {
        open += 1;
        const request: { result?: unknown; onsuccess?: () => void } = {};
        void Promise.resolve().then(() => {
          request.result = value();
          request.onsuccess?.();
          void Promise.resolve().then(() => {
            open -= 1;
            if (open === 0) transaction.oncomplete?.();
          });
        });
        return request;
      };
      transaction.objectStore = (name) => ({
        indexNames: { contains: () => false },
        get: (id: string) => run(() => (name === "projectShapes" ? database.stored.get(id) : undefined)),
        getAllKeys: () => run(() => (name === "projectShapes" ? [...database.stored.keys()] : [])),
        getAll: () => run(() => []),
        openCursor: () => run(() => null),
        put: (record: { id: string; lylPackage: Uint8Array }) => run(() => { if (name === "projectShapes") database.stored.set(record.id, record); }),
        delete: (id: string) => run(() => { if (name === "projectShapes") database.stored.delete(id); }),
      });
      return transaction;
    },
  }),
}));

import Home from "@/app/page";
import { t } from "@/lib/i18n";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const server = {
  setting: null as null | "on" | "always",
  /** While set, nothing is answered. */
  hold: null as null | Promise<void>,
  files: new Map<string, { path: string; fileName: string }>(),
  folders: [] as string[],
};
async function answer(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const url = String(input);
  if (url.startsWith("data:")) return saved.fetch(url);
  await server.hold;
  const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status });
  if (url.startsWith("/api/server-defaults")) return json({ theme: null, newDesignsOnServer: server.setting, simpleMode: null });
  if (!url.startsWith("/api/shared-projects")) return json({}, 404);
  const query = new URLSearchParams(url.split("?")[1] ?? "");
  const path = query.get("path") ?? "";
  const listed = (file: { path: string; fileName: string }) => ({ ...file, name: file.fileName.replace(/\.lyl$/, ""), updatedAt: 1, size: 1, revision: "r1" });
  if ((init.method ?? "GET") === "GET") {
    if (query.has("settings") || query.has("thumbnail")) return json({}, 404);
    const files = [...server.files.values()].filter((file) => query.has("all") || file.path === path);
    return json({ enabled: true, path, total: server.files.size, folders: [], emptyFolders: [], projects: files.map(listed) });
  }
  if (query.has("folder")) {
    const made = [path, query.get("folder")].filter(Boolean).join("/");
    if (!server.folders.includes(made)) server.folders.push(made);
    return json({ path: made });
  }
  const fileName = query.get("fileName") ?? "";
  const key = `${path}/${fileName}`;
  if (server.files.has(key)) return json({ error: "taken" }, 409);
  server.files.set(key, { path, fileName });
  return json({ project: listed({ path, fileName }) });
}

const box = (width: number): WorkplaneShape => ({ id: "b", name: "Box", kind: "box", color: "#123456", x: 0, z: 0, size: 20, width, depth: 20, height: 10, rotation: 0 }) as WorkplaneShape;
const pack = (width: number, modifiedAt: number) => exportLylProject({
  projectId: "p", projectName: "Bracket", createdAt: 1_700_000_000_000, modifiedAt,
  shapes: [box(width)], history: [editorHistoryEntry([box(width)], [])], historyIndex: 0,
  assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0, compressionLevel: 1,
});

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  window.history.replaceState(null, "", "/");
  database.stored.clear();
  editor.projectIds = [];
  Object.assign(server, { setting: "always", hold: null, files: new Map(), folders: [] });
  forgetProjectPackingCaches();
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none"); }, databases: async () => [] } });
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({ matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  globalThis.fetch = vi.fn(answer) as unknown as typeof fetch;
});
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  window.matchMedia = saved.matchMedia;
  globalThis.fetch = saved.fetch;
  delete (window as { indexedDB?: unknown }).indexedDB;
});

const settle = (ms = 40) => act(async () => { await new Promise((done) => setTimeout(done, ms)); });
async function open(address = "/") {
  window.history.replaceState(null, "", address);
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => { root!.render(createElement(Home)); });
  await until(() => expect(document.querySelector("button.dashboard-action-tile") ?? editor.projectIds.length).toBeTruthy());
}
const until = (check: () => void) => vi.waitFor(async () => { await settle(20); check(); }, 15_000);
const said = () => document.querySelector("[role='status']")?.textContent ?? "";
const button = (text: string) => [...document.querySelectorAll("button")].find((entry) => entry.textContent?.trim() === text)!;
const cards = () => JSON.parse(window.localStorage.getItem("layerling.projects") ?? "[]") as Array<{ id: string; name: string; sharedProject?: { path?: string; fileName: string } }>;
const folderNames = () => (JSON.parse(window.localStorage.getItem("layerling.designFolders") ?? "[]") as Array<{ name: string }>).map((folder) => folder.name);

describe("audit gp38-13: where a new design goes", () => {
  it("an editor opened at a bare address has its design at once and keeps it; the server gets no empty file", async () => {
    let go = () => {};
    server.hold = new Promise((resolve) => { go = resolve; });
    await open("/?editor=1&diagnose=1");
    await until(() => expect(editor.projectIds.length).toBeGreaterThan(0));
    await settle(100);
    // An editor without a design stores nothing, and what is drawn in it goes when the design comes.
    const made = editor.projectIds.at(-1);
    expect(made).toBeTruthy();
    expect(window.location.search).toBe(`?editor=1&project=${made}&diagnose=1`);
    go();
    await settle(200);
    expect(editor.projectIds.at(-1)).toBe(made);
    expect(server.files.size).toBe(0);
    expect(cards().map((card) => card.id)).toEqual([made]);
  }, 30_000);

  async function newFolder(name: string) {
    await act(async () => { button(t("shared.newFolder")).click(); });
    const input = document.querySelector<HTMLInputElement>("input[maxlength='80']")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, name);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => { button(t("shared.createFolder")).click(); });
  }

  it("a folder made before the server has answered goes where the answer says", async () => {
    let go = () => {};
    server.hold = new Promise((resolve) => { go = resolve; });
    await open();
    await newFolder("Brackets");
    go();
    await until(() => expect(server.folders).toEqual(["Brackets"]));
    expect(folderNames()).toEqual([]);
  }, 30_000);

  it("the same folder asked for twice during the wait does not make two of one name", async () => {
    let go = () => {};
    server.setting = null;
    server.hold = new Promise((resolve) => { go = resolve; });
    await open();
    await newFolder("Brackets");
    await newFolder("Brackets");
    go();
    await until(() => expect(folderNames()).toEqual(["Brackets", "Brackets 2"]));
    expect(server.folders).toEqual([]);
  }, 30_000);

  async function restore(bytes: Uint8Array) {
    const file = new File([bytes as BlobPart], "layerling backup 2026-12-26 02-00-00.zip");
    Object.defineProperty(file, "arrayBuffer", { value: async () => bytes.slice().buffer, configurable: true });
    const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
  }

  async function withOlderDesignHere() {
    const older = await pack(20, 1_700_000_100_000);
    database.stored.set("p", { id: "p", revision: 1_700_000_100_000, updatedAt: 1_700_000_100_000, lylPackage: older } as never);
    window.localStorage.setItem("layerling.projects", JSON.stringify([{
      id: "p", name: "Bracket", createdAt: 1_700_000_000_000, updatedAt: 1_700_000_100_000, revision: 1_700_000_100_000, shapes: 1, accent: "cyan", thumbnailUrl: null,
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID,
    }]));
    return zipSync({ "Folders/Shop/Bracket.lyl": await pack(35, 1_700_000_900_000) });
  }

  it("Keep both of a backup puts the copy on the server once, in its folder: the same backup again asks nothing", async () => {
    const backup = await withOlderDesignHere();
    await open();
    await restore(backup);
    await until(() => expect(button(t("backupDiffers.copy"))).toBeTruthy());
    await act(async () => { button(t("backupDiffers.copy")).click(); });
    await until(() => expect(cards()).toHaveLength(2));
    const copy = cards().find((card) => card.id !== "p")!;
    expect(copy.name).toBe("Bracket (backup)");
    expect(copy.sharedProject).toMatchObject({ path: "Shop", fileName: "Bracket (backup).lyl" });
    expect(cards().find((card) => card.id === "p")!.sharedProject).toBeUndefined();

    // The first restore is over: a second one during it is turned away.
    await until(() => expect(said()).toContain(t("notice.backupCopied", { count: 1 })));
    await settle();
    await restore(backup);
    await until(() => expect(said()).toContain(t("notice.backupAllThere", { count: 1, name: "layerling backup 2026-12-26 02-00-00.zip" })));
    expect(button(t("backupDiffers.copy"))).toBeUndefined();
    expect(server.files.size).toBe(1);
  }, 60_000);

  it("Keep both stays in the browser where new designs do", async () => {
    server.setting = null;
    const backup = await withOlderDesignHere();
    await open();
    await restore(backup);
    await until(() => expect(button(t("backupDiffers.copy"))).toBeTruthy());
    await act(async () => { button(t("backupDiffers.copy")).click(); });
    await until(() => expect(cards()).toHaveLength(2));
    expect(cards().every((card) => !card.sharedProject)).toBe(true);
    expect([server.files.size, server.folders.length]).toEqual([0, 0]);
  }, 60_000);

  it("a double click on the tile makes one design on the server", async () => {
    await open();
    await act(async () => {
      const tile = [...document.querySelectorAll<HTMLButtonElement>("button.dashboard-action-tile")][0];
      tile.click();
      tile.click();
    });
    await until(() => expect(editor.projectIds.at(-1)).toBeTruthy());
    await settle(150);
    expect(server.files.size).toBe(1);
    expect(cards()).toHaveLength(1);
  }, 30_000);
});
