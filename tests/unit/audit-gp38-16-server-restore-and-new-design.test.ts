// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { zipSync } from "fflate";

/*
 * Audit gp38-16: restoring a backup and creating new designs while the start page shows the server.
 * Exercises the real start page with an in-memory server that enforces folder, file, case, and
 * read-only students-folder rules matching the Node and PHP endpoints.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const database = vi.hoisted(() => ({ stored: new Map<string, { id: string; lylPackage: Uint8Array }>() }));
const editor = vi.hoisted(() => ({
  projectIds: [] as (string | null)[],
  openedMessages: [] as Array<{ text: string; wrong?: boolean } | null>,
  goHome: null as null | (() => void),
}));

vi.mock("@/components/LayerlingEditor", () => ({
  LayerlingEditor: ({
    projectId,
    openedMessage,
    onHome,
  }: {
    projectId: string | null;
    openedMessage?: { text: string; wrong?: boolean } | null;
    onHome?: (leaving?: { itemCount: number }) => void;
  }) => {
    if (editor.projectIds.at(-1) !== projectId) editor.projectIds.push(projectId);
    if (openedMessage !== undefined) editor.openedMessages.push(openedMessage ?? null);
    editor.goHome = onHome ? () => onHome({ itemCount: 1 }) : null;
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
import { backupCopiesHere, backupRenamedOnServer } from "@/lib/projectBackupNames";
import { storeFolderNameProblem } from "@/lib/storeFolderName";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

type ServerFile = { path: string; fileName: string; revision: string; bytes?: Uint8Array };
type RequestContext = { url: string; method: string; query: URLSearchParams; path: string };

const server = {
  enabled: true,
  setting: null as null | "on" | "always",
  hold: null as null | Promise<void>,
  files: new Map<string, ServerFile>(),
  folders: new Set<string>(),
  studentsFolders: new Set<string>(),
  studentsFiles: new Map<string, ServerFile>(),
  studentWritesAttempted: [] as string[],
  revCounter: 0,
  intercept: null as null | ((ctx: RequestContext) => Promise<Response | null> | Response | null),
};

const fileKey = (path: string, fileName: string) => `${path.toLowerCase()}\n${fileName.toLowerCase()}`;
const parentOf = (path: string) => {
  const cut = path.lastIndexOf("/");
  return cut === -1 ? "" : path.slice(0, cut);
};

function findExistingFolder(path: string): string | null {
  if (!path) return "";
  for (const folder of server.folders) {
    if (folder.toLowerCase() === path.toLowerCase()) return folder;
  }
  return null;
}

function addServerFolder(path: string) {
  const parts = path.split("/").filter(Boolean);
  let cur = "";
  for (const part of parts) {
    cur = cur ? `${cur}/${part}` : part;
    if (!findExistingFolder(cur)) server.folders.add(cur);
  }
  return findExistingFolder(path) ?? path;
}

function addServerFile(path: string, fileName: string, bytes?: Uint8Array) {
  const actualPath = path ? addServerFolder(path) : "";
  const revision = `r${++server.revCounter}`;
  const entry: ServerFile = { path: actualPath, fileName, revision, bytes };
  server.files.set(fileKey(actualPath, fileName), entry);
  return entry;
}

function addStudentFile(student: string, fileName: string) {
  server.studentsFolders.add(".users");
  const dir = `.users/${student}`;
  server.studentsFolders.add(dir);
  const revision = `sr${++server.revCounter}`;
  server.studentsFiles.set(fileKey(dir, fileName), { path: dir, fileName, revision });
}

function emptyServerFolders(): string[] {
  const all = [...server.folders];
  return all.filter((folder) => {
    const hasChildFolder = all.some((other) => parentOf(other).toLowerCase() === folder.toLowerCase());
    const hasFile = [...server.files.values()].some((file) => file.path.toLowerCase() === folder.toLowerCase());
    return !hasChildFolder && !hasFile;
  }).sort();
}

function directFoldersIn(path: string): Array<{ name: string; path: string; projects: number; folders: number }> {
  if (path === ".users" || path.startsWith(".users/")) {
    const dirs = [...server.studentsFolders].filter((folder) => parentOf(folder) === path).sort();
    return dirs.map((folder) => ({
      name: folder.split("/").at(-1)!,
      path,
      projects: [...server.studentsFiles.values()].filter((file) => file.path === folder).length,
      folders: [...server.studentsFolders].filter((other) => parentOf(other) === folder).length,
    }));
  }
  const dirs = [...server.folders].filter((folder) => parentOf(folder).toLowerCase() === path.toLowerCase()).sort();
  const list = dirs.map((folder) => ({
    name: folder.split("/").at(-1)!,
    path,
    projects: [...server.files.values()].filter((file) => file.path.toLowerCase() === folder.toLowerCase()).length,
    folders: [...server.folders].filter((other) => parentOf(other).toLowerCase() === folder.toLowerCase()).length,
  }));
  if (!path && server.studentsFolders.has(".users")) {
    list.push({ name: ".users", path: "", projects: 0, folders: [...server.studentsFolders].filter((other) => parentOf(other) === ".users").length });
  }
  return list;
}

async function answer(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const url = String(input);
  if (url.startsWith("data:")) return saved.fetch(url);
  await server.hold;
  const method = (init.method ?? "GET").toUpperCase();
  const query = new URLSearchParams(url.split("?")[1] ?? "");
  const path = query.get("path") ?? "";
  if (server.intercept) {
    const overridden = await server.intercept({ url, method, query, path });
    if (overridden) return overridden;
  }
  const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  if (url.startsWith("/api/server-defaults")) return json({ theme: null, newDesignsOnServer: server.setting, simpleMode: null });
  if (!url.startsWith("/api/shared-projects")) return json({}, 404);
  if (!server.enabled) return json({ enabled: false }, 200);

  const listed = (file: ServerFile) => ({
    path: file.path,
    fileName: file.fileName,
    name: file.fileName.replace(/\.(lyl|skf)$/i, ""),
    updatedAt: 1,
    size: file.bytes?.byteLength ?? 1,
    revision: file.revision,
  });

  if (method === "GET") {
    if (query.has("settings") || query.has("thumbnail")) return json({}, 404);
    if (query.has("all")) {
      return json({
        enabled: true,
        truncated: false,
        emptyFolders: emptyServerFolders(),
        projects: [...server.files.values()].map(listed),
      });
    }
    if (path === ".users" || path.startsWith(".users/")) {
      if (!server.studentsFolders.has(path)) return json({ error: "That folder is not on the server" }, 404);
      const files = [...server.studentsFiles.values()].filter((file) => file.path === path);
      return json({
        enabled: true,
        path,
        total: server.files.size,
        folders: directFoldersIn(path),
        allFolders: [...server.folders].sort(),
        emptyFolders: emptyServerFolders(),
        projects: files.map(listed),
      });
    }
    const existingPath = findExistingFolder(path);
    if (existingPath === null) return json({ error: "That folder is not on the server" }, 404);
    const files = [...server.files.values()].filter((file) => file.path.toLowerCase() === existingPath.toLowerCase());
    return json({
      enabled: true,
      path: existingPath,
      total: server.files.size,
      folders: directFoldersIn(existingPath),
      allFolders: [...server.folders].sort(),
      emptyFolders: emptyServerFolders(),
      projects: files.map(listed),
    });
  }

  if (path === ".users" || path.startsWith(".users/") || query.get("folder") === ".users") {
    server.studentWritesAttempted.push(`${method} ${url}`);
    return json({ error: "Students' folders are read only" }, 403);
  }

  if (method === "DELETE" && query.get("deleteFolder") === "1") {
    const existingPath = findExistingFolder(path);
    if (!existingPath) return json({ error: "That folder is not on the server" }, 404);
    const hasFiles = [...server.files.values()].some((file) => file.path.toLowerCase() === existingPath.toLowerCase());
    const hasSub = [...server.folders].some((folder) => parentOf(folder).toLowerCase() === existingPath.toLowerCase());
    if ((hasFiles || hasSub) && query.get("recursive") !== "1") {
      return json({ error: "That folder is not empty" }, 409);
    }
    server.folders.delete(existingPath);
    return json({ deleted: true });
  }

  if (method === "POST" && query.has("folder")) {
    const folderName = (query.get("folder") ?? "").trim();
    const existingParent = findExistingFolder(path);
    if (existingParent === null) return json({ error: "That folder is not on the server" }, 404);
    if (storeFolderNameProblem(folderName, []) !== null) return json({ error: "That folder name is not allowed" }, 400);
    const candidate = existingParent ? `${existingParent}/${folderName}` : folderName;
    const already = findExistingFolder(candidate);
    if (already !== null) return json({ error: "A folder of that name is already there", path: already }, 409);
    server.folders.add(candidate);
    return json({ created: true, path: candidate }, 201);
  }

  if (method === "POST") {
    const existingFolder = findExistingFolder(path);
    if (existingFolder === null) return json({ error: "That folder is not on the server" }, 404);
    const fileName = query.get("fileName") ?? "";
    const key = fileKey(existingFolder, fileName);
    if (server.files.has(key)) return json({ error: "The shared project changed after you opened it." }, 409);
    const entry = addServerFile(existingFolder, fileName);
    return json({ project: listed(entry) }, 201);
  }

  return json({}, 405);
}

const box = (width: number): WorkplaneShape => ({
  id: `b-${width}`, name: "Box", kind: "box", color: "#123456",
  x: 0, z: 0, size: 20, width, depth: 20, height: 10, rotation: 0,
}) as WorkplaneShape;

const packDesign = (id: string, projectName: string, width: number, createdAt: number, modifiedAt = createdAt) => exportLylProject({
  projectId: id,
  projectName,
  createdAt,
  modifiedAt,
  shapes: [box(width)],
  history: [editorHistoryEntry([box(width)], [])],
  historyIndex: 0,
  assets: [],
  workspace: DEFAULT_WORKPLANE_WORKSPACE,
  snapGrid: DEFAULT_SNAP_GRID,
  placementElevation: 0,
  compressionLevel: 1,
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
  editor.openedMessages = [];
  editor.goHome = null;
  Object.assign(server, {
    enabled: true,
    setting: null,
    hold: null,
    files: new Map(),
    folders: new Set(),
    studentsFolders: new Set(),
    studentsFiles: new Map(),
    studentWritesAttempted: [],
    revCounter: 0,
    intercept: null,
  });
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
const said = () => document.querySelector("[role='status']")?.textContent ?? "";
const buttonByText = (text: string) => [...document.querySelectorAll("button")].find((entry) => entry.textContent?.trim() === text);
const tabByPrefix = (prefix: string) => [...document.querySelectorAll<HTMLButtonElement>("[role='tab']")].find((entry) => entry.textContent?.includes(prefix));
const cards = () => JSON.parse(window.localStorage.getItem("layerling.projects") ?? "[]") as Array<{
  id: string; name: string; createdAt: number; folderId?: string | null; sharedProject?: { path?: string; fileName: string; revision: string };
}>;
const browserFolders = () => JSON.parse(window.localStorage.getItem("layerling.designFolders") ?? "[]") as Array<{ id: string; name: string; parentId: string | null }>;
const serverPaths = () => [...server.files.values()].map((f) => (f.path ? `${f.path}/${f.fileName}` : f.fileName)).sort();

async function openStartPage() {
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => { root!.render(createElement(Home)); });
  await until(() => expect(document.querySelector("button.dashboard-action-tile")).toBeTruthy());
}

async function selectTab(tab: "home" | "shared") {
  const prefix = tab === "shared" ? t("shared.trailRoot") : t("dashboard.tabBrowser", { count: 0 }).split(" ")[0];
  await until(() => expect(tabByPrefix(prefix)).toBeTruthy());
  await act(async () => { tabByPrefix(prefix)!.click(); });
  await until(() => expect(tabByPrefix(prefix)!.getAttribute("aria-selected")).toBe("true"));
}

async function clickServerFolder(label: string) {
  await until(() => {
    const card = [...document.querySelectorAll<HTMLButtonElement>(".server-folder-card button.project-card-open")]
      .find((entry) => entry.textContent?.includes(label));
    expect(card).toBeTruthy();
  });
  const card = [...document.querySelectorAll<HTMLButtonElement>(".server-folder-card button.project-card-open")]
    .find((entry) => entry.textContent?.includes(label))!;
  await act(async () => { card.click(); });
  await settle(40);
}

async function restoreBackupZip(bytes: Uint8Array, name = "layerling backup 2026-12-26 02-00-00.zip") {
  const file = new File([bytes as BlobPart], name);
  Object.defineProperty(file, "arrayBuffer", { value: async () => bytes.slice().buffer, configurable: true });
  const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
}

describe("audit gp38-16: backup restore across all tab and setting combinations", () => {
  it.each([
    { setting: null, tab: "home" as const, expectServer: false },
    { setting: "on" as const, tab: "home" as const, expectServer: true },
    { setting: "always" as const, tab: "home" as const, expectServer: true },
    { setting: null, tab: "shared" as const, expectServer: true },
    { setting: "on" as const, tab: "shared" as const, expectServer: true },
    { setting: "always" as const, tab: "shared" as const, expectServer: true },
  ])("setting=$setting tab=$tab puts folders and designs in the same place and skips on second restore", async ({ setting, tab, expectServer }) => {
    server.setting = setting;
    // Seed one local design when testing setting="always" on the Browser tab so the Browser tab is visible.
    if (setting === "always" && tab === "home") {
      const existingBytes = await packDesign("existing", "ExistingLocal", 10, 1_600_000_000_000);
      database.stored.set("existing", { id: "existing", lylPackage: existingBytes });
      window.localStorage.setItem("layerling.projects", JSON.stringify([{
        id: "existing", name: "ExistingLocal", createdAt: 1_600_000_000_000, updatedAt: 1_600_000_000_000, revision: 1_600_000_000_000,
        shapes: 1, accent: "cyan", thumbnailUrl: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID,
      }]));
    }
    const backup = zipSync({
      "Top.lyl": await packDesign("p0", "Top", 12, 1_700_000_100_000),
      "Folders/Shop/Sub/Bracket.lyl": await packDesign("p1", "Bracket", 25, 1_700_000_200_000),
      "Folders/Empty/": new Uint8Array(),
    });

    await openStartPage();
    if (setting === "always" && tab === "shared") {
      // With locked server mode and zero local designs, only the server section renders (no tab strip).
      await until(() => expect(buttonByText(t("shared.refresh"))).toBeTruthy());
    } else {
      await until(() => expect(tabByPrefix(t("shared.trailRoot"))).toBeTruthy());
      await selectTab(tab);
    }

    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.backupRestored", { count: 2, name: "layerling backup 2026-12-26 02-00-00.zip" })));

    const restored = cards().filter((c) => c.id !== "existing");
    expect(restored).toHaveLength(2);
    if (expectServer) {
      expect([...server.folders].sort()).toEqual(["Empty", "Shop", "Shop/Sub"]);
      expect(serverPaths()).toEqual(["Shop/Sub/Bracket.lyl", "Top.lyl"]);
      expect(restored.every((c) => Boolean(c.sharedProject))).toBe(true);
      expect(browserFolders()).toEqual([]);
    } else {
      expect([...server.folders]).toEqual([]);
      expect(serverPaths()).toEqual([]);
      expect(restored.every((c) => !c.sharedProject)).toBe(true);
      expect(browserFolders().map((f) => f.name).sort()).toEqual(["Empty", "Shop", "Sub"]);
      const bracket = restored.find((c) => c.name === "Bracket")!;
      const sub = browserFolders().find((f) => f.id === bracket.folderId)!;
      const shop = browserFolders().find((f) => f.id === sub.parentId)!;
      expect([shop.name, sub.name]).toEqual(["Shop", "Sub"]);
    }

    // Restoring the exact same backup again adds no second copy and no stray folders in the other place.
    await settle(40);
    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(expectServer
      ? t("notice.backupAllOnServer", { count: 2, name: "layerling backup 2026-12-26 02-00-00.zip" })
      : t("notice.backupAllThere", { count: 2, name: "layerling backup 2026-12-26 02-00-00.zip" })));
    expect(cards().filter((c) => c.id !== "existing")).toHaveLength(2);
    expect(server.files.size).toBe(expectServer ? 2 : 0);
    if (expectServer) expect(browserFolders()).toEqual([]);
    else expect([...server.folders]).toEqual([]);
  }, 30_000);

  it("restores into an open server folder and skips on re-restore even after leaving that folder or switching tabs", async () => {
    server.setting = null;
    addServerFolder("Work/2026");
    const backup = zipSync({
      "Top.lyl": await packDesign("p0", "Top", 12, 1_700_000_100_000),
      "Folders/Shop/Bracket.lyl": await packDesign("p1", "Bracket", 25, 1_700_000_200_000),
      "Folders/Empty/": new Uint8Array(),
    });

    await openStartPage();
    await selectTab("shared");
    await clickServerFolder("Work");
    await clickServerFolder("2026");
    await until(() => expect(document.querySelector(".store-trail")?.textContent).toContain("2026"));

    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.backupRestored", { count: 2, name: "layerling backup 2026-12-26 02-00-00.zip" })));

    expect(serverPaths()).toEqual(["Work/2026/Shop/Bracket.lyl", "Work/2026/Top.lyl"]);
    expect([...server.folders].sort()).toEqual(["Work", "Work/2026", "Work/2026/Empty", "Work/2026/Shop"]);
    expect(browserFolders()).toEqual([]);

    // Navigate back to server root and restore again: no duplicate files and no stray root Empty folder.
    await act(async () => {
      const rootBtn = document.querySelector<HTMLButtonElement>(".store-trail button")!;
      rootBtn.click();
    });
    await settle(40);
    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.backupAllOnServer", { count: 2, name: "layerling backup 2026-12-26 02-00-00.zip" })));
    expect(serverPaths()).toEqual(["Work/2026/Shop/Bracket.lyl", "Work/2026/Top.lyl"]);
    expect([...server.folders].sort()).toEqual(["Work", "Work/2026", "Work/2026/Empty", "Work/2026/Shop"]);

    // Switch to Browser tab and restore again: still no browser folders or local copies created.
    await selectTab("home");
    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.backupAllOnServer", { count: 2, name: "layerling backup 2026-12-26 02-00-00.zip" })));
    expect(browserFolders()).toEqual([]);
    expect(cards().filter((c) => !c.sharedProject)).toEqual([]);
  }, 30_000);

  it("never writes into students' folders (.users) for restore or new design, redirecting to teacher's root", async () => {
    server.setting = null;
    addStudentFile("alice", "Homework.lyl");
    addServerFile("", `${t("dashboard.untitledDesign", { number: 1 })}.lyl`);
    const backup = zipSync({
      "Folders/Lessons/Part.lyl": await packDesign("p1", "Part", 22, 1_700_000_500_000),
      "Folders/Empty/": new Uint8Array(),
    });

    await openStartPage();
    await until(() => expect(tabByPrefix(t("shared.trailRoot"))).toBeTruthy());
    await selectTab("shared");
    await clickServerFolder(t("shared.studentsFolder"));
    await clickServerFolder("alice");
    await until(() => expect(document.querySelector(".store-trail")?.textContent).toContain("alice"));

    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.backupRestored", { count: 1, name: "layerling backup 2026-12-26 02-00-00.zip" })));

    expect(server.studentWritesAttempted).toEqual([]);
    expect([...server.studentsFiles.values()].map((f) => `${f.path}/${f.fileName}`)).toEqual([".users/alice/Homework.lyl"]);
    expect(serverPaths()).toContain("Lessons/Part.lyl");
    expect([...server.folders].sort()).toEqual(["Empty", "Lessons"]);

    // Creating a new design from inside .users/alice also goes to teacher's root and skips Untitled design 1.
    const tile = document.querySelector<HTMLButtonElement>("button.dashboard-action-tile.create")!;
    await act(async () => { tile.click(); });
    await until(() => expect(editor.projectIds.length).toBeGreaterThan(0));
    await settle(60);

    expect(server.studentWritesAttempted).toEqual([]);
    const created = cards().find((c) => c.id === editor.projectIds.at(-1))!;
    expect(created.name).toBe(t("dashboard.untitledDesign", { number: 2 }));
    expect(created.sharedProject).toMatchObject({ path: "", fileName: `${t("dashboard.untitledDesign", { number: 2 })}.lyl` });
  }, 30_000);

  it("handles 5+ taken names on the server, preserves existing files, and adds no second copy on repeat restore", async () => {
    server.setting = "on";
    addServerFile("Shop", "Bracket.lyl");
    addServerFile("Shop", "Bracket (copy).lyl");
    addServerFile("Shop", "Bracket (copy 2).lyl");
    addServerFile("Shop", "Bracket (copy 3).lyl");
    addServerFile("Shop", "Bracket (copy 4).lyl");
    const beforeRevs = new Map([...server.files.entries()].map(([k, v]) => [k, v.revision]));

    const backup = zipSync({
      "Folders/Shop/Bracket.lyl": await packDesign("p1", "Bracket", 30, 1_700_000_200_000),
    });

    await openStartPage();
    await until(() => expect(tabByPrefix(t("shared.trailRoot"))).toBeTruthy());

    await restoreBackupZip(backup);
    await until(() => expect(cards()).toHaveLength(1));

    expect(cards()[0].name).toBe("Bracket (copy 5)");
    expect(cards()[0].sharedProject).toMatchObject({ path: "Shop", fileName: "Bracket (copy 5).lyl" });
    for (const [k, rev] of beforeRevs) expect(server.files.get(k)?.revision).toBe(rev);

    // Repeat restore recognizes the renamed server copy and adds nothing.
    await settle(40);
    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.backupAllOnServer", { count: 1, name: "layerling backup 2026-12-26 02-00-00.zip" })));
    expect(server.files.size).toBe(6);
    expect(cards()).toHaveLength(1);
  }, 30_000);

  it("Keep both in Server tab with setting OFF puts the copy on the server once and skips on repeat restore", async () => {
    server.setting = null;
    const older = await packDesign("p", "Bracket", 20, 1_700_000_000_000, 1_700_000_100_000);
    database.stored.set("p", { id: "p", lylPackage: older });
    window.localStorage.setItem("layerling.projects", JSON.stringify([{
      id: "p", name: "Bracket", createdAt: 1_700_000_000_000, updatedAt: 1_700_000_100_000, revision: 1_700_000_100_000,
      shapes: 1, accent: "cyan", thumbnailUrl: null, workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID,
    }]));
    const backup = zipSync({
      "Folders/Shop/Bracket.lyl": await packDesign("p", "Bracket", 35, 1_700_000_000_000, 1_700_000_900_000),
    });

    await openStartPage();
    await selectTab("shared");
    await restoreBackupZip(backup);
    await until(() => expect(buttonByText(t("backupDiffers.copy"))).toBeTruthy());
    await act(async () => { buttonByText(t("backupDiffers.copy"))!.click(); });
    await until(() => expect(said()).toContain(t("notice.backupCopied", { count: 1 })));

    expect(serverPaths()).toEqual(["Shop/Bracket (backup).lyl"]);
    const copy = cards().find((c) => c.id !== "p")!;
    expect(copy.sharedProject).toMatchObject({ path: "Shop", fileName: "Bracket (backup).lyl" });
    expect(browserFolders()).toEqual([]);

    await settle(40);
    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.backupAllThere", { count: 1, name: "layerling backup 2026-12-26 02-00-00.zip" })));
    expect(server.files.size).toBe(1);
    expect(buttonByText(t("backupDiffers.copy"))).toBeUndefined();
  }, 30_000);

  it("handles server refusing upload or folder creation mid-restore without losing folders or leaving orphan server folders", async () => {
    server.setting = "on";
    const backup = zipSync({
      "Folders/Alpha/One.lyl": await packDesign("p1", "One", 15, 1_700_000_300_000),
      "Folders/Beta/Two.lyl": await packDesign("p2", "Two", 25, 1_700_000_400_000),
      "Folders/Gamma/Three.lyl": await packDesign("p3", "Three", 35, 1_700_000_500_000),
      "Folders/EmptyLost/": new Uint8Array(),
    });
    server.intercept = ({ method, query }) => {
      if (method === "POST" && query.get("fileName") === "Two.lyl") {
        return new Response(JSON.stringify({ error: "Server busy" }), { status: 503 });
      }
      if (method === "POST" && (query.get("folder") === "Gamma" || query.get("folder") === "EmptyLost")) {
        return new Response(JSON.stringify({ error: "Disk full" }), { status: 500 });
      }
      return null;
    };

    await openStartPage();
    await until(() => expect(tabByPrefix(t("shared.trailRoot"))).toBeTruthy());
    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.sentAllPartial", { done: 1, failed: 2 })));

    // One on server in Alpha; Two and Three in browser in Beta and Gamma (NOT root); EmptyLost preserved in browser; orphan Beta deleted on server.
    expect(serverPaths()).toEqual(["Alpha/One.lyl"]);
    expect([...server.folders]).toEqual(["Alpha"]);
    const two = cards().find((c) => c.name === "Two")!;
    const three = cards().find((c) => c.name === "Three")!;
    expect(two.sharedProject).toBeUndefined();
    expect(three.sharedProject).toBeUndefined();
    expect(browserFolders().find((f) => f.id === two.folderId)?.name).toBe("Beta");
    expect(browserFolders().find((f) => f.id === three.folderId)?.name).toBe("Gamma");
    expect(browserFolders().map((f) => f.name).sort()).toEqual(["Beta", "EmptyLost", "Gamma"]);

    // Even when server recovers and the same backup is restored again, nothing is duplicated.
    server.intercept = null;
    await settle(40);
    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.backupAllThere", { count: 3, name: "layerling backup 2026-12-26 02-00-00.zip" })));
    expect(cards()).toHaveLength(3);
    expect(serverPaths()).toEqual(["Alpha/One.lyl"]);
  }, 30_000);

  it("keeps all designs and empty folders together in the browser when server is completely offline during restore", async () => {
    server.setting = null;
    const backup = zipSync({
      "Folders/Shop/Bracket.lyl": await packDesign("p1", "Bracket", 20, 1_700_000_600_000),
      "Folders/Empty/": new Uint8Array(),
    });

    await openStartPage();
    await selectTab("shared");
    // Server goes completely offline right before restore.
    server.intercept = ({ method }) => {
      if (method === "POST") return Promise.reject(new TypeError("Failed to fetch"));
      return null;
    };

    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.sentAllPartial", { done: 0, failed: 1 })));

    expect(serverPaths()).toEqual([]);
    expect([...server.folders]).toEqual([]);
    expect(cards()).toHaveLength(1);
    expect(cards()[0].sharedProject).toBeUndefined();
    expect(browserFolders().map((f) => f.name).sort()).toEqual(["Empty", "Shop"]);
    expect(browserFolders().find((f) => f.id === cards()[0].folderId)?.name).toBe("Shop");
  }, 30_000);

  it("puts restored backup on the server when serverTabFirst auto-opens the Server tab with setting OFF", async () => {
    server.setting = null;
    const existing = addServerFile("", "ExistingServer.lyl");
    const backup = zipSync({
      "Folders/Shop/Bracket.lyl": await packDesign("p1", "Bracket", 25, 1_700_000_700_000),
    });

    await openStartPage();
    // Server has more designs than browser (1 > 0), so the Server tab opens automatically.
    await until(() => expect(tabByPrefix(t("shared.trailRoot"))?.getAttribute("aria-selected")).toBe("true"));

    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.backupRestored", { count: 1, name: "layerling backup 2026-12-26 02-00-00.zip" })));

    expect(serverPaths()).toEqual(["ExistingServer.lyl", "Shop/Bracket.lyl"]);
    expect(server.files.get(fileKey("", "ExistingServer.lyl"))?.revision).toBe(existing.revision);
    expect(browserFolders()).toEqual([]);
  }, 30_000);

  it("keeps a design in its browser folder with a notice when the server refuses its folder name (400)", async () => {
    server.setting = "on";
    const backup = zipSync({
      "Folders/CON/Part.lyl": await packDesign("p1", "Part", 18, 1_700_000_800_000),
    });

    await openStartPage();
    await until(() => expect(tabByPrefix(t("shared.trailRoot"))).toBeTruthy());
    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.sentAllPartial", { done: 0, failed: 1 })));

    expect(serverPaths()).toEqual([]);
    expect([...server.folders]).toEqual([]);
    expect(cards()).toHaveLength(1);
    expect(cards()[0].sharedProject).toBeUndefined();
    expect(browserFolders().find((f) => f.id === cards()[0].folderId)?.name).toBe("CON");
  }, 30_000);

  it("restores two same-named designs in one backup folder and matches case-different server folders without duplicates on repeat", async () => {
    server.setting = "on";
    addServerFolder("shop");
    const backup = zipSync({
      "Folders/Shop/Bracket.lyl": await packDesign("p1", "Bracket", 20, 1_700_000_901_000),
      "Folders/Shop/Bracket (2).lyl": await packDesign("p2", "Bracket", 30, 1_700_000_902_000),
    });

    await openStartPage();
    await until(() => expect(tabByPrefix(t("shared.trailRoot"))).toBeTruthy());
    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.backupRestored", { count: 2, name: "layerling backup 2026-12-26 02-00-00.zip" })));

    expect(serverPaths()).toEqual(["shop/Bracket (copy).lyl", "shop/Bracket.lyl"]);
    expect(cards()).toHaveLength(2);
    expect(browserFolders()).toEqual([]);

    await settle(40);
    await restoreBackupZip(backup);
    await until(() => expect(said()).toContain(t("notice.backupAllOnServer", { count: 2, name: "layerling backup 2026-12-26 02-00-00.zip" })));
    expect(serverPaths()).toEqual(["shop/Bracket (copy).lyl", "shop/Bracket.lyl"]);
    expect(cards()).toHaveLength(2);
  }, 30_000);
});

describe("audit gp38-16: new design tile right after loading and server name collisions", () => {
  it("skips names already on the server when clicked before initial listing settles", async () => {
    server.setting = "always";
    addServerFile("", `${t("dashboard.untitledDesign", { number: 1 })}.lyl`);
    addServerFile("", `${t("dashboard.untitledDesign", { number: 2 })}.lyl`);
    let release = () => {};
    server.hold = new Promise<void>((resolve) => { release = resolve; });

    await openStartPage();
    const tile = document.querySelector<HTMLButtonElement>("button.dashboard-action-tile.create")!;
    await act(async () => { tile.click(); });
    release();

    await until(() => expect(editor.projectIds.length).toBeGreaterThan(0));
    await settle(60);

    const created = cards()[0];
    expect(created.name).toBe(t("dashboard.untitledDesign", { number: 3 }));
    expect(created.sharedProject).toMatchObject({ path: "", fileName: `${t("dashboard.untitledDesign", { number: 3 })}.lyl` });
    expect(serverPaths()).toEqual([
      `${t("dashboard.untitledDesign", { number: 1 })}.lyl`,
      `${t("dashboard.untitledDesign", { number: 2 })}.lyl`,
      `${t("dashboard.untitledDesign", { number: 3 })}.lyl`,
    ]);
  }, 30_000);

  it("retries using live server folder listing when server already acquired Untitled design 1..4 since last listing", async () => {
    server.setting = "on";
    await openStartPage();
    await until(() => expect(tabByPrefix(t("shared.trailRoot"))).toBeTruthy());

    // Another user uploads Untitled design 1..4 on the server after the initial empty listing.
    for (let i = 1; i <= 4; i += 1) addServerFile("", `${t("dashboard.untitledDesign", { number: i })}.lyl`);

    const tile = document.querySelector<HTMLButtonElement>("button.dashboard-action-tile.create")!;
    await act(async () => { tile.click(); });
    await until(() => expect(editor.projectIds.length).toBeGreaterThan(0));
    await settle(60);

    const created = cards()[0];
    expect(created.name).toBe(t("dashboard.untitledDesign", { number: 5 }));
    expect(created.sharedProject).toMatchObject({ path: "", fileName: `${t("dashboard.untitledDesign", { number: 5 })}.lyl` });
    expect(server.files.size).toBe(5);
  }, 30_000);

  it("tells where the new design stayed when the server refuses the upload", async () => {
    server.setting = "always";
    await openStartPage();
    await until(() => expect(buttonByText(t("shared.refresh"))).toBeTruthy());

    server.intercept = ({ method, query }) => (
      method === "POST" && query.has("fileName")
        ? new Response(JSON.stringify({ error: "Store read only" }), { status: 500 })
        : null
    );

    const tile = document.querySelector<HTMLButtonElement>("button.dashboard-action-tile.create")!;
    await act(async () => { tile.click(); });
    await until(() => expect(editor.projectIds.length).toBeGreaterThan(0));
    await settle(60);

    expect(cards()).toHaveLength(1);
    expect(cards()[0].sharedProject).toBeUndefined();
    expect(editor.openedMessages.some((m) => m?.text.includes(t("notice.sentAllPartial", { done: 0, failed: 1 })))).toBe(true);
  }, 30_000);
});

describe("audit gp38-16: backupRenamedOnServer and backupCopiesHere unit checks", () => {
  const enPatterns = { copy: "{name} (copy)", numbered: "{name} (copy {number})" };
  const dePatterns = { copy: "{name} (Kopie)", numbered: "{name} (Kopie {number})" };

  it("matches copy-suffixed and truncated server cards while ignoring browser cards and Keep-both names", () => {
    const longBase = "A".repeat(75);
    const list = [
      { id: "1", name: "Bracket (copy)", createdAt: 1000, sharedProject: { path: "Shop", fileName: "Bracket (copy).lyl" } },
      { id: "2", name: "Bracket (copy 5)", createdAt: 1000, sharedProject: { path: "Shop", fileName: "Bracket (copy 5).lyl" } },
      { id: "3", name: "Bracket (copy)", createdAt: 1000 }, // browser-only, must not match
      { id: "4", name: "Bracket (backup)", createdAt: 1000, sharedProject: { path: "Shop", fileName: "Bracket (backup).lyl" } },
      { id: "5", name: `${"A".repeat(73)} (copy)`, createdAt: 2000, sharedProject: { path: "", fileName: "long.lyl" } },
      { id: "6", name: "Halter (Kopie 2)", createdAt: 3000, sharedProject: { path: "", fileName: "Halter (Kopie 2).lyl" } },
    ];
    expect(backupRenamedOnServer(list, { name: "Bracket", createdAt: 1000 }, enPatterns).map((c) => c.id)).toEqual(["1", "2"]);
    expect(backupRenamedOnServer(list, { name: longBase, createdAt: 2000 }, enPatterns, 80).map((c) => c.id)).toEqual(["5"]);
    expect(backupRenamedOnServer(list, { name: "Halter", createdAt: 3000 }, dePatterns).map((c) => c.id)).toEqual(["6"]);
    expect(backupCopiesHere(list, { name: "Bracket (backup)", createdAt: 1000 }, enPatterns).map((c) => c.id)).toEqual(["4"]);
  });
});
