import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { WhatsNewEntry, WhatsNewItem } from "@/lib/whatsNew";

describe("Audit gp29-10: Danish What's new and guide wording", () => {
  const unreleased = JSON.parse(readFileSync("docs/whatsNew-unreleased.json", "utf8")) as WhatsNewItem[];
  const released = JSON.parse(readFileSync("apps/web/src/lib/whatsNew.json", "utf8")) as WhatsNewEntry[];

  it("never uses 'snapser' (schnapps) instead of 'snapper' in Danish What's new or guide files", () => {
    for (const item of unreleased) {
      expect(item.title.da ?? "", item.title.en).not.toMatch(/\bsnapser\b/i);
      expect(item.body.da ?? "", item.title.en).not.toMatch(/\bsnapser\b/i);
    }
    for (const entry of released) {
      for (const item of entry.items) {
        expect(item.title.da ?? "", `${entry.version} ${item.title.en}`).not.toMatch(/\bsnapser\b/i);
        expect(item.body.da ?? "", `${entry.version} ${item.title.en}`).not.toMatch(/\bsnapser\b/i);
      }
    }
    for (const file of readdirSync("docs/guide/da").filter((name) => name.endsWith(".md"))) {
      const content = readFileSync(join("docs/guide/da", file), "utf8");
      expect(content, file).not.toMatch(/\bsnapser\b/i);
    }
  });

  it("fixes Danish typos in the v1.209.0 and v1.210.0 release cards (#2936)", () => {
    const raw = readFileSync("apps/web/src/lib/whatsNew.json", "utf8");
    expect(raw).not.toContain("drykkes");
    expect(raw).not.toContain("Sortéringsfeltet");
    expect(raw).not.toContain("giver op ældre");
    expect(raw).not.toContain("CAD-sols");
  });

  it("provides Danish text on every unreleased What's-new card", () => {
    for (const item of unreleased) {
      expect(item.title.da?.trim(), item.title.en).toBeTruthy();
      expect(item.body.da?.trim(), item.title.en).toBeTruthy();
    }
  });
});
