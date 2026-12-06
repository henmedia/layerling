import { describe, expect, it, vi } from "vitest";
import { backupDoneKey, backupShareErrorResult, backupShareFile, shareBackupFile } from "@/lib/backupDownload";
import { writeBackupTarget } from "@/lib/lylFileAccess";
import { translate } from "@/lib/i18n";

const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";

function fakeNavigator(userAgent: string, maxTouchPoints: number, share?: (data: ShareData) => Promise<void>, canShare = true) {
  return {
    userAgent,
    maxTouchPoints,
    ...(share ? { share, canShare: () => canShare } : {}),
  } as unknown as Navigator;
}

describe("a backup on an iPhone or iPad goes through the share sheet (mail from Jürgen Keller, 03.12.2026)", () => {
  const zip = new Blob([new Uint8Array([80, 75, 5, 6])], { type: "application/zip" });

  it("hands an iPad the ZIP as a file to share, with its name", () => {
    const file = backupShareFile(zip, "layerling-backup-2026-12-03-0536.zip", fakeNavigator(IPAD, 5, async () => undefined));
    expect(file?.name).toBe("layerling-backup-2026-12-03-0536.zip");
    expect(file?.type).toBe("application/zip");
  });

  it("keeps the download on a Mac, a PC, an older iOS without sharing files, and with no navigator", () => {
    expect(backupShareFile(zip, "a.zip", fakeNavigator(IPAD, 0, async () => undefined))).toBeNull();
    expect(backupShareFile(zip, "a.zip", fakeNavigator(WINDOWS, 10, async () => undefined))).toBeNull();
    expect(backupShareFile(zip, "a.zip", fakeNavigator(IPAD, 5))).toBeNull();
    expect(backupShareFile(zip, "a.zip", fakeNavigator(IPAD, 5, async () => undefined, false))).toBeNull();
    expect(backupShareFile(zip, "a.zip", undefined)).toBeNull();
  });

  it("tells a closed sheet, a tap that is too long ago and any other failure apart", async () => {
    expect(backupShareErrorResult(new DOMException("closed", "AbortError"))).toBe("cancelled");
    expect(backupShareErrorResult(new DOMException("no gesture", "NotAllowedError"))).toBe("needsTap");
    expect(backupShareErrorResult(new TypeError("bad"))).toBe("failed");
    expect(backupShareErrorResult("odd")).toBe("failed");
    const file = new File([zip], "a.zip", { type: "application/zip" });
    expect(await shareBackupFile(file, fakeNavigator(IPAD, 5, async () => undefined))).toBe("saved");
    expect(await shareBackupFile(file, fakeNavigator(IPAD, 5, async () => { throw new DOMException("closed", "AbortError"); }))).toBe("cancelled");
  });

  it("counts a backup handed to something that finishes later as not in place yet", async () => {
    const later = vi.fn(async () => false);
    expect(await writeBackupTarget({ fileName: "a.zip" }, zip, later)).toBe(false);
    expect(later).toHaveBeenCalledWith("a.zip", zip);
    expect(await writeBackupTarget({ fileName: "a.zip" }, zip, () => true)).toBe(true);
  });
});

describe("the message after a backup says 1 design, not 1 designs", () => {
  it("picks the singular for one design and for one custom shape", () => {
    expect(backupDoneKey(1, 0)).toBe("notice.backupDoneOne");
    expect(backupDoneKey(3, 0)).toBe("notice.backupDone");
    expect(backupDoneKey(0, 0)).toBe("notice.backupDone");
    expect(backupDoneKey(1, 4)).toBe("notice.backupDoneWithShapesOneDesign");
    expect(backupDoneKey(4, 1)).toBe("notice.backupDoneWithShapesOneShape");
    expect(backupDoneKey(1, 1)).toBe("notice.backupDoneWithShapesOneEach");
    expect(backupDoneKey(2, 3)).toBe("notice.backupDoneWithShapes");
  });

  it("reads right in German and English", () => {
    expect(translate("de", "notice.backupDoneOne", { count: 1, name: "x.zip" })).toBe("1 Entwurf in x.zip gesichert");
    expect(translate("en", "notice.backupDoneWithShapesOneEach", { count: 1, shapes: 1, name: "x.zip" })).toBe("Backed up 1 design and 1 custom shape in x.zip");
  });
});
