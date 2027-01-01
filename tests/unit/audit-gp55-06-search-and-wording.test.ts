import { describe, expect, it } from "vitest";
import { COMMAND_KEYWORDS, SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { translate } from "@/lib/i18n";
import { searchCommands, type SearchableCommand } from "@/lib/commandSearch";

const commands: Array<SearchableCommand & { id: string }> = [...Object.entries(COMMAND_KEYWORDS), ...Object.entries(SHAPE_KEYWORDS)]
  .map(([id, keywords]) => ({ id, label: id, group: "", keywords }));

describe("audit gp55-06: the command search finds what 2.0.0 added to older shapes", () => {
  it.each([
    ["matching nut", "thread"],
    ["matching part", "thread"],
    ["gegenstück", "thread"],
    ["passende mutter", "thread"],
    ["wall bracket", "latticeTower"],
    ["wandhalterung", "latticeTower"],
    ["test print", "toolInsert"],
    ["probedruck", "toolInsert"],
    ["pdf", "toolInsert"],
    ["scan", "toolInsert"],
    ["stacking lid", "lid"],
    ["label catch", "gridfinity"],
    ["etikettenrastung", "gridfinity"],
  ])("finds %s -> %s", (query, id) => {
    expect(searchCommands(commands, query).map((command) => command.id)).toContain(id);
  });
});

describe("audit gp55-06: one joined jigsaw piece reads as one", () => {
  it("has no plural verb after the number", () => {
    expect(translate("en", "jigsaw.joined", { count: 1 })).not.toMatch(/1 at the edge were/);
    expect(translate("de", "jigsaw.joined", { count: 1 })).not.toMatch(/1 am Rand waren/);
    for (const language of ["en", "de"] as const) expect(translate(language, "jigsaw.joined", { count: 3 })).toContain("3");
  });
});
