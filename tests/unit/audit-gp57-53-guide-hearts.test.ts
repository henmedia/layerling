import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

describe("audit gp57-53: hearts in the guide's pictures", () => {
  it("are no longer turned round by hand: a new heart points its tip at the reader by itself", () => {
    for (const file of ["scripts/guide-scenes.mjs", "scripts/guide-tool-scenes.mjs"]) {
      const hearts = readFileSync(path.join(root, file), "utf8").split("\n").filter((line) => /(?:create|make)\(ctx, .*"heart"/.test(line));
      expect(hearts.length, file).toBeGreaterThan(0);
      for (const line of hearts) expect(line, file).not.toMatch(/rotation: 180/);
    }
  });
});
