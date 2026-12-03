// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { LidPanel } from "@/components/workplane/LidPanel";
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

const texts = (panel: HTMLElement) => panel.textContent ?? "";
const radios = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLButtonElement>(`[role="radiogroup"][aria-label="${name}"] [role="radio"]`)];

describe("the lid's panel with two or four finger notches (Discussion #2378)", () => {
  it("offers 1, 2 or 4 notches once the handle is a finger notch, and says where they go", () => {
    const none = mount();
    expect(radios(none.panel, "Finger notches")).toHaveLength(0);
    act(() => root?.unmount());
    const notch = mount({ handle: "notch" });
    const counts = radios(notch.panel, "Finger notches");
    expect(counts.map((button) => button.textContent)).toEqual(["1", "2", "4"]);
    expect(counts[0].getAttribute("aria-checked")).toBe("true");
    act(() => counts[2].click());
    expect(notch.changes.at(-1)).toEqual({ notches: 4 });
    act(() => root?.unmount());
    const two = mount({ handle: "notch", notches: 2 });
    expect(texts(two.panel)).toContain("One notch in the front wall and one in the back wall");
  });

  it("leaves the choice out with a hinge, which keeps one notch opposite it, and for a slide-in lid", () => {
    const hinged = mount({ handle: "notch", hinge: true, notches: 4 });
    expect(radios(hinged.panel, "Finger notches")).toHaveLength(0);
    act(() => root?.unmount());
    const slide = mount({ type: "slide", handle: "notch" });
    expect(radios(slide.panel, "Finger notches")).toHaveLength(0);
  });
});
