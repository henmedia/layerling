import { describe, expect, it } from "vitest";
// @ts-expect-error - the bridge is plain JavaScript without types.
import { lookupSettingSchema, tools } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - likewise.
import { flattenShapeSettings } from "../../scripts/layerling-mcp-shape-settings.mjs";
import { ARCH_PART_MODELS } from "@/lib/archPartShape";
import { BRICK_LEGACY_TYPES } from "@/lib/brick";
import { mcpCheckLidWords } from "@/lib/mcpLidWords";

/*
 * Audit gp34-77: a value the editor cannot read was passed over, and the answer said done: another egg, another lid,
 * a cone as it was.
 */
type Property = { type?: string; enum?: (string | number)[] };
const properties = (name: string) => (tools as { name: string; inputSchema: { properties: Record<string, Property> } }[]).find((tool) => tool.name === name)!.inputSchema.properties;
const update = (args: object) => flattenShapeSettings(args, { schema: lookupSettingSchema, toolProperties: properties("layerling_update_object"), kind: undefined });

describe("the settings of a shape, as the MCP server hands them on", () => {
  it("refuse a word that is not in the list, given either way", () => {
    for (const args of [{ id: "a", eggParts: "halves" }, { id: "a", settings: { eggParts: "halves" } }]) {
      expect(() => update(args)).toThrow('eggParts must be one of whole, crack, broken, screw, slip, click, hinge, not "halves". Nothing was changed.');
    }
  });

  it("take a listed word in any capitals, and a number for a number", () => {
    expect(update({ id: "a", eggParts: " Screw " })).toEqual({ id: "a", eggParts: "screw" });
    expect(update({ id: "a", settings: { vesaSpacing: "100" } })).toEqual({ id: "a", vesaSpacing: 100 });
  });

  it("read a number and a yes or no sent as text, and refuse other text", () => {
    expect(update({ id: "a", topRadius: "5", settings: { arrowDouble: "true" } })).toEqual({ id: "a", topRadius: 5, arrowDouble: true });
    expect(() => update({ id: "a", topRadius: "wide" })).toThrow('topRadius must be a number, not "wide". Nothing was changed.');
    expect(() => update({ id: "a", arrowDouble: "yes" })).toThrow('arrowDouble must be true or false, not "yes". Nothing was changed.');
  });

  it("leave the side count out that only follows the size, also where the yes came as text", () => {
    for (const sidesFollowSize of [true, "true", " True "]) {
      expect(update({ id: "a", settings: { sides: 32, sidesFollowSize } })).toEqual({ id: "a", sidesFollowSize: true });
      expect(update({ id: "a", sides: 8, settings: { sides: 32, sidesFollowSize } })).toEqual({ id: "a", sides: 8 });
    }
    expect(update({ id: "a", settings: { sides: 32, sidesFollowSize: "false" } })).toEqual({ id: "a", sides: 32, sidesFollowSize: false });
    // What is left out is not looked at: a side count given directly, a setting that is only read.
    expect(update({ id: "a", sides: 8, settings: { sides: "many", sidesFollowSize: "glue" } })).toEqual({ id: "a", sides: 8 });
    // Given directly it counts before what stands in settings.
    expect(update({ id: "a", sidesFollowSize: false, settings: { sides: 32, sidesFollowSize: "true" } })).toEqual({ id: "a", sides: 32, sidesFollowSize: false });
    expect(update({ id: "a", sidesFollowSize: false, settings: { sides: 32, sidesFollowSize: "glue" } })).toEqual({ id: "a", sides: 32, sidesFollowSize: false });
    expect(update({ id: "a", sidesFollowSize: "true", settings: { sides: 32 } })).toEqual({ id: "a", sidesFollowSize: true });
    expect(update({ id: "a", settings: { pictureFrameTurnButtons: "glue", vesaSpacing: "100" } })).toEqual({ id: "a", vesaSpacing: 100 });
  });

  it("stay as they are where nothing is to be read", () => {
    const args = { id: "a", eggParts: "whole", topRadius: 5, arrowDouble: false, name: "5", brickType: null, gearProfile: "", threadSize: "M6 fine" };
    expect(update(args)).toBe(args);
  });

  it("take every listed word, and the brick types only older designs have", () => {
    for (const [key, { enum: words }] of Object.entries(lookupSettingSchema as Record<string, Property>)) {
      for (const word of words ?? []) expect(update({ [key]: word })).toEqual({ [key]: word });
    }
    for (const brickType of BRICK_LEGACY_TYPES) expect(update({ settings: { brickType } })).toEqual({ brickType });
    // The facade parts have no type that names them all: every one of the library is taken.
    for (const { id } of ARCH_PART_MODELS) expect(update({ settings: { archPartModel: id } })).toEqual({ archPartModel: id });
  });
});

describe("the words of make_lid", () => {
  const lid = properties("layerling_make_lid");
  const words = ["cornerScrewSize", "cornerScrewFastener", "cornerScrewHead", "hingeSide", "hingeStyle", "clickBumpsOn", "slideStopBumps", "labelSide", "handle", "topEdge", "slideSide", "latchStyle", "threadStandard"];

  it("are all taken as the tool lists them, and any other is refused", () => {
    // type, split and magnetShape are checked beside them (mcpValidateMakeLidParams).
    expect(Object.keys(lid).filter((key) => lid[key]!.enum && lid[key]!.type === "string").sort()).toEqual([...words, "type", "split", "magnetShape"].sort());
    for (const name of words) {
      for (const word of lid[name]!.enum!) expect(() => mcpCheckLidWords({ [name]: word })).not.toThrow();
      expect(() => mcpCheckLidWords({ [name]: "north" })).toThrow(`${name} must be `);
      for (const none of [undefined, null, ""]) expect(() => mcpCheckLidWords({ [name]: none })).not.toThrow();
    }
  });

  it("keep the spellings the lid's options are read in", () => {
    expect(() => mcpCheckLidWords({ threadStandard: "PCO-1881", slideSide: " Left ", cornerScrewSize: "m2.5" })).not.toThrow();
    // Read as written: capitals would have made the plain clips.
    expect(() => mcpCheckLidWords({ latchStyle: "Hook" })).toThrow("latchStyle must be one of clip,");
  });
});
