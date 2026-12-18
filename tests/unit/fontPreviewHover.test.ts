import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { onTextFontPreview, previewTextFont } from "@/lib/fontPreviewEvents";

const read = (path: string) => readFileSync(path, "utf8");

describe("font preview on hover (Discussion #2835)", () => {
  it("tells the listeners the font and its end, and stops after unsubscribing", () => {
    const seen: Array<string | null> = [];
    const off = onTextFontPreview((font) => seen.push(font));
    previewTextFont("Serif");
    previewTextFont(null);
    off();
    previewTextFont("Script");
    expect(seen).toEqual(["Serif", null]);
  });

  it("is wired from the main text's font list to the view, and only draws the text, never writes the design", () => {
    const inspector = read("apps/web/src/components/workplane/ShapeInspector.tsx");
    expect(inspector).toContain("textFontProperty(shape, onUpdate, true)");
    expect(inspector).toContain("onPreview={previewFont ? previewTextFont : undefined}");
    const picker = read("apps/web/src/components/workplane/FontPicker.tsx");
    expect(picker).toContain("onPreviewRef.current?.(null)");
    const viewport = read("apps/web/src/components/WorkplaneViewport.tsx");
    expect(viewport).toContain("onTextFontPreview(");
    expect(viewport).toContain("{ ...shape, font: fontPreview.font }");
    expect(viewport).toContain("shownShapes,");
  });
});
