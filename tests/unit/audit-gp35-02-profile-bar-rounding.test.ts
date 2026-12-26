import { describe, expect, it } from "vitest";
import { groupedShape, groupOpensAsDrawn, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const volume = (shape: WorkplaneShape) => {
  const { vertices, faces } = meshForShape(shape);
  return Math.abs(faces.reduce((sum, [a, b, c]) => {
    const [p, q, r] = [vertices[a], vertices[b], vertices[c]];
    return sum + (p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
  }, 0));
};
const made = (kind: "profileBar" | "box", more: Partial<WorkplaneShape>) => ({ ...makeShapeFromAsset(shapeDefaultsAsset(kind)!), z: 0, elevation: 0, ...more }) as WorkplaneShape;

/*
 * A resized group goes to STEP and to the edge tool as its opened parts where those are the drawn body. An inner corner
 * stays round there, with a radius between the two stretches - but where the bar is too narrow for that radius it came out
 * smaller, and up to a quarter of the bar was missing in the file.
 */
describe("a stretched group with a profile bar opens only where its large roundings come along", () => {
  const stretched = (part: Partial<WorkplaneShape>, [x, y]: readonly [number, number]) => {
    const child = made("profileBar", { id: "bar", x: 0, width: 40, height: 40, depth: 60, size: 60, ...part });
    const box = made("box", { id: "box", x: 60, width: 20, depth: 60, height: 40, size: 60 });
    const whole = groupedShape([child, box])!;
    const group = { ...whole, width: shapeWidth(whole) * x, height: whole.height * y } as WorkplaneShape;
    return { opens: groupOpensAsDrawn(group), off: Math.abs(volume(restoreGroupedChildren(group)[0]) / (volume(child) * x * y) - 1) };
  };

  it.each<[string, Partial<WorkplaneShape>, [number, number]]>([
    ["I, higher", { profileBarType: "i", profileBarRadius: 16 }, [1, 2.2]],
    ["I, wider", { profileBarType: "i", profileBarRadius: 16 }, [2.5, 1]],
    ["U, higher", { profileBarType: "u", profileBarRadius: 16 }, [1, 2]],
    ["Z, higher", { profileBarType: "z", profileBarRadius: 18 }, [1, 2]],
  ])("%s: stays as it is drawn", (_, part, scale) => {
    const { opens, off } = stretched(part, scale);
    expect(off).toBeGreaterThan(0.02);
    expect(opens).toBe(false);
  });

  // 40 mm wide with a 3 mm web an I takes 17 - 0.05 mm at most: scaled all round, the 0.05 does not shrink along.
  it.each<[string, Partial<WorkplaneShape>, [number, number]]>([
    ["I, the usual radius", { profileBarType: "i" }, [1, 2.2]],
    ["Z, the usual radius", { profileBarType: "z" }, [2, 1]],
    ["I, the largest radius, smaller all round", { profileBarType: "i", profileBarRadius: 99 }, [0.5, 0.5]],
    ["I, the largest radius, larger all round", { profileBarType: "i", profileBarRadius: 99 }, [3, 3]],
  ])("%s: opens as before", (_, part, scale) => {
    const { opens, off } = stretched(part, scale);
    expect(off).toBeLessThan(0.004);
    expect(opens).toBe(true);
  });
});
