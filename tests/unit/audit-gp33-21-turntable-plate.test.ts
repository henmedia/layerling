import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/* Another build plate chosen while the presentation turns: it went on round the parts of the plate before (gp33-03, open). */

const read = (file: string) => readFileSync(resolve("apps/web/src/components", file), "utf8");

describe("The turntable and the current build plate", () => {
  it("is told of another plate while it turns, after the view went to that plate", () => {
    const source = read("LayerlingEditor.tsx");
    const start = source.indexOf("const turntablePlateRef = useRef(buildPlates.active);");
    expect(start).toBeGreaterThan(0);
    const effect = source.slice(start, source.indexOf("}, [buildPlates.active, turntable]);", start));
    expect(effect.length).toBeLessThan(1200);
    expect(effect).toContain("if (turntableRef.current) window.layerlingTurntable?.(true, turntableIds());");
    expect(effect).toContain("window.clearTimeout(timer)");
  });

  it("slides to the middle again when asked while it turns, without starting anew", () => {
    const source = read("WorkplaneViewport.tsx");
    const start = source.indexOf("window.layerlingTurntable = (on, onlyIds) => {");
    const body = source.slice(start, source.indexOf("return { on: Boolean(turntableRef.current) };", start));
    expect(body).toMatch(/if \(on === true\) \{\s*(?:\/\/.*\s*)*if \(!turntableRef\.current\) \{\s*letGoOfHeldView\(\);\s*turntableRef\.current = \{ at: performance\.now\(\), held: false \};\s*\}/);
    expect(body.indexOf("panCameraTo(")).toBeGreaterThan(body.indexOf("held: false };"));
  });
});
