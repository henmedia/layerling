// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { FocusModeBar } from "@/components/workplane/FocusModeBar";
import { HISTORY_VIEW_COMMANDS, SecondaryToolbar } from "@/components/workplane/SecondaryToolbar";
import { COMMAND_SHORTCUTS } from "@/lib/commandKeywords";
import { lookupHelp, resolveHelpTarget } from "@/lib/guideHelp";
import { guidePrepare, type GuideSearchEntry } from "@/lib/guideSearchCore";
import { setLanguage, t } from "@/lib/i18n";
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
  setLanguage("en");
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

function minimalToolbarProps(overrides: Partial<Parameters<typeof SecondaryToolbar>[0]> = {}): Parameters<typeof SecondaryToolbar>[0] {
  const noop = () => {};
  const base: Record<string, unknown> = {
    toolbarMode: "geometry",
    projectName: "Bracket",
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

describe("Create new 3D design button & command (#3185)", () => {
  it("renders the plus button beside Home in the title row and FocusModeBar, not in the ribbon, with no keyboard shortcut", () => {
    const onNewDesign = vi.fn();
    const { host } = mountNode(createElement(SecondaryToolbar, minimalToolbarProps({ onNewDesign, focusMode: true })));

    const titleRow = host.querySelector<HTMLElement>(".toolbar-title-row")!;
    const ribbon = host.querySelector<HTMLElement>(".toolbar-mode-content")!;
    const homeBtn = titleRow.querySelector<HTMLButtonElement>(".toolbar-title-home")!;
    const newBtn = titleRow.querySelector<HTMLButtonElement>(".toolbar-title-new")!;

    expect(homeBtn).not.toBeNull();
    expect(newBtn).not.toBeNull();
    expect(homeBtn.nextElementSibling).toBe(newBtn);
    expect(newBtn.getAttribute("aria-label")).toBe(t("dashboard.createDesign"));
    expect(newBtn.getAttribute("title")).toBe(t("dashboard.createDesign"));
    expect(newBtn.disabled).toBe(false);
    expect(ribbon.querySelector(".toolbar-title-new, .editor-new-design-control")).toBeNull();
    expect(COMMAND_SHORTCUTS["new-design"]).toBeUndefined();

    // Focus mode bar carries the same button right beside Home.
    const focusBar = host.querySelector<HTMLElement>(".focus-mode-bar")!;
    const focusHome = focusBar.querySelector<HTMLButtonElement>(".editor-home-control")!;
    const focusNew = focusBar.querySelector<HTMLButtonElement>(".editor-new-design-control")!;
    expect(focusHome).not.toBeNull();
    expect(focusNew).not.toBeNull();
    expect(focusHome.nextElementSibling).toBe(focusNew);
    expect(focusNew.getAttribute("aria-label")).toBe(t("dashboard.createDesign"));
    expect(focusNew.disabled).toBe(false);

    // Clicking either invokes onNewDesign.
    act(() => newBtn.click());
    act(() => focusNew.click());
    expect(onNewDesign).toHaveBeenCalledTimes(2);
  });

  it("exposes the command in the command palette (enabled in 3D and history view, disabled in sketch mode)", async () => {
    const onNewDesign = vi.fn();
    expect(HISTORY_VIEW_COMMANDS.has("new-design")).toBe(true);

    // 3D mode & History view: button and command both stay enabled like Home.
    const { host: host3d } = mountNode(createElement(SecondaryToolbar, minimalToolbarProps({ onNewDesign, historyViewActive: true })));
    const newBtn3d = host3d.querySelector<HTMLButtonElement>(".toolbar-title-new")!;
    expect(newBtn3d.disabled).toBe(false);

    const searchBtn = host3d.querySelector<HTMLButtonElement>('[data-layerling-tool="command-search"]')!;
    act(() => searchBtn.click());
    const input = document.querySelector<HTMLInputElement>(".command-palette input")!;
    expect(input).not.toBeNull();
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, "Create new 3D design");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const commandItem = [...document.querySelectorAll<HTMLElement>(".command-palette-item")].find((el) => el.textContent?.includes(t("dashboard.createDesign")));
    expect(commandItem).toBeDefined();
    expect(commandItem!.getAttribute("aria-disabled")).toBe("false");
    await act(async () => {
      commandItem!.click();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(onNewDesign).toHaveBeenCalledTimes(1);

    // Sketch mode: button and command are disabled, matching Home.
    const { host: hostSketch } = mountNode(createElement(SecondaryToolbar, minimalToolbarProps({ toolbarMode: "sketch", sketchActive: true, onNewDesign, focusMode: true })));
    expect(hostSketch.querySelector<HTMLButtonElement>(".toolbar-title-home")!.disabled).toBe(true);
    expect(hostSketch.querySelector<HTMLButtonElement>(".toolbar-title-new")!.disabled).toBe(true);
    expect(hostSketch.querySelector<HTMLButtonElement>(".focus-mode-bar .editor-new-design-control")!.disabled).toBe(true);

    const sketchSearchBtn = hostSketch.querySelector<HTMLButtonElement>('[data-layerling-tool="command-search"]')!;
    act(() => sketchSearchBtn.click());
    const sketchItem = [...document.querySelectorAll<HTMLElement>(".command-palette-item")].find((el) => el.textContent?.includes(t("dashboard.createDesign")));
    expect(sketchItem).toBeDefined();
    expect(sketchItem!.getAttribute("aria-disabled")).toBe("true");
    await act(async () => {
      sketchItem!.click();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(onNewDesign).toHaveBeenCalledTimes(1);
  });

  it("omits the button and command when onNewDesign is not provided", () => {
    const { host } = mountNode(createElement(SecondaryToolbar, minimalToolbarProps({ onNewDesign: undefined, focusMode: true })));
    expect(host.querySelector(".toolbar-title-new")).toBeNull();
    expect(host.querySelector(".editor-new-design-control")).toBeNull();

    const searchBtn = host.querySelector<HTMLButtonElement>('[data-layerling-tool="command-search"]')!;
    act(() => searchBtn.click());
    const commandItem = [...document.querySelectorAll<HTMLButtonElement>(".command-palette-item")].find((el) => el.textContent?.includes(t("dashboard.createDesign")));
    expect(commandItem).toBeUndefined();
  });

  it("works with Interactive Help lookup against the guide chapter", () => {
    const { host } = mountNode(createElement(FocusModeBar, {
      toolbarMode: "geometry",
      sketchDisabled: false,
      onSelectMode: () => {},
      onHome: () => {},
      homeDisabled: false,
      onNewDesign: () => {},
      newDesignDisabled: false,
      onSearch: () => {},
      onSettings: () => {},
      onLeave: () => {},
      showSearch: true,
    }));
    const button = host.querySelector<HTMLButtonElement>(".editor-new-design-control")!;
    const target = resolveHelpTarget(button);
    expect(target?.name).toBe(t("dashboard.createDesign"));

    // Always verify against the tracked guide source (works in CI even without pre-built public/guide).
    const chapter = readFileSync(path.resolve("docs/guide/en/12-files-and-saving.md"), "utf8");
    expect(chapter).toContain("{{ui:dashboard.createDesign}}");
    const expanded = chapter
      .replaceAll("{{ui:dashboard.createDesign}}", `“${t("dashboard.createDesign")}”`)
      .replaceAll("{{ui:editor.homeDashboard}}", `“${t("editor.homeDashboard")}”`);
    const synthetic: GuideSearchEntry[] = [{ c: "Files, saving and sharing", h: "Where your designs live", u: "/guide/files-and-saving.html#where-your-designs-live", t: expanded.slice(0, 1400) }];
    expect(lookupHelp(guidePrepare(synthetic), target!.name, "en").best?.entry.u).toContain("files-and-saving");

    // When the full guide search index is built locally, verify against it too.
    const indexPath = path.resolve("apps/web/public/guide/search-index.json");
    if (existsSync(indexPath)) {
      const entries = JSON.parse(readFileSync(indexPath, "utf8")) as GuideSearchEntry[];
      const result = lookupHelp(guidePrepare(entries), target!.name, "en");
      expect(result.best).not.toBeNull();
      // Chapter 12 tells of the button, and so does the sentence its help card shows, under "New design from selection".
      expect(result.best!.entry.u).toMatch(/files-and-saving|new-design-from-selection/);
    }
  });
});

describe("LayerlingEditor leaveForNewDesign behavior (#3185)", () => {
  async function renderEditor(props: Record<string, unknown> = {}) {
    const { LayerlingEditor } = await import("@/components/LayerlingEditor");
    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const { editorHistoryEntry } = await import("@/lib/editorHistory");
    const { horizontalPlacementWorkplane } = await import("@/lib/placementWorkplane");
    const shapes = (props.initialShapes as WorkplaneShape[] | undefined) ?? [];
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    cleanups.push(() => {
      root.unmount();
      host.remove();
    });
    await act(async () => {
      root.render(createElement(LayerlingEditor, {
        projectId: "p-1",
        projectName: "Design 1",
        projectRevision: 1,
        initialShapes: shapes,
        initialHistory: [editorHistoryEntry(shapes, [], [], horizontalPlacementWorkplane())],
        initialHistoryIndex: 0,
        initialAttachments: [],
        initialAssets: [],
        onHome: () => {},
        onNewDesign: () => {},
        onProjectShapesChange: () => {},
        ...props,
      } as never));
    });
    const makeBox = () => canonicalizeShape({
      id: "box-1", kind: "box", name: "Box", x: 0, z: 0, elevation: 0,
      width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844",
    } as WorkplaneShape);
    return { host, makeBox };
  }

  it("does not create a new design when the open design is empty and shows a status notice", async () => {
    const onNewDesign = vi.fn();
    const { host } = await renderEditor({ initialShapes: [], onNewDesign });
    const btn = host.querySelector<HTMLButtonElement>(".toolbar-title-new")!;
    expect(btn).not.toBeNull();

    await act(async () => {
      btn.click();
    });
    expect(onNewDesign).not.toHaveBeenCalled();
    expect(host.querySelector(".editor-status")?.textContent).toContain(t("status.designStillEmpty"));
  });

  it("saves shapes and flushes snapshot before calling onNewDesign, and deduplicates double-clicks", async () => {
    const events: string[] = [];
    let finishSnapshot!: (img: string) => void;
    window.layerlingCaptureCanvasAsync = () => new Promise<string>((resolve) => { finishSnapshot = resolve; });

    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const box = canonicalizeShape({
      id: "box-1", kind: "box", name: "Box", x: 0, z: 0, elevation: 0,
      width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844",
    } as WorkplaneShape);

    const onProjectSnapshot = vi.fn(() => { events.push("snapshot"); });
    const onNewDesign = vi.fn(() => { events.push("newDesign"); });

    const { host } = await renderEditor({
      initialShapes: [box],
      onProjectSnapshot,
      onNewDesign,
    });

    const btn = host.querySelector<HTMLButtonElement>(".toolbar-title-new")!;
    // Double-click while snapshot capture is in flight.
    await act(async () => {
      btn.click();
      btn.click();
    });
    expect(onNewDesign).not.toHaveBeenCalled();

    const validPng = "data:image/png;base64," + "A".repeat(120);
    await act(async () => {
      finishSnapshot(validPng);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onNewDesign).toHaveBeenCalledTimes(1);
    expect(events).toEqual(["snapshot", "newDesign"]);
  });

  it("lets Home win cleanly if clicked while a new-design leave is still saving", async () => {
    const resolvers: Array<(img: string) => void> = [];
    window.layerlingCaptureCanvasAsync = () => new Promise<string>((resolve) => { resolvers.push(resolve); });

    const { canonicalizeShape } = await import("@/lib/workplaneShapes");
    const box = canonicalizeShape({
      id: "box-1", kind: "box", name: "Box", x: 0, z: 0, elevation: 0,
      width: 20, depth: 20, height: 20, size: 20, rotation: 0, color: "#cc8844",
    } as WorkplaneShape);

    const onHome = vi.fn();
    const onNewDesign = vi.fn();
    const { host } = await renderEditor({ initialShapes: [box], onHome, onNewDesign, onProjectSnapshot: () => {} });

    const newBtn = host.querySelector<HTMLButtonElement>(".toolbar-title-new")!;
    const homeBtn = host.querySelector<HTMLButtonElement>(".toolbar-title-home")!;

    await act(async () => {
      newBtn.click();
      homeBtn.click();
    });

    const validPng = "data:image/png;base64," + "A".repeat(120);
    await act(async () => {
      resolvers.forEach((resolve) => resolve(validPng));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onNewDesign).not.toHaveBeenCalled();
    expect(onHome).toHaveBeenCalledTimes(1);
  });

  it("hides the button and command in embedded editors (embedHost or framed)", async () => {
    const { host: hostEmbed } = await renderEditor({
      embedHost: { name: "OrcaSlicer", accepts: ["stl", "3mf"] },
    });
    expect(hostEmbed.querySelector(".toolbar-title-new")).toBeNull();

    // Framed via window.parent !== window
    const originalParent = Object.getOwnPropertyDescriptor(window, "parent");
    Object.defineProperty(window, "parent", { configurable: true, get: () => ({}) });
    try {
      const { host: hostFramed } = await renderEditor({});
      expect(hostFramed.querySelector(".toolbar-title-new")).toBeNull();
    } finally {
      if (originalParent) Object.defineProperty(window, "parent", originalParent);
    }
  });
});
