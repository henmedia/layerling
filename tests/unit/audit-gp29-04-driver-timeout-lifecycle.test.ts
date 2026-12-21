// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { NavlibModel } from "@/lib/navlib";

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

describe("Audit gp29-04: 3DxWare fetch/handshake timeouts and stale session failure guards", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;
  let frames: Map<number, FrameRequestCallback>;
  let nextFrameId: number;
  let connection: typeof import("@/lib/spaceMouseConnection");
  let useSpaceMouseMod: typeof import("@/components/workplane/useSpaceMouse");

  const originalHidDescriptor = Object.getOwnPropertyDescriptor(navigator, "hid");
  const originalGetGamepadsDescriptor = Object.getOwnPropertyDescriptor(navigator, "getGamepads");

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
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
    vi.useRealTimers();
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

  async function loadWithGamepad() {
    Reflect.deleteProperty(navigator, "hid");
    const pad = {
      id: "SpaceMouse Compact (Vendor: 256f Product: c635)",
      index: 0,
      connected: true,
      mapping: "",
      axes: [0, 0.8, 0, 0, 0, 0],
      buttons: [],
    };
    Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => [pad] });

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
    return { update };
  }

  it("aborts a hung fetch(NAVLIB_INFO_URL) after timeout so fallback to gamepad works", async () => {
    const signals: (AbortSignal | undefined)[] = [];
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) => {
      signals.push(init?.signal ?? undefined);
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
    }));

    const { update } = await loadWithGamepad();
    // Without WebHID (Firefox/Safari), Through 3DxWare defaults to enabled; starting it enters searching.
    act(() => {
      connection.startSpaceMouseDriver();
    });

    expect(connection.spaceMouseDriverClaimsMouse()).toBe(true);
    expect(signals.length).toBe(1);
    expect(signals[0]).toBeDefined();

    // While searching, gamepad fallback must stay blocked.
    runFrames(3);
    expect(update).not.toHaveBeenCalled();

    // Dropping firewall: after timeout elapses, fetch is aborted and driver releases its claim.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_000);
    });

    expect(signals[0]?.aborted).toBe(true);
    expect(connection.spaceMouseDriverClaimsMouse()).toBe(false);

    // Gamepad fallback now moves the camera.
    runFrames(4);
    expect(update).toHaveBeenCalled();
  });

  it("times out a stalled WebSocket WAMP handshake and releases the mouse to fallback", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ port: 8182, version: "1.5.0" }), { status: 200 })));

    const { update } = await loadWithGamepad();
    act(() => {
      connection.startSpaceMouseDriver();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });

    expect(FakeWebSocket.instances).toHaveLength(1);
    expect(connection.spaceMouseDriverClaimsMouse()).toBe(true);
    expect(connection.spaceMouseDriverActive()).toBe(false);

    // Server never completes WAMP handshake; after handshake timeout, socket closes and fallback takes over.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(16_000);
    });

    expect(FakeWebSocket.instances[0].closed).toBe(true);
    expect(connection.spaceMouseDriverClaimsMouse()).toBe(false);
    runFrames(4);
    expect(update).toHaveBeenCalled();
  });

  it("ignores stale session failed('closed') when unticking or retrying mid-handshake", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ port: 8182, version: "1.5.0" }), { status: 200 })));

    await loadWithGamepad();
    act(() => {
      connection.startSpaceMouseDriver();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });

    // Advance handshake past WELCOME so NavlibSession is awaiting 3dx_rpc:create.
    const ws1 = FakeWebSocket.instances[0];
    ws1.receive([0, "s1", 1, "Nl-Proxy"]);
    await act(async () => {
      await Promise.resolve();
    });
    expect(ws1.sent.some((m) => m[0] === 2)).toBe(true);

    // Untick mid-handshake: status must stay off (not overwritten to notFound/missing by async failed("closed")).
    const statuses: string[] = [];
    const stop = connection.onSpaceMouseDriverChange(() => {
      statuses.push(connection.spaceMouseDriverClaimsMouse() ? "claims" : "free");
    });
    act(() => {
      connection.setSpaceMouseDriverSettings({ enabled: false });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    stop();

    expect(ws1.closed).toBe(true);
    // Re-ticking must treat this as a fresh first look (claims === true), which fails if stale failed("closed") set missing=true.
    act(() => {
      connection.setSpaceMouseDriverSettings({ enabled: true });
    });
    expect(connection.spaceMouseDriverClaimsMouse()).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    const ws2 = FakeWebSocket.instances[1];
    expect(ws2).toBeDefined();
    ws2.receive([0, "s2", 1, "Nl-Proxy"]);
    await act(async () => {
      await Promise.resolve();
    });

    // Retry mid-handshake: ws2's async failed("closed") must NOT close ws3!
    act(() => {
      connection.retrySpaceMouseDriver();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });

    const ws3 = FakeWebSocket.instances[2];
    expect(ws2.closed).toBe(true);
    expect(ws3).toBeDefined();
    expect(ws3.closed).toBe(false);
  });

  it("keeps a healthy fast 3DxWare connection alive past both timeout windows", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ port: 8182, version: "1.5.0" }), { status: 200 })));

    await loadWithGamepad();
    const model: NavlibModel = {
      read: vi.fn((prop) => (prop === "view.perspective" ? true : undefined)),
      write: vi.fn(() => true),
    };
    const unregister = connection.registerSpaceMouseDriverView(model);

    act(() => {
      connection.startSpaceMouseDriver();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });

    const ws = FakeWebSocket.instances[0];
    ws.receive([0, "s1", 1, "Nl-Proxy"]);
    await act(async () => { await Promise.resolve(); });
    const mouseCall = ws.sent.find((m) => m[0] === 2)!;
    ws.receive([3, mouseCall[1], { connexion: "m1" }]);
    await act(async () => { await Promise.resolve(); });
    const ctrlCall = ws.sent.filter((m) => m[0] === 2)[1]!;
    ws.receive([3, ctrlCall[1], { instance: 99 }]);
    await act(async () => { await Promise.resolve(); });

    expect(connection.spaceMouseDriverActive()).toBe(true);

    // Advance far past both timeouts: healthy connection must remain open and responsive.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(ws.closed).toBe(false);
    expect(connection.spaceMouseDriverActive()).toBe(true);

    ws.receive([8, "topic", [2, "r1", "self:read", "", "view.perspective"]]);
    expect(ws.sent.at(-1)).toEqual([3, "r1", true]);
    unregister();
  });
});
