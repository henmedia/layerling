// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  isSyntheticCameraDragRelease,
  markSyntheticCameraDragRelease,
  RIGHT_CLICK_PIXELS,
  shouldOpenRightClickMenu,
  startRightPress,
  trackRightPressMove,
} from "@/lib/rightClick";

function pointer(
  type: string,
  init: { button?: number; buttons?: number; clientX: number; clientY: number; pointerId?: number; pointerType?: string },
) {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    pointerType: "mouse",
    button: 2,
    buttons: type === "pointerup" ? 0 : 2,
    ...init,
  });
}

describe("right-button context menu vs short view turn (Discussion #2507)", () => {
  it("opens the menu on a still right click held for a long time (no time limit)", () => {
    const down = pointer("pointerdown", { clientX: 200, clientY: 150 });
    const press = startRightPress(down);
    expect(press).not.toBeNull();

    // Untrusted synthetic PointerEvent in tests (not from endCameraDrag) still opens the menu.
    const up = pointer("pointerup", { clientX: 200, clientY: 150 });
    expect(up.isTrusted).toBe(false);
    expect(shouldOpenRightClickMenu(press, up, up)).toBe(true);
  });

  it("opens the menu when the pointer jitters less than 5 px during the press", () => {
    const press = startRightPress(pointer("pointerdown", { clientX: 200, clientY: 150 }));
    trackRightPressMove(press, pointer("pointermove", { button: -1, clientX: 202, clientY: 152 }));
    trackRightPressMove(press, pointer("pointermove", { button: -1, clientX: 198, clientY: 149 }));
    const up = pointer("pointerup", { clientX: 201, clientY: 151 });
    expect(press?.maxDistance).toBeLessThan(RIGHT_CLICK_PIXELS);
    expect(shouldOpenRightClickMenu(press, up, up)).toBe(true);
  });

  it("does not open the menu after a short turn that returns to the start point", () => {
    const press = startRightPress(pointer("pointerdown", { clientX: 200, clientY: 150 }));
    trackRightPressMove(press, pointer("pointermove", { button: -1, clientX: 225, clientY: 156 }));
    trackRightPressMove(press, pointer("pointermove", { button: -1, clientX: 200, clientY: 150 }));
    const up = pointer("pointerup", { clientX: 200, clientY: 150 });
    expect(shouldOpenRightClickMenu(press, up, up)).toBe(false);
  });

  it("tracks coalesced pointermove samples that wandered past 5 px and returned within one frame", () => {
    const press = startRightPress(pointer("pointerdown", { clientX: 200, clientY: 150 }));
    const move = {
      pointerId: 1,
      clientX: 201,
      clientY: 150,
      getCoalescedEvents: () => [
        { pointerId: 1, clientX: 214, clientY: 150 },
        { pointerId: 1, clientX: 201, clientY: 150 },
      ],
    };
    trackRightPressMove(press, move);
    const up = pointer("pointerup", { clientX: 201, clientY: 150 });
    expect(shouldOpenRightClickMenu(press, up, up)).toBe(false);
  });

  it("does not open the menu when the release itself is more than 5 px from the press", () => {
    const press = startRightPress(pointer("pointerdown", { clientX: 200, clientY: 150 }));
    const up = pointer("pointerup", { clientX: 206, clientY: 150 });
    expect(shouldOpenRightClickMenu(press, up, up)).toBe(false);
  });

  it("never opens the menu on a synthetic pointerup from endCameraDrag, even at the start point", () => {
    const press = startRightPress(pointer("pointerdown", { clientX: 200, clientY: 150 }));
    const syntheticUp = markSyntheticCameraDragRelease(pointer("pointerup", { clientX: 200, clientY: 150 }));
    expect(isSyntheticCameraDragRelease(syntheticUp)).toBe(true);
    expect(shouldOpenRightClickMenu(press, syntheticUp, syntheticUp)).toBe(false);
  });

  it("never opens the menu on pointercancel", () => {
    const press = startRightPress(pointer("pointerdown", { clientX: 200, clientY: 150 }));
    const cancel = pointer("pointercancel", { clientX: 200, clientY: 150 });
    expect(shouldOpenRightClickMenu(press, cancel, cancel)).toBe(false);
  });

  it("treats a pen barrel button (button 2) like a mouse and ignores touch", () => {
    const penPress = startRightPress(pointer("pointerdown", { pointerType: "pen", clientX: 100, clientY: 100 }));
    expect(penPress).not.toBeNull();
    trackRightPressMove(penPress, pointer("pointermove", { pointerType: "pen", button: -1, clientX: 102, clientY: 101 }));
    const penUp = pointer("pointerup", { pointerType: "pen", clientX: 102, clientY: 101 });
    expect(shouldOpenRightClickMenu(penPress, penUp, penUp)).toBe(true);

    const penDrag = startRightPress(pointer("pointerdown", { pointerType: "pen", clientX: 100, clientY: 100 }));
    trackRightPressMove(penDrag, pointer("pointermove", { pointerType: "pen", button: -1, clientX: 130, clientY: 100 }));
    const penDragUp = pointer("pointerup", { pointerType: "pen", clientX: 100, clientY: 100 });
    expect(shouldOpenRightClickMenu(penDrag, penDragUp, penDragUp)).toBe(false);

    expect(startRightPress(pointer("pointerdown", { pointerType: "touch", clientX: 100, clientY: 100 }))).toBeNull();
  });

  it("ignores moves and releases from other pointer IDs", () => {
    const press = startRightPress(pointer("pointerdown", { pointerId: 1, clientX: 100, clientY: 100 }));
    trackRightPressMove(press, pointer("pointermove", { pointerId: 2, button: -1, clientX: 300, clientY: 300 }));
    const otherUp = pointer("pointerup", { pointerId: 2, clientX: 100, clientY: 100 });
    expect(shouldOpenRightClickMenu(press, otherUp, otherUp)).toBe(false);

    const ownUp = pointer("pointerup", { pointerId: 1, clientX: 101, clientY: 101 });
    expect(shouldOpenRightClickMenu(press, ownUp, ownUp)).toBe(true);
  });
});
