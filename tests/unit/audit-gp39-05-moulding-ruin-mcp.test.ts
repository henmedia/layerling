// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { validateMouldingParams } from "@/lib/mouldingSettings";
import { referenceImageShape } from "@/lib/referenceImage";
import { LOOSE_BRICK_NAME } from "@/lib/surfaceTextureLooseBricks";
import type { WorkplaneShape } from "@/types/layerling";
// @ts-expect-error - plain JS MCP schema
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

/*
 * Audit gp39-05: MCP validation for add_moulding and break_bricks (null = left out,
 * strict type/range checks, profile+sketchId conflict, edgeIds array item checks,
 * counter-roles hidden/locked/shapeLocked/non-solid/bundle).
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
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

const box = (id: string, more: object = {}) => ({
  id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844", ...more,
}) as unknown as WorkplaneShape;

const looseBrickHouse = (id: string, more: object = {}) => ({
  id,
  kind: "box",
  name: id,
  x: 0,
  z: 0,
  elevation: 0,
  width: 20,
  depth: 20,
  height: 20,
  size: 20,
  rotation: 0,
  color: "#cc8844",
  groupOperation: "bundle",
  groupedShapes: [
    box(`${id}-wall`),
    box(`${id}-brick`, { name: LOOSE_BRICK_NAME, width: 4, depth: 2, height: 2 }),
  ],
  ...more,
}) as unknown as WorkplaneShape;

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
  const initial = bodies.map(canonicalizeShape);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p-gp39-05-mr", projectName: "MouldingRuin", projectRevision: 1, initialShapes: initial,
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

describe("audit gp39-05: validateMouldingParams and MCP schema", () => {
  it("treats null as omitted and refuses non-number width/height such as boolean or string", () => {
    expect(() => validateMouldingParams({ width: null, height: null, otherFace: null })).not.toThrow();
    for (const bad of [{ width: true }, { width: "5" }, { width: ["5"] }, { height: true }, { height: "4" }, { width: Number.NaN }, { height: Number.POSITIVE_INFINITY }]) {
      expect(() => validateMouldingParams(bad), JSON.stringify(bad)).toThrow(/width|height/);
    }
    expect(mcpShapeParams("add_moulding", { id: "a", edgeIds: "top", otherFace: null, sketchId: null, width: null })).toEqual({ id: "a", edgeIds: "top" });
    expect(mcpShapeParams("break_bricks", { id: "a", shapeId: "b", ragged: null, seed: null, wall: null })).toEqual({ id: "a", shapeId: "b" });
  });

  it("names sharpAngle bounds on add_moulding and integer seed bounds on break_bricks in the schema", () => {
    const moulding = (tools as Array<{ name: string; inputSchema: { properties: Record<string, Record<string, unknown>> } }>).find((tool) => tool.name === "layerling_add_moulding")!;
    expect(moulding.inputSchema.properties.sharpAngle).toMatchObject({ minimum: 1, maximum: 90 });
    const ruin = (tools as Array<{ name: string; inputSchema: { properties: Record<string, Record<string, unknown>> } }>).find((tool) => tool.name === "layerling_break_bricks")!;
    expect(ruin.inputSchema.properties.seed).toMatchObject({ type: "integer", minimum: 1, maximum: 999999 });
  });
});

describe("audit gp39-05: add_moulding and break_bricks through the real editor", () => {
  it("refuses contradictory profile+sketchId, bad sketchId, out-of-range sharpAngle, bad edgeIds, and counter-roles in add_moulding", async () => {
    const sketch = box("sketch-1", {
      kind: "sketch",
      sketchProfile: {
        points: [{ id: "p1", x: 0, z: 0 }, { id: "p2", x: 3, z: 0 }, { id: "p3", x: 0, z: 4 }],
        segments: [
          { id: "s1", startId: "p1", endId: "p2", kind: "line" },
          { id: "s2", startId: "p2", endId: "p3", kind: "line" },
          { id: "s3", startId: "p3", endId: "p1", kind: "line" },
        ],
      },
    });
    const refImg = referenceImageShape({ dataUrl: "data:image/png;base64,AAAA", mimeType: "image/png", pixelWidth: 10, pixelHeight: 10 }, "Plan", "img-1") as WorkplaneShape;
    const editor = await openEditor([
      box("solid-1"),
      box("hidden-1", { hidden: true }),
      box("locked-1", { locked: true }),
      box("shapelocked-1", { shapeLocked: true }),
      box("ruler-1", { kind: "ruler" }),
      refImg,
      sketch,
    ]);
    const before = await editor.sceneKey();

    const cases: Array<[Record<string, unknown>, RegExp]> = [
      [{ id: "solid-1", edgeIds: "top", profile: "cove", sketchId: "sketch-1" }, /profile|sketchId/i],
      [{ id: "solid-1", edgeIds: "top", sketchId: 123 }, /sketchId/],
      [{ id: "solid-1", edgeIds: "top", sketchId: "" }, /sketchId/],
      [{ id: "solid-1", edgeIds: "top", sharpAngle: 0 }, /sharpAngle/],
      [{ id: "solid-1", edgeIds: "top", sharpAngle: 91 }, /sharpAngle/],
      [{ id: "solid-1", edgeIds: "top", sharpAngle: "25" }, /sharpAngle/],
      [{ id: "solid-1", edgeIds: "top", width: "5" }, /width/],
      [{ id: "solid-1", edgeIds: "top", width: true }, /width/],
      [{ id: "solid-1", edgeIds: "top", otherFace: "yes" }, /otherFace/],
      [{ id: "solid-1", edgeIds: "bogus" }, /edgeIds/],
      [{ id: "solid-1", edgeIds: 123 }, /edgeIds/],
      [{ id: "solid-1", edgeIds: [0, "1"] }, /edgeIds/],
      [{ id: "solid-1", edgeIds: [0, 1.5] }, /edgeIds/],
      [{ id: "solid-1", edgeIds: [0, Number.NaN] }, /edgeIds/],
      [{ id: "hidden-1", edgeIds: "top" }, /Show the object/],
      [{ id: "locked-1", edgeIds: "top" }, /Unlock/],
      [{ id: "shapelocked-1", edgeIds: "top" }, /Unlock/],
      [{ id: "ruler-1", edgeIds: "top" }, /ruler|solid/i],
      [{ id: "img-1", edgeIds: "top" }, /reference image|solid/i],
    ];

    for (const [params, pattern] of cases) {
      const res = await editor.run("add_moulding", params);
      expect(res.ok, JSON.stringify(params)).toBe(false);
      expect(res.error, JSON.stringify(params)).toMatch(pattern);
      expect(await editor.sceneKey()).toBe(before);
    }
  });

  it("refuses out-of-range/non-integer seed, wrong types, and counter-roles in break_bricks, while accepting wall: null", async () => {
    const editor = await openEditor([
      looseBrickHouse("house-1"),
      looseBrickHouse("house-hidden", { hidden: true }),
      looseBrickHouse("house-locked", { locked: true }),
      looseBrickHouse("house-shapelocked", { shapeLocked: true }),
      box("cover-1"),
      box("cover-hidden", { hidden: true }),
      box("cover-ruler", { kind: "ruler" }),
    ]);
    const before = await editor.sceneKey();

    const cases: Array<[Record<string, unknown>, RegExp]> = [
      [{ id: "house-1", shapeId: "cover-1", seed: 0 }, /seed/],
      [{ id: "house-1", shapeId: "cover-1", seed: -3 }, /seed/],
      [{ id: "house-1", shapeId: "cover-1", seed: 1_000_000 }, /seed/],
      [{ id: "house-1", shapeId: "cover-1", seed: 1.5 }, /seed/],
      [{ id: "house-1", shapeId: "cover-1", seed: "2" }, /seed/],
      [{ id: "house-1", shapeId: "cover-1", ragged: -0.1 }, /ragged/],
      [{ id: "house-1", shapeId: "cover-1", ragged: 1.1 }, /ragged/],
      [{ id: "house-1", shapeId: "cover-1", wall: "false" }, /wall/],
      [{ id: "house-hidden", shapeId: "cover-1" }, /Show both/],
      [{ id: "house-1", shapeId: "cover-hidden" }, /Show both/],
      [{ id: "house-locked", shapeId: "cover-1" }, /Unlock/],
      [{ id: "house-shapelocked", shapeId: "cover-1" }, /Unlock/],
      [{ id: "house-1", shapeId: "cover-ruler" }, /ruler|solid/i],
    ];

    for (const [params, pattern] of cases) {
      const res = await editor.run("break_bricks", params);
      expect(res.ok, JSON.stringify(params)).toBe(false);
      expect(res.error, JSON.stringify(params)).toMatch(pattern);
      expect(await editor.sceneKey()).toBe(before);
    }

    // wall: null is treated as omitted (not refused by wall validation).
    const withNull = await editor.run("break_bricks", { id: "house-1", shapeId: "cover-1", wall: null, ragged: null, seed: null });
    expect(withNull.error ?? "").not.toMatch(/wall must be|seed must be|ragged must be/);
  });
});
