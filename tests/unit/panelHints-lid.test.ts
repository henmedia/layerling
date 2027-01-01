// @vitest-environment jsdom
import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { AdapterPanel } from "@/components/workplane/AdapterPanel";
import { CableChannelPanel } from "@/components/workplane/CableChannelPanel";
import { LidPanel } from "@/components/workplane/LidPanel";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { ShellPanel } from "@/components/workplane/ShellPanel";
import { SupportRibPanel } from "@/components/workplane/SupportRibPanel";
import { ThreadInsertPanel } from "@/components/workplane/ThreadInsertPanel";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { ADAPTER_DEFAULTS, type AdapterOptions } from "@/lib/adapterOptions";
import { DEFAULT_CABLE_CHANNEL, type CableChannelOptions } from "@/lib/cableChannel";
import { setLanguage, t } from "@/lib/i18n";
import { normalizeLidOptions, type LidOptions } from "@/lib/lidTool";
import { MAGNET_POCKET_DEFAULTS, type MagnetPocketSpec } from "@/lib/magnetPocket";
import { SETTING_CARD_TEXT, SETTING_CARD_TITLE } from "@/lib/settingHelpCard";
import { DEFAULT_SHELL_OPEN_WALL } from "@/lib/shellOpenWall";
import { DEFAULT_SUPPORT_RIB } from "@/lib/supportRib";
import { CUSTOM_THREAD_INSERT, THREAD_INSERT_SIZES } from "@/lib/threadInsert";
import { TOOL_INSERT_DEFAULTS } from "@/lib/toolInsert";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ws = DEFAULT_WORKPLANE_WORKSPACE;

/**
 * Self-evident option labels in these 8 tool windows that intentionally stay WITHOUT a hover help card.
 * Every other rendered option in every state of all 8 windows must carry `data-help-card-text` and
 * `data-help-card-title` (via `settingHintProps` or `EdgeModifierSlider`'s `hint` prop).
 */
export const SELF_EVIDENT_PANEL_LABELS = new Set<string>([
  // Basic dimensions, counts, and coordinates
  "Lid thickness",
  "Lip depth",
  "Rim depth",
  "Plug depth",
  "Lip and rim depth",
  "Lip wall",
  "Rim wall",
  "Plug wall",
  "Lip and rim wall",
  "Notch width",
  "Notch depth",
  "Edge size",
  "Magnet diameter",
  "Magnet height",
  "Screw",
  "Hinge side",
  "Pin diameter",
  "Latches on the back too",
  "Latches on each side",
  "Bolt diameter",
  "Label",
  "Slider width",
  "Width",
  "Button length",
  "Hook length",
  "Clip width",
  "Groove width",
  "Groove depth",
  "Compartment 1",
  "Compartment 2",
  // ShellPanel & ShellWallsEditor
  "Tray height",
  "Rail width",
  "Knob size",
  "Dividers across",
  "Dividers along",
  "Divider thickness",
  "Distance from the back",
  "Distance from the left",
  "Start",
  "End",
  "Depth of the last pocket",
  "Foot height",
  "Grip width",
  "Grip depth",
  "Grip height",
  "Ledge width",
  "Distance between ledges",
  "Cell size",
  "Web between the cells",
  "Keep the original and add the hollow body as a new body",
  // CableChannelPanel
  "Entry",
  "Exit",
  "Diameter",
  "Side",
  "Thickness",
  "Slot width",
  // MagnetPocketPanel & ThreadInsertPanel
  "Magnet diameter (mm)",
  "Magnet height (mm)",
  "Hole diameter (mm)",
  "Insert length (mm)",
  "X (mm)",
  "Y (mm)",
  // ToolInsertPanel
  "Sheet width (mm)",
  "Sheet length (mm)",
  "Letter height",
  "Engraving depth",
  "Pocket depth",
  "Floor under the pockets",
  "Grip recess width",
  "Depth",
]);

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  host = null;
  document.body.innerHTML = "";
});

function renderPanel(element: ReactElement): HTMLElement {
  if (!host) {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  }
  act(() => {
    root!.render(element);
  });
  return host;
}

/**
 * Collects every rendered option label element in a mounted panel:
 * - EdgeModifierSlider names (`.range-property-name`)
 * - Checkbox / select / input field labels (`label.edge-modifier-field`, `label.edge-modifier-check`, `label.qr-code-check`, `label.icon-tag-width`, `label.lid-label-row`, nested `<label>` in `.shell-opening-options`)
 * - Radiogroup / group option headings (`div.edge-modifier-field[role] > span:first-child`, `.gear-type-property > span:first-child`, `.tool-insert-labels > span:first-child`, `.shell-openings > span` before `.shell-opening-options`)
 */
function collectOptionElements(container: HTMLElement): HTMLElement[] {
  const seen = new Set<HTMLElement>();
  const out: HTMLElement[] = [];
  const add = (el: HTMLElement | null) => {
    if (!el || seen.has(el)) return;
    if (el.classList.contains("shell-openings-summary") || el.classList.contains("cable-channel-picking")) return;
    const text = el.textContent?.trim();
    if (!text) return;
    seen.add(el);
    out.push(el);
  };

  container.querySelectorAll<HTMLElement>(".range-property-name").forEach(add);

  container
    .querySelectorAll<HTMLElement>(
      "label.edge-modifier-field, label.edge-modifier-check, label.qr-code-check, label.icon-tag-width, label.lid-label-row, .shell-opening-options > label",
    )
    .forEach((label) => {
      if (label.classList.contains("range-property")) return;
      const span = Array.from(label.children).find((child) => child.tagName === "SPAN") as HTMLElement | undefined;
      add(span ?? null);
    });

  container
    .querySelectorAll<HTMLElement>(
      "div.edge-modifier-field, .gear-type-property, .tool-insert-labels",
    )
    .forEach((group) => {
      // Option heading <span> elements sit before a control/options group (trailing <span>s are summaries).
      const children = Array.from(group.children);
      for (let i = 0; i < children.length; i += 1) {
        const child = children[i];
        if (child.tagName !== "SPAN") continue;
        const span = child as HTMLElement;
        if (span.classList.contains("shell-openings-summary") || span.classList.contains("cable-channel-picking")) continue;
        const next = children[i + 1];
        if (!next || (!next.matches("button, input, select, textarea, .shell-opening-options, .shell-walls-editor, .shell-pocket-add, .gear-type-options, .tool-insert-label-list") && !next.querySelector("button, input, select, textarea"))) continue;
        add(span);
      }
    });

  // Standalone option toggle buttons without a separate heading span (e.g. Slope underneath).
  container.querySelectorAll<HTMLElement>("[data-testid='shell-shelf-slope']").forEach(add);

  return out;
}

function findMissingHints(panelName: string, stateName: string, element: ReactElement): string[] {
  const container = renderPanel(element);
  const missing: string[] = [];
  for (const el of collectOptionElements(container)) {
    const label = el.textContent?.trim() ?? "";
    const hasCard = Boolean(el.getAttribute(SETTING_CARD_TEXT)?.trim() && el.getAttribute(SETTING_CARD_TITLE)?.trim());
    if (SELF_EVIDENT_PANEL_LABELS.has(label)) continue;
    if (!hasCard) missing.push(`${panelName} [${stateName}]: "${label}"`);
  }
  return missing;
}

const sampleRooms = {
  outline: [[[0, 0], [80, 0], [80, 60], [0, 60]]] as [number, number][][],
  rooms: [
    { points: [[2, 2], [38, 2], [38, 58], [2, 58]] as [number, number][], centre: [20, 30] as [number, number] },
    { points: [[42, 2], [78, 2], [78, 58], [42, 58]] as [number, number][], centre: [60, 30] as [number, number] },
  ],
};

function lid(patch: Partial<LidOptions>, extra: Partial<Parameters<typeof LidPanel>[0]> = {}) {
  return createElement(LidPanel, {
    targetName: "Box",
    settings: normalizeLidOptions(patch),
    workspace: ws,
    busy: false,
    error: null,
    onChange: () => undefined,
    onApply: () => undefined,
    onCancel: () => undefined,
    rooms: sampleRooms,
    preview: { on: true, working: false, shown: true, note: null, onToggle: () => undefined, onShow: () => undefined },
    ...extra,
  });
}

function shell(patch: Partial<Parameters<typeof ShellPanel>[0]> = {}) {
  return createElement(ShellPanel, {
    targetName: "Box",
    thickness: 2,
    maxThickness: 10,
    floor: null,
    maxFloor: 10,
    onFloorChange: () => undefined,
    openings: "top",
    edges: "round",
    outward: false,
    onOutwardChange: () => undefined,
    clearance: 0.2,
    onClearanceChange: () => undefined,
    keepOriginal: false,
    onKeepOriginalChange: () => undefined,
    stack: 0,
    stackOffered: true,
    stackFoot: null,
    onStackFootChange: () => undefined,
    gridCells: 0,
    gridFit: false,
    gridMagnets: false,
    onGridMagnetsChange: () => undefined,
    gridScrews: false,
    onGridScrewsChange: () => undefined,
    gridMax: 4,
    gridColumns: 2,
    gridRows: 2,
    dividers: null,
    insideWidth: 80,
    insideDepth: 60,
    pocketParts: [{ id: "p1", name: "Tool" }],
    onAddPocket: () => undefined,
    dividerFullHeight: 30,
    trayFullHeight: 25,
    shelf: 0,
    shelfHeight: 15,
    shelfSlope: false,
    shelfCount: 1,
    shelfSpacing: 10,
    shelfOffered: true,
    openWall: null,
    onOpenWallChange: () => undefined,
    workspace: ws,
    busy: false,
    error: null,
    appliedFeatureCount: 0,
    reversibleFeatureCount: 0,
    historyOptions: [],
    onRemoveFeature: () => undefined,
    onThicknessChange: () => undefined,
    onOpeningsChange: () => undefined,
    onEdgesChange: () => undefined,
    onStackChange: () => undefined,
    onGridChange: () => undefined,
    onGridSize: () => undefined,
    onDividersChange: () => undefined,
    onShelfChange: () => undefined,
    onShelfHeightChange: () => undefined,
    onShelfSlopeChange: () => undefined,
    onShelfCountChange: () => undefined,
    onShelfSpacingChange: () => undefined,
    onApply: () => undefined,
    onCancel: () => undefined,
    ...patch,
  });
}

describe("hover help cards in lid, shell, adapter, cable, magnet, thread, support-rib and tool-insert panels", () => {
  it("covers every non-self-evident option in LidPanel across all lid kinds and extras", () => {
    setLanguage("en");
    const states: Array<[string, ReactElement]> = [
      ["plug+magnets+hinge-outside+latches-clip+gasket+clickBumps+handle-notch+split-custom+labels", lid({
        type: "plug", magnets: true, twoCorners: true, hinge: true, hingeStyle: "outside", hingeSnap: true,
        latches: 2, latchStyle: "clip", gasket: true, clickBumps: true, clickBumpsOn: "dividers",
        handle: "notch", split: "custom", splitCounts: [1, 1], labelSide: "outside",
      })],
      ["cap+cornerScrews+hinge-flush+latches-bolt+notches", lid({
        type: "cap", cornerScrews: true, hinge: true, hingeStyle: "flush", hingeEndPlugs: true, hingeWallFill: true,
        latches: 1, latchStyle: "bolt", handle: "notch", notches: 2,
      })],
      ["both+no-hinge+latches-slider+notches", lid({
        type: "both", hinge: false, latches: 1, latchStyle: "slider", handle: "notch", notches: 4,
      })],
      ["flat+latches-snap", lid({ type: "flat", hinge: false, latches: 1, latchStyle: "snap" })],
      ["plug+latches-turn", lid({ type: "plug", hinge: false, latches: 1, latchStyle: "turn" })],
      ["plug+latches-hook", lid({ type: "plug", hinge: false, latches: 1, latchStyle: "hook" })],
      ["plug+latches-draw", lid({ type: "plug", hinge: false, latches: 1, latchStyle: "draw" })],
      ["screw-own+flushBase+tether+flipTop+grip+topEdge", lid({
        type: "screw", threadStandard: "own", flushBase: true, tether: false, flipTop: true, gripNotches: 6, topEdge: "round",
      })],
      ["screw-pco1881+tether", lid({ type: "screw", threadStandard: "pco1881", tether: true })],
      ["screwIn+openThrough", lid({ type: "screwIn", openThrough: true })],
      ["cap+stackTop+stackNoFoot", lid({ type: "cap", stackTop: true, stackNoFoot: true })],
      ["bayonet", lid({ type: "bayonet", bayonetTurn: 45 })],
      ["bayonetIn", lid({ type: "bayonetIn", bayonetTurn: 45 })],
      ["slide+stops", lid({ type: "slide", clickBumps: true, slideStops: true, slideStopBumps: "two" })],
      ["slideOver", lid({ type: "slideOver", clickBumps: true })],
    ];
    const missing = states.flatMap(([name, el]) => findMissingHints("LidPanel", name, el));
    expect(missing).toEqual([]);
  });

  it("covers every non-self-evident option in ShellPanel and ShellWallsEditor across all states", () => {
    setLanguage("en");
    const states: Array<[string, ReactElement]> = [
      ["inward+floor+grid", shell({ floor: 3, gridCells: 4, gridMagnets: true, gridScrews: true })],
      ["inward+dividers-even+insert+stack+grip+shelf+openWall", shell({
        dividers: { x: 2, z: 1, insert: true },
        stack: 4,
        stackFoot: { hollow: true, grip: 20, gripDepth: 3, gripHeight: 8, gripAt: 10, gripSides: ["front"] },
        shelf: 6,
        shelfCount: 2,
        shelfSlope: true,
        openWall: { ...DEFAULT_SHELL_OPEN_WALL, supportFree: true },
      })],
      ["inward+dividers-manual+scoops+pockets", shell({
        dividers: {
          x: 0,
          z: 0,
          manual: true,
          walls: [{ dir: "x", at: 30, from: 0, to: 80 }],
          scoops: [{ x: 20, z: 15, side: "front" }],
          pockets: [{ id: "p1", name: "Tool", depth: 10, loops: [[[10, 10], [20, 10], [20, 20], [10, 20]]] }],
        },
      })],
      ["drawer+rails+front+knob", shell({
        openings: "top,front",
        stackOffered: false,
        dividers: { x: 0, z: 0, insert: true, insertRails: "sides", insertFront: "flat", insertKnob: "knob" },
      })],
      ["outward+clearance+keepOriginal", shell({ outward: true, stackOffered: false, shelfOffered: false, onFloorChange: undefined })],
    ];
    const missing = states.flatMap(([name, el]) => findMissingHints("ShellPanel", name, el));
    expect(missing).toEqual([]);
  });

  it("covers every non-self-evident option in AdapterPanel across all inside modes", () => {
    setLanguage("en");
    const states: Array<[string, AdapterOptions]> = [
      ["solid", { ...ADAPTER_DEFAULTS, inside: "solid" }],
      ["wall", { ...ADAPTER_DEFAULTS, inside: "wall" }],
      ["openings", { ...ADAPTER_DEFAULTS, inside: "openings" }],
      ["plug and sleeve", { ...ADAPTER_DEFAULTS, inside: "wall", joinA: "plug", joinB: "sleeve" }],
    ];
    const missing = states.flatMap(([name, settings]) =>
      findMissingHints("AdapterPanel", name, createElement(AdapterPanel, {
        names: ["A", "B"],
        settings,
        found: ["right", "left"],
        picking: false,
        workspace: ws,
        busy: false,
        error: null,
        onChange: () => undefined,
        onPicking: () => undefined,
        onApply: () => undefined,
        onCancel: () => undefined,
      })),
    );
    expect(missing).toEqual([]);
  });

  it("covers every non-self-evident option in CableChannelPanel across all shapes", () => {
    setLanguage("en");
    const states: Array<[string, CableChannelOptions]> = [
      ["round", { ...DEFAULT_CABLE_CHANNEL, shape: "round" }],
      ["square", { ...DEFAULT_CABLE_CHANNEL, shape: "square" }],
      ["slot", { ...DEFAULT_CABLE_CHANNEL, shape: "slot" }],
    ];
    const missing = states.flatMap(([name, settings]) =>
      findMissingHints("CableChannelPanel", name, createElement(CableChannelPanel, {
        targetName: "Part",
        settings,
        entrySet: true,
        exitSet: true,
        picking: null,
        result: { state: "idle" },
        workspace: ws,
        busy: false,
        error: null,
        onChange: () => undefined,
        onPick: () => undefined,
        onApply: () => undefined,
        onCancel: () => undefined,
      })),
    );
    expect(missing).toEqual([]);
  });

  it("covers every non-self-evident option in MagnetPocketPanel and SpotCornerFields", () => {
    setLanguage("en");
    const states: Array<[string, MagnetPocketSpec]> = [
      ["round", { ...MAGNET_POCKET_DEFAULTS, shape: "round" }],
      ["hex", { ...MAGNET_POCKET_DEFAULTS, shape: "hex" }],
    ];
    const missing = states.flatMap(([name, spec]) =>
      findMissingHints("MagnetPocketPanel", name, createElement(MagnetPocketPanel, {
        targetName: "Part",
        spec,
        both: true,
        partner: { state: "none" },
        partnerResult: null,
        result: null,
        ready: true,
        busy: false,
        made: 0,
        coordinates: { x: 10, y: 10 },
        workspace: ws,
        corner: "bottomLeft",
        allCorners: false,
        cornersProblem: null,
        centerAvailable: true,
        onSpec: () => undefined,
        onBoth: () => undefined,
        onCoordinates: () => undefined,
        onCorner: () => undefined,
        onAllCorners: () => undefined,
        onCenter: () => undefined,
        onRepick: () => undefined,
        onApply: () => undefined,
        onCancel: () => undefined,
      })),
    );
    expect(missing).toEqual([]);
  });

  it("covers every non-self-evident option in ThreadInsertPanel and SpotCornerFields", () => {
    setLanguage("en");
    const states: Array<[string, string]> = [
      ["preset", THREAD_INSERT_SIZES[0].name],
      ["custom", CUSTOM_THREAD_INSERT],
    ];
    const missing = states.flatMap(([name, preset]) =>
      findMissingHints("ThreadInsertPanel", name, createElement(ThreadInsertPanel, {
        targetName: "Part",
        preset,
        customDiameter: "4",
        customLength: "5",
        spec: THREAD_INSERT_SIZES[0],
        result: null,
        ready: true,
        busy: false,
        made: 0,
        coordinates: { x: 10, y: 10 },
        workspace: ws,
        corner: "bottomLeft",
        allCorners: false,
        cornersProblem: null,
        centerAvailable: true,
        onPreset: () => undefined,
        onCustomDiameter: () => undefined,
        onCustomLength: () => undefined,
        onCoordinates: () => undefined,
        onCorner: () => undefined,
        onAllCorners: () => undefined,
        onCenter: () => undefined,
        onRepick: () => undefined,
        onApply: () => undefined,
        onCancel: () => undefined,
      })),
    );
    expect(missing).toEqual([]);
  });

  it("covers every non-self-evident option in SupportRibPanel", () => {
    setLanguage("en");
    const missing = findMissingHints("SupportRibPanel", "ready", createElement(SupportRibPanel, {
      targetName: "Part",
      step: "ready",
      settings: DEFAULT_SUPPORT_RIB,
      workspace: ws,
      face: null,
      plan: null,
      problem: null,
      busy: false,
      onChange: () => undefined,
      onRepick: () => undefined,
      onApply: () => undefined,
      onCancel: () => undefined,
    }));
    expect(missing).toEqual([]);
  });

  it("covers every non-self-evident option in ToolInsertPanel across box and gridfinity states", () => {
    setLanguage("en");
    const sampleOutline = {
      rings: [{ nodes: [{ x: 10, y: 10 }, { x: 50, y: 10 }, { x: 50, y: 30 }, { x: 10, y: 30 }] }],
      box: { minX: 10, minY: 10, maxX: 50, maxY: 30 },
    };
    const states: Array<[string, ReactElement]> = [
      ["default-box", createElement(ToolInsertPanel, { workspace: ws, onClose: () => undefined, onCreate: async () => undefined })],
      ["editing-gridfinity-with-labels", createElement(ToolInsertPanel, {
        workspace: ws,
        editing: {
          id: "ti-1",
          record: {
            pockets: sampleOutline,
            settings: {
              ...TOOL_INSERT_DEFAULTS,
              base: "gridfinity",
              magnets: true,
              labels: [{ id: "label-1", x: 30, y: 20, text: "10mm" }],
            },
          },
        },
        onClose: () => undefined,
        onCreate: async () => undefined,
      })],
    ];
    const missing = states.flatMap(([name, el]) => findMissingHints("ToolInsertPanel", name, el));
    expect(missing).toEqual([]);
  });

  it("uses the localized label text for all self-evident keys", () => {
    setLanguage("en");
    expect(SELF_EVIDENT_PANEL_LABELS.has(t("lid.thickness"))).toBe(true);
    expect(SELF_EVIDENT_PANEL_LABELS.has(t("cable.diameter"))).toBe(true);
  });
});
