import { describe, expect, it } from "vitest";
import { SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { BRICK_LIBRARY_ENTRIES } from "@/lib/brick";
import { searchCommands } from "@/lib/commandSearch";

describe("command search: building bricks", () => {
  it("finds every building brick by the words for the toy", () => {
    const commands = [
      { id: "box", label: "Form hinzufügen: Quader", group: "Formen", keywords: ["box", ...(SHAPE_KEYWORDS.box ?? [])] },
      ...BRICK_LIBRARY_ENTRIES.map((entry) => ({ id: entry.id, label: `Form hinzufügen: ${entry.id}`, group: "Formen", keywords: [entry.id, ...(SHAPE_KEYWORDS[entry.id] ?? [])] })),
    ];
    for (const query of ["toy brick", "Baustein", "klemmbaustein"]) {
      expect(searchCommands(commands, query).map((command) => command.id).sort()).toEqual(BRICK_LIBRARY_ENTRIES.map((entry) => entry.id).sort());
    }
  });
});
