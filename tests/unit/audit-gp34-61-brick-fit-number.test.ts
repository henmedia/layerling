import { afterEach, describe, expect, it } from "vitest";
import { brickFitMessage } from "@/lib/brickFit";
import { ensureLanguageLoaded, setLanguage } from "@/lib/i18n";

/** The message after "Use this fit for all bricks" (Discussion #2995) writes its number as every other measure in a message. */
describe("audit gp34-61: the fit in the message for all bricks", () => {
  afterEach(() => setLanguage("en", false));

  it("has a decimal comma where the language has one", async () => {
    expect(brickFitMessage({ play: 0.15 })).toBe("Fit for all bricks: 0.15 mm");
    await ensureLanguageLoaded("de");
    await setLanguage("de", false);
    expect(brickFitMessage({ play: 0.15 })).toBe("Passung für alle Bausteine: 0,15 mm");
    expect(brickFitMessage({ play: -0.05 })).toMatch(/: [-\u2212]0,05 mm$/);
  });

  it("writes no sign before a zero", () => {
    expect(brickFitMessage({ play: 0 })).toBe("Fit for all bricks: 0 mm");
    expect(brickFitMessage({ play: -0.001 })).toBe("Fit for all bricks: 0 mm");
  });
});
