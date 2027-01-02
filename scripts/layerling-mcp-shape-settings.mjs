// Welche Formeinstellung zu welcher Form gehoert, und was die Bruecke mit dem `settings`-Objekt von
// layerling_create_shape und layerling_update_object macht. So muss die KI nicht alle Einstellungen aller Formen
// im Kontext halten, sondern fragt mit layerling_shape_settings nach den Formen, die sie braucht.
//
// Die Zuordnung stammt aus dem Verhalten des Editors: Was `normalizeShapeCustomizations` bei einer Form behaelt,
// gehoert zu ihr; was der Editor an anderer Stelle liest (gridfinity*, loft*, cove*, vase ...), ist von Hand
// eingetragen. tests/unit/mcpShapeSettingsLookup.test.ts haelt beides gegen den Editor. Im Zweifel steht ein Feld
// zu viel in der Liste: Das kostet ein paar Tokens, ein fehlendes dagegen eine Funktion.

import { bodySettingKeys, olderSettingWords, sameSettingWords, settingKinds } from "../apps/web/src/lib/mcpShapeSettingTable.mjs";
export { bodySettingKeys, settingKinds };

/** Diese stehen weiter direkt an den beiden Werkzeugen: oft gebraucht, und die KI sieht das Format. */
export const directSettingKeys = ["sides", "sidesFollowSize", "steps", "text", "font", "threadSize"];

/*
 * Gridfinity hat mehr Einstellungen als jede andere Form: alle zusammen waren rund 50 KB. Antigravity legt eine so
 * grosse Antwort in eine Datei, statt sie der KI zu geben - sie riet dann Namen (28.11.2026). Deshalb kommt zuerst
 * das Grundlegende und die Namen der uebrigen Themen; deren Beschreibungen gibt es auf Nachfrage. Genauso die
 * Einstellungen, die jeder Koerper traegt ("body").
 */
const gridfinityTopicPatterns = {
  compartments: /^gridfinity(Compartment|Divider)/,
  labels: /^gridfinity(Label|CompartmentLabels)/,
  magnets: /^gridfinityMagnet/,
  openings: /^gridfinityOpen/,
  overhang: /^gridfinityOverhang/,
  halfFeet: /^gridfinityHalfAtEdge/,
  baseplate: /^gridfinity(LargePlate|Swallowtail|Clip|Puzzle|Outline|Padding|HalfCells)/,
};

export const settingTopics = ["body", ...Object.keys(gridfinityTopicPatterns)];

/** Placement, sizing and workflow notes for kinds where plain setting names alone are not enough. */
export const kindNotes = {
  pictureFrame: "Lies flat on its back, face up (top towards -z). Pass fields in the pictureFrame object (on layerling_update_object only the fields given change; box width/depth/height only stretch it). Supports two pictures (pictures: \"joined\" or \"hinge\"), hangers (keyholes) and turnButtons. Too big for the printer bed: split with layerling_split_objects (fitPrinter: true). With a plain outer edge it is an exact body (fillets, chamfers, STEP); a patterned edge makes it a mesh.",
  lithophane: "Stands upright as it is printed, the side to look at towards +z. width and height are the picture's size (a lamp's diameter and height); depth follows. Pass fields in the lithophane object, a photo as { file: Base64 of a JPG or PNG }. A mesh; the stand (kind lithophaneStand) and a picture frame around it are exact bodies.",
  lithophaneStand: "Pass fields in the lithophaneStand object. A bar with a slot for a flat lithophane, or a round or square base for a lamp with room for an LED tea light or a screw socket. An exact body.",
  windowFrame: "The box is the window, lying flat on its back (width = outside width, depth = outside height with top towards -z, height = frame depth). Border and dividers keep their widths when resized.",
  pipeClamp: "Lies flat as it prints: pipe axis vertical (height = clamp width along pipe), screw axis horizontal. Modes via pipeClampParts: onePiece, twoHalves, strap (with pipeClampSingleEar, pipeClampSpacer/pipeClampSpacerThickness), pClip; pipeClampEarLength extends the ears (0 = automatic, not pClip); flexible bore slots via pipeClampSlots and pipeClampSlotWidth/Pitch/Depth.",
  archPart: "Building parts for model houses (62 parts in 9 styles via archPartModel). archPartWidth and archPartHeight build the part anew; box width/depth/height only stretch it. archPartScale is the model scale behind 1: (45 O as catalogue default, 87 H0, 120 TT, 160 N) and scales sizes along. Lies on its back (mount): set onto the wall or roof with layerling_place_on_face, then texture the wall with layerling_texture_surface so bricks, stones and boards end cleanly round it (archPartSmoothTexture). archPartTextBothSides: true puts sign text on both sides. The opening behind it (light, dormer, flue) is laid beside it in the editor with Add the cutout; group that hole with the wall. layerling_separate_parts splits it into one part per colour.",
  vase: "A plain round vase (circle section, no pattern, straight rim and foot, no drain holes, open wall, lid, lamp, plug-in or moulded legs, or wall rail) is an exact body of revolution. Any other vase is a mesh: edge treatments cannot work on it, so round its rim and foot with rimEdge/baseEdge instead.",
  patties: "An exact body (fillets, chamfers, holes, STEP export); very large patterns stay a mesh.",
  sketch: "Open lines with stroke take stroke.side (\"left\" or \"right\", seen in the direction the line was drawn; omit or null for centred) to put the full width on one side so the drawn line is an edge of the body. Closed outlines use stroke.align.",
  turningKnob: "Prints upright without supports: the grip stands on the plate at y = 0 and the collar (workpiece side) is on top. Grip forms: star, wing, pointer, fluted; centre types: hex, insert, shaft (bore forms: round, d, doubleD, spline), round, none.",
  shelfConnector: "Connector for shelf boards (types: corner, t, cross, straight, corner3d). Configure board thickness per arm, grip depth, wall/base thickness, brace (none, straight, rounded) and screw holes via its settings.",
  pipeFitting: "Pipe fitting (types: elbow, coupler, tee, wye, cross, doubleWye, doubleElbow) with socket or spigot ends. Configure angle, bend radius (elbow, doubleElbow, curved branch), curved branch (pipeFittingCurvedBranch, tee and wye), middle length (pipeFittingMiddleLength, coupler), centre to opening (pipeFittingEndACentre and pipeFittingEndBCentre, elbow), wall thickness and clearance, and per end (A, B, C, and D for cross/doubleWye) the connection, diameter and length, via its settings.",
  latticeTower: "Antenna mast parts (`towerPart`: section, top, basePlate, topPlate, wallBracket). Place stacked parts at the same x and z, each at the elevation of the leg ends below.",
  gemstone: "Six classic cuts (round, emerald, princess, pear, marquise, cabochon) standing upright from y = 0 to height. gemFlatBack is on by default (flat underside at the girdle for glueing/printing without supports; turn off for a pointed pavilion).",
  tyre: "A tyre for model vehicles, lying flat with the axle up. Start from a preset (wheelPreset) or a real size (wheelDesignation with wheelScale), then change cross-section, tread and sidewall. It fits the rim with the same wheel* sizes; wheelCompanion: true makes that rim with it. An exact body up to 600 blocks and 16 letters, a mesh beyond.",
  rim: "A rim for model vehicles, lying flat with its front up. It carries the tyre with the same wheel* sizes (wheelCompanion: true makes that tyre with it). Spokes or a disc, hub, bolt circle, centre hole and a seat for the axle. An exact body.",
  panelScale: "Graduated ticks and upright numbers for front panels (`panelScaleType`: dial around a rotary knob, or linear beside a slider/fader) with no base plate; set `hole: true` to recess/engrave into a panel.",
  egg: "Egg in one piece (`whole`, `crack`) or two hollow halves/shells (`screw`, `slip`, `click`, `hinge`, `broken`) laid side by side ready to print. Set `eggOpenWall: true` on hollow halves or broken shells for a see-through Voronoi wall (turns `eggPointedCeiling` off unless set explicitly).",
  cone: "width and depth are the bottom circle's diameter (2 * baseRadius); setting baseRadius updates width and depth to 2 * baseRadius (unless a distinct depth is given for an oval base), and setting width updates baseRadius to width / 2. With baseRadius: 0 the cone stands on its tip and width and depth follow 2 * topRadius. When topRadius is larger than baseRadius (with baseRadius > 0), width and depth still count the bottom circle.",
};

const topicsOf = (key) => Object.entries(gridfinityTopicPatterns).filter(([, pattern]) => pattern.test(key)).map(([topic]) => topic);

/** Die Beschreibungen zu den angefragten Formen und Themen: jede Einstellung einmal, dazu je Form die Namen. */
export function lookupShapeSettings(schema, allKinds, requested, requestedTopics) {
  const list = (value) => (Array.isArray(value) ? value : typeof value === "string" ? [value] : []);
  const kinds = list(requested);
  const unknown = kinds.filter((kind) => !allKinds.includes(kind));
  if (!kinds.length || unknown.length) {
    throw new Error(`${unknown.length ? `Unknown kind: ${unknown.join(", ")}. ` : "Give kinds, a list of shape kinds. "}Kinds: ${allKinds.join(", ")}`);
  }
  const topics = list(requestedTopics);
  const wrong = topics.filter((topic) => !settingTopics.includes(topic));
  if (wrong.length) throw new Error(`Unknown topic: ${wrong.join(", ")}. Topics: ${settingTopics.join(", ")}`);
  const names = new Set();
  const perKind = {};
  const more = {};
  for (const kind of kinds) {
    const own = Object.keys(schema).filter((key) => settingKinds[key]?.includes(kind));
    perKind[kind] = own;
    for (const key of own) {
      const within = kind === "gridfinity" ? topicsOf(key) : [];
      if (!within.length || within.some((topic) => topics.includes(topic))) names.add(key);
      else for (const topic of within) (more[topic] ??= []).push(key);
    }
  }
  const anyBody = bodySettingKeys.filter((key) => key in schema);
  if (topics.includes("body")) anyBody.forEach((key) => names.add(key));
  const notes = Object.fromEntries(kinds.filter((kind) => kind in kindNotes).map((kind) => [kind, kindNotes[kind]]));
  return {
    kinds: perKind,
    ...(Object.keys(notes).length ? { notes } : {}),
    ...(Object.keys(more).length ? { moreTopics: more, moreHint: `For the descriptions of these, call again with the same kinds and topics, e.g. topics: ["${Object.keys(more)[0]}"].` } : {}),
    anyBody,
    ...(topics.includes("body") ? {} : { anyBodyHint: 'Taper, twist, lean and slope of any body; their descriptions with topics: ["body"].' }),
    settings: Object.fromEntries([...names].map((key) => [key, schema[key]])),
    use: "Pass these in the settings object of layerling_create_shape or layerling_update_object.",
  };
}

const words = (name) => String(name).split(/(?=[A-Z])|[_-]/).map((word) => word.toLowerCase().replace(/s$/, "")).filter(Boolean);

/** Die Namen, die einem erfundenen am naechsten kommen: nach gemeinsamen Wortteilen, hoechstens drei. */
export function similarSettingNames(wanted, names) {
  const asked = new Set(words(wanted));
  // Der Name der Form ("gridfinity") steht in fast allen und sagt nichts.
  asked.delete("gridfinity");
  return names
    .map((name) => {
      const have = words(name).filter((word) => word !== "gridfinity");
      const shared = have.filter((word) => asked.has(word)).length;
      return { name, score: shared ? shared / (asked.size + have.length - shared) : 0 };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.name.length - b.name.length)
    .slice(0, 3)
    .map((entry) => entry.name);
}

/** Read-only status markers that read_scene reports inside settings: accepted on round-trip and stripped before sending. */
const readOnlySettingKeys = new Set([
  "pictureFrameHangersNoRoom",
  "pictureFrameHingeNoRoom",
  "pictureFrameTurnButtons",
  "pictureFrameTurnButtonsNoRoom",
]);

/** Die Namen im settings-Objekt, die es weder als Einstellung noch als Angabe des Werkzeugs gibt. */
export function unknownShapeSettings(args, { schema, toolProperties }) {
  const settings = parsedSettings(args);
  return settings ? Object.keys(settings).filter((key) => !(key in schema) && !(key in toolProperties) && !readOnlySettingKeys.has(key)) : [];
}

function parsedSettings(args) {
  let settings = args?.settings;
  if (settings === undefined || settings === null) return null;
  if (typeof settings === "string") {
    try {
      settings = JSON.parse(settings);
    } catch {
      throw new Error("settings must be an object, or its JSON text");
    }
  }
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) throw new Error("settings must be an object of setting names and values");
  return settings;
}

/** The editor answers a size it does not know itself, and reads some written another way. */
const wordsTheEditorChecks = new Set(["threadSize", "washer"]);

/**
 * The settings as the editor reads them: a word from a list as the list writes it, a number or a yes or no sent as text
 * as what it is. What is none of it is refused: the editor passed it over, so `eggParts: "halves"` made a whole egg and
 * `topRadius: "5"` left the cone as it was, and the answer said done (audit gp34-77).
 */
function withReadableValues(args, schema) {
  const read = {};
  const refuse = (key, wanted, value) => {
    throw new Error(`${key} must be ${wanted}, not ${JSON.stringify(value)}. Nothing was changed.`);
  };
  for (const [key, value] of Object.entries(args)) {
    const setting = Object.hasOwn(schema, key) ? schema[key] : undefined;
    if (!setting || wordsTheEditorChecks.has(key) || value === undefined || value === null || value === "") continue;
    const text = String(value).trim();
    const kind = setting.type ?? (Array.isArray(setting.anyOf) && setting.anyOf.every((branch) => branch.type === "number" || branch.type === "integer" || branch.type === "boolean" || branch.type === "null")
      ? setting.anyOf.find((branch) => branch.type && branch.type !== "null")?.type
      : undefined);
    if (setting.enum) {
      const word = [...setting.enum, ...(olderSettingWords[key] ?? [])].find((entry) => String(entry).toLowerCase() === text.toLowerCase()) ?? sameSettingWords.get(`${key} ${text.toLowerCase()}`);
      if (word === undefined) refuse(key, `one of ${setting.enum.join(", ")}`, value);
      if (word !== value) read[key] = word;
    } else if (kind === "number" || kind === "integer") {
      if (typeof value === "number") {
        if (!Number.isFinite(value)) refuse(key, "a number", value);
      } else if (typeof value === "string") {
        const number = text === "" ? NaN : Number(text);
        if (!Number.isFinite(number)) refuse(key, "a number", value);
        read[key] = number;
      } else {
        refuse(key, "a number", value);
      }
    } else if (kind === "boolean") {
      if (typeof value === "boolean") continue;
      if (typeof value === "string") {
        if (!/^(true|false)$/i.test(text)) refuse(key, "true or false", value);
        read[key] = text.toLowerCase() === "true";
      } else {
        refuse(key, "true or false", value);
      }
    }
  }
  return Object.keys(read).length ? { ...args, ...read } : args;
}

/**
 * Legt das `settings`-Objekt flach neben die uebrigen Angaben, so wie der Editor sie liest. Steht ein Name beides
 * Mal da, gilt die direkte Angabe. Ein unbekannter Name ist ein Fehler, der aehnliche und die Namen der Form nennt,
 * damit die KI sich verbessern kann; ein bekannter, den die Form nicht hat, geht durch und bleibt wie bisher ohne
 * Wirkung.
 */
export function flattenShapeSettings(args, { schema, toolProperties, kind }) {
  if (!args || args.settings === undefined || args.settings === null) return withReadableValues(args || {}, schema);
  const { settings: _given, ...flat } = args;
  const settings = parsedSettings(args);
  const unknown = unknownShapeSettings(args, { schema, toolProperties });
  if (unknown.length) {
    // Die der Form zuerst: Dort sucht die KI.
    const own = kind ? Object.keys(schema).filter((key) => settingKinds[key]?.includes(kind)) : [];
    const candidates = kind ? [...own, ...bodySettingKeys] : Object.keys(schema);
    const suggestions = unknown
      .map((key) => [key, similarSettingNames(key, candidates)])
      .filter(([, similar]) => similar.length)
      .slice(0, 8)
      .map(([key, similar]) => `${key} -> ${similar.join(" or ")}`);
    throw new Error(
      `Unknown setting: ${unknown.join(", ")}. ${suggestions.length ? `Similar: ${suggestions.join("; ")}. ` : ""}` +
      `${kind ? `Settings of ${kind}: ${own.join(", ") || "none of its own"}; of any body: ${bodySettingKeys.join(", ")}. ` : ""}` +
      `Do not guess: layerling_shape_settings describes them. Nothing was changed.`,
    );
  }
  // A side count read back beside sidesFollowSize: true is only the number drawn at this size, not a fixed one;
  // sent back, it must not pin the count (Antigravity, round 35). A sides given directly fixes it and wins.
  const given = { ...settings };
  for (const key of readOnlySettingKeys) delete given[key];
  if (flat.sides !== undefined) delete given.sidesFollowSize;
  else {
    // Only the yes is read here, and what is given directly counts before what stands in settings.
    const follow = flat.sidesFollowSize ?? given.sidesFollowSize;
    if (follow !== undefined && withReadableValues({ sidesFollowSize: follow }, schema).sidesFollowSize === true) delete given.sides;
  }
  return withReadableValues({ ...given, ...flat }, schema);
}
