import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "@/lib/i18n";
import { localizedError, localizedThrownError } from "@/lib/userErrors";

describe("Audit gp21-05: custom-shape server delete/rename/move fallbacks are localized", () => {
  afterEach(() => {
    setLanguage("en");
  });

  it("localizes delete, rename and move server fallback errors in non-English locales", () => {
    setLanguage("de");
    expect(localizedError("Could not delete the shape on the server")).toBe(t("error.serverShapeDelete"));
    expect(localizedError("Could not rename the shape on the server")).toBe(t("error.serverShapeRename"));
    expect(localizedError("Could not move the shape on the server")).toBe(t("error.serverShapeMove"));
    expect(localizedThrownError(new Error("Could not move the shape on the server"))).toBe(t("error.serverShapeMove"));
    expect(t("error.serverShapeDelete")).toBe("Die Form ließ sich auf dem Server nicht löschen.");
  });

  it("keeps existing custom-shape server fallback localizations intact", () => {
    setLanguage("de");
    expect(localizedError("Could not save the shape on the server")).toBe(t("error.serverShapeSave"));
    expect(localizedError("This shape is no longer on the server")).toBe(t("status.myShapeGone"));
    expect(localizedError("Could not list the custom shapes on the server")).toBe(t("notice.sharedLoadFailed"));
  });
});
