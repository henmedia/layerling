import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { WhatsNewItem } from "@/lib/whatsNew";

describe("Audit gp29-10: unreleased What's-new factual accuracy", () => {
  const unreleased = JSON.parse(readFileSync("docs/whatsNew-unreleased.json", "utf8")) as WhatsNewItem[];

  it("does not claim the energy chain length field only accepts mm (it uses the workspace unit)", () => {
    const card = unreleased.find((item) => item.guide && !Array.isArray(item.guide) && item.guide.section === "energyChain");
    expect(card).toBeDefined();
    expect(card!.body.en).not.toMatch(/\bor in mm\b/i);
    expect(card!.body.de).not.toMatch(/\boder in mm\b/i);
    expect(card!.body.da).not.toMatch(/\beller i mm\b/i);
  });

  it("describes that hiding Favourites removes both the ribbon group and floating bar, and covers tools as well as shapes", () => {
    const card = unreleased.find((item) => item.guide && !Array.isArray(item.guide) && item.guide.section === "ribbonButtons");
    expect(card).toBeDefined();
    expect(card!.body.en).not.toContain("favourite shapes stay in the shape library only");
    expect(card!.body.en).toMatch(/floating bar/i);
    expect(card!.body.en).toMatch(/tools/i);
    expect(card!.body.de).not.toContain("Lieblingsformen nur noch in der Formenbibliothek");
    expect(card!.body.de).toMatch(/schwebende Leiste/i);
    expect(card!.body.de).toMatch(/Werkzeuge/i);
    expect(card!.body.da).not.toContain("bliver favoritterne kun i formbiblioteket");
    expect(card!.body.da).toMatch(/svævende bjælke/i);
    expect(card!.body.da).toMatch(/værktøjer/i);
  });
});
