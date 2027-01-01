// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { toolDrawingFromSvg, toolDrawingPicture, toolInsertProblemText, toolPhotoSheet } from "@/lib/editorToolInsert";
import { PAPER_FORMAT_IDS, PAPER_FORMAT_NAMES, MAX_PAPER_SIDE, MIN_PAPER_SIDE, projected, projectionBetween, type PaperCorners } from "@/lib/paperPhoto";
import { displayShapeName, libraryShapeAssets, shapeAssetLabel, toolInsertAsset } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import {
  MAX_DRAWING_WIDTH,
  MAX_TOOL_INSERT_CLEARANCE,
  MAX_TOOL_INSERT_CORNER_RADIUS,
  MAX_TOOL_INSERT_FLOOR,
  MAX_TOOL_INSERT_GRIP,
  MAX_TOOL_INSERT_GRIP_DEPTH,
  MAX_TOOL_INSERT_GRIPS,
  MAX_TOOL_INSERT_POCKET_DEPTH,
  MAX_TOOL_INSERT_RIM,
  MAX_TOOL_INSERT_SIZE,
  MIN_DRAWING_WIDTH,
  MIN_TOOL_INSERT_CLEARANCE,
  MIN_TOOL_INSERT_FLOOR,
  MIN_TOOL_INSERT_GRIP,
  MIN_TOOL_INSERT_GRIP_DEPTH,
  MIN_TOOL_INSERT_POCKET_DEPTH,
  MIN_TOOL_INSERT_RIM,
  MIN_TOOL_INSERT_SIZE,
  defaultToolSensitivity,
  pocketOutline,
  TOOL_INSERT_DEFAULTS,
  toolField,
  normalizeToolInsertSettings,
  toolInsertPlan,
} from "@/lib/toolInsert";

/*
 * The tool insert's two ways in - a photo of tools on a sheet of paper and an SVG drawing - as the window
 * and the MCP tool read them, its place in the shape library, and the MCP tool's parameters.
 */

type Colour = [number, number, number];
const TABLE: Colour = [70, 52, 40];
const PAPER: Colour = [244, 244, 240];
const TOOL: Colour = [30, 30, 34];

/** A photo of an A4 sheet lying crosswise on a table, seen at `corners`, with a bar of 100 x 30 mm on it, 60 mm from the left and 50 mm from the top. */
function photo(width: number, height: number, corners: PaperCorners, table: Colour = TABLE, paper: Colour = PAPER) {
  const toSheet = projectionBetween(corners, [{ x: 0, y: 0 }, { x: 297, y: 0 }, { x: 297, y: 210 }, { x: 0, y: 210 }])!;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < 3; sy += 1) {
        for (let sx = 0; sx < 3; sx += 1) {
          const spot = projected(toSheet, { x: x + (sx + 0.5) / 3, y: y + (sy + 0.5) / 3 });
          const onSheet = spot.x >= 0 && spot.x <= 297 && spot.y >= 0 && spot.y <= 210;
          const onTool = spot.x >= 60 && spot.x <= 160 && spot.y >= 50 && spot.y <= 80;
          const colour = onTool ? TOOL : onSheet ? paper : table;
          colour.forEach((value, channel) => { sum[channel] += value / 9; });
        }
      }
      data.set([sum[0], sum[1], sum[2], 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

const SLANTED: PaperCorners = [{ x: 148.3, y: 92.6 }, { x: 655.2, y: 71.4 }, { x: 706.8, y: 458.1 }, { x: 96.7, y: 489.5 }];

describe("toolPhotoSheet", () => {
  it("finds the sheet in a photo taken at a slant and reads the tool on it at its true size", () => {
    const sheet = toolPhotoSheet(photo(800, 560, SLANTED), { format: "a4" });
    expect(sheet.found).toBe(true);
    expect(sheet.size).toEqual({ width: 297, height: 210 });
    sheet.corners.forEach((corner, index) => expect(Math.hypot(corner.x - SLANTED[index].x, corner.y - SLANTED[index].y)).toBeLessThan(0.6));
    const { rings, box } = pocketOutline(toolField(sheet.picture!, 60), 0);
    expect(rings).toHaveLength(1);
    expect(Math.abs(box!.maxX - box!.minX - 100)).toBeLessThan(1);
    expect(Math.abs(box!.maxY - box!.minY - 30)).toBeLessThan(1);
  });

  it("measures by the sheet it is told: the same photo on Letter paper gives other sizes", () => {
    const a4 = toolPhotoSheet(photo(800, 560, SLANTED), { format: "a4" });
    const letter = toolPhotoSheet(photo(800, 560, SLANTED), { format: "letter" });
    expect(letter.size).toEqual({ width: 279.4, height: 215.9 });
    const width = (sheet: typeof a4) => {
      const { box } = pocketOutline(toolField(sheet.picture!, 60), 0);
      return box!.maxX - box!.minX;
    };
    expect(width(letter) / width(a4)).toBeCloseTo(279.4 / 297, 1);
    const own = toolPhotoSheet(photo(800, 560, SLANTED), { format: "custom", width: 400, height: 300 });
    expect(own.size).toEqual({ width: 400, height: 300 });
  });

  it("takes the corners it is given where it cannot tell the sheet from the table", () => {
    // A table as light as the paper: the whole picture counts as the sheet, as a scan of a sheet is one.
    const pale = photo(800, 560, SLANTED, PAPER);
    const whole = toolPhotoSheet(pale, { format: "a4" });
    expect(whole.found).toBe(true);
    [{ x: 0, y: 0 }, { x: 800, y: 0 }, { x: 800, y: 560 }, { x: 0, y: 560 }].forEach((corner, index) => expect(Math.hypot(whole.corners[index].x - corner.x, whole.corners[index].y - corner.y)).toBeLessThan(2));
    const told = toolPhotoSheet(pale, { format: "a4" }, SLANTED);
    expect(told.found).toBe(true);
    expect(told.corners).toEqual(SLANTED);
    const { box } = pocketOutline(toolField(told.picture!, 60), 0);
    expect(Math.abs(box!.maxX - box!.minX - 100)).toBeLessThan(1);
    // Corners that cross make no sheet.
    expect(toolPhotoSheet(pale, { format: "a4" }, [SLANTED[0], SLANTED[2], SLANTED[1], SLANTED[3]]).picture).toBeNull();
  });

  it("finds only the tool on a sheet the photo cut off, also on dim and warm paper (#2427, Antigravity)", () => {
    // The photo ends at x = 620: the sheet's bottom right corner (706.8, 458.1) and part of its right side lie outside.
    const warm: Colour = [195, 185, 165];
    const sheet = toolPhotoSheet(photo(620, 560, SLANTED, TABLE, warm), { format: "a4" }, SLANTED);
    const picture = sheet.picture!;
    expect(picture.outside?.some((value) => value === 1)).toBe(true);
    const { rings, box } = pocketOutline(toolField(picture, defaultToolSensitivity(picture)), 0);
    expect(rings).toHaveLength(1);
    expect(Math.abs(box!.maxX - box!.minX - 100)).toBeLessThan(1);
    expect(Math.abs(box!.maxY - box!.minY - 30)).toBeLessThan(1);
    // The part beyond the photo shows the paper's colour, not white and not the table.
    const { width, height, data } = picture.pixels;
    const corner = ((height - 1) * width + width - 1) * 4;
    [...data.slice(corner, corner + 3)].forEach((value, channel) => expect(Math.abs(value - warm[channel])).toBeLessThan(6));
  });

  it("says so when it finds no sheet, and offers a frame to drag onto it", () => {
    const dark = { width: 300, height: 200, data: new Uint8ClampedArray(300 * 200 * 4).fill(20) };
    const lost = toolPhotoSheet(dark, { format: "a5" });
    expect(lost.found).toBe(false);
    expect(lost.picture).not.toBeNull();
    expect(lost.size).toEqual({ width: 210, height: 148 });
  });
});

describe("toolDrawingFromSvg", () => {
  const svg = (body: string, size = 'width="160mm" height="70mm" viewBox="0 0 160 70"') => `<svg xmlns="http://www.w3.org/2000/svg" ${size}>${body}</svg>`;
  const TOOLS = '<rect x="20" y="25" width="60" height="20"/><circle cx="115" cy="35" r="15"/>';

  it("reads the closed outlines as tools, as wide as the file says", () => {
    const drawing = toolDrawingFromSvg(svg(TOOLS));
    // From the bar's left edge to the round's right edge.
    expect(drawing.width).toBeCloseTo(110, 1);
    const { rings, box } = pocketOutline(toolField(toolDrawingPicture(drawing), TOOL_INSERT_DEFAULTS.sensitivity), 1);
    expect(rings).toHaveLength(2);
    expect(Math.abs(box!.maxX - box!.minX - 112)).toBeLessThan(0.8);
    expect(Math.abs(box!.maxY - box!.minY - 32)).toBeLessThan(0.8);
    const plan = toolInsertPlan({ ...TOOL_INSERT_DEFAULTS, clearance: 1, rim: 4 }, box);
    expect(plan.problem).toBeNull();
    expect(Math.abs(plan.width - 120)).toBeLessThan(0.8);
  });

  it("is as wide as it is set, whatever the file says", () => {
    const drawing = toolDrawingFromSvg(svg(TOOLS));
    const { box } = pocketOutline(toolField(toolDrawingPicture(drawing, 220), TOOL_INSERT_DEFAULTS.sensitivity), 0);
    expect(Math.abs(box!.maxX - box!.minX - 220)).toBeLessThan(1);
    expect(Math.abs(box!.maxY - box!.minY - 60)).toBeLessThan(1);
  });

  it("takes a file without units for 96 to the inch", () => {
    const drawing = toolDrawingFromSvg(svg(TOOLS, 'viewBox="0 0 160 70"'));
    expect(drawing.width).toBeCloseTo((110 * 25.4) / 96, 1);
  });

  it("refuses a file without a closed outline", () => {
    expect(() => toolDrawingFromSvg(svg("<text x=\"10\" y=\"20\">pliers</text>"))).toThrow("The drawing has no closed outline");
    expect(() => toolDrawingFromSvg("not a drawing")).toThrow("The drawing has no closed outline");
  });
});

describe("the half-size grid (Discussion #3249)", () => {
  const span = (width: number) => ({ minX: 0, minY: 0, maxX: width, maxY: 10 });
  const set = { ...TOOL_INSERT_DEFAULTS, base: "gridfinity" as const, halfGrid: true, rim: 1 };
  it("is off unless asked for, and only true counts", () => {
    expect(normalizeToolInsertSettings({}).halfGrid).toBe(false);
    expect(normalizeToolInsertSettings({ halfGrid: 1 as unknown as boolean }).halfGrid).toBe(false);
    // A box has no cells.
    expect(toolInsertPlan({ ...set, base: "box" }, span(50)).cells).toBeNull();
  });
  it("takes one more half cell only past its edge, up to the 252 mm of the whole grid", () => {
    // Three half cells are 62.5 mm: 60.5 mm of pockets and the rim fit exactly.
    expect(toolInsertPlan(set, span(60.5)).cells).toMatchObject({ x: 3, z: 1 });
    expect(toolInsertPlan(set, span(60.51)).cells).toMatchObject({ x: 4, z: 1 });
    expect(toolInsertPlan(set, span(249.5))).toMatchObject({ cells: { x: 12 }, width: 251.5, problem: null });
    expect(toolInsertPlan(set, span(249.95)).problem).toBe("tooLarge");
    expect(toolInsertPlan({ ...set, halfGrid: false }, span(249.5))).toMatchObject({ cells: { x: 6 }, width: 251.5, problem: null });
  });
});

describe("toolInsertProblemText", () => {
  it("says what is wrong in a sentence, and nothing when the insert can be made", () => {
    const box = { minX: 10, minY: 10, maxX: 110, maxY: 60 };
    expect(toolInsertProblemText(toolInsertPlan(TOOL_INSERT_DEFAULTS, box))).toBeNull();
    expect(toolInsertProblemText(toolInsertPlan(TOOL_INSERT_DEFAULTS, null))).toMatch(/No tool was found/);
    expect(toolInsertProblemText(toolInsertPlan({ ...TOOL_INSERT_DEFAULTS, fixedSize: true, width: 60, depth: 60 }, box))).toMatch(/at least 10\d(\.\d+)? × 5\d(\.\d+)? mm/);
    const wide = { minX: 0, minY: 0, maxX: 400, maxY: 60 };
    expect(toolInsertProblemText(toolInsertPlan({ ...TOOL_INSERT_DEFAULTS, base: "gridfinity" }, wide))).toMatch(/6 × 6 cells/);
  });
});

describe("the tool insert in the shape library", () => {
  it("stands beside Gridfinity, in one row of the library, and is found by what one would type", () => {
    const ids = libraryShapeAssets.map((asset) => asset.id);
    expect(ids.indexOf(toolInsertAsset.id)).toBe(ids.indexOf("gridfinity") + 1);
    expect(SHAPE_LIBRARY_SECTIONS.filter((section) => section.shapes.includes(toolInsertAsset.id)).map((section) => section.id)).toEqual(["systems"]);
    expect(shapeAssetLabel(toolInsertAsset)).toBe("Tool insert");
    expect(SHAPE_KEYWORDS[toolInsertAsset.id]).toEqual(expect.arrayContaining(["tool", "insert", "photo", "werkzeugeinlage"]));
  });

  it("shows the names of what it makes in the interface's words", () => {
    expect(displayShapeName({ name: "Tool insert", kind: "mesh" })).toBe("Tool insert");
    expect(displayShapeName({ name: "Insert tray", kind: "roundedBox" })).toBe("Tray");
    expect(displayShapeName({ name: "Insert pockets", kind: "mesh" })).toBe("Pockets");
    expect(displayShapeName({ name: "Grip recess", kind: "cylinder" })).toBe("Grip recess");
  });
});

type Property = { type?: string; enum?: string[]; minimum?: number; maximum?: number; maxItems?: number; minItems?: number; items?: Property & { properties?: Record<string, Property>; required?: string[] } };
type Tool = { name: string; description: string; inputSchema: { properties: Record<string, Property>; required?: string[] } };

describe("layerling_create_tool_insert", () => {
  const tool = (tools as Tool[]).find((entry) => entry.name === "layerling_create_tool_insert")!;
  const properties = tool.inputSchema.properties;

  it("is in the tool list and reaches the editor", () => {
    expect(tool).toBeDefined();
    const server = readFileSync(resolve("scripts/layerling-mcp-server.mjs"), "utf8");
    expect(server).toMatch(/case "layerling_create_tool_insert":\s+return bridgeCommand\("create_tool_insert", args, \d+\);/);
    expect(readFileSync(resolve("apps/web/src/lib/layerlingMcpProtocol.ts"), "utf8")).toContain('| "create_tool_insert"');
    expect(readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8")).toContain('command.action === "create_tool_insert"');
  });

  it("takes a photo with its sheet of paper, or a drawing, and needs neither by its schema", () => {
    expect(Object.keys(properties)).toEqual(expect.arrayContaining(["base64", "fileName", "paper", "paperWidth", "paperHeight", "corners", "svg", "drawingWidth"]));
    expect(tool.inputSchema.required ?? []).toEqual([]);
    expect(properties.paper.enum).toEqual([...PAPER_FORMAT_IDS]);
    // Every sheet the window offers is named in the description, so an assistant can pick it.
    PAPER_FORMAT_IDS.forEach((id) => expect(tool.description, id).toContain(id));
    expect(Object.keys(PAPER_FORMAT_NAMES).sort()).toEqual(PAPER_FORMAT_IDS.filter((id) => id !== "custom").sort());
    expect(properties.paperWidth).toMatchObject({ minimum: MIN_PAPER_SIDE, maximum: MAX_PAPER_SIDE });
    expect(properties.paperHeight).toMatchObject({ minimum: MIN_PAPER_SIDE, maximum: MAX_PAPER_SIDE });
    expect(properties.corners).toMatchObject({ type: "array", minItems: 4, maxItems: 4 });
    expect(properties.corners.items).toMatchObject({ type: "array", minItems: 2, maxItems: 2, items: { type: "number", minimum: -1, maximum: 2 } });
    expect(properties.drawingWidth).toMatchObject({ minimum: MIN_DRAWING_WIDTH, maximum: MAX_DRAWING_WIDTH });
  });

  it("takes a PDF, objects of the design and half cells too (Discussion #3249)", () => {
    expect(properties.ids).toMatchObject({ type: "array", minItems: 1, items: { type: "string" } });
    expect(properties.halfGrid).toMatchObject({ type: "boolean" });
    expect(properties.fileName).toMatchObject({ description: expect.stringContaining(".pdf") });
    expect(tool.description).toMatch(/`ids` names objects of the design/);
    expect(tool.description).toMatch(/`halfGrid` true/);
    const skill = readFileSync(resolve("docs/skills/layerling-mcp-skill/SKILL.md"), "utf8");
    expect(skill).toMatch(/`create_tool_insert` \(pockets from photo\/SVG\/PDF or, with `ids`[^)]*`halfGrid`/);
  });

  it("has the window's settings within the window's limits", () => {
    expect(properties.sensitivity).toMatchObject({ minimum: 0, maximum: 100 });
    expect(properties.clearance).toMatchObject({ minimum: MIN_TOOL_INSERT_CLEARANCE, maximum: MAX_TOOL_INSERT_CLEARANCE });
    expect(properties.pocketDepth).toMatchObject({ minimum: MIN_TOOL_INSERT_POCKET_DEPTH, maximum: MAX_TOOL_INSERT_POCKET_DEPTH });
    expect(properties.floor).toMatchObject({ minimum: MIN_TOOL_INSERT_FLOOR, maximum: MAX_TOOL_INSERT_FLOOR });
    expect(properties.rim).toMatchObject({ minimum: MIN_TOOL_INSERT_RIM, maximum: MAX_TOOL_INSERT_RIM });
    expect(properties.width).toMatchObject({ minimum: MIN_TOOL_INSERT_SIZE, maximum: MAX_TOOL_INSERT_SIZE });
    expect(properties.depth).toMatchObject({ minimum: MIN_TOOL_INSERT_SIZE, maximum: MAX_TOOL_INSERT_SIZE });
    expect(properties.cornerRadius).toMatchObject({ minimum: 0, maximum: MAX_TOOL_INSERT_CORNER_RADIUS });
    expect(properties.gripDiameter).toMatchObject({ minimum: MIN_TOOL_INSERT_GRIP, maximum: MAX_TOOL_INSERT_GRIP });
    expect(properties.gripDepth).toMatchObject({ minimum: 0, maximum: MAX_TOOL_INSERT_GRIP_DEPTH });
    expect(tool.description).toContain(`(${MIN_TOOL_INSERT_GRIP_DEPTH} to ${MAX_TOOL_INSERT_GRIP_DEPTH}; 0, the default`);
    expect(properties.base.enum).toEqual(["box", "gridfinity"]);
    expect(properties.grips).toMatchObject({ type: "array", maxItems: MAX_TOOL_INSERT_GRIPS });
    expect(properties.grips.items?.required).toEqual(["x", "z"]);
    // The defaults the description states are the window's.
    expect(tool.description).toContain(`default ${TOOL_INSERT_DEFAULTS.clearance})`);
    expect(tool.description).toContain(`default ${TOOL_INSERT_DEFAULTS.pocketDepth})`);
    expect(tool.description).toContain(`default ${TOOL_INSERT_DEFAULTS.gripDiameter})`);
  });
});
