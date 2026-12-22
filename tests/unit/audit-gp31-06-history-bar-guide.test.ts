import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/i18n";

const root = join(__dirname, "..", "..");

describe("Audit gp31-06: chapter 04 historyView documents the history memory bar (#2817)", () => {
  it("documents the footer memory bar in the historyView section in all 27 languages", () => {
    // Card 3 of docs/whatsNew-unreleased.json ("See how full the history is") links to section "historyView"
    // in chapter 04; every language's history view section must include the paragraph about the bar after the 200 MB note.
    for (const lang of LANGUAGES) {
      const dir = join(root, "docs", "guide", lang);
      const ch04 = readdirSync(dir).find((name) => name.startsWith("04-") && name.endsWith(".md"));
      expect(ch04, `${lang}: chapter 04`).toBeDefined();
      const body = readFileSync(join(dir, ch04!), "utf8");
      const trimmedIdx = body.indexOf("{{ui:notice.projectHistoryTrimmedOpen}}");
      expect(trimmedIdx, `${lang}: history trimmed notice`).toBeGreaterThan(-1);
      // After the 200 MB paragraph (second occurrence of projectHistoryTrimmedOpen), there must be a further paragraph about the memory bar.
      const lastIdx = body.lastIndexOf("{{ui:notice.projectHistoryTrimmedOpen}}");
      const after = body.slice(lastIdx).split(/\r?\n\r?\n/).slice(1).map((p) => p.trim()).filter(Boolean);
      expect(after.length, `${lang}/${ch04}: missing memory bar paragraph after 200 MB note`).toBeGreaterThanOrEqual(1);
    }
  });
});
