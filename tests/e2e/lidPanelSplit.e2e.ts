// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { LidPanel } from "@/components/workplane/LidPanel";
import { LID_DEFAULTS, type LidOptions } from "@/lib/lidTool";
import { t } from "@/lib/i18n";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/*
 * The lid's panel splitting the lid over the box's dividers (asked in the drucktipps3d.de forum): one lid, one for each
 * compartment, or as many compartments under each lid as typed in, and how many lids that makes.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

type Rooms = { outline: [number, number][][]; rooms: { points: [number, number][]; centre: [number, number] }[] };
const square = (x: number, z: number, w: number, d: number): [number, number][] => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
/** Three compartments side by side, from the left to the right. */
const THREE: Rooms = {
  outline: [square(0, 0, 90, 40)],
  rooms: [0, 1, 2].map((index) => ({ points: square(2 + index * 29, 2, 27, 36), centre: [15.5 + index * 29, 20] as [number, number] })),
};

function mount(settings: Partial<LidOptions> = {}, rooms?: Rooms | null) {
  const changes: Partial<LidOptions>[] = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const render = (next: Partial<LidOptions>) => act(() => {
    root!.render(createElement(LidPanel, {
      targetName: "Box",
      settings: { ...LID_DEFAULTS, ...next },
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      onChange: (patch: Partial<LidOptions>) => changes.push(patch),
      onApply: () => {},
      onCancel: () => {},
      ...(rooms === undefined ? {} : { rooms }),
    }));
  });
  render(settings);
  return { panel: container, changes, render };
}

const find = (panel: HTMLElement, id: string) => panel.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const type = (input: HTMLInputElement, value: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
};

describe("the lid's panel splitting the lid over the compartments", () => {
  it("starts from one lid and offers one for each compartment or a split of your own", () => {
    const { panel, changes } = mount({}, THREE);
    expect(find(panel, "lid-split-none")!.getAttribute("aria-checked")).toBe("true");
    expect(find(panel, "lid-split-status")).toBeNull();
    act(() => find(panel, "lid-split-each")!.click());
    expect(changes).toContainEqual({ split: "each" });
  });

  it("says how many lids one for each compartment makes", () => {
    const { panel } = mount({ split: "each" }, THREE);
    expect(find(panel, "lid-split-status")!.textContent).toBe(t("lid.splitLids", { count: 3, columns: 3 }));
    expect(find(panel, "lid-split-counts")).toBeNull();
  });

  it("takes the counts as they are typed, and says when they do not add up to the row", () => {
    const { panel, changes, render } = mount({ split: "custom" }, THREE);
    const input = find(panel, "lid-split-counts") as HTMLInputElement;
    act(() => type(input, "2, "));
    expect(changes.at(-1)).toEqual({ splitCounts: [2] });
    // What is typed stays, the trailing comma too, while the settings take the numbers.
    render({ split: "custom", splitCounts: [2] });
    expect((find(panel, "lid-split-counts") as HTMLInputElement).value).toBe("2, ");
    expect(find(panel, "lid-split-status")!.textContent).toBe(t("lid.error.splitCounts", { columns: 3, given: 2 }));
    act(() => type(input, "2, 1"));
    expect(changes.at(-1)).toEqual({ splitCounts: [2, 1] });
    render({ split: "custom", splitCounts: [2, 1] });
    expect(find(panel, "lid-split-status")!.textContent).toBe(t("lid.splitLids", { count: 2, columns: 3 }));
  });

  it("counts the row from the back to the front with the hinge on the left, and says when the dividers run the other way", () => {
    const { panel } = mount({ split: "each", hinge: true, hingeSide: "left" }, THREE);
    // Three compartments side by side are one from the back to the front: the hinge at the back would split them.
    expect(find(panel, "lid-split-status")!.textContent).toBe(t("lid.splitAcrossBack"));
    expect(panel.textContent).toContain(t("lid.splitHintSide"));
  });

  it("says when the dividers run from the left to the right, and when there are none", () => {
    const rows: Rooms = { outline: [square(0, 0, 90, 40)], rooms: [{ points: square(2, 2, 86, 17), centre: [45, 10.5] }, { points: square(2, 21, 86, 17), centre: [45, 29.5] }] };
    expect(find(mount({ split: "each" }, rows).panel, "lid-split-status")!.textContent).toBe(t("lid.splitAcrossSide"));
    act(() => root?.unmount());
    const one: Rooms = { outline: [square(0, 0, 90, 40)], rooms: [{ points: square(2, 2, 86, 36), centre: [45, 20] }] };
    expect(find(mount({ split: "each" }, one).panel, "lid-split-status")!.textContent).toBe(t("lid.splitNoDividers"));
  });

  it("offers two doors, says which way they open and what they need (Discussion #2907)", () => {
    const { panel, changes } = mount({ hinge: true }, THREE);
    act(() => find(panel, "lid-split-doors")!.click());
    expect(changes).toContainEqual({ split: "doors" });
    act(() => root?.unmount());
    expect(find(mount({ split: "doors", hinge: true, hingeSide: "left" }, THREE).panel, "lid-split-status")!.textContent).toBe(t("lid.splitDoors"));
    act(() => root?.unmount());
    expect(find(mount({ split: "doors", hinge: true, hingeSide: "back" }, THREE).panel, "lid-split-status")!.textContent).toBe(t("lid.splitDoorsBack"));
    act(() => root?.unmount());
    expect(find(mount({ split: "doors" }, THREE).panel, "lid-split-status")!.textContent).toBe(t("lid.error.splitDoorsHinge"));
    act(() => root?.unmount());
    expect(find(mount({ split: "doors", hinge: true, latches: 1 }, THREE).panel, "lid-split-status")!.textContent).toBe(t("lid.error.splitDoorsSides"));
    act(() => root?.unmount());
    expect(find(mount({ split: "doors", hinge: true, type: "cap" }, THREE).panel, "lid-split-status")!.textContent).toBe(t("lid.error.splitDoorsCap"));
    act(() => root?.unmount());
    expect(find(mount({ split: "doors", hinge: true, type: "both" }, THREE).panel, "lid-split-status")!.textContent).toBe(t("lid.error.splitDoorsCap"));
  });

  it("warns that a split lid needs the outside hinge", () => {
    const { panel } = mount({ split: "each", hinge: true, hingeStyle: "flush" }, THREE);
    expect(panel.textContent).toContain(t("lid.error.splitHingeStyle"));
  });

  it("is not offered for a lid it does not fit", () => {
    expect(find(mount({ type: "screw" }, THREE).panel, "lid-split")).toBeNull();
    // Nor for either slide-on lid.
    expect(find(mount({ type: "slide" }, THREE).panel, "lid-split")).toBeNull();
    act(() => root?.unmount());
    expect(find(mount({ type: "slideOver" }, THREE).panel, "lid-split")).toBeNull();
  });

  it("goes by the hinge the kind of lid really has, not by a setting left over from another kind", () => {
    // A cap's hinge is always outside: a flush style left over from a plug lid raises no warning, and the hinge on the left still counts the row back to front.
    const cap = mount({ type: "cap", split: "each", hinge: true, hingeStyle: "flush", hingeSide: "left" }, THREE).panel;
    expect(cap.textContent).not.toContain(t("lid.error.splitHingeStyle"));
    expect(cap.textContent).toContain(t("lid.splitHintSide"));
    act(() => root?.unmount());
    // A lip and rim lid has no hinge at all: no warning, and the row runs left to right as without one.
    const both = mount({ type: "both", split: "each", hinge: true, hingeStyle: "flush", hingeSide: "left" }, THREE).panel;
    expect(both.textContent).not.toContain(t("lid.error.splitHingeStyle"));
    expect(both.textContent).toContain(t("lid.splitHint"));
    expect(both.textContent).not.toContain(t("lid.splitHintSide"));
  });
});
