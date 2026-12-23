import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

// The editor hands its shapes to the page 120 ms after a change. A build plate added in that time made the page render
// anew with the shapes it still had, and the first change to a design was wiped with its history.
describe("Audit gp6-06: the first change to a design survives a new render of the page", () => {
  it("remembers the shapes taken from the page as an echo, so the same ones coming again change nothing", () => {
    const start = editorSource.indexOf("const incomingSerialized = projectShapesFingerprint(incoming);");
    expect(start).toBeGreaterThan(-1);
    const effect = editorSource.slice(start, editorSource.indexOf("shapesRef.current = incoming;", start));
    const guard = effect.indexOf("incomingSerialized === lastProjectShapesEchoRef.current");
    const remembered = effect.indexOf("lastProjectShapesEchoRef.current = incomingSerialized;");
    expect(guard).toBeGreaterThan(-1);
    expect(remembered).toBeGreaterThan(guard);
    expect(remembered).toBeLessThan(effect.indexOf("projectShapesFingerprint(shapesRef.current)", guard));
  });
});
