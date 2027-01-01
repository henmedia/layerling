import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MESSAGES_DA as DA } from "../../apps/web/src/lib/messages.da";

type Card = {
  title: { en: string; de: string; da: string };
  body: { en: string; de: string; da: string };
};

describe("Audit GP52-21: unreleased What's New cards match UI labels and behaviour", () => {
  const cards = JSON.parse(readFileSync("docs/whatsNew-unreleased.json", "utf8")) as Card[];

  it("Lithophane card in Danish uses the real library.section.decorative label", () => {
    const litho = cards.find((c) => c.title.en.startsWith("Lithophane:"));
    expect(litho).toBeDefined();
    expect(litho!.body.da).toContain(DA["library.section.decorative"]);
    expect(litho!.body.da).not.toContain("Dekorative omrids");
  });

  it("Tapered thread card clarifies that 'Make it straight' applies to custom-sized tapered threads", () => {
    const thread = cards.find((c) => c.title.en.startsWith("Threads in lids and collars:"));
    expect(thread).toBeDefined();
    expect(thread!.body.en).toContain("custom size");
    expect(thread!.body.de).toContain("eigener Größe");
    expect(thread!.body.da).toContain("egen størrelse");
  });

  it("Small-fixes card uses consistent en-dash bullets in all languages", () => {
    const fixes = cards.find((c) => c.title.en.startsWith("Paint opens faster"));
    expect(fixes).toBeDefined();
    expect(fixes!.body.en).not.toContain("\n• ");
    expect(fixes!.body.de).not.toContain("\n• ");
    expect(fixes!.body.da).not.toContain("\n• ");
  });
});
