// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { SPACE_MOUSE_WAY_EVENT, useSpaceMouse, type HidDevice } from "@/components/workplane/useSpaceMouse";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const driver = vi.hoisted(() => ({ claims: false, active: false, listeners: new Set<() => void>() }));
vi.mock("@/lib/spaceMouseConnection", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/spaceMouseConnection")>();
  return {
    ...actual,
    spaceMouseDriverActive: () => driver.active,
    spaceMouseDriverClaimsMouse: () => driver.claims,
    onSpaceMouseDriverChange: (listener: () => void) => {
      driver.listeners.add(listener);
      return () => { driver.listeners.delete(listener); };
    },
    onSpaceMouseDriverSettingsChange: (listener: () => void) => {
      driver.listeners.add(listener);
      return () => { driver.listeners.delete(listener); };
    },
  };
});

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("Audit gp29-04: WebHID attach in-flight guard and gamepad hand-off", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;
  let frames: Map<number, FrameRequestCallback>;
  let nextFrameId: number;

  const originalHidDescriptor = Object.getOwnPropertyDescriptor(navigator, "hid");
  const originalGetGamepadsDescriptor = Object.getOwnPropertyDescriptor(navigator, "getGamepads");

  beforeEach(() => {
    driver.claims = false;
    driver.active = false;
    driver.listeners.clear();
    frames = new Map();
    nextFrameId = 1;
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      const id = nextFrameId++;
      frames.set(id, cb);
      return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      frames.delete(id);
    });
  });

  afterEach(async () => {
    if (root) await act(async () => root!.unmount());
    root = null;
    host?.remove();
    host = null;
    if (originalHidDescriptor) Object.defineProperty(navigator, "hid", originalHidDescriptor);
    else Reflect.deleteProperty(navigator, "hid");
    if (originalGetGamepadsDescriptor) Object.defineProperty(navigator, "getGamepads", originalGetGamepadsDescriptor);
    else Reflect.deleteProperty(navigator, "getGamepads");
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function runFrames(rounds = 3) {
    for (let round = 0; round < rounds; round += 1) {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((cb) => cb(performance.now() + 16 * (round + 1)));
    }
  }

  async function mountWith(hidTarget: EventTarget & { getDevices: () => Promise<HidDevice[]>; requestDevice: () => Promise<HidDevice[]> }, padAxes: number[] | null = null) {
    Object.defineProperty(navigator, "hid", { configurable: true, value: hidTarget });
    if (padAxes) {
      const pad = { id: "SpaceMouse Compact (Vendor: 256f Product: c635)", index: 0, connected: true, mapping: "", axes: padAxes, buttons: [] };
      Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => [pad] });
    } else {
      Reflect.deleteProperty(navigator, "getGamepads");
    }
    const update = vi.fn();
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 0, 100);
    const state = {
      camera,
      controls: { target: new THREE.Vector3(), update, enabled: true },
      cameraTurn: null,
      needsRender: false,
    } as unknown as ThreeState;
    const Probe = () => {
      useSpaceMouse({ current: state });
      return null;
    };
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(Probe));
    });
    return { update, state };
  }

  it("opens a HidDevice only once when scan and hid connect fire concurrently", async () => {
    const opening = deferred();
    const open = vi.fn(async () => {
      await opening.promise;
      device.opened = true;
    });
    const device: HidDevice = Object.assign(new EventTarget(), {
      opened: false,
      productName: "SpaceMouse Compact",
      collections: [{ usagePage: 1, usage: 8 }],
      open,
      close: vi.fn(async () => { device.opened = false; }),
    });
    const hidTarget = Object.assign(new EventTarget(), {
      getDevices: vi.fn(async () => [device]),
      requestDevice: vi.fn(async () => [device]),
    });

    const wayEvents = vi.fn();
    window.addEventListener(SPACE_MOUSE_WAY_EVENT, wayEvents);

    const { update } = await mountWith(hidTarget);
    // Initial scan() is awaiting device.open(); fire hid "connect" for the same device concurrently.
    hidTarget.dispatchEvent(Object.assign(new Event("connect"), { device }));
    await flush();

    expect(open).toHaveBeenCalledTimes(1);

    opening.resolve();
    await flush();

    expect(open).toHaveBeenCalledTimes(1);
    expect(wayEvents).toHaveBeenCalledTimes(1);
    window.removeEventListener(SPACE_MOUSE_WAY_EVENT, wayEvents);

    // Positive check: attached device moves the camera on inputreport.
    const data = new DataView(new ArrayBuffer(12));
    data.setInt16(2, 300, true);
    device.dispatchEvent(Object.assign(new Event("inputreport"), { reportId: 1, data }));
    runFrames();
    expect(update).toHaveBeenCalled();
  });

  it("opens a HidDevice only once when scan and connect race while waiting for a pending close", async () => {
    const closing = deferred();
    const opening = deferred();
    const open = vi.fn(async () => {
      await opening.promise;
      device.opened = true;
    });
    const close = vi.fn(async () => {
      await closing.promise;
      device.opened = false;
    });
    const device: HidDevice = Object.assign(new EventTarget(), {
      opened: true,
      productName: "SpaceMouse Compact",
      collections: [{ usagePage: 1, usage: 8 }],
      open,
      close,
    });
    const hidTarget = Object.assign(new EventTarget(), {
      getDevices: vi.fn(async () => [device]),
      requestDevice: vi.fn(async () => [device]),
    });

    await mountWith(hidTarget);
    await flush();

    // 3DxWare claims the mouse -> release() starts closing the device.
    driver.claims = true;
    await act(async () => {
      driver.listeners.forEach((listener) => listener());
    });
    expect(close).toHaveBeenCalledTimes(1);

    // 3DxWare lets go while close() is still pending, and hid "connect" also fires.
    driver.claims = false;
    await act(async () => {
      driver.listeners.forEach((listener) => listener());
    });
    hidTarget.dispatchEvent(Object.assign(new Event("connect"), { device }));
    await flush();

    expect(open).not.toHaveBeenCalled();
    closing.resolve();
    await flush();

    expect(open).toHaveBeenCalledTimes(1);
    opening.resolve();
    await flush();

    expect(open).toHaveBeenCalledTimes(1);
  });

  it("clears stale gamepad axes when WebHID attaches mid-deflection, then still accepts WebHID reports", async () => {
    const device: HidDevice = Object.assign(new EventTarget(), {
      opened: false,
      productName: "SpaceMouse Compact",
      collections: [{ usagePage: 1, usage: 8 }],
      open: vi.fn(async () => { device.opened = true; }),
      close: vi.fn(async () => { device.opened = false; }),
    });
    const hidTarget = Object.assign(new EventTarget(), {
      getDevices: vi.fn(async () => []),
      requestDevice: vi.fn(async () => [device]),
    });

    const { update } = await mountWith(hidTarget, [0, 0.8, 0, 0, 0, 0]);
    // Run one padPoll + step cycle so gamepad deflection starts moving the camera.
    runFrames(2);
    expect(update).toHaveBeenCalled();
    update.mockClear();

    // WebHID device attaches while the animation frame from the gamepad is still pending.
    hidTarget.dispatchEvent(Object.assign(new Event("connect"), { device }));
    await flush();

    // Pending frames must NOT keep drifting the camera with stale gamepad axes.
    runFrames(3);
    expect(update).not.toHaveBeenCalled();

    // Positive check: real WebHID inputreport moves the camera normally.
    const data = new DataView(new ArrayBuffer(12));
    data.setInt16(2, 300, true);
    device.dispatchEvent(Object.assign(new Event("inputreport"), { reportId: 1, data }));
    runFrames(3);
    expect(update).toHaveBeenCalled();
  });
});
