// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { mcpValidateCheckLayersParams } from "@/lib/layerlingMcpProtocol";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-63: MCP tools must reject out-of-range and wrong-type arguments with plain errors naming
 * the argument (never silently clamping or defaulting without reporting it) and leave the scene unchanged.
 * Covers text_block, magnet_pocket, check_layers, cut_out, and punch.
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
beforeAll(async () => {
  await loadTextFonts();
  await import("@/components/LayerlingEditor");
}, 240000);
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
  const box = canonicalizeShape({ id: "box-1", kind: "box", name: "Box", x: 0, z: 0, elevation: 0, width: 30, depth: 30, height: 20, size: 30, rotation: 0, color: "#cc8844" } as WorkplaneShape);
  const cyl = canonicalizeShape({ id: "cyl-1", kind: "cylinder", name: "Cyl", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 24, size: 10, rotation: 0, color: "#4488cc" } as WorkplaneShape);
  const text = canonicalizeShape({ id: "text-1", kind: "text", name: "Text", text: "Hi", x: 0, z: 40, elevation: 0, width: 20, depth: 10, height: 4, size: 10, rotation: 0, color: "#44cc88" } as WorkplaneShape);
  const initial = [box, cyl, text];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-range", projectName: "RangeVal", projectRevision: 1, initialShapes: initial,
    initialHistory: [editorHistoryEntry(initial, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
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

describe("Audit gp35-63: MCP range and type validation (text_block, magnet_pocket, check_layers, cut_out, punch)", () => {
  it("validates check_layers documented bounds without silently clamping", () => {
    expect(() => mcpValidateCheckLayersParams({ layerHeight: 0.03 })).toThrow(/layerHeight/);
    expect(() => mcpValidateCheckLayersParams({ layerHeight: 1.5 })).toThrow(/layerHeight/);
    expect(() => mcpValidateCheckLayersParams({ nozzle: 0.05 })).toThrow(/nozzle/);
    expect(() => mcpValidateCheckLayersParams({ nozzle: 2.5 })).toThrow(/nozzle/);
    expect(() => mcpValidateCheckLayersParams({ overhangHint: 10 })).toThrow(/overhangHint/);
    expect(() => mcpValidateCheckLayersParams({ overhangProblem: 90 })).toThrow(/overhangProblem/);
    expect(() => mcpValidateCheckLayersParams({ bridgeSpan: 0.5 })).toThrow(/bridgeSpan/);
    expect(() => mcpValidateCheckLayersParams({ minWall: 15 })).toThrow(/minWall/);
    // Valid values still pass.
    expect(() => mcpValidateCheckLayersParams({ layerHeight: 0.2, nozzle: 0.4, overhangHint: 45, overhangProblem: 60, bridgeSpan: 10, minWall: 0 })).not.toThrow();
  });

  it("rejects out-of-range and wrong-type arguments in text_block, magnet_pocket, cut_out, and punch without mutating the scene", async () => {
    const editor = await openEditor();
    const before = await editor.sceneKey();

    // text_block
    for (const [params, arg] of [
      [{ id: "text-1", lines: ["A", "B"], align: 12345 }, /align/],
      [{ id: "text-1", lines: ["A", "B"], gap: -1 }, /gap/],
      [{ id: "text-1", lines: ["A", "B"], gap: 101 }, /gap/],
      [{ id: "text-1", lines: ["A", "B"], gap: "wide" }, /gap/],
      [{ id: "text-1", lines: ["A", "B"], step: 20 }, /step/],
      [{ id: "text-1", lines: ["A", "B"], step: 201 }, /step/],
      [{ id: "text-1", lines: ["A", "B"], step: "big" }, /step/],
    ] as const) {
      const res = await editor.run("text_block", params);
      expect(res.ok, JSON.stringify(params)).toBe(false);
      expect(res.error, JSON.stringify(params)).toMatch(arg);
      expect(await editor.sceneKey()).toBe(before);
    }

    // magnet_pocket
    for (const [params, arg] of [
      [{ targetId: "box-1", targetFace: "top", diameter: 0.5, height: 2, dryRun: true }, /diameter/],
      [{ targetId: "box-1", targetFace: "top", diameter: 31, height: 2, dryRun: true }, /diameter/],
      [{ targetId: "box-1", targetFace: "top", diameter: 6, height: 0.4, dryRun: true }, /height/],
      [{ targetId: "box-1", targetFace: "top", diameter: 6, height: 11, dryRun: true }, /height/],
      [{ targetId: "box-1", targetFace: "top", diameter: 6, height: 2, gap: 0.6, dryRun: true }, /gap/],
      [{ targetId: "box-1", targetFace: "top", diameter: 6, height: 2, gap: -0.31, dryRun: true }, /gap must be from -0.3 to 0.5/],
      [{ targetId: "box-1", targetFace: "top", diameter: 6, height: 2, chamfer: -0.1, dryRun: true }, /chamfer must be from 0 to 1/],
      [{ targetId: "box-1", targetFace: "top", diameter: 6, height: 2, chamfer: 1.1, dryRun: true }, /chamfer/],
      [{ targetId: "box-1", targetFace: "top", diameter: 6, height: 2, chamfer: "wide", dryRun: true }, /chamfer/],
      [{ targetId: "box-1", targetFace: "top", diameter: 6, height: 2, dryRun: "yes" }, /dryRun/],
      [{ targetId: "box-1", targetFace: "top", point: "bad", dryRun: true }, /point/],
      [{ targetId: "box-1", targetFace: "top", normal: "bad", dryRun: true }, /normal/],
    ] as const) {
      const res = await editor.run("magnet_pocket", params);
      expect(res.ok, JSON.stringify(params)).toBe(false);
      expect(res.error, JSON.stringify(params)).toMatch(arg);
      expect(await editor.sceneKey()).toBe(before);
    }
    // A press fit with a chamfered opening, at the ends of what is documented (Discussion #2963).
    for (const [params, want] of [
      [{ gap: -0.3, chamfer: 1 }, { pocketDiameter: 5.4, chamfer: 1 }],
      [{ height: 0.5, chamfer: 1 }, { chamfer: 0.35 }],
    ] as const) {
      const res = await editor.run("magnet_pocket", { targetId: "box-1", targetFace: "top", diameter: 6, height: 2, dryRun: true, ...params });
      expect(res.ok, JSON.stringify(res)).toBe(true);
      expect(res.data, JSON.stringify(params)).toMatchObject({ made: false, ...want });
    }

    // cut_out
    for (const [params, arg] of [
      [{ partId: "cyl-1", hostId: "box-1", clearance: -1 }, /clearance/],
      [{ partId: "cyl-1", hostId: "box-1", clearance: 11 }, /clearance/],
      [{ partId: "cyl-1", hostId: "box-1", clearance: "wide" }, /clearance/],
      [{ partId: "cyl-1", hostId: "box-1", keepBoth: "yes" }, /keepBoth/],
    ] as const) {
      const res = await editor.run("cut_out", params);
      expect(res.ok, JSON.stringify(params)).toBe(false);
      expect(res.error, JSON.stringify(params)).toMatch(arg);
      expect(await editor.sceneKey()).toBe(before);
    }

    // punch
    for (const [params, arg] of [
      [{ punchId: "cyl-1", targetId: "box-1", direction: "bogus" }, /direction/],
      [{ punchId: "cyl-1", targetId: "box-1", direction: 123 }, /direction/],
      [{ punchId: "cyl-1", targetId: "box-1", clearance: -1 }, /clearance/],
      [{ punchId: "cyl-1", targetId: "box-1", clearance: 99 }, /clearance/],
      [{ punchId: "cyl-1", targetId: "box-1", clearance: "wide" }, /clearance/],
    ] as const) {
      const res = await editor.run("punch", params);
      expect(res.ok, JSON.stringify(params)).toBe(false);
      expect(res.error, JSON.stringify(params)).toMatch(arg);
      expect(await editor.sceneKey()).toBe(before);
    }
  });
});
