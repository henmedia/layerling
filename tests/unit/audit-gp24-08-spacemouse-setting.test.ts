// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SpaceMouseSetting } from "@/components/workplane/SpaceMouseSetting";
import { t } from "@/lib/i18n";
import { readSpaceMouseInvert, readSpaceMouseSpeed } from "@/lib/spaceMouse";
import { setSpaceMouseDriverSettings } from "@/lib/spaceMouseConnection";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

const originalHidDescriptor = Object.getOwnPropertyDescriptor(navigator, "hid");
const originalGetGamepadsDescriptor = Object.getOwnPropertyDescriptor(navigator, "getGamepads");

beforeEach(() => {
  window.localStorage.clear();
  setSpaceMouseDriverSettings({ enabled: false });
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  if (originalHidDescriptor) Object.defineProperty(navigator, "hid", originalHidDescriptor);
  else delete (navigator as unknown as Record<string, unknown>).hid;
  if (originalGetGamepadsDescriptor) Object.defineProperty(navigator, "getGamepads", originalGetGamepadsDescriptor);
  else delete (navigator as unknown as Record<string, unknown>).getGamepads;
  vi.restoreAllMocks();
});

function mount(element: ReturnType<typeof createElement>) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(element));
  return container;
}

describe("Audit gp24-08: SpaceMouseSetting without WebHID when read as a game controller", () => {
  it("shows the connected device name, invert checkboxes and speed slider when a gamepad 3D mouse is present without WebHID", async () => {
    delete (navigator as unknown as Record<string, unknown>).hid;
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [{ id: "SpaceMouse Compact (Vendor: 256f Product: c635)", connected: true, axes: [0, 0, 0, 0, 0, 0] }],
    });

    const view = mount(createElement(SpaceMouseSetting));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(view.textContent).toContain(t("workspace.spaceMouseConnected", { name: "SpaceMouse Compact" }));
    expect(view.textContent).not.toContain(t("workspace.spaceMouseUnsupported"));

    const invertFieldset = view.querySelector<HTMLFieldSetElement>(`fieldset[aria-label="${t("workspace.spaceMouseInvert")}"]`);
    expect(invertFieldset).not.toBeNull();
    // Should not tell non-WebHID users to click the non-existent "Connect 3D mouse" button.
    expect(invertFieldset?.textContent).not.toContain(t("workspace.spaceMouseInvertPad"));

    const shiftCheckbox = invertFieldset!.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    const initialShift = readSpaceMouseInvert("pad").shift;
    act(() => {
      shiftCheckbox.click();
    });
    expect(readSpaceMouseInvert("pad").shift).toBe(!initialShift);

    const speedSlider = view.querySelector<HTMLInputElement>('input[type="range"]');
    expect(speedSlider).not.toBeNull();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setter.call(speedSlider!, "7");
      speedSlider!.dispatchEvent(new Event("change", { bubbles: true }));
      speedSlider!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(readSpaceMouseSpeed()).toBe(7);
  });

  it("still shows the unsupported notice and hides invert/speed when neither WebHID, 3DxWare nor gamepad is present", async () => {
    delete (navigator as unknown as Record<string, unknown>).hid;
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [],
    });

    const view = mount(createElement(SpaceMouseSetting));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(view.textContent).toContain(t("workspace.spaceMouseUnsupported"));
    expect(view.querySelector(`fieldset[aria-label="${t("workspace.spaceMouseInvert")}"]`)).toBeNull();
    expect(view.querySelector('input[type="range"]')).toBeNull();
  });
});
