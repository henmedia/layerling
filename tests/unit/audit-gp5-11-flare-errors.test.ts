import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { localizedError } from "@/lib/userErrors";

describe("cadFlare error localization (audit gp5-11)", () => {
  afterEach(async () => {
    await setLanguage("en");
  });

  const flareErrors = [
    "The flared body with its slab is not one solid",
    "The flared body with its rounded end is not one solid",
    "The flared body without its slab is not one solid",
    "The flared body has no wall at its end to round",
    "The flared body is not valid",
  ];

  it("maps every cadFlare error text to error.solidNotValid in English and German", async () => {
    await setLanguage("en");
    for (const raw of flareErrors) {
      expect(localizedError(raw)).toBe(MESSAGES_EN["error.solidNotValid"]);
      expect(cadModifierUserErrorMessage(raw)).toBe(MESSAGES_EN["error.solidNotValid"]);
    }

    await setLanguage("de");
    for (const raw of flareErrors) {
      expect(localizedError(raw)).toBe(MESSAGES_DE["error.solidNotValid"]);
      expect(cadModifierUserErrorMessage(raw)).toBe(MESSAGES_DE["error.solidNotValid"]);
    }
  });
});
