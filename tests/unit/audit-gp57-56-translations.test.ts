import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

describe("Audit gp57-56: Thai dovetail translation (เดือยหางเหยี่ยว, not ตะเข้)", () => {
  it("uses เดือยหางเหยี่ยว instead of ตะเข้ (roof rafter) for dovetail in Thai", () => {
    const thMessages = read("apps/web/src/lib/messages.th.ts");
    expect(thMessages).toContain('"shape.dovetail": "เดือยหางเหยี่ยว"');
    expect(thMessages).not.toContain("ตะเข้");

    const uiTh = read("docs/pdf-guides/ui.th.json");
    expect(uiTh).not.toContain("ตะเข้");
    expect(uiTh).toContain("เดือยหางเหยี่ยว");

    const catTh = read("docs/shape-catalogue/texts.th.json");
    expect(catTh).not.toContain("ตะเข้");
    expect(catTh).toContain("เดือยหางเหยี่ยว");

    const pdfsHtml = read("apps/web/public/pdfs.html");
    expect(pdfsHtml).not.toContain("ตะเข้");
  });
});
