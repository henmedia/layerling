import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The face tools' reads in the editor (LayerlingEditor.tsx) go through faceReadPositionsOffThread
 * and a click can stop waiting; no test mounts the editor, so its source is read here, spaces folded.
 */
const editor = readFileSync(fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)), "utf8").replace(/\s+/g, " ");

function body(start: string, end: string) {
  const from = editor.indexOf(start);
  return editor.slice(from, editor.indexOf(end, from));
}

describe("the face tools' reads in the editor", () => {
  it("read every face through faceReadPositionsOffThread, the clicks through faceReadForClick", () => {
    // The hole pattern, the Face tool, the support rib (#1385), and the thread insert / magnet pocket tool.
    expect(editor.match(/await faceReadForClick\(source, fingerprint, pickAbort\.signal\)/g)).toHaveLength(4);
    // push_face reads the body once for all its faces.
    expect(editor).toContain("const positions = await faceReadPositionsOffThread(target, geometryAbortRef.current?.signal);");
    expect(editor).toContain("readPerforableFace(positions, pick.point, pick.normal)");
    // support_rib reads a flat face, perforate_face a flat face or a round wall (#1393).
    expect(editor.match(/read(?:Perforable|HolePattern)Face\(await faceReadPositionsOffThread\(target, geometryAbortRef\.current\?\.signal\), point, normal\)/g)).toHaveLength(2);
    // thread_insert (#1828), drilling_jig (#3241) and magnet_pocket read the body once and reuse its triangles to move to the face centre; the magnet
    // pocket's read also takes a direction that rounding left a hair off (magnetPocketGeometry.ts).
    expect(editor.match(/const triangles = await faceReadPositionsOffThread\(target, geometryAbortRef\.current\?\.signal\); const read = read(?:HolePattern|Magnet)Face\(triangles, point, normal\);/g)).toHaveLength(3);
    expect(editor).not.toMatch(/faceReadMesh|faceReadPositions\(/);
  });

  // A hidden body is left out of a group's cut: it stood uncut beside its own hole (Antigravity).
  it("asks for a hidden body to be shown before the AI's command puts a hole or a pocket into it", () => {
    expect(editor).toContain('if (target.hidden) throw new Error("Show the object before making a hole in it");');
    expect(editor).toContain('if (target.hidden) throw new Error("Show the object before making a pocket in it");');
  });

  for (const [name, start, tool, run, abort, missed] of [
    ["hole pattern", "const pickHolePatternFace", "holePatternTool", "holePatternPickRunRef", "holePatternPickAbortRef", "status.holePatternMissed"],
    ["Face tool", "const pickFaceToolFace", "faceTool", "faceToolPickRunRef", "faceToolPickAbortRef", "status.faceToolMissed"],
    ["support rib", "const pickSupportRibFace", "supportRibTool", "supportRibPickRunRef", "supportRibPickAbortRef", "status.supportRibMissed"],
  ]) {
    const end = `}, [faceReadForClick, ${tool}]);`;
    it(`stops the ${name}'s click before it waiting on any new click, keeps its own to stop, and drops a stale answer`, () => {
      const pick = body(start, end);
      const callOff = pick.indexOf(`${abort}.current?.abort();`);
      const kept = pick.indexOf(`${abort}.current = pickAbort;`);
      expect(callOff).toBeGreaterThan(-1);
      expect(callOff).toBeLessThan(pick.indexOf(missed));
      expect(kept).toBeGreaterThan(callOff);
      expect(kept).toBeLessThan(pick.indexOf("await faceReadForClick"));
      expect(pick).toMatch(new RegExp(`catch \\(error\\) \\{ if \\(${run}\\.current === run\\) setNotice\\(localizedError`));
      expect(pick).toContain(`if (${run}.current !== run || !latest || projectShapesFingerprint([latest]) !== fingerprint) return;`);
    });

    it(`stops the ${name}'s click waiting when the tool closes or the editor goes`, () => {
      // The Face tool keeps picking as long as it is open.
      expect(editor).toContain(`${tool === "faceTool" ? "if (!faceTool)" : '!== "pick")'} ${abort}.current?.abort(); }, [${tool}]);`);
      expect(body("return () => { geometryBusyRef.current = false; unsubscribe();", "}, [dismissNotice, setNotice]);")).toContain(`${abort}.current?.abort();`);
    });
  }
});
