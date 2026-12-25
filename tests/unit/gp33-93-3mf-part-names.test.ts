// @vitest-environment jsdom
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

/*
 * Parts of one Bambu Studio object in different filaments came in as "file object 1", "file object 2", although the
 * project names every part (model_settings.config).
 */
const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
const cube = `<mesh><vertices>${[0, 10].flatMap((x) => [0, 10].flatMap((y) => [0, 10].map((z) => `<vertex x="${x}" y="${y}" z="${z}"/>`))).join("")}</vertices><triangles>${
  [[0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5]]
    .map(([a, b, c]) => `<triangle v1="${a}" v2="${b}" v3="${c}"/>`).join("")}</triangles></mesh>`;

type Part = { name?: string; filament?: number };

/** A project of Bambu Studio: each object with its parts, side by side, `filaments` colours. */
function project(...objects: { name: string; parts: Part[] }[]) {
  let id = 0;
  let resources = "", items = "", settings = "";
  objects.forEach(({ name, parts }, at) => {
    const partIds = parts.map(() => (id += 1));
    resources += partIds.map((part) => `<object id="${part}" type="model">${cube}</object>`).join("");
    const object = (id += 1);
    resources += `<object id="${object}" type="model"><components>${partIds.map((part, index) => `<component objectid="${part}" transform="1 0 0 0 1 0 0 0 1 ${index * 20} 0 0"/>`).join("")}</components></object>`;
    items += `<item objectid="${object}" transform="1 0 0 0 1 0 0 0 1 0 ${at * 20} 0"/>`;
    settings += `<object id="${object}"><metadata key="name" value="${name}"/><metadata key="extruder" value="1"/>${parts.map((part, index) => `<part id="${partIds[index]}" subtype="normal_part">${
      part.name === undefined ? "" : `<metadata key="name" value="${part.name}"/>`}${part.filament ? `<metadata key="extruder" value="${part.filament}"/>` : ""}</part>`).join("")}</object>`;
  });
  return zipSync({
    "3D/3dmodel.model": strToU8(`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><resources>${resources}</resources><build>${items}</build></model>`),
    "Metadata/model_settings.config": strToU8(`<?xml version="1.0" encoding="UTF-8"?><config>${settings}</config>`),
    "Metadata/project_settings.config": strToU8(JSON.stringify({ filament_colour: ["#E8DBB7", "#FF0000", "#0000FF"] })),
  }).slice().buffer as ArrayBuffer;
}
const names = (...objects: Parameters<typeof project>) => importedShapesFrom3mf("box.3mf", project(...objects)).shapes.map((shape) => shape.name);
const lid = { name: "lid", parts: [{ name: "lid", filament: 1 }] };

describe("3MF of Bambu Studio: parts keep their own names", () => {
  it("names each part of an object, alone in the file or beside others", () => {
    const base = { name: "base", parts: [{ name: "housing.step", filament: 1 }, { name: "button", filament: 2 }] };
    expect(names(base)).toEqual(["box housing", "box button"]);
    expect(names(base, lid)).toEqual(["box base housing", "box base button", "box lid"]);
  });

  it("numbers parts without a name, as before", () => {
    const base = { name: "base", parts: [{ filament: 1 }, { name: " ", filament: 2 }, { name: "button", filament: 3 }] };
    expect(names(base)).toEqual(["box 1", "box 2", "box button"]);
    expect(names(base, lid)).toEqual(["box base 1", "box base 2", "box base button", "box lid"]);
  });

  it("numbers two parts of one name", () => {
    const base = { name: "base", parts: [{ name: "foot.stl", filament: 1 }, { name: "foot", filament: 2 }, { name: "top", filament: 3 }] };
    expect(names(base)).toEqual(["box foot 1", "box foot 2", "box top"]);
    expect(names(base, lid)).toEqual(["box base foot 1", "box base foot 2", "box base top", "box lid"]);
  });

  it("counts the parts of one name, not all parts before them", () => {
    const base = { name: "base", parts: [{ name: "top", filament: 1 }, { name: "foot", filament: 2 }, { name: "foot", filament: 3 }] };
    expect(names(base)).toEqual(["box top", "box foot 1", "box foot 2"]);
    expect(names(base, { ...base, name: "other" })).toEqual(["box base top", "box base foot 1", "box base foot 2", "box other top", "box other foot 1", "box other foot 2"]);
  });

  it("does not say the object's name twice, nor that of the file", () => {
    const base = { name: "base.stl", parts: [{ name: "base", filament: 1 }, { name: "base", filament: 2 }] };
    expect(names(base, lid)).toEqual(["box base 1", "box base 2", "box lid"]);
    expect(names({ name: "x", parts: [{ name: "box.stl", filament: 1 }, { name: "button", filament: 2 }] })).toEqual(["box 1", "box button"]);
  });

  it("keeps names in other scripts", () => {
    const parts = [{ name: "Gehäuse &amp; Deckel", filament: 1 }, { name: "蓋", filament: 2 }, { name: "Кнопка", filament: 3 }];
    expect(names({ name: "base", parts })).toEqual(["box Gehäuse & Deckel", "box 蓋", "box Кнопка"]);
  });

  it("a part without a filament prints in the object's; parts that share a colour stay one body under a number", () => {
    expect(names({ name: "base", parts: [{ name: "housing" }, { name: "button", filament: 2 }] })).toEqual(["box housing", "box button"]);
    expect(names({ name: "base", parts: [{ name: "housing" }, { name: "foot", filament: 1 }, { name: "button", filament: 2 }] })).toEqual(["box 1", "box button"]);
  });
});
