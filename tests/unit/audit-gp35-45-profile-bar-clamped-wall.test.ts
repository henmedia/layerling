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

const made = (kind: "profileBar" | "box", more: Partial<WorkplaneShape>) =>
  ({ ...makeShapeFromAsset(shapeDefaultsAsset(kind)!), z: 0, elevation: 0, ...more }) as WorkplaneShape;

const stretched = (part: Partial<WorkplaneShape>, [x, y]: readonly [number, number]) => {
  const child = made("profileBar", { id: "bar", x: 0, width: 40, height: 40, depth: 60, size: 60, ...part });
  const box = made("box", { id: "box", x: (part.width ?? 40) + 20, width: 20, depth: 60, height: part.height ?? 40, size: 60 });
  const whole = groupedShape([child, box])!;
  const group = { ...whole, width: shapeWidth(whole) * x, height: whole.height * y } as WorkplaneShape;
  return { opens: groupOpensAsDrawn(group), off: Math.abs(volume(restoreGroupedChildren(group)[0]) / (volume(child) * x * y) - 1) };
};

/*
 * Audit gp35-45 (follow-up of gp35-02 finding 2): a wide or tall thin-walled profile bar shrunk so a wall clamps at
 * MIN_PROFILE_BAR_WALL (0.4 mm) had the clamped delta hidden inside the larger axis's tolerance (1e-3 * max(width, height)),
 * so groupOpensAsDrawn opened it into a thicker bar instead of keeping the stretched body.
 */
describe("audit gp35-45: stretched group with a thin-walled profile bar", () => {
  it.each<[string, Partial<WorkplaneShape>, [number, number]]>([
    ["I wide/low, flange clamped", { profileBarType: "i", width: 54.4, height: 10.08, profileBarWeb: 1.11, profileBarFlange: 0.41, profileBarRadius: 0 }, [3.03, 0.82]],
    ["L narrow/tall, web clamped", { profileBarType: "l", width: 17.17, height: 68.36, profileBarWeb: 0.41, profileBarFlange: 1.2, profileBarRadius: 0 }, [0.82, 2.5]],
    ["I large square, thin flange clamped", { profileBarType: "i", width: 100, height: 100, profileBarWeb: 0.5, profileBarFlange: 0.41, profileBarRadius: 0 }, [1, 0.8]],
    ["U wide, thin web clamped", { profileBarType: "u", width: 80, height: 12, profileBarWeb: 0.42, profileBarFlange: 1.5, profileBarRadius: 0 }, [2.5, 0.75]],
  ])("%s: stays closed when a wall clamps", (_, part, scale) => {
    const { opens, off } = stretched(part, scale);
    expect(off).toBeGreaterThan(0.03);
    expect(opens).toBe(false);
  });

  it.each<[string, Partial<WorkplaneShape>, [number, number]]>([
    ["I wide/low, unclamped stretch", { profileBarType: "i", width: 54.4, height: 10.08, profileBarWeb: 2, profileBarFlange: 1.5, profileBarRadius: 0 }, [3.03, 0.82]],
    ["L narrow/tall, unclamped stretch", { profileBarType: "l", width: 17.17, height: 68.36, profileBarWeb: 2, profileBarFlange: 2, profileBarRadius: 0 }, [0.82, 2.5]],
    ["U wide, unclamped stretch", { profileBarType: "u", width: 80, height: 12, profileBarWeb: 2, profileBarFlange: 2, profileBarRadius: 1 }, [2.5, 0.75]],
  ])("%s: still opens when walls do not clamp", (_, part, scale) => {
    const { opens, off } = stretched(part, scale);
    expect(off).toBeLessThan(0.004);
    expect(opens).toBe(true);
  });
});
