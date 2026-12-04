import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { exportColorOrder } from "@/lib/editorBooleans";
import { colorDifference, exportColorScope, exportColorsAnswer, mergedColorTarget, shapesWithColorReplaced, similarColorPairs } from "@/lib/exportColors";
import { exportMeshesTo3mf } from "@/lib/threemfExport";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id: string, color: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind: "box", color, x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 2, rotation: 0, ...extra,
});
const stroke = (color?: string) => ({ mode: "circle" as const, color, size: [10, 2, 10] as [number, number, number], point: [0, 2, 0] as [number, number, number], normal: [0, 1, 0] as [number, number, number], diameter: 3 });

// HL ModTech's keychain (28.11.2026): five colours, two of them yellows a slicer still keeps apart.
describe("the colours of a 3MF as the slicer's filaments", () => {
  const design = [
    box("base", "#ffffff", { paint: [stroke("#ffc800"), stroke("#014d00"), stroke()] }),
    box("lines", "#0008ff", { paint: [stroke("#014d00")] }),
    box("stream", "#ffdd00"),
    box("hole", "#ff0000", { hole: true }),
    box("hidden", "#00ffff", { hidden: true }),
  ];

  it("lists them body by body, each with its paint, holes and hidden bodies left out", () => {
    expect(exportColorOrder(design)).toEqual(["#FFFFFF", "#FFC800", "#014D00", "#0008FF", "#FFDD00"]);
  });

  it("points out the two yellows, and no pair that only shares a hue", () => {
    expect(colorDifference("#FFC800", "#FFDD00")).toBeLessThan(15);
    expect(similarColorPairs(exportColorOrder(design))).toEqual([["#FFC800", "#FFDD00"]]);
    expect(similarColorPairs(["#014D00", "#00A000", "#0008FF", "#2040FF"])).toEqual([]);
    expect(exportColorsAnswer(["#FFFFFF", "#0008FF"])).toEqual({ colors: ["#FFFFFF", "#0008FF"] });
  });

  it("makes the two one: the colour more bodies and strokes carry, paint and group parts too", () => {
    const grouped = [...design, box("group", "#00ff00", { kind: "group", groupedShapes: [box("part", "#ffdd00")] })];
    const { from, to } = mergedColorTarget(grouped, "#FFC800", "#FFDD00");
    expect({ from, to }).toEqual({ from: "#FFC800", to: "#FFDD00" });
    const merged = shapesWithColorReplaced(grouped, from, to);
    // The group shows its part's colour, so its own green does not go into the file.
    expect(exportColorOrder(merged)).toEqual(["#FFFFFF", "#FFDD00", "#014D00", "#0008FF"]);
    expect(merged[5].groupedShapes![0]).toBe(grouped[5].groupedShapes![0]);
    expect(merged[0].paint![0].color).toBe("#FFDD00");
    expect(merged[0].paint![2].color).toBeUndefined();
    // What does not carry the colour keeps its object.
    expect(merged[1]).toBe(grouped[1]);
  });

  it("changes only the bodies the export takes, none locked or hidden", () => {
    const shapes = [box("a", "#ffdd00"), box("b", "#ffdd00"), box("locked", "#ffdd00", { locked: true }), box("hidden", "#ffdd00", { hidden: true })];
    const scope = exportColorScope([shapes[0], shapes[2], shapes[3]]);
    const changed = shapesWithColorReplaced(shapes, "#FFDD00", "#FFC800", scope);
    expect(changed.map((shape) => shape.color)).toEqual(["#FFC800", "#ffdd00", "#ffdd00", "#ffdd00"]);
    expect(changed[1]).toBe(shapes[1]);
  });

  it("merges into a colour only locked bodies carry, never away from it (Antigravity, 04.12.2026)", () => {
    const shapes = [box("locked1", "#FFDD00", { locked: true }), box("locked2", "#FFDD00", { locked: true }), box("free", "#FFC800")];
    const scope = exportColorScope(shapes);
    for (const [a, b] of [["#FFDD00", "#FFC800"], ["#FFC800", "#FFDD00"]]) {
      const { from, to } = mergedColorTarget(shapes, a, b, shapes.filter(scope));
      expect({ from, to }).toEqual({ from: "#FFC800", to: "#FFDD00" });
      const next = shapesWithColorReplaced(shapes, from, to, scope);
      expect(next.map((shape) => shape.color)).toEqual(["#FFDD00", "#FFDD00", "#FFDD00"]);
      expect(next[0]).toBe(shapes[0]);
    }
    // One locked body beside free ones of the same colour still holds it: the other colour becomes it.
    const mixed = [box("locked", "#FFDD00", { locked: true }), box("free-y", "#FFDD00"), box("o1", "#FFC800"), box("o2", "#FFC800"), box("o3", "#FFC800")];
    const mixedScope = exportColorScope(mixed);
    expect(mergedColorTarget(mixed, "#FFDD00", "#FFC800", mixed.filter(mixedScope))).toEqual({ from: "#FFC800", to: "#FFDD00" });
    // A hidden body brings no colour into the file and is not counted.
    const hiddenMany = [box("h1", "#FFDD00", { hidden: true }), box("h2", "#FFDD00", { hidden: true }), box("v", "#FFC800")];
    expect(mergedColorTarget(hiddenMany, "#FFDD00", "#FFC800")).toEqual({ from: "#FFDD00", to: "#FFC800" });
    // A free hole or reference image of the locked colour brings nothing into the file: the locked body still holds it,
    // and neither is recoloured (Antigravity round 2, 04.12.2026).
    for (const extra of [{ hole: true }, { imagePlate: true }] as Partial<WorkplaneShape>[]) {
      const withExtra = [box("locked", "#FFDD00", { locked: true }), box("extra", "#FFDD00", extra), box("o1", "#FFC800"), box("o2", "#FFC800")];
      const extraScope = exportColorScope(withExtra);
      const target = mergedColorTarget(withExtra, "#FFDD00", "#FFC800", withExtra.filter(extraScope));
      expect(target).toEqual({ from: "#FFC800", to: "#FFDD00" });
      expect(shapesWithColorReplaced(withExtra, "#FFDD00", "#FFC800", extraScope)[1]).toBe(withExtra[1]);
    }
    // Both changeable: the one more bodies carry stays, as before.
    const open = shapes.map((shape) => ({ ...shape, locked: undefined }));
    expect(mergedColorTarget(open, "#FFC800", "#FFDD00", open)).toEqual({ from: "#FFC800", to: "#FFDD00" });
  });

  it("counts and changes group colours as the file takes them (Antigravity round 3, 04.12.2026)", () => {
    // A locked white group in one colour hides its part's yellow: only the locked orange holds, the yellows become it.
    const single = (id: string, extra: Partial<WorkplaneShape> = {}) => box(id, "#FFFFFF", { kind: "group", multicolor: false, groupedShapes: [box(`${id}-part`, "#FFDD00")], ...extra });
    const lockedGroup = [box("locked-o", "#FFC800", { locked: true }), single("white", { locked: true }), box("y1", "#FFDD00"), box("y2", "#FFDD00")];
    const lockedScope = exportColorScope(lockedGroup);
    expect(mergedColorTarget(lockedGroup, "#FFC800", "#FFDD00", lockedGroup.filter(lockedScope))).toEqual({ from: "#FFDD00", to: "#FFC800" });
    // Unlocked: the hidden part colours do not tip the count either.
    const counted = [single("white"), box("y", "#FFDD00"), box("o1", "#FFC800"), box("o2", "#FFC800"), box("o3", "#FFC800")];
    expect(mergedColorTarget(counted, "#FFDD00", "#FFC800")).toEqual({ from: "#FFDD00", to: "#FFC800" });
    // Replacing a colour leaves what the file does not take: a single-colour group's part, a bundle's unused own colour,
    // a hidden part and a hole in a bundle.
    const bundle = (id: string, parts: WorkplaneShape[], color = "#FFFFFF") => box(id, color, { kind: "group", groupOperation: "bundle", groupedShapes: parts });
    const untouched = [
      box("locked-y", "#FFDD00", { locked: true }),
      single("white"),
      bundle("unused", [box("u-part", "#FFFFFF")], "#FFDD00"),
      bundle("inner", [box("i-hidden", "#FFDD00", { hidden: true }), box("i-hole", "#FFDD00", { hole: true }), box("i-part", "#0008FF")]),
    ];
    const replaced = shapesWithColorReplaced(untouched, "#FFDD00", "#FFC800", exportColorScope(untouched));
    replaced.forEach((shape, index) => expect(shape).toBe(untouched[index]));
    // A bundle part that the file takes changes, and the bundle's own colour of the same yellow goes along with it.
    const shown = [bundle("shown", [box("s-part", "#FFDD00")], "#FFDD00")];
    const [changed] = shapesWithColorReplaced(shown, "#FFDD00", "#FFC800", exportColorScope(shown));
    expect(changed.groupedShapes![0].color).toBe("#FFC800");
    expect(changed.color).toBe("#FFC800");
  });

  it("writes the colours into the file in that order", () => {
    const triangle = { vertices: [[0, 0, 0], [1, 0, 0], [0, 0, 1]] as [number, number, number][], faces: [[0, 1, 2]] as [number, number, number][] };
    const meshes = [
      { ...triangle, name: "lines", color: "#0008ff" },
      { ...triangle, name: "base", color: "#ffffff" },
    ];
    const read = (order?: string[]) => {
      const model = strFromU8(unzipSync(exportMeshesTo3mf(meshes, { colorOrder: order }))["3D/3dmodel.model"]);
      return [...model.matchAll(/<base name="[^"]*" displaycolor="(#[0-9A-F]{6})"/g)].map((match) => match[1]);
    };
    expect(read()).toEqual(["#0008FF", "#FFFFFF"]);
    expect(read(["#FFFFFF", "#FFC800", "#0008FF"])).toEqual(["#FFFFFF", "#0008FF"]);
  });
});
