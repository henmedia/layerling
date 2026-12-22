// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SecondaryToolbar } from "@/components/workplane/SecondaryToolbar";
import { escapeWasHandled } from "@/lib/escapeHandled";
import type { ViewMode } from "@/lib/viewMode";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
});

function toolbarProps(overrides: Record<string, unknown> = {}) {
  const noop = vi.fn();
  return {
    toolbarMode: "sketch" as const,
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
    hasSelection: false,
    selectionFacts: { count: 0, locked: false, hasGroup: false, isMesh: false, loftable: false },
    hiddenShapeCount: 0,
    selectionHidden: false,
    mirrorMode: false,
    canSplit: false,
    splitMode: false,
    sketchActive: true,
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
    viewMode: null as ViewMode | null,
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

describe("Audit gp31-02: SecondaryToolbar closes hidden menus on entering preview/presentation", () => {
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    window.localStorage.clear();
  });

  function mount(overrides: Record<string, unknown> = {}) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const render = (extra: Record<string, unknown> = {}) =>
      act(() => root.render(h(SecondaryToolbar, toolbarProps({ ...overrides, ...extra }) as never)));
    render();
    cleanup = () => {
      act(() => root.unmount());
      host.remove();
    };
    return { host, render };
  }

  it("closes unpinned sketch shapes menu and SVG dropdown when entering preview so Escape is not eaten", () => {
    const { host, render } = mount();

    // Open unpinned Sketch Shapes menu.
    const trigger = host.querySelector<HTMLButtonElement>(".sketch-shapes-section .shape-menu-trigger")!;
    act(() => trigger.click());
    expect(host.querySelector(".sketch-shape-menu-dropdown")).not.toBeNull();

    // Enter preview -> hidden menu closes and does not swallow Escape.
    render({ viewMode: "preview" });
    expect(host.querySelector(".sketch-shape-menu-dropdown")).toBeNull();
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { document.dispatchEvent(esc); });
    expect(escapeWasHandled(esc)).toBe(false);

    // Leave preview, open SVG dropdown, then enter preview -> dropdown closes too.
    render({ viewMode: null });
    const svgBtn = host.querySelector<HTMLButtonElement>('[data-layerling-tool="sketch-import-svg"]')!;
    act(() => svgBtn.click());
    expect(host.querySelector(".visibility-dropdown")).not.toBeNull();

    render({ viewMode: "preview" });
    expect(host.querySelector(".visibility-dropdown")).toBeNull();
    const esc2 = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { document.dispatchEvent(esc2); });
    expect(escapeWasHandled(esc2)).toBe(false);
  });

  it("closes portaled FavoriteContextMenu when entering presentation in 3D mode", () => {
    const { host, render } = mount({ toolbarMode: "geometry", sketchActive: false });
    const favBtn = host.querySelector<HTMLElement>("[data-favorite-id]")!;
    act(() => {
      favBtn.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }));
    });
    expect(document.querySelector(".favorite-context-menu")).not.toBeNull();

    render({ viewMode: "presentation" });
    expect(document.querySelector(".favorite-context-menu")).toBeNull();
  });

  it("still closes sketch shapes menu with Escape in normal mode and keeps a pinned shapes panel pinned across preview", () => {
    window.localStorage.setItem("layerling.sketch.shapeMenuPinned", "true");
    const { host, render } = mount();

    const trigger = host.querySelector<HTMLButtonElement>(".sketch-shapes-section .shape-menu-trigger")!;
    act(() => trigger.click());
    expect(host.querySelector(".sketch-shape-menu-dropdown")).not.toBeNull();

    // Pinned panel survives preview and returns when leaving preview.
    render({ viewMode: "preview" });
    render({ viewMode: null });
    expect(host.querySelector(".sketch-shape-menu-dropdown")).not.toBeNull();

    // Unpinned panel closes on Escape in normal mode as before.
    window.localStorage.setItem("layerling.sketch.shapeMenuPinned", "false");
    const { host: host2 } = mount();
    const trigger2 = host2.querySelector<HTMLButtonElement>(".sketch-shapes-section .shape-menu-trigger")!;
    act(() => trigger2.click());
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { document.dispatchEvent(esc); });
    expect(escapeWasHandled(esc)).toBe(true);
    expect(host2.querySelector(".sketch-shape-menu-dropdown")).toBeNull();
  });
});
