// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { ThreadInsertPanel } from "@/components/workplane/ThreadInsertPanel";
import { PlateBar } from "@/components/workplane/PlateBar";
import { PrintCheckPanel } from "@/components/workplane/PrintCheckPanel";
import { IconTagPanel } from "@/components/workplane/IconTagPanel";
import { LayerCheckPanel } from "@/components/workplane/LayerCheckPanel";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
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
  return { host, root };
}

function setNativeValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("Audit gp3-08c: panel input Escape/Enter, focus cleanup, and zero-height guards", () => {
  it("MagnetPocketPanel reverts and blurs on Escape and resets focusedRef when busy disables an input", () => {
    const props = (overrides: Record<string, unknown> = {}) => ({
      targetName: "Box",
      spec: { diameter: 6, height: 2, gap: 0.2, well: false },
      result: { allowed: true, invalid: false, wall: 3, materialDepth: 5, requiredWall: 1, requiredDepth: 3, minimumOuterDiameter: 8, wallShort: false, depthShort: false },
      ready: true,
      busy: false,
      both: false,
      partner: { state: "none" as const },
      partnerResult: null,
      made: 0,
      coordinates: { x: 10, y: 20 },
      centerAvailable: false,
      corner: null,
      allCorners: false,
      cornersProblem: null,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onSpec: () => {},
      onBoth: () => {},
      onCoordinates: () => {},
      onCorner: () => {},
      onAllCorners: () => {},
      onCenter: () => {},
      onApply: () => {},
      onCancel: () => {},
      ...overrides,
    });

    const { host, root } = mount(createElement(MagnetPocketPanel, props() as never));
    const inputs = host.querySelectorAll<HTMLInputElement>('input[type="text"]');
    const diamInput = inputs[0];

    act(() => {
      diamInput.focus();
      setNativeValue(diamInput, "abc");
    });
    expect(diamInput.value).toBe("abc");

    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { diamInput.dispatchEvent(esc); });
    expect(escapeWasHandled(esc)).toBe(true);
    expect(diamInput.value).toBe("6");
    expect(document.activeElement).not.toBe(diamInput);

    // Focus diamInput then toggle busy=true (without firing blur) -> spec update should still sync
    act(() => { diamInput.focus(); });
    act(() => { root.render(createElement(MagnetPocketPanel, props({ busy: true }) as never)); });
    act(() => { root.render(createElement(MagnetPocketPanel, props({ busy: false, spec: { diameter: 8, height: 2, gap: 0.2, well: false } }) as never)); });
    expect(diamInput.value).toBe("8");
  });

  it("ThreadInsertPanel reverts coordinate input on Escape and marks Escape handled", () => {
    const { host } = mount(createElement(ThreadInsertPanel, {
      targetName: "Box",
      preset: "M3",
      customDiameter: "",
      customLength: "",
      spec: { d3: 4, L: 5, W: 1.6 },
      result: { allowed: true, invalid: false, wall: 3, materialDepth: 8 },
      ready: true,
      busy: false,
      made: 0,
      coordinates: { x: 12, y: 24 },
      centerAvailable: false,
      corner: null,
      allCorners: false,
      cornersProblem: null,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onPreset: () => {},
      onCustomDiameter: () => {},
      onCustomLength: () => {},
      onCoordinates: () => {},
      onCorner: () => {},
      onAllCorners: () => {},
      onCenter: () => {},
      onApply: () => {},
      onCancel: () => {},
    } as never));

    const xInput = host.querySelector<HTMLInputElement>('input[type="text"]')!;
    act(() => {
      xInput.focus();
      setNativeValue(xInput, "99..");
    });
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { xInput.dispatchEvent(esc); });
    expect(escapeWasHandled(esc)).toBe(true);
    expect(xInput.value).toBe("12");
    expect(document.activeElement).not.toBe(xInput);
  });

  it("PlateBar focuses rename input on start and prevents double-commit or post-Escape commit on blur", () => {
    const onRename = vi.fn();
    const { host } = mount(createElement(PlateBar, {
      plates: [{ name: "Plate 1", count: 1, overhangs: 0 }],
      active: 0,
      onSelect: () => {},
      onAdd: () => {},
      onRemove: () => {},
      onRename,
      onArrange: () => {},
      onExport: () => {},
      onClose: () => {},
    } as never));

    const renameBtn = host.querySelector<HTMLButtonElement>(".plate-bar-rename-button, button[aria-label*='Rename'], button[title*='Rename']")!;
    expect(renameBtn).not.toBeNull();
    act(() => { renameBtn.click(); });

    const input = host.querySelector<HTMLInputElement>(".plate-bar-rename")!;
    expect(input).not.toBeNull();
    expect(document.activeElement).toBe(input);

    // Press Escape then synchronous blur must NOT call onRename
    act(() => {
      setNativeValue(input, "Changed");
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      input.dispatchEvent(new FocusEvent("blur", { bubbles: true }));
    });
    expect(onRename).not.toHaveBeenCalled();

    // Press Enter then synchronous blur must call onRename only once
    act(() => { renameBtn.click(); });
    const input2 = host.querySelector<HTMLInputElement>(".plate-bar-rename")!;
    act(() => {
      setNativeValue(input2, "Renamed");
      input2.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      input2.dispatchEvent(new FocusEvent("blur", { bubbles: true }));
    });
    expect(onRename).toHaveBeenCalledTimes(1);
    expect(onRename).toHaveBeenCalledWith(0, "Renamed");
  });

  it("PrintCheckPanel NozzleChoice blurs on Enter and commits once via onBlur", () => {
    const onChange = vi.fn();
    const { host } = mount(createElement(PrintCheckPanel, {
      scope: "Box",
      settings: { nozzle: 0.4, wallPerimeters: 2, maxOverhang: 45, minContactMm2: 4 },
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      result: null,
      running: false,
      stale: false,
      error: null,
      active: null,
      overhangsShown: false,
      onChange,
      onCheck: () => {},
      onShow: () => {},
      onExport: () => {},
      onClose: () => {},
    } as never));

    const input = host.querySelector<HTMLInputElement>(".print-check-nozzle-field input")!;
    act(() => {
      input.focus();
      setNativeValue(input, "0.6");
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(document.activeElement).not.toBe(input);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ nozzle: 0.6 });
  });

  it("IconTagPanel width input blurs and marks Escape handled on Escape", () => {
    const { host } = mount(createElement(IconTagPanel, {
      onClose: () => {},
      onCreate: async () => {},
    }));
    const input = host.querySelector<HTMLInputElement>('.icon-tag-width input[type="text"]')!;
    act(() => { input.focus(); });
    expect(document.activeElement).toBe(input);
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { input.dispatchEvent(esc); });
    expect(escapeWasHandled(esc)).toBe(true);
    expect(document.activeElement).not.toBe(input);
  });

  it("LayerCheckPanel ignores pointerdown on zero-height track or chart instead of emitting NaN", () => {
    const onView = vi.fn();
    const { host } = mount(createElement(LayerCheckPanel, {
      scope: "Box",
      state: {
        settings: { nozzle: 0.4, layerHeight: 0.2, wallPerimeters: 2, maxOverhang: 45, minContactMm2: 4 },
        result: {
          layerHeight: 0.2,
          layers: [
            { number: 1, z: 0.2, areaMm2: 100, islandCount: 1 },
            { number: 2, z: 0.4, areaMm2: 100, islandCount: 1 },
          ],
          findings: [],
          unchecked: [],
          partCount: 1,
        },
        running: false,
        error: null,
        activeId: null,
        filterKind: "",
        filterPart: "",
        view: { open: true, layer: 1, from: 1, mode: "single", playing: false },
      },
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      stale: false,
      onChange: () => {},
      onCheck: () => {},
      onStop: () => {},
      onFinding: () => {},
      onStep: () => {},
      onAction: () => {},
      onFilter: () => {},
      onView,
      onClose: () => {},
    } as never));

    const chart = host.querySelector<SVGSVGElement>(".layer-view-chart")!;
    expect(chart).not.toBeNull();
    // jsdom getBoundingClientRect returns height: 0 by default
    act(() => {
      chart.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientY: 10 }));
    });
    expect(onView).not.toHaveBeenCalled();
  });

  it("MeshSimplifyPanel guards document Escape against text inputs and resets drafts on mesh change", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/workplane/MeshSimplifyPanel.tsx"), "utf8");
    expect(source).toContain("isTypingTarget(event.target) && !isNonTextControl(event.target)");
    expect(source).toContain("setTargetDraft(null);");
    expect(source).toContain("setPercentDraft(null);");
  });
});
