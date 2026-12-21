import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error - plain JS MCP helper module
import { creatableShapeKinds, lookupSettingSchema, tools } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - plain JS MCP helper module
import { lookupShapeSettings } from "../../scripts/layerling-mcp-shape-settings.mjs";

const schema = lookupSettingSchema as Record<string, { description?: string }>;
const kinds = creatableShapeKinds as string[];

type LookupAnswer = {
  kinds: Record<string, string[]>;
  notes?: Record<string, string>;
  settings: Record<string, { description?: string }>;
};

const lookup = (requested: string[]) => lookupShapeSettings(schema, kinds, requested) as LookupAnswer;

describe("audit gp25-11: shape placement/usage notes live in layerling_shape_settings and SKILL.md stays slim", () => {
  it("returns pictureFrame placement, stretching and fitPrinter split guidance in layerling_shape_settings", () => {
    const answer = lookup(["pictureFrame"]);
    const note = answer.notes?.pictureFrame ?? "";
    const desc = answer.settings.pictureFrame?.description ?? "";
    expect(note).toContain("flat on its back");
    expect(note).toContain("only stretch");
    expect(note).toContain("layerling_split_objects");
    expect(note).toContain("fitPrinter");
    expect(desc).toContain("layerling_split_objects");
    expect(desc).toContain("fitPrinter");
  });

  it("returns windowFrame box-is-window and orientation guidance in layerling_shape_settings", () => {
    const answer = lookup(["windowFrame"]);
    const note = answer.notes?.windowFrame ?? "";
    const desc = answer.settings.windowFrameColumns?.description ?? "";
    expect(note).toContain("box is the window");
    expect(note).toContain("on its back");
    expect(desc).toContain("box is the window");
    expect(desc).toContain("on its back");
  });

  it("returns pipeClamp orientation and mode guidance in layerling_shape_settings", () => {
    const answer = lookup(["pipeClamp"]);
    const note = answer.notes?.pipeClamp ?? "";
    const desc = answer.settings.pipeClampDiameter?.description ?? "";
    expect(note).toMatch(/lies flat/i);
    expect(note).toContain("height");
    expect(note).toContain("onePiece");
    expect(note).toContain("pClip");
    expect(desc).toContain("lies flat");
  });

  it("returns archPart rebuild, model scale, place-before-texture and cutout guidance in layerling_shape_settings", () => {
    const answer = lookup(["archPart"]);
    const note = answer.notes?.archPart ?? "";
    expect(note).toContain("archPartWidth");
    expect(note).toContain("archPartHeight");
    expect(note).toContain("only stretch");
    for (const scale of ["45", "87", "120", "160"]) {
      expect(note).toContain(scale);
      expect(answer.settings.archPartScale?.description ?? "").toContain(scale);
    }
    expect(note).toContain("layerling_place_on_face");
    expect(note).toContain("layerling_texture_surface");
    expect(note).toContain("archPartSmoothTexture");
    expect(note).toContain("archPartTextBothSides");
    expect(note).toContain("Add the cutout");
    expect(note).toContain("group that hole with the wall");
    expect(answer.settings.archPartHeight?.description ?? "").toContain("only stretch");
    expect(answer.settings.archPartCutout?.description ?? "").toContain("group that hole with the wall");
  });

  it("returns vase exact-exception/rimEdge and patties STEP-export guidance in layerling_shape_settings", () => {
    const vase = lookup(["vase"]);
    expect(vase.notes?.vase ?? "").toContain("exact body of revolution");
    expect(vase.notes?.vase ?? "").toContain("rimEdge");
    expect(vase.settings.vase?.description ?? "").toContain("exact body of revolution");

    const patties = lookup(["patties"]);
    expect(patties.notes?.patties ?? "").toContain("exact body");
    expect(patties.settings.patties?.description ?? "").toContain("exact body");
    expect(patties.notes?.patties ?? "").not.toContain("leaves a pattern plate out");
    const frame = lookup(["pictureFrame"]);
    expect(frame.notes?.pictureFrame ?? "").toContain("plain outer edge it is an exact body");
    expect(frame.settings.pictureFrame?.description ?? "").not.toContain("no exact body");
    const part = lookup(["archPart"]);
    expect(part.notes?.archPart ?? "").not.toContain("no exact body");
  });

  it("omits notes when no requested kind defines a note", () => {
    const box = lookup(["box"]);
    expect(box.notes).toBeUndefined();
  });

  it("describes placement and usage on layerling_shape_settings tool itself", () => {
    const tool = (tools as Array<{ name: string; description: string }>).find((entry) => entry.name === "layerling_shape_settings");
    expect(tool?.description).toContain("placed and used");
  });

  it("keeps full client compatibility details in README.md", () => {
    const readme = readFileSync("README.md", "utf8");
    expect(readme).toContain("project-scoped");
    expect(readme).toContain("Developer Mode");
    expect(readme).toContain("mcpServers");
    expect(readme).toContain("~/.codex/skills/layerling-mcp-skill");
    expect(readme).toContain("~/.gemini/config/mcp_config.json");
    expect(readme).toContain(".agents/skills/layerling-mcp-skill");
  });

  it("keeps SKILL.md slim with the shape_settings placement rule and without per-kind or client-setup blocks", () => {
    const skill = readFileSync("docs/skills/layerling-mcp-skill/SKILL.md", "utf8").replace(/\r\n/g, "\n");
    expect(skill.length).toBeLessThan(26_000);
    expect(skill).toContain("layerling_shape_settings");
    expect(skill).toContain("placed and used");
    expect(skill).not.toContain("**Picture frames:**");
    expect(skill).not.toContain("**Window frames:**");
    expect(skill).not.toContain("**Pipe clamps:**");
    expect(skill).not.toContain("**Building parts before the wall's texture.**");
    expect(skill).not.toContain("Developer Mode");
  });
});
