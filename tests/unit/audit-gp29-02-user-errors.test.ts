import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { MESSAGES_DE } from "@/lib/messages.de";
import { localizedError } from "@/lib/userErrors";

afterEach(() => setLanguage("en"));

describe("Audit gp29-02: energyChainSolid and worker ERROR_RULES", () => {
  it("translates every energyChainSolid and worker exact-piece error in German instead of falling back to error.unknown", () => {
    setLanguage("de");
    expect(localizedError("An energy chain layer has no height")).toBe(MESSAGES_DE["error.primitiveDimensions"]);
    expect(localizedError("The energy chain piece came out as 2 solids (12.0, 3.4 mm³)")).toBe(MESSAGES_DE["error.solidNotValid"]);
    expect(localizedError("The energy chain piece came out as 0 solids ( mm³)")).toBe(MESSAGES_DE["error.solidNotValid"]);
    expect(localizedError("The energy chain piece is not a valid solid")).toBe(MESSAGES_DE["error.solidNotValid"]);
    expect(localizedError("The exact energy chain piece is not valid after placing it")).toBe(MESSAGES_DE["error.exactBodyInvalid"]);
    expect(localizedError("The exact energy chain piece does not match the shape (width)")).toBe(MESSAGES_DE["error.exactBodyInvalid"]);
    // Existing dense-mesh rule must still map to error.meshTooDenseForEdges.
    expect(localizedError("This energy chain piece could not be built as an exact body, and its mesh is too dense for edge treatment. The energy chain piece is not a valid solid")).toBe(MESSAGES_DE["error.meshTooDenseForEdges"]);
  });
});
