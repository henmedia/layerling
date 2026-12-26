// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { idleSettingNote, withIdleSettingNote } from "@/lib/mcpIdleSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * GP33-84: a setting that does nothing without another one is named in the answer. The bridge of the real editor for what
 * needs no kernel, the function behind it for the rest.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock("@/components/WorkplaneViewport", async (original) => ({ ...(await original<object>()), WorkplaneViewport: () => null }));

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 240000);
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

const body = (id: string, more: object = {}) => ({ id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 40, depth: 40, height: 20, rotation: 0, color: "#cc8844", ...more }) as unknown as WorkplaneShape;

type Answer = { ok: boolean; error?: string; data?: { note?: string } };
async function ask(action: string, params: object): Promise<Answer> {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const queue: object[] = [];
  let answered = (_answer: Answer) => {};
  let wake = () => {};
  vi.stubGlobal("fetch", async (_url: string, init?: { body?: string; signal?: AbortSignal }) => {
    const asked = init?.body ? JSON.parse(init.body) : {};
    while (asked.type === "poll" && !queue.length) {
      await new Promise<void>((resolve, reject) => {
        wake = resolve;
        init?.signal?.addEventListener("abort", () => reject(new DOMException("closed", "AbortError")));
      });
    }
    if (asked.type === "result") answered(asked.result);
    return { ok: true, json: async () => (asked.type === "poll" ? { command: queue.shift() } : { ok: true }) };
  });
  const shapes = [body("box")].map(canonicalizeShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
    initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let answer!: Answer;
  await act(async () => {
    const wait = new Promise<Answer>((resolve) => { answered = resolve; });
    queue.push({ id: "c1", action, params });
    wake();
    answer = await wait;
  });
  return answer;
}

describe("gp33-84: a setting without effect is named in the answer", () => {
  it("gp33-84 a loose insert for a Nordic Box without dividers", async () => {
    const box = { kind: "skadis", skadisPart: "bin", width: 80, depth: 60, height: 60, skadisDividerInsert: true };
    const without = await ask("create_shape", box);
    expect(without.error).toBeUndefined();
    expect(without.data!.note).toMatch(/^skadisDividerInsert had no effect/);
    await act(async () => root?.unmount());
    // Asked for, but the box is too small for them: not said to be missing.
    const crowded = await ask("create_shape", { ...box, width: 24, skadisDividersX: 10 });
    expect(crowded.data!.note).toMatch(/has none, or no room for them\.$/);
    await act(async () => root?.unmount());
    const having = await ask("create_shape", { ...box, skadisDividersX: 2 });
    expect(having.error).toBeUndefined();
    expect(having.data).not.toHaveProperty("note");
  });

  it("gp33-84 click steps of a slide lid", () => {
    expect(idleSettingNote("make_lid", { type: "slide", slideStops: true }, { type: "slide", slide: { side: "front" } }, [])).toMatch(/^slideStops had no effect/);
    expect(idleSettingNote("make_lid", { type: "plug", slideStops: true, clickBumps: true }, { type: "plug" }, [])).toMatch(/^slideStops had no effect/);
    expect(idleSettingNote("make_lid", { type: "slide", slideStops: true, clickBumps: true }, { slide: { stops: 3 } }, [])).toBeNull();
    expect(idleSettingNote("make_lid", { type: "slide", slideStops: false }, { slide: {} }, [])).toBeNull();
    // One bump at the far end also stops a lid without a divider on its way; the bumps' own settings need the stops.
    expect(idleSettingNote("make_lid", { type: "slide", slideStops: true, slideStopBumps: "one", clickBumps: true }, { slide: { stops: 0, stopBumps: 1 } }, [])).toBeNull();
    expect(idleSettingNote("make_lid", { type: "slide", clickBumps: true, slideStopHeight: 0.2 }, { slide: {} }, [])).toMatch(/^slideStopHeight had no effect/);
  });

  it("gp33-84 the settings of a loose insert that was not asked for", () => {
    expect(idleSettingNote("hollow_object", { insertKnob: "bar", insertPlay: 0.3 }, { object: {} }, [])).toMatch(/^insertKnob, insertPlay had no effect/);
    expect(idleSettingNote("hollow_object", { insertKnob: "bar", dividerInsert: true }, { object: {} }, [])).toBeNull();
    expect(idleSettingNote("hollow_object", { thickness: 2 }, { object: {} }, [])).toBeNull();
  });

  it("gp33-84 behind a note the answer already has", () => {
    expect(withIdleSettingNote("make_lid", { slideStops: true }, { note: "One." }, []).note).toMatch(/^One\. slideStops had/);
    const answer = { note: "One." };
    expect(withIdleSettingNote("make_lid", {}, answer, [])).toBe(answer);
  });
});
