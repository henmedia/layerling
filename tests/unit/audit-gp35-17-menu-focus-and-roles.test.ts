// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { FavoriteContextMenu } from "@/components/workplane/FavoritesBar";
import { SecondaryToolbar } from "@/components/workplane/SecondaryToolbar";
import { escapeWasHandled } from "@/lib/escapeHandled";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  document.body.innerHTML = "";
  window.localStorage.clear();
});

function mount(element: ReturnType<typeof h>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(element));
  return host;
}

const keydown = (target: EventTarget, key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  act(() => { target.dispatchEvent(event); });
  return event;
};

function toolbarProps(overrides: Record<string, unknown> = {}) {
  const noop = vi.fn();
  return {
    toolbarMode: "geometry" as const,
    projectName: "Test",
    onToolbarModeChange: noop,
    outlinerOpen: false,
    onToggleOutliner: noop,
    alignMode: false,
    canAlign: false,
    canModifySelection: false,
    canEdgeModify: false,
    canOffset: false,
    edgeModifierKind: null,
    canGroup: false,
    canIntersect: false,
    canHull: false,
    canCookieCutter: false,
    canFlexi: false,
    flexiActive: false,
    canLid: false,
    lidActive: false,
    moldActive: false,
    canCableChannel: false,
    cableChannelActive: false,
    canLoftSketches: false,
    canRedo: false,
    canUngroup: false,
    canUndo: false,
    canHistoryView: false,
    historyViewActive: false,
    onHistoryView: noop,
    hasClipboard: false,
    hasSelection: true,
    selectionFacts: { count: 1, locked: false, hasGroup: false, isMesh: false, loftable: false },
    hiddenShapeCount: 1,
    selectionHidden: false,
    mirrorMode: false,
    canSplit: false,
    splitMode: false,
    sketchActive: false,
    sketchOperation: "extrude" as const,
    sketchTool: "select" as const,
    sketchCanUndo: false,
    sketchCanRedo: false,
    sketchHasSelection: false,
    sketchHasClipboard: false,
    canEditSketch: false,
    onStartSketch: noop,
    onEditSketch: noop,
    onSketchTool: noop,
    onSketchPrimitive: noop,
    sketchShapeOptions: { sides: 6, innerPercent: 50 },
    onSketchShapeOptions: noop,
    onSketchImage: noop,
    onSketchImportSvg: noop,
    onSketchCopy: noop,
    onSketchPaste: noop,
    onSketchDuplicate: noop,
    onSketchDelete: noop,
    onSketchUndo: noop,
    onSketchRedo: noop,
    onSketchFinish: noop,
    onSketchCancel: noop,
    viewMode: null,
    onViewModeChange: noop,
    onAlign: noop,
    onChamfer: noop,
    onCopy: noop,
    onDelete: noop,
    onDuplicate: noop,
    onCenterOnWorkplane: noop,
    onDropToWorkplane: noop,
    onLayFlat: noop,
    layFlatActive: false,
    onMateFaces: noop,
    mateFacesActive: false,
    onHolePattern: noop,
    holePatternActive: false,
    onThreadInsert: noop,
    threadInsertActive: false,
    onMagnetPocket: noop,
    canHolePattern: false,
    onFaceTool: noop,
    faceToolActive: false,
    onSupportRib: noop,
    supportRibActive: false,
    onStencilBridges: noop,
    stencilBridgesActive: false,
    canStencilBridges: false,
    canFaceTool: false,
    onGroup: noop,
    onBundle: noop,
    onIntersect: noop,
    onHull: noop,
    onCookieCutter: noop,
    onFlexi: noop,
    onLid: noop,
    onMold: noop,
    onCableChannel: noop,
    onLoftSketches: noop,
    intersectPreviewActive: false,
    onClearanceCheck: noop,
    clearanceActive: false,
    canCheckClearance: false,
    onPrintCheck: noop,
    printCheckActive: false,
    onLayerCheck: noop,
    layerCheckActive: false,
    onFillet: noop,
    onHollow: noop,
    hollowActive: false,
    onOffset: noop,
    offsetActive: false,
    onCutOut: noop,
    canCutOut: false,
    cutOutActive: false,
    onPunch: noop,
    punchActive: false,
    onDeleteFace: noop,
    deleteFaceActive: false,
    canSimplify: false,
    onSimplify: noop,
    simplifyActive: false,
    canMakeExact: false,
    onMakeExact: noop,
    makeExactBusy: false,
    canSurfaceTexture: false,
    onSurfaceTextureTool: noop,
    surfaceTextureActive: false,
    canPaint: false,
    onPaint: noop,
    paintActive: false,
    onMirror: noop,
    onRotationPivot: noop,
    rotationPivotActive: false,
    onArray: noop,
    arrayActive: false,
    onScalePercent: noop,
    onCarryOntoFace: noop,
    scalePercentActive: false,
    onSplit: noop,
    onPaste: noop,
    onRedo: noop,
    onSnap: noop,
    onShowHidden: noop,
    onHideOthers: noop,
    onInvertSelection: noop,
    onSelectSameColor: noop,
    onKeepSelection: noop,
    onNewListFolder: noop,
    selectionSetNames: [],
    onSelectSet: noop,
    onToggleHidden: noop,
    onUngroup: noop,
    onUngroupAll: noop,
    canUngroupAll: false,
    onUndo: noop,
    onTopPanel: noop,
    onAddShape: noop,
    onShortcuts: noop,
    onInteractiveHelp: noop,
    interactiveHelpActive: false,
    onGuide: noop,
    noteMode: false,
    notesVisible: true,
    noteCount: 0,
    attachmentCount: 0,
    onNoteTool: noop,
    onToggleNotes: noop,
    overhangsVisible: false,
    overhangAngle: 45,
    onToggleOverhangs: noop,
    shapeCustomizations: {},
    objects: [],
    onSelectObject: noop,
    ...overrides,
  };
}

describe("Audit gp35-17: ThemeSwitch, LanguageSwitch, FavoriteContextMenu focus return and roles", () => {
  it("ThemeSwitch exposes menuitemradio + aria-checked and returns focus to its trigger when a theme is picked", () => {
    const container = mount(h(ThemeSwitch));
    const trigger = container.querySelector<HTMLButtonElement>(".theme-switch-button")!;
    act(() => trigger.click());

    const items = Array.from(container.querySelectorAll<HTMLButtonElement>(".theme-dropdown-menu button"));
    expect(items.length).toBeGreaterThan(1);
    expect(items.every((item) => item.getAttribute("role") === "menuitemradio")).toBe(true);
    expect(items.filter((item) => item.getAttribute("aria-checked") === "true")).toHaveLength(1);

    items[1].focus();
    act(() => items[1].click());
    expect(container.querySelector(".theme-dropdown-menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("LanguageSwitch returns focus to its trigger on language pick and keeps focus inside menu when toggling Choose/Done", () => {
    const container = mount(h(LanguageSwitch));
    const trigger = container.querySelector<HTMLButtonElement>(".theme-switch-button")!;
    act(() => trigger.click());

    // Enter Choose languages mode: focus must stay inside the menu (not drop to document.body).
    const chooseBtn = container.querySelector<HTMLButtonElement>(".language-menu-footer button")!;
    chooseBtn.focus();
    act(() => chooseBtn.click());
    const menu = container.querySelector<HTMLElement>(".language-dropdown-menu")!;
    expect(menu.contains(document.activeElement)).toBe(true);

    // Leave Choose languages mode via Done: focus must stay inside the menu.
    const doneBtn = Array.from(menu.querySelectorAll<HTMLButtonElement>(".language-menu-footer button")).at(-1)!;
    doneBtn.focus();
    act(() => doneBtn.click());
    expect(menu.contains(document.activeElement)).toBe(true);

    // Pick a language: menu closes and focus returns to trigger button.
    const enItem = menu.querySelector<HTMLButtonElement>('button[lang="en"]')!;
    enItem.focus();
    act(() => enItem.click());
    expect(container.querySelector(".language-dropdown-menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("FavoriteContextMenu returns focus to opener when closed after choosing an item", () => {
    const opener = document.createElement("button");
    opener.textContent = "Box";
    document.body.appendChild(opener);
    opener.focus();

    let closed = false;
    mount(h(FavoriteContextMenu, {
      menu: { id: "box", label: "Box", x: 10, y: 10, inBar: false },
      favorites: { ids: [], floating: false, collapsed: false, columns: 0 },
      onClose: () => { closed = true; },
    }));

    const item = document.body.querySelector<HTMLButtonElement>('.favorite-context-menu [role="menuitem"]')!;
    expect(document.activeElement).toBe(item);
    act(() => item.click());
    expect(closed).toBe(true);
    act(() => root!.render(null));
    expect(document.activeElement).toBe(opener);
  });
});

describe("Audit gp35-17: SecondaryToolbar visibility and sketch SVG menus keyboard navigation and focus return", () => {
  it("visibility dropdown navigates with ArrowDown/End/Home and returns focus to trigger on Escape", () => {
    const container = mount(h(SecondaryToolbar, toolbarProps() as never));
    const trigger = container.querySelector<HTMLButtonElement>(".visibility-menu-trigger")!;
    trigger.focus();
    act(() => trigger.click());

    const menu = container.querySelector<HTMLElement>(".visibility-dropdown")!;
    expect(menu).not.toBeNull();
    const items = Array.from(menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled), [role="menuitemcheckbox"]:not(:disabled)'));
    expect(items.length).toBeGreaterThan(1);

    keydown(trigger, "ArrowDown");
    expect(document.activeElement).toBe(items[0]);
    keydown(items[0], "ArrowDown");
    expect(document.activeElement).toBe(items[1]);
    keydown(items[1], "End");
    expect(document.activeElement).toBe(items[items.length - 1]);

    const esc = keydown(document.activeElement!, "Escape");
    expect(escapeWasHandled(esc)).toBe(true);
    expect(esc.defaultPrevented).toBe(true);
    expect(container.querySelector(".visibility-dropdown")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("sketch import SVG dropdown navigates with ArrowDown and returns focus to trigger on Escape", () => {
    const container = mount(h(SecondaryToolbar, toolbarProps({ toolbarMode: "sketch", sketchActive: true }) as never));
    const trigger = container.querySelector<HTMLButtonElement>('[data-layerling-tool="sketch-import-svg"]')!;
    trigger.focus();
    act(() => trigger.click());

    const menu = container.querySelector<HTMLElement>(".visibility-dropdown")!;
    expect(menu).not.toBeNull();
    const items = Array.from(menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled), [role="menuitemcheckbox"]:not(:disabled)'));
    expect(items.length).toBe(2);

    keydown(trigger, "ArrowDown");
    expect(document.activeElement).toBe(items[0]);
    keydown(items[0], "ArrowDown");
    expect(document.activeElement).toBe(items[1]);

    const esc = keydown(items[1], "Escape");
    expect(escapeWasHandled(esc)).toBe(true);
    expect(esc.defaultPrevented).toBe(true);
    expect(container.querySelector(".visibility-dropdown")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
