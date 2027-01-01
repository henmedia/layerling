import { describe, expect, it } from "vitest";
import { libraryShapeAssets } from "@/lib/shapeCatalog";
import texts from "../../docs/shape-catalogue/texts.en.json";

// The shape catalogue (npm run shapes:pdf) says what each shape is for: a new library entry brings its two lines along,
// or the catalogue cannot be built when the release is due.
describe("shape catalogue texts", () => {
  const entries: Record<string, { about: string; example: string }> = texts;

  it("has a purpose and an example for every library entry", () => {
    const missing = libraryShapeAssets.map((shape) => shape.id).filter((id) => !entries[id]?.about?.trim() || !entries[id]?.example?.trim());
    expect(missing).toEqual([]);
  });

  it("has no text for an entry the library does not know", () => {
    const known = new Set(libraryShapeAssets.map((shape) => shape.id));
    expect(Object.keys(entries).filter((id) => !known.has(id))).toEqual([]);
  });
});
