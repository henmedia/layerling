// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ShapeUpdatePatch, WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-45 (follow-up of gp35-28 finding 1): Cable channel's picked entry/exit must stay intact on non-geometric
 * metadata edits (renaming with nameTyped/defaultNameOf, finish, listFolder, pinnedSizes, pinnedSelections, multicolor,
 * multicolorFromPaint, gridfinityLabelColor, or folder changes inside groupedShapes), while still clearing when the
 * body actually moves or changes geometry.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = vi.hoisted(() => ({ view: null as unknown, tools: null as unknown }));
type Pick = { shapeId: string; point: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } };
const view = () => seen.view as {
  shapes: WorkplaneShape[];
  onSelectShape: (id: string) => void;
  onLayFlatPick: (pick: Pick) => void;
  onUpdateShape: (id: string, patch: ShapeUpdatePatch) => void;
};
const tools = () => seen.tools as { onCableChannel: () => void };

vi.mock("@/components/workplane/SecondaryToolbar", async (original) => ({
  ...(await original<object>()),
  SecondaryToolbar: (props: unknown) => { seen.tools = props; return null; },
}));
vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: unknown) => { seen.view = props; return null; },
}));

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 600000);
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

const settle = (ms = 60) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
async function until(check: () => void) {
  for (const end = Date.now() + 12000; ;) {
    await settle();
    try { return check(); } catch (error) { if (Date.now() > end) throw error; }
  }
}
const primaryButton = () => container!.querySelector<HTMLButtonElement>(".edge-modifier-footer .primary");

async function openWithCableEnds(extra: Partial<WorkplaneShape> = {}) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const box = canonicalizeShape({
    id: "box", kind: "box", name: "Housing", x: 0, z: 0, elevation: 0,
    width: 60, depth: 40, height: 30, rotation: 0, color: "#cc8844", ...extra,
  } as WorkplaneShape);
  const shapes = [box];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1", projectName: "Part", projectRevision: 1, initialShapes: shapes,
    initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())], initialHistoryIndex: 0,
    initialAttachments: [], initialAssets: [], onHome: () => {}, onProjectShapesChange: () => {},
  } as never)));
  await act(async () => view().onSelectShape("box"));
  await act(async () => tools().onCableChannel());
  await act(async () => view().onLayFlatPick({ shapeId: "box", point: { x: -30, y: 15, z: 0 }, normal: { x: -1, y: 0, z: 0 } }));
  await act(async () => view().onLayFlatPick({ shapeId: "box", point: { x: 0, y: 30, z: 0 }, normal: { x: 0, y: 1, z: 0 } }));
  await until(() => expect(primaryButton()?.disabled).toBe(false));
}

describe("audit gp35-45: cable channel keeps picked ends across non-geometric metadata edits", () => {
  it("keeps ends on nameTyped/defaultNameOf, finish, listFolder, pinnedSizes, pinnedSelections, multicolor, gridfinityLabelColor and clears on move", async () => {
    const { t } = await import("@/lib/i18n");
    await openWithCableEnds();

    const metadataPatches: Array<[string, ShapeUpdatePatch]> = [
      ["rename with nameTyped", { name: "Box", nameTyped: true }],
      ["defaultNameOf", { defaultNameOf: { kind: "box" } }],
      ["finish", { finish: "matte" }],
      ["listFolder", { listFolder: "Parts" }],
      ["pinnedSizes", { pinnedSizes: ["width"] }],
      ["pinnedSelections", { pinnedSelections: [{ key: "k", ids: ["box"], axes: ["width"] }] }],
      ["multicolor", { multicolor: true }],
      ["multicolorFromPaint", { multicolorFromPaint: true }],
      ["gridfinityLabelColor", { gridfinityLabelColor: "#224466" }],
    ];

    for (const [label, patch] of metadataPatches) {
      await act(async () => view().onUpdateShape("box", patch));
      await settle(150);
      expect(container!.textContent, `cleared after ${label}`).not.toContain(t("cable.pickNow"));
      await until(() => expect(primaryButton()?.disabled, `Apply disabled after ${label}`).toBe(false));
    }

    // Moving the body genuinely changes geometry and must clear the picked ends.
    await act(async () => view().onUpdateShape("box", { x: 10 }));
    await settle(150);
    expect(container!.textContent).toContain(t("cable.pickNow"));
    expect(primaryButton()!.disabled).toBe(true);
  });

  it("keeps ends when listFolder changes inside groupedShapes", async () => {
    const { t } = await import("@/lib/i18n");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const child = canonicalizeShape({
      id: "c1", kind: "box", name: "Part", x: 0, z: 0, elevation: 0,
      width: 60, depth: 40, height: 30, rotation: 0, color: "#cc8844",
    } as WorkplaneShape);
    await openWithCableEnds({ groupOperation: "group", groupedShapes: [child] });

    await act(async () => view().onUpdateShape("box", {
      listFolder: "FolderA",
      groupedShapes: [{ ...child, listFolder: "FolderA" }],
    }));
    await settle(150);
    expect(container!.textContent).not.toContain(t("cable.pickNow"));
    await until(() => expect(primaryButton()?.disabled).toBe(false));
  });
});
