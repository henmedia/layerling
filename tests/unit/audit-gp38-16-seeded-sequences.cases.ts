// The tests of audit-gp38-16-seeded-sequences.part1.test.ts to part4.test.ts, which share them out via partOfTests.ts.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 3, 5, 7]);
import { zipSync } from "fflate";

/*
 * Audit gp38-16 (item 3): seeded random sequences over backup restore, new design creation,
 * folder creation/navigation, tab changes, setting toggles, and late or failing server answers.
 *
 * Invariants verified after every step and at the end of every sequence:
 * 1. Every design of every restored backup exists exactly once afterwards, in its folder, in one place.
 * 2. Nothing that existed before (server files, student files, browser designs, browser folders) is changed or gone.
 * 3. Whenever a design could not go to the server where it should, a message says where it went.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const database = vi.hoisted(() => ({ stored: new Map<string, { id: string; lylPackage: Uint8Array }>() }));
const editor = vi.hoisted(() => ({
  projectIds: [] as (string | null)[],
  openedMessage: null as { text: string; wrong?: boolean } | null,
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
    editor.openedMessage = openedMessage ?? null;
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
import { folderPathNames, type DesignFolder } from "@/lib/designFolders";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches } from "@/lib/lylProject";
import { storeFolderNameProblem } from "@/lib/storeFolderName";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

type ServerFile = { path: string; fileName: string; revision: string };
type RequestContext = { url: string; method: string; query: URLSearchParams; path: string };

const server = {
  enabled: true,
  setting: null as null | "on" | "always",
  hold: null as null | Promise<void>,
  delayMs: 0,
  files: new Map<string, ServerFile>(),
  folders: new Set<string>(),
  studentsFolders: new Set<string>(),
  studentsFiles: new Map<string, ServerFile>(),
  studentWritesAttempted: [] as string[],
  revCounter: 0,
  failNext: null as null | { kind: "upload" | "folder" | "offline" | "secondUpload"; hits: number },
  failedWriteTriggered: false,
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
  let cur = "";
  for (const part of path.split("/").filter(Boolean)) {
    cur = cur ? `${cur}/${part}` : part;
    if (!findExistingFolder(cur)) server.folders.add(cur);
  }
  return findExistingFolder(path) ?? path;
}

function addServerFile(path: string, fileName: string) {
  const actualPath = path ? addServerFolder(path) : "";
  const revision = `r${++server.revCounter}`;
  const entry: ServerFile = { path: actualPath, fileName, revision };
  server.files.set(fileKey(actualPath, fileName), entry);
  return entry;
}

function addStudentFile(student: string, fileName: string) {
  server.studentsFolders.add(".users");
  const dir = `.users/${student}`;
  server.studentsFolders.add(dir);
  server.studentsFiles.set(fileKey(dir, fileName), { path: dir, fileName, revision: `sr${++server.revCounter}` });
}

function emptyServerFolders(): string[] {
  const all = [...server.folders];
  return all.filter((folder) => {
    const hasChild = all.some((other) => parentOf(other).toLowerCase() === folder.toLowerCase());
    const hasFile = [...server.files.values()].some((file) => file.path.toLowerCase() === folder.toLowerCase());
    return !hasChild && !hasFile;
  }).sort();
}

function directFoldersIn(path: string) {
  if (path === ".users" || path.startsWith(".users/")) {
    return [...server.studentsFolders].filter((f) => parentOf(f) === path).sort().map((folder) => ({
      name: folder.split("/").at(-1)!,
      path,
      projects: [...server.studentsFiles.values()].filter((f) => f.path === folder).length,
      folders: [...server.studentsFolders].filter((o) => parentOf(o) === folder).length,
    }));
  }
  const list = [...server.folders].filter((f) => parentOf(f).toLowerCase() === path.toLowerCase()).sort().map((folder) => ({
    name: folder.split("/").at(-1)!,
    path,
    projects: [...server.files.values()].filter((f) => f.path.toLowerCase() === folder.toLowerCase()).length,
    folders: [...server.folders].filter((o) => parentOf(o).toLowerCase() === folder.toLowerCase()).length,
  }));
  if (!path && server.studentsFolders.has(".users")) {
    list.push({ name: ".users", path: "", projects: 0, folders: [...server.studentsFolders].filter((o) => parentOf(o) === ".users").length });
  }
  return list;
}

async function answer(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const url = String(input);
  if (url.startsWith("data:")) return saved.fetch(url);
  await server.hold;
  if (server.delayMs > 0) await new Promise((done) => setTimeout(done, server.delayMs));
  const method = (init.method ?? "GET").toUpperCase();
  const query = new URLSearchParams(url.split("?")[1] ?? "");
  const path = query.get("path") ?? "";
  const ctx: RequestContext = { url, method, query, path };
  const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

  if (url.startsWith("/api/server-defaults")) return json({ theme: null, newDesignsOnServer: server.setting, simpleMode: null });
  if (!url.startsWith("/api/shared-projects")) return json({}, 404);
  if (!server.enabled) return json({ enabled: false }, 200);

  if (server.failNext && ctx.method === "POST") {
    const isFolder = ctx.query.has("folder");
    const isFile = ctx.query.has("fileName");
    if (server.failNext.kind === "offline") {
      server.failedWriteTriggered = true;
      throw new TypeError("Failed to fetch");
    }
    if (server.failNext.kind === "folder" && isFolder) {
      server.failNext.hits += 1;
      server.failedWriteTriggered = true;
      return json({ error: "Disk full" }, 500);
    }
    if (server.failNext.kind === "upload" && isFile) {
      server.failNext.hits += 1;
      server.failedWriteTriggered = true;
      return json({ error: "Server busy" }, 503);
    }
    if (server.failNext.kind === "secondUpload" && isFile) {
      server.failNext.hits += 1;
      if (server.failNext.hits >= 2) {
        server.failedWriteTriggered = true;
        return json({ error: "Server busy" }, 503);
      }
    }
  }

  const listed = (file: ServerFile) => ({
    path: file.path,
    fileName: file.fileName,
    name: file.fileName.replace(/\.(lyl|skf)$/i, ""),
    updatedAt: 1,
    size: 1,
    revision: file.revision,
  });

  if (method === "GET") {
    if (query.has("settings") || query.has("thumbnail")) return json({}, 404);
    if (query.has("all")) {
      return json({ enabled: true, truncated: false, emptyFolders: emptyServerFolders(), projects: [...server.files.values()].map(listed) });
    }
    if (path === ".users" || path.startsWith(".users/")) {
      if (!server.studentsFolders.has(path)) return json({ error: "That folder is not on the server" }, 404);
      const files = [...server.studentsFiles.values()].filter((f) => f.path === path);
      return json({ enabled: true, path, total: server.files.size, folders: directFoldersIn(path), allFolders: [...server.folders].sort(), emptyFolders: emptyServerFolders(), projects: files.map(listed) });
    }
    const existingPath = findExistingFolder(path);
    if (existingPath === null) return json({ error: "That folder is not on the server" }, 404);
    const files = [...server.files.values()].filter((f) => f.path.toLowerCase() === existingPath.toLowerCase());
    return json({ enabled: true, path: existingPath, total: server.files.size, folders: directFoldersIn(existingPath), allFolders: [...server.folders].sort(), emptyFolders: emptyServerFolders(), projects: files.map(listed) });
  }

  if (path === ".users" || path.startsWith(".users/") || query.get("folder") === ".users") {
    server.studentWritesAttempted.push(`${method} ${url}`);
    return json({ error: "Students' folders are read only" }, 403);
  }

  if (method === "DELETE" && query.get("deleteFolder") === "1") {
    const existingPath = findExistingFolder(path);
    if (!existingPath) return json({ error: "That folder is not on the server" }, 404);
    const hasFiles = [...server.files.values()].some((f) => f.path.toLowerCase() === existingPath.toLowerCase());
    const hasSub = [...server.folders].some((f) => parentOf(f).toLowerCase() === existingPath.toLowerCase());
    if ((hasFiles || hasSub) && query.get("recursive") !== "1") return json({ error: "That folder is not empty" }, 409);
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

const packDesign = (id: string, projectName: string, width: number, createdAt: number) => exportLylProject({
  projectId: id,
  projectName,
  createdAt,
  modifiedAt: createdAt,
  shapes: [box(width)],
  history: [editorHistoryEntry([box(width)], [])],
  historyIndex: 0,
  assets: [],
  workspace: DEFAULT_WORKPLANE_WORKSPACE,
  snapGrid: DEFAULT_SNAP_GRID,
  placementElevation: 0,
  compressionLevel: 1,
});

type Card = {
  id: string;
  name: string;
  createdAt: number;
  folderId?: string | null;
  sharedProject?: { path?: string; fileName: string; revision: string };
};

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("layerling.lostDesignsLookedFor", "1");
  window.history.replaceState(null, "", "/");
  database.stored.clear();
  editor.projectIds = [];
  editor.openedMessage = null;
  editor.goHome = null;
  Object.assign(server, {
    enabled: true,
    setting: null,
    hold: null,
    delayMs: 0,
    files: new Map(),
    folders: new Set(),
    studentsFolders: new Set(),
    studentsFiles: new Map(),
    studentWritesAttempted: [],
    revCounter: 0,
    failNext: null,
    failedWriteTriggered: false,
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

const settle = (ms = 20) => act(async () => { await new Promise((done) => setTimeout(done, ms)); });
async function until(check: () => void, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    await settle(15);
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
const cards = () => JSON.parse(window.localStorage.getItem("layerling.projects") ?? "[]") as Card[];
const browserFolders = () => JSON.parse(window.localStorage.getItem("layerling.designFolders") ?? "[]") as DesignFolder[];
const tabs = () => [...document.querySelectorAll<HTMLButtonElement>("[role='tab']")];
const buttonByText = (text: string) => [...document.querySelectorAll("button")].find((entry) => entry.textContent?.trim() === text);

async function triggerRestore(bytes: Uint8Array, name: string) {
  const file = new File([bytes as BlobPart], name);
  Object.defineProperty(file, "arrayBuffer", { value: async () => bytes.slice().buffer, configurable: true });
  const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
}

type BackupSpec = {
  zipName: string;
  bytes: Uint8Array;
  designs: Array<{ name: string; createdAt: number; folder: string[] }>;
};

describe("audit gp38-16: seeded random sequences and invariants", () => {
  it.each([1601, 1602, 1603, 1604, 1605, 1606, 1607, 1608])("seed %i preserves all restore, new-design, folder, and fallback invariants", async (seed) => {
    const rand = mulberry32(seed);
    const settings: Array<null | "on" | "always"> = [null, "on", "always"];
    server.setting = settings[Math.floor(rand() * settings.length)];
    server.delayMs = rand() < 0.4 ? 5 : 0;

    // Pre-existing server files (including Untitled design 1 and a colliding Bracket) and a student file.
    const preexistingServerFiles: Array<{ key: string; revision: string }> = [];
    const seedServerFile = (path: string, fileName: string) => {
      const f = addServerFile(path, fileName);
      preexistingServerFiles.push({ key: fileKey(f.path, f.fileName), revision: f.revision });
    };
    seedServerFile("", `${t("dashboard.untitledDesign", { number: 1 })}.lyl`);
    seedServerFile("Shop", "Bracket.lyl");
    addServerFolder("Work");
    addStudentFile("alice", "StudentPart.lyl");

    // Pre-existing browser folder and local design.
    const preLocalBytes = await packDesign("pre-local", "PreLocal", 14, 1_650_000_000_000);
    database.stored.set("pre-local", { id: "pre-local", lylPackage: preLocalBytes });
    const preFolder: DesignFolder = { id: "pre-folder", name: "KeepMe", parentId: null, createdAt: 1_650_000_000_000 };
    window.localStorage.setItem("layerling.designFolders", JSON.stringify([preFolder]));
    window.localStorage.setItem("layerling.projects", JSON.stringify([{
      id: "pre-local", name: "PreLocal", createdAt: 1_650_000_000_000, updatedAt: 1_650_000_000_000, revision: 1_650_000_000_000,
      shapes: 1, accent: "cyan", thumbnailUrl: null, folderId: "pre-folder",
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID,
    }]));

    // Build a small pool of backup ZIPs (unique createdAt per design, with folders and colliding names).
    const backups: BackupSpec[] = [
      {
        zipName: `backup-${seed}-a.zip`,
        designs: [
          { name: "Bracket", createdAt: 1_700_000_100_000 + seed * 10, folder: ["Shop"] },
          { name: "Knob", createdAt: 1_700_000_200_000 + seed * 10, folder: ["Parts", "Small"] },
        ],
        bytes: zipSync({
          "Folders/Shop/Bracket.lyl": await packDesign("a1", "Bracket", 21, 1_700_000_100_000 + seed * 10),
          "Folders/Parts/Small/Knob.lyl": await packDesign("a2", "Knob", 18, 1_700_000_200_000 + seed * 10),
          "Folders/EmptyA/": new Uint8Array(),
        }),
      },
      {
        zipName: `backup-${seed}-b.zip`,
        designs: [
          { name: "Lid", createdAt: 1_700_000_300_000 + seed * 10, folder: [] },
          { name: "Clip", createdAt: 1_700_000_400_000 + seed * 10, folder: ["Clips"] },
        ],
        bytes: zipSync({
          "Lid.lyl": await packDesign("b1", "Lid", 28, 1_700_000_300_000 + seed * 10),
          "Folders/Clips/Clip.lyl": await packDesign("b2", "Clip", 16, 1_700_000_400_000 + seed * 10),
        }),
      },
    ];

    // Half the seeds hold initial server answers until after the first action!
    let releaseHold: (() => void) | null = null;
    if (seed % 2 === 0) {
      server.hold = new Promise<void>((resolve) => { releaseHold = resolve; });
    }

    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    await act(async () => { root!.render(createElement(Home)); });
    await until(() => expect(document.querySelector("button.dashboard-action-tile")).toBeTruthy());
    if (!releaseHold) await until(() => expect(tabs().length).toBeGreaterThan(0));

    const restoredBackups = new Set<number>();
    const expectedBackupDesigns = new Map<number, { name: string; createdAt: number; folder: string[] }>();
    let folderCounter = 0;

    const assertInvariants = () => {
      // 1. Pre-existing server files and student files untouched; zero writes to students' folders.
      expect(server.studentWritesAttempted).toEqual([]);
      expect([...server.studentsFiles.values()].map((f) => `${f.path}/${f.fileName}`)).toEqual([".users/alice/StudentPart.lyl"]);
      for (const pre of preexistingServerFiles) {
        expect(server.files.get(pre.key)?.revision).toBe(pre.revision);
      }

      // 2. Pre-existing browser design and browser folder untouched.
      const currentCards = cards();
      const currentFolders = browserFolders();
      const preCard = currentCards.find((c) => c.id === "pre-local");
      expect(preCard).toBeTruthy();
      expect(preCard!.name).toBe("PreLocal");
      expect(preCard!.folderId).toBe("pre-folder");
      expect(preCard!.sharedProject).toBeUndefined();
      expect(database.stored.get("pre-local")?.lylPackage).toEqual(preLocalBytes);
      expect(currentFolders.find((f) => f.id === "pre-folder")).toMatchObject({ name: "KeepMe", parentId: null });

      // 3. Every design of every restored backup exists EXACTLY ONCE, in its folder, in ONE place.
      for (const design of expectedBackupDesigns.values()) {
        const matches = currentCards.filter((c) => c.createdAt === design.createdAt);
        expect(matches, `seed ${seed}: design ${design.name} count`).toHaveLength(1);
        const card = matches[0];
        if (card.sharedProject) {
          // On server: file exists on server, path ends with backup folder, not in a browser folder.
          expect(card.folderId ?? null).toBeNull();
          const serverPath = card.sharedProject.path ?? "";
          expect(serverPath.startsWith(".users")).toBe(false);
          expect(server.files.has(fileKey(serverPath, card.sharedProject.fileName))).toBe(true);
          if (design.folder.length > 0) {
            const expectedTail = design.folder.join("/").toLowerCase();
            const actualLower = serverPath.toLowerCase();
            expect(actualLower === expectedTail || actualLower.endsWith(`/${expectedTail}`)).toBe(true);
          }
        } else {
          // In browser: folder trail matches backup folder exactly.
          const trail = folderPathNames(currentFolders, card.folderId);
          expect(trail.map((s) => s.toLowerCase())).toEqual(design.folder.map((s) => s.toLowerCase()));
        }
      }
    };

    const failModes: Array<null | { kind: "upload" | "folder" | "offline" | "secondUpload"; hits: number }> = [
      null,
      null,
      null,
      { kind: "secondUpload", hits: 0 },
      { kind: "folder", hits: 0 },
      { kind: "offline", hits: 0 },
    ];

    for (let step = 0; step < 9; step += 1) {
      // If we are in the editor, return to the start page first.
      if (editor.goHome && !document.querySelector("button.dashboard-action-tile")) {
        await act(async () => { editor.goHome!(); });
        await until(() => expect(document.querySelector("button.dashboard-action-tile")).toBeTruthy());
      }

      const roll = step === 0 && releaseHold ? (seed % 4 === 0 ? 0.1 : 0.6) : rand();
      server.failNext = null;
      server.failedWriteTriggered = false;

      if (roll < 0.28) {
        // Action: Restore a backup (either fresh or repeat, possibly with injected server failure).
        const pickIndex = restoredBackups.size > 0 && rand() < 0.45
          ? [...restoredBackups][Math.floor(rand() * restoredBackups.size)]
          : Math.floor(rand() * backups.length);
        const spec = backups[pickIndex];
        const wasRestored = restoredBackups.has(pickIndex);
        if (!releaseHold && !wasRestored) {
          const mode = failModes[Math.floor(rand() * failModes.length)];
          server.failNext = mode ? { ...mode, hits: 0 } : null;
        }
        const beforeCount = cards().length;
        const beforeServerCount = server.files.size;

        await triggerRestore(spec.bytes, spec.zipName);
        if (releaseHold) {
          releaseHold();
          releaseHold = null;
        }

        // Wait until restore finishes (status notice no longer says "Restoring..." or "Validating...").
        await until(() => {
          const text = said();
          expect(text.length).toBeGreaterThan(0);
          expect(text).not.toContain("Restoring designs");
          expect(text).not.toContain("Validating");
        });
        await settle(30);

        restoredBackups.add(pickIndex);
        for (const d of spec.designs) expectedBackupDesigns.set(d.createdAt, d);

        if (wasRestored) {
          expect(cards().length).toBe(beforeCount);
          expect(server.files.size).toBe(beforeServerCount);
        }
        if (server.failedWriteTriggered) {
          expect(said()).toContain("stay in this browser");
        }
      } else if (roll < 0.52) {
        // Action: Click "Create new 3D design" tile (optionally with an injected upload failure).
        if (!releaseHold && rand() < 0.25) {
          server.failNext = { kind: "upload", hits: 0 };
        }
        const prevEditorCount = editor.projectIds.length;
        const prevCards = cards().length;
        const tile = document.querySelector<HTMLButtonElement>("button.dashboard-action-tile.create");
        if (tile) {
          await act(async () => { tile.click(); });
          if (releaseHold) {
            releaseHold();
            releaseHold = null;
          }
          await until(() => expect(editor.projectIds.length).toBeGreaterThan(prevEditorCount));
          await settle(40);
          expect(cards().length).toBe(prevCards + 1);
          if (server.failedWriteTriggered) {
            const msg = editor.openedMessage?.text ?? said();
            expect(msg).toContain("stay in this browser");
          }
          // Return to start page for subsequent steps.
          if (editor.goHome) {
            await act(async () => { editor.goHome!(); });
            await until(() => expect(document.querySelector("button.dashboard-action-tile")).toBeTruthy());
          }
        }
      } else if (roll < 0.68) {
        // Action: Switch tab (if both tabs exist).
        if (releaseHold) {
          releaseHold();
          releaseHold = null;
          await until(() => expect(tabs().length).toBeGreaterThan(0));
        }
        const available = tabs();
        if (available.length > 1) {
          const other = available.find((tab) => tab.getAttribute("aria-selected") !== "true");
          if (other) {
            await act(async () => { other.click(); });
            await settle(35);
          }
        }
      } else if (roll < 0.82) {
        // Action: Navigate server folder (Work / Students / alice / root) when on Server tab, or toggle checkbox on Browser tab.
        if (releaseHold) {
          releaseHold();
          releaseHold = null;
          await until(() => expect(tabs().length).toBeGreaterThan(0));
        }
        const checkbox = document.querySelector<HTMLInputElement>(".dashboard-new-on-server input[type='checkbox']");
        if (checkbox && !checkbox.disabled) {
          await act(async () => { checkbox.click(); });
          await settle(20);
        } else {
          const folderBtns = [...document.querySelectorAll<HTMLButtonElement>(".server-folder-card button.project-card-open")];
          const rootBtn = document.querySelector<HTMLButtonElement>(".store-trail button");
          if (folderBtns.length > 0 && rand() < 0.65) {
            const pick = folderBtns[Math.floor(rand() * folderBtns.length)];
            await act(async () => { pick.click(); });
            await settle(35);
          } else if (rootBtn && !rootBtn.disabled) {
            await act(async () => { rootBtn.click(); });
            await settle(35);
          }
        }
      } else {
        // Action: Create a folder on the active tab (when button is present).
        if (releaseHold) {
          releaseHold();
          releaseHold = null;
          await until(() => expect(tabs().length).toBeGreaterThan(0));
        }
        const newFolderBtn = buttonByText(t("shared.newFolder"));
        if (newFolderBtn) {
          await act(async () => { newFolderBtn.click(); });
          const input = document.querySelector<HTMLInputElement>("input[maxlength='80']");
          if (input) {
            folderCounter += 1;
            const folderName = `Dir_${seed}_${folderCounter}`;
            await act(async () => {
              Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, folderName);
              input.dispatchEvent(new Event("input", { bubbles: true }));
            });
            const createBtn = buttonByText(t("shared.createFolder"));
            if (createBtn) await act(async () => { createBtn.click(); });
            await settle(40);
          }
        }
      }

      server.failNext = null;
      assertInvariants();
    }

    // Final pass: re-restore EVERY restored backup once more with server healthy; nothing must duplicate.
    server.failNext = null;
    if (editor.goHome && !document.querySelector("button.dashboard-action-tile")) {
      await act(async () => { editor.goHome!(); });
      await until(() => expect(document.querySelector("button.dashboard-action-tile")).toBeTruthy());
    }
    for (const index of restoredBackups) {
      const spec = backups[index];
      const countBefore = cards().length;
      const serverBefore = server.files.size;
      await triggerRestore(spec.bytes, spec.zipName);
      await until(() => {
        const text = said();
        expect(text.length).toBeGreaterThan(0);
        expect(text).not.toContain("Restoring designs");
        expect(text).not.toContain("Validating");
      });
      await settle(30);
      expect(cards().length).toBe(countBefore);
      expect(server.files.size).toBe(serverBefore);
      assertInvariants();
    }
  }, 45_000);
});
