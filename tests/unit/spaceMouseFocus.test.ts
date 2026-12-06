// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSpaceMouse, type HidDevice } from "@/components/workplane/useSpaceMouse";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** A 3D mouse on WebHID that the test makes send reports; the view's controls count how often they were moved. */
describe("the 3D mouse moves the view only while its window is in front (Issue #2474)", () => {
  let root: Root;
  let host: HTMLElement;
  let focused = true;
  let device: HidDevice;
  let update: ReturnType<typeof vi.fn>;
  let frames: FrameRequestCallback[] = [];

  const Probe = ({ state }: { state: ThreeState }) => {
    useSpaceMouse({ current: state });
    return null;
  };

  beforeEach(async () => {
    focused = true;
    frames = [];
    update = vi.fn();
    vi.spyOn(document, "hasFocus").mockImplementation(() => focused);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    const target = new EventTarget();
    device = Object.assign(target, { opened: true, productName: "SpaceMouse", collections: [{ usagePage: 1, usage: 8 }], open: async () => {}, close: async () => {} });
    Object.defineProperty(navigator, "hid", { configurable: true, value: Object.assign(new EventTarget(), { getDevices: async () => [device], requestDevice: async () => [device] }) });
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 0, 100);
    const state = { camera, controls: { target: new THREE.Vector3(), update }, cameraTurn: null, needsRender: false } as unknown as ThreeState;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root.render(createElement(Probe, { state }));
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    Reflect.deleteProperty(navigator, "hid");
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const push = () => {
    const data = new DataView(new ArrayBuffer(12));
    data.setInt16(2, 300, true);
    const event = Object.assign(new Event("inputreport"), { reportId: 1, data });
    device.dispatchEvent(event);
    // Two frames: the first has no time behind it.
    for (let round = 0; round < 3; round += 1) {
      const pending = frames;
      frames = [];
      pending.forEach((callback) => callback(performance.now() + 16 * (round + 1)));
    }
  };

  it("moves the view while the window has the focus", () => {
    push();
    expect(update).toHaveBeenCalled();
  });

  it("leaves the view alone while another program is in front", () => {
    focused = false;
    push();
    expect(update).not.toHaveBeenCalled();
  });
});
