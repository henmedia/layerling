import { promises as fs } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";
import { localizedError, localizedThrownError } from "@/lib/userErrors";

describe("QuotaExceededError and custom-shape server error localization (audit gp20-08)", () => {
  afterEach(() => setLanguage("en"));

  it("maps QuotaExceededError with empty or non-quota message to error.storageFull", () => {
    const emptyQuota = new DOMException("", "QuotaExceededError");
    const diskFullQuota = new DOMException("The database is full", "QuotaExceededError");
    for (const err of [emptyQuota, diskFullQuota]) {
      setLanguage("en");
      expect(localizedThrownError(err)).toBe(MESSAGES_EN["error.storageFull"]);
      setLanguage("de");
      expect(localizedThrownError(err)).toBe(MESSAGES_DE["error.storageFull"]);
    }
  });

  it("translates customShapesServer fallback errors to existing localized keys", () => {
    setLanguage("de");
    expect(localizedError("This shape is no longer on the server")).toBe(MESSAGES_DE["status.myShapeGone"]);
    expect(localizedError("Could not create the custom shapes folder on the server")).toBe(MESSAGES_DE["notice.folderCreateFailed"]);
    expect(localizedError("Could not create the folder on the server")).toBe(MESSAGES_DE["notice.folderCreateFailed"]);
    expect(localizedError("Could not rename the folder on the server")).toBe(MESSAGES_DE["notice.folderRenameFailed"]);
    expect(localizedError("Could not delete the folder on the server")).toBe(MESSAGES_DE["notice.folderDeleteFailed"]);
    expect(localizedError("Could not list the custom shapes on the server")).toBe(MESSAGES_DE["notice.sharedLoadFailed"]);
  });

  it("uses localizedThrownError in LayerlingEditor custom-shape error handlers", async () => {
    const source = await fs.readFile(path.join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(source).toContain("const noticeError = (error: unknown) => setNotice(localizedThrownError(error));");
  });
});
