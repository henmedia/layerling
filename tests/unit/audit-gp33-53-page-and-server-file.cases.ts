// The tests of audit-gp33-53-page-and-server-file.part1 to part8.test.ts, which share them out (partOfTests.ts) and set the jsdom environment.
import { act, createElement, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, vi } from "vitest";
import { t } from "@/lib/i18n";
import { itOfPart } from "./partOfTests";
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
import { shownVersion } from "@/lib/shownVersion.mjs";

const PICTURE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const realPause = globalThis.setTimeout;
const saved = { fetch: globalThis.fetch, matchMedia: window.matchMedia };
let root: Root | null = null;
let host: HTMLElement | null = null;
const it = itOfPart([1, 22, 33, 48, 75, 83, 91, 97]);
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

/** The version of here that was kept as a design of its own, as its name and what is stored of it. */
const keptVersions = async () => Promise.all(designs().filter((design) => !design.sharedProject && design.name !== "Local").map(async (design) => `${design.name}: ${await storedCopy(design.id)}`));
const COPY = t("dashboard.copyOf", { name: "Part" });

describe("Audit gp33-53: bodies that never reached the server, the editor still there", () => {
  it("a change that is sent: one upload, and opening the card again changes and sends nothing", async () => {
    await openStartPage();
    await openCard();
    expect(here()).toBe("a20 [] []");
    await width(30);
    await finish();
    expect(server.uploads, said()).toEqual(["a30 [] []"]);
    await home();
    await openCard();
    await finish();
    expect([here(), server.uploads.length, designs().length]).toEqual(["a30 [] []", 1, 1]);
  });

  it("the upload failed and nobody else changed the file: what is here stays and goes", async () => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    await home();
    expect(server.uploads).toEqual([]);
    await openCard();
    expect(here()).toBe("a30 [] []");
    server.refuse = null;
    await finish();
    expect([here(), server.uploads, await keptVersions(), await storedCopy(designs()[0].id)]).toEqual(["a30 [] []", ["a30 [] []"], [], "a30 [] []"]);
  });

  it("the other computer added a note only: the bodies of here stay, with its note, and go", async () => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    await home();
    await elsewhere((held) => { held.notes.push(note("theirs")); });
    server.refuse = null;
    await openCard();
    expect(here()).toBe("a30 [theirs] []");
    await finish();
    expect([server.uploads, await onServer(), await keptVersions()]).toEqual([["a30 [theirs] []"], "a30 [theirs] []", []]);
  });

  it("the other computer changed the bodies as well: its design is open, the one of here is kept beside it, said in the editor", async () => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    await home();
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; held.notes.push(note("theirs")); });
    server.refuse = null;
    await openCard();
    expect([here(), said().includes(t("notice.ownVersionKept", { name: "Part", copy: COPY }))]).toEqual(["a50 [theirs] []", true]);
    await finish();
    expect([server.uploads, await onServer(), await keptVersions()]).toEqual([[], "a50 [theirs] []", [`${COPY}: a30 [] []`]]);
    // Opened again: nothing more of it.
    await home();
    await openCard();
    await finish();
    expect([server.uploads.length, (await keptVersions()).length]).toEqual([0, 1]);
  });

  it("nothing changed here: the other computer's bodies come in, without another design", async () => {
    await openStartPage();
    await openCard();
    await home();
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; });
    await openCard();
    await finish();
    expect([here(), server.uploads, await keptVersions()]).toEqual(["a50 [] []", [], []]);
  });

  it("the server names no revision: the file is compared by what it holds", async () => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    await home();
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; });
    server.etag = false;
    await openCard();
    expect([here(), (await keptVersions())]).toEqual(["a50 [] []", [`${COPY}: a30 [] []`]]);
  });

  it("the version of here cannot be stored: nothing is taken over, and it says so", async () => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    await home();
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; });
    seen.refuses = true;
    await act(async () => document.querySelector<HTMLButtonElement>(".shared-project-card .project-card-open")!.click());
    await until(() => !document.querySelector(".shared-project-card.is-opening"), "the answer");
    await pass(5000);
    expect([document.querySelector(".editor-stage.active"), designs().length]).toEqual([null, 1]);
    seen.refuses = false;
    expect(await storedCopy(designs()[0].id)).toBe("a30 [] []");
  });

  it("the version of here is stored, the file's state then not: nothing of either is left, and trying again keeps one", async () => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    await home();
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; }, { drawingInfo: { number: "N9", revision: "" } });
    seen.refusesAfter = 1;
    await act(async () => document.querySelector<HTMLButtonElement>(".shared-project-card .project-card-open")!.click());
    await until(() => !document.querySelector(".shared-project-card.is-opening"), "the answer");
    await pass(5000);
    const { readDesignDrawingInfo } = await import("@/lib/drawingInfo");
    const [design] = designs();
    expect([document.querySelector(".editor-stage.active"), designs().length, [...seen.stored.keys()], await storedCopy(design.id), readDesignDrawingInfo(design.id)?.number ?? ""]).toEqual([null, 1, [design.id], "a30 [] []", ""]);
    seen.refusesAfter = Infinity;
    await openCard();
    await finish();
    expect([here(), await keptVersions(), readDesignDrawingInfo(design.id)?.number]).toEqual(["a50 [] []", [`${COPY}: a30 [] []`], "N9"]);
  });

  it("changed until the editor takes the file's bodies, and the version of here cannot be stored: it says that, and the version stays in the page", async () => {
    await openStartPage();
    await openCard();
    await home();
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; });
    server.refuse = offline;
    const drag = (active: boolean) => act(async () => (view() as unknown as { onInteractionActiveChange: (active: boolean) => void }).onInteractionActiveChange(active));
    await drag(true);
    await openCard();
    await width(30);
    seen.refuses = true;
    await drag(false);
    await pass(3000);
    expect([said().includes(t("notice.projectShapesSaveFailed")), said().includes(t("notice.ownVersionKept", { name: "Part", copy: COPY }))]).toEqual([true, false]);
    seen.refuses = false;
    await finish();
    expect([here(), designs().filter((entry) => !entry.sharedProject).length]).toEqual(["a50 [] []", 1]);
  });

  it("changed once more until the editor takes the file's bodies: the version kept has what stood beside it then", async () => {
    await openStartPage();
    await openCard();
    const { readDesignDrawingInfo, writeDesignDrawingInfo } = await import("@/lib/drawingInfo");
    const [design] = designs();
    writeDesignDrawingInfo(design.id, { number: "N1", revision: "" });
    await home();
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; }, { drawingInfo: { number: "", revision: "B" } });
    server.refuse = offline;
    // Nothing is unsent as the page asks; what waits for a drag to end is changed until then.
    await act(async () => (view() as unknown as { onInteractionActiveChange: (active: boolean) => void }).onInteractionActiveChange(true));
    await openCard();
    await width(30);
    await act(async () => (view() as unknown as { onInteractionActiveChange: (active: boolean) => void }).onInteractionActiveChange(false));
    await finish();
    const [copy] = designs().filter((entry) => !entry.sharedProject);
    expect([here(), await keptVersions(), readDesignDrawingInfo(copy.id), readDesignDrawingInfo(design.id)]).toEqual([
      "a50 [] []", [`${COPY}: a30 [] []`], { number: "N1", revision: "" }, { number: "N1", revision: "B" },
    ]);
  });
});

describe("Audit gp33-53: a design no editor has open any more", () => {
  /** Changed here, not sent, and the page loaded again. */
  async function unsentAndReloaded(change: () => Promise<void> = () => width(30)) {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await change();
    await finish();
    await reload();
    server.refuse = null;
  }

  it("nobody else changed the file: what is here stays and goes", async () => {
    await unsentAndReloaded();
    await openCard();
    expect(here()).toBe("a30 [] []");
    await finish();
    expect([server.uploads, await keptVersions(), designs().length]).toEqual([["a30 [] []"], [], 1]);
  });

  it("another computer added a note: both", async () => {
    await unsentAndReloaded();
    await elsewhere((held) => { held.notes.push(note("theirs")); });
    await openCard();
    expect(here()).toBe("a30 [theirs] []");
    await finish();
    expect([server.uploads, await onServer(), await keptVersions()]).toEqual([["a30 [theirs] []"], "a30 [theirs] []", []]);
  });

  it("another computer changed the bodies: its design, and the one of here beside it", async () => {
    await unsentAndReloaded();
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; });
    await openCard();
    expect([here(), said().includes(t("notice.ownVersionKept", { name: "Part", copy: COPY }))]).toEqual(["a50 [] []", true]);
    await finish();
    expect([server.uploads, await keptVersions()]).toEqual([[], [`${COPY}: a30 [] []`]]);
  });

  it("a note typed here that never went stays beside the other computer's bodies", async () => {
    server.bytes = new Uint8Array();
    await elsewhere((held) => { held.notes.push(note("n")); });
    await unsentAndReloaded(() => act(async () => view().onNoteUpdate("n", { text: "mine" })));
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; });
    await openCard();
    expect(here()).toBe("a50 [mine] []");
    await finish();
    expect([server.uploads, await keptVersions()]).toEqual([["a50 [mine] []"], []]);
  });

  it("everything was sent before: the server's state as it always was, twice, without an upload or another design", async () => {
    await openStartPage();
    await openCard();
    await width(30);
    await finish();
    await reload();
    await openCard();
    await finish();
    await reload();
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; });
    await openCard();
    await finish();
    expect([here(), server.uploads, await keptVersions()]).toEqual(["a50 [] []", ["a30 [] []"], []]);
  });

  it("the file was renamed before the page was loaded again: still known", async () => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    const [design] = designs();
    // As the page leaves it behind when the rename went through.
    server.fileName = "Other.lyl";
    server.revision += 1;
    await act(async () => root!.unmount());
    const { serverDesignParts } = await import("@/lib/serverDesignParts");
    serverDesignParts(design.id).followed("r2", etag());
    localStorage.setItem("layerling.projects", JSON.stringify([{ ...design, name: "Other", sharedProject: { fileName: "Other.lyl", revision: etag(), path: "" } }]));
    await reload();
    server.refuse = null;
    await openCard();
    await finish();
    expect([here(), server.uploads]).toEqual(["a30 [] []", ["a30 [] []"]]);
  });

  it("another design was opened meanwhile, in the same page: what is here stays and goes once", async () => {
    localStorage.setItem("layerling.projects", JSON.stringify([{ id: "local", name: "Local", createdAt: 1, updatedAt: 1, revision: 1, shapes: 0, accent: "amber" }]));
    await openStartPage();
    await tab("dashboard.tabServer");
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    await home();
    await tab("dashboard.tabBrowser");
    await act(async () => document.querySelector<HTMLButtonElement>(".project-card:not(.shared-project-card) .project-card-open")!.click());
    await pass(3000);
    expect(here()).toBe(" [] []");
    await act(async () => document.querySelector<HTMLButtonElement>(`button[aria-label="${t("editor.homeDashboard")}"]`)!.click());
    await pass(500);
    await tab("dashboard.tabServer");
    await openCard();
    expect(here()).toBe("a30 [] []");
    server.refuse = null;
    await width(31);
    await pass(120000);
    expect([here(), server.uploads]).toEqual(["a31 [] []", ["a31 [] []"]]);
  });

  it("nothing is known of the file, as after the update: the server's state, as before", async () => {
    await unsentAndReloaded();
    for (const key of Object.keys(localStorage)) if (key.startsWith("layerling.serverBase.")) localStorage.removeItem(key);
    await openCard();
    await finish();
    expect([here(), server.uploads, await keptVersions()]).toEqual(["a20 [] []", [], []]);
  });

  it("another tab sends it itself: the server's state, and the one of here beside it", async () => {
    await unsentAndReloaded();
    const [design] = designs();
    const key = `layerling.serverBase.${design.id}`;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), tab: "other" }));
    const channel = new BroadcastChannel("layerling-server-designs");
    channel.onmessage = ({ data }) => { if (data.kind === "ask") channel.postMessage({ kind: "open", projectId: data.projectId, tab: "other" }); };
    await openCard();
    await finish();
    channel.close();
    expect([here(), server.uploads, await keptVersions()]).toEqual(["a20 [] []", [], [`${COPY}: a30 [] []`]]);
  });

  it("asked by another tab, this one has it only while something of it is unsent", async () => {
    await openStartPage();
    await openCard();
    const [design] = designs();
    let answers = 0;
    const channel = new BroadcastChannel("layerling-server-designs");
    channel.onmessage = ({ data }) => { if (data.kind === "open") answers += 1; };
    const ask = async () => {
      channel.postMessage({ kind: "ask", projectId: design.id, tab: "other" });
      await pass(300);
      return answers;
    };
    expect(await ask()).toBe(0);
    server.refuse = offline;
    await width(30);
    await finish();
    expect(await ask()).toBe(1);
    // The editor is gone and goes on trying.
    await act(async () => root!.unmount());
    channel.close();
  });

  it("both together hold too much: nothing goes, whatever is changed, until the card is opened and they fit", async () => {
    const { NOTE_COUNT_LIMIT } = await import("@/lib/workplaneNotes");
    server.bytes = new Uint8Array();
    await elsewhere((held) => { held.notes.push(note("n")); });
    await unsentAndReloaded(() => act(async () => view().onNoteUpdate("n", { text: "mine" })));
    await elsewhere((held) => { held.notes.splice(0, 1, ...Array.from({ length: NOTE_COUNT_LIMIT }, (_, index) => note(`t${index}`))); });
    await openCard();
    expect(said()).toContain(t("status.serverSaveStopped"));
    // Not left to the server's refusal: none is sent from here.
    const before = server.tried;
    await width(31);
    await finish();
    await home();
    expect(server.tried - before).toBe(0);
    expect([server.uploads.length, (await unpack(server.bytes)).notes.length]).toEqual([0, NOTE_COUNT_LIMIT]);
    // Loaded again on the editor's address: it says so there too, also where every effect runs twice, as while developing.
    for (const strict of [false, true]) {
      await reload(`/?editor=1&project=${designs()[0].id}`, strict);
      await pass(6000);
      expect([strict, said().includes(t("status.serverSaveStopped")), server.tried - before]).toEqual([strict, true, 0]);
    }
    // Another language clears what stands there; this is still so, and is said in that one.
    const { setLanguage } = await import("@/lib/i18n");
    try {
      await act(async () => setLanguage("de"));
      await pass(2000);
      expect([t("status.serverSaveStopped").startsWith("Automatisches"), said().includes(t("status.serverSaveStopped"))]).toEqual([true, true]);
    } finally {
      await act(async () => setLanguage("en"));
    }
    await reload();
    await elsewhere((held) => { held.notes.length = 3; });
    await openCard();
    await finish();
    expect(await onServer()).toBe("a31 [mine,t0,t1,t2] []");
  });

  it("both together hold too much and the browser's small storage is full: nothing goes all the same", async () => {
    const { NOTE_COUNT_LIMIT } = await import("@/lib/workplaneNotes");
    await elsewhere((held) => { held.notes.push(note("n")); });
    await unsentAndReloaded(() => act(async () => view().onNoteUpdate("n", { text: "mine" })));
    await elsewhere((held) => { held.notes.splice(0, 1, ...Array.from({ length: NOTE_COUNT_LIMIT }, (_, index) => note(`t${index}`))); });
    const before = server.tried;
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    try {
      await openCard();
      await finish();
      expect([server.tried - before, said().includes(t("status.serverSaveStopped"))]).toEqual([0, true]);
    } finally {
      full.mockRestore();
    }
  });

  /**
   * What another tab writes: the copy, the record that names it, the list. `sent`: it is on the server as well. `listed`:
   * false where that tab went before it wrote the list. `noted`: false for a tab of 1.212.0, which knows no record.
   */
  async function otherTabStores(change: (held: Held) => void, sent = false, listed = true, noted = true) {
    const design = designs().find((entry) => entry.sharedProject)!;
    const [bytes, revision] = [server.bytes, server.revision];
    await elsewhere(change);
    // Newer than what is stored, as a tab claims it, also where that is ahead of the clock.
    const at = Math.max(Date.now(), seen.stored.get(design.id)!.revision, (design as unknown as { revision?: number }).revision ?? 0) + 1000;
    seen.stored.set(design.id, { ...seen.stored.get(design.id)!, id: design.id, revision: at, lylPackage: server.bytes });
    const key = `layerling.serverBase.${design.id}`;
    let kept = JSON.parse(localStorage.getItem(key) ?? "null");
    if (sent) {
      const { serverDesignParts, designPartsOf } = await import("@/lib/serverDesignParts");
      const { canonicalShapeList, projectShapesFingerprint } = await import("@/lib/editorHistory");
      const there = await unpack(server.bytes);
      const bodies = projectShapesFingerprint(canonicalShapeList(there.shapes));
      serverDesignParts(design.id).opened(designPartsOf(there), { revision: etag(), bodies, copyBodies: bodies, storedAt: at });
      kept = JSON.parse(localStorage.getItem(key)!);
    } else Object.assign(server, { bytes, revision });
    if (noted) localStorage.setItem(key, JSON.stringify({ ...kept, tab: "other", copies: [[at, sent]] }));
    if (!listed) return;
    const list = JSON.stringify(designs().map((entry) => (entry.id === design.id ? { ...entry, revision: at, updatedAt: at, sharedProject: { ...entry.sharedProject, revision: etag() } } : entry)));
    localStorage.setItem("layerling.projects", list);
    await act(async () => void window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: list })));
    await pass(1000);
  }
  /** Another tab answers that it has the design and will send it, where it believes that. */
  function otherTabSends(busy = () => true) {
    const channel = new BroadcastChannel("layerling-server-designs");
    const answers = { asked: 0, close: () => channel.close() };
    channel.onmessage = ({ data }) => {
      if (data.kind !== "ask" || !busy()) return;
      answers.asked += 1;
      channel.postMessage({ kind: "open", projectId: data.projectId, tab: "other" });
    };
    return answers;
  }
  const dragged = (active: boolean) => act(async () => (view() as unknown as { onInteractionActiveChange: (active: boolean) => void }).onInteractionActiveChange(active));

  it("another tab stored a note on the same bodies, and the card is opened here: the note is kept beside the file's", async () => {
    await openStartPage();
    await openCard();
    await otherTabStores((held) => { held.notes.push(note("theirs")); });
    await home();
    await openCard();
    await finish();
    const [design] = designs().filter((entry) => entry.sharedProject);
    // In the design or beside it, but somewhere.
    expect([here(), await storedCopy(design.id), await keptVersions()].join(" ")).toContain("theirs");
    expect(server.uploads.every((entry) => entry.startsWith("a20"))).toBe(true);
  });

  it("another tab stored a change and was gone before the list said so, and the card is opened here: that change is kept", async () => {
    await openStartPage();
    await openCard();
    await otherTabStores((held) => { held.shapes[0] = { ...held.shapes[0], width: 40 }; }, false, false);
    await home();
    await openCard();
    await finish();
    expect([await onServer(), ...await keptVersions()]).toEqual(["a20 [] []", `${COPY}: a40 [] []`]);
  });

  it("another tab's note is in the file already, with one more: no copy is kept", async () => {
    await openStartPage();
    await openCard();
    await otherTabStores((held) => { held.notes.push(note("n1")); });
    await elsewhere((held) => { held.notes.push(note("n1"), note("n2")); });
    await home();
    await openCard();
    await finish();
    expect([here(), server.uploads, await keptVersions()]).toEqual(["a20 [n1,n2] []", [], []]);
  });

  it("opened here while another tab was sending, that one stores more during a drag here, and the card is opened: the newer one is kept", async () => {
    await unsentAndReloaded();
    const [design] = designs();
    const key = `layerling.serverBase.${design.id}`;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), tab: "other" }));
    const channel = new BroadcastChannel("layerling-server-designs");
    channel.onmessage = ({ data }) => { if (data.kind === "ask") channel.postMessage({ kind: "open", projectId: data.projectId, tab: "other" }); };
    await reload(`/?editor=1&project=${design.id}`);
    await pass(2000);
    channel.close();
    expect(here()).toBe("a30 [] []");
    await dragged(true);
    await otherTabStores((held) => { held.shapes[0] = { ...held.shapes[0], width: 40 }; });
    await home();
    await openCard();
    await dragged(false);
    await finish();
    expect([await onServer(), ...await keptVersions()].join(" ")).toContain("a40");
  });

  const moved = (held: Held) => { held.shapes[0] = { ...held.shapes[0], width: 30 }; };
  type Other = ReturnType<typeof import("@/lib/serverDesignParts").serverDesignParts>;
  const owed = { owed: true, stopped: false, opening: null, running: true, held: false, gone: true };
  it.each<[string, (held: Held) => void, string, (other: Other, holds: NonNullable<Other["holds"]>) => void]>([
    ["it will", (held) => { moved(held); held.notes.push(note("n1")); }, "a30 [n1] []", (other, holds) => { other.holds = holds; }],
    ["only a note", (held) => { held.notes.push(note("n1")); }, "a20 [n1] []", (other, holds) => { other.holds = holds; }],
    ["the server refused its save, it never will", moved, "a30 [] []", (other, holds) => { other.holds = holds; other.gaveUp(); }],
    ["it was offline and waits minutes", moved, "a30 [] []", (other, holds) => { other.holds = holds; other.begin()(); }],
    ["it means something else, of an editor closed there", moved, "a30 [] []", (other) => { other.mayGo({ ...owed, opening: other.start() }); }],
  ])("this tab only shows what another one stored, that one says it will send (%s), and the card of the unchanged file is opened here: it stays, and goes up in any case", async (_, change, shown, puts) => {
    await openStartPage();
    await openCard();
    if (shown.startsWith("a20")) await otherTabStores(moved);
    await otherTabStores(change);
    expect(here()).toBe(shown);
    await home();
    const { serverDesignParts } = await import("@/lib/serverDesignParts");
    const other = serverDesignParts("other", null);
    other.opened({ attachments: [], notes: [] }, { revision: "r1", bodies: "x", copyBodies: "x", storedAt: 1 });
    puts(other, () => ({ shapes: [], history: [], historyIndex: 0, bodies: "y" }) as never);
    expect(other.busy()).toBe(true);
    const answers = otherTabSends(() => other.busy());
    await openCard();
    await finish();
    answers.close();
    const [design] = designs();
    expect([here(), await storedCopy(design.id), server.uploads, await onServer(), await keptVersions()]).toEqual([shown, shown, [shown], shown, []]);
  });

  it.each([
    ["the bodies", "a30 [] []", moved],
    ["a note", "a20 [n1] []", (held: Held) => { held.notes.push(note("n1")); }],
  ])("this tab shows what another one stored, that one has just stored the same once more, and the card of the unchanged file is opened here: it goes up, without a copy (%s)", async (_, shown, change) => {
    await openStartPage();
    await openCard();
    if (shown.startsWith("a20")) await otherTabStores(moved);
    await otherTabStores(change);
    expect(here()).toBe(shown);
    await otherTabStores(change, false, false);
    await home();
    const answers = otherTabSends();
    await openCard();
    await finish();
    answers.close();
    expect([here(), server.uploads, await keptVersions()]).toEqual([shown, [shown], []]);
  });

  it("the same, but the file was changed on another computer: one copy", async () => {
    await openStartPage();
    await openCard();
    await otherTabStores(moved);
    await otherTabStores(moved, false, false);
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; });
    await home();
    await openCard();
    await finish();
    expect([here(), server.uploads, await keptVersions()]).toEqual(["a50 [] []", [], [`${COPY}: a30 [] []`]]);
  });

  /** As after `unsentAndReloaded`, but the change is one of another tab, which has the design open. */
  async function unsentInOtherTab() {
    await unsentAndReloaded();
    const key = `layerling.serverBase.${designs()[0].id}`;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), tab: "other" }));
  }

  it("the card is opened while another tab is sending: its save is waited for, and nothing is kept twice", async () => {
    await unsentInOtherTab();
    let busy = true;
    const answers = otherTabSends(() => busy);
    await clickCard();
    await pass(2500);
    await otherTabStores((held) => { held.shapes[0] = { ...held.shapes[0], width: 30 }; }, true);
    busy = false;
    await opened();
    await finish();
    answers.close();
    expect([here(), await onServer(), server.uploads, await keptVersions()]).toEqual(["a30 [] []", "a30 [] []", [], []]);
  });

  it("the browser opens no channel to other tabs: the card waits for no answer, and the change is kept", async () => {
    await unsentInOtherTab();
    vi.stubGlobal("BroadcastChannel", class { constructor() { throw new DOMException("not here", "SecurityError"); } });
    try {
      const since = Date.now();
      await clickCard();
      await until(() => document.querySelector(".editor-stage.active") && !document.querySelector(".shared-project-card.is-opening") && seen.view, "the editor");
      expect(Date.now() - since).toBeLessThan(6000);
      await finish();
      expect([here(), server.uploads, await keptVersions()].join(" ")).toContain("a30");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("the same, but that tab is closed before it sends: the change stays and goes up from here", async () => {
    await unsentInOtherTab();
    let busy = true;
    const answers = otherTabSends(() => busy);
    await clickCard();
    await pass(2500);
    busy = false;
    await opened();
    await finish();
    answers.close();
    expect([here(), server.uploads, await keptVersions()]).toEqual(["a30 [] []", ["a30 [] []"], []]);
  });

  it("the same after a refusal at a limit: the card is opened, and saving goes on", async () => {
    await openStartPage();
    await openCard();
    const key = `layerling.serverBase.${designs()[0].id}`;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), refused: true }));
    await otherTabStores((held) => { held.shapes[0] = { ...held.shapes[0], width: 30 }; });
    await home();
    const answers = otherTabSends();
    await openCard();
    await finish();
    answers.close();
    await width(60);
    await finish();
    expect([server.uploads, await keptVersions()]).toEqual([["a30 [] []", "a60 [] []"], []]);
  });

  it("the same, but the file was changed on another computer: that one counts, and the change is kept beside it", async () => {
    await openStartPage();
    await openCard();
    await otherTabStores((held) => { held.shapes[0] = { ...held.shapes[0], width: 30 }; });
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; });
    await home();
    const answers = otherTabSends();
    await openCard();
    await finish();
    answers.close();
    expect([here(), server.uploads, await keptVersions(), said()]).toEqual(["a50 [] []", [], [`${COPY}: a30 [] []`], expect.stringContaining(COPY)]);
  });

  it("this tab shows what another one stored, that one stores more while a drag is held here, and the card is opened: the newer one is kept", async () => {
    await openStartPage();
    await openCard();
    await otherTabStores((held) => { held.shapes[0] = { ...held.shapes[0], width: 30 }; });
    await dragged(true);
    await otherTabStores((held) => { held.shapes[0] = { ...held.shapes[0], width: 40 }; });
    expect(here()).toBe("a30 [] []");
    await home();
    await openCard();
    await dragged(false);
    await finish();
    expect([await onServer(), ...await keptVersions()].join(" ")).toContain("a40");
  });

  it.each([false, true])("opened here with the saving stopped, and in another tab from the server: this one saves again once it shows that (a drag held meanwhile: %s)", async (held) => {
    await unsentAndReloaded();
    const key = `layerling.serverBase.${designs()[0].id}`;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), copies: [] }));
    await reload(`/?editor=1&project=${designs()[0].id}`);
    await pass(3000);
    expect([here(), said().includes(t("status.serverSaveStopped"))]).toEqual(["a30 [] []", true]);
    if (held) await dragged(true);
    await otherTabStores((there) => { there.shapes[0] = { ...there.shapes[0], width: 50 }; }, true);
    await width(60);
    if (held) await dragged(false);
    await finish();
    // Dragged from what was here before: it does not go over the other tab's.
    expect(server.uploads).toEqual(held ? [] : ["a60 [] []"]);
  });

  const widened = (value: number) => (held: Held) => { held.shapes[0] = { ...held.shapes[0], width: value }; };
  const unsavedCopyNamePattern = new RegExp(
    t("notice.unsavedCopyName", { name: "Part", time: "__TIME__" })
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace("__TIME__", "[^)]+"),
  );
  const unsavedCopyEntry = (state: string) => expect.stringMatching(
    new RegExp(`^${unsavedCopyNamePattern.source}: ${state.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
  );
  const cards = () => [...document.querySelectorAll(".project-card:not(.shared-project-card)")].map((card) => card.textContent ?? "");
  /** Opened here and changed without a server, while the browser's database takes nothing. */
  async function changedAndRefused() {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    seen.refuses = true;
    await width(30);
    await finish();
  }

  it.each([["", true], [", which is one of 1.212.0", false]])("the storage took nothing of a change made here, then another tab%s stores its own: both stay", async (_, noted) => {
    await changedAndRefused();
    seen.refuses = false;
    await otherTabStores(widened(40), false, true, noted);
    await pass(3000);
    expect([here(), await keptVersions(), said()]).toEqual(["a40 [] []", [unsavedCopyEntry("a30 [] []")], expect.stringMatching(unsavedCopyNamePattern)]);
    const leaving = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(false);
    // Told of it once more, nothing is kept twice.
    await otherTabStores(widened(41), false, true, noted);
    await pass(3000);
    expect([here(), await keptVersions()]).toEqual(["a41 [] []", [unsavedCopyEntry("a30 [] []")]]);
  });

  it("the same with a storage that stays full: it stays in the page, and the browser asks before that is closed", async () => {
    await changedAndRefused();
    await otherTabStores(widened(40));
    await pass(3000);
    expect(here()).toBe("a40 [] []");
    const leaving = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);
    seen.refuses = false;
    server.refuse = null;
    await home();
    await tab("dashboard.tabBrowser");
    expect(cards()).toEqual([expect.stringMatching(unsavedCopyNamePattern)]);
    await act(async () => [...document.querySelectorAll<HTMLElement>(".project-card:not(.shared-project-card)")][0].querySelector<HTMLButtonElement>(".project-card-open")!.click());
    await pass(3000);
    expect(here()).toBe("a30 [] []");
  });

  it("the same, and the editor was left before the other tab stored: the card opened again keeps it as well", async () => {
    localStorage.setItem("layerling.projects", JSON.stringify([{ id: "local", name: "Local", createdAt: 1, updatedAt: 1, revision: 1, shapes: 0, accent: "amber" }]));
    await openStartPage();
    await tab("dashboard.tabServer");
    await openCard();
    server.refuse = offline;
    seen.refuses = true;
    await width(30);
    await finish();
    await home();
    await tab("dashboard.tabBrowser");
    await act(async () => document.querySelector<HTMLButtonElement>(".project-card:not(.shared-project-card) .project-card-open")!.click());
    await pass(3000);
    seen.refuses = false;
    const shared = designs().find((entry) => entry.sharedProject)!;
    const list = localStorage.getItem("layerling.projects")!;
    localStorage.setItem("layerling.projects", JSON.stringify([shared]));
    await otherTabStores(widened(40), false, false);
    localStorage.setItem("layerling.projects", list);
    await act(async () => document.querySelector<HTMLButtonElement>(`button[aria-label="${t("editor.homeDashboard")}"]`)!.click());
    await pass(500);
    await tab("dashboard.tabServer");
    await openCard();
    await finish();
    expect([here(), await onServer(), ...await keptVersions()].join(" ")).toMatch(/a30.*a40|a40.*a30/);
  });

  it("the small storage took no record of a change made here, and another tab put the file's state over it: the change stays beside it", async () => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    const [design] = designs();
    const real = Storage.prototype.setItem;
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key.startsWith("layerling.serverBase.")) throw new DOMException("full", "QuotaExceededError");
      real.call(this, key, value);
    });
    try {
      await width(30);
      await finish();
      expect(await storedCopy(design.id)).toBe("a30 [] []");
      full.mockRestore();
      await otherTabStores(() => {}, true);
      await pass(3000);
      expect([here(), await keptVersions()]).toEqual(["a20 [] []", [`${COPY}: a30 [] []`]]);
    } finally {
      full.mockRestore();
    }
  });

  it("refused once, and by the second try another tab has stored a newer one: the change made here is not taken for stored", async () => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    seen.refusesAfter = 0;
    await width(30);
    await until(() => seen.refusesAfter < 0, "the refusal");
    seen.refusesAfter = Infinity;
    await otherTabStores(widened(39), false, false);
    await finish();
    expect(here()).toBe("a30 [] []");
    await otherTabStores(widened(40));
    await pass(3000);
    expect([here(), await keptVersions()]).toEqual(["a40 [] []", [unsavedCopyEntry("a30 [] []")]]);
  });

  it("the small storage takes no record at all, and the design is opened again in the same page: what is here stays and goes", async () => {
    localStorage.setItem("layerling.projects", JSON.stringify([{ id: "local", name: "Local", createdAt: 1, updatedAt: 1, revision: 1, shapes: 0, accent: "amber" }]));
    const real = Storage.prototype.setItem;
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key.startsWith("layerling.serverBase.")) throw new DOMException("full", "QuotaExceededError");
      real.call(this, key, value);
    });
    try {
      await openStartPage();
      await tab("dashboard.tabServer");
      await openCard();
      server.refuse = offline;
      await width(30);
      await finish();
      await home();
      await tab("dashboard.tabBrowser");
      await act(async () => document.querySelector<HTMLButtonElement>(".project-card:not(.shared-project-card) .project-card-open")!.click());
      await pass(3000);
      await act(async () => document.querySelector<HTMLButtonElement>(`button[aria-label="${t("editor.homeDashboard")}"]`)!.click());
      await pass(500);
      await tab("dashboard.tabServer");
      await openCard();
      expect(here()).toBe("a30 [] []");
    } finally {
      full.mockRestore();
    }
  });

  it("a change made here, one of another tab nobody told this one of, and the card is opened: both stay", async () => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    await otherTabStores(widened(40), false, false);
    await home();
    server.refuse = null;
    await openCard();
    await finish();
    expect([here(), server.uploads, await keptVersions()]).toEqual(["a30 [] []", ["a30 [] []"], [`${COPY}: a40 [] []`]]);
  });

  it("everything was stored and noted: another tab's later state takes the place of the one here without a copy, as it always did", async () => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    await otherTabStores(widened(40));
    await pass(3000);
    expect([here(), await keptVersions()]).toEqual(["a40 [] []", []]);
  });

  type Clock = { stop: () => void; runOn: () => void };
  /** How many steps the history keeps: stored once more, with nothing changed in the design itself. That save is still held back when this comes back. */
  const settingChanged = async (clock: Clock) => {
    clock.stop();
    const before = seen.stored.get(designs()[0].id)!.revision;
    await act(async () => (seen.view as { onWorkspaceSettingsChange: (settings: object) => void }).onWorkspaceSettingsChange({ workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, historyLimit: 50 }, snap: "0.5 mm" }));
    // Handed on to the page by then. Whoever goes on working holds the save back, here until the clock runs again.
    await act(async () => void window.dispatchEvent(new Event("pointerdown")));
    await pass(500);
    expect(seen.stored.get(designs()[0].id)!.revision).toBe(before);
  };
  it.each<[string, unknown[], (clock: Clock) => Promise<void>]>([
    ["a setting only", [], settingChanged],
    ["a change", [`${COPY}: a35 [] []`], async (clock) => { await width(35); await settingChanged(clock); }],
    ["a change taken back", [`${COPY}: a30 [] []`], async (clock) => {
      await width(35);
      await finish();
      await width(30);
      await settingChanged(clock);
    }],
    ["a setting only, after the storage refused the change", [unsavedCopyEntry("a35 [] []")], async (clock) => {
      seen.refuses = true;
      await width(35);
      await finish();
      await settingChanged(clock);
      seen.refuses = false;
    }],
    ["a setting only, after the change found a newer state of the other tab and was not written", [`${COPY}: a35 [] []`], async (clock) => {
      clock.stop();
      await act(async () => void window.dispatchEvent(new Event("pointerdown")));
      await width(35);
      await pass(500);
      await otherTabStores(widened(39), false, false);
      clock.runOn();
      await pass(3000);
      expect(await storedCopy(designs()[0].id)).toBe("a39 [] []");
      await settingChanged(clock);
    }],
  ])("a change stored here, a save of %s held back, and another tab stores its own: kept is what the storage never had", async (_, kept, change) => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    const [design] = designs();
    expect(await storedCopy(design.id)).toBe("a30 [] []");
    const clock = vi.spyOn(performance, "now");
    try {
      await change({ stop: () => void clock.mockReturnValue(1), runOn: () => void clock.mockReturnValue(1e9) });
      await otherTabStores(widened(40));
    } finally {
      clock.mockRestore();
    }
    await pass(3000);
    expect([here(), await keptVersions()]).toEqual(["a40 [] []", kept]);
  });

  it("another tab stored a change while a drag is held here, and the card is opened: that change is kept beside the file's", async () => {
    await openStartPage();
    await openCard();
    await act(async () => (view() as unknown as { onInteractionActiveChange: (active: boolean) => void }).onInteractionActiveChange(true));
    await otherTabStores((held) => { held.shapes[0] = { ...held.shapes[0], width: 30 }; });
    expect(here()).toBe("a20 [] []");
    await home();
    await openCard();
    await act(async () => (view() as unknown as { onInteractionActiveChange: (active: boolean) => void }).onInteractionActiveChange(false));
    await finish();
    expect([server.uploads, await keptVersions()]).toEqual([[], [`${COPY}: a30 [] []`]]);
  });

  it("the stored copy is not one the record names, as after a crash: the file opens, the one of here is kept beside it", async () => {
    await unsentAndReloaded();
    const key = `layerling.serverBase.${designs()[0].id}`;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), copies: [] }));
    await openCard();
    await finish();
    expect([here(), server.uploads, await keptVersions()]).toEqual(["a20 [] []", [], [`${COPY}: a30 [] []`]]);
  });

  it("nothing is unsent: no other tab is asked, and nothing waits for its answer", async () => {
    await openStartPage();
    await openCard();
    await reload();
    // A real reload gives the tab another name.
    const key = `layerling.serverBase.${designs()[0].id}`;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), tab: "other" }));
    const asked: string[] = [];
    const channel = new BroadcastChannel("layerling-server-designs");
    channel.onmessage = ({ data }) => asked.push(data.kind);
    await openCard();
    await finish();
    channel.close();
    expect([asked, server.uploads, await keptVersions()]).toEqual([[], [], []]);
  });

  it("another tab wrote it and is closed: what is here goes", async () => {
    await unsentAndReloaded();
    const key = `layerling.serverBase.${designs()[0].id}`;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), tab: "other" }));
    await openCard();
    await finish();
    expect([here(), server.uploads]).toEqual(["a30 [] []", ["a30 [] []"]]);
  });
});

describe("Audit gp33-53: a server design taken into the browser", () => {
  async function take() {
    await act(async () => document.querySelector<HTMLElement>(".shared-project-card")!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })));
    await act(async () => button(t("dashboard.takeIntoBrowser")).click());
    await pass(200);
    await act(async () => button(t("dashboard.takeIntoBrowser"), document.querySelector("[role=dialog], [role=alertdialog]")!).click());
    await until(() => server.bytes.length === 0, "the file taken");
    await pass(1500);
  }
  const button = (label: string, where: ParentNode = document) => [...where.querySelectorAll("button")].find((entry) => entry.textContent?.trim() === label)!;

  it.each([true, false])("with a change that never went, nobody else having changed it: it comes along (page loaded again: %s)", async (loadedAgain) => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    if (loadedAgain) await reload();
    else await home();
    await take();
    expect([designs().map((design) => [design.name, design.sharedProject]), await storedCopy(designs()[0].id)]).toEqual([[["Part", undefined]], "a30 [] []"]);
  });

  it("with its editor behind the start page: nothing is kept of the file any more, whatever is changed then", async () => {
    await openStartPage();
    await openCard();
    await home();
    await take();
    const kept = () => Object.keys(localStorage).filter((key) => key.startsWith("layerling.serverBase."));
    expect(kept()).toEqual([]);
    await width(30);
    await finish();
    expect([here(), kept()]).toEqual(["a30 [] []", []]);
  });

  it.each([true, false])("with bodies changed on both sides: the file's, and those of here beside them (page loaded again: %s)", async (loadedAgain) => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    if (loadedAgain) await reload();
    else await home();
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; });
    await take();
    expect((await keptVersions()).sort()).toEqual([`${COPY}: a30 [] []`, "Part: a50 [] []"]);
    expect(said()).toContain(t("notice.ownVersionKept", { name: "Part", copy: COPY }));
  });

  // Audit gp35-65: the list takes the copy and refuses the design a moment later: the version of here is only in that copy.
  it("with bodies changed on both sides and the list of designs refused after the copy: the copy stays", async () => {
    await openStartPage();
    await openCard();
    server.refuse = offline;
    await width(30);
    await finish();
    await reload();
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; });
    const store = Storage.prototype.setItem;
    let lists = 0;
    const refusing = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === "layerling.projects" && value.includes(COPY) && (lists += 1) > 1) throw new DOMException("full", "QuotaExceededError");
      store.call(this, key, value);
    });
    try {
      await expect(take()).rejects.toThrow(t("notice.projectListSaveFailed"));
    } finally {
      refusing.mockRestore();
    }
    expect(lists).toBeGreaterThan(1);
    expect(await keptVersions()).toContain(`${COPY}: a30 [] []`);
    expect(said()).toContain(t("notice.ownVersionKept", { name: "Part", copy: COPY }));
  });

  // Reading of gp38-07: the editor stays behind the start page. Untied from its file it counted as left, and nothing of it
  // went to a file any more, without a word.
  const openAgain = async () => {
    await act(async () => document.querySelector<HTMLButtonElement>(".project-card:not(.shared-project-card) .project-card-open")!.click());
    await until(() => document.querySelector(".editor-stage.active"), "the editor");
    await pass(1500);
  };
  const saveByHand = async () => {
    seen.panel = null;
    await act(async () => document.querySelector<HTMLButtonElement>('button[data-favorite-id="export"]')!.click());
    await until(() => seen.panel, "the export window");
    await act(async () => void (seen.panel as { onExportLyl: (...args: unknown[]) => void }).onExportLyl("Part", "full", "shared"));
    await finish();
  };
  const inOtherTab = async (change: (design: Record<string, unknown>) => object) => {
    await act(async () => {
      const value = JSON.stringify(designs().map((design) => ({ ...design, ...change(design) })));
      localStorage.setItem("layerling.projects", value);
      window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: value }));
    });
    await pass(500);
  };

  it("and saved to the server again by hand: what is changed after that goes there as well", async () => {
    await openStartPage();
    await openCard();
    await home();
    await take();
    await tab("dashboard.tabBrowser");
    await openAgain();
    await width(30);
    await finish();
    await saveByHand();
    expect(server.uploads).toEqual(["a30 [] []"]);
    await width(40);
    await finish();
    expect([server.uploads.at(-1), await onServer()]).toEqual(["a40 [] []", "a40 [] []"]);
  });

  it("by another tab, which puts it back on the server: what is changed here after that goes there", async () => {
    await openStartPage();
    await openCard();
    await width(25);
    await finish();
    await inOtherTab(() => ({ sharedProject: undefined, sharedAt: Date.now() }));
    server.revision += 1;
    await inOtherTab(() => ({ sharedProject: { fileName: server.fileName, path: "", revision: etag() }, sharedAt: Date.now() + 1 }));
    await width(40);
    await finish();
    await finish();
    expect([server.uploads.at(-1), here()]).toEqual(["a40 [] []", "a40 [] []"]);
  });
});

/*
 * Rulers, tape, title block and workplane settings are all in the .lyl; in the browser they are kept beside the design.
 * The replaced 3D view writes the first two as the real one does.
 */
describe("Audit gp33-53: rulers, tape, title block and workplane settings of a server design", () => {
  const point = (id: string, x: number) => ({ id, x, y: 0, z: 0 });
  /** One measurement as the tape measure numbers it. */
  const measured = (number: number, x: number) => ({
    points: [point(`tape-point-${number * 2 - 1}`, x), point(`tape-point-${number * 2}`, x + 5)],
    segments: [{ id: `tape-segment-${number}`, startId: `tape-point-${number * 2 - 1}`, endId: `tape-point-${number * 2}` }],
  });
  const tapes = (...list: ReturnType<typeof measured>[]) => ({ points: list.flatMap((entry) => entry.points), segments: list.flatMap((entry) => entry.segments) });
  const plate = { origin: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 }, xAxis: { x: 1, y: 0, z: 0 }, zAxis: { x: 0, y: 0, z: 1 } };
  const ruler = (x: number) => ({ corner: { x, y: 0, z: 0 }, workplane: plate, frame: { xAxis: plate.xAxis, zAxis: plate.zAxis, normal: plate.normal }, armLengthX: 50, armLengthZ: 50 });
  type Stores = { tape: typeof import("@/lib/tapeStore"); rulers: typeof import("@/lib/cornerRulerStore"); drawing: typeof import("@/lib/drawingInfo") };
  let stores: Stores;
  beforeAll(async () => { stores = { tape: await import("@/lib/tapeStore"), rulers: await import("@/lib/cornerRulerStore"), drawing: await import("@/lib/drawingInfo") }; });

  type Sides = { tapeMeasurements?: { points: { id: string; x: number }[]; segments: { id: string; startId: string }[] } | null; cornerRulers?: { corner: { x: number } }[] | null; drawingInfo?: { number: string; revision: string } | null; workspace?: { gridColor: string; width: number; units: string }; snapGrid?: unknown };
  const sides = ({ tapeMeasurements: tape, cornerRulers, drawingInfo, workspace, snapGrid }: Sides) => [
    `tape ${tape?.segments.map((segment) => tape.points.find((entry) => entry.id === segment.startId)!.x).sort((a, b) => a - b).join() ?? ""}`,
    `rulers ${cornerRulers?.map((entry) => entry.corner.x).join() ?? ""}`,
    `drawing ${drawingInfo?.number ?? ""}/${drawingInfo?.revision ?? ""}`,
    `plate ${workspace?.gridColor} ${workspace?.width} ${workspace?.units} ${snapGrid}`,
  ].join("; ");
  const card = () => designs().find((design) => design.sharedProject) as unknown as { id: string; workspace: Sides["workspace"]; snapGrid: string };
  const hereToo = () => sides({ tapeMeasurements: stores.tape.readTape(card().id), cornerRulers: stores.rulers.readCornerRulers(card().id), drawingInfo: stores.drawing.readDesignDrawingInfo(card().id), workspace: card().workspace, snapGrid: card().snapGrid });
  const thereToo = async () => sides(await unpack(server.bytes) as Sides);
  const settings = async (patch: object, snap?: string) => {
    const { DEFAULT_WORKPLANE_WORKSPACE } = await import("@/lib/workplaneSettings");
    const project = card() as unknown as { workspace: object; snapGrid: string };
    await act(async () => (seen.view as { onWorkspaceSettingsChange: (settings: object) => void }).onWorkspaceSettingsChange({ workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, ...project.workspace, ...patch }, snap: snap ?? project.snapGrid }));
    await pass(300);
  };
  const workspaceThere = async (patch: object) => ({ workspace: { ...(await unpack(server.bytes)).workspace, ...patch } });
  const start = async () => {
    server.bytes = new Uint8Array();
    await elsewhere(() => undefined, { tapeMeasurements: measured(1, 10), cornerRulers: [ruler(1)], drawingInfo: { number: "N1", revision: "A" } });
    await openStartPage();
    await openCard();
  };
  const STARTED = "tape 10; rulers 1; drawing N1/A; plate";

  it("all four come from the file, and opening it again changes nothing and sends nothing", async () => {
    await start();
    const first = hereToo();
    expect(first.startsWith(STARTED)).toBe(true);
    await home();
    await openCard();
    await finish();
    expect([hereToo(), await thereToo(), server.uploads]).toEqual([first, first, []]);
  });

  it("changed here only and not sent, the file the same: opening the card keeps them, and the next change takes them there", async () => {
    await start();
    stores.tape.writeTape(card().id, tapes(measured(1, 10), measured(2, 30)));
    stores.rulers.writeCornerRulers(card().id, [ruler(7)]);
    stores.drawing.writeDesignDrawingInfo(card().id, { number: "N2", revision: "A" });
    await settings({ gridColor: "#112233", width: 300 });
    const changed = hereToo();
    expect(changed).toMatch(/^tape 10,30; rulers 7; drawing N2\/A; plate #112233 300 Metric/);
    await home();
    await openCard();
    expect(hereToo()).toBe(changed);
    await width(30);
    await finish();
    expect([await thereToo(), hereToo(), server.uploads.length]).toEqual([changed, changed, 1]);
  });

  it.each([false, true])("changed here and there, each something else: both, entry by entry (page loaded again: %s)", async (loadedAgain) => {
    await start();
    stores.tape.writeTape(card().id, tapes(measured(1, 10), measured(2, 30)));
    stores.drawing.writeDesignDrawingInfo(card().id, { number: "N2", revision: "A" });
    await settings({ gridColor: "#112233" });
    if (loadedAgain) await reload();
    else await home();
    await elsewhere(() => undefined, {
      tapeMeasurements: tapes(measured(1, 10), measured(2, 50)), cornerRulers: [ruler(1), ruler(3)], drawingInfo: { number: "N1", revision: "B" }, ...await workspaceThere({ width: 250, edgeColor: "#445566" }),
    });
    await openCard();
    expect(hereToo()).toMatch(/^tape 10,30,50; rulers 1,3; drawing N2\/B; plate #112233 250 Metric/);
    expect((card().workspace as unknown as { edgeColor: string }).edgeColor).toBe("#445566");
    const kept = stores.tape.readTape(card().id)!;
    expect(new Set(kept.segments.map((segment) => segment.id)).size).toBe(3);
    const both = hereToo();
    await width(30);
    await finish();
    expect(await thereToo()).toBe(both);
  });

  it("the same changed on both sides: the one of here", async () => {
    await start();
    stores.tape.writeTape(card().id, measured(1, 11));
    stores.rulers.writeCornerRulers(card().id, [ruler(7)]);
    stores.drawing.writeDesignDrawingInfo(card().id, { number: "N2", revision: "A" });
    await settings({ gridColor: "#112233" });
    await home();
    await elsewhere(() => undefined, { tapeMeasurements: measured(1, 12), cornerRulers: [ruler(8)], drawingInfo: { number: "N3", revision: "A" }, ...await workspaceThere({ gridColor: "#334455" }) });
    await openCard();
    expect(hereToo()).toMatch(/^tape 11; rulers 7; drawing N2\/A; plate #112233 /);
  });

  it("removed there: gone here; removed here: stays gone although the other computer saved the file", async () => {
    await start();
    stores.rulers.writeCornerRulers(card().id, null);
    await home();
    await elsewhere(() => undefined, { tapeMeasurements: null, drawingInfo: null });
    await openCard();
    expect(hereToo()).toMatch(/^tape ; rulers ; drawing \/; plate /);
  });

  it("bodies changed on both sides: the plates the taken bodies stand on, and the version kept has those of here", async () => {
    await start();
    server.refuse = offline;
    await width(30);
    await settings({ width: 300 });
    stores.rulers.writeCornerRulers(card().id, [ruler(7)]);
    await finish();
    await home();
    await elsewhere((held) => { held.shapes[0] = { ...held.shapes[0], width: 50 }; }, await workspaceThere({ width: 250 }));
    await openCard();
    const kept = designs().find((design) => !design.sharedProject) as unknown as { id: string; workspace: { width: number } };
    expect([card().workspace!.width, kept.workspace.width, stores.rulers.readCornerRulers(kept.id)[0].corner.x, here()]).toEqual([250, 300, 7, "a50 [] []"]);
  });

  it("the open view is told when they change under it", async () => {
    await start();
    await home();
    await elsewhere(() => undefined, { cornerRulers: [ruler(3)] });
    const told: unknown[] = [];
    // Once the editor has the bodies: a ruler or measurement on one still missing would count as one whose body is gone.
    const listener = (event: Event) => told.push([(event as CustomEvent).detail, stores.rulers.readCornerRulers(card().id)[0].corner.x, designs()[0].sharedProject!.revision === etag()]);
    window.addEventListener("layerling:design-sides", listener);
    await openCard();
    window.removeEventListener("layerling:design-sides", listener);
    expect(told).toEqual([[card().id, 3, true]]);
  });

  it.each([false, true])("a workplane placed here only stays, one placed there comes, each a step to undo (page loaded again: %s)", async (loadedAgain) => {
    const raised = { ...plate, origin: { x: 0, y: 12, z: 0 } };
    const placedHere = () => (view() as unknown as { placementWorkplane: typeof plate }).placementWorkplane.origin.y;
    await start();
    await act(async () => (view() as unknown as { onSetPlacementWorkplane: (plane: typeof plate, source: string) => void }).onSetPlacementWorkplane(raised, "shape"));
    await finish();
    if (loadedAgain) await reload();
    else await home();
    await elsewhere((held) => { held.notes.push(note("theirs")); });
    await openCard();
    expect([placedHere(), here()]).toEqual([12, "a20 [theirs] []"]);
    await width(30);
    await finish();
    expect([(await unpack(server.bytes)).placementWorkplane!.origin.y, await onServer()]).toEqual([12, "a30 [theirs] []"]);
    // Placed again by the other computer, nothing changed here since.
    if (loadedAgain) await reload();
    else await home();
    await elsewhere(() => undefined, { placementElevation: 5, placementWorkplane: { ...plate, origin: { x: 0, y: 5, z: 0 } }, sketchPlacementWorkplane: { ...plate, origin: { x: 0, y: 5, z: 0 } } });
    await openCard();
    await finish();
    expect([placedHere(), here(), server.uploads.length]).toEqual([5, "a30 [theirs] []", 1]);
  });

  it("nothing is known of the file: a changed one replaces them, as before", async () => {
    await start();
    stores.rulers.writeCornerRulers(card().id, [ruler(7)]);
    await reload();
    for (const key of Object.keys(localStorage)) if (key.startsWith("layerling.serverBase.")) localStorage.removeItem(key);
    await elsewhere(() => undefined, { cornerRulers: [ruler(3)] });
    await openCard();
    expect(hereToo()).toMatch(/^tape 10; rulers 3; /);
  });
});

/* A .lyl opened while a design is open, as by a drop, the file manager or an AI: the editor is taken down at once. */
describe("Audit gp33-126: another design takes the open one's place", () => {
  type Launch = (params: { files: { getFile: () => Promise<File> }[] }) => void;
  let launch: Launch = () => undefined;
  let other: Uint8Array;
  beforeEach(async () => {
    (window as unknown as { launchQueue?: object }).launchQueue = { setConsumer: (consumer: Launch) => { launch = consumer; } };
    const mine = [server.bytes, server.revision] as const;
    await elsewhere((held) => { held.shapes = [box("b", 70)]; });
    other = server.bytes;
    [server.bytes, server.revision] = mine;
  });
  afterEach(() => { delete (window as unknown as { launchQueue?: object }).launchQueue; });

  /** Opens the other design; `change` is made in the last moment before the editor goes over to it. */
  async function switchOver(change: () => unknown) {
    let go = () => {};
    seen.holdWrites = new Promise((resolve) => { go = resolve; });
    seen.waiting = 0;
    await act(async () => launch({ files: [{ getFile: async () => new File([other.slice() as Uint8Array<ArrayBuffer>], "Other.lyl") }] }));
    await until(() => seen.waiting > 0, "the other design's write");
    await change();
    seen.holdWrites = null;
    go();
    // No clock moves: nothing that waits for a pause gets its turn before the switch.
    for (let turn = 0; turn < 400 && !view().shapes.some((shape) => shape.id === "b"); turn += 1) {
      await act(async () => { await new Promise((resolve) => realPause(resolve, 5)); });
    }
    expect(view().shapes.map((shape) => shape.id)).toEqual(["b"]);
  }
  /** A design of this browser with one box, open in the editor. */
  async function openLocal() {
    await openStartPage();
    await act(async () => launch({ files: [{ getFile: async () => new File([server.bytes.slice() as Uint8Array<ArrayBuffer>], "Local.lyl") }] }));
    await until(() => document.querySelector(".editor-stage.active") && seen.view && view().shapes.length > 0, "the editor");
    await pass(3000);
    return designs().find((design) => !design.sharedProject)!.id;
  }

  it("the change made in the last moment is stored, once, and the design opened is as its file", async () => {
    const id = await openLocal();
    const before = seen.stored.get(id)!.revision;
    await switchOver(() => width(33));
    await pass(3000);
    const after = seen.stored.get(id)!;
    expect(await storedCopy(id)).toBe("a33 [] []");
    expect(after.revision).toBeGreaterThan(before);
    await finish();
    expect(seen.stored.get(id)).toBe(after);
    const [opened] = designs().filter((design) => design.id !== id);
    expect(await storedCopy(opened.id)).toBe("b70 [] []");
    expect(here()).toBe("b70 [] []");
  });

  it("nothing changed: nothing is stored or sent anew", async () => {
    const id = await openLocal();
    const before = seen.stored.get(id);
    await switchOver(() => undefined);
    await finish();
    expect(seen.stored.get(id)).toBe(before);
    expect(server.tried).toBe(0);
  });

  it("the sketch still being drawn is kept", async () => {
    const id = await openLocal();
    await home2();
    const { emptySketchProfile } = await import("@/lib/editorSketchCad");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
    seen.sketch = { operation: "extrude", profile: { ...emptySketchProfile(), points: [{ id: "p", x: 1, z: 2 }] }, workplane: horizontalPlacementWorkplane(), editingId: null, turn: null, anchor: null, savedAt: 1 };
    await reload(`/?editor=1&project=${id}`);
    await until(() => document.querySelector(".sketch-workspace, [class*=sketch]"), "the sketch");
    // Drawn a moment ago: its own pause is not over.
    seen.sketches.length = 0;
    seen.sketch = null;
    await switchOver(() => undefined);
    expect(seen.sketches.map((draft) => [draft.id, draft.profile.points.length])).toContainEqual([id, 1]);
  });
  const home2 = () => act(async () => document.querySelector<HTMLButtonElement>(`button[aria-label="${t("editor.homeDashboard")}"]`)!.click());

  it("a design deleted before the switch does not come back", async () => {
    const id = await openLocal();
    await switchOver(async () => {
      await width(33);
      localStorage.setItem(`layerling.deletedDesign.${id}`, String(Date.now()));
      seen.stored.delete(id);
    });
    await finish();
    expect([seen.stored.has(id), designs().some((design) => design.id === id)]).toEqual([false, false]);
  });

  /** A backup with a newer version of the design is put in, and the question about it stands open. */
  async function askAboutBackup() {
    const { zipSync } = await import("fflate");
    const mine = [server.bytes, server.revision] as const;
    await elsewhere((held) => { held.shapes = [box("a", 90)]; }, { modifiedAt: Date.now() + 86_400_000 });
    const zip = zipSync({ "Part.lyl": server.bytes }, { level: 0 });
    [server.bytes, server.revision] = mine;
    const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
    Object.defineProperty(input, "files", { value: [new File([zip as Uint8Array<ArrayBuffer>], "layerling-backup.zip")], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
    await until(() => document.querySelector(".backup-differs-dialog"), "the question");
  }
  const replaceIt = () => act(async () => document.querySelector<HTMLButtonElement>(".backup-differs-dialog .dashboard-confirm-save")!.click());
  const leave = async () => {
    await home2();
    await until(() => !document.querySelector(".editor-stage.active"), "the start page");
    await pass(3000);
  };
  const otherTab = (change: (list: Record<string, unknown>[]) => Record<string, unknown>[]) => act(async () => {
    const value = JSON.stringify(change(designs() as never));
    localStorage.setItem("layerling.projects", value);
    window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: value }));
  });

  it("replaced from a backup: what the editor behind the start page still held is in the version kept, and does not go over the backup's", async () => {
    const id = await openLocal();
    await leave();
    await askAboutBackup();
    // Renamed in another tab while the question stands open.
    await otherTab((list) => list.map((entry) => (entry.id === id ? { ...entry, name: "Renamed", cardAt: Date.now() } : entry)));
    await width(44);
    await replaceIt();
    await finish();
    expect(seen.kept.map((version) => version.projectId)).toEqual([id]);
    expect(look(await unpack(seen.kept[0].bytes))).toBe("a44 [] []");
    expect([await storedCopy(id), designs().map((design) => design.name)]).toEqual(["a90 [] []", ["Renamed"]]);
    expect(said()).toContain(t("notice.backupReplaced", { count: 1 }));
  });

  it("deleted in another tab while the question stands open, or while its version is stored: it stays deleted", async () => {
    const id = await openLocal();
    await leave();
    const gone = async () => {
      localStorage.setItem(`layerling.deletedDesign.${id}`, String(Date.now()));
      seen.stored.delete(id);
      await otherTab((list) => list.filter((entry) => entry.id !== id));
    };
    const before = seen.stored.get(id)!;
    await askAboutBackup();
    await gone();
    await replaceIt();
    await finish();
    expect([seen.stored.has(id), designs().length]).toEqual([false, 0]);
    // The same again, with the deletion while the backup's version is on its way into the browser.
    localStorage.clear();
    window.localStorage.setItem(LEGACY_PROJECT_SHAPES_MIGRATED_KEY, "1");
    await reload("/").catch(() => undefined);
    const second = await openLocal();
    expect(before.id).toBe(id);
    await leave();
    await askAboutBackup();
    let go = () => {};
    seen.holdWrites = new Promise((resolve) => { go = resolve; });
    seen.waiting = 0;
    await replaceIt();
    await until(() => seen.waiting > 0, "the backup's version on its way");
    localStorage.setItem(`layerling.deletedDesign.${second}`, String(Date.now()));
    seen.stored.delete(second);
    await otherTab((list) => list.filter((entry) => entry.id !== second));
    seen.holdWrites = null;
    go();
    await finish();
    expect([seen.stored.has(second), designs().some((design) => design.id === second)]).toEqual([false, false]);
  });

  it("the fonts of a design put in from a backup are stored with it, and are no fonts of the designs opened later", async () => {
    await openLocal();
    await leave();
    const { strFromU8, unzipSync, zipSync } = await import("fflate");
    const { customFontEntry, customFontList, registerCustomFont, unregisterCustomFont } = await import("@/lib/textFonts");
    const letter = { ha: 700, x_min: 0, x_max: 600, o: "m 0 0 l 600 0 l 300 700 l 0 0 " };
    const id = `custom:${"a".repeat(16)}`;
    registerCustomFont({ id, name: "Mine", data: { glyphs: { A: letter, b: letter, " ": { ...letter, o: "" } }, familyName: "Mine", ascender: 800, descender: -200, underlinePosition: -100, underlineThickness: 50, boundingBox: { xMin: 0, xMax: 600, yMin: 0, yMax: 700 }, resolution: 1000, original_font_information: {} } as never }, true);
    const mine = [server.bytes, server.revision] as const;
    await elsewhere((held) => { held.shapes = [{ ...box("t", 20), kind: "text", text: "Ab", font: id } as never]; });
    const fontsOf = (lyl: Uint8Array) => (JSON.parse(strFromU8(unzipSync(lyl)["project.json"])).fonts ?? []).map((font: { id: string }) => font.id);
    expect(fontsOf(server.bytes)).toEqual([id]);
    const zip = zipSync({ "Part.lyl": server.bytes }, { level: 0 });
    [server.bytes, server.revision] = mine;
    unregisterCustomFont(id);
    const known = customFontList().map((font) => font.id);
    localStorage.setItem("layerling.projects", "[]");
    await reload("/");
    const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
    Object.defineProperty(input, "files", { value: [new File([zip as Uint8Array<ArrayBuffer>], "layerling-backup.zip")], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
    await until(() => designs().length === 1, "the design from the backup");
    await finish();
    expect(fontsOf(seen.stored.get(designs()[0].id)!.lylPackage)).toEqual([id]);
    expect(customFontList().map((font) => font.id)).toEqual(known);
    // The list lost its card: it comes back from what is stored, read only for that (gp37).
    localStorage.setItem("layerling.projects", "[]");
    localStorage.removeItem("layerling.lostDesignsLookedFor");
    await reload("/");
    await until(() => designs().length === 1, "the card back");
    await finish();
    expect(customFontEntry(id)).toBeNull();
  });

  it("the version kept is the stored one, not a copy of it", async () => {
    const id = await openLocal();
    await leave();
    await askAboutBackup();
    const stored = seen.stored.get(id)!.lylPackage;
    await replaceIt();
    await finish();
    expect(seen.kept[0].bytes).toBe(stored);
  });

  it("a backup made on the start page lets go of what packing it kept ready, with a design open as well", async () => {
    // jsdom's own Blob takes no bytes here.
    const jsdomBlob = Blob;
    const nodeBlob = (await import("node:buffer")).Blob;
    URL.createObjectURL ??= () => "blob:backup";
    URL.revokeObjectURL ??= () => {};
    const id = await openLocal();
    // A save of the open design keeps it for the next one.
    const before = seen.stored.get(id)!.lylPackage;
    seen.forgotten = 0;
    await width(31);
    await finish();
    expect([seen.stored.get(id)!.lylPackage === before, seen.forgotten]).toEqual([false, 0]);
    await leave();
    const backUp = async (meanwhile = async () => {}) => {
      seen.forgotten = 0;
      vi.stubGlobal("Blob", nodeBlob);
      const button = [...host!.querySelectorAll<HTMLButtonElement>(".dashboard-backup-button")].find((entry) => entry.textContent === t("dashboard.backupAll"))!;
      await act(async () => button.click());
      await meanwhile();
      await until(() => said().includes(".zip"), "the backup").finally(() => vi.stubGlobal("Blob", jsdomBlob));
      await finish();
    };
    // Also with the editor behind the start page, which keeps the design (Antigravity's second round, gap 3).
    await backUp();
    expect(seen.forgotten).toBe(1);
    // And with the open design being saved just then: that save lets go of nothing while a design is open.
    seen.stored.set("other", { ...seen.stored.get(id)!, id: "other" });
    await otherTab((list) => [...list, { ...list[0], id: "other", name: "Other" }]);
    let read = () => {};
    let write = () => {};
    seen.holdRead = { id: "other", go: new Promise((resolve) => { read = resolve; }), asked: 0 };
    await backUp(async () => {
      await until(() => seen.holdRead!.asked > 0, "the second design of the backup");
      seen.holdWrites = new Promise((resolve) => { write = resolve; });
      seen.waiting = 0;
      await width(52);
      await until(() => seen.waiting > 0, "the save of the open design");
      seen.holdRead = null;
      read();
    });
    expect(seen.forgotten).toBe(1);
    seen.holdWrites = null;
    write();
    await finish();
    await reload("/");
    await until(() => host!.querySelector(".dashboard-backup-button"), "the start page");
    // Its card has another name than the package: it is packed anew.
    await otherTab((list) => list.map((entry) => (entry.id === id ? { ...entry, name: "Renamed", cardAt: Date.now() } : entry)));
    await backUp();
    expect(seen.forgotten).toBeGreaterThan(0);
  });

  it("a backup with a design of a newer layerling says that this is why it cannot be read", async () => {
    await openLocal();
    await leave();
    const { strFromU8, strToU8, unzipSync, zipSync } = await import("fflate");
    const files = unzipSync(server.bytes);
    const document = JSON.parse(strFromU8(files["project.json"]));
    files["project.json"] = strToU8(JSON.stringify({ ...document, formatVersion: 99, minimumReaderVersion: 99, createdWithVersion: "99.0.0" }));
    const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
    Object.defineProperty(input, "files", { value: [new File([zipSync({ "Later.lyl": zipSync(files) }, { level: 0 }) as Uint8Array<ArrayBuffer>], "layerling-backup.zip")], configurable: true });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
    const { LYL_CREATED_WITH_VERSION: current } = await import("@/lib/lylConstants");
    await until(() => said().includes(t("error.newerDesign", { saved: "99.0", current: shownVersion(current) })), "the reason");
    expect(designs()).toHaveLength(1);
  });

  it("a server design: the last change is stored and goes to the server once", async () => {
    await openStartPage();
    await openCard();
    const id = designs()[0].id;
    await switchOver(() => width(30));
    await finish();
    expect([server.uploads, await storedCopy(id)]).toEqual([["a30 [] []"], "a30 [] []"]);
  });

  it("an untouched server design sends nothing", async () => {
    await openStartPage();
    await openCard();
    const stored = seen.stored.get(designs()[0].id);
    await switchOver(() => undefined);
    await finish();
    expect([server.tried, designs().filter((design) => design.sharedProject).length, seen.stored.get(stored!.id) === stored]).toEqual([0, 1, true]);
  });

  it("a server design changed while a value is still held: stored, and sent once", async () => {
    await openStartPage();
    await openCard();
    const id = designs()[0].id;
    await switchOver(async () => {
      await act(async () => (view() as unknown as { onInteractionActiveChange: (active: boolean) => void }).onInteractionActiveChange(true));
      await width(31);
    });
    await finish();
    expect([await storedCopy(id), server.uploads]).toEqual(["a31 [] []", ["a31 [] []"]]);
  });

  it("a note typed in the last moment goes along", async () => {
    await openStartPage();
    await openCard();
    const id = designs()[0].id;
    await switchOver(() => act(async () => (view() as unknown as { onNoteAdd: (point: object) => void }).onNoteAdd({ x: 1, y: 0, z: 1 })));
    await finish();
    const { importLylProject } = await import("@/lib/lylProject");
    expect((await importLylProject(seen.stored.get(id)!.lylPackage.slice())).history.at(-1)!.notes).toHaveLength(1);
    expect(server.uploads.length).toBe(1);
  });

  /** Whether this page says it has something of the design to send, as another tab asks before it reads the file. */
  async function saysItWillSend(id: string) {
    let answers = 0;
    const channel = new BroadcastChannel("layerling-server-designs");
    channel.onmessage = ({ data }) => { if (data.kind === "open") answers += 1; };
    channel.postMessage({ kind: "ask", projectId: id, tab: "other" });
    await pass(300);
    channel.close();
    return answers > 0;
  }
  const capture = (picture: string) => { (window as unknown as { layerlingCaptureCanvasAsync: () => Promise<string> }).layerlingCaptureCanvasAsync = async () => picture; };

  it.each([false, true])("left without any picture of it: it says no more that it is sending, and the change goes once the design is opened again (gp37, page loaded again: %s)", async (again) => {
    capture("");
    await openStartPage();
    await openCard();
    const id = designs()[0].id;
    await switchOver(() => width(30));
    await pass(20000);
    expect([server.uploads, await storedCopy(id)]).toEqual([[], "a30 [] []"]);
    expect(await saysItWillSend(id)).toBe(false);
    capture(PICTURE);
    await home2();
    if (again) await reload("/");
    await tab("dashboard.tabServer");
    await openCard();
    expect(here()).toBe("a30 [] []");
    await finish();
    expect([server.uploads, await keptVersions()]).toEqual([["a30 [] []"], ["Part: b70 [] []"]]);
  });

  it.each([["offline", () => { throw new TypeError("Failed to fetch"); }], ["the server down", offline]])("left with %s: it goes on trying, says so, and sends once that is over (gp37)", async (_, refuse) => {
    await openStartPage();
    await openCard();
    const id = designs()[0].id;
    server.refuse = refuse;
    await switchOver(() => width(30));
    await pass(40000);
    expect([server.uploads, await saysItWillSend(id)]).toEqual([[], true]);
    server.refuse = null;
    await pass(90000);
    expect([server.uploads, await saysItWillSend(id)]).toEqual([["a30 [] []"], false]);
  });

  const editorThere = () => document.querySelector(".editor-stage") !== null;
  /** Deletes the first card through its menu, as a click does. */
  async function deleteCard(card: string) {
    await act(async () => document.querySelector<HTMLButtonElement>(`${card} .project-menu-trigger`)!.click());
    await act(async () => document.querySelector<HTMLButtonElement>(`${card} .project-card-menu .delete, ${card} .project-card-menu .danger`)!.click());
    await act(async () => document.querySelector<HTMLButtonElement>(".dashboard-confirm-delete")!.click());
  }

  it("a server design with a change still to send, deleted on the start page: nothing is tried for it any more, and no editor without a design is left behind (gp37)", async () => {
    await openStartPage();
    await openCard();
    const id = designs()[0].id;
    server.refuse = offline;
    await width(30);
    await finish();
    await home();
    expect(editorThere()).toBe(true);
    await deleteCard(".shared-project-card");
    await until(() => designs().length === 0, "the deletion");
    await pass(3000);
    expect(editorThere()).toBe(false);
    const packed = seen.packed;
    await pass(200000);
    expect([seen.packed - packed, server.uploads, await saysItWillSend(id), seen.stored.has(id)]).toEqual([0, [], false, false]);
  });

  it("a server design opened while the server is still deleting its file: back to the start page, not into an editor without a design (gp37)", async () => {
    await openStartPage();
    await openCard();
    await home();
    let go = () => {};
    const deleting = new Promise<void>((resolve) => { go = resolve; });
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await answer(input, init);
      if (init?.method === "DELETE") await deleting;
      return response;
    }) as typeof fetch;
    const file = server.bytes;
    await deleteCard(".shared-project-card");
    await pass(200);
    server.bytes = file;
    await openCard();
    go();
    await until(() => designs().length === 0, "the deletion");
    await pass(1000);
    expect([editorThere(), new URLSearchParams(window.location.search).get("editor"), document.querySelector(".dashboard-legal") !== null]).toEqual([false, null, true]);
  });

  it("the open design deleted here, in another tab, or replaced from a backup: no editor without a design is left behind the start page, and the next one opens (gp37)", async () => {
    const id = await openLocal();
    await leave();
    expect(editorThere()).toBe(true);
    await askAboutBackup();
    await replaceIt();
    await finish();
    expect([designs().map((design) => design.id), editorThere()]).toEqual([[id], false]);
    const open = async () => {
      await act(async () => document.querySelector<HTMLButtonElement>(".project-card:not(.shared-project-card) .project-card-open")!.click());
      await until(() => document.querySelector(".editor-stage.active") && view().shapes.length > 0, "the editor");
      await pass(3000);
      expect(here()).toBe("a90 [] []");
      await leave();
      expect(editorThere()).toBe(true);
    };
    await tab("dashboard.tabBrowser");
    await open();
    await deleteCard(".project-card");
    await pass(500);
    expect([designs().length, editorThere()]).toEqual([0, false]);
    const second = await openLocal2();
    await leave();
    localStorage.setItem(`layerling.deletedDesign.${second}`, String(Date.now()));
    await otherTab((list) => list.filter((entry) => entry.id !== second));
    await pass(500);
    expect([designs().length, editorThere()]).toEqual([0, false]);
  });
  const openLocal2 = async () => {
    await act(async () => launch({ files: [{ getFile: async () => new File([server.bytes.slice() as Uint8Array<ArrayBuffer>], "Local.lyl") }] }));
    await until(() => document.querySelector(".editor-stage.active") && view().shapes.length > 0, "the editor");
    await pass(3000);
    return designs().find((design) => !design.sharedProject)!.id;
  };

  it("an editor at a bare address, in a browser without any design, still comes and gets a design of its own (gp37)", async () => {
    window.history.replaceState(null, "", "/?editor=1");
    await openStartPage(".editor-stage.active");
    await until(() => designs().length === 1, "its design");
    await pass(3000);
    expect(document.querySelector(".editor-stage.active")).not.toBeNull();
    expect(new URLSearchParams(window.location.search).get("project")).toBe(designs()[0].id);
  });
});
