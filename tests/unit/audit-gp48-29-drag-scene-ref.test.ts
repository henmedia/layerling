import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const lines = readFileSync(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url), "utf8").split(/\r?\n/);

describe("the next step computes from the newest scene", () => {
  it("writes the scene ref with every new scene, before the drawing is asked for", () => {
    const writers = lines.flatMap((line, index) => {
      const next = /\bsetShapes\(([^;]*)\);/.exec(line)?.[1];
      return next ? [{ at: index + 1, next, before: lines.slice(Math.max(0, index - 8), index).join("\n") }] : [];
    });
    expect(writers.length).toBeGreaterThan(10);
    expect(writers.filter(({ next, before }) => !before.includes(`shapesRef.current = ${next};`))).toEqual([]);
  });

  it("never puts the ref back to the scene of a render: one finished late lost the body added after it", () => {
    expect(lines.filter((line) => /\bshapesRef\.current = shapes;/.test(line))).toEqual([]);
  });
});
