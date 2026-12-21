// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { HidDevice } from "@/components/workplane/useSpaceMouse";
import { t } from "@/lib/i18n";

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

describe("Audit gp29-04: cross-tab storage sync for SPACE_MOUSE_DRIVER_STORAGE_KEY", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;
  let connection: typeof import("@/lib/spaceMouseConnection");
  let useSpaceMouseMod: typeof import("@/components/workplane/useSpaceMouse");
  let settingMod: typeof import("@/components/workplane/SpaceMouseSetting");

  const originalHidDescriptor = Object.getOwnPropertyDescriptor(navigator, "hid");
  const originalGetGamepadsDescriptor = Object.getOwnPropertyDescriptor(navigator, "getGamepads");

  beforeEach(() => {
    vi.resetModules();
    window.localStorage.clear();
    FakeWebSocket.instances = [];
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    vi.stubGlobal("WebSocket", FakeWebSocket);
    vi.stubGlobal("requestAnimationFrame", () => 1);
    vi.stubGlobal("cancelAnimationFrame", () => {});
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

  it("syncs SpaceMouseSetting, 3DxWare connection, and WebHID release/reopen on cross-tab storage events", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ port: 8182, version: "1.5.0" }), { status: 200 })));

    const device: HidDevice = Object.assign(new EventTarget(), {
      opened: false,
      productName: "SpaceMouse Compact",
      collections: [{ usagePage: 1, usage: 8 }],
      open: vi.fn(async () => { device.opened = true; }),
      close: vi.fn(async () => { device.opened = false; }),
    });
    const hidTarget = Object.assign(new EventTarget(), {
      getDevices: vi.fn(async () => [device]),
      requestDevice: vi.fn(async () => [device]),
    });
    Object.defineProperty(navigator, "hid", { configurable: true, value: hidTarget });
    Reflect.deleteProperty(navigator, "getGamepads");

    connection = await import("@/lib/spaceMouseConnection");
    useSpaceMouseMod = await import("@/components/workplane/useSpaceMouse");
    settingMod = await import("@/components/workplane/SpaceMouseSetting");

    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 0, 100);
    const state = {
      camera,
      controls: { target: new THREE.Vector3(), update: vi.fn(), enabled: true },
      cameraTurn: null,
      needsRender: false,
    } as unknown as ThreeState;

    const Harness = () => {
      useSpaceMouseMod.useSpaceMouse({ current: state });
      return createElement(settingMod.SpaceMouseSetting);
    };

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(Harness));
      await flush();
    });

    const driverFieldset = host.querySelector<HTMLFieldSetElement>(`fieldset[aria-label="${t("workspace.spaceMouse3dx")}"]`)!;
    const checkbox = driverFieldset.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(checkbox.checked).toBe(false);
    expect(device.open).toHaveBeenCalledTimes(1);

    // Another tab enables "Through 3DxWare".
    window.localStorage.setItem(connection.SPACE_MOUSE_DRIVER_STORAGE_KEY, JSON.stringify({ enabled: true }));
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", {
        key: connection.SPACE_MOUSE_DRIVER_STORAGE_KEY,
        oldValue: null,
        newValue: JSON.stringify({ enabled: true }),
      }));
      await flush();
    });

    expect(connection.currentSpaceMouseDriverSettings().enabled).toBe(true);
    expect(checkbox.checked).toBe(true);
    expect(device.close).toHaveBeenCalledTimes(1);
    const ws = FakeWebSocket.instances[0];
    expect(ws).toBeDefined();

    // Complete handshake so 3DxWare is actively connected.
    await act(async () => {
      ws.receive([0, "s1", 1, "Nl-Proxy"]);
      await flush();
      const mouseCall = ws.sent.find((m) => m[0] === 2)!;
      ws.receive([3, mouseCall[1], { connexion: "m1" }]);
      await flush();
      const ctrlCall = ws.sent.filter((m) => m[0] === 2)[1]!;
      ws.receive([3, ctrlCall[1], { instance: 7 }]);
      await flush();
    });
    expect(connection.spaceMouseDriverActive()).toBe(true);

    // Another tab disables "Through 3DxWare".
    window.localStorage.setItem(connection.SPACE_MOUSE_DRIVER_STORAGE_KEY, JSON.stringify({ enabled: false }));
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", {
        key: connection.SPACE_MOUSE_DRIVER_STORAGE_KEY,
        oldValue: JSON.stringify({ enabled: true }),
        newValue: JSON.stringify({ enabled: false }),
      }));
      await flush();
    });

    expect(connection.currentSpaceMouseDriverSettings().enabled).toBe(false);
    expect(checkbox.checked).toBe(false);
    expect(ws.closed).toBe(true);
    expect(connection.spaceMouseDriverActive()).toBe(false);
    expect(device.open).toHaveBeenCalledTimes(2);
  });

  it("handles cross-tab localStorage.clear() (key === null) and ignores no-op duplicate storage events", async () => {
    Reflect.deleteProperty(navigator, "hid");
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {})));

    connection = await import("@/lib/spaceMouseConnection");
    const listener = vi.fn();
    const stop = connection.onSpaceMouseDriverSettingsChange(listener);

    // Explicitly turn off on a non-WebHID browser (default is enabled: true).
    connection.setSpaceMouseDriverSettings({ enabled: false });
    expect(connection.currentSpaceMouseDriverSettings().enabled).toBe(false);
    listener.mockClear();

    // Duplicate storage event with the same value changes nothing.
    window.dispatchEvent(new StorageEvent("storage", {
      key: connection.SPACE_MOUSE_DRIVER_STORAGE_KEY,
      newValue: JSON.stringify({ enabled: false }),
    }));
    expect(listener).not.toHaveBeenCalled();

    // Cross-tab localStorage.clear() restores the non-WebHID default (enabled: true).
    window.localStorage.clear();
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    expect(connection.currentSpaceMouseDriverSettings().enabled).toBe(true);
    expect(connection.spaceMouseDriverClaimsMouse()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    // Unsubscribing cleans up the window storage listener.
    stop();
    listener.mockClear();
    window.localStorage.setItem(connection.SPACE_MOUSE_DRIVER_STORAGE_KEY, JSON.stringify({ enabled: false }));
    window.dispatchEvent(new StorageEvent("storage", {
      key: connection.SPACE_MOUSE_DRIVER_STORAGE_KEY,
      newValue: JSON.stringify({ enabled: false }),
    }));
    expect(listener).not.toHaveBeenCalled();
  });
});
