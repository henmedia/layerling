"use client";

import { Plus, Printer, Search, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useModalDialog } from "@/lib/useModalDialog";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { isSaveShortcut } from "@/lib/keyPressed";
import { createPortal } from "react-dom";
import { useMovablePanel } from "@/lib/useMovablePanel";
import { t, type MessageKey } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { ToolsCatalogueLink } from "@/components/ToolsCatalogueLink";
import { appleKeyboard, comboLabel, keyLabel } from "@/lib/keyNames";
import { foldTyped, searchCommands } from "@/lib/commandSearch";
import {
  comboFromKeyPress,
  customShortcutCommands,
  isBindableCommandId,
  keyRefusal,
  readCustomShortcuts,
  setCustomShortcutRecording,
  subscribeCustomShortcuts,
  takenKeys,
  writeCustomShortcuts,
  type CustomShortcuts,
  type KeyRefusal,
} from "@/lib/customShortcuts";
import type { PaletteCommand } from "./CommandPalette";

/**
 * One shortcut: the keys stand here under their English names and are shown as
 * the keyboard in the chosen language names them (keyLabel). `combos` holds the alternatives - "F or Home" -
 * and a combo spells its keys with "+", the way the toolbar hints already do.
 * A slash inside one key means "any of these", as with the arrow keys.
 */
type Shortcut = { combos: string[]; label: MessageKey };
/**
 * Sketch mode replaces the whole workspace, so its keys and the ones for solid
 * bodies never apply at the same time. Each group says where it belongs and the
 * dialog only lists what the current mode actually listens for.
 */
type ShortcutGroup = { title: MessageKey; mode: "geometry" | "sketch"; shortcuts: Shortcut[] };

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: "shortcuts.group.selection",
    mode: "geometry",
    shortcuts: [
      { combos: ["Esc"], label: "shortcuts.clearSelection" },
      { combos: ["Delete", "Backspace"], label: "shortcuts.delete" },
      { combos: ["Delete", "Backspace"], label: "shortcuts.deleteFaces" },
      { combos: ["Ctrl+A"], label: "shortcuts.selectAll" },
      { combos: ["Shift+Click"], label: "shortcuts.addToSelection" },
      { combos: ["Alt"], label: "shortcuts.frameReverse" },
      { combos: ["RightClick"], label: "shortcuts.contextMenu" },
      { combos: ["RightClick"], label: "shortcuts.favoriteMenu" },
      { combos: ["RightClick"], label: "shortcuts.ribbonGroupMenu" },
    ],
  },
  {
    title: "shortcuts.group.clipboard",
    mode: "geometry",
    shortcuts: [
      { combos: ["Ctrl+C"], label: "shortcuts.copy" },
      { combos: ["Ctrl+X"], label: "shortcuts.cut" },
      { combos: ["Ctrl+V"], label: "shortcuts.paste" },
      { combos: ["Ctrl+Shift+V"], label: "shortcuts.pasteHere" },
      { combos: ["Ctrl+D"], label: "shortcuts.duplicate" },
      { combos: ["Alt+C"], label: "shortcuts.copyTexture" },
      { combos: ["Alt+V"], label: "shortcuts.pasteTexture" },
      { combos: ["Alt+X"], label: "shortcuts.removeTexture" },
    ],
  },
  {
    title: "shortcuts.group.history",
    mode: "geometry",
    shortcuts: [
      { combos: ["Ctrl+Z"], label: "shortcuts.undo" },
      { combos: ["Ctrl+Shift+Z", "Ctrl+Y"], label: "shortcuts.redo" },
      { combos: ["← / → / ↑ / ↓", "Wheel"], label: "shortcuts.historyView" },
      { combos: ["PgUp / PgDn"], label: "shortcuts.historyViewPage" },
      { combos: ["Home / End"], label: "shortcuts.historyViewEnds" },
      { combos: ["E"], label: "shortcuts.historyViewOpenGroup" },
      { combos: ["Esc"], label: "shortcuts.historyViewClose" },
    ],
  },
  {
    title: "shortcuts.group.file",
    mode: "geometry",
    shortcuts: [
      { combos: ["Ctrl+I"], label: "shortcuts.import" },
      { combos: ["Ctrl+E"], label: "shortcuts.export" },
      { combos: ["Ctrl+S"], label: "shortcuts.save" },
      { combos: ["Shift+Click", "Ctrl+Click"], label: "shortcuts.newFromSelectionPlus" },
    ],
  },
  {
    title: "shortcuts.group.organise",
    mode: "geometry",
    shortcuts: [
      { combos: ["Ctrl+G"], label: "shortcuts.group" },
      { combos: ["Ctrl+B"], label: "shortcuts.bundle" },
      { combos: ["Ctrl+Shift+G"], label: "shortcuts.ungroup" },
      { combos: ["E"], label: "shortcuts.editGroup" },
      { combos: ["Ctrl+L"], label: "shortcuts.lock" },
      { combos: ["Ctrl+Shift+L"], label: "shortcuts.lockShape" },
      { combos: ["Ctrl+H"], label: "shortcuts.hide" },
      { combos: ["Ctrl+Shift+H"], label: "shortcuts.showHidden" },
      { combos: ["Shift+N"], label: "shortcuts.toggleNotes" },
      { combos: ["Ctrl+Shift+O"], label: "shortcuts.outliner" },
    ],
  },
  {
    title: "shortcuts.group.shape",
    mode: "geometry",
    shortcuts: [
      { combos: ["H"], label: "shortcuts.hole" },
      { combos: ["S"], label: "shortcuts.solid" },
      { combos: ["T"], label: "shortcuts.transparent" },
      { combos: ["Shift+M"], label: "shortcuts.multicolor" },
      { combos: ["M"], label: "shortcuts.mirror" },
      { combos: ["B"], label: "shortcuts.fillet" },
      { combos: ["Shift+B"], label: "shortcuts.chamfer" },
      { combos: ["L"], label: "shortcuts.align" },
      { combos: ["Alt+Click"], label: "shortcuts.alignSize" },
      { combos: ["Ctrl+Click"], label: "shortcuts.alignMiddle" },
      { combos: ["Alt+Click"], label: "shortcuts.alignSpread" },
      { combos: ["D"], label: "shortcuts.dropToWorkplane" },
      { combos: ["Alt+D"], label: "shortcuts.dropTogether" },
      { combos: ["Shift+D"], label: "shortcuts.dropTopToWorkplane" },
      { combos: ["C"], label: "shortcuts.carryOntoFace" },
      { combos: ["Shift", "Alt"], label: "shortcuts.cruiseModifiers" },
      { combos: ["N"], label: "shortcuts.note" },
    ],
  },
  {
    title: "shortcuts.group.transform",
    mode: "geometry",
    shortcuts: [
      { combos: ["← / → / ↑ / ↓"], label: "shortcuts.nudge" },
      { combos: ["Shift+← / → / ↑ / ↓"], label: "shortcuts.nudgeCoarse" },
      { combos: ["Alt+← / → / ↑ / ↓"], label: "shortcuts.nudgeFine" },
      { combos: ["J+← / → / ↑ / ↓", "J+Ctrl+↑ / ↓", "J+Drag"], label: "shortcuts.moveShapeAxes" },
      { combos: ["Ctrl+↑ / ↓"], label: "shortcuts.raise" },
      { combos: ["R"], label: "shortcuts.rotate" },
      { combos: ["Shift+R"], label: "shortcuts.rotateFine" },
      { combos: ["Shift"], label: "shortcuts.rotateRingSteps" },
      { combos: ["Wheel", "Ctrl+Wheel"], label: "shortcuts.rotateWheel" },
      { combos: ["Wheel", "Shift+Wheel"], label: "shortcuts.dragWheel" },
      { combos: ["Shift"], label: "shortcuts.axisLockDrag" },
      { combos: ["X", "Y"], label: "shortcuts.axisKeysDrag" },
      { combos: ["Alt+Drag"], label: "shortcuts.duplicateDrag" },
      { combos: ["Alt"], label: "shortcuts.pauseObjectSnap" },
      { combos: ["Alt+Enter"], label: "shortcuts.sizeAroundCenter" },
      { combos: ["Alt+Enter"], label: "shortcuts.textNewLine" },
      { combos: ["Shift+Enter"], label: "shortcuts.sizeProportional" },
      { combos: ["Shift", "Alt"], label: "shortcuts.resizeHandle" },
    ],
  },
  {
    title: "shortcuts.group.view",
    mode: "geometry",
    shortcuts: [
      { combos: ["1 – 6"], label: "shortcuts.views" },
      { combos: ["Shift+1 – 6"], label: "shortcuts.viewsFocus" },
      { combos: ["Esc"], label: "shortcuts.viewUnlock" },
      { combos: ["7 / 8 / 9 / 0"], label: "shortcuts.savedViews" },
      { combos: ["Shift+7 / 8 / 9 / 0"], label: "shortcuts.saveView" },
      { combos: ["← / → / ↑ / ↓"], label: "shortcuts.orbit" },
      { combos: ["Shift+← / → / ↑ / ↓"], label: "shortcuts.orbitCoarse" },
      { combos: ["Alt+← / → / ↑ / ↓"], label: "shortcuts.orbitFine" },
      { combos: ["Ctrl+← / → / ↑ / ↓"], label: "shortcuts.pan" },
      { combos: ["Ctrl+Shift+← / → / ↑ / ↓"], label: "shortcuts.panCoarse" },
      { combos: ["Home"], label: "shortcuts.resetView" },
      { combos: ["F", "Shift+F"], label: "shortcuts.focusSelection" },
      { combos: ["O"], label: "shortcuts.projection" },
      { combos: ["Q"], label: "shortcuts.toggleDimensions" },
      { combos: ["Shift+Q"], label: "shortcuts.toggleHandles" },
      { combos: ["V"], label: "shortcuts.showAllDetails" },
      { combos: ["+", "−"], label: "shortcuts.zoom" },
      { combos: ["Alt+1 – 0"], label: "shortcuts.snapGridPick" },
      { combos: [",", "."], label: "shortcuts.snapGridStep" },
      { combos: ["MiddleClick"], label: "shortcuts.snapGridMenu" },
      { combos: ["W"], label: "shortcuts.placeWorkplane" },
      { combos: ["Shift+W"], label: "shortcuts.placeWorkplaneOnSelection" },
      { combos: ["Alt+W"], label: "shortcuts.resetWorkplane" },
      { combos: ["P"], label: "shortcuts.lookOntoWorkplane" },
      { combos: ["Shift"], label: "shortcuts.reverseWorkplane" },
      { combos: ["Shift+Click", "Ctrl+Click"], label: "shortcuts.tapeDelete" },
      { combos: ["Alt+Click"], label: "shortcuts.tapeWholeEdges" },
      { combos: ["X", "Y", "Z"], label: "shortcuts.axisKeysTape" },
      { combos: ["Esc"], label: "shortcuts.leaveMode" },
    ],
  },
  {
    title: "shortcuts.group.help",
    mode: "geometry",
    shortcuts: [
      { combos: ["Ctrl+K"], label: "shortcuts.commandSearch" },
      { combos: ["Shift+F1"], label: "shortcuts.interactiveHelp" },
      { combos: ["Ctrl+Shift+F"], label: "shortcuts.focusMode" },
      { combos: ["Ctrl+Alt+P"], label: "shortcuts.viewPreview" },
      { combos: ["Ctrl+Alt+F"], label: "shortcuts.viewPresentation" },
      { combos: ["T"], label: "shortcuts.turntable" },
    ],
  },
  {
    title: "shortcuts.group.sketch",
    mode: "sketch",
    shortcuts: [
      { combos: ["Ctrl+K"], label: "shortcuts.commandSearch" },
      { combos: ["Shift+F1"], label: "shortcuts.interactiveHelp" },
      { combos: ["Ctrl+Shift+F"], label: "shortcuts.focusMode" },
      { combos: ["Ctrl+Alt+P"], label: "shortcuts.viewPreview" },
      { combos: ["Ctrl+Alt+F"], label: "shortcuts.viewPresentation" },
      { combos: ["Esc"], label: "shortcuts.sketchEscape" },
      { combos: ["Delete", "Backspace"], label: "shortcuts.sketchDelete" },
      { combos: ["Ctrl+C"], label: "shortcuts.copy" },
      { combos: ["Ctrl+X"], label: "shortcuts.cut" },
      { combos: ["Ctrl+V"], label: "shortcuts.paste" },
      { combos: ["Ctrl+D"], label: "shortcuts.duplicate" },
      { combos: ["Ctrl+Z"], label: "shortcuts.undo" },
      { combos: ["Ctrl+Shift+Z", "Ctrl+Y"], label: "shortcuts.redo" },
      { combos: ["Ctrl+A"], label: "shortcuts.sketchSelectAll" },
      { combos: ["Ctrl+I"], label: "sketch.addImage" },
      { combos: ["R"], label: "shortcuts.sketchRotate" },
      { combos: ["Wheel", "Ctrl+Wheel"], label: "shortcuts.rotateWheel" },
      { combos: ["Wheel", "Shift+Wheel"], label: "shortcuts.dragWheel" },
      { combos: ["Z+Wheel"], label: "shortcuts.sketchZWheel" },
      { combos: ["Ctrl+L"], label: "shortcuts.sketchLockImage" },
      { combos: ["N"], label: "shortcuts.note" },
      { combos: ["Shift+N"], label: "shortcuts.toggleNotes" },
      { combos: ["Ctrl+← / → / ↑ / ↓"], label: "shortcuts.pan" },
      { combos: ["Ctrl+Shift+← / → / ↑ / ↓"], label: "shortcuts.panCoarse" },
      { combos: ["Home"], label: "shortcuts.sketchResetView" },
      { combos: ["F", "Shift+F"], label: "shortcuts.sketchFocusSelection" },
      { combos: ["+", "−"], label: "shortcuts.sketchZoom" },
      { combos: ["V"], label: "shortcuts.showAllDetails" },
      { combos: ["Alt+1 – 0"], label: "shortcuts.snapGridPick" },
      { combos: [",", "."], label: "shortcuts.snapGridStep" },
      { combos: ["MiddleClick"], label: "shortcuts.snapGridMenu" },
      { combos: ["Alt+Enter"], label: "shortcuts.sketchDimensionSymmetric" },
      { combos: ["← / → / ↑ / ↓", "Shift+← / → / ↑ / ↓", "Alt+← / → / ↑ / ↓"], label: "shortcuts.sketchNudge" },
      { combos: ["← / → / ↑ / ↓", "Shift+← / → / ↑ / ↓", "Alt+← / → / ↑ / ↓"], label: "shortcuts.sketchHandleNudge" },
      { combos: ["← / → / ↑ / ↓", "Shift+← / → / ↑ / ↓", "Alt+← / → / ↑ / ↓", "Enter"], label: "shortcuts.sketchDrawCursor" },
      { combos: ["Shift+Click", "Shift+Drag"], label: "shortcuts.sketchShiftSelect" },
      { combos: ["Shift", "Alt"], label: "shortcuts.sketchResizeHandle" },
      { combos: ["1", "2", "3", "4", "5"], label: "shortcuts.sketchTools" },
      { combos: ["6", "7", "8"], label: "shortcuts.sketchSwitches" },
      { combos: ["1", "2", "3", "8"], label: "shortcuts.sketchEditKeys" },
      { combos: ["Alt+Click", "Alt+Drag"], label: "shortcuts.sketchAltPointHandle" },
      { combos: ["Alt+Drag"], label: "shortcuts.duplicateDrag" },
      { combos: ["Alt+Drag"], label: "shortcuts.sketchAltBendLine" },
      { combos: ["Enter", "Esc"], label: "shortcuts.sketchTraceKeys" },
      { combos: ["Shift"], label: "shortcuts.sketchAngleSnap" },
      { combos: ["Shift"], label: "shortcuts.sketchAxisLock" },
      { combos: ["X", "Y"], label: "shortcuts.sketchAxisKeys" },
      { combos: ["Alt"], label: "shortcuts.sketchGridOnly" },
      { combos: ["0-9", "<", "Tab", "Enter"], label: "shortcuts.sketchTypedLine" },
    ],
  },
  {
    title: "shortcuts.group.edgeModifier",
    mode: "geometry",
    shortcuts: [
      { combos: ["Enter"], label: "shortcuts.edgeApply" },
      { combos: ["Esc"], label: "shortcuts.edgeCancel" },
      { combos: ["Shift+Click"], label: "shortcuts.edgeSingle" },
      { combos: ["Shift+Click", "Ctrl+Click"], label: "shortcuts.edgeFaceAdd" },
    ],
  },
  {
    title: "editor.tool.split",
    mode: "geometry",
    shortcuts: [
      { combos: ["← / → / ↑ / ↓", "Shift+← / → / ↑ / ↓", "Alt+← / → / ↑ / ↓"], label: "shortcuts.splitMovePlane" },
      { combos: ["T"], label: "split.seeThrough" },
      { combos: ["Enter"], label: "shortcuts.splitApply" },
      { combos: ["Esc"], label: "shortcuts.splitCancel" },
    ],
  },
  {
    title: "camera.sectionView",
    mode: "geometry",
    shortcuts: [
      { combos: ["[ / ]", "Shift+[ / ]", "{ / }", "Alt+Wheel"], label: "shortcuts.sectionDepth" },
    ],
  },
  {
    title: "paint.title",
    mode: "geometry",
    shortcuts: [
      { combos: ["[", "]", "Ctrl+Wheel"], label: "shortcuts.paintBrushSize" },
      { combos: ["Enter"], label: "shortcuts.paintLassoClose" },
      { combos: ["Backspace", "Delete"], label: "shortcuts.paintLassoBack" },
      { combos: ["Esc"], label: "shortcuts.paintLassoCancel" },
    ],
  },
  {
    // The keys of the layer view in the print analysis; they go to the view while the focus is in it.
    title: "layerCheck.title",
    mode: "geometry",
    shortcuts: [
      { combos: ["↑ / ↓", "← / →"], label: "shortcuts.layerStep" },
      { combos: ["PgUp / PgDn"], label: "shortcuts.layerPage" },
      { combos: ["Home / End"], label: "shortcuts.layerEnds" },
      { combos: ["Space"], label: "shortcuts.layerPlay" },
      { combos: ["N", "Shift+N"], label: "shortcuts.layerFinding" },
    ],
  },
  {
    // The window that sets dimensions of your own on the drawing.
    title: "drawingDimensions.title",
    mode: "geometry",
    shortcuts: [
      { combos: ["Ctrl+Z"], label: "shortcuts.drawingUndo" },
      { combos: ["Delete", "Backspace"], label: "shortcuts.drawingDelete" },
      { combos: ["Esc"], label: "shortcuts.drawingEscape" },
    ],
  },
];

/** Splits a combo into its keys - and leaves the "+" of the zoom key alone. */
function comboKeys(combo: string) {
  const parts = combo.split("+").map((part) => part.trim()).filter(Boolean);
  return parts.length > 0 ? parts : [combo];
}

/** Lower case and without accents, so "ecran" finds "écran" and "ctrl" finds "Ctrl". */
function searchText(text: string) {
  return foldTyped(text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase());
}

/** Chinese and Japanese write words without spaces, so there a single character is a whole word. */
const UNSPACED_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

/** Whether a row is found by every word typed - in its sentence, its group's title or its keys. */
function shortcutMatches(group: ShortcutGroup, shortcut: Shortcut, terms: string[], apple: boolean) {
  const keys = shortcut.combos.flatMap((combo) => comboKeys(combo).flatMap((key) => [key, keyLabel(key, apple)]));
  const combos = shortcut.combos.flatMap((combo) => [combo, comboKeys(combo).map((key) => keyLabel(key, apple)).join("+")]);
  const text = searchText([t(group.title), t(shortcut.label), ...combos, ...keys].join(" "));
  const words = text.split(/[^\p{L}\p{N}]+/u);
  const singleKeys = new Set(keys.flatMap((key) => searchText(key).split(/[\s/]+/)));
  return terms.every((term) => {
    if (term.length > 1 || UNSPACED_SCRIPT.test(term)) return text.includes(term);
    return singleKeys.has(term) || words.some((word) => word.startsWith(term));
  });
}

/**
 * The groups with only the rows the search finds, in the window's language and under the key
 * names it shows. A single character is a key or the start of a word, not any letter inside
 * one: "r" finds R and "Rotate", not every sentence with an r in it.
 */
function filterGroups(groups: ShortcutGroup[], query: string, apple: boolean) {
  const terms = searchText(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return groups;
  return groups
    .map((group) => ({ ...group, shortcuts: group.shortcuts.filter((shortcut) => shortcutMatches(group, shortcut, terms, apple)) }))
    .filter((group) => group.shortcuts.length > 0);
}

function ShortcutKeys({ combos, apple }: { combos: string[]; apple: boolean }) {
  return (
    <>
      {combos.map((combo, comboIndex) => (
        <Fragment key={combo}>
          {comboIndex > 0 ? <span className="shortcuts-or">{t("shortcuts.or")}</span> : null}
          <span className="shortcuts-combo">
            {comboKeys(combo).map((key, keyIndex) => (
              <Fragment key={key}>
                {keyIndex > 0 ? <span className="shortcuts-plus" aria-hidden="true">+</span> : null}
                <kbd>{keyLabel(key, apple)}</kbd>
              </Fragment>
            ))}
          </span>
        </Fragment>
      ))}
    </>
  );
}

/** The groups with their rows, the same markup in the window and on the printed sheet. */
function ShortcutGroups({ groups }: { groups: ShortcutGroup[] }) {
  const apple = appleKeyboard();
  return (
    <div className="shortcuts-groups">
      {groups.map((group) => (
        <section className="shortcuts-group" key={group.title}>
          <h3>{t(group.title)}</h3>
          <dl>
            {group.shortcuts.map((shortcut) => (
              <div className="shortcuts-row" key={`${group.title}:${shortcut.label}`}>
                <dt>{t(shortcut.label)}</dt>
                <dd>
                  <ShortcutKeys combos={shortcut.combos} apple={apple} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

/** The keys of your own, kept up to date with the store (this window, another window, another tab). */
function useCustomShortcuts(): CustomShortcuts {
  const [shortcuts, setShortcuts] = useState<CustomShortcuts>(readCustomShortcuts);
  useEffect(() => subscribeCustomShortcuts(() => setShortcuts(readCustomShortcuts())), []);
  return shortcuts;
}

/** Every line of the list in both modes: a key of your own must not take a key the editor already uses anywhere. */
export const LISTED_SHORTCUTS = SHORTCUT_GROUPS.flatMap((group) => group.shortcuts.map((shortcut) => ({ combos: shortcut.combos, label: shortcut.label })));

function refusalText(refusal: KeyRefusal, combo: string) {
  if (refusal.reason === "unusable") return t("customKeys.unusable", { key: comboLabel(combo) });
  if (refusal.reason === "own") return t("customKeys.takenOwn", { key: comboLabel(combo), command: refusal.label });
  if (refusal.owner.kind === "list") return t("customKeys.takenList", { key: comboLabel(combo), use: t(refusal.owner.label as MessageKey) });
  if (refusal.owner.kind === "browser") return t("customKeys.takenBrowser", { key: comboLabel(combo) });
  return t("customKeys.takenEditor", { key: comboLabel(combo) });
}

/** The keys of your own, sorted by the name of their command; the name is the command's as it is now, if it is here. */
function customRows(shortcuts: CustomShortcuts, commands: readonly PaletteCommand[]) {
  return Object.entries(shortcuts)
    .map(([id, shortcut]) => {
      const command = commands.find((entry) => entry.id === id);
      return { id, combo: shortcut.combo, label: command?.label ?? shortcut.label, here: Boolean(command) };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * "Your own keys" (Discussion #1399): any command of the command search on a key you choose. Find the command, press
 * the key; a key the editor or the browser uses already, or one of your own keys, is refused with what it does. The
 * keys stay in this browser. While the window waits for a key, no key runs anything.
 */
function CustomKeysSection({ query }: { query: string }) {
  const apple = appleKeyboard();
  const shortcuts = useCustomShortcuts();
  // The commands of the current mode, read once when the window opens: they are what the toolbar offers now.
  const [commands] = useState<PaletteCommand[]>(() => customShortcutCommands<PaletteCommand>().filter((command) => isBindableCommandId(command.id)));
  const taken = useMemo(() => takenKeys(LISTED_SHORTCUTS), []);
  const [step, setStep] = useState<{ kind: "idle" } | { kind: "find" } | { kind: "record"; command: { id: string; label: string } }>({ kind: "idle" });
  const [find, setFind] = useState("");
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const findRef = useRef<HTMLInputElement>(null);
  const recordRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const previousStepRef = useRef(step.kind);
  // Set when the key wait ended because the focus went elsewhere in the window: the focus stays where it went then.
  const leftRecordRef = useRef(false);
  // Whether the wait for a key goes on; a key set, Esc or Cancel end it before the field goes, so its blur is not a leave.
  const waitingRef = useRef(false);
  const recordingNow = step.kind === "record";

  useEffect(() => {
    setCustomShortcutRecording(recordingNow);
    waitingRef.current = recordingNow;
    if (recordingNow) recordRef.current?.focus();
    return () => setCustomShortcutRecording(false);
  }, [recordingNow]);
  useEffect(() => {
    if (step.kind === "find") findRef.current?.focus();
    // Back from finding or pressing a key, the focus stays in the window (on "Add a key"), so Esc still closes it
    // and the editor behind it gets no key.
    else if (step.kind === "idle" && previousStepRef.current !== "idle" && !leftRecordRef.current) (addRef.current ?? sectionRef.current)?.focus();
    leftRecordRef.current = false;
    previousStepRef.current = step.kind;
  }, [step.kind]);
  useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  const pendingFocusAfterRemoveRef = useRef<number | "add" | null>(null);
  const found = useMemo(() => searchCommands(commands, find).slice(0, 8), [commands, find]);
  const terms = foldTyped(query.trim().toLocaleLowerCase()).split(/\s+/).filter(Boolean);
  const rows = customRows(shortcuts, commands).filter((row) => terms.every((term) => foldTyped(`${row.label} ${row.combo} ${comboLabel(row.combo, apple)}`.toLocaleLowerCase()).includes(term)));
  useEffect(() => {
    const target = pendingFocusAfterRemoveRef.current;
    if (target === null) return;
    pendingFocusAfterRemoveRef.current = null;
    const now = document.activeElement;
    if (now && now !== document.body && sectionRef.current?.contains(now)) return;
    if (typeof target === "number") {
      const buttons = sectionRef.current?.querySelectorAll<HTMLButtonElement>(".shortcuts-custom-remove");
      const fallback = buttons && buttons.length > 0 ? buttons[Math.min(target, buttons.length - 1)] : null;
      (fallback ?? addRef.current ?? sectionRef.current)?.focus({ preventScroll: true });
    } else {
      (addRef.current ?? sectionRef.current)?.focus({ preventScroll: true });
    }
  }, [rows.length, shortcuts]);
  // A search in the window that finds none of your keys leaves this part out, as it does with the other groups.
  if (terms.length > 0 && rows.length === 0) return null;

  const record = (event: ReactKeyboardEvent<HTMLDivElement>, command: { id: string; label: string }) => {
    // The window's own Esc (close) and the editor's keys stay out of this.
    event.stopPropagation();
    event.preventDefault();
    if (event.key === "Escape") {
      waitingRef.current = false;
      setStep({ kind: "idle" });
      setMessage(null);
      return;
    }
    const combo = comboFromKeyPress(event.nativeEvent);
    if (!combo) return;
    const refusal = keyRefusal(combo, command.id, taken, shortcuts);
    if (refusal) {
      setMessage({ text: refusalText(refusal, combo), error: true });
      return;
    }
    writeCustomShortcuts({ ...shortcuts, [command.id]: { combo, label: command.label } });
    waitingRef.current = false;
    setStep({ kind: "idle" });
    setMessage({ text: t("customKeys.saved", { key: comboLabel(combo), command: command.label }), error: false });
  };

  const remove = (id: string, label: string) => {
    const index = rows.findIndex((row) => row.id === id);
    pendingFocusAfterRemoveRef.current = index >= 0 ? index : "add";
    const next = { ...shortcuts };
    delete next[id];
    writeCustomShortcuts(next);
    setMessage({ text: t("customKeys.removed", { command: label }), error: false });
  };

  return (
    <section ref={sectionRef} tabIndex={-1} className="shortcuts-group shortcuts-custom" aria-label={t("customKeys.title")}>
      <h3>
        {t("customKeys.title")}
        <GuideHelpLink section="customKeys" />
      </h3>
      {terms.length === 0 ? <p className="shortcuts-custom-intro">{t("customKeys.intro")}</p> : null}
      {rows.length > 0 ? (
        <dl>
          {rows.map((row) => (
            <div className={`shortcuts-row${row.here ? "" : " shortcuts-custom-elsewhere"}`} key={row.id}>
              <dt>
                {row.label}
                {row.here ? null : <span className="shortcuts-custom-note"> {t("customKeys.notHere")}</span>}
              </dt>
              <dd className="shortcuts-custom-keys">
                <button
                  type="button"
                  className="shortcuts-custom-change"
                  title={t("customKeys.change", { command: row.label })}
                  aria-label={t("customKeys.change", { command: row.label })}
                  onClick={() => {
                    setMessage(null);
                    setStep({ kind: "record", command: { id: row.id, label: row.label } });
                  }}
                >
                  <ShortcutKeys combos={[row.combo]} apple={apple} />
                </button>
                <button
                  type="button"
                  className="shortcuts-custom-remove"
                  title={t("customKeys.remove", { command: row.label })}
                  aria-label={t("customKeys.remove", { command: row.label })}
                  onClick={() => remove(row.id, row.label)}
                >
                  <X size={14} />
                </button>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {step.kind === "record" ? (
        <div
          ref={recordRef}
          className="shortcuts-custom-record"
          tabIndex={0}
          role="textbox"
          aria-label={t("customKeys.press", { command: step.command.label })}
          onKeyDown={(event) => record(event, step.command)}
          // A click elsewhere in the window or into its search ends the wait for a key, as Cancel does: the keys went
          // there, the wait no longer heard them but still said it waited, and Esc closed the whole window
          // (Antigravity, round 28). Cancel itself and another program in front leave it waiting.
          onBlur={(event) => {
            if (!waitingRef.current || event.currentTarget.contains(event.relatedTarget as Node | null) || !document.hasFocus()) return;
            waitingRef.current = false;
            leftRecordRef.current = true;
            setStep({ kind: "idle" });
            setMessage(null);
          }}
        >
          <span>{t("customKeys.press", { command: step.command.label })}</span>
          <button
            type="button"
            className="shortcuts-custom-cancel"
            onClick={() => {
              waitingRef.current = false;
              setStep({ kind: "idle" });
              setMessage(null);
            }}
          >
            {t("customKeys.cancel")}
          </button>
        </div>
      ) : step.kind === "find" ? (
        <div
          className="shortcuts-custom-find"
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Escape") {
              event.stopPropagation();
              event.nativeEvent.stopPropagation();
              event.preventDefault();
              markEscapeHandled(event.nativeEvent);
              setStep({ kind: "idle" });
            }
          }}
        >
          <div className="shortcuts-search-box">
            <Search size={15} className="shortcuts-search-icon" aria-hidden="true" />
            <input
              ref={findRef}
              className="shortcuts-search-input"
              type="text"
              value={find}
              placeholder={t("customKeys.find")}
              aria-label={t("customKeys.find")}
              onChange={(event) => setFind(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter" && found[0]) {
                  event.preventDefault();
                  setStep({ kind: "record", command: { id: found[0].id, label: found[0].label } });
                }
              }}
            />
            <button
              className="shortcuts-search-clear"
              type="button"
              aria-label={t("customKeys.cancel")}
              title={t("customKeys.cancel")}
              onClick={() => setStep({ kind: "idle" })}
            >
              <X size={14} />
            </button>
          </div>
          {found.length > 0 ? (
            <ul className="shortcuts-custom-results">
              {found.map((command) => (
                <li key={command.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setMessage(null);
                      setStep({ kind: "record", command: { id: command.id, label: command.label } });
                    }}
                  >
                    <span className="shortcuts-custom-result-label">{command.label}</span>
                    {shortcuts[command.id] ? <ShortcutKeys combos={[shortcuts[command.id].combo]} apple={apple} /> : null}
                    <span className="shortcuts-custom-result-group">{command.group}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="shortcuts-no-matches">{t("customKeys.noCommand")}</p>
          )}
        </div>
      ) : terms.length === 0 ? (
        <div className="shortcuts-custom-actions">
          <button
            ref={addRef}
            type="button"
            className="shortcuts-custom-add"
            disabled={commands.length === 0}
            onClick={() => {
              setFind("");
              setMessage(null);
              setStep({ kind: "find" });
            }}
          >
            <Plus size={15} aria-hidden="true" />
            {t("customKeys.add")}
          </button>
          {rows.length > 0 ? (
            <button
              type="button"
              className="shortcuts-custom-reset"
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                  return;
                }
                setConfirmReset(false);
                pendingFocusAfterRemoveRef.current = "add";
                writeCustomShortcuts({});
                setMessage({ text: t("customKeys.removedAll"), error: false });
              }}
            >
              {confirmReset ? t("customKeys.removeAllConfirm") : t("customKeys.removeAll")}
            </button>
          ) : null}
        </div>
      ) : null}
      {message ? (
        <p className={`shortcuts-custom-message${message.error ? " error" : ""}`} role={message.error ? "alert" : "status"}>
          {message.text}
        </p>
      ) : null}
    </section>
  );
}

/** Your keys on the printed sheet, as a group of their own. */
function CustomKeysPrint({ query }: { query: string }) {
  const apple = appleKeyboard();
  const shortcuts = useCustomShortcuts();
  const terms = foldTyped(query.trim().toLocaleLowerCase()).split(/\s+/).filter(Boolean);
  const rows = customRows(shortcuts, customShortcutCommands<PaletteCommand>()).filter((row) =>
    terms.every((term) => foldTyped(`${row.label} ${row.combo} ${comboLabel(row.combo, apple)}`.toLocaleLowerCase()).includes(term)),
  );
  if (rows.length === 0) return null;
  return (
    <div className="shortcuts-groups">
      <section className="shortcuts-group">
        <h3>{t("customKeys.title")}</h3>
        <dl>
          {rows.map((row) => (
            <div className="shortcuts-row" key={row.id}>
              <dt>{row.label}</dt>
              <dd>
                <ShortcutKeys combos={[row.combo]} apple={apple} />
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

/** While this attribute is on the page, the print style shows the sheet of shortcuts and nothing else. */
const PRINT_ATTRIBUTE = "data-print-shortcuts";

/**
 * Prints only the list, black on white and in large type (a wish of someone who reads it a lot and found
 * screenshots too blurred). The sheet sits in the body next to the app, hidden on screen; the print style
 * hides everything else while the attribute is set. The attribute comes on with the button and with
 * Ctrl+P alike (beforeprint) and goes away again after printing.
 */
function useShortcutsPrinting() {
  useEffect(() => {
    const on = () => document.documentElement.setAttribute(PRINT_ATTRIBUTE, "");
    const off = () => document.documentElement.removeAttribute(PRINT_ATTRIBUTE);
    window.addEventListener("beforeprint", on);
    window.addEventListener("afterprint", off);
    return () => {
      window.removeEventListener("beforeprint", on);
      window.removeEventListener("afterprint", off);
      off();
    };
  }, []);
  return () => {
    document.documentElement.setAttribute(PRINT_ATTRIBUTE, "");
    window.print();
  };
}

export function ShortcutsModal({ sketchMode, onClose }: { sketchMode: boolean; onClose: () => void }) {
  useLanguage();
  const print = useShortcutsPrinting();
  const modeGroups = SHORTCUT_GROUPS.filter((group) => (group.mode === "sketch") === sketchMode);
  // The search only narrows what the window shows and prints; it starts empty every time.
  const [query, setQuery] = useState("");
  const groups = filterGroups(modeGroups, query, appleKeyboard());
  const searchRef = useRef<HTMLInputElement>(null);
  // Moved by its title bar like every panel, and remembered where it stood.
  const movable = useMovablePanel<HTMLDivElement>("layerling.editor.shortcutsPosition", { floatingStyle: { position: "absolute", margin: 0 } });
  const cardRef = movable.panelRef;
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalDialog(dialogRef, { onEscape: onClose, ownEscapeInside: true });

  // Ready to type into the search - except on a touch screen, where focusing it would pop up the keyboard.
  useEffect(() => {
    const touch = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
    (touch ? cardRef.current : searchRef.current)?.focus();
  }, []);

  return (
    <div
      ref={dialogRef}
      className="workspace-modal shortcuts-modal"
      data-compact={modeGroups.length <= 2 ? "true" : undefined}
      role="dialog"
      aria-modal="true"
      aria-label={t("shortcuts.title")}
      // The editor and the viewport both listen for keys on the window. While
      // this dialog is open every key it sees stops here, so reading about a
      // shortcut never triggers it.
      onKeyDown={(event) => {
        // Saving stays with the editor; stopped here, the browser would offer to save the web page.
        if (isSaveShortcut(event)) return;
        event.stopPropagation();
        if (event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.nativeEvent.stopPropagation();
          markEscapeHandled(event.nativeEvent);
          onClose();
        }
      }}
    >
      <div
        className={`workspace-modal-card shortcuts-modal-card ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
        ref={cardRef}
        style={movable.style}
        tabIndex={-1}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <header className="workspace-modal-header movable" title={t("panel.moveHint")} {...movable.handleProps}>
          <strong>{t("shortcuts.title")}</strong>
          <div className="panel-header-actions">
            <ToolsCatalogueLink />
            <GuideHelpLink chapter="shortcuts" />
            <button aria-label={t("shortcuts.print")} title={t("shortcuts.print")} onClick={print}>
              <Printer size={18} />
            </button>
            <button aria-label={t("shortcuts.close")} onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </header>
        <div className="workspace-modal-content">
          <div className="shortcuts-search">
            <div className="shortcuts-search-box">
              <Search size={15} className="shortcuts-search-icon" aria-hidden="true" />
              <input
                ref={searchRef}
                className="shortcuts-search-input"
                type="text"
                placeholder={t("shortcuts.search")}
                aria-label={t("shortcuts.search")}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query ? (
                <button
                  className="shortcuts-search-clear"
                  type="button"
                  aria-label={t("shortcuts.clearSearch")}
                  title={t("shortcuts.clearSearch")}
                  onClick={() => {
                    setQuery("");
                    searchRef.current?.focus();
                  }}
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>
          </div>
          <div className="workspace-modal-body shortcuts-modal-body">
            <p className="shortcuts-intro">{t("shortcuts.intro")}</p>
            <CustomKeysSection query={query} />
            {groups.length > 0 ? <ShortcutGroups groups={groups} /> : <p className="shortcuts-no-matches">{t("shortcuts.noMatches")}</p>}
          </div>
        </div>
      </div>
      <button type="button" tabIndex={-1} className="workspace-modal-backdrop" aria-label={t("shortcuts.close")} onClick={onClose} />
      {typeof document === "undefined"
        ? null
        : createPortal(
            <div className="shortcuts-print-sheet" aria-hidden="true">
              <h1>{t("shortcuts.title")}</h1>
              <CustomKeysPrint query={query} />
              <ShortcutGroups groups={groups} />
            </div>,
            document.body,
          )}
    </div>
  );
}
