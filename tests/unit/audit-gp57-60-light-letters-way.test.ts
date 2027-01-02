import { describe, expect, it } from "vitest";
import { LIGHT_LETTERS_DEFAULTS, mcpLightLettersSettings, type LightLettersSettings } from "@/lib/lightLetters";

const fontOf = (name: string) => (name === "Multilanguage" ? "Multilanguage" : null);

describe("audit gp57-60: channel light letters reset way to middle when switching from outline to text", () => {
  it("resets way from outline to middle when text is set on an outline channel sign without way", () => {
    const base: LightLettersSettings = {
      ...LIGHT_LETTERS_DEFAULTS,
      form: "channel",
      source: "outline",
      way: "outline",
    };
    const next = mcpLightLettersSettings({ text: "HELLO" }, base, fontOf);
    expect(next.source).toBe("text");
    expect(next.way).toBe("middle");
  });

  it("keeps explicit way when switching from outline to text, and keeps outline way when already text", () => {
    const fromOutline: LightLettersSettings = {
      ...LIGHT_LETTERS_DEFAULTS,
      form: "channel",
      source: "outline",
      way: "outline",
    };
    expect(mcpLightLettersSettings({ text: "HELLO", way: "outline" }, fromOutline, fontOf).way).toBe("outline");

    const alreadyText: LightLettersSettings = {
      ...LIGHT_LETTERS_DEFAULTS,
      form: "channel",
      source: "text",
      way: "outline",
    };
    expect(mcpLightLettersSettings({ text: "WORLD" }, alreadyText, fontOf).way).toBe("outline");
  });
});
