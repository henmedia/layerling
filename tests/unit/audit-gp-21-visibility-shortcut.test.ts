import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { COMMAND_SHORTCUTS } from "@/lib/commandKeywords";
import { setLanguage } from "@/lib/i18n";
import { comboLabel } from "@/lib/keyNames";

describe("audit gp-21: visibility menu shortcut uses translated key names", () => {
  afterEach(async () => {
    await setLanguage("en", false);
  });

  it("renders the show-hidden shortcut via comboLabel instead of hardcoded Ctrl/Cmd + Shift + H", () => {
    const source = readFileSync(
      fileURLToPath(new URL("../../apps/web/src/components/workplane/SecondaryToolbar.tsx", import.meta.url)),
      "utf8",
    );
    expect(source).not.toContain("<kbd>Ctrl/Cmd</kbd>");
    expect(source).toContain('comboLabel(COMMAND_SHORTCUTS["show-hidden"])');
  });

  it("translates Ctrl+Shift+H for German and French PC keyboards and uses Cmd on Apple", async () => {
    await setLanguage("de", false);
    expect(comboLabel(COMMAND_SHORTCUTS["show-hidden"], false)).toBe("Strg+Umschalt+H");
    expect(comboLabel(COMMAND_SHORTCUTS["show-hidden"], true)).toBe("Cmd+Shift+H");

    await setLanguage("fr", false);
    expect(comboLabel(COMMAND_SHORTCUTS["show-hidden"], false)).toBe("Ctrl+Maj+H");
  });
});
