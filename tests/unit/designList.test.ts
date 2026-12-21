import { describe, expect, it } from "vitest";
import { csvSeparator, designListCsv, type DesignListHeaders, type DesignListRow } from "@/lib/designList";

const HEADERS: DesignListHeaders = {
  name: "Name", folder: "Folder", createdAt: "Created", updatedAt: "Changed", shapes: "Shapes", plates: "Plates", plateNames: "Plate names", description: "Description",
};

const row = (over: Partial<DesignListRow>): DesignListRow => ({
  name: "Box", folder: "", createdAt: new Date(2026, 11, 1, 9, 5).getTime(), updatedAt: new Date(2026, 11, 16, 14, 30).getTime(),
  shapes: 3, plates: 1, plateNames: [], description: "", ...over,
});

describe("design list as CSV (#2763)", () => {
  it("writes a line per design, sorted by folder and then name, with numbers counted", () => {
    const text = designListCsv([row({ name: "Part 10" }), row({ name: "Part 2" }), row({ name: "Lid", folder: "Boxes / Small", plates: 2, plateNames: ["", "Lid"] })], HEADERS, ",");
    expect(text).toBe("﻿" + [
      "Name,Folder,Created,Changed,Shapes,Plates,Plate names,Description",
      "Part 2,,2026-12-01 09:05,2026-12-16 14:30,3,1,,",
      "Part 10,,2026-12-01 09:05,2026-12-16 14:30,3,1,,",
      "Lid,Boxes / Small,2026-12-01 09:05,2026-12-16 14:30,3,2,Lid,",
    ].join("\r\n") + "\r\n");
  });

  it("quotes what would break a line apart", () => {
    const text = designListCsv([row({ name: 'Ring 12" ; wide', description: "PLA\n0.2 mm" })], HEADERS, ";");
    expect(text).toContain('\r\n"Ring 12"" ; wide";');
    expect(text).toContain(';"PLA\n0.2 mm"\r\n');
  });

  it("keeps a text that looks like a formula as text", () => {
    const text = designListCsv([row({ name: "=2+2", description: "@SUM(A1)" })], HEADERS, ",");
    expect(text).toContain("\r\n'=2+2,");
    expect(text).toContain(",'@SUM(A1)\r\n");
  });

  it("takes the semicolon where the decimal sign is a comma", () => {
    expect(csvSeparator("de-DE")).toBe(";");
    expect(csvSeparator("en-GB")).toBe(",");
  });
});
