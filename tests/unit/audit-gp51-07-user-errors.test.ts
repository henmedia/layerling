import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "@/lib/i18n";
import { localizedError, localizedErrorDetail } from "@/lib/userErrors";

describe("audit gp51-07: messages of the keyway bore and the faced sweep piece are said in the reader's language", () => {
  afterEach(() => {
    setLanguage("en");
  });

  const cases = [
    { raw: "A faced sweep piece has no length", expectedKey: "error.primitiveDimensions" as const },
    { raw: "A faced sweep piece has an invalid face", expectedKey: "error.primitiveDimensions" as const },
    { raw: "The bore's keyway does not leave it", expectedKey: "error.solidNotValid" as const },
    { raw: "The splined or keyed bore did not close into a valid solid", expectedKey: "error.solidNotValid" as const },
    { raw: "The splined bore did not close into a valid solid", expectedKey: "error.solidNotValid" as const },
  ];

  it("maps every message to its key in German and English", () => {
    for (const lang of ["de", "en"] as const) {
      setLanguage(lang);
      for (const { raw, expectedKey } of cases) {
        expect(localizedError(raw), `${lang}: ${raw}`).toBe(t(expectedKey));
        expect(localizedErrorDetail(raw), `${lang}: ${raw}`).toBe(t(expectedKey));
      }
    }
  });
});
