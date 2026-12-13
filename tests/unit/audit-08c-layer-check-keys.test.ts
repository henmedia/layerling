// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LAYER_VIEW_DEFAULTS, LayerCheckPanel, type LayerCheckToolState } from "@/components/workplane/LayerCheckPanel";
import { DEFAULT_LAYER_CHECK_OPTIONS } from "@/lib/layerCheck";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mountPanel(onView: ReturnType<typeof vi.fn>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const state: LayerCheckToolState = {
    settings: { ...DEFAULT_LAYER_CHECK_OPTIONS },
    result: {
      layerHeight: 0.2,
      coarsened: false,
      layers: Array.from({ length: 20 }, (_, i) => ({
        number: i + 1,
        bottom: i * 0.2,
        top: (i + 1) * 0.2,
        islands: 1,
        areaMm2: 100,
      })),
      findings: [],
      unchecked: [],
    },
    running: false,
    progress: 1,
    stopped: false,
    error: null,
    checked: null,
    scopeIds: null,
    activeId: null,
    request: 0,
    filterKind: "",
    filterPart: "",
    view: {
      ...LAYER_VIEW_DEFAULTS,
      open: true,
      mode: "range",
      layer: 10,
      from: 5,
      playing: false,
    },
  };
  act(() => root.render(createElement(LayerCheckPanel, {
    scope: "Box",
    state,
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    stale: false,
    onChange: () => {},
    onCheck: () => {},
    onStop: () => {},
    onFinding: () => {},
    onStep: () => {},
    onAction: () => {},
    onFilter: () => {},
    onView,
    onClose: () => {},
  })));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

describe("LayerCheckPanel layer view keyboard shortcuts", () => {
  it("does not hijack ArrowUp/Space when the speed select, range-from slider, ghost checkbox or a button has focus", () => {
    const onView = vi.fn();
    const host = mountPanel(onView);
    const select = host.querySelector<HTMLSelectElement>(".layer-view select")!;
    const rangeInput = host.querySelector<HTMLInputElement>(".layer-view-from input[type=range]")!;
    const checkbox = host.querySelector<HTMLInputElement>(".layer-view input[type=checkbox]")!;
    const radioButton = host.querySelector<HTMLButtonElement>('.layer-view button[role="radio"]')!;

    expect(select).toBeTruthy();
    expect(rangeInput).toBeTruthy();
    expect(checkbox).toBeTruthy();
    expect(radioButton).toBeTruthy();

    act(() => {
      select.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
      rangeInput.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }));
      checkbox.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
      radioButton.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
    });
    expect(onView).not.toHaveBeenCalled();
  });

  it("still steps layers and toggles playback when the layer slider track has focus", () => {
    const onView = vi.fn();
    const host = mountPanel(onView);
    const track = host.querySelector<HTMLElement>(".layer-view-track")!;
    expect(track).toBeTruthy();

    act(() => {
      track.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
      track.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }));
    });
    expect(onView).toHaveBeenNthCalledWith(1, { layer: 11, playing: false });
    expect(onView).toHaveBeenNthCalledWith(2, { playing: true });
  });
});
