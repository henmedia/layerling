import { describe, expect, it } from "vitest";
// @ts-expect-error The bridge has no types.
import { lookupSettingSchema, tools } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error The bridge has no types.
import { flattenShapeSettings } from "../../scripts/layerling-mcp-shape-settings.mjs";
import { normalizeRatchetDirection } from "@/lib/gearGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";

/*
 * The ratchet's free direction said the way the interface says it since 1.214.0 (Discussion #3055), "counterclockwise"
 * (point E2 of 25.12.2026): the editor passed it over and built the wheel the other way round, the bridge refused it. The
 * saved word stays "anticlockwise".
 */

const toolProperties = (tools as Array<{ name: string; inputSchema: { properties: object } }>).find((tool) => tool.name === "layerling_create_shape")!.inputSchema.properties;
const sent = (ratchetDirection: unknown) => flattenShapeSettings({ kind: "gear", settings: { gearType: "ratchet", ratchetDirection } }, { schema: lookupSettingSchema, toolProperties, kind: "gear" }).ratchetDirection;

describe("the ratchet's direction as the interface words it", () => {
  it("is taken by the AI bridge and handed on under the saved word", () => {
    expect(sent("counterclockwise")).toBe("anticlockwise");
    expect(sent("Counterclockwise")).toBe("anticlockwise");
    expect(sent("anticlockwise")).toBe("anticlockwise");
    expect(sent("clockwise")).toBe("clockwise");
    expect(() => sent("left")).toThrow(/ratchetDirection must be one of clockwise, anticlockwise/);
  });

  it("is taken by the editor as well, from a bridge of an earlier version", () => {
    const read = (ratchetDirection: unknown) => normalizeShapeCustomizations({ gear: { gearType: "ratchet", ratchetDirection } }).gear?.ratchetDirection;
    expect(read("counterclockwise")).toBe("anticlockwise");
    expect(read("anticlockwise")).toBe("anticlockwise");
    expect(read("clockwise")).toBe("clockwise");
    expect(read("left")).toBeUndefined();
    expect(normalizeRatchetDirection("counterclockwise")).toBe("anticlockwise");
    expect(normalizeRatchetDirection("left")).toBe("clockwise");
    const gear = toolbarShapeAssets.find((asset) => asset.kind === "gear")!;
    const made = makeShapeFromAsset(gear, undefined, normalizeShapeCustomizations({ gear: { gearType: "ratchet", ratchetDirection: "counterclockwise" } }).gear);
    expect(made.ratchetDirection).toBe("anticlockwise");
  });
});
