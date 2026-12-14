import { describe, expect, it } from "vitest";
import { MESSAGES_HU } from "@/lib/messages.hu";

describe("audit gp2-04: Hungarian copy-paste slip", () => {
  it("translates edge.concave in Hungarian to match Homorú sibling keys and chapter 06", () => {
    expect(MESSAGES_HU["edge.concave"]).toBe("Homorú (kivájás)");
  });
});
