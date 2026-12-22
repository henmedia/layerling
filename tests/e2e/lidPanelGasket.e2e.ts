// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { LidPanel } from "@/components/workplane/LidPanel";
import { t } from "@/lib/i18n";
import { LID_DEFAULTS, type LidOptions } from "@/lib/lidTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

/** The lid's panel with these settings; what it hands on comes back in `changes`. */
function mount(settings: Partial<LidOptions> = {}) {
  const changes: Partial<LidOptions>[] = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(LidPanel, {
      targetName: "Box", settings: { ...LID_DEFAULTS, ...settings }, workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null,
      onChange: (patch: Partial<LidOptions>) => changes.push(patch), onApply: () => {}, onCancel: () => {},
    }));
  });
  return { panel: container, changes, box: container.querySelector<HTMLInputElement>("[data-testid=lid-gasket]")! };
}

describe("the lid panel's gasket", () => {
  it("is unticked to begin with, without its fields, and hands on the change", () => {
    const { panel, changes, box } = mount();
    expect(box.checked).toBe(false);
    expect(panel.textContent).not.toContain(t("lid.gasketWidth"));
    act(() => box.click());
    expect(changes).toEqual([{ gasket: true }]);
  });

  it("shows the groove, how far the ring stands out, and the ring that makes", () => {
    const { panel } = mount({ gasket: true });
    for (const key of ["lid.gasketWidth", "lid.gasketDepth", "lid.gasketRise"] as const) expect(panel.textContent).toContain(t(key));
    const hint = panel.querySelector("[data-testid=lid-gasket-hint]")!.textContent;
    expect(hint).toContain("1.52 mm");
    expect(hint).toContain("3.6 mm");
  });

  it("stays switched off for a lid it does not go with, and says why once it was wanted", () => {
    const { panel, box } = mount({ gasket: true, type: "slide" });
    expect(box.checked).toBe(false);
    expect(box.disabled).toBe(true);
    expect(panel.textContent).toContain(t("lid.error.gasketType"));
  });
});
