// @vitest-environment jsdom
import { shellStackRoom } from "@/lib/shellStackLimits";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ShellPanel } from "@/components/workplane/ShellPanel";
import type { ShellDividers } from "@/lib/shellGridLimits";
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

/** The Hollow panel for a box 100 x 70 with these dividers; what it hands on comes back in `changes`. */
function mount(dividers: ShellDividers | null, more: Record<string, unknown> = {}) {
  const changes: (ShellDividers | null)[] = [];
  const nothing = () => {};
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShellPanel, {
      targetName: "Box", thickness: 2, maxThickness: 10, openings: "top", edges: "round", stack: 0, stackOffered: true,
      gridCells: 0, gridFit: false, gridMagnets: false, onGridMagnetsChange: nothing, gridScrews: false, onGridScrewsChange: nothing, gridMax: 2, gridColumns: 2, gridRows: 1,
      dividers, insideWidth: 96, insideDepth: 66, pocketParts: [{ id: "part", name: "Part" }], onAddPocket: nothing, dividerFullHeight: 33,
      shelf: 0, shelfHeight: 20, shelfOffered: true, workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null,
      appliedFeatureCount: 0, reversibleFeatureCount: 0, historyOptions: [], onRemoveFeature: nothing,
      onThicknessChange: nothing, onOpeningsChange: nothing, onEdgesChange: nothing, onStackChange: nothing, onGridChange: nothing, onGridSize: nothing,
      onDividersChange: (value: ShellDividers | null) => changes.push(value), onShelfChange: nothing, onShelfHeightChange: nothing, onApply: nothing, onCancel: nothing, ...more,
    } as unknown as Parameters<typeof ShellPanel>[0]));
  });
  return { panel: container, changes };
}

const find = (panel: HTMLElement, id: string) => panel.querySelector<HTMLElement>(`[data-testid="${id}"]`);

describe("the Hollow panel with the dividers as a loose insert", () => {
  it("offers the insert only once there are dividers, and switches it on and off", () => {
    expect(find(mount(null).panel, "shell-insert")).toBeNull();
    act(() => root?.unmount());
    const fixed = mount({ x: 1, z: 1 });
    const box = find(fixed.panel, "shell-insert") as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(fixed.panel.textContent).not.toContain("Play round the insert");
    act(() => box.click());
    expect(fixed.changes.at(-1)).toEqual({ x: 1, z: 1, insert: true });
    act(() => root?.unmount());
    const loose = mount({ x: 1, z: 1, insert: true, insertPlay: 0.4 });
    expect((find(loose.panel, "shell-insert") as HTMLInputElement).checked).toBe(true);
    expect(loose.panel.textContent).toContain("Play round the insert");
    expect(loose.panel.textContent).toContain("On Apply the dividers become a tray to take out");
    act(() => find(loose.panel, "shell-insert")!.click());
    // Switched off, the flag goes; the play is kept for the next time.
    expect(loose.changes.at(-1)).toEqual({ x: 1, z: 1, insert: undefined, insertPlay: 0.4 });
  });

  it("leaves the finger scoops and the shaped pockets out while the dividers are an insert", () => {
    const fixed = mount({ x: 1, z: 1 });
    expect(find(fixed.panel, "shell-scoops")).not.toBeNull();
    expect(find(fixed.panel, "shell-pockets")).not.toBeNull();
    act(() => root?.unmount());
    const loose = mount({ x: 1, z: 1, insert: true });
    expect(find(loose.panel, "shell-scoops")).toBeNull();
    expect(find(loose.panel, "shell-pockets")).toBeNull();
    // Walls set by hand can be an insert as well.
    act(() => root?.unmount());
    const manual = mount({ x: 0, z: 0, manual: true, walls: [{ dir: "x", at: 30, from: 0, to: 66 }] });
    expect(find(manual.panel, "shell-insert")).not.toBeNull();
  });
});

describe("the Hollow panel with a loose tray without dividers (Discussion #2193)", () => {
  it("offers the tray where there are no dividers, with its play and its height, and switches it on and off", () => {
    const none = mount(null, { trayFullHeight: 28.5 });
    const box = find(none.panel, "shell-tray") as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(none.panel.textContent).toContain("Loose tray without dividers");
    expect(none.panel.textContent).not.toContain("Tray height");
    act(() => box.click());
    expect(none.changes.at(-1)).toEqual({ x: 0, z: 0, insert: true });
    act(() => root?.unmount());
    const tray = mount({ x: 0, z: 0, insert: true, height: 12 }, { trayFullHeight: 28.5 });
    expect((find(tray.panel, "shell-tray") as HTMLInputElement).checked).toBe(true);
    // The dividers' own switch is not shown with it, and scoops and shaped pockets are left out as with any insert.
    expect(find(tray.panel, "shell-insert")).toBeNull();
    expect(find(tray.panel, "shell-scoops")).toBeNull();
    expect(tray.panel.textContent).toContain("Play round the insert");
    expect(tray.panel.textContent).toContain("Tray height");
    expect(tray.panel.textContent).toContain("On Apply a tray to lift out is laid in front of the box");
    expect(tray.panel.textContent).not.toContain("the tray rests on the ledge");
    act(() => find(tray.panel, "shell-tray")!.click());
    expect(tray.changes.at(-1)).toBeNull();
  });

  it("keeps scoops when the tray is switched off, says where it rests with a shelf ledge, and gives way to dividers", () => {
    const scoops = [{ x: 10, z: 10, side: "front" as const }];
    const tray = mount({ x: 0, z: 0, insert: true, scoops }, { trayFullHeight: 8.5, shelf: 2 });
    expect(tray.panel.textContent).toContain("With a shelf ledge the tray rests on the ledge");
    act(() => find(tray.panel, "shell-tray")!.click());
    expect(tray.changes.at(-1)).toEqual({ x: 0, z: 0, insert: undefined, scoops });
    // A box too low for a tray of any height to choose from has no height slider.
    act(() => root?.unmount());
    expect(mount({ x: 0, z: 0, insert: true }, { trayFullHeight: 2 }).panel.textContent).not.toContain("Tray height");
    // With dividers the tray's switch makes way for theirs; with a Gridfinity floor there is neither.
    act(() => root?.unmount());
    const divided = mount({ x: 1, z: 1, insert: true });
    expect(find(divided.panel, "shell-tray")).toBeNull();
    expect(find(divided.panel, "shell-insert")).not.toBeNull();
    act(() => root?.unmount());
    expect(find(mount(null, { gridCells: 1 }).panel, "shell-tray")).toBeNull();
  });

  it("offers a knob or a grip bar for the tray of a box open at a side as well, with its size (Discussion #2221)", () => {
    // Open at the top alone: no knob to choose, and a line that says how the tray becomes a drawer.
    const closed = mount({ x: 0, z: 0, insert: true }, { trayFullHeight: 28.5 });
    expect(find(closed.panel, "shell-tray-knob")).toBeNull();
    expect(closed.panel.textContent).toContain("For a drawer, leave the box open at the front (Open sides), with the top open or closed");
    act(() => root?.unmount());
    const open = mount({ x: 0, z: 0, insert: true }, { trayFullHeight: 28.5, openings: ["top", "front"] });
    const kinds = () => Array.from(find(open.panel, "shell-tray-knob")!.querySelectorAll("button"));
    expect(kinds().map((button) => button.textContent)).toEqual(["None", "Round knob", "Grip bar", "Bow", "Cup", "Notch"]);
    expect(kinds().map((button) => button.getAttribute("aria-pressed"))).toEqual(["true", "false", "false", "false", "false", "false"]);
    expect(open.panel.textContent).not.toContain("Knob size");
    expect(open.panel.textContent).not.toContain("For a drawer, leave the box open");
    expect(open.panel.textContent).toContain("to pull it out by like a drawer");
    act(() => kinds()[1].click());
    expect(open.changes.at(-1)).toEqual({ x: 0, z: 0, insert: true, insertKnob: "knob" });
    act(() => kinds()[2].click());
    expect(open.changes.at(-1)).toEqual({ x: 0, z: 0, insert: true, insertKnob: "bar" });
    act(() => root?.unmount());
    // Chosen, it has a size, up to what the tray's wall takes; None takes the knob away and keeps the size for the next time.
    const knob = mount({ x: 0, z: 0, insert: true, insertKnob: "knob", insertKnobSize: 12 }, { trayFullHeight: 28.5, openings: ["top", "left"] });
    expect(find(knob.panel, "shell-tray-knob")!.querySelectorAll("button")[1].getAttribute("aria-pressed")).toBe("true");
    expect(knob.panel.textContent).toContain("Knob size");
    const size = Array.from(knob.panel.querySelectorAll<HTMLInputElement>("input[type=range]")).at(-1)!;
    expect(Number(size.max)).toBe(27.5);
    expect(Number(size.value)).toBe(12);
    act(() => find(knob.panel, "shell-tray-knob")!.querySelectorAll("button")[0].click());
    expect(knob.changes.at(-1)).toEqual({ x: 0, z: 0, insert: true, insertKnob: undefined, insertKnobSize: 12 });
    act(() => root?.unmount());
    // A tray set lower than a knob needs says so and has no size to choose.
    const low = mount({ x: 0, z: 0, insert: true, insertKnob: "knob", height: 6 }, { trayFullHeight: 28.5, openings: ["top", "front"] });
    expect(low.panel.textContent).toContain("The tray is too low for a knob");
    expect(low.panel.textContent).not.toContain("Knob size");
    // Dividers, stacking and the Gridfinity floor are for a box open at the top alone; the tray is offered by itself for the drawer.
    act(() => root?.unmount());
    const drawer = mount(null, { trayFullHeight: 28.5, openings: ["top", "front"], stackOffered: false });
    expect(drawer.panel.querySelector(".shell-grid")).toBeNull();
    expect(find(drawer.panel, "shell-drawer")).not.toBeNull();
    act(() => find(drawer.panel, "shell-tray")!.click());
    expect(drawer.changes.at(-1)).toEqual({ x: 0, z: 0, insert: true });
    act(() => root?.unmount());
    expect(find(mount({ x: 0, z: 0, insert: true }, { trayFullHeight: 28.5, openings: ["top", "front"], stackOffered: false }).panel, "shell-tray-knob")).not.toBeNull();
    // Not for a box open at two upright sides, or at none at the top.
    act(() => root?.unmount());
    expect(find(mount(null, { openings: ["top", "front", "back"], stackOffered: false }).panel, "shell-tray")).toBeNull();
    act(() => root?.unmount());
    expect(find(mount(null, { openings: ["front", "back"], stackOffered: false }).panel, "shell-tray")).toBeNull();
    // Open at the bottom as well as the top is no side to pull a drawer out at.
    act(() => root?.unmount());
    expect(find(mount({ x: 0, z: 0, insert: true }, { trayFullHeight: 28.5, openings: "top-bottom" }).panel, "shell-tray-knob")).toBeNull();
  });

  it("offers the tray as a drawer in a box closed at the top and open at the front only (Discussion #2256)", () => {
    const drawer = mount(null, { trayFullHeight: 27, openings: ["front"], stackOffered: false });
    expect(find(drawer.panel, "shell-drawer")).not.toBeNull();
    act(() => find(drawer.panel, "shell-tray")!.click());
    expect(drawer.changes.at(-1)).toEqual({ x: 0, z: 0, insert: true });
    act(() => root?.unmount());
    // Switched on, it says that the tray slides in under the closed top, and offers a knob or a grip bar.
    const on = mount({ x: 0, z: 0, insert: true }, { trayFullHeight: 27, openings: ["front"], stackOffered: false });
    expect(on.panel.textContent).toContain("slides in at the open side, under the closed top");
    expect(on.panel.textContent).not.toContain("so the lid still fits");
    expect(find(on.panel, "shell-tray-knob")).not.toBeNull();
    // Closed all round, or open at the bottom as well, there is no drawer.
    act(() => root?.unmount());
    expect(find(mount(null, { openings: [], stackOffered: false }).panel, "shell-tray")).toBeNull();
    act(() => root?.unmount());
    expect(find(mount(null, { openings: ["bottom", "front"], stackOffered: false }).panel, "shell-tray")).toBeNull();
  });
});

describe("the Hollow panel's step on to the lid", () => {
  it("offers to apply and go on to the lid with the top open, and not without", () => {
    let asked = 0;
    const open = mount({ x: 1, z: 1 }, { onMakeLid: () => { asked += 1; } });
    const button = find(open.panel, "shell-then-lid") as HTMLButtonElement;
    expect(button.textContent).toBe("Apply and make the lid");
    act(() => button.click());
    expect(asked).toBe(1);
    act(() => root?.unmount());
    // A sealed cavity or an open bottom alone takes no lid; nor is the button there where nothing opens the tool.
    expect(find(mount(null, { onMakeLid: () => {}, openings: "none" }).panel, "shell-then-lid")).toBeNull();
    act(() => root?.unmount());
    expect(find(mount(null, { onMakeLid: () => {}, openings: "bottom" }).panel, "shell-then-lid")).toBeNull();
    act(() => root?.unmount());
    expect(find(mount({ x: 1, z: 1 }).panel, "shell-then-lid")).toBeNull();
    act(() => root?.unmount());
    // With an error showing, the hollowing cannot be kept: the step waits.
    expect((find(mount(null, { onMakeLid: () => {}, error: "Walls too thick" }).panel, "shell-then-lid") as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("the divider height in a stackable box (Discussion #2738)", () => {
  it("runs only up to where the foot of the box above ends, and says so", () => {
    const room = shellStackRoom(3);
    const stacked = mount({ x: 1, z: 1 }, { stack: 3 });
    const ranges = Array.from(stacked.panel.querySelectorAll<HTMLInputElement>('input[type="range"]'));
    expect(ranges.some((input) => Math.abs(Number(input.max) - (33 - room)) < 1e-6)).toBe(true);
    expect(ranges.some((input) => Number(input.max) === 33)).toBe(false);
    expect(stacked.panel.textContent).toContain("under the rim, where its foot ends");
    act(() => root?.unmount());
    // A box that does not stack keeps the full height up to the rim.
    const plain = mount({ x: 1, z: 1 });
    const plainRanges = Array.from(plain.panel.querySelectorAll<HTMLInputElement>('input[type="range"]'));
    expect(plainRanges.some((input) => Number(input.max) === 33)).toBe(true);
    expect(plain.panel.textContent).not.toContain("where its foot ends");
  });

  it("keeps the rail width where the rails are too large and only the least would fit (PR #2985)", () => {
    // Rails down to the smallest can still be asked for where larger ones do not fit.
    const least = mount({ x: 0, z: 0, insert: true, insertRails: "sides" }, { trayFullHeight: 7, openings: ["front"] });
    expect(least.panel.textContent).toContain("Rail width");
    act(() => root?.unmount());
  });

  it("goes by the side that opens in a box turned by a quarter (PR #2985)", () => {
    const buttons = (panel: HTMLElement, id: string) => [...find(panel, id)!.querySelectorAll("button")];
    // A box turned by a quarter opens at its narrow end: the rails go by that (PR #2985).
    for (const [turned, size] of [[0, undefined], [90, 2.8]] as const) {
      const box = mount({ x: 0, z: 0, insert: true }, { trayFullHeight: 28.5, openings: ["front"], insideWidth: 96, insideDepth: 18, turned });
      act(() => buttons(box.panel, "shell-tray-rails")[1].click());
      expect((box.changes.at(-1) as { insertRailSize?: number }).insertRailSize).toBe(size);
      act(() => root?.unmount());
    }
  });

  it("gives the handle the front's height (PR #2985)", () => {
    // On a front the handle has the front's height, however low the drawer is.
    for (const front of [undefined, "flat" as const]) {
      const shallow = mount({ x: 0, z: 0, insert: true, height: 6, insertKnob: "bow", ...(front ? { insertFront: front } : {}) }, { trayFullHeight: 28.5, openings: ["top", "front"] });
      expect(shallow.panel.textContent!.includes("too low for a knob")).toBe(!front);
      expect(shallow.panel.textContent!.includes("Knob size")).toBe(Boolean(front));
      act(() => root?.unmount());
    }
  });

  it("offers a drawer rails, a front and more handles, as large as the box has room for (Discussion #2953)", () => {
    const buttons = (panel: HTMLElement, id: string) => [...find(panel, id)!.querySelectorAll("button")];
    const drawer = mount({ x: 0, z: 0, insert: true }, { trayFullHeight: 28.5, openings: ["top", "front"] });
    expect(buttons(drawer.panel, "shell-tray-rails").map((button) => button.textContent)).toEqual(["None", "Under the drawer", "At the sides"]);
    act(() => buttons(drawer.panel, "shell-tray-rails")[2].click());
    expect(drawer.changes.at(-1)).toEqual({ x: 0, z: 0, insert: true, insertRails: "sides" });
    act(() => buttons(drawer.panel, "shell-tray-front")[3].click());
    expect(drawer.changes.at(-1)).toEqual({ x: 0, z: 0, insert: true, insertFront: "frame" });
    expect(buttons(drawer.panel, "shell-tray-knob")).toHaveLength(6);
    act(() => buttons(drawer.panel, "shell-tray-knob")[5].click());
    expect(drawer.changes.at(-1)).toEqual({ x: 0, z: 0, insert: true, insertKnob: "notch" });
    act(() => root?.unmount());

    // In a low box the rails start smaller; where they no longer fit, the window says so.
    const low = mount({ x: 0, z: 0, insert: true }, { trayFullHeight: 9, openings: ["front"] });
    act(() => buttons(low.panel, "shell-tray-rails")[2].click());
    expect(low.changes.at(-1)).toEqual({ x: 0, z: 0, insert: true, insertRails: "sides", insertRailSize: 2.8 });
    act(() => root?.unmount());
    const tight = mount({ x: 0, z: 0, insert: true, insertRails: "sides" }, { trayFullHeight: 9, openings: ["front"] });
    expect(tight.panel.textContent).toContain("The rails do not fit into this box");
    act(() => root?.unmount());

    // With a shelf ledge the drawer rests on that, and a box open at the top alone has no drawer.
    expect(find(mount({ x: 0, z: 0, insert: true }, { trayFullHeight: 28.5, openings: ["front"], shelf: 2 }).panel, "shell-tray-rails")).toBeNull();
    act(() => root?.unmount());
    expect(find(mount({ x: 0, z: 0, insert: true }, { trayFullHeight: 28.5 }).panel, "shell-tray-front")).toBeNull();
  });
});
