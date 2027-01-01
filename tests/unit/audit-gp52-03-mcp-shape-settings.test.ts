import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import { checkShapeSettingWords, settingEnums, settingKinds } from "@/lib/mcpShapeSettingTable.mjs";
// @ts-expect-error - plain JS MCP schema
import { lookupSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";
import { BRICK_LEGACY_TYPES } from "@/lib/brick";
import type { WorkplaneShape } from "@/types/layerling";

const shape = (id: string, kind: WorkplaneShape["kind"], more: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind, color: "#cc8844", x: 0, z: 0, elevation: 0, width: 40, depth: 40, height: 20, size: 40, rotation: 0, ...more,
} as WorkplaneShape);

describe("audit gp52-03: AI bridge wrong-kind setting notes and unknown enum word errors", () => {
  it("keeps settingEnums in 1:1 lockstep with lookupSettingSchema", () => {
    const schema = lookupSettingSchema as Record<string, { enum?: (string | number)[] }>;
    const expected = Object.fromEntries(
      Object.entries(schema)
        .filter(([key, prop]) => Array.isArray(prop.enum) && key !== "threadSize" && key !== "washer")
        .map(([key, prop]) => [key, prop.enum]),
    );
    expect(settingEnums).toEqual(expected);
  });

  it("refuses unknown values of boreForm, pulleyGroove, and every other enum setting with the known values", () => {
    expect(() => checkShapeSettingWords({ boreForm: "hex" }))
      .toThrow('boreForm must be one of round, d, doubleD, spline, keyway, not "hex". Nothing was changed.');
    expect(() => checkShapeSettingWords({ pulleyGroove: "htd2" }))
      .toThrow('pulleyGroove must be one of gt2, htd3, htd5, htd8, t5, at5, v, round, not "htd2". Nothing was changed.');
    expect(() => checkShapeSettingWords({ gearProfile: "square" }))
      .toThrow('gearProfile must be one of involute, round, simple, not "square". Nothing was changed.');
    expect(() => checkShapeSettingWords({ vesaSpacing: 200 }))
      .toThrow("vesaSpacing must be one of 75, 100, not 200. Nothing was changed.");
  });

  it("continues to accept every value that worked in 1.220.0", () => {
    for (const [key, allowed] of Object.entries(settingEnums)) {
      for (const value of allowed) {
        expect(() => checkShapeSettingWords({ [key]: value })).not.toThrow();
      }
    }
    expect(() => checkShapeSettingWords({
      boreForm: " DoubleD ",
      pulleyGroove: "GT2",
      ratchetDirection: "counterclockwise",
      vesaSpacing: "100",
      pulleyBearingCount: "2",
      gearProfile: "",
      eggParts: null,
      hingeStyle: undefined,
    })).not.toThrow();
    for (const legacy of BRICK_LEGACY_TYPES) {
      expect(() => checkShapeSettingWords({ brickType: legacy })).not.toThrow();
    }
  });

  it("notes settings belonging to another shape kind on create_shape and update_object, driven by settingKinds", () => {
    const box = shape("b1", "box");
    const gear = shape("g1", "gear");
    const ring = shape("r1", "ring");

    expect(idleSettingNote("create_shape", { teeth: 20 }, { object: { id: "b1", kind: "box" } }, [box]))
      .toBe("teeth had no effect: it belongs to gear, hirth, pulley, not box.");
    expect(idleSettingNote("update_object", { pulleyGroove: "v" }, { object: { id: "g1", kind: "gear" } }, [gear]))
      .toBe("pulleyGroove had no effect: it belongs to pulley, not gear.");
    expect(idleSettingNote("create_shape", { teeth: 20, pulleyGroove: "v" }, { object: { id: "b1", kind: "box" } }, [box]))
      .toBe("teeth, pulleyGroove had no effect: they do not apply to box.");

    // Valid settings for the kind produce no note (including ring mapped to tube).
    expect(idleSettingNote("create_shape", { teeth: 20, boreForm: "d" }, { object: { id: "g1", kind: "gear" } }, [gear])).toBeNull();
    expect(idleSettingNote("update_object", { bevel: 3, bellEnd: "start" }, { object: { id: "r1", kind: "ring" } }, [ring])).toBeNull();
    // Driven by settingKinds table, not a hand-kept subset:
    expect(Object.keys(settingKinds).length).toBeGreaterThan(600);
  });

  it("wires checkShapeSettingWords into both create_shape and update_object in LayerlingEditor.tsx", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor.match(/checkShapeSettingWords\(params\)/g)?.length).toBeGreaterThanOrEqual(2);
  });
});
