// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { MoldPanel } from "@/components/workplane/MoldPanel";
import { MOLD_DEFAULTS, type MoldFigures, type MoldOptions } from "@/lib/moldTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/* The slip cast kind's panel: cases or the plaster pieces, and what holds a case together. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
let container: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});
function mount(settings: Partial<MoldOptions>, figures: MoldFigures | null = null) {
  const changes: Partial<MoldOptions>[] = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(MoldPanel, {
      targetName: "Pot", settings: { ...MOLD_DEFAULTS, kind: "slip", wall: 3, ...settings }, workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null, figures,
      onChange: (patch: Partial<MoldOptions>) => changes.push(patch), onApply: () => {}, onCancel: () => {},
    }));
  });
  return { panel: container, changes };
}
const radio = (panel: HTMLElement, name: string) => [...panel.querySelectorAll<HTMLButtonElement>("button[role=radio]")].find((button) => button.textContent?.trim() === name) ?? null;

describe("the slip cast mold's panel", () => {
  it("makes cases by default, with printed or bulldog clips, and says how many", () => {
    const figures: MoldFigures = {
      volume: 1000, mix: null, warnings: [],
      slip: { scale: 1.09, pieces: [], flags: [], ok: true, optimal: null, optimalOnRidges: false, straps: 2, foot: 0, keys: 9, cases: { panels: 12, clips: 39, perCase: 12, clipKind: "bulldog", pair: 6 } },
    };
    const { panel, changes } = mount({ slipClips: "bulldog" }, figures);
    expect(radio(panel, "Cases to pour the plaster in")?.getAttribute("aria-checked")).toBe("true");
    expect(radio(panel, "Bulldog clips")?.getAttribute("aria-checked")).toBe("true");
    expect(panel.textContent).toContain("at most 12 on one case");
    expect(panel.textContent).toContain("Case wall");
    act(() => radio(panel, "Printed clips")!.click());
    act(() => radio(panel, "The plaster pieces (to check them)")!.click());
    expect(changes).toEqual([{ slipClips: "printed" }, { slipMake: "plaster" }]);
  });
  it("offers the joints' play, strap grooves and a printed spout, and warns of a piece that drags", () => {
    const figures: MoldFigures = {
      volume: 1000, mix: null, warnings: [],
      slip: {
        scale: 1.09, flags: [], ok: true, optimal: { sides: 4, base: false, baseSeam: 0, turn: 45 }, optimalOnRidges: true, straps: 2, foot: 0, keys: 8,
        pieces: [{ name: "side", number: 1, stuckMm2: 0, from: 0, to: 0, dryKg: 1.2, dragMm2: 2400, dragFrom: 20, dragTo: 90, drags: true }],
      },
    };
    const { panel, changes } = mount({ slipSpout: true }, figures);
    expect(panel.textContent).toContain("Joint play");
    expect(panel.textContent).toContain("Strap grooves round the outside of the plaster: 2.");
    expect(panel.textContent).toContain("Spout height");
    expect(panel.textContent).toContain("on the vessel's ridges or edges");
    expect(panel.textContent).toContain("less than 2° of draft between 20 and 90 mm up");
    const box = (label: string) => [...panel.querySelectorAll("label")].find((node) => node.textContent?.includes(label))!.querySelector("input")!;
    act(() => box("Grooves for straps").click());
    act(() => box("Printed pour spout").click());
    expect(changes).toEqual([{ slipStraps: false }, { slipSpout: false }]);
  });
  it("hides the case settings when the plaster pieces are made", () => {
    const { panel } = mount({ slipMake: "plaster" });
    expect(radio(panel, "Printed clips")).toBeNull();
    expect(panel.textContent).not.toContain("Case wall");
  });
  it("says where the keys of a slip mold are: on the seams, not in corners", () => {
    const { panel } = mount({});
    expect(panel.textContent).toContain("Keys on the seams between the pieces");
    expect(panel.textContent).not.toContain("Natches in the corners");
  });
  it("offers thickening the base plate when keys and a base piece are enabled", () => {
    const { panel, changes } = mount({ keys: true, slipBase: true, slipThickBase: true });
    const box = [...panel.querySelectorAll("label")].find((node) => node.textContent?.includes("Thicken base plate"))?.querySelector("input") ?? null;
    expect(box).not.toBeNull();
    expect(box!.checked).toBe(true);
    act(() => box!.click());
    expect(changes).toEqual([{ slipThickBase: false }]);
    expect([...mount({ keys: true, slipBase: false }).panel.querySelectorAll("label")].some((node) => node.textContent?.includes("Thicken base plate"))).toBe(false);
    expect([...mount({ keys: true, slipBase: true, slipMake: "plaster" }).panel.querySelectorAll("label")].some((node) => node.textContent?.includes("Thicken base plate"))).toBe(false);
    expect([...mount({ keys: false, slipBase: true }).panel.querySelectorAll("label")].some((node) => node.textContent?.includes("Thicken base plate"))).toBe(false);
  });
  it("shows tenths in Turn the side seams when needed, keeps slider step 1, and preserves typed tenths", () => {
    const fieldOf = (panel: HTMLElement) => {
      const row = [...panel.querySelectorAll("label")].find((node) => node.textContent?.includes("Turn the side seams"))!;
      return {
        text: row.querySelector<HTMLInputElement>("input[type=text]")!,
        range: row.querySelector<HTMLInputElement>("input[type=range]")!,
      };
    };
    const { panel, changes } = mount({ slipSides: 2, slipTurn: 151.5 });
    const { text, range } = fieldOf(panel);
    expect(text.value).toBe("151.5");
    expect(range.step).toBe("1");
    expect(range.max).toBe("359.9");
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => { text.focus(); });
    act(() => { setter.call(text, "37.4"); text.dispatchEvent(new Event("input", { bubbles: true })); });
    act(() => { text.blur(); });
    expect(changes).toEqual([{ slipTurn: 37.4 }]);
    expect(fieldOf(mount({ slipSides: 2, slipTurn: 37.4 }).panel).text.value).toBe("37.4");
    expect(fieldOf(mount({ slipSides: 2, slipTurn: 37 }).panel).text.value).toBe("37");
  });
});
