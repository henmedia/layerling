// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import type { ProjectAttachment, WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/*
 * Cross-read regression tests for gp35r-E:
 * 1) takeSharedProjectIntoBrowser when the working copy is deleted before or during save.
 * 2) Browser Back/Forward edge cases found during cross-read.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type ViewProps = {
  shapes: WorkplaneShape[];
  notes: WorkplaneNote[];
  onUpdateShape: (id: string, patch: object) => void;
  onInteractionActiveChange?: (active: boolean) => void;
};
const seen = vi.hoisted(() => ({
  view: null as unknown,
  panel: null as unknown,
  stored: new Map<string, { id: string; revision: number; lylPackage: Uint8Array }>(),
  refuses: false,
  holdWrites: null as null | Promise<void>,
  waiting: 0,
  sketch: null as unknown,
  sketches: [] as { id: string; profile: { points: unknown[] } }[],
  holdRead: null as null | { id: string; go: Promise<void>; asked: number },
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
            if (seen.refuses) {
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

async function pass(ms: number) {
  for (let left = ms; left > 0; left -= 100) {
    await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(100, left)); });
    if (left % 500 === 0) await act(async () => { await new Promise((resolve) => realPause(resolve, 0)); });
  }
  for (let turn = 0; turn < 6; turn += 1) await act(async () => { await new Promise((resolve) => realPause(resolve, 2)); });
}
const said = () => [...document.querySelectorAll("[role=status], [role=alert]")].map((entry) => entry.textContent).join(" | ");
async function until(ready: () => unknown, what: string) {
  for (let turn = 0; turn < 600; turn += 1) {
    if (ready()) return;
    await act(async () => { await vi.advanceTimersByTimeAsync(20); });
    await act(async () => { await new Promise((resolve) => realPause(resolve, 2)); });
  }
  throw new Error(`${what} never came: ${said()}`);
}

type Held = { shapes: WorkplaneShape[]; notes: WorkplaneNote[]; attachments: ProjectAttachment[] };
const server = {
  bytes: new Uint8Array(),
  revision: 1,
  fileName: "Part.lyl",
  uploads: [] as string[],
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
    if (!query.get("fileName")) return json({ enabled: true, path: "", total: server.bytes.length ? 1 : 0, folders: [], projects: server.bytes.length ? [listed()] : [] });
    return withOwnBlob(new Response(server.bytes.slice(), { headers: { etag: `"${etag()}"` } }));
  }
  if (init.method === "DELETE") {
    if (headers.get("If-Match") !== `"${etag()}"`) return json({ error: "changed" }, 412);
    server.bytes = new Uint8Array();
    return json({});
  }
  if (headers.get("If-Match") !== `"${etag()}"`) return json({ error: "changed", currentRevision: etag() }, 412);
  const sent = (init.body as FormData).get("project") as Blob;
  server.bytes = new Uint8Array(await sent.arrayBuffer());
  server.revision += 1;
  server.uploads.push(look(await unpack(server.bytes)));
  return json({ project: listed() });
}

const box = (id: string, width: number) => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 0, z: 0 }), id, name: id, width }) as WorkplaneShape;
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

async function openStartPage(ready = ".project-card") {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(createElement(Home)));
  await until(() => host!.querySelector(ready) && (ready === ".project-card" || seen.view), "the page");
}
async function openCard() {
  await act(async () => document.querySelector<HTMLButtonElement>(".shared-project-card .project-card-open")!.click());
  await until(() => document.querySelector(".editor-stage.active") && !document.querySelector(".shared-project-card.is-opening") && seen.view, "the editor");
  await pass(1500);
}
async function home() {
  await act(async () => document.querySelector<HTMLButtonElement>(`button[aria-label="${t("editor.homeDashboard")}"]`)!.click());
  await until(() => document.querySelector(".shared-project-card"), "the server's cards");
  await pass(300);
}
const finish = () => pass(8000);
const designs = () => JSON.parse(localStorage.getItem("layerling.projects") ?? "[]") as { id: string; name: string; sharedProject?: { revision: string; fileName: string } }[];
const storedCopy = async (id: string) => look(await unpack(seen.stored.get(id)!.lylPackage));
const button = (label: string, where: ParentNode = document) => [...where.querySelectorAll("button")].find((entry) => entry.textContent?.trim() === label)!;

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
  Object.assign(server, { bytes: new Uint8Array(), revision: 1, fileName: "Part.lyl", uploads: [], hold: null });
  Object.assign(seen, { view: null, panel: null, refuses: false, holdWrites: null, waiting: 0, sketch: null, sketches: [], holdRead: null });
  seen.stored.clear();
  await elsewhere(() => {});
});
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
});

describe("takeSharedProjectIntoBrowser when working copy is deleted meanwhile (gp35r-E cross-read)", () => {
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
  const deleteElsewhere = (id: string) => {
    markDesignsDeleted([id]);
    removeDesignStorage([id]);
    seen.stored.delete(id);
  };
  async function clickTakeIntoBrowser() {
    await act(async () => document.querySelector<HTMLElement>(".shared-project-card")!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })));
    await act(async () => button(t("dashboard.takeIntoBrowser")).click());
    await pass(200);
    await act(async () => button(t("dashboard.takeIntoBrowser"), document.querySelector("[role=dialog], [role=alertdialog]")!).click());
  }

  it("deleted by another tab while fetched: stores under a fresh id with its description before deleting the server file", async () => {
    const id = await openedOnce();
    server.hold = () => deleteElsewhere(id);
    await clickTakeIntoBrowser();
    await until(() => server.bytes.length === 0, "the server file removed");
    server.hold = null;
    await finish();
    const local = designs().filter((design) => !design.sharedProject);
    expect(local).toHaveLength(1);
    expect(local[0].id).not.toBe(id);
    expect([readDesignDescription(local[0].id), beside().includes(id), seen.stored.has(id)]).toEqual(["coaster", false, false]);
    expect(await storedCopy(local[0].id)).toBe("a20 [] []");
  });

  it("deleted by another tab while being stored: cleans up deleted id and stores under a fresh id before deleting the server file", async () => {
    const id = await openedOnce();
    let release = () => {};
    server.hold = () => { seen.waiting = 0; seen.holdWrites = new Promise((resolve) => { release = resolve; }); };
    await clickTakeIntoBrowser();
    await until(() => seen.holdWrites && seen.waiting > 0, "the write");
    deleteElsewhere(id);
    server.hold = null;
    seen.holdWrites = null;
    release();
    await until(() => server.bytes.length === 0, "the server file removed");
    await finish();
    const local = designs().filter((design) => !design.sharedProject);
    expect(local).toHaveLength(1);
    expect(local[0].id).not.toBe(id);
    expect([readDesignDescription(local[0].id), beside().includes(id), seen.stored.has(id)]).toEqual(["coaster", false, false]);
    expect(await storedCopy(local[0].id)).toBe("a20 [] []");
  });

  it("deleted without a mark by a tab of an older version, right after it was stored: the file goes only once a copy is here", async () => {
    const id = await openedOnce();
    const { stored } = seen;
    const set = stored.set.bind(stored);
    stored.set = (key, record) => {
      if (key !== id) return set(key, record);
      stored.delete(id);
      removeDesignStorage([id]);
      localStorage.setItem("layerling.projects", JSON.stringify(designs().filter((design) => design.id !== id)));
      return stored;
    };
    try {
      await clickTakeIntoBrowser();
      await until(() => server.bytes.length === 0, "the server file removed");
      await finish();
      const local = designs().filter((design) => !design.sharedProject && stored.has(design.id));
      expect(local).toHaveLength(1);
      expect([await storedCopy(local[0].id), readDesignDescription(local[0].id)]).toEqual(["a20 [] []", "coaster"]);
    } finally {
      stored.set = set;
    }
  });

  it.each(["with a mark", "without a mark", "without a mark, its card listed again"])("deleted %s while the server removes the file: it is stored again from what was read", async (mark) => {
    const id = await openedOnce();
    const real = globalThis.fetch;
    let removals = 0;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "DELETE" && String(input).startsWith("/api/shared-projects")) {
        removals += 1;
        if (mark === "with a mark") markDesignsDeleted([id]);
        removeDesignStorage([id]);
        seen.stored.delete(id);
        // Deleted just before this tab wrote its list: the card is in it, with nothing behind it.
        if (!mark.endsWith("again")) localStorage.setItem("layerling.projects", JSON.stringify(designs().filter((design) => design.id !== id)));
      }
      return real(input, init);
    }) as typeof fetch;
    await clickTakeIntoBrowser();
    await until(() => server.bytes.length === 0, "the server file removed");
    await finish();
    await pass(4000);
    const local = designs().filter((design) => !design.sharedProject);
    expect([local.length, removals]).toEqual([1, 1]);
    expect(local[0].id).not.toBe(id);
    expect([await storedCopy(local[0].id), readDesignDescription(local[0].id)]).toEqual(["a20 [] []", "coaster"]);
  });

  it("deleted before save and browser refuses storage: leaves nothing behind and keeps the server file", async () => {
    const id = await openedOnce();
    server.hold = () => { deleteElsewhere(id); seen.refuses = true; };
    await clickTakeIntoBrowser();
    await finish();
    server.hold = null;
    expect(server.bytes.length).toBeGreaterThan(0);
    expect([beside(), [...seen.stored.keys()]]).toEqual([[], []]);
  });
});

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
const address = () => `${window.location.pathname}${window.location.search}${window.location.hash}`;
const outside = async () => {
  await act(async () => { window.history.pushState(null, "", "/outside"); window.history.pushState(null, "", "/"); });
  return window.history.length;
};

describe("repeated Back/Forward leave race (gp35r-E cross-read)", () => {
  it("Back -> Forward -> Back while snapshot is pending does not kick a reopened design back to the start page", async () => {
    await outside();
    await openStartPage();
    await openCard();
    const there = address();
    const captures: Array<(img: string) => void> = [];
    (window as unknown as { layerlingCaptureCanvasAsync: () => Promise<string> }).layerlingCaptureCanvasAsync = () => new Promise((resolve) => { captures.push(resolve); });

    await go(-1, 50);
    expect(captures).toHaveLength(1);
    await go(1, 50);
    await go(-1, 50);
    expect(captures.length).toBeGreaterThanOrEqual(2);

    // Second (latest) leave finishes: returns to the start page.
    await act(async () => captures[1](PICTURE));
    await until(() => !inEditor(), "start page after leave");

    // User immediately goes Forward back into the design.
    (window as unknown as { layerlingCaptureCanvasAsync: () => Promise<string> }).layerlingCaptureCanvasAsync = async () => PICTURE;
    await go(1, 0);
    await until(() => inEditor() && !document.querySelector(".shared-project-card.is-opening"), "reopened editor");

    // Earlier stale leave resolves afterwards: must NOT kick the reopened design back to the start page.
    await act(async () => captures[0](PICTURE));
    await pass(1500);
    expect([inEditor(), address()]).toEqual([true, there]);
  });

  it("Back -> Forward -> Home while Back snapshot is pending still leaves when Home finishes first", async () => {
    await openStartPage();
    await openCard();
    const captures: Array<(img: string) => void> = [];
    (window as unknown as { layerlingCaptureCanvasAsync: () => Promise<string> }).layerlingCaptureCanvasAsync = () => new Promise((resolve) => { captures.push(resolve); });

    await go(-1, 50);
    expect(captures).toHaveLength(1);
    await go(1, 50);
    await act(async () => document.querySelector<HTMLButtonElement>(`button[aria-label="${t("editor.homeDashboard")}"]`)!.click());
    await pass(50);
    expect(captures).toHaveLength(2);

    // Home's snapshot resolves while Back's earlier snapshot is still pending.
    await act(async () => captures[1](PICTURE));
    await pass(300);
    expect([inEditor(), address()]).toEqual([false, "/"]);

    // Stale Back snapshot resolves later: stays cleanly on start page.
    await act(async () => captures[0](PICTURE));
    await pass(300);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });
});

describe("Home pressed again and again (gp35r-E cross-read)", () => {
  it("still leaves when the first press is due, although no picture comes", async () => {
    await openStartPage();
    await openCard();
    (window as unknown as { layerlingCaptureCanvasAsync: () => Promise<string> }).layerlingCaptureCanvasAsync = () => new Promise(() => {});
    for (let press = 0; press < 3; press += 1) {
      await act(async () => document.querySelector<HTMLButtonElement>(`button[aria-label="${t("editor.homeDashboard")}"]`)?.click());
      await pass(250);
    }
    expect([inEditor(), address()]).toEqual([false, "/"]);
    // And the next time it takes its own time again, and leaves too.
    await openCard();
    await act(async () => document.querySelector<HTMLButtonElement>(`button[aria-label="${t("editor.homeDashboard")}"]`)!.click());
    await pass(100);
    expect(inEditor()).toBe(true);
    await pass(700);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });
});

describe("Back blur during slider drag and open sketch (gp35r-E cross-read)", () => {
  it("Back while dragging a range slider stays in the design and does not blur the slider", async () => {
    await outside();
    await openStartPage();
    await openCard();
    const there = address();
    // Mirrors ShapeInspector RangeProperty <input type="range">: focus/pointerdown holds interaction, blur releases it.
    const slider = document.createElement("input");
    slider.type = "range";
    slider.addEventListener("blur", () => view().onInteractionActiveChange?.(false));
    document.querySelector(".editor-stage")!.appendChild(slider);
    await act(async () => {
      slider.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, buttons: 1 }));
      slider.focus();
      view().onInteractionActiveChange?.(true);
    });
    expect(document.activeElement).toBe(slider);

    await go(-1, 200);
    await pass(400);
    expect([inEditor(), address(), document.activeElement === slider]).toEqual([true, there, true]);

    // After pointer release ends the drag, Back leaves normally even while the slider still has focus.
    await act(async () => {
      slider.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, buttons: 0 }));
      view().onInteractionActiveChange?.(false);
    });
    await go(-1, 500);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });

  it.each(["let go", "let go outside the window"])("a slider that only has the focus does not keep Back in the design (%s)", async (how) => {
    await outside();
    await openStartPage();
    await openCard();
    const slider = document.createElement("input");
    slider.type = "range";
    // As in ShapeInspector: the focus alone holds the editor, also when the window gets it back long after the drag.
    slider.addEventListener("focus", () => view().onInteractionActiveChange?.(true));
    slider.addEventListener("blur", () => view().onInteractionActiveChange?.(false));
    document.querySelector(".editor-stage")!.appendChild(slider);
    await act(async () => {
      slider.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, buttons: 1 }));
      if (how === "let go") slider.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, buttons: 0 }));
      // The window never hears of it; the next move of the mouse has no button down.
      else document.body.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, buttons: 0 }));
      slider.focus();
    });
    await go(-1, 1500);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });

  it("Back while a sketch is open does not blur a focused sketch input field", async () => {
    const { emptySketchProfile } = await import("@/lib/editorSketchCad");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
    await openStartPage();
    seen.sketch = { operation: "extrude", profile: { ...emptySketchProfile(), points: [{ id: "p", x: 1, z: 2 }] }, workplane: horizontalPlacementWorkplane(), editingId: null, turn: null, anchor: null, savedAt: 1 };
    await openCard();
    const there = address();
    await until(() => document.querySelector(".sketch-workspace, [class*=sketch]"), "the sketch");
    await pass(500);

    const field = document.createElement("input");
    document.querySelector(".editor-stage")!.appendChild(field);
    let blurred = false;
    field.addEventListener("blur", () => { blurred = true; });
    field.focus();

    await go(-1, 200);
    await pass(200);
    expect([inEditor(), address(), blurred, document.activeElement === field]).toEqual([true, there, false, true]);
  });
});

describe("history edge cases: hash, iframe, modal, cancelled Forward, bfcache (gp35r-E cross-read)", () => {
  it("hash navigation inside an open design + click does not create a Back loop back into the design", async () => {
    const length = await outside();
    await openStartPage();
    await openCard();
    const there = address();
    expect(window.history.length).toBe(length + 1);

    // Hash change inside an open design clears history.state to null (as browsers do on #anchor navigation).
    window.history.pushState(null, "", `${there}#section`);
    window.dispatchEvent(new HashChangeEvent("hashchange", { oldURL: `http://localhost${there}`, newURL: `http://localhost${there}#section` }));
    await act(async () => void document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    await pass(100);
    // Must not have pushed a fourth entry with a second "/" beneath the hash entry.
    expect(window.history.length).toBe(length + 2);

    // Back #1 drops the hash and stays in the design; Back #2 returns to "/"; Back #3 leaves to "/outside".
    await go(-1, 200);
    expect([inEditor(), address()]).toEqual([true, there]);
    await go(-1, 500);
    expect([inEditor(), address()]).toEqual([false, "/"]);
    await go(-1, 200);
    expect([inEditor(), address()]).toEqual([false, "/outside"]);
  });

  it("embedded in an iframe: popstate never calls history.go on the host page's shared history", async () => {
    const originalParent = Object.getOwnPropertyDescriptor(window, "parent");
    Object.defineProperty(window, "parent", { configurable: true, value: { postMessage() {} } });
    const goSpy = vi.spyOn(window.history, "go").mockImplementation(() => {});
    try {
      await openStartPage();
      await openCard();
      const dialog = document.createElement("div");
      dialog.setAttribute("aria-modal", "true");
      document.body.appendChild(dialog);
      try {
        window.history.replaceState(null, "", "/");
        await act(async () => void window.dispatchEvent(new PopStateEvent("popstate", { state: null })));
        await pass(200);
        expect(goSpy).not.toHaveBeenCalled();
      } finally {
        dialog.remove();
      }
    } finally {
      goSpy.mockRestore();
      if (originalParent) Object.defineProperty(window, "parent", originalParent);
    }
  });

  it("another modal open on the start page still blocks Forward even while emptyProjectPromptId is set", async () => {
    await outside();
    await elsewhere((held) => { held.shapes = []; });
    await openStartPage();
    await openCard();
    await go(-1, 500);
    expect(inEditor()).toBe(false);
    // The empty-design prompt is open; simulate another modal (e.g. confirm/settings) stacked over it.
    const modal = document.createElement("div");
    modal.setAttribute("aria-modal", "true");
    document.body.appendChild(modal);
    try {
      await go(1, 300);
      await pass(400);
      expect([inEditor(), address()]).toEqual([false, "/"]);
    } finally {
      modal.remove();
    }
  });

  it("Forward to a server design cancelled by Back before fetch finishes does not yank the user into the editor", async () => {
    await outside();
    await openStartPage();
    await openCard();
    await go(-1, 500);
    expect([inEditor(), address()]).toEqual([false, "/"]);

    let releaseFetch = () => {};
    let fetched = false;
    server.hold = () => new Promise<void>((resolve) => { fetched = true; releaseFetch = resolve; });
    await go(1, 0);
    await until(() => fetched, "server fetch started");

    // User presses Back to cancel while the server file is still downloading.
    await go(-1, 100);
    expect([inEditor(), address()]).toEqual([false, "/"]);

    server.hold = null;
    releaseFetch();
    await pass(1500);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });

  it("bfcache restore (pageshow persisted) at '/' reconciles an editor that was left open", async () => {
    await outside();
    await openStartPage();
    await openCard();
    expect(inEditor()).toBe(true);
    // Simulate cross-document bfcache restore directly at "/" (popstate does not fire on cross-document bfcache restore).
    window.history.replaceState(null, "", "/");
    const ev = new Event("pageshow") as Event & { persisted: boolean };
    Object.defineProperty(ev, "persisted", { value: true });
    await act(async () => void window.dispatchEvent(ev));
    await pass(800);
    expect([inEditor(), address()]).toEqual([false, "/"]);
  });
});

describe("TabPresenceNotice closeOffered and Keep working here (gp35r-E cross-read)", () => {
  class FakeBroadcastChannel {
    static all = new Set<FakeBroadcastChannel>();
    onmessage: ((event: MessageEvent) => void) | null = null;
    constructor(public name: string) {
      FakeBroadcastChannel.all.add(this);
    }
    postMessage(data: unknown) {
      for (const peer of FakeBroadcastChannel.all) {
        if (peer !== this && peer.name === this.name) peer.onmessage?.({ data } as MessageEvent);
      }
    }
    close() {
      FakeBroadcastChannel.all.delete(this);
    }
  }

  it("when the same design is open in an earlier tab (Close button hidden), closeOffered is false and Back is not stuck forever", async () => {
    const savedBC = globalThis.BroadcastChannel;
    const real = performance.now.bind(performance);
    const clock = vi.spyOn(performance, "now").mockImplementation(() => 20_000);
    Object.defineProperty(window.history, "length", { configurable: true, value: 1 });
    const pushSpy = vi.spyOn(window.history, "pushState");
    (globalThis as unknown as { BroadcastChannel: typeof FakeBroadcastChannel }).BroadcastChannel = FakeBroadcastChannel;
    FakeBroadcastChannel.all.clear();
    const earlier = new FakeBroadcastChannel("layerling-tabs");
    let openedId = "";
    earlier.onmessage = (event) => {
      const msg = event.data as { kind?: string; projectId?: string | null };
      if (msg.kind === "hello" || msg.kind === "here") {
        earlier.postMessage({ kind: "here", tabId: "earlier-tab", version: "1.0.0", projectId: msg.projectId ?? openedId, startedAt: 1 });
      }
    };
    try {
      await openStartPage();
      await openCard();
      openedId = designs()[0].id;
      // Earlier tab announces it has the exact same design open (hides "Close this tab" and "Keep working here").
      await act(async () => earlier.postMessage({ kind: "here", tabId: "earlier-tab", version: "1.0.0", projectId: openedId, startedAt: 1 }));
      await pass(200);
      expect(document.querySelector(".tab-presence-notice")).not.toBeNull();
      expect(button(t("tabs.closeThis"))).toBeUndefined();

      pushSpy.mockClear();
      await act(async () => void document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })));
      await pass(100);
      expect(pushSpy).toHaveBeenCalledTimes(1);
    } finally {
      earlier.close();
      FakeBroadcastChannel.all.clear();
      (globalThis as unknown as { BroadcastChannel: typeof BroadcastChannel }).BroadcastChannel = savedBC;
      pushSpy.mockRestore();
      clock.mockRestore();
      void real;
      delete (window.history as { length?: number }).length;
    }
  });

  it("clicking Keep working here in a single-entry tab lays the start page beneath the design right away", async () => {
    const savedBC = globalThis.BroadcastChannel;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => 2000);
    Object.defineProperty(window.history, "length", { configurable: true, value: 1 });
    const pushSpy = vi.spyOn(window.history, "pushState");
    (globalThis as unknown as { BroadcastChannel: typeof FakeBroadcastChannel }).BroadcastChannel = FakeBroadcastChannel;
    FakeBroadcastChannel.all.clear();
    const earlier = new FakeBroadcastChannel("layerling-tabs");
    earlier.onmessage = (event) => {
      const msg = event.data as { kind?: string };
      if (msg.kind === "hello") earlier.postMessage({ kind: "here", tabId: "earlier-tab", version: "1.0.0", projectId: null, startedAt: 1 });
    };
    try {
      await openStartPage();
      await act(async () => earlier.postMessage({ kind: "here", tabId: "earlier-tab", version: "1.0.0", projectId: null, startedAt: 1 }));
      await openCard();
      await pass(200);
      expect(pushSpy).not.toHaveBeenCalled();

      const keepBtn = button(t("tabs.keepHere"));
      expect(keepBtn).toBeDefined();
      await act(async () => {
        keepBtn.dispatchEvent(new Event("pointerdown", { bubbles: true }));
        keepBtn.click();
      });
      await pass(200);
      expect(pushSpy).toHaveBeenCalledTimes(1);
    } finally {
      earlier.close();
      FakeBroadcastChannel.all.clear();
      (globalThis as unknown as { BroadcastChannel: typeof BroadcastChannel }).BroadcastChannel = savedBC;
      pushSpy.mockRestore();
      clock.mockRestore();
      delete (window.history as { length?: number }).length;
    }
  });
});
