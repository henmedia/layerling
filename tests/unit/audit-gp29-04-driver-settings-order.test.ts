// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { HidDevice } from "@/components/workplane/useSpaceMouse";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

class FakeWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: FakeWebSocket[] = [];

  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSING = 2;
  readonly CLOSED = 3;
  readyState = FakeWebSocket.OPEN;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  sent: unknown[][] = [];
  closed = false;

  constructor(public readonly url: string, public readonly protocols?: string | string[]) {
    FakeWebSocket.instances.push(this);
  }

  send(raw: string) {
    this.sent.push(JSON.parse(raw) as unknown[]);
  }

  receive(message: unknown[]) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }

  close() {
    this.closed = true;
    this.readyState = FakeWebSocket.CLOSED;
  }
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("Audit gp29-04: 3DxWare settings listeners see updated driver state", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;
  let frames: Map<number, FrameRequestCallback>;
  let nextFrameId: number;
  let connection: typeof import("@/lib/spaceMouseConnection");
  let useSpaceMouseMod: typeof import("@/components/workplane/useSpaceMouse");

  const originalHidDescriptor = Object.getOwnPropertyDescriptor(navigator, "hid");
  const originalGetGamepadsDescriptor = Object.getOwnPropertyDescriptor(navigator, "getGamepads");

  beforeEach(async () => {
    vi.resetModules();
    window.localStorage.clear();
    FakeWebSocket.instances = [];
    frames = new Map();
    nextFrameId = 1;
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    vi.stubGlobal("WebSocket", FakeWebSocket);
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
    connection?.setSpaceMouseDriverSettings({ enabled: false });
    if (originalHidDescriptor) Object.defineProperty(navigator, "hid", originalHidDescriptor);
    else Reflect.deleteProperty(navigator, "hid");
    if (originalGetGamepadsDescriptor) Object.defineProperty(navigator, "getGamepads", originalGetGamepadsDescriptor);
    else Reflect.deleteProperty(navigator, "getGamepads");
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function mountEditor(hidDevice: HidDevice | null, padConnected: boolean) {
    const getDevices = vi.fn(async () => (hidDevice ? [hidDevice] : []));
    const hidTarget = Object.assign(new EventTarget(), {
      getDevices,
      requestDevice: vi.fn(async () => (hidDevice ? [hidDevice] : [])),
    });
    Object.defineProperty(navigator, "hid", { configurable: true, value: hidTarget });
    const pad = {
      id: "SpaceMouse Compact (Vendor: 256f Product: c635)",
      index: 0,
      connected: true,
      mapping: "",
      axes: [0, -0.5, 0, 0, 0, 0],
      buttons: [],
    };
    const getGamepads = vi.fn(() => (padConnected ? [pad] : []));
    Object.defineProperty(navigator, "getGamepads", { configurable: true, value: getGamepads });

    connection = await import("@/lib/spaceMouseConnection");
    useSpaceMouseMod = await import("@/components/workplane/useSpaceMouse");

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
      useSpaceMouseMod.useSpaceMouse({ current: state });
      return null;
    };

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(Probe));
    });
    await flush();
    return { getDevices, getGamepads, update, hidTarget };
  }

  it("sets state to searching before notifying settings listeners, so ticking 3DxWare never starts WebHID scan or gamepad polling first", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {})));

    const device: HidDevice = Object.assign(new EventTarget(), {
      opened: false,
      productName: "SpaceMouse Compact",
      collections: [{ usagePage: 1, usage: 8 }],
      open: vi.fn(async () => { device.opened = true; }),
      close: vi.fn(async () => { device.opened = false; }),
    });

    // Mount with no device connected yet, and 3DxWare disabled (WebHID browser default).
    const { getDevices, getGamepads } = await mountEditor(null, false);
    getDevices.mockClear();
    getGamepads.mockClear();

    // Now a WebHID device and a gamepad are present, and the user ticks "Through 3DxWare".
    getDevices.mockImplementation(async () => [device]);
    getGamepads.mockImplementation(() => [{
      id: "SpaceMouse Compact (Vendor: 256f Product: c635)",
      index: 0,
      connected: true,
      mapping: "",
      axes: [0, -0.5, 0, 0, 0, 0],
      buttons: [],
    }]);

    const observedClaimsDuringSettingsNotify: boolean[] = [];
    const stop = connection.onSpaceMouseDriverSettingsChange(() => {
      observedClaimsDuringSettingsNotify.push(connection.spaceMouseDriverClaimsMouse());
    });
    const rafSpy = vi.spyOn(globalThis, "requestAnimationFrame");

    act(() => {
      connection.setSpaceMouseDriverSettings({ enabled: true });
    });
    await flush();
    stop();

    // Settings listeners must already see the driver claiming the mouse, and neither WebHID scan nor gamepad poll may start.
    expect(observedClaimsDuringSettingsNotify).toEqual([true]);
    expect(getDevices).not.toHaveBeenCalled();
    expect(device.open).not.toHaveBeenCalled();
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it("closes the 3DxWare connection and sets state off before notifying settings listeners when unticked while connected", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ port: 8182, version: "1.5.0" }), { status: 200 })));

    const device: HidDevice = Object.assign(new EventTarget(), {
      opened: false,
      productName: "SpaceMouse Compact",
      collections: [{ usagePage: 1, usage: 8 }],
      open: vi.fn(async () => { device.opened = true; }),
      close: vi.fn(async () => { device.opened = false; }),
    });

    const { getDevices, update } = await mountEditor(device, false);
    expect(device.open).toHaveBeenCalledTimes(1);

    // Enable 3DxWare and complete the fake WAMP handshake.
    act(() => {
      connection.setSpaceMouseDriverSettings({ enabled: true });
    });
    await flush();
    const ws = FakeWebSocket.instances[0];
    expect(ws).toBeDefined();
    ws.receive([0, "s1", 1, "Nl-Proxy"]);
    await flush();
    const mouseCall = ws.sent.find((m) => m[0] === 2)!;
    ws.receive([3, mouseCall[1], { connexion: "m1" }]);
    await flush();
    const ctrlCall = ws.sent.filter((m) => m[0] === 2)[1]!;
    ws.receive([3, ctrlCall[1], { instance: 42 }]);
    await flush();

    expect(connection.spaceMouseDriverActive()).toBe(true);
    expect(device.close).toHaveBeenCalledTimes(1);

    getDevices.mockClear();
    const observedActiveDuringSettingsNotify: boolean[] = [];
    const observedClaimsDuringSettingsNotify: boolean[] = [];
    const stop = connection.onSpaceMouseDriverSettingsChange(() => {
      observedActiveDuringSettingsNotify.push(connection.spaceMouseDriverActive());
      observedClaimsDuringSettingsNotify.push(connection.spaceMouseDriverClaimsMouse());
    });

    act(() => {
      connection.setSpaceMouseDriverSettings({ enabled: false });
    });
    await flush();
    stop();

    expect(ws.closed).toBe(true);
    expect(observedActiveDuringSettingsNotify).toEqual([false]);
    expect(observedClaimsDuringSettingsNotify).toEqual([false]);
    // WebHID scan should run once (not twice back-to-back) and re-open the device.
    expect(getDevices).toHaveBeenCalledTimes(1);
    expect(device.open).toHaveBeenCalledTimes(2);

    // Positive check: WebHID moves the camera again after unticking.
    const data = new DataView(new ArrayBuffer(12));
    data.setInt16(2, 300, true);
    device.dispatchEvent(Object.assign(new Event("inputreport"), { reportId: 1, data }));
    for (let round = 0; round < 3; round += 1) {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((cb) => cb(performance.now() + 16 * (round + 1)));
    }
    expect(update).toHaveBeenCalled();
  });
});
