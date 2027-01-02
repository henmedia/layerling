// The tests of printCheckShowHide.part1.test.ts to part3.test.ts, which share them out via partOfTests.ts.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, vi } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 3, 5]);
import type { PrintCheckPiece, PrintCheckResult } from "@/lib/printCheck";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #3226: the print check found several things, and its Show could only switch them on. On the real editor, with
 * the window as it is; the view, the toolbar and the check itself are replaced.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({ view: null as unknown, tools: null as unknown, result: null as unknown, source: [] as string[] }));
type ViewProps = {
  shapes: WorkplaneShape[]; selectedIds: string[]; showOverhangs: boolean;
  printCheckView: { thin: readonly number[] | null; focus: object | null; request: number } | null;
  onSelectShape: (id: string | string[] | null) => void; onUpdateShape: (id: string, patch: object) => void;
};
const view = () => seen.view as ViewProps;
const tools = () => seen.tools as { onPrintCheck: () => void; onToggleOverhangs: () => void };
vi.mock("@/components/workplane/SecondaryToolbar", async (original) => ({ ...(await original<object>()), SecondaryToolbar: (props: unknown) => { seen.tools = props; return null; } }));
vi.mock("@/components/WorkplaneViewport", async (original) => ({ ...(await original<object>()), WorkplaneViewport: (props: unknown) => { seen.view = props; return null; } }));
vi.mock("@/lib/geometryWorker", async (original) => ({ ...(await original<object>()), checkPrintOffThread: async (source: { id: string }[]) => { seen.source = source.map(({ id }) => id); return seen.result; } }));

const box = { min: [0, 0, 0] as [number, number, number], max: [10, 10, 10] as [number, number, number] };
const piece = (id: string, patch: Partial<PrintCheckPiece>): PrintCheckPiece => ({
  key: id, ids: [id], name: id, box, triangles: 12, onPlate: true, floating: false, heightMm: 10, footprintMm2: 100, smallContact: false, ...patch,
});
const paint = [0, 0, 0, 1, 0, 0, 0, 1, 0];
/** Thin walls on the tray, a lid in the air, a ball on too little of the plate, and overhangs. */
const found = (): PrintCheckResult => ({
  nozzleMm: 0.4, minimumWallMm: 0.8, wallTriangles: 12, joined: true, unchecked: [], openMeshes: [],
  pieces: [piece("tray", {}), piece("lid", { floating: true, onPlate: false }), piece("ball", { smallContact: true })],
  thinWalls: { places: [{ id: "tray", name: "tray", areaMm2: 9, thinnestMm: 0.5, point: [0, 5, 0], box }], positions: paint, rays: 9 },
  overhang: { angle: 45, areaMm2: 90, steepest: { degrees: 90, name: "lid" } },
});

let root: Root | null = null;
let container: HTMLDivElement;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 240000);
beforeEach(async () => {
  Element.prototype.scrollTo ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  seen.result = found();
  const { setLanguage } = await import("@/lib/i18n");
  await setLanguage("en", false);
});
afterEach(async () => {
  await act(async () => root?.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 60)); });
const button = (line: string) => container.querySelector<HTMLButtonElement>(`.print-check-row[data-line="${line}"] .print-check-show`)!;
const labels = () => ["thin", "floating", "contact", "overhang"].map((line) => button(line).textContent);
const press = async (line: string) => {
  await act(async () => button(line).click());
  await settle();
};
const openCheck = async () => {
  await act(async () => tools().onPrintCheck());
  await vi.waitFor(async () => { await settle(); expect(button("thin")).toBeTruthy(); }, 20000);
};
const escape = async () => {
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true })); });
  await settle();
  expect(container.querySelector(".print-check-panel")).toBeNull();
};

async function open() {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const shapes = ["tray", "lid", "ball"].map((id, index) => canonicalizeShape({
    id, kind: "box", name: id, x: index * 40, z: 0, elevation: 0, width: 20, depth: 20, height: 20, rotation: 0, color: "#cc8844",
  } as unknown as WorkplaneShape));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
    initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  await settle();
}

describe("the print check's Show and Hide in the editor", () => {
  it("paints the thin walls from the start and hides them, so the overhangs can be looked at alone", async () => {
    await open();
    await openCheck();
    expect(labels()).toEqual(["Hide", "Show", "Show", "Show"]);
    expect(view().printCheckView).toMatchObject({ thin: paint, request: 0 });
    await press("overhang");
    await press("thin");
    expect(labels()).toEqual(["Show", "Show", "Show", "Hide"]);
    expect(view()).toMatchObject({ showOverhangs: true, printCheckView: { thin: null, focus: null, request: 0 } });
    // And the other way round: the thin walls alone, with the camera there.
    await press("overhang");
    await press("thin");
    expect(labels()).toEqual(["Hide", "Show", "Show", "Show"]);
    expect(view()).toMatchObject({ showOverhangs: false, printCheckView: { thin: paint, focus: box, request: 1 } });
  });

  it("selects the parts of the lines shown, and lets them go again", async () => {
    await open();
    await openCheck();
    await press("floating");
    await press("contact");
    expect([...view().selectedIds].sort()).toEqual(["ball", "lid"]);
    await press("floating");
    expect(view().selectedIds).toEqual(["ball"]);
    expect(labels()).toEqual(["Hide", "Show", "Hide", "Show"]);
    // Let go in the view, its line offers Show again, and picking the part later does not switch it on.
    await act(async () => view().onSelectShape(null));
    await settle();
    expect(labels()).toEqual(["Hide", "Show", "Show", "Show"]);
    await act(async () => view().onSelectShape("ball"));
    await settle();
    expect(labels()).toEqual(["Hide", "Show", "Show", "Show"]);
  });

  it("leaves hidden what was hidden when it checks again, and paints again what was not", async () => {
    await open();
    await openCheck();
    const again = async () => {
      await act(async () => view().onUpdateShape("tray", { height: view().shapes[0].height + 5 }));
      await settle();
      // The design changed: nothing is painted on it, and Show waits for the new check.
      expect(view().printCheckView).toBeNull();
      expect(button("thin").textContent).toBe("Show");
      expect(button("thin").disabled).toBe(true);
      await act(async () => container.querySelector<HTMLButtonElement>(".clearance-stale")!.click());
      await settle();
    };
    await again();
    expect(view().printCheckView?.thin).toEqual(paint);
    await press("thin");
    await again();
    expect(view().printCheckView?.thin).toBeNull();
    expect(labels()[0]).toBe("Show");
    // Opened anew, the check starts with them painted.
    await escape();
    await openCheck();
    expect(view().printCheckView?.thin).toEqual(paint);
  });

  it("gives Show overhangs back as it was, on or off", async () => {
    await open();
    await openCheck();
    await press("overhang");
    await escape();
    expect(view().showOverhangs).toBe(false);
    // Hidden by two clicks before the view caught up, it is still the check's own.
    await openCheck();
    await press("overhang");
    await act(async () => { button("overhang").click(); button("overhang").click(); });
    await escape();
    expect(view().showOverhangs).toBe(false);
    // On before the check, hidden in it: on again.
    await act(async () => tools().onToggleOverhangs());
    await openCheck();
    expect(labels()[3]).toBe("Hide");
    await press("overhang");
    expect(view().showOverhangs).toBe(false);
    await escape();
    expect(view().showOverhangs).toBe(true);
    // Switched by its own button while the check is open, it stays as the reader left it.
    await openCheck();
    await press("overhang");
    await act(async () => tools().onToggleOverhangs());
    await act(async () => tools().onToggleOverhangs());
    await settle();
    expect(labels()[3]).toBe("Show");
    await escape();
    expect(view().showOverhangs).toBe(false);
  });

  it("checks a selection with the loose holes round it, and says when one of them moved (PR #3187)", async () => {
    await open();
    await act(async () => view().onUpdateShape("lid", { hole: true }));
    await act(async () => view().onSelectShape("tray"));
    await settle();
    await openCheck();
    expect(seen.source).toEqual(["tray", "lid"]);
    expect(container.querySelector(".clearance-stale")).toBeNull();
    // Another body is none of the selection's business, a loose hole is.
    await act(async () => view().onUpdateShape("ball", { x: 90 }));
    await settle();
    expect(container.querySelector(".clearance-stale")).toBeNull();
    await act(async () => view().onUpdateShape("lid", { x: 5 }));
    await settle();
    expect(container.querySelector(".clearance-stale")).not.toBeNull();
  });
});
