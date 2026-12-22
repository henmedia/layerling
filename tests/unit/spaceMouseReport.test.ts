// @vitest-environment jsdom
import * as THREE from "three";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SpaceMouseSetting } from "@/components/workplane/SpaceMouseSetting";
import { createNavlibCameraModel, type NavlibCameraHost } from "@/lib/navlibCamera";
import { setSpaceMouseDriverSettings } from "@/lib/spaceMouseConnection";
import {
  noteSpaceMouseDriverCall,
  noteSpaceMouseViewCamera,
  spaceMouseReportFile,
  spaceMouseReportRecording,
  spaceMouseReportState,
  startSpaceMouseReport,
  stopSpaceMouseReport,
  summarizeSpaceMouseRecording,
  turnBetween,
} from "@/lib/spaceMouseReport";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let clock = 0;
beforeEach(() => {
  clock = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
});
afterEach(() => {
  stopSpaceMouseReport();
  vi.restoreAllMocks();
});

/** A camera 300 mm in front of the middle, as the 3D view starts. */
function cameraHost() {
  const camera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 6000);
  camera.position.set(0, 0, 300);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const target = new THREE.Vector3();
  const host: NavlibCameraHost = {
    camera: () => camera,
    target: () => target,
    zoomRange: () => ({ min: 0.01, max: 100 }),
    minDistance: () => 3,
    modelBox: () => new THREE.Box3(new THREE.Vector3(-10, 0, -10), new THREE.Vector3(10, 20, 10)),
    selectionBox: () => null,
    hitTest: () => null,
    pointer: () => null,
    changed: vi.fn(),
    showPivot: vi.fn(),
    moving: vi.fn(),
    motion: () => ({ speed: 0.25, invert: { shift: false, lift: false, zoom: false, tilt: false, twist: false } }),
  };
  return { camera, model: createNavlibCameraModel(host) };
}

/** 3DxWare's camera turned `degrees` about the vertical through the middle, as a column-major matrix. */
function turnedAbout(degrees: number) {
  const turn = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(degrees));
  return new THREE.Matrix4().multiplyMatrices(turn, new THREE.Matrix4().makeTranslation(0, 0, 300)).elements.slice();
}

describe("the 3D mouse report (#2257)", () => {
  it("keeps nothing while it does not record", () => {
    expect(spaceMouseReportRecording()).toBe(false);
    noteSpaceMouseDriverCall("read", "view.affine", [1]);
    expect(spaceMouseReportState().result).toBeNull();
  });

  it("measures the view's real speed from the camera, frame by frame", () => {
    startSpaceMouseReport(10);
    const turn = new THREE.Quaternion();
    for (let frame = 0; frame <= 60; frame += 1) {
      clock = 1000 + frame * (1000 / 60);
      turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(frame * 0.5));
      noteSpaceMouseViewCamera(turn, { x: frame * 0.2, y: 0, z: 0 });
    }
    clock = 2000;
    stopSpaceMouseReport();
    const summary = spaceMouseReportState().result!.summary;
    expect(summary.turnDegPerSecond).toBeCloseTo(30, 1);
    expect(summary.moveMmPerSecond).toBeCloseTo(12, 1);
    expect(summary.movingSeconds).toBeCloseTo(1, 2);
  });

  it("tells whether 3DxWare read the page's camera before each step, and measures its step both ways", () => {
    const { model } = cameraHost();
    startSpaceMouseReport(10);
    model.write("motion", true);
    // Read first, then a step of 2°: from the page's camera and nothing to compare with before it.
    model.read("view.affine");
    model.write("view.affine", turnedAbout(2));
    // No read, and 3DxWare's own camera went on to 4°: 2° from its last one, more from the page's (which took a quarter).
    model.write("view.affine", turnedAbout(4));
    stopSpaceMouseReport();
    const { frames } = spaceMouseReportState().result!.data;
    expect(frames).toHaveLength(2);
    expect(frames[0].readFirst).toBe(true);
    expect(frames[0].fromPage.deg).toBeCloseTo(2, 3);
    expect(frames[0].fromItsLast).toBeNull();
    expect(frames[0].applied.deg).toBeCloseTo(0.5, 3);
    expect(frames[1].readFirst).toBe(false);
    expect(frames[1].fromItsLast!.deg).toBeCloseTo(2, 3);
    expect(frames[1].fromPage.deg).toBeCloseTo(3.5, 3);
    expect(spaceMouseReportState().result!.summary.driverFramesReadFirst).toBe(1);
  });

  it("writes the set-up as recorded, the summary and everything recorded into the file", async () => {
    let way = "3dx";
    startSpaceMouseReport(10, async () => ({ way }));
    noteSpaceMouseDriverCall("write", "view.target", [1.23456, 2, 3]);
    way = "pad";
    stopSpaceMouseReport();
    await vi.waitFor(() => expect(spaceMouseReportState().result!.setup).not.toBeNull());
    // Changed after the recording: the file still says how it was recorded.
    way = "hid";
    const file = JSON.parse(spaceMouseReportFile(spaceMouseReportState().result!));
    expect(file.report).toBe("layerling-3d-mouse");
    expect(file.setup.way).toBe("pad");
    expect(file.setup.atStart.way).toBe("3dx");
    expect(file.calls[0].slice(1)).toEqual(["write", "view.target", [1.235, 2, 3]]);
    expect(file.summary.driverFrames).toBe(0);
  });

  it("says that nothing was read or drawn when nothing was", () => {
    const { model } = cameraHost();
    startSpaceMouseReport(10);
    model.write("motion", true);
    model.write("view.affine", turnedAbout(2));
    clock = 11000;
    stopSpaceMouseReport();
    const { summary, data } = spaceMouseReportState().result!;
    expect(data.frames[0].readFirst).toBe(false);
    expect(summary.framesPerSecond).toBe(0);
  });

  it("measures turns as angles", () => {
    expect(turnBetween([0, 0, 0, 1], [0, Math.sin(Math.PI / 8), 0, Math.cos(Math.PI / 8)])).toBeCloseTo(45, 6);
    expect(summarizeSpaceMouseRecording({ calls: [], callsDropped: 0, frames: [], framesDropped: 0, samples: [] }, 0).turnDegPerSecond).toBe(0);
  });
});

describe("in the 3D mouse settings", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;
  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;
    setSpaceMouseDriverSettings({ enabled: false });
  });

  it("offers Record with Through 3DxWare ticked, and Save once a recording is done", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    setSpaceMouseDriverSettings({ enabled: true });
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    act(() => root!.render(createElement(SpaceMouseSetting)));
    const report = host.querySelector(".workspace-space-mouse-report")!;
    expect(report).not.toBeNull();
    const buttons = () => [...report.querySelectorAll("button")];
    act(() => buttons()[0].click());
    expect(spaceMouseReportRecording()).toBe(true);
    // While it records: Record only, and greyed out.
    expect(buttons()).toHaveLength(1);
    expect(buttons()[0].disabled).toBe(true);
    // The settings closed while it records: what is saved afterwards is still labelled as recorded.
    act(() => root!.unmount());
    await act(async () => stopSpaceMouseReport());
    await act(async () => setSpaceMouseDriverSettings({ enabled: false }));
    // Without WebHID and with 3DxWare unticked, the recording is still there to save.
    root = createRoot(host);
    act(() => root!.render(createElement(SpaceMouseSetting)));
    expect(host.querySelectorAll(".workspace-space-mouse-report button")).toHaveLength(2);
    act(() => root!.unmount());
    await vi.waitFor(() => expect(spaceMouseReportState().result!.setup).not.toBeNull());
    expect(spaceMouseReportState().result!.setup).toMatchObject({ way: "3dx", throughDriver: { ticked: true } });
    await act(async () => setSpaceMouseDriverSettings({ enabled: true }));
    root = createRoot(host);
    act(() => root!.render(createElement(SpaceMouseSetting)));
    const again = host.querySelector(".workspace-space-mouse-report")!;
    expect(again.querySelectorAll("button")).toHaveLength(2);
  });
});
