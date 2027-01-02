// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

let resolvePendingStepper: ((shape: WorkplaneShape) => void) | null = null;
let resolvePendingAdapter: ((res: { adapter: WorkplaneShape; sides: [string, string]; openings: [string, string] }) => void) | null = null;

vi.mock("@/lib/editorStepperMotor", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/editorStepperMotor")>();
  return {
    ...original,
    stepperMotorShape: vi.fn(() => new Promise<WorkplaneShape>((resolve) => {
      resolvePendingStepper = resolve;
    })),
  };
});

vi.mock("@/lib/geometryWorker", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/geometryWorker")>();
  return {
    ...original,
    adapterForShapesOffThread: vi.fn(() => new Promise((resolve) => {
      resolvePendingAdapter = resolve;
    })),
  };
});

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: () => null,
}));

type Answer = { ok: boolean; error?: string; data?: Record<string, unknown> };
let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60_000 });

beforeEach(() => {
  resolvePendingStepper = null;
  resolvePendingAdapter = null;
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({
    matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  container?.remove();
  container = null;
  vi.unstubAllGlobals();
});

function box(id: string, x: number): WorkplaneShape {
  return canonicalizeShape({
    id, kind: "box", name: id, color: "#3b82f6",
    size: 20, width: 20, depth: 20, height: 20,
    x, z: 0, elevation: 0, rotation: 0,
  });
}

async function openEditor(initialShapes: WorkplaneShape[]) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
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
    projectId: "p-gp44-04-async", projectName: "AsyncGuards", projectRevision: 1, initialShapes,
    initialHistory: [editorHistoryEntry(initialShapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  let count = 0;
  const startCmd = (action: string, params: object = {}) => {
    const id = `c${count += 1}`;
    const promise = new Promise<Answer>((resolve) => answers.set(id, resolve));
    queue.push({ id, action, params });
    wake();
    return promise;
  };
  const run = async (action: string, params: object = {}) => {
    let answer!: Answer;
    await act(async () => {
      answer = await startCmd(action, params);
    });
    return answer;
  };
  const key = async (k: string, opts: { ctrlKey?: boolean } = {}) => {
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }));
    });
  };
  const getScene = async () => (await run("get_scene", { includeRawShapes: true })).data as { rawShapes: WorkplaneShape[]; selectedIds: string[] };
  const getHistory = async () => ((await run("set_history_view", {})).data ?? {}) as { states: number; current: number };
  return { startCmd, run, key, getScene, getHistory };
}

describe("audit gp44-04: in-flight async tools respect undo, redo, and history jumps", () => {
  it("drops a late stepper motor response when the user undoes while it is in-flight, preserving the redo stack", async () => {
    const editor = await openEditor([box("b1", -25)]);
    await editor.run("create_shape", { kind: "box", x: 25, z: 0, width: 20, depth: 20, height: 20 });
    expect((await editor.getScene()).rawShapes).toHaveLength(2);
    expect(await editor.getHistory()).toMatchObject({ states: 2, current: 1 });

    // Start in-flight async stepper motor creation.
    const pending = editor.startCmd("create_stepper_motor", {});
    for (let i = 0; i < 20 && !resolvePendingStepper; i++) {
      await act(async () => { await new Promise((r) => setTimeout(r, 15)); });
    }
    expect(resolvePendingStepper).not.toBeNull();

    // User hits Undo while stepper motor is still computing!
    await editor.key("z", { ctrlKey: true });

    // Late worker response arrives now!
    let answer!: Answer;
    await act(async () => {
      resolvePendingStepper!(box("late-motor", 0));
      answer = await pending;
    });
    expect(answer.ok).toBe(false);

    // Restored state must be untouched AND the redo stack must NOT be truncated!
    const sceneAfterLate = await editor.getScene();
    expect(sceneAfterLate.rawShapes.map((s) => s.id)).toEqual(["b1"]);
    expect(await editor.getHistory()).toMatchObject({ current: 0, states: 2 });

    // Redo still brings back the second box!
    await editor.key("y", { ctrlKey: true });
    expect((await editor.getScene()).rawShapes).toHaveLength(2);
  });

  it("drops a late adapter response when the user undoes an unrelated step while adapter is in-flight", async () => {
    const b1 = box("ad-a", -30);
    const b2 = box("ad-b", 30);
    const editor = await openEditor([b1, b2]);
    // Add an unrelated third box so Undo removes only the third box while ad-a and ad-b stay identical!
    await editor.run("create_shape", { kind: "box", x: 0, z: 40, width: 10, depth: 10, height: 10 });
    expect((await editor.getScene()).rawShapes).toHaveLength(3);

    const pending = editor.startCmd("make_adapter", { ids: ["ad-a", "ad-b"] });
    for (let i = 0; i < 20 && !resolvePendingAdapter; i++) {
      await act(async () => { await new Promise((r) => setTimeout(r, 15)); });
    }
    expect(resolvePendingAdapter).not.toBeNull();

    // User undoes the third box while adapter is still in-flight: ad-a and ad-b are still unchanged!
    await editor.key("z", { ctrlKey: true });

    let answer!: Answer;
    await act(async () => {
      resolvePendingAdapter!({ adapter: box("late-adapter", 0), sides: ["right", "left"], openings: ["round", "round"] });
      answer = await pending;
    });
    expect(answer.ok).toBe(false);

    // Late adapter must NOT have committed onto the undone state or wiped the redo stack.
    expect((await editor.getScene()).rawShapes.map((s) => s.id)).toEqual(["ad-a", "ad-b"]);
    expect(await editor.getHistory()).toMatchObject({ current: 0, states: 2 });
    await editor.key("y", { ctrlKey: true });
    expect((await editor.getScene()).rawShapes).toHaveLength(3);
  });

  it("checks historyJumpRef in every async tool commit path in LayerlingEditor.tsx", () => {
    const src = fs.readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const slice = (startAnchor: string, endAnchor: string) => {
      const a = src.indexOf(startAnchor);
      expect(a, `anchor not found: ${startAnchor}`).toBeGreaterThan(-1);
      const b = src.indexOf(endAnchor, a + startAnchor.length);
      expect(b, `end anchor not found: ${endAnchor}`).toBeGreaterThan(a);
      return src.slice(a, b);
    };
    const cases: [string, string, string][] = [
      ["edgeTreatedShape", "const edgeTreatedShape = useCallback(", "const addMouldingForMcp = useCallback("],
      ["addMouldingForMcp", "const addMouldingForMcp = useCallback(", "const applyCadModifierForMcp = useCallback("],
      ["makeExactShape", "const makeExactShape = useCallback(", "const joinOutlineParts = useCallback("],
      ["offsetShape", "const offsetShape = useCallback(", "const deleteFacesShape = useCallback("],
      ["deleteFacesShape", "const deleteFacesShape = useCallback(", "const closeOtherBodyTools = useCallback("],
      ["applyShellTool", "const applyShellTool = useCallback(", "const shellPreviewKeyNow = useMemo("],
      ["makeAdapter", "const makeAdapter = useCallback(", "const adapterRunRef = useRef("],
      ["makeSurfaceTexture", "const makeSurfaceTexture = useCallback(", "const textureSelectedSurface = useCallback("],
      ["putIconOnTag", "const putIconOnTag = useCallback(", "const replaceIconSvg = useCallback("],
      ["updateToolInsert", "const updateToolInsert = useCallback(", "const toolInsertEditing = useMemo("],
      ["regenerateSelectedSbcBoard", "const regenerateSelectedSbcBoard = useCallback(", "const regenerateSelectedFan = useCallback("],
      ["regenerateSelectedFan", "const regenerateSelectedFan = useCallback(", "const fanControls = useMemo("],
      ["regenerateSelectedStepperMotor", "const regenerateSelectedStepperMotor = useCallback(", "const stepperMotorControls = useMemo("],
      ["regenerateSelectedFrenchCleat", "const regenerateSelectedFrenchCleat = useCallback(", "const regenerateSelectedDrawerCabinet = useCallback("],
      ["regenerateSelectedDrawerCabinet", "const regenerateSelectedDrawerCabinet = useCallback(", "const regenerateSelectedEnergyChain = useCallback("],
      ["regenerateSelectedEnergyChain", "const regenerateSelectedEnergyChain = useCallback(", "const energyChainControls = useMemo("],
      ["mcp hollow_object", 'if (command.action === "hollow_object") {', 'if (command.action === "offset_object") {'],
      ["mcp create_stepper_motor", 'if (command.action === "create_stepper_motor") {', 'if (command.action === "create_folding_handle") {'],
      ["mcp make_cable_channel", 'if (command.action === "make_cable_channel") {', 'if (command.action === "loft_sketches") {'],
    ];
    for (const [name, start, end] of cases) {
      const body = slice(start, end);
      expect(body, `${name} must capture and verify historyJumpRef.current`).toContain("historyJumpRef.current");
    }
  });
});
