// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { noteUserInput, waitForInputPause } from "@/lib/inputPause";
import { useSpaceMouse, type HidDevice } from "@/components/workplane/useSpaceMouse";
import { sharedShapeGeometryCache, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { sharedShapeGeometry } from "@/components/workplane/viewportShapeObjects";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("AG round 20: timers, devices and caches let go", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("waitForInputPause keeps one timer, not one more each time the window changes visibility while it waits", async () => {
    vi.useFakeTimers();
    vi.advanceTimersByTime(60_000);
    noteUserInput();
    let done = false;
    void waitForInputPause().then(() => {
      done = true;
    });
    // Back in front twice while waiting: each used to start a second chain of timers.
    document.dispatchEvent(new Event("visibilitychange"));
    document.dispatchEvent(new Event("visibilitychange"));
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(done).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a 3D mouse that finishes opening after the view is gone is closed again", async () => {
    let finishOpen: () => void = () => {};
    const close = vi.fn(async () => {});
    const device = Object.assign(new EventTarget(), {
      opened: false,
      productName: "SpaceMouse",
      collections: [{ usagePage: 1, usage: 8 }],
      open: () => new Promise<void>((resolve) => {
        finishOpen = () => {
          device.opened = true;
          resolve();
        };
      }),
      close,
    }) as HidDevice;
    Object.defineProperty(navigator, "hid", { configurable: true, value: Object.assign(new EventTarget(), { getDevices: async () => [device], requestDevice: async () => [device] }) });
    vi.stubGlobal("requestAnimationFrame", () => 1);
    vi.stubGlobal("cancelAnimationFrame", () => {});
    const state = { camera: new THREE.PerspectiveCamera(), controls: { target: new THREE.Vector3(), update: () => {} }, cameraTurn: null, needsRender: false } as unknown as ThreeState;
    const Probe = () => {
      useSpaceMouse({ current: state });
      return null;
    };
    const host = document.createElement("div");
    const root = createRoot(host);
    await act(async () => {
      root.render(createElement(Probe));
    });
    await act(async () => root.unmount());
    await act(async () => finishOpen());
    expect(close).toHaveBeenCalledTimes(1);
    Reflect.deleteProperty(navigator, "hid");
  });

  it("the shared shape geometries stay within their limit when nothing takes them (a deformed body draws a copy)", () => {
    sharedShapeGeometryCache.clear();
    for (let index = 0; index < 300; index += 1) {
      sharedShapeGeometry(`ag-r20-${index}`, () => new THREE.BoxGeometry(1, 1, 1));
    }
    expect(sharedShapeGeometryCache.size).toBeLessThanOrEqual(192);
    // The one just made is kept for the mesh that asked for it.
    expect(sharedShapeGeometryCache.has("ag-r20-299")).toBe(true);
    sharedShapeGeometryCache.clear();
  });
});
