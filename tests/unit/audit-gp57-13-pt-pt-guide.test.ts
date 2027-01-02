import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");

describe("Audit gp57-13: informal tu address in recent European Portuguese guide edits", () => {
  it("uses tu in 12-files-and-saving.md export name suggestions", () => {
    const text = readFileSync(join(root, "docs", "guide", "pt-pt", "12-files-and-saving.md"), "utf8");
    expect(text).toContain("para que possas escolher um e ajustá-lo.");
    expect(text).not.toContain("para que possa escolher um e ajustá-lo.");
  });

  it("uses tu in 18-faq.md Ctrl+wheel zoom answer", () => {
    const text = readFileSync(join(root, "docs", "guide", "pt-pt", "18-faq.md"), "utf8");
    expect(text).toContain("utiliza [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] e [[Ctrl]]+[[0]] se quiseres ampliar a página.");
    expect(text).not.toContain("utilize [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] e [[Ctrl]]+[[0]] se quiser ampliar a página.");
  });

  it("uses tu in 09-threads-and-mechanics.md pipe fitting section", () => {
    const text = readFileSync(join(root, "docs", "guide", "pt-pt", "09-threads-and-mechanics.md"), "utf8");
    expect(text).toContain("Em {{ui:prop.pipeFittingType}}, escolhe {{ui:pipeFitting.type.elbow}}");
    expect(text).not.toContain("Em {{ui:prop.pipeFittingType}}, escolha {{ui:pipeFitting.type.elbow}}");
    expect(text).toContain("Para {{ui:pipeFitting.connection.socket}}, indica o **diâmetro exterior**");
    expect(text).not.toContain("Para {{ui:pipeFitting.connection.socket}}, indique o **diâmetro exterior**");
    expect(text).toContain("começa com a folga medida da tua impressora");
    expect(text).not.toContain("começa com a folga medida da sua impressora");
  });
});
