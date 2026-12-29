// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: () => null,
}));

const cleanups: Array<() => void> = [];
vi.setConfig({ testTimeout: 60000 });

beforeAll(async () => {
  await import("@/components/LayerlingEditor");
}, 240000);

beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

afterEach(async () => {
  delete window.layerlingCaptureCanvasAsync;
  delete window.layerlingCaptureCanvas;
  while (cleanups.length) {
    const fn = cleanups.pop()!;
    await act(async () => fn());
  }
  vi.restoreAllMocks();
});

describe("audit gp43-03: leaving from history view must not overwrite thumbnail with old state", () => {
  it("skips flushProjectSnapshot while historyView is open when clicking Create new 3D design", async () => {
    const { LayerlingEditor } = await import("@/components/LayerlingEditor");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const { editorHistoryEntry } = await import("@/lib/editorHistory");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");

    const box1 = canonicalizeShape({
      id: "box-1", kind: "box", name: "Box 1", x: 0, z: 0, elevation: 0,
      width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844",
    } as WorkplaneShape);
    const box2 = canonicalizeShape({
      id: "box-2", kind: "box", name: "Box 2", x: 30, z: 0, elevation: 0,
      width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#4488cc",
    } as WorkplaneShape);

    const validPng = "data:image/png;base64," + "A".repeat(120);
    window.layerlingCaptureCanvasAsync = vi.fn(async () => validPng);

    const onProjectSnapshot = vi.fn();
    const onNewDesign = vi.fn();

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    cleanups.push(() => {
      root.unmount();
      host.remove();
    });

    await act(async () => {
      root.render(createElement(LayerlingEditor, {
        projectId: "p-hist",
        projectName: "HistoryDesign",
        projectRevision: 2,
        initialShapes: [box1, box2],
        initialHistory: [
          editorHistoryEntry([box1], [], [], horizontalPlacementWorkplane()),
          editorHistoryEntry([box1, box2], [], [], horizontalPlacementWorkplane()),
        ],
        initialHistoryIndex: 1,
        initialAttachments: [],
        initialAssets: [],
        onHome: () => {},
        onNewDesign,
        onProjectSnapshot,
        onProjectShapesChange: () => {},
      } as never));
    });

    // Open History view via its toolbar button.
    const historyBtn = host.querySelector<HTMLButtonElement>('[data-layerling-tool="history"]');
    expect(historyBtn).not.toBeNull();
    await act(async () => { historyBtn!.click(); });

    // Confirm History view mode is active on the toolbar toggle.
    expect(historyBtn!.classList.contains("active") || historyBtn!.getAttribute("aria-pressed") === "true").toBe(true);

    // Click "Create new 3D design" directly while viewing an old history state.
    const newBtn = host.querySelector<HTMLButtonElement>(".toolbar-title-new")!;
    expect(newBtn).not.toBeNull();
    await act(async () => {
      newBtn.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onNewDesign).toHaveBeenCalledTimes(1);
    expect(onProjectSnapshot).not.toHaveBeenCalled();
  });

  it("still captures the thumbnail normally when leaving after History view is closed", async () => {
    const { LayerlingEditor } = await import("@/components/LayerlingEditor");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const { editorHistoryEntry } = await import("@/lib/editorHistory");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");

    const box1 = canonicalizeShape({
      id: "box-1", kind: "box", name: "Box 1", x: 0, z: 0, elevation: 0,
      width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844",
    } as WorkplaneShape);
    const box2 = canonicalizeShape({
      id: "box-2", kind: "box", name: "Box 2", x: 30, z: 0, elevation: 0,
      width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#4488cc",
    } as WorkplaneShape);

    const validPng = "data:image/png;base64," + "B".repeat(120);
    window.layerlingCaptureCanvasAsync = vi.fn(async () => validPng);

    const onProjectSnapshot = vi.fn();
    const onNewDesign = vi.fn();

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    cleanups.push(() => {
      root.unmount();
      host.remove();
    });

    await act(async () => {
      root.render(createElement(LayerlingEditor, {
        projectId: "p-hist-closed",
        projectName: "HistoryDesign",
        projectRevision: 2,
        initialShapes: [box1, box2],
        initialHistory: [
          editorHistoryEntry([box1], [], [], horizontalPlacementWorkplane()),
          editorHistoryEntry([box1, box2], [], [], horizontalPlacementWorkplane()),
        ],
        initialHistoryIndex: 1,
        initialAttachments: [],
        initialAssets: [],
        onHome: () => {},
        onNewDesign,
        onProjectSnapshot,
        onProjectShapesChange: () => {},
      } as never));
    });

    const historyBtn = host.querySelector<HTMLButtonElement>('[data-layerling-tool="history"]')!;
    await act(async () => { historyBtn.click(); });
    expect(historyBtn.classList.contains("active") || historyBtn.getAttribute("aria-pressed") === "true").toBe(true);
    // Close History view again.
    await act(async () => { historyBtn.click(); });
    expect(historyBtn.classList.contains("active") || historyBtn.getAttribute("aria-pressed") === "true").toBe(false);

    const newBtn = host.querySelector<HTMLButtonElement>(".toolbar-title-new")!;
    await act(async () => {
      newBtn.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onNewDesign).toHaveBeenCalledTimes(1);
    expect(onProjectSnapshot).toHaveBeenCalledTimes(1);
    expect(onProjectSnapshot.mock.calls[0][0]).toMatchObject({ projectId: "p-hist-closed", image: validPng });
  });
});
