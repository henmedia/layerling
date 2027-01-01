import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/* A press on a bent tube that was cancelled, or whose release never arrived, must not pick a segment later (PR #3336). */
const source = readFileSync(resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8").replace(/\r\n/g, "\n");
const after = (start: string, length: number) => {
  const at = source.indexOf(start);
  expect(at, start).toBeGreaterThan(-1);
  return source.slice(at, at + length);
};

describe("the press on a bent tube's segment", () => {
  it("is forgotten when the gesture is cancelled, the touches are cleared and a new press begins", () => {
    expect(after("const cancelGestureForCamera = useCallback(", 400)).toContain("bentTubePressRef.current = null;");
    expect(after("const clearTouches = () => {", 500)).toContain("bentTubePressRef.current = null;");
    expect(source).toContain("emptyPressRef.current = null;\n      bentTubePressRef.current = null;");
  });

  it("counts only when the left button or the finger lets go", () => {
    expect(after("const tubePress = bentTubePressRef.current;", 400)).toContain('event.type === "pointerup" && event.button === 0');
  });
});
