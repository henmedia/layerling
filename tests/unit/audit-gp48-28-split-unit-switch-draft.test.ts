// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { SplitPanel } from "@/components/workplane/SplitPanel";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement | null = null;
let root: ReturnType<typeof createRoot> | null = null;

afterEach(() => {
  if (root) act(() => root!.unmount());
  root = null;
  host?.remove();
  host = null;
});

const BASE_CONNECTORS = {
  kind: "none" as const,
  count: 0,
  diameter: 4,
  depth: 6,
  clearance: 0.2,
  dowelFilament: false,
  dowelBase: false,
  lipWidth: 0,
  dovetailWidth: 10,
  dovetailDepth: 6,
  dovetailAngle: 15,
  dovetailStop: 0,
  dovetailStopEnd: "a" as const,
  dovetailAutoTurn: true,
  dovetailTurn: 0,
  teethShape: "zigzag" as const,
  teethDepth: 4,
  teethTurn: 0,
  teethEdge: 0,
  magnetDiameter: 6,
  magnetHeight: 2,
  magnetWall: 0.8,
  magnetClearance: 0.15,
  magnetWell: false,
  snapDepth: 5,
  snapThickness: 1.6,
  snapHold: 0.8,
};

function makeProps(
  workspace: WorkplaneWorkspaceSettings,
  onPositionChange: (value: number) => void,
  extra: Record<string, unknown> = {},
) {
  return {
    mode: "split" as const,
    axis: "x" as const,
    position: 25.4,
    min: -100,
    max: 100,
    rotation: [0, 0] as [number, number],
    pieces: 2,
    stretch: 10,
    stretchFill: "cut" as const,
    stretchPeriod: 0,
    connectors: BASE_CONNECTORS,
    fitBed: { width: 220, depth: 220, height: 0, round: false },
    fitMargin: 2,
    fitPlan: null,
    fitOverhang: false,
    fitRefusal: null,
    colorFit: false,
    colorDepth: 0,
    colorList: [],
    colorRefusal: null,
    seeThrough: false,
    busy: false,
    error: null,
    workspace,
    onModeChange: () => {},
    onAxisChange: () => {},
    onPositionChange,
    onFlip: () => {},
    onRotationChange: () => {},
    onPiecesChange: () => {},
    onStretchChange: () => {},
    onStretchFillChange: () => {},
    onStretchPeriodChange: () => {},
    onConnectorsChange: () => {},
    onFitBedChange: () => {},
    onFitMarginChange: () => {},
    onColorFitChange: () => {},
    onColorDepthChange: () => {},
    onSeeThroughChange: () => {},
    onApply: () => {},
    onCancel: () => {},
    ...extra,
  };
}

describe("Audit gp48-28: SplitPanel converts edited length drafts when workspace unit changes", () => {
  it("converts an open edited position draft from mm to inches instead of re-reading mm as inches", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const commits: number[] = [];
    const mmWs: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)" };
    const inWs: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" };
    const render = (ws: WorkplaneWorkspaceSettings) => {
      act(() => {
        root!.render(React.createElement(SplitPanel, makeProps(ws, (v) => commits.push(v))));
      });
    };
    render(mmWs);
    const input = host.querySelector<HTMLInputElement>(".split-position-value input")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      input.focus();
    });
    act(() => {
      setter.call(input, "50.8");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    render(inWs);
    expect(input.value).toBe("2.00");
    act(() => {
      input.blur();
    });
    expect(commits).toHaveLength(1);
    expect(commits[0]).toBeCloseTo(50.8, 3);
  });

  it("converts an open edited From-face draft from mm to inches instead of re-reading mm as inches", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const commits: number[] = [];
    const mmWs: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)" };
    const inWs: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" };
    const render = (ws: WorkplaneWorkspaceSettings) => {
      act(() => {
        root!.render(
          React.createElement(
            SplitPanel,
            makeProps(ws, (v) => commits.push(v), {
              facePosition: 0,
            }),
          ),
        );
      });
    };
    render(mmWs);
    const input = host.querySelector<HTMLInputElement>(".split-position-face input")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      input.focus();
    });
    act(() => {
      setter.call(input, "25.4");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    render(inWs);
    expect(input.value).toBe("1.00");
    act(() => {
      input.blur();
    });
    expect(commits).toHaveLength(1);
    expect(commits[0]).toBeCloseTo(25.4, 3);
  });
});
