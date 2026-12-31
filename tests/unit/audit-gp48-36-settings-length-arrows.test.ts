// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { SettingsLengthInput, settingsLengthStep, type SettingsLengthWorkspace } from "@/components/workplane/SettingsLengthInput";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

const mmWs: SettingsLengthWorkspace = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 2 };
const cmWs: SettingsLengthWorkspace = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Metric (Default)", scale: "1:10 (centimeters)", accuracy: 2 };
const inFracWs: SettingsLengthWorkspace = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction", accuracy: 2 };
const inDecWs: SettingsLengthWorkspace = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal", accuracy: 2 };
const ftWs: SettingsLengthWorkspace = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (feet)", accuracy: 2 };

function renderInput(props: Parameters<typeof SettingsLengthInput>[0]) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => {
    root.render(createElement(SettingsLengthInput, props));
  });
  const input = host.querySelector("input")!;
  return {
    input,
    cleanup() {
      act(() => root.unmount());
      host.remove();
    },
  };
}

describe("Audit gp48-36: SettingsLengthInput ArrowUp/ArrowDown and short-range wheel steps", () => {
  it("steps displayed lengths with ArrowUp and ArrowDown and commits on Enter across mm, cm, fractional inches, decimal inches and feet", () => {
    const cases: Array<{ name: string; ws: SettingsLengthWorkspace; valueMm: number; minMm: number; maxMm: number; expectedUpMm: number }> = [
      { name: "mm", ws: mmWs, valueMm: 200, minMm: 60, maxMm: 5000, expectedUpMm: 201 },
      { name: "cm", ws: cmWs, valueMm: 200, minMm: 60, maxMm: 5000, expectedUpMm: 210 },
      { name: "in-frac", ws: inFracWs, valueMm: 203.2, minMm: 60, maxMm: 5000, expectedUpMm: 203.2 + 25.4 / 16 },
      { name: "in-dec", ws: inDecWs, valueMm: 203.2, minMm: 60, maxMm: 5000, expectedUpMm: 203.2 + 2.54 },
      { name: "ft", ws: ftWs, valueMm: 304.8, minMm: 60, maxMm: 5000, expectedUpMm: 304.8 + 30.48 },
    ];
    for (const c of cases) {
      const onCommitMm = vi.fn();
      const { input, cleanup } = renderInput({ valueMm: c.valueMm, workspace: c.ws, minMm: c.minMm, maxMm: c.maxMm, onCommitMm });
      try {
        act(() => { input.focus(); });
        act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true })); });
        act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
        expect(onCommitMm, c.name).toHaveBeenCalledTimes(1);
        expect(onCommitMm.mock.calls[0]![0], c.name).toBeCloseTo(c.expectedUpMm, 4);
      } finally {
        cleanup();
      }
    }
  });

  it("steps Unicode fractional inch display (7⅞) cleanly and cancels on Escape without committing", () => {
    const onCommitMm = vi.fn();
    const { input, cleanup } = renderInput({ valueMm: 200, workspace: inFracWs, minMm: 60, maxMm: 5000, onCommitMm });
    try {
      expect(input.value).toBe("7⅞");
      act(() => { input.focus(); });
      act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true })); });
      expect(Number(input.value)).toBeCloseTo(7.875 + 1 / 16, 6);
      // Escape reverts the arrow-stepped draft and does not commit.
      act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
      expect(input.value).toBe("7⅞");
      expect(onCommitMm).not.toHaveBeenCalled();
    } finally {
      cleanup();
    }
  });

  it("uses fine steps for short-range fields like printer play (0..1 mm) in both data-wheel-step and ArrowUp", () => {
    expect(settingsLengthStep(mmWs, "length", 0, 1)).toBe(0.01);
    expect(settingsLengthStep(inDecWs, "length", 0, 1 / 25.4)).toBe(0.001);
    expect(settingsLengthStep(ftWs, "length", 0, 1 / 304.8)).toBe(0.0001);

    const onCommitMm = vi.fn();
    const play = renderInput({ valueMm: 0.15, workspace: mmWs, minMm: 0, maxMm: 1, trimTrailingZeros: true, onCommitMm });
    try {
      expect(play.input.dataset.wheelStep).toBe("0.01");
      act(() => { play.input.focus(); });
      act(() => { play.input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true })); });
      expect(play.input.value).toBe("0.16");
      act(() => { play.input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true })); });
      expect(play.input.value).toBe("0.15");
    } finally {
      play.cleanup();
    }

    // Normal plate width keeps data-wheel-step="length".
    const plate = renderInput({ valueMm: 200, workspace: mmWs, minMm: 60, maxMm: 5000, onCommitMm });
    try {
      expect(plate.input.dataset.wheelStep).toBe("length");
    } finally {
      plate.cleanup();
    }
  });
});
