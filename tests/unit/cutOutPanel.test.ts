// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CutOutPanel, type CutOutBodyItem } from "@/components/workplane/CutOutPanel";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

function mount(props: Parameters<typeof CutOutPanel>[0]) {
  Element.prototype.scrollTo ??= () => {};
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(CutOutPanel, props)));
  return container;
}

const noop = () => {};

describe("CutOutPanel", () => {
  it("with 2 bodies keeps Swap, part/host labels, and an enabled Keep both pieces switch", () => {
    const onSwap = vi.fn();
    const onKeepBothChange = vi.fn();
    const view = mount({
      partName: "Pin",
      hostName: "Collar",
      partColor: "#22aa44",
      hostColor: "#d41721",
      parts: [{ id: "pin", name: "Pin", color: "#22aa44" }],
      hostId: "collar",
      options: [
        { id: "pin", name: "Pin", color: "#22aa44" },
        { id: "collar", name: "Collar", color: "#d41721" },
      ],
      clearance: 0.2,
      keepBoth: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      onClearanceChange: noop,
      onKeepBothChange,
      onSwap,
      onHostChange: noop,
      onApply: noop,
      onCancel: noop,
    });

    expect(view.querySelector(".edge-modifier-header strong")?.textContent).toBe("Cut one body out of another");
    expect(view.querySelector('[role="dialog"]')?.getAttribute("aria-label") ?? view.querySelector(".edge-modifier-panel")?.getAttribute("aria-label")).toBe("Cut one body out of another");
    expect(view.textContent).toContain("Pin → Collar");
    expect(view.querySelector("select")).toBeNull();
    const swap = view.querySelector<HTMLButtonElement>(".tool-roles button.secondary")!;
    expect(swap.textContent?.trim()).toBe("Swap");
    act(() => swap.click());
    expect(onSwap).toHaveBeenCalledOnce();

    const checkbox = view.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(checkbox.disabled).toBe(false);
    act(() => checkbox.click());
    expect(onKeepBothChange).toHaveBeenCalledWith(true);
  });

  it("with 4 bodies shows a host selector instead of Swap, lists parts with swatches, and disables Keep both pieces", () => {
    const onHostChange = vi.fn();
    const onKeepBothChange = vi.fn();
    const options: CutOutBodyItem[] = [
      { id: "top", name: "Top log", color: "#aa6622" },
      { id: "left", name: "Left log", color: "#22aa44" },
      { id: "mid", name: "Middle log", color: "#2266cc" },
      { id: "right", name: "Right log", color: "#cc2244" },
    ];
    const parts = options.filter((o) => o.id !== "top");
    const view = mount({
      partName: parts[0].name,
      hostName: "Top log",
      partColor: parts[0].color,
      hostColor: "#aa6622",
      parts,
      hostId: "top",
      options,
      clearance: 0,
      keepBoth: true, // even a stale true must render unchecked and disabled
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      onClearanceChange: noop,
      onKeepBothChange,
      onSwap: noop,
      onHostChange,
      onApply: noop,
      onCancel: noop,
    });

    expect(view.querySelector(".edge-modifier-header strong")?.textContent).toBe("Cut bodies out of another");
    expect(view.querySelector('[role="dialog"]')?.getAttribute("aria-label") ?? view.querySelector(".edge-modifier-panel")?.getAttribute("aria-label")).toBe("Cut bodies out of another");
    expect(view.textContent).toContain("3 parts → Top log");
    expect(view.querySelector(".tool-roles button.secondary")).toBeNull();

    const select = view.querySelector<HTMLSelectElement>(".tool-roles select")!;
    expect(select).not.toBeNull();
    expect(select.value).toBe("top");
    expect([...select.options].map((o) => o.textContent)).toEqual(["Top log", "Left log", "Middle log", "Right log"]);

    act(() => {
      select.value = "mid";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(onHostChange).toHaveBeenCalledWith("mid");

    const partRows = [...view.querySelectorAll(".cut-out-parts-list li")];
    expect(partRows).toHaveLength(3);
    expect(partRows.map((row) => row.textContent?.trim())).toEqual(["Left log", "Middle log", "Right log"]);
    expect(view.querySelectorAll(".cut-out-parts-list .outliner-swatch")).toHaveLength(3);

    const checkbox = view.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(checkbox.disabled).toBe(true);
    expect(checkbox.checked).toBe(false);
    expect(view.textContent).toContain("Only available with two bodies");
    act(() => checkbox.click());
    expect(onKeepBothChange).not.toHaveBeenCalled();
  });

  it("caps the visible parts list at 5 and shows how many more there are", () => {
    const parts: CutOutBodyItem[] = Array.from({ length: 7 }, (_, i) => ({
      id: `p${i + 1}`,
      name: `Bolt ${i + 1}`,
      color: "#4477aa",
    }));
    const host: CutOutBodyItem = { id: "plate", name: "Plate", color: "#cc4422" };
    const view = mount({
      partName: parts[0].name,
      hostName: host.name,
      partColor: parts[0].color,
      hostColor: host.color,
      parts,
      hostId: host.id,
      options: [host, ...parts],
      clearance: 0,
      keepBoth: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      onClearanceChange: noop,
      onKeepBothChange: noop,
      onSwap: noop,
      onHostChange: noop,
      onApply: noop,
      onCancel: noop,
    });

    const rows = [...view.querySelectorAll(".cut-out-parts-list li")];
    expect(rows).toHaveLength(6);
    expect(rows.slice(0, 5).map((r) => r.textContent?.trim())).toEqual(["Bolt 1", "Bolt 2", "Bolt 3", "Bolt 4", "Bolt 5"]);
    expect(rows[5].textContent?.trim()).toBe("and 2 more");
  });
});
