"use client";

import { MAGNET_POCKET_SHAPES } from "@/lib/magnetPocket";
import { useEffect, useState } from "react";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { Check, LoaderCircle, X } from "lucide-react";
import { MAX_LID_DRAW_CLAMP, MAX_LID_DRAW_WIDTH, MIN_LID_DRAW_CLAMP, MIN_LID_DRAW_WIDTH, lidDrawLatchMeasures } from "@/lib/lidDrawLatch";
import { MAX_LID_GASKET_DEPTH, MAX_LID_GASKET_RISE, MAX_LID_GASKET_WIDTH, MIN_LID_GASKET_DEPTH, MIN_LID_GASKET_RING, MIN_LID_GASKET_RISE, MIN_LID_GASKET_WIDTH, lidGasketRim, lidGasketRing } from "@/lib/lidGasket";
import { MAX_LID_HINGE_DOT_REACH, MIN_LID_HINGE_DOT_REACH, normalizeLidHingeDotReach } from "@/lib/lidHingeDots";
import { MAX_LID_HOOK_LENGTH, MIN_LID_HOOK_LENGTH } from "@/lib/lidHookClasp";
import { MAX_LID_TURN_LENGTH, MIN_LID_TURN_LENGTH, lidTurnButtonMeasures } from "@/lib/lidTurnButton";
import { IconOptionSelector } from "@/components/workplane/IconOptionSelector";
import { LidLatchPicture } from "@/components/workplane/LidLatchPictures";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { MAX_TEXT_SPACING, MIN_TEXT_SPACING } from "@/lib/textGeometry";
import { formatThreadPlayWarning } from "@/lib/threadGeometry";
import { lidTurnsWithHinge } from "@/lib/lidGroup";
import {
  LID_FITS,
  LID_HANDLES,
  LID_NOTCH_COUNTS,
  LID_HINGE_SIDES,
  LID_HINGE_STYLES,
  LID_HINGE_TYPES,
  LID_CORNER_SCREW_FASTENERS,
  LID_CORNER_SCREW_HEADS,
  LID_CORNER_SCREW_SIZES,
  LID_MAGNET_SIZES,
  LID_THREAD_STANDARDS,
  LID_THREAD_STANDARD_SPECS,
  LID_TYPES,
  MAX_BAYONET_AXIAL_GAP,
  MAX_BAYONET_DEPTH,
  MAX_BAYONET_DETENT,
  MAX_BAYONET_LUGS,
  MAX_BAYONET_TURN,
  MAX_CLICK_BUMP_HEIGHT,
  LID_TOP_EDGES,
  MAX_FLIP_TOP_OPENING,
  MAX_LID_TOP_EDGE,
  MIN_LID_TOP_EDGE,
  MAX_HINGE_GAP,
  MAX_HINGE_KNUCKLES,
  MAX_HINGE_PIN,
  MAX_HINGE_PIN_PLAY,
  MAX_LID_DEPTH,
  MAX_LID_GAP,
  MAX_LID_THICKNESS,
  MAX_LID_THREAD_OFFSET,
  MAX_LID_THREAD_PITCH,
  MAX_LID_THREAD_TURNS,
  MAX_LID_WALL,
  MAX_MAGNET_DIAMETER,
  MAX_MAGNET_GAP,
  MAX_MAGNET_HEIGHT,
  MAX_SLIDE_FRAME,
  MIN_BAYONET_AXIAL_GAP,
  MIN_BAYONET_DEPTH,
  MIN_BAYONET_LUGS,
  MIN_BAYONET_TURN,
  MIN_CLICK_BUMP_HEIGHT,
  MIN_FLIP_TOP_OPENING,
  MIN_HINGE_GAP,
  MIN_HINGE_PIN,
  MIN_HINGE_PIN_PLAY,
  MIN_LID_DEPTH,
  MIN_LID_THICKNESS,
  MIN_LID_THREAD_OFFSET,
  MIN_LID_THREAD_PITCH,
  MIN_LID_THREAD_TURNS,
  MIN_LID_WALL,
  MIN_MAGNET_DIAMETER,
  MIN_MAGNET_HEIGHT,
  SCREW_MIN_WALL,
  bayonetTurn,
  flipTopThickness,
  hingeKnuckleRadius,
  lidClickBumpsOnFits, LID_CLICK_BUMPS_ON, lidClickBumpsFit,
  lidFlipTopFits,
  lidGasketFits,
  lidHandleFits,
  lidHingeHasDots,
  lidHingeStyle,
  lidLatchesFit,
  lidStackNoFootFits,
  lidStackTopFits,
  LID_LATCH_STYLES,
  type LidLatchStyle,
  MAX_LID_SNAP_UNDERCUT,
  MIN_LID_SNAP_UNDERCUT,
  lidSnapHookArm,
  MAX_LID_BOLT_DIAMETER,
  MAX_LID_BOLT_PLAY,
  MAX_LID_BOLT_TRAVEL,
  MAX_LID_LATCH_LABEL,
  MAX_LID_SLIDER_PLAY,
  MAX_LID_SLIDER_WIDTH,
  MIN_LID_BOLT_DIAMETER,
  MIN_LID_BOLT_PLAY,
  MIN_LID_BOLT_TRAVEL,
  MIN_LID_SLIDER_PLAY,
  MIN_LID_SLIDER_WIDTH,
  lidNeckDiameter,
  lidNeckFit,
  lidIsBayonet,
  lidTakesExtras,
  lidTakesMagnets,
  lidStandardThread,
  lidFlushBaseFits,
  lidOpenThroughFits,
  lidTetherFits,
  cornerScrewPlan,
  lidThicknessForCornerScrews,
  lidThicknessForMagnets,
  lidThread,
  lidTopEdgeFits,
  lidTopEdgeSize,
  lidGripFits,
  MAX_LID_GRIP_NOTCHES,
  MIN_LID_GRIP_WIDTH,
  MAX_LID_GRIP_WIDTH,
  MIN_LID_GRIP_DEPTH,
  MAX_LID_GRIP_DEPTH,
  normalizeLidOptions,
  lidSlideStopHeight,
  lidSlideStopReach,
  lidSlideStopsFit,
  LID_SLIDE_STOP_BUMPS,
  MIN_SLIDE_STOP_HEIGHT,
  slideFrameNeeded,
  type LidOptions,
  LID_LABEL_SIDES,
  LID_LABEL_TURNS,
  MAX_LID_LABEL_SIZE,
  MIN_LID_LABEL_SIZE,
  MAX_LID_LABEL_LENGTH,
  lidLabelsFit,
  LID_SPLITS,
  lidSplitAlongX,
  lidSplitColumns,
  lidSplitCounts,
  lidSplitFits,
} from "@/lib/lidTool";
import { MAX_LID_LATCHES, MAX_LID_LATCH_GRIP, MAX_LID_LATCH_WIDTH, MIN_LID_LATCH_GRIP, MIN_LID_LATCH_WIDTH, lidLatchMeasures } from "@/lib/lidLatch";
import { numberLocale, t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { formatLengthWithUnit, lengthDisplayUnit, parseMeasurementInput } from "@/lib/measurementUnits";
import { fromPrinterPlay } from "@/lib/printerPlay";
import { useLanguage } from "@/lib/useLanguage";
import { usePrinterPlay } from "@/lib/usePrinterPlay";
import type { MeasurementAccuracy, WorkplaneWorkspaceSettings } from "@/types/layerling";

/**
 * A lid for a body open at the top (#1009): pushed into the opening, put over the outside, gripping the wall from both
 * sides (#1062) or laid flat on it. It comes out as a body of its own beside the one it closes, ready to print. With
 * magnets, it holds by four round magnets in the corners, in pockets in the body's rim and in the lid. With a hinge, it
 * swings open about a pin along the body's back, tight in the body's knuckles and turning in the lid's; a flush hinge can
 * have end plugs that close the pin's hole flush with the body's outside (Discussion #1387). With click bumps
 * it snaps into dimples in the body (#1234), the bumps as high as asked; a handle is a pull tab on the lid or a finger
 * notch in the body (#1230). A screw lid (Discussion #1393) is a cap with a thread inside its rim for a round body, which
 * gets the matching thread on the outside of its top; it holds by that alone. Its thread can be a standard bottle's or
 * jar's instead of its own: the cap then fits that bottle, and the body gets the neck's thread only if it is that neck,
 * which the panel says how to make. A screw-in lid (Discussion #1432) is the other way round: a plate with a threaded plug below it that screws into the same thread inside the body's opening. A bayonet lid (Discussion #1424) is a cap
 * for a round body too, with an L-shaped slot inside its rim for each of the lugs on the outside of the body's top: pushed
 * down and turned, it locks, as far as its lugs give or as far as set, up to a quarter turn. A slide-in lid (Discussion #1443) is a plate for a box that slides in through the wall picked,
 * its edges in grooves in the other three, like a pencil box's; its click bump and finger grip are its own; with a frame it sits lower, the walls round it at their full height, and goes in through a slot. A screw or bayonet lid can have a tether that keeps the cap with the body when it is off (asked in the
 * Layerling User Group on Facebook), or be a flip-top: a flap in its plate opens a round opening to pour from. While the
 * panel is open, a grey preview shows the lid the settings would make beside the body, with its loose parts and what goes
 * onto the body (Discussion #2130), and follows every change a moment later; it can be switched off.
 * A lid for a box with compartments can be split over its dividers (asked in the drucktipps3d.de forum): one lid for
 * each compartment of the row, or as many compartments under each lid as typed in, each with its own hinge.
 */
export function LidPanel({
  targetName,
  settings,
  workspace,
  busy,
  error,
  onChange,
  onApply,
  onCancel,
  neck = null,
  rooms,
  replaces = false,
  otherEnd = false,
  onChangeRooms,
  preview = null,
}: {
  targetName: string;
  settings: LidOptions;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  error: string | null;
  onChange: (patch: Partial<LidOptions>) => void;
  onApply: () => void;
  onCancel: () => void;
  /**
   * With a standard's thread (issue #1482), the body's top as Make lid measures it (`lidTopForShapes`): undefined while
   * it is measured, null when it is not round. `fit` is the diameter "Fit the body to the neck" makes it, null for a
   * body that button cannot resize (`lidNeckFitPatch`); `fitting` while it does.
   */
  neck?: { top: { outer: number; inner: number } | null | undefined; fit: number | null; fitting: boolean; onFit: () => void } | null;
  /**
   * With labels, the body's compartments as Make lid numbers them (`lidRoomsForShapes`), seen from above: undefined while
   * they are measured, null for a body without an opening at the top.
   */
  rooms?: { outline: [number, number][][]; rooms: { points: [number, number][]; centre: [number, number] }[]; dividersFrom?: number } | null;
  /** The body has a lid from this tool already: the panel starts from its settings, and Apply changes that lid. */
  replaces?: boolean;
  /** The body has a lid on its other end only (it was turned over since): Apply makes a second lid, for this end. */
  otherEnd?: boolean;
  /** Opens Hollow on the box to change its compartments: offered for a box Hollow can hollow again. */
  onChangeRooms?: () => void;
  /**
   * The live preview (Discussion #2130): whether it shows, whether the next one is being worked out, whether one is
   * shown, and why there is none (the reason Make lid would give), with the switch.
   */
  preview?: { on: boolean; working: boolean; shown: boolean; note: string | null; onToggle: (on: boolean) => void; onShow: () => void } | null;
}) {
  useLanguage();
  // The gap and the pin's play say when they are still what the printer's play gave them (printerPlay.ts).
  const printerPlay = usePrinterPlay();
  const title = t("lid.title");
  // A magnet needs its pocket and a skin above it in the plate: a thinner plate is made thick enough for it.
  // Raised, it says so under the plate's thickness until that is set by hand; set thinner by hand, it says what is needed.
  const [raised, setRaised] = useState(false);
  // Screws in the corners (Discussion #1938) go the same way: a countersunk head needs its cone and some hole below it.
  // They sit where the magnets would and hold the lid down all round, so switching them on switches magnets and a hinge
  // off, and either of those switches the screws off. Only in the two corners opposite the hinge (Discussion #2329), they
  // go with a hinge outside the back wall: then a hinge switched on is made that one, and screws stay with it.
  const withMagnet = (given: Partial<LidOptions>) => {
    const wanted = { ...settings, ...given };
    const screwsWithHinge = wanted.twoCorners && lidHingeStyle(wanted) === "outside";
    const patch: Partial<LidOptions> = given.cornerScrews
      ? { ...given, ...(settings.magnets ? { magnets: false } : {}), ...(settings.hinge && !screwsWithHinge ? { hinge: false } : {}) }
      : given.magnets && settings.cornerScrews ? { ...given, cornerScrews: false }
        : given.hinge && settings.cornerScrews ? (screwsWithHinge ? given : { ...given, cornerScrews: false })
          : given.twoCorners === false && settings.cornerScrews && settings.hinge ? { ...given, hinge: false } : given;
    const next = { ...settings, ...patch };
    const thickness = next.cornerScrews ? lidThicknessForCornerScrews(next) : lidThicknessForMagnets(next);
    const raise = (next.magnets || next.cornerScrews) && settings.thickness < thickness;
    if (raise) setRaised(true);
    onChange(raise ? { ...patch, thickness } : patch);
  };
  const needed = settings.cornerScrews ? lidThicknessForCornerScrews(settings) : lidThicknessForMagnets(settings);
  // A slide-in lid takes no magnets: its plate lies between the walls, with no rim under it for their pockets.
  const magnetsFit = lidTakesMagnets(settings);
  const cornerScrews = settings.cornerScrews && magnetsFit;
  const tooThin = (settings.magnets || settings.cornerScrews) && magnetsFit && settings.thickness < needed - 1e-9;
  const plainNum = (value: number) => value.toLocaleString(numberLocale());
  const lenWs = { ...workspace, accuracy: Math.max(workspace.accuracy, 2) as MeasurementAccuracy };
  const displayUnit = lengthDisplayUnit(workspace).label;
  const unitSuffix = ` ${displayUnit}`;
  const millimetres = (value: number) => formatLengthWithUnit(value, lenWs);
  const lenNum = (value: number) => {
    const text = millimetres(value);
    return text.endsWith(unitSuffix) ? text.slice(0, -unitSuffix.length) : text;
  };
  // A lip and a rim together would hit the back wall as the lid swings open: the hinge goes with a lip, a flat lid or a
  // cap, whose hinge sits below its rim (Discussion #1220).
  const hingeFits = LID_HINGE_TYPES.includes(settings.type);
  // A cap's hinge is always outside, below its rim: it has no style to pick.
  const hingeStyle = lidHingeStyle(settings);
  // Two dots instead of a pin (Discussion #2924), which only a hinge outside takes.
  const hingeDots = lidHingeHasDots(settings);
  // What the split goes by: the hinge as Make lid applies it (a kind with no hinge has none), not the raw setting left over from another kind.
  const splitHinge = { hinge: settings.hinge && hingeFits, hingeSide: settings.hingeSide, split: settings.split };
  // Click bumps stand on a lip or a rim; a pivot lid has neither, nor an edge for a tab or a finger.
  const bumpsFit = lidClickBumpsFit(settings);
  const handleFits = lidHandleFits(settings);
  const handle = handleFits ? settings.handle : "none";
  // A screw lid holds by its thread and a bayonet lid by its lugs: the magnets, hinge, click bumps and handle stay switched
  // off, with one line saying why.
  const extras = lidTakesExtras(settings);
  const screw = settings.type === "screw";
  const screwIn = settings.type === "screwIn";
  const bayonet = lidIsBayonet(settings);
  // Its lugs inside the opening (Discussion #3267): the slots are on a plug instead of in a cap.
  const bayonetIn = settings.type === "bayonetIn";
  // A lid that slides over the box (`slideOver`) shares the slide-in lid's side and click bump; its skirts take the cap's
  // depth and wall, and it has no frame.
  const slideOver = settings.type === "slideOver";
  const slide = settings.type === "slide" || slideOver;
  const thread = lidThread(settings);
  // A standard's thread sets its own pitch and turns: their sliders give way to what the standard is and what it takes.
  const neckStandard = screw && settings.threadStandard !== "own" ? settings.threadStandard : null;
  const standard = neckStandard ? lidStandardThread(neckStandard) : null;
  const threadPlayWarning = (screw || screwIn)
    ? formatThreadPlayWarning(standard ? (standard.major - standard.clear) / 2 : thread.depth, settings.gap, lenWs)
    : undefined;
  // A flip-top's flap and hinge need a plate thick enough for them: thinner, it says how thick.
  const flipTopFits = lidFlipTopFits(settings);
  const flipTopNeeds = flipTopThickness(settings);
  // Whether the body's top is the standard's neck, said before the lid is made, as Make lid will find it (lidNeckFit).
  const neckTop = neckStandard && neck ? neck.top : undefined;
  const neckMiss = neckStandard && neckTop !== undefined ? lidNeckFit(neckStandard, neckTop) : null;
  // A slide-in lid's frame must leave the wall whole above the slot: thinner, it says how much is needed.
  const frameNeeds = slideFrameNeeded(settings);
  // Whether the body has dividers a slide-in lid's stops click at: up to the rim, or lower but within the bumps' reach.
  const divided = (rooms?.rooms.length ?? 0) > 1 || (rooms?.dividersFrom !== undefined && rooms.dividersFrom < lidSlideStopReach(settings));
  // Latches go on a plug or flat lid whose plate lies on the rim; a pivot lid lies in the opening.
  const latchesFit = lidLatchesFit(settings) && !(settings.hinge && hingeStyle === "pivot");
  // A gasket lies in a rim the lid's plate presses on; its ring as it comes out of the settings.
  const gasketFits = lidGasketFits(settings);
  const gasketRefused = lidGasketFits({ ...settings, hingeDots: false }) ? "lid.error.gasketDots" : "lid.error.gasketType";
  const gasketRing = lidGasketRing({ width: settings.gasketWidth, depth: settings.gasketDepth, rise: settings.gasketRise });
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel offset-panel lid-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("lid.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="lid" />
          <button type="button" aria-label={t("lid.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{targetName}</strong>
        <span>{t("lid.help")}</span>
      </div>

      {replaces ? <span className="shell-openings-summary" role="status" data-testid="lid-replaces">{t("lid.replacesHint")}</span> : null}
      {otherEnd && !replaces ? <span className="shell-openings-summary" role="status" data-testid="lid-other-end">{t("lid.otherEndHint")}</span> : null}
      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.type")}>
        <span {...settingHintProps(t("lid.type"), t(`lid.type.${settings.type}Hint`))}>{t("lid.type")}</span>
        <div className="shell-opening-options">
          {LID_TYPES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={settings.type === option}
              className={settings.type === option ? "active" : ""}
              title={t(`lid.type.${option}Hint`)}
              disabled={busy}
              onClick={() => onChange({ type: option })}
            >
              {t(`lid.type.${option}`)}
            </button>
          ))}
        </div>
      </div>
      <span className="shell-openings-summary">{t(`lid.type.${settings.type}Hint`)}</span>

      {/* A screw lid's thread is its own or a standard bottle's or jar's. */}
      {screw ? (
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.threadStandard")}>
          <span {...settingHintProps(t("lid.threadStandard"), t(`lid.threadStandardHint.${settings.threadStandard}`))}>{t("lid.threadStandard")}</span>
          <div className="shell-opening-options">
            {LID_THREAD_STANDARDS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={settings.threadStandard === option}
                className={settings.threadStandard === option ? "active" : ""}
                title={option === "own" ? undefined : t(`lid.threadStandardHint.${option}`)}
                disabled={busy}
                onClick={() => onChange({ threadStandard: option })}
              >
                {option === "own" ? t("lid.threadStandard.own") : LID_THREAD_STANDARD_SPECS[option].name}
              </button>
            ))}
          </div>
          {settings.threadStandard === "own" ? null : <span className="shell-openings-summary">{t(`lid.threadStandardHint.${settings.threadStandard}`)}</span>}
        </div>
      ) : null}
      {/* The body measured against the neck, before the lid is made, and a button that resizes it to fit (issue #1482). */}
      {standard && neck ? (
        <div className="lid-neck-fit">
          <span className="shell-openings-summary" role="status">
            {neckTop === undefined
              ? t("lid.neckMeasuring")
              : neckTop === null
                ? t("lid.neckNotRound")
                : t(neckMiss ? "lid.neckSize" : "lid.neckFits", {
                  measured: millimetres(Math.round(200 * neckTop.outer) / 100), standard: standard.name,
                  from: lenNum(Math.round(standard.neckFrom * 100) / 100), to: millimetres(Math.round(standard.neckTo * 100) / 100),
                })}
          </span>
          {neckTop !== undefined && (neckTop === null || neckMiss) ? (
            neck.fit !== null ? (<>
              <button type="button" className="secondary lid-neck-fit-button" disabled={busy || neck.fitting} onClick={neck.onFit}>
                {neck.fitting ? <LoaderCircle className="edge-modifier-spinner" size={15} /> : null}
                {neck.fitting ? t("lid.neckFitting") : t("lid.neckFit")}
              </button>
              <span className="shell-openings-summary">{t("lid.neckFitHint", { diameter: millimetres(neck.fit) })}</span>
            </>) : neckTop !== null ? (
              <span className="shell-openings-summary">{t("lid.neckFitByHand", { diameter: millimetres(lidNeckDiameter(neckStandard!)) })}</span>
            ) : null
          ) : null}
        </div>
      ) : null}

      <EdgeModifierSlider
        label={t("lid.thickness")}
        value={settings.thickness}
        min={MIN_LID_THICKNESS}
        max={MAX_LID_THICKNESS}
        step={0.2}
        workspace={workspace}
        length
        disabled={busy}
        onChange={(value) => {
          setRaised(false);
          onChange({ thickness: value });
        }}
      />
      {tooThin ? (
        <span className="shell-openings-summary" role="status">{t(cornerScrews ? "lid.error.cornerScrewsThinLid" : "lid.error.magnetsThinLid", { thickness: millimetres(needed) })}</span>
      ) : (settings.magnets || settings.cornerScrews) && magnetsFit && raised ? (
        <span className="shell-openings-summary" role="status">{t(cornerScrews ? "lid.cornerScrewsThicknessRaised" : "lid.magnetsThicknessRaised", { thickness: millimetres(settings.thickness) })}</span>
      ) : null}

      {settings.type === "flat" ? null : (<>
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.fit")}>
          <span {...settingHintProps(t("lid.fit"), t("lid.fitHint"))}>{t("lid.fit")}</span>
          <div className="shell-opening-options">
            {LID_FITS.map((fit, index) => (
              <button
                key={fit}
                type="button"
                role="radio"
                aria-checked={Math.abs(settings.gap - fit) < 1e-9}
                className={Math.abs(settings.gap - fit) < 1e-9 ? "active" : ""}
                disabled={busy}
                onClick={() => onChange({ gap: fit })}
              >
                {t((["lid.fit.tight", "lid.fit.normal", "lid.fit.loose"] as const)[index], {
                  gap: displayUnit === "mm" ? fit.toLocaleString(numberLocale()) : `${fit.toLocaleString(numberLocale())} mm`,
                })}
              </button>
            ))}
          </div>
        </div>
        <EdgeModifierSlider
          label={t("lid.gap")}
          hint={t("lid.gapHint")}
          picture="clearance"
          value={settings.gap}
          min={0}
          max={MAX_LID_GAP}
          step={0.05}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onChange({ gap: value })}
        />
        {fromPrinterPlay("lid.gap", settings.gap, printerPlay) ? <span className="shell-openings-summary">{t("printerPlay.fromFitTest")}</span> : null}
        {threadPlayWarning ? <span className="shell-openings-summary property-hint property-warning" role="status" data-testid="lid-thread-play-warning">{threadPlayWarning}</span> : null}
        {/* A screw lid's rim, and a screw-in lid's plug, reach down as far as their thread goes: the pitch times the turns. */}
        {(screw && !standard) || screwIn ? (<>
          <EdgeModifierSlider
            label={t("lid.threadPitch")}
            hint={t("prop.pitchHint")}
            value={settings.threadPitch}
            min={MIN_LID_THREAD_PITCH}
            max={MAX_LID_THREAD_PITCH}
            step={0.5}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onChange({ threadPitch: value })}
          />
          <EdgeModifierSlider
            label={t("lid.threadTurns")}
            hint={t("lid.threadTurnsHint")}
            value={settings.threadTurns}
            min={MIN_LID_THREAD_TURNS}
            max={MAX_LID_THREAD_TURNS}
            step={0.5}
            workspace={workspace}
            decimals={1}
            disabled={busy}
            onChange={(value) => onChange({ threadTurns: value })}
          />
          {/* How far below the rim the thread starts (Discussion #1594): the wall stays plain above it, the rim or plug reaches that much further down. */}
          <EdgeModifierSlider
            label={t("lid.threadOffset")}
            hint={t("lid.threadOffsetHint")}
            value={settings.threadOffset}
            min={MIN_LID_THREAD_OFFSET}
            max={MAX_LID_THREAD_OFFSET}
            step={0.5}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onChange({ threadOffset: value })}
          />
          <span className="shell-openings-summary">{t("lid.threadOffsetHint")}</span>
        </>) : screw ? null : bayonet ? (<>
          {/* How many lugs, how far the cap's rim reaches down over them, and its room along the axis above the ledge. */}
          <EdgeModifierSlider
            label={t("lid.bayonetLugs")}
            hint={t(bayonetIn ? "lid.bayonetInLugsHint" : "lid.bayonetLugsHint")}
            value={settings.bayonetLugs}
            min={MIN_BAYONET_LUGS}
            max={MAX_BAYONET_LUGS}
            step={1}
            workspace={workspace}
            decimals={0}
            disabled={busy}
            onChange={(value) => onChange({ bayonetLugs: normalizeLidOptions({ bayonetLugs: value }).bayonetLugs })}
          />
          {/* How far the cap turns to lock: 0 as the lugs give, or set by hand, held to what fits round the body. */}
          <EdgeModifierSlider
            label={t("lid.bayonetTurn")}
            hint={t("lid.bayonetTurnHint")}
            value={settings.bayonetTurn}
            min={0}
            max={MAX_BAYONET_TURN}
            step={5}
            gap={{ from: 0, to: MIN_BAYONET_TURN }}
            unit="°"
            workspace={workspace}
            decimals={0}
            disabled={busy}
            onChange={(value) => onChange({ bayonetTurn: normalizeLidOptions({ bayonetTurn: value }).bayonetTurn })}
          />
          {settings.bayonetTurn > 0 ? <span className="shell-openings-summary">{t("lid.bayonetTurnHint")}</span> : null}
          <EdgeModifierSlider
            label={t(bayonetIn ? "lid.depthPlug" : "lid.depthCap")}
            value={settings.bayonetDepth}
            min={MIN_BAYONET_DEPTH}
            max={MAX_BAYONET_DEPTH}
            step={0.5}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onChange({ bayonetDepth: value })}
          />
          <EdgeModifierSlider
            label={t("lid.bayonetAxialGap")}
            hint={t("lid.bayonetAxialGapHint")}
            picture="clearance"
            value={settings.bayonetAxialGap}
            min={MIN_BAYONET_AXIAL_GAP}
            max={MAX_BAYONET_AXIAL_GAP}
            step={0.05}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onChange({ bayonetAxialGap: value })}
          />
        </>) : slide ? (<>
          {/* The wall it slides in through, as in the starting view (the view cube's Front faces you). */}
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.slideSide")}>
            <span {...settingHintProps(t("lid.slideSide"), t(slideOver ? "lid.slideOverHint" : settings.slideFrame > 0 ? "lid.slideHintFrame" : "lid.slideHint"))}>{t("lid.slideSide")}</span>
            <div className="shell-opening-options">
              {LID_HINGE_SIDES.map((side) => (
                <button
                  key={side}
                  type="button"
                  role="radio"
                  aria-checked={settings.slideSide === side}
                  className={settings.slideSide === side ? "active" : ""}
                  disabled={busy}
                  onClick={() => onChange({ slideSide: side })}
                >
                  {t(`shell.side.${side}`)}
                </button>
              ))}
            </div>
          </div>
          <span className="shell-openings-summary">{t(slideOver ? "lid.slideOverHint" : settings.slideFrame > 0 ? "lid.slideHintFrame" : "lid.slideHint")}</span>
          {/* How far the skirts reach down the outside of the walls: at least as far as the grooves need. */}
          {slideOver ? (
            <EdgeModifierSlider
              label={t("lid.depthCap")}
              value={settings.depth}
              min={MIN_LID_DEPTH}
              max={MAX_LID_DEPTH}
              step={0.5}
              workspace={workspace}
              length
              disabled={busy}
              onChange={(value) => onChange({ depth: value })}
            />
          ) : (<>
          {/* How far below the rim the lid sits, framed by the walls (Discussion #1443): 0 is flush, the wall cut down. */}
          <EdgeModifierSlider
            label={t("lid.slideFrame")}
            hint={t("lid.slideFrameHint")}
            value={settings.slideFrame}
            min={0}
            max={MAX_SLIDE_FRAME}
            step={0.2}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onChange({ slideFrame: value })}
          />
          {settings.slideFrame > 0 && settings.slideFrame < frameNeeds - 1e-9 ? (
            <span className="shell-openings-summary" role="status">{t("lid.error.slideThinFrame", { frame: millimetres(frameNeeds) })}</span>
          ) : <span className="shell-openings-summary">{t("lid.slideFrameHint")}</span>}
          </>)}
        </>) : (
          <EdgeModifierSlider
            label={t(settings.type === "cap" ? "lid.depthCap" : settings.type === "both" ? "lid.depthBoth" : "lid.depth")}
            value={settings.depth}
            min={MIN_LID_DEPTH}
            max={MAX_LID_DEPTH}
            step={0.5}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onChange({ depth: value })}
          />
        )}
        {/* A slide-in lid has neither lip nor rim: its tongues follow the walls' grooves. */}
        {slide && !slideOver ? null : (
          <EdgeModifierSlider
            label={t(screwIn || bayonetIn ? "lid.wallPlug" : settings.type === "cap" || screw || bayonet || slideOver ? "lid.wallCap" : settings.type === "both" ? "lid.wallBoth" : "lid.wall")}
            value={settings.wall}
            min={MIN_LID_WALL}
            max={MAX_LID_WALL}
            step={0.2}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onChange({ wall: value })}
          />
        )}
        {standard ? (
          <span className="shell-openings-summary">{t("lid.screwStandardHint", {
            standard: standard.name, major: millimetres(standard.major), pitch: millimetres(standard.pitch), depth: millimetres(standard.capDepth),
            from: lenNum(Math.round(standard.neckFrom * 100) / 100), to: millimetres(Math.round(standard.neckTo * 100) / 100),
          })}</span>
        ) : screw ? (
          <span className="shell-openings-summary">{t("lid.screwHint", { depth: millimetres(Math.round(thread.depth * 100) / 100), height: millimetres(Math.round(thread.height * 10) / 10) })}</span>
        ) : null}
        {/* The plug's wall is SCREW_MIN_WALL at least, whatever the slider says. */}
        {screwIn ? (
          <span className="shell-openings-summary">
            {t("lid.screwInHint", { depth: millimetres(Math.round(thread.depth * 100) / 100), height: millimetres(Math.round(thread.height * 10) / 10), wall: millimetres(Math.max(settings.wall, SCREW_MIN_WALL)) })}
          </span>
        ) : null}
        {/* A screw-in lid open through is a threaded ring, for tubes that screw together end to end (Discussion #2519). */}
        {lidOpenThroughFits(settings) ? (<>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.openThrough} disabled={busy} onChange={(event) => onChange({ openThrough: event.target.checked })} />
            <span {...settingHintProps(t("lid.openThrough"), t("lid.openThroughHint"))}>{t("lid.openThrough")}</span>
          </label>
          {settings.openThrough ? <span className="shell-openings-summary">{t("lid.openThroughHint")}</span> : null}
        </>) : null}
        {/* The rib behind each locked lug, which it clicks past; then how it goes on, with the turn set or its count's. */}
        {bayonet ? (<>
          <EdgeModifierSlider
            label={t("lid.bayonetDetent")}
            hint={t("lid.bayonetDetentHint")}
            value={settings.bayonetDetent}
            min={0}
            max={MAX_BAYONET_DETENT}
            step={0.05}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onChange({ bayonetDetent: value })}
          />
          <span className="shell-openings-summary">{t("lid.bayonetDetentHint")}</span>
          <span className="shell-openings-summary">{t(bayonetIn ? "lid.bayonetInHint" : "lid.bayonetHint", { count: settings.bayonetLugs, turn: plainNum(settings.bayonetTurn || bayonetTurn(settings.bayonetLugs)) })}</span>
        </>) : null}
        {/* The body widened below a screw cap to the cap's width, so the two close flush (Discussion #2148); not with a tether, whose ring goes round the body there. */}
        {lidFlushBaseFits(settings) && !settings.tether ? (<>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.flushBase} disabled={busy} onChange={(event) => onChange({ flushBase: event.target.checked })} />
            <span {...settingHintProps(t("lid.flushBase"), t("lid.flushBaseHint"))}>{t("lid.flushBase")}</span>
          </label>
          {settings.flushBase ? <span className="shell-openings-summary">{t("lid.flushBaseHint")}</span> : null}
        </>) : null}
        {/* A cap that is turned off can stay tied to the body: two rings and a strap, printed beside it. */}
        {lidTetherFits(settings) ? (<>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.tether} disabled={busy} onChange={(event) => onChange({ tether: event.target.checked })} />
            <span {...settingHintProps(t("lid.tether"), t("lid.tetherHint"))}>{t("lid.tether")}</span>
          </label>
          {settings.tether ? <span className="shell-openings-summary">{t("lid.tetherHint")}</span> : null}
        </>) : null}
        {/* A cap that stays on can open in its plate: a flap over a round opening, on a strip that bends as its hinge. */}
        {flipTopFits ? (<>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.flipTop} disabled={busy} onChange={(event) => onChange({ flipTop: event.target.checked })} />
            <span {...settingHintProps(t("lid.flipTop"), t("lid.flipTopHint"))}>{t("lid.flipTop")}</span>
          </label>
          {settings.flipTop ? (<>
            <EdgeModifierSlider
              label={t("lid.flipTopOpening")}
              hint={t("lid.flipTopHint")}
              value={settings.flipTopOpening}
              min={MIN_FLIP_TOP_OPENING}
              max={MAX_FLIP_TOP_OPENING}
              step={0.5}
              workspace={workspace}
              length
              disabled={busy}
              onChange={(value) => onChange({ flipTopOpening: value })}
            />
            {settings.thickness < flipTopNeeds - 1e-9 ? (
              <span className="shell-openings-summary" role="status">{t("lid.error.flipTopThin", { thickness: millimetres(flipTopNeeds) })}</span>
            ) : null}
            <span className="shell-openings-summary">{t("lid.flipTopHint")}</span>
          </>) : null}
        </>) : null}
        {/* Finger notches round a cap that is turned by hand, so it is easier to take hold of (Discussion #2777). */}
        {lidGripFits(settings) ? (<>
          <EdgeModifierSlider
            label={t("lid.gripNotches")}
            hint={t("lid.gripHint")}
            value={settings.gripNotches}
            min={0}
            max={MAX_LID_GRIP_NOTCHES}
            step={1}
            workspace={workspace}
            decimals={0}
            disabled={busy}
            onChange={(value) => onChange({ gripNotches: normalizeLidOptions({ gripNotches: value }).gripNotches })}
          />
          {settings.gripNotches > 0 ? (<>
            <EdgeModifierSlider
              label={t("lid.gripWidth")}
              value={settings.gripWidth}
              min={MIN_LID_GRIP_WIDTH}
              max={MAX_LID_GRIP_WIDTH}
              step={0.5}
              workspace={workspace}
              length
              disabled={busy}
              onChange={(value) => onChange({ gripWidth: value })}
            />
            <EdgeModifierSlider
              label={t("lid.gripDepth")}
              value={settings.gripDepth}
              min={MIN_LID_GRIP_DEPTH}
              max={MAX_LID_GRIP_DEPTH}
              step={0.1}
              workspace={workspace}
              length
              disabled={busy}
              onChange={(value) => onChange({ gripDepth: value })}
            />
            <span className="shell-openings-summary">{t("lid.gripHint")}</span>
          </>) : null}
        </>) : null}
        {/* A cap's top rim rounded or chamfered as it is made: afterwards it is one mesh with its thread, too large for the edge tool (Discussion #1426). */}
        {lidTopEdgeFits(settings) ? (<>
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.topEdge")}>
            <span {...settingHintProps(t("lid.topEdge"), t("lid.topEdgeHint"))}>{t("lid.topEdge")}</span>
            <div className="shell-opening-options">
              {LID_TOP_EDGES.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={settings.topEdge === option}
                  className={settings.topEdge === option ? "active" : ""}
                  disabled={busy}
                  onClick={() => onChange({ topEdge: option })}
                >
                  {t(`lid.topEdge.${option}`)}
                </button>
              ))}
            </div>
          </div>
          {settings.topEdge !== "square" ? (<>
            <EdgeModifierSlider
              label={t("lid.topEdgeSize")}
              value={settings.topEdgeSize}
              min={MIN_LID_TOP_EDGE}
              max={MAX_LID_TOP_EDGE}
              step={0.1}
              workspace={workspace}
              length
              disabled={busy}
              onChange={(value) => onChange({ topEdgeSize: value })}
            />
            {lidTopEdgeSize(settings) < settings.topEdgeSize - 1e-9 ? (
              <span className="shell-openings-summary" role="status">{t("lid.topEdgeThin", { size: millimetres(lidTopEdgeSize(settings)) })}</span>
            ) : null}
            <span className="shell-openings-summary">{t("lid.topEdgeHint")}</span>
          </>) : null}
        </>) : null}
      </>)}

      {!extras || slide ? <span className="shell-openings-summary" role="status">{t(slide ? "lid.error.slideExtras" : bayonet ? "lid.error.bayonetExtras" : "lid.error.screwExtras")}</span> : null}
      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={settings.magnets && magnetsFit} disabled={busy || !magnetsFit} onChange={(event) => withMagnet({ magnets: event.target.checked })} />
        <span {...settingHintProps(t("lid.magnets"), t("lid.magnetsHint"))}>{t("lid.magnets")}</span>
      </label>
      {settings.magnets && magnetsFit ? (<>
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.magnetSize")}>
          <span {...settingHintProps(t("lid.magnetSize"), t("magnetPocket.sizeHint"))}>{t("lid.magnetSize")}</span>
          <div className="shell-opening-options">
            {LID_MAGNET_SIZES.map(({ diameter, height }) => {
              const active = Math.abs(settings.magnetDiameter - diameter) < 1e-9 && Math.abs(settings.magnetHeight - height) < 1e-9;
              return (
                <button
                  key={`${diameter}x${height}`}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={active ? "active" : ""}
                  disabled={busy}
                  onClick={() => withMagnet({ magnetDiameter: diameter, magnetHeight: height })}
                >
                  {t("lid.magnetSizeOption", { diameter: plainNum(diameter), height: plainNum(height) })}
                </button>
              );
            })}
          </div>
        </div>
        <EdgeModifierSlider
          label={t("lid.magnetDiameter")}
          value={settings.magnetDiameter}
          min={MIN_MAGNET_DIAMETER}
          max={MAX_MAGNET_DIAMETER}
          step={0.5}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => withMagnet({ magnetDiameter: value })}
        />
        <EdgeModifierSlider
          label={t("lid.magnetHeight")}
          value={settings.magnetHeight}
          min={MIN_MAGNET_HEIGHT}
          max={MAX_MAGNET_HEIGHT}
          step={0.5}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => withMagnet({ magnetHeight: value })}
        />
        <EdgeModifierSlider
          label={t("lid.magnetGap")}
          hint={t("lid.magnetsHint")}
          picture="clearance"
          value={settings.magnetGap}
          min={0}
          max={MAX_MAGNET_GAP}
          step={0.05}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onChange({ magnetGap: value })}
        />
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("magnetPocket.shape")} title={t("magnetPocket.shapeHint")}>
          <span {...settingHintProps(t("magnetPocket.shape"), t("magnetPocket.shapeHint"))}>{t("magnetPocket.shape")}</span>
          <div className="shell-opening-options">
            {MAGNET_POCKET_SHAPES.map((shape) => (
              <button key={shape} type="button" role="radio" aria-checked={settings.magnetShape === shape} className={settings.magnetShape === shape ? "active" : ""} disabled={busy} onClick={() => onChange({ magnetShape: shape })}>
                {t(shape === "hex" ? "holePattern.form.hexagon" : "holePattern.form.round")}
              </button>
            ))}
          </div>
        </div>
        <span className="shell-openings-summary">{t("lid.magnetsHint")}</span>
      </>) : null}

      {/* Screws in the corners (Discussion #1938): posts in the body for inserts or screws, and holes for them in the lid. */}
      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={cornerScrews} disabled={busy || !magnetsFit} onChange={(event) => withMagnet({ cornerScrews: event.target.checked })} />
        <span {...settingHintProps(t("lid.cornerScrews"), t("lid.cornerScrewsHint", { hole: millimetres(cornerScrewPlan(normalizeLidOptions(settings)).hole), depth: millimetres(cornerScrewPlan(normalizeLidOptions(settings)).depth) }))}>{t("lid.cornerScrews")}</span>
      </label>
      {cornerScrews ? (<>
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.cornerScrewFastener")}>
          <span {...settingHintProps(t("lid.cornerScrewFastener"), t("lid.cornerScrewFastenerHint"))}>{t("lid.cornerScrewFastener")}</span>
          <div className="shell-opening-options">
            {LID_CORNER_SCREW_FASTENERS.map((fastener) => (
              <button key={fastener} type="button" role="radio" aria-checked={settings.cornerScrewFastener === fastener} className={settings.cornerScrewFastener === fastener ? "active" : ""} disabled={busy} onClick={() => withMagnet({ cornerScrewFastener: fastener })}>
                {t(`lid.cornerScrewFastener.${fastener}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.cornerScrewSize")}>
          <span>{t("lid.cornerScrewSize")}</span>
          <div className="shell-opening-options">
            {LID_CORNER_SCREW_SIZES.map((size) => (
              <button key={size} type="button" role="radio" aria-checked={settings.cornerScrewSize === size} className={settings.cornerScrewSize === size ? "active" : ""} disabled={busy} onClick={() => withMagnet({ cornerScrewSize: size })}>
                {size}
              </button>
            ))}
          </div>
        </div>
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.cornerScrewHead")}>
          <span {...settingHintProps(t("lid.cornerScrewHead"), t("lid.cornerScrewHeadHint"))}>{t("lid.cornerScrewHead")}</span>
          <div className="shell-opening-options">
            {LID_CORNER_SCREW_HEADS.map((head) => (
              <button key={head} type="button" role="radio" aria-checked={settings.cornerScrewHead === head} className={settings.cornerScrewHead === head ? "active" : ""} disabled={busy} onClick={() => withMagnet({ cornerScrewHead: head })}>
                {t(`lid.cornerScrewHead.${head}`)}
              </button>
            ))}
          </div>
        </div>
        <span className="shell-openings-summary">{t("lid.cornerScrewsHint", { hole: millimetres(cornerScrewPlan(settings).hole), depth: millimetres(cornerScrewPlan(settings).depth) })}</span>
      </>) : null}

      {/* Only the two corners on the side the lid opens at (Discussion #2329): opposite the hinge, or the front. */}
      {(settings.magnets || cornerScrews) && magnetsFit ? (<>
        <label className="edge-modifier-field offset-copy">
          <input type="checkbox" checked={settings.twoCorners} disabled={busy} onChange={(event) => withMagnet({ twoCorners: event.target.checked })} />
          <span {...settingHintProps(t(settings.hinge && hingeFits ? "lid.twoCornersHinge" : "lid.twoCorners"), t(cornerScrews && settings.hinge && hingeFits ? "lid.twoCornersScrewsHint" : "lid.twoCornersHint"))}>{t(settings.hinge && hingeFits ? "lid.twoCornersHinge" : "lid.twoCorners")}</span>
        </label>
        {settings.twoCorners ? <span className="shell-openings-summary">{t(cornerScrews && settings.hinge && hingeFits ? "lid.twoCornersScrewsHint" : "lid.twoCornersHint")}</span> : null}
      </>) : null}

      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={settings.hinge && hingeFits} disabled={busy || !hingeFits} onChange={(event) => withMagnet({ hinge: event.target.checked })} />
        <span {...settingHintProps(t("lid.hinge"), hingeFits ? t("lid.hingeHint", { diameter: millimetres(Math.round(2 * hingeKnuckleRadius(settings) * 10) / 10) }) : t("lid.hingeTypeHint"))}>{t("lid.hinge")}</span>
      </label>
      {!hingeFits && extras && !slide ? <span className="shell-openings-summary">{t("lid.hingeTypeHint")}</span> : null}
      {/* An opening right through the body, such as a tube's bore in the middle of a round box, stays open in the lid (Discussion #1988). */}
      <label className="edge-modifier-field offset-copy" title={t("lid.leaveOpeningsHint")}>
        <input type="checkbox" checked={settings.leaveOpenings} disabled={busy} onChange={(event) => onChange({ leaveOpenings: event.target.checked })} />
        <span {...settingHintProps(t("lid.leaveOpenings"), t("lid.leaveOpeningsHint"))}>{t("lid.leaveOpenings")}</span>
      </label>
      {/* A stacking top: the lid prints upright with a foot and carries the next stackable box in a tray on top. */}
      {lidStackTopFits(settings) ? (<>
        <label className="edge-modifier-field offset-copy">
          <input type="checkbox" checked={settings.stackTop} disabled={busy} onChange={(event) => onChange({ stackTop: event.target.checked })} />
          <span {...settingHintProps(t("lid.stackTop"), t("lid.stackTopHint"))}>{t("lid.stackTop")}</span>
        </label>
        {settings.stackTop ? <span className="shell-openings-summary">{t("lid.stackTopHint")} {t("lid.outcomeUpright")}</span> : null}
        {/* Without the solid foot the lid takes no more room in the box than one without a stacking top (Issue #3297). */}
        {lidStackNoFootFits(settings) ? (<>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.stackNoFoot} disabled={busy} onChange={(event) => onChange({ stackNoFoot: event.target.checked })} />
            <span {...settingHintProps(t("lid.stackNoFoot"), t("lid.stackNoFootHint"))}>{t("lid.stackNoFoot")}</span>
          </label>
          {settings.stackNoFoot ? <span className="shell-openings-summary">{t("lid.stackNoFootHint")}</span> : null}
        </>) : null}
      </>) : null}
      {settings.hinge && hingeFits ? (<>
        {/* Where it sits: behind the back, in the wall (the box keeps its size), or a lid that turns on two pins. A cap's
            sits behind its rim, below its edge (Discussion #1220). */}
        {settings.type === "cap" ? <span className="shell-openings-summary">{t("lid.hingeCapHint")}</span> : (
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.hingeStyle")}>
          <span {...settingHintProps(t("lid.hingeStyle"), t(`lid.hingeStyleHint.${settings.hingeStyle}`))}>{t("lid.hingeStyle")}</span>
          <div className="shell-opening-options">
            {LID_HINGE_STYLES.map((style) => (
              <button
                key={style}
                type="button"
                role="radio"
                aria-checked={settings.hingeStyle === style}
                className={settings.hingeStyle === style ? "active" : ""}
                disabled={busy}
                onClick={() => onChange({ hingeStyle: style })}
              >
                {t(`lid.hingeStyle.${style}`)}
              </button>
            ))}
          </div>
          <span className="shell-openings-summary">{t(`lid.hingeStyleHint.${settings.hingeStyle}`)}</span>
        </div>
        )}
        {/* The side it goes along, as in the starting view (the view cube's Front faces you). */}
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.hingeSide")}>
          <span>{t("lid.hingeSide")}</span>
          <div className="shell-opening-options">
            {LID_HINGE_SIDES.map((side) => (
              <button
                key={side}
                type="button"
                role="radio"
                aria-checked={settings.hingeSide === side}
                className={settings.hingeSide === side ? "active" : ""}
                disabled={busy}
                onClick={() => onChange({ hingeSide: side })}
              >
                {t(`shell.side.${side}`)}
              </button>
            ))}
          </div>
        </div>
        {/* Outside, a small box's lid can turn on two dots that click into it instead of on a pin (Discussion #2924). */}
        {hingeStyle === "outside" ? (<>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.hingeDots} disabled={busy} onChange={(event) => onChange({ hingeDots: event.target.checked })} />
            <span {...settingHintProps(t("lid.hingeDots"), t("lid.hingeDotsHint"))}>{t("lid.hingeDots")}</span>
          </label>
          {hingeDots ? <span className="shell-openings-summary">{t("lid.hingeDotsHint")}</span> : null}
        </>) : null}
        {hingeDots ? (
          <EdgeModifierSlider
            label={t("lid.hingeDotReach")}
            hint={t("lid.hingeDotReachHint")}
            value={settings.hingeDotReach}
            min={0}
            max={MAX_LID_HINGE_DOT_REACH}
            step={0.05}
            gap={{ from: 0, to: MIN_LID_HINGE_DOT_REACH }}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onChange({ hingeDotReach: normalizeLidHingeDotReach(value) })}
          />
        ) : (
          <EdgeModifierSlider
            label={t("lid.hingePin")}
            value={settings.hingePin}
            min={MIN_HINGE_PIN}
            max={MAX_HINGE_PIN}
            step={0.05}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onChange({ hingePin: value })}
          />
        )}
        <EdgeModifierSlider
          label={t("lid.hingeGap")}
          hint={t("lid.hingeGapHint")}
          picture="clearance"
          value={settings.hingeGap}
          min={MIN_HINGE_GAP}
          max={MAX_HINGE_GAP}
          step={0.05}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onChange({ hingeGap: value })}
        />
        <EdgeModifierSlider
          label={t(hingeDots ? "lid.hingeDotPlay" : "lid.hingePinPlay")}
          hint={t(hingeDots ? "lid.hingeDotPlayHint" : "lid.hingePinPlayHint")}
          picture="clearance"
          value={settings.hingePinPlay}
          min={MIN_HINGE_PIN_PLAY}
          max={MAX_HINGE_PIN_PLAY}
          step={0.05}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onChange({ hingePinPlay: value })}
        />
        {fromPrinterPlay("lid.hingePinPlay", settings.hingePinPlay, printerPlay) ? <span className="shell-openings-summary">{t("printerPlay.fromFitTest")}</span> : null}
        {/* The play is only in the lid's holes: in the body's the pin sits tight, so it does not slide out (#1220). */}
        <span className="shell-openings-summary">{t(hingeDots ? "lid.hingeDotPlayHint" : "lid.hingePinPlayHint")}</span>
        {/* What only a hinge with a pin has: two dots need neither its knuckles nor its holes. */}
        {hingeDots ? null : (<>
        {/* A pivot lid turns on two pins and has no knuckles to count. */}
        {hingeStyle === "pivot" ? null : (
          <EdgeModifierSlider
            label={t("lid.hingeKnuckles")}
            hint={t("prop.hingeKnucklesHint")}
            value={settings.hingeKnuckles}
            min={0}
            max={MAX_HINGE_KNUCKLES}
            step={1}
            buttonStep={2}
            gap={{ from: 0, to: 3 }}
            workspace={workspace}
            decimals={0}
            disabled={busy}
            onChange={(value) => onChange({ hingeKnuckles: normalizeLidOptions({ hingeKnuckles: value }).hingeKnuckles })}
          />
        )}
        <label className="edge-modifier-field offset-copy">
          <input type="checkbox" checked={settings.hingeTeardrop} disabled={busy} onChange={(event) => onChange({ hingeTeardrop: event.target.checked })} />
          <span {...settingHintProps(t("lid.hingeTeardrop"), t("prop.hingeTeardropHint"))}>{t("lid.hingeTeardrop")}</span>
        </label>
        {/* Outside, the lid's knuckles can be clips that snap onto a pin printed on the box's (Discussion #1969). */}
        {hingeStyle === "outside" ? (<>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.hingeSnap} disabled={busy} onChange={(event) => onChange({ hingeSnap: event.target.checked })} />
            <span {...settingHintProps(t("lid.hingeSnap"), t("lid.hingeSnapHint"))}>{t("lid.hingeSnap")}</span>
          </label>
          {settings.hingeSnap ? <span className="shell-openings-summary">{t("lid.hingeSnapHint")}</span> : null}
        </>) : null}
        {hingeStyle === "outside" && settings.hingeSnap ? null : (
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.hingePrintPin} disabled={busy} onChange={(event) => onChange({ hingePrintPin: event.target.checked })} />
            <span {...settingHintProps(t("lid.hingePrintPin"), t("lid.hingePrintPinHint"))}>{t("lid.hingePrintPin")}</span>
          </label>
        )}
        {/* A flush hinge's pin hole ends in the body's outer face: a plug at each end closes it (Discussion #1387). */}
        {hingeStyle === "flush" ? (<>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.hingeEndPlugs} disabled={busy} onChange={(event) => onChange({ hingeEndPlugs: event.target.checked })} />
            <span {...settingHintProps(t("lid.hingeEndPlugs"), t("lid.hingeEndPlugsHint"))}>{t("lid.hingeEndPlugs")}</span>
          </label>
          {settings.hingeEndPlugs ? <span className="shell-openings-summary">{t("lid.hingeEndPlugsHint")}</span> : null}
          {/* A thin wall leaves the knuckles standing into the box: the wall thickened to their depth (Discussion #2310). */}
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.hingeWallFill} disabled={busy} onChange={(event) => onChange({ hingeWallFill: event.target.checked })} />
            <span {...settingHintProps(t("lid.hingeWallFill"), t("lid.hingeWallFillHint"))}>{t("lid.hingeWallFill")}</span>
          </label>
          {settings.hingeWallFill ? <span className="shell-openings-summary">{t("lid.hingeWallFillHint")}</span> : null}
        </>) : null}
        <span className="shell-openings-summary">{t("lid.hingeHint", { diameter: millimetres(Math.round(2 * hingeKnuckleRadius(settings) * 10) / 10) })}</span>
        </>)}
      </>) : null}

      {/* Latches: a clip over a pin on the body and one on the lid, on the side the lid opens at (and the back without a hinge). */}
      {extras && !slide ? (<>
        <EdgeModifierSlider
          label={t("lid.latches")}
          hint={latchesFit ? t("lid.latchesHint") : t("lid.error.latchLidType")}
          value={latchesFit ? settings.latches : 0}
          min={0}
          max={MAX_LID_LATCHES}
          step={1}
          workspace={workspace}
          decimals={0}
          disabled={busy || !latchesFit}
          onChange={(value) => onChange({ latches: normalizeLidOptions({ latches: value }).latches })}
        />
        {!latchesFit ? <span className="shell-openings-summary">{t("lid.error.latchLidType")}</span> : null}
        {settings.latches > 0 && latchesFit ? (<>
          {/* The kinds as picture tiles, as the shape card's: a side section of each, closed, its own part in the accent colour. */}
          <IconOptionSelector
            label={t("lid.latchStyle")}
            hint={settings.latchStyle === "bolt" ? t("lid.boltHint")
              : settings.latchStyle === "slider" ? t("lid.sliderHint")
              : settings.latchStyle === "snap" ? t("lid.snapHint", { arm: millimetres(lidSnapHookArm(settings.snapUndercut)) })
              : settings.latchStyle === "turn" ? t("lid.turnHint", { overlap: millimetres(Math.round(lidTurnButtonMeasures(settings.turnLength).overlap * 10) / 10) })
              : settings.latchStyle === "hook" ? t("lid.hookHint")
              : settings.latchStyle === "draw" ? t("lid.drawHint", { pin: millimetres(Math.round(2 * lidDrawLatchMeasures(settings.latchWidth, settings.drawClamp).pin * 10) / 10) })
              : t(settings.latchInPlace && !settings.stackTop ? "lid.latchInPlaceHint" : settings.hinge ? "lid.latchHintHinge" : "lid.latchHint", { pin: millimetres(Math.round(2 * lidLatchMeasures(settings.latchWidth, settings.latchGrip).pin * 10) / 10) })}
            options={LID_LATCH_STYLES.map((style) => ({ value: style, label: t(`lid.latchStyle.${style}`), preview: <LidLatchPicture kind={style} /> }))}
            value={settings.latchStyle}
            columns={3}
            disabled={busy}
            onChange={(style) => onChange({ latchStyle: style as LidLatchStyle })}
          />
          {settings.hinge ? null : (
            <label className="edge-modifier-field offset-copy">
              <input type="checkbox" checked={settings.latchBack} disabled={busy} onChange={(event) => onChange({ latchBack: event.target.checked })} />
              <span>{t("lid.latchBack")}</span>
            </label>
          )}
          {/* Latches on the left and right sides too, as many on each of their own (Discussion #2401); not with a hinge. */}
          {settings.hinge ? null : (
            <EdgeModifierSlider
              label={t("lid.latchSides")}
              value={settings.latchSides}
              min={0}
              max={MAX_LID_LATCHES}
              step={1}
              workspace={workspace}
              decimals={0}
              disabled={busy}
              onChange={(value) => onChange({ latchSides: normalizeLidOptions({ latchSides: value }).latchSides })}
            />
          )}
          {settings.latchStyle === "bolt" ? (<>
            <EdgeModifierSlider label={t("lid.boltDiameter")} value={settings.boltDiameter} min={MIN_LID_BOLT_DIAMETER} max={MAX_LID_BOLT_DIAMETER} step={0.5} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ boltDiameter: value })} />
            <EdgeModifierSlider label={t("lid.boltTravel")} hint={t("lid.boltTravelHint")} value={settings.boltTravel} min={MIN_LID_BOLT_TRAVEL} max={MAX_LID_BOLT_TRAVEL} step={0.5} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ boltTravel: value })} />
            <EdgeModifierSlider label={t("lid.boltPlay")} hint={t("lid.boltPlayHint")} picture="clearance" value={settings.boltPlay} min={MIN_LID_BOLT_PLAY} max={MAX_LID_BOLT_PLAY} step={0.05} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ boltPlay: value })} />
            <label className="edge-modifier-field lid-latch-label">
              <span>{t("lid.latchLabel")}</span>
              <input type="text" value={settings.latchLabel} maxLength={MAX_LID_LATCH_LABEL} disabled={busy} onChange={(event) => onChange({ latchLabel: event.target.value })} />
            </label>
            <span className="shell-openings-summary">{t("lid.boltHint")}</span>
          </>) : settings.latchStyle === "slider" ? (<>
            <EdgeModifierSlider label={t("lid.sliderWidth")} value={settings.sliderWidth} min={MIN_LID_SLIDER_WIDTH} max={MAX_LID_SLIDER_WIDTH} step={1} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ sliderWidth: value })} />
            <EdgeModifierSlider label={t("lid.sliderPlay")} hint={t("lid.sliderPlayHint")} picture="clearance" value={settings.sliderPlay} min={MIN_LID_SLIDER_PLAY} max={MAX_LID_SLIDER_PLAY} step={0.05} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ sliderPlay: value })} />
            <label className="edge-modifier-field lid-latch-label">
              <span>{t("lid.latchLabel")}</span>
              <input type="text" value={settings.latchLabel} maxLength={MAX_LID_LATCH_LABEL} disabled={busy} onChange={(event) => onChange({ latchLabel: event.target.value })} />
            </label>
            <span className="shell-openings-summary">{t("lid.sliderHint")}</span>
          </>) : settings.latchStyle === "snap" ? (<>
            {/* Snap hooks (Discussion #2047): the shape library's snap-fit, printed with the lid. */}
            <EdgeModifierSlider label={t("prop.snapFitWidth")} value={settings.latchWidth} min={MIN_LID_LATCH_WIDTH} max={MAX_LID_LATCH_WIDTH} step={0.5} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ latchWidth: value })} />
            <EdgeModifierSlider label={t("lid.snapUndercut")} hint={t("prop.snapFitUndercutHint")} value={settings.snapUndercut} min={MIN_LID_SNAP_UNDERCUT} max={MAX_LID_SNAP_UNDERCUT} step={0.1} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ snapUndercut: value })} />
            <span className="shell-openings-summary">{t("lid.snapHint", { arm: millimetres(lidSnapHookArm(settings.snapUndercut)) })}</span>
          </>) : settings.latchStyle === "turn" ? (<>
            {/* Turn buttons (Discussion #2047): a bar on a pin on a ledge below the rim, turned over the lid's edge. */}
            <EdgeModifierSlider label={t("lid.turnLength")} value={settings.turnLength} min={MIN_LID_TURN_LENGTH} max={MAX_LID_TURN_LENGTH} step={1} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ turnLength: value })} />
            <span className="shell-openings-summary">{t("lid.turnHint", { overlap: millimetres(Math.round(lidTurnButtonMeasures(settings.turnLength).overlap * 10) / 10) })}</span>
          </>) : settings.latchStyle === "hook" ? (<>
            {/* Hook clasps (Discussion #2348): a hook on a pin below the rim, swung up round a stud on the lid's nose. */}
            <EdgeModifierSlider label={t("lid.hookLength")} value={settings.hookLength} min={MIN_LID_HOOK_LENGTH} max={MAX_LID_HOOK_LENGTH} step={1} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ hookLength: value })} />
            <span className="shell-openings-summary">{t("lid.hookHint")}</span>
          </>) : settings.latchStyle === "draw" ? (<>
            {/* Draw latches (Discussion #2047): an over-centre toggle latch printed in place on the box. */}
            <EdgeModifierSlider label={t("prop.snapFitWidth")} value={Math.max(MIN_LID_DRAW_WIDTH, settings.latchWidth)} min={MIN_LID_DRAW_WIDTH} max={MAX_LID_DRAW_WIDTH} step={0.5} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ latchWidth: value })} />
            <EdgeModifierSlider label={t("lid.drawClamp")} hint={t("lid.drawClampHint")} value={settings.drawClamp} min={MIN_LID_DRAW_CLAMP} max={MAX_LID_DRAW_CLAMP} step={0.05} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ drawClamp: value })} />
            <span className="shell-openings-summary">{t("lid.drawHint", { pin: millimetres(Math.round(2 * lidDrawLatchMeasures(settings.latchWidth, settings.drawClamp).pin * 10) / 10) })}</span>
          </>) : (<>
            <EdgeModifierSlider
              label={t("lid.latchWidth")}
              value={settings.latchWidth}
              min={MIN_LID_LATCH_WIDTH}
              max={MAX_LID_LATCH_WIDTH}
              step={0.5}
              workspace={workspace}
              length
              disabled={busy}
              onChange={(value) => onChange({ latchWidth: value })}
            />
            <EdgeModifierSlider
              label={t("lid.latchGrip")}
              hint={t("prop.latchGripHint")}
              value={settings.latchGrip}
              min={MIN_LID_LATCH_GRIP}
              max={MAX_LID_LATCH_GRIP}
              step={0.05}
              workspace={workspace}
              length
              disabled={busy}
              onChange={(value) => onChange({ latchGrip: value })}
            />
            {settings.stackTop ? null : (
              <label className="edge-modifier-field offset-copy">
                <input type="checkbox" checked={settings.latchInPlace} disabled={busy} onChange={(event) => onChange({ latchInPlace: event.target.checked })} />
                <span {...settingHintProps(t("lid.latchInPlace"), t("lid.latchInPlaceHint", { pin: millimetres(Math.round(2 * lidLatchMeasures(settings.latchWidth, settings.latchGrip).pin * 10) / 10) }))}>{t("lid.latchInPlace")}</span>
              </label>
            )}
            <span className="shell-openings-summary">{t(settings.latchInPlace && !settings.stackTop ? "lid.latchInPlaceHint" : settings.hinge ? "lid.latchHintHinge" : "lid.latchHint", { pin: millimetres(Math.round(2 * lidLatchMeasures(settings.latchWidth, settings.latchGrip).pin * 10) / 10) })}</span>
          </>)}
        </>) : null}
      </>) : null}

      {/* A gasket: a groove all round in the rim and a soft ring for it, a part of its own beside the lid. */}
      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={settings.gasket && gasketFits} disabled={busy || !gasketFits} onChange={(event) => onChange({ gasket: event.target.checked })} data-testid="lid-gasket" />
        <span {...settingHintProps(t("lid.gasket"), gasketFits ? t("lid.gasketHint", { width: millimetres(Math.round(gasketRing.width * 100) / 100), height: millimetres(Math.round(gasketRing.height * 100) / 100), wall: millimetres(Math.round(lidGasketRim(settings.gasketWidth) * 100) / 100) }) : t(gasketRefused))}>{t("lid.gasket")}</span>
      </label>
      {settings.gasket && !gasketFits ? <span className="shell-openings-summary">{t(gasketRefused)}</span> : null}
      {settings.gasket && gasketFits ? (<>
        <EdgeModifierSlider label={t("lid.gasketWidth")} value={settings.gasketWidth} min={MIN_LID_GASKET_WIDTH} max={MAX_LID_GASKET_WIDTH} step={0.1} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ gasketWidth: value })} />
        <EdgeModifierSlider label={t("lid.gasketDepth")} value={settings.gasketDepth} min={MIN_LID_GASKET_DEPTH} max={MAX_LID_GASKET_DEPTH} step={0.1} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ gasketDepth: value })} />
        <EdgeModifierSlider label={t("lid.gasketRise")} hint={t("lid.gasketRiseHint")} value={settings.gasketRise} min={MIN_LID_GASKET_RISE} max={MAX_LID_GASKET_RISE} step={0.05} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ gasketRise: value })} />
        <span className="shell-openings-summary" data-testid="lid-gasket-hint">{t("lid.gasketHint", { width: millimetres(Math.round(gasketRing.width * 100) / 100), height: millimetres(Math.round(gasketRing.height * 100) / 100), wall: millimetres(Math.round(lidGasketRim(settings.gasketWidth) * 100) / 100) })}</span>
        {gasketRing.width < MIN_LID_GASKET_RING - 1e-9 ? (
          <span className="shell-openings-summary" role="status">{t("lid.error.gasketThinRing")}</span>
        ) : null}
      </>) : null}

      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={settings.clickBumps && bumpsFit} disabled={busy || !bumpsFit} onChange={(event) => onChange({ clickBumps: event.target.checked })} />
        <span {...settingHintProps(t("lid.clickBumps"), t(slideOver ? "lid.slideOverBumpHint" : slide ? "lid.slideBumpHint" : "lid.clickBumpsHint"))}>{t("lid.clickBumps")}</span>
      </label>
      {/* A slide-in lid's is one bump under its end, which clicks past the wall it slides in through (cut down, or with a
          frame slotted); it says what its height is. */}
      {(settings.clickBumps || !bumpsFit) && extras ? <span className="shell-openings-summary">{t(slideOver ? "lid.slideOverBumpHint" : slide ? "lid.slideBumpHint" : "lid.clickBumpsHint")}</span> : null}
      {/* How far they reach into the body's wall: a small box or a stiff lip wants less (#1220). */}
      {settings.clickBumps && bumpsFit ? (<>
        <EdgeModifierSlider
          label={t("lid.clickBumpHeight")}
          hint={t(slideOver ? "lid.slideOverBumpHint" : slide ? "lid.slideBumpHint" : "lid.clickBumpHeightHint")}
          value={settings.clickBumpHeight}
          min={MIN_CLICK_BUMP_HEIGHT}
          max={MAX_CLICK_BUMP_HEIGHT}
          step={0.05}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onChange({ clickBumpHeight: value })}
        />
        {slide ? null : <span className="shell-openings-summary">{t("lid.clickBumpHeightHint")}</span>}
        {/* A slide-in lid may click at every divider on its way too (Discussion #3000), with two bumps at each or one; over a
            box without dividers one bump still stops it before it comes out. */}
        {lidSlideStopsFit(settings) && rooms?.rooms.length ? (<>
          <label className="edge-modifier-field offset-copy">
            <input
              type="checkbox"
              checked={settings.slideStops}
              disabled={busy}
              onChange={(event) => onChange({ slideStops: event.target.checked, ...(event.target.checked && !divided ? { slideStopBumps: "one" as const } : {}) })}
              data-testid="lid-slide-stops"
            />
            <span {...settingHintProps(t(divided ? "lid.slideStops" : "lid.slideEndStop"), t(settings.slideStopBumps === "two" && divided ? "lid.slideStopsHint" : divided ? "lid.slideStopsOneHint" : "lid.slideEndStopHint"))}>{t(divided ? "lid.slideStops" : "lid.slideEndStop")}</span>
          </label>
          {settings.slideStops ? (<>
            {divided || settings.slideStopBumps === "two" ? (
              <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.slideStopBumps")} data-testid="lid-slide-stop-bumps">
                <span {...settingHintProps(t("lid.slideStopBumps"), t(settings.slideStopBumps === "two" ? "lid.slideStopsHint" : "lid.slideStopsOneHint"))}>{t("lid.slideStopBumps")}</span>
                <div className="shell-opening-options">
                  {LID_SLIDE_STOP_BUMPS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      role="radio"
                      aria-checked={settings.slideStopBumps === count}
                      className={settings.slideStopBumps === count ? "active" : ""}
                      disabled={busy}
                      onClick={() => onChange({ slideStopBumps: count })}
                    >
                      {t(`lid.slideStopBumps.${count}`)}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <span className="shell-openings-summary">{t(settings.slideStopBumps === "two" ? "lid.slideStopsHint" : divided ? "lid.slideStopsOneHint" : "lid.slideEndStopHint")}</span>
            <EdgeModifierSlider
              label={t("lid.slideStopHeight")}
              hint={t("lid.slideStopHeightHint")}
              value={lidSlideStopHeight(settings)}
              min={MIN_SLIDE_STOP_HEIGHT}
              max={MAX_CLICK_BUMP_HEIGHT}
              step={0.05}
              workspace={workspace}
              length
              disabled={busy}
              onChange={(value) => onChange({ slideStopHeight: value })}
            />
            <span className="shell-openings-summary">{t("lid.slideStopHeightHint")}</span>
          </>) : null}
        </>) : null}
        {/* Only the walls between compartments (Discussion #2378), offered where the body has some. */}
        {lidClickBumpsOnFits(settings) && (rooms?.rooms.length ?? 0) > 1 ? (
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.clickBumpsOn")} data-testid="lid-click-bumps-on">
            <span {...settingHintProps(t("lid.clickBumpsOn"), t("lid.clickBumpsOnHint"))}>{t("lid.clickBumpsOn")}</span>
            <div className="shell-opening-options">
              {LID_CLICK_BUMPS_ON.map((where) => (
                <button
                  key={where}
                  type="button"
                  role="radio"
                  data-testid={`lid-click-bumps-${where}`}
                  aria-checked={settings.clickBumpsOn === where}
                  className={settings.clickBumpsOn === where ? "active" : ""}
                  disabled={busy}
                  onClick={() => onChange({ clickBumpsOn: where })}
                >
                  {t(`lid.clickBumpsOn.${where}`)}
                </button>
              ))}
            </div>
            {settings.clickBumpsOn === "dividers" ? <span className="shell-openings-summary">{t("lid.clickBumpsOnHint")}</span> : null}
          </div>
        ) : null}
      </>) : null}

      {/* On the side the lid opens at: the front, or opposite the hinge; a slide-in lid's on its end at the cut wall. */}
      <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.handle")}>
        <span {...settingHintProps(t("lid.handle"), !handleFits && !extras ? t("lid.handleHint") : !handleFits ? t("lid.error.handlePivot") : handle !== "none" ? t(slide ? (handle === "tab" ? "lid.handleHint.tabSlide" : "lid.handleHint.notchSlide") : `lid.handleHint.${handle}`) : t("lid.handleHint"))}>{t("lid.handle")}</span>
        <div className="shell-opening-options">
          {LID_HANDLES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={handle === option}
              className={handle === option ? "active" : ""}
              disabled={busy || (!handleFits && option !== "none")}
              onClick={() => onChange({ handle: option })}
            >
              {t(`lid.handle.${option}`)}
            </button>
          ))}
        </div>
        {!handleFits && !extras ? null : !handleFits ? (
          <span className="shell-openings-summary">{t("lid.error.handlePivot")}</span>
        ) : handle !== "none" ? (
          <span className="shell-openings-summary">{t(slide ? (handle === "tab" ? "lid.handleHint.tabSlide" : "lid.handleHint.notchSlide") : `lid.handleHint.${handle}`)}</span>
        ) : null}
      </div>

      {/* How many finger notches (Discussion #2378): a tight lid without a hinge may take one on two or all four sides. */}
      {handle === "notch" && !slide && !(settings.hinge && hingeFits) ? (
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.notches")} data-testid="lid-notches">
          <span {...settingHintProps(t("lid.notches"), settings.notches > 1 ? t(`lid.notchesHint.${settings.notches as 2 | 4}`) : t("lid.handleHint.notch"))}>{t("lid.notches")}</span>
          <div className="shell-opening-options">
            {LID_NOTCH_COUNTS.map((count) => (
              <button
                key={count}
                type="button"
                role="radio"
                aria-checked={settings.notches === count}
                className={settings.notches === count ? "active" : ""}
                disabled={busy}
                onClick={() => onChange({ notches: count })}
              >
                {count}
              </button>
            ))}
          </div>
          {settings.notches > 1 ? <span className="shell-openings-summary">{t(`lid.notchesHint.${settings.notches as 2 | 4}`)}</span> : null}
        </div>
      ) : null}

      {/* Split over the dividers: one lid for each compartment of the row, or as many under each as typed in. */}
      {lidSplitFits(settings) ? (
        <div className="edge-modifier-field shell-openings lid-split" data-testid="lid-split">
          <span {...settingHintProps(t("lid.split"), settings.split === "doors" ? t(lidSplitAlongX(splitHinge) ? "lid.splitDoors" : "lid.splitDoorsBack") : t(lidSplitAlongX(splitHinge) ? "lid.splitHint" : "lid.splitHintSide"))}>{t("lid.split")}</span>
          <div className="shell-opening-options" role="radiogroup" aria-label={t("lid.split")}>
            {LID_SPLITS.map((split) => (
              <button
                key={split}
                type="button"
                role="radio"
                data-testid={`lid-split-${split}`}
                aria-checked={settings.split === split}
                className={settings.split === split ? "active" : ""}
                disabled={busy}
                onClick={() => onChange({ split })}
              >
                {t(`lid.split.${split}`)}
              </button>
            ))}
          </div>
          {settings.split === "doors" ? (
            // Double doors (Discussion #2907): two halves hinged on the sides across from each other, meeting in the middle.
            <span className="shell-openings-summary" role="status" data-testid="lid-split-status">
              {settings.type === "cap" || settings.type === "both" ? t("lid.error.splitDoorsCap")
                : !splitHinge.hinge ? t("lid.error.splitDoorsHinge")
                : hingeStyle !== "outside" ? t("lid.error.splitHingeStyle")
                : settings.latches > 0 || (handleFits && settings.handle !== "none") ? t("lid.error.splitDoorsSides")
                : t(lidSplitAlongX(splitHinge) ? "lid.splitDoors" : "lid.splitDoorsBack")}
            </span>
          ) : settings.split !== "none" ? (<>
            {settings.split === "custom" ? <LidSplitCountsField counts={settings.splitCounts} busy={busy} onChange={(splitCounts) => onChange({ splitCounts })} /> : null}
            {(() => {
              // The row's compartments as Make lid counts them: undefined while they are measured.
              if (rooms === undefined) return <span className="shell-openings-summary" role="status">{t("lid.labelsMeasuring")}</span>;
              if (!rooms?.rooms.length) return <span className="shell-openings-summary" role="status">{t("lid.labelsNoRooms")}</span>;
              const alongX = lidSplitAlongX(splitHinge);
              const columns = lidSplitColumns(rooms.rooms, alongX, -1).length;
              const counts = lidSplitCounts(settings, columns);
              const given = counts.reduce((sum, count) => sum + count, 0);
              if (given !== columns) return <span className="shell-openings-summary" role="status" data-testid="lid-split-status">{t("lid.error.splitCounts", { columns, given })}</span>;
              // One compartment along the row: no dividers at all, or dividers that run the other way, which the hinge on another side would split over.
              if (columns === 1) {
                const across = lidSplitColumns(rooms.rooms, !alongX, -1).length > 1;
                return <span className="shell-openings-summary" role="status" data-testid="lid-split-status">{t(!across ? "lid.splitNoDividers" : alongX ? "lid.splitAcrossSide" : "lid.splitAcrossBack")}</span>;
              }
              return <span className="shell-openings-summary" role="status" data-testid="lid-split-status">{t(counts.length > 1 ? "lid.splitLids" : "lid.splitOne", { count: counts.length, columns })}</span>;
            })()}
            <span className="shell-openings-summary">{t(lidSplitAlongX(splitHinge) ? "lid.splitHint" : "lid.splitHintSide")}</span>
            {splitHinge.hinge && hingeStyle !== "outside" ? <span className="shell-openings-summary" role="status">{t("lid.error.splitHingeStyle")}</span> : null}
          </>) : null}
        </div>
      ) : null}

      {/* A label for each compartment, cut into the plate: outside on its top, inside over the compartment. */}
      {lidLabelsFit(settings) ? (
        <div className="edge-modifier-field shell-openings lid-labels" data-testid="lid-labels">
          <span {...settingHintProps(t("lid.labels"), t(settings.stackTop ? "lid.labelsHintStack" : settings.labelSide === "inside" ? "lid.labelsHintInside" : "lid.labelsHintOutside"))}>{t("lid.labels")}</span>
          <div className="shell-opening-options" role="radiogroup" aria-label={t("lid.labels")}>
            {LID_LABEL_SIDES.map((side) => (
              <button
                key={side}
                type="button"
                role="radio"
                data-testid={`lid-label-side-${side}`}
                aria-checked={settings.labelSide === side}
                className={settings.labelSide === side ? "active" : ""}
                disabled={busy}
                onClick={() => onChange({ labelSide: side })}
              >
                {t(`lid.labelSide.${side}`)}
              </button>
            ))}
          </div>
          {settings.labelSide !== "none" ? (<>
            {rooms === undefined ? <span className="shell-openings-summary" role="status">{t("lid.labelsMeasuring")}</span> : !rooms?.rooms.length ? <span className="shell-openings-summary" role="status">{t("lid.labelsNoRooms")}</span> : (<>
              <LidRoomsPlan rooms={rooms} labels={settings.labels} turn={settings.labelSide === "outside" || settings.stackTop ? settings.labelTurn : 0} />
              {rooms.rooms.map((_, index) => (
                <label className="lid-label-row" key={index}>
                  <span>{t("lid.labelRoom", { number: index + 1 })}</span>
                  <input
                    type="text"
                    data-testid={`lid-label-text-${index}`}
                    value={settings.labels[index] ?? ""}
                    maxLength={MAX_LID_LABEL_LENGTH}
                    disabled={busy}
                    onChange={(event) => {
                      const labels = Array.from({ length: Math.max(settings.labels.length, index + 1) }, (_unused, at) => (at === index ? event.target.value : settings.labels[at] ?? ""));
                      onChange({ labels });
                    }}
                  />
                </label>
              ))}
            </>)}
            {/* Which way the labels read: from the front, as before, or turned a quarter turn at a time (from the right, the back, the left). */}
            <span {...settingHintProps(t("lid.labelTurn"), t("lid.labelTurnHint"))}>{t("lid.labelTurn")}</span>
            <div className="shell-opening-options" role="radiogroup" aria-label={t("lid.labelTurn")} data-testid="lid-label-turn">
              {LID_LABEL_TURNS.map((turn) => (
                <button
                  key={turn}
                  type="button"
                  role="radio"
                  data-testid={`lid-label-turn-${turn}`}
                  aria-checked={settings.labelTurn === turn}
                  className={settings.labelTurn === turn ? "active" : ""}
                  disabled={busy}
                  onClick={() => onChange({ labelTurn: turn })}
                >
                  {t(`lid.labelTurn.${turn}`)}
                </button>
              ))}
            </div>
            {/* How tall the letters stand (0: as large as each compartment allows) and how far apart, as a text's own spacing. */}
            <EdgeModifierSlider
              label={t("nameTag.letterSize")}
              hint={t("lid.labelSizeHint")}
              value={settings.labelSize}
              min={0}
              max={MAX_LID_LABEL_SIZE}
              step={0.5}
              gap={{ from: 0, to: MIN_LID_LABEL_SIZE }}
              workspace={workspace}
              length
              disabled={busy}
              // Between 0 (automatic) and the smallest size there is nothing: a step goes over the gap.
              onChange={(value) => onChange({ labelSize: value > 0 && value < MIN_LID_LABEL_SIZE ? (settings.labelSize >= MIN_LID_LABEL_SIZE ? 0 : MIN_LID_LABEL_SIZE) : value })}
            />
            <span className="shell-openings-summary">{t("lid.labelSizeHint")}</span>
            <EdgeModifierSlider
              label={t("prop.textSpacing")}
              hint={t("lid.labelSpacingHint")}
              value={settings.labelSpacing}
              min={MIN_TEXT_SPACING}
              max={MAX_TEXT_SPACING}
              step={5}
              workspace={workspace}
              disabled={busy}
              onChange={(value) => onChange({ labelSpacing: value })}
            />
            <span className="shell-openings-summary">{t(settings.stackTop ? "lid.labelsHintStack" : settings.labelSide === "outside" ? "lid.labelsHintOutside" : "lid.labelsHintInside")}</span>
          </>) : null}
          {onChangeRooms ? (
            <button type="button" className="secondary lid-change-rooms" data-testid="lid-change-rooms" disabled={busy} onClick={onChangeRooms}>
              {t("boxActions.hollow")}
            </button>
          ) : null}
        </div>
      ) : null}

      <label className="edge-modifier-field offset-copy">
        {/* A lid that is changed takes the old one's place: nothing is moved, so the box cannot be centred (PR #2340). */}
        <input type="checkbox" checked={settings.centreOnPlate && !replaces} disabled={busy || replaces} onChange={(event) => onChange({ centreOnPlate: event.target.checked })} data-testid="lid-centre-on-plate" />
        <span {...settingHintProps(t("lid.centreOnPlate"), t("lid.centreOnPlateHint"))}>{t("lid.centreOnPlate")}</span>
      </label>
      {settings.centreOnPlate && !replaces ? <span className="shell-openings-summary">{t("lid.centreOnPlateHint")}</span> : null}
      {/* Beside the box as it prints is the ordinary case; on the box shows how the lid sits (Discussion #3069). Also for a lid there is: unticked, it is laid beside the box again. */}
      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={settings.placeOnBox} disabled={busy} onChange={(event) => onChange({ placeOnBox: event.target.checked })} data-testid="lid-place-on-box" />
        <span {...settingHintProps(t("lid.placeOnBox"), t("lid.placeOnBoxHint"))}>{t("lid.placeOnBox")}</span>
      </label>
      {settings.placeOnBox ? <span className="shell-openings-summary">{t("lid.placeOnBoxHint")}</span> : null}
      {/* The half turn with the hinge comes with or without the move to the middle (lidTurnsWithHinge). */}
      {!settings.placeOnBox && lidTurnsWithHinge(settings.hinge && hingeFits, settings.hingeSide, settings.stackTop) ? <span className="shell-openings-summary" data-testid="lid-hinge-turn-hint">{t("lid.hingeTurnHint")}</span> : null}

      {preview ? (
        <div className="lid-preview" data-testid="lid-preview">
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={preview.on} disabled={busy} onChange={(event) => preview.onToggle(event.target.checked)} data-testid="lid-preview-toggle" />
            <span {...settingHintProps(t("lid.preview"), t("lid.preview.hint"))}>{t("lid.preview")}</span>
          </label>
          {preview.on ? (
            <span className="shell-openings-summary lid-preview-status" role="status" data-testid="lid-preview-status">
              {preview.working ? <LoaderCircle className="edge-modifier-spinner" size={13} aria-hidden="true" /> : null}
              {preview.working ? t("lid.preview.working") : preview.note ? t("lid.preview.none", { reason: preview.note }) : preview.shown ? t("lid.preview.hint") : null}
            </span>
          ) : null}
          {preview.on && preview.shown ? (
            <button type="button" className="lid-preview-show" onClick={preview.onShow} data-testid="lid-preview-show">{t("lid.preview.show")}</button>
          ) : null}
        </div>
      ) : null}
      {error ? <div className="edge-modifier-error" role="alert">{error}</div> : null}
      <div className="edge-modifier-footer">
        <button type="button" className="secondary" onClick={onCancel}>{t("common.cancel")}</button>
        {/* Not while the body is fitted to the neck: the lid would be made for it as it was. */}
        <button type="button" className="primary" disabled={busy || Boolean(neck?.fitting)} onClick={onApply}>
          {busy ? <LoaderCircle className="edge-modifier-spinner" size={17} /> : <Check size={17} />}
          {busy ? t("lid.working") : t("lid.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}

/**
 * The body from above with its compartments numbered as their labels are, each with its label where it has one; turned
 * anticlockwise by `turn` degrees where the labels read from another side on the lid's top.
 */
function LidRoomsPlan({ rooms, labels, turn = 0 }: { rooms: { outline: [number, number][][]; rooms: { points: [number, number][]; centre: [number, number] }[] }; labels: readonly string[]; turn?: number }) {
  const all = [...rooms.outline.flat(), ...rooms.rooms.flatMap((room) => room.points)];
  const minX = Math.min(...all.map(([x]) => x));
  const maxX = Math.max(...all.map(([x]) => x));
  const minZ = Math.min(...all.map(([, z]) => z));
  const maxZ = Math.max(...all.map(([, z]) => z));
  const width = Math.max(1, maxX - minX);
  const depth = Math.max(1, maxZ - minZ);
  const path = (points: readonly [number, number][]) => `M${points.map(([x, z]) => `${(x - minX).toFixed(2)} ${(z - minZ).toFixed(2)}`).join("L")}Z`;
  // The numbers as large as the smallest compartment allows, in the drawing's own millimetres.
  const letter = Math.max(2, Math.min(width, depth) / 9);
  return (
    <svg className="lid-rooms-plan" data-testid="lid-rooms-plan" viewBox={`${-1} ${-1} ${width + 2} ${depth + 2}`} role="img" aria-label={t("lid.labels")}>
      <path className="lid-rooms-plan-body" d={rooms.outline.map(path).join("")} />
      {rooms.rooms.map((room, index) => (
        <g key={index}>
          <path className="lid-rooms-plan-room" d={path(room.points)} />
          <text x={room.centre[0] - minX} y={room.centre[1] - minZ} fontSize={letter} textAnchor="middle" dominantBaseline="central" transform={turn ? `rotate(${-turn} ${(room.centre[0] - minX).toFixed(2)} ${(room.centre[1] - minZ).toFixed(2)})` : undefined}>
            {labels[index]?.trim() ? `${index + 1} · ${labels[index].trim()}` : index + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

/**
 * The compartments under each lid of a split lid, typed as "2, 1": what is typed stays as it is while it is typed (a
 * trailing comma, a space), and the numbers in it go to the settings with every key.
 */
function LidSplitCountsField({ counts, busy, onChange }: { counts: readonly number[]; busy: boolean; onChange: (counts: number[]) => void }) {
  const [text, setText] = useState(counts.join(", "));
  const parsed = (value: string) => value.split(/[\s,;+\u060C\uFF0C]+/).map((part) => parseMeasurementInput(part)).filter((count) => Number.isFinite(count) && count >= 1).map(Math.round);
  // Counts changed from elsewhere (another body's lid, the AI interface): shown as they are now.
  useEffect(() => {
    if (parsed(text).join(",") !== counts.join(",")) setText(counts.join(", "));
    // Only when the counts change: what is typed is compared with them, not followed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counts]);
  return (
    <label className="lid-label-row">
      <span {...settingHintProps(t("lid.splitCounts"), t("lid.splitCountsHint"))}>{t("lid.splitCounts")}</span>
      <input
        type="text"
        inputMode="numeric"
        // A list, not one number: a step made 3.1 of "2, 1".
        data-wheel-step="off"
        data-testid="lid-split-counts"
        placeholder="2, 1"
        value={text}
        disabled={busy}
        onChange={(event) => {
          setText(event.target.value);
          onChange(parsed(event.target.value));
        }}
      />
    </label>
  );
}
