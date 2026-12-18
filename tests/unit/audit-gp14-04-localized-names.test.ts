import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ObjectListPanel } from "@/components/workplane/ObjectListPanel";
import { ensureLanguageLoaded, setLanguage } from "@/lib/i18n";
import { displayShapeName, libraryAssetCustomization, libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp14-04: localized default names in ObjectListPanel and shellPocketParts", () => {
  beforeAll(async () => {
    await ensureLanguageLoaded("de");
    await ensureLanguageLoaded("ar");
  });

  afterEach(() => {
    setLanguage("en");
  });

  it("ObjectListPanel shows displayShapeName for cleared-name roof, washer, and archPart across DE -> EN -> AR", () => {
    const roofAsset = libraryShapeAssets.find((a) => a.id === "roof")!;
    const washerAsset = libraryShapeAssets.find((a) => a.id === "washer")!;
    const archAsset = libraryShapeAssets.find((a) => a.id === "archPart")!;
    const boxAsset = toolbarShapeAssets.find((a) => a.id === "box")!;

    const roof: WorkplaneShape = { ...makeShapeFromAsset(roofAsset, undefined, libraryAssetCustomization(roofAsset)), id: "roof-1", name: "" };
    const washer: WorkplaneShape = { ...makeShapeFromAsset(washerAsset), id: "washer-1", name: "" };
    const arch: WorkplaneShape = { ...makeShapeFromAsset(archAsset), id: "arch-1", name: "" };
    const plainBox: WorkplaneShape = { ...makeShapeFromAsset(boxAsset), id: "box-1", name: "" };
    const custom: WorkplaneShape = { ...makeShapeFromAsset(boxAsset), id: "custom-1", name: "Box 2" };

    for (const lang of ["de", "en", "ar"] as const) {
      setLanguage(lang);
      const markup = renderToStaticMarkup(createElement(ObjectListPanel, {
        shapes: [roof, washer, arch, plainBox, custom],
        selectedIds: [],
        onSelectShape: () => {},
        onToggleVisibility: () => {},
        onToggleLock: () => {},
        onDeleteShape: () => {},
        onRenameShape: () => {},
      } as never));
      expect(markup).toContain(displayShapeName(roof));
      expect(markup).toContain(displayShapeName(washer));
      expect(markup).toContain(displayShapeName(arch));
      expect(markup).toContain(displayShapeName(plainBox));
      expect(markup).toContain("Box 2");
    }
  });

  it("shellPocketParts memo depends on interface language so DE -> EN -> AR switches update part names", () => {
    const src = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const match = /const shellPocketParts = useMemo\([\s\S]*?\[([^\]]*)\]\);/.exec(src);
    expect(match).not.toBeNull();
    expect(match![1]).toMatch(/language|Language/);
  });
});
