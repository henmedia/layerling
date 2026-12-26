// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-28: the History view opened while a tool works closes the tool and calls its work off. That nothing is laid
 * in is said as the work ends, or the QR code asked for was gone without a word. On the real editor; the view, the
 * toolbar and the windows are replaced, and what builds the body ends when the test says.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({ view: null as unknown, tools: null as unknown, window: null as unknown, works: [] as Array<(ok: boolean) => void> }));
const view = () => seen.view as { shapes: WorkplaneShape[]; onAddShape: (asset: object, ...more: unknown[]) => void };
const tools = () => seen.tools as { onHistoryView: () => void };
const panel = () => seen.window as { onClose: () => void; onCreate: (...given: unknown[]) => Promise<unknown> };
const slow = vi.hoisted(() => (id: string) => () => new Promise((resolve, reject) => {
  seen.works.push((ok) => (ok ? resolve({ id, kind: "box", name: id, x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 2, rotation: 0, color: "#224466" }) : reject(new Error("called off"))));
}));
const captured = vi.hoisted(() => (props: unknown) => { seen.window = props; return null; });
vi.mock("@/components/workplane/SecondaryToolbar", async (original) => ({ ...(await original<object>()), SecondaryToolbar: (props: unknown) => { seen.tools = props; return null; } }));
vi.mock("@/components/WorkplaneViewport", async (original) => ({ ...(await original<object>()), WorkplaneViewport: (props: unknown) => { seen.view = props; return null; } }));
vi.mock("@/components/workplane/QrCodePanel", () => ({ QrCodePanel: captured }));
vi.mock("@/components/workplane/IconTagPanel", () => ({ IconTagPanel: captured }));
vi.mock("@/components/workplane/ToolInsertPanel", () => ({ ToolInsertPanel: captured }));
vi.mock("@/lib/editorQrCode", async (original) => ({ ...(await original<object>()), qrCodeShape: slow("made") }));
vi.mock("@/lib/editorTextTags", async (original) => ({ ...(await original<object>()), iconTagFromSvg: slow("made") }));
vi.mock("@/lib/editorToolInsert", async (original) => ({ ...(await original<object>()), toolInsertShape: slow("made") }));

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
/** Waits until the check holds, one step after the other: waitFor gives up amid a step, and the next test then hangs. */
async function until(check: () => void) {
  for (const end = Date.now() + 12000; ;) {
    await settle();
    try { return check(); } catch (error) { if (Date.now() > end) throw error; }
  }
}

/** The editor with a box in it and one step back in its history, the tool's window open and its button pressed. */
async function windowAtWork(asset: "iconTagAsset" | "qrCodeAsset" | "toolInsertAsset") {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const assets = await import("@/lib/shapeCatalog");
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const box = (x: number) => [canonicalizeShape({ id: "box", kind: "box", name: "box", x, z: 0, elevation: 0, width: 40, depth: 40, height: 20, rotation: 0, color: "#cc8844" } as unknown as WorkplaneShape)];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: box(0),
    initialHistory: [box(5), box(0)].map((shapes) => editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())), initialHistoryIndex: 1,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  await act(async () => view().onAddShape(assets[asset], { x: 0, z: 0 }));
  await until(() => expect(panel()).not.toBeNull());
  await act(async () => { panel().onCreate({ name: "a", svg: "<svg/>" }, {}).catch(() => {}); });
  await until(() => expect(seen.works).toHaveLength(1));
}

describe.each([["icon tag", "iconTagAsset"], ["QR code", "qrCodeAsset"], ["tool insert", "toolInsertAsset"]] as const)("audit gp35-28: the %s that ends under the History view", (_name, asset) => {
  // The tool insert's work is stopped on its way as well: it ends with a fault then.
  it.each(asset === "toolInsertAsset" ? [true, false] : [true])("says that nothing is laid in (made: %s)", async (ok) => {
    const { t } = await import("@/lib/i18n");
    await windowAtWork(asset);
    await act(async () => tools().onHistoryView());
    await settle();
    expect(container!.textContent).not.toContain(t("status.historyViewBlocksEdits"));
    await act(async () => seen.works[0](ok));
    await until(() => expect(container!.textContent).toContain(t("status.historyViewBlocksEdits")));
    expect(view().shapes.map((shape) => shape.id)).toEqual(["box"]);
  });

  it("says nothing when its window was closed before the History view opened, and lands without it", async () => {
    const { t } = await import("@/lib/i18n");
    await windowAtWork(asset);
    await act(async () => panel().onClose());
    await act(async () => tools().onHistoryView());
    await act(async () => seen.works[0](true));
    await settle(200);
    expect(container!.textContent).not.toContain(t("status.historyViewBlocksEdits"));
    await act(async () => tools().onHistoryView());
    await act(async () => root!.unmount());
    container!.remove();
    seen.works.length = 0;
    seen.window = null;
    await windowAtWork(asset);
    await act(async () => seen.works[0](true));
    await until(() => expect(view().shapes.map((shape) => shape.id)).toEqual(["box", "made"]));
  });
});

/*
 * No CAD worker runs in a unit test: Delete faces, Make exact and the edges laid again after a change are read in the
 * source, as in makeExactWorkingNotice.test.ts.
 */
describe("audit gp35-28: work of the CAD worker that ends under the History view", () => {
  const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\s+/g, " ");
  const part = (start: string, wait: string, end: string) => {
    const from = editor.indexOf(wait, editor.indexOf(start));
    expect(from).toBeGreaterThan(-1);
    return editor.slice(from, editor.indexOf(end, from));
  };

  it("Delete faces says so, made or stopped", () => {
    const after = part("const applyDeleteFaceTool = useCallback(", "void deleteFacesShape(", "// The tool belongs to the body");
    expect(after.match(/if \(droppedUnderHistory\(sourceProjectId, deleteFaceRunRef, run\)\) return; if \(deleteFaceRunRef\.current !== run/g)).toHaveLength(2);
    // The view takes the runs under way before it calls them off.
    const opened = part("const openHistoryView = useCallback(", "runsAtHistoryRef.current = new Map(", "return true;");
    expect(opened).toContain("[deleteFaceRunRef,");
    expect(opened.indexOf("deleteFaceRunRef.current += 1;")).toBeGreaterThan(0);
  });

  it.each([
    ["const makeSelectedExact = useCallback(", "await makeExactShape(", "commitShapes("],
    ["const takeExactOffer = useCallback(", "await makeExactShape(", "commitShapes("],
    ["const relayNewerEdgeTreatments = useCallback(", "await relaidEdgeTreatment(", "replaceRebuiltShape("],
    ["const relaySketchEdgeTreatments = useCallback(", "await relaidEdgeTreatment(", "replaceRebuiltShape("],
  ])("%s says so too", (start, wait, end) => {
    expect(part(start, wait, end)).toContain("if (droppedUnderHistory(sourceProjectId)) return;");
  });
});
