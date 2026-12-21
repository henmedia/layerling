// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SplitPanel, type SplitConnectorPreviewState } from "@/components/workplane/SplitPanel";
import { setLanguage } from "@/lib/i18n";
import { setPrinterPlay } from "@/lib/printerPlay";
import { SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorOptions } from "@/lib/splitConnectors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/*
 * The Split panel's connectors (Discussion #832): None shows nothing more, Dowels and Plugs show their settings and what
 * fits on the cut face, a cut face too small and a split without room say so, and the clearance says when it comes from
 * the fit test. A dovetail shows its tongue's own measures and says it in its own words.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(async () => {
  await setLanguage("en", false);
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  setPrinterPlay(null);
});

function mount(connectors: Partial<SplitConnectorOptions>, connectorPreview: SplitConnectorPreviewState = { state: "idle" }, extra: Record<string, unknown> = {}) {
  const changes: Array<Partial<SplitConnectorOptions>> = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(SplitPanel, {
      axis: "y",
      rotation: [0, 0],
      position: 20,
      min: 0,
      max: 40,
      targetCount: 1,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      picking: false,
      connectors: { ...SPLIT_CONNECTOR_DEFAULTS, ...connectors },
      connectorPreview,
      onPickToggle: () => {},
      onAxisChange: () => {},
      onAlignToWorkplane: () => {},
      onRotationChange: () => {},
      onPositionChange: () => {},
      onConnectorsChange: (patch) => changes.push(patch),
      onApply: () => {},
      onCancel: () => {},
      ...extra,
    }));
  });
  return { panel: container, changes };
}

const text = (panel: HTMLElement) => panel.textContent ?? "";
const kindButtons = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLButtonElement>(".split-connector-control button")];
// The connectors' own fields: Pieces stands above them for every split (Discussion #2244).
const fieldLabels = (panel: HTMLElement) => [...panel.querySelectorAll(".split-panel .range-property-name")].map((label) => label.textContent).filter((label) => label !== "Pieces");
const summary = (panel: HTMLElement) => [...panel.querySelectorAll(".split-connector-summary span")].map((line) => line.textContent);
const done = (tally: Partial<{ placed: number; faces: number; tooSmall: number; tooThin: number; lipDepth?: number }>, holes = 0): SplitConnectorPreviewState => ({
  state: "done", tally: { placed: 0, faces: 1, tooSmall: 0, tooThin: 0, ...tally }, holes, points: [],
});

describe("the Split panel's connectors", () => {
  it("offers None, Dowels, Plugs, Lip, Dovetail, Teeth, Magnets and Grip fins, with None chosen and nothing more shown", () => {
    const { panel, changes } = mount({});
    expect(kindButtons(panel).map((button) => button.textContent)).toEqual(["None", "Dowels", "Plugs", "Lip", "Dovetail", "Teeth", "Magnets", "Grip fins"]);
    expect(kindButtons(panel).map((button) => button.getAttribute("aria-pressed"))).toEqual(["true", "false", "false", "false", "false", "false", "false", "false"]);
    expect(fieldLabels(panel)).toEqual([]);
    expect(panel.querySelector(".split-connector-summary")).toBeNull();
    act(() => kindButtons(panel)[1].click());
    expect(changes).toEqual([{ kind: "dowels" }]);
  });

  it("shows the dowels' settings and what fits on the cut face", () => {
    const { panel } = mount({ kind: "dowels" }, done({ placed: 2 }));
    expect(fieldLabels(panel)).toEqual(["Per cut face (0 = automatic)", "Diameter", "Depth into each half", "Clearance per side"]);
    expect(text(panel)).toContain("loose pins");
    expect(summary(panel)).toEqual(["Room for 2 on the cut face."]);
  });

  it("says when the plugs are being worked out, then how many fit on how many cut faces and which are too small", () => {
    const working = mount({ kind: "plugs" }, { state: "working" });
    expect(text(working.panel)).toContain("Round pegs stand on the half named with a minus");
    expect(summary(working.panel)).toEqual(["Looking for room on the cut face …"]);
    act(() => root?.unmount());
    const { panel } = mount({ kind: "plugs" }, done({ placed: 4, faces: 3, tooSmall: 1, tooThin: 1 }, 1));
    expect(summary(panel)).toEqual([
      "Room for 4 on 3 cut faces.",
      "One cut face is too small for a connector.",
      "1 left out where a half is thinner than the depth.",
      "Holes are split without connectors.",
    ]);
  });

  it("says when no connector fits, so the parts are split without", () => {
    const { panel } = mount({ kind: "dowels" }, done({ placed: 0, faces: 2, tooSmall: 2 }));
    expect(summary(panel)).toEqual([
      "No connector fits on the cut face, so the parts will be split without. A smaller diameter may fit.",
      "“Filament as dowels (1.75 mm)” needs less room and fits plates from 3 mm.",
    ]);
    act(() => root?.unmount());
    // Plugs have no filament to point to.
    const plugs = mount({ kind: "plugs" }, done({ placed: 0, faces: 2, tooSmall: 2 }));
    expect(summary(plugs.panel)).toEqual(["No connector fits on the cut face, so the parts will be split without. A smaller diameter may fit."]);
  });

  it("takes filament as the dowels: no diameter and no base, and the length to cut (Discussion #1986)", () => {
    const { panel, changes } = mount({ kind: "dowels" }, done({ placed: 2 }));
    const checks = () => [...panel.querySelectorAll<HTMLLabelElement>(".split-panel label.edge-modifier-check")];
    expect(checks().map((label) => label.textContent)).toEqual(["Filament as dowels (1.75 mm)", "Dowels on a breakaway base"]);
    act(() => checks()[0].querySelector("input")!.click());
    expect(changes).toEqual([{ dowelFilament: true }]);
    act(() => root?.unmount());
    const filament = mount({ kind: "dowels", dowelFilament: true }, done({ placed: 0, faces: 1, tooSmall: 1 }));
    expect(fieldLabels(filament.panel)).toEqual(["Per cut face (0 = automatic)", "Depth into each half", "Clearance per side"]);
    expect([...filament.panel.querySelectorAll(".split-panel label.edge-modifier-check")].map((label) => label.textContent)).toEqual(["Filament as dowels (1.75 mm)"]);
    expect(text(filament.panel)).toContain("Cut pieces of filament 11 mm long, one for each pair of holes.");
    // Nothing smaller to point to once the filament is chosen.
    expect(summary(filament.panel)).toEqual(["No connector fits on the cut face, so the parts will be split without. A smaller diameter may fit."]);
    act(() => root?.unmount());
    // The switch belongs to the dowels.
    const plugs = mount({ kind: "plugs", dowelFilament: true });
    expect(fieldLabels(plugs.panel)).toContain("Diameter");
    expect(text(plugs.panel)).not.toContain("Filament as dowels");
  });

  it("says the clearance comes from the fit test while it holds the printer's play", () => {
    setPrinterPlay(0.15);
    const from = mount({ kind: "dowels", clearance: 0.15 });
    expect(text(from.panel)).toContain("From your fit test");
    act(() => root?.unmount());
    const own = mount({ kind: "dowels", clearance: 0.3 });
    expect(text(own.panel)).not.toContain("From your fit test");
  });

  it("shows the magnets' size, their well and the pocket they get, and hands a listed size over in one go", () => {
    const { panel, changes } = mount({ kind: "magnets" }, done({ placed: 2, faces: 1 }));
    expect(kindButtons(panel).map((button) => button.getAttribute("aria-pressed"))).toEqual(["false", "false", "false", "false", "false", "false", "true", "false"]);
    expect(fieldLabels(panel)).toEqual(["Per cut face (0 = automatic)", "Magnet diameter (mm)", "Magnet height (mm)", "Clearance per side"]);
    expect(text(panel)).toContain("Glue well below the pocket");
    expect(text(panel)).toContain("Pocket Ø 6.4 mm, 2.2 mm deep, glue well Ø 3 mm, 1 mm deep");
    const size = panel.querySelector<HTMLSelectElement>(".split-panel select[aria-label='Magnet size']")!;
    expect(size.value).toBe("6x2");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(size, "3x1");
      size.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(changes.at(-1)).toEqual({ magnetDiameter: 3, magnetHeight: 1 });
  });

  it("shows the grip fins' settings, how far they bend, and what the face made of them", () => {
    const { panel } = mount({ kind: "snaps" }, done({ placed: 2, faces: 1 }));
    expect(kindButtons(panel).map((button) => button.getAttribute("aria-pressed"))).toEqual(["false", "false", "false", "false", "false", "false", "false", "true"]);
    expect(fieldLabels(panel)).toEqual(["Per cut face (0 = automatic)", "Fin length", "Fin thickness", "Hold", "Clearance per side"]);
    // As set they bend less than PLA takes: no warning.
    expect(text(panel)).not.toContain("are stretched by about");
    expect(summary(panel)).toEqual(["Room for 2 on the cut face."]);
    act(() => root?.unmount());
    container?.remove();
    // Short fins with a strong hold bend more than PLA takes; the shortest, thickest and strongest more than anything takes.
    const tough = mount({ kind: "snaps", snapDepth: 7, snapHold: 0.4 });
    expect(text(tough.panel)).toContain("PETG and ABS take that");
    act(() => root?.unmount());
    container?.remove();
    const high = mount({ kind: "snaps", snapDepth: 7, snapThickness: 1.6, snapHold: 0.5 });
    expect(text(high.panel)).toContain("more than most filaments take");
    act(() => root?.unmount());
    container?.remove();
    // On a face that lies or leans the panel says how to print the fins; they are never made shorter to fit.
    const lying = mount({ kind: "snaps" }, { ...done({ placed: 1, faces: 1 }), snaps: { upright: false } });
    expect(summary(lying.panel)).toHaveLength(2);
    expect(summary(lying.panel)[1]).toContain("the half with the fins must print with its cut face up");
    act(() => root?.unmount());
    container?.remove();
    const none = mount({ kind: "snaps" }, done({ placed: 0, faces: 1, tooSmall: 1 }));
    expect(text(none.panel)).toContain("a little over twice the fin length");
  });

  it("says which clearance the grip fins are made with when less is set", () => {
    const note = "they are made with 0.1 mm per side";
    const { panel } = mount({ kind: "snaps", clearance: 0.05 }, done({ placed: 2, faces: 1 }));
    expect(text(panel)).toContain(note);
    for (const options of [{ kind: "snaps", clearance: 0.1 }, { kind: "dowels", clearance: 0.05 }] as const) {
      act(() => root?.unmount());
      container?.remove();
      expect(text(mount(options, done({ placed: 2, faces: 1 })).panel)).not.toContain("they are made with");
    }
  });

  it("shows the teeth settings and lets the tooth shape be switched (Discussion #2800)", () => {
    const { panel, changes } = mount({ kind: "teeth" }, done({ placed: 4, faces: 1 }));
    expect(kindButtons(panel).map((button) => button.getAttribute("aria-pressed"))).toEqual(["false", "false", "false", "false", "false", "true", "false", "false"]);
    expect(fieldLabels(panel)).toEqual(["Per cut face (0 = automatic)", "Tooth depth", "Direction", "Straight ends (0 = at the rim only)", "Clearance per side"]);
    const shapeSelect = panel.querySelector<HTMLSelectElement>(".split-panel select[aria-label='Tooth shape']")!;
    expect(shapeSelect.value).toBe("triangle");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(shapeSelect, "square");
      shapeSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(changes.at(-1)).toEqual({ teethShape: "square" });
    expect(summary(panel)).toEqual(["Room for 4 on the cut face."]);
  });

  it("closes one end of the dovetail and lets the end be chosen (Discussion #2695)", () => {
    const { panel, changes } = mount({ kind: "dovetail", dovetailStop: 4 }, done({ placed: 1, faces: 1 }));
    expect(text(panel)).toContain("The grooves stop this far short of the face's edge");
    const end = panel.querySelector<HTMLSelectElement>(".split-panel select[aria-label='Closed at']")!;
    expect(end.value).toBe("plus");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(end, "minus");
      end.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(changes.at(-1)).toEqual({ dovetailStopEnd: "minus" });
  });

  it("shows the dovetail's measures, and says in its own words when a cut face has no room for one", () => {
    const { panel, changes } = mount({ kind: "dovetail" }, done({ placed: 1, faces: 2, tooSmall: 1 }));
    expect(kindButtons(panel).map((button) => button.getAttribute("aria-pressed"))).toEqual(["false", "false", "false", "false", "true", "false", "false", "false"]);
    expect(fieldLabels(panel)).toEqual(["Per cut face (0 = automatic)", "Width at the cut face", "Depth into the other half", "Flank angle", "Closed end", "Clearance per side"]);
    expect(text(panel)).toContain("Slide the halves together from the side");
    // Both ends open to begin with, and no choice of end until one is closed (Discussion #2695).
    expect(text(panel)).toContain("0 leaves both ends open");
    expect(panel.querySelector(".split-panel select[aria-label='Closed at']")).toBeNull();
    expect(summary(panel)).toEqual(["Room for 1 on 2 cut faces.", "One cut face is too small for a dovetail."]);
    // Automatic to begin with; the slider comes with the switch off, so that 0 can be asked for (Discussion #2201).
    const auto = [...panel.querySelectorAll<HTMLLabelElement>(".split-panel label.edge-modifier-check")].find((label) => label.textContent === "Automatic direction")!.querySelector("input")!;
    expect(auto.checked).toBe(true);
    act(() => auto.click());
    expect(changes).toContainEqual({ dovetailAutoTurn: false });
    // The chamfers on to begin with; off, the joint ends flush (Discussion #2258).
    const chamfers = [...panel.querySelectorAll<HTMLLabelElement>(".split-panel label.edge-modifier-check")].find((label) => label.textContent === "Chamfered ends")!.querySelector("input")!;
    expect(chamfers.checked).toBe(true);
    act(() => chamfers.click());
    expect(changes).toContainEqual({ dovetailChamfers: false });
    act(() => root?.unmount());
    const own = mount({ kind: "dovetail", dovetailAutoTurn: false }, done({ placed: 1, faces: 2, tooSmall: 1 }));
    expect(fieldLabels(own.panel)).toEqual(["Per cut face (0 = automatic)", "Width at the cut face", "Depth into the other half", "Flank angle", "Closed end", "Direction", "Clearance per side"]);
    const direction = [...own.panel.querySelectorAll<HTMLInputElement>(".split-panel input[type=range]")].find((input) => input.min === "-90");
    expect(direction?.max).toBe("90");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(direction, "90");
      direction!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(own.changes).toContainEqual({ dovetailTurn: 90 });
    act(() => root?.unmount());
    const none = mount({ kind: "dovetail" }, done({ placed: 0, faces: 1, tooSmall: 1 }));
    expect(summary(none.panel)).toEqual(["No dovetail fits on the cut face, so the parts will be split without. A narrower or shallower tongue may fit."]);
  });

  it("shows a lip's measures without a number, and says why a cut face gets none (Discussion #2181)", () => {
    const { panel } = mount({ kind: "lip" }, done({ placed: 1, faces: 2, tooSmall: 1 }));
    expect(fieldLabels(panel)).toEqual(["Lip depth", "Lip width", "Clearance per side"]);
    expect(text(panel)).toContain("0: half of the wall, up to 3 mm.");
    expect(summary(panel)).toEqual(["Room for 1 on 2 cut faces.", "One cut face has no opening or too thin a wall for a lip."]);
    act(() => root?.unmount());
    const none = mount({ kind: "lip", lipWidth: 2 }, done({ placed: 0, faces: 1, tooSmall: 1 }));
    expect(text(none.panel)).not.toContain("0: half of the wall");
    expect(summary(none.panel)[0]).toContain("No lip fits");
    act(() => root?.unmount());
    // When the lip was made shallower to stay inside a narrowing wall, the panel reports the depth used.
    const shallower = mount({ kind: "lip" }, done({ placed: 1, faces: 1, lipDepth: 4.8 }));
    expect(summary(shallower.panel)).toEqual(["Room for 1 on the cut face.", "Made shallower to fit: 4.8 mm deep."]);
    act(() => root?.unmount());
    // When the cut face wall is thick enough but narrows too quickly behind it, the panel says so instead of claiming < 1.8 mm.
    const noDepth = mount({ kind: "lip" }, done({ placed: 0, faces: 1, tooSmall: 0, tooThin: 1 }));
    expect(summary(noDepth.panel)).toEqual(["No lip fits, so the parts will be split without. Behind the cut face the wall narrows too quickly or the half is too short for a recess."]);
    act(() => root?.unmount());
    // Mixed results (some placed + some tooThin, or tooSmall + tooThin) use the lip-specific tooThin sentence, not the dowel one.
    const mixedPlaced = mount({ kind: "lip" }, done({ placed: 1, faces: 2, tooSmall: 0, tooThin: 1 }));
    expect(summary(mixedPlaced.panel)).toEqual([
      "Room for 1 on 2 cut faces.",
      "1 left out where the wall narrows too quickly behind the cut face or the half is too short for a recess.",
    ]);
    act(() => root?.unmount());
    const mixedNone = mount({ kind: "lip" }, done({ placed: 0, faces: 2, tooSmall: 1, tooThin: 1 }));
    expect(summary(mixedNone.panel)).toEqual([
      "No lip fits, so the parts will be split without. A lip needs a hollow cut face with a wall of about 1.8 mm round the opening; a narrower lip may fit.",
      "1 left out where the wall narrows too quickly behind the cut face or the half is too short for a recess.",
    ]);
  });

  it("says when the tongues were turned across or made smaller to fit (Discussion #2129)", () => {
    const turned = mount({ kind: "dovetail" }, { ...done({ placed: 1 }), dovetail: { dovetailWidth: 6, dovetailDepth: 4, turned: true } });
    expect(summary(turned.panel)).toEqual(["Room for 1 on the cut face.", "No room lengthwise, so the tongues run across the cut face."]);
    act(() => root?.unmount());
    const smaller = mount({ kind: "dovetail" }, { ...done({ placed: 1 }), dovetail: { dovetailWidth: 4.5, dovetailDepth: 2.8, turned: false } });
    expect(summary(smaller.panel)).toEqual(["Room for 1 on the cut face.", "Made smaller to fit: 4.5 mm wide, 2.8 mm deep."]);
    act(() => root?.unmount());
    const asSet = mount({ kind: "dovetail" }, { ...done({ placed: 1 }), dovetail: { dovetailWidth: 6, dovetailDepth: 4, turned: false } });
    expect(summary(asSet.panel)).toEqual(["Room for 1 on the cut face."]);
  });

  // Discussion #2244: a number of pieces, the planes spread evenly, so the plane's position is not used.
  it("takes a number of pieces, and with more than two leaves the position alone and says why", () => {
    const changes: number[] = [];
    const render = (pieces: number, mode: "split" | "stretch" = "split") => act(() => {
      root!.render(createElement(SplitPanel, {
        axis: "y", rotation: [0, 0], position: 20, min: 0, max: 40, targetCount: 1, workspace: DEFAULT_WORKPLANE_WORKSPACE,
        busy: false, error: null, picking: false, connectors: SPLIT_CONNECTOR_DEFAULTS, connectorPreview: { state: "idle" },
        mode, pieces, onPiecesChange: (value: number) => changes.push(value),
        onPickToggle: () => {}, onAxisChange: () => {}, onAlignToWorkplane: () => {}, onRotationChange: () => {},
        onPositionChange: () => {}, onConnectorsChange: () => {}, onApply: () => {}, onCancel: () => {},
      }));
    });
    const { panel } = mount({});
    const labels = () => [...panel.querySelectorAll(".split-panel .range-property-name")].map((label) => label.textContent);
    const position = () => panel.querySelector<HTMLInputElement>(".split-position-control input[type='text']")!;
    render(2);
    expect(labels()).toEqual(["Pieces"]);
    expect(position().disabled).toBe(false);
    expect(text(panel)).not.toContain("pieces of the same length");
    render(4);
    expect(position().disabled).toBe(true);
    expect(panel.querySelector<HTMLInputElement>(".split-position-control input[type='range']")!.disabled).toBe(true);
    expect(text(panel)).toContain("4 pieces of the same length along the plane's direction");
    // The header and the target line no longer speak of two bodies.
    expect(text(panel)).toContain("Set the direction, then cut into 4 pieces");
    expect(text(panel)).toContain("becomes up to 4 closed meshes");
    expect(text(panel)).not.toContain("create two bodies");
    render(4, "stretch");
    expect(labels()).not.toContain("Pieces");
    expect(position().disabled).toBe(false);
  });

  // Discussion #2560: "Swap sides" turns the plane round in place in Split mode, with a connector-aware hint.
  it("shows Swap sides in Split mode (with and without connectors), calls onSwapSides, and hides it in Stretch", () => {
    let swaps = 0;
    const render = (mode: "split" | "stretch", kind: SplitConnectorOptions["kind"]) => act(() => {
      root!.render(createElement(SplitPanel, {
        axis: "y", rotation: [0, 0], position: 20, min: 0, max: 40, targetCount: 1, workspace: DEFAULT_WORKPLANE_WORKSPACE,
        busy: false, error: null, picking: false, connectors: { ...SPLIT_CONNECTOR_DEFAULTS, kind }, connectorPreview: { state: "idle" },
        mode, onSwapSides: () => { swaps += 1; },
        onPickToggle: () => {}, onAxisChange: () => {}, onAlignToWorkplane: () => {}, onRotationChange: () => {},
        onPositionChange: () => {}, onConnectorsChange: () => {}, onApply: () => {}, onCancel: () => {},
      }));
    });
    const { panel } = mount({});
    render("split", "none");
    const button = () => panel.querySelector<HTMLButtonElement>(".split-swap-sides");
    expect(button()?.textContent).toBe("Swap sides");
    expect(button()?.title).toContain("arrow");
    act(() => button()!.click());
    expect(swaps).toBe(1);

    render("split", "plugs");
    expect(button()?.title).toContain("pegs");
    act(() => button()!.click());
    expect(swaps).toBe(2);

    render("stretch", "none");
    expect(button()).toBeNull();
  });
});

describe("the Split panel's connectors placed by hand (Discussion #2695)", () => {
  const spotButtons = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLButtonElement>(".split-spot-control button")];

  it("offers Place by hand with dowels, plugs, a dovetail, magnets and grip fins, not with a lip or none", () => {
    for (const kind of ["dowels", "plugs", "dovetail", "magnets", "snaps"] as const) {
      const { panel } = mount({ kind });
      expect(spotButtons(panel).map((button) => button.textContent)).toEqual(["Place by hand"]);
      act(() => root?.unmount());
      container?.remove();
    }
    for (const kind of ["lip", "none"] as const) {
      const { panel } = mount({ kind });
      expect(spotButtons(panel)).toEqual([]);
      act(() => root?.unmount());
      container?.remove();
    }
    root = null;
  });

  it("turns clicking on the plane on and off, and shows Clear and the count once spots are set", () => {
    let toggled = 0;
    let cleared = 0;
    const { panel } = mount({ kind: "dowels", spots: [[1, 2, 3], [4, 5, 6]] }, { state: "idle" }, {
      spotPicking: true,
      onSpotPickToggle: () => { toggled += 1; },
      onSpotsClear: () => { cleared += 1; },
    });
    const [place, clear] = spotButtons(panel);
    expect(place.getAttribute("aria-pressed")).toBe("true");
    expect(clear.textContent).toBe("Clear");
    expect(text(panel)).toContain("Set by hand: 2.");
    act(() => place.click());
    act(() => clear.click());
    expect([toggled, cleared]).toEqual([1, 1]);
  });

  it("says how many spots got no connector, and nothing of spots when none are set", () => {
    const spots: Array<[number, number, number]> = [[0, 0, 0], [10, 0, 0], [20, 0, 0]];
    const { panel } = mount({ kind: "dowels", spots }, {
      state: "done", tally: { placed: 1, faces: 1, tooSmall: 0, tooThin: 0, spotsOnFace: 2, spotsWithoutRoom: 1 }, holes: 0, points: [],
    });
    expect(summary(panel)).toContain("Spots without a connector: 2 – off the cut face, too close to its edge or to another spot.");
    act(() => root?.unmount());
    container?.remove();
    const { panel: plain } = mount({ kind: "dowels" }, done({ placed: 2 }));
    expect(summary(plain).some((line) => line?.startsWith("Spots"))).toBe(false);
  });

  it("leaves Place by hand out where the plate puts the planes", () => {
    const { panel } = mount({ kind: "dowels", spots: [[0, 0, 0]] }, done({ placed: 2 }), { mode: "fit" });
    expect(spotButtons(panel)).toEqual([]);
    expect(summary(panel).some((line) => line?.startsWith("Spots"))).toBe(false);
  });
});
