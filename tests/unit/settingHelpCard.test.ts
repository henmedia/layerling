// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { settingScenes } from "../../scripts/guide-tool-scenes.mjs";
import { PenHoverTips } from "@/components/PenHoverTips";
import { getShapeProperties } from "@/components/workplane/ShapeInspector";
import { setLanguage } from "@/lib/i18n";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";
import {
  DEFAULT_PROPERTY_HINT_KEYS,
  PROPERTY_PICTURE,
  SETTING_PICTURE_IDS,
  defaultPropertyHintKey,
  inlineHelpCardFor,
  settingCardOf,
  settingHintProps,
  settingPictureName,
  settingPictureUrl,
} from "@/lib/settingHelpCard";
import { makeShapeFromAsset, toolbarShapeAssets, vesaPlate100Asset } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const root = process.cwd();

/**
 * Self-evident settings that stay WITHOUT a help card: their label alone says all there is to say.
 * Checked below so none of them accidentally gains a fallback hint, and every other setting across
 * every library entry and variant must have a hint.
 */
export const SELF_EVIDENT_PROPERTIES = new Set([
  // Basic dimensions & transform
  "width",
  "length",
  "height",
  "diameter",
  "outerDiameter",
  "innerDiameter",
  "thickness",
  "positionX",
  "positionY",
  "positionZ",
  "rotateX",
  "rotateY",
  "rotateZ",
  "pivotX",
  "pivotY",
  "pivotZ",
  "bottomWidth",
  "bottomLength",
  "topWidth",
  "topLength",
  "baseRadius",
  // Text & labels
  "text",
  "font",
  "nameTagText",
  "archPartText",
  "tagBackFont",
  "textEdgeSize",
  "vasePattern.patternText",
  // Threads, fasteners, holes
  "headHeight",
  "headDiameter",
  "collarHeight",
  "collarDiameter",
  "threadLength",
  "driveDepth",
  "wingWidth",
  "keyholeDepth",
  "keyholeHead",
  "keyholeLength",
  "screwBossHole",
  "screwBossHoleDepth",
  "screwHoleHead",
  "screwHoleHeadDepth",
  "screwHoleShaft",
  // Basic shape dimensions
  "arrowHead",
  "arrowHeadWidth",
  "arrowShaft",
  "bentTubeInner",
  "bentTubeProfileWidth",
  "bentTubeSize",
  "bentTubeWall",
  "bentTubeSegmentLength",
  "boxFrameX",
  "boxFrameY",
  "boxFrameZ",
  "braillePlateThickness",
  "corrugatedThickness",
  "crescentThickness",
  "eggHeight",
  "eggWidth",
  "starOuterSize",
  "vesaCorner",
  "latchWidth",
  "ribLength",
  "marbleTrackLength",
  // A lithophane's form, its photo and its stand
  "lithophane.form",
  "lithophane.corner",
  "lithophanePhoto.zoom",
  "lithophanePhoto.brightness",
  "lithophanePhoto.contrast",
  "lithophaneStand.form",
  "lithophaneStand.corner",
  // Loft dimensions
  "loftBottomDepth",
  "loftBottomWidth",
  "loftSectionDepth",
  "loftSectionWidth",
  "loftTopDepth",
  "loftTopWidth",
  // Hinge & pipe clamp dimensions
  "hingeCornerRadius",
  "hingeLeafThickness",
  "hingePinDiameter",
  "hingeScrewDiameter",
  "pipeClampDiameter",
  "pipeClampScrewSize",
  "pipeClampSlotDepth",
  "pipeClampSlotPitch",
  "pipeClampSlotWidth",
  "pipeClampSpacerThickness",
  "pipeClampWall",
  // Bricks & architecture dimensions
  "brickArm",
  "brickLength",
  "brickWidth",
  "archPartArch",
  "archPartPanes",
  "archPartScaleOwn",
  "archPartWall",
  "archPartWidth",
  "houseRoofWidth",
  "windowFrameBorder",
  "windowFrameColumns",
  "windowFrameRows",
  // Gridfinity dimensions & text inputs
  "gridfinityUnitsX",
  "gridfinityUnitsY",
  "gridfinityUnitsZ",
  "gridfinityCompartmentColumn",
  "gridfinityCompartmentLabelAlign",
  "gridfinityCompartmentLabelWidth",
  "gridfinityCompartmentRow",
  "gridfinityDividerThickness",
  "gridfinityLabelBackText",
  "gridfinityLabelBackTextOutside",
  "gridfinityLabelBackWidth",
  "gridfinityLabelFrontText",
  "gridfinityLabelFrontTextOutside",
  "gridfinityLabelFrontWidth",
  "gridfinityLabelLeftText",
  "gridfinityLabelLeftTextOutside",
  "gridfinityLabelLeftWidth",
  "gridfinityLabelRightText",
  "gridfinityLabelRightTextOutside",
  "gridfinityLabelRightWidth",
  "gridfinityOpeningDepthBack",
  "gridfinityOpeningDepthFront",
  "gridfinityOpeningDepthLeft",
  "gridfinityOpeningDepthRight",
  "gridfinityOpeningWidthBack",
  "gridfinityOpeningWidthFront",
  "gridfinityOpeningWidthLeft",
  "gridfinityOpeningWidthRight",
  // Skadis & shelf connector dimensions
  "skadisArm",
  "skadisArmThickness",
  "skadisDividersX",
  "skadisDividerThickness",
  "skadisFloor",
  "skadisLabelHeight",
  "skadisLabelPartHeight",
  "skadisLabelWidth",
  "skadisNotchDepth",
  "skadisNotchWidth",
  "skadisPlate",
  "skadisRailDepth",
  "skadisWall",
  "shelfConnectorArmLength",
  "shelfConnectorBase",
  "shelfConnectorBoardBack",
  "shelfConnectorBoardBottom",
  "shelfConnectorBoardFront",
  "shelfConnectorBoardLeft",
  "shelfConnectorBoardRight",
  "shelfConnectorBoardSide",
  "shelfConnectorBoardThickness",
  "shelfConnectorScrewHole",
  "shelfConnectorWall",
  // Lattice tower dimensions, and the choices whose words say it all
  "towerBolt",
  "towerBrace",
  "towerBracing",
  "towerBracketHeight",
  "towerHeight",
  "towerLeg",
  "towerMargin",
  "towerPinLength",
  "towerPipe",
  "towerPipeLength",
  "towerPipeWall",
  "towerPlan",
  "towerPlate",
  "towerReach",
  "towerScaleOwn",
  "towerTaper",
  // Panel scale dimensions and self-evident value/number fields
  "panelScaleDiameter",
  "panelScaleFrom",
  "panelScaleLength",
  "panelScaleNumbers",
  "panelScaleTextSize",
  "panelScaleTickLength",
  "panelScaleTickWidth",
  "panelScaleTo",
  // Tyre and rim: sizes and counts whose label says it all
  "wheelDiameter",
  "wheelWidth",
  "tyreWall",
  "tyreTextSize",
  "rimSpokes",
  "rimHoleShape",
  "rimHub",
  "rimBoltStyle",
  // Ladder, grating platform, entry stairs dimensions
  "ladderBracketBottom",
  "ladderBrackets",
  "ladderBracketThickness",
  "ladderBracketTop",
  "ladderCageBars",
  "ladderCageDepth",
  "ladderCageEnd",
  "ladderCageStart",
  "ladderCageWidth",
  "ladderHoopSpacing",
  "ladderHoopThickness",
  "ladderRail",
  "ladderRung",
  "ladderRungSpacing",
  "ladderWidth",
  "platformBar",
  "platformCrossBar",
  "platformCrossSpacing",
  "platformFrame",
  "platformGap",
  "platformLength",
  "platformOpeningOffset",
  "platformOpeningWidth",
  "platformPostSpacing",
  "platformRailBack",
  "platformRailFront",
  "platformRailHeight",
  "platformRailLeft",
  "platformRailRight",
  "platformRailThickness",
  "platformReliefDepth",
  "platformThickness",
  "platformToeHeight",
  "platformWidth",
  "stairsPlank",
  "stairsRailHeight",
  "stairsRailThickness",
  "stairsRise",
  "stairsStringer",
  "stairsWidth",
  // Picture frame, patties, turning knob dimensions
  "pictureFrame.artHeight",
  "pictureFrame.artThickness",
  "pictureFrame.artWidth",
  "pictureFrame.backerThickness",
  "pictureFrame.cornerRadius",
  "pictureFrame.edgeAmplitude",
  "pictureFrame.edgePitch",
  "pictureFrame.matBorder",
  "pictureFrame.matThickness",
  "pictureFrame.profileHeight",
  "pictureFrame.profileWidth",
  "pattiesAmount",
  "pattiesCorners",
  "pattiesCount",
  "pattiesFanBottom",
  "pattiesFanSide",
  "pattiesFanTop",
  "pattiesFrame",
  "pattiesSides",
  // Vase, plant pot, lampshade & pattern dimensions/counts
  "vase.baseEdgeSize",
  "vase.drawRepeat",
  "vase.polyRound",
  "vase.polySides",
  "vase.rimEdgeSize",
  "vase.section2From",
  "vase.section2Round",
  "vase.section2Sides",
  "vase.section2To",
  "vase.section2WaveAmp",
  "vase.section2Waves",
  "vase.sectionWaveAmp",
  "vase.sectionWaves",
  "vase.swayCount",
  "vase.wall",
  "vaseFloor.cutoutAspect",
  "vaseFloor.cutoutFrom",
  "vaseFloor.cutoutSeed",
  "vaseFloor.cutoutSize",
  "vaseFloor.cutoutTo",
  "vaseFloor.cutoutWeb",
  "vaseFloor.drainCenterDiameter",
  "vaseFloor.drainDiameter",
  "vaseFloor.lampBaseHeight",
  "vaseFloor.lampBaseRibs",
  "vaseFloor.lampBaseWidth",
  "vaseFloor.lampBulbDiameter",
  "vaseFloor.lampBulbLength",
  "vaseFloor.lampDisc",
  "vaseFloor.lampDiscHeight",
  "vaseFloor.lampHole",
  "vaseFloor.lampNotchHeight",
  "vaseFloor.lampRing",
  "vaseFloor.lampSpokeWidth",
  "vaseFloor.lampWallScrew",
  "vaseFloor.lineWidth",
  "vaseFloor.puckDiameter",
  "vaseFloor.reinforceCount",
  "vaseFloor.reinforceDepth",
  "vaseFloor.rubberFootDepth",
  "vaseFloor.rubberFootDiameter",
  "vaseFloor.slitWidth",
  "vaseLamp.lampBaseHeight",
  "vaseLamp.lampBaseRibs",
  "vaseLamp.lampBaseWidth",
  "vaseLamp.lampBulbDiameter",
  "vaseLamp.lampBulbLength",
  "vaseLamp.lampDisc",
  "vaseLamp.lampDiscHeight",
  "vaseLamp.lampHole",
  "vaseLamp.lampNotchHeight",
  "vaseLamp.lampRing",
  "vaseLamp.lampSpokeWidth",
  "vaseLamp.lampWallScrew",
  "vaseLamp.puckDiameter",
  "vaseParts.frogHole",
  "vaseParts.insertStandoff",
  "vaseParts.insertWall",
  "vaseParts.lampWallScrew",
  "vaseParts.legDiameter",
  "vaseParts.legHeight",
  "vaseParts.legInset",
  "vaseParts.legShape",
  "vaseParts.legSplay",
  "vaseParts.lidClearance",
  "vaseParts.lidDepth",
  "vaseParts.lidGrip",
  "vaseParts.lidKnob",
  "vaseParts.lidThickness",
  "vaseParts.magnetDiameter",
  "vaseParts.magnetHeight",
  "vaseParts.reservoirHeight",
  "vaseParts.saucerGap",
  "vaseParts.saucerHeight",
  "vaseParts.saucerWall",
  "vaseParts.threadPitch",
  "vaseParts.tubeDiameter",
  "vasePattern.leafOverlap",
  "vasePattern.leafShape",
  "vasePattern.leafSize",
  "vasePattern.lowpolyAround",
  "vasePattern.lowpolyJitter",
  "vasePattern.lowpolyRows",
  "vasePattern.patternTwist",
  "vasePattern.reliefDepth",
  "vasePattern.ribCount",
  "vasePattern.ribDepth",
  "vasePattern.stripeCount",
  "vasePattern.stripeDepth",
  "vasePattern.stripeTurn",
  "vasePattern.voronoiCell",
  "vasePattern.voronoiDepth",
  "vasePattern.voronoiGap",
  "vasePattern.waveAmplitude",
  "vasePattern.zoneFrom",
  "vasePattern.zoneTo",
  "vasePatternMore.grooveWidth",
  "vasePatternMore.leafAspect",
  "vasePatternMore.leafCurve",
  "vasePatternMore.leafLayout",
  "vasePatternMore.leafOverlap",
  "vasePatternMore.leafTilt",
  "vasePatternMore.leafVeins",
  "vasePatternMore.lowpolySeed",
  "vasePatternMore.patternAspect",
  "vasePatternMore.patternGroup",
  "vasePatternMore.patternWidth",
  "vasePatternMore.ribShape",
  "vasePatternMore.stripeStyle",
  "vasePatternMore.stripeWidth",
  "vasePatternMore.voronoiSeed",
  "vasePatternMore.waveCount",
  "vasePot.drainCenterDiameter",
  "vasePot.drainDiameter",
  "vasePot.frogHole",
  "vasePot.insertStandoff",
  "vasePot.insertWall",
  "vasePot.lampWallScrew",
  "vasePot.magnetDiameter",
  "vasePot.magnetHeight",
  "vasePot.reservoirHeight",
  "vasePot.saucerGap",
  "vasePot.saucerHeight",
  "vasePot.saucerWall",
  "vasePot.tubeDiameter",
  "turningKnobArmTipWidth",
  "turningKnobArmWidth",
  "turningKnobCollarDiameter",
  "turningKnobDiameter",
  "turningKnobHexAcrossFlats",
  "turningKnobHexHoleDiameter",
  "turningKnobHexSize",
  "turningKnobHubDiameter",
  "turningKnobInsertDiameter",
  "turningKnobInsertLength",
  "turningKnobInsertSize",
  "turningKnobLength",
  "turningKnobLobes",
  "turningKnobPocketDepth",
  "turningKnobTipRadius",
]);

function pointerMove(target: Element, init: { pointerType?: string; buttons?: number } = {}) {
  const event = new MouseEvent("pointermove", { bubbles: true });
  Object.defineProperty(event, "pointerType", { value: init.pointerType ?? "mouse" });
  Object.defineProperty(event, "buttons", { value: init.buttons ?? 0 });
  target.dispatchEvent(event);
}

/** Collect every setting built for a library entry across its base state, every select option, and toggles turned on/off. */
function vaseVariants(base: WorkplaneShape): WorkplaneShape[] {
  const withVase = (vase: Record<string, unknown>): WorkplaneShape => ({ ...base, vase } as WorkplaneShape);
  const purposes = ["vase", "topf", "lampe"] as const;
  const variants: WorkplaneShape[] = [];
  for (const purpose of purposes) {
    variants.push(
      withVase({ purpose, body: "voll", reinforce: "rippen", lamp: purpose === "lampe" ? "sockel" : "keine" }),
      withVase({ purpose, body: "hohl", rimEdge: "rund", drainHoles: 0, wallMount: "keine", saucerMode: "keine", insertMode: "keine", lamp: "keine" }),
      withVase({
        purpose,
        body: "hohl",
        section: "vieleck",
        section2: "vieleck",
        twistMode: "kurve",
        rimEdge: "rund",
        baseEdge: "fase",
        drainHoles: 4,
        drainCenter: "ja",
        rubberFeet: 4,
        cutout: "voronoi",
        legMode: "angeformt",
        saucerMode: "schale",
        insertMode: "pflanze",
        wallMount: "schiene",
        lidMode: "kanne",
        lamp: "keine",
      }),
      withVase({
        purpose,
        body: "hohl",
        section: "welle",
        section2: "welle",
        swayAngle: 15,
        drainHoles: 4,
        drainCenter: "nein",
        saucerMode: "andock",
        saucerHold: "magnet",
        insertMode: "bewaesserung",
        lidMode: "schraube",
        lamp: "keine",
      }),
      withVase({ purpose, body: "hohl", section: "gezeichnet", drawSymmetry: "windmuehle", insertMode: "stecker", lamp: "keine" }),
      withVase({ purpose, body: "hohl", insertMode: "roehrchen", lamp: "keine" }),
      withVase({ purpose, body: "hohl", lamp: "sockel", lampBaseLight: "scheibe", lampNotch: 5 }),
      withVase({ purpose, body: "hohl", lamp: "sockel", lampBaseLight: "fassung", lampSocket: "eigen", lampBulb: "eigen", lampNotch: 5 }),
      withVase({ purpose, body: "hohl", lamp: "haengend", lampSocket: "eigen", lampSpokes: 3, lampBulb: "eigen" }),
      withVase({ purpose, body: "hohl", lamp: "stehend", lampNotch: 5 }),
      withVase({ purpose, body: "hohl", lamp: "wand" }),
      withVase({ purpose, body: "hohl", lamp: "puck", lampNotch: 5 }),
    );
  }
  for (const effectPatch of [
    { effect: "rillen", waveAmplitude: 2 },
    { effect: "streifen" },
    { effect: "voronoi" },
    { effect: "lowpoly" },
    { effect: "bild" },
    { effect: "ringe" },
    { effect: "wellen" },
    { effect: "wisp" },
    { effect: "tulpenblaetter" },
    { effect: "blaetter" },
  ]) {
    variants.push(withVase({ purpose: "vase", body: "voll", ...effectPatch }));
  }
  return variants;
}

function collectAssetProperties(asset: (typeof toolbarShapeAssets)[number], seen: Set<string>) {
  const base = makeShapeFromAsset(asset);
  const keyOf = (s: WorkplaneShape) =>
    [
      s.kind,
      ...Object.entries(s)
        .filter(([, v]) => typeof v === "string" || typeof v === "boolean" || (v !== null && typeof v === "object" && !Array.isArray(v)))
        .map(([k, v]) => `${k}=${typeof v === "object" ? JSON.stringify(v) : v}`),
    ]
      .sort()
      .join("|");
  const baseKey = keyOf(base);
  if (seen.has(baseKey)) return [];
  seen.add(baseKey);

  const collected: ReturnType<typeof getShapeProperties> = [];
  if (base.kind === "vase") {
    for (const variant of [base, ...vaseVariants(base)]) {
      collected.push(...getShapeProperties(variant, () => undefined, DEFAULT_WORKPLANE_WORKSPACE));
    }
    return collected;
  }

  const views: Array<{ loftSection?: "bottom" | "top" } | undefined> =
    base.kind === "loft" ? [{ loftSection: "bottom" }, { loftSection: "top" }] : [undefined];

  const visit = (shape: WorkplaneShape, expandSelects: boolean, expandToggles: boolean) => {
    const nextSelects: WorkplaneShape[] = [];
    const togglePatches: Partial<WorkplaneShape>[] = [];
    for (const view of views) {
      let lastPatch: Partial<WorkplaneShape> | null = null;
      const props = getShapeProperties(shape, (patch) => { lastPatch = patch; }, DEFAULT_WORKPLANE_WORKSPACE, view);
      collected.push(...props);
      for (const prop of props) {
        if (expandSelects && prop.type === "select" && prop.options) {
          for (const opt of prop.options) {
            if (opt.value === prop.value) continue;
            lastPatch = null;
            try { prop.onChange(opt.value); } catch { /* ignore */ }
            if (lastPatch) {
              const candidate = { ...shape, ...lastPatch };
              const k = keyOf(candidate);
              if (!seen.has(k)) {
                seen.add(k);
                nextSelects.push(candidate);
              }
            }
          }
        } else if (expandToggles && prop.type === "toggle") {
          lastPatch = null;
          try { prop.onChange(!prop.value); } catch { /* ignore */ }
          if (lastPatch) {
            if (!prop.value) {
              togglePatches.push(lastPatch);
            } else {
              const candidate = { ...shape, ...lastPatch };
              const k = keyOf(candidate);
              if (!seen.has(k)) {
                seen.add(k);
                nextSelects.push(candidate);
              }
            }
          }
        }
      }
    }
    if (togglePatches.length > 0) {
      const combined = Object.assign({}, shape, ...togglePatches) as WorkplaneShape;
      const k = keyOf(combined);
      if (!seen.has(k)) {
        seen.add(k);
        nextSelects.push(combined);
      }
    }
    return nextSelects;
  };

  const depth1 = visit(base, true, true);
  for (const variant of depth1) {
    const depth2 = visit(variant, false, true);
    for (const leaf of depth2) visit(leaf, false, false);
  }
  return collected;
}

describe("setting help cards data and exceptions", () => {
  it("keeps self-evident properties out of the default hint table", () => {
    for (const id of SELF_EVIDENT_PROPERTIES) {
      expect(id in DEFAULT_PROPERTY_HINT_KEYS, `${id} is self-evident and should stay without a card`).toBe(false);
    }
  });

  it("explains every non-self-evident setting across every library entry and its variants", async () => {
    await loadTextFonts();
    setLanguage("en");
    const seen = new Set<string>();
    const unexplained = new Map<string, string>();
    for (const asset of [...toolbarShapeAssets, vesaPlate100Asset]) {
      for (const prop of collectAssetProperties(asset, seen)) {
        if (prop.hint?.trim() || defaultPropertyHintKey(prop.id) || SELF_EVIDENT_PROPERTIES.has(prop.id)) continue;
        if (!unexplained.has(prop.id)) unexplained.set(prop.id, `${prop.id} ("${prop.label}" on ${asset.id})`);
      }
    }
    expect(
      [...unexplained.values()],
      "Every setting must either have a hint (inline or in DEFAULT_PROPERTY_HINT_KEYS) or be listed in SELF_EVIDENT_PROPERTIES so new settings are not forgotten.",
    ).toEqual([]);
  }, 60_000);

  it("maps every default hint key to real EN and DE messages", () => {
    for (const [id, key] of Object.entries(DEFAULT_PROPERTY_HINT_KEYS)) {
      expect(key, id).toBeTruthy();
      expect(MESSAGES_EN[key!], `EN missing ${key}`).toBeTruthy();
      expect(MESSAGES_DE[key!], `DE missing ${key}`).toBeTruthy();
    }
  });

  it("has a scene and generated picture for every setting picture id", () => {
    const pictureNames = new Set(SETTING_PICTURE_IDS.map((id) => settingPictureName(id)));
    for (const id of Object.values(PROPERTY_PICTURE)) {
      expect(SETTING_PICTURE_IDS.includes(id!), `unknown picture id ${id}`).toBe(true);
    }
    for (const name of Object.keys(settingScenes)) {
      expect(pictureNames.has(name), `scene ${name} is not listed in SETTING_PICTURE_IDS`).toBe(true);
      expect(existsSync(join(root, "docs/guide/images/en", `${name}.webp`)), `missing picture ${name}.webp`).toBe(true);
    }
  });
});

describe("resting on a setting or tool option name", () => {
  let view: Root | null = null;

  afterEach(() => {
    act(() => view?.unmount());
    view = null;
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.documentElement.dir = "ltr";
    document.body.className = "";
    document.body.innerHTML = "";
  });

  function mountTips(markup: string, cards = true, viewport = { width: 1500, height: 950 }) {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    Object.defineProperty(window, "innerWidth", { configurable: true, value: viewport.width });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: viewport.height });
    document.body.innerHTML = `${markup}<div id="host"></div>`;
    view = createRoot(document.getElementById("host")!);
    act(() => view!.render(createElement(PenHoverTips, { cards })));
  }

  function attrs(label: string, hint: string, picture?: Parameters<typeof settingHintProps>[2]) {
    const map = settingHintProps(label, hint, picture);
    return Object.entries(map)
      .map(([k, v]) => `${k}="${v.replace(/"/g, "&quot;")}"`)
      .join(" ");
  }

  it("shows the exact runtime hint text and picture when resting on a hinted name, and holds native title", async () => {
    const hint = "Rounds the upright corners of the shape.";
    mountTips(`
      <aside class="shape-inspector">
        <label class="range-property">
          <span class="range-property-name scrubbable" title="Drag to change" ${attrs("Corner fillet", hint, "corner-fillet")}>
            Corner fillet
            <button type="button" class="property-info" title="Show explanation">i</button>
          </span>
          <input type="text" value="4" />
        </label>
        <label class="range-property">
          <span class="range-property-name scrubbable" title="Drag to change">Width</span>
          <input type="text" value="20" />
        </label>
      </aside>
    `);
    const name = document.querySelector<HTMLElement>("[data-help-card-text]")!;
    act(() => { pointerMove(name); });
    // Native title is held back while resting on the name so it never lies over the card.
    expect(name.getAttribute("title")).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    const card = document.querySelector<HTMLElement>(".tool-help-card");
    expect(card?.querySelector("strong")?.textContent).toBe("Corner fillet");
    expect(card?.querySelector("p")?.textContent).toBe(hint);
    expect(card?.querySelector("img")?.getAttribute("src")).toBe(settingPictureUrl("corner-fillet"));

    // Leaving to the self-evident Width row restores title and shows no card.
    const widthName = document.querySelectorAll<HTMLElement>(".range-property-name")[1];
    act(() => { pointerMove(widthName); });
    expect(name.getAttribute("title")).toBe("Drag to change");
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(document.querySelector(".tool-help-card")).toBeNull();

    // Hovering the field itself or the nested info button does not open the setting card.
    const input = document.querySelector("input")!;
    const infoBtn = document.querySelector(".property-info")!;
    expect(settingCardOf(input)).toBeNull();
    expect(settingCardOf(infoBtn)).toBeNull();
  });

  it("suppresses only while dragging, actively typing/wheeling (2 s), or with a select open, and recovers when focus stays or same option is picked", async () => {
    const hint = "Number of flat faces around the shape.";
    mountTips(`
      <aside class="shape-inspector">
        <label class="range-property">
          <span class="range-property-name" ${attrs("Sides", hint)}>Sides</span>
          <input id="num" type="text" value="24" />
        </label>
        <label class="select-property">
          <span ${attrs("Profile", "Cross-section shape.")}>Profile</span>
          <select id="sel"><option value="a">A</option><option value="b">B</option></select>
        </label>
      </aside>
    `);
    const name = document.querySelector<HTMLElement>("[data-help-card-text]")!;
    const num = document.getElementById("num") as HTMLInputElement;
    const sel = document.getElementById("sel") as HTMLSelectElement;

    // While dragging (mouse button held): no card.
    act(() => { pointerMove(name, { buttons: 1 }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(document.querySelector(".tool-help-card")).toBeNull();

    // Merely clicking/focusing a number field without typing does NOT block hovering names.
    act(() => { num.focus(); pointerMove(name); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    expect(document.querySelector(".tool-help-card")).not.toBeNull();

    // Actively typing (keydown) suppresses cards for 2 seconds, then cards work again even while focused.
    act(() => {
      num.dispatchEvent(new KeyboardEvent("keydown", { key: "5", bubbles: true }));
      pointerMove(name);
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1200); });
    expect(document.querySelector(".tool-help-card")).toBeNull();
    // After 2 seconds since the last key, moving onto a name shows the card again without blurring num.
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    act(() => { pointerMove(name); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    expect(document.querySelector(".tool-help-card")).not.toBeNull();

    // Turning the mouse wheel suppresses cards for 2 seconds.
    act(() => { window.dispatchEvent(new Event("wheel")); pointerMove(name); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1200); });
    expect(document.querySelector(".tool-help-card")).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });

    // While select is open: no card.
    act(() => {
      sel.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
      sel.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      pointerMove(name);
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(document.querySelector(".tool-help-card")).toBeNull();

    // Picking the same option (click with no change event) clears selectOpen so cards work again.
    act(() => {
      sel.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      pointerMove(name);
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    expect(document.querySelector(".tool-help-card")).not.toBeNull();

    // Opening select and closing it by clicking the select again also clears selectOpen.
    act(() => {
      sel.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
      sel.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      sel.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
      sel.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      pointerMove(name);
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    expect(document.querySelector(".tool-help-card")).not.toBeNull();

    // Normal dismiss on click, key, wheel, scroll.
    for (const dismiss of [
      () => window.dispatchEvent(new Event("pointerdown")),
      () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" })),
      () => window.dispatchEvent(new Event("wheel")),
      () => window.dispatchEvent(new Event("scroll")),
    ]) {
      await act(async () => { await vi.advanceTimersByTimeAsync(2100); });
      act(() => { document.body.dispatchEvent(new MouseEvent("pointermove", { bubbles: true })); });
      act(() => { pointerMove(name); });
      await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
      expect(document.querySelector(".tool-help-card")).not.toBeNull();
      act(() => { dismiss(); });
      expect(document.querySelector(".tool-help-card")).toBeNull();
    }
  });

  it("places the card beside the panel in LTR, in RTL, at 900x560, and beside a tool window", async () => {
    const hint = "Cuts straight openings through the box.";
    // LTR: inspector at right edge (1180..1490 in 1500x950) -> card goes to the left of the panel.
    mountTips(`<aside class="shape-inspector"><span ${attrs("Open frame", hint)}>Open frame</span></aside>`, true, { width: 1500, height: 950 });
    const panel = document.querySelector(".shape-inspector")!;
    const name = document.querySelector<HTMLElement>("[data-help-card-text]")!;
    panel.getBoundingClientRect = () => ({ left: 1180, right: 1490, top: 60, bottom: 900, width: 310, height: 840, x: 1180, y: 60, toJSON: () => ({}) });
    name.getBoundingClientRect = () => ({ left: 1196, right: 1320, top: 240, bottom: 262, width: 124, height: 22, x: 1196, y: 240, toJSON: () => ({}) });
    act(() => { pointerMove(name); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    const ltrCard = document.querySelector<HTMLElement>(".tool-help-card")!;
    expect(Number.parseFloat(ltrCard.style.left) + 160).toBeLessThanOrEqual(1180 - 8);

    // RTL: inspector at left edge (10..320 in 1500x950) -> card goes to the right of the panel.
    act(() => view?.unmount());
    document.documentElement.dir = "rtl";
    mountTips(`<aside class="shape-inspector"><span ${attrs("Open frame", hint)}>Open frame</span></aside>`, true, { width: 1500, height: 950 });
    const rtlPanel = document.querySelector(".shape-inspector")!;
    const rtlName = document.querySelector<HTMLElement>("[data-help-card-text]")!;
    rtlPanel.getBoundingClientRect = () => ({ left: 10, right: 320, top: 60, bottom: 900, width: 310, height: 840, x: 10, y: 60, toJSON: () => ({}) });
    rtlName.getBoundingClientRect = () => ({ left: 24, right: 148, top: 240, bottom: 262, width: 124, height: 22, x: 24, y: 240, toJSON: () => ({}) });
    act(() => { pointerMove(rtlName); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    const rtlCard = document.querySelector<HTMLElement>(".tool-help-card")!;
    expect(Number.parseFloat(rtlCard.style.left) - 160).toBeGreaterThanOrEqual(320 + 8);

    // Small viewport 900x560: inspector at right edge (580..890) -> card fits beside it and stays inside viewport.
    act(() => view?.unmount());
    document.documentElement.dir = "ltr";
    mountTips(`<aside class="shape-inspector"><span ${attrs("Open frame", hint)}>Open frame</span></aside>`, true, { width: 900, height: 560 });
    const smallPanel = document.querySelector(".shape-inspector")!;
    const smallName = document.querySelector<HTMLElement>("[data-help-card-text]")!;
    smallPanel.getBoundingClientRect = () => ({ left: 580, right: 890, top: 50, bottom: 540, width: 310, height: 490, x: 580, y: 50, toJSON: () => ({}) });
    smallName.getBoundingClientRect = () => ({ left: 596, right: 720, top: 300, bottom: 322, width: 124, height: 22, x: 596, y: 300, toJSON: () => ({}) });
    act(() => { pointerMove(smallName); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    const smallCard = document.querySelector<HTMLElement>(".tool-help-card")!;
    const smallLeft = Number.parseFloat(smallCard.style.left);
    expect(smallLeft - 160).toBeGreaterThanOrEqual(8);
    expect(smallLeft + 160).toBeLessThanOrEqual(580 - 8);
  });

  it("stays off when the Help cards for tools setting is disabled", async () => {
    mountTips(`<aside class="shape-inspector"><span title="Drag to change" ${attrs("Sides", "Number of flat faces.")}>Sides</span></aside>`, false);
    const name = document.querySelector<HTMLElement>("[data-help-card-text]")!;
    act(() => { pointerMove(name); });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(document.querySelector(".tool-help-card")).toBeNull();
    expect(name.getAttribute("title")).toBe("Drag to change");
  });

  it("resolves the same text and picture for Interactive Help from either the name or the field", () => {
    document.body.innerHTML = `
      <label class="range-property">
        <span class="range-property-name" ${attrs("Corner fillet", "Rounds the upright corners.", "corner-fillet")}>Corner fillet</span>
        <input id="field" type="text" value="4" />
      </label>
      <label class="range-property">
        <span class="range-property-name">Width</span>
        <input id="plain" type="text" value="20" />
      </label>
    `;
    const fromField = inlineHelpCardFor(document.getElementById("field"));
    expect(fromField?.title).toBe("Corner fillet");
    expect(fromField?.card.t).toBe("Rounds the upright corners.");
    expect(fromField?.card.p).toBe(settingPictureUrl("corner-fillet"));
    expect(inlineHelpCardFor(document.getElementById("plain"))).toBeNull();
  });
});
