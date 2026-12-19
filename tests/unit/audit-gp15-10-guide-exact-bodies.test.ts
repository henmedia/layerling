import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import type { WorkplaneShape } from "@/types/layerling";

const GUIDE_ROOT = path.resolve(__dirname, "../../docs/guide");

function chapter3Files() {
  return fs
    .readdirSync(GUIDE_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const dir = path.join(GUIDE_ROOT, entry.name);
      const file = fs.readdirSync(dir).find((name) => /^03-.*\.md$/.test(name));
      return file ? { lang: entry.name, file: path.join(dir, file) } : null;
    })
    .filter((item): item is { lang: string; file: string } => item !== null)
    .sort((a, b) => a.lang.localeCompare(b.lang));
}

function minimalShape(kind: "patties" | "pictureFrame", extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: `test-${kind}`,
    kind,
    name: kind,
    color: "#cccccc",
    mode: "solid",
    x: 0,
    z: 0,
    elevation: 0,
    width: 100,
    depth: 100,
    height: 10,
    ...extra,
  };
}

describe("audit gp15-10: Patties and Picture frame exact-body claims in all 27 guide languages", () => {
  it("builds exact body specs for default patties and plain-edge picture frame, while patterned frame edge stays mesh", () => {
    const patties = minimalShape("patties", { height: 2 });
    expect(cadModifierEnclosureForShape(patties)?.kind).toBe("patties");

    const frame = minimalShape("pictureFrame", { width: 170, depth: 220, height: 16 });
    expect(cadModifierEnclosureForShape(frame)?.kind).toBe("pictureFrame");

    const patternedFrame = minimalShape("pictureFrame", {
      width: 170,
      depth: 220,
      height: 16,
      pictureFrame: { edge: "waves" },
    });
    expect(cadModifierEnclosureForShape(patternedFrame)).toBeNull();
  });

  it("does not claim in any of the 27 languages that patties or picture frames are left out of STEP", () => {
    const files = chapter3Files();
    expect(files).toHaveLength(27);
    const outdatedPattern = /(leaves it out|lässt (sie|ihn) aus|la laisse de côté|le laisse de côté|springer den over|export do STEP (ji|ho) vynechá|deja fuera|jättää sen pois|משמיט אות[וה]|kihagyja|la tralascia|省かれます|포함되지 않습니다|mengabaikannya|utelater den|laat hem weg|ją pomija|deixa de fora|omite-a|o omite|пропускает|izpusti|hoppar över den|จะไม่รวม|dışarıda bırakır|会略过它|會略過它|فيتركه)/u;
    for (const { lang, file } of files) {
      const text = fs.readFileSync(file, "utf8");
      const badLines = text
        .split(/\r?\n/)
        .filter((line) => line.includes("STEP") && (line.includes("STL") || line.includes("3MF")) && outdatedPattern.test(line));
      expect(badLines, `${lang} still claims STEP leaves out patties or picture frame`).toEqual([]);
    }
  });
});
