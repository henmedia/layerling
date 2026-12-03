import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-expect-error - die Brücke ist einfaches JavaScript und trägt keine Typen.
import { creatableShapeKinds, lookupSettingSchema, shapeSettingSchema, threadProfiles, threadSizeNames, tools } from "../../scripts/layerling-mcp-tools.mjs";
import { toolbarShapeAssets } from "@/lib/shapeCatalog";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { THREAD_SIZES } from "@/lib/threadGeometry";
import { THREAD_PROFILES } from "@/lib/threadProfiles";
import { HINGE_PIN_GRIP, LID_DEFAULTS, LID_THREAD_STANDARDS, LID_TYPES, hingePinGrip, lidNeckDiameter } from "@/lib/lidTool";

/*
 * Die Formenliste steht an zwei Stellen: im Katalog, aus dem das Formenmenü und
 * der Editor bauen, und im Schema der MCP-Brücke, das einem KI-Client sagt, was
 * er bestellen darf. Genau hier ist schon einmal etwas auseinandergelaufen -
 * `text` konnte der Editor längst, das Schema bot es nicht an, und gemerkt hat
 * es niemand. Diese Prüfung schlägt fehl, sobald es wieder passiert.
 */

type ToolDefinition = {
  name: string;
  description: string;
  inputSchema: { properties?: Record<string, unknown> };
};

const toolList = tools as ToolDefinition[];
const kinds = creatableShapeKinds as string[];
const lookup = lookupSettingSchema as Record<string, unknown>;
const settingKeys = Object.keys(shapeSettingSchema as Record<string, unknown>);

function toolByName(name: string) {
  const found = toolList.find((tool) => tool.name === name);
  if (!found) throw new Error(`Werkzeug fehlt: ${name}`);
  return found;
}

/** `cube` ist ein Quader mit gleichen Kanten, `sketch` eine ausgezogene Skizze, `roof` das Dach der Formenbibliothek (#1931). */
const KINDS_WITHOUT_A_TILE = ["cube", "sketch", "roof"];

describe("the shape kinds the MCP bridge offers", () => {
  it("offers every shape the catalogue has a tile for", () => {
    const catalogue = toolbarShapeAssets.map((asset) => asset.kind);
    const missing = catalogue.filter((kind) => !kinds.includes(kind));
    expect(missing).toEqual([]);
  });

  it("offers nothing the editor cannot build", () => {
    const catalogue = new Set<string>(toolbarShapeAssets.map((asset) => asset.kind));
    const unknown = kinds.filter((kind) => !catalogue.has(kind) && !KINDS_WITHOUT_A_TILE.includes(kind));
    expect(unknown).toEqual([]);
  });

  it("lists the kinds in the create tool's enum", () => {
    const schema = toolByName("layerling_create_shape").inputSchema.properties?.kind as { enum?: string[] };
    expect(schema?.enum).toEqual(kinds);
  });
});

describe("the settings both shape tools accept", () => {
  it("lets every setting that can be created be changed again", () => {
    const create = toolByName("layerling_create_shape").inputSchema.properties ?? {};
    const update = toolByName("layerling_update_object").inputSchema.properties ?? {};
    // Beide nehmen das settings-Objekt, und was darin stehen darf, laesst sich nachschlagen.
    expect(create.settings).toBeDefined();
    expect(update.settings).toBe(create.settings);
    expect(settingKeys.filter((key) => !(key in lookup))).toEqual([]);
  });

  it("accepts every setting it hands out", () => {
    // Was `layerling_read_scene` in `settings` meldet, muss `create_shape` und
    // `update_object` auch annehmen. Sonst liest ein Client einen Wert aus,
    // schickt ihn zurueck und nichts geschieht - so lag die Verjuengung eine
    // Weile da, und die Rundung eines Quaders stand in der Auskunft, obwohl sie
    // niemand setzen kann.
    const reported = [...MCP_SHAPE_SETTING_KEYS].sort();
    expect([...settingKeys].sort()).toEqual(reported);
  });

  it("describes every setting, because the description is all a client has to go on", () => {
    const undescribed = Object.entries(shapeSettingSchema as Record<string, { description?: string }>)
      .filter(([, value]) => !value.description?.trim())
      .map(([key]) => key);
    expect(undescribed).toEqual([]);
  });

  it("names the shape a setting belongs to", () => {
    // "Thread only", "Gear only", "Cylinder, cone, ..." - ohne diesen Hinweis
    // probiert ein Client die Feder am Quader aus.
    const vague = Object.entries(shapeSettingSchema as Record<string, { description?: string }>)
      .filter(([, value]) => !/(only|Cylinder|Sphere|Tube|Pyramid|Cone|Gear|Thread|Spring|Text)/i.test(value.description ?? ""))
      .map(([key]) => key);
    expect(vague).toEqual([]);
  });
});

describe("the thread sizes and profiles the MCP bridge offers", () => {
  it("offers exactly the editor's profiles", () => {
    expect(threadProfiles).toEqual([...THREAD_PROFILES]);
    const schema = shapeSettingSchema as Record<string, { enum?: string[] }>;
    expect(schema.threadProfile.enum).toEqual([...THREAD_PROFILES]);
  });

  it("offers exactly the sizes of the editor's size menu, by the same names", () => {
    expect(threadSizeNames).toEqual(THREAD_SIZES.map((size) => size.id));
  });

  it("takes threadSize in both shape tools", () => {
    for (const name of ["layerling_create_shape", "layerling_update_object"]) {
      const property = toolByName(name).inputSchema.properties?.threadSize as { enum?: string[]; description?: string };
      expect(property?.enum).toEqual(threadSizeNames);
      expect(property?.description).toMatch(/^Thread only/);
    }
  });
});

/*
 * Alles hier liegt im Kontext der KI und kostet ihre Nutzer Tokens: die Anleitung, sobald sie geladen wird, und die
 * Werkzeugbeschreibungen je nach Programm einzeln oder alle auf einmal. Die Anleitung war auf 183.000 Zeichen
 * gewachsen (gemessen rund 71.000 Tokens), weil jede neue Funktion ihren Absatz auch dort bekam. Einzelheiten
 * gehoeren zum Werkzeug; die Anleitung sagt, wie man vorgeht und welches Werkzeug wofuer da ist.
 * Reicht eine Grenze nicht mehr, erst kuerzen, dann bewusst anheben.
 */
describe("what the MCP bridge costs an AI", () => {
  const skill = readFileSync(".claude/skills/layerling-mcp-skill/SKILL.md", "utf8").replace(/\r\n/g, "\n");

  it("keeps the AI guide a short guide to the workflow", () => {
    expect(skill.length).toBeLessThan(26_000);
  });

  it("keeps the tool descriptions from growing unnoticed", () => {
    expect(JSON.stringify(toolList).length).toBeLessThan(575_000);
  });

  it("names every tool in the guide, so an AI finds the right one", () => {
    const missing = toolList
      .map((tool) => tool.name)
      .filter((name) => !skill.includes(`\`${name}\``) && !skill.includes(`\`${name.replace("layerling_", "")}\``));
    expect(missing).toEqual([]);
  });
});

describe("tool schemas every MCP client can load (#1285)", () => {
  // A list of types ("type": ["object", "string"]) is legal JSON Schema, but some clients drop the whole tool for it:
  // create_shape and update_object went missing that way. anyOf with one type per branch says the same.
  function typeLists(schema: unknown, path: string, found: string[]) {
    if (Array.isArray(schema)) {
      schema.forEach((entry, index) => typeLists(entry, `${path}[${index}]`, found));
      return;
    }
    if (!schema || typeof schema !== "object") return;
    const record = schema as Record<string, unknown>;
    if (Array.isArray(record.type)) found.push(path);
    for (const [key, value] of Object.entries(record)) {
      if (key !== "description") typeLists(value, `${path}.${key}`, found);
    }
  }

  it("gives every property a single type", () => {
    const found: string[] = [];
    for (const tool of toolList) typeLists(tool.inputSchema, tool.name, found);
    expect(found).toEqual([]);
  });

  it("still takes a vase as settings or as JSON text, and a trace as true or settings", () => {
    const vase = lookup.vase as { anyOf: { type: string }[] };
    expect(vase.anyOf.map((branch) => branch.type)).toEqual(["object", "string"]);
    const trace = toolByName("layerling_reference_image").inputSchema.properties?.trace as { anyOf: { type: string; properties?: Record<string, unknown> }[] };
    expect(trace.anyOf.map((branch) => branch.type)).toEqual(["object", "boolean"]);
    expect(Object.keys(trace.anyOf[0].properties ?? {})).toEqual(["part", "threshold", "height"]);
  });
});

describe("the lid tool the MCP bridge offers", () => {
  it("takes the lid's kinds and its screw lid's threads, the same lists as the editor's", () => {
    const properties = toolByName("layerling_make_lid").inputSchema.properties as Record<string, { enum?: string[] }>;
    expect(properties.type.enum).toEqual([...LID_TYPES]);
    expect(properties.threadStandard.enum).toEqual([...LID_THREAD_STANDARDS]);
  });

  it("takes every option the Lid panel has, the tether for a screw or bayonet cap among them", () => {
    const properties = toolByName("layerling_make_lid").inputSchema.properties ?? {};
    expect(Object.keys(LID_DEFAULTS).filter((key) => !(key in properties))).toEqual([]);
    expect(properties.tether).toMatchObject({ type: "boolean" });
    expect(properties.flushBase).toMatchObject({ type: "boolean" });
  });

  it("says how much room a filament pin has in the body's holes, and how to give it more (Discussion #2186)", () => {
    const description = (toolByName("layerling_make_lid").inputSchema.properties as Record<string, { description?: string }>).hingePinPlay.description ?? "";
    // The body's holes follow the play (half of it, at least HINGE_PIN_GRIP), so a client that finds the filament too
    // tight there has to know that raising the play is the way to open them.
    expect(description).toContain(`half of this play per side, at least ${HINGE_PIN_GRIP.toString()} mm`);
    const wider = (play: number) => Math.round(200 * (hingePinGrip({ hingePinPlay: play }) - hingePinGrip({ hingePinPlay: LID_DEFAULTS.hingePinPlay }))) / 100;
    expect(description).toContain(`0.3 makes them ${wider(0.3).toString()} mm wider across than the default, 0.4 makes them ${wider(0.4).toString()} mm wider`);
    expect(description).toContain(`Default ${LID_DEFAULTS.hingePinPlay.toString()}`);
  });

  it("can fit the body to a standard's neck first, as the panel's button does (issue #1482)", () => {
    const properties = toolByName("layerling_make_lid").inputSchema.properties as Record<string, { type?: string; description?: string }>;
    expect(properties.fitNeck).toMatchObject({ type: "boolean" });
    // The sizes it names are the ones the button makes.
    for (const standard of LID_THREAD_STANDARDS.filter((name) => name !== "own")) {
      expect(properties.fitNeck.description).toContain(`${standard} ${lidNeckDiameter(standard).toString()}`);
    }
  });
});
