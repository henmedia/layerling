import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { localizedError } from "@/lib/userErrors";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";

describe("audit gp-21: start page project error texts use i18n keys", () => {
  afterEach(async () => {
    await setLanguage("en", false);
  });

  it("removes hardcoded English fallback strings from page.tsx and FileBackupsDialog.tsx", () => {
    const pageSource = readFileSync(
      fileURLToPath(new URL("../../apps/web/src/app/page.tsx", import.meta.url)),
      "utf8",
    );
    const dialogSource = readFileSync(
      fileURLToPath(new URL("../../apps/web/src/components/FileBackupsDialog.tsx", import.meta.url)),
      "utf8",
    );
    expect(pageSource).not.toContain('"Could not open layerling project"');
    expect(pageSource).not.toContain('"Could not download shared project"');
    expect(pageSource).not.toContain('"Could not save project thumbnail"');
    expect(dialogSource).not.toContain('"Could not open layerling project"');
    expect(pageSource).toContain('t("error.openProject")');
    expect(pageSource).toContain('t("error.sharedFailDownload")');
    expect(pageSource).toContain('t("error.thumbnailSave")');
  });

  it("localizes all three errors via localizedError in German and English", async () => {
    await setLanguage("de", false);
    expect(localizedError("Could not open layerling project")).toBe(MESSAGES_DE["error.openProject"]);
    expect(localizedError("Could not download shared project")).toBe(MESSAGES_DE["error.sharedFailDownload"]);
    expect(localizedError("Could not save project thumbnail")).toBe(MESSAGES_DE["error.thumbnailSave"]);

    await setLanguage("en", false);
    expect(localizedError("Could not open layerling project")).toBe(MESSAGES_EN["error.openProject"]);
  });
});
