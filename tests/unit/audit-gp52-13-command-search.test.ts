import { describe, expect, it } from "vitest";
import { COMMAND_KEYWORDS, SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { searchCommands, type SearchableCommand } from "@/lib/commandSearch";

type TestCommand = SearchableCommand & { id: string };

const TOOL_COMMANDS: TestCommand[] = Object.entries(COMMAND_KEYWORDS).map(([id, keywords]) => ({
  id,
  label: id,
  group: "Tools",
  keywords,
}));

const SHAPE_COMMANDS: TestCommand[] = Object.entries(SHAPE_KEYWORDS).map(([id, keywords]) => ({
  id,
  label: id,
  group: "Shapes",
  keywords,
}));

const ALL_COMMANDS: TestCommand[] = [...TOOL_COMMANDS, ...SHAPE_COMMANDS];

const foundIds = (query: string) => searchCommands(ALL_COMMANDS, query).map((cmd) => cmd.id);

describe("audit gp52-13: command search findability for new features (en & de)", () => {
  it.each([
    ["bayonet", "lid"],
    ["bayonet inside", "lid"],
    ["bajonett", "lid"],
    ["bajonett innen", "lid"],
    ["push on", "adapter"],
    ["push-on", "adapter"],
    ["aufstecken", "adapter"],
    ["steckadapter", "adapter"],
    ["smooth borders", "paint"],
    ["ränder glätten", "paint"],
    ["farbkanten", "paint"],
    ["lampshade photo", "lampshade"],
    ["foto lampenschirm", "lampshade"],
    ["lithophane", "lithophane"],
    ["lithophanie", "lithophane"],
    ["light letters", "lightLetters"],
    ["leuchtbuchstaben", "lightLetters"],
    ["drilling jig", "drillJig"],
    ["bohrschablone", "drillJig"],
    ["several holes", "threadInsert"],
    ["mehrere löcher", "threadInsert"],
    ["jigsaw puzzle", "jigsaw"],
    ["puzzleteile", "jigsaw"],
    ["exploded view", "view-presentation"],
    ["explosionsansicht", "view-presentation"],
    ["fit piece", "clearance-check"],
    ["passprobe", "clearance-check"],
    ["keyway", "pulley"],
    ["passfedernut", "pulley"],
    ["winkellineal", "view-bar-cornerRuler"],
  ])("finds %s -> %s", (query, expectedId) => {
    expect(foundIds(query)).toContain(expectedId);
  });
});
