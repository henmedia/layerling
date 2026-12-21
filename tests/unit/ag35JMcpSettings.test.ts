import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error - die Brücke ist einfaches JavaScript und trägt keine Typen.
import { lookupSettingSchema, tools } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - ebenso.
import { flattenShapeSettings, lookupShapeSettings, settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";
// @ts-expect-error - ebenso.
import { creatableShapeKinds } from "../../scripts/layerling-mcp-tools.mjs";

const toolProperties = (name: string) => (tools as Array<{ name: string; description: string; inputSchema: { properties: Record<string, unknown> } }>).find((tool) => tool.name === name)!.inputSchema.properties;
const flatten = (tool: string, args: Record<string, unknown>, kind?: string) =>
  flattenShapeSettings(args, { schema: lookupSettingSchema, toolProperties: toolProperties(tool), kind });

describe("a settings block read back from read_scene goes back in (Antigravity, round 35, 7)", () => {
  it("takes sidesFollowSize in both tools, without pinning the side count drawn at this size", () => {
    for (const tool of ["layerling_create_shape", "layerling_update_object"]) {
      expect(flatten(tool, { id: "a", settings: { sides: 64, sidesFollowSize: true } }, "cylinder")).toEqual({ id: "a", sidesFollowSize: true });
    }
  });

  it("lets a sides given directly fix the count and win over the read-back marker", () => {
    expect(flatten("layerling_update_object", { id: "a", sides: 12, settings: { sides: 64, sidesFollowSize: true } }, "cylinder")).toEqual({ id: "a", sides: 12 });
  });

  it("keeps a fixed side count read back as fixed", () => {
    expect(flatten("layerling_update_object", { id: "a", settings: { sides: 6, sidesFollowSize: false } }, "cylinder")).toEqual({ id: "a", sides: 6, sidesFollowSize: false });
  });

  it("takes a washer size in update_object too, and lists it for tubes", () => {
    expect(flatten("layerling_update_object", { id: "t", settings: { washer: "M5", bevel: 2.35 } }, "tube")).toEqual({ id: "t", washer: "M5", bevel: 2.35 });
    expect(toolProperties("layerling_update_object").washer).toMatchObject({ type: "string" });
    expect((settingKinds as Record<string, string[]>).washer).toEqual(["tube"]);
    expect(lookupShapeSettings(lookupSettingSchema, creatableShapeKinds, ["tube"]).kinds.tube).toEqual(expect.arrayContaining(["washer", "sidesFollowSize", "sides"]));
  });
});

describe("tool descriptions (Antigravity, round 35, 30 and 38.3)", () => {
  const description = (name: string) => (tools as Array<{ name: string; description: string }>).find((tool) => tool.name === name)!.description;

  it("says intersect without overlap leaves the objects as they are", () => {
    expect(description("layerling_intersect_objects")).toContain("the objects stay as they are");
    expect(description("layerling_intersect_objects")).not.toContain("leaves nothing");
  });

  it("says read_scene in the History view describes the state shown", () => {
    expect(description("layerling_set_history_view")).toContain("`layerling_read_scene` describes the state shown");
  });
});

describe("flexi links (Antigravity, round 35, 24.1)", () => {
  it("leaves hidden bodies out and cuts holes padded, as the mould and the lid do", () => {
    const source = readFileSync("apps/web/src/lib/flexiJoints.ts", "utf8");
    expect(source).toContain("targets.filter((shape) => !shape.hidden)");
    expect(source).toContain("targetsToManifoldSolid(runtime, shown, created)");
    // The shared builder pads the holes, as for the mould and the lid (gp19-02).
    const booleans = readFileSync("apps/web/src/lib/editorBooleans.ts", "utf8");
    expect(booleans).toContain(".filter((shape) => shape.hole).map(paddedCutterShape)");
  });
});
