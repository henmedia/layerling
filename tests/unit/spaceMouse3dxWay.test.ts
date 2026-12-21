// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { spaceMouseWay, useSpaceMouse, type HidDevice } from "@/components/workplane/useSpaceMouse";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { readSpaceMouseInvert, saveSpaceMouseInvert, SPACE_MOUSE_NO_INVERT } from "@/lib/spaceMouse";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const driver = vi.hoisted(() => ({ active: false }));
vi.mock("@/lib/spaceMouseConnection", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/spaceMouseConnection")>();
  return { ...actual, spaceMouseDriverActive: () => driver.active };
});

/** The same device over WebHID while 3DxWare may or may not drive the view through its own server. */
describe("the 3D mouse through 3DxWare comes first", () => {
  let root: Root;
  let host: HTMLElement;
  let device: HidDevice;
  let update: ReturnType<typeof vi.fn>;
  let frames: FrameRequestCallback[] = [];

  const Probe = ({ state }: { state: ThreeState }) => {
    useSpaceMouse({ current: state });
    return null;
  };

  beforeEach(async () => {
    driver.active = false;
    frames = [];
    update = vi.fn();
    vi.spyOn(document, "hasFocus").mockImplementation(() => true);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    device = Object.assign(new EventTarget(), { opened: true, productName: "SpaceMouse", collections: [{ usagePage: 1, usage: 8 }], open: async () => {}, close: async () => {} });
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
    window.localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const push = () => {
    const data = new DataView(new ArrayBuffer(12));
    data.setInt16(2, 300, true);
    device.dispatchEvent(Object.assign(new Event("inputreport"), { reportId: 1, data }));
    for (let round = 0; round < 3; round += 1) {
      const pending = frames;
      frames = [];
      pending.forEach((callback) => callback(performance.now() + 16 * (round + 1)));
    }
  };

  it("lets WebHID move the view while 3DxWare is not there", async () => {
    push();
    expect(update).toHaveBeenCalled();
    expect(await spaceMouseWay()).toBe("hid");
  });

  it("leaves the view to 3DxWare while its server drives it, so one push does not move it twice", async () => {
    driver.active = true;
    push();
    expect(update).not.toHaveBeenCalled();
    expect(await spaceMouseWay()).toBe("3dx");
  });

  it("keeps the directions reversed for 3DxWare apart, starting from none", () => {
    saveSpaceMouseInvert({ ...SPACE_MOUSE_NO_INVERT, zoom: true }, "hid");
    expect(readSpaceMouseInvert("3dx")).toEqual(SPACE_MOUSE_NO_INVERT);
    saveSpaceMouseInvert({ ...SPACE_MOUSE_NO_INVERT, twist: true }, "3dx");
    expect(readSpaceMouseInvert("3dx").twist).toBe(true);
    expect(readSpaceMouseInvert("hid")).toEqual({ ...SPACE_MOUSE_NO_INVERT, zoom: true });
  });
});
