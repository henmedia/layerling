import { describe, expect, it } from "vitest";
import { analyseCatalogue } from "../../scripts/i18n-status.mjs";

describe("audit gp2-04: i18n-status prototype and non-counted plural suffix guards", () => {
  it("rejects Object.prototype keys and prototype-derived plural suffix keys as unknown", () => {
    const english = { "common.save": "Save", "status.deletedMany": "Deleted {count} shapes" };
    const catalogue = {
      "common.save": "Speichern",
      "status.deletedMany": "{count} Formen gelöscht",
      "toString.few": "prototype leak",
      "constructor.one": "prototype leak",
    };
    const result = analyseCatalogue(english, catalogue);
    expect(result.unknown).toEqual(["toString.few", "constructor.one"]);
  });

  it("rejects plural suffixes on English keys that do not carry {count}", () => {
    const english = {
      "mold.pieces": "Mold pieces",
      "mold.pieces.two": "2 pieces",
      "status.deletedMany": "Deleted {count} shapes",
    };
    const catalogue = {
      "mold.pieces": "Formteile",
      "mold.pieces.two": "2 Teile",
      "mold.pieces.few": "Einige Teile",
      "status.deletedMany": "Usunięto {count} obiektów",
      "status.deletedMany.few": "Usunięto {count} obiekty",
    };
    const result = analyseCatalogue(english, catalogue);
    expect(result.unknown).toEqual(["mold.pieces.few"]);
    expect(result.mismatched).toEqual([]);
  });
});
