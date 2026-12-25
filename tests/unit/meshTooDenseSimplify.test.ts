// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CutOutPanel } from "@/components/workplane/CutOutPanel";
import { OffsetPanel } from "@/components/workplane/OffsetPanel";
import { numberLocale, setLanguage, t, translate, type Language } from "@/lib/i18n";
import { kernelGaveUpHollowing } from "@/lib/meshHollow";
import { denseBodyMessage, MeshTooDenseError } from "@/lib/meshTooDense";
import { localizedError } from "@/lib/userErrors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * A part with too many triangles for Cut out or Offset (Facebook group, 25.12.2026): the message sent people to Simplify
 * mesh, which could not be chosen for a text, nor for anything while two bodies were selected.
 */

let root: Root | null = null;
let container: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  setLanguage("en");
});

function mount(element: Parameters<Root["render"]>[0]) {
  Element.prototype.scrollTo ??= () => {};
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(element));
  return container;
}

const none = () => {};
const cutOut = (extra: object) => createElement(CutOutPanel, {
  partName: "Dragon", hostName: "Box", partColor: "#22aa44", hostColor: "#d41721", clearance: 0.2, keepBoth: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null,
  onClearanceChange: none, onKeepBothChange: none, onSwap: none, onApply: none, onCancel: none, ...extra,
});
const offset = (extra: object) => createElement(OffsetPanel, {
  targetName: "Dragon", distance: 0.2, shrink: false, sideways: false, keepCopy: false, edges: "round", workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null, appliedFeatureCount: 0, reversibleFeatureCount: 0, historyOptions: [],
  onRemoveFeature: none, onDistanceChange: none, onShrinkChange: none, onSidewaysChange: none, onKeepCopyChange: none, onEdgesChange: none, onApply: none, onCancel: none, ...extra,
});

describe("Simplify mesh from the message", () => {
  it.each([["Cut out", cutOut, "cut-out-simplify"], ["Offset", offset, "offset-simplify"]] as const)("%s: the button stands under the message and opens the tool", (_name, panel, id) => {
    const onSimplify = vi.fn();
    const view = mount(panel({ error: "It is a mesh of 9,000 triangles.", onSimplify }));
    const button = view.querySelector<HTMLButtonElement>(`[role="alert"] [data-testid="${id}"]`)!;
    expect(button.textContent).toBe(t("contextMenu.simplify"));
    act(() => button.click());
    expect(onSimplify).toHaveBeenCalledOnce();
    act(() => root!.render(panel({ error: "It is a mesh of 9,000 triangles.", onSimplify, busy: true })));
    expect(view.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)!.disabled).toBe(true);
  });

  it.each([["Cut out", cutOut, "cut-out-simplify"], ["Offset", offset, "offset-simplify"]] as const)("%s: no button without a body it could take, or without a message", (_name, panel, id) => {
    const view = mount(panel({ error: "This text is too dense." }));
    expect(view.querySelector(`[data-testid="${id}"]`)).toBeNull();
    act(() => root!.render(panel({ error: null, onSimplify: none })));
    expect(view.querySelector(`[data-testid="${id}"]`)).toBeNull();
  });
});

const codes = readdirSync(path.resolve("apps/web/src/lib")).flatMap((file) => /^messages\.(.+)\.ts$/.exec(file)?.[1] ?? []) as Language[];

describe("what a body with too many triangles is told", () => {
  it("sends only a body with a mesh of its own to Simplify mesh", async () => {
    expect(codes).toHaveLength(28);
    for (const code of codes) {
      await setLanguage(code);
      const number = new Intl.NumberFormat(numberLocale());
      const values = { triangles: number.format(9000), limit: number.format(4000) };
      expect(localizedError(denseBodyMessage("mesh", true, 9000, 4000)), code).toBe(translate(code, "status.meshTooDense", values));
      const text = localizedError(denseBodyMessage("text", false, 9000, 4000));
      expect(text, code).toBe(translate(code, "status.textTooDense", values));
      expect(localizedError(denseBodyMessage("sketch" as never, false, 9000, 4000)), code).toBe(translate(code, "status.shapeTooDense", values));
      // The settings are called as the panel calls them.
      for (const key of ["prop.bevel", "nameTag.letterEdge", "inspector.taper", "inspector.twist"] as const) expect(text, `${code} ${key}`).toContain(translate(code, key));
      expect(text, code).not.toContain(translate(code, "simplify.title"));
    }
    // Loads every language's texts.
  }, 60_000);

  it("still counts as a body the kernel gave up on, for Hollow", () => {
    for (const [kind, simplifiable] of [["mesh", true], ["text", false], ["box", false]] as const) {
      expect(kernelGaveUpHollowing(new MeshTooDenseError(denseBodyMessage(kind, simplifiable, 9000, 4000)))).toBe(true);
    }
  });
});

describe("the editor's side", () => {
  const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");
  const between = (from: string, to: string) => {
    const start = editor.indexOf(from);
    expect(start, from).toBeGreaterThan(-1);
    const end = editor.indexOf(to, start);
    expect(end, to).toBeGreaterThan(start);
    return editor.slice(start, end);
  };

  it("closes Cut out, selects the one body and opens the tool on it", () => {
    const open = between("const openSimplifyFor = useCallback(", "}, [closeConflictingTools]);");
    const order = ["offersMeshSimplify(current)", "bodyLocked(current)", "busyBodyPanelRef.current", 'closeConflictingTools("simplify")', "setSelectedIds([id])", "setSimplifyToolId(id)"].map((part) => open.indexOf(part));
    expect(order.every((at, index) => at > (index ? order[index - 1] : -1))).toBe(true);
  });

  it("offers it on a right-click for the clicked body of several", () => {
    const menu = between("const shapeContextMenuItems = (): ShapeContextMenuItem[] => {", 'return (\n    <div className={`layerling-editor');
    expect(menu).toContain("selectedShapes.find((shape) => shape.id === shapeContextMenu.shapeId)");
    expect(menu).toContain("if (clicked && offersMeshSimplify(clicked) && !bodyLocked(clicked))");
    expect(menu).toContain("onSelect: () => openSimplifyFor(clicked.id)");
  });

  it("names the count the mesh way takes and opens the tool on it, so the second try is not refused again", () => {
    const offset = between("const offsetShape = useCallback(", "/*\n   * Delete face");
    expect(offset).toContain("if (sideways || !(offersMeshOffset(source) || offersMeshFallback(source))) throw error;");
    for (const tool of ["cutOutTool", "shellTool"]) expect(editor).toContain(`openSimplifyFor(${tool}.simplifyId!, MESH_OFFSET_MAX_TRIANGLES)`);
    expect(between("const openSimplifyFor = useCallback(", "}, [closeConflictingTools]);")).toContain("setSimplifyFit(fitTriangles)");
    // Sides only never works on plain triangles, so nobody is sent to Simplify mesh for it.
    // An imported STEP body has its exact body behind the mesh: there a smaller distance does help (Antigravity round 2).
    expect(offset).toContain('if (sideways && offersMeshOffset(source) && !source.cadBrep && !exactBehindMesh(source) && (tooDense || !source.groupedShapes?.length)) throw new Error(t("offset.errorSidewaysMesh"));');
    expect(offset.indexOf('throw new Error(t("offset.errorSidewaysMesh"))')).toBeGreaterThan(-1);
    expect(offset.indexOf('throw new Error(t("offset.errorSidewaysMesh"))')).toBeLessThan(offset.indexOf("if (sideways || !("));
    expect(editor).toContain("error instanceof MeshTooDenseError && shellTool.sideways !== true && offersMeshSimplify(one)");
    // Opened by itself, it starts at half as ever.
    expect(between("const startSimplifyTool = useCallback(", "}, [")).toContain("setSimplifyFit(undefined)");
    expect(editor).toContain("fitTriangles={simplifyFit}");
    expect(readFileSync("apps/web/src/components/workplane/MeshSimplifyPanel.tsx", "utf8")).toContain("clampTarget(Math.min(sourceTriangles / 2, fitTriangles ?? Infinity))");
  });

  it("marks only a dense part that Simplify mesh takes", () => {
    expect(between("const applyCutOutTool = useCallback(", "}, [")).toContain("error instanceof MeshTooDenseError && offersMeshSimplify(part) ? part.id : undefined");
    expect(between("const offsetShape = useCallback(", "/*\n   * Delete face")).toContain("if (!offersMeshSimplify(source)) throw new MeshTooDenseError(localizedError(denseBodyMessage(source.kind, false,");
  });
});
