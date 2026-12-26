// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { historyViewMcpCommand, type HistoryViewMcpContext } from "@/components/workplane/historyViewMcp";
import { editorHistoryEntry } from "@/lib/editorHistory";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-63: MCP export, sketch-from, view, build_plates, reference points, import_file,
 * and historyViewMcp handlers must reject wrong-type enum/string/boolean/integer arguments naming
 * the argument instead of silently falling back to defaults.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: () => null,
}));

type Answer = { ok: boolean; error?: string; data?: Record<string, unknown> };

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 240000);
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  window.layerlingCaptureView = () => "data:image/png;base64," + "A".repeat(140);
  window.layerlingCaptureImage = () => "data:image/png;base64," + "A".repeat(140);
});
afterEach(async () => {
  delete window.layerlingCaptureView;
  delete window.layerlingCaptureImage;
  await act(async () => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

async function openEditor() {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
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
  const box = canonicalizeShape({ id: "box-1", kind: "box", name: "Box", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844" } as WorkplaneShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-io", projectName: "IoVal", projectRevision: 1, initialShapes: [box],
    initialHistory: [editorHistoryEntry([box], [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let count = 0;
  const run = async (action: string, params: object = {}) => {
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
  const sceneKey = async () => JSON.stringify((await run("get_scene")).data?.shapes);
  return { run, sceneKey };
}

describe("Audit gp35-63: MCP I/O, view, plates, reference points, and history validation", () => {
  it("rejects wrong-type arguments in historyViewMcpCommand while keeping null omitted", () => {
    const entries = [editorHistoryEntry([], [], []), editorHistoryEntry([], [], [])];
    const ctx: HistoryViewMcpContext = {
      entries: () => entries,
      current: () => 1,
      showing: () => null,
      openView: () => {},
      closeView: () => {},
      showState: () => {},
      goToState: () => false,
      busy: () => false,
      clearHistory: () => 0,
      deleteSteps: () => 0,
      bringBack: () => [],
      openGroups: () => 0,
      summary: (shape) => shape.id,
    };
    expect(() => historyViewMcpCommand("set_history_view", { open: "yes" }, ctx)).toThrow(/open/);
    expect(() => historyViewMcpCommand("set_history_view", { apply: "yes" }, ctx)).toThrow(/apply/);
    expect(() => historyViewMcpCommand("set_history_view", { steps: "yes" }, ctx)).toThrow(/steps/);
    expect(() => historyViewMcpCommand("set_history_view", { index: "bad" }, ctx)).toThrow(/index/);
    expect(() => historyViewMcpCommand("set_history_view", { index: 0.5 }, ctx)).toThrow(/index/);
    expect(() => historyViewMcpCommand("delete_history_steps", { steps: [0, "bad"], confirm: true }, ctx)).toThrow(/steps/);
    // null still counts as omitted.
    expect(() => historyViewMcpCommand("set_history_view", { open: null, index: null }, ctx)).not.toThrow();
  });

  it("rejects wrong-type arguments in export, sketch-from, capture_image, build_plates, add_reference_points, and import_file", async () => {
    const editor = await openEditor();
    const before = await editor.sceneKey();

    const cases: Array<[string, Record<string, unknown>, RegExp]> = [
      ["export_section_svg", { axis: 12345 }, /axis/],
      ["sketch_from_section", { axis: 12345 }, /axis/],
      ["sketch_from_face", { id: "box-1", face: 12345 }, /face/],
      ["set_workplane", { id: "box-1", face: 12345 }, /face/],
      ["set_workplane", { reset: true, id: 12345 }, /id/],
      ["set_workplane", { reset: true, face: "bogus" }, /face/],
      ["set_workplane", { reset: true, flip: "yes" }, /flip/],
      ["set_workplane", { reset: true, visible: "yes" }, /visible/],
      ["export_drawing", { ids: ["box-1"], format: 12345 }, /format/],
      ["export_mesh", { ids: ["box-1"], format: 12345 }, /format/],
      ["export_mesh", { ids: ["box-1"], format: "svg", view: 12345 }, /view/],
      ["export_mesh", { ids: ["box-1"], format: "svg", view: "current", lines: 12345 }, /lines/],
      ["capture_image", { face: 12345 }, /face/],
      ["capture_image", { face: "home", clean: "yes" }, /clean/],
      ["capture_image", { face: "home", plate: "yes" }, /plate/],
      ["capture_image", { face: "home", transparent: "yes" }, /transparent/],
      ["build_plates", { action: 12345 }, /action/],
      ["add_reference_points", { points: "bad" }, /points/],
      ["add_reference_points", { points: [{ x: 0, z: 0 }], at: "bogus" }, /at/],
      ["import_file", { fileName: "a.svg", text: "<svg/>", base64: 12345 }, /base64/],
      ["import_file", { fileName: "a.svg", text: "<svg/>", mtl: 12345 }, /mtl/],
      ["import_file", { fileName: "a.svg", text: 12345 }, /text/],
    ];

    for (const [action, params, pattern] of cases) {
      const res = await editor.run(action, params);
      expect(res.ok, `${action} ${JSON.stringify(params)}`).toBe(false);
      expect(res.error, `${action} ${JSON.stringify(params)}`).toMatch(pattern);
      expect(await editor.sceneKey()).toBe(before);
    }
  });
});
