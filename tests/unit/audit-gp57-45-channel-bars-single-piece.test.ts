import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { LIGHT_LETTERS_DEFAULTS, lightLettersStart, normalizeLightOutline, type LightLettersSettings } from "@/lib/lightLetters";
import { lightLettersPlan } from "@/lib/lightLettersPlan";
import { lightStackMesh } from "@/lib/lightLettersStack";
import { loadTextFonts } from "@/lib/textFonts";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  await loadTextFonts();
}, 60_000);

const set = (patch: Partial<LightLettersSettings>): LightLettersSettings => ({
  ...LIGHT_LETTERS_DEFAULTS,
  ...lightLettersStart("channel"),
  ...patch,
});

function pieceCountOf(layers: ReturnType<typeof lightLettersPlan>["parts"][number]["layers"]) {
  const stack = lightStackMesh(runtime, layers);
  expect(stack).not.toBeNull();
  const mesh = new runtime.Mesh({
    numProp: 3,
    vertProperties: stack!.positions,
    triVerts: Uint32Array.from({ length: stack!.positions.length / 3 }, (_, i) => i),
  });
  mesh.merge();
  const solid = new runtime.Manifold(mesh);
  expect(solid.status()).toBe("NoError");
  const pieces = solid.decompose();
  const count = pieces.length;
  pieces.forEach((p) => p.delete());
  solid.delete();
  return count;
}

describe("LED tube holder channelFloor bars keeps a single connected body", () => {
  it("leaves no detached floor bar islands where wide channels merge (Arabic outline)", () => {
    const plan = lightLettersPlan(
      runtime,
      set({
        text: "نور",
        font: "Multilanguage",
        spacing: 19,
        align: "right",
        height: 168,
        wall: 1.4,
        back: 2.5,
        clearance: 0.6,
        grip: 0.35,
        tube: 22,
        tubeHeight: 36.5,
        proud: 27.5,
        bend: 65,
        way: "outline",
        corners: "cut",
        endRoom: 12.5,
        cutStep: 10,
        channelFloor: "bars",
        cable: "none",
        base: "letters",
      }),
      null,
    );
    expect(plan.problem).toBeNull();
    for (const part of plan.parts) {
      expect(pieceCountOf(part.layers), part.label).toBe(1);
    }
  });

  it("leaves no detached floor bar islands across close parallel lines", () => {
    const outline = normalizeLightOutline({
      rings: [],
      lines: [
        [[0, 0], [120, 0]],
        [[0, 14], [120, 14]],
        [[0, 28], [120, 28]],
      ],
    })!;
    const plan = lightLettersPlan(
      runtime,
      set({
        source: "outline",
        way: "outline",
        height: 120,
        tube: 18,
        tubeHeight: 28,
        proud: 18,
        wall: 1.6,
        back: 2,
        clearance: 0.4,
        grip: 0.2,
        channelFloor: "bars",
        cable: "none",
        base: "letters",
      }),
      outline,
    );
    expect(plan.problem).toBeNull();
    for (const part of plan.parts) {
      expect(pieceCountOf(part.layers), part.label).toBe(1);
    }
  });
});
