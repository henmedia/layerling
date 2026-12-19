import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { historyViewMcpCommand, type HistoryViewMcpContext } from "@/components/workplane/historyViewMcp";
import { syncLayerViewOverlay, type LayerView } from "@/components/workplane/LayerViewOverlay";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { editorHistoryEntry } from "@/lib/editorHistory";

const editorSource = readFileSync(
  resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"),
  "utf8",
);

describe("Audit gp14-12: History view closes LayerCheck/PrintCheck/Clearance and MCP busy guard", () => {
  it("includes historyViewIndex !== null in otherToolPanelOpen so History view closes layer/print/clearance checks", () => {
    const start = editorSource.indexOf("const otherToolPanelOpen = Boolean(");
    expect(start).toBeGreaterThan(-1);
    const block = editorSource.slice(start, editorSource.indexOf(");", start) + 2);
    expect(block).toContain("historyViewIndex !== null");
  });

  it("includes openGroupBusyRef.current in historyViewMcpCommand busy() so set_history_view cannot force-open during group rebuild", () => {
    const start = editorSource.indexOf("const historyResult = historyViewMcpCommand(");
    expect(start).toBeGreaterThan(-1);
    const block = editorSource.slice(start, editorSource.indexOf("});", start) + 3);
    expect(block).toContain("openGroupBusyRef.current");

    const openView = vi.fn();
    const showState = vi.fn();
    const entries = [editorHistoryEntry([], [], []), editorHistoryEntry([], [], [])];
    const ctx: HistoryViewMcpContext = {
      entries: () => entries,
      current: () => 1,
      showing: () => null,
      openView,
      closeView: vi.fn(),
      showState,
      goToState: vi.fn(() => false),
      busy: () => true,
      clearHistory: vi.fn(() => 0),
      deleteSteps: vi.fn(() => 0),
      bringBack: vi.fn(() => []),
      openGroups: () => 0,
      summary: (s) => s.id,
    };
    expect(() => historyViewMcpCommand("set_history_view", { index: 0 }, ctx)).toThrow(/Finish the current action/);
    expect(openView).not.toHaveBeenCalled();
    expect(showState).not.toHaveBeenCalled();
  });

  it("disposes all LayerViewOverlay geometries, materials, and clipping planes across 5 open-close cycles", () => {
    const scene = new THREE.Scene();
    const state = {
      scene,
      renderer: { clippingPlanes: [] as THREE.Plane[] } as unknown as THREE.WebGLRenderer,
      needsRender: false,
    } as unknown as ThreeState;
    const view: LayerView = {
      top: 5,
      bottom: 2,
      cap: { z: 5, polygons: [[0, 0, 10, 0, 10, 10, 0, 10]] },
      marks: [{ z: 5, polygons: [[1, 1, 4, 1, 4, 4, 1, 4]], level: "problem", active: true }],
      ghost: [{ z: 6, polygons: [[0, 0, 10, 0, 10, 10, 0, 10]] }],
      focus: null,
      request: 1,
    };

    for (let cycle = 0; cycle < 5; cycle += 1) {
      syncLayerViewOverlay(state, view);
      const group = scene.getObjectByName("LayerView");
      expect(group).toBeDefined();
      expect(state.renderer.clippingPlanes).toHaveLength(1);
      const geoSpies: ReturnType<typeof vi.spyOn>[] = [];
      const matSpies: ReturnType<typeof vi.spyOn>[] = [];
      group!.traverse((child) => {
        const obj = child as THREE.Mesh;
        if (obj.geometry) geoSpies.push(vi.spyOn(obj.geometry, "dispose"));
        if (obj.material) matSpies.push(vi.spyOn(obj.material as THREE.Material, "dispose"));
      });
      expect(geoSpies.length).toBeGreaterThanOrEqual(4);

      syncLayerViewOverlay(state, null);
      expect(scene.getObjectByName("LayerView")).toBeUndefined();
      expect(scene.children).toHaveLength(0);
      expect(state.renderer.clippingPlanes).toEqual([]);
      geoSpies.forEach((spy) => expect(spy).toHaveBeenCalledTimes(1));
      matSpies.forEach((spy) => expect(spy).toHaveBeenCalledTimes(1));
    }
  });
});
