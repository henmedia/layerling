import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GridEyeIcon } from "@/components/GridEyeIcon";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";

const read = (relative: string) => readFileSync(fileURLToPath(new URL(`../../${relative}`, import.meta.url)), "utf8");

const SLASH = 'd="M4 2.5 20 12.5"';

describe("the grid-and-eye icon", () => {
  it("draws the plate, its grid and the eye on Lucide's 24 grid", () => {
    const markup = renderToStaticMarkup(createElement(GridEyeIcon));
    expect(markup).toContain('viewBox="0 0 24 24"');
    expect(markup).toContain('stroke="currentColor"');
    expect(markup).toContain('d="M12 14 22 18 12 22 2 18Z"');
    expect(markup).toContain('d="M7 16 17 20M17 16 7 20"');
    expect(markup).toContain("<circle");
    expect(markup).not.toContain(SLASH);
  });

  it("strikes the eye through only when crossed", () => {
    expect(renderToStaticMarkup(createElement(GridEyeIcon, { crossed: true }))).toContain(SLASH);
    expect(renderToStaticMarkup(createElement(GridEyeIcon, { crossed: false }))).not.toContain(SLASH);
  });

  it("takes size, stroke width and passes other props through", () => {
    const markup = renderToStaticMarkup(createElement(GridEyeIcon, { size: 25, strokeWidth: 2.1, "aria-hidden": "true" }));
    expect(markup).toContain('width="25"');
    expect(markup).toContain('height="25"');
    expect(markup).toContain('stroke-width="2.1"');
    expect(markup).toContain('aria-hidden="true"');
    // The thin grid lines keep their own width whatever the outline is.
    expect(markup).toContain('stroke-width="1.5"');
  });

  it("does not leak crossed onto the svg element", () => {
    expect(renderToStaticMarkup(createElement(GridEyeIcon, { crossed: true }))).not.toContain("crossed");
  });
});

describe("hiding the workplane from the camera bar", () => {
  const viewport = read("apps/web/src/components/WorkplaneViewport.tsx");
  const button = viewport.slice(
    viewport.indexOf('<div className="workplane-display-control-group">'),
    viewport.indexOf('<div className="workplane-control-group">'),
  );

  it("sits right below the orthographic button, above Place workplane", () => {
    const ortho = viewport.indexOf("onClick={toggleProjection}");
    const display = viewport.indexOf('<div className="workplane-display-control-group">');
    const place = viewport.indexOf('<div className="workplane-control-group">');
    expect(ortho).toBeGreaterThan(-1);
    expect(display).toBeGreaterThan(ortho);
    expect(place).toBeGreaterThan(display);
  });

  it("is a pressed toggle named for what a click does next", () => {
    expect(button).toContain("aria-pressed={workplaneLayerHidden}");
    // With a workplane on a face showing it is the build plate's switch (Discussion #1714).
    expect(button).toContain("aria-label={platesSwitchLabel}");
    expect(viewport).toContain('t(workplaneLayerHidden ? "camera.showBuildPlate" : "camera.hideBuildPlate")');
    expect(viewport).toContain('t(workplaneLayerHidden ? "camera.showWorkplane" : "camera.hideWorkplane")');
    expect(button).toContain("setWorkplaneLayerHidden((current) => !current)");
    expect(button).toContain("crossed={workplaneLayerHidden}");
  });

  it("hides the plates, also on a scene built while it is hidden", () => {
    // On a change: the plates with grid and labels; a face workplane stays (Discussion #1714, showWorkplanePlates).
    expect(viewport).toMatch(/showWorkplanePlates\(state\.workplaneLayer, !workplaneLayerHidden\);\s*state\.needsRender = true;\s*\}, \[workplaneLayerHidden\]\);/);
    // On a new scene: read through the ref. The effect above runs before the
    // scene exists on mount, so this is what hides a plate built while hidden.
    expect(viewport).toMatch(/threeRef\.current = state;\s*rebuildWorkplane\([^\n]*\);\s*showWorkplanePlates\(state\.workplaneLayer, !workplaneLayerHiddenRef\.current\);/);
    expect(viewport).toContain("workplaneLayerHiddenRef.current = workplaneLayerHidden;");
  });

  it("keeps the face workplane's eye under its own name", () => {
    expect(viewport).toContain('workplaneHidden ? t("camera.showFaceWorkplane") : t("camera.hideFaceWorkplane")');
  });

  it("joins the tools in the two-column bar of a flat window, so plus and minus stay side by side", () => {
    const css = read("apps/web/src/app/globals.css");
    const blocks = css.split("@container workplane (max-height: ").slice(1).filter((block) => block.includes("camera-controls"));
    // Small, medium and large, each with and without the measuring tools, shrunk and at full size (Discussion #2220).
    expect(blocks).toHaveLength(12);
    for (const block of blocks) {
      expect(block).toMatch(/\.camera-controls[^{]* > \.camera-group \{\s*display: grid;\s*grid-template-columns: repeat\(2, auto\);\s*grid-column: 1 \/ -1;/);
    }
  });

  it("lets a view bar without the measuring tools stay in one column on a lower view (Discussion #2220)", () => {
    expect(viewport).toContain('viewBars.measureBar ? "without-measure-tools" : ""');
    const css = read("apps/web/src/app/globals.css");
    for (const size of ['html[data-toolbar-size="small"]', "html:not([data-toolbar-size])", 'html[data-toolbar-size="large"]']) {
      const withTools = `${size} .camera-controls:not(.without-measure-tools):not(.measure-bar)`;
      const withoutTools = `${size} .camera-controls.without-measure-tools`;
      expect(css).toContain(withTools + " {\n    display: grid");
      expect(css).toContain(withoutTools + " {\n    display: grid");
    }
    // Large, measured: 1160 px of view with the tools, 1005 without; each threshold a little above.
    expect(css).toMatch(/@media \(min-height: 1036px\) \{\n@container workplane \(max-height: 1170px\) \{\n  html\[data-toolbar-size="large"\] \.camera-controls:not\(\.without-measure-tools\):not\(\.measure-bar\)/);
    expect(css).toMatch(/@media \(min-height: 1036px\) \{\n@container workplane \(max-height: 1015px\) \{\n  html\[data-toolbar-size="large"\] \.camera-controls\.without-measure-tools/);
  });

  it("keeps the measuring tools' own bar in one column: the view bar's rules leave it out (Discussion #2220)", () => {
    const css = read("apps/web/src/app/globals.css");
    // The measure bar is a .camera-controls without the class without-measure-tools; every rule for a view bar with the
    // tools must leave it out, or it weighs more than its own one-column rule and folds into two columns.
    expect(css).not.toMatch(/\.camera-controls:not\(\.without-measure-tools\)(?!:not\(\.measure-bar\))/);
    expect(css).toContain(".workplane-stage > .camera-controls.measure-bar {\n  display: flex;");
  });
});

describe("workplane visibility labels and guide", () => {
  it("names the two eyes differently in every language", () => {
    for (const messages of [MESSAGES_EN, MESSAGES_DE]) {
      const names = [
        messages["camera.hideWorkplane"],
        messages["camera.showWorkplane"],
        messages["camera.hideFaceWorkplane"],
        messages["camera.showFaceWorkplane"],
      ];
      expect(names.every(Boolean)).toBe(true);
      expect(new Set(names).size).toBe(names.length);
    }
    expect(MESSAGES_EN["camera.hideWorkplane"]).toBe("Hide workplane");
    expect(MESSAGES_EN["camera.showWorkplane"]).toBe("Show workplane");
  });

  it("describes the button in the view bar section of both guides", () => {
    const chapters = {
      "docs/guide/en/02-view-and-workplane.md": "### The view bar",
      "docs/guide/de/02-ansicht-und-arbeitsebene.md": "### Die Ansichtsleiste",
    };
    for (const [chapter, heading] of Object.entries(chapters)) {
      const text = read(chapter);
      const start = text.indexOf(heading);
      expect(start, chapter).toBeGreaterThan(-1);
      const bar = text.slice(start, text.indexOf("\n## ", start));
      expect(bar, chapter).toContain("{{ui:camera.hideWorkplane}}");
      expect(bar.indexOf("{{ui:camera.hideWorkplane}}"), chapter).toBeLessThan(bar.indexOf("{{ui:camera.placeWorkplane}}"));
    }
  });
});
