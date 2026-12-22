import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MESSAGES_DA } from "@/lib/messages.da";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";
import type { WhatsNewItem } from "@/lib/whatsNew";

describe("Audit gp31-06: unreleased What's new cards match UI labels", () => {
  // A release moves the cards from the one file into the other.
  const waiting = JSON.parse(readFileSync("docs/whatsNew-unreleased.json", "utf8")) as WhatsNewItem[];
  const released = JSON.parse(readFileSync("apps/web/src/lib/whatsNew.json", "utf8")) as { items: WhatsNewItem[] }[];
  const cards = [...waiting, ...released.flatMap((version) => version.items)];

  it("names the exact sketch.refine button label in en, de and da (#2952)", () => {
    const card = cards.find((item) => item.title.en === "Add several sketch points in a row");
    expect(card).toBeDefined();
    expect(card!.body.en).toContain(MESSAGES_EN["sketch.refine"]);
    expect(card!.body.de).toContain(MESSAGES_DE["sketch.refine"]);
    expect(card!.body.da).toContain(MESSAGES_DA["sketch.refine"]);
  });

  it("uses Punktskrift consistently in the Danish Braille card to match shape.braille (#2947)", () => {
    const card = cards.find((item) => item.guide && !Array.isArray(item.guide) && item.guide.section === "braille" && item.body.da?.includes("UEB"));
    expect(card).toBeDefined();
    expect(card!.title.da).toContain(MESSAGES_DA["shape.braille"]);
    expect(card!.body.da).toContain(MESSAGES_DA["shape.braille"]);
    expect(card!.body.da).not.toContain("Braille-formen");
    expect(card!.body.da).not.toContain("Unicode-brailletegn");
  });
});
