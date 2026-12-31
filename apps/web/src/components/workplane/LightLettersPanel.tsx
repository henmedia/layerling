"use client";

import { FolderOpen, Heart, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { FontPicker } from "@/components/workplane/FontPicker";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { getManifoldRuntime } from "@/lib/editorMeshCore";
import { lightLetterPoses, lightLettersProblemText, lightOutlineFromSvg, loadLightLetterFonts } from "@/lib/editorLightLetters";
import { FONT_MANAGER_OPTION, requestFontManager } from "@/lib/fontManagerEvents";
import { numberLocale, t } from "@/lib/i18n";
import {
  LIGHT_LETTER_ALIGNS,
  LIGHT_LETTER_BASES,
  LIGHT_LETTER_CABLES,
  LIGHT_LETTER_COVERS,
  LIGHT_LETTER_GUIDES,
  LIGHT_LETTER_LAYOUTS,
  LIGHT_LETTER_LIMITS,
  LIGHT_LETTER_MOUNTS,
  LIGHT_LETTER_SOURCES,
  LIGHT_LETTER_STRIP_PLACES,
  LIGHT_LETTER_STRIP_WIDTHS,
  LIGHT_LETTER_THROUGHS,
  LIGHT_LETTERS_DEFAULTS,
  lightLettersText,
  lightOutlineHeight,
  MAX_LIGHT_LETTERS_LINES,
  MAX_LIGHT_LETTERS_TEXT,
  type LightLetterNumber,
  type LightLettersRecord,
  type LightLettersSettings,
  type LightOutline,
  type LightRing,
} from "@/lib/lightLetters";
import { lightLettersPlan, type LightLettersPlan } from "@/lib/lightLettersPlan";
import { formatLengthWithUnit, leastLengthShown } from "@/lib/measurementUnits";
import { fromPrinterPlay, getPrinterPlay, printerPlayStart } from "@/lib/printerPlay";
import { settingHintProps } from "@/lib/settingHelpCard";
import { missingFontHint, textFontOptions } from "@/lib/textFontOptions";
import { onCustomFontsChanged } from "@/lib/textFonts";
import { useLanguage } from "@/lib/useLanguage";
import { usePrinterPlay } from "@/lib/usePrinterPlay";
import { localizedThrownError } from "@/lib/userErrors";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

/** How long the settings must rest before the picture is drawn anew, in ms: a slider being dragged draws it once it stops. */
const PLAN_PAUSE = 80;
/** LEDs seem one even light once they are no further from the cover than from each other. */
export const ledsPerMetre = (room: number) => Math.max(1, Math.ceil(1000 / Math.max(1, room) / 5) * 5);
/** Up to this many letters are named in a note before an ellipsis. */
const MAX_LETTERS_NAMED = 8;

const pathData = (rings: readonly LightRing[], closed = true) => rings.map((ring) => `M${ring.map(([x, z]) => `${x.toFixed(2)} ${z.toFixed(2)}`).join("L")}${closed ? "Z" : ""}`).join("");

/** An outline taken for a sign, and where it came from: a body in the design, whose place the sign takes, or a drawing. */
export type LightLettersSelection = { id: string; name: string };
type Taken = { outline: LightOutline; name: string; bodyId: string | null };

/** The sign seen from the front, lit: its walls, the light in its room, the LEDs of the strip, and red where the strip has no room. */
function LightLettersPicture({ plan }: { plan: LightLettersPlan }) {
  const { picture, box } = plan;
  const frame = useMemo(() => {
    const width = box.maxX - box.minX;
    const height = box.maxZ - box.minZ;
    const edge = 0.04 * Math.max(width, height) + 2;
    return { x: box.minX - edge, z: box.minZ - edge, width: width + 2 * edge, height: height + 2 * edge };
  }, [box]);
  const paths = useMemo(() => ({
    base: pathData(picture.base),
    letters: pathData(picture.letters),
    room: pathData(picture.room),
    narrow: pathData(picture.narrow),
    openings: pathData(picture.openings),
    holes: pathData(picture.holes),
    strip: pathData(picture.strip, false),
  }), [picture]);
  // The dots stand for the LEDs of a usual strip, 60 to the metre, but never so many that they run into one another.
  const dot = Math.max(frame.width / 170, 1.2);
  return (
    <svg viewBox={`${frame.x} ${frame.z} ${frame.width} ${frame.height}`} role="img" aria-label={t("lightLetters.preview")} data-testid="light-letters-picture">
      <path className="light-letters-base" d={paths.base} />
      <path className="light-letters-wall" d={paths.letters} fillRule="evenodd" />
      <path className="light-letters-opening" d={paths.openings} />
      <path className="light-letters-room" d={paths.room} fillRule="evenodd" />
      <path className="light-letters-narrow" d={paths.narrow} fillRule="evenodd" />
      <path className="light-letters-strip" d={paths.strip} strokeWidth={dot} strokeDasharray={`0 ${Math.max(1000 / 60, 2.2 * dot).toFixed(2)}`} />
      <path className="light-letters-hole" d={paths.holes} strokeWidth={dot / 3} />
    </svg>
  );
}

/**
 * The light letters window: the shape library's Light letters opens it. Type the words, or take the outline of the selected
 * body or of an SVG drawing; the picture shows the sign lit, with the way of the LED strip and, in red, the strokes it is
 * too wide for. The button makes the sign's parts on the plate, laid out to print or put together.
 *
 * Opened again for a sign from its properties panel (`editing`), the window starts with the sign's own settings and its
 * button makes the sign anew where it stands.
 */
export function LightLettersPanel({ workspace, editing = null, selection, onTakeSelection, onClose, onCreate }: {
  workspace: WorkplaneWorkspaceSettings;
  editing?: { id: string; record: LightLettersRecord } | null;
  /** The body whose outline can be taken, if one is selected. */
  selection: LightLettersSelection | null;
  /** Reads that body's outline seen from above, or throws with a sentence. */
  onTakeSelection: (id: string) => Promise<LightOutline>;
  onClose: () => void;
  onCreate: (settings: LightLettersSettings, outline: LightOutline | null, bodyId: string | null, onProgress: (done: number, total: number) => void) => Promise<string | void>;
}) {
  useLanguage();
  const printerPlay = usePrinterPlay();
  // Taken once, when the window opens: the editor gives it a new key for another sign.
  const [start] = useState(() => editing?.record ?? null);
  const [settings, setSettings] = useState<LightLettersSettings>(() => start?.settings ?? { ...LIGHT_LETTERS_DEFAULTS, clearance: printerPlayStart("lightLetters.clearance", getPrinterPlay()) ?? LIGHT_LETTERS_DEFAULTS.clearance });
  const [taken, setTaken] = useState<Taken | null>(() => (start?.outline ? { outline: start.outline, name: "", bodyId: null } : null));
  const [plan, setPlan] = useState<LightLettersPlan | null>(null);
  const [ownWidth, setOwnWidth] = useState(() => !LIGHT_LETTER_STRIP_WIDTHS.some((width) => width === (start?.settings.strip ?? LIGHT_LETTERS_DEFAULTS.strip)));
  const [fontRound, setFontRound] = useState(0);
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const aliveRef = useRef(true);
  const readRunRef = useRef(0);
  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);
  useEffect(() => onCustomFontsChanged(() => setFontRound((round) => round + 1)), []);

  const busy = progress !== null;
  const change = (patch: Partial<LightLettersSettings>) => {
    setError("");
    setSettings((current) => ({ ...current, ...patch }));
  };
  const outline = settings.source === "outline" ? taken?.outline ?? null : null;

  // The sign worked out anew a moment after a setting last changed, once the letters are here.
  useEffect(() => {
    let wanted = true;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          await loadLightLetterFonts(settings);
          const runtime = await getManifoldRuntime();
          if (wanted) setPlan(lightLettersPlan(runtime, settings, outline));
        } catch (reason) {
          if (wanted) setError(localizedThrownError(reason, t("lightLetters.failed")));
        }
      })();
    }, PLAN_PAUSE);
    return () => {
      wanted = false;
      window.clearTimeout(timer);
    };
  }, [settings, outline, fontRound]);

  const length = (value: number) => formatLengthWithUnit(value, { ...workspace, accuracy: Math.min(workspace.accuracy, 1) as WorkplaneWorkspaceSettings["accuracy"] });
  const named = (letters: readonly string[]) => {
    const different = [...new Set(letters)];
    return different.slice(0, MAX_LETTERS_NAMED).join(", ") + (different.length > MAX_LETTERS_NAMED ? ", …" : "");
  };

  const read = async (work: () => Promise<Taken & { height: number }>) => {
    const run = ++readRunRef.current;
    setError("");
    setReading(true);
    try {
      const { height, ...found } = await work();
      if (!aliveRef.current || readRunRef.current !== run) return;
      setTaken(found);
      change({ source: "outline", height: lightOutlineHeight(height) });
    } catch (reason) {
      if (aliveRef.current && readRunRef.current === run) setError(localizedThrownError(reason, t("lightLetters.outlineUnreadable")));
    } finally {
      if (aliveRef.current && readRunRef.current === run) setReading(false);
    }
  };
  const takeSelection = () => {
    if (!selection) return;
    void read(async () => {
      const found = await onTakeSelection(selection.id);
      const zs = found.rings.flatMap((ring) => ring.map(([, z]) => z));
      return { outline: found, name: selection.name, bodyId: selection.id, height: zs.reduce((most, z) => Math.max(most, z), -Infinity) - zs.reduce((least, z) => Math.min(least, z), Infinity) };
    });
  };
  const chooseFile = (file: File) => {
    void read(async () => {
      const found = lightOutlineFromSvg(await file.text());
      return { outline: found.outline, name: file.name, bodyId: null, height: found.height };
    });
  };

  const create = async () => {
    setError("");
    setProgress({ done: 0, total: plan?.parts.length ?? 0 });
    try {
      await onCreate(settings, outline, settings.source === "outline" ? taken?.bodyId ?? null : null, (done, total) => { if (aliveRef.current) setProgress({ done, total }); });
    } catch (reason) {
      if (aliveRef.current) setError(localizedThrownError(reason, t("lightLetters.failed")));
    } finally {
      if (aliveRef.current) setProgress(null);
    }
  };

  const slider = (key: LightLetterNumber, options: { label?: string; hint?: string; coarse?: { step: number; max: number }; percent?: boolean } = {}) => {
    const { min, max, step } = LIGHT_LETTER_LIMITS[key];
    return (
      <EdgeModifierSlider
        key={key}
        label={options.label ?? t(`lightLetters.${key}` as "lightLetters.height")}
        hint={options.hint ?? t(`lightLetters.${key}Hint` as "lightLetters.heightHint")}
        value={settings[key]}
        min={min}
        max={max}
        step={step}
        coarse={options.coarse}
        workspace={workspace}
        {...(options.percent ? { unit: "%" } : { length: true })}
        disabled={busy}
        onChange={(value) => change({ [key]: value })}
      />
    );
  };
  const choice = <Option extends string>(label: string, hint: string, name: string, options: readonly Option[], value: Option, text: (option: Option) => string, choose: (option: Option) => void) => (
    <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={label}>
      <span {...settingHintProps(label, hint)}>{label}</span>
      <div className={`shell-opening-options${options.length === 3 ? " light-letters-three" : ""}`}>
        {options.map((option) => (
          <button key={option} type="button" role="radio" aria-checked={value === option} className={value === option ? "active" : ""} disabled={busy} data-testid={`light-letters-${name}-${option}`} onClick={() => choose(option)}>
            {text(option)}
          </button>
        ))}
      </div>
    </div>
  );
  const heading = (text: string) => <strong className="light-letters-section">{text}</strong>;

  const problem = plan ? lightLettersProblemText(plan, settings) : null;
  const missing = settings.source === "text" ? missingFontHint(settings.text, settings.font, { multiline: true }) : undefined;
  const made = plan && !plan.problem ? plan : null;
  const narrow = made?.letters.filter((letter) => letter.fit !== "all" && !letter.solid) ?? [];
  const neverFits = narrow.some((letter) => letter.fitHeight === null);
  const solid = made?.letters.filter((letter) => letter.solid) ?? [];
  /** The largest part as it is laid out, against the plate. */
  const tooLarge = useMemo(() => {
    if (!made || !(workspace.width > 0) || !(workspace.depth > 0)) return false;
    return made.parts.some(({ box }) => {
      const [width, depth] = [box.maxX - box.minX, box.maxZ - box.minZ];
      return !(width <= workspace.width && depth <= workspace.depth) && !(depth <= workspace.width && width <= workspace.depth);
    });
  }, [made, workspace.width, workspace.depth]);
  const parts = made ? lightLetterPoses(made, settings).size - made.parts.filter(({ role }) => role === "face").length : 0;
  const notes: { id: string; text: string; warning?: boolean }[] = !made ? [] : [
    { id: "size", text: [t("lightLetters.note.size", { width: length(made.box.maxX - made.box.minX), height: length(made.box.maxZ - made.box.minZ), parts }), made.stripLength > 0 ? t("lightLetters.note.strip", { length: length(Math.ceil(made.stripLength / 10) * 10) }) : ""].filter(Boolean).join(" · ") },
    ...(settings.stripPlace === "back" ? [{ id: "light", text: t("lightLetters.note.light", { room: length(made.lightRoom), count: ledsPerMetre(made.lightRoom).toLocaleString(numberLocale()) }) }] : []),
    ...(narrow.length ? [{ id: "narrow", warning: true, text: neverFits ? t("lightLetters.note.narrowNever", { letters: named(narrow.map(({ label }) => label)) }) : t("lightLetters.note.narrow", { letters: named(narrow.map(({ label }) => label)), height: length(leastLengthShown(Math.max(...narrow.map(({ fitHeight }) => fitHeight ?? 0)), workspace)) }) }] : []),
    ...(solid.length ? [{ id: "solid", warning: true, text: t("lightLetters.note.solid", { letters: named(solid.map(({ label }) => label)) }) }] : []),
    ...(made.withoutMount.length ? [{ id: "mount", warning: true, text: t("lightLetters.note.noMount", { letters: named(made.withoutMount) }) }] : []),
    ...(made.withoutCable.length ? [{ id: "cable", warning: true, text: t("lightLetters.note.noCable", { letters: named(made.withoutCable) }) }] : []),
    ...(made.ledgeWall !== null ? [{ id: "ledge", warning: true, text: t("lightLetters.note.noLedge", { wall: length(leastLengthShown(made.ledgeWall, workspace)) }) }] : []),
    ...(made.withoutThrough.length ? [{ id: "through", warning: true, text: t("lightLetters.note.noThrough", { letters: named(made.withoutThrough) }) }] : []),
    ...(tooLarge ? [{ id: "plate", warning: true, text: t("lightLetters.note.plate", { width: length(workspace.width), depth: length(workspace.depth) }) }] : []),
  ];
  const plated = settings.base === "contour" || settings.base === "plate";

  return (
    <MovableToolPanel className="top-action-panel import-action-panel icon-tag-panel tool-insert-panel light-letters-panel" ariaLabel={t("shape.lightLetters")}>
      {(handleProps) => (<>
      <header className="movable" title={t("panel.moveHint")} {...handleProps}>
        <div className="top-action-heading">
          <strong>{t("shape.lightLetters")}</strong>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink chapter="text" section="lightLetters" />
          <button type="button" aria-label={t("panel.close", { title: t("shape.lightLetters") })} onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </header>
      <div className="top-action-body">
        <p>{t("lightLetters.hint")}</p>
        {choice(t("lightLetters.source"), t("lightLetters.sourceHint"), "source", LIGHT_LETTER_SOURCES, settings.source, (option) => t(`lightLetters.source.${option}`), (source) => change({ source }))}
        {settings.source === "text" ? (<>
          <label className="qr-code-text">
            <span {...settingHintProps(t("lightLetters.text"), t("lightLetters.textHint", { count: MAX_LIGHT_LETTERS_TEXT, lines: MAX_LIGHT_LETTERS_LINES }))}>{t("lightLetters.text")}</span>
            <textarea value={settings.text} rows={2} maxLength={MAX_LIGHT_LETTERS_TEXT} disabled={busy} data-testid="light-letters-text" onChange={(event) => change({ text: lightLettersText(event.currentTarget.value) })} />
            {missing ? <small className="qr-code-warning" role="status">{missing}</small> : null}
          </label>
          <FontPicker
            label={t("prop.font")}
            value={settings.font}
            options={textFontOptions(settings.font)}
            sample={settings.text.split("\n")[0]}
            disabled={busy}
            onChange={(font) => {
              if (font === FONT_MANAGER_OPTION) requestFontManager();
              else change({ font });
            }}
          />
        </>) : (<>
          <input
            ref={inputRef}
            type="file"
            accept=".svg,image/svg+xml"
            hidden
            data-testid="light-letters-file"
            onChange={(event) => {
              const chosen = event.currentTarget.files?.[0] ?? null;
              event.currentTarget.value = "";
              if (chosen) chooseFile(chosen);
            }}
          />
          <button className="open-lyl-project-button" type="button" disabled={busy || reading || !selection} data-testid="light-letters-selection" onClick={takeSelection}>
            <span className="open-lyl-project-icon"><Heart size={18} /></span>
            <span>
              <strong>{t("lightLetters.useSelection")}</strong>
              <small>{selection ? t(editing ? "lightLetters.outlineFrom" : "lightLetters.selectionHint", { name: selection.name }) : t("lightLetters.noSelection")}</small>
            </span>
          </button>
          <button className="open-lyl-project-button" type="button" disabled={busy || reading} onClick={() => inputRef.current?.click()}>
            <span className="open-lyl-project-icon"><FolderOpen size={18} /></span>
            <span>
              <strong>{t("lightLetters.browse")}</strong>
              <small>{taken ? (taken.name ? t("lightLetters.outlineFrom", { name: taken.name }) : t("lightLetters.outlineKept")) : "SVG"}</small>
            </span>
          </button>
        </>)}
        <div className="light-letters-preview">
          {plan && plan.picture.letters.length ? <LightLettersPicture plan={plan} /> : null}
        </div>
        <div className="light-letters-notes" role="status" data-testid="light-letters-notes">
          {notes.map((note) => <small key={note.id} className={`qr-code-note${note.warning ? " light-letters-warning" : ""}`} data-testid={`light-letters-note-${note.id}`}>{note.text}</small>)}
        </div>
        {slider("height", { label: t(settings.source === "outline" ? "lightLetters.outlineHeight" : "lightLetters.height"), hint: settings.source === "outline" ? "" : undefined, coarse: { step: 5, max: 300 } })}
        {settings.source === "text" ? slider("spacing", { label: t("prop.textSpacing"), hint: t("prop.textSpacingHint"), coarse: { step: 1, max: 60 }, percent: true }) : null}
        {settings.source === "text" && settings.text.trim().includes("\n") ? choice(t("lightLetters.align"), t("textBlock.linesHint", { max: settings.text.split("\n").length }), "align", LIGHT_LETTER_ALIGNS, settings.align, (option) => t(`textBlock.align.${option}`), (align) => change({ align })) : null}
        {slider("depth", { coarse: { step: 1, max: 60 } })}
        {slider("wall")}
        {plated ? null : slider("back", { coarse: { step: 0.2, max: 5 } })}

        {heading(t("lightLetters.section.cover"))}
        {choice(t("lightLetters.cover"), t(`lightLetters.coverHint.${settings.cover}`), "cover", LIGHT_LETTER_COVERS, settings.cover, (option) => t(`lightLetters.cover.${option}`), (cover) => change({ cover }))}
        <small className="qr-code-note">{t(`lightLetters.coverHint.${settings.cover}`)}</small>
        {slider("coverThickness")}
        {slider("clearance")}
        {fromPrinterPlay("lightLetters.clearance", settings.clearance, printerPlay) ? <small className="qr-code-note">{t("printerPlay.fromFitTest")}</small> : null}
        {slider("grip")}

        {heading(t("lightLetters.section.strip"))}
        <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lightLetters.strip")}>
          <span {...settingHintProps(t("lightLetters.strip"), t("lightLetters.stripHint"))}>{t("lightLetters.strip")}</span>
          <div className="shell-opening-options light-letters-widths">
            {LIGHT_LETTER_STRIP_WIDTHS.map((width) => (
              <button key={width} type="button" role="radio" aria-checked={!ownWidth && settings.strip === width} className={!ownWidth && settings.strip === width ? "active" : ""} disabled={busy} data-testid={`light-letters-strip-${width}`} onClick={() => { setOwnWidth(false); change({ strip: width }); }}>
                {/* Strips are sold in mm everywhere: 13/64 in is on no reel. */}
                {`${width} mm`}
              </button>
            ))}
            <button type="button" role="radio" aria-checked={ownWidth} className={ownWidth ? "active" : ""} disabled={busy} data-testid="light-letters-strip-own" onClick={() => setOwnWidth(true)}>
              {t("lightLetters.stripOwn")}
            </button>
          </div>
        </div>
        {ownWidth ? slider("strip") : null}
        {slider("stripHeight")}
        {choice(t("lightLetters.stripPlace"), t(`lightLetters.stripPlaceHint.${settings.stripPlace}`), "place", LIGHT_LETTER_STRIP_PLACES, settings.stripPlace, (option) => t(`lightLetters.stripPlace.${option}`), (stripPlace) => change({ stripPlace }))}
        <small className="qr-code-note">{t(`lightLetters.stripPlaceHint.${settings.stripPlace}`)}</small>
        {settings.stripPlace === "back" ? choice(t("lightLetters.guide"), t("lightLetters.guideHint"), "guide", LIGHT_LETTER_GUIDES, settings.guide, (option) => t(`lightLetters.guide.${option}`), (guide) => change({ guide })) : null}

        {heading(t("lightLetters.section.mounting"))}
        {choice(t("lightLetters.cable"), t("lightLetters.cableHint"), "cable", LIGHT_LETTER_CABLES, settings.cable, (option) => t(`lightLetters.cable.${option}`), (cable) => change({ cable }))}
        {choice(t("lightLetters.through"), t("lightLetters.throughHint"), "through", LIGHT_LETTER_THROUGHS, settings.through, (option) => t(`lightLetters.through.${option}`), (through) => change({ through }))}
        {/* Openings for the strip are as wide as the strip, whatever the cable. */}
        {slider("cableDiameter", settings.through === "strip" ? { hint: "" } : {})}
        {choice(t("lightLetters.mount"), t("lightLetters.mountHint"), "mount", LIGHT_LETTER_MOUNTS, settings.mount, (option) => t(`lightLetters.mount.${option}`), (mount) => change({ mount }))}
        {settings.mount === "none" ? null : slider("screw")}
        {choice(t("lightLetters.base"), t("lightLetters.baseHint"), "base", LIGHT_LETTER_BASES, settings.base, (option) => t(`lightLetters.base.${option}`), (base) => change({ base }))}
        {settings.base === "letters" ? null : slider("baseThickness", { hint: "" })}
        {settings.base === "bar" ? slider("barWidth", { hint: "" }) : null}
        {plated ? slider("margin", { hint: "", coarse: { step: 1, max: 40 } }) : null}

        {heading(t("lightLetters.section.layout"))}
        {choice(t("lightLetters.layout"), t("lightLetters.layoutHint"), "layout", LIGHT_LETTER_LAYOUTS, settings.layout, (option) => t(`lightLetters.layout.${option}`), (layout) => change({ layout }))}
        {settings.layout === "assembled" ? (
          <label className="qr-code-check">
            <input type="checkbox" checked={settings.lit} disabled={busy} data-testid="light-letters-lit" onChange={(event) => change({ lit: event.currentTarget.checked })} />
            <span {...settingHintProps(t("lightLetters.lit"), t("lightLetters.litHint"))}>{t("lightLetters.lit")}</span>
          </label>
        ) : null}
        <small className="qr-code-note">{t("lightLetters.safety")}</small>
        {error || problem ? <p className="icon-tag-error" role="alert">{error || problem}</p> : null}
        <div className="light-letters-footer">
          <button className="icon-tag-ok" type="button" disabled={busy || reading || !made} data-testid="light-letters-ok" onClick={() => void create()}>
            {progress ? t("lightLetters.building", { done: Math.min(progress.total, progress.done + 1), total: progress.total }) : start ? t("lightLetters.update") : t("lightLetters.ok")}
          </button>
        </div>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
