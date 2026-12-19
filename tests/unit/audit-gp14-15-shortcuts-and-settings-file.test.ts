import { describe, expect, it } from "vitest";
import { normalizeCustomShortcuts } from "@/lib/customShortcuts";
import { normalizePrinterPlays } from "@/lib/printerPlay";
import { parseSettingsFile, SETTINGS_FILE_FORMAT, SETTINGS_FILE_VERSION } from "@/lib/settingsFile";

describe("audit gp14-15: customShortcuts prototype guard and settingsFile validation", () => {
  it("ignores __proto__/constructor/prototype command ids without mutating result prototype or stealing combos", () => {
    const raw = JSON.parse(
      '{"__proto__":{"combo":"Alt+K","label":"pollute"},"constructor":{"combo":"Alt+J","label":"ctor"},"fillet":{"combo":"Alt+K","label":"Fillet"}}',
    );
    const normalized = normalizeCustomShortcuts(raw);
    expect(Object.getPrototypeOf(normalized)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(normalized, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(normalized, "constructor")).toBe(false);
    // The valid command still gets Alt+K because __proto__ did not consume it.
    expect(normalized.fillet).toEqual({ combo: "Alt+K", label: "Fillet" });
  });

  it("rejects settings files where workspace is a JSON array and treats array browser as empty", () => {
    const arrayWorkspace = JSON.stringify({
      format: SETTINGS_FILE_FORMAT,
      version: SETTINGS_FILE_VERSION,
      workspace: [],
    });
    expect(parseSettingsFile(arrayWorkspace)).toBeNull();

    const arrayBrowser = JSON.stringify({
      format: SETTINGS_FILE_FORMAT,
      version: SETTINGS_FILE_VERSION,
      workspace: {},
      browser: ["bad"],
    });
    const parsed = parseSettingsFile(arrayBrowser);
    expect(parsed).not.toBeNull();
    expect(parsed?.browser.theme).toBe("system");
    expect(parsed?.browser.printerPlays).toEqual({});
  });

  it("applies the same printer id rules in printerPlay and settingsFile (rejects whitespace-only and overlong ids)", () => {
    const longId = "p".repeat(250);
    const input = { "   ": 0.2, [longId]: 0.2, "prusa-mk4": 0.15 };
    expect(normalizePrinterPlays(input)).toEqual({ "prusa-mk4": 0.15 });

    const file = JSON.stringify({
      format: SETTINGS_FILE_FORMAT,
      version: SETTINGS_FILE_VERSION,
      workspace: {},
      browser: { printerPlays: input },
    });
    expect(parseSettingsFile(file)?.browser.printerPlays).toEqual({ "prusa-mk4": 0.15 });
  });
});
