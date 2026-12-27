import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { EdgeModifierPanel } from "@/components/workplane/EdgeModifierPanel";
import { setLanguage, t } from "@/lib/i18n";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

function panel(state: { prepared: boolean; busy: boolean; error: string | null }) {
  const noop = () => {};
  return renderToStaticMarkup(createElement(EdgeModifierPanel, {
    kind: "fillet", amount: 1, maxAmount: 10, chamferAngle: 45, quality: "standard", sharpAngle: 25,
    workspace: DEFAULT_WORKPLANE_WORKSPACE, tangentChain: true, onlyVisibleEdges: false, plateOverhang: null,
    preserveEdgeSize: false, targetName: "Box", groupedCount: 0, appliedFeatureCount: 0, reversibleFeatureCount: 0,
    historyOptions: [], selectedCount: 0, availableCount: 0, concave: false, ...state,
    onAmountChange: noop, onChamferAngleChange: noop, onQualityChange: noop, onSharpAngleChange: noop,
    onTangentChainChange: noop, onOnlyVisibleEdgesChange: noop, onPreserveEdgeSizeChange: noop, onSelectAll: noop,
    onClear: noop, onRemoveFeature: noop, onApply: noop, onCancel: noop,
  }));
}

beforeAll(async () => { await setLanguage("en", false); });

describe("the edge panel once the CAD kernel did not load", () => {
  it("shows the message alone, not that the edges are still being prepared", () => {
    const failed = panel({ prepared: false, busy: false, error: "The CAD kernel did not load." });
    expect(failed).toContain("The CAD kernel did not load.");
    expect(failed).not.toContain(t("edge.preparing"));
    expect(failed).not.toContain(t("edge.loading"));
  });

  it("says that they are being prepared while they are", () => {
    for (const busy of [true, false]) {
      const loading = panel({ prepared: false, busy, error: null });
      expect(loading).toContain(t("edge.preparing"));
      expect(loading).toContain(t("edge.loading"));
    }
  });
});
