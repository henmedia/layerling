import { describe, expect, it } from "vitest";
import { withToolsCatalogue } from "../../scripts/tools-catalogue/load.mjs";
import { renderPage } from "../../scripts/tools-catalogue/page.mjs";

describe("audit gp57-50: tools catalogue completeness, hints, RTL isolation & index", () => {
  it("includes stencilBridges, complete workspace settings & metadata, real property hints, and disambiguated index/RTL markup", async () => {
    await withToolsCatalogue(async (collectLanguage) => {
      const en = await collectLanguage("en");
      const de = await collectLanguage("de");
      const ar = await collectLanguage("ar");

      // 1. stencilBridges must appear in Chapter 3 across languages.
      for (const cat of [en, de, ar]) {
        const tools = cat.chapters[2].groups.flatMap((g: { rows: { id: string; name: string; hint: string }[] }) => g.rows);
        const stencil = tools.find((r: { id: string }) => r.id === "stencilBridges");
        expect(stencil, `${cat.language}: missing stencilBridges`).toBeDefined();
        expect(stencil.name.length).toBeGreaterThan(0);
        expect(stencil.hint).not.toBe(stencil.name);
      }

      // 2. Workspace settings: softLighting typo fixed, ~33 previously blank settings populated,
      //    sub-component & alt-hint settings collected, non-setting workspace.shapeDetails excluded.
      const wsRows = en.chapters[0].groups.flatMap((g: { rows: { id: string; start: string; values: string; hint: string }[] }) => g.rows);
      const wsById = new Map(wsRows.map((r: { id: string }) => [r.id, r]));

      expect(wsById.has("workspace.shapeDetails")).toBe(false);

      const mustExist = [
        "workspace.softLighting",
        "workspace.booleanTriangleLimit",
        "workspace.mouseScheme",
        "workspace.spaceMouse",
        "workspace.spaceMouse3dx",
        "workspace.spaceMouseStopAtTop",
        "workspace.spaceMouseSpeed",
        "workspace.ribbonButtons",
        "workspace.ribbonMore",
        "favorites.title",
        "favorites.float",
        "workspace.viewBarButtons",
        "workspace.printerPlay",
        "workspace.fitTestBase",
      ];
      for (const id of mustExist) {
        expect(wsById.has(id), `missing workspace setting ${id}`).toBe(true);
      }

      const mustHaveRealMeta = [
        "workspace.softLighting",
        "workspace.holeColor",
        "workspace.flushFaces",
        "workspace.showRotationAngles",
        "workspace.rotationArrowsOnPlate",
        "workspace.showSlideArrows",
        "workspace.showHoverHints",
        "workspace.hoverHintsOffOnWorkplaneOnly",
        "workspace.showToolCards",
        "workspace.startInPerspective",
        "workspace.startWithScrollbars",
        "workspace.showViewBar",
        "workspace.measureBar",
        "workspace.viewBarOpensOnHover",
        "workspace.showStepNotices",
        "workspace.viewCubeKeepsTurn",
        "workspace.viewCubeLocksSideView",
        "workspace.viewCentredOnOpenArea",
        "workspace.shadowStrength",
        "workspace.shadowSoftness",
        "workspace.shadeContrast",
        "workspace.booleanTriangleLimit",
        "workspace.mouseScheme",
        "workspace.frameByDirection",
        "workspace.showShapeWorkplaneWhileMoving",
        "workspace.spaceMouse3dx",
        "workspace.spaceMouseStopAtTop",
        "workspace.spaceMouseSpeed",
        "workspace.ribbonMore",
        "favorites.float",
        "workspace.scale",
        "workspace.showFieldStepButtons",
        "workspace.wheelFieldStep",
        "workspace.wheelDragStep",
        "workspace.wheelTurnStep",
        "workspace.browserBackLeaves",
        "workspace.startWithCornerRuler",
        "workspace.startCornerRulerPlace",
        "workspace.printer",
        "workspace.printerPlay",
        "workspace.fitTestBase",
        "workspace.size",
        "workspace.customLimit",
      ];
      for (const id of mustHaveRealMeta) {
        const row = wsById.get(id) as { start: string; values: string } | undefined;
        expect(row, `missing row ${id}`).toBeDefined();
        expect(row!.start === "—" && row!.values === "—", `${id} still has placeholder start/values`).toBe(false);
      }

      expect((wsById.get("workspace.softLighting") as { start: string }).start).toBe("Off");
      expect((wsById.get("workspace.shadowStrength") as { start: string; values: string }).start).toBe("100 %");
      expect((wsById.get("workspace.booleanTriangleLimit") as { start: string }).start).toContain("250");
      expect((wsById.get("workspace.spaceMouseSpeed") as { start: string }).start).toBe("5");
      expect((wsById.get("workspace.ribbonMore") as { start: string }).start).toBe("On");
      expect((wsById.get("workspace.wheelDragStep") as { values: string }).values).toContain("0.0001");

      // 3. Chapter 2 property cards must have real localized descriptions (never echo their own title,
      //    and Surface texture must not reuse "Copy the selected body's texture").
      const propRows = en.chapters[1].groups[0].rows as { id: string; label: string; values: string; hint: string }[];
      const propById = new Map(propRows.map((r) => [r.id, r]));
      for (const row of propRows) {
        expect(row.hint, `${row.id} echoes its own title`).not.toBe(row.label);
        expect(row.hint.trim().length, `${row.id} empty hint`).toBeGreaterThan(row.label.length);
      }
      expect(propById.get("prop-surface")?.hint.toLowerCase()).not.toContain("copy");
      expect(propById.get("prop-slope")?.values).not.toBe("—");

      // 4. Rendered HTML disambiguates duplicate index entries (e.g. History in Ch.1 & Ch.4)
      //    and isolates separated LTR items / numeric ranges cleanly for RTL.
      const arHtml = renderPage({ ...ar, wordmark: "data:image/svg+xml;base64," });
      expect(arHtml).toContain("chapterTitle");
      expect(arHtml).toContain("isolatedParts");
      expect(arHtml).toContain('/\\([^)]*\\d[^)]*\\)/g');
      expect(arHtml).toContain('/^(.+?)\\s+(\\([^)]+\\))$/');
    }, { requireGuide: false });
  }, 60_000);
});
