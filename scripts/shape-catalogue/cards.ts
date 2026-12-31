/**
 * Some library entries (fan, board, motor, …) are not set up by the properties list but by a card of their own. The
 * card is rendered once with its starting settings, and every row it builds is noted down as it is built: the loader
 * (load.mjs) routes ShapeInspector's JSX through recorder.ts and lets this module reach the cards.
 */
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as inspector from "@/components/workplane/ShapeInspector";
import { normalizeEnergyChain } from "@/lib/energyChain";
import { DEFAULT_FAN, normalizeFanSettings } from "@/lib/fans";
import { normalizeFoldingHandleSettings } from "@/lib/foldingHandle";
import { normalizeFrenchCleatSettings } from "@/lib/frenchCleat";
import { DEFAULT_LINEAR_RAIL, normalizeLinearRailSettings } from "@/lib/linearRails";
import { DEFAULT_SBC_BOARD, normalizeSbcBoardSettings } from "@/lib/sbcBoards";
import { DEFAULT_STEPPER_MOTOR, normalizeStepperMotorSettings } from "@/lib/stepperMotors";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { recordRows, type RecordedRow } from "./recorder";

const nothing = async () => {};
const plate = { width: 200, depth: 200 };

const CARDS: Record<string, { card: string; controls: () => Record<string, unknown> }> = {
  sbcBoard: { card: "SbcBoardCard", controls: () => ({ settings: normalizeSbcBoardSettings({ board: DEFAULT_SBC_BOARD }), onRegenerate: nothing }) },
  fan: { card: "FanCard", controls: () => ({ settings: normalizeFanSettings({ fan: DEFAULT_FAN, clearance: 0 }), onRegenerate: nothing }) },
  stepperMotor: { card: "StepperMotorCard", controls: () => ({ settings: normalizeStepperMotorSettings({ motor: DEFAULT_STEPPER_MOTOR, clearance: 0 }), onRegenerate: nothing }) },
  linearRail: { card: "LinearRailCard", controls: () => ({ settings: normalizeLinearRailSettings(DEFAULT_LINEAR_RAIL), hole: false, carriages: 1, onChange: () => {}, onCarriage: () => {} }) },
  energyChain: { card: "EnergyChainCard", controls: () => ({ settings: normalizeEnergyChain({}), footprint: plate, plate, onRegenerate: nothing }) },
  frenchCleat: { card: "FrenchCleatCard", controls: () => ({ settings: normalizeFrenchCleatSettings({}), onRegenerate: nothing }) },
  foldingHandle: { card: "FoldingHandleCard", controls: () => ({ settings: normalizeFoldingHandleSettings({}), onRegenerate: nothing }) },
};

/** Entries made in a window of their own, from a picture or a text: there is no list of settings to read. */
export const WINDOW_ENTRIES: Record<string, string> = {
  iconTag: "Made from an SVG file or symbol in a window of its own, then adjusted in the Icon tag card.",
  qrCode: "Made from a text in a window of its own.",
  toolInsert: "Made from a photo or drawing of the tools in a window of its own, then adjusted like a Gridfinity bin.",
};

export const hasCard = (id: string) => id in CARDS;

export function cardRows(id: string): RecordedRow[] {
  const { card, controls } = CARDS[id];
  const component = (inspector as unknown as Record<string, ComponentType<Record<string, unknown>>>)[card];
  if (!component) throw new Error(`Shape catalogue: the card ${card} is gone`);
  const rows = recordRows(() => renderToStaticMarkup(createElement(component, { shapeId: "catalogue", controls: controls(), workspace: DEFAULT_WORKPLANE_WORKSPACE, disabled: false })));
  if (!rows.length) throw new Error(`Shape catalogue: the card ${card} shows no rows`);
  return rows;
}
