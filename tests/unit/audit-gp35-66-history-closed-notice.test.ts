// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({
  view: null as unknown,
  tools: null as unknown,
  window: null as unknown,
  works: [] as Array<(ok: boolean) => void>,
}));

type Pick = { shapeId: string; point: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } };
const view = () => seen.view as {
  shapes: WorkplaneShape[];
  onSelectShape: (id: string, mode?: "replace" | "toggle") => void;
  onAddShape: (asset: object, ...more: unknown[]) => void;
  onMateFacePick: (pick: Pick) => void;
};
const tools = () => seen.tools as Record<string, () => void>;
const panel = () => seen.window as { onClose: () => void; onCreate: (...given: unknown[]) => Promise<unknown> };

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
vi.mock("@/components/workplane/QrCodePanel", () => ({
  QrCodePanel: (props: unknown) => { seen.window = props; return null; },
}));
vi.mock("@/lib/editorQrCode", async (original) => ({
  ...(await original<object>()),
  qrCodeShape: () => new Promise((resolve, reject) => {
    seen.works.push((ok) => (ok ? resolve(makeBox("made-qr")) : reject(new Error("boom"))));
  }),
}));
vi.mock("@/lib/geometryWorker", async (original) => ({
  ...(await original<object>()),
  lidPreviewOffThread: async () => ({ lid: null, error: "" }),
  lidForShapesOffThread: () => new Promise((resolve, reject) => {
    seen.works.push((ok) => (ok ? resolve({ lid: makeBox("made-lid") }) : reject(new Error("boom"))));
  }),
  buildGroupedShapeOffThread: (parts: WorkplaneShape[]) => new Promise((resolve, reject) => {
    seen.works.push((ok) => (ok ? resolve({ group: { ...parts[0], id: "made", groupedShapes: parts }, failureNotice: "" }) : reject(new Error("boom"))));
  }),
}));
vi.mock("@/lib/faceToolBody", async (original) => ({
  ...(await original<object>()),
  faceToolBodies: async (source: WorkplaneShape) => [{ ...source, id: "pocket", hole: true, width: 10, depth: 10 }],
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
  seen.window = null;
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

async function openEditor() {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const at = (dx: number) => [
    canonicalizeShape({ id: "box", kind: "box", name: "box", x: dx, z: 0, elevation: 0, width: 60, depth: 40, height: 30, rotation: 0, color: "#cc8844" } as unknown as WorkplaneShape),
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
}

async function startLid() {
  await act(async () => tools().onLid());
  await until(() => expect(primary()?.disabled).toBe(false));
  await act(async () => primary()!.click());
  await until(() => expect(seen.works.length).toBeGreaterThanOrEqual(1));
}

describe("Audit gp35-66 (3): work stopped by History still reports historyViewBlocksEdits after History closes", () => {
  it("says historyViewBlocksEdits when lid finishes after History opened and closed (and even after a second History open/close)", async () => {
    const { t } = await import("@/lib/i18n");
    await openEditor();
    await startLid();

    // Open History view, then close it before lid work finishes.
    await act(async () => tools().onHistoryView());
    await settle();
    await act(async () => tools().onHistoryView());
    await settle();
    expect(container!.textContent).toContain(t("status.historyViewClosed"));

    // Open and close a second time before the first run settles.
    await act(async () => tools().onHistoryView());
    await settle();
    await act(async () => tools().onHistoryView());
    await settle();

    await act(async () => seen.works[0](true));
    await until(() => expect(container!.textContent).toContain(t("status.historyViewBlocksEdits")));
    expect(view().shapes.map((shape) => shape.id)).toEqual(["box"]);

    // Starting a fresh lid run after History closed still lands normally.
    await startLid();
    await act(async () => seen.works[1](true));
    await until(() => expect(view().shapes.map((shape) => shape.id)).toEqual(["box", "made-lid"]));
  });

  it("says historyViewBlocksEdits when QR code finishes after History opened and closed, and stays silent if cancelled beforehand", async () => {
    const { t } = await import("@/lib/i18n");
    const assets = await import("@/lib/shapeCatalog");
    await openEditor();
    await act(async () => view().onAddShape(assets.qrCodeAsset, { x: 0, z: 0 }));
    await until(() => expect(panel()).not.toBeNull());
    await act(async () => { panel().onCreate({ text: "hi" }, 40).catch(() => {}); });
    await until(() => expect(seen.works).toHaveLength(1));

    await act(async () => tools().onHistoryView());
    await settle();
    await act(async () => tools().onHistoryView());
    await settle();
    await act(async () => seen.works[0](true));
    await until(() => expect(container!.textContent).toContain(t("status.historyViewBlocksEdits")));
    expect(view().shapes.map((shape) => shape.id)).toEqual(["box"]);

    // Pre-cancelled before History opens stays silent even after History closes.
    await act(async () => root!.unmount());
    container!.remove();
    seen.works.length = 0;
    await openEditor();
    await startLid();
    await act(async () => closeBtn()!.click());
    await settle();
    await act(async () => tools().onHistoryView());
    await settle();
    await act(async () => tools().onHistoryView());
    await settle();
    await act(async () => seen.works[0](true));
    await settle(150);
    expect(container!.textContent).not.toContain(t("status.historyViewBlocksEdits"));
  });

  it("wires holePatternApplyRunRef and stencilBridgeApplyRunRef into runsAtHistoryRef and droppedUnderHistory", () => {
    const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\s+/g, " ");
    const part = (start: string, wait: string, end: string) => {
      const startIdx = editor.indexOf(start);
      const from = editor.indexOf(wait, startIdx);
      const endIdx = editor.indexOf(end, from);
      return editor.slice(from, endIdx);
    };
    const opened = part("const openHistoryView = useCallback(", "runsAtHistoryRef.current = new Map(", "return true;");
    expect(opened).toContain("holePatternApplyRunRef");
    expect(opened).toContain("stencilBridgeApplyRunRef");
    expect(opened).toContain("holePatternApplyRunRef.current += 1;");
    expect(opened).toContain("stencilBridgeApplyRunRef.current += 1;");

    const holePattern = part("const applyHolePattern = useCallback(", "const run = (holePatternApplyRunRef.current += 1);", "const holePatternToolOpen =");
    expect(holePattern.match(/droppedUnderHistory\(sourceProjectId, holePatternApplyRunRef, run\)/g) ?? []).toHaveLength(4);

    const stencilBridge = part("const applyStencilBridge = useCallback(", "const run = stencilBridgeApplyRunRef.current;", "const stencilBridgeToolOpen =");
    expect(stencilBridge.match(/droppedUnderHistory\(sourceProjectId, stencilBridgeApplyRunRef, run\)/g) ?? []).toHaveLength(1);
  });
});
