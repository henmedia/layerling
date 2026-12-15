// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CableChannelPanel, type CableChannelPanelResult } from "@/components/workplane/CableChannelPanel";
import { CABLE_DEFAULTS, type CableChannelOptions } from "@/lib/cableChannel";
import { setLanguage } from "@/lib/i18n";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(async () => {
  await setLanguage("en", false);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mount(props: { workspace?: typeof DEFAULT_WORKPLANE_WORKSPACE; entrySet?: boolean; exitSet?: boolean; picking?: "entry" | "exit" | null; result?: CableChannelPanelResult; settings?: Partial<CableChannelOptions> }) {
  const calls: string[] = [];
  const changes: Array<Partial<CableChannelOptions>> = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(CableChannelPanel, {
      targetName: "Deer",
      settings: { ...CABLE_DEFAULTS, ...props.settings },
      entrySet: props.entrySet ?? false,
      exitSet: props.exitSet ?? false,
      picking: props.picking ?? null,
      result: props.result ?? { state: "idle" },
      workspace: props.workspace ?? DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      onChange: (patch) => {
        calls.push("change");
        changes.push(patch);
      },
      onPick: (end) => calls.push(`pick:${end}`),
      onApply: () => calls.push("apply"),
      onCancel: () => calls.push("cancel"),
    }));
  });
  return { panel: container, calls, changes };
}

const text = (panel: HTMLElement) => panel.textContent ?? "";
const applyButton = (panel: HTMLElement) => panel.querySelector<HTMLButtonElement>(".edge-modifier-footer button.primary")!;

describe("the cable channel's panel", () => {
  it("asks for the entry first and waits for a click on the body", () => {
    const { panel } = mount({ picking: "entry" });
    expect(text(panel)).toContain("Now click on the body …");
    expect(text(panel)).toContain("Exit");
    for (const label of ["Diameter", "Smallest bend", "Least wall"]) expect(text(panel)).toContain(label);
    // Nothing found yet: nothing to make.
    expect(applyButton(panel).disabled).toBe(true);
  });

  it("lets an end be set again, and says what the way it found measures", () => {
    const { panel, calls } = mount({ entrySet: true, exitSet: true, result: { state: "found", length: 134.62, minBend: 25, minWall: 2.94, tight: false, thin: false } });
    expect(text(panel)).toContain("Way found: 134.62 mm, tightest bend 25 mm, thinnest wall 2.94 mm.");
    const again = [...panel.querySelectorAll<HTMLButtonElement>(".cable-channel-end button")];
    expect(again.map((button) => button.textContent)).toEqual(["Set again", "Set again"]);
    act(() => again[1].click());
    expect(calls).toContain("pick:exit");
    expect(applyButton(panel).disabled).toBe(false);
    act(() => applyButton(panel).click());
    expect(calls).toContain("apply");
  });

  it("says what the way measures in the workspace's unit (whole-project check, third pass)", () => {
    const workspace = { ...DEFAULT_WORKPLANE_WORKSPACE, units: "Imperial", scale: "1:1 (inches)", inchFormat: "decimal" as const, accuracy: 2 };
    const { panel } = mount({ workspace, entrySet: true, exitSet: true, result: { state: "found", length: 127, minBend: 25.4, minWall: 2.54, tight: false, thin: false } });
    expect(text(panel)).toContain("Way found: 5 in, tightest bend 1 in, thinnest wall 0.1 in.");
  });

  it("says a straight channel is straight, and warns in red when a bend had to be tighter than asked", () => {
    const straight = mount({ entrySet: true, exitSet: true, result: { state: "found", length: 80, minBend: Infinity, minWall: 17.5, tight: false, thin: false } });
    expect(text(straight.panel)).toContain("Way found: 80 mm, straight, thinnest wall 17.5 mm.");
    act(() => root?.unmount());
    const tight = mount({ entrySet: true, exitSet: true, result: { state: "found", length: 50, minBend: 12, minWall: 3, tight: true, thin: false } });
    expect(tight.panel.querySelector(".cable-channel-status.warning")).not.toBeNull();
    expect(text(tight.panel)).toContain("A bend is tighter than asked");
  });

  it("says when the way goes round holes that are not grouped with the body yet (Discussion #2454)", () => {
    const plain = mount({ entrySet: true, exitSet: true, result: { state: "found", length: 60, minBend: 25, minWall: 3, tight: false, thin: false } });
    expect(text(plain.panel)).not.toContain("goes round the holes");
    act(() => root?.unmount());
    const round = mount({ entrySet: true, exitSet: true, result: { state: "found", length: 72, minBend: 25, minWall: 2.5, tight: false, thin: false, holes: 1 } });
    expect(text(round.panel)).toContain("It goes round the holes that reach into the body but are not grouped with it yet.");
    expect(round.panel.querySelector(".cable-channel-status.warning")).toBeNull();
  });

  it("shows why no channel could be found", () => {
    const { panel } = mount({ entrySet: true, exitSet: true, result: { state: "error", message: "No way found that keeps the wall." } });
    expect(panel.querySelector("[role=alert]")!.textContent).toBe("No way found that keeps the wall.");
    expect(applyButton(panel).disabled).toBe(true);
  });

  it("offers round, square and a slot, with the sizes each needs (Discussion #2525)", () => {
    const { panel, changes } = mount({ entrySet: true, exitSet: true });
    const shapes = [...panel.querySelectorAll<HTMLButtonElement>("[role=radio]")];
    expect(shapes.map((button) => button.textContent)).toEqual(["Round", "Square", "Slot"]);
    expect(shapes[0].getAttribute("aria-checked")).toBe("true");
    // Round: a diameter and no slot settings; coming out level can be asked for with every shape.
    expect(text(panel)).toContain("Diameter");
    expect(text(panel)).not.toContain("Slot width");
    expect(panel.querySelector("[data-testid=cable-level]")).not.toBeNull();
    act(() => shapes[2].click());
    act(() => panel.querySelector<HTMLInputElement>("[data-testid=cable-level]")!.click());
    expect(changes).toEqual([{ shape: "slot" }, { level: true }]);
  });

  it("asks a slot for its thickness, its width and whether it stands upright", () => {
    const { panel, changes } = mount({ entrySet: true, exitSet: true, settings: { shape: "slot" } });
    for (const label of ["Thickness", "Slot width", "Stand the slot upright", "Exit at the entry's height"]) expect(text(panel)).toContain(label);
    expect(text(panel)).not.toContain("Diameter");
    act(() => panel.querySelector<HTMLInputElement>("[data-testid=cable-upright]")!.click());
    expect(changes).toEqual([{ upright: true }]);
    act(() => root!.unmount());
    root = null;
    container?.remove();
    const square = mount({ settings: { shape: "square" } }).panel;
    expect(text(square)).toContain("Side");
    expect(text(square)).not.toContain("Slot width");
  });
});
