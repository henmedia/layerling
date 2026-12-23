// @vitest-environment jsdom
import { act, createElement } from "react";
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
          put: (record: { id: string; revision: number; lylPackage: Uint8Array }) => {
            if (seen.refuses) {
              transaction.error = new DOMException("full", "QuotaExceededError");
              open += 1;
              void Promise.resolve().then(() => (transaction.onabort as (() => void) | undefined)?.());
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
async function answer(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const url = String(input);
  if (url.startsWith("data:")) return saved.fetch(url);
  if (!url.startsWith("/api/shared-projects")) return new Response("{}", { status: 404 });
  const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status });
  const query = new URLSearchParams(url.split("?")[1] ?? "");
  const headers = new Headers(init.headers);
  if (query.has("thumbnail")) return json({}, 404);
  if ((init.method ?? "GET") === "GET") {
    if (!query.get("fileName")) return json({ enabled: true, path: "", total: 1, folders: [], projects: server.bytes.length ? [listed()] : [] });
    return new Response(server.bytes.slice(), { headers: server.etag ? { etag: `"${etag()}"` } : {} });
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

async function openStartPage() {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(createElement(Home)));
  await until(() => host!.querySelector(".project-card"), "the start page");
}
/** The page is loaded again: what is only in memory is gone, and so is every wait. */
async function reload() {
  await act(async () => root?.unmount());
  await pass(100);
  vi.clearAllTimers();
  host?.remove();
  seen.view = null;
  window.history.replaceState(null, "", "/");
  await openStartPage();
}
async function tab(label: "dashboard.tabServer" | "dashboard.tabBrowser") {
  const [name] = t(label, { count: "#" }).split("#");
  await until(() => [...document.querySelectorAll<HTMLButtonElement>("[role=tab]")].some((entry) => entry.textContent?.startsWith(name.trim())), label);
  await act(async () => [...document.querySelectorAll<HTMLButtonElement>("[role=tab]")].find((entry) => entry.textContent?.startsWith(name.trim()))!.click());
  await pass(500);
}
async function openCard() {
  await act(async () => document.querySelector<HTMLButtonElement>(".shared-project-card .project-card-open")!.click());
  await until(() => document.querySelector(".editor-stage.active") && !document.querySelector(".shared-project-card.is-opening"), "the editor");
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
  Object.assign(server, { bytes: new Uint8Array(), revision: 1, fileName: "Part.lyl", uploads: [], refuse: null, etag: true });
  Object.assign(seen, { view: null, panel: null, refuses: false });
  seen.stored.clear();
  await elsewhere(() => {});
});
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
});

/** The version of here that was kept as a design of its own, as its name and what is stored of it. */
const keptVersions = async () => Promise.all(designs().filter((design) => !design.sharedProject).map(async (design) => `${design.name}: ${await storedCopy(design.id)}`));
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

  it("another tab has it open: the server's state, as before, and that tab sends its change itself", async () => {
    await unsentAndReloaded();
    const [design] = designs();
    const key = `layerling.serverBase.${design.id}`;
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), tab: "other" }));
    const channel = new BroadcastChannel("layerling-server-designs");
    channel.onmessage = ({ data }) => { if (data.kind === "ask") channel.postMessage({ kind: "open", projectId: data.projectId, tab: "other" }); };
    await openCard();
    await finish();
    channel.close();
    expect([here(), server.uploads]).toEqual(["a20 [] []", []]);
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
});
