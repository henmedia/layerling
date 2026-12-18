import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The fine step of a number field (a tenth, with the wheel, a drag or the arrow keys) goes with Ctrl. On a Mac Cmd
// stands for Ctrl in the editor's keys, so it has to give the fine step there too.
const read = (path: string) => readFileSync(fileURLToPath(new URL(`../../apps/web/src/${path}`, import.meta.url)), "utf8");

describe("the fine step of a number field on a Mac", () => {
  for (const path of ["components/workplane/ShapeInspector.tsx", "lib/useWheelField.ts"]) {
    it(`${path} counts Cmd as Ctrl`, () => {
      const source = read(path);
      expect(source).not.toMatch(/ctrl: event\.ctrlKey(?! \|\| event\.metaKey)/);
      expect(source).toMatch(/ctrl: event\.ctrlKey \|\| event\.metaKey/);
    });
  }
});
