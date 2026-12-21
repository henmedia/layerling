// @vitest-environment jsdom
import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openSecondViewWindow } from "@/components/workplane/secondViewWindowSupport";
import { SecondViewWindow } from "@/components/workplane/SecondViewWindow";
import { useSelectionSets } from "@/components/workplane/useSelectionSets";
import { resizePickHighlights, syncPickHighlight } from "@/components/workplane/historyPickHighlight";
import { withSelectionSet, writeSelectionSets } from "@/lib/selectionSets";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
  window.localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Audit gp24-07: selectionSets and useSelectionSets siblings", () => {
  it("withSelectionSet ignores empty names and filters invalid/overlong ids", () => {
    const valid = withSelectionSet([], "Parts", ["a", "b", "a"]);
    expect(valid).toEqual([{ name: "Parts", ids: ["a", "b"] }]);

    expect(withSelectionSet(valid, "   ", ["c"])).toEqual(valid);
    expect(withSelectionSet(valid, "InvalidOnly", ["", "x".repeat(201)])).toEqual(valid);
    expect(withSelectionSet([], "Mixed", ["a", "", "x".repeat(201), "b", "a"])).toEqual([
      { name: "Mixed", ids: ["a", "b"] },
    ]);
  });

  it("useSelectionSets only reacts to storage events for its own storage key and skips no-op renames", async () => {
    writeSelectionSets("p1", [{ name: "Set A", ids: ["s1"] }]);
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    let api!: ReturnType<typeof useSelectionSets>;
    const getItemSpy = vi.spyOn(Storage.prototype, "getItem");
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    function Probe() {
      api = useSelectionSets({
        projectId: "p1",
        currentShapes: () => [{ id: "s1" }],
        currentSelection: () => ["s1"],
        select: vi.fn(),
        onNotice: vi.fn(),
      });
      return null;
    }

    await act(async () => {
      root.render(createElement(Probe));
    });
    const readsAfterMount = getItemSpy.mock.calls.length;

    // Unrelated key that happens to end with "p1" must NOT trigger a re-read.
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: "layerling.designView.p1" }));
      window.dispatchEvent(new StorageEvent("storage", { key: "layerling.selectionSets.other-p1" }));
    });
    expect(getItemSpy.mock.calls.length).toBe(readsAfterMount);

    // Exact key for this project DOES trigger a re-read.
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: "layerling.selectionSets.p1" }));
    });
    expect(getItemSpy.mock.calls.length).toBe(readsAfterMount + 1);

    // No-op renames (empty target, missing source, or same name) must NOT rewrite localStorage.
    setItemSpy.mockClear();
    await act(async () => {
      api.rename("Set A", "   ");
      api.rename("Missing", "Set B");
      api.rename("Set A", "Set A");
    });
    expect(setItemSpy).not.toHaveBeenCalled();

    // Valid rename still writes as before.
    await act(async () => {
      api.rename("Set A", "Set B");
    });
    expect(setItemSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
  });
});

describe("Audit gp24-07: secondViewWindowSupport and SecondViewWindow guards", () => {
  it("openSecondViewWindow returns null when window.open yields an already-closed popup", () => {
    const closedPopup = { closed: true, location: { pathname: "about:blank", replace: vi.fn() } } as unknown as Window;
    vi.spyOn(window, "open").mockReturnValue(closedPopup);
    expect(openSecondViewWindow()).toBeNull();

    // Cross-origin fallback that returns a closed popup also returns null.
    const crossOriginPopup = {
      closed: false,
      get location() {
        throw new Error("SecurityError");
      },
    } as unknown as Window;
    vi.spyOn(window, "open")
      .mockReturnValueOnce(crossOriginPopup)
      .mockReturnValueOnce(closedPopup);
    expect(openSecondViewWindow()).toBeNull();
  });

  it("SecondViewWindow still closes a popup on unmount even if reading placement throws (cross-origin)", async () => {
    vi.useFakeTimers();
    const close = vi.fn();
    const popup = {
      closed: false,
      close,
      get screenX() {
        throw new Error("SecurityError");
      },
      get location() {
        throw new Error("SecurityError");
      },
    } as unknown as Window;

    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const threeRef = { current: null };

    await act(async () => {
      root.render(
        createElement(SecondViewWindow, {
          popup,
          threeRef,
          projectId: "p1",
          getSelectedIds: () => [],
          onClosed: vi.fn(),
        }),
      );
    });

    await act(async () => {
      root.unmount();
    });
    expect(() => vi.runAllTimers()).not.toThrow();
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe("Audit gp24-07: resizePickHighlights clamps zero/negative dimensions", () => {
  it("clamps resolution to at least 1x1 while keeping normal sizes intact", () => {
    const scene = new THREE.Scene();
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial());
    group.add(mesh);
    scene.add(group);
    const state = {
      scene,
      shapeRecords: new Map([["s1", { object: group }]]),
      renderer: { domElement: { getBoundingClientRect: () => ({ width: 400, height: 300 }) } },
      sectionPlane: null,
      needsRender: false,
    } as unknown as ThreeState;

    syncPickHighlight(state, ["s1"], "test-pick");
    resizePickHighlights(state, 0, -5);
    const layer = scene.getObjectByName("test-pick")!;
    const outline = (layer.userData.materials as THREE.Material[]).find((m) => m instanceof LineMaterial) as LineMaterial;
    expect(outline.resolution.x).toBe(1);
    expect(outline.resolution.y).toBe(1);

    resizePickHighlights(state, 640, 480);
    expect(outline.resolution.x).toBe(640);
    expect(outline.resolution.y).toBe(480);

    syncPickHighlight(state, [], "test-pick");
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  });
});
