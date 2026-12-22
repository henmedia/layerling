import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MESSAGES_DA } from "@/lib/messages.da";
import type { WhatsNewItem } from "@/lib/whatsNew";

describe("Audit gp30-07: consistent Danish view cube naming", () => {
  it("uses visningskube consistently in the Danish What's new cards of 1.211.0 and matches the UI setting label", () => {
    const cards = (JSON.parse(readFileSync("apps/web/src/lib/whatsNew.json", "utf8")) as { version: string; items: WhatsNewItem[] }[])
    .find((entry) => entry.version === "1.211.0")!.items;
    const lockLabel = MESSAGES_DA["workspace.viewCubeLocksSideView"];
    expect(lockLabel).toBe("Sider på visningskuben låser visningen");

    for (const card of cards) {
      const daTitle = card.title.da ?? "";
      const daBody = card.body.da ?? "";
      expect(daTitle, card.title.en).not.toMatch(/visningsterning|orienteringskube/i);
      expect(daBody, card.title.en).not.toMatch(/visningsterning|orienteringskube/i);
    }

    const sideLockCard = cards.find((card) => card.guide && !Array.isArray(card.guide) && card.guide.section === "viewCube");
    const sharedCard = cards.find((card) => card.title.en.includes("flush faces and view cube"));
    expect(sideLockCard?.body.da).toContain(lockLabel!);
    expect(sharedCard?.body.da).toContain(lockLabel!);
  });

  it("uses visningskube consistently in Danish view cube UI messages and guide chapters", () => {
    for (const key of [
      "workspace.viewCubePosition",
      "workspace.showViewBarHint",
      "workspace.viewCubeKeepsTurnHint",
      "workspace.viewCubeLocksSideView",
      "workspace.viewCubeLocksSideViewHint",
    ] as const) {
      expect(MESSAGES_DA[key], key).not.toMatch(/visningsterning|orienteringskube/i);
    }

    for (const file of [
      "docs/guide/da/01-getting-started.md",
      "docs/guide/da/02-view-and-workplane.md",
      "docs/guide/da/18-faq.md",
      "docs/guide/da/19-features.md",
    ]) {
      const content = readFileSync(file, "utf8");
      expect(content, file).not.toMatch(/visningsterning|orienteringskube/i);
    }
  });
});
