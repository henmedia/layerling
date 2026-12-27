import { describe, expect, it } from "vitest";
import { duplicateName } from "@/lib/duplicateName";
import { LANGUAGES, setLanguage, t } from "@/lib/i18n";
import { backupCopiesHere, backupRenamedOnServer } from "@/lib/projectBackupNames";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let s = Math.imul(a ^ (a >>> 15), 1 | a);
    s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s;
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}

describe("audit gp38-19: backupRenamedOnServer matches trimmed truncated duplicate names", () => {
  it("recognizes every duplicateName truncation across all 28 languages with 0 misses and 0 false positives", async () => {
    const rng = mulberry32(38192026);
    const words = ["Box", "Holder", "Clip", "Gear", "Case", "Stand", "Tray", "Lid", "🔧", "🌟", "Halter", "Deckel", "枠", "箱"];
    let misses = 0;
    let falsePositives = 0;

    try {
      for (const lang of LANGUAGES) {
        await setLanguage(lang);
        const patterns = { copy: t("dashboard.copyOf"), numbered: t("dashboard.copyOfNumbered") };

        // Concrete boundary case: spaces immediately before the 80-char truncation point get trimmed by duplicateName.
        const spacedName = `${"A".repeat(66)}   ${"B".repeat(11)}`;
        const spacedCopy = duplicateName(spacedName, [spacedName], patterns, 80);
        const spacedCard = { id: "s1", name: spacedCopy, createdAt: 1000, sharedProject: { fileName: "a.lyl" } };
        expect(backupRenamedOnServer([spacedCard], { name: spacedName, createdAt: 1000 }, patterns, 80), lang).toEqual([spacedCard]);
        expect(backupCopiesHere([spacedCard], { name: spacedName, createdAt: 1000 }, patterns, 80), lang).toEqual([spacedCard]);

        // Seeded randomized long names across all 28 languages.
        for (let i = 0; i < 80; i += 1) {
          let name = "";
          const targetLen = 65 + Math.floor(rng() * 16);
          while (name.length < targetLen) {
            const sep = rng() < 0.25 ? "   " : " ";
            name += (name ? sep : "") + words[Math.floor(rng() * words.length)];
          }
          name = name.slice(0, 80).trim();
          const taken = [name];
          for (let n = 1; n <= 3; n += 1) {
            const copy = duplicateName(name, taken, patterns, 80);
            taken.push(copy);
            const card = { id: `c-${i}-${n}`, name: copy, createdAt: 5000 + i, sharedProject: { fileName: `f${n}.lyl` } };
            const found = backupRenamedOnServer([card], { name, createdAt: 5000 + i }, patterns, 80);
            if (found.length !== 1) misses += 1;

            // An unrelated shorter design with the same createdAt that happens to be a copy of a different prefix must NOT match.
            const shortOther = `${name.slice(0, 10).trim()}`;
            if (shortOther.length >= 3 && shortOther !== name) {
              const otherCopy = duplicateName(shortOther, [shortOther], patterns, 80);
              if (otherCopy !== copy) {
                const otherCard = { id: `o-${i}-${n}`, name: otherCopy, createdAt: 5000 + i, sharedProject: { fileName: "other.lyl" } };
                if (backupRenamedOnServer([otherCard], { name, createdAt: 5000 + i }, patterns, 80).length > 0) {
                  falsePositives += 1;
                }
              }
            }
          }
        }
      }
    } finally {
      await setLanguage("en");
    }

    expect(misses).toBe(0);
    expect(falsePositives).toBe(0);
  }, 30_000);
});
