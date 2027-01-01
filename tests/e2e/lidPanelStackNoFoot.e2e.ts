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
      targetName: "Box",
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

/** Issue #3297: a stacking top's solid foot takes material and room in the box, so it can be left out. */
describe("the lid panel's switch for a stacking top without the solid foot", () => {
  it("is there under a ticked stacking top that has a foot, unticked to begin with, and hands on the change", () => {
    const withFoot = ["plug", "cap", "both", "screw", "bayonet"];
    for (const type of LID_TYPES) {
      for (const stackTop of [false, true]) {
        const { panel, changes } = mount({ type, stackTop });
        const box = checkbox(panel, t("lid.stackNoFoot"));
        expect([type, stackTop, box !== null]).toEqual([type, stackTop, stackTop && withFoot.includes(type)]);
        if (box) {
          expect(box.checked).toBe(false);
          expect(panel.textContent).not.toContain(t("lid.stackNoFootHint"));
          act(() => box.click());
          expect(changes).toEqual([{ stackNoFoot: true }]);
        }
        unmount();
      }
    }
  });

  it("says that it prints with supports when ticked", () => {
    const { panel } = mount({ type: "cap", stackTop: true, stackNoFoot: true });
    expect(checkbox(panel, t("lid.stackNoFoot"))?.checked).toBe(true);
    expect(panel.textContent).toContain(t("lid.stackNoFootHint"));
  });
});
