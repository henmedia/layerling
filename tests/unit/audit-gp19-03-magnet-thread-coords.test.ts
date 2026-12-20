// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { ThreadInsertPanel } from "@/components/workplane/ThreadInsertPanel";
import { setLanguage } from "@/lib/i18n";
import { MAGNET_POCKET_DEFAULTS } from "@/lib/magnetPocket";
import { displayToMillimeters, parseLengthInput } from "@/lib/measurementUnits";
import { THREAD_INSERT_SIZES } from "@/lib/threadInsert";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(async () => {
  while (cleanups.length) cleanups.pop()!();
  await setLanguage("en", false);
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

function setInput(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function coordInput(host: HTMLElement, axis: "X" | "Y") {
  return Array.from(host.querySelectorAll("label"))
    .find((label) => label.querySelector("span")?.textContent?.startsWith(`${axis} (`))!
    .querySelector("input")!;
}

function ws(units: WorkplaneWorkspaceSettings["units"], scale: WorkplaneWorkspaceSettings["scale"]): WorkplaneWorkspaceSettings {
  return { ...DEFAULT_WORKPLANE_WORKSPACE, units, scale };
}

function magnetProps(overrides: Record<string, unknown> = {}) {
  return {
    targetName: "Box",
    spec: MAGNET_POCKET_DEFAULTS,
    both: false,
    partner: { state: "none" as const },
    partnerResult: null,
    result: null,
    ready: true,
    busy: false,
    made: 0,
    coordinates: { x: 1000, y: 1250 },
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    corner: "bl" as const,
    allCorners: false,
    cornersProblem: null,
    centerAvailable: true,
    onSpec: () => {},
    onBoth: () => {},
    onCoordinates: () => {},
    onCorner: () => {},
    onAllCorners: () => {},
    onCenter: () => {},
    onRepick: () => {},
    onApply: () => {},
    onCancel: () => {},
    ...overrides,
  };
}

function threadProps(overrides: Record<string, unknown> = {}) {
  return {
    targetName: "Box",
    preset: THREAD_INSERT_SIZES[0].name,
    customDiameter: "",
    customLength: "",
    spec: THREAD_INSERT_SIZES[0],
    result: null,
    ready: true,
    busy: false,
    made: 0,
    coordinates: { x: 1000, y: 1250 },
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    corner: "bl" as const,
    allCorners: false,
    cornersProblem: null,
    centerAvailable: true,
    onPreset: () => {},
    onCustomDiameter: () => {},
    onCustomLength: () => {},
    onCoordinates: () => {},
    onCorner: () => {},
    onAllCorners: () => {},
    onCenter: () => {},
    onRepick: () => {},
    onApply: () => {},
    onCancel: () => {},
    ...overrides,
  };
}

describe("Audit gp19-03: MagnetPocketPanel and ThreadInsertPanel coordinate formatting", () => {
  it.each(["en", "de"] as const)("omits thousands grouping in %s so 1000 mm does not parse back as 1 mm", async (lang) => {
    await setLanguage(lang, false);
    const onMagnetCoords = vi.fn();
    const magnetHost = mount(createElement(MagnetPocketPanel, magnetProps({ onCoordinates: onMagnetCoords })));
    const mx = coordInput(magnetHost, "X");
    const my = coordInput(magnetHost, "Y");
    expect(mx.value).toBe("1000");
    expect(my.value).toBe("1250");
    expect(parseLengthInput(mx.value, DEFAULT_WORKPLANE_WORKSPACE)).toBe(1000);
    act(() => mx.focus());
    setInput(mx, "999");
    setInput(mx, mx.value === "999" ? "1000" : mx.value);
    expect(onMagnetCoords).toHaveBeenLastCalledWith(1000, 1250);

    const onThreadCoords = vi.fn();
    const threadHost = mount(createElement(ThreadInsertPanel, threadProps({ onCoordinates: onThreadCoords })));
    const tx = coordInput(threadHost, "X");
    const ty = coordInput(threadHost, "Y");
    expect(tx.value).toBe("1000");
    expect(ty.value).toBe("1250");
    expect(parseLengthInput(tx.value, DEFAULT_WORKPLANE_WORKSPACE)).toBe(1000);
    act(() => tx.focus());
    setInput(tx, "999");
    setInput(tx, "1000");
    expect(onThreadCoords).toHaveBeenLastCalledWith(1000, 1250);
  });

  it("omits thousands grouping in MagnetPocketPanel diameter field", () => {
    const host = mount(createElement(MagnetPocketPanel, magnetProps({
      spec: { ...MAGNET_POCKET_DEFAULTS, diameter: 1000 },
    })));
    const diam = host.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!;
    expect(diam.value).toBe("1000");
  });

  it.each([
    [ws("Metric (Default)", "1:1000 (meters)"), "0.0004"],
    [ws("Imperial", "1:1 (feet)"), "0.00131"],
  ])("preserves sub-mm precision for 0.4 mm in %s", (workspace, expectedDisplay) => {
    const magnetHost = mount(createElement(MagnetPocketPanel, magnetProps({
      workspace,
      coordinates: { x: 0.4, y: 12.4 },
    })));
    const mx = coordInput(magnetHost, "X");
    expect(mx.value.replace(",", ".")).toBe(expectedDisplay);
    expect(displayToMillimeters(parseLengthInput(mx.value, workspace), workspace)).toBeCloseTo(0.4, 2);

    const threadHost = mount(createElement(ThreadInsertPanel, threadProps({
      workspace,
      coordinates: { x: 0.4, y: 12.4 },
    })));
    const tx = coordInput(threadHost, "X");
    expect(tx.value.replace(",", ".")).toBe(expectedDisplay);
    expect(displayToMillimeters(parseLengthInput(tx.value, workspace), workspace)).toBeCloseTo(0.4, 2);
  });

  it("keeps exact short inch coordinate display unchanged", () => {
    const inches = ws("Imperial", "1:1 (inches)");
    const magnetHost = mount(createElement(MagnetPocketPanel, magnetProps({
      workspace: inches,
      coordinates: { x: 25.4, y: 12.7 },
    })));
    expect(coordInput(magnetHost, "X").value).toBe("1");
    expect(coordInput(magnetHost, "Y").value.replace(",", ".")).toBe("0.5");

    const threadHost = mount(createElement(ThreadInsertPanel, threadProps({
      workspace: inches,
      coordinates: { x: 25.4, y: 6.35 },
    })));
    expect(coordInput(threadHost, "X").value).toBe("1");
    expect(coordInput(threadHost, "Y").value.replace(",", ".")).toBe("0.25");
  });
});
