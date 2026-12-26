import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const viewport = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");

function between(source: string, from: string, to: string) {
  const start = source.indexOf(from);
  expect(start, from).toBeGreaterThan(-1);
  const end = source.indexOf(to, start + from.length);
  expect(end, to).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("Audit gp35-53: Protractor left-drag on empty space turns the view in slicer mouse scheme", () => {
  it("returns false from placeProtractorAt on misses and hands empty space to turnInTool()", () => {
    const place = between(viewport, "const placeProtractorAt = useCallback(", "/** Der Griff ist immer direkt ziehbar");
    expect(place).toContain("if (!state) return false;");
    expect(place).toContain("if (!point) return false;");
    expect(place).toContain("if (!face) return false;");
    // A curved face hit is on a body and notifies the user, not empty space to orbit from.
    const curved = between(place, "if (face === \"curved\") {", "if (!face)");
    expect(curved).toContain("return true;");
    expect(place).toContain("return true;");

    const pointerDown = between(viewport, "if (protractorOpenRef.current) {", "if (tapeDeleteModeRef.current) {");
    expect(pointerDown).toContain("if (!placeProtractorAt(event.clientX, event.clientY)) turnInTool();");
  });
});
