// @vitest-environment jsdom
import { act, createElement, memo } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { sameObjectListShapes } from "@/lib/editorRenderStability";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const renderCounts = {
  viewport: 0,
  toolbar: 0,
  outliner: 0,
  footer: 0,
  memoryMeter: 0,
  plateBar: 0,
};

let latestViewportProps: Record<string, unknown> = {};
let latestToolbarProps: Record<string, unknown> = {};
let latestOutlinerProps: Record<string, unknown> = {};

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: Record<string, unknown>) => {
    renderCounts.viewport += 1;
    latestViewportProps = props;
    // Render plateBar inside the mocked viewport just as the real viewport does.
    return (props.plateBar as ReturnType<typeof createElement> | null) ?? null;
  },
}));

vi.mock("@/components/workplane/SecondaryToolbar", async (original) => {
  const mod = await original<typeof import("@/components/workplane/SecondaryToolbar")>();
  const Real = mod.SecondaryToolbar;
  return {
    ...mod,
    SecondaryToolbar: memo(function SpySecondaryToolbar(props: Parameters<typeof Real>[0]) {
      renderCounts.toolbar += 1;
      latestToolbarProps = props as unknown as Record<string, unknown>;
      return createElement(Real, props);
    }),
  };
});

vi.mock("@/components/workplane/ObjectListPanel", async (original) => {
  const mod = await original<typeof import("@/components/workplane/ObjectListPanel")>();
  const Real = mod.ObjectListPanel;
  return {
    ...mod,
    ObjectListPanel: memo(function SpyObjectListPanel(props: Parameters<typeof Real>[0]) {
      renderCounts.outliner += 1;
      latestOutlinerProps = props as unknown as Record<string, unknown>;
      return createElement(Real, props);
    }),
  };
});

vi.mock("@/components/AppFooter", async (original) => {
  const mod = await original<typeof import("@/components/AppFooter")>();
  const Real = mod.AppFooter;
  return {
    ...mod,
    AppFooter: memo(function SpyAppFooter(props: Parameters<typeof Real>[0]) {
      renderCounts.footer += 1;
      return createElement(Real, props);
    }),
  };
});

vi.mock("@/components/workplane/HistoryMemoryMeter", async (original) => {
  const mod = await original<typeof import("@/components/workplane/HistoryMemoryMeter")>();
  const Real = mod.HistoryMemoryMeter;
  return {
    ...mod,
    HistoryMemoryMeter: memo(function SpyHistoryMemoryMeter(props: Parameters<typeof Real>[0]) {
      renderCounts.memoryMeter += 1;
      return createElement(Real, props);
    }),
  };
});

vi.mock("@/components/workplane/PlateBar", async (original) => {
  const mod = await original<typeof import("@/components/workplane/PlateBar")>();
  const Real = mod.PlateBar;
  return {
    ...mod,
    PlateBar: memo(function SpyPlateBar(props: Parameters<typeof Real>[0]) {
      renderCounts.plateBar += 1;
      return createElement(Real, props);
    }),
  };
});

const cleanups: Array<() => void> = [];

beforeAll(async () => {
  await import("@/components/LayerlingEditor");
}, 120_000);

beforeEach(() => {
  setLanguage("en");
  localStorage.clear();
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  window.matchMedia ??= ((media: string) => ({
    matches: false,
    media,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

afterEach(async () => {
  while (cleanups.length) {
    const fn = cleanups.pop()!;
    await act(async () => fn());
  }
});

function makeBox(id: string, name: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const boxAsset = toolbarShapeAssets.find((a) => a.kind === "box")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(boxAsset),
    id,
    name,
    ...extra,
  });
}

async function mountEditor(shapes: WorkplaneShape[], extraProps: Record<string, unknown> = {}) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root: Root = createRoot(host);
  cleanups.push(() => {
    root.unmount();
    host.remove();
  });

  await act(async () => {
    root.render(
      createElement(LayerlingEditor, {
        projectId: "p-drag-renders",
        projectName: "Drag Test",
        projectRevision: 1,
        initialShapes: shapes,
        initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())],
        initialHistoryIndex: 0,
        initialAttachments: [],
        initialAssets: [],
        onHome: () => {},
        onNewDesign: () => {},
        onOpenCreatedDesign: () => {},
        onProjectShapesChange: () => {},
        ...extraProps,
      } as never),
    );
  });

  // Open object list panel and let its lazy chunk settle.
  if (!host.querySelector(".outliner-panel")) {
    await act(async () => {
      (latestToolbarProps.onToggleOutliner as () => void)?.();
    });
  }
  // On a busy computer the lazy chunk takes longer: waited for until it stands.
  const standing = async (selector: string) => {
    for (let tries = 0; tries < 400 && !host.querySelector(selector); tries += 1) {
      await act(async () => { await new Promise((r) => setTimeout(r, 25)); });
    }
    expect(host.querySelector(selector), selector).not.toBeNull();
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
  };
  await standing(".outliner-panel");

  // Open plate bar as well so we can verify its stability too.
  await act(async () => {
    (latestToolbarProps.onBuildPlates as () => void)?.();
  });
  await standing(".plate-bar");

  return { host, root };
}

function resetCounts() {
  renderCounts.viewport = 0;
  renderCounts.toolbar = 0;
  renderCounts.outliner = 0;
  renderCounts.footer = 0;
  renderCounts.memoryMeter = 0;
  renderCounts.plateBar = 0;
}

describe("GP44-05: editor drag re-renders, freshness, and stale-closure safety", () => {
  it("skips SecondaryToolbar, ObjectListPanel, AppFooter, HistoryMemoryMeter, and PlateBar renders across 5 drag ticks while keeping live geometry and undo state fresh", async () => {
    const shapes = [
      makeBox("box-0", "Alpha", { x: 0, z: 0 }),
      makeBox("box-1", "Beta", { x: 40, z: 0 }),
    ];
    const { host } = await mountEditor(shapes);

    // Select box-0 and perform one committed edit so canUndo starts true.
    await act(async () => {
      (latestViewportProps.onSelectShape as (id: string, mode?: string) => void)("box-0", "replace");
    });
    await act(async () => {
      (latestViewportProps.onUpdateShape as (id: string, patch: Partial<WorkplaneShape>) => void)("box-0", { x: 2 });
    });
    expect(latestToolbarProps.canUndo).toBe(true);
    const undoBtn = () => host.querySelector<HTMLButtonElement>('button[data-layerling-tool="undo"]');
    expect(undoBtn()).not.toBeNull();
    expect(undoBtn()!.getAttribute("aria-disabled")).toBeNull();

    const onUpdateShape = latestViewportProps.onUpdateShape as (id: string, patch: Partial<WorkplaneShape>) => void;
    const onInteractionActiveChange = latestViewportProps.onInteractionActiveChange as (active: boolean) => void;

    // Start drag: canUndo transitions true -> false immediately, so toolbar updates once; outliner/footer/plateBar stay quiet.
    resetCounts();
    await act(async () => {
      onInteractionActiveChange(true);
    });
    expect(latestToolbarProps.canUndo).toBe(false);
    expect(undoBtn()!.getAttribute("aria-disabled")).toBe("true");
    expect(renderCounts.toolbar).toBe(1);
    expect(renderCounts.outliner).toBe(0);
    expect(renderCounts.footer).toBe(0);
    expect(renderCounts.memoryMeter).toBe(0);
    expect(renderCounts.plateBar).toBe(0);

    // 5 drag ticks: viewport receives fresh coordinates every single tick, while chrome does 0 renders.
    resetCounts();
    for (let step = 1; step <= 5; step++) {
      await act(async () => {
        onUpdateShape("box-0", { x: step * 5, z: step * 3, width: 20 + step });
      });
      const currentShapes = latestViewportProps.shapes as WorkplaneShape[];
      const moved = currentShapes.find((s) => s.id === "box-0")!;
      expect(moved.x).toBe(step * 5);
      expect(moved.z).toBe(step * 3);
      expect(moved.width).toBe(20 + step);
    }
    expect(renderCounts.viewport).toBe(5);
    expect(renderCounts.toolbar).toBe(0);
    expect(renderCounts.outliner).toBe(0);
    expect(renderCounts.footer).toBe(0);
    expect(renderCounts.memoryMeter).toBe(0);
    expect(renderCounts.plateBar).toBe(0);

    // End drag: undo re-enables immediately, history commits on next tick, outliner still skips.
    resetCounts();
    await act(async () => {
      onInteractionActiveChange(false);
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(latestToolbarProps.canUndo).toBe(true);
    expect(undoBtn()?.getAttribute("aria-disabled")).toBeNull();
    expect(renderCounts.toolbar).toBeGreaterThanOrEqual(1);
    expect(renderCounts.outliner).toBe(0);
  });

  it("updates toolbar and object list immediately when something they show changes (rotation, rename, lock, hide)", async () => {
    const shapes = [
      makeBox("box-0", "Alpha", { x: 0, z: 0 }),
      makeBox("box-1", "Beta", { x: 40, z: 0 }),
    ];
    const { host } = await mountEditor(shapes);

    await act(async () => {
      (latestViewportProps.onSelectShape as (id: string, mode?: string) => void)("box-0", "replace");
    });

    // Renaming a shape updates both SecondaryToolbar (objects) and ObjectListPanel immediately.
    resetCounts();
    await act(async () => {
      (latestOutlinerProps.onRenameShape as (id: string, name: string) => void)("box-0", "Renamed Box");
    });
    expect(renderCounts.toolbar).toBeGreaterThanOrEqual(1);
    expect(renderCounts.outliner).toBeGreaterThanOrEqual(1);
    expect(host.querySelector(".outliner-panel")?.textContent).toContain("Renamed Box");
    expect((latestToolbarProps.objects as Array<{ id: string; name: string }>).find((o) => o.id === "box-0")?.name).toBe("Renamed Box");

    // Locking via object list immediately disables canModifySelection and marks delete button aria-disabled in the DOM.
    const deleteBtn = () => host.querySelector<HTMLButtonElement>('button[data-layerling-tool="delete"]');
    expect(deleteBtn()).not.toBeNull();
    expect(deleteBtn()!.getAttribute("aria-disabled")).toBeNull();
    resetCounts();
    await act(async () => {
      (latestOutlinerProps.onToggleLock as (id: string) => void)("box-0");
    });
    expect(latestToolbarProps.canModifySelection).toBe(false);
    expect(deleteBtn()!.getAttribute("aria-disabled")).toBe("true");
    expect(renderCounts.toolbar).toBeGreaterThanOrEqual(1);
    expect(renderCounts.outliner).toBeGreaterThanOrEqual(1);

    // Hiding immediately updates hiddenShapeCount in the toolbar and hides the row in ObjectListPanel.
    resetCounts();
    await act(async () => {
      (latestOutlinerProps.onToggleHidden as (id: string) => void)("box-0");
    });
    expect(latestToolbarProps.hiddenShapeCount).toBe(1);
    expect(host.querySelector('.outliner-item[data-shape-id="box-0"]')?.classList.contains("hidden-shape")).toBe(true);
    expect(renderCounts.toolbar).toBeGreaterThanOrEqual(1);
    expect(renderCounts.outliner).toBeGreaterThanOrEqual(1);
  });

  it("never calls stale closures: toolbar and object-list actions invoked after zero-render drag ticks act on the current shapes", async () => {
    const shapes = [
      makeBox("box-0", "Alpha", { x: 0, z: 0 }),
      makeBox("box-1", "Beta", { x: 50, z: 0 }),
    ];
    await mountEditor(shapes);

    await act(async () => {
      (latestViewportProps.onSelectShape as (id: string, mode?: string) => void)("box-0", "replace");
    });

    // Capture the handler references that SecondaryToolbar and ObjectListPanel already hold BEFORE dragging.
    const heldDuplicate = latestToolbarProps.onDuplicate as () => void;
    const heldRename = latestOutlinerProps.onRenameShape as (id: string, name: string) => void;
    const onUpdateShape = latestViewportProps.onUpdateShape as (id: string, patch: Partial<WorkplaneShape>) => void;
    const onInteractionActiveChange = latestViewportProps.onInteractionActiveChange as (active: boolean) => void;

    // Drag box-0 to (25, 15, width=34); toolbar and outliner do 0 renders across the ticks.
    await act(async () => { onInteractionActiveChange(true); });
    resetCounts();
    await act(async () => { onUpdateShape("box-0", { x: 10, z: 5, width: 28 }); });
    await act(async () => { onUpdateShape("box-0", { x: 25, z: 15, width: 34 }); });
    expect(renderCounts.toolbar).toBe(0);
    expect(renderCounts.outliner).toBe(0);

    // End drag, then immediately invoke the previously held toolbar duplicate callback AND outliner rename callback.
    await act(async () => { onInteractionActiveChange(false); });
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(renderCounts.outliner).toBe(0);

    await act(async () => {
      heldDuplicate();
    });
    const afterDup = latestViewportProps.shapes as WorkplaneShape[];
    expect(afterDup).toHaveLength(3);
    const dup = afterDup.find((s) => s.id !== "box-0" && s.id !== "box-1")!;
    // The duplicate must be created from the post-drag shape (width 34, near x=25, z=15), not the stale pre-drag box (width 20, x=0, z=0).
    expect(dup.width).toBe(34);
    expect(dup.z).toBe(15);

    // Rename using the held outliner callback and confirm post-drag geometry of box-0 is preserved.
    await act(async () => {
      heldRename("box-0", "Moved Alpha");
    });
    const afterRename = latestViewportProps.shapes as WorkplaneShape[];
    const renamed = afterRename.find((s) => s.id === "box-0")!;
    expect(renamed.name).toBe("Moved Alpha");
    expect(renamed.x).toBe(25);
    expect(renamed.z).toBe(15);
    expect(renamed.width).toBe(34);
  });

  it("re-evaluates ObjectListPanel shapes when a dragged body crosses onto another build plate", () => {
    const multiPlateWorkspace = { ...DEFAULT_WORKPLANE_WORKSPACE, plates: ["", ""], width: 200, depth: 200 };
    const a = [makeBox("box-0", "Alpha", { x: 0, z: 0 })];
    const samePlate = [makeBox("box-0", "Alpha", { x: 15, z: 10 })];
    const otherPlate = [makeBox("box-0", "Alpha", { x: 250, z: 0 })];

    expect(sameObjectListShapes(a, samePlate, multiPlateWorkspace)).toBe(true);
    expect(sameObjectListShapes(a, otherPlate, multiPlateWorkspace)).toBe(false);
    // Without multiple plates, moving to x=250 does not change anything in ObjectListPanel.
    expect(sameObjectListShapes(a, otherPlate, null)).toBe(true);
  });
});
