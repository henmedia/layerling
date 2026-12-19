// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LayerCheckPanel, type LayerCheckToolState } from "@/components/workplane/LayerCheckPanel";
import { LAYER_CHECK_DEFAULTS, type LayerCheckResult } from "@/lib/layerCheck";
import { layerCheckWorkspaceKey } from "@/lib/layerCheckSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const WORKSPACE: WorkplaneWorkspaceSettings = {
  width: 200,
  depth: 200,
  grid: 10,
  units: "mm",
  scale: "1:1",
  accuracy: 2,
};

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const editorSource = readFileSync(
  resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"),
  "utf8",
);

function makeResult(): LayerCheckResult {
  return {
    layerHeight: 0.2,
    coarsened: false,
    minimumWallMm: 0.8,
    layers: [
      { number: 1, bottom: 0, top: 0.2, areaMm2: 100, islands: 1 },
      { number: 2, bottom: 0.2, top: 0.4, areaMm2: 100, islands: 1 },
      { number: 3, bottom: 0.4, top: 0.6, areaMm2: 100, islands: 1 },
    ],
    outlines: [[], [], []],
    findings: [],
    unchecked: [],
    millis: 5,
  };
}

function makeToolState(playing: boolean): LayerCheckToolState {
  const { buildVolume: _v, plateCenters: _p, ...settings } = LAYER_CHECK_DEFAULTS;
  return {
    settings,
    result: makeResult(),
    running: false,
    progress: 1,
    stopped: false,
    error: null,
    checked: new Map(),
    scopeIds: null,
    activeId: null,
    request: 0,
    filterKind: "",
    filterPart: "",
    view: { open: true, layer: 1, mode: "upTo", from: 1, ghost: false, playing, speed: 10 },
  };
}

describe("Audit gp14-12: LayerCheck stale detection and playback guard", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.useRealTimers();
  });

  it("stops layer playback timer in LayerCheckPanel when stale is true", () => {
    const onView = vi.fn();
    act(() => {
      root.render(createElement(LayerCheckPanel, {
        scope: "Design",
        state: makeToolState(true),
        workspace: WORKSPACE,
        stale: true,
        onChange: vi.fn(),
        onCheck: vi.fn(),
        onStop: vi.fn(),
        onFinding: vi.fn(),
        onStep: vi.fn(),
        onAction: vi.fn(),
        onFilter: vi.fn(),
        onView,
        onClose: vi.fn(),
      }));
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(onView).not.toHaveBeenCalled();

    // Still plays normally when not stale.
    act(() => {
      root.render(createElement(LayerCheckPanel, {
        scope: "Design",
        state: makeToolState(true),
        workspace: WORKSPACE,
        stale: false,
        onChange: vi.fn(),
        onCheck: vi.fn(),
        onStop: vi.fn(),
        onFinding: vi.fn(),
        onStep: vi.fn(),
        onAction: vi.fn(),
        onFilter: vi.fn(),
        onView,
        onClose: vi.fn(),
      }));
    });
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(onView).toHaveBeenCalledWith({ layer: 2 });
  });

  it("marks layerCheckStale when printer or build plates change in workspaceSettings", () => {
    const start = editorSource.indexOf("const layerCheckStale = useMemo(");
    expect(start).toBeGreaterThan(-1);
    const block = editorSource.slice(start, editorSource.indexOf("]);", start) + 3);
    expect(block).toContain("checkedWorkspace");

    const base = layerCheckWorkspaceKey(WORKSPACE);
    expect(layerCheckWorkspaceKey({ ...WORKSPACE, grid: 5, accuracy: 3 })).toBe(base);
    expect(layerCheckWorkspaceKey({ ...WORKSPACE, printer: "bambu-a1-mini" })).not.toBe(base);
    expect(layerCheckWorkspaceKey({ ...WORKSPACE, plates: ["", ""] })).not.toBe(base);
    expect(layerCheckWorkspaceKey({ ...WORKSPACE, plates: ["", ""], width: 256 })).not.toBe(layerCheckWorkspaceKey({ ...WORKSPACE, plates: ["", ""], width: 200 }));
    expect(layerCheckWorkspaceKey({ ...WORKSPACE, plates: ["", "", ""], platesPerRow: 2 })).not.toBe(layerCheckWorkspaceKey({ ...WORKSPACE, plates: ["", "", ""], platesPerRow: 3 }));
  });
});
