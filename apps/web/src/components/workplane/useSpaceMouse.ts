import { useEffect, type RefObject } from "react";
import {
  moveCameraBySpaceMouse,
  isSpaceMouseGamepad,
  readSpaceMouseGamepad,
  readSpaceMouseInvert,
  readSpaceMouseReport,
  readSpaceMouseSpeed,
  SPACE_MOUSE_FILTERS,
  SPACE_MOUSE_INVERT_EVENT,
  SPACE_MOUSE_REST,
  smoothSpaceMouseAxes,
  spaceMouseMoving,
  spaceMouseSpeedFactor,
  type SpaceMouseAxes,
  type SpaceMouseWay,
} from "@/lib/spaceMouse";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { cameraMaxDistanceOf, stopCameraTurn } from "@/components/workplane/cameraRig";
import { spaceMouseHeld } from "@/lib/editorKeyTargets";
import { onSpaceMouseDriverChange, onSpaceMouseDriverSettingsChange, spaceMouseDriverActive, spaceMouseDriverClaimsMouse } from "@/lib/spaceMouseConnection";

/** The parts of WebHID used here; TypeScript's own library does not describe it yet. */
type HidCollection = { usagePage: number; usage: number };
type HidInputReportEvent = Event & { reportId: number; data: DataView };
export type HidDevice = EventTarget & { opened: boolean; productName: string; collections: HidCollection[]; open(): Promise<void>; close(): Promise<void> };
type Hid = EventTarget & {
  getDevices(): Promise<HidDevice[]>;
  requestDevice(options: { filters: typeof SPACE_MOUSE_FILTERS }): Promise<HidDevice[]>;
};

/** The browser's WebHID, or null where there is none (Firefox, Safari, a page that is not secure). */
export function webHid(): Hid | null {
  if (typeof navigator === "undefined" || !("hid" in navigator)) return null;
  return (navigator as Navigator & { hid: Hid }).hid ?? null;
}

/** The browser's Gamepad API, or null where there is none. */
export function webGamepads(): (() => (Gamepad | null)[]) | null {
  if (typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return null;
  return () => {
    try {
      return Array.from(navigator.getGamepads());
    } catch {
      return [];
    }
  };
}

/** The connected game controllers that are 3D mice. */
export function spaceMousePads(): Gamepad[] {
  const read = webGamepads();
  if (!read) return [];
  return read().filter((pad): pad is Gamepad => Boolean(pad && pad.connected && isSpaceMouseGamepad(pad.id)));
}

/** Whether a HID device is a 3D mouse: a multi-axis controller. */
export function isSpaceMouse(device: Pick<HidDevice, "collections">) {
  return device.collections.some((collection) => collection.usagePage === 0x01 && collection.usage === 0x08);
}

/** Asked for when a 3D mouse was allowed in the settings, so the open editor takes it up at once. */
const SPACE_MOUSE_EVENT = "layerling:spacemouse";

/**
 * Lets the person pick their 3D mouse in the browser's own dialog (it needs a click), and returns its name, or null when
 * none was picked. The browser remembers the choice for this site, so later visits find it without asking.
 */
export async function connectSpaceMouse(): Promise<string | null> {
  const hid = webHid();
  if (!hid) return null;
  const [device] = await hid.requestDevice({ filters: SPACE_MOUSE_FILTERS });
  if (!device) return null;
  window.dispatchEvent(new Event(SPACE_MOUSE_EVENT));
  return device.productName || "3D mouse";
}

/** Sent when the editor took up or lost a 3D mouse over WebHID or game controller, so the settings show which way it is read. */
export const SPACE_MOUSE_WAY_EVENT = "layerling:spacemouse-way";

/**
 * The way the 3D mouse is read right now (#1871, #2257): through 3DxWare while it has the mouse to itself (ticked and
 * connected, or still looking for the first time), else over
 * WebHID when the site holds one open, else as a game controller when the browser shows one, else over WebHID when the
 * site may use one; null with no mouse at all. The editor reads it the same way: 3DxWare first, then WebHID, the game
 * controller only without either.
 */
export async function spaceMouseWay(): Promise<SpaceMouseWay | null> {
  if (spaceMouseDriverClaimsMouse() || spaceMouseDriverActive()) return "3dx";
  let allowed: HidDevice[] = [];
  try {
    allowed = ((await webHid()?.getDevices()) ?? []).filter(isSpaceMouse);
  } catch {
    // No device over WebHID.
  }
  if (allowed.some((device) => device.opened)) return "hid";
  if (spaceMousePads().length) return "pad";
  return allowed.length ? "hid" : null;
}

/** The names of the 3D mice this site may already use. */
export async function knownSpaceMice(): Promise<string[]> {
  const names: string[] = [];
  const hid = webHid();
  if (hid) {
    try {
      (await hid.getDevices()).filter(isSpaceMouse).forEach((device) => names.push(device.productName || "3D mouse"));
    } catch {
      // No device to name.
    }
  }
  // Found as a game controller too (#1013): its name, up to the bracket the browser adds ("SpaceMouse Compact (Vendor: ...").
  spaceMousePads().forEach((pad) => {
    const name = pad.id.replace(/\s*\(.*$/, "").trim() || "3D mouse";
    if (!names.includes(name)) names.push(name);
  });
  return names;
}

/** Devices on their way shut: `opened` stays true until the close is done, so opening waits for it. */
const closingDevices = new WeakMap<HidDevice, Promise<void>>();

function closeDevice(device: HidDevice) {
  const closing = device.close().catch(() => {});
  closingDevices.set(device, closing);
  void closing.finally(() => {
    if (closingDevices.get(device) === closing) closingDevices.delete(device);
  });
}

/**
 * Steers the 3D view with a 3D mouse the site may use (#1013): the cap's last position is applied every frame while it is
 * held off its rest, scaled by the time that passed, so the view moves as smoothly as the screen draws. Only a visible tab
 * moves its view; a turn of the view cube still running gives way. While "Through 3DxWare" is ticked and 3DxWare answers
 * (`spaceMouseDriverClaimsMouse`), the same device is not read over WebHID or as a game controller at all: no device is
 * opened, no game controller polled (Issue #2257). Ticked but not found, both are read as when it is unticked.
 */
export function useSpaceMouse(threeRef: RefObject<ThreeState | null>) {
  useEffect(() => {
    const hid = webHid();
    if (!hid && !webGamepads()) return;
    let axes: SpaceMouseAxes = SPACE_MOUSE_REST;
    // What the view is moved by: the cap's axes smoothed over a few hundredths of a second (#1013).
    let smoothed: SpaceMouseAxes = SPACE_MOUSE_REST;
    // Where the axes came from last: each way of reading the mouse has its own reversed directions (#1871, #2257).
    let way: Exclude<SpaceMouseWay, "3dx"> = "hid";
    const setActiveWay = (next: Exclude<SpaceMouseWay, "3dx">) => {
      if (way === next) return;
      way = next;
      window.dispatchEvent(new Event(SPACE_MOUSE_WAY_EVENT));
    };
    // "Through 3DxWare" ticked and 3DxWare there (or the first look still under way): the page leaves the mouse to it
    // alone (Issue #2257). Ticked but not found, the page reads the mouse itself.
    const leftToDriver = () => spaceMouseDriverClaimsMouse() || spaceMouseDriverActive();
    let invert = { hid: readSpaceMouseInvert("hid"), pad: readSpaceMouseInvert("pad") };
    let speed = spaceMouseSpeedFactor(readSpaceMouseSpeed());
    const onInvert = () => {
      invert = { hid: readSpaceMouseInvert("hid"), pad: readSpaceMouseInvert("pad") };
      speed = spaceMouseSpeedFactor(readSpaceMouseSpeed());
    };
    let frame = 0;
    let last = 0;
    let disposed = false;
    const devices = new Set<HidDevice>();
    const attaching = new Set<HidDevice>();
    const step = (now: number) => {
      frame = 0;
      const seconds = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const state = threeRef.current;
      // Only the window that is in front moves its view: WebHID also hands over what the mouse does while another program
      // is in front (Issue #2474), and a visible tab beside it is not the one the person is working in. Nor while a drag
      // of the mouse holds the view (a gizmo, a pick, the brush), a blocking dialog holds the keys or the start page is in
      // front (Antigravity, round 28); the editor's workspace settings stay open so directions and speed can be tested live (#2257).
      if (!state || document.visibilityState !== "visible" || !document.hasFocus() || state.controls.enabled === false || spaceMouseHeld() || leftToDriver()) {
        axes = SPACE_MOUSE_REST;
        smoothed = SPACE_MOUSE_REST;
        return;
      }
      smoothed = smoothSpaceMouseAxes(smoothed, axes, seconds);
      // A view held to one side (viewLock.ts) only slides and zooms: the cap's turns are left out.
      const held = state.controls.enableRotate === false;
      const moving = held ? { ...smoothed, rx: 0, ry: 0, rz: 0 } : smoothed;
      if (held && spaceMouseMoving(moving)) stopCameraTurn(state);
      if (moveCameraBySpaceMouse(state.camera, state.controls.target, moving, seconds, invert[way], speed, cameraMaxDistanceOf(state))) {
        state.cameraTurn = null;
        state.controls.update();
        state.needsRender = true;
      }
      // While the cap is held the smoothed axes may still lie inside the rest band for a frame or two: keep going.
      if (smoothed !== SPACE_MOUSE_REST) frame = requestAnimationFrame(step);
    };
    const onReport = (event: Event) => {
      // 3DxWare moves the view itself: its device's reports would move it a second time.
      if (!document.hasFocus() || leftToDriver()) return;
      const report = event as HidInputReportEvent;
      axes = readSpaceMouseReport(axes, report.reportId, report.data);
      setActiveWay("hid");
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    };
    const attach = async (device: HidDevice) => {
      if (disposed || devices.has(device) || attaching.has(device) || !isSpaceMouse(device) || leftToDriver()) return;
      attaching.add(device);
      try {
        while (closingDevices.has(device)) {
          await closingDevices.get(device);
          if (disposed || devices.has(device) || leftToDriver()) return;
        }
        const openingHere = !device.opened;
        try {
          if (openingHere) await device.open();
        } catch {
          // Held by another program, or unplugged meanwhile: the next scan tries again.
          return;
        }
        // Gone while it opened, or 3DxWare was ticked meanwhile: closed again, as the clean-up would have done, unless it
        // was open before.
        if (disposed || leftToDriver()) {
          if (openingHere) closeDevice(device);
          return;
        }
        if (!devices.size) {
          // WebHID takes over from the game controller: drop any deflection left over from the stopped poll loop.
          axes = SPACE_MOUSE_REST;
          smoothed = SPACE_MOUSE_REST;
          cancelAnimationFrame(frame);
          frame = 0;
          cancelAnimationFrame(padFrame);
          padFrame = 0;
        }
        devices.add(device);
        way = "hid";
        device.addEventListener("inputreport", onReport);
        window.dispatchEvent(new Event(SPACE_MOUSE_WAY_EVENT));
      } finally {
        attaching.delete(device);
      }
    };
    const scan = () => {
      if (disposed || leftToDriver()) return;
      hid?.getDevices().then((list) => list.forEach((device) => void attach(device))).catch(() => {});
    };
    // The same mouse as a game controller (#1013): the browser shows it with no question once it is moved, so it works
    // again after a restart without Connect. Read every frame while it is there, unless WebHID has the mouse already.
    let padFrame = 0;
    const padPoll = () => {
      padFrame = 0;
      if (disposed) return;
      const pad = spaceMousePads()[0];
      if (!pad) {
        if (!devices.size) axes = SPACE_MOUSE_REST;
        return;
      }
      // With the mouse on WebHID the loop stops; it starts again when that mouse goes (onDisconnect). So it does while
      // 3DxWare drives the view, and starts again when 3DxWare goes.
      if (devices.size) return;
      if (leftToDriver()) {
        axes = SPACE_MOUSE_REST;
        return;
      }
      // Not read while another program is in front (Issue #2474), nor asked for 60 times a second: the loop stops and
      // the window's focus starts it again (Antigravity, round 28).
      if (!document.hasFocus()) {
        axes = SPACE_MOUSE_REST;
        return;
      }
      padFrame = requestAnimationFrame(padPoll);
      axes = readSpaceMouseGamepad(pad.axes);
      setActiveWay("pad");
      if (!frame && spaceMouseMoving(axes)) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    };
    const startPads = () => {
      if (disposed || padFrame || devices.size || leftToDriver()) return;
      if (spaceMousePads().length) padFrame = requestAnimationFrame(padPoll);
    };
    startPads();
    window.addEventListener("gamepadconnected", startPads);
    const onConnect = (event: Event) => {
      const device = (event as Event & { device?: HidDevice }).device;
      if (device) void attach(device);
    };
    const onDisconnect = (event: Event) => {
      const device = (event as Event & { device?: HidDevice }).device;
      if (!device || !devices.has(device)) return;
      device.removeEventListener("inputreport", onReport);
      devices.delete(device);
      axes = SPACE_MOUSE_REST;
      window.dispatchEvent(new Event(SPACE_MOUSE_WAY_EVENT));
      if (!devices.size) startPads();
    };
    scan();
    hid?.addEventListener("connect", onConnect);
    hid?.addEventListener("disconnect", onDisconnect);
    // A window that loses the focus lets go of the cap at once, or the view would keep the last position it was held at.
    const onBlur = () => {
      axes = SPACE_MOUSE_REST;
      smoothed = SPACE_MOUSE_REST;
      cancelAnimationFrame(frame);
      frame = 0;
    };
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", startPads);
    window.addEventListener(SPACE_MOUSE_EVENT, scan);
    window.addEventListener(SPACE_MOUSE_INVERT_EVENT, onInvert);
    // "Through 3DxWare" ticked: what was under way stops, the devices opened over WebHID are let go and the game
    // controller is no longer polled. Unticked: both ways are read again.
    const release = () => {
      onBlur();
      cancelAnimationFrame(padFrame);
      padFrame = 0;
      devices.forEach((device) => {
        device.removeEventListener("inputreport", onReport);
        closeDevice(device);
      });
      devices.clear();
    };
    let driverClaimed = leftToDriver();
    const onDriverChange = () => {
      const claimed = leftToDriver();
      if (claimed === driverClaimed) return;
      driverClaimed = claimed;
      if (claimed) {
        release();
      } else {
        scan();
        startPads();
      }
      window.dispatchEvent(new Event(SPACE_MOUSE_WAY_EVENT));
    };
    const stopDriverChange = onSpaceMouseDriverChange(onDriverChange);
    const stopDriverSettingsChange = onSpaceMouseDriverSettingsChange(onDriverChange);
    return () => {
      stopDriverChange();
      stopDriverSettingsChange();
      disposed = true;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(padFrame);
      window.removeEventListener("gamepadconnected", startPads);
      hid?.removeEventListener("connect", onConnect);
      hid?.removeEventListener("disconnect", onDisconnect);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", startPads);
      window.removeEventListener(SPACE_MOUSE_EVENT, scan);
      window.removeEventListener(SPACE_MOUSE_INVERT_EVENT, onInvert);
      devices.forEach((device) => {
        device.removeEventListener("inputreport", onReport);
        closeDevice(device);
      });
    };
  }, [threeRef]);
}
