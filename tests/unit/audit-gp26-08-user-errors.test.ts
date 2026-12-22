import { afterEach, describe, expect, it } from "vitest";
import { ENCLOSURE_PART_NAMES } from "@/lib/enclosureSolid";
import { setLanguage } from "@/lib/i18n";
import { MESSAGES_DE } from "@/lib/messages.de";
import { localizedError } from "@/lib/userErrors";

describe("Audit gp26-08: untranslated Solid builder and worker errors", () => {
  afterEach(() => setLanguage("en"));

  it("translates every ENCLOSURE_PART_NAMES solid and exact-placement failure", () => {
    setLanguage("de");
    for (const name of Object.values(ENCLOSURE_PART_NAMES)) {
      expect(localizedError(`The ${name} is not a valid solid`), name).toBe(MESSAGES_DE["error.solidNotValid"]);
      expect(localizedError(`The exact ${name} is not valid after placing it`), name).toBe(MESSAGES_DE["error.exactBodyInvalid"]);
      expect(localizedError(`The exact ${name} does not match the shape (width)`), name).toBe(MESSAGES_DE["error.exactBodyInvalid"]);
    }
  });

  it("translates pipe clamp, latch, slot back's slot, pulley through-hole, and widened text curve errors", () => {
    setLanguage("de");
    const cases = [
      "The pipe clamp came out as 2 solids",
      "The pipe clamp strap came out as 0 solids",
      "The pipe clamp stand-off plate came out as 2 solids",
      "The pipe clamp p-clip came out as 0 solids",
      "The pipe clamp half came out as 2 solids",
      "The latch clip came out as 0 solids",
      "The latch pin mount came out as 2 solids",
      "The snap peg is not a valid solid",
      "The slot back's slot came out as 2 solids",
      "The pulley with its bearing through-hole came out as 2 solids",
      "A moved curve of the widened text has no spline close enough",
      "The widened text's curves did not keep its outline",
    ];
    for (const raw of cases) {
      expect(localizedError(raw), raw).toBe(MESSAGES_DE["error.solidNotValid"]);
    }
  });

  it("preserves previously matched builder errors unchanged", () => {
    setLanguage("de");
    expect(localizedError("The braille text has no dots and no plate")).toBe(MESSAGES_DE["error.solidNotValid"]);
    expect(localizedError("The slot back came out as 2 solids")).toBe(MESSAGES_DE["error.solidNotValid"]);
    expect(localizedError("The pulley with its bore came out as 2 solids")).toBe(MESSAGES_DE["error.solidNotValid"]);
    expect(localizedError("The exact screw boss is not valid after placing it")).toBe(MESSAGES_DE["error.exactBodyInvalid"]);
  });
});
