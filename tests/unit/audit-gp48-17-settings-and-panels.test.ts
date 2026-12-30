// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ensureLanguageLoaded, setLanguage } from "@/lib/i18n";
import { installWheelForNumberFields } from "@/lib/wheelAnyField";
import { MIN_BOOLEAN_TRIANGLE_LIMIT } from "@/lib/workplaneSettings";
import { setLengthUnit } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { WheelStepField, WorkspaceSettingsModal } from "@/components/workplane/WorkspaceSettingsModal";
import { LidPanel } from "@/components/workplane/LidPanel";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { localizedError } from "@/lib/userErrors";
import { LID_DEFAULTS } from "@/lib/lidTool";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MM_WS: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE };
const IN_FRAC_WS: WorkplaneWorkspaceSettings = { ...MM_WS, units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction" };
const IN_DEC_WS: WorkplaneWorkspaceSettings = { ...MM_WS, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" };

let root: Root | null = null;
let host: HTMLElement | null = null;

function mount(el: ReturnType<typeof createElement>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(el));
  return host;
}

function unmount() {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
}

function setInputValue(input: HTMLInputElement, value: string) {
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!;
  desc.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

beforeAll(async () => {
  await ensureLanguageLoaded("de");
  await ensureLanguageLoaded("ar");
});

beforeEach(() => {
  setLanguage("en", false);
  setLengthUnit(MM_WS);
});

afterEach(() => {
  unmount();
  setLanguage("en", false);
  setLengthUnit(MM_WS);
});

describe("GP48-17: WorkspaceSettingsModal, LidSplitCountsField, and tight-bend unit", () => {
  it("focusing and blurring WorkspaceSettingsModal fields without edits changes nothing (no rounding creep or printer wipe)", () => {
    const onWsChange = vi.fn();
    const ws: WorkplaneWorkspaceSettings = {
      ...MM_WS,
      printer: "bambu-x1c",
      width: 256.004,
      depth: 256.004,
      sizePreset: "Custom",
      gridBlockPreset: "Custom",
      gridBlockSize: 5.004,
      historyLimit: 123,
      booleanTriangleLimit: 123456,
    };
    const c = mount(createElement(WorkspaceSettingsModal, {
      workspace: ws,
      snap: "1.0 mm",
      onWorkspaceChange: onWsChange,
      onSnapChange: vi.fn(),
      onClose: vi.fn(),
    }));

    const navs = Array.from(c.querySelectorAll<HTMLButtonElement>(".workspace-settings-nav button, nav button"));
    for (const nav of navs) {
      act(() => nav.click());
      const inputs = Array.from(c.querySelectorAll<HTMLInputElement>("input[type='text'], input[type='number']"));
      for (const inp of inputs) {
        if (inp.placeholder && /search|filter/i.test(inp.placeholder)) continue;
        onWsChange.mockClear();
        for (let i = 0; i < 5; i++) {
          act(() => { inp.focus(); });
          act(() => { inp.blur(); });
        }
        expect(onWsChange, `untouched blur in tab ${nav.textContent?.trim()} (val=${inp.value})`).not.toHaveBeenCalled();
      }
    }
  });

  it("parses Arabic digits, formulas, and thousands separators in WorkspaceSettingsModal custom limits and unit paste in WheelStepField", () => {
    // WheelStepField pastes mm in inch workspace
    const onWheel = vi.fn();
    const wc = mount(createElement(WheelStepField, {
      id: "ws-wheel-step",
      label: "Field step",
      description: "desc",
      value: 1,
      unitLabel: "in",
      perUnit: 25.4,
      parseWorkspace: IN_DEC_WS,
      allowAuto: true,
      onChange: onWheel,
    }));
    const wInput = wc.querySelector<HTMLInputElement>("input")!;
    act(() => { wInput.focus(); setInputValue(wInput, "0.5 mm"); wInput.blur(); });
    expect(onWheel).toHaveBeenCalledWith(0.5);
    unmount();

    // Custom boolean limit & history limit accept Arabic digits and thousands separators (not truncating 500,000 -> 500)
    const onWsChange = vi.fn();
    const ws: WorkplaneWorkspaceSettings = {
      ...MM_WS,
      historyLimit: 123,
      booleanTriangleLimit: 123456,
    };
    const c = mount(createElement(WorkspaceSettingsModal, {
      workspace: ws,
      snap: "1.0 mm",
      onWorkspaceChange: onWsChange,
      onSnapChange: vi.fn(),
      onClose: vi.fn(),
    }));
    const navs = Array.from(c.querySelectorAll<HTMLButtonElement>(".workspace-settings-nav button, nav button"));
    const appearanceNav = navs.find((b) => /appearance/i.test(b.textContent ?? ""))!;
    act(() => appearanceNav.click());
    const boolInput = c.querySelector<HTMLInputElement>(".workspace-history-custom input")!;
    expect(boolInput.type).toBe("text");
    act(() => { boolInput.focus(); setInputValue(boolInput, "500,000"); boolInput.blur(); });
    expect(onWsChange).toHaveBeenLastCalledWith(expect.objectContaining({ booleanTriangleLimit: 500000 }));
    // As a number field it stepped by 10,000 with the arrow keys and the wheel; that stays.
    expect(boolInput.dataset.wheelStep).toBe("10000");
    const removeWheel = installWheelForNumberFields(window);
    act(() => { boolInput.focus(); setInputValue(boolInput, "20000"); });
    for (let notch = 0; notch < 4; notch += 1) act(() => { boolInput.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true })); });
    expect(Number(boolInput.value)).toBe(MIN_BOOLEAN_TRIANGLE_LIMIT);
    removeWheel();
    act(() => { setInputValue(boolInput, "500,000"); boolInput.blur(); });
    act(() => { boolInput.focus(); boolInput.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    act(() => boolInput.blur());
    expect(onWsChange).toHaveBeenLastCalledWith(expect.objectContaining({ booleanTriangleLimit: 510000 }));

    const historyNav = navs.find((b) => /history/i.test(b.textContent ?? ""))!;
    act(() => historyNav.click());
    const histInput = c.querySelector<HTMLInputElement>(".workspace-history-custom input")!;
    expect(histInput.type).toBe("text");
    act(() => { histInput.focus(); setInputValue(histInput, "٥٠٠"); histInput.blur(); });
    expect(onWsChange).toHaveBeenLastCalledWith(expect.objectContaining({ historyLimit: 500 }));
  });

  it("parses Arabic digits and Arabic comma in LidSplitCountsField", () => {
    const onChange = vi.fn();
    const c = mount(createElement(LidPanel, {
      targetName: "Box",
      settings: { ...LID_DEFAULTS, split: "custom", splitCounts: [2, 1] },
      workspace: MM_WS,
      busy: false,
      error: null,
      onChange,
      onApply: vi.fn(),
      onCancel: vi.fn(),
    }));
    const splitInput = c.querySelector<HTMLInputElement>('[data-testid="lid-split-counts"]')!;
    expect(splitInput).toBeTruthy();
    act(() => { setInputValue(splitInput, "٢، ١"); });
    expect(onChange).toHaveBeenCalledWith({ splitCounts: [2, 1] });
    act(() => { setInputValue(splitInput, "٣, ٢"); });
    expect(onChange).toHaveBeenCalledWith({ splitCounts: [3, 2] });
  });

  it("formats tight-bend fillet error in the active workspace length unit instead of hardcoding mm", () => {
    const raw = "The selected edges bend tighter than the fillet radius: the tightest bend has a radius of 2.54 mm. Choose a radius smaller than that, or make that bend rounder.";

    // Default mm in German keeps "2,54 mm"
    setLanguage("de", false);
    setLengthUnit(MM_WS);
    expect(cadModifierUserErrorMessage(raw, "fillet")).toContain("2,54 mm");
    expect(localizedError(raw)).toContain("2,54 mm");

    // Imperial decimal inches converts 2.54 mm -> "0.1 in" (no mm left over!)
    setLanguage("en", false);
    setLengthUnit(IN_DEC_WS);
    const inMsg1 = cadModifierUserErrorMessage(raw, "fillet");
    const inMsg2 = localizedError(raw);
    expect(inMsg1).toContain("0.1 in");
    expect(inMsg1).not.toContain(" mm");
    expect(inMsg2).toContain("0.1 in");
    expect(inMsg2).not.toContain(" mm");

    // Imperial fractional inches converts 2.54 mm -> "3/32 in" (no mm left over!)
    setLengthUnit(IN_FRAC_WS);
    expect(cadModifierUserErrorMessage(raw, "fillet")).toContain("3/32 in");
    expect(cadModifierUserErrorMessage(raw, "fillet")).not.toContain(" mm");
  });
});
