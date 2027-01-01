"use client";

import { FolderOpen, Heart, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { FontPicker } from "@/components/workplane/FontPicker";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { callOffGeometryTask, lightLettersPlanOffThread } from "@/lib/geometryWorker";
import { lightLetterPoses, lightLettersProblemText, lightOutlineFromSvg, loadLightLetterFonts } from "@/lib/editorLightLetters";
import { FONT_MANAGER_OPTION, requestFontManager } from "@/lib/fontManagerEvents";
import { numberLocale, t } from "@/lib/i18n";
import {
  LIGHT_LETTER_ALIGNS,
  LIGHT_LETTER_BASES,
  LIGHT_LETTER_CABLES,
  LIGHT_LETTER_CORNERS,
  LIGHT_LETTER_COVERS,
  LIGHT_LETTER_FLOORS,
  LIGHT_LETTER_FORMS,
  LIGHT_LETTER_GUIDES,
  LIGHT_LETTER_LAYOUTS,
  LIGHT_LETTER_LIMITS,
  LIGHT_LETTER_MOUNTS,
  LIGHT_LETTER_SOURCES,
  LIGHT_LETTER_STANDS,
  LIGHT_LETTER_STRIP_PLACES,
  LIGHT_LETTER_STRIP_WIDTHS,
  LIGHT_LETTER_THROUGHS,
  LIGHT_LETTER_TUBES,
  LIGHT_LETTER_WAYS,
  LIGHT_LETTERS_DEFAULTS,
  lightLettersStart,
  lightLettersText,
  lightHeightInForm,
  lightOutlineHeight,
  lightOutlineMeasure,
  MAX_LIGHT_LETTERS_LINES,
  MAX_LIGHT_LETTERS_TEXT,
  type LightLetterForm,
  type LightLetterNumber,
  type LightLetterSpot,
  type LightLettersRecord,
  type LightLettersSettings,
  type LightOutline,
  type LightRing,
} from "@/lib/lightLetters";
import type { LightLettersPlan } from "@/lib/lightLettersPlan";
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

type Handle = { kind: LightLetterSpot["kind"]; letter: number; x: number; z: number };

/** What the handles do: put to another place, or taken away. */
type Handling = { onMove?: (index: number, x: number, z: number) => void; onRemove?: (index: number) => void };

/** Keys handled by the preview's draggable dots: kept from the 3D editor behind the panel (ShellWallsPlan.tsx). */
const HANDLE_KEYS = new Set(["Delete", "Backspace", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);
const keepHandleKeys = (event: React.KeyboardEvent<SVGSVGElement>) => {
  if (event.ctrlKey || event.metaKey || event.altKey || !HANDLE_KEYS.has(event.key)) return;
  event.preventDefault();
  event.stopPropagation();
  event.nativeEvent.stopPropagation();
};

/** Dots on a picture that are taken with the mouse, a finger or the arrow keys and put elsewhere. */
function PictureHandles({ handles, radius, onMove, onRemove }: { handles: readonly Handle[]; radius: number } & Handling) {
  const [held, setHeld] = useState<{ index: number; x: number; z: number } | null>(null);
  const place = (event: React.PointerEvent<SVGCircleElement>) => {
    const matrix = event.currentTarget.ownerSVGElement?.getScreenCTM();
    if (!matrix) return null;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return { x, z: y };
  };
  const dots = useRef<(SVGCircleElement | null)[]>([]);
  const grab = (handle: Handle, index: number) => ({
    onPointerDown: (event: React.PointerEvent<SVGCircleElement>) => {
      event.preventDefault();
      event.stopPropagation();
      dots.current[index]?.focus();
      event.currentTarget.setPointerCapture(event.pointerId);
      setHeld({ index, x: handle.x, z: handle.z });
    },
    onPointerMove: (event: React.PointerEvent<SVGCircleElement>) => {
      const to = held?.index === index ? place(event) : null;
      if (to) setHeld({ index, ...to });
    },
    onPointerUp: () => {
      if (held?.index === index && Math.hypot(held.x - handle.x, held.z - handle.z) > 0.3) onMove?.(index, held.x, held.z);
      setHeld(null);
    },
    onPointerCancel: () => setHeld(null),
    onDoubleClick: () => onRemove?.(index),
  });
  // A finger gets a wider zone around each dot (globals.css), below all the dots, so that none covers another one.
  const reaches = handles.map((handle, index) => <circle key={`reach-${index}`} className="light-letters-reach" cx={handle.x} cy={handle.z} r={radius * 3} aria-hidden="true" {...grab(handle, index)} />);
  return [...reaches, ...handles.map((handle, index) => {
    const at = held?.index === index ? held : handle;
    return (
      <circle
        key={index}
        ref={(dot) => { dots.current[index] = dot; }}
        className={`light-letters-handle${held?.index === index ? " held" : ""}`}
        cx={at.x}
        cy={at.z}
        r={radius}
        role="button"
        tabIndex={0}
        aria-label={t(`lightLetters.place.${handle.kind}`)}
        data-testid={`light-letters-handle-${handle.kind}-${index}`}
        {...grab(handle, index)}
        onKeyDown={(event) => {
          if (event.ctrlKey || event.metaKey || event.altKey) return;
          const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
          if (!way && event.key !== "Delete" && event.key !== "Backspace") return;
          event.preventDefault();
          event.stopPropagation();
          event.nativeEvent.stopPropagation();
          if (way) onMove?.(index, handle.x + way[0] * (event.shiftKey ? 5 : 1), handle.z + way[1] * (event.shiftKey ? 5 : 1));
          else {
            // Keep focus on the preview SVG so a second Delete does not fall through to the 3D scene.
            event.currentTarget.ownerSVGElement?.focus({ preventScroll: true });
            onRemove?.(index);
          }
        }}
      >
        <title>{t(`lightLetters.place.${handle.kind}`)}</title>
      </circle>
    );
  })];
}

/** The sign seen from the front, lit: its walls, the light in its room, the LEDs of the strip or the tube, and red where they have no room. */
function LightLettersPicture({ plan, tube, ...handling }: { plan: LightLettersPlan; /** How wide the tube in its channels is, or null for housings. */ tube: number | null } & Handling) {
  const { picture, box } = plan;
  const frame = useMemo(() => {
    const width = box.maxX - box.minX;
    const height = box.maxZ - box.minZ;
    const edge = 0.04 * Math.max(width, height) + 2;
    return { x: box.minX - edge, z: box.minZ - edge, width: width + 2 * edge, height: height + 2 * edge };
  }, [box]);
  const paths = useMemo(() => ({
    sockets: pathData(picture.sockets),
    base: pathData(picture.base),
    letters: pathData(picture.letters),
    room: pathData(picture.room),
    narrow: pathData(picture.narrow),
    openings: pathData(picture.openings),
    holes: pathData(picture.holes),
    strip: pathData(picture.strip, false),
    tubes: pathData(picture.tubes, false),
    tight: pathData(picture.tight, false),
  }), [picture]);
  // The dots stand for the LEDs of a usual strip, 60 to the metre, but never so many that they run into one another.
  const dot = Math.max(frame.width / 170, 1.2);
  return (
    <svg viewBox={`${frame.x} ${frame.z} ${frame.width} ${frame.height}`} role="group" aria-label={t("lightLetters.preview")} tabIndex={-1} data-testid="light-letters-picture" onKeyDown={keepHandleKeys}>
      <path className="light-letters-socket" d={paths.sockets} strokeWidth={dot / 4} />
      <path className="light-letters-base" d={paths.base} />
      <path className="light-letters-wall" d={paths.letters} fillRule="evenodd" />
      <path className="light-letters-opening" d={paths.openings} />
      <path className={tube === null ? "light-letters-room" : "light-letters-channel"} d={paths.room} fillRule="evenodd" />
      <path className="light-letters-narrow" d={paths.narrow} fillRule="evenodd" />
      <path className="light-letters-strip" d={paths.strip} strokeWidth={dot} strokeDasharray={`0 ${Math.max(1000 / 60, 2.2 * dot).toFixed(2)}`} />
      {tube === null ? null : (<>
        <path className="light-letters-tube" d={paths.tubes} strokeWidth={tube} data-testid="light-letters-tubes" />
        <path className="light-letters-tight" d={paths.tight} strokeWidth={Math.max(tube, 1.5 * dot)} data-testid="light-letters-tight" />
      </>)}
      <path className="light-letters-hole" d={paths.holes} strokeWidth={dot / 3} />
      <PictureHandles handles={picture.handles} radius={Math.max(frame.width / 60, frame.height / 32)} {...handling} />
    </svg>
  );
}

const standHandles = (plan: LightLettersPlan): Handle[] => plan.picture.stands.flatMap(({ letter, screws, exits }) => [
  ...screws.map(({ x, z }): Handle => ({ kind: "standScrew", letter, x, z })),
  ...exits.map(({ x, z }): Handle => ({ kind: "standCable", letter, x, z })),
]);

/** The sockets seen from above, their front below: where the letters go in, the screws, and where the cable comes out. */
function LightStandsPicture({ plan, screw, ...handling }: { plan: LightLettersPlan; screw: number } & Handling) {
  const { stands } = plan.picture;
  const minX = Math.min(...stands.map(({ box }) => box.minX));
  const maxX = Math.max(...stands.map(({ box }) => box.maxX));
  const { minZ, maxZ } = stands[0].box;
  const edge = 0.04 * (maxX - minX) + 4;
  const [width, height] = [maxX - minX + 2 * edge, maxZ - minZ + 2 * edge];
  return (
    <svg viewBox={`${minX - edge} ${minZ - edge} ${width} ${height}`} role="group" aria-label={t("lightLetters.standPreview")} tabIndex={-1} data-testid="light-letters-stand-picture" onKeyDown={keepHandleKeys}>
      {stands.map(({ box, slots, screws }, index) => (
        <g key={index}>
          <rect className="light-letters-socket" x={box.minX} y={box.minZ} width={box.maxX - box.minX} height={box.maxZ - box.minZ} strokeWidth={width / 500} />
          <path className="light-letters-opening" d={pathData(slots)} />
          {screws.map(({ x, z }, hole) => <circle key={hole} className="light-letters-hole" cx={x} cy={z} r={screw / 2 + 0.5} strokeWidth={width / 500} />)}
        </g>
      ))}
      <PictureHandles handles={standHandles(plan)} radius={Math.max(width / 60, height / 26)} {...handling} />
    </svg>
  );
}

/**
 * The light letters window: the shape library's Light letters opens it. Type the words, or take the outline of the selected
 * body or of an SVG drawing; the picture shows the sign lit, with the way of the LED strip and, in red, the strokes it is
 * too wide for. The button makes the sign's parts on the plate, laid out to print or put together.
 *
 * The same window makes open channels for an LED tube in place of housings; the shape library's LED tube holder opens it with
 * them chosen (`form`). Then a drawn line can be taken too, and the picture shows the tube with the bends it cannot take.
 *
 * Opened again for a sign from its properties panel (`editing`), the window starts with the sign's own settings and its
 * button makes the sign anew where it stands.
 */
export function LightLettersPanel({ workspace, editing = null, form = "box", selection, onTakeSelection, onClose, onCreate }: {
  workspace: WorkplaneWorkspaceSettings;
  editing?: { id: string; record: LightLettersRecord } | null;
  /** What a new sign starts as. */
  form?: LightLetterForm;
  /** The body whose outline can be taken, if one is selected. */
  selection: LightLettersSelection | null;
  /** Reads that body's outline seen from above, or throws with a sentence. */
  onTakeSelection: (id: string) => Promise<LightOutline>;
  onClose: () => void;
  onCreate: (settings: LightLettersSettings, outline: LightOutline | null, bodyId: string | null, onProgress: (done: number, total: number) => void, plan?: LightLettersPlan | null) => Promise<string | void>;
}) {
  useLanguage();
  const printerPlay = usePrinterPlay();
  // Taken once, when the window opens: the editor gives it a new key for another sign.
  const [start] = useState(() => editing?.record ?? null);
  const [settings, setSettings] = useState<LightLettersSettings>(() => start?.settings ?? { ...LIGHT_LETTERS_DEFAULTS, ...lightLettersStart(form, form === "channel" ? "outline" : "text"), source: form === "channel" ? "outline" : "text", clearance: printerPlayStart("lightLetters.clearance", getPrinterPlay()) ?? LIGHT_LETTERS_DEFAULTS.clearance });
  const [taken, setTaken] = useState<Taken | null>(() => (start?.outline ? { outline: start.outline, name: "", bodyId: null } : null));
  const [planned, setPlanned] = useState<{ plan: LightLettersPlan; key: string; outline: LightOutline | null; fontRound: number } | null>(null);
  const plan = planned?.plan ?? null;
  const [ownWidth, setOwnWidth] = useState(() => !LIGHT_LETTER_STRIP_WIDTHS.some((width) => width === (start?.settings.strip ?? LIGHT_LETTERS_DEFAULTS.strip)));
  const [ownTube, setOwnTube] = useState(() => !LIGHT_LETTER_TUBES.some(([width, height]) => width === (start?.settings ?? LIGHT_LETTERS_DEFAULTS).tube && height === (start?.settings ?? LIGHT_LETTERS_DEFAULTS).tubeHeight));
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
  const channel = settings.form === "channel";
  /** Drawn lines in the outline, which a channel can follow. */
  const drawn = Boolean(outline?.lines);
  /** Housings or channels: each with its own way for the wires, and a drawing with lines as large as it was. */
  const build = (next: LightLetterForm) => {
    if (next === settings.form) return;
    change({ ...lightLettersStart(next, settings.source), height: lightHeightInForm(outline, settings.height, settings.form, next) });
  };

  // Layout and glow do not affect the 2D plan: toggling them skips recomputing lightLettersPlan.
  const planKey = useMemo(() => {
    const { layout: _layout, lit: _lit, ...forPlan } = settings;
    return JSON.stringify(forPlan);
  }, [settings]);
  const planSettingsRef = useRef(settings);
  planSettingsRef.current = settings;

  // The sign worked out anew off the main thread a moment after a setting last changed, once the letters are here.
  useEffect(() => {
    const controller = new AbortController();
    const current = planSettingsRef.current;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          await loadLightLetterFonts(current);
          if (controller.signal.aborted) return;
          const next = await lightLettersPlanOffThread(current, outline, controller.signal, true);
          if (!controller.signal.aborted) setPlanned({ plan: next, key: planKey, outline, fontRound });
        } catch (reason) {
          if (!controller.signal.aborted) setError(localizedThrownError(reason, t("lightLetters.failed")));
        }
      })();
    }, PLAN_PAUSE);
    return () => {
      window.clearTimeout(timer);
      callOffGeometryTask(controller, !aliveRef.current);
    };
  }, [planKey, outline, fontRound]);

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
      // A drawn line is what its channel follows, whatever was chosen for the outline before.
      change({ source: "outline", height: lightOutlineHeight(height), ...(found.outline.lines ? { way: "outline" } : {}) });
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
      return { outline: found, name: selection.name, bodyId: selection.id, height: lightOutlineMeasure(found, settings.form) };
    });
  };
  const chooseFile = (file: File) => {
    void read(async () => {
      const found = lightOutlineFromSvg(await file.text(), settings.form);
      return { outline: found.outline, name: file.name, bodyId: null, height: found.height };
    });
  };

  const create = async () => {
    setError("");
    const reusable = planned && !planned.plan.problem && planned.key === planKey && planned.outline === outline && planned.fontRound === fontRound ? planned.plan : null;
    setProgress({ done: 0, total: reusable?.parts.length ?? plan?.parts.length ?? 0 });
    try {
      await onCreate(settings, outline, settings.source === "outline" ? taken?.bodyId ?? null : null, (done, total) => { if (aliveRef.current) setProgress({ done, total }); }, reusable);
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
  /** Every place of a kind as it is now, chosen by hand from here on, one of them moved, taken away or added. */
  const placed = (kinds: readonly LightLetterSpot["kind"][], handles: readonly Handle[]) => {
    const share = (value: number, from: number, to: number) => Math.min(1, Math.max(0, (value - from) / Math.max(1e-6, to - from)));
    const spots = handles.filter(({ kind }) => kinds.includes(kind)).flatMap(({ kind, letter, x, z }): LightLetterSpot[] => {
      const box = kind === "cable" || kind === "mount" ? plan?.picture.boxes[letter] : plan?.picture.stands.find((stand) => stand.letter === letter)?.box;
      return box ? [{ kind, letter, x: share(x, box.minX, box.maxX), y: share(z, box.minZ, box.maxZ) }] : [];
    });
    change({ places: [...settings.places.filter(({ kind }) => !kinds.includes(kind)), ...spots] });
  };
  /** The letter, or the socket, a place lies on or is nearest to. */
  const nearest = <Box extends { minX: number; maxX: number; minZ: number; maxZ: number }>(boxes: readonly Box[], x: number, z: number) => boxes.reduce((best, box, index) => {
    const off = (one: Box) => Math.hypot(Math.max(one.minX - x, 0, x - one.maxX), Math.max(one.minZ - z, 0, z - one.maxZ));
    return off(box) < off(boxes[best]) ? index : best;
  }, 0);
  const handlingOf = (handles: readonly Handle[], stand: boolean): Handling => ({
    onMove: (index, x, z) => {
      if (busy || !plan) return;
      const letter = stand ? plan.picture.stands[nearest(plan.picture.stands.map(({ box }) => box), x, z)].letter : nearest(plan.picture.boxes, x, z);
      placed([handles[index].kind], handles.map((handle, at) => (at === index ? { ...handle, letter, x, z } : handle)));
    },
    onRemove: (index) => {
      if (busy) return;
      const { kind } = handles[index];
      if (handles.filter((handle) => handle.kind === kind).length > 1) placed([kind], handles.filter((_, at) => at !== index));
      else change({ places: settings.places.filter((spot) => spot.kind !== kind), ...(kind === "cable" ? { cable: "none" } : kind === "mount" ? { mount: "none" } : kind === "standScrew" ? { standScrews: false } : { standCable: false }) });
    },
  });
  /** One more hole, in the middle of the first letter that has none of its kind. */
  const addPlace = (kind: "cable" | "mount") => {
    if (!plan) return;
    const { handles, boxes } = plan.picture;
    const letter = Math.max(0, boxes.findIndex((_, index) => !handles.some((handle) => handle.kind === kind && handle.letter === index)));
    const { minX, maxX, minZ, maxZ } = boxes[letter];
    const same = handles.filter((handle) => handle.kind === kind);
    const spots = [...same, { kind, letter, x: (minX + maxX) / 2, z: minZ + (kind === "cable" ? 0.7 : 0.2) * (maxZ - minZ) }];
    const share = ({ letter: of, x, z }: Handle): LightLetterSpot => ({ kind, letter: of, x: Math.min(1, Math.max(0, (x - boxes[of].minX) / (boxes[of].maxX - boxes[of].minX))), y: Math.min(1, Math.max(0, (z - boxes[of].minZ) / (boxes[of].maxZ - boxes[of].minZ))) });
    change({ places: [...settings.places.filter((spot) => spot.kind !== kind), ...spots.map(share)], ...(kind === "cable" ? { cable: settings.cable === "none" ? "first" : settings.cable } : { mount: settings.mount === "none" ? "screws" : settings.mount }) });
  };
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
    return made.parts.some(({ box, role, bottom, top }) => {
      const [width, depth] = [box.maxX - box.minX, role === "stand" ? top - bottom : box.maxZ - box.minZ];
      return !(width <= workspace.width && depth <= workspace.depth) && !(depth <= workspace.width && width <= workspace.depth);
    });
  }, [made, workspace.width, workspace.depth]);
  const parts = made ? lightLetterPoses(made, settings).size - made.parts.filter(({ role }) => role === "face").length : 0;
  /** The pieces of tube to cut, letter by letter: whole mm, rounded down, as a piece too long does not go in. */
  const tubePieces = useMemo(() => {
    const byLetter = new Map<number, { label: string; lengths: number[] }>();
    made?.tubes.forEach(({ letter, label, length: long }) => {
      const entry = byLetter.get(letter) ?? { label, lengths: [] };
      entry.lengths.push(settings.cutStep > 0 ? long : Math.floor(long));
      byLetter.set(letter, entry);
    });
    return [...byLetter.values()];
  }, [made, settings.cutStep]);
  const notes: { id: string; text: string; warning?: boolean }[] = !made ? [] : channel ? [
    { id: "size", text: t("lightLetters.note.size", { width: length(made.box.maxX - made.box.minX), height: length(made.box.maxZ - made.box.minZ), parts }) },
    ...(made.tubes.length ? [
      { id: "tubes", text: t("lightLetters.note.tubes", { count: made.tubes.length, length: length(Math.ceil(made.stripLength / 10) * 10) }) },
      { id: "pieces", text: t("lightLetters.note.tubePieces", { pieces: tubePieces.map(({ label, lengths }) => `${label}: ${lengths.map(length).join(" + ")}`).join(" · ") }) },
    ] : []),
    ...(narrow.length ? [{ id: "narrow", warning: true, text: neverFits ? t("lightLetters.note.tightNever", { letters: named(narrow.map(({ label }) => label)) }) : t("lightLetters.note.tight", { letters: named(narrow.map(({ label }) => label)), height: length(leastLengthShown(Math.max(...narrow.map(({ fitHeight }) => fitHeight ?? 0)), workspace)) }) }] : []),
    ...(made.withoutTube.length ? [{ id: "short", warning: true, text: t("lightLetters.note.noTube", { letters: named(made.withoutTube) }) }] : []),
  ] : [
    { id: "size", text: [t("lightLetters.note.size", { width: length(made.box.maxX - made.box.minX), height: length(made.box.maxZ - made.box.minZ), parts }), made.stripLength > 0 ? t("lightLetters.note.strip", { length: length(Math.ceil(made.stripLength / 10) * 10) }) : ""].filter(Boolean).join(" · ") },
    ...(settings.stripPlace === "back" ? [{ id: "light", text: t("lightLetters.note.light", { room: length(made.lightRoom), count: ledsPerMetre(made.lightRoom).toLocaleString(numberLocale()) }) }] : []),
    ...(narrow.length ? [{ id: "narrow", warning: true, text: neverFits ? t("lightLetters.note.narrowNever", { letters: named(narrow.map(({ label }) => label)) }) : t("lightLetters.note.narrow", { letters: named(narrow.map(({ label }) => label)), height: length(leastLengthShown(Math.max(...narrow.map(({ fitHeight }) => fitHeight ?? 0)), workspace)) }) }] : []),
    ...(solid.length ? [{ id: "solid", warning: true, text: t("lightLetters.note.solid", { letters: named(solid.map(({ label }) => label)) }) }] : []),
  ];
  if (made) notes.push(
    ...(made.withoutMount.length ? [{ id: "mount", warning: true, text: t("lightLetters.note.noMount", { letters: named(made.withoutMount) }) }] : []),
    ...(made.withoutCable.length ? [{ id: "cable", warning: true, text: t("lightLetters.note.noCable", { letters: named(made.withoutCable) }) }] : []),
    ...(made.ledgeWall !== null ? [{ id: "ledge", warning: true, text: t("lightLetters.note.noLedge", { wall: length(leastLengthShown(made.ledgeWall, workspace)) }) }] : []),
    ...(made.withoutThrough.length ? [{ id: "through", warning: true, text: t("lightLetters.note.noThrough", { letters: named(made.withoutThrough) }) }] : []),
    ...(made.withoutFootWay.length ? [{ id: "foot", warning: true, text: t("lightLetters.note.noFootWay", { letters: named(made.withoutFootWay) }) }] : []),
    ...(made.withoutFoot.length ? [{ id: "footless", warning: true, text: t("lightLetters.note.noFoot", { letters: named(made.withoutFoot) }) }] : []),
    ...(made.standsWithoutScrews ? [{ id: "standScrews", warning: true, text: t("lightLetters.note.noStandScrew") }] : []),
    ...(settings.stand !== "none" && settings.base === "letters" && new Set(made.letters.map(({ line }) => line)).size > 1 ? [{ id: "standLines", warning: true, text: t("lightLetters.note.standLines") }] : []),
    ...(tooLarge ? [{ id: "plate", warning: true, text: t("lightLetters.note.plate", { width: length(workspace.width), depth: length(workspace.depth) }) }] : []),
  );
  const plated = settings.base === "contour" || settings.base === "plate";
  const title = t(channel ? "shape.tubeHolder" : "shape.lightLetters");
  const playNote = fromPrinterPlay("lightLetters.clearance", settings.clearance, printerPlay) ? <small className="qr-code-note">{t("printerPlay.fromFitTest")}</small> : null;
  /** What a channel needs in place of a housing's depth, cover and strip: the tube, how it bends, and the channel round it. */
  const tubeSettings = () => (<>
    {heading(t("lightLetters.section.tube"))}
    <div className="edge-modifier-field shell-openings" role="radiogroup" aria-label={t("lightLetters.tubeSize")}>
      <span {...settingHintProps(t("lightLetters.tubeSize"), t("lightLetters.tubeSizeHint"))}>{t("lightLetters.tubeSize")}</span>
      <div className="shell-opening-options light-letters-widths">
        {LIGHT_LETTER_TUBES.map(([width, high]) => {
          const chosen = !ownTube && settings.tube === width && settings.tubeHeight === high;
          return (
            <button key={width} type="button" role="radio" aria-checked={chosen} className={chosen ? "active" : ""} disabled={busy} data-testid={`light-letters-tube-${width}`} onClick={() => { setOwnTube(false); change({ tube: width, tubeHeight: high }); }}>
              {/* Like the strips, tubes are sold in mm everywhere. */}
              {`${width} × ${high}`}
            </button>
          );
        })}
        <button type="button" role="radio" aria-checked={ownTube} className={ownTube ? "active" : ""} disabled={busy} data-testid="light-letters-tube-own" onClick={() => setOwnTube(true)}>
          {t("lightLetters.stripOwn")}
        </button>
      </div>
    </div>
    {ownTube ? <>{slider("tube")}{slider("tubeHeight")}</> : null}
    {slider("proud")}
    {slider("bend", { coarse: { step: 1, max: 60 } })}
    {choice(t("lightLetters.corners"), t("lightLetters.cornersHint"), "corners", LIGHT_LETTER_CORNERS, settings.corners, (option) => t(`lightLetters.corners.${option}`), (corners) => change({ corners }))}
    {slider("endRoom")}
    {slider("cutStep", { coarse: { step: 0.5, max: 60 } })}

    {heading(t("lightLetters.section.channel"))}
    {slider("wall", { hint: "" })}
    {plated ? null : slider("back", { label: t("lightLetters.channelBack"), hint: "", coarse: { step: 0.2, max: 5 } })}
    {settings.base === "letters" ? choice(t("lightLetters.channelFloor"), t("lightLetters.channelFloorHint"), "floor", LIGHT_LETTER_FLOORS, settings.channelFloor, (option) => t(`lightLetters.channelFloor.${option}`), (channelFloor) => change({ channelFloor })) : null}
    {slider("clearance", { label: t("lightLetters.tubeClearance"), hint: t("lightLetters.tubeClearanceHint") })}
    {playNote}
    {slider("grip", { hint: t("lightLetters.tubeGripHint") })}
  </>);

  return (
    <MovableToolPanel className="top-action-panel import-action-panel icon-tag-panel tool-insert-panel light-letters-panel" ariaLabel={title}>
      {(handleProps) => (<>
      <header className="movable" title={t("panel.moveHint")} {...handleProps}>
        <div className="top-action-heading">
          <strong>{title}</strong>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink chapter="text" section={channel ? "tubeHolder" : "lightLetters"} />
          <button type="button" aria-label={t("panel.close", { title })} onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </header>
      <div className="top-action-body">
        <p>{t(channel ? "lightLetters.channelHint" : "lightLetters.hint")}</p>
        {choice(t("lightLetters.form"), t("lightLetters.formHint"), "form", LIGHT_LETTER_FORMS, settings.form, (option) => t(`lightLetters.form.${option}`), build)}
        {choice(t("lightLetters.source"), t("lightLetters.sourceHint"), "source", LIGHT_LETTER_SOURCES, settings.source, (option) => t(`lightLetters.source.${option}`), (source) => change({ source, ...(channel ? { way: lightLettersStart("channel", source).way } : {}) }))}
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
          {channel ? <small className="qr-code-note">{t("lightLetters.lineTip")}</small> : null}
        </>)}
        {channel ? choice(t("lightLetters.way"), t("lightLetters.wayHint"), "way", LIGHT_LETTER_WAYS, outline && !outline.rings.length ? "outline" : settings.way, (option) => t(option === "outline" && drawn ? "lightLetters.way.line" : `lightLetters.way.${option}`), (way) => change({ way })) : null}
        <div className="light-letters-preview">
          {plan && plan.picture.letters.length ? <LightLettersPicture plan={plan} tube={channel ? settings.tube : null} {...handlingOf(plan.picture.handles, false)} /> : null}
        </div>
        <div className="light-letters-places">
          <button type="button" disabled={busy || !made} data-testid="light-letters-add-cable" onClick={() => addPlace("cable")}>{t("lightLetters.addCable")}</button>
          <button type="button" disabled={busy || !made} data-testid="light-letters-add-mount" onClick={() => addPlace("mount")}>{t("lightLetters.addMount")}</button>
          <button type="button" disabled={busy || !settings.places.length} data-testid="light-letters-places-reset" onClick={() => change({ places: [] })}>{t("lightLetters.placesReset")}</button>
        </div>
        <small className="qr-code-note">{t("lightLetters.placesHint")}</small>
        <div className="light-letters-notes" role="status" data-testid="light-letters-notes">
          {notes.map((note) => <small key={note.id} className={`qr-code-note${note.warning ? " light-letters-warning" : ""}`} data-testid={`light-letters-note-${note.id}`}>{note.text}</small>)}
        </div>
        {slider("height", { label: t(channel && drawn ? "lightLetters.lineLength" : settings.source === "outline" ? "lightLetters.outlineHeight" : "lightLetters.height"), hint: settings.source === "outline" ? "" : undefined, coarse: { step: 5, max: 300 } })}
        {settings.source === "text" ? slider("spacing", { label: t("prop.textSpacing"), hint: t("prop.textSpacingHint"), coarse: { step: 1, max: 60 }, percent: true }) : null}
        {settings.source === "text" && settings.text.trim().includes("\n") ? choice(t("lightLetters.align"), t("textBlock.linesHint", { max: settings.text.split("\n").length }), "align", LIGHT_LETTER_ALIGNS, settings.align, (option) => t(`textBlock.align.${option}`), (align) => change({ align })) : null}
        {channel ? tubeSettings() : (<>
        {slider("depth", { coarse: { step: 1, max: 60 } })}
        {slider("wall")}
        {plated ? null : slider("back", { coarse: { step: 0.2, max: 5 } })}

        {heading(t("lightLetters.section.cover"))}
        {choice(t("lightLetters.cover"), t(`lightLetters.coverHint.${settings.cover}`), "cover", LIGHT_LETTER_COVERS, settings.cover, (option) => t(`lightLetters.cover.${option}`), (cover) => change({ cover }))}
        <small className="qr-code-note">{t(`lightLetters.coverHint.${settings.cover}`)}</small>
        {settings.cover === "none" ? null : (<>
          {slider("coverThickness")}
          {slider("clearance")}
          {playNote}
          {slider("grip")}
        </>)}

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
        </>)}

        {heading(t("lightLetters.section.mounting"))}
        {choice(t("lightLetters.cable"), t(channel ? "lightLetters.tubeCableHint" : "lightLetters.cableHint"), "cable", LIGHT_LETTER_CABLES, settings.cable, (option) => t(channel && option === "every" ? "lightLetters.cable.everyEnd" : `lightLetters.cable.${option}`), (cable) => change({ cable }))}
        {/* A tube does not go through the walls of a channel: only its cable does. */}
        {choice(t("lightLetters.through"), t(channel ? "lightLetters.tubeThroughHint" : "lightLetters.throughHint"), "through", channel ? LIGHT_LETTER_THROUGHS.filter((option) => option !== "strip") : LIGHT_LETTER_THROUGHS, channel && settings.through === "strip" ? "cable" : settings.through, (option) => t(`lightLetters.through.${option}`), (through) => change({ through }))}
        {/* Openings for the strip are as wide as the strip, whatever the cable. */}
        {slider("cableDiameter", settings.through === "strip" && !channel ? { hint: "" } : {})}
        {choice(t("lightLetters.mount"), t("lightLetters.mountHint"), "mount", LIGHT_LETTER_MOUNTS, settings.mount, (option) => t(`lightLetters.mount.${option}`), (mount) => change({ mount }))}
        {settings.mount === "none" ? null : slider("screw")}
        {choice(t("lightLetters.base"), t("lightLetters.baseHint"), "base", LIGHT_LETTER_BASES, settings.base, (option) => t(`lightLetters.base.${option}`), (base) => change({ base }))}
        {settings.base === "letters" ? null : slider("baseThickness", { hint: "" })}
        {settings.base === "bar" ? slider("barWidth", { hint: "" }) : null}
        {plated ? slider("margin", { hint: "", coarse: { step: 1, max: 40 } }) : null}

        {heading(t("lightLetters.section.stand"))}
        {choice(t("lightLetters.stand"), t("lightLetters.standHint"), "stand", LIGHT_LETTER_STANDS, settings.stand, (option) => t(`lightLetters.stand.${option}`), (stand) => change({ stand, places: settings.places.filter(({ kind }) => kind === "cable" || kind === "mount"), ...(stand !== "none" && settings.stand === "none" && settings.cable === "first" && !settings.places.some(({ kind }) => kind === "cable") ? { cable: "none" } : {}) }))}
        {settings.stand === "none" ? null : (<>
          <small className="qr-code-note">{t("lightLetters.standHint")}</small>
          {plan && plan.picture.stands.length ? <div className="light-letters-preview light-letters-stand-preview"><LightStandsPicture plan={plan} screw={settings.screw} {...handlingOf(standHandles(plan), true)} /></div> : null}
          {slider("standHeight")}
          {slider("standDepth")}
          <label className="qr-code-check">
            <input type="checkbox" checked={settings.standCable} disabled={busy} data-testid="light-letters-stand-cable" onChange={(event) => change({ standCable: event.currentTarget.checked })} />
            <span {...settingHintProps(t("lightLetters.standCable"), t("lightLetters.standCableHint"))}>{t("lightLetters.standCable")}</span>
          </label>
          <label className="qr-code-check">
            <input type="checkbox" checked={settings.standScrews} disabled={busy} data-testid="light-letters-stand-screws" onChange={(event) => change({ standScrews: event.currentTarget.checked })} />
            <span {...settingHintProps(t("lightLetters.standScrews"), t("lightLetters.standScrewsHint"))}>{t("lightLetters.standScrews")}</span>
          </label>
          {settings.standScrews && settings.mount === "none" ? slider("screw") : null}
        </>)}

        {heading(t("lightLetters.section.layout"))}
        {choice(t("lightLetters.layout"), t("lightLetters.layoutHint"), "layout", LIGHT_LETTER_LAYOUTS, settings.layout, (option) => t(`lightLetters.layout.${option}`), (layout) => change({ layout }))}
        {settings.layout === "assembled" && !channel && settings.cover !== "none" ? (
          <label className="qr-code-check">
            <input type="checkbox" checked={settings.lit} disabled={busy} data-testid="light-letters-lit" onChange={(event) => change({ lit: event.currentTarget.checked })} />
            <span {...settingHintProps(t("lightLetters.lit"), t("lightLetters.litHint"))}>{t("lightLetters.lit")}</span>
          </label>
        ) : null}
        <small className="qr-code-note">{t("lightLetters.safety")}</small>
        {error || problem ? <p className="icon-tag-error" role="alert">{error || problem}</p> : null}
        <div className="light-letters-footer">
          <button className="icon-tag-ok" type="button" disabled={busy || reading || !made} data-testid="light-letters-ok" onClick={() => void create()}>
            {progress ? t("lightLetters.building", { done: Math.min(progress.total, progress.done + 1), total: progress.total }) : start ? t("lightLetters.update") : t(channel ? "lightLetters.tubeOk" : "lightLetters.ok")}
          </button>
        </div>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
