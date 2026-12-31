/**
 * Reads every library shape and its settings out of the editor's own code, so the shape catalogue (PDF) says what the
 * properties panel says: the same names, ranges, choices and hints. Loaded through vite by build.mjs, which resolves
 * the "@/" alias; nothing here runs in the app.
 */
import { cardRows, hasCard, WINDOW_ENTRIES } from "./cards";
import type { RecordedRow } from "./recorder";
import * as inspector from "@/components/workplane/ShapeInspector";
import { getShapeProperties, propertyUsesLengthUnit } from "@/components/workplane/ShapeInspector";
import { t } from "@/lib/i18n";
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
};

/** Entries whose settings stand elsewhere: they get this line and no table. */
const ELSEWHERE: Record<string, string> = {
  nameTag: "Name, layers and key ring are set in the Name tag card; the letters have the settings of Text.",
  wormGearSet: "Places a worm and its worm wheel; each of them has the settings of Gear with its Gear type.",
};
/** Cards beside the table below: named, so nobody takes the table for all there is. */
const MORE_CARDS = (id: string) => id === "gridfinity" ? "Compartments, dividers and their labels have a card of their own."
  : id === "bentTube" ? "The segments (lengths and bend angles) have a card of their own."
    : id.startsWith("archPart") ? "Style and model are picked in the Building part card, which also adds the cut-out for a wall." : "";

export type CatalogueShape = { id: string; name: string; icon: string; note: string; settings: CatalogueSetting[] };
export type CatalogueSection = { id: string; name: string; shapes: CatalogueShape[] };

type Panel = ReturnType<typeof getShapeProperties>;
type Row = Panel[number];

/** Rows that change by themselves (a note's button, a second slider of the same size) are listed once, by id. */
const MAX_DEPTH = 2;
/** Choices that turn one library entry into another one, which has a page of its own in the catalogue. */
const OTHER_ENTRY_CHOICES = new Set(["skadisPart", "brickType", "vase.purpose", "archPartModel"]);

const number = (value: number) => {
  const rounded = Math.round(value * 1000) / 1000;
  return Math.abs(rounded) >= 10000 ? rounded.toLocaleString("en-US") : String(rounded);
};

function describe(row: Row, when: string): CatalogueSetting {
  const hint = "hint" in row && row.hint ? row.hint : "";
  const base = { id: row.id, label: row.label, hint, when };
  if (row.type === "toggle") return { ...base, kind: "switch", start: row.value ? "On" : "Off", values: "On / Off" };
  if (row.type === "select") {
    const current = row.options.find((option) => option.value === row.value);
    return { ...base, kind: "choice", start: current?.label ?? "", values: row.options.map((option) => option.label).join(" · ") };
  }
  if (row.type === "text") return { ...base, kind: "text", start: row.value, values: "Free text" };
  const unit = propertyUsesLengthUnit(row.id) ? " mm" : "";
  const typed = row.typedMax === undefined ? typedSizeCeiling(row.id, row.max) : Math.max(row.max, row.typedMax);
  const low = row.typedMin === undefined ? row.min : Math.min(row.min, row.typedMin);
  const beyond = typed > row.max ? ` (type up to ${number(typed)})` : "";
  return { ...base, kind: "number", start: `${number(row.value)}${unit}`, values: `${number(low)} – ${number(row.max)}${unit}${beyond}` };
}

function describeCard(row: RecordedRow & { when: string }, index: number): CatalogueSetting {
  const base = { id: `card-${index}`, label: row.label, hint: row.hint, when: row.when };
  if (row.kind === "switch") return { ...base, kind: "switch", start: row.value ? "On" : "Off", values: "On / Off" };
  if (row.kind === "choice") {
    const options = row.options ?? [];
    return { ...base, kind: "choice", start: options.find((option) => option.value === row.value)?.label ?? String(row.value ?? ""), values: options.map((option) => option.label).join(" · ") };
  }
  // A card's numbers are lengths in mm, the rail angle apart.
  const unit = row.label === t("frenchCleat.angle") ? "°" : " mm";
  const beyond = row.typedMax !== undefined && row.typedMax > (row.max ?? 0) ? ` (type up to ${number(row.typedMax)})` : "";
  return { ...base, kind: "number", start: `${number(Number(row.value))}${unit}`, values: `${number(row.min ?? 0)} – ${number(row.max ?? 0)}${unit}${beyond}` };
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

function settingsOf(start: WorkplaneShape, problems: string[], name: string, skip: ReadonlySet<string>): CatalogueSetting[] {
  const first = panel(start, () => {});
  const settings = first.map((row) => describe(row, ""));
  const known = new Set(settings.map((setting) => setting.id));
  /** Per row that only a choice brings up: the control and every value of it that does. */
  const reached = new Map<string, { control: string; values: string[]; setting: CatalogueSetting }>();
  // Breadth first over switches and choices: what only shows after one of them is set is listed under it.
  let queue: { shape: WorkplaneShape; rows: Panel; when: string }[] = [{ shape: start, rows: first, when: "" }];
  if (start.kind === "gear") {
    // The kind of gear is a row of pictures above the list, not part of it.
    const types = (inspector as unknown as { GEAR_TYPE_OPTIONS: { value: WorkplaneShape["gearType"]; label: MessageKey }[] }).GEAR_TYPE_OPTIONS;
    const label = t("inspector.gearType");
    const own = types.find((type) => type.value === (start.gearType ?? "spur")) ?? types[0];
    settings.unshift({ id: "gearType", label, kind: "choice", start: t(own.label), values: types.map((type) => t(type.label)).join(" · "), hint: "", when: "" });
    for (const type of types) {
      if (type === own) continue;
      const shape: WorkplaneShape = { ...start, gearType: type.value };
      const fresh: Panel = [];
      for (const entry of panel(shape, () => {})) {
        const seen = reached.get(entry.id);
        if (seen) seen.values.push(t(type.label));
        if (known.has(entry.id)) continue;
        known.add(entry.id);
        fresh.push(entry);
        const setting = describe(entry, "");
        settings.push(setting);
        reached.set(entry.id, { control: `|${label}`, values: [t(type.label)], setting });
      }
      if (fresh.length) queue.push({ shape, rows: fresh, when: `${label}: ${t(type.label)}` });
    }
  }
  for (let depth = 0; depth < MAX_DEPTH && queue.length; depth += 1) {
    const next: typeof queue = [];
    for (const { shape, rows, when } of queue) {
      for (const row of rows) {
        if (skip.has(row.id)) continue;
        const tries: { value: string | boolean | number; label: string }[] =
          row.type === "toggle" ? [{ value: !row.value, label: row.value ? "Off" : "On" }]
            : row.type === "select" ? row.options.filter((option) => option.value !== row.value).map((option) => ({ value: option.value, label: option.label }))
              // A number that stands at nothing can bring rows up once it is set.
              : row.type !== "text" && (row.value === 0 || row.value === row.min) && row.max > row.value ? [{ value: Math.min(row.max, row.value + Math.max(row.step ?? 1, 1)), label: `above ${number(row.value)}` }]
                : [];
        for (const attempt of tries) {
          try {
            const changed = after(shape, row.id, attempt.value);
            if (!changed) continue;
            const control = `${when}|${row.label}`;
            const fresh: Panel = [];
            for (const entry of panel(changed, () => {})) {
              const seen = reached.get(entry.id);
              if (seen && seen.control === control && !seen.values.includes(attempt.label)) seen.values.push(attempt.label);
              if (known.has(entry.id)) continue;
              known.add(entry.id);
              fresh.push(entry);
              const setting = describe(entry, "");
              settings.push(setting);
              reached.set(entry.id, { control, values: [attempt.label], setting });
            }
            if (fresh.length) next.push({ shape: changed, rows: fresh, when: `${when ? `${when}, ` : ""}${row.label}: ${attempt.label}` });
          } catch (error) {
            problems.push(`${name} / ${row.label}: ${attempt.label}: ${(error as Error).message}`);
          }
        }
      }
    }
    queue = next;
  }
  for (const { control, values, setting } of reached.values()) {
    const [outer, label] = control.split("|");
    setting.when = `${outer ? `${outer}, ` : ""}${label}: ${values.length > 5 ? `${values.slice(0, 4).join(" / ")} and ${values.length - 4} more` : values.join(" / ")}`;
  }
  return settings;
}

export async function collect(): Promise<{ sections: CatalogueSection[]; problems: string[] }> {
  await loadTextFonts();
  const problems: string[] = [];
  const sections = shapeLibrarySections(libraryShapeAssets).map((section) => ({
    id: section.id,
    name: t(SHAPE_LIBRARY_SECTION_LABELS[section.id]),
    shapes: section.shapes.map((asset): CatalogueShape => {
      const key = shapeLibraryLabelKey(asset.id);
      const name = key ? t(key) : asset.name;
      const alone = LIBRARY_TOOL_IDS.has(asset.id) ? "A tool for the selected body; it has a window of its own." : WINDOW_ENTRIES[asset.id] ?? ELSEWHERE[asset.id] ?? "";
      const note = alone || MORE_CARDS(asset.id);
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
  return { sections, problems };
}
