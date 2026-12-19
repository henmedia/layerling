import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The sketch outline unlocks with Ctrl+L (sketchEditorKeys.ts); L alone does nothing there. The status line that
// says the outline is locked has to name the key that unlocks it, as the lock button's own tooltip does.
const dir = fileURLToPath(new URL("../../apps/web/src/lib/", import.meta.url));
const files = readdirSync(dir).filter((name) => /^messages\.[a-z-]+\.ts$/.test(name));

function message(source: string, id: string): string {
  return new RegExp(`"${id.replace(/\./g, "\\.")}":\\s*"([^"]*)"`).exec(source)?.[1] ?? "";
}

describe("locked sketch outline hint", () => {
  it("covers all 27 languages", () => {
    expect(files).toHaveLength(27);
  });

  for (const file of files) {
    it(`${file} names Ctrl+L as its unlock tooltip does`, () => {
      const source = readFileSync(dir + file, "utf8");
      const status = message(source, "status.sketchOutlineLocked");
      const hint = message(source, "sketch.unlockOutlineHint");
      const unlockKey = /[(（]([^()（）]*\+L)[)）]/.exec(hint)?.[1];
      expect(unlockKey).toBeTruthy();
      expect(status).toContain(unlockKey);
      expect(status).not.toMatch(/[(（]L[)）]/);
    });
  }
});
