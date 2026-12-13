import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";
import { importedShapeFromStl } from "@/lib/stlImport";
import { localizedError } from "@/lib/userErrors";

describe("audit gp-21: empty and truncated binary STL import errors are localized", () => {
  afterEach(async () => {
    await setLanguage("en", false);
  });

  it("maps 0-byte STL error to error.stlZeroBytes", async () => {
    let rawMessage = "";
    try {
      importedShapeFromStl("empty.stl", new ArrayBuffer(0));
    } catch (error) {
      rawMessage = error instanceof Error ? error.message : String(error);
    }
    expect(rawMessage).toBe("STL file is empty (0 bytes)");

    await setLanguage("de", false);
    expect(localizedError(rawMessage)).toBe(MESSAGES_DE["error.stlZeroBytes"]);

    await setLanguage("en", false);
    expect(localizedError(rawMessage)).toBe(MESSAGES_EN["error.stlZeroBytes"]);
  });

  it("maps truncated binary STL error to error.stlTruncated", async () => {
    // 84-byte binary STL header declaring 10 triangles, with only 10 bytes of triangle data instead of 500
    const buf = new ArrayBuffer(94);
    new DataView(buf).setUint32(80, 10, true);
    let rawMessage = "";
    try {
      importedShapeFromStl("cut.stl", buf);
    } catch (error) {
      rawMessage = error instanceof Error ? error.message : String(error);
    }
    expect(rawMessage).toBe("STL file is truncated or corrupt");

    await setLanguage("de", false);
    expect(localizedError(rawMessage)).toBe(MESSAGES_DE["error.stlTruncated"]);

    await setLanguage("en", false);
    expect(localizedError(rawMessage)).toBe(MESSAGES_EN["error.stlTruncated"]);
  });
});
