import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/* GP34: what one sketch started while it was open does not land in the next one. */
const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
const from = (anchor: string, start = 0) => {
  const at = editor.indexOf(anchor, start);
  expect(at, anchor).toBeGreaterThan(-1);
  return at;
};
const between = (first: string, last: string) => {
  const start = from(first);
  return editor.slice(start, from(last, start + first.length));
};
const LEFT = "if (sketchSessionRef.current !== session) return;";

describe("a sketch left while its body is built (gp34-69)", () => {
  it("counts every sketch opened and left", () => {
    const begin = between("const beginSketch = useCallback", "const beginSketchEdit = useCallback");
    expect(begin).toContain("sketchSessionRef.current += 1;");
    // The build of the sketch before no longer holds back Finish in this one.
    expect(begin).toContain("sketchFinishBusyRef.current = false;");
    expect(between("const cancelSketch = useCallback", "setSketchActive(false);")).toContain("sketchSessionRef.current += 1;");
    expect(between("if (sketchActive && sketchDraftOpenForRef.current &&", "setSketchActive(false);")).toContain("sketchSessionRef.current += 1;");
  });

  it("neither closes the next sketch, marks open ends in it nor lets its Finish go twice", () => {
    const finish = editor.slice(from("const finishSketch = useCallback"));
    const started = finish.indexOf("const session = sketchSessionRef.current;");
    const failed = finish.indexOf("} catch (error) {", started);
    expect(started).toBeGreaterThan(-1);
    expect(started).toBeLessThan(finish.indexOf("await sketchBodyAsOperation"));
    expect(finish.slice(failed, finish.indexOf("markOpenEnds(", failed))).toContain(LEFT);
    const end = finish.indexOf("} finally {", failed);
    expect(finish.slice(end, end + 120)).toContain("if (sketchSessionRef.current === session) sketchFinishBusyRef.current = false;");
    expect(finish.slice(end, finish.indexOf("if (edited) {", end))).toContain(LEFT);
  });

  it("puts a picture or an SVG read for one sketch into no other", () => {
    for (const [start, wait] of [["const addSketchImageFile = useCallback", "await prepareImportedImage(file)"], ["const importSketchSvgFile = useCallback", "await file.arrayBuffer()"]]) {
      const read = from(wait, from(start));
      expect(editor.slice(read, from("const latest = sketchHistoryRef.current", read))).toContain(LEFT);
      // Nor what went wrong with it.
      const failed = from("} catch (error) {", read);
      expect(editor.slice(failed, from("setNotice(", failed))).toContain(LEFT);
    }
  });
});
