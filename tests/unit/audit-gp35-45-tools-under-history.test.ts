// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-45 (follow-up of gp35-28 "Open elsewhere"): the 14 further tools that History closes while they are at work
 * (face tool, support rib, thread insert, magnet pocket, cable channel, lid, mold, cookie cutter, adapter, cut out, punch,
 * flexi joints, hollow and its stack lid) must tell the user via status.historyViewBlocksEdits instead of dropping their
 * result silently, while work cancelled before History opened stays silent.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({
  view: null as unknown,
  tools: null as unknown,
  works: [] as Array<(ok: boolean) => void>,
  moldSignals: [] as AbortSignal[],
}));
type Pick = { shapeId: string; point: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } };
const view = () => seen.view as {
  shapes: WorkplaneShape[];
  onSelectShape: (id: string, mode?: "replace" | "toggle") => void;
  onMateFacePick: (pick: Pick) => void;
  onLayFlatPick: (pick: Pick) => void;
};
const tools = () => seen.tools as Record<string, () => void>;

const makeBox = (id: string): WorkplaneShape => ({
  id, kind: "box", name: id, x: 0, z: 0, elevation: 0,
  width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#224466",
});

vi.mock("@/components/workplane/SecondaryToolbar", async (original) => ({
  ...(await original<object>()),
  SecondaryToolbar: (props: unknown) => { seen.tools = props; return null; },
}));
vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => { seen.view = props; return null; },
}));
vi.mock("@/lib/faceToolBody", async (original) => ({
  ...(await original<object>()),
  faceToolBodies: async (source: WorkplaneShape) => [{ ...source, id: "pocket", hole: true, width: 10, depth: 10 }],
}));
vi.mock("@/lib/geometryWorker", async (original) => ({
  ...(await original<object>()),
  buildGroupedShapeOffThread: (parts: WorkplaneShape[]) => new Promise((resolve, reject) => {
    seen.works.push((ok) => (ok ? resolve({ group: { ...parts[0], id: "made", groupedShapes: parts }, failureNotice: "" }) : reject(new Error("boom"))));
  }),
  lidPreviewOffThread: async () => ({ lid: null, error: "" }),
  lidForShapesOffThread: () => new Promise((resolve, reject) => {
    seen.works.push((ok) => (ok ? resolve({ lid: makeBox("made-lid") }) : reject(new Error("boom"))));
  }),
  analyseMoldOffThread: async () => ({ analysis: null, error: "" }),
  // Real geometryWorker behavior: a mold task called off by signal never settles.
  moldForShapesOffThread: (_targets: unknown, _options: unknown, signal?: AbortSignal) => new Promise((resolve, reject) => {
    if (signal) seen.moldSignals.push(signal);
    seen.works.push((ok) => {
      if (signal?.aborted) return;
      if (ok) resolve({ parts: [makeBox("made-mold")], notes: [] });
      else reject(new Error("boom"));
    });
  }),
  articulateShapesOffThread: () => new Promise((resolve, reject) => {
    seen.works.push((ok) => (ok ? resolve({ links: [makeBox("l1"), makeBox("l2")], joints: 1, swing: 45, axis: "x", bend: "side" }) : reject(new Error("boom"))));
  }),
  adapterForShapesOffThread: (_targets: unknown, _options: unknown, _signal?: AbortSignal, quiet?: boolean) => {
    if (quiet) return Promise.resolve({ adapter: null, error: "" });
    return new Promise((resolve, reject) => {
      seen.works.push((ok) => (ok ? resolve({ adapter: makeBox("made-adapter"), sides: ["right", "left"], openings: 0 }) : reject(new Error("boom"))));
    });
  },
}));

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 600000);
beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  seen.works.length = 0;
  seen.moldSignals.length = 0;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  vi.unstubAllGlobals();
});

const settle = (ms = 60) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
async function until(check: () => void) {
  for (const end = Date.now() + 12000; ;) {
    await settle();
    try { return check(); } catch (error) { if (Date.now() > end) throw error; }
  }
}
const primary = () => container!.querySelector<HTMLButtonElement>(".edge-modifier-footer .primary");
const closeBtn = () => container!.querySelector<HTMLButtonElement>(".edge-modifier-header button");

async function openEditor(twoBoxes = false) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const at = (dx: number) => [
    canonicalizeShape({ id: "box", kind: "box", name: "box", x: dx, z: 0, elevation: 0, width: 60, depth: 40, height: 30, rotation: 0, color: "#cc8844" } as unknown as WorkplaneShape),
    ...(twoBoxes ? [canonicalizeShape({ id: "box2", kind: "box", name: "box2", x: dx + 15, z: 0, elevation: 0, width: 30, depth: 30, height: 20, rotation: 0, color: "#4488cc" } as unknown as WorkplaneShape)] : []),
  ];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: at(0),
    initialHistory: [at(5), at(0)].map((shapes) => editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())), initialHistoryIndex: 1,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  await act(async () => view().onSelectShape("box"));
  if (twoBoxes) await act(async () => view().onSelectShape("box2", "toggle"));
}

const top: Pick = { shapeId: "box", point: { x: 0, y: 30, z: 0 }, normal: { x: 0, y: 1, z: 0 } };
const front: Pick = { shapeId: "box", point: { x: 0, y: 15, z: 20 }, normal: { x: 0, y: 0, z: 1 } };

type ToolCase = { name: string; two?: boolean; start: () => Promise<void> };
const LIVE_CASES: ToolCase[] = [
  {
    name: "face tool",
    start: async () => {
      await act(async () => tools().onFaceTool());
      await act(async () => view().onMateFacePick(front));
      await until(() => expect(primary()?.disabled).toBe(false));
      await act(async () => primary()!.click());
    },
  },
  {
    name: "thread insert",
    start: async () => {
      await act(async () => tools().onThreadInsert());
      await act(async () => view().onMateFacePick(top));
      await until(() => expect(primary()?.disabled).toBe(false));
      await act(async () => primary()!.click());
    },
  },
  {
    name: "magnet pocket",
    start: async () => {
      await act(async () => tools().onMagnetPocket());
      await act(async () => view().onMateFacePick(top));
      await until(() => expect(primary()?.disabled).toBe(false));
      await act(async () => primary()!.click());
    },
  },
  {
    name: "cable channel",
    start: async () => {
      await act(async () => tools().onCableChannel());
      await act(async () => view().onLayFlatPick({ shapeId: "box", point: { x: -30, y: 15, z: 0 }, normal: { x: -1, y: 0, z: 0 } }));
      await act(async () => view().onLayFlatPick({ shapeId: "box", point: { x: 0, y: 30, z: 0 }, normal: { x: 0, y: 1, z: 0 } }));
      await until(() => expect(primary()?.disabled).toBe(false));
      await act(async () => primary()!.click());
    },
  },
  {
    name: "lid",
    start: async () => {
      await act(async () => tools().onLid());
      await until(() => expect(primary()?.disabled).toBe(false));
      await act(async () => primary()!.click());
    },
  },
  {
    name: "flexi joints",
    start: async () => {
      await act(async () => tools().onFlexi());
      await until(() => expect(primary()?.disabled).toBe(false));
      await act(async () => primary()!.click());
    },
  },
  {
    name: "adapter",
    two: true,
    start: async () => {
      await act(async () => tools().onAdapter());
      await until(() => expect(primary()?.disabled).toBe(false));
      await act(async () => primary()!.click());
    },
  },
  {
    name: "cut out",
    two: true,
    start: async () => {
      await act(async () => tools().onCutOut());
      await until(() => expect(primary()?.disabled).toBe(false));
      await act(async () => primary()!.click());
    },
  },
];

describe("audit gp35-45: tools that finish under the History view (real editor)", () => {
  it.each(LIVE_CASES)("$name shows historyViewBlocksEdits when History opens while running, and stays silent if cancelled before History", async (toolCase) => {
    const { t } = await import("@/lib/i18n");
    await openEditor(toolCase.two);
    await toolCase.start();
    await until(() => expect(seen.works).toHaveLength(1));

    await act(async () => tools().onHistoryView());
    await settle();
    expect(container!.textContent).not.toContain(t("status.historyViewBlocksEdits"));
    await act(async () => seen.works[0](true));
    await until(() => expect(container!.textContent).toContain(t("status.historyViewBlocksEdits")));
    expect(view().shapes.map((shape) => shape.id)).toEqual(toolCase.two ? ["box", "box2"] : ["box"]);

    // Pre-cancelled before History opens: stays silent when work ends later.
    await act(async () => root!.unmount());
    container!.remove();
    seen.works.length = 0;
    await openEditor(toolCase.two);
    await toolCase.start();
    await until(() => expect(seen.works).toHaveLength(1));
    await act(async () => closeBtn()!.click());
    await settle();
    await act(async () => tools().onHistoryView());
    await act(async () => seen.works[0](true));
    await settle(150);
    expect(container!.textContent).not.toContain(t("status.historyViewBlocksEdits"));
  });

  it("mold shows historyViewBlocksEdits when aborted by History, and stays silent if cancelled before History", async () => {
    const { t } = await import("@/lib/i18n");
    await openEditor();
    await act(async () => tools().onMold());
    await until(() => expect(primary()?.disabled).toBe(false));
    await act(async () => primary()!.click());
    await until(() => expect(seen.moldSignals).toHaveLength(1));

    await act(async () => tools().onHistoryView());
    await until(() => expect(container!.textContent).toContain(t("status.historyViewBlocksEdits")));
    expect(seen.moldSignals[0].aborted).toBe(true);
    expect(view().shapes.map((shape) => shape.id)).toEqual(["box"]);

    // Pre-cancelled before History opens: stays silent.
    await act(async () => root!.unmount());
    container!.remove();
    seen.works.length = 0;
    seen.moldSignals.length = 0;
    await openEditor();
    await act(async () => tools().onMold());
    await until(() => expect(primary()?.disabled).toBe(false));
    await act(async () => primary()!.click());
    await until(() => expect(seen.moldSignals).toHaveLength(1));
    await act(async () => closeBtn()!.click());
    await settle();
    expect(seen.moldSignals[0].aborted).toBe(true);
    await act(async () => tools().onHistoryView());
    await settle(150);
    expect(container!.textContent).not.toContain(t("status.historyViewBlocksEdits"));
  });
});

/*
 * Source wiring check covering all 14 tools (including CAD-worker / Manifold-only paths: support rib, cookie cutter,
 * punch, hollow/offset, stack lid) and verifying runsAtHistoryRef captures every ref before openHistoryView bumps it.
 */
describe("audit gp35-45: all 14 tools register with runsAtHistoryRef and call droppedUnderHistory", () => {
  const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\s+/g, " ");
  const part = (start: string, wait: string, end: string) => {
    const startIdx = editor.indexOf(start);
    expect(startIdx, start).toBeGreaterThan(-1);
    const from = editor.indexOf(wait, startIdx);
    expect(from, `${start} -> ${wait}`).toBeGreaterThan(-1);
    const endIdx = editor.indexOf(end, from);
    expect(endIdx, `${start} -> ${end}`).toBeGreaterThan(from);
    return editor.slice(from, endIdx);
  };

  it("openHistoryView snapshots all 14 tools' run refs before incrementing them", () => {
    const opened = part("const openHistoryView = useCallback(", "runsAtHistoryRef.current = new Map(", "return true;");
    const mapEnd = opened.indexOf(".map((ref)");
    const refList = opened.slice(0, mapEnd);
    const expectedRefs = [
      "deleteFaceRunRef",
      "iconTagCreateRunRef",
      "qrCodeCreateRunRef",
      "toolInsertCreateRunRef",
      "faceToolApplyRunRef",
      "supportRibApplyRunRef",
      "threadInsertRunRef",
      "cableApplyRunRef",
      "lidApplyRunRef",
      "moldApplyRunRef",
      "flexiApplyRunRef",
      "shellRunRef",
      "cutOutRunRef",
      "punchRunRef",
      "cookieCutterRunRef",
      "adapterRunRef",
    ];
    for (const ref of expectedRefs) {
      expect(refList, `runsAtHistoryRef missing ${ref}`).toContain(ref);
    }
    for (const ref of [
      "faceToolApplyRunRef", "supportRibApplyRunRef", "threadInsertRunRef", "cableApplyRunRef",
      "lidApplyRunRef", "moldApplyRunRef", "flexiApplyRunRef", "shellRunRef",
      "cutOutRunRef", "punchRunRef", "cookieCutterRunRef", "adapterRunRef",
    ]) {
      expect(opened.indexOf(`${ref}.current += 1;`), `openHistoryView must bump ${ref}`).toBeGreaterThan(mapEnd);
    }
  });

  it.each([
    ["applyFaceTool", "const applyFaceTool = useCallback(", "faceToolBodies(", "const faceToolOpen =", "faceToolApplyRunRef", 4],
    ["applySupportRib", "const applySupportRib = useCallback(", "getManifoldRuntime()", "const supportRibToolOpen =", "supportRibApplyRunRef", 2],
    ["applyMagnetPocket", "const applyMagnetPocket = useCallback(", "buildGroupedShapeOffThread(", "const applyThreadInsert =", "threadInsertRunRef", 3],
    ["applyThreadInsert", "const applyThreadInsert = useCallback(", "buildGroupedShapeOffThread(", "// The body was changed while the tool stood open", "threadInsertRunRef", 2],
    ["applyCableTool", "const applyCableTool = useCallback(", "makeCableChannel(", "const cableToolOpen =", "cableApplyRunRef", 2],
    ["applyLidTool", "const applyLidTool = useCallback(", "changeLid(", "const lidToolOpen =", "lidApplyRunRef", 2],
    ["applyMoldTool", "const applyMoldTool = useCallback(", "const run = ++moldApplyRunRef.current;", "// Cancel, X, Escape", "moldApplyRunRef", 3],
    ["applyCookieCutterTool", "const applyCookieCutterTool = useCallback(", "makeCookieCutter(", "const cookieCutterToolOpen =", "cookieCutterRunRef", 2],
    ["applyAdapterTool", "const applyAdapterTool = useCallback(", "makeAdapter(", "const adapterToolOpen =", "adapterRunRef", 2],
    ["applyCutOutTool", "const applyCutOutTool = useCallback(", "cutOutShape(", "// The panel belongs to the selected bodies", "cutOutRunRef", 2],
    ["applyPunchTool", "const applyPunchTool = useCallback(", "punchShape(", "useEffect(() => {", "punchRunRef", 2],
    ["applyFlexiTool", "const applyFlexiTool = useCallback(", "makeFlexi(", "const flexiToolOpen =", "flexiApplyRunRef", 2],
    ["applyJigsawTool", "const applyJigsawTool = useCallback(", "makeJigsaw(", "const jigsawToolOpen =", "jigsawApplyRunRef", 2],
    ["applyShellTool", "const applyShellTool = useCallback(", "const run = shellRunRef.current;", "const shellPreviewKeyNow = useMemo(", "shellRunRef", 6],
    ["makeStackLid", "const makeStackLid = useCallback(", "shellPreviewRunnerRef.current.settled()", "// The panel belongs to one selected body", "shellRunRef", 2],
  ])("%s checks droppedUnderHistory on its async exits", (_name, start, wait, end, ref, count) => {
    const body = part(start, wait, end);
    const re = new RegExp(`droppedUnderHistory\\([^,]+, ${ref}, run\\)`, "g");
    expect(body.match(re) ?? []).toHaveLength(count);
  });
});
