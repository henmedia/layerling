import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const viewportSource = readFileSync(
  resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"),
  "utf8",
);

function functionSlice(name: string, length = 2200) {
  const start = viewportSource.indexOf(`const ${name} =`);
  expect(start, `${name} should exist in WorkplaneViewport.tsx`).toBeGreaterThan(-1);
  return viewportSource.slice(start, start + length);
}

describe("locked selection guards in typed viewport move/coordinate edits (Audit gp5-15)", () => {
  it("blocks beginRulerCoordinateEdit and commitRulerCoordinateEdit when any selected shape is locked", () => {
    const begin = functionSlice("beginRulerCoordinateEdit", 600);
    const commit = functionSlice("commitRulerCoordinateEdit", 1600);

    expect(begin).toMatch(/\.locked\b/);
    expect(commit).toMatch(/moved\.some\(.*=>.*\.locked\)/);
  });

  it("blocks commitLiftDimension and commitMoveDimension when any moved item is locked", () => {
    const lift = functionSlice("commitLiftDimension", 1200);
    const move = functionSlice("commitMoveDimension", 1200);

    expect(lift).toMatch(/\.locked\b/);
    expect(move).toMatch(/\.locked\b/);
  });
});
