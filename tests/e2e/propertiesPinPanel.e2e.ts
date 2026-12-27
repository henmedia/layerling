// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { PROPERTIES_PINNED_STORAGE_KEY } from "@/lib/propertiesPin";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #3114: real LayerlingEditor with its real WorkplaneViewport (only WebGLRenderer mocked,
 * following tests/unit/rotationTickClick3070.test.ts). Verifies that a real pointerdown/pointerup on
 * empty space keeps the selection when pinned and clears it once unpinned.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
const VIEW = { width: 1200, height: 800 };

vi.mock("three", async (original) => {
  const three = await original<typeof import("three")>();
  class WebGLRenderer {
    domElement = document.createElement("canvas");
    constructor() {
      const own: Record<string, unknown> = {
        domElement: this.domElement,
        shadowMap: {},
        info: { render: {}, memory: {}, programs: [] },
        capabilities: { getMaxAnisotropy: () => 1, maxTextureSize: 4096 },
        getPixelRatio: () => 1,
        getSize: (at: { set: (x: number, y: number) => unknown }) => at.set(VIEW.width, VIEW.height),
        getDrawingBufferSize: (at: { set: (x: number, y: number) => unknown }) => at.set(VIEW.width, VIEW.height),
        getRenderTarget: () => null,
        getContext: () => ({ getExtension: () => null, isContextLost: () => false, getParameter: () => 0, getContextAttributes: () => ({}) }),
      };
      return new Proxy(this, {
        get: (_target, key) => (key in own ? own[key as string] : () => undefined),
        set: (_target, key, value) => { own[key as string] = value; return true; },
      });
    }
  }
  return { ...three, WebGLRenderer };
});

const seen = vi.hoisted(() => ({ view: null as { selectedIds: string[] } | null }));
vi.mock("@/components/WorkplaneViewport", async (original) => {
  const real = await original<typeof import("@/components/WorkplaneViewport")>();
  return {
    ...real,
    WorkplaneViewport: (props: Parameters<typeof real.WorkplaneViewport>[0]) => {
      seen.view = props;
      return createElement(real.WorkplaneViewport, props);
    },
  };
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;
vi.setConfig({ testTimeout: 60000 });
beforeAll(async () => { await import("@/components/LayerlingEditor"); }, 240000);

beforeEach(() => {
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.hasPointerCapture ??= () => false;
  window.matchMedia ??= ((media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: VIEW.width, bottom: VIEW.height, ...VIEW, toJSON() {} } as DOMRect);
  for (const [key, value] of [["clientWidth", VIEW.width], ["clientHeight", VIEW.height], ["offsetWidth", VIEW.width], ["offsetHeight", VIEW.height]] as const) {
    Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get: () => value });
  }
  window.localStorage.removeItem(PROPERTIES_PINNED_STORAGE_KEY);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  container?.remove();
  container = null;
  window.localStorage.removeItem(PROPERTIES_PINNED_STORAGE_KEY);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const wait = (ms = 60) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });

async function openEditor(parts: Partial<WorkplaneShape>[]) {
  const { LayerlingEditor } = await import("@/components/LayerlingEditor");
  const { canonicalizeShape } = await import("@/lib/workplaneShapes");
  const { editorHistoryEntry } = await import("@/lib/editorHistory");
  vi.stubGlobal("fetch", async () => { throw new Error("offline"); });
  const made = parts.map((more, index) => canonicalizeShape({
    id: `part${index}`,
    kind: "box",
    name: `Box ${index + 1}`,
    color: "#ff8800",
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 30,
    height: 20,
    rotation: 0,
    ...more,
  } as WorkplaneShape));
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(createElement(LayerlingEditor, {
    projectId: "p1",
    projectName: "PinTest",
    projectRevision: 1,
    initialShapes: made,
    initialHistory: [editorHistoryEntry(made, [], [], horizontalPlacementWorkplane())],
    initialHistoryIndex: 0,
    initialWorkspace: { ...DEFAULT_WORKPLANE_WORKSPACE },
    initialAttachments: [],
    initialAssets: [],
    onHome: () => {},
    onProjectShapesChange: () => {},
  } as never)));
  await wait();
  await act(async () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "a", code: "KeyA", ctrlKey: true, bubbles: true, cancelable: true }));
  });
  await wait(150);
}

async function clickEmptySpaceOnViewport() {
  const host = container!.querySelector<HTMLDivElement>(".three-workplane-host");
  expect(host).not.toBeNull();
  const init: PointerEventInit = {
    bubbles: true,
    cancelable: true,
    button: 0,
    buttons: 1,
    isPrimary: true,
    pointerId: 1,
    pointerType: "mouse",
    clientX: 20,
    clientY: 20,
  };
  await act(async () => { host!.dispatchEvent(new PointerEvent("pointerdown", init)); });
  await act(async () => { host!.dispatchEvent(new PointerEvent("pointerup", { ...init, buttons: 0 })); });
  await wait();
}

describe("Properties panel pin in the real editor and viewport (Discussion #3114)", () => {
  it("keeps the selection on empty-space press and release when pinned, leaves it on unpin, and clears it on the next empty-space click", async () => {
    await openEditor([{ id: "body-a", name: "Box A" }]);

    const pinBtn = () => container!.querySelector<HTMLButtonElement>('[data-testid="inspector-pin-button"]');
    const inspector = () => container!.querySelector<HTMLElement>(".shape-inspector");

    // Selected body opens ShapeInspector with pin off by default
    expect(seen.view?.selectedIds).toEqual(["body-a"]);
    expect(inspector()).not.toBeNull();
    expect(pinBtn()?.getAttribute("aria-pressed")).toBe("false");

    // Pin on -> real pointerdown + pointerup on empty space keeps selection and shows status notice
    await act(async () => { pinBtn()!.click(); });
    await wait();
    expect(pinBtn()?.getAttribute("aria-pressed")).toBe("true");
    expect(window.localStorage.getItem(PROPERTIES_PINNED_STORAGE_KEY)).toBe("true");

    await clickEmptySpaceOnViewport();
    expect(seen.view?.selectedIds).toEqual(["body-a"]);
    expect(inspector()).not.toBeNull();
    expect(container!.textContent).toContain(t("status.propertiesPinnedKept"));

    // Escape clears the selection even while pinned
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
    });
    await wait();
    expect(seen.view?.selectedIds).toEqual([]);
    expect(inspector()).toBeNull();

    // Reload keeps the pin on; re-select via Ctrl+A
    await act(async () => root?.unmount());
    root = null;
    container?.remove();
    container = null;
    await openEditor([{ id: "body-a", name: "Box A" }]);
    expect(pinBtn()?.getAttribute("aria-pressed")).toBe("true");

    // Unpinning leaves the selection as it is; only the next empty-space click clears it
    await act(async () => { pinBtn()!.click(); });
    await wait();
    expect(pinBtn()?.getAttribute("aria-pressed")).toBe("false");
    expect(window.localStorage.getItem(PROPERTIES_PINNED_STORAGE_KEY)).toBe("false");
    expect(seen.view?.selectedIds).toEqual(["body-a"]);
    expect(inspector()).not.toBeNull();

    await clickEmptySpaceOnViewport();
    expect(seen.view?.selectedIds).toEqual([]);
    expect(inspector()).toBeNull();
  });
});
