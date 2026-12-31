// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { LidPanel } from "@/components/workplane/LidPanel";
import { LID_DEFAULTS, type LidOptions } from "@/lib/lidTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mountStateful(initial: Partial<LidOptions> = {}, workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE) {
  const seen: number[] = [];
  let latest: LidOptions = { ...LID_DEFAULTS, hinge: true, hingeDots: true, ...initial };
  function Host() {
    const [settings, setSettings] = useState<LidOptions>(latest);
    return createElement(LidPanel, {
      targetName: "Box",
      settings,
      workspace,
      busy: false,
      error: null,
      onChange: (patch: Partial<LidOptions>) => {
        setSettings((prev) => {
          const next = { ...prev, ...patch };
          latest = next;
          if (patch.hingeDotReach !== undefined) seen.push(patch.hingeDotReach);
          return next;
        });
      },
      onApply: () => {},
      onCancel: () => {},
    });
  }
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(Host)));
  return { panel: container, seen, current: () => latest };
}

const rowOf = (panel: HTMLElement, name: string) =>
  [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")]
    .find((row) => row.querySelector(".range-property-name")?.textContent === name) ?? null;

const setInputValue = (input: HTMLInputElement, value: string, eventName: "input" | "change" = "input") => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event(eventName, { bubbles: true }));
};

describe("LidPanel hingeDotReach slider, typed values and inches (GP48-32)", () => {
  it("does not bounce between 0 and 0.3 mm while dragging the slider across the forbidden band", () => {
    const { panel, seen, current } = mountStateful({ hingeDotReach: 0 });
    const row = rowOf(panel, "Dots reach in (0 = automatic)")!;
    const range = row.querySelector<HTMLInputElement>("input[type=range]")!;
    act(() => {
      range.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      setInputValue(range, "0.05");
    });
    expect(current().hingeDotReach).toBe(0.3);
    act(() => setInputValue(range, "0.1"));
    expect(current().hingeDotReach).toBe(0.3);
    act(() => setInputValue(range, "0.2"));
    expect(current().hingeDotReach).toBe(0.3);
    act(() => window.dispatchEvent(new Event("pointerup")));
    expect(seen.every((v) => v === 0.3)).toBe(true);
  });

  it("clamps a typed value in (0, 0.3) to 0.3 mm regardless of whether the prior value was 0 or > 0", () => {
    for (const start of [0, 0.6]) {
      const { panel, current } = mountStateful({ hingeDotReach: start });
      const row = rowOf(panel, "Dots reach in (0 = automatic)")!;
      const text = row.querySelector<HTMLInputElement>("input[type=text]")!;
      act(() => {
        text.focus();
        setInputValue(text, "0.2");
      });
      act(() => text.blur());
      expect(current().hingeDotReach, `start=${start}`).toBe(0.3);
      act(() => root?.unmount());
    }
  });

  it("steps cleanly between 0 and 0.3 mm via step buttons and in inches", () => {
    const wsIn: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "in", showFieldStepButtons: true };
    const { panel, current } = mountStateful({ hingeDotReach: 0.3 }, wsIn);
    const row = rowOf(panel, "Dots reach in (0 = automatic)")!;
    const buttons = [...row.querySelectorAll<HTMLButtonElement>("button")];
    const minus = buttons.find((b) => b.getAttribute("aria-label")?.toLowerCase().includes("decrease") || b.textContent === "−" || b.textContent === "-") ?? buttons[0];
    act(() => {
      minus.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }));
      minus.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, button: 0 }));
    });
    expect(current().hingeDotReach).toBe(0);
  });
});
