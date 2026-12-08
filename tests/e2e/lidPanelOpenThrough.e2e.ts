// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { LidPanel } from "@/components/workplane/LidPanel";
import { t } from "@/lib/i18n";
import { LID_DEFAULTS, LID_TYPES, type LidOptions } from "@/lib/lidTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function unmount() {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
}

afterEach(unmount);

/** The lid's panel with these settings; what it hands on comes back in `changes`. */
function mount(settings: Partial<LidOptions> = {}) {
  const changes: Partial<LidOptions>[] = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(LidPanel, {
      targetName: "Tube",
      settings: { ...LID_DEFAULTS, ...settings },
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      onChange: (patch: Partial<LidOptions>) => changes.push(patch),
      onApply: () => {},
      onCancel: () => {},
    }));
  });
  return { panel: container, changes };
}

/** The checkbox in the label that reads `text`. */
function checkbox(panel: HTMLElement, text: string) {
  const label = Array.from(panel.querySelectorAll("label")).find((entry) => entry.textContent?.trim() === text);
  return label?.querySelector<HTMLInputElement>("input[type=checkbox]") ?? null;
}

/** Discussion #2519: a screw-in lid can be open through, a threaded ring for tubes that screw together end to end. */
describe("the lid panel's switch for a screw-in lid open through", () => {
  it("is there for a screw-in lid only, unticked to begin with, and hands on the change", () => {
    for (const type of LID_TYPES) {
      const { panel, changes } = mount({ type });
      const box = checkbox(panel, t("lid.openThrough"));
      expect([type, box !== null]).toEqual([type, type === "screwIn"]);
      if (box) {
        expect(box.checked).toBe(false);
        expect(panel.textContent).not.toContain(t("lid.openThroughHint"));
        act(() => box.click());
        expect(changes).toEqual([{ openThrough: true }]);
      }
      unmount();
    }
  });

  it("explains how to join tubes with it when ticked", () => {
    const { panel } = mount({ type: "screwIn", openThrough: true });
    expect(checkbox(panel, t("lid.openThrough"))?.checked).toBe(true);
    expect(panel.textContent).toContain(t("lid.openThroughHint"));
  });
});
