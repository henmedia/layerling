import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { backupDoneKey } from "@/lib/backupDownload";
import { emptyBackupNotice, joinNotices } from "@/lib/backupNotices";
import { LANGUAGES, setLanguage, t, tPlural } from "@/lib/i18n";

const ZIP = "layerling backup 2026-12-23 10-00-00.zip";
const done = () => tPlural(4, backupDoneKey(4, 0), backupDoneKey(4, 0), { shapes: 0, name: ZIP });
const skipped = () => t("notice.backupSkipped", { count: 1, names: "Bracket (broken)" });

describe("Audit gp33-54: the message of a backup keeps its sentences apart", () => {
  afterEach(() => setLanguage("en"));

  it("puts a full stop between what was backed up and what was left out", async () => {
    expect(joinNotices([done(), skipped()])).toBe(`Backed up 4 designs in ${ZIP}. 1 could not be read and are missing from the backup: Bracket (broken)`);
    await setLanguage("de");
    expect(joinNotices([done(), skipped()])).toBe(`4 Entwürfe in ${ZIP} gesichert. 1 ließen sich nicht lesen und fehlen in der Sicherung: Bracket (broken)`);
  });

  it("does it in every language with that language's own full stop, never two, and leaves a message alone as it is", async () => {
    for (const language of LANGUAGES) {
      await setLanguage(language);
      const [first, second, last] = [done(), skipped(), t("notice.backupTruncated")];
      const joined = joinNotices([first, second, last]);
      const stop = language === "th" ? "" : language === "ja" || language.startsWith("zh") ? "\u3002" : ".";
      const ended = (text: string) => (/[.\u3002]$/.test(text) ? text : `${text}${stop}`);
      expect(joined, language).toBe(`${ended(first)} ${ended(second)} ${last}`);
      expect(joined, language).not.toMatch(/\.\.|\u3002\u3002|\u3002\./);
      expect(joinNotices([first]), language).toBe(first);
    }
    expect(joinNotices([])).toBe("");
  }, 30_000);

  it("ends nothing that has ended, also inside brackets", () => {
    expect(joinNotices(["Custom shapes (The shape library could not be opened.)", "Next"])).toBe("Custom shapes (The shape library could not be opened.) Next");
    expect(emptyBackupNotice(["A"], true)).toMatch(/: A\. The backup is incomplete/);
  });

  it.each(["Missing:", "\u201EFertig.\u201C", "\u00AB Termin\u00E9. \u00BB", "\u00AB Termin\u00E9\u00A0! \u00BB", "Saved \u2018done.\u2019", "\uFF08\u958B\u3051\u307E\u305B\u3093\u3067\u3057\u305F\u3002\uFF09", "\u300C\u5B8C\u4E86\u3002\u300D", "Done. "])("adds no second full stop to %s", (notice) => {
    expect(joinNotices([notice, "Next"])).toBe(`${notice.trimEnd()} Next`);
  });

  it("still ends a notice that closes with a name in quotes or brackets", () => {
    for (const notice of ["Saved \u201EDeckel\u201C", "Saved (Lid)", "Saved \u00AB Lid \u00BB"]) expect(joinNotices([notice, "Next"])).toBe(`${notice}. Next`);
    // The last one is left as it came.
    expect(joinNotices(["Done. "])).toBe("Done. ");
  });

  it("is how the start page puts both backups' messages together", () => {
    const page = readFileSync(resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    expect(page).toContain("setDashboardNotice(joinNotices(notes))");
    expect(page).toContain("setDashboardNotice(joinNotices(parts))");
  });
});
