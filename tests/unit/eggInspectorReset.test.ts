// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { ShapeCustomization, WorkplaneShape } from "@/types/layerling";

/* The rows of an egg's joint in the panel (Discussion #3018): their reset arrows, and what other parts take along. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function render(fields: ShapeCustomization, patch: Partial<WorkplaneShape> = {}, saved?: ShapeCustomization) {
  const shape = { ...makeShapeFromAsset(shapeDefaultsAsset("egg")!, undefined, fields), id: "egg", ...patch } as WorkplaneShape;
  const onUpdate = vi.fn();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(ShapeInspector, {
    shape, snap: 1, snapOpen: false, workspace: saved ? { ...DEFAULT_WORKPLANE_WORKSPACE, shapeCustomizations: { egg: saved } } : DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
  })));
  const label = (text: string) => [...host!.querySelectorAll("span")].find((entry) => entry.textContent?.startsWith(text)) ?? null;
  const arrow = (text: string) => [...host!.querySelectorAll("span")].find((entry) => entry.textContent?.startsWith(text) && entry.querySelector(":scope > .property-reset"))?.querySelector<HTMLElement>(".property-reset") ?? null;
  const parts = [...host.querySelectorAll("select")].find((entry) => [...entry.options].some((option) => option.value === "slip"))!;
  return { label, arrow, parts, onUpdate };
}

describe("the joint of an egg in the panel", () => {
  it("has a row for the ridge only where halves click, without an arrow on a new egg, a small one too", () => {
    for (const size of [{}, { eggWidth: 20, eggHeight: 30, eggNeck: 4 }]) {
      const { label, arrow } = render({ eggParts: "click", ...size });
      expect(label("Ridge overlap")).not.toBeNull();
      expect(arrow("Ridge overlap")).toBeNull();
      expect(arrow("Clearance")).toBeNull();
      act(() => root!.unmount());
      host!.remove();
    }
    expect(render({ eggParts: "slip" }).label("Ridge overlap")).toBeNull();
  });

  it("says how long the pin of a hinged egg is, and has no row for its fixed neck", () => {
    const { label } = render({ eggParts: "hinge" });
    const hints = [...host!.querySelectorAll(".property-hint")].map((entry) => entry.textContent);
    expect(hints).toContain("Close the egg and push a piece of 1.75 mm filament, 20.25 mm long, through the hinge as its pin.");
    expect(label("Ridge overlap")).not.toBeNull();
    expect(label("Neck")).toBeNull();
    act(() => root!.unmount());
    host!.remove();
    render({ eggParts: "click" });
    expect(host!.textContent).not.toContain("filament");
  });

  it("takes the ridge of an older egg back to a new one's, and a slipped egg's clearance to its own start", () => {
    const old = render({ eggParts: "click" }, { eggBead: undefined });
    act(() => old.arrow("Ridge overlap")!.click());
    expect(old.onUpdate.mock.calls[0][0]).toMatchObject({ eggBead: 0.15 });
    act(() => root!.unmount());
    host!.remove();
    const slip = render({ eggParts: "slip" }, { eggGap: 0.3 });
    act(() => slip.arrow("Clearance")!.click());
    expect(slip.onUpdate.mock.calls[0][0]).toMatchObject({ eggGap: 0.1 });
  });

  it("holds a saved gap or ridge to the egg shown, not to a new egg's own size", () => {
    // A new egg's pitch of 3 mm cuts the gap at 0.45 mm, this one's lets it have the 0.6 mm saved.
    const wide = { eggGap: 0.6 };
    expect(render({ ...wide, eggNeck: 12, eggPitch: 4 }, {}, wide).arrow("Clearance")).toBeNull();
    act(() => root!.unmount());
    host!.remove();
    // Saved on a small egg, whose size cuts the ridge short.
    const small = { eggParts: "click", eggWidth: 20, eggHeight: 30, eggNeck: 4, eggBead: 0.2 } as const;
    expect(render({ ...small, eggWidth: 45, eggHeight: 60 }, {}, small).arrow("Ridge overlap")).toBeNull();
  });

  it("gives other parts their own start", () => {
    const { parts, onUpdate } = render({});
    act(() => {
      parts.value = "slip";
      parts.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(onUpdate.mock.calls[0][0]).toMatchObject({ eggParts: "slip", eggGap: 0.1 });
  });

  it("shows Pointed ceiling inside only on hollow eggs, on by default with its hint", () => {
    for (const eggParts of ["whole", "crack"] as const) {
      expect(render({ eggParts }).label("Pointed ceiling inside")).toBeNull();
      act(() => root!.unmount());
      host!.remove();
    }
    const { label, onUpdate } = render({ eggParts: "screw" }, { eggPointedCeiling: undefined });
    expect(label("Pointed ceiling inside")).not.toBeNull();
    const toggle = host!.querySelector<HTMLInputElement>('input[type="checkbox"][aria-label="Pointed ceiling inside"]')
      ?? [...host!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find((el) => el.closest(".property-row, label")?.textContent?.includes("Pointed ceiling inside"));
    expect(toggle?.checked).toBe(true);
    const hints = [...host!.querySelectorAll(".property-hint")].map((entry) => entry.textContent);
    expect(hints).toContain("Added for 3D printing so the tip prints without supports. Off: round hollow like the outside.");
    act(() => toggle!.click());
    expect(onUpdate.mock.calls[0][0]).toMatchObject({ eggPointedCeiling: false });
  });

  it("says under it where the ceiling may still need supports, on an egg from before and on one without the height", () => {
    const notes = (fields: ShapeCustomization, patch: Partial<WorkplaneShape> = {}) => {
      render(fields, patch);
      const found = [...host!.querySelectorAll(".property-hint")].map((entry) => entry.textContent ?? "").filter((text) => /may need supports/.test(text));
      act(() => root!.unmount());
      host!.remove();
      return found;
    };
    expect(notes({ eggParts: "screw" })).toEqual([]);
    expect(notes({ eggParts: "screw" }, { eggV2: undefined })).toEqual(["This egg is from an earlier version: its ceiling is flatter than 45° and may need supports. A new egg's ceiling prints without."]);
    expect(notes({ eggParts: "screw", eggWidth: 70, eggHeight: 50 })).toEqual(["There is not enough height here for a ceiling of 45°: near the tips this egg may need supports. A taller egg has room for it."]);
    expect(notes({ eggParts: "screw", eggPointedCeiling: false }, { eggV2: undefined })).toEqual([]);
    expect(notes({ eggParts: "whole" }, { eggV2: undefined })).toEqual([]);
  });

  it("shows Open wall only on hollow halves/shells, toggles pointed ceiling off when switched on, and shows note when no cell fits", () => {
    for (const eggParts of ["whole", "crack"] as const) {
      expect(render({ eggParts }).label("Open wall")).toBeNull();
      act(() => root!.unmount());
      host!.remove();
    }
    const { label, onUpdate } = render({ eggParts: "hinge" });
    expect(label("Open wall")).not.toBeNull();
    expect(label("Cell size")).toBeNull();
    const toggle = [...host!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find((el) => el.closest(".property-row, label")?.textContent?.includes("Open wall"));
    expect(toggle?.checked).toBe(false);
    act(() => toggle!.click());
    expect(onUpdate.mock.calls[0][0]).toMatchObject({ eggOpenWall: true, eggPointedCeiling: false });
    act(() => root!.unmount());
    host!.remove();

    // When switched on, shows Cell size, Web between the cells, Pattern layout + Another layout button, and Printable without supports.
    const open = render({ eggParts: "hinge", eggOpenWall: true, eggPointedCeiling: false });
    expect(open.label("Cell size")).not.toBeNull();
    expect(open.label("Web between the cells")).not.toBeNull();
    expect(open.label("Pattern layout")).not.toBeNull();
    expect(open.label("Printable without supports")).not.toBeNull();
    const shuffle = host!.querySelector<HTMLButtonElement>('[data-testid="egg-open-wall-shuffle"]');
    expect(shuffle).not.toBeNull();
    act(() => shuffle!.click());
    expect(open.onUpdate.mock.calls[0][0]).toMatchObject({ eggOpenWallSeed: 2 });
    act(() => root!.unmount());
    host!.remove();

    // When no cell fits, shows a note right under the switch.
    render({ eggParts: "hinge", eggWidth: 20, eggHeight: 30, eggOpenWall: true, eggOpenWallCell: 60, eggOpenWallWeb: 15 });
    expect(host!.textContent).toContain("No Voronoi cell fits");
  });
});
