import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "@/lib/i18n";
import { localizedError, localizedErrorDetail } from "@/lib/userErrors";

describe("audit gp48-07: untranslated error texts from cadProfileSolid, eggSolid, pipeFittingSolid", () => {
  afterEach(() => {
    setLanguage("en");
  });

  const cases = [
    { raw: "A revolved sweep piece has no length", expectedKey: "error.primitiveDimensions" as const },
    { raw: "A revolved sweep piece has an invalid outer profile", expectedKey: "error.primitiveDimensions" as const },
    { raw: "The egg's lower half with open wall is not a valid solid", expectedKey: "error.solidNotValid" as const },
    { raw: "The egg's upper half with open wall is not a valid solid", expectedKey: "error.solidNotValid" as const },
    { raw: "The egg's open wall has too many cells for an exact CAD body", expectedKey: "error.solidNotValid" as const },
    { raw: "The pipe fitting coupler is not a valid solid", expectedKey: "error.solidNotValid" as const },
    { raw: "The pipe fitting tee curved branch came out with 0 collar faces", expectedKey: "error.solidNotValid" as const },
    { raw: "The pipe fitting wye curved branch came out with 2 collar faces", expectedKey: "error.solidNotValid" as const },
  ];

  it("maps every error message to its localized message key in German and English", () => {
    for (const lang of ["de", "en"] as const) {
      setLanguage(lang);
      for (const { raw, expectedKey } of cases) {
        expect(localizedError(raw), `${lang}: localizedError(${raw})`).toBe(t(expectedKey));
        expect(localizedErrorDetail(raw), `${lang}: localizedErrorDetail(${raw})`).toBe(t(expectedKey));
      }
    }
  });
});
