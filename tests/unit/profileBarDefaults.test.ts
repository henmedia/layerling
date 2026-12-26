// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { WorkspaceSettingsModal } from "@/components/workplane/WorkspaceSettingsModal";
import { t } from "@/lib/i18n";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { DEFAULT_WORKPLANE_WORKSPACE, type WorkspaceSettings } from "@/lib/workplaneSettings";
import type { ShapeCustomization, WorkplaneShape } from "@/types/layerling";

/* What a profile bar starts with and goes back to: an omega and a slotted one have measures of their own (Discussion #1959). */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
HTMLElement.prototype.scrollTo ??= () => {};

let root: Root | null = null;
let host: HTMLElement | null = null;
function clear() {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
}
afterEach(clear);

const bar = (fields: ShapeCustomization) => makeShapeFromAsset(shapeDefaultsAsset("profileBar")!, undefined, fields);

/** The names of the rows with a reset arrow, and what the arrow of one of them does. */
function inspect(fields: ShapeCustomization, saved?: ShapeCustomization) {
  clear();
  const onUpdate = vi.fn();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() => root!.render(createElement(ShapeInspector, {
    shape: { ...bar(fields), id: "bar" } as WorkplaneShape, snap: 1, snapOpen: false,
    workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, shapeCustomizations: saved ? { profileBar: saved } : {} },
    onUpdate, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
  })));
  const rows = [...host.querySelectorAll(".property-reset")].map((arrow) => arrow.parentElement!);
  const names = rows.map((row) => row.textContent!.trim());
  const reset = (label: string) => {
    act(() => rows.find((row) => row.textContent!.startsWith(label))!.querySelector<HTMLElement>(".property-reset")!.click());
    return onUpdate.mock.calls.at(-1)![0];
  };
  return { names, reset };
}

function settings(saved: ShapeCustomization) {
  clear();
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  let workspace: WorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, shapeCustomizations: { profileBar: saved } };
  const render = () => root!.render(createElement(WorkspaceSettingsModal, {
    workspace, snap: 1, themePreference: "system", moveDimensionsEnabled: true, originDimensionsEnabled: false, startInPerspective: true, hasStartView: false,
    onWorkspaceChange: (next) => { workspace = next; render(); },
    onSnapChange: vi.fn(), onMoveDimensionsEnabledChange: vi.fn(), onOriginDimensionsEnabledChange: vi.fn(), onStartInPerspectiveChange: vi.fn(), onResetStartView: vi.fn(), onMakeDefault: vi.fn(), onClose: vi.fn(),
  }));
  const choose = (select: HTMLSelectElement, value: string) => act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  act(render);
  act(() => [...host!.querySelectorAll("button")].find((button) => button.textContent?.includes(t("workspace.shapeDefaults")))!.click());
  choose(host.querySelector<HTMLSelectElement>(".workspace-shape-picker select")!, "profileBar");
  const type = (value: string) => {
    choose([...host!.querySelectorAll("select")].find((select) => [...select.options].some((option) => option.value === "omega"))!, value);
    return workspace.shapeCustomizations.profileBar;
  };
  /** What is typed into the field of this name, taken on when it is left. */
  const enter = (label: string, value: string) => {
    const field = [...host!.querySelectorAll("label")].find((row) => row.querySelector("span")?.textContent === label)!.querySelector("input")!;
    act(() => { field.focus(); field.value = value; field.blur(); });
    return workspace.shapeCustomizations.profileBar;
  };
  return Object.assign(type, { enter });
}

describe("the reset arrows of a profile bar", () => {
  it("shows none beside the measures of a new rail or slotted profile, only beside the type", () => {
    expect(inspect({ profileBarType: "omega" }).names).toEqual([t("prop.profileBarType")]);
    expect(inspect({ profileBarType: "slotted" }).names).toEqual([t("prop.profileBarType")]);
    expect(inspect({ profileBarType: "i" }).names).toEqual([]);
    // The high rail differs in its height alone: walls of 1.5 mm belong to it.
    expect(inspect({ profileBarType: "omega", height: 15 }).names).toEqual([t("prop.profileBarType"), t("prop.profileBarSize"), t("prop.height")]);
  });

  it("shows none beside the walls of an insert or of two cells (Discussion #3039)", () => {
    const type = t("prop.profileBarType");
    expect(inspect({ profileBarType: "insert" }).names).toEqual([type]);
    expect(inspect({ profileBarType: "insert", width: 16.1 }).names).toEqual([type, t("prop.profileBarSize"), t("prop.width"), t("prop.height")]);
    expect(inspect({ profileBarType: "slotted", profileBarDouble: true }).names).toEqual([type, t("prop.profileBarSize"), t("prop.height")]);
    // Its clearance goes back with the size that belongs to it.
    expect(inspect({ profileBarType: "insert", profileBarClearance: 0.4 }).reset(t("prop.snapFitClearance"))).toMatchObject({ profileBarClearance: 0.2, width: 10.6, height: 3.2, profileBarWeb: 5.8 });
  });

  it("takes a changed measure back to the rail's own", () => {
    expect(inspect({ profileBarType: "omega", profileBarSlot: 20 }).reset(t("prop.profileBarHat"))).toMatchObject({ profileBarSlot: 27 });
    expect(inspect({ profileBarType: "omega", height: 15, profileBarWeb: 3 }).reset(t("prop.profileBarWeb"))).toMatchObject({ profileBarWeb: 1.5 });
  });

  it("goes back to the lips a C purlin starts with, and not to those the sides hold (Discussion #3082)", () => {
    const type = t("prop.profileBarType");
    expect(inspect({ profileBarType: "c" }).names).toEqual([type]);
    expect(inspect({ profileBarType: "c", profileBarSlot: 8 }).reset(t("prop.profileBarLipLength"))).toMatchObject({ profileBarSlot: 6 });
    // Sides of 7 mm: the lips are as long, and nothing to take back.
    expect(inspect({ profileBarType: "c", profileBarFlange: 7 }).names).toEqual([type, t("prop.profileBarFlange")]);
  });

  it("shows none beside a measure that another wall holds down, where a click did nothing", () => {
    const type = t("prop.profileBarType");
    expect(inspect({ profileBarType: "i", profileBarFlange: 9 }).names).toEqual([t("prop.profileBarFlange")]);
    expect(inspect({ profileBarType: "i", profileBarWeb: 18 }).names).toEqual([t("prop.profileBarWeb")]);
    expect(inspect({ profileBarType: "u", profileBarWeb: 18 }).names).toEqual([type, t("prop.profileBarWeb")]);
    expect(inspect({ profileBarType: "omega", profileBarSlot: 1 }).names).toEqual([type, t("prop.profileBarHat")]);
    // A radius changed there goes back to the largest it has room for.
    expect(inspect({ profileBarType: "i", profileBarFlange: 9, profileBarRadius: 0.5 }).reset(t("prop.profileBarRadius")).profileBarRadius).toBeCloseTo(0.95, 6);
  });

  it("follows the saved bar where it has the same measures, and not where they mean something else", () => {
    const beam = { profileBarType: "t", width: 30, height: 30, profileBarWeb: 5 } as const;
    expect(inspect({ ...beam, profileBarType: "z" }, beam).names).toEqual([t("prop.profileBarType")]);
    expect(inspect({ profileBarType: "omega" }, beam).names).toEqual([t("prop.profileBarType")]);
    const rail = { profileBarType: "omega", width: 40, height: 10, profileBarWeb: 2 } as const;
    expect(inspect(rail, rail).names).toEqual([]);
    // A saved rail of its own size is no entry of the size list, so that row has nothing to go back to.
    expect(inspect({ profileBarType: "omega" }, rail).names).toEqual([t("prop.width"), t("prop.height"), t("prop.profileBarWeb")]);
    expect(inspect({ profileBarType: "i" }, rail).names).toEqual([t("prop.profileBarType")]);
  });
});

describe("the type of a profile bar in the settings window", () => {
  it("starts with the new type's own measures to and from a rail or slotted profile", () => {
    const slotted = { profileBarType: "slotted", width: 30, depth: 100, profileBarWeb: 2.5, profileBarSlot: 8, color: "#ff0000" } as const;
    const choose = settings(slotted);
    expect(choose("omega")).toEqual({ profileBarType: "omega", depth: 100, color: "#ff0000" });
    expect(bar(choose("omega")!)).toMatchObject({ width: 35, height: 7.5, depth: 100, profileBarWeb: 1, profileBarSlot: 27 });
    expect(bar(settings({ profileBarType: "omega", width: 35, height: 7.5 })("slotted")!)).toMatchObject({ width: 20, height: 20 });
    expect(bar(settings({ profileBarType: "omega", width: 35, height: 7.5 })("i")!)).toMatchObject({ width: 20, height: 20, profileBarWeb: 3 });
  });

  it("keeps the measures between the types that share them", () => {
    expect(settings({ profileBarType: "t", width: 30, profileBarWeb: 5 })("u")).toEqual({ profileBarType: "u", width: 30, profileBarWeb: 5 });
  });

  it("holds the lips of a C purlin to its sides, and lets them go with it (Discussion #3082)", () => {
    const window = settings({ profileBarType: "u", profileBarFlange: 4 });
    expect(window("c")).toEqual({ profileBarType: "c", profileBarFlange: 4 });
    expect(window.enter(t("prop.profileBarLipLength"), "1")).toMatchObject({ profileBarSlot: 4 });
    expect(window.enter(t("prop.profileBarLipLength"), "8")).toMatchObject({ profileBarSlot: 8 });
    expect(window("l")).toEqual({ profileBarType: "l", profileBarFlange: 4 });
    expect(bar(window("c")!)).toMatchObject({ profileBarType: "c", profileBarFlange: 4, profileBarSlot: 6 });
  });

  it("another clearance takes the saved size of an insert along, and back when the field is emptied (Discussion #3039)", () => {
    const window = settings({ profileBarType: "insert", width: 10.6, height: 3.2, profileBarWeb: 5.8 });
    const label = t("prop.snapFitClearance");
    expect(window.enter(label, "0.4")).toEqual({ profileBarType: "insert", width: 10.2, height: 3.4, profileBarWeb: 5.4, profileBarClearance: 0.4 });
    expect(window.enter(label, "")).toEqual({ profileBarType: "insert", width: 10.6, height: 3.2, profileBarWeb: 5.8 });
    // Without a saved size it is only the clearance, and a new insert follows it.
    const fresh = settings({ profileBarType: "insert" }).enter(label, "0.4")!;
    expect(fresh).toEqual({ profileBarType: "insert", profileBarClearance: 0.4 });
    expect(bar(fresh)).toMatchObject({ width: 10.2, height: 3.4 });
  });
});
