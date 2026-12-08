import { describe, expect, it } from "vitest";
import { designsWithoutStoredContent } from "@/lib/projectBackup";

// Issue #2411: designs whose card counts shapes while the browser holds nothing for them are named before a backup.
describe("designsWithoutStoredContent", () => {
  const designs = [
    { id: "a", name: "Kept", shapes: 3 },
    { id: "b", name: "Lost", shapes: 5 },
    { id: "c", name: "New and empty", shapes: 0 },
  ];

  it("names a design that counts shapes but has nothing stored", () => {
    expect(designsWithoutStoredContent(designs, ["a"]).map((design) => design.name)).toEqual(["Lost"]);
  });

  it("leaves out a design without shapes on its card, which may not be stored yet", () => {
    expect(designsWithoutStoredContent(designs, []).map((design) => design.id)).toEqual(["a", "b"]);
  });

  it("names none when every design is stored", () => {
    expect(designsWithoutStoredContent(designs, ["a", "b", "c"])).toEqual([]);
  });
});
