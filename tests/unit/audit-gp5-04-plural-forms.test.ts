import { describe, expect, it } from "vitest";
import { MESSAGES_RU } from "@/lib/messages.ru";
import { MESSAGES_SL } from "@/lib/messages.sl";
import { catalogueOf, SEVERAL_PLURALS_LANGUAGES } from "./everyLanguage.fixtures";

describe("audit gp5-04: count-invariant wording in non-tPlural messages", () => {
  it("uses the same invariant unit suffix in array.gridTotalLayers as array.gridTotal", () => {
    for (const lang of SEVERAL_PLURALS_LANGUAGES) {
      const catalogue = catalogueOf(lang);
      const gridSuffix = catalogue["array.gridTotal"].split("{count}")[1];
      const layersSuffix = catalogue["array.gridTotalLayers"].split("{count}")[1];
      expect(layersSuffix, `${lang}:array.gridTotalLayers`).toBe(gridSuffix);
    }
  });

  it("places {columns} after the noun in lid.splitLids so 2-4 compartments do not take genitive plural", () => {
    // Hebrew keeps the count before the noun: its plural is the same from two on.
    for (const lang of SEVERAL_PLURALS_LANGUAGES.filter((language) => language !== "he")) {
      const catalogue = catalogueOf(lang);
      expect(catalogue["lid.splitLids"], `${lang}:lid.splitLids`).toMatch(/:\s*\{columns\}\.$/);
    }
  });

  it("uses count-invariant nominative singular after {count}× in sl/ru pipeClamp hardware hints", () => {
    expect(MESSAGES_SL["pipeClamp.hardwarePClip"]).toContain("{count}× stenski vijak ");
    expect(MESSAGES_RU["pipeClamp.hardwarePClip"]).toContain("{count}× настенный шуруп ");
    expect(MESSAGES_RU["pipeClamp.hardwareStrap"]).toContain("{count}× шуруп для стены ");
  });
});
