import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COMMAND_KEYWORDS, SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { searchCommands, type SearchableCommand } from "@/lib/commandSearch";

describe("audit gp57-53: the command search finds the page with the PDFs", () => {
  const commands: Array<SearchableCommand & { id: string }> = [...Object.entries(COMMAND_KEYWORDS), ...Object.entries(SHAPE_KEYWORDS)]
    .map(([id, keywords]) => ({ id, label: id, group: "", keywords }));

  it.each(["pdf", "cheat sheet", "Spickzettel", "print", "drucken", "handbook", "Handbuch", "Formenkatalog"])("by %s", (query) => {
    expect(searchCommands(commands, query).map((command) => command.id)).toContain("pdfs");
  });

  it("under the id the palette gives the command", () => {
    const toolbar = readFileSync(join(__dirname, "../../apps/web/src/components/workplane/SecondaryToolbar.tsx"), "utf8");
    expect(toolbar).toContain('plain("pdfs", ');
  });
});
