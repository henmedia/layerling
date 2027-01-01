import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Several magnet pockets or thread insert holes in one go (Discussion #2479). No test mounts the editor, so its source
 * is read here, spaces folded, as in faceReadPicks.test.ts; the texts and the guide are read as files.
 */
const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
const fold = (text: string) => text.replace(/\s+/g, " ");
const editor = fold(read("../../apps/web/src/components/LayerlingEditor.tsx"));
const toolbar = fold(read("../../apps/web/src/components/workplane/SecondaryToolbar.tsx"));

function body(start: string, end: string) {
  const from = editor.indexOf(start);
  expect(from).toBeGreaterThan(-1);
  const to = editor.indexOf(end, from);
  // A lost end anchor would read on to the end of the file and check almost nothing.
  expect(to).toBeGreaterThan(from);
  return editor.slice(from, to);
}

describe("the thread insert and magnet pocket tools for several spots", () => {
  it("stay open on the new group after holes or pockets are made, counting every one, with no spot picked", () => {
    const next = body("const nextThreadInsertSpot = useCallback(", "}, []);");
    expect(next).toContain("threadInsertTrianglesRef.current = null;");
    expect(next).toContain("setThreadInsertTool({ kind: tool.kind, sourceId: bodyId, face: null, busy: false, made: (tool.made ?? 0) + holes });");
    const magnet = body("const applyMagnetPocket = useCallback(", "}, [magnetPocketSpec,");
    const insert = body("const applyThreadInsert = useCallback(", "}, [threadInsertTool, threadInsertSizeSpec,");
    // One step may make several, in a row or in a circle (Discussion #3241).
    for (const [apply, next] of [[magnet, "nextThreadInsertSpot(tool, group.id, spots.length);"], [insert, "nextThreadInsertSpot(tool, group.id, holes.length);"]]) {
      // Each one is still a step of its own: the tool moves on before the step is committed, never closes on success.
      expect(apply).toContain(next);
      expect(apply.indexOf(next)).toBeLessThan(apply.indexOf("commitShapes("));
      expect(apply).not.toContain("closeThreadInsert();");
    }
  });

  it("open with nothing selected and take the first part clicked", () => {
    const toggle = body("const toggleThreadInsert = useCallback(", "}, [cableTool?.busy, cookieCutterTool?.busy,");
    expect(toggle).toContain("if (selectedShapes.length > 0 && (!source || source.hole || isNonSolidShape(source))) {");
    expect(toggle).toContain('setThreadInsertTool({ kind, sourceId: source?.id ?? "", face: null, busy: false });');
    expect(toggle).toContain('"magnetPocket.status.pickPart"');
    const follow = body('if (threadInsertTool.sourceId === "") {', "}, [alignFramePickMode, alignMode, arrayTool, cableTool, closeThreadInsert,");
    expect(follow).toContain('if (threadInsertTool.sourceId === "") {');
    expect(follow).toContain("bodyLocked(part) || holdsShapeLock(part)");
    expect(follow).toContain('setThreadInsertTool((tool) => (tool && tool.sourceId === "" ? { ...tool, sourceId: part.id } : tool));');
    // While it waits, a click selects the part as usual instead of picking a face.
    expect(editor).toContain("mateFacePick={threadInsertTool ? threadInsertTool.sourceId ? {shapeIds:[threadInsertTool.sourceId]} : null");
  });

  it("open from the shape library without a selection and are kept under Recently used", () => {
    expect(toolbar).toContain("if (canHolePattern || threadInsertActive || !hasSelection) {");
    expect(toolbar).toContain("storeRecentShape(shape.id);");
    expect(toolbar).toContain("disabled={LIBRARY_TOOL_IDS.has(shape.id) && !canHolePattern && !threadInsertActive && hasSelection}");
  });

  const keys = ["threadInsert.step.next", "threadInsert.done", "threadInsert.status.pickPart", "magnetPocket.step.next", "magnetPocket.status.pickPart"];
  const messageDir = fileURLToPath(new URL("../../apps/web/src/lib/", import.meta.url));
  const languages = readdirSync(messageDir).filter((name) => /^messages\.[a-z-]+\.ts$/.test(name));

  it("have their new texts in every language, the count kept in the step lines", () => {
    expect(languages.length).toBeGreaterThan(20);
    for (const file of languages) {
      const text = readFileSync(messageDir + file, "utf8");
      for (const key of keys) expect(text, `${file} ${key}`).toMatch(new RegExp(`"${key.replace(/\./g, "\\.")}": "[^"]+"`));
      for (const key of ["threadInsert.step.next", "magnetPocket.step.next"]) {
        expect(text.match(new RegExp(`"${key.replace(/\./g, "\\.")}": "([^"]+)"`))?.[1], `${file} ${key}`).toContain("{count}");
      }
    }
  });

  it("are explained in every guide language", () => {
    const guideDir = fileURLToPath(new URL("../../docs/guide/", import.meta.url));
    const guides = readdirSync(guideDir).filter((name) => name !== "images" && !name.includes("."));
    expect(guides.length).toBeGreaterThan(20);
    for (const language of guides) {
      const chapter = readdirSync(guideDir + language).find((name) => name.startsWith("04-"))!;
      const text = readFileSync(`${guideDir}${language}/${chapter}`, "utf8");
      const insert = text.split("\n").find((line) => line.includes("{{ui:threadInsert.apply}}"))!;
      const magnet = text.split("\n").find((line) => line.includes("{{ui:magnetPocket.apply}}"))!;
      expect(insert, language).toContain("{{ui:threadInsert.done}}");
      expect(magnet, language).toContain("{{ui:threadInsert.done}}");
      expect(magnet, language).toContain("{{ui:threadInsert.repick}}");
    }
  });
});

describe("the tools are put down when their part is out of reach (Antigravity, review of #2515)", () => {
  it("closes them on another build plate or project and when the selection is locked", () => {
    expect(editor).toContain("useEffect(() => closeThreadInsert, [projectId, buildPlates.active, closeThreadInsert]);");
    const locked = body("const wasSelectionLockedRef = useRef(selectionLocked);", "}, [closeThreadInsert, edgeModifier,");
    expect(locked).toContain("closeThreadInsert();");
  });
});
