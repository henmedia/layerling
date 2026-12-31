// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StartPageSettings } from "@/components/StartPageSettings";
import { PrinterPlaySetting } from "@/components/workplane/PrinterPlaySetting";
import { formatSettingsLength } from "@/components/workplane/SettingsLengthInput";
import { SnapGridControl } from "@/components/workplane/SnapGridMenu";
import { WheelStepField, WorkspaceSettingsModal } from "@/components/workplane/WorkspaceSettingsModal";
import { applySettingsFile, browserSettingsFile } from "@/lib/applySettingsFile";
import { setLanguage, t } from "@/lib/i18n";
import { currentLengthDisplayUnit, lengthDisplayUnit, setLengthUnit } from "@/lib/measurementUnits";
import { PRINTER_PRESETS } from "@/lib/printerPresets.generated";
import { getPrinterPlayFor, replacePrinterPlays, setPrinterPlayFor } from "@/lib/printerPlay";
import { parseSettingsFile, settingsFileText } from "@/lib/settingsFile";
import { installWheelForNumberFields } from "@/lib/wheelAnyField";
import { currentWheelSettings, setWheelSettings } from "@/lib/wheelValueStep";
import {
  customSnapGridLabel,
  DEFAULT_SNAP_GRID,
  DEFAULT_WORKPLANE_WORKSPACE,
  MAX_WORKSPACE_SIZE,
  MIN_WORKSPACE_SIZE,
  saveWorkspaceDefault,
} from "@/lib/workplaneSettings";
import type { GridSize, WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

type UnitCase = {
  name: string;
  patch: Partial<WorkplaneWorkspaceSettings>;
  unitLabel: string;
  perUnit: number;
  /** Sample typed value for a medium length (e.g. 100..254 mm) and its expected mm. */
  mediumTyped: string;
  mediumExpectedMm: number;
  /** Sample typed value for a small length (e.g. 0.5..12.7 mm) and its expected mm. */
  smallTyped: string;
  smallExpectedMm: number;
  /** Sample typed value for printer play (0..1 mm) and its expected mm. */
  playTyped: string;
  playExpectedMm: number;
};

const UNIT_CASES: UnitCase[] = [
  {
    name: "mm",
    patch: { units: "Metric (Default)", scale: "1:1 (millimeters)", accuracy: 2, inchFormat: "fraction" },
    unitLabel: "mm",
    perUnit: 1,
    mediumTyped: "254",
    mediumExpectedMm: 254,
    smallTyped: "12.7",
    smallExpectedMm: 12.7,
    playTyped: "0.25",
    playExpectedMm: 0.25,
  },
  {
    name: "cm",
    patch: { units: "Metric (Default)", scale: "1:10 (centimeters)", accuracy: 2, inchFormat: "fraction" },
    unitLabel: "cm",
    perUnit: 10,
    mediumTyped: "25.4",
    mediumExpectedMm: 254,
    smallTyped: "1.27",
    smallExpectedMm: 12.7,
    playTyped: "0.025",
    playExpectedMm: 0.25,
  },
  {
    name: "m",
    patch: { units: "Metric (Default)", scale: "1:1000 (meters)", accuracy: 2, inchFormat: "fraction" },
    unitLabel: "m",
    perUnit: 1000,
    mediumTyped: "0.254",
    mediumExpectedMm: 254,
    smallTyped: "0.0127",
    smallExpectedMm: 12.7,
    playTyped: "0.00025",
    playExpectedMm: 0.25,
  },
  {
    name: "in (decimal)",
    patch: { units: "Imperial", scale: "1:1 (inches)", accuracy: 2, inchFormat: "decimal" },
    unitLabel: "in",
    perUnit: 25.4,
    mediumTyped: "10",
    mediumExpectedMm: 254,
    smallTyped: "0.5",
    smallExpectedMm: 12.7,
    playTyped: "0.02",
    playExpectedMm: 0.508,
  },
  {
    name: "in (fraction)",
    patch: { units: "Imperial", scale: "1:1 (inches)", accuracy: 2, inchFormat: "fraction" },
    unitLabel: "in",
    perUnit: 25.4,
    mediumTyped: "10",
    mediumExpectedMm: 254,
    smallTyped: "1/2",
    smallExpectedMm: 12.7,
    playTyped: "1/32",
    playExpectedMm: 0.794,
  },
  {
    name: "ft",
    patch: { units: "Imperial", scale: "1:1 (feet)", accuracy: 2, inchFormat: "fraction" },
    unitLabel: "ft",
    perUnit: 304.8,
    mediumTyped: "1",
    mediumExpectedMm: 304.8,
    smallTyped: "0.1",
    smallExpectedMm: 30.48,
    playTyped: "0.002",
    playExpectedMm: 0.61,
  },
  {
    name: "stud",
    patch: { units: "Bricks", scale: "1:1 (studs)", accuracy: 2, inchFormat: "fraction" },
    unitLabel: "stud",
    perUnit: 8,
    mediumTyped: "30",
    mediumExpectedMm: 240,
    smallTyped: "2",
    smallExpectedMm: 16,
    playTyped: "0.025",
    playExpectedMm: 0.2,
  },
];

let root: Root | null = null;
let host: HTMLDivElement | null = null;

function mount(element: ReturnType<typeof createElement>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(element));
  return host;
}

function rerender(element: ReturnType<typeof createElement>) {
  act(() => root!.render(element));
}

function unmount() {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
}

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function setSelectValue(select: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
  setter.call(select, value);
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

function typeAndBlur(input: HTMLInputElement, value: string) {
  act(() => {
    input.focus();
    setInputValue(input, value);
  });
  act(() => {
    input.blur();
  });
}

function clickTab(container: HTMLElement, sectionLabelKey: Parameters<typeof t>[0]) {
  const label = t(sectionLabelKey);
  const button = [...container.querySelectorAll<HTMLButtonElement>(".workspace-settings-nav button")].find(
    (entry) => entry.getAttribute("data-help") === label,
  );
  expect(button, `tab ${label}`).toBeTruthy();
  act(() => button!.click());
}

function inputByLabel(container: HTMLElement, labelText: string): HTMLInputElement {
  for (const label of container.querySelectorAll<HTMLLabelElement>("label")) {
    const firstSpan = label.querySelector("span");
    if (firstSpan && firstSpan.textContent?.trim() === labelText) {
      const input = label.querySelector<HTMLInputElement>('input[type="text"]');
      if (input) return input;
    }
  }
  throw new Error(`Input not found for label "${labelText}"`);
}

function makeModalProps(workspace: WorkplaneWorkspaceSettings, overrides: Partial<Parameters<typeof WorkspaceSettingsModal>[0]> = {}) {
  return {
    workspace,
    snap: DEFAULT_SNAP_GRID as GridSize,
    themePreference: "system" as const,
    moveDimensionsEnabled: true,
    originDimensionsEnabled: false,
    startInPerspective: true,
    onWorkspaceChange: vi.fn(),
    onSnapChange: vi.fn(),
    onMoveDimensionsEnabledChange: vi.fn(),
    onOriginDimensionsEnabledChange: vi.fn(),
    onStartInPerspectiveChange: vi.fn(),
    hasStartView: false,
    onResetStartView: vi.fn(),
    onMakeDefault: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  setLanguage("en", false);
  setPrinterPlayFor("", null);
  replacePrinterPlays({});
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
  setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 1 });
});

afterEach(() => {
  unmount();
  window.localStorage.clear();
  setLanguage("en", false);
  setPrinterPlayFor("", null);
  replacePrinterPlays({});
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
  setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 1 });
});

describe("Audit gp48-29: WorkspaceSettingsModal length fields speak the chosen unit", () => {
  for (const uc of UNIT_CASES) {
    it(`formats, parses, and preserves untouched values across all length fields in ${uc.name}`, () => {
      const printerId = PRINTER_PRESETS[0].id;
      const baseWs: WorkplaneWorkspaceSettings = {
        ...DEFAULT_WORKPLANE_WORKSPACE,
        ...uc.patch,
        printer: printerId,
        width: 256.004,
        depth: 203.204,
        sizePreset: "Custom",
        gridBlockPreset: "Custom",
        gridBlockSize: 15.204,
        wheelFieldStep: 25.4,
        wheelDragStep: 0.01,
        customSnapGrids: [{ name: "MX", size: 19.05 }],
        shapeCustomizations: {
          box: { width: 38.1, depth: 25.4, height: 19.05, maxDimension: 300 },
        },
      };
      setPrinterPlayFor(printerId, 0.2);

      const onWorkspaceChange = vi.fn();
      const c = mount(createElement(WorkspaceSettingsModal, makeModalProps(baseWs, { onWorkspaceChange })));

      // 1. Measurement tab: wheelFieldStep, wheelDragStep, customSnapGrid
      clickTab(c, "workspace.measurement");
      const wheelField = c.querySelector<HTMLInputElement>("#workspace-wheel-field-step")!;
      const wheelDrag = c.querySelector<HTMLInputElement>("#workspace-wheel-drag-step")!;
      const customSnap = c.querySelector<HTMLInputElement>(".workspace-custom-snap-row label input[type='text']")!;
      expect(wheelField.value).toBe(formatSettingsLength(25.4, baseWs, { trimTrailingZeros: true }));
      expect(wheelDrag.value).toBe(formatSettingsLength(0.01, baseWs, { trimTrailingZeros: true }));
      // Non-zero fine step never formats as "0", even in fractional inches.
      expect(wheelDrag.value).not.toBe("0");
      expect(customSnap.value).toBe(formatSettingsLength(19.05, baseWs, { trimTrailingZeros: true }));
      expect(c.querySelector(".workspace-custom-snap-row label span")?.textContent).toBe(uc.unitLabel);

      // Untouched blur changes nothing.
      for (const inp of [wheelField, wheelDrag, customSnap]) {
        act(() => inp.focus());
        act(() => inp.blur());
      }
      expect(onWorkspaceChange).not.toHaveBeenCalled();

      // Typing in chosen unit commits exact mm.
      typeAndBlur(wheelField, uc.smallTyped);
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(expect.objectContaining({ wheelFieldStep: uc.smallExpectedMm }));
      onWorkspaceChange.mockClear();

      typeAndBlur(wheelDrag, uc.smallTyped);
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(expect.objectContaining({ wheelDragStep: uc.smallExpectedMm }));
      onWorkspaceChange.mockClear();

      typeAndBlur(customSnap, uc.smallTyped);
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ customSnapGrids: [{ name: "MX", size: uc.smallExpectedMm }] }),
      );
      onWorkspaceChange.mockClear();

      // Explicit "10 mm" typed under any unit commits exact 10 mm.
      typeAndBlur(wheelField, "10 mm");
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(expect.objectContaining({ wheelFieldStep: 10 }));
      onWorkspaceChange.mockClear();

      typeAndBlur(customSnap, "10 mm");
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ customSnapGrids: [{ name: "MX", size: 10 }] }),
      );
      onWorkspaceChange.mockClear();

      // 2. Workplane tab: PrinterPlaySetting, width, depth, custom gridBlockSize
      clickTab(c, "workspace.workplane");
      const playInput = c.querySelector<HTMLInputElement>("#workspace-printer-play-input")!;
      const widthInput = inputByLabel(c, t("workspace.width"));
      const depthInput = inputByLabel(c, t("workspace.length"));
      const blockInput = inputByLabel(c, t("workspace.blockSize"));

      expect(playInput.value).toBe(formatSettingsLength(0.2, baseWs, { trimTrailingZeros: true }));
      expect(playInput.value).not.toBe("0");
      expect(c.querySelector(".workspace-printer-play-field > span")?.textContent).toBe(`${uc.unitLabel} per side`);
      expect(widthInput.value).toBe(formatSettingsLength(256.004, baseWs));
      expect(depthInput.value).toBe(formatSettingsLength(203.204, baseWs));
      expect(blockInput.value).toBe(formatSettingsLength(15.204, baseWs));

      // Untouched blur keeps exact mm and never wipes printer.
      for (const inp of [playInput, widthInput, depthInput, blockInput]) {
        act(() => inp.focus());
        act(() => inp.blur());
      }
      expect(onWorkspaceChange).not.toHaveBeenCalled();
      expect(getPrinterPlayFor(printerId)).toBe(0.2);

      // Typed values commit exact mm.
      typeAndBlur(playInput, uc.playTyped);
      expect(getPrinterPlayFor(printerId)).toBe(uc.playExpectedMm);
      typeAndBlur(playInput, "0.2 mm");
      expect(getPrinterPlayFor(printerId)).toBe(0.2);

      typeAndBlur(widthInput, uc.mediumTyped);
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(expect.objectContaining({ width: uc.mediumExpectedMm }));
      onWorkspaceChange.mockClear();

      typeAndBlur(depthInput, uc.mediumTyped);
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(expect.objectContaining({ depth: uc.mediumExpectedMm }));
      onWorkspaceChange.mockClear();

      typeAndBlur(blockInput, uc.smallTyped);
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(expect.objectContaining({ gridBlockSize: uc.smallExpectedMm }));
      onWorkspaceChange.mockClear();

      // Explicit mm typed under inches/feet/cm/m/stud commits exact mm.
      typeAndBlur(widthInput, "100 mm");
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(expect.objectContaining({ width: 100 }));
      onWorkspaceChange.mockClear();

      typeAndBlur(blockInput, "10 mm");
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(expect.objectContaining({ gridBlockSize: 10 }));
      onWorkspaceChange.mockClear();

      // 3. Shapes tab: box width/depth/height, custom size limit, and special length fields
      clickTab(c, "workspace.shapeDefaults");
      const boxWidth = inputByLabel(c, t("prop.width"));
      const boxLength = inputByLabel(c, t("prop.length"));
      const boxHeight = inputByLabel(c, t("prop.height"));
      const limitInput = c.querySelector<HTMLInputElement>(".workspace-shape-limit input[type='text']")!;

      expect(boxWidth.value).toBe(formatSettingsLength(38.1, baseWs));
      expect(boxLength.value).toBe(formatSettingsLength(25.4, baseWs));
      expect(boxHeight.value).toBe(formatSettingsLength(19.05, baseWs));
      expect(limitInput.value).toBe(formatSettingsLength(300, baseWs));

      // App default caption follows chosen unit (never hardcoded mm when non-mm).
      const appDefaultCaption = c.querySelector(".workspace-shape-dimensions small")?.textContent ?? "";
      expect(appDefaultCaption).toContain(uc.unitLabel);

      // Untouched blur changes nothing.
      for (const inp of [boxWidth, boxLength, boxHeight, limitInput]) {
        act(() => inp.focus());
        act(() => inp.blur());
      }
      expect(onWorkspaceChange).not.toHaveBeenCalled();

      // Typing in chosen unit and with explicit "10 mm".
      typeAndBlur(boxWidth, uc.smallTyped);
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          shapeCustomizations: expect.objectContaining({
            box: expect.objectContaining({ width: uc.smallExpectedMm }),
          }),
        }),
      );
      onWorkspaceChange.mockClear();

      typeAndBlur(boxHeight, "10 mm");
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          shapeCustomizations: expect.objectContaining({
            box: expect.objectContaining({ height: 10 }),
          }),
        }),
      );
      onWorkspaceChange.mockClear();

      typeAndBlur(limitInput, uc.mediumTyped);
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          shapeCustomizations: expect.objectContaining({
            box: expect.objectContaining({ maxDimension: uc.mediumExpectedMm }),
          }),
        }),
      );
      onWorkspaceChange.mockClear();

      // Special length field with step=1 (skadisArm) must NOT round 25.4 mm to 25 mm!
      const shapePicker = c.querySelector<HTMLSelectElement>(".workspace-shape-picker select")!;
      act(() => setSelectValue(shapePicker, "skadis"));
      const skadisArmInput = inputByLabel(c, t("prop.skadisArm"));
      typeAndBlur(skadisArmInput, uc.smallTyped);
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          shapeCustomizations: expect.objectContaining({
            skadis: expect.objectContaining({ skadisArm: uc.smallExpectedMm }),
          }),
        }),
      );
      onWorkspaceChange.mockClear();

      typeAndBlur(skadisArmInput, "10 mm");
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          shapeCustomizations: expect.objectContaining({
            skadis: expect.objectContaining({ skadisArm: 10 }),
          }),
        }),
      );

      unmount();
    });
  }

  it("converts typed text in an open field when switching units, and leaves untouched open fields unchanged", () => {
    const mmWs: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      width: 256.004,
      depth: 200,
      sizePreset: "Custom",
      gridBlockPreset: "Custom",
      gridBlockSize: 12.7,
      wheelFieldStep: 25.4,
      customSnapGrids: [{ name: "Key", size: 19.05 }],
      shapeCustomizations: { box: { width: 50.8, maxDimension: 508 } },
    };
    const inDecWs: WorkplaneWorkspaceSettings = {
      ...mmWs,
      units: "Imperial",
      scale: "1:1 (inches)",
      inchFormat: "decimal",
    };
    const inFracWs: WorkplaneWorkspaceSettings = {
      ...inDecWs,
      inchFormat: "fraction",
    };

    const onWorkspaceChange = vi.fn();
    const c = mount(createElement(WorkspaceSettingsModal, makeModalProps(mmWs, { onWorkspaceChange })));

    // 1. Plate width: open, type "254" (mm), switch to decimal inches -> "10.00", switch to fractional inches -> "10", blur -> 254 mm!
    clickTab(c, "workspace.workplane");
    const widthInput = inputByLabel(c, t("workspace.width"));
    act(() => {
      widthInput.focus();
      setInputValue(widthInput, "254");
    });
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(inDecWs, { onWorkspaceChange })));
    expect(widthInput.value).toBe("10.00");
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(inFracWs, { onWorkspaceChange })));
    expect(widthInput.value).toBe("10");
    act(() => widthInput.blur());
    expect(onWorkspaceChange).toHaveBeenLastCalledWith(expect.objectContaining({ width: 254 }));
    onWorkspaceChange.mockClear();

    // 2. Untouched open field refreshes display on unit switch and still commits nothing on blur.
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(mmWs, { onWorkspaceChange })));
    const depthInput = inputByLabel(c, t("workspace.length"));
    act(() => depthInput.focus());
    expect(depthInput.value).toBe("200.00");
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(inDecWs, { onWorkspaceChange })));
    expect(depthInput.value).toBe("7.87");
    act(() => depthInput.blur());
    expect(onWorkspaceChange).not.toHaveBeenCalled();

    // 3. WheelStepField converts open draft across unit switch.
    clickTab(c, "workspace.measurement");
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(mmWs, { onWorkspaceChange })));
    const wheelField = c.querySelector<HTMLInputElement>("#workspace-wheel-field-step")!;
    act(() => {
      wheelField.focus();
      setInputValue(wheelField, "12.7");
    });
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(inFracWs, { onWorkspaceChange })));
    expect(wheelField.value).toBe("½");
    act(() => wheelField.blur());
    expect(onWorkspaceChange).toHaveBeenLastCalledWith(expect.objectContaining({ wheelFieldStep: 12.7 }));
    onWorkspaceChange.mockClear();

    // 4. CustomSnapGridList converts open draft across unit switch.
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(mmWs, { onWorkspaceChange })));
    const customSnap = c.querySelector<HTMLInputElement>(".workspace-custom-snap-row label input[type='text']")!;
    act(() => {
      customSnap.focus();
      setInputValue(customSnap, "19.05");
    });
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(inFracWs, { onWorkspaceChange })));
    expect(customSnap.value).toBe("¾");
    act(() => customSnap.blur());
    // 19.05 mm equals existing size -> no-op, so test with 25.4 mm!
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(mmWs, { onWorkspaceChange })));
    act(() => {
      customSnap.focus();
      setInputValue(customSnap, "25.4");
    });
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(inDecWs, { onWorkspaceChange })));
    expect(customSnap.value).toBe("1");
    act(() => customSnap.blur());
    expect(onWorkspaceChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ customSnapGrids: [{ name: "Key", size: 25.4 }] }),
    );
    onWorkspaceChange.mockClear();

    // 5. PrinterPlaySetting converts open draft across unit switch.
    clickTab(c, "workspace.workplane");
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(mmWs, { onWorkspaceChange })));
    const playInput = c.querySelector<HTMLInputElement>("#workspace-printer-play-input")!;
    act(() => {
      playInput.focus();
      setInputValue(playInput, "0.254");
    });
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(inDecWs, { onWorkspaceChange })));
    expect(playInput.value).toBe("0.01");
    act(() => playInput.blur());
    expect(getPrinterPlayFor("")).toBe(0.254);

    // 6. Shape defaults field converts open draft across unit switch.
    clickTab(c, "workspace.shapeDefaults");
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(mmWs, { onWorkspaceChange })));
    const boxWidth = inputByLabel(c, t("prop.width"));
    act(() => {
      boxWidth.focus();
      setInputValue(boxWidth, "38.1");
    });
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(inFracWs, { onWorkspaceChange })));
    expect(boxWidth.value).toBe("1½");
    act(() => boxWidth.blur());
    expect(onWorkspaceChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        shapeCustomizations: expect.objectContaining({
          box: expect.objectContaining({ width: 38.1 }),
        }),
      }),
    );
  });

  it("sets sensible ranges and 1/16 in wheel steps in inches, and reset buttons restore exact mm defaults", () => {
    const inDecWs: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      units: "Imperial",
      scale: "1:1 (inches)",
      inchFormat: "decimal",
      width: 254,
      depth: 254,
      sizePreset: "Custom",
      gridBlockPreset: "Custom",
      gridBlockSize: 10,
      shapeCustomizations: { box: { width: 50.8 } },
    };
    setWheelSettings({ fieldStep: 0, dragStep: 0.01, turnStep: 0.1, millimetersPerUnit: 25.4 });
    const removeWheel = installWheelForNumberFields(window);
    const onWorkspaceChange = vi.fn();
    try {
      const c = mount(createElement(WorkspaceSettingsModal, makeModalProps(inDecWs, { onWorkspaceChange })));
      clickTab(c, "workspace.workplane");
      const widthInput = inputByLabel(c, t("workspace.width"));
      expect(widthInput.dataset.wheelStep).toBe("length");
      expect(Number(widthInput.dataset.wheelMin)).toBeCloseTo(MIN_WORKSPACE_SIZE / 25.4, 5);
      expect(Number(widthInput.dataset.wheelMax)).toBeCloseTo(MAX_WORKSPACE_SIZE / 25.4, 5);

      // One wheel notch up from 10 in -> 10.0625 in (1/16 in step) -> 255.5875 mm!
      act(() => {
        widthInput.focus();
        widthInput.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true }));
      });
      expect(Number(widthInput.value)).toBeCloseTo(10.0625, 6);
      act(() => widthInput.blur());
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(expect.objectContaining({ width: 255.5875 }));
      onWorkspaceChange.mockClear();

      // Reset grid restores exact 6.35 mm (1/4 in) in Imperial.
      const resetGridBtn = [...c.querySelectorAll<HTMLButtonElement>("button")].find((b) =>
        b.textContent?.includes(t("workspace.resetGrid")),
      )!;
      act(() => resetGridBtn.click());
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ gridBlockPreset: "1/4 in", gridBlockSize: 6.35 }),
      );
      onWorkspaceChange.mockClear();

      // Reset grid in cm restores exact 5 mm!
      const cmWs: WorkplaneWorkspaceSettings = {
        ...DEFAULT_WORKPLANE_WORKSPACE,
        units: "Metric (Default)",
        scale: "1:10 (centimeters)",
        gridBlockPreset: "Custom",
        gridBlockSize: 20,
      };
      rerender(createElement(WorkspaceSettingsModal, makeModalProps(cmWs, { onWorkspaceChange })));
      act(() => resetGridBtn.click());
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ gridBlockPreset: "5 mm", gridBlockSize: 5 }),
      );
      onWorkspaceChange.mockClear();

      // Use app defaults on Shapes clears customization back to exact mm app default.
      clickTab(c, "workspace.shapeDefaults");
      rerender(createElement(WorkspaceSettingsModal, makeModalProps(inDecWs, { onWorkspaceChange })));
      const resetShapeBtn = [...c.querySelectorAll<HTMLButtonElement>("button")].find((b) =>
        b.textContent?.includes(t("workspace.useAppDefaults")),
      )!;
      act(() => resetShapeBtn.click());
      expect(onWorkspaceChange).toHaveBeenLastCalledWith(expect.objectContaining({ shapeCustomizations: {} }));
    } finally {
      removeWheel();
    }
  });

  it("formats plate size, grid block, and snap grid presets in the chosen unit while keeping stored option values unchanged", () => {
    const cmWs: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      units: "Metric (Default)",
      scale: "1:10 (centimeters)",
      customSnapGrids: [{ name: "", size: 25.4 }],
    };
    const inDecWs: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      units: "Imperial",
      scale: "1:1 (inches)",
      inchFormat: "decimal",
      gridBlockPreset: "1/4 in",
      gridBlockSize: 6.35,
      customSnapGrids: [{ name: "", size: 25.4 }],
    };

    const c = mount(createElement(WorkspaceSettingsModal, makeModalProps(cmWs)));
    clickTab(c, "workspace.workplane");
    const sizeSelect = [...c.querySelectorAll<HTMLSelectElement>("select")].find((sel) =>
      [...sel.options].some((o) => o.value === "200 x 200 mm"),
    )!;
    const opt200 = [...sizeSelect.options].find((o) => o.value === "200 x 200 mm")!;
    expect(opt200.value).toBe("200 x 200 mm");
    expect(opt200.textContent).toBe("20 × 20 cm");

    const gridSelect = [...c.querySelectorAll<HTMLSelectElement>("select")].find((sel) =>
      [...sel.options].some((o) => o.value === "5 mm"),
    )!;
    expect([...gridSelect.options].find((o) => o.value === "5 mm")?.textContent).toBe("0.5 cm");

    // Switch to decimal inches: plate presets and grid presets follow inches; stored values stay intact.
    rerender(createElement(WorkspaceSettingsModal, makeModalProps(inDecWs)));
    expect([...sizeSelect.options].find((o) => o.value === "200 x 200 mm")?.textContent).toContain("in");
    const inGridSelect = [...c.querySelectorAll<HTMLSelectElement>("select")].find((sel) =>
      [...sel.options].some((o) => o.value === "1/4 in"),
    )!;
    expect([...inGridSelect.options].find((o) => o.value === "1/4 in")?.textContent).toBe("0.25 in");

    // Measurement tab snap grid options + unnamed custom snap grid follow unit.
    clickTab(c, "workspace.measurement");
    const snapSelect = [...c.querySelectorAll<HTMLSelectElement>("select")].find((sel) =>
      [...sel.options].some((o) => o.value === "1/4 in"),
    )!;
    expect([...snapSelect.options].find((o) => o.value === "1/4 in")?.textContent).toBe("0.25 in");
    expect([...snapSelect.options].find((o) => o.value === "custom:25.4:1")?.textContent).toBe("1 in");

    // customSnapGridLabel twin in workplaneSettings & SnapGridControl.
    expect(customSnapGridLabel("custom:25.4:1", [], inDecWs)).toBe("1 in");
    expect(customSnapGridLabel("custom:25.4:2", [], cmWs)).toBe("½ × 2.54 cm");
    expect(customSnapGridLabel("custom:25.4:1", [])).toBe("25.4 mm");
    unmount();

    const snapHost = mount(createElement(SnapGridControl, {
      units: "Imperial",
      scale: "1:1 (inches)",
      customGrids: [{ name: "", size: 25.4 }],
      snap: "custom:25.4:1",
      snapOpen: false,
      onSnapChange: vi.fn(),
      onSnapOpenChange: vi.fn(),
    }));
    expect(snapHost.querySelector(".snap-select-label")?.textContent).toBe("1 in");
  });

  it("works in StartPageSettings twin and leaves settings file export/import unchanged in mm", () => {
    const imperialDefault: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      units: "Imperial",
      scale: "1:1 (inches)",
      inchFormat: "decimal",
      width: 254,
      depth: 254,
      sizePreset: "Custom",
      shapeCustomizations: { box: { width: 50.8 } },
    };
    saveWorkspaceDefault(imperialDefault, "1/8 in");
    const c = mount(createElement(StartPageSettings, { onClose: vi.fn() }));

    expect(currentLengthDisplayUnit().label).toBe("in");
    expect(currentWheelSettings().millimetersPerUnit).toBe(25.4);

    clickTab(c, "workspace.workplane");
    const widthInput = inputByLabel(c, t("workspace.width"));
    expect(widthInput.value).toBe("10.00");
    typeAndBlur(widthInput, "12");
    // Export settings file -> stored values remain exact mm (12 in = 304.8 mm).
    const exported = browserSettingsFile(new Date("2026-12-30T22:00:00Z"));
    expect(exported.workspace.width).toBe(304.8);
    expect(exported.workspace.shapeCustomizations.box?.width).toBe(50.8);
    const reparsed = parseSettingsFile(settingsFileText(exported));
    expect(reparsed).not.toBeNull();
    act(() => {
      applySettingsFile(reparsed!);
    });
    expect(browserSettingsFile(new Date("2026-12-30T22:00:00Z")).workspace.width).toBe(304.8);
  });

  it("keeps PrinterPlaySetting and WheelStepField unit-aware in standalone usage and updates all 28 language files", () => {
    setPrinterPlayFor("", 0.254);
    const inDecWs: WorkplaneWorkspaceSettings = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      units: "Imperial",
      scale: "1:1 (inches)",
      inchFormat: "decimal",
    };
    const hostEl = mount(createElement(PrinterPlaySetting, { workspace: inDecWs }));
    expect(hostEl.querySelector<HTMLInputElement>("#workspace-printer-play-input")!.value).toBe("0.01");
    expect(hostEl.querySelector(".workspace-printer-play-field > span")?.textContent).toBe("in per side");
    unmount();

    const onWheel = vi.fn();
    const wHost = mount(createElement(WheelStepField, {
      id: "w-step",
      label: "Step",
      description: "desc",
      value: 12.7,
      unitLabel: lengthDisplayUnit(inDecWs).label,
      perUnit: lengthDisplayUnit(inDecWs).millimetersPerUnit,
      parseWorkspace: inDecWs,
      allowAuto: true,
      onChange: onWheel,
    }));
    const wInput = wHost.querySelector<HTMLInputElement>("#w-step")!;
    expect(wInput.value).toBe("0.5");
    typeAndBlur(wInput, "10 mm");
    expect(onWheel).toHaveBeenLastCalledWith(10);

    // All 28 language catalogues must have {unit} in workspace.printerPlayUnit and no hardcoded mm in workspace.customSnapGridSize.
    const libDir = resolve(process.cwd(), "apps/web/src/lib");
    const files = readdirSync(libDir).filter((name) => /^messages\.[a-z-]+\.ts$/.test(name));
    expect(files).toHaveLength(28);
    for (const file of files) {
      const src = readFileSync(resolve(libDir, file), "utf8");
      const playUnit = /"workspace\.printerPlayUnit":\s*"([^"]+)"/.exec(src)?.[1] ?? "";
      const snapSize = /"workspace\.customSnapGridSize":\s*"([^"]+)"/.exec(src)?.[1] ?? "";
      expect(playUnit, `${file} workspace.printerPlayUnit`).toContain("{unit}");
      expect(playUnit, `${file} workspace.printerPlayUnit no hardcoded mm`).not.toMatch(/\bmm\b|мм|مم|מ״מ|มม\./i);
      expect(snapSize, `${file} workspace.customSnapGridSize`).toBeTruthy();
      expect(snapSize, `${file} workspace.customSnapGridSize no hardcoded mm`).not.toMatch(
        /\bmm\b|millimet|milimet|миллимет|мілімет|ミリメートル|밀리미터|毫米|公釐|مليمت|מילימט|มิลลิเมตร/i,
      );
    }
  });
});
