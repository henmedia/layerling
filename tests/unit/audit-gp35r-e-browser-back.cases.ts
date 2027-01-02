// The tests of audit-gp35r-e-browser-back.part1.test.ts to part3.test.ts, which share them out via partOfTests.ts.
import { act, createElement, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, vi } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 7, 13]);
import { t } from "@/lib/i18n";
import type { ProjectAttachment, WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/*
 * The browser's Back and Forward between the start page and an open design, and a server design whose working copy is
 * deleted while it opens (gp35r-E). As in audit-gp33-53-page-and-server-file.test.ts:
 * the real page with the real editor (its 3D view and its export window replaced), real packages, a server in memory and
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
  // As with a full storage: what is stored already is not written again, so only a draft still due shows that Back writes it.
  hasUnstoredSketchDrafts: () => true,
  deleteSketchDraft: async () => undefined,
}));
vi.mock("@/lib/lylProject", async (original) => {
  const real = await original<typeof import("@/lib/lylProject")>();
  return { ...real, forgetProjectPackingCaches: () => { seen.forgotten += 1; real.forgetProjectPackingCaches(); } };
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

import { writeBrowserBackLeaves } from "@/lib/browserBackGuard";
import Home from "@/app/page";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { LEGACY_PROJECT_SHAPES_MIGRATED_KEY } from "@/lib/storageMigration";
import { readDesignDescription } from "@/lib/designDescription";
import { DELETED_DESIGN_PREFIX, markDesignsDeleted } from "@/lib/designListStorage";
import { removeDesignStorage } from "@/lib/designStorageCleanup";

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
  /** What happens while the file is on its way to this browser. */
  hold: null as null | (() => void | Promise<void>),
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
    if (query.get("fileName")) await server.hold?.();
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
  if (headers.get("If-Match") !== `"${etag()}"`) return json({ error: "changed", currentRevision: etag() }, 412);
  const sent = (init.body as FormData).get("project") as Blob;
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
/** As `finish`, until it shows: a file is packed in real time, which a busy machine does not finish within the pause. */
async function finishUntil(ready: () => unknown) {
  await finish();
  for (let turn = 0; turn < 20 && !(await ready()); turn += 1) await pass(400);
}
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
  // In the unsplit file, test 1 called outside() so subsequent tests never started on a brand-new tab (history.length === 1).
  if (((globalThis as { testPart?: number }).testPart ?? 1) > 1) {
    window.history.pushState(null, "", "/outside");
    window.history.pushState(null, "", "/");
  }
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
  Object.assign(server, { bytes: new Uint8Array(), revision: 1, fileName: "Part.lyl", uploads: [], tried: 0, refuse: null, etag: true, hold: null });
  Object.assign(seen, { view: null, panel: null, refuses: false, refusesAfter: Infinity, holdWrites: null, waiting: 0, sketch: null, sketches: [], kept: [] });
  seen.stored.clear();
  await elsewhere(() => {});
});
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
});


/** A step in the browser's history, and what it brings about. */
async function go(step: number, ms = 1500) {
  await act(async () => {
    const moved = new Promise<void>((resolve) => window.addEventListener("popstate", () => resolve(), { once: true }));
    window.history.go(step);
    for (let turn = 0; turn < 200; turn += 1) {
      await vi.advanceTimersByTimeAsync(1);
      if (await Promise.race([moved.then(() => true), new Promise<false>((resolve) => realPause(() => resolve(false), 1))])) return;
    }
    throw new Error("no step in the history");
  });
  if (ms) await pass(ms);
}
const inEditor = () => Boolean(document.querySelector(".editor-stage.active"));
const address = () => `${window.location.pathname}${window.location.search}`;
/** An entry before layerling's own, so that leaving it can be seen. */
const outside = async () => {
  await act(async () => { window.history.pushState(null, "", "/outside"); window.history.pushState(null, "", "/"); });
  return window.history.length;
};
const press = (where: Element | Window = document.body) => act(async () => void where.dispatchEvent(new Event("pointerdown", { bubbles: true })));

describe("the browser's Back leads from a design to the start page (gp35r-E)", () => {
  it("what was changed in the last moment is stored, and Forward opens the design again", async () => {
    const length = await outside();
    await openStartPage();
    await openCard();
    const [{ id }] = designs();
    expect([address(), window.history.length]).toEqual([`/?editor=1&project=${id}`, length + 1]);
    await width(33);
    await go(-1);
    expect([inEditor(), address()]).toEqual([false, "/"]);
    expect(await storedCopy(id)).toBe("a33 [] []");
    await finish();
    expect(server.uploads).toEqual(["a33 [] []"]);
    await go(1, 0);
    await opened();
    expect([inEditor(), address(), here(), window.history.length]).toEqual([true, `/?editor=1&project=${id}`, "a33 [] []", length + 1]);
  });

  it("a new tab stays one a browser lets close itself for its first seconds, as an earlier tab may answer late", async () => {
    const real = performance.now.bind(performance);
    let since = real() - 2000;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => real() - since);
    Object.defineProperty(window.history, "length", { configurable: true, value: 1 });
    const added = vi.spyOn(window.history, "pushState");
    const press = () => act(async () => void document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true })));
    try {
      await openStartPage();
      since = real() - 2000;
      await openCard();
      // The last click in the design falls into these seconds: the start page is laid beneath when they are over.
      since = real() - 7500;
      await press();
      expect([inEditor(), added.mock.calls.length]).toEqual([true, 0]);
      await until(() => added.mock.calls.length > 0, "the start page beneath");
      await press();
      expect([address(), added.mock.calls.length]).toEqual([`/?editor=1&project=${designs()[0].id}`, 1]);
    } finally {
      added.mockRestore();
      clock.mockRestore();
      delete (window.history as { length?: number }).length;
    }
    await go(-1);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });

  it("neither Home and opening again, nor another name, nor a save adds an entry", async () => {
    const length = await outside();
    await openStartPage();
    for (let round = 0; round < 3; round += 1) {
      await openCard();
      await width(40 + round);
      await finish();
      await home();
      expect(address()).toBe("/");
    }
    expect(window.history.length).toBe(length + 1);
    await openCard();
    await go(-1);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });

  it("a value being typed is taken out of its field first, as by a click on Home", async () => {
    await openStartPage();
    await openCard();
    const field = document.createElement("input");
    document.querySelector(".editor-stage")!.appendChild(field);
    field.addEventListener("blur", () => view().onUpdateShape("a", { width: 44 }));
    field.focus();
    await go(-1);
    expect([inEditor(), await storedCopy(designs()[0].id)]).toEqual([false, "a44 [] []"]);
  });

  it("an open window keeps the design where it is, and its address", async () => {
    await openStartPage();
    await openCard();
    const there = address();
    const length = window.history.length;
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "true");
    document.body.appendChild(dialog);
    await go(-1);
    await pass(500);
    expect([inEditor(), address(), window.history.length]).toEqual([true, there, length]);
    dialog.remove();
    await go(-1);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });

  it("an open sketch keeps the design where it is, and its last lines are kept at once: pressed again, Back leaves the page", async () => {
    const { emptySketchProfile } = await import("@/lib/editorSketchCad");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
    await outside();
    await openStartPage();
    seen.sketch = { operation: "extrude", profile: { ...emptySketchProfile(), points: [{ id: "p", x: 1, z: 2 }] }, workplane: horizontalPlacementWorkplane(), editingId: null, turn: null, anchor: null, savedAt: 1 };
    await openCard();
    const there = address();
    await until(() => document.querySelector(".sketch-workspace, [class*=sketch]"), "the sketch");
    await pass(1500);
    // Its pause is over: nothing more is written by itself.
    seen.sketches.length = 0;
    await go(-1);
    await pass(100);
    expect([inEditor(), address(), seen.sketches.map((draft) => draft.profile.points.length)]).toEqual([true, there, [1]]);
  });

  it("Forward before the editor has left keeps the design in front", async () => {
    await openStartPage();
    await openCard();
    const there = address();
    let picture = (_: string) => {};
    (window as unknown as { layerlingCaptureCanvasAsync: () => Promise<string> }).layerlingCaptureCanvasAsync = () => new Promise((resolve) => { picture = resolve; });
    await go(-1, 100);
    await go(1, 0);
    await act(async () => picture(PICTURE));
    await pass(2000);
    expect([inEditor(), address()]).toEqual([true, there]);
    await go(-1);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });

  it("a design opened by its address gets the start page beneath it with the first click; a reload keeps it", async () => {
    await openStartPage();
    await openCard();
    const there = address();
    await finish();
    await act(async () => void window.history.pushState(null, "", "/outside"));
    await reload(there);
    await opened();
    const length = window.history.length;
    await press();
    expect([address(), window.history.length]).toEqual([there, length + 1]);
    await press();
    expect(window.history.length).toBe(length + 1);
    await go(-1);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });

  it("Back while the design is still being read", async () => {
    await openStartPage();
    await openCard();
    const there = address();
    const [{ id }] = designs();
    await finish();
    let read = () => {};
    seen.holdRead = { id, go: new Promise((resolve) => { read = resolve; }), asked: 0 };
    window.dispatchEvent(new Event("pagehide"));
    await act(async () => root?.unmount());
    host?.remove();
    seen.view = null;
    window.history.replaceState(window.history.state, "", there);
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => seen.holdRead!.asked > 0, "the reading");
    await go(-1);
    expect([inEditor(), address()]).toEqual([false, "/"]);
    read();
    seen.holdRead = null;
    await pass(2000);
    expect([inEditor(), Boolean(document.querySelector(".shared-project-card"))]).toEqual([false, true]);
    await go(1, 0);
    await opened();
    expect(here()).toBe("a20 [] []");
  });
});

describe("a server design whose working copy is deleted while it opens (gp35r-E)", () => {
  /** What the browser keeps beside designs, without the marks of the deleted ones: the ids it names. */
  const beside = () => [...new Set(Object.keys(localStorage).filter((key) => !key.startsWith(DELETED_DESIGN_PREFIX)).flatMap((key) => key.match(/project-[\w-]+/) ?? []))];
  async function openedOnce() {
    await elsewhere(() => {}, { description: "coaster" });
    await openStartPage();
    await openCard();
    const [{ id }] = designs();
    expect(readDesignDescription(id)).toBe("coaster");
    await finish();
    await home();
    return id;
  }
  /** Another tab deletes it: its mark, its content and what stood beside it. */
  const deleteElsewhere = (id: string) => {
    markDesignsDeleted([id]);
    removeDesignStorage([id]);
    seen.stored.delete(id);
  };

  it("before it is stored: the file opens as a design of its own, with what stands beside it, and keeps what is changed", async () => {
    const id = await openedOnce();
    server.hold = () => deleteElsewhere(id);
    await openCard();
    server.hold = null;
    const [now] = designs().filter((design) => design.sharedProject);
    expect(now?.id).not.toBe(id);
    expect([readDesignDescription(now.id), beside().includes(id), seen.stored.has(id), address()]).toEqual(["coaster", false, false, `/?editor=1&project=${now.id}`]);
    await width(35);
    await finishUntil(async () => server.uploads.length > 0 && (await storedCopy(now.id)) === "a35 [] []");
    expect([await storedCopy(now.id), server.uploads]).toEqual(["a35 [] []", ["a35 [] []"]]);
  });

  it("before it is stored, and it cannot be: nothing of it is left", async () => {
    const id = await openedOnce();
    server.hold = () => { deleteElsewhere(id); seen.refuses = true; };
    await clickCard();
    await until(() => !document.querySelector(".shared-project-card.is-opening"), "the end of the opening");
    await finishUntil(() => beside().length === 0);
    expect([inEditor(), beside(), [...seen.stored.keys()]]).toEqual([false, [], []]);
  });

  it.each([true, false])("by a tab of an older version, while what is here is read; the browser can store the design: %s", async (stores) => {
    const id = await openedOnce();
    await reload();
    await pass(1000);
    let release = () => {};
    seen.holdRead = { id, go: new Promise((resolve) => { release = resolve; }), asked: 0 };
    await clickCard();
    await until(() => seen.holdRead!.asked > 0, "the copy of here being read");
    // Without a mark, as those versions delete: this tab finds out by the content that is gone, a moment after the list.
    removeDesignStorage([id]);
    seen.stored.delete(id);
    const newValue = JSON.stringify(designs().filter((design) => design.id !== id));
    localStorage.setItem("layerling.projects", newValue);
    await act(async () => void window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue })));
    await pass(5000);
    expect(designs().some((design) => design.id === id)).toBe(false);
    seen.refuses = !stores;
    seen.holdRead = null;
    release();
    if (!stores) {
      await until(() => !document.querySelector(".shared-project-card.is-opening"), "the end of the opening");
      await finish();
      expect([inEditor(), beside(), [...seen.stored.keys()]]).toEqual([false, [], []]);
      return;
    }
    await opened();
    const [now] = designs().filter((design) => design.sharedProject);
    expect(now?.id).not.toBe(id);
    expect([readDesignDescription(now.id), beside().includes(id), seen.stored.has(id)]).toEqual(["coaster", false, false]);
  });

  it("while it is being stored: the same, and nothing is stored under the deleted one", async () => {
    const id = await openedOnce();
    let release = () => {};
    server.hold = () => { seen.waiting = 0; seen.holdWrites = new Promise((resolve) => { release = resolve; }); };
    await clickCard();
    await until(() => seen.holdWrites && seen.waiting > 0, "the write");
    deleteElsewhere(id);
    server.hold = null;
    seen.holdWrites = null;
    release();
    await opened();
    const [now] = designs().filter((design) => design.sharedProject);
    expect(now?.id).not.toBe(id);
    expect([readDesignDescription(now.id), beside().includes(id), seen.stored.has(id)]).toEqual(["coaster", false, false]);
    await width(36);
    await finish();
    expect([await storedCopy(now.id), server.uploads]).toEqual(["a36 [] []", ["a36 [] []"]]);
  });
});

describe("a Back that came with the middle button is not a Back", () => {
  /** The middle button as a mouse reports it; `buttons` 4 while it is held. */
  const middle = (kind: "pointerdown" | "pointermove" | "pointerup", buttons: number, button = kind === "pointermove" ? -1 : 1) => (
    act(async () => void document.body.dispatchEvent(new MouseEvent(kind, { button, buttons, bubbles: true })))
  );
  const sidePress = (button: number) => {
    const event = new MouseEvent("mouseup", { button, bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    return event.defaultPrevented;
  };
  let clock: ReturnType<typeof vi.spyOn> | null = null;
  let later = 0;
  beforeEach(() => {
    const real = performance.now.bind(performance);
    later = 0;
    clock = vi.spyOn(performance, "now").mockImplementation(() => real() + later);
  });
  afterEach(() => clock?.mockRestore());

  it("held: the design stays, with its address and the same entries; long after the release Back leads out", async () => {
    await openStartPage();
    await openCard();
    const there = address();
    const length = window.history.length;
    await middle("pointerdown", 4);
    later += 5000;
    expect(sidePress(3)).toBe(true);
    await go(-1);
    await pass(500);
    expect([inEditor(), address(), window.history.length]).toEqual([true, there, length]);
    await middle("pointerup", 0);
    await go(-1);
    await pass(500);
    expect([inEditor(), address()]).toEqual([true, there]);
    later += 1000;
    expect(sidePress(3)).toBe(false);
    await go(-1);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });

  it("pressed while another button is down, and a release outside the window that was never heard", async () => {
    await openStartPage();
    await openCard();
    const there = address();
    await middle("pointermove", 5);
    await go(-1);
    await pass(500);
    expect([inEditor(), address()]).toEqual([true, there]);
    await middle("pointermove", 0);
    later += 1000;
    await go(-1);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });

  it("a release that is never heard: leaving the window or losing the pointer lets the button go", async () => {
    await openStartPage();
    await openCard();
    await middle("pointerdown", 4);
    await act(async () => void document.documentElement.dispatchEvent(new MouseEvent("pointerleave", { relatedTarget: null })));
    later += 1000;
    expect(sidePress(3)).toBe(false);
    await middle("pointerdown", 4);
    await act(async () => void document.body.dispatchEvent(new MouseEvent("lostpointercapture", { bubbles: true })));
    later += 1000;
    await go(-1);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });

  it("switched off in the settings, Back waits while a design is still being read", async () => {
    await openStartPage();
    await openCard();
    const there = address();
    const [{ id }] = designs();
    await finish();
    writeBrowserBackLeaves(false);
    let read = () => {};
    seen.holdRead = { id, go: new Promise((resolve) => { read = resolve; }), asked: 0 };
    window.dispatchEvent(new Event("pagehide"));
    await act(async () => root?.unmount());
    host?.remove();
    seen.view = null;
    window.history.replaceState(null, "", there);
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => root!.render(createElement(Home)));
    await until(() => seen.holdRead!.asked > 0, "the read of the design");
    await press();
    await go(-1);
    await pass(500);
    expect(address()).toBe(there);
    await act(async () => read());
    seen.holdRead = null;
    await opened();
    expect([inEditor(), address()]).toEqual([true, there]);
  });

  it("switched off in the settings, Back stays in an open design at once; on again, it leads out", async () => {
    await openStartPage();
    await openCard();
    const there = address();
    expect(sidePress(3)).toBe(false);
    writeBrowserBackLeaves(false);
    expect([sidePress(3), sidePress(4), sidePress(1)]).toEqual([true, true, false]);
    for (let turn = 0; turn < 2; turn += 1) {
      await go(-1);
      await pass(500);
      expect([inEditor(), address()]).toEqual([true, there]);
    }
    writeBrowserBackLeaves(true);
    await go(-1);
    expect([inEditor(), address()]).toEqual([false, "/"]);
    // On the start page the side buttons are the browser's own.
    writeBrowserBackLeaves(false);
    expect(sidePress(3)).toBe(false);
  });

  it("an open sketch keeps its last lines when the step is taken back", async () => {
    const { emptySketchProfile } = await import("@/lib/editorSketchCad");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
    await openStartPage();
    seen.sketch = { operation: "extrude", profile: { ...emptySketchProfile(), points: [{ id: "p", x: 1, z: 2 }] }, workplane: horizontalPlacementWorkplane(), editingId: null, turn: null, anchor: null, savedAt: 1 };
    await openCard();
    await until(() => document.querySelector(".sketch-workspace, [class*=sketch]"), "the sketch");
    await pass(1500);
    seen.sketches.length = 0;
    await middle("pointerdown", 4);
    await go(-1);
    await pass(100);
    expect([inEditor(), seen.sketches.map((draft) => draft.profile.points.length)]).toEqual([true, [1]]);
  });
});
