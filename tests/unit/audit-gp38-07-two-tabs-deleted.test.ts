// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import { availableTextFont, customFontList, loadTextFonts, registerCustomFont, resetCustomFontsForTests, textFontLabel } from "@/lib/textFonts";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { LEGACY_PROJECT_SHAPES_MIGRATED_KEY } from "@/lib/storageMigration";
import { designSaveState } from "@/lib/leaveGuard";
import type { WorkplaneNote, WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type ViewProps = { shapes: WorkplaneShape[]; notes: WorkplaneNote[]; onUpdateShape: (id: string, patch: object) => void };
const seen = vi.hoisted(() => ({
  view: null as unknown,
  stored: new Map<string, { id: string; revision: number; lylPackage: Uint8Array }>(),
  refuses: false,
  holdWrite: null as null | Promise<void>,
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
  TopActionPanel: () => null,
}));
vi.mock("@/lib/sketchDraftStore", async (original) => ({
  ...(await original<object>()),
  loadSketchDraft: async () => null,
  saveSketchDraft: async () => undefined,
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
          get: (id: string) => run(() => (name === "projectShapes" ? seen.stored.get(id) : undefined)),
          getAllKeys: () => run(() => (name === "projectShapes" ? [...seen.stored.keys()] : [])),
          getAll: () => run(() => []),
          delete: (id: string) => run(() => void seen.stored.delete(id)),
          openCursor: () => run(() => null),
          index: () => ({ openCursor: () => run(() => null), getAllKeys: () => run(() => []) }),
          put: (record: { id: string; revision: number; lylPackage: Uint8Array }) => {
            const finish = () => {
              if (seen.refuses) {
                transaction.error = new DOMException("full", "QuotaExceededError");
                void Promise.resolve().then(() => (transaction.onabort as (() => void) | undefined)?.());
                return;
              }
              run(() => void seen.stored.set(record.id, record));
            };
            if (seen.holdWrite) {
              open += 1;
              void seen.holdWrite.then(() => { open -= 1; finish(); });
              return {};
            }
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

const PICTURE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const realPause = globalThis.setTimeout;
const saved = { fetch: globalThis.fetch, matchMedia: window.matchMedia };
let root: Root | null = null;
let host: HTMLElement | null = null;

async function pass(ms: number) {
  for (let left = ms; left > 0; left -= 100) {
    await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(100, left)); });
    if (left % 500 === 0) await act(async () => { await new Promise((resolve) => realPause(resolve, 0)); });
  }
  for (let turn = 0; turn < 6; turn += 1) await act(async () => { await new Promise((resolve) => realPause(resolve, 2)); });
}
async function until(ready: () => unknown, what: string) {
  for (let turn = 0; turn < 600; turn += 1) {
    if (ready()) return;
    await act(async () => { await vi.advanceTimersByTimeAsync(20); });
    await act(async () => { await new Promise((resolve) => realPause(resolve, 2)); });
  }
  throw new Error(`${what} never came`);
}

const server = {
  bytes: new Uint8Array(),
  revision: 1,
  fileName: "Part.lyl",
  refuseGet: false,
};
const etag = () => `r${server.revision}`;
const listed = () => ({ fileName: server.fileName, name: "Part", path: "", updatedAt: 1, size: server.bytes.length, revision: etag() });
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
    if (!query.get("fileName")) return json({ enabled: true, path: "", total: server.bytes.length ? 1 : 0, folders: [], projects: server.bytes.length ? [listed()] : [] });
    if (server.refuseGet) return json({ error: "down" }, 503);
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
  return json({ project: listed() });
}

const box = (id: string, width: number) => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 0, z: 0 }), id, name: id, width }) as WorkplaneShape;

async function makeServerDesign(withFont?: string) {
  const { exportLylProject } = await import("@/lib/lylProject");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const shapes: WorkplaneShape[] = [box("a", 20)];
  if (withFont) {
    const glyph = { ha: 700, x_min: 0, x_max: 600, o: "m 0 0 l 600 0 l 300 700 l 0 0 " };
    registerCustomFont({ id: withFont, name: "SecretFont", data: { glyphs: { A: glyph, " ": { ...glyph, o: "" } }, familyName: "SecretFont", ascender: 800, descender: -200, underlinePosition: -100, underlineThickness: 50, boundingBox: { xMin: 0, xMax: 600, yMin: -200, yMax: 800 }, resolution: 1000, original_font_information: {} } as never }, true);
    shapes.push({ id: "t1", name: "Text", kind: "text", color: "#d99000", x: 0, y: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 8, height: 3, rotation: 0, text: "A", font: withFont } as unknown as WorkplaneShape);
  }
  const canonical = shapes.map(canonicalizeShape);
  server.bytes = await exportLylProject({
    projectId: "theirs", projectName: "Part", createdAt: 1, modifiedAt: 2, shapes: canonical, notes: [], attachments: [], assets: [],
    history: [editorHistoryEntry(canonical, [], [])], historyIndex: 0,
    workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  } as never);
  server.revision += 1;
  if (withFont) resetCustomFontsForTests();
}

async function openStartPage(ready = ".project-card") {
  await act(async () => root?.unmount());
  host?.remove();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(createElement(Home)));
  await until(() => host!.querySelector(ready), "the page");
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
const designs = () => JSON.parse(localStorage.getItem("layerling.projects") ?? "[]") as { id: string; name: string; sharedProject?: { revision: string; fileName: string } }[];
async function otherTab(change: (list: ReturnType<typeof designs>) => ReturnType<typeof designs>) {
  const next = JSON.stringify(change(designs()));
  localStorage.setItem("layerling.projects", next);
  await act(async () => void window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: next })));
  await pass(300);
}

vi.setConfig({ testTimeout: 90_000, hookTimeout: 120_000 });

beforeAll(async () => {
  await loadTextFonts();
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
  Object.assign(server, { bytes: new Uint8Array(), revision: 1, fileName: "Part.lyl", refuseGet: false });
  Object.assign(seen, { view: null, refuses: false, holdWrite: null });
  seen.stored.clear();
  resetCustomFontsForTests();
  await makeServerDesign();
});
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = null;
});

describe("Audit gp38-07: two-tab deletion cleanup and settledInOtherTab passing fonts", () => {
  it("clears unsaved state and beforeunload warning when another tab deletes a design whose save failed", async () => {
    await openStartPage();
    await openCard();
    const id = designs()[0].id;
    seen.refuses = true;
    await act(async () => view().onUpdateShape("a", { width: 35 }));
    await pass(3000);
    expect(designSaveState().unsaved).toBe(true);

    localStorage.setItem(`layerling.deletedDesign.${id}`, String(Date.now()));
    await otherTab((list) => list.filter((project) => project.id !== id));
    await pass(1000);

    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect([designSaveState().unsaved, event.defaultPrevented, document.querySelector(".editor-stage")]).toEqual([false, false, null]);
    // The editor closed, and the start page says why (browser check of the bundle, 27.12.2026).
    expect(document.body.textContent).toContain(t("notice.deletedInOtherTab", { name: "Part" }));
  });

  it("does not re-mark a design unsaved when an in-flight IndexedDB write fails after another tab deleted it", async () => {
    await openStartPage();
    await openCard();
    const id = designs()[0].id;
    let release = () => {};
    seen.holdWrite = new Promise<void>((resolve) => { release = resolve; });
    seen.refuses = true;
    await act(async () => view().onUpdateShape("a", { width: 42 }));
    await pass(1500);

    localStorage.setItem(`layerling.deletedDesign.${id}`, String(Date.now()));
    await otherTab((list) => list.filter((project) => project.id !== id));
    release();
    await pass(1500);

    expect(designSaveState().unsaved).toBe(false);
  });

  it("settledInOtherTab reads another tab's stored copy in passing without leaking its custom font", async () => {
    const customId = "custom:1234567890abcdef";
    await makeServerDesign(customId);
    await openStartPage();
    await openCard();
    const id = designs()[0].id;
    await home();
    await act(async () => root?.unmount());
    host?.remove();
    resetCustomFontsForTests();
    const keptKey = `layerling.serverBase.${id}`;
    const kept = JSON.parse(localStorage.getItem(keptKey)!);
    kept.tab = "other-tab-id";
    localStorage.setItem(keptKey, JSON.stringify(kept));
    await openStartPage();
    expect(customFontList()).toEqual([]);

    server.refuseGet = true;
    await act(async () => document.querySelector<HTMLButtonElement>(".shared-project-card .project-card-open")!.click());
    await pass(2000);
    expect([customFontList().map((font) => font.id), availableTextFont(customId), textFontLabel(customId)]).toEqual([[], undefined, null]);
  });
});
