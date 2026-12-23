import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/languages";
import { MESSAGES_EN } from "@/lib/messages.en";

const MESSAGE_FILES = import.meta.glob("../../apps/web/src/lib/messages.*.ts", { eager: true }) as Record<
  string,
  Record<string, Record<string, string>>
>;

function catalogueOf(language: string) {
  const entry = Object.entries(MESSAGE_FILES).find(([file]) => file.endsWith(`/messages.${language}.ts`));
  return entry ? entry[1][`MESSAGES_${language.toUpperCase().replace(/-/g, "_")}`] : undefined;
}

const BIDI_MARKS = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\u061C]/;

describe("Audit gp25-02 (b): notice when a second backup restore starts while one is running", () => {
  const pageSource = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");

  function sectionBetween(startAnchor: string, endAnchor: string) {
    const start = pageSource.indexOf(startAnchor);
    expect(start).toBeGreaterThan(-1);
    const end = pageSource.indexOf(endAnchor, start + startAnchor.length);
    expect(end).toBeGreaterThan(start);
    return pageSource.slice(start, end);
  }

  it("shows notice.restoreBackupRunning instead of silently returning on a concurrent restoreBackup call", () => {
    const restore = sectionBetween("const restoreBackup = useCallback(", "const importFilesFromDashboard = useCallback(");
    const guardStart = restore.indexOf("if (restoreBusyRef.current)");
    expect(guardStart).toBeGreaterThan(-1);
    const guardSlice = restore.slice(guardStart, restore.indexOf("restoreBusyRef.current = true;", guardStart));
    expect(guardSlice).toContain('setDashboardNotice(t("notice.restoreBackupRunning"))');
    expect(guardSlice).toContain("return;");
    // Normal single restore still releases the busy flag in finally.
    expect(restore).toContain("restoreBusyRef.current = false;");
  });

  it("also notices immediately in restoreBackupFromFolder before opening a file picker while a restore is running", () => {
    const fromFolder = sectionBetween("const restoreBackupFromFolder = useCallback(", "const pickDashboardImport = async (");
    // The guard is shared by every way of importing (audit gp33-05): it says so and holds the picker back.
    const guardStart = fromFolder.indexOf("if (importHeld()) return;");
    expect(guardStart).toBeGreaterThan(-1);
    expect(fromFolder.indexOf("pickBackupFromFolder()")).toBeGreaterThan(guardStart);
    const guard = sectionBetween("const importHeld = useCallback(", "const importOnStartPage = useCallback(");
    expect(guard).toContain('if (restoreBusyRef.current) setDashboardNotice(t("notice.restoreBackupRunning"));');
    expect(guard).toContain("return restoreBusyRef.current ||");
  });

  it("defines notice.restoreBackupRunning in all 28 languages without placeholders, stray bidi marks, or untranslated English", () => {
    const key = "notice.restoreBackupRunning";
    const enText = (MESSAGES_EN as Record<string, string>)[key];
    expect(enText).toBeTruthy();
    expect(LANGUAGES).toHaveLength(28);

    for (const lang of LANGUAGES) {
      const cat = catalogueOf(lang);
      expect(cat, lang).toBeDefined();
      const text = cat![key];
      expect(typeof text, `${lang}:${key}`).toBe("string");
      expect(text.trim().length, `${lang}:${key}`).toBeGreaterThan(0);
      expect(text.match(/\{\w+\}/g), `${lang}:${key} placeholders`).toBeNull();
      expect(BIDI_MARKS.test(text), `${lang}:${key} bidi`).toBe(false);
      if (lang !== "en") {
        expect(text, `${lang}:${key} untranslated`).not.toBe(enText);
      }
    }
  });
});
