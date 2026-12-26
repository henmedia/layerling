// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LAYER_VIEW_DEFAULTS, LayerCheckPanel, type LayerCheckToolState } from "@/components/workplane/LayerCheckPanel";
import type { Finding } from "@/lib/findings";
import { DEFAULT_LAYER_CHECK_OPTIONS } from "@/lib/layerCheck";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function finding(id: string, partIds: string[], partName: string): Finding {
  return {
    id,
    kind: "thinWall",
    level: "hint",
    layerFrom: 1,
    layerTo: 10,
    zFrom: 0,
    zTo: 2,
    areaMm2: 10,
    value: 0.5,
    unit: "mm",
    point: [0, 1, 0],
    box: { min: [-5, 0, -5], max: [5, 2, 5] },
    partIds,
    partName,
  };
}

function mountPanel(findings: Finding[], filterPart = "", onFilter = vi.fn()) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const state: LayerCheckToolState = {
    settings: { ...DEFAULT_LAYER_CHECK_OPTIONS },
    result: {
      layerHeight: 0.2,
      coarsened: false,
      layers: [{ number: 1, bottom: 0, top: 0.2, islands: 1, areaMm2: 100 }],
      outlines: [[]],
      findings,
      box: { min: [-5, 0, -5], max: [5, 2, 5] },
      minimumWallMm: 0.8,
      unchecked: [],
      millis: 1,
      triangles: 12,
    },
    running: false,
    progress: 1,
    stopped: false,
    error: null,
    checked: null,
    scopeIds: null,
    activeId: null,
    request: 0,
    filterKind: "",
    filterPart,
    view: { ...LAYER_VIEW_DEFAULTS, open: false },
  };
  act(() => root.render(createElement(LayerCheckPanel, {
    scope: "All",
    state,
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    stale: false,
    onChange: () => {},
    onCheck: () => {},
    onStop: () => {},
    onFinding: () => {},
    onStep: () => {},
    onAction: () => {},
    onFilter,
    onView: () => {},
    onClose: () => {},
  })));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return { host, onFilter };
}

describe("Audit gp35-48: LayerCheckPanel part filter joins all finding names of a bundle", () => {
  it("lists a bundle's distinct finding part names joined with ' + ' instead of only the last finding's name", () => {
    const findings = [
      finding("f1", ["bundle-1"], "Box"),
      finding("f2", ["bundle-1"], "Cylinder"),
      finding("f3", ["bundle-1"], "Box"),
      finding("f4", ["part-2"], "Pillar"),
    ];
    const { host } = mountPanel(findings);
    const selects = host.querySelectorAll<HTMLSelectElement>(".layer-check-filters select");
    expect(selects).toHaveLength(2);
    const partOptions = [...selects[1].options].map((opt) => [opt.value, opt.textContent]);
    expect(partOptions).toEqual([
      ["", expect.any(String)],
      ["bundle-1", "Box + Cylinder"],
      ["part-2", "Pillar"],
    ]);
  });

  it("deduplicates names when a finding already lists combined ' + ' names for the same bundle", () => {
    const findings = [
      finding("f1", ["bundle-1"], "Box + Cylinder"),
      finding("f2", ["bundle-1"], "Box"),
      finding("f3", ["part-2"], "Pillar"),
    ];
    const { host } = mountPanel(findings, "bundle-1");
    const selects = host.querySelectorAll<HTMLSelectElement>(".layer-check-filters select");
    const bundleOption = [...selects[1].options].find((opt) => opt.value === "bundle-1");
    expect(bundleOption?.textContent).toBe("Box + Cylinder");
    expect(host.querySelectorAll(".layer-check-list .layer-check-row")).toHaveLength(2);
  });
});
