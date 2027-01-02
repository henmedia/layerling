import manifoldModule, { type CrossSection, type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { LIGHT_LETTERS_DEFAULTS, lightLettersStart, type LightLettersSettings, type LightRing } from "@/lib/lightLetters";
import { lightFloor, lightLettersPlan, type LightPart } from "@/lib/lightLettersPlan";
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

function slicePart(part: LightPart, level: number): CrossSection {
  const mk = (rings: LightRing[]) =>
    new runtime.CrossSection((rings.length ? rings : [[[0, 0], [0, 0], [0, 0]]]) as [number, number][][], "EvenOdd");
  let area = mk([]);
  for (const layer of part.layers) {
    if (layer.turned || level <= layer.from || level >= layer.to) continue;
    const sec = mk(layer.rings);
    const next = layer.op === "add" ? area.add(sec) : area.subtract(sec);
    area.delete();
    sec.delete();
    area = next;
  }
  return area;
}

function expectMountHolesClearThrough(settings: LightLettersSettings) {
  const plan = lightLettersPlan(runtime, settings, null);
  expect(plan.problem).toBeNull();
  const mountHandles = plan.picture.handles.filter((h) => h.kind === "mount");
  expect(mountHandles.length).toBeGreaterThan(0);
  const floor = lightFloor(settings);
  const depth = floor + settings.tubeHeight - settings.proud;
  const maxCheckY = Math.min(depth, Math.max(floor, 3, settings.base === "bar" ? settings.baseThickness : 0, settings.stand !== "none" ? depth : 0)) - 0.1;

  for (const part of plan.parts.filter((p) => p.role === "channel")) {
    for (const y of [0.2, maxCheckY]) {
      const sl = slicePart(part, y);
      for (const mh of mountHandles) {
        if (part.letter >= 0 && mh.letter !== part.letter) continue;
        const probe = new runtime.CrossSection(
          [[[mh.x - 0.2, mh.z - 0.2], [mh.x + 0.2, mh.z - 0.2], [mh.x + 0.2, mh.z + 0.2], [mh.x - 0.2, mh.z + 0.2]]],
          "Positive",
        );
        const blocked = sl.intersect(probe).area();
        probe.delete();
        expect(blocked, `mount hole (${mh.x.toFixed(1)}, ${mh.z.toFixed(1)}) blocked at y=${y.toFixed(2)}`).toBeLessThan(0.01);
      }
      sl.delete();
    }
  }
}

describe("LED tube holder lug mount holes stay open through bar base and stand feet", () => {
  it("cuts lug keyholes all the way through a bar thicker than the floor", () => {
    expectMountHolesClearThrough(
      set({
        text: "A!\nB?",
        font: "Serif",
        spacing: -14,
        align: "right",
        height: 145,
        wall: 2.9,
        back: 5.5,
        clearance: 0.8,
        grip: 0.2,
        tube: 9,
        tubeHeight: 17.5,
        proud: 5.5,
        bend: 22,
        way: "outline",
        base: "bar",
        baseThickness: 9.5,
        barWidth: 33,
        mount: "keyholes",
        screw: 6.5,
      }),
    );
  });

  it("cuts lug screw holes all the way through a bar and stand feet", () => {
    expectMountHolesClearThrough(
      set({
        text: "HI",
        font: "Multilanguage",
        spacing: -13,
        height: 183,
        wall: 1.1,
        back: 1,
        clearance: 0.45,
        grip: 0,
        tube: 5,
        tubeHeight: 9,
        proud: 2.5,
        bend: 36,
        corners: "cut",
        base: "bar",
        baseThickness: 4,
        barWidth: 10,
        mount: "screws",
        screw: 3.5,
        stand: "linked",
        standHeight: 27,
        standDepth: 24,
      }),
    );
  });
});
