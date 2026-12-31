import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { GUIDE_LANGUAGES } from "../../scripts/build-guide.mjs";

const root = process.cwd();
const read = (rel: string) => readFileSync(resolve(root, rel), "utf8");

describe("Audit gp48-44: texts and guide parity", () => {
  it("keeps complete Panel scale numbers in all 28 guide languages", () => {
    const required = ["0.6", "24", "30", "360", "60", "0", "11", "20", "3", "7", "2"];
    const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
    for (const lang of Object.keys(GUIDE_LANGUAGES)) {
      const text = read(`docs/guide/${lang}/03-shapes.md`);
      const lastHeading = text.lastIndexOf("\n## ");
      expect(lastHeading, `${lang} Panel scale heading`).toBeGreaterThan(0);
      const section = text
        .slice(lastHeading)
        .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)))
        .replace(/,/g, ".");
      for (const num of required) {
        expect(section, `${lang}/03-shapes.md Panel scale missing ${num}`).toContain(num);
      }
      expect(section, `${lang}/03-shapes.md Panel scale missing STEP`).toContain("STEP");
    }
  });

  it("keeps fixed RTL marks, quotes, address forms and mistranslations in messages", () => {
    const he = read("apps/web/src/lib/messages.he.ts");
    expect(he).toContain('"split.orientationHint": "מיישר את מישור החיתוך בניצב לציר X,\u200f Y או Z."');
    expect(he).not.toContain("„תקרה פנימית מחודדת”");
    expect(he).toContain("\u20662, 1\u2069");
    expect(he).toContain("\u20661 5/8\u2069");

    const ar = read("apps/web/src/lib/messages.ar.ts");
    expect(ar).toContain("\u20662, 1\u2069");
    expect(ar).toContain("\u20661 5/8\u2069");

    expect(read("apps/web/src/lib/messages.fr.ts")).toContain("réduisez le jeu ou choisissez");
    expect(read("apps/web/src/lib/messages.tr.ts")).toContain("daha derin bir diş seçin.");
    expect(read("apps/web/src/lib/messages.pt-br.ts")).not.toContain("para parafusos ou porcas");
    expect(read("apps/web/src/lib/messages.pt-pt.ts")).not.toContain("lêem-se");
    expect(read("apps/web/src/lib/messages.hu.ts")).toContain('"flexi.startHint": "Távolság a test elejétől az első csuklóig, ekkora vágatlan kezdő láncszemet hagyva."');
    expect(read("apps/web/src/lib/messages.ko.ts")).not.toContain("부족해요.");
  });

  it("keeps fixed guide typos and mistranslations", () => {
    expect(read("docs/guide/he/09-threads-and-mechanics.md")).not.toContain("מפיות מפוח רדיאלי");
    expect(read("docs/guide/he/12-files-and-saving.md")).not.toContain("הקדחות");
    expect(read("docs/guide/th/19-features.md")).not.toContain("ตะเข้");
    expect(read("docs/guide/ms/04-select-and-arrange.md")).not.toContain("yang tidak dapat ditinggalkan");
    expect(read("docs/guide/ms/19-features.md")).not.toContain("keseluruhan keseluruhan");
    expect(read("docs/guide/fi/03-shapes.md")).not.toContain("Kappele");
    expect(read("docs/guide/nl/03-shapes.md")).not.toContain("printerspeeling");
    expect(read("docs/guide/da/18-faq.md")).not.toContain("stifløse");
  });
});
