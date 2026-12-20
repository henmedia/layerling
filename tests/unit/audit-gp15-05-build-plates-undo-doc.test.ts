import { describe, expect, it } from "vitest";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

// Gesamtprüfung 15, package 05: removing or moving a plate is a step of the undo history (useBuildPlates passes a plate
// change with it, #2849), but the bridge told an AI that the plates were never undone.
describe("layerling_build_plates says what Undo takes back (gp15-05)", () => {
  const description = (tools as Array<{ name: string; description: string }>).find((tool) => tool.name === "layerling_build_plates")!.description;
  it("does not say that removing or moving a plate is not undone", () => {
    expect(description).not.toMatch(/\(add, rename, remove, move\) are kept with the design and are not undone/);
    expect(description).toMatch(/removing or moving a plate, go into the undo history/);
  });
});
