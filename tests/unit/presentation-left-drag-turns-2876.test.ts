import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// #2876: in the presentation (Ctrl+Alt+F) and the History view the camera's left button is off, so the view has to
// start the turn by hand on a plain left press, whatever the mouse scheme (Bambu Studio steering did nothing).
describe("pick-only view: a left drag turns the view", () => {
  const source = readFileSync(resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8");

  it("starts the turn on a plain left press of the pick-only handlers", () => {
    const start = source.indexOf("const pickOnlyPointer = useMemo");
    expect(start).toBeGreaterThan(0);
    const block = source.slice(start, start + 900);
    expect(block).toContain("pickOnlyPointerBase.onPointerDown(event)");
    expect(block).toContain("state.turnWithLeftButton(event.nativeEvent)");
    expect(block).toContain("event.button !== 0");
    expect(block).toContain("event.shiftKey || event.altKey || event.ctrlKey || event.metaKey");
  });
});

describe("pick-only view: a made-up release is no pick", () => {
  it("ignores the camera guard's synthetic release", () => {
    const source = readFileSync(resolve(__dirname, "../../apps/web/src/components/workplane/viewportPicking.ts"), "utf8");
    expect(source).toContain("isSyntheticCameraDragRelease(event.nativeEvent)");
  });
});
