import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "@/lib/i18n";
import { localizedError } from "@/lib/userErrors";

describe("Audit gp57-56: pipeFittingSolid kernel errors translate via userErrors", () => {
  afterEach(() => setLanguage("en"));

  it("translates every pipeFittingSolid invalid-solid and joint-faces message into the user's language", () => {
    setLanguage("de");
    const expected = t("error.solidNotValid");
    const messages = [
      "The pipe fitting elbow is not a valid solid",
      "The pipe fitting tee is not a valid solid",
      "The pipe fitting wye is not a valid solid",
      "The pipe fitting cross is not a valid solid",
      "The pipe fitting doubleWye is not a valid solid",
      "The pipe fitting double elbow half is not a valid solid",
      "The pipe fitting double elbow is not a valid solid",
      "The pipe fitting coupler is not a valid solid",
      "The pipe fitting double elbow came out with 0 joint faces",
      "The pipe fitting double elbow came out with 2 joint faces",
      "exact body could not be built: The pipe fitting double elbow came out with 0 joint faces",
      "exact body could not be built: The pipe fitting tee is not a valid solid",
    ];
    for (const message of messages) {
      expect(localizedError(message), message).toBe(expected);
    }
  });
});
