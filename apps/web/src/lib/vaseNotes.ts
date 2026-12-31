import { numberLocale, t, translate, type Language, type MessageKey } from "@/lib/i18n";
import { formatFractionalInches, formatLengthWithUnit, lengthDisplayUnit, showsInchFractions } from "@/lib/measurementUnits";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { MeasurementAccuracy, WorkplaneWorkspaceSettings } from "@/types/layerling";

/**
 * The notes of the vase tool's import modules (SVG, mesh, photo) and of its core (checks, building
 * notes), which they write in German, in the current language. The modules stay as the vase tool has them; a note is recognised by its
 * wording, its numbers carried over. A note not known here stays as it is.
 */

type LengthFmt = {
  len: (text: string) => string;
  lenNum: (text: string) => string;
};

function makeLengthFmt(workspace: WorkplaneWorkspaceSettings, language?: Language): LengthFmt {
  const ws = { ...workspace, accuracy: Math.max(workspace.accuracy, 2) as MeasurementAccuracy };
  const unit = lengthDisplayUnit(workspace);
  const suffix = ` ${unit.label}`;
  const parse = (text: string) => Number(text.replace(/\./g, "").replace(",", "."));
  const len = (text: string) => {
    const value = parse(text);
    if (!Number.isFinite(value)) return text;
    if (!language) return formatLengthWithUnit(value, ws);
    const shown = value / unit.millimetersPerUnit;
    if (unit.label === "in" && showsInchFractions(ws)) {
      const fraction = formatFractionalInches(shown);
      if (fraction !== "0" || Math.abs(shown) < 0.5e-6) return `${fraction} ${unit.label}`;
    }
    let decimals = Math.max(unit.label === "mm" ? 1 : 2, ws.accuracy);
    if (Math.abs(shown) >= 0.5e-6) {
      while (decimals < 6 && Math.abs(shown) < 0.5 * 10 ** -decimals) decimals += 1;
    }
    const rounded = Number(shown.toFixed(decimals));
    return `${(Object.is(rounded, -0) ? 0 : rounded).toLocaleString(numberLocale(language), { maximumFractionDigits: 6 })} ${unit.label}`;
  };
  const lenNum = (text: string) => {
    const formatted = len(text);
    return formatted.endsWith(suffix) ? formatted.slice(0, -suffix.length) : formatted;
  };
  return { len, lenNum };
}

type Note = { pattern: RegExp; key: MessageKey; params?: (match: RegExpMatchArray, fmt: LengthFmt) => Record<string, string | number> };

const NUMBER = "(-?[\\d.]+(?:,\\d+)?)";

const NOTES: Note[] = [
  { pattern: /^Keine SVG-Datei erkannt\.$/, key: "vaseNote.noSvg" },
  { pattern: /^Die Datei nennt keine Größe in mm/, key: "vaseNote.svgNoSize" },
  { pattern: /^In der Datei steht keine Form/, key: "vaseNote.svgNoShape" },
  { pattern: /^Keine geschlossene Form gefunden\.$/, key: "vaseNote.svgNoClosedShape" },
  { pattern: /^Eine weitere Form in der Datei bleibt unberücksichtigt/, key: "vaseNote.svgOneMoreShape" },
  { pattern: /^(\d+) weitere Formen in der Datei bleiben unberücksichtigt/, key: "vaseNote.svgMoreShapes", params: (m) => ({ count: m[1] }) },
  { pattern: /^Die Form war offen und wird geschlossen\.$/, key: "vaseNote.svgClosed" },
  { pattern: /^Die Mitte der Form liegt nicht in der Form/, key: "vaseNote.svgCentreOutside" },
  { pattern: /^Der Umriss hat (\d+) Abschnitte – auf (\d+) Punkte vereinfacht\.$/, key: "vaseNote.svgSimplified", params: (m) => ({ segments: m[1], points: m[2] }) },
  { pattern: /^Die Form hat keine Höhe oder Breite\.$/, key: "vaseNote.svgFlat" },
  { pattern: /^Gelesen als rechte Hälfte/, key: "vaseNote.svgRightHalf" },
  { pattern: /^Gelesen als ganze Silhouette/, key: "vaseNote.svgWhole" },
  { pattern: /^Aus der Form lässt sich keine Körperform ablesen\.$/, key: "vaseNote.svgNoProfile" },
  {
    pattern: new RegExp(`^Aus der Datei: ${NUMBER} mm hoch, ${NUMBER} mm breit, (\\d+) Punkte\\.$`),
    key: "vaseNote.svgSize",
    params: (m, fmt) => ({ height: fmt.len(m[1]), width: fmt.len(m[2]), points: m[3] }),
  },
  { pattern: /^Das Netz hat keine Höhe/, key: "vaseNote.meshFlat" },
  { pattern: /^Aus dem Netz lässt sich keine Körperform ablesen\.$/, key: "vaseNote.meshNoProfile" },
  {
    pattern: new RegExp(`^Aus dem Netz: ${NUMBER} mm hoch, ${NUMBER} mm breit, (\\d+) Punkte \\(größter Abstand zur senkrechten Achse an (\\d+) Höhen\\)\\.$`),
    key: "vaseNote.meshSize",
    params: (m, fmt) => ({ height: fmt.len(m[1]), width: fmt.len(m[2]), points: m[3], stations: m[4] }),
  },
  { pattern: /^Unten liegt keine ebene Fläche auf/, key: "vaseNote.meshLying" },
  { pattern: /^Das Teil ist um die senkrechte Achse nicht rund/, key: "vaseNote.meshNotRound" },
  { pattern: /^Kein Bild\.$/, key: "vaseNote.photoNone" },
  { pattern: /^Der Hintergrund ist unruhig/, key: "vaseNote.photoBusy" },
  { pattern: /^Im Foto hebt sich nichts deutlich vom Hintergrund ab\.$/, key: "vaseNote.photoNothing" },
  { pattern: /^Der gefundene Bereich füllt das ganze Foto/, key: "vaseNote.photoWhole" },
  { pattern: /^Der Gegenstand reicht bis an den Bildrand/, key: "vaseNote.photoEdge" },
  { pattern: /^Rand und Boden erscheinen als Ellipse/, key: "vaseNote.photoEllipse" },
  { pattern: /^Kein Gegenstand gefunden\.$/, key: "vaseNote.photoNoObject" },
  { pattern: /^Bitte die Höhe des Gegenstands in mm angeben\.$/, key: "vaseNote.photoHeight" },
  { pattern: /^Der Gegenstand ist im Foto zu klein für einen Umriss\.$/, key: "vaseNote.photoSmall" },
  { pattern: /^Aus dem Umriss lässt sich keine Körperform ablesen\.$/, key: "vaseNote.photoNoProfile" },
  { pattern: /^Breite und Höhe passen nicht zum Seitenverhältnis im Foto \(quer (-?\d+) % gestreckt\)/, key: "vaseNote.photoStretched", params: (m) => ({ percent: m[1] }) },
];

/** The parts "„Muss Wasser halten“ und …" names, in the current language. */
const CONFLICTS: Record<string, MessageKey> = {
  "Ablauflöcher": "vaseCheck.conflictDrains",
  "die durchbrochene Wand": "vaseCheck.conflictCutout",
  "der Lampenschirm": "vaseCheck.conflictLamp",
};

const LIDS: Record<string, MessageKey> = { "Stülpdeckel": "vase.lidSlip", "Schnappdeckel": "vase.lidSnap", "Schraubdeckel": "vase.lidScrew" };

/** The core's own checks and the notes it builds a vase with (vaseChecks, buildVase). */
const CHECKS: Note[] = [
  {
    pattern: new RegExp(`^Überhang bis (\\d+)° zwischen ${NUMBER} und ${NUMBER} mm Höhe`),
    key: "vaseCheck.overhang",
    params: (m, fmt) => ({ angle: m[1], from: fmt.lenNum(m[2]), to: fmt.len(m[3]) }),
  },
  {
    pattern: new RegExp(`^Teekannendeckel, umgedreht gedruckt: Überhang bis (\\d+)° zwischen ${NUMBER} und ${NUMBER} mm Höhe der Vase`),
    key: "vaseCheck.teapotOverhang",
    params: (m, fmt) => ({ angle: m[1], from: fmt.lenNum(m[2]), to: fmt.len(m[3]) }),
  },
  {
    pattern: new RegExp(`^Teekannendeckel, umgedreht gedruckt: Überhang bis (\\d+)° bei ${NUMBER} mm Höhe der Vase`),
    key: "vaseCheck.teapotOverhangAt",
    params: (m, fmt) => ({ angle: m[1], at: fmt.len(m[2]) }),
  },
  {
    pattern: new RegExp(`^Relief: Unterkanten bis (\\d+)° überhängend zwischen ${NUMBER} und ${NUMBER} mm Höhe`),
    key: "vaseCheck.reliefOverhang",
    params: (m, fmt) => ({ angle: m[1], from: fmt.lenNum(m[2]), to: fmt.len(m[3]) }),
  },
  { pattern: new RegExp(`^Feine Musterteile: an der engsten Stelle nur etwa ${NUMBER} mm breit`), key: "vaseCheck.reliefFine", params: (m, fmt) => ({ mm: fmt.len(m[1]) }) },
  {
    pattern: /^Das Muster reicht bis in den Hals, wo der (Stülpdeckel|Schnappdeckel|Schraubdeckel) sitzt – den Hals glatt lassen \(Musterbereich bis (\d+) %\)/,
    key: "vaseCheck.reliefLidZone",
    params: (m) => ({ lid: t(LIDS[m[1]]), percent: m[2] }),
  },
  { pattern: new RegExp(`^Wand nur ${NUMBER} mm – unter zwei Linien`), key: "vaseCheck.thinWall", params: (m, fmt) => ({ mm: fmt.len(m[1]) }) },
  { pattern: new RegExp(`^Boden nur ${NUMBER} mm – unter 0,8 mm`), key: "vaseCheck.thinBottom", params: (m, fmt) => ({ mm: fmt.len(m[1]) }) },
  { pattern: /^Ein (Stülpdeckel|Schnappdeckel|Schraubdeckel) braucht eine hohle Vase/, key: "vaseCheck.lidNeedsHollow", params: (m) => ({ lid: t(LIDS[m[1]]) }) },
  { pattern: /^Ein Lampenschirm bekommt keinen Deckel\.$/, key: "vaseCheck.lampNoLid" },
  { pattern: /^Der Teekannendeckel braucht eine hohle Vase/, key: "vaseCheck.teapotNeedsHollow", params: () => ({ mode: t("prop.vaseVaseMode") }) },
  { pattern: /^Der Teekannendeckel geht nicht zusammen mit Facetten\.$/, key: "vaseCheck.teapotLowpoly" },
  { pattern: /^Deckel und Steckeinsatz bzw\. Wasserröhrchen liegen beide auf dem Rand/, key: "vaseCheck.lidAndInsert" },
  { pattern: new RegExp(`^Neben dem Gewinde bleiben nur ${NUMBER} mm Wand`), key: "vaseCheck.threadWall", params: (m, fmt) => ({ mm: fmt.len(m[1]) }) },
  { pattern: /^Der Hals ist zu eng für ein Gewinde/, key: "vaseCheck.threadOmitted" },
  { pattern: new RegExp(`^Neben der Nut bleiben nur ${NUMBER} mm Wand`), key: "vaseCheck.grooveWall", params: (m, fmt) => ({ mm: fmt.len(m[1]) }) },
  { pattern: /^Durchbrüche: Die Oberkante jedes Lochs/, key: "vaseCheck.cutoutBridges" },
  {
    pattern: /^„Muss Wasser halten“ und (.+) widersprechen sich\.$/,
    key: "vaseCheck.watertightConflict",
    params: (m) => ({ watertight: t("prop.vaseWatertight"), parts: m[1].split(", ").map((part) => (CONFLICTS[part] ? t(CONFLICTS[part]) : part)).join(", ") }),
  },
  { pattern: new RegExp(`^Wasserdicht: Wand und Boden mindestens ${NUMBER} mm;`), key: "vaseCheck.watertightHollow", params: (m, fmt) => ({ mm: fmt.len(m[1]) }) },
  { pattern: /^Wasserdicht im Vasenmodus:/, key: "vaseCheck.watertightVaseMode" },
  { pattern: /^Ein Lampenschirm braucht eine hohle Vase/, key: "vaseCheck.lampNeedsHollow", params: () => ({ mode: t("prop.vaseVaseMode") }) },
  { pattern: /^Lampenschirm im Vasenmodus: im Slicer 0 Bodenschichten/, key: "vaseCheck.lampVaseMode" },
  { pattern: /^Ohne Boden gibt es keine angedockte Schale\.$/, key: "vaseCheck.dockNoBottom" },
  { pattern: /^Die angedockte Schale sitzt direkt unter dem Boden/, key: "vaseCheck.dockNoFoot" },
  { pattern: /^Der Boden ist zu klein für eine angedockte Schale/, key: "vaseCheck.dockTooSmall" },
  { pattern: /^Mit angedockter Schale gibt es keine Mulden für Gummifüße\.$/, key: "vaseCheck.dockNoRubberFeet" },
  { pattern: /^Die Magnettasche ist auf die Höhe des Untersetzers begrenzt/, key: "vaseCheck.dockMagnetShallow" },
  { pattern: /^Die Wandschiene gibt es für einen hohlen Topf/, key: "vaseCheck.wallRailHollow" },
  { pattern: /^Mit Low Poly gibt es keine Wandschiene/, key: "vaseCheck.wallRailLowPoly" },
  { pattern: /^Für die Wandschiene ist der Topf zu klein/, key: "vaseCheck.wallRailTooSmall" },
  { pattern: /^An der Wand braucht der Topf keine Beine\.$/, key: "vaseCheck.wallNoLegs" },
  { pattern: /^An der Wand hängt ein loser Untersetzer nicht mit/, key: "vaseCheck.wallLooseSaucer" },
  { pattern: /^An der Wand hält die angedockte Schale nur mit Magneten/, key: "vaseCheck.wallDockMagnets" },
  { pattern: /^An der Wand tropft Wasser aus den Ablauflöchern/, key: "vaseCheck.wallDrips" },
  { pattern: /^Wandleuchte: die vordere Hälfte des Schirms/, key: "vaseCheck.lampWall" },
  { pattern: /^Wandleuchte im Vasenmodus: der Slicer druckt die flache Rückwand mit/, key: "vaseCheck.lampWallVaseMode" },
  { pattern: new RegExp(`^Die Birne \\(Ø ${NUMBER} mm\\) passt nicht in den Schirm – an der engsten Stelle fehlen ${NUMBER} mm`), key: "vaseCheck.bulbTooBig", params: (m, fmt) => ({ mm: fmt.len(m[1]), gap: fmt.len(m[2]) }) },
  { pattern: new RegExp(`^Die Birne \\(Ø ${NUMBER} mm\\) kommt der Wand bis auf ${NUMBER} mm nahe`), key: "vaseCheck.bulbNear", params: (m, fmt) => ({ mm: fmt.len(m[1]), gap: fmt.len(m[2]) }) },
  { pattern: new RegExp(`^Die Birne ragt etwa ${NUMBER} mm aus dem Schirm heraus`), key: "vaseCheck.bulbOut", params: (m, fmt) => ({ mm: fmt.len(m[1]) }) },
  { pattern: /^Steckbeine brauchen eine hohle Vase/, key: "vaseCheck.legsNeedHollow" },
  { pattern: /^Mit hohlem Fuß gibt es keine Buchsen für Steckbeine/, key: "vaseCheck.legsHollowFoot" },
  { pattern: /^Eine Buchse passt nicht in den Boden/, key: "vaseCheck.socketDropped" },
  { pattern: /^(\d+) Buchsen passen nicht in den Boden/, key: "vaseCheck.socketsDropped", params: (m) => ({ count: m[1] }) },
  { pattern: /^Nur (\d+) Mulden für Gummifüße passen in den Boden\.$/, key: "vaseCheck.feetFew", params: (m) => ({ count: m[1] }) },
  { pattern: /^Mulden für Gummifüße: die Vase normal drucken/, key: "vaseCheck.feetVaseMode" },
  { pattern: /^Ohne Boden \(über einem LED-Puck\) gibt es keine Buchsen und Mulden\.$/, key: "vaseCheck.puckNoSockets" },
  { pattern: new RegExp(`^Boden auf ${NUMBER} mm verstärkt, damit die Buchsen`), key: "vaseCheck.floorThicker", params: (m, fmt) => ({ mm: fmt.len(m[1]) }) },
  { pattern: /^Boden auf 2,5 mm verstärkt – er trägt den Schirm/, key: "vaseCheck.floorLamp" },
  { pattern: new RegExp(`^Das Loch für die Fassung \\(Ø ${NUMBER} mm\\) passt nicht in den Boden`), key: "vaseCheck.lampHoleTooBig", params: (m, fmt) => ({ mm: fmt.len(m[1]) }) },
  { pattern: /^Beim Lampenschirm gibt es statt Ablauflöchern/, key: "vaseCheck.lampNoDrains" },
  { pattern: /^Mit Buchsen oder Mulden im Boden bleibt die Platte um die Fassung geschlossen/, key: "vaseCheck.lampSpokesBlind" },
  { pattern: /^Für (\d+) Streben ist zwischen Fassungsring und Wand zu wenig Platz/, key: "vaseCheck.lampSpokesNoRoom", params: (m) => ({ count: m[1] }) },
  { pattern: new RegExp(`^Hängend: Zum Aufhängen umdrehen – die Platte mit dem Loch \\(Ø ${NUMBER} mm\\)`), key: "vaseCheck.lampHanging", params: (m, fmt) => ({ mm: fmt.len(m[1]) }) },
  { pattern: new RegExp(`^Stehend: Fassung im Bodenloch \\(Ø ${NUMBER} mm\\).* durch den hohlen Fuß und den Schlitz\\.`), key: "vaseCheck.lampStandingNotch", params: (m, fmt) => ({ mm: fmt.len(m[1]) }) },
  { pattern: new RegExp(`^Stehend: Fassung im Bodenloch \\(Ø ${NUMBER} mm\\)`), key: "vaseCheck.lampStanding", params: (m, fmt) => ({ mm: fmt.len(m[1]) }) },
  { pattern: new RegExp(`^Der LED-Puck \\(Ø ${NUMBER} mm\\) passt nicht hinein – unten innen sind es nur Ø ${NUMBER} mm\\.$`), key: "vaseCheck.puckTooBig", params: (m, fmt) => ({ puck: fmt.len(m[1]), inner: fmt.len(m[2]) }) },
  { pattern: /^Ohne Boden \(über einem LED-Puck\) gibt es keine Ablauflöcher\.$/, key: "vaseCheck.puckNoDrains" },
  { pattern: /^Ohne Boden gibt es keine Buchsen und Mulden\.$/, key: "vaseCheck.openNoSockets" },
  { pattern: /^Ohne Boden gibt es keine Ablauflöcher\.$/, key: "vaseCheck.openNoDrains" },
  { pattern: /^Ohne Boden: unten offen wie ein Rohr\./, key: "vaseCheck.openBottom" },
  { pattern: /^Nur LED-Leuchtmittel verwenden/, key: "vaseCheck.ledOnly" },
  { pattern: /^Nur (\d+) Ablauflöcher passen in den Boden\.$/, key: "vaseCheck.drainsFew", params: (m) => ({ count: m[1] }) },
  { pattern: /^Kein Ablaufloch passt in den Boden/, key: "vaseCheck.drainsNone" },
  { pattern: new RegExp(`^Die Löcher auf dem Lochkreis laufen in das Mittelloch – den Lochkreis mindestens ${NUMBER} mm groß wählen\\.$`), key: "vaseCheck.drainsRingMiddle", params: (m, fmt) => ({ size: fmt.len(m[1]) }) },
  { pattern: new RegExp(`^Auf dem Lochkreis stehen die Löcher zu dicht – den Lochkreis größer oder weniger Löcher wählen \\(mindestens ${NUMBER} mm\\)\\.$`), key: "vaseCheck.drainsRingClose", params: (m, fmt) => ({ size: fmt.len(m[1]) }) },
  { pattern: /^Der Lochkreis reicht über den Boden hinaus/, key: "vaseCheck.drainsRingOutside" },
  { pattern: new RegExp(`^Auf dem Fußkreis stehen die Mulden zu dicht – den Fußkreis größer oder weniger Mulden wählen \\(mindestens ${NUMBER} mm\\)\\.$`), key: "vaseCheck.feetRingClose", params: (m, fmt) => ({ size: fmt.len(m[1]) }) },
  { pattern: /^Der Fußkreis reicht über den Boden hinaus/, key: "vaseCheck.feetRingOutside" },
  { pattern: /^Ein Ablaufloch läuft in eine Mulde für Gummifüße/, key: "vaseCheck.drainOverFoot" },
  { pattern: new RegExp(`^Gefälle auf ${NUMBER} mm begrenzt \\(Boden ${NUMBER} mm\\)\\.$`), key: "vaseCheck.slopeLimited", params: (m, fmt) => ({ slope: fmt.len(m[1]), floor: fmt.len(m[2]) }) },
  { pattern: /^Ablauflöcher gibt es nur bei einer hohlen Vase\.$/, key: "vaseCheck.drainsNeedHollow" },
  { pattern: new RegExp(`^Für den Kabelschlitz \\(${NUMBER} mm hoch\\) braucht es einen hohlen Fuß von mindestens ${NUMBER} mm\\.$`), key: "vaseCheck.notchFoot", params: (m, fmt) => ({ height: fmt.len(m[1]), foot: fmt.len(m[2]) }) },
  { pattern: new RegExp(`^Für den Kabelschlitz \\(${NUMBER} mm hoch\\) braucht es eine Höhe von mindestens ${NUMBER} mm\\.$`), key: "vaseCheck.notchHeight", params: (m, fmt) => ({ height: fmt.len(m[1]), min: fmt.len(m[2]) }) },
  { pattern: /^Für den Teekannendeckel bleibt über dem Boden nicht genug Höhe\.$/, key: "vaseCheck.teapotTooShort" },
  { pattern: /^Eine durchbrochene Wand gibt es nur bei einer hohlen Vase/, key: "vaseCheck.cutoutNeedsHollow", params: () => ({ mode: t("prop.vaseVaseMode") }) },
  { pattern: /^Eine durchbrochene Wand geht nicht zusammen mit Facetten\.$/, key: "vaseCheck.cutoutLowpoly" },
  { pattern: /^Der Bereich für die Durchbrüche ist zu klein/, key: "vaseCheck.cutoutZoneSmall", params: () => ({ from: t("prop.vaseCutoutFrom"), to: t("prop.vaseCutoutTo") }) },
  { pattern: /^Bei „Nur ganze Löcher“ passt keine Lochreihe/, key: "vaseCheck.cutoutNoRow", params: () => ({ whole: t("vase.cutoutWhole") }) },
  { pattern: /^Rippen und Doppelwand sind für den Slicer-Vasenmodus/, key: "vaseCheck.reinforceHollow", params: () => ({ mode: t("prop.vaseVaseMode") }) },
  { pattern: /^Rippen und Doppelwand gehen nicht zusammen mit Facetten\.$/, key: "vaseCheck.reinforceLowpoly" },
  { pattern: new RegExp(`^Die Wände stehen zu dicht für Stege – Abstand mindestens ${NUMBER} mm`), key: "vaseCheck.doubleWallClose", params: (m, fmt) => ({ mm: fmt.len(m[1]) }) },
  {
    pattern: new RegExp(`^Slicer: Spiral-Vasenmodus an, Linienbreite außen ${NUMBER} mm \\(wie hier eingestellt\\)\\. Die Schlitze \\(${NUMBER} mm\\) bleiben`),
    key: "vaseCheck.slitsKept",
    params: (m, fmt) => ({ line: fmt.len(m[1]), slit: fmt.len(m[2]) }),
  },
  {
    pattern: new RegExp(`^Slicer: Spiral-Vasenmodus an, Linienbreite außen ${NUMBER} mm \\(wie hier eingestellt\\)\\. Wichtig: .* auf höchstens ${NUMBER} mm stellen – sonst schließt der Slicer die ${NUMBER}-mm-Schlitze`),
    key: "vaseCheck.slitsGap",
    params: (m, fmt) => ({ line: fmt.len(m[1]), radius: fmt.len(m[2]), slit: fmt.len(m[3]) }),
  },
];

/** A note of the vase tool's import modules in the current language. */
export function vaseNote(text: string, workspace: WorkplaneWorkspaceSettings = DEFAULT_WORKPLANE_WORKSPACE, language?: Language): string {
  const resolvedWorkspace = workspace && typeof workspace === "object" ? workspace : DEFAULT_WORKPLANE_WORKSPACE;
  // Handed to map() as it is, the function gets the index and the list as its further arguments.
  const wanted = typeof language === "string" ? language : undefined;
  const fmt = makeLengthFmt(resolvedWorkspace, wanted);
  for (const { pattern, key, params } of [...NOTES, ...CHECKS]) {
    const match = text.match(pattern);
    if (match) return wanted ? translate(wanted, key, params?.(match, fmt)) : t(key, params?.(match, fmt));
  }
  return text;
}
