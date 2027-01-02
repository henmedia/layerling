import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { LIGHT_LETTERS_DEFAULTS, lightLettersStart, type LightLettersSettings } from "@/lib/lightLetters";
import { lightLettersPlan } from "@/lib/lightLettersPlan";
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

describe("LED tube holder besideChannels mounting lugs", () => {
  it("keeps lug holes clear of close neighbouring letters for both screws and keyholes", () => {
    for (const mount of ["screws", "keyholes"] as const) {
      const plan = lightLettersPlan(runtime, set({ text: "OPEN", height: 100, mount }), null);
      expect(plan.problem).toBeNull();
      expect(plan.withoutMount).toEqual([]);
      const mounts = plan.picture.handles.filter((h) => h.kind === "mount");
      expect(mounts.length).toBeGreaterThanOrEqual(4);
      // Every lug stays outside neighbouring letters' regions.
      for (const h of mounts) {
        for (let other = 0; other < plan.picture.boxes.length; other += 1) {
          if (other === h.letter) continue;
          const b = plan.picture.boxes[other];
          const insideOther = h.x > b.minX + 1 && h.x < b.maxX - 1 && h.z > b.minZ + 1 && h.z < b.maxZ - 1;
          expect(insideOther, `${mount} handle on letter ${h.letter} inside letter ${other}`).toBe(false);
        }
      }
    }
  });

  it("handles large multi-letter signs with mount lugs cleanly", () => {
    const plan = lightLettersPlan(runtime, set({ text: "OPEN", height: 500, mount: "keyholes" }), null);
    expect(plan.problem).toBeNull();
    expect(plan.withoutMount).toEqual([]);
    expect(plan.picture.handles.filter((h) => h.kind === "mount")).toHaveLength(4);
  });
});
