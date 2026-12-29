// @vitest-environment jsdom
import path from "node:path";
import { pathToFileURL } from "node:url";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { shapeFromRevolvedSketchProfile } from "@/lib/editorSketchCad";
import { shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A revolved body is built again when its sweep or its fineness changes, and its middle moves. Its own turning point
 * stays where it was put in the world (gp44-01, noticed beside it).
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

type Answer = { ok: boolean; error?: string; data?: { view?: string; normal?: number[] } };
const seen = vi.hoisted(() => ({ view: null as unknown }));
const shapesNow = () => (seen.view as { shapes: WorkplaneShape[] }).shapes;

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => { seen.view = props; return null; },
}));

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await getManifoldRuntime();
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


async function openEditor(bodies: WorkplaneShape[]) {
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
  const shapes = bodies.map(canonicalizeShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
    initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let count = 0;
  return async (action: string, params: object = {}) => {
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

describe("a revolved body's own turning point", () => {
  it("stays in its place when the body is built again", async () => {
    const profile = {
      points: [[0, 0], [-10, 0], [-10, -20], [0, -20]].map(([x, z], index) => ({ id: `p${index}`, x, z })),
      segments: [0, 1, 2, 3].map((index) => ({ id: `s${index}`, kind: "line" as const, startId: `p${index}`, endId: `p${(index + 1) % 4}` })),
    };
    const made = await shapeFromRevolvedSketchProfile(profile, { startAngle: 0, sweepAngle: 90, sides: 24, quality: 1 });
    const placed = { ...made!, id: "r", x: 30, z: 5, elevation: 4, rotation: 25 } as WorkplaneShape;
    const spot = { x: 41, y: 9, z: -7 };
    await openEditor([{ ...placed, rotationPivot: shapePivotFromWorld(placed, spot) }]);
    const before = shapesNow()[0];
    await act(async () => (seen.view as { onUpdateShape: (id: string, patch: object) => void }).onUpdateShape("r", { sketchRevolve: { ...before.sketchRevolve, sweepAngle: 200 } }));
    for (let round = 0; round < 100 && shapesNow()[0].sketchRevolve?.sweepAngle !== 200; round += 1) {
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 50)); });
    }
    const after = shapesNow()[0];
    expect(after.sketchRevolve?.sweepAngle).toBe(200);
    // The middle has moved, so keeping the point as the body holds it would not do.
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(1);
    const at = shapePivotWorld(after)!;
    expect(at).toBeTruthy();
    expect(Math.hypot(at.x - spot.x, at.y - spot.y, at.z - spot.z)).toBeLessThan(1e-3);
  });
});
