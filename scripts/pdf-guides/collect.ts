/**
 * Collects live data from layerling's TypeScript constants, message tables, tool cards and
 * ShortcutsModal for the 5 compact printable PDF guides (`npm run guides:pdf`).
 */
import * as shortcutsModal from "@/components/workplane/ShortcutsModal";
import { BEARING_PRESETS, DEFAULT_BEARING_CLEARANCE, MAX_BEARING_CLEARANCE, MIN_BEARING_CLEARANCE } from "@/lib/bearingGeometry";
import { DEFAULT_DOVETAIL_CLEARANCE, MAX_DOVETAIL_CLEARANCE } from "@/lib/dovetailGeometry";
import {
  DEFAULT_GRIDFINITY_WALL_THICKNESS,
  GRIDFINITY_CLEARANCE,
  GRIDFINITY_FLOOR,
  GRIDFINITY_GRID,
  GRIDFINITY_HEIGHT_UNIT,
  GRIDFINITY_MAGNET_OFFSET,
} from "@/lib/gridfinityGeometry";
import { DEFAULT_HINGE_CLEARANCE, MAX_HINGE_CLEARANCE, MIN_HINGE_CLEARANCE } from "@/lib/hingeGeometry";
import { getLanguage, numberLocale, setLanguage, shownNumber, t } from "@/lib/i18n";
import { comboLabel } from "@/lib/keyNames";
import { LANGUAGE_INFO, type Language } from "@/lib/languages";
import { MAGNET_POCKET_DEFAULTS, MAGNET_POCKET_EXTRA_DEPTH, MAGNET_WELL_DEPTH } from "@/lib/magnetPocket";
import { MESSAGES_EN, type MessageKey } from "@/lib/messages.en";
import { DEFAULT_OVERHANG_ANGLE, MAX_OVERHANG_ANGLE, MIN_OVERHANG_ANGLE } from "@/lib/overhangLimits";
import { PORT_PRESETS, PORT_PRESET_ORDER } from "@/lib/portGeometry";
import { isScrewHoleSize, METRIC_COUNTERSINK_ANGLE, metricClearanceHoleDiameter, SCREW_HOLE_SIZE_ORDER, screwHoleFields } from "@/lib/screwHoleSizes";
import { STEPPER_MOTOR_LABEL_KEYS, STEPPER_MOTOR_NAMES, STEPPER_MOTOR_ORDER, STEPPER_MOTORS } from "@/lib/stepperMotors";
import { DEFAULT_THREAD_CLEARANCE, MAX_THREAD_CLEARANCE, MIN_THREAD_CLEARANCE } from "@/lib/threadGeometry";
import { THREAD_INSERT_SIZES } from "@/lib/threadInsert";
import { TOOL_CARDS } from "@/lib/toolCards";
import { WASHER_SIZES } from "@/lib/washerSizes";

export type GuideId = "cheatsheet" | "3dprint" | "sketch" | "quickstart" | "hardware";

export type GuideCell = {
  text?: string;
  kind?: "name" | "hint" | "ltr" | "kbd";
  combos?: string[];
};

export type GuideBlock =
  | { kind: "cards"; title: string; items: [string, string][] }
  | { kind: "table"; title: string; columns: string[]; widths: string[]; rows: GuideCell[][] }
  | { kind: "shortcuts-2col"; groups: { title: string; rows: { combos: string[]; label: string }[] }[] };

type ShortcutGroupDef = {
  title: MessageKey;
  mode: "geometry" | "sketch";
  shortcuts: { combos: string[]; label: MessageKey }[];
};

type ToolCardJson = Record<string, { t?: string; title?: string }>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type GuideUi = Record<string, any>;

const hasMessage = (key: string): key is MessageKey => Object.prototype.hasOwnProperty.call(MESSAGES_EN, key);

function safeT(key: string, params?: Record<string, string | number>): string {
  if (!hasMessage(key)) return "";
  return t(key, params).replace(/\{[a-zA-Z0-9_]+\}/g, "").replace(/\s+/g, " ").trim();
}

function fmt(v: number): string {
  const rounded = Math.round(v * 1000) / 1000;
  return Math.abs(rounded) >= 10000 ? rounded.toLocaleString(numberLocale(), { maximumFractionDigits: 3 }) : shownNumber(rounded);
}

function rawShortcutGroups(): ShortcutGroupDef[] {
  return (shortcutsModal as unknown as { SHORTCUT_GROUPS?: ShortcutGroupDef[] }).SHORTCUT_GROUPS ?? [];
}

function toolHint(id: string, key: string | undefined, toolCardsJson: ToolCardJson): string {
  const fromGuide = toolCardsJson[id]?.t?.trim();
  if (fromGuide) return fromGuide;
  if (key && hasMessage(`${key}Hint`)) return safeT(`${key}Hint`);
  return "";
}

/** What a short list of the sketch's keys is made of, the most useful first: the editor's own list begins with the general ones. */
const SKETCH_ESSENTIALS: readonly MessageKey[] = [
  "shortcuts.sketchTools",
  "shortcuts.sketchSwitches",
  "shortcuts.sketchEditKeys",
  "shortcuts.sketchAngleSnap",
  "shortcuts.sketchAxisKeys",
  "shortcuts.sketchTypedLine",
  "shortcuts.sketchEscape",
  "shortcuts.sketchDelete",
  "shortcuts.undo",
  "shortcuts.redo",
  "shortcuts.duplicate",
  "shortcuts.sketchShiftSelect",
  "shortcuts.sketchNudge",
  "sketch.addImage",
  "shortcuts.sketchFocusSelection",
  "shortcuts.sketchSelectAll",
];

function sketchEssentials(group: ShortcutGroupDef | undefined, count: number): ShortcutGroupDef["shortcuts"] {
  return SKETCH_ESSENTIALS.slice(0, count).map((label) => {
    const found = group?.shortcuts.find((shortcut) => shortcut.label === label);
    if (!found) throw new Error(`PDF guides: the sketch has no key "${label}" any more.`);
    return found;
  });
}

/** Clicks inside the align mode: they would push Drop to workplane off the sheet. */
const ALIGN_MODE_CLICKS = new Set<MessageKey>(["shortcuts.alignSize", "shortcuts.alignMiddle", "shortcuts.alignSpread"]);

/** 1. Shortcuts & Mouse Cheat Sheet (2 pages, 2-column desk reference). */
function collectCheatSheet(ui: GuideUi) {
  const groups = rawShortcutGroups();
  const compactGroups: { title: string; rows: { combos: string[]; label: string }[] }[] = [];

  // Keep the most useful everyday shortcut groups compact so the whole sheet fits cleanly on 2 pages (front + back).
  const keepTitles = new Set<string>([
    "shortcuts.group.history",
    "shortcuts.group.clipboard",
    "shortcuts.group.file",
    "shortcuts.group.organise",
    "shortcuts.group.shape",
    "shortcuts.group.transform",
    "shortcuts.group.view",
    "shortcuts.group.help",
    "shortcuts.group.sketch",
  ]);

  for (const g of groups) {
    if (!keepTitles.has(g.title)) continue;
    const chosen = g.title === "shortcuts.group.sketch"
      ? sketchEssentials(g, 14)
      : g.shortcuts.filter((s) => !ALIGN_MODE_CLICKS.has(s.label)).slice(0, 12);
    const rows = chosen
      .map((s) => ({
        combos: s.combos.map((c) => comboLabel(c, false)),
        label: safeT(s.label) || s.label,
      }));
    compactGroups.push({ title: safeT(g.title) || g.title, rows });
  }

  // Add the mouse, wheel & number-field summary box as the final compact group.
  compactGroups.push({
    title: ui.cheatsheet.mouseTitle,
    rows: (ui.cheatsheet.mouseRows as [string, string][]).map(([k, desc]) => ({ combos: [k], label: desc })),
  });

  const blocks: GuideBlock[] = [{ kind: "shortcuts-2col", groups: compactGroups }];
  return {
    title: ui.cheatsheet.title as string,
    subtitle: ui.cheatsheet.subtitle as string,
    badges: [ui.cheatsheet.badge as string, ui.macNote as string],
    blocks,
  };
}

/** 2. 3D Printing & Clearances Guide (1 page). */
function collect3dPrint(ui: GuideUi, toolCardsJson: ToolCardJson) {
  const s = ui["3dprint"];
  const tips = s.clearanceTips as Record<string, string>;

  const clearanceRows: GuideCell[][] = [
    [
      { text: safeT("shape.thread") || "Thread", kind: "name" },
      { text: `${fmt(DEFAULT_THREAD_CLEARANCE)} mm`, kind: "ltr" },
      { text: `${fmt(MIN_THREAD_CLEARANCE)} – ${fmt(MAX_THREAD_CLEARANCE)} mm`, kind: "ltr" },
      { text: tips.thread, kind: "hint" },
    ],
    [
      { text: safeT("shape.hinge") || "Hinge", kind: "name" },
      { text: `${fmt(DEFAULT_HINGE_CLEARANCE)} mm`, kind: "ltr" },
      { text: `${fmt(MIN_HINGE_CLEARANCE)} – ${fmt(MAX_HINGE_CLEARANCE)} mm`, kind: "ltr" },
      { text: tips.hinge, kind: "hint" },
    ],
    [
      { text: safeT("shape.bearing") || "Bearing", kind: "name" },
      { text: `${fmt(DEFAULT_BEARING_CLEARANCE)} mm`, kind: "ltr" },
      { text: `${fmt(MIN_BEARING_CLEARANCE)} – ${fmt(MAX_BEARING_CLEARANCE)} mm`, kind: "ltr" },
      { text: tips.bearing, kind: "hint" },
    ],
    [
      { text: safeT("shape.dovetail") || "Dovetail", kind: "name" },
      { text: `${fmt(DEFAULT_DOVETAIL_CLEARANCE)} mm`, kind: "ltr" },
      { text: `0 – ${fmt(MAX_DOVETAIL_CLEARANCE)} mm`, kind: "ltr" },
      { text: tips.dovetail, kind: "hint" },
    ],
    [
      { text: "Gridfinity", kind: "name" },
      { text: `${fmt(GRIDFINITY_CLEARANCE)} mm`, kind: "ltr" },
      { text: `${fmt(GRIDFINITY_GRID)} mm · ${fmt(DEFAULT_GRIDFINITY_WALL_THICKNESS)} mm`, kind: "ltr" },
      { text: tips.gridfinity, kind: "hint" },
    ],
    [
      { text: safeT("magnetPocket.title") || "Magnet pocket", kind: "name" },
      { text: `${fmt(MAGNET_POCKET_DEFAULTS.gap)} mm`, kind: "ltr" },
      { text: `+${fmt(MAGNET_POCKET_EXTRA_DEPTH)} mm / +${fmt(MAGNET_WELL_DEPTH)} mm`, kind: "ltr" },
      { text: tips.magnet, kind: "hint" },
    ],
    [
      { text: safeT("workspace.overhangAngle", { angle: fmt(DEFAULT_OVERHANG_ANGLE) }) || "Overhang angle", kind: "name" },
      { text: `${fmt(DEFAULT_OVERHANG_ANGLE)}°`, kind: "ltr" },
      { text: `${fmt(MIN_OVERHANG_ANGLE)}° – ${fmt(MAX_OVERHANG_ANGLE)}°`, kind: "ltr" },
      { text: tips.overhang, kind: "hint" },
    ],
  ];

  const checkToolIds = ["clearance-check", "print-check", "layer-check", "drop", "layFlat", "supportRib"] as const;
  const checkRows: GuideCell[][] = checkToolIds.map((id) => {
    const key = TOOL_CARDS[id]?.key;
    const name = (key && safeT(key)) || id;
    const desc = toolHint(id, key, toolCardsJson) || name;
    return [{ text: name, kind: "name" }, { text: desc, kind: "hint" }];
  });

  const blocks: GuideBlock[] = [
    {
      kind: "table",
      title: s.clearancesTitle,
      columns: [s.colPart, s.colDefault, s.colRange, s.colTip],
      widths: ["20%", "12%", "20%", "48%"],
      rows: clearanceRows,
    },
    { kind: "cards", title: s.rulesTitle, items: s.rules as [string, string][] },
    {
      kind: "table",
      title: s.checksTitle,
      columns: [s.colPart, ui.sketch.colDesc],
      widths: ["24%", "76%"],
      rows: checkRows,
    },
  ];

  return {
    title: s.title as string,
    subtitle: s.subtitle as string,
    badges: [s.badge as string],
    blocks,
  };
}

/** 3. Sketch Mode Quick Guide (2 pages). */
function collectSketch(ui: GuideUi, toolCardsJson: ToolCardJson) {
  const s = ui.sketch;
  const extraKeys: Record<string, string> = {
    "sketch-construction": "sketch.construction",
    "sketch-mirror": "sketch.mirror",
  };
  const toolRows: GuideCell[][] = Object.entries(TOOL_CARDS)
    .filter(([id]) => id.startsWith("sketch-"))
    .map(([id, card]) => {
      const key = card.key ?? extraKeys[id];
      const name = (key && safeT(key)) || id;
      const desc = toolHint(id, key, toolCardsJson) || name;
      return [{ text: name, kind: "name" }, { text: desc, kind: "hint" }];
    });

  const sketchGroup = rawShortcutGroups().find((g) => g.mode === "sketch");
  const shortcutRows: GuideCell[][] = sketchEssentials(sketchGroup, SKETCH_ESSENTIALS.length)
    .map((sc) => [
      { kind: "kbd", combos: sc.combos.map((c) => comboLabel(c, false)) },
      { text: safeT(sc.label) || sc.label },
    ]);

  const blocks: GuideBlock[] = [
    { kind: "cards", title: s.workflowTitle, items: s.workflow as [string, string][] },
    { kind: "table", title: s.toolsTitle, columns: [s.colTool, s.colDesc], widths: ["26%", "74%"], rows: toolRows },
    { kind: "table", title: s.shortcutsTitle, columns: [s.colKeys, s.colAction], widths: ["34%", "66%"], rows: shortcutRows },
  ];

  return {
    title: s.title as string,
    subtitle: s.subtitle as string,
    badges: [s.badge as string, ui.macNote as string],
    blocks,
  };
}

/** 4. Quick Start & Classroom Guide (1 page). */
function collectQuickStart(ui: GuideUi) {
  const s = ui.quickstart;
  const starterSpecs: [string[], MessageKey][] = [
    [["Ctrl+Z"], "shortcuts.undo"],
    [["Ctrl+D"], "shortcuts.duplicate"],
    [["H"], "shortcuts.hole"],
    [["S"], "shortcuts.solid"],
    [["Ctrl+G"], "shortcuts.group"],
    [["Ctrl+Shift+G"], "shortcuts.ungroup"],
    [["L"], "shortcuts.align"],
    [["D"], "shortcuts.dropToWorkplane"],
    [["B"], "shortcuts.fillet"],
    [["M"], "shortcuts.mirror"],
    [["F"], "shortcuts.focusSelection"],
    [["Ctrl+E"], "shortcuts.export"],
  ];

  const keyRows: GuideCell[][] = starterSpecs.map(([combos, key]) => [
    { kind: "kbd", combos: combos.map((c) => comboLabel(c, false)) },
    { text: safeT(key) || key },
  ]);

  const blocks: GuideBlock[] = [
    { kind: "cards", title: s.stepsTitle, items: s.steps as [string, string][] },
    { kind: "cards", title: s.classroomTitle, items: s.classroom as [string, string][] },
    { kind: "table", title: s.keysTitle, columns: [s.colKeys, s.colAction], widths: ["28%", "72%"], rows: keyRows },
  ];

  return {
    title: s.title as string,
    subtitle: s.subtitle as string,
    badges: [s.badge as string, ui.macNote as string],
    blocks,
  };
}

/** 5. Hardware & Standards Reference (2 pages, read straight from editor norm tables). */
function collectHardware(ui: GuideUi) {
  const s = ui.hardware;

  // Metric screws DIN 912 / DIN 7991 + ISO 7089 washers
  const screwRows: GuideCell[][] = SCREW_HOLE_SIZE_ORDER.map((size) => {
    const cb = isScrewHoleSize(size, "counterbore") ? screwHoleFields("counterbore", size, 20) : null;
    const cs = isScrewHoleSize(size, "countersink") ? screwHoleFields("countersink", size, 20) : null;
    const washer = WASHER_SIZES[size as keyof typeof WASHER_SIZES];
    return [
      { text: size, kind: "name" },
      { text: `${fmt(metricClearanceHoleDiameter(size))} mm`, kind: "ltr" },
      { text: cb && cb.screwHoleHeadDepth !== undefined ? `${fmt(cb.width)} × ${fmt(cb.screwHoleHeadDepth)} mm` : "—", kind: "ltr" },
      { text: cs ? `${fmt(cs.width)} mm (${METRIC_COUNTERSINK_ANGLE}°)` : "—", kind: "ltr" },
      { text: washer ? `${fmt(washer.outer)} × ${fmt(washer.thickness)} mm` : "—", kind: "ltr" },
    ];
  });

  // Heat-set thread inserts
  const insertRows: GuideCell[][] = THREAD_INSERT_SIZES.map((spec) => [
    { text: spec.name, kind: "name" },
    { text: `${fmt(spec.d3)} mm`, kind: "ltr" },
    { text: `${fmt(spec.L)} mm`, kind: "ltr" },
    { text: `${fmt(spec.W)} mm`, kind: "ltr" },
  ]);

  // Bearings + NEMA-17 steppers
  const bearingAndStepperRows: GuideCell[][] = [
    ...BEARING_PRESETS.map((b) => [
      { text: `${safeT("shape.bearing") || "Bearing"} ${b.id}`, kind: "name" as const },
      { text: `Ø ${fmt(b.bore)} / ${fmt(b.outerDiameter)} × ${fmt(b.width)} mm`, kind: "ltr" as const },
      { text: `${safeT("prop.bearingClearance")} ${fmt(DEFAULT_BEARING_CLEARANCE)} mm`, kind: "hint" as const },
    ]),
    ...STEPPER_MOTOR_ORDER.map((id) => {
      const m = STEPPER_MOTORS[id];
      const name = safeT(STEPPER_MOTOR_LABEL_KEYS[id]) || STEPPER_MOTOR_NAMES[id];
      return [
        { text: name, kind: "name" as const },
        { text: `${fmt(m.width)} × ${fmt(m.width)} × ${fmt(m.length)} mm`, kind: "ltr" as const },
        { text: `Ø ${fmt(m.pilot)} / ${fmt(m.holeSpacing)} mm · Ø ${fmt(m.shaft)} mm`, kind: "ltr" as const },
      ];
    }),
  ];

  // Connector & button ports
  const portRows: GuideCell[][] = PORT_PRESET_ORDER.map((id) => {
    const p = PORT_PRESETS[id];
    const labelKey = `port.${id}`;
    const name = hasMessage(labelKey) ? safeT(labelKey) : id;
    const detail = p.corner > 0 ? `R ${fmt(p.corner)} mm` : "—";
    return [
      { text: name, kind: "name" },
      { text: `${fmt(p.width)} × ${fmt(p.height)} mm`, kind: "ltr" },
      { text: detail, kind: "ltr" },
    ];
  });

  // Gridfinity / modular systems
  const systemRows: GuideCell[][] = (s.systemsRows as [string, string, string][]).map(([name, dims, notes]) => [
    { text: name, kind: "name" },
    // Measures with Arabic or Hebrew words between them read from the right; forced to the left their units changed places.
    { text: dims, kind: /[\u0590-\u08ff]/.test(dims) ? undefined : "ltr" },
    { text: notes, kind: "hint" },
  ]);

  // Keep GRIDFINITY_* imports actively verified in the table metadata
  void GRIDFINITY_HEIGHT_UNIT;
  void GRIDFINITY_FLOOR;
  void GRIDFINITY_MAGNET_OFFSET;

  const blocks: GuideBlock[] = [
    {
      kind: "table",
      title: s.screwsTitle,
      columns: [s.colSize, s.colClearance, s.colCbHead, s.colCsHead, s.colWasher],
      widths: ["12%", "18%", "24%", "23%", "23%"],
      rows: screwRows,
    },
    {
      kind: "table",
      title: s.insertsTitle,
      columns: [s.colSize, s.colInsertHole, s.colInsertDepth, s.colInsertWall],
      widths: ["25%", "25%", "25%", "25%"],
      rows: insertRows,
    },
    {
      kind: "table",
      title: s.bearingsTitle,
      columns: [s.colName, s.colDims, s.colNotes],
      widths: ["28%", "34%", "38%"],
      rows: bearingAndStepperRows,
    },
    {
      kind: "table",
      title: s.portsTitle,
      columns: [s.colPort, s.colPortSize, s.colPortProfile],
      widths: ["38%", "32%", "30%"],
      rows: portRows,
    },
    {
      kind: "table",
      title: s.systemsTitle,
      columns: [s.colName, s.colDims, s.colNotes],
      widths: ["26%", "32%", "42%"],
      rows: systemRows,
    },
  ];

  return {
    title: s.title as string,
    subtitle: s.subtitle as string,
    badges: [s.badge as string],
    blocks,
  };
}

export async function collectGuide(
  guideId: GuideId,
  language: Language,
  ui: GuideUi,
  version: string,
  toolCardsJson: ToolCardJson = {},
) {
  const before = getLanguage();
  await setLanguage(language, false);
  if (getLanguage() !== language) throw new Error(`PDF guide "${guideId}": the language "${language}" did not load.`);
  try {
    let content;
    switch (guideId) {
      case "cheatsheet": content = collectCheatSheet(ui); break;
      case "3dprint": content = collect3dPrint(ui, toolCardsJson); break;
      case "sketch": content = collectSketch(ui, toolCardsJson); break;
      case "quickstart": content = collectQuickStart(ui); break;
      case "hardware": content = collectHardware(ui); break;
    }
    return {
      id: guideId,
      ...content,
      strings: {
        title: content.title,
        or: ui.or as string,
        continued: ui.continued as string,
        version: ui.version as string,
      },
      htmlLang: LANGUAGE_INFO[language].htmlLang,
      locale: numberLocale(),
      version,
    };
  } finally {
    await setLanguage(before, false);
  }
}
