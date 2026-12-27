// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { zipSync } from "fflate";

/*
 * Audit gp38-16, second reading: what a restored backup must bring back is the content of its designs. A copy made on
 * the server keeps the creation time of its original, so the time and a name with "(copy)" do not say it is the same
 * design. The server here keeps the bytes it is sent.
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
import { exportLylProject, forgetProjectPackingCaches, importLylProject } from "@/lib/lylProject";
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
  loseAnswerTo: null as null | string,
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
    const sent = init.body instanceof FormData ? init.body.get("project") as Blob : init.body as Blob;
    const entry = addServerFile(existingFolder, fileName, new Uint8Array(await blobBytes(sent)));
    if (server.loseAnswerTo === fileName) throw new TypeError("Failed to fetch");
    return json({ project: listed(entry) }, 201);
  }

  return json({}, 405);
}

const blobBytes = (blob: Blob) => new Promise<ArrayBuffer>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result as ArrayBuffer);
  reader.onerror = () => reject(reader.error);
  reader.readAsArrayBuffer(blob);
});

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
    loseAnswerTo: null,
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

/** The width of the one box in a design: every design here has its own, so it says which one it is. */
const widthOf = async (bytes: Uint8Array | undefined) => (bytes ? (await importLylProject(bytes)).shapes[0]?.width ?? null : null);
const onServer = async () => Object.fromEntries(await Promise.all([...server.files.values()].map(async (file) => (
  [`${file.path ? `${file.path}/` : ""}${file.fileName}`, await widthOf(file.bytes)] as const
))));
const ZIP_NAME = "layerling backup 2026-12-26 02-00-00.zip";

/** A design opened from the server: its file there, its working copy and its card here. */
async function openedFromServer(id: string, name: string, width: number, createdAt: number, inFile = width) {
  const file = addServerFile("", `${name}.lyl`, await packDesign(id, name, inFile, createdAt));
  database.stored.set(id, { id, lylPackage: await packDesign(id, name, width, createdAt) });
  const list = JSON.parse(window.localStorage.getItem("layerling.projects") ?? "[]") as object[];
  window.localStorage.setItem("layerling.projects", JSON.stringify([...list, {
    id, name, createdAt, updatedAt: createdAt, revision: createdAt, shapes: 1, accent: "cyan", thumbnailUrl: null,
    workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID,
    sharedProject: { path: "", fileName: file.fileName, revision: file.revision },
  }]));
  return file;
}

async function restoreAndWait(backup: Uint8Array) {
  await restoreBackupZip(backup);
  await until(() => {
    expect(said()).toContain(ZIP_NAME);
    expect(said()).not.toContain(t("notice.validatingFile", { name: ZIP_NAME }));
  });
  await settle(40);
}

describe("audit gp38-16: a design of the backup counts as there only with its content", () => {
  const CREATED = 1_700_000_000_000;

  it.each(["home", "shared"] as const)("brings a design back beside a changed copy of it on the server (tab %s)", async (tab) => {
    server.setting = "on";
    await openedFromServer("copy", "Bracket (copy)", 77, CREATED);
    const backup = zipSync({ "Bracket.lyl": await packDesign("p", "Bracket", 20, CREATED) });
    await openStartPage();
    await selectTab(tab);
    await restoreAndWait(backup);
    expect(await onServer()).toEqual({ "Bracket (copy).lyl": 77, "Bracket.lyl": 20 });
    expect(said()).toContain(t("notice.backupRestored", { count: 1, name: ZIP_NAME }));

    await restoreAndWait(backup);
    expect(await onServer()).toEqual({ "Bracket (copy).lyl": 77, "Bracket.lyl": 20 });
  }, 30_000);

  it("brings a design back that was deleted on another computer, under its name, while its changed copy is still there", async () => {
    server.setting = "on";
    const gone = await openedFromServer("orig", "Bracket", 20, CREATED);
    await openedFromServer("copy", "Bracket (copy)", 77, CREATED);
    server.files.delete(fileKey(gone.path, gone.fileName));
    const backup = zipSync({ "Bracket.lyl": await packDesign("p", "Bracket", 20, CREATED) });
    await openStartPage();
    await until(() => expect(tabByPrefix(t("shared.trailRoot"))).toBeTruthy());
    await restoreAndWait(backup);
    expect(await onServer()).toEqual({ "Bracket (copy).lyl": 77, "Bracket.lyl": 20 });
  }, 30_000);

  it("brings back every design of a backup of the server whose copies share the creation time", async () => {
    server.setting = "on";
    await openedFromServer("copy", "Bracket (copy)", 77, CREATED);
    const backup = zipSync({
      "Bracket.lyl": await packDesign("p1", "Bracket", 20, CREATED),
      "Bracket (copy).lyl": await packDesign("p2", "Bracket (copy)", 77, CREATED),
      "Bracket (copy 2).lyl": await packDesign("p3", "Bracket (copy 2)", 55, CREATED),
    });
    await openStartPage();
    await until(() => expect(tabByPrefix(t("shared.trailRoot"))).toBeTruthy());
    await restoreAndWait(backup);
    expect(await onServer()).toEqual({ "Bracket (copy 2).lyl": 55, "Bracket (copy).lyl": 77, "Bracket.lyl": 20 });
  }, 30_000);

  it("does not take a restored copy for the backup's design once its file was changed on another computer", async () => {
    server.setting = "on";
    addServerFile("", "Bracket.lyl", await packDesign("other", "Bracket", 99, 1_600_000_000_000));
    const backup = zipSync({ "Bracket.lyl": await packDesign("p", "Bracket", 20, CREATED) });
    await openStartPage();
    await until(() => expect(tabByPrefix(t("shared.trailRoot"))).toBeTruthy());
    await restoreAndWait(backup);
    expect(await onServer()).toEqual({ "Bracket (copy).lyl": 20, "Bracket.lyl": 99 });
    // The same backup again: it is there, under the name it got.
    await restoreAndWait(backup);
    expect(await onServer()).toEqual({ "Bracket (copy).lyl": 20, "Bracket.lyl": 99 });

    addServerFile("", "Bracket (copy).lyl", await packDesign("p", "Bracket (copy)", 31, CREATED));
    await restoreAndWait(backup);
    expect(await onServer()).toEqual({ "Bracket (copy 2).lyl": 20, "Bracket (copy).lyl": 31, "Bracket.lyl": 99 });
  }, 30_000);
});

describe("audit gp38-16: small things around it", () => {
  it.each(["folder", "design"] as const)("a new %s asked for in a folder goes there, also when the start page moves on before the server has answered", async (kind) => {
    window.localStorage.setItem("layerling.designFolders", JSON.stringify([{ id: "f1", name: "Parts", parentId: null, createdAt: 1 }]));
    let release = () => {};
    server.hold = new Promise<void>((resolve) => { release = resolve; });
    await openStartPage();
    const card = document.querySelector<HTMLButtonElement>(".local-folder-card button.project-card-open")!;
    await act(async () => { card.click(); });
    if (kind === "folder") {
      await act(async () => { buttonByText(t("shared.newFolder"))!.click(); });
      const input = document.querySelector<HTMLInputElement>("input[maxlength='80']")!;
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Inside");
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await act(async () => { buttonByText(t("shared.createFolder"))!.click(); });
    } else {
      await act(async () => { document.querySelector<HTMLButtonElement>("button.dashboard-action-tile.create")!.click(); });
    }
    await act(async () => { document.querySelector<HTMLButtonElement>(".store-trail button")!.click(); });
    release();
    if (kind === "folder") await until(() => expect(browserFolders().find((folder) => folder.name === "Inside")?.parentId).toBe("f1"));
    else await until(() => expect(cards()[0]?.folderId).toBe("f1"));
  }, 30_000);

  it("an empty folder the server refuses is not counted as a design that stayed here", async () => {
    server.setting = "on";
    const backup = zipSync({ "Bracket.lyl": await packDesign("p", "Bracket", 20, 1_700_000_000_000), "Folders/CON/": new Uint8Array() });
    await openStartPage();
    await until(() => expect(tabByPrefix(t("shared.trailRoot"))).toBeTruthy());
    await restoreAndWait(backup);
    expect(await onServer()).toEqual({ "Bracket.lyl": 20 });
    expect(browserFolders().map((folder) => folder.name)).toEqual(["CON"]);
    expect(said()).not.toContain(t("notice.sentAllPartial", { done: 1, failed: 1 }));
    expect(said()).toContain(t("error.folderNameNotAllowed"));
  }, 30_000);
});
