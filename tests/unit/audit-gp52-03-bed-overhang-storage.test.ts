import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { saveBedOverhangWarningOffForNewDesigns } from "@/lib/workplaneSettings";
import { MESSAGES_EN } from "@/lib/messages.en";

function refusingStorage(): Storage {
  return {
    getItem: () => null,
    setItem: () => {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    },
    removeItem: () => undefined,
    clear: () => undefined,
    key: () => null,
    length: 0,
  };
}

describe("audit gp52-03: build volume warning storage refusal notice", () => {
  it("returns false when storage is unavailable or refuses the write", () => {
    expect(saveBedOverhangWarningOffForNewDesigns(null)).toBe(false);
    expect(saveBedOverhangWarningOffForNewDesigns(refusingStorage())).toBe(false);
  });

  it("uses the this-design-only notice when saveBedOverhangWarningOffForNewDesigns returns false", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain("const savedForNew = saveBedOverhangWarningOffForNewDesigns();");
    expect(editor).toContain('savedForNew ? "status.bedOverhangOffDone" : "status.bedOverhangOffDoneThisDesign"');
    expect(MESSAGES_EN["status.bedOverhangOffDoneThisDesign"]).toContain("this design");
    expect(MESSAGES_EN["status.bedOverhangOffDoneThisDesign"]).not.toContain("new ones");
  });
});
