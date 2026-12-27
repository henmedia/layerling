import { readFileSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { BRICK_LIMITS, BRICK_SCALES, brickMeasures, brickSettings } from "@/lib/brick";
import { BRICK_FIT_TEST_FITS, BRICK_FIT_TEST_GAP, BRICK_FIT_TEST_LABEL_HEIGHT, brickFitTestBricks, brickFitTestLabel, brickFitTestParts } from "@/lib/brickFitTest";
import { setLanguage } from "@/lib/i18n";
import { loadTextFonts, textFont } from "@/lib/textFonts";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
// @ts-expect-error -- the MCP tool list is plain JavaScript without types.
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

/*
 * The fit test for building bricks (brickFitTest.ts, Discussion #2995) laid out before it is joined: a small brick for
 * each fit, the fit written on its front in the reader's numbers.
 */

beforeAll(async () => {
  await loadTextFonts();
});

beforeEach(async () => {
  await setLanguage("en", false);
});

const EN = ["-0.05", "0.00", "0.05", "0.10", "0.15", "0.20"];

describe("the fits of the brick fit test", () => {
  it("tries the fits people are told to print, and one tighter, all of them fits a brick can have", () => {
    for (const fit of [0, 0.05, 0.1, 0.15]) expect(BRICK_FIT_TEST_FITS).toContain(fit);
    expect([...BRICK_FIT_TEST_FITS]).toEqual([...BRICK_FIT_TEST_FITS].sort((a, b) => a - b));
    expect(BRICK_FIT_TEST_FITS[0]).toBeGreaterThanOrEqual(BRICK_LIMITS.brickPlay.min);
    expect(BRICK_FIT_TEST_FITS.at(-1)).toBeLessThanOrEqual(BRICK_LIMITS.brickPlay.max);
  });

  it("writes them in the reader's numbers, with signs the typeface has", () => {
    expect(brickFitTestBricks("en-US").map((brick) => brick.label)).toEqual([...EN, ...EN]);
    expect(brickFitTestBricks("de-DE").map((brick) => brick.label)).toEqual([...EN, ...EN].map((label) => label.replace(".", ",")));
    const letters = textFont("Sans").generateShapes("-", 20);
    expect(letters.length).toBeGreaterThan(0);
    // Swedish writes a minus sign of its own and Arabic and Hebrew put direction marks before it.
    for (const locale of ["sv-SE", "ar-AE", "he-IL"]) expect(brickFitTestLabel(-0.05, locale)).toMatch(/^-0[.,٫]05$/);
  });
});

describe("the bricks of the brick fit test", () => {
  it.each(BRICK_SCALES)("keeps every number on the front of its brick in the %s scale, clear of the brick before it", (scale) => {
    const parts = brickFitTestParts(scale, "de-DE");
    expect(parts.map(({ width }) => width)).toEqual([2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1]);
    parts.forEach(({ fit, width, brick, text }) => {
      const settings = brickSettings(brick);
      expect(settings).toMatchObject({ brickType: "block", brickStuds: "all", brickHollow: true, brickPlates: 3, brickWidth: width, brickLength: scale === "mini" ? 4 : 2, brickScale: scale, brickPlay: fit });
      const body = 3 * brickMeasures(settings).plate;
      // The letters stand upright: the text's depth is their height, its height how thick they are.
      const middle = (text.elevation ?? 0) + text.height / 2;
      expect(text.rotationX).toBe(90);
      expect(text.x).toBeCloseTo(brick.x, 6);
      expect(shapeWidth(text)).toBeLessThan(shapeWidth(brick) - 1);
      expect(middle).toBeCloseTo(body / 2, 6);
      expect(shapeDepth(text)).toBeLessThan(body - 1);
      // Out of the front by its height, and into the wall without reaching through it.
      const front = brick.z + shapeDepth(brick) / 2;
      expect(text.z + text.height / 2 - front).toBeCloseTo(BRICK_FIT_TEST_LABEL_HEIGHT, 6);
      expect(front - (text.z - text.height / 2)).toBeGreaterThan(0);
      expect(front - (text.z - text.height / 2)).toBeLessThan(brickMeasures(settings).wall);
    });
  });

  it("stands them in four rows, the wide ones behind the narrow ones, round the origin, the tightest at the back left", () => {
    const bricks = brickFitTestParts("normal", "en-US").map(({ brick }) => brick);
    const step = 15.8 + BRICK_FIT_TEST_GAP;
    // Two rows 15.8 mm deep and two of 7.8 mm, with three gaps of 5 mm: 62.2 mm in all.
    const rows = [-23.2, -2.4, 14.4, 27.2];
    expect(bricks.map((brick) => [Number(brick.x.toFixed(6)), Number(brick.z.toFixed(6))])).toEqual(rows.flatMap((z) => [[-step, z], [0, z], [step, z]]));
  });
});

describe("the brick fit test through MCP", () => {
  it("takes a scale and refuses another word before anything is made", () => {
    const tool = (tools as { name: string; inputSchema: { properties: Record<string, { enum?: string[] }> } }[]).find((entry) => entry.name === "layerling_brick_fit_test");
    expect(tool?.inputSchema.properties.brickScale.enum).toEqual([...BRICK_SCALES]);
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const start = editor.indexOf('if (command.action === "brick_fit_test")');
    const block = editor.slice(start, editor.indexOf('if (command.action === "', start + 40));
    expect(start).toBeGreaterThan(0);
    expect(block.indexOf('mcpCheckEnum(params.brickScale, BRICK_SCALES')).toBeGreaterThan(0);
    expect(block.indexOf('mcpCheckEnum(params.brickScale, BRICK_SCALES')).toBeLessThan(block.indexOf("await placeBrickFitTest"));
  });
});
