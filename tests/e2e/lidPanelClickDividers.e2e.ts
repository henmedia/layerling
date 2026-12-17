// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { LidPanel } from "@/components/workplane/LidPanel";
import { LID_DEFAULTS, type LidOptions } from "@/lib/lidTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/* "Click bumps on" (Discussion #2378): offered for a lip's bumps over a box with compartments, under one lid or several. */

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

const room = (x: number) => ({ points: [[x, 0], [x + 10, 0], [x + 10, 10], [x, 10]] as [number, number][], centre: [x + 5, 5] as [number, number] });

function mount(settings: Partial<LidOptions>, rooms: number) {
  const changes: Partial<LidOptions>[] = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(LidPanel, {
      targetName: "Box",
      settings: { ...LID_DEFAULTS, clickBumps: true, ...settings },
      rooms: { outline: [], rooms: Array.from({ length: rooms }, (_, index) => room(index * 12)) },
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      onChange: (patch: Partial<LidOptions>) => changes.push(patch),
      onApply: () => {},
      onCancel: () => {},
    }));
  });
  return { group: container.querySelector<HTMLElement>('[data-testid="lid-click-bumps-on"]'), changes };
}

describe("the lid panel's walls for the click bumps", () => {
  it("offers all walls or the dividers only", () => {
    const { group, changes } = mount({}, 3);
    const buttons = [...group!.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    expect(buttons.map((button) => button.textContent)).toEqual(["All walls", "Dividers only"]);
    act(() => buttons[1].click());
    expect(changes.at(-1)).toEqual({ clickBumpsOn: "dividers" });
  });

  it("stays offered, and picked, under a lid for each compartment", () => {
    // Picking one lid per compartment after the dividers once took the choice away and put the bumps back on every wall.
    const { group } = mount({ clickBumpsOn: "dividers", split: "each" }, 3);
    expect(group).not.toBeNull();
    expect(group!.querySelector('[data-testid="lid-click-bumps-dividers"]')!.getAttribute("aria-checked")).toBe("true");
  });

  it("stays away without dividers, bumps or a lip", () => {
    for (const [settings, rooms] of [[{}, 1], [{ clickBumps: false }, 3], [{ type: "cap" }, 3]] as const) {
      expect(mount(settings, rooms).group).toBeNull();
      unmount();
    }
  });
});
