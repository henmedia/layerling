import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import ts from "typescript";
import { tubeWay } from "@/lib/lightLettersTube";

const editorSource = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");

function between(from: string, to: string) {
  const start = editorSource.indexOf(from);
  const end = editorSource.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`Missing slice ${from} .. ${to}`);
  return ts.transpileModule(editorSource.slice(start, end), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
}

describe("MCP create_light_letters tubePieces rounding with cutStep", () => {
  it("reports exact multiples of cutStep without float truncation (3 * 33.3 = 99.9, not 99.8)", async () => {
    // 115 mm straight line with endRoom 5 mm -> 105 mm usable -> 3 * 33.3 = 99.89999999999999 in IEEE 754.
    const way = tubeWay([[[0, 0], [115, 0]]], { width: 6, bend: 10, corners: "round", endRoom: 5, cutStep: 33.3 });
    expect(way.pieces).toHaveLength(1);
    expect(way.pieces[0].length).toBeCloseTo(99.9, 9);

    const commandCode = `return (async () => { ${between('if (command.action === "create_light_letters") {', "// A tool insert as the window makes it")} })();`;
    const run = new Function(
      "scope",
      `with (scope) { ${commandCode} }`,
    );
    const created = { id: "sign-1", name: "LED tube holder", groupedShapes: [{ name: "Channel 1", color: "#2f3640" }] };
    const result = (await run({
      command: { action: "create_light_letters" },
      params: { form: "channel", text: "I", cutStep: 33.3 },
      projectInfoRef: { current: { projectId: "p1" } },
      workspaceSettingsRef: { current: { width: 256 } },
      commitRefusalRef: { current: null },
      currentShapes: () => [created],
      findShape: () => null,
      lightLettersOf: () => null,
      bodyLocked: () => false,
      LIGHT_LETTERS_DEFAULTS: { form: "box", source: "text", text: "OPEN", font: "Multilanguage", clearance: 0.2 },
      printerPlayStart: () => null,
      getPrinterPlay: () => null,
      mcpTextFont: () => "Multilanguage",
      BUILT_IN_TEXT_FONTS: ["Multilanguage"],
      mcpLightLettersSettings: () => ({ form: "channel", source: "text", text: "I", font: "Multilanguage", cutStep: 33.3, stripPlace: "back", cover: "none" }),
      lightHeightInForm: (_o: unknown, h: number) => h,
      lightLettersOutline: async () => null,
      lightOutlineMeasure: () => 100,
      lightOutlineFromSvg: () => ({ outline: null, height: 100 }),
      lightOutlineHeight: (h: number) => h,
      projectShapesFingerprint: () => "fp",
      lightLettersShape: async (_s: unknown, _o: unknown, opts: { onPlan?: (p: unknown) => void }) => {
        opts.onPlan?.({
          letters: [{ label: "I", fit: "all", fitHeight: 100, solid: false }],
          stripLength: way.pieces[0].length,
          tubes: [{ letter: 0, label: "I", length: way.pieces[0].length }],
          withoutTube: [],
          ledgeWall: null,
          withoutMount: [],
          withoutCable: [],
          withoutFoot: [],
          withoutFootWay: [],
          standsWithoutScrews: 0,
          withoutThrough: [],
        });
        return created;
      },
      regeneratedLightLettersShape: async () => created,
      sliceStartSafe: (s: string) => s,
      canonicalizeShape: <T,>(s: T) => s,
      lightLettersInPlaceOf: <T,>(s: T) => s,
      ontoActivePlate: <T,>(arr: T[]) => arr,
      commitShapes: () => true,
      t: (k: string) => k,
      missingFontCharacters: () => ({ characters: [] }),
      mcpShapeSummary: (s: unknown) => s,
    })) as { tubePieces: Array<{ letter: string; length: number }> };

    expect(result.tubePieces).toEqual([{ letter: "I", length: 99.9 }]);
  });
});
