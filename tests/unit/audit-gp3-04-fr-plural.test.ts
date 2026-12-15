import { describe, expect, it } from "vitest";
import { MESSAGES_FR } from "@/lib/messages.fr";

describe("audit gp3-04: French notice.backupShapesRestored plural wording", () => {
  it("avoids (s) parenthetical plurals and keeps both placeholders", () => {
    const text = MESSAGES_FR["notice.backupShapesRestored"];
    expect(text).toBeDefined();
    expect(text).not.toMatch(/\([a-z]+\)/i);
    expect(text).toContain("{count}");
    expect(text).toContain("{skipped}");
  });
});
