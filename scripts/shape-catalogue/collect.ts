/**
 * Reads every library shape and its settings out of the editor's own code, so the shape catalogue (PDF) says what the
 * properties panel says: the same names, ranges, choices and hints. Loaded through vite by build.mjs, which resolves
 * the "@/" alias; nothing here runs in the app.
 */
import { cardRows, hasCard, windowEntry } from "./cards";
import type { RecordedRow } from "./recorder";
import * as inspector from "@/components/workplane/ShapeInspector";
import { getShapeProperties, propertyUsesLengthUnit } from "@/components/workplane/ShapeInspector";
import { getLanguage, numberLocale, setLanguage, t } from "@/lib/i18n";
import { LANGUAGE_INFO, type Language } from "@/lib/languages";
import { number, pageStrings, say, useStrings, type CatalogueStrings } from "./strings";
import type { MessageKey } from "@/lib/messages.en";
import { typedSizeCeiling } from "@/lib/selectionSizes";
import { LIBRARY_TOOL_IDS, shapeLibrarySections } from "@/lib/shapeLibrarySections";
import { SHAPE_LIBRARY_SECTION_LABELS, shapeLibraryIcon, shapeLibraryLabelKey } from "@/lib/shapeLibraryData";
import { loadTextFonts } from "@/lib/textFonts";
import { libraryAssetCustomization, libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

export type CatalogueSetting = {
  id: string;
  label: string;
  kind: "number" | "switch" | "choice" | "text";
  /** The value a new shape starts with. */
  start: string;
  /** Range or choices, as the panel offers them. */
  values: string;
  hint: string;
  /** "" for what the panel shows at once, else the choice or switch that brings the row up. */
  when: string;
  /** A number that may be typed past the slider, up to the general limit: printed as a "+". */
  plus?: boolean;
};

/** Entries whose settings stand elsewhere: they get this line and no table. */
const elsewhere = (id: string) => id === "nameTag" ? say("noteNameTag") : id === "wormGearSet" ? say("noteWormGearSet") : "";
/** Cards beside the table below: named, so nobody takes the table for all there is. */
const moreCards = (id: string) => id === "gridfinity" ? say("noteGridfinity")
  : id === "bentTube" ? say("noteBentTube")
    : id.startsWith("archPart") ? say("noteArchPart") : "";
/** The general limit a field takes by typing: the one the "+" stands for. */
const GENERAL_LIMIT = 100000;

export type CatalogueShape = { id: string; name: string; icon: string; note: string; settings: CatalogueSetting[] };
export type CatalogueSection = { id: string; name: string; shapes: CatalogueShape[] };

type Panel = ReturnType<typeof getShapeProperties>;
type Row = Panel[number];

/** Rows that change by themselves (a note's button, a second slider of the same size) are listed once, by id. */
const MAX_DEPTH = 3;
/** Choices that turn one library entry into another one, which has a page of its own in the catalogue. */
const OTHER_ENTRY_CHOICES = new Set(["skadisPart", "brickType", "vase.purpose", "archPartModel"]);

function describe(row: Row, when: string): CatalogueSetting {
  const hint = "hint" in row && row.hint ? row.hint : "";
  const base = { id: row.id, label: row.label, hint, when };
  if (row.type === "toggle") return { ...base, kind: "switch", start: say(row.value ? "on" : "off"), values: `${say("on")} / ${say("off")}` };
  if (row.type === "select") {
    const current = row.options.find((option) => option.value === row.value);
    return { ...base, kind: "choice", start: current?.label ?? "", values: row.options.map((option) => option.label).join(" · ") };
  }
  if (row.type === "text") return { ...base, kind: "text", start: row.value, values: say("freeText") };
  const unit = propertyUsesLengthUnit(row.id) ? " mm" : "";
  const typed = row.typedMax === undefined ? typedSizeCeiling(row.id, row.max) : Math.max(row.max, row.typedMax);
  const low = row.typedMin === undefined ? row.min : Math.min(row.min, row.typedMin);
  const plus = typed === GENERAL_LIMIT && typed > row.max && low >= row.min;
  const beyond = plus ? "" : typed > row.max ? (low < row.min ? say("typeRange", { low: number(low), high: number(typed) }) : say("typeUpTo", { high: number(typed) })) : low < row.min ? say("typeDownTo", { low: number(low) }) : "";
  return { ...base, kind: "number", start: `${number(row.value)}${unit}`, values: `${number(row.min)} – ${number(row.max)}${unit}${beyond ? ` ${beyond}` : ""}`, plus };
}

function describeCard(row: RecordedRow & { when: string }, index: number): CatalogueSetting {
  const base = { id: `card-${index}`, label: row.label, hint: row.hint, when: row.when };
  if (row.kind === "switch") return { ...base, kind: "switch", start: say(row.value ? "on" : "off"), values: `${say("on")} / ${say("off")}` };
  if (row.kind === "choice") {
    const options = row.options ?? [];
    return { ...base, kind: "choice", start: options.find((option) => option.value === row.value)?.label ?? String(row.value ?? ""), values: options.map((option) => option.label).join(" · ") };
  }
  // A card's numbers are lengths in mm, the rail angle apart.
  const unit = row.label === t("frenchCleat.angle") ? "°" : " mm";
  const further = row.typedMax !== undefined && row.typedMax > (row.max ?? 0);
  const plus = further && row.typedMax === GENERAL_LIMIT;
  const beyond = further && !plus ? ` ${say("typeUpTo", { high: number(row.typedMax!) })}` : "";
  return { ...base, kind: "number", start: `${number(Number(row.value))}${unit}`, values: `${number(row.min ?? 0)} – ${number(row.max ?? 0)}${unit}${beyond}`, plus };
}

function panel(shape: WorkplaneShape, record: (patch: Partial<WorkplaneShape>) => void): Panel {
  return getShapeProperties(shape, (patch) => record(patch), DEFAULT_WORKPLANE_WORKSPACE);
}

/** The shape after one row has been set to a value, or null where setting it changes nothing. */
function after(shape: WorkplaneShape, id: string, value: string | boolean | number): WorkplaneShape | null {
  let patch: Partial<WorkplaneShape> = {};
  const row = panel(shape, (next) => { patch = { ...patch, ...next }; }).find((entry) => entry.id === id);
  if (!row) return null;
  if (row.type === "toggle") row.onChange(value as boolean);
  else if (row.type === "select") row.onChange(value as string);
  else if (row.type !== "text") row.onChange(value as number);
  return Object.keys(patch).length ? { ...shape, ...patch } : null;
}

/** What brings a row up: each control at the same level that does, with the values of it that do. */
type BranchOuter = { id: string; label: string; value: string };
type Reached = { depth: number; setting: CatalogueSetting; controls: Map<string, { label: string; values: string[]; branchOuter?: BranchOuter }> };

export function settingsOf(start: WorkplaneShape, problems: string[], name: string, skip: ReadonlySet<string>): CatalogueSetting[] {
  const first = panel(start, () => {});
  const settings = first.map((row) => describe(row, ""));
  const known = new Set(settings.map((setting) => setting.id));
  const reached = new Map<string, Reached>();
  /** Notes the rows of `rows` that `control` set to `value` brought up, and returns those not listed before. */
  const note = (rows: Panel, before: ReadonlySet<string>, control: { id: string; label: string }, value: string, depth: number, branchOuter?: BranchOuter): Panel => rows.filter((entry) => {
    if (before.has(entry.id)) return false;
    const seen = reached.get(entry.id);
    if (seen) {
      if (seen.depth !== depth) return false;
      const same = seen.controls.get(control.id);
      if (!same) seen.controls.set(control.id, { label: control.label, values: [value], branchOuter });
      else if (!same.values.includes(value)) same.values.push(value);
      return false;
    }
    if (known.has(entry.id)) return false;
    known.add(entry.id);
    const setting = describe(entry, "");
    settings.push(setting);
    reached.set(entry.id, { depth, setting, controls: new Map([[control.id, { label: control.label, values: [value], branchOuter }]]) });
    return true;
  });
  // Breadth first over switches and choices: what only shows after one of them is set is listed under it.
  let queue: { shape: WorkplaneShape; rows: Panel; branchOuter?: BranchOuter }[] = [{ shape: start, rows: first }];
  const seenReopened = new Set<string>();
  if (start.kind === "gear") {
    // The kind of gear is a row of pictures above the list, not part of it.
    const types = (inspector as unknown as { GEAR_TYPE_OPTIONS: { value: WorkplaneShape["gearType"]; label: MessageKey }[] }).GEAR_TYPE_OPTIONS;
    const label = t("inspector.gearType");
    const own = types.find((type) => type.value === (start.gearType ?? "spur")) ?? types[0];
    settings.unshift({ id: "gearType", label, kind: "choice", start: t(own.label), values: types.map((type) => t(type.label)).join(" · "), hint: "", when: "" });
    const before = new Set(first.map((row) => row.id));
    for (const type of types) {
      if (type === own) continue;
      const shape: WorkplaneShape = { ...start, gearType: type.value };
      const fresh = note(panel(shape, () => {}), before, { id: "gearType", label }, t(type.label), -1);
      if (fresh.length) queue.push({ shape, rows: fresh });
    }
  }
  for (let depth = 0; depth < MAX_DEPTH && queue.length; depth += 1) {
    const next: typeof queue = [];
    for (const { shape, rows, branchOuter } of queue) {
      const before = new Set(panel(shape, () => {}).map((row) => row.id));
      for (const row of rows) {
        if (skip.has(row.id)) continue;
        const tries: { value: string | boolean | number; label: string }[] =
          row.type === "toggle" ? [{ value: !row.value, label: say(row.value ? "off" : "on") }]
            : row.type === "select" ? row.options.filter((option) => option.value !== row.value).map((option) => ({ value: option.value, label: option.label }))
              // A number that stands at nothing can bring rows up once it is set.
              : row.type !== "text" && (row.value === 0 || row.value === row.min) && row.max > row.value ? [{ value: Math.min(row.max, row.value + Math.max(row.step ?? 1, 1)), label: say("above", { value: number(row.value) }) }]
                : [];
        for (const attempt of tries) {
          try {
            const changed = after(shape, row.id, attempt.value);
            if (!changed) continue;
            // Half-foot side selectors only show when an odd number of half-grid cells leaves a half foot on that axis.
            let probed = changed;
            if (row.id === "gridfinityHalfAtEdge" && attempt.value === true) {
              const currentRows = panel(probed, () => {});
              for (const axisId of ["gridfinityUnitsX", "gridfinityUnitsZ"] as const) {
                const axisRow = currentRows.find((entry) => entry.id === axisId);
                if (axisRow && axisRow.type !== "toggle" && axisRow.type !== "select" && axisRow.type !== "text" && axisRow.value % 2 === 0) {
                  const odd = axisRow.value + 1 <= axisRow.max ? axisRow.value + 1 : axisRow.value - 1;
                  probed = after(probed, axisId, odd) ?? probed;
                }
              }
            }
            const afterRows = panel(probed, () => {});
            const fresh = note(afterRows, before, row, attempt.label, depth, branchOuter);
            if (fresh.length) next.push({ shape: probed, rows: fresh });
            // A switch or choice already seen at a shallower depth can bring up different child rows under a deeper branch
            // (e.g. Gridfinity label catch shows shelf catch height under Swappable labels, wall catch height under wall labels).
            if (!branchOuter && depth + 1 < MAX_DEPTH) {
              const reopened = afterRows.filter((entry) => {
                if (before.has(entry.id) || fresh.includes(entry)) return false;
                if (entry.type !== "toggle" && entry.type !== "select") return false;
                const prior = reached.get(entry.id);
                if (!prior || prior.depth >= depth || seenReopened.has(entry.id)) return false;
                seenReopened.add(entry.id);
                return true;
              });
              if (reopened.length) next.push({ shape: probed, rows: reopened, branchOuter: { id: row.id, label: row.label, value: attempt.label } });
            }
          } catch (error) {
            problems.push(`${name} / ${row.label}: ${attempt.label}: ${(error as Error).message}`);
          }
        }
      }
    }
    queue = next;
  }
  // A row is noted after the one that brings it up, so that one's own condition is written already.
  const alternatives = new Set<CatalogueSetting>();
  for (const { setting, controls } of reached.values()) {
    const outerOf = (id: string) => {
      const outer = reached.get(id)?.setting;
      return outer ? alternatives.has(outer) ? `(${outer.when})` : outer.when : "";
    };
    const within = (outer: string, way: string) => outer ? say("conditions", { outer, inner: way }) : way;
    const ways = [...controls].map(([id, { label, values, branchOuter }]) => ({
      outer: branchOuter ? within(outerOf(branchOuter.id), say("condition", { label: branchOuter.label, value: branchOuter.value })) : outerOf(id),
      way: say("condition", { label, value: values.length > 5 ? say("andMore", { list: values.slice(0, 4).join(" / "), count: values.length - 4 }) : values.join(" / ") }),
    }));
    if (ways.length > 1) alternatives.add(setting);
    setting.when = ways.every(({ outer }) => outer === ways[0].outer)
      ? within(ways[0].outer, ways.map(({ way }) => way).join(` ${say("or")} `))
      : ways.map(({ outer, way }) => within(outer, way)).join(` ${say("or")} `);
  }
  return settings;
}

export type Catalogue = {
  sections: CatalogueSection[];
  problems: string[];
  /** The pages' own sentences and what the language needs for laying them out. */
  strings: ReturnType<typeof pageStrings>;
  htmlLang: string;
  locale: string;
};

export async function collect(language: Language, strings: CatalogueStrings, version: string): Promise<Catalogue> {
  // setLanguage keeps the old language when the new one does not load: an English PDF must not pass as another.
  await setLanguage(language, false);
  if (getLanguage() !== language) throw new Error(`Shape catalogue: the language "${language}" did not load.`);
  useStrings(strings);
  await loadTextFonts();
  const problems: string[] = [];
  const sections = shapeLibrarySections(libraryShapeAssets).map((section) => ({
    id: section.id,
    name: t(SHAPE_LIBRARY_SECTION_LABELS[section.id]),
    shapes: section.shapes.map((asset): CatalogueShape => {
      const key = shapeLibraryLabelKey(asset.id);
      const name = key ? t(key) : asset.name;
      const alone = LIBRARY_TOOL_IDS.has(asset.id) ? say("toolEntry") : windowEntry(asset.id) || elsewhere(asset.id);
      const note = alone || moreCards(asset.id);
      let settings: CatalogueSetting[] = [];
      if (hasCard(asset.id)) {
        try {
          settings = cardRows(asset.id).map(describeCard);
        } catch (error) {
          problems.push(`${name}: ${(error as Error).message}`);
        }
      } else if (!alone) {
        try {
          settings = settingsOf(makeShapeFromAsset(asset, undefined, libraryAssetCustomization(asset)), problems, name, OTHER_ENTRY_CHOICES);
        } catch (error) {
          problems.push(`${name}: ${(error as Error).message}`);
        }
      }
      return { id: asset.id, name, icon: shapeLibraryIcon(asset.id), note, settings };
    }),
  }));
  return { sections, problems, strings: pageStrings({ version, maximum: number(GENERAL_LIMIT) }), htmlLang: LANGUAGE_INFO[language].htmlLang, locale: numberLocale() };
}
