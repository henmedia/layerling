import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MESSAGES_DA } from "@/lib/messages.da";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";
import type { WhatsNewItem } from "@/lib/whatsNew";

describe("Audit gp30-07: Energy chain What's new card section label", () => {
  it("names the exact library.section.systems UI label in en, de and da", () => {
    const cards = JSON.parse(readFileSync("docs/whatsNew-unreleased.json", "utf8")) as WhatsNewItem[];
    const card = cards.find((item) => item.guide && !Array.isArray(item.guide) && item.guide.section === "energyChain");
    expect(card).toBeDefined();
    expect(card!.body.en).toContain(`Under ${MESSAGES_EN["library.section.systems"]} in the shape library`);
    expect(card!.body.de).toContain(`Unter ${MESSAGES_DE["library.section.systems"]} in der Formenbibliothek`);
    expect(card!.body.da).toContain(`Under ${MESSAGES_DA["library.section.systems"]} i formbiblioteket`);
  });
});
