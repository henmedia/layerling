// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { HistoryProjectRequest } from "@/components/LayerlingEditor";
import { NewDesignFromSelectionDialog } from "@/components/workplane/NewDesignFromSelectionDialog";
import { SecondaryToolbar } from "@/components/workplane/SecondaryToolbar";
import type { DesignView } from "@/lib/designView";
import { setLanguage, t, tPlural } from "@/lib/i18n";
import { comboLabel } from "@/lib/keyNames";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

let latestViewportProps: {
  shapes?: WorkplaneShape[];
  onSelectShape?: (id: string | string[] | null, mode?: "replace" | "toggle") => void;
  onSelectionColor?: (color: string) => void;
} = {};

vi.mock("@/components/WorkplaneViewport", async (original) => ({
  ...(await original<object>()),
  WorkplaneViewport: (props: typeof latestViewportProps) => {
    latestViewportProps = props;
    return null;
  },
}));

const cleanups: Array<() => void> = [];
vi.setConfig({ testTimeout: 60000 });

beforeAll(async () => {
  await import("@/components/LayerlingEditor");
}, 240000);

beforeEach(() => {
  setLanguage("en");
  localStorage.clear();
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
});

afterEach(async () => {
  delete window.layerlingCaptureCanvasAsync;
  delete window.layerlingCaptureCanvas;
  delete window.layerlingCurrentDesignView;
  while (cleanups.length) {
    const fn = cleanups.pop()!;
    await act(async () => fn());
  }
  vi.restoreAllMocks();
});

function mountNode(node: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root: Root = createRoot(host);
  cleanups.push(() => {
    root.unmount();
    host.remove();
  });
  act(() => {
    root.render(node);
  });
  return { host, root };
}

function makeMinimalToolbarProps(overrides: Partial<Parameters<typeof SecondaryToolbar>[0]> = {}): Parameters<typeof SecondaryToolbar>[0] {
  const noop = () => {};
  const base: Record<string, unknown> = {
    toolbarMode: "geometry",
    projectName: "Assembly",
    onProjectNameChange: noop,
    onToolbarModeChange: noop,
    selectionFacts: { count: 0, locked: false, hasGroup: false, isMesh: false, loftable: false },
    sketchShapeOptions: { sides: 6, innerPercent: 50 },
    hiddenShapeCount: 0,
    attachmentCount: 0,
    selectionSetNames: [],
    objects: [],
    noteCount: 0,
    overhangAngle: 45,
    canUndo: false,
    canRedo: false,
    onHome: noop,
    onNewDesign: noop,
    onFocusModeChange: noop,
    onGuide: noop,
    onShortcuts: noop,
    onInteractiveHelp: noop,
    onWhatsNew: noop,
    shapeCustomizations: {},
    ...overrides,
  };
  return new Proxy(base, {
    get(target, prop) {
      if (prop in target) return target[prop as string];
      if (typeof prop === "string" && prop.startsWith("on")) return noop;
      return false;
    },
  }) as unknown as Parameters<typeof SecondaryToolbar>[0];
}

describe("NewDesignFromSelectionDialog ticks & body text (#3191)", () => {
  it("supports all 4 tick combinations, keeps focus in name field, and never remembers Remove", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { root } = mountNode(createElement(NewDesignFromSelectionDialog, {
      initialName: "Assembly selection",
      count: 2,
      busy: false,
      defaultOpen: false,
      canOpen: true,
      onConfirm,
      onCancel,
    }));

    const dialog = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    const input = dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-input"]')!;
    const openTick = dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-open"]')!;
    const removeTick = dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!;
    const form = dialog.querySelector("form")!;

    expect(document.activeElement).toBe(input);
    expect(openTick.checked).toBe(false);
    expect(removeTick.checked).toBe(false);
    expect(dialog.textContent).toContain(tPlural(2, "newFromSelection.bodyOne", "newFromSelection.body"));

    // Tick "Open right away"
    act(() => openTick.click());
    expect(openTick.checked).toBe(true);
    expect(dialog.textContent).toContain(t("newFromSelection.effectOpen"));

    // Tick "Remove from this design" too
    act(() => removeTick.click());
    expect(removeTick.checked).toBe(true);
    expect(dialog.textContent).toContain(t("newFromSelection.effectOpenRemove"));

    // Untick "Open right away" -> Remove only
    act(() => openTick.click());
    expect(openTick.checked).toBe(false);
    expect(dialog.textContent).toContain(t("newFromSelection.effectRemove"));

    // Submit submits current ticks
    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(onConfirm).toHaveBeenLastCalledWith("Assembly selection", { open: false, remove: true });

    // Re-mount dialog with defaultOpen: true (as from plus button): Open is ticked, Remove is reset to false
    act(() => root.unmount());
    mountNode(createElement(NewDesignFromSelectionDialog, {
      initialName: "Assembly selection",
      count: 1,
      busy: false,
      defaultOpen: true,
      canOpen: true,
      onConfirm,
      onCancel,
    }));
    const dialog2 = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    expect(dialog2.querySelector<HTMLInputElement>('[data-testid="new-from-selection-open"]')!.checked).toBe(true);
    expect(dialog2.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!.checked).toBe(false);
    expect(document.activeElement).toBe(dialog2.querySelector('[data-testid="new-from-selection-input"]'));
  });

  it("updates displayed count when removeCount differs from count as Remove is toggled (#3191)", () => {
    mountNode(createElement(NewDesignFromSelectionDialog, {
      initialName: "Channel selection",
      count: 1,
      removeCount: 2,
      busy: false,
      defaultOpen: false,
      canOpen: true,
      onConfirm: vi.fn(),
      onCancel: vi.fn(),
    }));
    const dialog = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    const removeTick = dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!;

    expect(dialog.textContent).toContain(tPlural(1, "newFromSelection.bodyOne", "newFromSelection.body"));
    act(() => removeTick.click());
    expect(dialog.textContent).toContain(tPlural(2, "newFromSelection.countOne", "newFromSelection.count"));
    act(() => removeTick.click());
    expect(dialog.textContent).toContain(tPlural(1, "newFromSelection.bodyOne", "newFromSelection.body"));
  });

  it("hides Open when canOpen is false and disables Remove when removeDisabledReason is set", () => {
    const onConfirm = vi.fn();
    mountNode(createElement(NewDesignFromSelectionDialog, {
      initialName: "Part",
      count: 1,
      busy: false,
      defaultOpen: true,
      canOpen: false,
      removeDisabledReason: 'Finish editing group "G" first.',
      onConfirm,
      onCancel: vi.fn(),
    }));
    const dialog = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    expect(dialog.querySelector('[data-testid="new-from-selection-open"]')).toBeNull();
    const removeTick = dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!;
    expect(removeTick.disabled).toBe(true);
    expect(dialog.textContent).toContain('Finish editing group "G" first.');

    act(() => {
      dialog.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(onConfirm).toHaveBeenCalledWith("Part", { open: false, remove: false });
  });
});

describe("Plus button tooltip in title row and FocusModeBar (#3191)", () => {
  it("mentions Shift/Ctrl+Click in the tooltip only when canNewDesignFromSelectionPlus is true", () => {
    const { host } = mountNode(createElement(SecondaryToolbar, makeMinimalToolbarProps({
      canNewDesignFromSelectionPlus: true,
      focusMode: true,
    })));
    const expectedKeys = `${comboLabel("Shift+Click")} / ${comboLabel("Ctrl+Click")}`;
    const titleBtn = host.querySelector<HTMLButtonElement>(".toolbar-title-new")!;
    const focusBtn = host.querySelector<HTMLButtonElement>(".focus-mode-bar .editor-new-design-control")!;

    expect(titleBtn.getAttribute("aria-label")).toBe(t("dashboard.createDesign"));
    expect(titleBtn.getAttribute("title")).toContain(expectedKeys);
    expect(focusBtn.getAttribute("aria-label")).toBe(t("dashboard.createDesign"));
    expect(focusBtn.getAttribute("title")).toContain(expectedKeys);

    const { host: hostOff } = mountNode(createElement(SecondaryToolbar, makeMinimalToolbarProps({
      canNewDesignFromSelectionPlus: false,
      focusMode: true,
    })));
    expect(hostOff.querySelector<HTMLButtonElement>(".toolbar-title-new")!.getAttribute("title")).toBe(t("dashboard.createDesign"));
    expect(hostOff.querySelector<HTMLButtonElement>(".focus-mode-bar .editor-new-design-control")!.getAttribute("title")).toBe(t("dashboard.createDesign"));
  });
});

describe("LayerlingEditor new design from selection flow (#3191)", () => {
  async function makeBoxes(count = 2) {
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    return Array.from({ length: count }, (_, i) => canonicalizeShape({
      id: `box-${i + 1}`,
      kind: "box",
      name: `Box ${i + 1}`,
      x: i * 30,
      z: 0,
      elevation: 0,
      width: 20,
      depth: 20,
      height: 20,
      size: 20,
      rotation: 0,
      color: "#cc8844",
    } as WorkplaneShape));
  }

  async function renderEditor(props: Record<string, unknown> = {}) {
    const { LayerlingEditor } = await import("@/components/LayerlingEditor");
    const { editorHistoryEntry } = await import("@/lib/editorHistory");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
    const shapes = (props.initialShapes as WorkplaneShape[] | undefined) ?? await makeBoxes(2);
    const initialSelected = (props.initialSelectedIds as string[] | undefined) ?? [];
    const { initialSelectedIds: _drop, ...editorProps } = props;
    // One editor at a time: an earlier one still mounted can draw late under load and put its own viewport props in place.
    act(() => { cleanups.splice(0).reverse().forEach((cleanup) => cleanup()); });
    latestViewportProps = {};
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    cleanups.push(() => {
      root.unmount();
      host.remove();
    });
    await act(async () => {
      root.render(createElement(LayerlingEditor, {
        projectId: "p-src",
        projectName: "Big Assembly",
        projectRevision: 1,
        initialShapes: shapes,
        initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())],
        initialHistoryIndex: 0,
        initialAttachments: [],
        initialAssets: [],
        onHome: () => {},
        onNewDesign: () => {},
        onOpenCreatedDesign: () => {},
        onCreateProjectFromState: async (req: HistoryProjectRequest) => {
          req.onCreated?.({ id: "p-new", name: req.name ?? "Big Assembly selection" });
          return t(req.noticeKey ?? "notice.createdFromSelection", { name: req.name ?? "Big Assembly selection" });
        },
        onProjectShapesChange: () => {},
        ...editorProps,
      } as never));
    });
    if (initialSelected.length > 0) {
      await act(async () => {
        latestViewportProps.onSelectShape?.(initialSelected, "replace");
      });
    }
    return { host, shapes };
  }

  it("modifier-click without selection shows notice and creates nothing; plain click still leaves for a fresh design", async () => {
    const onNewDesign = vi.fn();
    const onCreateProjectFromState = vi.fn();
    const { host } = await renderEditor({ onNewDesign, onCreateProjectFromState });
    const plusBtn = host.querySelector<HTMLButtonElement>(".toolbar-title-new")!;

    await act(async () => {
      plusBtn.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    expect(document.body.querySelector('[data-testid="new-from-selection-dialog"]')).toBeNull();
    expect(onCreateProjectFromState).not.toHaveBeenCalled();
    expect(onNewDesign).not.toHaveBeenCalled();
    expect(host.querySelector(".editor-status")?.textContent).toContain(t("newFromSelection.emptySelection"));

    // Ctrl+click with empty selection behaves the same
    await act(async () => {
      plusBtn.dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
    });
    expect(document.body.querySelector('[data-testid="new-from-selection-dialog"]')).toBeNull();
    expect(onNewDesign).not.toHaveBeenCalled();

    // Plain click still creates a fresh blank design via onNewDesign
    await act(async () => {
      plusBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });
    expect(onNewDesign).toHaveBeenCalledTimes(1);
  });

  it("Shift+click on plus with selection opens dialog with Open ticked, removes in one undo step, and single undo restores all parts", async () => {
    const boxes = await makeBoxes(3);
    const syncedSnapshots: WorkplaneShape[][] = [];
    const createdRequests: HistoryProjectRequest[] = [];
    const { host } = await renderEditor({
      initialShapes: boxes,
      initialSelectedIds: ["box-1", "box-2"],
      onProjectShapesChange: (snap: { shapes: WorkplaneShape[] }) => { syncedSnapshots.push(snap.shapes); },
      onCreateProjectFromState: async (req: HistoryProjectRequest) => {
        createdRequests.push(req);
        req.onCreated?.({ id: "p-cut", name: req.name ?? "Cutout" });
        return t(req.noticeKey ?? "notice.createdFromSelection", { name: req.name ?? "Cutout" });
      },
    });

    const plusBtn = host.querySelector<HTMLButtonElement>(".toolbar-title-new")!;
    await act(async () => {
      plusBtn.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    expect(dialog).not.toBeNull();
    const openTick = dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-open"]')!;
    const removeTick = dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!;
    expect(openTick.checked).toBe(true);
    expect(removeTick.checked).toBe(false);

    // Stay in this design, remove the 2 copied boxes
    await act(async () => {
      openTick.click();
      removeTick.click();
    });
    await act(async () => {
      dialog.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(createdRequests).toHaveLength(1);
    expect(createdRequests[0].shapes.map((s) => s.id)).toEqual(["box-1", "box-2"]);
    expect(latestViewportProps.shapes?.map((s) => s.id)).toEqual(["box-3"]);
    expect(host.querySelector(".editor-status")?.textContent).toContain(tPlural(2, "newFromSelection.removedOne", "newFromSelection.removed"));

    // Single Undo brings BOTH removed boxes back in one step!
    const undoBtn = host.querySelector<HTMLButtonElement>('[data-layerling-tool="undo"]')!;
    await act(async () => {
      undoBtn.click();
    });
    expect(latestViewportProps.shapes?.map((s) => s.id)).toEqual(["box-1", "box-2", "box-3"]);
  });

  it("refuses locked selection before creating anything and leaves scene untouched when save fails", async () => {
    const boxes = await makeBoxes(2);
    const lockedBoxes = [{ ...boxes[0], locked: true }, boxes[1]];
    const onCreateProjectFromState = vi.fn();
    const { host } = await renderEditor({
      initialShapes: lockedBoxes,
      initialSelectedIds: ["box-1"],
      onCreateProjectFromState,
    });

    await act(async () => {
      host.querySelector<HTMLButtonElement>(".toolbar-title-new")!.dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    await act(async () => {
      dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!.click();
    });
    await act(async () => {
      dialog.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await Promise.resolve();
    });

    expect(onCreateProjectFromState).not.toHaveBeenCalled();
    expect(dialog.querySelector('[data-testid="new-from-selection-problem"]')?.textContent).toBe(t("status.objectLocked"));

    // Now test failed save on unlocked selection: nothing removed and not opened
    const synced: WorkplaneShape[][] = [];
    const onOpenCreatedDesign = vi.fn();
    const { host: hostFail } = await renderEditor({
      initialShapes: boxes,
      initialSelectedIds: ["box-1"],
      onProjectShapesChange: (snap: { shapes: WorkplaneShape[] }) => { synced.push(snap.shapes); },
      onOpenCreatedDesign,
      onCreateProjectFromState: async () => {
        throw new Error("Disk full");
      },
    });
    await act(async () => {
      hostFail.querySelector<HTMLButtonElement>(".toolbar-title-new")!.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    const dialogFail = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    await act(async () => {
      dialogFail.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!.click();
    });
    await act(async () => {
      dialogFail.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onOpenCreatedDesign).not.toHaveBeenCalled();
    // No removal snapshot was ever committed
    expect(synced.every((list) => list.length === 2)).toBe(true);
  });

  it("open right away passes captured camera view, saves old design without removed parts (even when empty), and opens the new design with notice", async () => {
    const boxes = await makeBoxes(2);
    const cameraView: DesignView = {
      orthographic: true,
      position: [120, 95, 140],
      target: [15, 5, -10],
      up: [0, 1, 0],
      zoom: 1.75,
    };
    window.layerlingCurrentDesignView = () => cameraView;
    const events: string[] = [];
    let savedOldShapes: WorkplaneShape[] | null = null;
    let receivedRequest: HistoryProjectRequest | null = null;
    const onOpenCreatedDesign = vi.fn((id: string, notice?: { text: string; wrong: boolean }) => {
      events.push(`open:${id}:${notice?.text ?? ""}`);
    });

    const { host } = await renderEditor({
      initialShapes: boxes,
      // Select ALL bodies so removing leaves the old design empty!
      initialSelectedIds: ["box-1", "box-2"],
      onProjectShapesChange: (snap: { shapes: WorkplaneShape[] }) => {
        savedOldShapes = snap.shapes;
        events.push(`saveOld:${snap.shapes.length}`);
      },
      onProjectSnapshot: () => { events.push("snapshotOld"); },
      onCreateProjectFromState: async (req: HistoryProjectRequest) => {
        receivedRequest = req;
        events.push("createNew");
        req.onCreated?.({ id: "p-opened", name: "Extracted", problem: "Saved in browser instead." });
        return `${t(req.noticeKey ?? "notice.createdFromSelectionOpened", { name: "Extracted" })} Saved in browser instead.`;
      },
      onOpenCreatedDesign,
    });

    await act(async () => {
      host.querySelector<HTMLButtonElement>(".toolbar-title-new")!.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    // Open is already ticked; also tick Remove
    await act(async () => {
      dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!.click();
    });
    await act(async () => {
      dialog.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await new Promise((resolve) => setTimeout(resolve, 30));
    });

    expect(receivedRequest).not.toBeNull();
    expect(receivedRequest!.designView).toEqual(cameraView);
    expect(receivedRequest!.noticeKey).toBe("notice.createdFromSelectionOpened");
    expect(savedOldShapes).toEqual([]);
    expect(onOpenCreatedDesign).toHaveBeenCalledTimes(1);
    const [openedId, openedNotice] = onOpenCreatedDesign.mock.calls[0];
    expect(openedId).toBe("p-opened");
    expect(openedNotice?.text).toContain("Extracted");
    expect(openedNotice?.text).toContain("Saved in browser instead.");
    expect(openedNotice?.text).toContain(tPlural(2, "newFromSelection.removedOne", "newFromSelection.removed"));
    // Server problem marks notice as wrong so it stays visible
    expect(openedNotice?.wrong).toBe(true);
    // Order: createNew -> saveOld(0) -> open
    expect(events.indexOf("createNew")).toBeLessThan(events.indexOf("saveOld:0"));
    expect(events.indexOf("saveOld:0")).toBeLessThan(events.findIndex((e) => e.startsWith("open:p-opened:")));
  });

  it("ignores a second confirm while creating is busy", async () => {
    const boxes = await makeBoxes(1);
    let resolveCreate!: (msg: string) => void;
    const onCreateProjectFromState = vi.fn(
      (req: HistoryProjectRequest) => new Promise<string>((resolve) => {
        resolveCreate = (msg) => {
          req.onCreated?.({ id: "p-once", name: "Once" });
          resolve(msg);
        };
      }),
    );

    const { host } = await renderEditor({
      initialShapes: boxes,
      initialSelectedIds: ["box-1"],
      onCreateProjectFromState,
    });

    await act(async () => {
      host.querySelector<HTMLButtonElement>(".toolbar-title-new")!.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    const form = document.body.querySelector<HTMLFormElement>('[data-testid="new-from-selection-dialog"] form')!;
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(onCreateProjectFromState).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveCreate("Created");
      await Promise.resolve();
    });
  });

  it("copies and removes an unlocked U-channel lid with its channel when Remove is on, keeps it linked, and updates dialog count; keeps Remove off unchanged and leaves a locked lid behind", async () => {
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const { newUChannelLid } = await import("@/lib/bentTubeLid");
    const makeChannel = (id: string) => canonicalizeShape({
      id,
      kind: "bentTube",
      name: "Channel",
      x: 0,
      z: 0,
      elevation: 0,
      width: 20,
      depth: 100,
      height: 20,
      size: 100,
      rotation: 0,
      color: "#cc8844",
      bentTubeProfile: "uChannel",
      bentTubeSize: 16,
      bentTubeWall: 2,
      bentTubeSegments: [{ length: 100, bendAngle: 0, bendRadius: 0, roll: 0 }],
    } as WorkplaneShape);

    // 1. Unlocked lid + Remove on: dialog count follows tick (1 -> 2), both copied (lid still linked), both removed, 1 Undo restores both.
    const channel = makeChannel("chan-1");
    const lid = newUChannelLid(channel, 0.2);
    const createdWithRemove: HistoryProjectRequest[] = [];
    const { host } = await renderEditor({
      initialShapes: [channel, lid],
      initialSelectedIds: ["chan-1"],
      onCreateProjectFromState: async (req: HistoryProjectRequest) => {
        createdWithRemove.push(req);
        req.onCreated?.({ id: "p-chan", name: "Channel and lid" });
        return t("notice.createdFromSelection", { name: "Channel and lid" });
      },
    });

    await act(async () => {
      host.querySelector<HTMLButtonElement>(".toolbar-title-new")!.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    expect(dialog.textContent).toContain(tPlural(1, "newFromSelection.countOne", "newFromSelection.count"));
    await act(async () => {
      dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-open"]')!.click();
      dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!.click();
    });
    expect(dialog.textContent).toContain(tPlural(2, "newFromSelection.countOne", "newFromSelection.count"));
    await act(async () => {
      dialog.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(createdWithRemove[0].shapes.map((s) => s.id)).toEqual(["chan-1", lid.id]);
    expect(createdWithRemove[0].shapes[1].bentTubeLid).toEqual({ of: "chan-1", play: 0.2 });
    expect(latestViewportProps.shapes).toEqual([]);
    expect(host.querySelector(".editor-status")?.textContent).toContain(tPlural(2, "newFromSelection.removedOne", "newFromSelection.removed"));

    // Single Undo brings both channel and lid back.
    await act(async () => {
      host.querySelector<HTMLButtonElement>('[data-layerling-tool="undo"]')!.click();
    });
    expect(latestViewportProps.shapes?.map((s) => s.id)).toEqual(["chan-1", lid.id]);

    // 2. Remove off: only the selected channel is copied, no lid pulled in, scene unchanged.
    const createdCopyOnly: HistoryProjectRequest[] = [];
    const { host: hostCopy } = await renderEditor({
      initialShapes: [channel, lid],
      initialSelectedIds: ["chan-1"],
      onCreateProjectFromState: async (req: HistoryProjectRequest) => {
        createdCopyOnly.push(req);
        req.onCreated?.({ id: "p-copy", name: "Channel only" });
        return t("notice.createdFromSelection", { name: "Channel only" });
      },
    });
    await act(async () => {
      hostCopy.querySelector<HTMLButtonElement>(".toolbar-title-new")!.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    const dialogCopy = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    await act(async () => {
      dialogCopy.querySelector<HTMLInputElement>('[data-testid="new-from-selection-open"]')!.click();
    });
    await act(async () => {
      dialogCopy.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(createdCopyOnly[0].shapes.map((s) => s.id)).toEqual(["chan-1"]);
    expect(latestViewportProps.shapes?.map((s) => s.id)).toEqual(["chan-1", lid.id]);

    // 3. Locked lid + Remove on: dialog count stays 1, only channel copied and removed, locked lid stays.
    const lockedLid = { ...lid, locked: true };
    const createdLocked: HistoryProjectRequest[] = [];
    const { host: hostLocked } = await renderEditor({
      initialShapes: [channel, lockedLid],
      initialSelectedIds: ["chan-1"],
      onCreateProjectFromState: async (req: HistoryProjectRequest) => {
        createdLocked.push(req);
        req.onCreated?.({ id: "p-locked-lid", name: "Channel without locked lid" });
        return t("notice.createdFromSelection", { name: "Channel without locked lid" });
      },
    });
    await act(async () => {
      hostLocked.querySelector<HTMLButtonElement>(".toolbar-title-new")!.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    const dialogLocked = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    await act(async () => {
      dialogLocked.querySelector<HTMLInputElement>('[data-testid="new-from-selection-open"]')!.click();
      dialogLocked.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!.click();
    });
    expect(dialogLocked.textContent).toContain(tPlural(1, "newFromSelection.countOne", "newFromSelection.count"));
    await act(async () => {
      dialogLocked.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(createdLocked[0].shapes.map((s) => s.id)).toEqual(["chan-1"]);
    expect(latestViewportProps.shapes?.map((s) => s.id)).toEqual([lockedLid.id]);
    expect(hostLocked.querySelector(".editor-status")?.textContent).toContain(tPlural(1, "newFromSelection.removedOne", "newFromSelection.removed"));

    // 4. Channel changes while saving -> both channel and its lid stay in the original design.
    let finishRace!: () => void;
    const { host: hostRace } = await renderEditor({
      initialShapes: [channel, lid],
      initialSelectedIds: ["chan-1"],
      onCreateProjectFromState: (req: HistoryProjectRequest) => new Promise<string>((resolve) => {
        finishRace = () => {
          req.onCreated?.({ id: "p-chan-race", name: "Channel race" });
          resolve(t("notice.createdFromSelection", { name: "Channel race" }));
        };
      }),
    });
    await act(async () => {
      hostRace.querySelector<HTMLButtonElement>(".toolbar-title-new")!.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    const dialogRace = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    await act(async () => {
      dialogRace.querySelector<HTMLInputElement>('[data-testid="new-from-selection-open"]')!.click();
      dialogRace.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!.click();
    });
    await act(async () => {
      dialogRace.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await Promise.resolve();
    });
    await act(async () => {
      latestViewportProps.onSelectShape?.(["chan-1"], "replace");
    });
    await act(async () => {
      latestViewportProps.onSelectionColor?.("#00ff00");
    });
    await act(async () => {
      finishRace();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(latestViewportProps.shapes?.map((s) => s.id)).toEqual(["chan-1", lid.id]);
    expect(hostRace.querySelector(".editor-status")?.textContent).toContain(tPlural(2, "newFromSelection.keptChangedOne", "newFromSelection.keptChanged"));
  });

  it("disables Remove while a group is open for editing but still allows copying without removing", async () => {
    const boxes = await makeBoxes(2);
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const group = canonicalizeShape({
      id: "grp-open",
      kind: "box",
      name: "BracketGroup",
      x: 15,
      z: 0,
      elevation: 0,
      width: 50,
      depth: 20,
      height: 20,
      size: 50,
      rotation: 0,
      color: "#cc8844",
      groupOperation: "bundle",
      groupedShapes: boxes,
    } as WorkplaneShape);
    const createdRequests: HistoryProjectRequest[] = [];
    const { host } = await renderEditor({
      initialShapes: [group],
      initialSelectedIds: ["grp-open"],
      onCreateProjectFromState: async (req: HistoryProjectRequest) => {
        createdRequests.push(req);
        req.onCreated?.({ id: "p-part", name: "Group part" });
        return t("notice.createdFromSelection", { name: "Group part" });
      },
    });

    // Press E to open the group for editing
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "e", bubbles: true }));
    });
    expect(host.querySelector(".open-group-banner")).not.toBeNull();

    // Open dialog via Shift+click on plus button
    await act(async () => {
      host.querySelector<HTMLButtonElement>(".toolbar-title-new")!.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    const removeTick = dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!;
    expect(removeTick.disabled).toBe(true);
    expect(dialog.textContent).toContain("BracketGroup");

    // Untick Open and submit: copying the selected parts still succeeds without removing them
    await act(async () => {
      dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-open"]')!.click();
    });
    await act(async () => {
      dialog.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(createdRequests).toHaveLength(1);
    expect(latestViewportProps.shapes?.length).toBe(2);
  });

  it("keeps a body that changed while saving and reports it in the status notice", async () => {
    const boxes = await makeBoxes(3);
    let finishCreate!: () => void;
    const { host } = await renderEditor({
      initialShapes: boxes,
      initialSelectedIds: ["box-1", "box-2"],
      onCreateProjectFromState: (req: HistoryProjectRequest) => new Promise<string>((resolve) => {
        finishCreate = () => {
          req.onCreated?.({ id: "p-race", name: "Race" });
          resolve(t("notice.createdFromSelection", { name: "Race" }));
        };
      }),
    });

    await act(async () => {
      host.querySelector<HTMLButtonElement>(".toolbar-title-new")!.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    await act(async () => {
      dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-open"]')!.click();
      dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!.click();
    });
    await act(async () => {
      dialog.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await Promise.resolve();
    });

    // While saving is in flight, select box-1 and change its color (e.g. concurrent edit / MCP)!
    await act(async () => {
      latestViewportProps.onSelectShape?.(["box-1"], "replace");
    });
    await act(async () => {
      latestViewportProps.onSelectionColor?.("#00ff00");
    });

    await act(async () => {
      finishCreate();
      await Promise.resolve();
      await Promise.resolve();
    });

    // box-2 was untouched -> removed; box-1 changed while saving -> kept; box-3 was never copied -> kept.
    expect(latestViewportProps.shapes?.map((s) => s.id)).toEqual(["box-1", "box-3"]);
    const statusText = host.querySelector(".editor-status")?.textContent ?? "";
    expect(statusText).toContain(tPlural(1, "newFromSelection.removedOne", "newFromSelection.removed"));
    expect(statusText).toContain(tPlural(1, "newFromSelection.keptChangedOne", "newFromSelection.keptChanged"));
  });

  it("Shift+click on FocusModeBar plus button opens dialog with Open ticked", async () => {
    const boxes = await makeBoxes(1);
    const { host } = await renderEditor({
      initialShapes: boxes,
      initialSelectedIds: ["box-1"],
    });
    // Enter focus mode
    await act(async () => {
      host.querySelector<HTMLButtonElement>('[data-layerling-tool="focus-mode"]')!.click();
    });
    const focusPlus = host.querySelector<HTMLButtonElement>(".focus-mode-bar .editor-new-design-control")!;
    expect(focusPlus).not.toBeNull();
    await act(async () => {
      focusPlus.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
    });
    const dialog = document.body.querySelector<HTMLElement>('[data-testid="new-from-selection-dialog"]')!;
    expect(dialog).not.toBeNull();
    expect(dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-open"]')!.checked).toBe(true);
    expect(dialog.querySelector<HTMLInputElement>('[data-testid="new-from-selection-remove"]')!.checked).toBe(false);
  });
});
