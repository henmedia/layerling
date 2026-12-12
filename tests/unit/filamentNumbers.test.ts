import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { exportMeshesTo3mf, type ThreeMfExportMesh } from "@/lib/threemfExport";
import { exportColorsAnswer } from "@/lib/exportColors";
import { exportFilamentRows, filamentNumberOf, filamentSlots, normalizeFilamentNumbers, unusedFilamentColor, withFilamentNumber, withFilamentNumberInWindow, withoutFilamentNumbers } from "@/lib/filamentNumbers";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";

// #2636: a painted pink that is filament 2 in a file of two colours came in on filament 2 of a Bambu Studio project
// that was open already, which was white there. A colour can be given the filament it is on in the printer.

const BLACK = "#111111";
const WHITE = "#FFFFFF";
const PINK = "#EC008C";

function cube(color: string, faceColors?: string[]): ThreeMfExportMesh {
  const corners: [number, number, number][] = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const quads = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]];
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (const [a, b, c, d] of quads) {
    for (const triangle of [[a, b, c], [a, c, d]]) {
      faces.push([vertices.length, vertices.length + 1, vertices.length + 2]);
      triangle.forEach((corner) => vertices.push(corners[corner]));
    }
  }
  return { name: "Box", color, faceColors, vertices, faces };
}

function model(bytes: Uint8Array) {
  return strFromU8(unzipSync(bytes)["3D/3dmodel.model"]);
}

const groups = (xml: string) => [...xml.matchAll(/<m:colorgroup id="\d+"><m:color color="([^"]+)"\/>/g)].map((match) => match[1]);
const paints = (xml: string) => [...new Set([...xml.matchAll(/paint_color="([^"]+)"/g)].map((match) => match[1]))].sort();

describe("filament numbers of a 3MF (#2636)", () => {
  it("are the colours' order without numbers", () => {
    expect(filamentSlots([BLACK, PINK], undefined)).toEqual([BLACK, PINK]);
    expect(filamentSlots([BLACK, PINK], {})).toEqual([BLACK, PINK]);
  });

  it("put a colour at its number, fill the free ones in order and leave a gap below the highest as unused", () => {
    expect(filamentSlots([BLACK, PINK], { [PINK]: 3 })).toEqual([BLACK, null, PINK]);
    expect(filamentSlots([BLACK, WHITE, PINK], { [PINK]: 1 })).toEqual([PINK, BLACK, WHITE]);
    expect(filamentSlots([WHITE, PINK], { [WHITE]: 2, [PINK]: 3 })).toEqual([null, WHITE, PINK]);
    expect(filamentNumberOf([WHITE, PINK], { [PINK]: 3 })).toEqual(new Map([[WHITE, 1], [PINK, 3]]));
  });

  it("keep numbers of colours that are not in this export out of the way", () => {
    // Green is on filament 4 in the design, but not in this file: nothing is written for it.
    expect(filamentSlots([BLACK, PINK], { "#33983D": 4, [PINK]: 3 })).toEqual([BLACK, null, PINK]);
  });

  it("read back only colours and whole numbers 1 to 32, each number once", () => {
    expect(normalizeFilamentNumbers({ "#ec008c": 3, "#ffffff": 3, red: 1, "#111111": 0, "#222222": 33, "#333333": 2.5 })).toEqual({ [PINK]: 3 });
    expect(normalizeFilamentNumbers([3])).toBeUndefined();
    expect(normalizeFilamentNumbers({})).toBeUndefined();
  });

  it("swap: the colour that had the number takes the other's old one", () => {
    const colors = [BLACK, WHITE, PINK];
    const pinkFirst = withFilamentNumber(colors, undefined, PINK, 1);
    expect(filamentSlots(colors, pinkFirst)).toEqual([PINK, WHITE, BLACK]);
    // A number above the colours: every colour keeps the number it showed.
    const pinkFive = withFilamentNumber(colors, pinkFirst, PINK, 5);
    expect(filamentSlots(colors, pinkFive)).toEqual([null, WHITE, BLACK, null, PINK]);
    // 0 takes a colour's own number away; "Number in order" all of them.
    expect(filamentSlots(colors, withFilamentNumber(colors, pinkFive, PINK, 0))).toEqual([PINK, WHITE, BLACK]);
    expect(withoutFilamentNumbers(colors, pinkFive)).toBeUndefined();
    expect(withoutFilamentNumbers([PINK], { [PINK]: 5, "#33983D": 4 })).toEqual({ "#33983D": 4 });
  });

  it("keep the numbers the export window showed in a file of only some of the colours, one plate of several", () => {
    const all = [BLACK, WHITE, PINK, "#33983D"];
    const numbers = withFilamentNumber(all, undefined, PINK, 5);
    expect(filamentSlots(all, numbers)).toEqual([BLACK, WHITE, null, "#33983D", PINK]);
    expect(filamentSlots([BLACK, PINK], numbers)).toEqual([BLACK, null, null, null, PINK]);
    // A colour of another plate keeps its number where the list does not take it.
    expect(withFilamentNumber([BLACK, PINK], { "#33983D": 4, [PINK]: 5 }, BLACK, 2)).toEqual({ [BLACK]: 2, [PINK]: 5, "#33983D": 4 });
    expect(withFilamentNumber([BLACK, PINK], { "#33983D": 2 }, PINK, 2)).toEqual({ [PINK]: 2, [BLACK]: 1 });
  });

  it("set for one plate are the design's: another plate's numbers stay (Antigravity)", () => {
    const GREEN = "#33983D";
    const design = [WHITE, BLACK, PINK, GREEN];
    // Plate 1 set white 1, black 2; plate 2 alone, pink to 3: black keeps 2, green goes where it is free.
    const next = withFilamentNumberInWindow([PINK, GREEN], design, { [WHITE]: 1, [BLACK]: 2 }, PINK, 3);
    expect(next).toEqual({ [PINK]: 3, [WHITE]: 1, [BLACK]: 2, [GREEN]: 4 });
    // Plate 2's window shows its colours on the design's numbers, the others as unused.
    expect(exportFilamentRows([PINK, GREEN], next)).toEqual([null, null, PINK, GREEN]);
    // The first number set keeps the plate's colours where the window showed them.
    expect(withFilamentNumberInWindow([PINK, GREEN], design, undefined, GREEN, 5)).toEqual({ [GREEN]: 5, [PINK]: 1, [WHITE]: 3, [BLACK]: 4 });
    // Without numbers the window numbers the export's colours as its file does.
    expect(exportFilamentRows([PINK, GREEN], undefined)).toEqual([PINK, GREEN]);
    // Round 2: a plate whose colours have no numbers yet stays off the numbers another plate's colours hold, in the
    // window and in the file alike.
    expect(exportFilamentRows([PINK, GREEN], { [WHITE]: 1, [BLACK]: 2 })).toEqual([null, null, PINK, GREEN]);
    expect(exportFilamentRows([WHITE, PINK], { [WHITE]: 1, [BLACK]: 2 })).toEqual([WHITE, null, PINK]);
    const written: (string | null)[] = [];
    exportMeshesTo3mf([cube(PINK), cube(GREEN)], { filaments: { [WHITE]: 1, [BLACK]: 2 }, onFilaments: (slots) => written.push(...slots) });
    expect(written).toEqual([null, null, PINK, GREEN]);
  });

  it("read numbers of a direct caller as a design keeps them (Antigravity)", () => {
    expect(filamentSlots([BLACK, PINK], { "#ec008c": 3 })).toEqual([BLACK, null, PINK]);
    expect(filamentSlots([BLACK, PINK], { [PINK]: 2.5 })).toEqual([BLACK, PINK]);
    expect(filamentSlots([BLACK, PINK], { [PINK]: -1 })).toEqual([BLACK, PINK]);
  });

  it("answer with the filaments the file wrote, not a colour no face shows (Antigravity)", () => {
    const written: (string | null)[] = [];
    const painted = cube(BLACK, Array.from({ length: 12 }, () => PINK));
    exportMeshesTo3mf([painted, cube(WHITE)], { colorOrder: [BLACK, WHITE, PINK], filaments: { [PINK]: 3 }, onFilaments: (slots) => written.push(...slots) });
    expect(written).toEqual([WHITE, null, PINK]);
    expect(exportColorsAnswer([BLACK, WHITE, PINK], { [PINK]: 3 }, written)).toEqual({ colors: [WHITE, null, PINK], filaments: { [WHITE]: 1, [PINK]: 3 } });
  });

  it("give an unused filament a colour none of the file's colours is", () => {
    expect(unusedFilamentColor([BLACK, PINK])).toBe("#808080");
    expect(unusedFilamentColor(["#808080", PINK])).toBe("#818181");
  });

  it("write a painted pink as filament 3 and the free number as an unused filament", () => {
    const painted = cube(BLACK, Array.from({ length: 12 }, (_, face) => (face < 2 ? PINK : BLACK)));
    const plain = model(exportMeshesTo3mf([painted]));
    expect(groups(plain)).toEqual([BLACK, PINK]);
    expect(paints(plain)).toEqual(["4", "8"]);

    const numbered = model(exportMeshesTo3mf([painted], { filaments: { [PINK]: 3 } }));
    expect(groups(numbered)).toEqual([BLACK, "#808080", PINK]);
    expect(numbered).toContain('<base name="Unused 2" displaycolor="#808080"/>');
    // Filament 1 for black, 3 for pink (OrcaSlicer's "0C"), nothing on 2.
    expect(paints(numbered)).toEqual(["0C", "4"]);
  });

  it("put a body of one colour on its number through its object", () => {
    const xml = model(exportMeshesTo3mf([cube(WHITE), cube(PINK)], { filaments: { [PINK]: 1, [WHITE]: 4 } }));
    expect(groups(xml)).toEqual([PINK, "#808080", "#808080", WHITE]);
    const objects = [...xml.matchAll(/<object id="(\d+)"[^>]*pid="(\d+)"/g)].map((match) => Number(match[2]));
    const first = Number(/<m:colorgroup id="(\d+)">/.exec(xml)![1]);
    expect(objects.map((pid) => pid - first + 1)).toEqual([4, 1]);
    expect(xml).not.toContain("paint_color");
  });

  it("are the file without numbers byte for byte when none are set", () => {
    const painted = cube(BLACK, Array.from({ length: 12 }, (_, face) => (face < 2 ? PINK : BLACK)));
    expect(model(exportMeshesTo3mf([painted], { filaments: {} }))).toBe(model(exportMeshesTo3mf([painted])));
  });

  it("go into export_mesh's answer, which takes them back", () => {
    expect(exportColorsAnswer([BLACK, PINK])).toEqual({ colors: [BLACK, PINK] });
    expect(exportColorsAnswer([BLACK, PINK], { [PINK]: 3 })).toEqual({ colors: [BLACK, null, PINK], filaments: { [BLACK]: 1, [PINK]: 3 } });
    const answer = exportColorsAnswer([BLACK, PINK], { [PINK]: 3 });
    expect(filamentSlots([BLACK, PINK], answer.filaments)).toEqual(answer.colors);
  });

  it("are kept with the design's settings", () => {
    expect(normalizeWorkspaceSettings({ filaments: { "#ec008c": 3 } }).filaments).toEqual({ [PINK]: 3 });
    expect("filaments" in normalizeWorkspaceSettings({})).toBe(false);
  });
});
