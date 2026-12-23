// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SpaceMouseSetting } from "@/components/workplane/SpaceMouseSetting";
import { setLanguage } from "@/lib/i18n";
import { NavlibSession } from "@/lib/navlib";
import { createNavlibCameraModel } from "@/lib/navlibCamera";
import { noteSpaceMouseDriverCall, noteSpaceMouseViewCamera, spaceMouseReportState, startSpaceMouseReport, stopSpaceMouseReport, useSpaceMouseReport } from "@/lib/spaceMouseReport";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;
const show = (element: Parameters<Root["render"]>[0]) => {
  host ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(host);
  act(() => root!.render(element));
  return host;
};

afterEach(async () => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  stopSpaceMouseReport();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await setLanguage("en", false);
});

/** A finished recording whose set-up said `start` when it began and `end` when it was over, with a call of 3DxWare's or without. */
async function recorded(start: string, end: string, called: boolean) {
  let way = start;
  startSpaceMouseReport(10, async () => ({ way }));
  if (called) noteSpaceMouseDriverCall("write", "motion", true);
  way = end;
  stopSpaceMouseReport();
  await vi.waitFor(() => expect(spaceMouseReportState().result!.setup).not.toBeNull());
}

describe("the 3D mouse report in the settings (gp33-04)", () => {
  it.each([
    ["3dx", "3dx", true, "3dxware"],
    ["hid", "hid", false, "direct"],
    ["none", "pad", false, "direct"],
    // 3DxWare went away while it recorded, and no other mouse was left (Firefox), or the page read the mouse itself again.
    ["3dx", "none", true, "3dxware"],
    ["3dx", "hid", true, "3dxware"],
    // Still looking for 3DxWare when the recording began, and then not found.
    ["3dx", "hid", false, "direct"],
    ["3dx", "none", false, "no-mouse"],
    ["none", "none", false, "no-mouse"],
  ])("names the file after the way it was recorded: %s, then %s, 3DxWare called %s", async (start, end, called, label) => {
    await recorded(start, end, called);
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => undefined }));
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click(this: HTMLAnchorElement) { names.push(this.download); });
    const buttons = show(createElement(SpaceMouseSetting)).querySelectorAll<HTMLButtonElement>(".workspace-space-mouse-report button");
    act(() => buttons[1].click());
    expect(names).toHaveLength(1);
    expect(names[0]).toMatch(new RegExp(`^layerling-3d-mouse-${label}-\\d{4}-\\d\\d-\\d\\dT[\\d-]+\\.json$`));
  });

  it("writes the averages as the language writes its numbers", async () => {
    let clock = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    startSpaceMouseReport(10);
    for (let frame = 0; frame <= 4; frame += 1) {
      clock = 1000 + frame * 250;
      noteSpaceMouseViewCamera({ x: 0, y: 0, z: 0, w: 1 }, { x: frame * 308.6425, y: 0, z: 0 });
    }
    stopSpaceMouseReport();
    expect(spaceMouseReportState().result!.summary.moveMmPerSecond).toBe(1234.57);
    await setLanguage("de", false);
    const text = show(createElement(SpaceMouseSetting)).querySelector('.workspace-space-mouse-report [role="status"]')!.textContent;
    expect(text).toContain("0°/s");
    expect(text).toContain("1.234,57 mm/s");
  });

  it("draws anew once a second while it records, not four times", () => {
    vi.useFakeTimers();
    let drawn = 0;
    const Watch = () => {
      const report = useSpaceMouseReport();
      drawn += 1;
      return String(report.secondsLeft);
    };
    show(createElement(Watch));
    act(() => startSpaceMouseReport(10));
    expect(host!.textContent).toBe("10");
    drawn = 0;
    for (let step = 0; step < 16; step += 1) act(() => { vi.advanceTimersByTime(250); });
    expect(host!.textContent).toBe("6");
    expect(drawn).toBeLessThanOrEqual(5);
  });
});

describe("small numbers in the 3D mouse report (gp33-04)", () => {
  it("keeps the frustum of a view close up, which 3DxWare sizes its steps by", () => {
    const camera = new THREE.PerspectiveCamera(38, 1.5, 0.01, 6000);
    camera.position.set(0, 0, 15);
    camera.updateMatrixWorld();
    const model = createNavlibCameraModel({
      camera: () => camera, target: () => new THREE.Vector3(), zoomRange: () => ({ min: 0.01, max: 100 }), minDistance: () => 3,
      modelBox: () => null, selectionBox: () => null, hitTest: () => null, pointer: () => null,
      changed: () => undefined, showPivot: () => undefined, moving: () => undefined,
    });
    const session = new NavlibSession("Layerling", "http://localhost:3000/", {
      send: () => undefined, model: () => model, ready: () => undefined, command: () => undefined, failed: () => undefined,
    });
    startSpaceMouseReport(10);
    session.handle('[8,"topic",[2,"r","self:read","","view.frustum"]]');
    stopSpaceMouseReport();
    const kept = spaceMouseReportState().result!.data.calls[0][3] as number[];
    const real = model.read("view.frustum") as number[];
    kept.forEach((value, index) => expect(Math.abs(value - real[index])).toBeLessThanOrEqual(Math.abs(real[index]) * 0.005));
  });
});
