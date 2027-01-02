/**
 * Some library entries (fan, board, motor, …) are not set up by the properties list but by a card of their own. The
 * card is rendered once with its starting settings, and every row it builds is noted down as it is built: the loader
 * (load.mjs) routes ShapeInspector's JSX through recorder.ts and lets this module reach the cards.
 */
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as inspector from "@/components/workplane/ShapeInspector";
import { t } from "@/lib/i18n";
import { normalizeEnergyChain } from "@/lib/energyChain";
import { DEFAULT_FAN, normalizeFanSettings } from "@/lib/fans";
import { normalizeFoldingHandleSettings } from "@/lib/foldingHandle";
import { normalizeDrawerCabinetSettings } from "@/lib/drawerCabinet";
import { normalizeFrenchCleatSettings } from "@/lib/frenchCleat";
import { DEFAULT_LINEAR_RAIL, linearRailHoles, normalizeLinearRailSettings } from "@/lib/linearRails";
import { DEFAULT_SBC_BOARD, normalizeSbcBoardSettings } from "@/lib/sbcBoards";
import { DEFAULT_STEPPER_MOTOR, normalizeStepperMotorSettings } from "@/lib/stepperMotors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { cardWideHints, recordRows, type RecordedRow } from "./recorder";
import { say } from "./strings";

const nothing = async () => {};
const plate = { width: 200, depth: 200 };

/** Rows a card only shows for some settings: rendered again with those, and listed under the condition. */
const VARIANTS: Record<string, { when: () => string; controls: () => Record<string, unknown> }[]> = {
  sbcBoard: [
    { when: () => say("boardWithCamera"), controls: () => ({ settings: normalizeSbcBoardSettings({ board: "esp32CamMb" }), onRegenerate: nothing }) },
    { when: () => say("upThroughLid", { on: say("on") }), controls: () => ({ settings: normalizeSbcBoardSettings({ board: DEFAULT_SBC_BOARD, ribbonUp: true, gpioUp: true }), onRegenerate: nothing }) },
  ],
  linearRail: [
    { when: () => say("condition", { label: t("linearRail.centred"), value: say("off") }), controls: () => ({ settings: normalizeLinearRailSettings({ ...DEFAULT_LINEAR_RAIL, firstHole: linearRailHoles(DEFAULT_LINEAR_RAIL)[0] }), hole: false, carriages: 1, onChange: () => {}, onCarriage: () => {} }) },
  ],
};

const CARDS: Record<string, { card: string; controls: () => Record<string, unknown> }> = {
  sbcBoard: { card: "SbcBoardCard", controls: () => ({ settings: normalizeSbcBoardSettings({ board: DEFAULT_SBC_BOARD }), onRegenerate: nothing }) },
  fan: { card: "FanCard", controls: () => ({ settings: normalizeFanSettings({ fan: DEFAULT_FAN, clearance: 0 }), onRegenerate: nothing }) },
  stepperMotor: { card: "StepperMotorCard", controls: () => ({ settings: normalizeStepperMotorSettings({ motor: DEFAULT_STEPPER_MOTOR, clearance: 0 }), onRegenerate: nothing }) },
  linearRail: { card: "LinearRailCard", controls: () => ({ settings: normalizeLinearRailSettings(DEFAULT_LINEAR_RAIL), hole: false, carriages: 1, onChange: () => {}, onCarriage: () => {} }) },
  energyChain: { card: "EnergyChainCard", controls: () => ({ settings: normalizeEnergyChain({}), footprint: plate, plate, onRegenerate: nothing }) },
  drawerCabinet: { card: "DrawerCabinetCard", controls: () => ({ settings: normalizeDrawerCabinetSettings({}), onRegenerate: nothing }) },
  frenchCleat: { card: "FrenchCleatCard", controls: () => ({ settings: normalizeFrenchCleatSettings({}), onRegenerate: nothing }) },
  foldingHandle: { card: "FoldingHandleCard", controls: () => ({ settings: normalizeFoldingHandleSettings({}), onRegenerate: nothing }) },
};

/** Entries made in a window of their own, from a picture or a text: there is no list of settings to read. */
export const windowEntry = (id: string) =>
  id === "iconTag" ? say("windowIconTag") : id === "qrCode" ? say("windowQrCode") : id === "lightLetters" || id === "tubeHolder" ? say("windowLightLetters") : id === "toolInsert" ? say("windowToolInsert") : "";

export const hasCard = (id: string) => id in CARDS;

export function cardRows(id: string): (RecordedRow & { when: string })[] {
  const { card, controls } = CARDS[id];
  const component = (inspector as unknown as Record<string, ComponentType<Record<string, unknown>>>)[card];
  if (!component) throw new Error(`Shape catalogue: the card ${card} is gone`);
  cardWideHints.add(t("energyChain.printHint"));
  const render = (props: Record<string, unknown>) => recordRows(() => renderToStaticMarkup(createElement(component, { shapeId: "catalogue", controls: props, workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false })));
  const rows = render(controls()).map((row) => ({ ...row, when: "" }));
  if (!rows.length) throw new Error(`Shape catalogue: the card ${card} shows no rows`);
  for (const variant of VARIANTS[id] ?? []) {
    for (const row of render(variant.controls())) {
      if (!rows.some((known) => known.label === row.label)) rows.push({ ...row, when: variant.when() });
    }
  }
  return rows;
}
