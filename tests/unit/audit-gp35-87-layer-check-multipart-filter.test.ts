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
    kind: "floatsAbove",
    level: "problem",
    layerFrom: 1,
    layerTo: 10,
    zFrom: 2,
    zTo: 12,
    areaMm2: 10,
    value: 2,
    unit: "mm",
    point: [0, 2, 0],
    box: { min: [-5, 2, -5], max: [5, 12, 5] },
    partIds,
    partName,
  };
}

function mountPanel(findings: Finding[]) {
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
      box: { min: [-5, 0, -5], max: [5, 12, 5] },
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
    filterPart: "",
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
    onFilter: vi.fn(),
    onView: () => {},
    onClose: () => {},
  })));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

describe("Audit gp35-87: LayerCheckPanel part filter keeps distinct part names separate in multi-part findings", () => {
  it("pairs each partId with its own name when a finding spans several parts instead of labelling every part with all names", () => {
    const findings = [
      finding("f1", ["part-a", "part-b"], "Box + Cylinder"),
      finding("f2", ["part-a", "part-c"], "Box + Cone"),
    ];
    const host = mountPanel(findings);
    const selects = host.querySelectorAll<HTMLSelectElement>(".layer-check-filters select");
    expect(selects).toHaveLength(2);
    const partOptions = [...selects[1].options].map((opt) => [opt.value, opt.textContent]);
    expect(partOptions).toEqual([
      ["", expect.any(String)],
      ["part-a", "Box"],
      ["part-b", "Cylinder"],
      ["part-c", "Cone"],
    ]);
  });

  it("still joins distinct sub-part names for a single bundle id alongside multi-part findings", () => {
    const findings = [
      finding("f1", ["bundle-1"], "Wall"),
      finding("f2", ["bundle-1"], "Roof"),
      finding("f3", ["part-a", "part-b"], "Box + Cylinder"),
    ];
    const host = mountPanel(findings);
    const selects = host.querySelectorAll<HTMLSelectElement>(".layer-check-filters select");
    const partOptions = [...selects[1].options].map((opt) => [opt.value, opt.textContent]);
    expect(partOptions).toEqual([
      ["", expect.any(String)],
      ["bundle-1", "Wall + Roof"],
      ["part-a", "Box"],
      ["part-b", "Cylinder"],
    ]);
  });
});
