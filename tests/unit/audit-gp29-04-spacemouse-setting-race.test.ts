// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SpaceMouseSetting } from "@/components/workplane/SpaceMouseSetting";
import { SPACE_MOUSE_WAY_EVENT, type HidDevice } from "@/components/workplane/useSpaceMouse";
import { t } from "@/lib/i18n";
import { readSpaceMouseInvert } from "@/lib/spaceMouse";
import { setSpaceMouseDriverSettings } from "@/lib/spaceMouseConnection";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("Audit gp29-04: SpaceMouseSetting ignores stale async device lookups", () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;

  const originalHidDescriptor = Object.getOwnPropertyDescriptor(navigator, "hid");
  const originalGetGamepadsDescriptor = Object.getOwnPropertyDescriptor(navigator, "getGamepads");

  beforeEach(() => {
    window.localStorage.clear();
    setSpaceMouseDriverSettings({ enabled: false });
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
  });

  afterEach(async () => {
    if (root) await act(async () => root!.unmount());
    root = null;
    host?.remove();
    host = null;
    if (originalHidDescriptor) Object.defineProperty(navigator, "hid", originalHidDescriptor);
    else Reflect.deleteProperty(navigator, "hid");
    if (originalGetGamepadsDescriptor) Object.defineProperty(navigator, "getGamepads", originalGetGamepadsDescriptor);
    else Reflect.deleteProperty(navigator, "getGamepads");
    vi.restoreAllMocks();
  });

  it("does not let an earlier slow getDevices() overwrite WebHID state set by Connect or a newer lookup", async () => {
    const slowInitialKnown = deferred<HidDevice[]>();
    const slowInitialWay = deferred<HidDevice[]>();
    const connectedDevice: HidDevice = Object.assign(new EventTarget(), {
      opened: true,
      productName: "SpaceMouse Pro",
      collections: [{ usagePage: 1, usage: 8 }],
      open: async () => {},
      close: async () => {},
    });

    let calls = 0;
    const getDevices = vi.fn(() => {
      calls += 1;
      if (calls === 1) return slowInitialKnown.promise;
      if (calls === 2) return slowInitialWay.promise;
      return Promise.resolve([connectedDevice]);
    });
    const requestDevice = vi.fn(async () => [connectedDevice]);

    Object.defineProperty(navigator, "hid", {
      configurable: true,
      value: Object.assign(new EventTarget(), { getDevices, requestDevice }),
    });
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [{ id: "SpaceMouse Compact (Vendor: 256f Product: c635)", connected: true, axes: [0, 0, 0, 0, 0, 0] }],
    });

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(createElement(SpaceMouseSetting));
    });

    // User clicks "Connect 3D mouse" before the mount lookup finishes.
    const connectButton = [...host.querySelectorAll<HTMLButtonElement>("button")]
      .find((btn) => btn.textContent === t("workspace.spaceMouseConnect"))!;
    expect(connectButton).toBeTruthy();
    await act(async () => {
      connectButton.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(host.textContent).toContain("SpaceMouse Pro");
    expect(host.textContent).not.toContain(t("workspace.spaceMouseInvertPad"));

    // Now the stale initial mount lookup resolves with the pre-connect empty WebHID list.
    await act(async () => {
      slowInitialKnown.resolve([]);
      slowInitialWay.resolve([]);
      await Promise.resolve();
      await Promise.resolve();
    });

    // Must still show SpaceMouse Pro and stay on WebHID ("hid"), NOT reverted to gamepad ("pad").
    expect(host.textContent).toContain("SpaceMouse Pro");
    expect(host.textContent).not.toContain(t("workspace.spaceMouseInvertPad"));

    // Ticking an invert checkbox must update "hid", not "pad".
    const invertFieldset = host.querySelector<HTMLFieldSetElement>(`fieldset[aria-label="${t("workspace.spaceMouseInvert")}"]`)!;
    const shiftCheckbox = invertFieldset.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    await act(async () => {
      shiftCheckbox.click();
    });
    expect(readSpaceMouseInvert("hid").shift).toBe(true);

    // Positive check: a subsequent SPACE_MOUSE_WAY_EVENT refresh still updates names/way normally.
    await act(async () => {
      window.dispatchEvent(new Event(SPACE_MOUSE_WAY_EVENT));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(host.textContent).toContain("SpaceMouse Pro");
    expect(host.textContent).not.toContain(t("workspace.spaceMouseInvertPad"));
  });
});
