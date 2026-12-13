import { describe, expect, it } from "vitest";
// @ts-expect-error - plain JS MCP helper module
import { creatableShapeKinds, lookupSettingSchema, tools } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - plain JS MCP helper module
import { bodySettingKeys, flattenShapeSettings, lookupShapeSettings, settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";

const schema = lookupSettingSchema as Record<string, unknown>;
const kinds = creatableShapeKinds as string[];
const table = settingKinds as Record<string, string[]>;
const body = bodySettingKeys as string[];
const createProps = (tools as Array<{ name: string; inputSchema: { properties: Record<string, unknown> } }>).find(
  (tool) => tool.name === "layerling_create_shape",
)!.inputSchema.properties;

describe("audit gp-03: shape settings lookup completeness", () => {
  it("maps every lookupSettingSchema key to at least one kind or bodySettingKeys", () => {
    const unmapped = Object.keys(schema).filter((key) => !body.includes(key) && !table[key]?.length);
    expect(unmapped).toEqual([]);
  });

  it("returns threadSize when looking up thread settings and suggests it on typos", () => {
    const lookedUp = lookupShapeSettings(schema, kinds, ["thread"]);
    expect(lookedUp.kinds.thread).toContain("threadSize");
    expect(lookedUp.settings.threadSize).toBe(schema.threadSize);

    expect(() =>
      flattenShapeSettings({ kind: "thread", settings: { thread_size: "M6" } }, { schema, toolProperties: createProps, kind: "thread" }),
    ).toThrow(/Similar: thread_size -> .*threadSize/);
  });
});
