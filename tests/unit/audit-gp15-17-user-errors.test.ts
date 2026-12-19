import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "@/lib/i18n";
import { localizedError, localizedErrorDetail } from "@/lib/userErrors";
import { CANNOT_HOLLOW_OUTWARD_MESSAGE } from "@/lib/shellLimits";
import { SCOOPS_FAILED_MESSAGE } from "@/lib/shellGridLimits";

describe("audit gp15-17: userErrors covers SVG top-view empty area, polyhedron, outward shell and scoops", () => {
  afterEach(() => {
    setLanguage("en");
  });

  it("translates SVG top-view empty area error in German and preserves body name", () => {
    setLanguage("de");
    const msg = localizedError("Top view of Box has no exportable area");
    expect(msg).toBe(t("error.svgProjectionBodyEmpty", { name: "Box" }));
    expect(msg).toContain("Box");
    expect(msg).not.toContain("Top view of");
  });

  it("translates polyhedron CAD profile errors in German", () => {
    setLanguage("de");
    for (const raw of [
      "The polyhedron needs at least four faces",
      "A polyhedron face needs at least three corners",
      "A polyhedron face has an invalid corner",
    ]) {
      const msg = localizedError(raw);
      expect(msg).toBe(t("error.primitiveDimensions"));
      expect(msg).not.toContain("polyhedron");
    }
    for (const raw of [
      "The polyhedron faces did not close into one shell (2)",
      "The polyhedron faces did not make a valid solid",
    ]) {
      const msg = localizedError(raw);
      expect(msg).toBe(t("error.solidNotValid"));
      expect(msg).not.toContain("polyhedron");
    }
  });

  it("translates outward shell and finger scoops errors via localizedError and localizedErrorDetail", () => {
    setLanguage("de");
    expect(localizedError(CANNOT_HOLLOW_OUTWARD_MESSAGE)).toBe(t("shell.errorOutward"));
    expect(localizedErrorDetail(CANNOT_HOLLOW_OUTWARD_MESSAGE)).toBe(t("shell.errorOutward"));
    expect(localizedError(SCOOPS_FAILED_MESSAGE)).toBe(t("shell.errorScoopsFailed"));
    expect(localizedErrorDetail(SCOOPS_FAILED_MESSAGE)).toBe(t("shell.errorScoopsFailed"));
  });
});
