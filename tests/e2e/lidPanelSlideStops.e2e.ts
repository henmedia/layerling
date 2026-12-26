// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { LidPanel } from "@/components/workplane/LidPanel";
import { LID_DEFAULTS, type LidOptions } from "@/lib/lidTool";
import { t } from "@/lib/i18n";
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

function mount(settings: Partial<LidOptions>, rooms: number, dividersFrom?: number) {
  const changes: Partial<LidOptions>[] = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(LidPanel, {
      targetName: "Box",
      settings: { ...LID_DEFAULTS, type: "slide", clickBumps: true, ...settings },
      rooms: { outline: [], rooms: Array.from({ length: rooms }, (_, index) => room(index * 12)), dividersFrom },
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      onChange: (patch: Partial<LidOptions>) => changes.push(patch),
      onApply: () => {},
      onCancel: () => {},
    }));
  });
  const label = container.querySelector<HTMLInputElement>('[data-testid="lid-slide-stops"]');
  return { box: label, words: label?.closest("label")?.textContent, choices: [...container.querySelectorAll<HTMLButtonElement>('[data-testid="lid-slide-stop-bumps"] button')], changes };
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

  it("lets two bumps or one be picked, and their height apart from the other's", () => {
    expect(mount({}, 3).choices).toHaveLength(0);
    unmount();
    const { choices, changes } = mount({ slideStops: true }, 3);
    expect(choices.map((choice) => choice.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    act(() => choices[1].click());
    expect(changes.at(-1)).toEqual({ slideStopBumps: "one" });
    const heights = () => [...container!.querySelectorAll<HTMLInputElement>('input[type="range"]')].filter((input) => Number(input.max) === 0.8).map((input) => [Number(input.min), Number(input.value)]);
    expect(heights()).toEqual([[0.2, 0.4], [0.1, 0.4]]);
    unmount();
    mount({ slideStops: true, clickBumpHeight: 0.5, slideStopHeight: 0.15 }, 3);
    expect(heights()).toEqual([[0.2, 0.5], [0.1, 0.15]]);
  });

  it("offers one bump that stops the lid before it comes out over a box without dividers", () => {
    const { box, words, changes } = mount({}, 1);
    expect(words).toBe(t("lid.slideEndStop"));
    act(() => box!.click());
    expect(changes.at(-1)).toEqual({ slideStops: true, slideStopBumps: "one" });
    unmount();
    const on = mount({ slideStops: true, slideStopBumps: "one" }, 1);
    expect(on.choices).toHaveLength(0);
    act(() => on.box!.click());
    expect(on.changes.at(-1)).toEqual({ slideStops: false });
  });

  it("offers two or one over dividers below the rim that the bumps still reach", () => {
    // 2 mm of lid, 0.2 mm of gap and 0.35 mm of bump: 2.4 mm below the top is reached, 2.6 mm is not.
    const { box, words, changes } = mount({}, 1, 2.4);
    expect(words).toBe(t("lid.slideStops"));
    act(() => box!.click());
    expect(changes.at(-1)).toEqual({ slideStops: true });
    unmount();
    expect(mount({ slideStops: true, slideStopBumps: "one" }, 1, 2.4).choices).toHaveLength(2);
    unmount();
    expect(mount({}, 1, 2.6).words).toBe(t("lid.slideEndStop"));
  });

  it("stays away without an opening, bumps or a slide-in lid", () => {
    for (const [settings, rooms] of [[{}, 0], [{ clickBumps: false }, 3], [{ type: "plug" }, 3], [{ type: "slideOver" }, 3]] as const) {
      expect(mount(settings, rooms).box).toBeNull();
      unmount();
    }
  });
});
