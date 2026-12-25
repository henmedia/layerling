import { describe, expect, it } from "vitest";
import { groupedShape, groupOpensAsDrawn, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { PROFILE_BAR_TYPES, profileBarStartFields, profileBarStartSize } from "@/lib/profileBar";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { normalizeWorkspaceSettings, type ShapeCustomization } from "@/lib/workplaneSettings";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/* The profile bar (Discussion #3039) saved as default and in a resized group: Antigravity's second round, gap 2. */

/** What its mesh encloses. */
const volume = (shape: WorkplaneShape) => {
  const { vertices, faces } = meshForShape(shape);
  return Math.abs(faces.reduce((sum, [a, b, c]) => {
    const [p, q, r] = [vertices[a], vertices[b], vertices[c]];
    return sum + (p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
  }, 0));
};

const FIELDS = ["profileBarType", "width", "height", "profileBarWeb", "profileBarFlange", "profileBarRadius", "profileBarSlot", "profileBarBore"] as const;
const asset = shapeDefaultsAsset("profileBar")!;
const bar = (more: Partial<WorkplaneShape>) => {
  const type = more.profileBarType ?? "i";
  const { width, height } = { ...profileBarStartSize({ ...more, profileBarType: type }), ...more };
  return { ...makeShapeFromAsset(asset), ...profileBarStartFields(type, width, height), width, height, ...more } as WorkplaneShape;
};
const saved = (shape: WorkplaneShape) => {
  const entry = shapeDefaultsFromShape(shape);
  const read = entry ? normalizeWorkspaceSettings({ shapeCustomizations: { profileBar: entry } }).shapeCustomizations.profileBar : {};
  return makeShapeFromAsset(asset, undefined, read as ShapeCustomization);
};
const measures = (shape: WorkplaneShape) => FIELDS.map((key) => (typeof shape[key] === "number" ? Number((shape[key] as number).toFixed(6)) : shape[key]));

describe("a profile bar saved as default starts as it was saved", () => {
  const sizes = [[20, 20], [30, 30], [40, 40], [25, 25], [40, 20], [20, 40], [35, 7.5], [35, 15]] as const;
  it.each(PROFILE_BAR_TYPES.flatMap((type) => sizes.map(([width, height]) => [type, width, height] as const)))("%s %d x %d", (type, width, height) => {
    const plain = bar({ profileBarType: type, width, height });
    expect(measures(saved(plain))).toEqual(measures(plain));
    // What an I beam starts with, on every type.
    const same = { ...plain, profileBarWeb: 3, profileBarFlange: 3, profileBarRadius: 2 };
    expect(measures(saved(same))).toEqual(measures(same));
    const own = { ...plain, profileBarWeb: 1.1, profileBarFlange: 1.3, profileBarRadius: 0.4 };
    expect(measures(saved(own))).toEqual(measures(own));
  });

  it("saves only what differs from a new bar of its type and size", () => {
    expect(shapeDefaultsFromShape(bar({ profileBarType: "slotted", width: 40, height: 40 }))).toEqual({ profileBarType: "slotted", width: 40, height: 40 });
    expect(shapeDefaultsFromShape(bar({}))).toBeNull();
  });
});

describe("a resized group with a profile bar opens into its parts only where they are what it is drawn as", () => {
  const box = { ...makeShapeFromAsset(shapeDefaultsAsset("box")!), id: "box", x: 40, z: 0, elevation: 0, width: 20, depth: 60, height: 20, size: 60 } as WorkplaneShape;
  const opens = (part: Partial<WorkplaneShape>, scale: [number, number, number]) => {
    const child = { ...bar(part), id: "bar", x: 0, z: 0, elevation: 0, depth: 60, size: 60 } as WorkplaneShape;
    const whole = groupedShape([child, box], [child.id, box.id])!;
    const group = { ...whole, width: shapeWidth(whole) * scale[0], height: whole.height * scale[1], depth: shapeDepth(whole) * scale[2] } as WorkplaneShape;
    expect(restoreGroupedChildren(group)[0].width).toBeCloseTo(child.width * scale[0], 3);
    // The edge tool, Hollow and grouping again build on the opened parts: how much of the bar they have against what is drawn.
    const share = volume(restoreGroupedChildren(group)[0]) / (volume(child) * scale[0] * scale[1] * scale[2]);
    return { opens: groupOpensAsDrawn(group), sameBody: Math.abs(share - 1) < 0.004 };
  };
  const clear = { hole: true, profileBarClearance: 1 };

  it.each<[string, Partial<WorkplaneShape>, [number, number, number], boolean]>([
    ["slotted, wider: bore and slots are drawn oval and unlike", { profileBarType: "slotted" }, [2, 1, 1], false],
    ["slotted, higher", { profileBarType: "slotted" }, [1, 2, 1], false],
    ["slotted, longer", { profileBarType: "slotted" }, [1, 1, 2], true],
    ["slotted, smaller all round: its chambers keep their share", { profileBarType: "slotted", width: 30, height: 30 }, [0.5, 0.5, 0.5], true],
    // A 40 mm profile has narrower chambers for its size than one of 20.
    ["slotted, 20 made 40 all round", { profileBarType: "slotted" }, [2, 2, 2], false],
    ["an I beam all round", {}, [2, 2, 2], true],
    ["an I beam, wider: its walls go along, its roundings stay round", {}, [2, 1, 1], true],
    ["a U channel, higher", { profileBarType: "u" }, [1, 2, 1], true],
    ["an omega all round", { profileBarType: "omega" }, [2, 2, 2], true],
    // One web thickness for the crown and the two sides: made wider only, they are drawn unlike.
    ["an omega, wider", { profileBarType: "omega" }, [2, 1, 1], false],
    ["an omega, longer", { profileBarType: "omega" }, [1, 1, 2], true],
    ["a hole all round: the drawn clearance grew too", clear, [2, 2, 2], false],
    ["a slotted hole all round", { ...clear, profileBarType: "slotted", width: 30, height: 30 }, [0.5, 0.5, 0.5], false],
    ["a hole, longer", clear, [1, 1, 2], true],
    ["a hole without clearance all round", { hole: true, profileBarClearance: 0 }, [2, 2, 2], true],
  ])("%s", (_, part, scale, expected) => {
    expect(opens(part, scale)).toEqual({ opens: expected, sameBody: expected });
  });
});
