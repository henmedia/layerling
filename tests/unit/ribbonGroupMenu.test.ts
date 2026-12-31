import { describe, expect, it } from "vitest";
import { ribbonGroupNeighbours } from "@/components/workplane/RibbonGroupMenu";
import { forgetRequestedSettingsSection, requestedSettingsSection, requestSettingsSection } from "@/lib/settingsSectionRequest";

describe("menu of a ribbon group (Discussion #3227)", () => {
  const order = ["clipboard", "history", "shapes", "visibility", "combine"];

  it("moves past the groups shown, over one taken out", () => {
    expect(ribbonGroupNeighbours(order, ["clipboard", "shapes", "combine"], "shapes")).toEqual({ left: "clipboard", right: "combine" });
  });

  it("has no neighbour at either end, and none for the favourites, which have no place of their own", () => {
    expect(ribbonGroupNeighbours(order, order, "clipboard")).toEqual({ left: null, right: "history" });
    expect(ribbonGroupNeighbours(order, order, "combine")).toEqual({ left: "visibility", right: null });
    expect(ribbonGroupNeighbours(order, [...order, "favorites"], "favorites")).toEqual({ left: null, right: null });
  });

  it("asks the settings window for the Ribbon area once", () => {
    requestSettingsSection("ribbon");
    expect(requestedSettingsSection()).toBe("ribbon");
    forgetRequestedSettingsSection();
    expect(requestedSettingsSection()).toBeNull();
  });
});
