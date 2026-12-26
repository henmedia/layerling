// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/* Audit gp37 E1 on the real editor: the views and the export window in the history view, and keys that are held. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type Answer = { ok: boolean; error?: string; data?: { mode?: string } };
const seen = vi.hoisted(() => ({ view: null as unknown, tools: null as unknown }));
const view = () => seen.view as { shapes: WorkplaneShape[]; onSelectShape: (id: string) => void };
const tools = () => seen.tools as { historyViewActive: boolean; interactiveHelpActive: boolean; onHistoryView: () => void };

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => { seen.view = props; return null; },
}));
vi.mock("@/components/workplane/SecondaryToolbar", async (original) => ({
  ...(await original<object>()),
  SecondaryToolbar: (props: unknown) => { seen.tools = props; return null; },
}));

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => {
  await import("@/components/LayerlingEditor");
  // Loaded when first opened: here already, so that the window stands right after the key.
  await import("@/components/workplane/TopActionPanel");
}, 600000);
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

async function openEditor() {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const queue: object[] = [];
  const answers = new Map<string, (answer: Answer) => void>();
  let wake = () => {};
  vi.stubGlobal("fetch", async (_url: string, init?: { body?: string; signal?: AbortSignal }) => {
    const asked = init?.body ? JSON.parse(init.body) : {};
    while (asked.type === "poll" && !queue.length) {
      await new Promise<void>((resolve, reject) => {
        wake = resolve;
        init?.signal?.addEventListener("abort", () => reject(new DOMException("closed", "AbortError")));
      });
    }
    if (asked.type === "result") answers.get(asked.result.commandId)?.(asked.result);
    return { ok: true, json: async () => (asked.type === "poll" ? { command: queue.shift() } : { ok: true }) };
  });
  const at = (x: number) => [canonicalizeShape({ id: "box", kind: "box", name: "box", x, z: 0, elevation: 0, width: 20, depth: 20, height: 20, rotation: 0, color: "#cc8844" } as unknown as WorkplaneShape)];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: at(0),
    initialHistory: [at(5), at(0)].map((shapes) => editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())), initialHistoryIndex: 1,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let count = 0;
  return async (action: string, params: object) => {
    let answer!: Answer;
    await act(async () => {
      const id = `c${count += 1}`;
      const answered = new Promise<Answer>((resolve) => answers.set(id, resolve));
      queue.push({ id, action, params });
      wake();
      answer = await answered;
    });
    return answer;
  };
}

/** A key as the browser sends it, and whether it was kept from the browser. */
async function press(key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key, code: `Key${key.toUpperCase()}`, bubbles: true, cancelable: true, ...init });
  await act(async () => { document.body.dispatchEvent(event); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 60)); });
  return event.defaultPrevented;
}
const viewMode = () => document.documentElement.getAttribute("data-view-mode");
const exportOpen = () => Boolean(container!.querySelector(".top-action-panel"));

describe("preview and presentation in the history view (E1.2)", () => {
  it("do not come by key or by the bridge, and one that is on can be left by both", async () => {
    const run = await openEditor();
    await act(async () => tools().onHistoryView());
    expect(tools().historyViewActive).toBe(true);
    expect(await press("f", { ctrlKey: true, altKey: true })).toBe(true);
    await press("p", { ctrlKey: true, altKey: true });
    expect(viewMode()).toBeNull();
    const refused = await run("view_mode", { mode: "presentation" });
    expect(refused.ok).toBe(false);
    expect(refused.error).toContain("history view is open");
    expect(viewMode()).toBeNull();

    // On before the history view: it stays, does not change into the other one, and goes.
    await run("set_history_view", { open: false });
    expect((await run("view_mode", { mode: "preview" })).data?.mode).toBe("preview");
    expect((await run("set_history_view", { open: true })).ok).toBe(true);
    await press("f", { ctrlKey: true, altKey: true });
    expect(viewMode()).toBe("preview");
    expect((await run("view_mode", { mode: "off" })).data?.mode).toBe("off");
    expect(viewMode()).toBeNull();

    await run("set_history_view", { open: false });
    await press("p", { ctrlKey: true, altKey: true });
    expect(viewMode()).toBe("preview");
    await run("set_history_view", { open: true });
    await press("p", { ctrlKey: true, altKey: true });
    expect(viewMode()).toBeNull();
    expect(tools().historyViewActive).toBe(true);
  });
});

describe("the export window in the history view (E1.3)", () => {
  it("opens with Ctrl+E, and Esc closes it before the history view", async () => {
    await openEditor();
    await act(async () => tools().onHistoryView());
    expect(await press("e", { ctrlKey: true })).toBe(true);
    expect(exportOpen()).toBe(true);
    expect(await press("e", { ctrlKey: true, repeat: true })).toBe(true);
    expect(exportOpen()).toBe(true);
    await press("Escape");
    expect(exportOpen()).toBe(false);
    expect(tools().historyViewActive).toBe(true);
    await press("Escape");
    expect(tools().historyViewActive).toBe(false);
  });
});

describe("a held key in the editor (E1.4, E1.5)", () => {
  it("duplicates and opens once, still kept from the browser", async () => {
    await openEditor();
    await act(async () => view().onSelectShape("box"));
    expect(await press("d", { ctrlKey: true })).toBe(true);
    expect(view().shapes).toHaveLength(2);
    expect(await press("d", { ctrlKey: true, repeat: true })).toBe(true);
    expect(view().shapes).toHaveLength(2);
    await press("e", { ctrlKey: true });
    expect(await press("e", { ctrlKey: true, repeat: true })).toBe(true);
    expect(exportOpen()).toBe(true);
  });

  it("switches the Interactive Help on and leaves it on", async () => {
    await openEditor();
    expect(await press("F1", { shiftKey: true })).toBe(true);
    expect(tools().interactiveHelpActive).toBe(true);
    expect(await press("F1", { shiftKey: true, repeat: true })).toBe(true);
    expect(tools().interactiveHelpActive).toBe(true);
  });
});
