// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { WorkspaceSettingsModal } from "@/components/workplane/WorkspaceSettingsModal";
import { t } from "@/lib/i18n";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE, type WorkspaceSettings } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
HTMLElement.prototype.scrollTo ??= () => {};

/* Antigravity's second round, gap 2a: the window took a slotted profile saved with one side as 20 mm high. */
it("a slotted profile bar with one side saved is square in the settings window too, with the limits of its size", () => {
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  let workspace: WorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE, shapeCustomizations: { profileBar: { profileBarType: "slotted", width: 40 } } };
  const render = () => root.render(createElement(WorkspaceSettingsModal, {
    workspace, snap: 1, themePreference: "system", moveDimensionsEnabled: true, originDimensionsEnabled: false, startInPerspective: true, hasStartView: false,
    onWorkspaceChange: (next) => { workspace = next; render(); },
    onSnapChange: vi.fn(), onMoveDimensionsEnabledChange: vi.fn(), onOriginDimensionsEnabledChange: vi.fn(), onStartInPerspectiveChange: vi.fn(), onResetStartView: vi.fn(), onMakeDefault: vi.fn(), onClose: vi.fn(),
  }));
  const set = (element: HTMLInputElement | HTMLSelectElement, value: string) => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value")!.set!.call(element, value);
    element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  };
  const field = (label: string) => [...host.querySelectorAll("label")].find((entry) => entry.querySelector("span")?.textContent?.trim() === t(label as Parameters<typeof t>[0]))!.querySelector("input")!;
  const enter = (label: string, value: string) => {
    act(() => { field(label).focus(); set(field(label), value); });
    act(() => field(label).blur());
  };
  act(render);
  act(() => [...host.querySelectorAll("button")].find((button) => button.textContent?.includes(t("workspace.shapeDefaults")))!.click());
  act(() => set(host.querySelector<HTMLSelectElement>(".workspace-shape-picker select")!, "profileBar"));
  expect(Number(field("prop.height").value)).toBe(40);
  // The lips of a 40 mm profile start at 4 mm, more than one of 20 mm takes.
  enter("prop.profileBarLip", "4.5");
  expect(workspace.shapeCustomizations.profileBar?.profileBarFlange).toBe(4.5);
  // The other side follows, and leaving its box unchanged keeps the profile square.
  enter("prop.width", "30");
  expect(Number(field("prop.height").value)).toBe(30);
  act(() => field("prop.height").focus());
  act(() => field("prop.height").blur());
  expect(makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "profileBar")!, undefined, workspace.shapeCustomizations.profileBar)).toMatchObject({ width: 30, height: 30 });
  act(() => root.unmount());
});
