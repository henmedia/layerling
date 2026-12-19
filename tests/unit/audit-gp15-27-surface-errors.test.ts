import { describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { localizedErrorDetail } from "@/lib/userErrors";

describe("Audit gp15-27: surface texture error localization", () => {
  it("translates surface texture worker timeout and stop errors in non-English languages", () => {
    try {
      setLanguage("de");
      const timedOut = localizedErrorDetail("The surface texture took too long");
      const stopped = localizedErrorDetail("The surface texture worker stopped");
      expect(timedOut).not.toBe("The surface texture took too long");
      expect(stopped).not.toBe("The surface texture worker stopped");
    } finally {
      setLanguage("en");
    }
  });
});
