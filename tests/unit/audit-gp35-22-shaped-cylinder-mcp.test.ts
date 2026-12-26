// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { MIN_SHAPED_WALL, shapedCylinderPlan } from "@/lib/shapedCylinder";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-22: shapedCylinder MCP create_shape / update_object and mcpShapeSummary must match the built body
 * and ShapeInspector: reject invalid shapedBottomMode, clamp positive shapedWall below MIN_SHAPED_WALL (0.4 mm),
 * preserve shapedBottom when switching from follow/mirror to own, and report built values from shapedCylinderPlan.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: () => null,
}));

type Answer = { ok: boolean; error?: string; data?: { object?: { id: string; settings?: Record<string, unknown> } } };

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

async function openEditor() {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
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
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-shaped", projectName: "Shaped", projectRevision: 1, initialShapes: [],
    initialHistory: [editorHistoryEntry([], [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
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
  return { run };
}

describe("Audit gp35-22: shapedCylinder summary matches built plan and ShapeInspector", () => {
  it("reports built clamped rim, wall, and followed bottom values matching ShapeInspector", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "shapedCylinder")!;
    const raw = canonicalizeShape({
      ...makeShapeFromAsset(asset),
      id: "sc-1",
      width: 40,
      depth: 40,
      height: 14,
      shapedTop: 4,
      shapedBottomMode: "follow",
      shapedBottom: 0,
      shapedTopRim: 50,
      shapedBottomRim: 50,
      shapedWall: 50,
    } as WorkplaneShape);
    const plan = shapedCylinderPlan({ width: 40, depth: 40, height: 14 }, raw);
    const summary = mcpShapeSummary(raw).settings as Record<string, unknown>;

    // Render ShapeInspector and compare every numeric shaped* field against mcpShapeSummary.
    const host = document.createElement("div");
    document.body.appendChild(host);
    const inspectorRoot = createRoot(host);
    act(() => inspectorRoot.render(createElement(ShapeInspector, {
      shape: raw, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: vi.fn(), onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
    })));
    for (let level = 0; level < 3; level += 1) {
      host.querySelectorAll<HTMLButtonElement>('button.property-card-header[aria-expanded="false"]').forEach((button) => act(() => button.click()));
    }
    for (const id of ["shapedTop", "shapedBottom", "shapedTopRim", "shapedBottomRim", "shapedWall"] as const) {
      const field = host.querySelector<HTMLInputElement>(`label.range-property[data-property="${id}"] input[type="text"]`);
      expect(field, id).toBeTruthy();
      expect(Number(summary[id]), id).toBeCloseTo(Number(field!.value), 2);
    }
    expect(Number(summary.shapedBottom)).toBeCloseTo(plan.bottom, 2);
    expect(Number(summary.shapedWall)).toBeLessThan(20);
    expect(Number(summary.shapedTopRim)).toBeLessThan(10);
    act(() => inspectorRoot.unmount());
    host.remove();
  });
});

describe("Audit gp35-22: shapedCylinder MCP validation and update parity", () => {
  it("refuses invalid shapedBottomMode on create_shape and update_object", async () => {
    const editor = await openEditor();
    const badCreate = await editor.run("create_shape", { kind: "shapedCylinder", shapedBottomMode: "bogus" });
    expect(badCreate.ok).toBe(false);
    expect(badCreate.error).toMatch(/shapedBottomMode/i);

    const created = await editor.run("create_shape", { kind: "shapedCylinder", shapedTop: 4, shapedBottomMode: "follow" });
    expect(created.ok).toBe(true);
    const id = created.data!.object!.id;

    const badUpdate = await editor.run("update_object", { id, shapedBottomMode: "bogus" });
    expect(badUpdate.ok).toBe(false);
    expect(badUpdate.error).toMatch(/shapedBottomMode/i);
  });

  it("clamps positive shapedWall below MIN_SHAPED_WALL to 0.4 mm on update_object and preserves followed bottom when switching to own", async () => {
    const editor = await openEditor();
    const created = await editor.run("create_shape", { kind: "shapedCylinder", shapedTop: 4, shapedBottomMode: "follow" });
    expect(created.ok).toBe(true);
    const id = created.data!.object!.id;
    expect(created.data!.object!.settings?.shapedBottom).toBeCloseTo(-4, 2);

    const thinWall = await editor.run("update_object", { id, shapedWall: 0.1 });
    expect(thinWall.ok).toBe(true);
    expect(thinWall.data!.object!.settings?.shapedWall).toBeCloseTo(MIN_SHAPED_WALL, 4);

    // Switching shapedBottomMode from follow to own without naming shapedBottom preserves the built -4 bulge, matching ShapeInspector.
    const own = await editor.run("update_object", { id, shapedBottomMode: "own" });
    expect(own.ok).toBe(true);
    expect(own.data!.object!.settings?.shapedBottomMode).toBe("own");
    expect(own.data!.object!.settings?.shapedBottom).toBeCloseTo(-4, 2);

    // Resetting shapedWall to 0 makes it solid again.
    const solid = await editor.run("update_object", { id, shapedWall: 0 });
    expect(solid.ok).toBe(true);
    expect(solid.data!.object!.settings?.shapedWall).toBe(0);
  });
});
