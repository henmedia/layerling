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

/** The lid's panel with these settings, changing a lid the box has already where `replaces` is set. */
function mount(settings: Partial<LidOptions> = {}, replaces = false) {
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
      replaces,
      onChange: () => {},
      onApply: () => {},
      onCancel: () => {},
    }));
  });
  return container;
}

const onBox = (panel: HTMLElement) => panel.querySelector<HTMLInputElement>("[data-testid=lid-place-on-box]")!;
const centre = (panel: HTMLElement) => panel.querySelector<HTMLInputElement>("[data-testid=lid-centre-on-plate]")!;
const turnHint = (panel: HTMLElement) => panel.querySelector("[data-testid=lid-hinge-turn-hint]");
const text = (panel: HTMLElement) => panel.textContent ?? "";

/** Follow-up to PR #2340: the move to the middle of the plate and the half turn with the hinge, each said on its own. */
describe("the lid's panel: middle of the plate and the hinge's half turn", () => {
  it("says the half turn for a hinge at the back or the front, with the box moved or not", () => {
    expect(turnHint(mount({ hinge: true, hingeSide: "back" }))).not.toBeNull();
    act(() => root?.unmount());
    const unticked = mount({ hinge: true, hingeSide: "front", centreOnPlate: false });
    expect(turnHint(unticked)).not.toBeNull();
    expect(text(unticked)).not.toContain("move together into the middle");
  });

  it("does not say it for a hinge at the side, without a hinge, or for a stacking top that prints upright", () => {
    expect(turnHint(mount({ hinge: true, hingeSide: "left" }))).toBeNull();
    act(() => root?.unmount());
    expect(turnHint(mount({ hinge: false, hingeSide: "back" }))).toBeNull();
    act(() => root?.unmount());
    expect(turnHint(mount({ hinge: true, hingeSide: "back", stackTop: true }))).toBeNull();
  });

  it("offers the move to the middle only for a new lid: a lid that is changed stays where the old one lay", () => {
    const fresh = mount();
    expect(centre(fresh).disabled).toBe(false);
    expect(centre(fresh).checked).toBe(true);
    expect(text(fresh)).toContain("move together into the middle");
    act(() => root?.unmount());
    const changed = mount({}, true);
    expect(centre(changed).disabled).toBe(true);
    expect(centre(changed).checked).toBe(false);
    expect(text(changed)).not.toContain("move together into the middle");
  });

  it("offers to set the lid on the box, off to begin with, also for a lid that is there already (Discussion #3069)", () => {
    const fresh = mount({ hinge: true, hingeSide: "back" });
    expect(onBox(fresh).checked).toBe(false);
    expect(text(fresh)).not.toContain("stay beside the box");
    act(() => root?.unmount());
    // Set on the box, the lid is not turned with its hinge, and the panel does not say so.
    const ticked = mount({ hinge: true, hingeSide: "back", placeOnBox: true }, true);
    expect(onBox(ticked).checked).toBe(true);
    expect(onBox(ticked).disabled).toBe(false);
    expect(text(ticked)).toContain("stay beside the box");
    expect(turnHint(ticked)).toBeNull();
  });
});
