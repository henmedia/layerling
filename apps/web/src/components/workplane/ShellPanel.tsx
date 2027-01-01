"use client";

import { MAX_SHELL_INSERT_KNOB_SIZE, MAX_SHELL_INSERT_PLAY, MIN_SHELL_INSERT_KNOB_SIZE, MIN_SHELL_INSERT_PLAY, MIN_SHELL_TRAY_HEIGHT, SHELL_INSERT_FRONT_KINDS, SHELL_INSERT_KNOB_KINDS, SHELL_INSERT_KNOB_SIZE, SHELL_INSERT_LID_ROOM, SHELL_INSERT_PLAY, SHELL_INSERT_ROOF_ROOM, shellInsertKnobSize } from "@/lib/shellInsert";
import { NoticeHelpLink } from "@/components/NoticeHelpLink";
import { useState } from "react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { Check, LoaderCircle, X } from "lucide-react";
import { EdgeFeatureHistory, EdgeModifierSlider, type EdgeHistoryOption } from "@/components/workplane/EdgeModifierPanel";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { shownNumber, t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { fromPrinterPlay } from "@/lib/printerPlay";
import { usePrinterPlay } from "@/lib/usePrinterPlay";
import { GRIDFINITY_BASEPLATE_HEIGHT, GRIDFINITY_MAGNET_EXTRA_DEPTH, gridfinityMagnetSizes } from "@/lib/gridfinityGeometry";
import { CUSTOM_MAGNET_SIZE, MAGNET_POCKET_SHAPES, MAX_MAGNET_POCKET_DIAMETER, MAX_MAGNET_POCKET_GAP, MAX_MAGNET_POCKET_HEIGHT, MIN_MAGNET_POCKET_DIAMETER, MIN_MAGNET_POCKET_GAP, MIN_MAGNET_POCKET_HEIGHT, magnetHoleHintValues, magnetSizeFromId, magnetSizeId, magnetSizeName } from "@/lib/magnetPocket";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import { useLanguage } from "@/lib/useLanguage";
import { shellStackRoom } from "@/lib/shellStackLimits";
import { SHELL_STACK_GRIP_AT_MAX, SHELL_STACK_GRIP_HEIGHT_MAX, SHELL_STACK_GRIP_HEIGHT_MIN, SHELL_STACK_GRIP_SIDES, DEFAULT_SHELL_STACK_GRIP, DEFAULT_SHELL_STACK_GRIP_DEPTH, DEFAULT_SHELL_STACK_HEIGHT, SHELL_STACK_GRIP_DEPTH_MAX, SHELL_STACK_GRIP_DEPTH_MIN, SHELL_STACK_GRIP_MAX, SHELL_STACK_GRIP_MIN, SHELL_STACK_MAX_HEIGHT, SHELL_STACK_MIN_HEIGHT, SHELL_STACK_MIN_WALL, type ShellStackFoot } from "@/lib/shellStackLimits";
import { ShellScoopsEditor, ShellWallsEditor, shellGridWalls } from "@/components/workplane/ShellWallsEditor";
import { shellGridFloor, shellGridMagnetFields, shellGridMagnetHole, type ShellGridMagnet, MAX_SHELL_POCKETS, type ShellPocket, MAX_SHELL_SCOOP_RADIUS, MIN_SHELL_SCOOP_RADIUS, SHELL_SCOOP_RADIUS, MAX_SHELL_DIVIDERS, MAX_SHELL_DIVIDER_THICKNESS, MIN_SHELL_DIVIDER_HEIGHT, MIN_SHELL_DIVIDER_THICKNESS, SHELL_DIVIDER_THICKNESS, shellDrawerOffered, type ShellDividers } from "@/lib/shellGridLimits";
import { DEFAULT_SHELL_SHELF_SPACING, DEFAULT_SHELL_SHELF_WIDTH, SHELL_SHELF_MAX_SPACING, SHELL_SHELF_MIN_SPACING, SHELL_SHELF_STEP, clampShellShelfCount, shellShelfEntry, shellShelfMaxCount, SHELL_SHELF_MAX_HEIGHT, SHELL_SHELF_MAX_WIDTH, SHELL_SHELF_MIN_HEIGHT, SHELL_SHELF_MIN_WIDTH, shellShelfDrop } from "@/lib/shellShelfLimits";
import { DEFAULT_SHELL_OPEN_WALL, SHELL_OPEN_WALL_MAX_CELL, SHELL_OPEN_WALL_MAX_SEED, SHELL_OPEN_WALL_MAX_WEB, SHELL_OPEN_WALL_MIN_CELL, SHELL_OPEN_WALL_MIN_WEB, type ShellOpenWall } from "@/lib/shellOpenWall";
import { MIN_SHELL_RAIL_SIZE, SHELL_RAIL_KINDS, SHELL_RAIL_SIZE, shellDrawerMouth, shellRailMaxSize, shellRailSeat, type ShellRailKind } from "@/lib/shellRailLimits";
import { MAX_SHELL_CLEARANCE, MIN_SHELL_WALL, SHELL_SIDES, shellClearanceSides, shellOpeningsFor, shellOpenSides } from "@/lib/shellLimits";
import type { ShellEdges, ShellOpenings, WorkplaneWorkspaceSettings } from "@/types/layerling";

const SHELL_EDGES: readonly ShellEdges[] = ["round", "sharp"];
const MIN_WALL = MIN_SHELL_WALL;
const WALL_STEP = 0.1;
const CLEARANCE_STEP = 0.05;
const EXTRAS_OPEN_KEY = "layerling.editor.hollowExtrasOpen";

/** The box extras open the way they were last left by a click on their heading; folded away before the first one. */
function storedExtrasOpen() {
  try {
    return window.localStorage.getItem(EXTRAS_OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

/** The panel's error in words; a wall that is too thick on a box with rounded top and bottom edges, or takes too long there, says why (#401). */
export function shellErrorMessage(error: string, roundedEdgesHint?: boolean) {
  const message = cadModifierUserErrorMessage(error);
  if (roundedEdgesHint && (message === t("shell.errorTooThick") || message === t("shell.errorTooSlow"))) return `${message} ${t("shell.errorRoundedEdges")}`;
  return message;
}

/** The height slider of the dividers and of the tray moves in these steps, in mm, from the least height up. */
const DIVIDER_HEIGHT_STEP = 0.5;
/**
 * Whether a height set for the dividers or the tray is the full one (`cap`): that height itself, or the slider's last step
 * where it ends just short of it. A height typed a hair lower stays as typed (Discussion #3000); anything within 0.1 mm
 * of the full height was taken for it.
 */
function isFullHeight(value: number, cap: number, least: number) {
  if (value >= cap - 0.005) return true;
  const steps = (value - least) / DIVIDER_HEIGHT_STEP;
  return value >= cap - 0.1 && Math.abs(steps - Math.round(steps)) < 1e-6;
}

/** The magnet the floor's holes are for (Discussion #2987), with the sizes, limits and words of a Gridfinity baseplate's. */
function ShellGridMagnetFields({ magnet, busy, workspace, onChange }: { magnet?: ShellGridMagnet; busy: boolean; workspace: WorkplaneWorkspaceSettings; onChange: (magnet: ShellGridMagnet) => void }) {
  const hole = shellGridMagnetHole(magnet);
  const tooWide = t("gridfinity.magnetTooWide", { widest: Math.round(hole.maxWidth * 100) / 100 });
  const sizes = gridfinityMagnetSizes(shellGridMagnetFields(magnet));
  const sizeId = magnetSizeId(hole);
  return (<>
    <label className="edge-modifier-field">
      <span {...settingHintProps(t("magnetPocket.size"), t("magnetPocket.sizeHint"))}>{t("magnetPocket.size")}</span>
      <select
        aria-label={t("magnetPocket.size")}
        data-testid="shell-grid-magnet-size"
        value={sizes.some((size) => magnetSizeId(size) === sizeId) ? sizeId : CUSTOM_MAGNET_SIZE}
        disabled={busy}
        onChange={(event) => {
          const picked = magnetSizeFromId(event.currentTarget.value);
          if (picked) onChange(picked);
        }}
      >
        {sizes.map((size) => <option key={magnetSizeId(size)} value={magnetSizeId(size)}>{t("magnetPocket.sizeOption", { size: shownNumber(magnetSizeName(size)) })}</option>)}
        <option value={CUSTOM_MAGNET_SIZE}>{t("magnetPocket.custom")}</option>
      </select>
    </label>
    <EdgeModifierSlider label={t("lid.magnetDiameter")} hint={tooWide} value={hole.diameter} min={MIN_MAGNET_POCKET_DIAMETER} max={MAX_MAGNET_POCKET_DIAMETER} step={0.5} workspace={workspace} length disabled={busy} onChange={(diameter) => onChange({ diameter })} />
    {hole.tooWide ? <span className="shell-openings-summary">{tooWide}</span> : null}
    <EdgeModifierSlider label={t("lid.magnetHeight")} hint={t("gridfinity.magnetHeightPlateHint", { extra: GRIDFINITY_MAGNET_EXTRA_DEPTH })} value={hole.height} min={MIN_MAGNET_POCKET_HEIGHT} max={MAX_MAGNET_POCKET_HEIGHT} step={0.5} workspace={workspace} length disabled={busy} onChange={(height) => onChange({ height })} />
    <EdgeModifierSlider label={t("lid.magnetGap")} hint={t("magnetPocket.gapHint")} value={hole.gap} min={MIN_MAGNET_POCKET_GAP} max={MAX_MAGNET_POCKET_GAP} step={0.05} workspace={workspace} length narrow disabled={busy} onChange={(gap) => onChange({ gap })} />
    <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("magnetPocket.shape")} title={t("magnetPocket.shapeHint")}>
      <span {...settingHintProps(t("magnetPocket.shape"), t("magnetPocket.shapeHint"))}>{t("magnetPocket.shape")}</span>
      <div className="shell-opening-options">
        {MAGNET_POCKET_SHAPES.map((shape) => (
          // Each shape starts with the play that suits it, as in the Magnet pocket window.
          <button key={shape} type="button" role="radio" aria-checked={hole.shape === shape} className={hole.shape === shape ? "active" : ""} disabled={busy} onClick={() => onChange({ shape, gap: undefined })}>
            {t(shape === "hex" ? "holePattern.form.hexagon" : "holePattern.form.round")}
          </button>
        ))}
      </div>
    </div>
  </>);
}

/**
 * Hollowing a body: one wall thickness, which side stays open, and which way the walls grow: inward, so the outside of
 * the body does not move, or outward round it, so the body becomes the cavity (Discussion #2753). What makes a box of it
 * (a tray, a Gridfinity floor, dividers, stacking, ledges) waits folded away under "Box extras".
 */
export function ShellPanel({
  targetName,
  thickness,
  maxThickness,
  floor = null,
  maxFloor = 0,
  onFloorChange,
  openings,
  edges,
  outward = false,
  onOutwardChange,
  clearance = 0,
  onClearanceChange,
  keepOriginal = false,
  onKeepOriginalChange,
  stack,
  stackOffered,
  stackFoot = null,
  onStackFootChange,
  gridCells,
  gridFit,
  gridMagnets,
  onGridMagnetsChange,
  gridMagnet,
  onGridMagnetChange,
  gridScrews,
  onGridScrewsChange,
  gridMax,
  gridColumns,
  gridRows,
  dividers,
  insideWidth = 0,
  insideDepth = 0,
  turned = 0,
  pocketParts = [],
  onAddPocket,
  dividerFullHeight = 0,
  trayFullHeight = 0,
  shelf,
  shelfHeight,
  shelfSlope = false,
  shelfCount = 1,
  shelfSpacing = DEFAULT_SHELL_SHELF_SPACING,
  shelfOffered,
  openWall = null,
  onOpenWallChange,
  workspace,
  busy,
  cancelDisabled = false,
  previewBusy = false,
  error,
  roundedEdgesHint,
  appliedFeatureCount,
  reversibleFeatureCount,
  historyOptions,
  onRemoveFeature,
  onEditFeature,
  onThicknessChange,
  onOpeningsChange,
  onEdgesChange,
  onStackChange,
  onStackLid,
  onGridChange,
  onGridSize,
  onDividersChange,
  onShelfChange,
  onShelfHeightChange,
  onShelfSlopeChange,
  onShelfCountChange,
  onShelfSpacingChange,
  onApply,
  onMakeLid,
  onCancel,
}: {
  targetName: string;
  thickness: number;
  maxThickness: number;
  /** A floor of its own in mm (#2466), or null for one as thick as the wall. */
  floor?: number | null;
  /** The thickest floor the body allows. */
  maxFloor?: number;
  /** Left out where the floor cannot be set (the bottom open, a stacking foot or a Gridfinity floor). */
  onFloorChange?: (value: number | null) => void;
  openings: ShellOpenings;
  edges: ShellEdges;
  /** The walls grow outward round the body instead of inward (Discussion #2753). */
  outward?: boolean;
  onOutwardChange?: (value: boolean) => void;
  /** With the wall outward: the room in mm between the body and the wall (Discussion #3125). */
  clearance?: number;
  onClearanceChange?: (value: number) => void;
  /** With the wall outward: the body stays and the wall round it is a new body. Not offered for a body hollowed already. */
  keepOriginal?: boolean;
  onKeepOriginalChange?: (value: boolean) => void;
  /** The height in mm of the collar and the groove that let one box stand on the next; 0 for none. */
  stack: number;
  /** Stacking is offered only with the top as the one open side. */
  stackOffered: boolean;
  /** The foot hollow or solid, and the grip recess at the front. */
  stackFoot?: ShellStackFoot | null;
  onStackFootChange?: (value: ShellStackFoot | null) => void;
  /** A Gridfinity baseplate in the floor with this many cells at most (0 for none), the walls fitted to the grid, and how many cells the inside holds at most. */
  gridCells: number;
  gridFit: boolean;
  /** Magnet holes under the sockets (Discussion #1693). */
  gridMagnets: boolean;
  onGridMagnetsChange: (magnets: boolean) => void;
  /** The magnet those holes are for (Discussion #2987); left out for a 6 x 2. */
  gridMagnet?: ShellGridMagnet;
  onGridMagnetChange: (magnet: ShellGridMagnet) => void;
  gridScrews: boolean;
  onGridScrewsChange: (screws: boolean) => void;
  gridMax: number;
  /** The cells across and along the inside holds, or as asked for: the body is made exactly that large when it is applied. */
  gridColumns: number;
  gridRows: number;
  /** Dividers across (x) and along (z) the inside; null for none. */
  dividers: ShellDividers | null;
  /** The inside of the box, in mm (the body's width and depth less the wall both sides): the room dividers set by hand are measured in. */
  insideWidth?: number;
  insideDepth?: number;
  /** How the box is turned on the plate, in degrees: the open sides are asked for as they look in the design. */
  turned?: number;
  /** The other parts of the design a shaped pocket can be made for, and what makes one for the part chosen. */
  pocketParts?: readonly { id: string; name: string }[];
  onAddPocket?: (partId: string) => void;
  /** About how high the dividers stand at full height, over the floor, in mm: the most the height slider offers. */
  dividerFullHeight?: number;
  /** How high a loose tray without dividers stands at most, over where it lies, in mm: up to where a lid's lip begins. */
  trayFullHeight?: number;
  /** The width in mm of the ledge round the inside of the wall for a plate to rest on; 0 for none (#1663). */
  shelf: number;
  /** How high in mm the top of the ledge lies above the inside of the floor. */
  shelfHeight: number;
  /** The underside of the ledge falls at 45 degrees to the wall, so it prints without supports (#1981). */
  shelfSlope?: boolean;
  /** How many ledges up the wall (Discussion #2065): each one above a step narrower from the top, all one width from an open side (#2188). */
  shelfCount?: number;
  /** How far in mm the top of each ledge lies above the top of the one below it. */
  shelfSpacing?: number;
  /** The ledge is offered with the top as the one open side, or with one side or two facing sides open instead (#2188). */
  shelfOffered: boolean;
  /** Voronoi cells cut right through the wall (Discussion #1880); null for a closed wall. */
  openWall?: ShellOpenWall | null;
  onOpenWallChange?: (value: ShellOpenWall | null) => void;
  workspace: WorkplaneWorkspaceSettings;
  busy: boolean;
  /** True only while an uninterruptible page-thread fallback runs. */
  cancelDisabled?: boolean;
  /** The preview is being built for the settings as they are now (Discussion #1811). */
  previewBusy?: boolean;
  error: string | null;
  /** A rounded box with rounded top and bottom edges: a wall that is too thick has that as its reason (#401). */
  roundedEdgesHint?: boolean;
  /** The treatments the body already has, to revert or edit (#237). */
  appliedFeatureCount: number;
  reversibleFeatureCount: number;
  historyOptions: EdgeHistoryOption[];
  onRemoveFeature: (id: string) => void;
  onEditFeature?: (id: string) => void;
  onThicknessChange: (value: number) => void;
  onOpeningsChange: (value: ShellOpenings) => void;
  onEdgesChange: (value: ShellEdges) => void;
  onStackChange: (value: number) => void;
  /** Makes a flat stacking lid with the same foot beside the box. */
  onStackLid?: () => void;
  onGridChange: (cells: number, fit: boolean) => void;
  onGridSize: (columns: number, rows: number) => void;
  onDividersChange: (value: ShellDividers | null) => void;
  onShelfChange: (value: number) => void;
  onShelfHeightChange: (value: number) => void;
  onShelfSlopeChange?: (value: boolean) => void;
  onShelfCountChange?: (value: number) => void;
  onShelfSpacingChange?: (value: number) => void;
  onApply: () => void;
  /** Applies the hollowing and opens the Lid tool on the box: offered with the top open. */
  onMakeLid?: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  // Each hint says how thick the floor gets with its holes on, beside what else is on.
  const gridFloorWith = (holes: { magnets?: boolean; screws?: boolean }) => Math.round(shellGridFloor({ magnets: gridMagnets, magnet: gridMagnet, screws: gridScrews, ...holes }) * 100) / 100;
  const gridMagnetValues = magnetHoleHintValues(shellGridMagnetHole(gridMagnet));
  const gridMagnetFloor = gridFloorWith({ magnets: true });
  const gridMagnetsHint = t("shell.gridMagnetsHint", { ...gridMagnetValues, floor: gridMagnetFloor, under: Math.round((gridMagnetFloor - GRIDFINITY_BASEPLATE_HEIGHT - gridMagnetValues.depth) * 100) / 100 });
  const gridScrewsHint = t("shell.gridScrewsHint", { floor: gridFloorWith({ screws: true }) });
  const [pocketPart, setPocketPart] = useState<string | null>(null);
  // Without a pocket the filling goes too; without anything else the dividers' settings are none.
  const removePockets = (left: ShellPocket[]) => {
    if (!dividers) return;
    const { pockets: _pockets, pocketFill, ...rest } = dividers;
    const next = left.length > 0 ? { ...rest, pockets: left, ...(pocketFill ? { pocketFill } : {}) } : rest;
    onDividersChange(next.manual || next.x + next.z > 0 || (next.scoops?.length ?? 0) > 0 || left.length > 0 ? next : null);
  };
  const openSides = shellOpenSides(openings);
  const clearanceSides = shellClearanceSides(openings);
  const printerPlay = usePrinterPlay();
  // Where the plates come in: from an open side every ledge keeps its width, so the count does not depend on it (#2188).
  const shelfEntry = shellShelfEntry(openSides) ?? "top";
  // A box open at one upright side, with the top open as well or closed: its loose tray closes that side and is a drawer
  // (Discussions #2221, #2256). Closed at the top, it slides in at that side under the top.
  const drawerOffered = !outward && !stackOffered && shellDrawerOffered(openSides);
  // Under a shelf ledge dividers end at its top; in a stackable box they end where the foot of the box above ends (#2738).
  // Both apply independently to the cavity height, matching cadShellGrid.ts (min of shelfTop and top - stackRoom).
  const shelfCap = shelf > 0 ? Math.min(dividerFullHeight, shelfHeight) : dividerFullHeight;
  const stackCap = stack > 0 ? Math.max(MIN_SHELL_DIVIDER_HEIGHT, dividerFullHeight - shellStackRoom(stack)) : dividerFullHeight;
  const dividerCap = Math.min(shelfCap, stackCap);
  const cappedByStack = stack > 0 && stackCap < shelfCap;
  const cappedByShelf = shelf > 0 && !cappedByStack;
  const roofed = drawerOffered && !openSides.includes("top");
  // Without dividers the insert is a plain tray to lift out (Discussion #2193); Dividers then gives it compartments. It is
  // offered with the dividers, and by itself for a box open at one side as well as the top, where it is a drawer.
  // Only a box with the top as its one open side has dividers: a drawer's tray is not told to switch them on.
  const trayText = roofed ? t("shell.trayRoofHint") : stackOffered ? `${t("shell.trayHint")} ${t("shell.trayDividersHint")}` : t("shell.trayHint");
  const trayFields = gridCells === 0 && !(dividers && (dividers.manual === true || dividers.x + dividers.z > 0)) ? (<>
      <label className="edge-modifier-field offset-copy shell-insert">
        <input
          type="checkbox"
          checked={dividers?.insert === true}
          disabled={busy}
          data-testid="shell-tray"
          // Switched off, scoops and shaped pockets in a box without dividers stay as they are.
          onChange={(event) => onDividersChange(event.target.checked
            ? { ...(dividers ?? { x: 0, z: 0 }), insert: true }
            : dividers?.scoops?.length || dividers?.pockets?.length ? { ...dividers, insert: undefined } : null)}
        />
        <span {...settingHintProps(t("shell.tray"), trayText)}>{t("shell.tray")}</span>
      </label>
      {dividers?.insert ? (<>
        <EdgeModifierSlider
          label={t("shell.insertPlay")}
          hint={t("shell.insertPlayHint")}
          picture="clearance"
          value={dividers.insertPlay ?? SHELL_INSERT_PLAY}
          min={MIN_SHELL_INSERT_PLAY}
          max={MAX_SHELL_INSERT_PLAY}
          step={0.05}
          workspace={workspace}
          length
          disabled={busy}
          onChange={(value) => onDividersChange({ ...dividers, insertPlay: value })}
        />
        {trayFullHeight > MIN_SHELL_TRAY_HEIGHT ? (
          <EdgeModifierSlider
            label={t("shell.trayHeight")}
            value={Math.min(dividers.height ?? trayFullHeight, trayFullHeight)}
            min={MIN_SHELL_TRAY_HEIGHT}
            max={trayFullHeight}
            step={DIVIDER_HEIGHT_STEP}
            workspace={workspace}
            length
            disabled={busy}
            // Up at the full height it is the full height again, so the tray follows the box when the box changes.
            onChange={(value) => {
              const { height: _height, ...rest } = dividers;
              onDividersChange(isFullHeight(value, trayFullHeight, MIN_SHELL_TRAY_HEIGHT) ? rest : { ...rest, height: value });
            }}
          />
        ) : null}
        <span className="shell-openings-summary">{trayText}</span>
        {shelf > 0 ? <span className="shell-openings-summary">{t("shell.trayOnShelfHint")}</span> : null}
        {/* In a box open at one side as well the tray is a drawer, with a knob to pull it out by (Discussion #2221). */}
        {shellDrawerOffered(openSides) ? (() => {
          // The knob is no larger than the tray's wall is high; the slider ends there.
          // On a front of its own it sits on that, which goes up to the box's top.
          const tall = dividers.insertFront
            ? trayFullHeight + (openSides.includes("top") ? SHELL_INSERT_LID_ROOM : thickness + SHELL_INSERT_ROOF_ROOM)
            : Math.min(dividers.height ?? trayFullHeight, trayFullHeight);
          const largest = shellInsertKnobSize(MAX_SHELL_INSERT_KNOB_SIZE, tall);
          const choice = { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" };
          // The rails, and what they leave room for (Discussion #2953). The drawer moves across the way it comes out.
          const between = shellDrawerMouth(openSides, insideWidth, insideDepth, turned);
          const seatNow = shellRailSeat(dividers.insertRails);
          const railRoom = (kind: ShellRailKind) => {
            const full = trayFullHeight + seatNow;
            return shellRailMaxSize(kind, Math.min(full, dividers.height !== undefined ? shellRailSeat(kind) + dividers.height : full), between);
          };
          const largestRail = dividers.insertRails ? railRoom(dividers.insertRails) : 0;
          const railSize = dividers.insertRailSize ?? SHELL_RAIL_SIZE;
          return (<>
            {shelf > 0 ? null : (<>
              <span {...settingHintProps(t("shell.trayRails"), t("shell.trayRailsHint"))}>{t("shell.trayRails")}</span>
              <div className="shell-opening-options shell-tray-rails" role="group" aria-label={t("shell.trayRails")} data-testid="shell-tray-rails" style={choice}>
                {([null, ...SHELL_RAIL_KINDS] as const).map((kind) => {
                  const pressed = (dividers.insertRails ?? null) === kind;
                  return (
                    <button
                      key={kind ?? "none"}
                      type="button"
                      aria-pressed={pressed}
                      className={pressed ? "active" : ""}
                      disabled={busy}
                      onClick={() => {
                        // In a small box the rails start as large as there is room for.
                        const room = kind ? railRoom(kind) : 0;
                        const { insertRailSize: _size, ...rest } = dividers;
                        onDividersChange({ ...rest, insertRails: kind ?? undefined, ...(kind && room > 0 && room < SHELL_RAIL_SIZE ? { insertRailSize: room } : {}) });
                      }}
                    >
                      {t(`shell.trayRails.${kind ?? "none"}`)}
                    </button>
                  );
                })}
              </div>
              {/* Rails too large for the box can still be made smaller, down to the smallest there are. */}
              {dividers.insertRails && largestRail >= MIN_SHELL_RAIL_SIZE && (largestRail > MIN_SHELL_RAIL_SIZE || railSize > largestRail) ? (
                <EdgeModifierSlider
                  label={t("shell.trayRailSize")}
                  value={railSize}
                  min={MIN_SHELL_RAIL_SIZE}
                  max={Math.max(largestRail, railSize)}
                  step={0.1}
                  workspace={workspace}
                  length
                  disabled={busy}
                  onChange={(value) => onDividersChange({ ...dividers, insertRailSize: value })}
                />
              ) : null}
              <span className="shell-openings-summary">{t(dividers.insertRails && largestRail < railSize ? "shell.errorRailsNoRoom" : "shell.trayRailsHint")}</span>
            </>)}
            <span {...settingHintProps(t("shell.trayFront"), t("shell.trayFrontHint"))}>{t("shell.trayFront")}</span>
            <div className="shell-opening-options shell-tray-front" role="group" aria-label={t("shell.trayFront")} data-testid="shell-tray-front">
              {([null, ...SHELL_INSERT_FRONT_KINDS] as const).map((kind) => {
                const pressed = (dividers.insertFront ?? null) === kind;
                return (
                  <button key={kind ?? "none"} type="button" aria-pressed={pressed} className={pressed ? "active" : ""} disabled={busy} onClick={() => onDividersChange({ ...dividers, insertFront: kind ?? undefined })}>
                    {t(`shell.trayFront.${kind ?? "none"}`)}
                  </button>
                );
              })}
            </div>
            <span className="shell-openings-summary">{t("shell.trayFrontHint")}</span>
            <span {...settingHintProps(t("shell.trayKnob"), `${t("shell.trayKnobHint")} ${t("shell.trayKnobMoreHint")}`)}>{t("shell.trayKnob")}</span>
            {/* Three choices to a row, where the other rows of this window have two. */}
            <div className="shell-opening-options shell-tray-knob" role="group" aria-label={t("shell.trayKnob")} data-testid="shell-tray-knob" style={choice}>
              {([null, ...SHELL_INSERT_KNOB_KINDS] as const).map((kind) => {
                const pressed = (dividers.insertKnob ?? null) === kind;
                return (
                  <button key={kind ?? "none"} type="button" aria-pressed={pressed} className={pressed ? "active" : ""} disabled={busy} onClick={() => onDividersChange({ ...dividers, insertKnob: kind ?? undefined })}>
                    {t(`shell.trayKnob.${kind ?? "none"}`)}
                  </button>
                );
              })}
            </div>
            {dividers.insertKnob && largest > MIN_SHELL_INSERT_KNOB_SIZE ? (
              <EdgeModifierSlider
                label={t("shell.trayKnobSize")}
                value={Math.min(dividers.insertKnobSize ?? SHELL_INSERT_KNOB_SIZE, largest)}
                min={MIN_SHELL_INSERT_KNOB_SIZE}
                max={largest}
                step={0.5}
                workspace={workspace}
                length
                disabled={busy}
                onChange={(value) => onDividersChange({ ...dividers, insertKnobSize: value })}
              />
            ) : null}
            <span className="shell-openings-summary">{t(dividers.insertKnob && largest <= 0 ? "shell.trayKnobNoRoomHint" : "shell.trayKnobHint")} {t("shell.trayKnobMoreHint")}</span>
          </>);
        })() : <span className="shell-openings-summary">{t("shell.trayDrawerHint")}</span>}
      </>) : null}
    </>) : null;
  // The box extras are folded away until one of them is in use, or until they were unfolded by hand once: that is kept for
  // the next body. Switching one on (or opening a box that has some) unfolds them; switching the last one off leaves them
  // open, so nothing closes under the pointer.
  const extrasOffered = drawerOffered || stackOffered || shelfOffered;
  const extrasUsed = gridCells > 0 || stack > 0 || shelf > 0 || dividers !== null;
  // Folded away, the heading names what is inside. With the wall outward a line says why there is nothing to unfold.
  const extrasInside = [
    ...(stackOffered ? [t("shell.dividers"), t("shell.stack"), t("shell.grid")] : []),
    ...(shelfOffered ? [t("shell.shelf")] : []),
    ...(drawerOffered ? [t("shell.tray")] : []),
  ].join(" · ");
  const extrasNeedInward = outward && (shellShelfEntry(openSides) !== null || shellDrawerOffered(openSides));
  const [extrasOpen, setExtrasOpen] = useState(() => extrasUsed || storedExtrasOpen());
  const [extrasWereUsed, setExtrasWereUsed] = useState(extrasUsed);
  if (extrasUsed !== extrasWereUsed) {
    setExtrasWereUsed(extrasUsed);
    if (extrasUsed) setExtrasOpen(true);
  }
  const title = t("shell.title");
  return (
    <MovableToolPanel className="edge-modifier-panel shell-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("shell.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="hollowing" />
          <button type="button" aria-label={t("shell.cancel")} disabled={cancelDisabled} onClick={onCancel}><X size={20} /></button>
        </div>
      </div>

      <div className="edge-modifier-target">
        <strong>{targetName}</strong>
        <span>{t(outward ? "shell.helpOutward" : "shell.help")}</span>
      </div>

      <EdgeFeatureHistory
        appliedFeatureCount={appliedFeatureCount}
        reversibleFeatureCount={reversibleFeatureCount}
        historyOptions={historyOptions}
        workspace={workspace}
        onRemoveFeature={onRemoveFeature}
        onEditFeature={onEditFeature}
      />

      <>
        {onOutwardChange ? (
          <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("offset.direction")} data-testid="shell-direction">
            <span {...settingHintProps(t("offset.direction"), t("shell.outwardHint"))}>{t("offset.direction")}</span>
            <div className="shell-opening-options">
              {[false, true].map((option) => (
                <button key={String(option)} type="button" role="radio" aria-checked={outward === option} className={outward === option ? "active" : ""} disabled={busy} onClick={() => (outward === option ? undefined : onOutwardChange(option))}>
                  {t(option ? "shell.direction.outward" : "shell.direction.inward")}
                </button>
              ))}
            </div>
            {outward ? <span className="shell-openings-summary">{t("shell.outwardHint")}</span> : null}
          </div>
        ) : null}

        <EdgeModifierSlider
          label={t("shell.wall")}
          hint={t(outward ? "shell.helpOutward" : "shell.help")}
          picture="wall-thickness"
          value={thickness}
          min={MIN_WALL}
          max={Math.max(MIN_WALL, maxThickness)}
          step={WALL_STEP}
          workspace={workspace}
          length
          disabled={busy}
          onChange={onThicknessChange}
        />

        {outward && onClearanceChange && clearanceSides.length > 0 ? (<>
          <EdgeModifierSlider
            label={t("cutOut.clearance")}
            hint={t("shell.clearanceHint", { sides: clearanceSides.map((side) => t(`shell.side.${side}`)).join(", ") })}
            picture="clearance"
            value={clearance}
            min={0}
            max={MAX_SHELL_CLEARANCE}
            step={CLEARANCE_STEP}
            workspace={workspace}
            length
            disabled={busy}
            onChange={onClearanceChange}
          />
          {fromPrinterPlay("shell.clearance", clearance, printerPlay) ? <span className="shell-openings-summary">{t("printerPlay.fromFitTest")}</span> : null}
          <span className="shell-openings-summary">{t("shell.clearanceHint", { sides: clearanceSides.map((side) => t(`shell.side.${side}`)).join(", ") })}</span>
        </>) : null}

        <div className="edge-modifier-field shell-openings" role="group" aria-label={t("shell.openings")}>
          <span {...settingHintProps(t("shell.openings"), openSides.length === 0 ? t("shell.sidesNone") : t("shell.sidesHint"), "shell-openings")}>{t("shell.openings")}</span>
          {/* Any set of sides; none at all seals the cavity. */}
          <div className="shell-opening-options shell-side-options">
            {SHELL_SIDES.map((side) => {
              const open = openSides.includes(side);
              return (
                <button
                  key={side}
                  type="button"
                  aria-pressed={open}
                  className={open ? "active" : ""}
                  disabled={busy}
                  onClick={() => onOpeningsChange(shellOpeningsFor(open ? openSides.filter((other) => other !== side) : [...openSides, side]))}
                >
                  {t(`shell.side.${side}`)}
                </button>
              );
            })}
          </div>
          {/* No side open, in one click: the cavity sealed inside (#658). */}
          <div className="shell-opening-options shell-closed-option">
            <button
              type="button"
              aria-pressed={openSides.length === 0}
              className={openSides.length === 0 ? "active" : ""}
              disabled={busy}
              onClick={() => onOpeningsChange(shellOpeningsFor([]))}
            >
              {t("shell.side.closed")}
            </button>
          </div>
          <span className="shell-openings-summary">{openSides.length === 0 ? t("shell.sidesNone") : t("shell.sidesHint")}</span>
        </div>

        {/* A floor thicker or thinner than the wall (Discussion #2466). */}
        {onFloorChange ? (
          <div className="edge-modifier-field shell-openings shell-floor" role="group" aria-label={t("shell.floor")} data-testid="shell-floor">
            <span {...settingHintProps(t("shell.floor"), t(floor !== null ? "shell.floorHint" : "shell.floorOffHint"))}>{t("shell.floor")}</span>
            <div className="shell-opening-options">
              <button
                type="button"
                aria-pressed={floor !== null}
                className={floor !== null ? "active" : ""}
                disabled={busy}
                onClick={() => onFloorChange(floor !== null ? null : Math.max(MIN_WALL, Math.min(Math.max(MIN_WALL, maxFloor), Number((thickness * 2).toFixed(1)))))}
              >
                {t("shell.floorOwn")}
              </button>
            </div>
            {floor !== null ? (
              <EdgeModifierSlider
                label={t("shell.floorThickness")}
                hint={t("shell.floorHint")}
                value={Math.min(floor, Math.max(MIN_WALL, maxFloor))}
                min={MIN_WALL}
                max={Math.max(MIN_WALL, maxFloor)}
                step={WALL_STEP}
                workspace={workspace}
                length
                disabled={busy}
                onChange={onFloorChange}
              />
            ) : null}
            <span className="shell-openings-summary">{floor !== null ? t("shell.floorHint") : t("shell.floorOffHint")}</span>
          </div>
        ) : null}
      </>

      {extrasOffered ? (
      <details className="edge-modifier-field shell-extras" data-testid="shell-extras" open={extrasOpen} onToggle={(event) => setExtrasOpen(event.currentTarget.open)}>
        <summary
          onClick={(event) => {
            // Only a click (or Enter and Space, which click too) is kept, not the unfolding by an extra switched on. Asked of
            // the section itself, which is still as it was before this click: the state lags behind a fast second click.
            const section = event.currentTarget.parentElement;
            const open = section instanceof HTMLDetailsElement ? section.open : extrasOpen;
            try {
              window.localStorage.setItem(EXTRAS_OPEN_KEY, String(!open));
            } catch {
              // Private windows may refuse storage; the section still opens and closes.
            }
          }}
        >
          {t("shell.extras")}
          {extrasOpen ? null : <span className="shell-openings-summary shell-extras-inside">{extrasInside}</span>}
        </summary>
        <span className="shell-openings-summary">{t("shell.extrasHint")}</span>
      {drawerOffered ? (
        <div className="edge-modifier-field shell-openings shell-dividers" role="group" aria-label={t("shell.tray")} data-testid="shell-drawer">
          {trayFields}
        </div>
      ) : null}

      {stackOffered ? (<>
        <div className="edge-modifier-field shell-openings shell-grid" role="group" aria-label={t("shell.grid")}>
          <span {...settingHintProps(t("shell.grid"), t(gridMax < 1 ? "shell.gridNoCell" : "shell.gridHint"))}>{t("shell.grid")}</span>
          <div className="shell-opening-options">
            <button
              type="button"
              aria-pressed={gridCells > 0}
              className={gridCells > 0 ? "active" : ""}
              disabled={busy || gridMax < 1}
              onClick={() => onGridChange(gridCells > 0 ? 0 : Math.max(1, gridMax), gridFit)}
            >
              {t("shell.grid")}
            </button>
          </div>
          {gridCells > 0 ? (<>
            <EdgeModifierSlider
              label={t("shell.gridCells")}
              hint={t("shell.gridHint")}
              value={Math.min(gridCells, Math.max(1, gridMax))}
              min={1}
              max={Math.max(1, gridMax)}
              step={1}
              workspace={workspace}
              decimals={0}
              disabled={busy}
              onChange={(value) => onGridChange(Math.round(value), gridFit)}
            />
            <EdgeModifierSlider
              label={t("shell.gridColumns")}
              hint={t("shell.gridSizeHint")}
              value={Math.max(1, gridColumns)}
              min={1}
              max={12}
              step={1}
              workspace={workspace}
              decimals={0}
              disabled={busy}
              onChange={(value) => onGridSize(Math.round(value), Math.max(1, gridRows))}
            />
            <EdgeModifierSlider
              label={t("shell.gridRows")}
              hint={t("shell.gridSizeHint")}
              value={Math.max(1, gridRows)}
              min={1}
              max={12}
              step={1}
              workspace={workspace}
              decimals={0}
              disabled={busy}
              onChange={(value) => onGridSize(Math.max(1, gridColumns), Math.round(value))}
            />
            <span className="shell-openings-summary">{t("shell.gridSizeHint")}</span>
            <label className="edge-modifier-field offset-copy">
              <input type="checkbox" checked={gridFit} disabled={busy} onChange={(event) => onGridChange(gridCells, event.target.checked)} />
              <span {...settingHintProps(t("shell.gridFit"), t("shell.gridFitHint"))}>{t("shell.gridFit")}</span>
            </label>
            <label className="edge-modifier-field offset-copy">
              <input type="checkbox" checked={gridMagnets} disabled={busy} data-testid="shell-grid-magnets" onChange={(event) => onGridMagnetsChange(event.target.checked)} />
              <span {...settingHintProps(t("shell.gridMagnets"), gridMagnetsHint)}>{t("shell.gridMagnets")}</span>
            </label>
            {gridMagnets ? <span className="shell-openings-summary">{gridMagnetsHint}</span> : null}
            {gridMagnets ? <ShellGridMagnetFields magnet={gridMagnet} busy={busy} workspace={workspace} onChange={onGridMagnetChange} /> : null}
            <label className="edge-modifier-field offset-copy">
              <input type="checkbox" checked={gridScrews} disabled={busy} data-testid="shell-grid-screws" onChange={(event) => onGridScrewsChange(event.target.checked)} />
              <span {...settingHintProps(t("shell.gridScrews"), gridScrewsHint)}>{t("shell.gridScrews")}</span>
            </label>
            {gridScrews ? <span className="shell-openings-summary">{gridScrewsHint}</span> : null}
          </>) : null}
          <span className="shell-openings-summary">{gridMax < 1 ? t("shell.gridNoCell") : t("shell.gridHint")}</span>
        </div>

        <div className="edge-modifier-field shell-openings shell-dividers" role="group" aria-label={t("shell.dividers")}>
          <span {...settingHintProps(t("shell.dividers"), t(gridCells > 0 ? "shell.dividersNoGrid" : "shell.dividersHint"))}>{t("shell.dividers")}</span>
          <div className="shell-opening-options">
            <button
              type="button"
              // Scoops alone, in a box without dividers, do not switch this on.
              aria-pressed={dividers !== null && gridCells === 0 && (dividers.manual === true || dividers.x + dividers.z > 0)}
              className={dividers !== null && gridCells === 0 && (dividers.manual === true || dividers.x + dividers.z > 0) ? "active" : ""}
              // The bins fill a Gridfinity floor's cells with 0.5 mm between them: no room for a divider anywhere.
              disabled={busy || gridCells > 0}
              // Switched off, the finger scoops and shaped pockets stay; switched on, they stay too.
              onClick={() => onDividersChange(dividers && (dividers.manual === true || dividers.x + dividers.z > 0)
                ? (dividers.scoops?.length || dividers.pockets?.length ? {
                  x: 0,
                  z: 0,
                  ...(dividers.scoops?.length ? { scoops: dividers.scoops, ...(dividers.scoopRadius ? { scoopRadius: dividers.scoopRadius } : {}) } : {}),
                  ...(dividers.pockets?.length ? { pockets: dividers.pockets, ...(dividers.pocketFill ? { pocketFill: dividers.pocketFill } : {}) } : {}),
                } : null)
                : { ...(dividers ?? {}), x: 1, z: 1 })}
            >
              {t("shell.dividers")}
            </button>
          </div>
          {dividers && gridCells === 0 && (dividers.manual === true || dividers.x + dividers.z > 0) ? (<>
            <div className="shell-opening-options shell-dividers-mode" role="group" aria-label={t("shell.dividersMode")}>
              <button type="button" aria-pressed={!dividers.manual} className={!dividers.manual ? "active" : ""} disabled={busy} data-testid="shell-dividers-even" onClick={() => onDividersChange({ ...dividers, manual: undefined, x: Math.max(dividers.x, dividers.x + dividers.z > 0 ? 0 : 1), z: dividers.z })}>
                {t("shell.dividersGrid")}
              </button>
              <button
                type="button"
                aria-pressed={dividers.manual === true}
                className={dividers.manual ? "active" : ""}
                disabled={busy}
                data-testid="shell-dividers-manual"
                // Set by hand for the first time, the even dividers become the walls to begin with; later the walls are kept.
                onClick={() => onDividersChange({ ...dividers, manual: true, walls: dividers.walls?.length ? dividers.walls : shellGridWalls(dividers.x, dividers.z, insideWidth, insideDepth) })}
              >
                {t("shell.dividersManual")}
              </button>
            </div>
            {dividers.manual ? (
              <ShellWallsEditor width={insideWidth} depth={insideDepth} walls={dividers.walls ?? []} scoops={dividers.scoops ?? []} thickness={dividers.thickness ?? SHELL_DIVIDER_THICKNESS} workspace={workspace} disabled={busy} onChange={(walls) => onDividersChange({ ...dividers, manual: true, walls })} />
            ) : (<>
            <EdgeModifierSlider
              label={t("shell.dividersAcross")}
              value={dividers.x}
              min={0}
              max={MAX_SHELL_DIVIDERS}
              step={1}
              workspace={workspace}
              decimals={0}
              disabled={busy}
              onChange={(value) => onDividersChange({ ...dividers, x: Math.round(value) })}
            />
            <EdgeModifierSlider
              label={t("shell.dividersAlong")}
              value={dividers.z}
              min={0}
              max={MAX_SHELL_DIVIDERS}
              step={1}
              workspace={workspace}
              decimals={0}
              disabled={busy}
              onChange={(value) => onDividersChange({ ...dividers, z: Math.round(value) })}
            />
            </>)}
            <EdgeModifierSlider
              label={t("prop.gridfinityDividerThickness")}
              value={dividers.thickness ?? SHELL_DIVIDER_THICKNESS}
              min={MIN_SHELL_DIVIDER_THICKNESS}
              max={MAX_SHELL_DIVIDER_THICKNESS}
              step={0.1}
              workspace={workspace}
              length
              disabled={busy}
              onChange={(value) => onDividersChange({ ...dividers, thickness: value })}
            />
            {dividerCap > MIN_SHELL_DIVIDER_HEIGHT ? (<>
              <EdgeModifierSlider
                label={t("prop.gridfinityDividerHeight")}
                hint={t("shell.dividerHeightHint")}
                value={Math.min(dividers.height ?? dividerCap, dividerCap)}
                min={MIN_SHELL_DIVIDER_HEIGHT}
                max={dividerCap}
                step={DIVIDER_HEIGHT_STEP}
                workspace={workspace}
                length
                disabled={busy}
                // Up at the full height it is the full height again, so it follows the box when the box changes.
                onChange={(value) => {
                  const { height: _height, ...rest } = dividers;
                  onDividersChange(isFullHeight(value, dividerCap, MIN_SHELL_DIVIDER_HEIGHT) ? rest : { ...rest, height: value });
                }}
              />
              {(() => {
                // Quick heights as a share of the full height (floor to rim), and the height set as a share of it.
                // Stored in mm like the Gridfinity compartments' divider height; "flush" is the full height, up to the rim.
                const height = Math.min(dividers.height ?? dividerCap, dividerCap);
                const flush = dividers.height === undefined || isFullHeight(height, dividerCap, MIN_SHELL_DIVIDER_HEIGHT);
                const percent = Math.round((height / dividerCap) * 100);
                const at = (share: number) => Math.max(MIN_SHELL_DIVIDER_HEIGHT, Math.round(dividerCap * share * 10) / 10);
                const { height: _height, ...rest } = dividers;
                return (<>
                  <div className="shell-opening-options shell-divider-quick" role="group" aria-label={t("shell.dividerHeightQuick")}>
                    {[0.25, 0.5, 0.75].map((share) => {
                      const value = at(share);
                      const pressed = !flush && Math.abs(height - value) < 0.05;
                      return (
                        <button key={share} type="button" aria-pressed={pressed} className={pressed ? "active" : ""} disabled={busy} onClick={() => onDividersChange({ ...rest, height: value })}>
                          {`${share * 100} %`}
                        </button>
                      );
                    })}
                    <button type="button" aria-pressed={flush} className={flush ? "active" : ""} disabled={busy} onClick={() => onDividersChange(rest)}>
                      {t("shell.dividerHeightFlush")}
                    </button>
                  </div>
                  <span className="shell-openings-summary">{flush ? t(cappedByShelf ? "shell.dividersUnderShelf" : cappedByStack ? "shell.dividerHeightStackHint" : "shell.dividerHeightFlushHint", { room: formatLengthWithUnit(dividerFullHeight - dividerCap, workspace) }) : t("shell.dividerHeightPercent", { height: formatLengthWithUnit(height, workspace), percent })}</span>
                </>);
              })()}
              <span className="shell-openings-summary">{t("shell.dividerHeightHint")}</span>
            </>) : null}
            {/* The dividers as a part of their own, to put in and take out: the box stays smooth inside. */}
            <label className="edge-modifier-field offset-copy shell-insert">
              <input type="checkbox" checked={dividers.insert === true} disabled={busy} data-testid="shell-insert" onChange={(event) => onDividersChange({ ...dividers, insert: event.target.checked || undefined })} />
              <span {...settingHintProps(t("shell.insert"), t("shell.insertHint"))}>{t("shell.insert")}</span>
            </label>
            {dividers.insert ? (<>
              <EdgeModifierSlider
                label={t("shell.insertPlay")}
                hint={t("shell.insertPlayHint")}
                picture="clearance"
                value={dividers.insertPlay ?? SHELL_INSERT_PLAY}
                min={MIN_SHELL_INSERT_PLAY}
                max={MAX_SHELL_INSERT_PLAY}
                step={0.05}
                workspace={workspace}
                length
                disabled={busy}
                onChange={(value) => onDividersChange({ ...dividers, insertPlay: value })}
              />
              <span className="shell-openings-summary">{t("shell.insertHint")}</span>
            </>) : null}
          </>) : null}
          {trayFields}
          <span className="shell-openings-summary">{t(gridCells > 0 ? "shell.dividersNoGrid" : "shell.dividersHint")}</span>
          {gridCells === 0 ? <span className="shell-openings-summary">{t("shell.onBoxHint")}</span> : null}
        </div>

        {/* Scoops and shaped pockets are part of the box: not with the dividers as a loose insert. */}
        {gridCells === 0 && !dividers?.insert ? (
          <div className="edge-modifier-field shell-openings shell-scoops" role="group" aria-label={t("shell.scoops")} data-testid="shell-scoops">
            <span {...settingHintProps(t("shell.scoops"), t("shell.scoopsHint"))}>{t("shell.scoops")}</span>
            <ShellScoopsEditor
              workspace={workspace}
              width={insideWidth}
              depth={insideDepth}
              across={dividers && !dividers.manual ? dividers.x : 0}
              along={dividers && !dividers.manual ? dividers.z : 0}
              walls={dividers?.manual ? dividers.walls ?? [] : null}
              scoops={dividers?.scoops ?? []}
              thickness={dividers?.thickness ?? SHELL_DIVIDER_THICKNESS}
              disabled={busy}
              onChange={(scoops) => {
                const { scoops: _scoops, ...rest } = dividers ?? { x: 0, z: 0 };
                const next = scoops.length > 0 ? { ...rest, scoops } : rest;
                onDividersChange(next.manual || next.x + next.z > 0 || scoops.length > 0 || (next.pockets?.length ?? 0) > 0 ? next : null);
              }}
            />
            {dividers?.scoops?.length ? (
              <EdgeModifierSlider
                label={t("shell.scoopRadius")}
                hint={t("shell.scoopsHint")}
                value={dividers.scoopRadius ?? SHELL_SCOOP_RADIUS}
                min={MIN_SHELL_SCOOP_RADIUS}
                max={MAX_SHELL_SCOOP_RADIUS}
                step={0.5}
                workspace={workspace}
                length
                disabled={busy}
                onChange={(value) => onDividersChange({ ...dividers, scoopRadius: value })}
              />
            ) : null}
            <span className="shell-openings-summary">{t("shell.scoopsHint")}</span>
          </div>
        ) : null}

        {gridCells === 0 && onAddPocket && !dividers?.insert ? (
          <div className="edge-modifier-field shell-openings shell-pockets" role="group" aria-label={t("shell.pockets")} data-testid="shell-pockets">
            <span {...settingHintProps(t("shell.pockets"), t(pocketParts.length > 0 ? "shell.pocketsHint" : "shell.pocketsNoPart"))}>{t("shell.pockets")}</span>
            {pocketParts.length > 0 ? (() => {
              const selectedPocketPart = pocketParts.some((part) => part.id === pocketPart) ? pocketPart! : pocketParts[0].id;
              return (
              <div className="shell-pocket-add">
                <select aria-label={t("shell.pocketPart")} value={selectedPocketPart} disabled={busy} data-testid="shell-pocket-part" onChange={(event) => setPocketPart(event.target.value)}>
                  {pocketParts.map((part) => <option key={part.id} value={part.id}>{part.name}</option>)}
                </select>
                <div className="shell-walls-actions">
                  <button type="button" disabled={busy || (dividers?.pockets?.length ?? 0) >= MAX_SHELL_POCKETS} title={(dividers?.pockets?.length ?? 0) >= MAX_SHELL_POCKETS ? t("status.shellPocketFull", { count: MAX_SHELL_POCKETS }) : undefined} data-testid="shell-pocket-add" onClick={() => onAddPocket(selectedPocketPart)}>
                    {t("shell.pocketMake")}
                  </button>
                </div>
              </div>
              );
            })() : null}
            {dividers?.pockets?.length ? (<>
              <span className="shell-openings-summary">{t("shell.pocketsCount", { count: dividers.pockets.length, max: MAX_SHELL_POCKETS })}</span>
              <EdgeModifierSlider
                label={t("shell.pocketFill")}
                hint={t("shell.pocketFillHint")}
                value={Math.min(dividers.pocketFill ?? shelfCap, shelfCap)}
                min={1}
                max={Math.max(1, shelfCap)}
                step={0.5}
                workspace={workspace}
                length
                disabled={busy}
                onChange={(value) => {
                  const { pocketFill: _fill, ...rest } = dividers;
                  onDividersChange(value >= shelfCap - 1e-6 ? rest : { ...rest, pocketFill: value });
                }}
              />
              {/* Translated in every language and never shown (Antigravity, round 31). */}
              <span className="shell-openings-summary">{t("shell.pocketFillHint")}</span>
              <EdgeModifierSlider
                label={t("shell.pocketDepth")}
                value={Math.min(dividers.pockets[dividers.pockets.length - 1].depth, Math.max(1, shelfCap))}
                min={0.5}
                max={Math.max(1, shelfCap)}
                step={0.5}
                workspace={workspace}
                length
                disabled={busy}
                onChange={(value) => onDividersChange({ ...dividers, pockets: dividers.pockets!.map((pocket, index) => (index === dividers.pockets!.length - 1 ? { ...pocket, depth: value } : pocket)) })}
              />
              <div className="shell-walls-actions">
                <button type="button" disabled={busy} data-testid="shell-pocket-remove-last" onClick={() => removePockets(dividers.pockets!.slice(0, -1))}>{t("shell.pocketRemoveLast")}</button>
                <button type="button" disabled={busy} data-testid="shell-pocket-remove-all" onClick={() => removePockets([])}>{t("shell.pocketRemoveAll")}</button>
              </div>
            </>) : null}
            <span className="shell-openings-summary">{t(pocketParts.length > 0 ? "shell.pocketsHint" : "shell.pocketsNoPart")}</span>
          </div>
        ) : null}
      </>) : null}

      {stackOffered ? (
        <div className="edge-modifier-field shell-openings shell-stack" role="group" aria-label={t("shell.stack")}>
          <span {...settingHintProps(t("shell.stack"), t("shell.stackHint"))}>{t("shell.stack")}</span>
          <div className="shell-opening-options">
            <button
              type="button"
              aria-pressed={stack > 0}
              className={stack > 0 ? "active" : ""}
              disabled={busy}
              onClick={() => onStackChange(stack > 0 ? 0 : DEFAULT_SHELL_STACK_HEIGHT)}
            >
              {t("shell.stack")}
            </button>
          </div>
          {stack > 0 ? (
            <EdgeModifierSlider
              label={t("shell.stackHeight")}
              value={stack}
              min={SHELL_STACK_MIN_HEIGHT}
              max={SHELL_STACK_MAX_HEIGHT}
              step={WALL_STEP}
              workspace={workspace}
              length
              disabled={busy}
              onChange={onStackChange}
            />
          ) : null}
          {stack > 0 && onStackFootChange ? (<>
            {/* The foot hollow: the floor on the plate, less filament; a Gridfinity floor needs it solid. */}
            <label className="edge-modifier-field offset-copy">
              <input
                type="checkbox"
                checked={stackFoot?.hollow === true && gridCells === 0}
                disabled={busy || gridCells > 0}
                onChange={(event) => onStackFootChange({ ...(stackFoot ?? {}), hollow: event.target.checked })}
              />
              <span {...settingHintProps(t("shell.stackHollow"), t(gridCells > 0 ? "shell.stackHollowGrid" : "shell.stackHollowHint"))}>{t("shell.stackHollow")}</span>
            </label>
            <span className="shell-openings-summary">{t(gridCells > 0 ? "shell.stackHollowGrid" : "shell.stackHollowHint")}</span>
            {/* A grip at the front of the bottom, to lift the box off the one below. */}
            <label className="edge-modifier-field offset-copy">
              <input
                type="checkbox"
                checked={(stackFoot?.grip ?? 0) > 0}
                disabled={busy}
                onChange={(event) => onStackFootChange({ ...(stackFoot ?? {}), grip: event.target.checked ? DEFAULT_SHELL_STACK_GRIP : 0, gripDepth: stackFoot?.gripDepth ?? DEFAULT_SHELL_STACK_GRIP_DEPTH })}
              />
              <span {...settingHintProps(t("shell.stackGrip"), t("shell.stackGripHint"))}>{t("shell.stackGrip")}</span>
            </label>
            {(stackFoot?.grip ?? 0) > 0 ? (<>
              <EdgeModifierSlider
                label={t("shell.stackGripWidth")}
                value={stackFoot?.grip ?? DEFAULT_SHELL_STACK_GRIP}
                min={SHELL_STACK_GRIP_MIN}
                max={SHELL_STACK_GRIP_MAX}
                step={1}
                workspace={workspace}
                length
                disabled={busy}
                onChange={(value) => onStackFootChange({ ...(stackFoot ?? {}), grip: value })}
              />
              <EdgeModifierSlider
                label={t("shell.stackGripDepth")}
                value={stackFoot?.gripDepth ?? DEFAULT_SHELL_STACK_GRIP_DEPTH}
                min={SHELL_STACK_GRIP_DEPTH_MIN}
                max={SHELL_STACK_GRIP_DEPTH_MAX}
                step={0.5}
                workspace={workspace}
                length
                disabled={busy}
                onChange={(value) => onStackFootChange({ ...(stackFoot ?? {}), gripDepth: value })}
              />
              <EdgeModifierSlider
                label={t("shell.stackGripHeight")}
                value={stackFoot?.gripHeight ?? stack + (stackFoot?.gripDepth ?? DEFAULT_SHELL_STACK_GRIP_DEPTH) + 1}
                min={SHELL_STACK_GRIP_HEIGHT_MIN}
                max={SHELL_STACK_GRIP_HEIGHT_MAX}
                step={0.5}
                workspace={workspace}
                length
                disabled={busy}
                onChange={(value) => onStackFootChange({ ...(stackFoot ?? {}), gripHeight: value })}
              />
              {/* Where it sits up the side: 0 % at the bottom (to lift the box off the one below), 100 % just under the rim. */}
              <EdgeModifierSlider
                label={t("shell.stackGripAt")}
                hint={t("shell.stackGripAtHint")}
                value={stackFoot?.gripAt ?? 0}
                min={0}
                max={SHELL_STACK_GRIP_AT_MAX}
                step={5}
                unit="%"
                decimals={0}
                workspace={workspace}
                disabled={busy}
                onChange={(value) => onStackFootChange({ ...(stackFoot ?? {}), gripAt: value })}
              />
              <span className="shell-openings-summary">{t("shell.stackGripAtHint")}</span>
              {/* The sides it goes on, one or several; at least one stays. */}
              <div className="edge-modifier-field shell-openings" role="group" aria-label={t("shell.stackGripSides")}>
                <span {...settingHintProps(t("shell.stackGripSides"), t("shell.stackGripHint"))}>{t("shell.stackGripSides")}</span>
                <div className="shell-opening-options">
                  {SHELL_STACK_GRIP_SIDES.map((side) => {
                    const sides = stackFoot?.gripSides?.length ? stackFoot.gripSides : ["front"];
                    const on = sides.includes(side);
                    return (
                      <button
                        key={side}
                        type="button"
                        aria-pressed={on}
                        className={on ? "active" : ""}
                        disabled={busy || (on && sides.length === 1)}
                        onClick={() => onStackFootChange({ ...(stackFoot ?? {}), gripSides: SHELL_STACK_GRIP_SIDES.filter((candidate) => candidate === side ? !on : sides.includes(candidate)) })}
                      >
                        {t(`shell.side.${side}`)}
                      </button>
                    );
                  })}
                </div>
              </div>
              <span className="shell-openings-summary">{t("shell.stackGripHint")}</span>
            </>) : null}
          </>) : null}
          {stack > 0 && onStackLid ? (
            <div className="shell-opening-options">
              <button type="button" disabled={busy} onClick={onStackLid}>{t("shell.stackLid")}</button>
            </div>
          ) : null}
          {stack > 0 && onStackLid ? <span className="shell-openings-summary">{t("shell.stackLidHint")}</span> : null}
          <span className="shell-openings-summary">{thickness < SHELL_STACK_MIN_WALL && stack > 0 ? t("shell.stackWallThin", { min: formatLengthWithUnit(SHELL_STACK_MIN_WALL, workspace) }) : t("shell.stackHint")}</span>
        </div>
      ) : null}

      {shelfOffered ? (
        <div className="edge-modifier-field shell-openings shell-shelf" role="group" aria-label={t("shell.shelf")}>
          <span {...settingHintProps(t("shell.shelf"), t(shelfEntry === "side" ? "shell.shelfSideHint" : "shell.shelfHint"))}>{t("shell.shelf")}</span>
          <div className="shell-opening-options">
            <button
              type="button"
              aria-pressed={shelf > 0}
              className={shelf > 0 ? "active" : ""}
              disabled={busy}
              onClick={() => onShelfChange(shelf > 0 ? 0 : DEFAULT_SHELL_SHELF_WIDTH)}
            >
              {t("shell.shelf")}
            </button>
          </div>
          {shelf > 0 ? (
            <>
              <EdgeModifierSlider
                label={t("shell.shelfWidth")}
                value={shelf}
                min={SHELL_SHELF_MIN_WIDTH}
                max={SHELL_SHELF_MAX_WIDTH}
                step={WALL_STEP}
                workspace={workspace}
                length
                disabled={busy}
                onChange={onShelfChange}
              />
              <EdgeModifierSlider
                label={t("shell.shelfHeight")}
                hint={t(shelfEntry === "side" ? "shell.shelfSideHint" : "shell.shelfHint")}
                value={shelfHeight}
                min={SHELL_SHELF_MIN_HEIGHT}
                max={SHELL_SHELF_MAX_HEIGHT}
                step={WALL_STEP}
                workspace={workspace}
                length
                disabled={busy}
                onChange={onShelfHeightChange}
              />
              {onShelfCountChange ? (
                <EdgeModifierSlider
                  label={t("shell.shelfCount")}
                  hint={shelfEntry === "side"
                    ? t("shell.shelfCountSideHint")
                    : shellShelfMaxCount(shelf, shelfEntry) < 2
                    ? t("shell.shelfCountNarrowHint", { width: formatLengthWithUnit(SHELL_SHELF_MIN_WIDTH + SHELL_SHELF_STEP, workspace) })
                    : t("shell.shelfCountHint", { step: formatLengthWithUnit(SHELL_SHELF_STEP, workspace) })}
                  value={clampShellShelfCount(shelfCount, shelf, shelfEntry)}
                  min={1}
                  max={Math.max(2, shellShelfMaxCount(shelf, shelfEntry))}
                  step={1}
                  workspace={workspace}
                  decimals={0}
                  disabled={busy || shellShelfMaxCount(shelf, shelfEntry) < 2}
                  onChange={(value) => onShelfCountChange(clampShellShelfCount(value, shelf, shelfEntry))}
                />
              ) : null}
              {onShelfSpacingChange && clampShellShelfCount(shelfCount, shelf, shelfEntry) > 1 ? (
                <EdgeModifierSlider
                  label={t("shell.shelfSpacing")}
                  value={shelfSpacing}
                  min={SHELL_SHELF_MIN_SPACING}
                  max={SHELL_SHELF_MAX_SPACING}
                  step={WALL_STEP}
                  workspace={workspace}
                  length
                  disabled={busy}
                  onChange={onShelfSpacingChange}
                />
              ) : null}
              {onShelfSlopeChange ? (
                <div className="shell-opening-options">
                  <button
                    type="button"
                    aria-pressed={shelfSlope}
                    className={shelfSlope ? "active" : ""}
                    disabled={busy}
                    data-testid="shell-shelf-slope"
                    {...settingHintProps(t("shell.shelfSlope"), shelfSlope ? t("shell.shelfSlopeOnHint", { drop: formatLengthWithUnit(shellShelfDrop(shelf, true), workspace) }) : t("shell.shelfSlopeHint"))}
                    onClick={() => onShelfSlopeChange(!shelfSlope)}
                  >
                    {t("shell.shelfSlope")}
                  </button>
                </div>
              ) : null}
            </>
          ) : null}
          <span className="shell-openings-summary">{t(shelfEntry === "side" ? "shell.shelfSideHint" : "shell.shelfHint")}</span>
          {shelf > 0 && onShelfCountChange ? (
            <span className="shell-openings-summary" data-testid="shell-shelf-count-hint">{shelfEntry === "side"
              ? t("shell.shelfCountSideHint")
              : shellShelfMaxCount(shelf, shelfEntry) < 2
              ? t("shell.shelfCountNarrowHint", { width: formatLengthWithUnit(SHELL_SHELF_MIN_WIDTH + SHELL_SHELF_STEP, workspace) })
              : t("shell.shelfCountHint", { step: formatLengthWithUnit(SHELL_SHELF_STEP, workspace) })}</span>
          ) : null}
          {shelf > 0 && onShelfSlopeChange ? (
            <span className="shell-openings-summary">{shelfSlope ? t("shell.shelfSlopeOnHint", { drop: formatLengthWithUnit(shellShelfDrop(shelf, true), workspace) }) : t("shell.shelfSlopeHint")}</span>
          ) : null}
        </div>
      ) : null}

      </details>
      ) : extrasNeedInward ? (
        <div className="edge-modifier-field shell-extras-inward" data-testid="shell-extras-inward-only">
          <span>{t("shell.extras")}</span>
          <span className="shell-openings-summary">{t("shell.extrasInwardOnly", { direction: t("shell.direction.inward") })}</span>
        </div>
      ) : null}

      {onOpenWallChange ? (
        <div className="edge-modifier-field shell-openings shell-open-wall" role="group" aria-label={t("shell.openWall")}>
          <span {...settingHintProps(t("shell.openWall"), openWall ? `${t("shell.openWallOnHint")} ${t("shell.openWallFloorHint")}` : t("shell.openWallHint"))}>{t("shell.openWall")}</span>
          <div className="shell-opening-options">
            <button
              type="button"
              aria-pressed={openWall !== null}
              className={openWall ? "active" : ""}
              disabled={busy}
              data-testid="shell-open-wall"
              onClick={() => onOpenWallChange(openWall ? null : { ...DEFAULT_SHELL_OPEN_WALL })}
            >
              {t("shell.openWallVoronoi")}
            </button>
          </div>
          {openWall ? (
            <>
              <EdgeModifierSlider
                label={t("shell.openWallCell")}
                value={openWall.cell}
                min={SHELL_OPEN_WALL_MIN_CELL}
                max={SHELL_OPEN_WALL_MAX_CELL}
                step={0.5}
                workspace={workspace}
                length
                disabled={busy}
                onChange={(value) => onOpenWallChange({ ...openWall, cell: value, web: Math.min(openWall.web, value * 0.6) })}
              />
              <EdgeModifierSlider
                label={t("shell.openWallWeb")}
                value={openWall.web}
                min={SHELL_OPEN_WALL_MIN_WEB}
                max={Math.max(SHELL_OPEN_WALL_MIN_WEB + WALL_STEP, Math.min(SHELL_OPEN_WALL_MAX_WEB, openWall.cell * 0.6))}
                step={WALL_STEP}
                workspace={workspace}
                length
                disabled={busy}
                onChange={(value) => onOpenWallChange({ ...openWall, web: value })}
              />
              <div className="shell-opening-options">
                <button
                  type="button"
                  disabled={busy}
                  data-testid="shell-open-wall-shuffle"
                  onClick={() => onOpenWallChange({ ...openWall, seed: (openWall.seed % SHELL_OPEN_WALL_MAX_SEED) + 1 })}
                >
                  {t("shell.openWallShuffle")}
                </button>
              </div>
              <label className="edge-modifier-field offset-copy">
                <input
                  type="checkbox"
                  checked={openWall.supportFree === true}
                  disabled={busy}
                  data-testid="shell-open-wall-support-free"
                  onChange={(event) => onOpenWallChange({ ...openWall, supportFree: event.target.checked || undefined })}
                />
                <span {...settingHintProps(t("shell.openWallSupportFree"), t("shell.openWallSupportFreeHint"))}>{t("shell.openWallSupportFree")}</span>
              </label>
              {openWall.supportFree ? <span className="shell-openings-summary">{t("shell.openWallSupportFreeHint")}</span> : null}
            </>
          ) : null}
          <span className="shell-openings-summary">{openWall ? `${t("shell.openWallOnHint")} ${t("shell.openWallFloorHint")} ${t("shell.openWallExcludesHint")}` : t("shell.openWallHint")}</span>
        </div>
      ) : null}

      <details className="edge-modifier-field">
          <summary>{t(outward ? "offset.edges" : "shell.edges")}</summary>
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t(outward ? "offset.edges" : "shell.edges")}>
          <span {...settingHintProps(t(outward ? "offset.edges" : "shell.edges"), t(outward ? "shell.outwardEdgesHint" : "shell.edgesHint"))}>{t(outward ? "offset.edges" : "shell.edges")}</span>
          <div className="shell-opening-options">
            {SHELL_EDGES.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={edges === option}
                className={edges === option ? "active" : ""}
                disabled={busy}
                onClick={() => onEdgesChange(option)}
              >
                {t(`shell.edges.${option}`)}
              </button>
            ))}
          </div>
          <span className="shell-openings-summary">{t(outward ? "shell.outwardEdgesHint" : "shell.edgesHint")}</span>
        </div>
      </details>

      {outward && onKeepOriginalChange ? (
        <label className="edge-modifier-field offset-copy">
          <input type="checkbox" checked={keepOriginal} disabled={busy} onChange={(event) => onKeepOriginalChange(event.target.checked)} />
          <span>{t("shell.keepOriginal")}</span>
        </label>
      ) : null}

      {/* The usual next step for a box: straight on to its lid, the hollowing kept on the way. Above the message, which stands right before the buttons' row (#1869). */}
      {onMakeLid && openSides.includes("top") ? (
        <div className="tool-next-step">
          <button type="button" className="secondary" data-testid="shell-then-lid" disabled={busy || Boolean(error)} onClick={onMakeLid}>
            {t("shell.thenLid")}
          </button>
        </div>
      ) : null}
      {error ? <div className="edge-modifier-error" role="alert">{shellErrorMessage(error, roundedEdgesHint)} <NoticeHelpLink message={shellErrorMessage(error, roundedEdgesHint)} /></div> : busy ? <span className="shell-openings-summary" role="status"><LoaderCircle className="edge-modifier-spinner" size={15} />{t("shell.working")}</span> : previewBusy ? <span className="shell-openings-summary shell-preview-status" role="status"><LoaderCircle className="edge-modifier-spinner" size={15} />{t("edge.previewBusy")}</span> : null}
      <div className="edge-modifier-footer">
        <button type="button" className="secondary" disabled={cancelDisabled} onClick={onCancel}>{t("common.cancel")}</button>
        <button type="button" className="primary" disabled={busy} onClick={onApply}>
          {busy ? <LoaderCircle className="edge-modifier-spinner" size={17} /> : <Check size={17} />}
          {busy ? t("shell.working") : t("shell.apply")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
