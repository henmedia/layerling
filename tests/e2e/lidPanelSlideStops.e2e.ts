// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { LidPanel } from "@/components/workplane/LidPanel";
import { LID_DEFAULTS, type LidOptions } from "@/lib/lidTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/* "Click at every divider" (Discussion #3000): offered for a slide-in lid with click bumps over a box with compartments. */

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
      settings: { ...LID_DEFAULTS, type: "slide", clickBumps: true, ...settings },
      rooms: { outline: [], rooms: Array.from({ length: rooms }, (_, index) => room(index * 12)) },
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      onChange: (patch: Partial<LidOptions>) => changes.push(patch),
      onApply: () => {},
      onCancel: () => {},
    }));
  });
  return { box: container.querySelector<HTMLInputElement>('[data-testid="lid-slide-stops"]'), changes };
}

describe("the lid panel's stops of a slide-in lid", () => {
  it("offers them over compartments", () => {
    const { box, changes } = mount({}, 3);
    expect(box!.checked).toBe(false);
    act(() => box!.click());
    expect(changes.at(-1)).toEqual({ slideStops: true });
    unmount();
    expect(mount({ slideStops: true }, 3).box!.checked).toBe(true);
  });

  it("stays away without dividers, bumps or a slide-in lid", () => {
    for (const [settings, rooms] of [[{}, 1], [{ clickBumps: false }, 3], [{ type: "plug" }, 3], [{ type: "slideOver" }, 3]] as const) {
      expect(mount(settings, rooms).box).toBeNull();
      unmount();
    }
  });
});
