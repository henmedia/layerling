"use client";

import { useState } from "react";

import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel, ToolDockToggle } from "@/components/workplane/MovableToolPanel";
import { LoaderCircle, X } from "lucide-react";
import { MAX_LID_DRAW_CLAMP, MAX_LID_DRAW_WIDTH, MIN_LID_DRAW_CLAMP, MIN_LID_DRAW_WIDTH, lidDrawLatchMeasures } from "@/lib/lidDrawLatch";
import { MAX_LID_HOOK_LENGTH, MIN_LID_HOOK_LENGTH } from "@/lib/lidHookClasp";
import { MAX_LID_TURN_LENGTH, MIN_LID_TURN_LENGTH, lidTurnButtonMeasures } from "@/lib/lidTurnButton";
import { IconOptionSelector } from "@/components/workplane/IconOptionSelector";
import { LidLatchPicture } from "@/components/workplane/LidLatchPictures";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { ToolAdvanced, ToolApply, ToolCancel, ToolGroup, ToolHelp, ToolHint, ToolOutcome, ToolSection, ToolSelection, ToolStatus } from "@/components/workplane/ToolPanelParts";
import {
  LID_LATCH_STYLES,
  MAX_LID_LATCH_LABEL,
  MAX_LID_SLIDER_PLAY,
  MAX_LID_BOLT_DIAMETER,
  MAX_LID_BOLT_PLAY,
  MAX_LID_BOLT_TRAVEL,
  MIN_LID_BOLT_DIAMETER,
  MIN_LID_BOLT_PLAY,
  MIN_LID_BOLT_TRAVEL,
  MAX_LID_SLIDER_WIDTH,
  MIN_LID_SLIDER_PLAY,
  MIN_LID_SLIDER_WIDTH,
  LID_FITS,
  LID_HANDLES,
  LID_HINGE_SIDES,
  LID_HINGE_STYLES,
  LID_HINGE_TYPES,
  LID_CORNER_SCREW_FASTENERS,
  LID_CORNER_SCREW_HEADS,
  LID_CORNER_SCREW_SIZES,
  lidStackTopFits,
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
  lidClickBumpsFit,
  lidFlipTopFits,
  lidHandleFits,
  lidLatchesFit,
  type LidLatchStyle,
  MAX_LID_SNAP_UNDERCUT,
  MIN_LID_SNAP_UNDERCUT,
  lidSnapHookArm,
  lidNeckDiameter,
  lidNeckFit,
  lidTakesExtras,
  lidTakesMagnets,
  lidStandardThread,
  lidFlushBaseFits,
  lidTetherFits,
  cornerScrewPlan,
  lidThicknessForCornerScrews,
  lidThicknessForMagnets,
  lidThread,
  lidTopEdgeFits,
  lidTopEdgeSize,
  normalizeLidOptions,
  slideFrameNeeded,
  type LidOptions,
  LID_LABEL_SIDES,
  MAX_LID_LABEL_LENGTH,
  lidLabelsFit,
} from "@/lib/lidTool";
import { MAX_LID_LATCHES, MAX_LID_LATCH_GRIP, MAX_LID_LATCH_WIDTH, MIN_LID_LATCH_GRIP, MIN_LID_LATCH_WIDTH, lidLatchMeasures } from "@/lib/lidLatch";
import { numberLocale, t } from "@/lib/i18n";
import { fromPrinterPlay } from "@/lib/printerPlay";
import { useLanguage } from "@/lib/useLanguage";
import { usePrinterPlay } from "@/lib/usePrinterPlay";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

/**
 * A lid for a body open at the top (#1009): pushed into the opening, put over the outside, gripping the wall from both
 * sides (#1062) or laid flat on it. It comes out as a body of its own beside the one it closes, ready to print. With
 * magnets, it holds by four round magnets in the corners, in pockets in the body's rim and in the lid. With a hinge, it
 * swings open about a pin along the body's back, tight in the body's knuckles and turning in the lid's; a flush hinge can
 * have end plugs that close the pin's hole flush with the body's outside (Discussion #1387). A screw lid (Discussion #1393)
 * is a cap with a thread inside its rim for a round body, which gets the matching thread on the outside of its top; it
 * holds by that alone; its thread can be a standard bottle's or jar's instead, so the cap fits that bottle. A screw-in
 * lid (Discussion #1432) is the other way round: a plate with a threaded plug below it that screws into the same thread
 * inside the body's opening. A bayonet lid (Discussion #1424) is a cap for a round body too, with an L-shaped slot inside its
 * rim for each of the lugs on the outside of the body's top: pushed down and turned, it locks, as far as its lugs give or as far as set, up to a quarter turn. Either can
 * have a tether that keeps the cap with the body when it is off (asked in the Layerling User Group on Facebook),
 * and either cap can be a flip-top: a flap in its plate opens a round opening to pour from. A slide-in lid (Discussion
 * #1443) is a plate for a box that slides in through the wall picked, its edges in grooves in the other three, like a
 * pencil box's; its click bump and finger grip are its own. While the panel is open, a grey preview shows the lid the settings would make beside the
 * body, with its loose parts and what goes onto the body (Discussion #2130), and follows every change a moment later;
 * it can be switched off.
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
  rooms = null,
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
  rooms?: { outline: [number, number][][]; rooms: { points: [number, number][]; centre: [number, number] }[] } | null;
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
  // off, and either of those switches the screws off.
  const withMagnet = (given: Partial<LidOptions>) => {
    const patch: Partial<LidOptions> = given.cornerScrews
      ? { ...given, ...(settings.magnets ? { magnets: false } : {}), ...(settings.hinge ? { hinge: false } : {}) }
      : (given.magnets || given.hinge) && settings.cornerScrews ? { ...given, cornerScrews: false } : given;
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
  const millimetres = (value: number) => value.toLocaleString(numberLocale());
  const slider = (label: string, key: "gap" | "depth" | "wall" | "magnetDiameter" | "magnetHeight" | "magnetGap" | "hingeGap" | "hingePinPlay" | "clickBumpHeight" | "latchWidth" | "latchGrip", min: number, max: number, step: number) => (
    <EdgeModifierSlider
      label={label}
      value={settings[key]}
      min={min}
      max={max}
      step={step}
      workspace={workspace}
      length
      disabled={busy}
      onChange={(value) => (key === "magnetDiameter" || key === "magnetHeight" ? withMagnet({ [key]: value }) : onChange({ [key]: value }))}
    />
  );
  const lipped = settings.type !== "flat";
  // A rim round the outside would hit the back wall as the lid swings open: the hinge goes with a lip or a flat lid.
  const hingeFits = LID_HINGE_TYPES.includes(settings.type);
  const hinged = settings.hinge && hingeFits;
  // Click bumps stand on a lip or a rim; a pivot lid has neither, nor an edge for a tab or a finger.
  const bumpsFit = lidClickBumpsFit(settings);
  const handleFits = lidHandleFits(settings);
  const handle = handleFits ? settings.handle : "none";
  // A screw lid holds by its thread and a bayonet lid by its lugs: the magnets, hinge, click bumps and handle stay switched
  // off, with one line saying why.
  const extras = lidTakesExtras(settings);
  const screw = settings.type === "screw";
  const screwIn = settings.type === "screwIn";
  const bayonet = settings.type === "bayonet";
  const slide = settings.type === "slide";
  const thread = lidThread(settings);
  // A standard's thread sets its own pitch and turns: their sliders give way to what the standard is and what it takes.
  const neckStandard = screw && settings.threadStandard !== "own" ? settings.threadStandard : null;
  const standard = neckStandard ? lidStandardThread(neckStandard) : null;
  // Whether the body's top is the standard's neck, said before the lid is made, as Make lid will find it (lidNeckFit).
  const neckTop = neckStandard && neck ? neck.top : undefined;
  const neckMiss = neckStandard && neckTop !== undefined ? lidNeckFit(neckStandard, neckTop) : null;
  const depthLabel = t(settings.type === "cap" ? "lid.depthCap" : settings.type === "both" ? "lid.depthBoth" : "lid.depth");
  const wallLabel = t(screwIn ? "lid.wallPlug" : settings.type === "cap" || screw || bayonet ? "lid.wallCap" : settings.type === "both" ? "lid.wallBoth" : "lid.wall");
  // Folded, Advanced names what it holds: the gap and the lip or rim, the magnet's size and play, and the hinge's and the pin's play.
  // A slide-in lid has neither lip nor rim: only its gap.
  const summary = [
    ...(lipped ? [t("lid.gap"), ...(screw || screwIn || bayonet || slide ? [] : [depthLabel]), ...(slide ? [] : [wallLabel])] : []),
    ...(settings.magnets && magnetsFit ? [t("lid.magnetDiameter"), t("lid.magnetHeight"), t("lid.magnetGap")] : []),
    ...(hinged ? [t("lid.hingeGap"), t("lid.hingePinPlay")] : []),
  ].join(", ");
  // A flip-top's flap and hinge need a plate thick enough for them: thinner, it says how thick.
  const flipTopFits = lidFlipTopFits(settings);
  const flipTopNeeds = flipTopThickness(settings);
  // A slide-in lid's frame must leave the wall whole above the slot: thinner, it says how much is needed.
  const frameNeeds = slideFrameNeeded(settings);
  // Latches go on a plug or flat lid whose plate lies on the rim; a pivot lid lies in the opening.
  const latchesFit = lidLatchesFit(settings) && !(settings.hinge && settings.hingeStyle === "pivot");
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel offset-panel lid-panel" ariaLabel={title} dock="withObject" onClose={onCancel}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("lid.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <ToolDockToggle />
          <GuideHelpLink section="lid" />
          <button type="button" aria-label={t("lid.cancel")} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <ToolSection title={t("toolSidebar.selection")}>
        <ToolSelection ready text={targetName} />
        <ToolHelp>{t("lid.help")}</ToolHelp>
      </ToolSection>

      <ToolSection title={t("toolSidebar.settings")}>
        {replaces ? <span className="shell-openings-summary" role="status" data-testid="lid-replaces">{t("lid.replacesHint")}</span> : null}
        {otherEnd && !replaces ? <span className="shell-openings-summary" role="status" data-testid="lid-other-end">{t("lid.otherEndHint")}</span> : null}
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.type")}>
          <span>{t("lid.type")}</span>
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
        <ToolHint text={t(`lid.type.${settings.type}Hint`)} />

        {/* A screw lid's thread is its own or a standard bottle's or jar's. */}
        {screw ? (
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.threadStandard")}>
            <span>{t("lid.threadStandard")}</span>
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
            {settings.threadStandard === "own" ? null : <ToolHint text={t(`lid.threadStandardHint.${settings.threadStandard}`)} />}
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
                    from: millimetres(Math.round(standard.neckFrom * 100) / 100), to: millimetres(Math.round(standard.neckTo * 100) / 100),
                  })}
            </span>
            {neckTop !== undefined && (neckTop === null || neckMiss) ? (
              neck.fit !== null ? (<>
                <button type="button" className="secondary lid-neck-fit-button" disabled={busy || neck.fitting} onClick={neck.onFit}>
                  {neck.fitting ? <LoaderCircle className="edge-modifier-spinner" size={15} /> : null}
                  {neck.fitting ? t("lid.neckFitting") : t("lid.neckFit")}
                </button>
                <ToolHint text={t("lid.neckFitHint", { diameter: millimetres(neck.fit) })} />
              </>) : neckTop !== null ? (
                <ToolHint text={t("lid.neckFitByHand", { diameter: millimetres(lidNeckDiameter(neckStandard!)) })} />
              ) : null
            ) : null}
          </div>
        ) : null}

        <EdgeModifierSlider
          label={t("lid.thickness")}
          primary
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

        {lipped ? (
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.fit")}>
            <span>{t("lid.fit")}</span>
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
                  {t((["lid.fit.tight", "lid.fit.normal", "lid.fit.loose"] as const)[index], { gap: fit.toLocaleString(numberLocale()) })}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* A screw lid's rim, and a screw-in lid's plug, reach down as far as their own thread goes: the pitch times the turns. */}
        {(screw && !standard) || screwIn ? (<>
          <EdgeModifierSlider
            label={t("lid.threadPitch")}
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
          {/* A screw-in lid's plug's wall is SCREW_MIN_WALL at least, whatever the slider says. */}
          {screwIn ? (
            <ToolHint text={t("lid.screwInHint", { depth: millimetres(Math.round(thread.depth * 100) / 100), height: millimetres(Math.round(thread.height * 10) / 10), wall: millimetres(Math.max(settings.wall, SCREW_MIN_WALL)) })} />
          ) : (
            <ToolHint text={t("lid.screwHint", { depth: millimetres(Math.round(thread.depth * 100) / 100), height: millimetres(Math.round(thread.height * 10) / 10) })} />
          )}
        </>) : standard ? (
          <ToolHint text={t("lid.screwStandardHint", {
            standard: standard.name, major: millimetres(standard.major), pitch: millimetres(standard.pitch), depth: millimetres(standard.capDepth),
            from: millimetres(Math.round(standard.neckFrom * 100) / 100), to: millimetres(Math.round(standard.neckTo * 100) / 100),
          })} />
        ) : null}

        {/* A bayonet lid: how many lugs, how far the cap's rim reaches down over them, its room along the axis above the
            ledge, and the rib behind each locked lug, which it clicks past. */}
        {bayonet ? (<>
          <EdgeModifierSlider
            label={t("lid.bayonetLugs")}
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
            value={settings.bayonetTurn}
            min={0}
            max={MAX_BAYONET_TURN}
            step={5}
            unit="°"
            workspace={workspace}
            decimals={0}
            disabled={busy}
            onChange={(value) => onChange({ bayonetTurn: normalizeLidOptions({ bayonetTurn: value }).bayonetTurn })}
          />
          {settings.bayonetTurn > 0 ? <ToolHint text={t("lid.bayonetTurnHint")} /> : null}
          <EdgeModifierSlider
            label={t("lid.depthCap")}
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
            value={settings.bayonetAxialGap}
            min={MIN_BAYONET_AXIAL_GAP}
            max={MAX_BAYONET_AXIAL_GAP}
            step={0.05}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onChange({ bayonetAxialGap: value })}
          />
          <EdgeModifierSlider
            label={t("lid.bayonetDetent")}
            value={settings.bayonetDetent}
            min={0}
            max={MAX_BAYONET_DETENT}
            step={0.05}
            workspace={workspace}
            length
            disabled={busy}
            onChange={(value) => onChange({ bayonetDetent: value })}
          />
          <ToolHint text={t("lid.bayonetDetentHint")} />
          <ToolHint text={t("lid.bayonetHint", { count: settings.bayonetLugs, turn: millimetres(settings.bayonetTurn || bayonetTurn(settings.bayonetLugs)) })} />
        </>) : null}
        {/* A slide-in lid: the wall it slides in through, as in the starting view (the view cube's Front faces you). */}
        {slide ? (<>
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.slideSide")}>
            <span>{t("lid.slideSide")}</span>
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
          <ToolHint text={t(settings.slideFrame > 0 ? "lid.slideHintFrame" : "lid.slideHint")} />
          {/* How far below the rim the lid sits, framed by the walls (Discussion #1443): 0 is flush, the wall cut down. */}
          <EdgeModifierSlider
            label={t("lid.slideFrame")}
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
          ) : <ToolHint text={t("lid.slideFrameHint")} />}
        </>) : null}
        {/* The body widened below a screw cap to the cap's width, so the two close flush (Discussion #2148); not with a tether, whose ring goes round the body there. */}
        {lidFlushBaseFits(settings) && !settings.tether ? (<>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.flushBase} disabled={busy} onChange={(event) => onChange({ flushBase: event.target.checked })} />
            <span>{t("lid.flushBase")}</span>
          </label>
          {settings.flushBase ? <span className="shell-openings-summary">{t("lid.flushBaseHint")}</span> : null}
        </>) : null}
        {/* A cap that is turned off can stay tied to the body: two rings and a strap, printed beside it. */}
        {lidTetherFits(settings) ? (<>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.tether} disabled={busy} onChange={(event) => onChange({ tether: event.target.checked })} />
            <span>{t("lid.tether")}</span>
          </label>
          {settings.tether ? <ToolHint text={t("lid.tetherHint")} /> : null}
        </>) : null}
        {/* A cap that stays on can open in its plate: a flap over a round opening, on a strip that bends as its hinge. */}
        {flipTopFits ? (<>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.flipTop} disabled={busy} onChange={(event) => onChange({ flipTop: event.target.checked })} />
            <span>{t("lid.flipTop")}</span>
          </label>
          {settings.flipTop ? (<>
            <EdgeModifierSlider
              label={t("lid.flipTopOpening")}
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
            <ToolHint text={t("lid.flipTopHint")} />
          </>) : null}
        </>) : null}
        {/* A cap's top rim rounded or chamfered as it is made: afterwards it is one mesh with its thread, too large for the edge tool (Discussion #1426). */}
        {lidTopEdgeFits(settings) ? (<>
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.topEdge")}>
            <span>{t("lid.topEdge")}</span>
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
            <ToolHint text={t("lid.topEdgeHint")} />
          </>) : null}
        </>) : null}

        {!extras || slide ? <span className="shell-openings-summary" role="status">{t(slide ? "lid.error.slideExtras" : bayonet ? "lid.error.bayonetExtras" : "lid.error.screwExtras")}</span> : null}
        <ToolGroup
          tool="lid-magnets"
          label={t("lid.magnets")}
          checked={settings.magnets && magnetsFit}
          disabled={busy || !magnetsFit}
          summary={`${t("lid.magnetSizeOption", { diameter: millimetres(settings.magnetDiameter), height: millimetres(settings.magnetHeight) })} mm`}
          onCheck={(magnets) => withMagnet({ magnets })}
        >
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.magnetSize")}>
            <span>{t("lid.magnetSize")}</span>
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
                    {t("lid.magnetSizeOption", { diameter: millimetres(diameter), height: millimetres(height) })}
                  </button>
                );
              })}
            </div>
            <ToolHint text={t("lid.magnetsHint")} />
          </div>
        </ToolGroup>

        {/* Screws in the corners (Discussion #1938): posts in the body for inserts or screws, and holes for them in the lid. */}
        <ToolGroup
          tool="lid-corner-screws"
          label={t("lid.cornerScrews")}
          checked={cornerScrews}
          disabled={busy || !magnetsFit}
          summary={`${settings.cornerScrewSize} · ${t(`lid.cornerScrewFastener.${settings.cornerScrewFastener}`)} · ${t(`lid.cornerScrewHead.${settings.cornerScrewHead}`)}`}
          onCheck={(on) => withMagnet({ cornerScrews: on })}
        >
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.cornerScrewFastener")}>
            <span>{t("lid.cornerScrewFastener")}</span>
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
            <span>{t("lid.cornerScrewHead")}</span>
            <div className="shell-opening-options">
              {LID_CORNER_SCREW_HEADS.map((head) => (
                <button key={head} type="button" role="radio" aria-checked={settings.cornerScrewHead === head} className={settings.cornerScrewHead === head ? "active" : ""} disabled={busy} onClick={() => withMagnet({ cornerScrewHead: head })}>
                  {t(`lid.cornerScrewHead.${head}`)}
                </button>
              ))}
            </div>
          </div>
          <ToolHint text={t("lid.cornerScrewsHint", { hole: millimetres(cornerScrewPlan(settings).hole), depth: millimetres(cornerScrewPlan(settings).depth) })} />
        </ToolGroup>

        <ToolGroup
          tool="lid-hinge"
          label={t("lid.hinge")}
          checked={hinged}
          disabled={busy || !hingeFits}
          summary={`${t(`lid.hingeStyle.${settings.hingeStyle}`)} · ${t(`shell.side.${settings.hingeSide}`)} · Ø ${millimetres(settings.hingePin)} mm`}
          onCheck={(hinge) => withMagnet({ hinge })}
        >
          {/* Where it sits: behind the back, in the wall (the box keeps its size), or a lid that turns on two pins. */}
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.hingeStyle")}>
            <span>{t("lid.hingeStyle")}</span>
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
            <ToolHint text={t(`lid.hingeStyleHint.${settings.hingeStyle}`)} />
          </div>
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
          {/* A pivot lid turns on two pins and has no knuckles to count. */}
          {settings.hingeStyle === "pivot" ? null : (
            <EdgeModifierSlider
              label={t("lid.hingeKnuckles")}
              value={settings.hingeKnuckles}
              min={0}
              max={MAX_HINGE_KNUCKLES}
              step={1}
              workspace={workspace}
              decimals={0}
              disabled={busy}
              onChange={(value) => onChange({ hingeKnuckles: normalizeLidOptions({ hingeKnuckles: value }).hingeKnuckles })}
            />
          )}
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.hingeTeardrop} disabled={busy} onChange={(event) => onChange({ hingeTeardrop: event.target.checked })} />
            <span>{t("lid.hingeTeardrop")}</span>
          </label>
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={settings.hingePrintPin} disabled={busy} onChange={(event) => onChange({ hingePrintPin: event.target.checked })} />
            <span>{t("lid.hingePrintPin")}</span>
          </label>
          {/* A flush hinge's pin hole ends in the body's outer face: a plug at each end closes it (Discussion #1387). */}
          {settings.hingeStyle === "flush" ? (<>
            <label className="edge-modifier-field offset-copy">
              <input type="checkbox" checked={settings.hingeEndPlugs} disabled={busy} onChange={(event) => onChange({ hingeEndPlugs: event.target.checked })} />
              <span>{t("lid.hingeEndPlugs")}</span>
            </label>
            {settings.hingeEndPlugs ? <ToolHint text={t("lid.hingeEndPlugsHint")} /> : null}
            {/* A thin wall leaves the knuckles standing into the box: the wall thickened to their depth (Discussion #2310). */}
            <label className="edge-modifier-field offset-copy">
              <input type="checkbox" checked={settings.hingeWallFill} disabled={busy} onChange={(event) => onChange({ hingeWallFill: event.target.checked })} />
              <span>{t("lid.hingeWallFill")}</span>
            </label>
            {settings.hingeWallFill ? <ToolHint text={t("lid.hingeWallFillHint")} /> : null}
          </>) : null}
          <ToolHint text={t("lid.hingeHint", { diameter: millimetres(Math.round(2 * hingeKnuckleRadius(settings) * 10) / 10) })} />
        </ToolGroup>
        {!hingeFits && extras && !slide ? <ToolHint text={t("lid.hingeTypeHint")} /> : null}
        {/* An opening right through the body, such as a tube's bore in the middle of a round box, stays open in the lid (Discussion #1988). */}
        <label className="edge-modifier-field offset-copy" title={t("lid.leaveOpeningsHint")}>
          <input type="checkbox" checked={settings.leaveOpenings} disabled={busy} onChange={(event) => onChange({ leaveOpenings: event.target.checked })} />
          <span>{t("lid.leaveOpenings")}</span>
        </label>

        {/* A stacking top: the lid prints upright with a foot and carries the next stackable box in a tray on top. */}
        {lidStackTopFits(settings) ? (
          <ToolGroup
            tool="lid-stack-top"
            label={t("lid.stackTop")}
            checked={settings.stackTop}
            disabled={busy}
            onCheck={(stackTop) => onChange({ stackTop })}
          >
            <ToolHint text={t("lid.stackTopHint")} />
          </ToolGroup>
        ) : null}

        {/* Latches: a clip over a pin on the body and one on the lid, on the side the lid opens at (and the back without a hinge). */}
        {extras && !slide ? (<>
          <ToolGroup
            tool="lid-latches"
            label={t("lid.latches")}
            checked={latchesFit && settings.latches > 0}
            disabled={busy || !latchesFit}
            onCheck={(on) => onChange({ latches: on ? 1 : 0 })}
          >
            <EdgeModifierSlider
              label={t("lid.latches")}
              value={latchesFit ? settings.latches : 0}
              min={0}
              max={MAX_LID_LATCHES}
              step={1}
              workspace={workspace}
              decimals={0}
              disabled={busy || !latchesFit}
              onChange={(value) => onChange({ latches: normalizeLidOptions({ latches: value }).latches })}
            />
            {settings.latches > 0 && latchesFit ? (<>
              {/* The kinds as picture tiles, as the shape card's: a side section of each, closed, its own part in the accent colour. */}
              <IconOptionSelector
                label={t("lid.latchStyle")}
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
              {settings.latchStyle === "bolt" ? (<>
                <EdgeModifierSlider label={t("lid.boltDiameter")} value={settings.boltDiameter} min={MIN_LID_BOLT_DIAMETER} max={MAX_LID_BOLT_DIAMETER} step={0.5} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ boltDiameter: value })} />
                <EdgeModifierSlider label={t("lid.boltTravel")} value={settings.boltTravel} min={MIN_LID_BOLT_TRAVEL} max={MAX_LID_BOLT_TRAVEL} step={0.5} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ boltTravel: value })} />
                <EdgeModifierSlider label={t("lid.boltPlay")} value={settings.boltPlay} min={MIN_LID_BOLT_PLAY} max={MAX_LID_BOLT_PLAY} step={0.05} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ boltPlay: value })} />
                <label className="edge-modifier-field lid-latch-label">
                  <span>{t("lid.latchLabel")}</span>
                  <input type="text" value={settings.latchLabel} maxLength={MAX_LID_LATCH_LABEL} disabled={busy} onChange={(event) => onChange({ latchLabel: event.target.value })} />
                </label>
                <ToolHint text={t("lid.boltHint")} />
              </>) : settings.latchStyle === "slider" ? (<>
                <EdgeModifierSlider label={t("lid.sliderWidth")} value={settings.sliderWidth} min={MIN_LID_SLIDER_WIDTH} max={MAX_LID_SLIDER_WIDTH} step={1} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ sliderWidth: value })} />
                <EdgeModifierSlider label={t("lid.sliderPlay")} value={settings.sliderPlay} min={MIN_LID_SLIDER_PLAY} max={MAX_LID_SLIDER_PLAY} step={0.05} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ sliderPlay: value })} />
                <label className="edge-modifier-field lid-latch-label">
                  <span>{t("lid.latchLabel")}</span>
                  <input type="text" value={settings.latchLabel} maxLength={MAX_LID_LATCH_LABEL} disabled={busy} onChange={(event) => onChange({ latchLabel: event.target.value })} />
                </label>
                <ToolHint text={t("lid.sliderHint")} />
              </>) : settings.latchStyle === "snap" ? (<>
                {/* Snap hooks (Discussion #2047): the shape library's snap-fit, printed with the lid. */}
                <EdgeModifierSlider label={t("prop.snapFitWidth")} value={settings.latchWidth} min={MIN_LID_LATCH_WIDTH} max={MAX_LID_LATCH_WIDTH} step={0.5} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ latchWidth: value })} />
                <EdgeModifierSlider label={t("lid.snapUndercut")} value={settings.snapUndercut} min={MIN_LID_SNAP_UNDERCUT} max={MAX_LID_SNAP_UNDERCUT} step={0.1} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ snapUndercut: value })} />
                <ToolHint text={t("lid.snapHint", { arm: millimetres(lidSnapHookArm(settings.snapUndercut)) })} />
              </>) : settings.latchStyle === "turn" ? (<>
                {/* Turn buttons (Discussion #2047): a bar on a pin on a ledge below the rim, turned over the lid's edge. */}
                <EdgeModifierSlider label={t("lid.turnLength")} value={settings.turnLength} min={MIN_LID_TURN_LENGTH} max={MAX_LID_TURN_LENGTH} step={1} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ turnLength: value })} />
                <ToolHint text={t("lid.turnHint", { overlap: millimetres(Math.round(lidTurnButtonMeasures(settings.turnLength).overlap * 10) / 10) })} />
              </>) : settings.latchStyle === "hook" ? (<>
                {/* Hook clasps (Discussion #2348): a hook on a pin below the rim, swung up round a stud on the lid's nose. */}
                <EdgeModifierSlider label={t("lid.hookLength")} value={settings.hookLength} min={MIN_LID_HOOK_LENGTH} max={MAX_LID_HOOK_LENGTH} step={1} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ hookLength: value })} />
                <ToolHint text={t("lid.hookHint")} />
              </>) : settings.latchStyle === "draw" ? (<>
                {/* Draw latches (Discussion #2047): an over-centre toggle latch printed in place on the box. */}
                <EdgeModifierSlider label={t("prop.snapFitWidth")} value={Math.max(MIN_LID_DRAW_WIDTH, settings.latchWidth)} min={MIN_LID_DRAW_WIDTH} max={MAX_LID_DRAW_WIDTH} step={0.5} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ latchWidth: value })} />
                <EdgeModifierSlider label={t("lid.drawClamp")} value={settings.drawClamp} min={MIN_LID_DRAW_CLAMP} max={MAX_LID_DRAW_CLAMP} step={0.05} workspace={workspace} length disabled={busy} onChange={(value) => onChange({ drawClamp: value })} />
                <ToolHint text={t("lid.drawHint", { pin: millimetres(Math.round(2 * lidDrawLatchMeasures(settings.latchWidth, settings.drawClamp).pin * 10) / 10) })} />
              </>) : (<>
                {slider(t("lid.latchWidth"), "latchWidth", MIN_LID_LATCH_WIDTH, MAX_LID_LATCH_WIDTH, 0.5)}
                {slider(t("lid.latchGrip"), "latchGrip", MIN_LID_LATCH_GRIP, MAX_LID_LATCH_GRIP, 0.05)}
                {settings.stackTop ? null : (
                  <label className="edge-modifier-field offset-copy">
                    <input type="checkbox" checked={settings.latchInPlace} disabled={busy} onChange={(event) => onChange({ latchInPlace: event.target.checked })} />
                    <span>{t("lid.latchInPlace")}</span>
                  </label>
                )}
                <ToolHint text={t(settings.latchInPlace && !settings.stackTop ? "lid.latchInPlaceHint" : settings.hinge ? "lid.latchHintHinge" : "lid.latchHint", { pin: millimetres(Math.round(2 * lidLatchMeasures(settings.latchWidth, settings.latchGrip).pin * 10) / 10) })} />
              </>)}
            </>) : null}
          </ToolGroup>
          {!latchesFit ? <ToolHint text={t("lid.error.latchLidType")} /> : null}
        </>) : null}

        <ToolGroup
          tool="lid-click"
          label={t("lid.clickBumps")}
          checked={settings.clickBumps && bumpsFit}
          disabled={busy || !bumpsFit}
          onCheck={(clickBumps) => onChange({ clickBumps })}
        >
          {/* A slide-in lid's is one bump under its end, which clicks past the cut wall; it says what its height is. */}
          <ToolHint text={t(slide ? "lid.slideBumpHint" : "lid.clickBumpsHint")} />
          {/* How far they reach into the body's wall: a small box or a stiff lip wants less (#1220). */}
          {slider(t("lid.clickBumpHeight"), "clickBumpHeight", MIN_CLICK_BUMP_HEIGHT, MAX_CLICK_BUMP_HEIGHT, 0.05)}
          {slide ? null : <ToolHint text={t("lid.clickBumpHeightHint")} />}
        </ToolGroup>
        {/* Refused for a flat lid or pivot pins: the reason first, where the hint folds after one sentence. */}
        {!bumpsFit && extras ? <ToolHint text={t("lid.error.clickBumpsNoLip")} /> : null}

        {/* On the side the lid opens at: the front, or opposite the hinge; a slide-in lid's on its end at the cut wall. */}
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lid.handle")}>
          <span>{t("lid.handle")}</span>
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
          {!handleFits && !extras ? null : !handleFits ? <ToolHint text={t("lid.error.handlePivot")} /> : handle !== "none" ? <ToolHint text={t(slide ? (handle === "tab" ? "lid.handleHint.tabSlide" : "lid.handleHint.notchSlide") : `lid.handleHint.${handle}`)} /> : null}
        </div>

        {/* A label for each compartment, cut into the plate: outside on its top, inside over the compartment. */}
        {lidLabelsFit(settings) ? (
          <div className="edge-modifier-field shell-openings lid-labels" data-testid="lid-labels">
            <span>{t("lid.labels")}</span>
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
              {rooms === undefined ? <ToolHint text={t("lid.labelsMeasuring")} /> : !rooms?.rooms.length ? <ToolHint text={t("lid.labelsNoRooms")} /> : (<>
                <LidRoomsPlan rooms={rooms} labels={settings.labels} />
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
              <ToolHint text={t(settings.stackTop ? "lid.labelsHintStack" : settings.labelSide === "outside" ? "lid.labelsHintOutside" : "lid.labelsHintInside")} />
            </>) : null}
            {onChangeRooms ? (
              <button type="button" className="secondary lid-change-rooms" data-testid="lid-change-rooms" disabled={busy} onClick={onChangeRooms}>
                {t("boxActions.hollow")}
              </button>
            ) : null}
          </div>
        ) : null}
      </ToolSection>

      {summary ? (
        <ToolAdvanced tool="lid" summary={summary}>
          {lipped ? (<>
            {slider(t("lid.gap"), "gap", 0, MAX_LID_GAP, 0.05)}
            {fromPrinterPlay("lid.gap", settings.gap, printerPlay) ? <ToolHint text={t("printerPlay.fromFitTest")} /> : null}
            {screw || screwIn || bayonet || slide ? null : slider(depthLabel, "depth", MIN_LID_DEPTH, MAX_LID_DEPTH, 0.5)}
            {/* A slide-in lid has neither lip nor rim: its tongues follow the walls' grooves. */}
            {slide ? null : slider(wallLabel, "wall", MIN_LID_WALL, MAX_LID_WALL, 0.2)}
          </>) : null}
          {settings.magnets && magnetsFit ? (<>
            {slider(t("lid.magnetDiameter"), "magnetDiameter", MIN_MAGNET_DIAMETER, MAX_MAGNET_DIAMETER, 0.5)}
            {slider(t("lid.magnetHeight"), "magnetHeight", MIN_MAGNET_HEIGHT, MAX_MAGNET_HEIGHT, 0.5)}
            {slider(t("lid.magnetGap"), "magnetGap", 0, MAX_MAGNET_GAP, 0.05)}
          </>) : null}
          {hinged ? slider(t("lid.hingeGap"), "hingeGap", MIN_HINGE_GAP, MAX_HINGE_GAP, 0.05) : null}
          {hinged ? slider(t("lid.hingePinPlay"), "hingePinPlay", MIN_HINGE_PIN_PLAY, MAX_HINGE_PIN_PLAY, 0.05) : null}
          {hinged && fromPrinterPlay("lid.hingePinPlay", settings.hingePinPlay, printerPlay) ? <ToolHint text={t("printerPlay.fromFitTest")} /> : null}
          {/* The play is only in the lid's holes: in the body's the pin sits tight, so it does not slide out (#1220). */}
          {hinged ? <ToolHint text={t("lid.hingePinPlayHint")} /> : null}
        </ToolAdvanced>
      ) : null}

      <label className="edge-modifier-field offset-copy">
        <input type="checkbox" checked={settings.centreOnPlate} disabled={busy} onChange={(event) => onChange({ centreOnPlate: event.target.checked })} data-testid="lid-centre-on-plate" />
        <span>{t("lid.centreOnPlate")}</span>
      </label>
      {settings.centreOnPlate ? <span className="shell-openings-summary">{t("lid.centreOnPlateHint")}</span> : null}

      {preview ? (
        <div className="lid-preview" data-testid="lid-preview">
          <label className="edge-modifier-field offset-copy">
            <input type="checkbox" checked={preview.on} disabled={busy} onChange={(event) => preview.onToggle(event.target.checked)} data-testid="lid-preview-toggle" />
            <span>{t("lid.preview")}</span>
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
      {error ? <div className="edge-modifier-error" role="alert">{error}</div> : busy ? <ToolStatus state="working" text={t("lid.working")} /> : null}
      <div className="edge-modifier-footer">
        <ToolOutcome text={t(settings.stackTop && lidStackTopFits(settings) ? "lid.outcomeUpright" : "lid.outcome")} />
        <ToolCancel onClick={onCancel} />
        {/* Not while the body is fitted to the neck: the lid would be made for it as it was. */}
        {/* Not while the body is fitted to the neck: the lid would be made for it as it was. */}
        <ToolApply label={t("lid.apply")} busy={busy} busyLabel={t("lid.working")} disabled={busy || Boolean(neck?.fitting)} onClick={onApply} />
      </div>
      </>)}
    </MovableToolPanel>
  );
}

/** The body from above with its compartments numbered as their labels are, each with its label where it has one. */
function LidRoomsPlan({ rooms, labels }: { rooms: { outline: [number, number][][]; rooms: { points: [number, number][]; centre: [number, number] }[] }; labels: readonly string[] }) {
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
          <text x={room.centre[0] - minX} y={room.centre[1] - minZ} fontSize={letter} textAnchor="middle" dominantBaseline="central">
            {labels[index]?.trim() ? `${index + 1} · ${labels[index].trim()}` : index + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}
