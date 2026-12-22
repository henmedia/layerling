import { describe, expect, it } from "vitest";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";

function headShape(patch: Record<string, unknown> = {}) {
  const asset = shapeDefaultsAsset("head");
  if (!asset) throw new Error("missing head asset");
  return { ...makeShapeFromAsset(asset), ...patch };
}

describe("Audit gp30-08: headNeckStraight is included in SHAPE_DEFAULT_FIELDS", () => {
  it("keeps headNeckStraight: false as a shape default and round-trips it into a new head", () => {
    const entry = shapeDefaultsFromShape(headShape({ headNeckStraight: false }));
    expect(entry).toEqual({ headNeckStraight: false });

    const settings = normalizeWorkspaceSettings({ shapeCustomizations: { head: entry } });
    expect(settings.shapeCustomizations.head).toEqual({ headNeckStraight: false });

    const fresh = makeShapeFromAsset(shapeDefaultsAsset("head")!, undefined, settings.shapeCustomizations.head);
    expect(fresh.headNeckStraight).toBeUndefined();
  });

  it("does not store headNeckStraight when it matches the default straight neck", () => {
    expect(shapeDefaultsFromShape(headShape())).toBeNull();
    const withNeckOnly = shapeDefaultsFromShape(headShape({ headNeck: 0.5 }));
    expect(withNeckOnly).toEqual({ headNeck: 0.5 });
    expect(withNeckOnly).not.toHaveProperty("headNeckStraight");
  });
});
