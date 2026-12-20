import { describe, expect, it, vi } from "vitest";
import { registerSpaceMouseDriverView } from "@/lib/spaceMouseConnection";
import type { NavlibModel } from "@/lib/navlib";

/** What 3DxWare switched on in a view (the pivot ball, the paused turntable) is switched off when the view is passed on (Antigravity, round 1). */
describe("a view 3DxWare leaves gives back its pivot ball and turntable", () => {
  const model = () => ({ read: vi.fn(), write: vi.fn(() => true) }) as NavlibModel & { write: ReturnType<typeof vi.fn> };

  it("switches both off in the view that was on top when a new view takes over", () => {
    const first = model();
    const second = model();
    const unregisterFirst = registerSpaceMouseDriverView(first);
    expect(first.write).not.toHaveBeenCalled();
    const unregisterSecond = registerSpaceMouseDriverView(second);
    expect(first.write).toHaveBeenCalledWith("pivot.visible", false);
    expect(first.write).toHaveBeenCalledWith("motion", false);
    expect(second.write).not.toHaveBeenCalled();
    unregisterSecond();
    unregisterFirst();
  });
});
