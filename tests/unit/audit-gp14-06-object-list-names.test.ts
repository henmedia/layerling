import { describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { sortObjectList } from "@/lib/objectListSearch";
import {
  archPartLibraryAssets,
  displayShapeName,
  displayShapeNameIn,
  hasOwnShapeName,
  libraryShapeAssets,
  makeShapeFromAsset,
  shapeAssetLabel,
  toolbarShapeAssets,
} from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp14-06: indexed shape name lookups and single-pass sortObjectList", () => {
  it("displayShapeNameIn and hasOwnShapeName agree with every catalogue asset in en and de", async () => {
    const allAssets = [...toolbarShapeAssets, ...libraryShapeAssets, ...archPartLibraryAssets];
    for (const lang of ["en", "de"] as const) {
      await setLanguage(lang, false);
      for (const asset of allAssets) {
        const shape = makeShapeFromAsset(asset, { x: 0, z: 0 });
        expect(hasOwnShapeName(shape)).toBe(false);
        const shown = displayShapeNameIn(lang, shape);
        expect(shown.length).toBeGreaterThan(0);
        // Typing the localized default label must also count as not having an own name.
        if (shape.kind !== "archPart") {
          expect(hasOwnShapeName({ ...shape, name: shapeAssetLabel(asset, lang) })).toBe(false);
        }
        // Custom name must be preserved verbatim and count as own name.
        const custom = { ...shape, name: `Custom ${asset.id}` };
        expect(hasOwnShapeName(custom)).toBe(true);
        expect(displayShapeName(custom)).toBe(`Custom ${asset.id}`);
      }
    }
    await setLanguage("en", false);
  });

  it("sortObjectList evaluates hasOwnName once per shape and name once per named shape", () => {
    const shapes: WorkplaneShape[] = Array.from({ length: 100 }, (_, index) => ({
      id: `s-${index}`,
      name: index % 2 === 0 ? `Part ${100 - index}` : "Box",
      kind: "box",
      color: "#12a4cc",
      x: 0,
      z: 0,
      size: 10,
      width: 10,
      depth: 10,
      height: 10,
      rotation: 0,
    }));
    let ownCalls = 0;
    let nameCalls = 0;
    const sorted = sortObjectList(
      shapes,
      "name",
      (shape) => {
        ownCalls += 1;
        return hasOwnShapeName(shape);
      },
      (shape) => {
        nameCalls += 1;
        return displayShapeName(shape);
      },
      "en",
    );
    expect(ownCalls).toBe(100);
    expect(nameCalls).toBe(50);
    // Named shapes come first in numeric order ("Part 2" before "Part 10"), then unnamed in original order.
    expect(sorted[0].name).toBe("Part 2");
    expect(sorted[1].name).toBe("Part 4");
    expect(sorted[4].name).toBe("Part 10");
    expect(sorted[49].name).toBe("Part 100");
    expect(sorted[50].id).toBe("s-1");
    expect(sorted[99].id).toBe("s-99");
  });
});
