// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const seen = {
  view: null as null | { onUpdateShape: (id: string, patch: Partial<WorkplaneShape>) => void },
};

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: { onUpdateShape: (id: string, patch: Partial<WorkplaneShape>) => void }) => {
    seen.view = props;
    return null;
  },
}));

const cleanups: Array<() => void> = [];
vi.setConfig({ testTimeout: 60000 });

beforeAll(async () => {
  await import("@/components/LayerlingEditor");
}, 240000);

beforeEach(() => {
  seen.view = null;
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

afterEach(async () => {
  vi.useRealTimers();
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

  async function mountServerEditor(projectId: string, onSaveSharedProject: (arg: { thumbnailDataUrl: string }) => Promise<string>) {
    const { LayerlingEditor } = await import("@/components/LayerlingEditor");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const { editorHistoryEntry } = await import("@/lib/editorHistory");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
    const { serverDesignParts } = await import("@/lib/serverDesignParts");

    const store = new Map<string, string>();
    const memoryStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    } as unknown as Storage;
    const parts = serverDesignParts(projectId, memoryStorage);

    const box1 = canonicalizeShape({
      id: "box-1", kind: "box", name: "Box 1", x: 0, z: 0, elevation: 0,
      width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844",
    } as WorkplaneShape);
    const box2 = canonicalizeShape({
      id: "box-2", kind: "box", name: "Box 2", x: 30, z: 0, elevation: 0,
      width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#4488cc",
    } as WorkplaneShape);

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    let mounted = true;
    const unmount = () => {
      if (!mounted) return;
      mounted = false;
      root.unmount();
      host.remove();
    };
    cleanups.push(unmount);

    await act(async () => {
      root.render(createElement(LayerlingEditor, {
        projectId,
        projectName: "ServerHistoryDesign",
        projectCreatedAt: 1000,
        projectModifiedAt: 1001,
        projectRevision: 2,
        initialShapes: [box1, box2],
        initialHistory: [
          editorHistoryEntry([box1], [], [], horizontalPlacementWorkplane()),
          editorHistoryEntry([box1, box2], [], [], horizontalPlacementWorkplane()),
        ],
        initialHistoryIndex: 1,
        initialAttachments: [],
        initialAssets: [],
        serverFileName: "ServerHistoryDesign.lyl",
        serverParts: parts,
        onSaveSharedProject,
        onHome: () => {},
        onProjectShapesChange: () => {},
      } as never));
    });
    return { host, unmount, parts };
  }

  it("saves to server in history view without an own preview, both staying and leaving", async () => {
    vi.useFakeTimers();
    const historyPng = "data:image/png;base64," + "C".repeat(120);
    window.layerlingCaptureCanvasAsync = vi.fn(async () => historyPng);

    // Case 1: Staying in history view without own preview.
    const savedStaying: string[] = [];
    const staying = await mountServerEditor("p-srv-no-own-stay", async ({ thumbnailDataUrl }) => {
      savedStaying.push(thumbnailDataUrl);
      return "Saved";
    });
    await act(async () => { seen.view!.onUpdateShape("box-1", { width: 35 }); });
    const stayHistoryBtn = staying.host.querySelector<HTMLButtonElement>('[data-layerling-tool="history"]')!;
    await act(async () => { stayHistoryBtn.click(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    expect(savedStaying).toEqual([historyPng]);
    await act(async () => { staying.unmount(); });

    // Case 2: Leaving (unmounting) from history view without own preview.
    const savedLeaving: string[] = [];
    const leaving = await mountServerEditor("p-srv-no-own-leave", async ({ thumbnailDataUrl }) => {
      savedLeaving.push(thumbnailDataUrl);
      return "Saved";
    });
    await act(async () => { seen.view!.onUpdateShape("box-1", { width: 42 }); });
    const leaveHistoryBtn = leaving.host.querySelector<HTMLButtonElement>('[data-layerling-tool="history"]')!;
    await act(async () => { leaveHistoryBtn.click(); });
    await act(async () => { leaving.unmount(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(savedLeaving).toEqual([historyPng]);
  });

  it("saves to server in history view using the existing own preview, both staying and leaving", async () => {
    vi.useFakeTimers();
    const livePng = "data:image/png;base64," + "D".repeat(120);
    const historyPng = "data:image/png;base64," + "E".repeat(120);
    let currentPng = livePng;
    const captureSpy = vi.fn(async () => currentPng);
    window.layerlingCaptureCanvasAsync = captureSpy;

    // Case 3: Staying in history view with own preview established before opening history view.
    const savedStaying: string[] = [];
    const staying = await mountServerEditor("p-srv-own-stay", async ({ thumbnailDataUrl }) => {
      savedStaying.push(thumbnailDataUrl);
      return "Saved";
    });
    await act(async () => { seen.view!.onUpdateShape("box-1", { width: 30 }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    expect(savedStaying).toEqual([livePng]);

    currentPng = historyPng;
    captureSpy.mockClear();
    await act(async () => { seen.view!.onUpdateShape("box-1", { width: 36 }); });
    const stayHistoryBtn = staying.host.querySelector<HTMLButtonElement>('[data-layerling-tool="history"]')!;
    await act(async () => { stayHistoryBtn.click(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    expect(savedStaying).toEqual([livePng, livePng]);
    expect(captureSpy).not.toHaveBeenCalled();
    await act(async () => { staying.unmount(); });

    // Case 4: Leaving (unmounting) from history view with own preview established.
    currentPng = livePng;
    captureSpy.mockClear();
    const savedLeaving: string[] = [];
    const leaving = await mountServerEditor("p-srv-own-leave", async ({ thumbnailDataUrl }) => {
      savedLeaving.push(thumbnailDataUrl);
      return "Saved";
    });
    await act(async () => { seen.view!.onUpdateShape("box-1", { width: 32 }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    expect(savedLeaving).toEqual([livePng]);

    currentPng = historyPng;
    captureSpy.mockClear();
    await act(async () => { seen.view!.onUpdateShape("box-1", { width: 44 }); });
    const leaveHistoryBtn = leaving.host.querySelector<HTMLButtonElement>('[data-layerling-tool="history"]')!;
    await act(async () => { leaveHistoryBtn.click(); });
    await act(async () => { leaving.unmount(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(savedLeaving).toEqual([livePng, livePng]);
    expect(captureSpy).not.toHaveBeenCalled();
  });

  it("waits for an in-flight server-save canvas capture before unmounting when leaving via New design from history view without own preview", async () => {
    const historyPng = "data:image/png;base64," + "F".repeat(120);
    let mountedCanvas = true;
    let resolveCapture!: (value: string) => void;
    window.layerlingCaptureCanvasAsync = vi.fn(() => new Promise<string>((resolve) => {
      resolveCapture = (val) => resolve(mountedCanvas ? val : "");
    }));

    const savedLeaving: string[] = [];
    let leavingRef!: { host: HTMLDivElement; unmount: () => void };
    const { LayerlingEditor } = await import("@/components/LayerlingEditor");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const { editorHistoryEntry } = await import("@/lib/editorHistory");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
    const { serverDesignParts } = await import("@/lib/serverDesignParts");

    const store = new Map<string, string>();
    const parts = serverDesignParts("p-hist-new-race", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    } as unknown as Storage);
    const box1 = canonicalizeShape({
      id: "box-1", kind: "box", name: "Box 1", x: 0, z: 0, elevation: 0,
      width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844",
    } as WorkplaneShape);
    const box2 = canonicalizeShape({
      id: "box-2", kind: "box", name: "Box 2", x: 30, z: 0, elevation: 0,
      width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#4488cc",
    } as WorkplaneShape);

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    let unmounted = false;
    const unmount = () => {
      if (unmounted) return;
      unmounted = true;
      mountedCanvas = false;
      root.unmount();
      host.remove();
    };
    cleanups.push(unmount);
    leavingRef = { host, unmount };

    await act(async () => {
      root.render(createElement(LayerlingEditor, {
        projectId: "p-hist-new-race",
        projectName: "HistNewRace",
        projectCreatedAt: 1000,
        projectModifiedAt: 1001,
        projectRevision: 2,
        initialShapes: [box1, box2],
        initialHistory: [
          editorHistoryEntry([box1], [], [], horizontalPlacementWorkplane()),
          editorHistoryEntry([box1, box2], [], [], horizontalPlacementWorkplane()),
        ],
        initialHistoryIndex: 1,
        initialAttachments: [],
        initialAssets: [],
        serverFileName: "HistNewRace.lyl",
        serverParts: parts,
        onSaveSharedProject: async ({ thumbnailDataUrl }: { thumbnailDataUrl: string }) => {
          savedLeaving.push(thumbnailDataUrl);
          return "Saved";
        },
        onHome: () => {},
        // Simulate page.tsx switching key={activeProjectId} immediately on New design.
        onNewDesign: () => { leavingRef.unmount(); },
        onProjectSnapshot: () => {},
        onProjectShapesChange: () => {},
      } as never));
    });

    // Make an edit, enter History view (no own preview yet), then click New design.
    await act(async () => { seen.view!.onUpdateShape("box-1", { width: 48 }); });
    const historyBtn = host.querySelector<HTMLButtonElement>('[data-layerling-tool="history"]')!;
    await act(async () => { historyBtn.click(); });
    const newBtn = host.querySelector<HTMLButtonElement>(".toolbar-title-new")!;
    await act(async () => {
      newBtn.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    // Canvas must still be mounted until capture resolves, so server save gets the PNG!
    expect(mountedCanvas).toBe(true);
    await act(async () => {
      resolveCapture(historyPng);
      await new Promise((r) => setTimeout(r, 80));
    });
    expect(mountedCanvas).toBe(false);
    expect(savedLeaving).toEqual([historyPng]);
  });

  it("ignores leaveForNewDesign while presentation mode is active", async () => {
    const { LayerlingEditor } = await import("@/components/LayerlingEditor");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const { editorHistoryEntry } = await import("@/lib/editorHistory");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");

    const box1 = canonicalizeShape({
      id: "box-1", kind: "box", name: "Box 1", x: 0, z: 0, elevation: 0,
      width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844",
    } as WorkplaneShape);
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
        projectId: "p-pres",
        projectName: "PresDesign",
        projectRevision: 1,
        initialShapes: [box1],
        initialHistory: [editorHistoryEntry([box1], [], [], horizontalPlacementWorkplane())],
        initialHistoryIndex: 0,
        initialAttachments: [],
        initialAssets: [],
        onHome: () => {},
        onNewDesign,
        onProjectShapesChange: () => {},
      } as never));
    });

    // Enter presentation mode via Ctrl+Alt+F.
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "f", code: "KeyF", ctrlKey: true, altKey: true, bubbles: true }));
    });
    expect(document.documentElement.getAttribute("data-view-mode")).toBe("presentation");

    // Even if the hidden New design button receives a click (e.g. stale keyboard focus), it must not trigger.
    const newBtn = host.querySelector<HTMLButtonElement>(".toolbar-title-new")!;
    await act(async () => {
      newBtn.click();
      await Promise.resolve();
    });
    expect(onNewDesign).not.toHaveBeenCalled();
  });
});
