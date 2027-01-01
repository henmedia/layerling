import { afterAll, describe, expect, it } from "vitest";
import { setLanguage, t } from "@/lib/i18n";
import { localizedError, localizedErrorDetail, pictureFailure } from "@/lib/userErrors";

/*
 * A picture that is cut off, empty or no picture at all, chosen as a reference image, a sketch's image, a relief or a
 * texture: what is said has to be a sentence in the person's language with what to do, not the browser's own words.
 */

const RAW = [
  "Image could not be read",
  "Image could not be decoded",
  "Image has no readable dimensions",
  "Image could not be prepared",
  // HTMLImageElement.decode() in Chrome and Edge, Firefox, Safari
  "The source image cannot be decoded.",
  "Invalid image request.",
  "Loading error.",
  "Decoding error.",
];

describe("audit gp55-15: a picture that cannot be read", () => {
  afterAll(() => setLanguage("en"));

  for (const language of ["en", "de", "fr"] as const) {
    it(`is said in ${language}`, async () => {
      await setLanguage(language);
      for (const raw of RAW) {
        expect(localizedError(raw), raw).toBe(t("error.pictureUnreadable"));
        expect(localizedErrorDetail(raw), raw).toBe(t("error.pictureUnreadable"));
      }
    });
  }

  it("is said once where a texture or a relief takes a picture, any other reason after what failed", async () => {
    await setLanguage("de");
    expect(pictureFailure(new Error("The source image cannot be decoded."))).toBe(t("error.pictureUnreadable"));
    expect(pictureFailure(new Error("out of memory here"))).toBe(t("status.surfaceImageFailed", { error: localizedErrorDetail("out of memory here") }));
  });

  it("leaves other messages with a loading error in them alone", async () => {
    await setLanguage("en");
    expect(localizedErrorDetail("Font loading error. Try again")).not.toBe(t("error.pictureUnreadable"));
  });
});
