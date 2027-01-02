// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { holdPageZoom } from "@/lib/holdPageZoom";
import { installWheelForNumberFields, wheelableField } from "@/lib/wheelAnyField";

let stopZoom: (() => void) | null = null;
let stopFields: (() => void) | null = null;

afterEach(() => {
  stopZoom?.();
  stopZoom = null;
  stopFields?.();
  stopFields = null;
  document.body.innerHTML = "";
});

describe("Audit gp57-03: page zoom guard edge cases", () => {
  it("blocks Safari gesturestart/gesturechange/gestureend pinch zoom across the editor and cleans up", () => {
    document.body.innerHTML = `<header id="ribbon"><button>Export</button></header><canvas id="view"></canvas>`;
    stopZoom = holdPageZoom(window);

    let childSawScale = 0;
    const canvas = document.getElementById("view")!;
    canvas.addEventListener("gesturechange", (event) => {
      childSawScale = (event as Event & { scale?: number }).scale ?? 0;
    });

    for (const type of ["gesturestart", "gesturechange", "gestureend"] as const) {
      const ribbonEvent = new Event(type, { bubbles: true, cancelable: true });
      document.querySelector("#ribbon button")!.dispatchEvent(ribbonEvent);
      expect(ribbonEvent.defaultPrevented, `${type} on ribbon`).toBe(true);
    }

    const pinch = Object.assign(new Event("gesturechange", { bubbles: true, cancelable: true }), { scale: 1.25 });
    canvas.dispatchEvent(pinch);
    expect(pinch.defaultPrevented).toBe(true);
    expect(childSawScale).toBe(1.25);

    stopZoom();
    stopZoom = null;
    const afterLeave = new Event("gesturestart", { bubbles: true, cancelable: true });
    document.querySelector("#ribbon button")!.dispatchEvent(afterLeave);
    expect(afterLeave.defaultPrevented).toBe(false);
  });

  it("treats data-wheel-step=off as non-wheelable so page zoom is blocked even if propagation stops", () => {
    document.body.innerHTML = `<div id="wrap"><input id="off" type="text" inputmode="numeric" data-wheel-step="off" value="2, 1" /></div>`;
    stopFields = installWheelForNumberFields(window);
    stopZoom = holdPageZoom(window);

    const wrap = document.getElementById("wrap")!;
    wrap.addEventListener("wheel", (event) => event.stopPropagation(), { capture: true });

    const off = document.querySelector<HTMLInputElement>("#off")!;
    off.focus();
    expect(wheelableField(off)).toBeNull();

    const event = new WheelEvent("wheel", { ctrlKey: true, deltaY: -120, bubbles: true, cancelable: true });
    off.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(off.value).toBe("2, 1");
  });

  it("installs holdPageZoom on the detached SecondViewWindow popup", () => {
    const source = readFileSync("apps/web/src/components/workplane/SecondViewWindow.tsx", "utf8");
    expect(source).toContain('import { holdPageZoom } from "@/lib/holdPageZoom"');
    expect(source).toContain("holdPageZoom(popup)");
  });
});
