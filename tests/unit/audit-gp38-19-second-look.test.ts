// @vitest-environment jsdom
import { act, createElement, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import type { ProjectAttachment, WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/*
 * The real page with the real editor (its 3D view and its export window replaced), real packages, a server in memory and
 * a browser database in memory. What another computer does is written into the server's file.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type ViewProps = { shapes: WorkplaneShape[]; notes: WorkplaneNote[]; onUpdateShape: (id: string, patch: object) => void; onNoteUpdate: (id: string, patch: object) => void };
const seen = vi.hoisted(() => ({
  view: null as unknown,
  panel: null as unknown,
  /** The browser's database: what is stored, and whether it takes writes. */
  stored: new Map<string, { id: string; revision: number; lylPackage: Uint8Array }>(),
  refuses: false,
  /** How many it still takes before it refuses one. */
  refusesAfter: Infinity,
  /** While set, a write waits for it (gp33-126). */
  holdWrites: null as null | Promise<void>,
  waiting: 0,
  /** The half drawn sketches of the browser: what is there, and every write of one. */
  sketch: null as unknown,
  sketches: [] as { id: string; profile: { points: unknown[] } }[],
  /** The versions put under "Earlier versions". */
  kept: [] as { projectId: string; bytes: Uint8Array }[],
  /** Reading this design waits for it. */
  holdRead: null as null | { id: string; go: Promise<void>; asked: number },
  /** How often what packing keeps ready was let go. */
  forgotten: 0,
  /** How often a design was packed. */
  packed: 0,
}));
const view = () => seen.view as ViewProps;

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => {
    seen.view = props;
    return null;
  },
}));
vi.mock("@/components/workplane/TopActionPanel", async (original) => ({
  ...(await original<object>()),
  TopActionPanel: (props: unknown) => {
    seen.panel = props;
    return null;
  },
}));
vi.mock("@/lib/sketchDraftStore", async (original) => ({
  ...(await original<object>()),
  loadSketchDraft: async (id: string) => (seen.sketch ? { ...seen.sketch, id } : null),
  saveSketchDraft: async (draft: { id: string; profile: { points: unknown[] } }) => void seen.sketches.push(draft),
  deleteSketchDraft: async () => undefined,
}));
vi.mock("@/lib/lylProject", async (original) => {
  const real = await original<typeof import("@/lib/lylProject")>();
  return {
    ...real,
    forgetProjectPackingCaches: () => { seen.forgotten += 1; real.forgetProjectPackingCaches(); },
    exportLylProject: (input: Parameters<typeof real.exportLylProject>[0]) => { seen.packed += 1; return real.exportLylProject(input); },
  };
});
vi.mock("@/lib/fileBackups", async (original) => ({
  ...(await original<object>()),
  addFileBackup: async (version: { projectId: string; bytes: Uint8Array }) => void seen.kept.push(version),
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
          get: (id: string) => {
            const held = seen.holdRead;
            if (name !== "projectShapes" || held?.id !== id) return run(() => (name === "projectShapes" ? seen.stored.get(id) : undefined));
            held.asked += 1;
            open += 1;
            const request: { result?: unknown; onsuccess?: () => void } = {};
            void held.go.then(() => {
              request.result = seen.stored.get(id);
              request.onsuccess?.();
              void Promise.resolve().then(() => { open -= 1; if (open === 0) (transaction.oncomplete as (() => void) | undefined)?.(); });
            });
            return request;
          },
          getAllKeys: () => run(() => (name === "projectShapes" ? [...seen.stored.keys()] : [])),
          getAll: () => run(() => []),
          delete: (id: string) => run(() => void seen.stored.delete(id)),
          openCursor: () => run(() => null),
          index: () => ({ openCursor: () => run(() => null), getAllKeys: () => run(() => []) }),
          put: (record: { id: string; revision: number; lylPackage: Uint8Array }) => {
            if (seen.refuses || seen.refusesAfter-- <= 0) {
              transaction.error = new DOMException("full", "QuotaExceededError");
              open += 1;
              void Promise.resolve().then(() => (transaction.onabort as (() => void) | undefined)?.());
              return {};
            }
            if (seen.holdWrites) {
              open += 1;
              seen.waiting += 1;
              void seen.holdWrites.then(() => {
                run(() => void seen.stored.set(record.id, record));
                open -= 1;
              });
              return {};
            }
            return run(() => void seen.stored.set(record.id, record));
          },
        });
        return transaction;
      },
    }),
  };
});

import Home from "@/app/page";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { LEGACY_PROJECT_SHAPES_MIGRATED_KEY } from "@/lib/storageMigration";

const PICTURE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const realPause = globalThis.setTimeout;
const saved = { fetch: globalThis.fetch, matchMedia: window.matchMedia };
let root: Root | null = null;
let host: HTMLElement | null = null;
vi.setConfig({ testTimeout: 90000, hookTimeout: 240000 });

/** Lets `ms` of the page's own waiting pass, and what no clock moves (packing, loading a module) come through. */
async function pass(ms: number) {
  for (let left = ms; left > 0; left -= 100) {
    await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(100, left)); });
    if (left % 500 === 0) await act(async () => { await new Promise((resolve) => realPause(resolve, 0)); });
  }
  for (let turn = 0; turn < 6; turn += 1) await act(async () => { await new Promise((resolve) => realPause(resolve, 2)); });
}
const said = () => [...document.querySelectorAll("[role=status], [role=alert]")].map((entry) => entry.textContent).join(" | ");
/** Until something is so, however slow the machine is. */
async function until(ready: () => unknown, what: string) {
  for (let turn = 0; turn < 600; turn += 1) {
    if (ready()) return;
    await act(async () => { await vi.advanceTimersByTimeAsync(20); });
    await act(async () => { await new Promise((resolve) => realPause(resolve, 2)); });
  }
  throw new Error(`${what} never came: ${said()}`);
}

type Held = { shapes: WorkplaneShape[]; notes: WorkplaneNote[]; attachments: ProjectAttachment[] };
/** The server: one file, its revision counted, its uploads kept. */
const server = {
  bytes: new Uint8Array(),
  revision: 1,
  fileName: "Part.lyl",
  /** Uploads that went through, as what they held. */
  uploads: [] as string[],
  /** Uploads that arrived, the refused ones too. */
  tried: 0,
  /** What the next uploads are answered with instead of being taken. */
  refuse: null as null | (() => Response),
  etag: true,
};
const etag = () => `r${server.revision}`;
const listed = () => ({ fileName: server.fileName, name: server.fileName.replace(/\.lyl$/, ""), path: "", updatedAt: 1, size: server.bytes.length, revision: etag() });
async function unpack(bytes: Uint8Array) {
  const { importLylProject } = await import("@/lib/lylProject");
  const design = await importLylProject(bytes.slice());
  const { designPartsOf } = await import("@/lib/serverDesignParts");
  return { ...design, ...designPartsOf(design) };
}
const look = ({ shapes, notes, attachments }: { shapes: WorkplaneShape[]; notes: WorkplaneNote[]; attachments: { name: string }[] }) => (
  `${shapes.map((shape) => `${shape.id}${shape.width}`).join("+")} [${notes.map((note) => note.text).sort().join()}] [${attachments.map((file) => file.name).sort().join()}]`
);
/** jsdom's File and FormData take jsdom's blobs only; the ones a response of Node 22 gives are not. */
const withOwnBlob = (response: Response) => Object.assign(response, { blob: async () => new Blob([await response.arrayBuffer()], { type: response.headers.get("content-type") ?? "" }) });
async function answer(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const url = String(input);
  if (url.startsWith("data:")) return withOwnBlob(await saved.fetch(url));
  if (!url.startsWith("/api/shared-projects")) return new Response("{}", { status: 404 });
  const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status });
  const query = new URLSearchParams(url.split("?")[1] ?? "");
  const headers = new Headers(init.headers);
  if (query.has("thumbnail")) return json({}, 404);
  if ((init.method ?? "GET") === "GET") {
    if (!query.get("fileName")) return json({ enabled: true, path: "", total: 1, folders: [], projects: server.bytes.length ? [listed()] : [] });
    return withOwnBlob(new Response(server.bytes.slice(), { headers: server.etag ? { etag: `"${etag()}"` } : {} }));
  }
  if (init.method === "DELETE") {
    if (headers.get("If-Match") !== `"${etag()}"`) return json({ error: "changed" }, 412);
    server.bytes = new Uint8Array();
    return json({});
  }
  if (query.has("renameFileTo")) {
    server.fileName = `${query.get("renameFileTo")}.lyl`;
    server.revision += 1;
    return json({ project: listed() });
  }
  if (server.refuse) return server.refuse();
  server.tried += 1;
  if (headers.get("If-None-Match") === "*" ? server.bytes.length > 0 : headers.get("If-Match") !== `"${etag()}"`) return json({ error: "changed", currentRevision: etag() }, 412);
  // A new file is sent as it is, a changed one with its parts.
  const sent = (typeof (init.body as FormData).get === "function" ? (init.body as FormData).get("project") : init.body) as Blob;
  server.bytes = new Uint8Array(await sent.arrayBuffer());
  server.revision += 1;
  server.uploads.push(look(await unpack(server.bytes)));
  return json({ project: listed() });
}

const box = (id: string, width: number) => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 0, z: 0 }), id, name: id, width }) as WorkplaneShape;
const note = (id: string): WorkplaneNote => ({ id, text: id, x: 0, y: 0, z: 0 });
async function file(name: string): Promise<ProjectAttachment> {
  const bytes = new TextEncoder().encode(name);
  const { sha256Hex } = await import("@/lib/projectAssets");
  return { id: `file-${name}`, name, mediaType: "text/plain", sha256: await sha256Hex(bytes), size: bytes.length, bytes } as unknown as ProjectAttachment;
}
/** Another computer opens the file, changes it, and saves it. */
async function elsewhere(change: (held: Held) => void | Promise<void>, more: object = {}) {
  const { exportLylProject } = await import("@/lib/lylProject");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } = await import("@/lib/workplaneSettings");
  const now: Partial<Awaited<ReturnType<typeof unpack>>> = server.bytes.length ? await unpack(server.bytes) : {};
  const held: Held = { shapes: now.shapes ?? [box("a", 20)], notes: now.notes ?? [], attachments: now.attachments ?? [] };
  await change(held);
  const shapes = held.shapes.map(canonicalizeShape);
  server.bytes = await exportLylProject({
    projectId: "theirs", projectName: "Part", createdAt: 1, modifiedAt: 2, shapes, notes: held.notes, attachments: held.attachments, assets: [],
    history: [editorHistoryEntry(shapes, [], held.notes)], historyIndex: 0,
    workspace: now.workspace ?? DEFAULT_WORKPLANE_WORKSPACE, snapGrid: now.snapGrid ?? DEFAULT_SNAP_GRID, placementElevation: 0,
    placementWorkplane: now.placementWorkplane, sketchPlacementWorkplane: now.placementWorkplane,
    cornerRulers: now.cornerRulers ?? null, tapeMeasurements: now.tapeMeasurements ?? null, drawingInfo: now.drawingInfo ?? null,
    ...more,
  } as never);
  server.revision += 1;
}

async function openStartPage(ready = ".project-card", strict = false) {
  // One page at a time: one left standing went on writing its designs into the list of every later test.
  await act(async () => root?.unmount());
  host?.remove();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(strict ? createElement(StrictMode, null, createElement(Home)) : createElement(Home)));
  await until(() => host!.querySelector(ready) && (ready === ".project-card" || seen.view), "the page");
}
/** The page is loaded again: what is only in memory is gone, and so is every wait. */
async function reload(address = "/", strict = false) {
  // As a browser does; without it the editor's address counts as a design that crashed while it opened.
  if (address !== "/") await act(async () => void window.dispatchEvent(new Event("pagehide")));
  await act(async () => root?.unmount());
  await pass(100);
  vi.clearAllTimers();
  host?.remove();
  seen.view = null;
  window.history.replaceState(null, "", address);
  await openStartPage(address === "/" ? undefined : ".editor-stage.active", strict);
}
async function tab(label: "dashboard.tabServer" | "dashboard.tabBrowser") {
  const [name] = t(label, { count: "#" }).split("#");
  await until(() => [...document.querySelectorAll<HTMLButtonElement>("[role=tab]")].some((entry) => entry.textContent?.startsWith(name.trim())), label);
  await act(async () => [...document.querySelectorAll<HTMLButtonElement>("[role=tab]")].find((entry) => entry.textContent?.startsWith(name.trim()))!.click());
  await pass(500);
}
async function openCard() {
  await clickCard();
  await opened();
}
const clickCard = () => act(async () => document.querySelector<HTMLButtonElement>(".shared-project-card .project-card-open")!.click());
async function opened() {
  // The 3D view is a module of its own: on a slow machine it comes after the editor.
  await until(() => document.querySelector(".editor-stage.active") && !document.querySelector(".shared-project-card.is-opening") && seen.view, "the editor");
  await pass(1500);
}
async function home() {
  await act(async () => document.querySelector<HTMLButtonElement>(`button[aria-label="${t("editor.homeDashboard")}"]`)!.click());
  await until(() => document.querySelector(".shared-project-card"), "the server's cards");
  await pass(300);
}
/** Everything that waits to be stored or sent went, or was refused. */
const finish = () => pass(8000);
const designs = () => JSON.parse(localStorage.getItem("layerling.projects") ?? "[]") as { id: string; name: string; sharedProject?: { revision: string; fileName: string } }[];
const here = () => {
  return look({ shapes: view().shapes, notes: view().notes, attachments: (seen.panel as { attachments?: { name: string }[] } | null)?.attachments ?? [] });
};
/** A design as the browser stored it. */
const storedCopy = async (id: string) => look(await unpack(seen.stored.get(id)!.lylPackage));
const onServer = async () => look(await unpack(server.bytes));
const width = (value: number, id = "a") => act(async () => view().onUpdateShape(id, { width: value }));
const offline = () => new Response(JSON.stringify({ error: "down" }), { status: 503 });

beforeAll(async () => {
  await import("@/components/LayerlingEditor");
  await import("@/components/workplane/TopActionPanel");
  await import("@/lib/lylProject");
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback", "Date"] });
});
afterAll(() => {
  vi.useRealTimers();
  globalThis.fetch = saved.fetch;
  window.matchMedia = saved.matchMedia;
});
beforeEach(async () => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia = ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  URL.createObjectURL ??= () => "blob:test";
  URL.revokeObjectURL ??= () => {};
  Object.defineProperty(window, "indexedDB", { configurable: true, value: { open: () => { throw new Error("none here"); }, databases: async () => [] } });
  globalThis.fetch = answer as typeof fetch;
  window.localStorage.clear();
  window.localStorage.setItem(LEGACY_PROJECT_SHAPES_MIGRATED_KEY, "1");
  window.history.replaceState(null, "", "/");
  (window as unknown as { layerlingCaptureCanvasAsync: () => Promise<string> }).layerlingCaptureCanvasAsync = async () => PICTURE;
  Object.assign(server, { bytes: new Uint8Array(), revision: 1, fileName: "Part.lyl", uploads: [], tried: 0, refuse: null, etag: true });
  Object.assign(seen, { view: null, panel: null, refuses: false, refusesAfter: Infinity, holdWrites: null, waiting: 0, sketch: null, sketches: [], kept: [], packed: 0 });
  seen.stored.clear();
  await elsewhere(() => {});
});
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
});


describe("Audit gp38-19: a server design left while its upload is under way, and opened again before the answer", () => {
  type Launch = (params: { files: { getFile: () => Promise<File> }[] }) => void;
  let launch: Launch = () => undefined;
  let other: Uint8Array;
  let hold: Promise<void> | null = null;
  let part = "";
  beforeEach(async () => {
    (window as unknown as { launchQueue?: object }).launchQueue = { setConsumer: (consumer: Launch) => { launch = consumer; } };
    const mine = [server.bytes, server.revision] as const;
    await elsewhere((held) => { held.shapes = [box("b", 70)]; });
    other = server.bytes;
    [server.bytes, server.revision] = mine;
    hold = null;
    globalThis.fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const response = await answer(input, init);
      if (init.method === "POST") await hold;
      return response;
    }) as typeof fetch;
  });
  afterEach(() => { delete (window as unknown as { launchQueue?: object }).launchQueue; });
  const key = () => `layerling.serverBase.${part}`;
  const list = (change: (entry: Record<string, unknown>) => object) => act(async () => {
    const value = JSON.stringify(designs().map((entry) => (entry.id === part ? { ...entry, ...change(entry as never) } : entry)));
    localStorage.setItem("layerling.projects", value);
    window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: value }));
  });
  const switchAway = async () => {
    await act(async () => launch({ files: [{ getFile: async () => new File([other.slice() as Uint8Array<ArrayBuffer>], "Other.lyl") }] }));
    await until(() => view().shapes.some((shape) => shape.id === "b"), "the other design");
    await pass(1500);
  };
  const homeOnly = () => act(async () => document.querySelector<HTMLButtonElement>(`button[aria-label="${t("editor.homeDashboard")}"]`)!.click());
  /** Back into Part with the tile that goes on with the latest design; another tab had it open last. */
  const goOn = async () => {
    await homeOnly();
    await until(() => !document.querySelector(".editor-stage.active"), "the start page");
    await pass(500);
    await act(async () => {
      for (const { id } of designs().filter((entry) => entry.id !== part)) localStorage.setItem(`layerling.deletedDesign.${id}`, String(Date.now()));
      const value = JSON.stringify(designs().filter((entry) => entry.id === part));
      localStorage.setItem("layerling.projects", value);
      window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: value }));
    });
    await pass(300);
    const tile = () => [...document.querySelectorAll<HTMLButtonElement>(".dashboard-action-tile")].find((entry) => entry.textContent?.includes(t("dashboard.continueWorkplane")));
    await until(tile, "the tile");
    await act(async () => tile()!.click());
    await until(() => document.querySelector(".editor-stage.active") && view().shapes.some((shape) => shape.id === "a"), "Part again");
    await pass(1500);
  };
  it("stopped as it is opened, and the upload comes through: what is changed then goes there as well", async () => {
    await openStartPage();
    await openCard();
    part = designs()[0].id;
    await width(25);
    await finish();
    localStorage.removeItem(key());
    await list(() => ({ sharedProject: undefined, sharedAt: Date.now() }));
    await pass(500);
    server.revision += 1;
    localStorage.setItem(key(), JSON.stringify({ tab: "other", base: { revision: etag(), bodies: "x", files: [], notes: [] }, copies: [[1, true]] }));
    await list(() => ({ sharedProject: { fileName: server.fileName, path: "", revision: etag() }, sharedAt: Date.now() + 1 }));
    await pass(500);
    let go = () => {};
    hold = new Promise((resolve) => { go = resolve; });
    await width(40);
    const before = server.uploads.length;
    await until(() => server.uploads.length > before, "the upload");
    await switchAway();
    await goOn();
    expect([here(), said().includes(t("status.serverSaveStopped"))]).toEqual(["a40 [] []", true]);
    go(); hold = null;
    await pass(3000);
    await width(50);
    await finish();
    await finish();
    expect([server.uploads, server.tried, said()]).toEqual([["a25 [] []", "a40 [] []", "a50 [] []"], 3, ""]);
  });
  it("nothing known of the file, and the upload comes through: one more for the change made since, no older one after it", async () => {
    await openStartPage();
    await openCard();
    part = designs()[0].id;
    localStorage.removeItem(key());
    await reload(`/?editor=1&project=${part}`);
    await pass(3000);
    let go = () => {};
    hold = new Promise((resolve) => { go = resolve; });
    await width(30);
    await until(() => server.uploads.length > 0, "the upload");
    await switchAway();
    await goOn();
    await width(31);
    await pass(3000);
    go(); hold = null;
    await pass(40000);
    expect([here(), server.uploads, server.tried]).toEqual(["a31 [] []", ["a30 [] []", "a31 [] []"], 2]);
  });
  it("nothing known of the file, and the upload fails: the change goes from the editor opened then", async () => {
    await openStartPage();
    await openCard();
    part = designs()[0].id;
    localStorage.removeItem(key());
    await reload(`/?editor=1&project=${part}`);
    await pass(3000);
    let go = () => {};
    let asked = 0;
    hold = new Promise((resolve) => { go = resolve; });
    server.refuse = () => { asked += 1; return offline(); };
    await width(30);
    await until(() => asked > 0, "the upload");
    await switchAway();
    go(); hold = null;
    await pass(200);
    await goOn();
    server.refuse = null;
    await pass(40000);
    expect([here(), server.uploads, asked]).toEqual(["a30 [] []", ["a30 [] []"], 1]);
  });
});

describe("Audit gp38-19: what is known of a server file with several editors of a design one after the other", () => {
  const none = { attachments: [], notes: [] };
  const ask = { owed: true, stopped: false, running: false, held: false };
  const start = async () => {
    const { serverDesignParts } = await import("@/lib/serverDesignParts");
    const parts = serverDesignParts();
    const open = (at: number) => parts.start({ at, mine: none, bodies: `v${at}` });
    return { parts, open };
  };

  it("an editor left before the last one says nothing about what the last one still owes", async () => {
    const { parts, open } = await start();
    const first = open(1);
    const second = open(1);
    expect(parts.mayGo({ ...ask, opening: second, gone: true })).toBe("now");
    expect(parts.mayGo({ ...ask, opening: first, gone: true })).toBe("no");
    parts.gaveUp(first);
    expect(parts.busy()).toBe(true);
    open(1);
    expect([parts.owes, parts.busy()]).toEqual([true, false]);
  });

  it.each([true, false])("three saves in a row, the next packed before the last answer: each goes over the file of the one before (first file known: %s)", async (known) => {
    const { parts, open } = await start();
    if (known) parts.opened(none, { revision: "r1", bodies: "v1", storedAt: 1, copyBodies: "v1" });
    const pack = (opening: ReturnType<typeof open>, bodies: string) => parts.packing(none, opening, bodies);
    const first = pack(open(1), "v2");
    const second = pack(open(2), "v3");
    expect(parts.savesOver("r1", first)).toBe("r1");
    parts.sent(first, "r2");
    expect(parts.savesOver("r2", second)).toBe("r2");
    const third = pack(open(3), "v4");
    parts.sent(second, "r3");
    expect(parts.savesOver("r3", third)).toBe("r3");
  });
});
