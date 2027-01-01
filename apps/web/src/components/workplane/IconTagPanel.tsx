"use client";

import { FolderOpen, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { MovableToolPanel } from "@/components/workplane/MovableToolPanel";
import { DEFAULT_ICON_TAG_FINISHED_WIDTH, iconWidthForFinishedWidth, MAX_ICON_TAG_FINISHED_WIDTH, MIN_ICON_TAG_FINISHED_WIDTH } from "@/lib/iconTag";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { t } from "@/lib/i18n";
import { localizedThrownError } from "@/lib/userErrors";
import { parseLengthInput } from "@/lib/measurementUnits";
import { iconSourceFromFile, PICTURE_FILE_ACCEPT, pictureHasTransparency, tracedIconSource, type IconPart, type IconSource } from "@/lib/pictureIcon";
import { useLanguage } from "@/lib/useLanguage";
import { settingHintProps } from "@/lib/settingHelpCard";

const PARTS: readonly IconPart[] = ["dark", "light", "whole"];

const errorText = (reason: unknown) => localizedThrownError(reason);

/**
 * The icon tag window: the shape library's Icon tag opens it. Browse for an SVG, PNG or JPG file,
 * see it, set how wide the finished tag is (Discussion #2059: at its widest point, without the key
 * ring tab; the icon is worked out from it), and OK makes the tag in the name tag's layers on the plate. A
 * picture is traced into an outline first (#359); the preview then shows the outline, and a switch
 * chooses whether its dark part, its light part or, on a transparent background, the whole of it
 * (Discussion #3059) becomes the icon.
 *
 * "Another file" on a tag's card opens it too, with the picture chosen there: then it only asks for the part, the tag
 * keeps its width.
 */
export function IconTagPanel({ replacing, onClose, onCreate }: {
  replacing?: { source: IconSource; fileName: string };
  onClose: () => void;
  onCreate: (source: IconSource, width: number) => Promise<void>;
}) {
  useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(true);
  const chooseRunRef = useRef(0);
  const creatingRef = useRef(false);
  // Set here, not only at the start: in the dev server React mounts every panel twice (strict mode), and the flag stayed false.
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);
  const [fileName, setFileName] = useState(replacing?.fileName ?? "");
  const [source, setSource] = useState<IconSource | null>(replacing?.source ?? null);
  const [preview, setPreview] = useState<string | null>(null);
  const [width, setWidth] = useState(String(DEFAULT_ICON_TAG_FINISHED_WIDTH));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The picture is the SVG itself, or the traced outline, shown by the browser; its address goes when it does.
  useEffect(() => {
    if (!source) return;
    const url = URL.createObjectURL(new Blob([source.svg], { type: "image/svg+xml" }));
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [source]);
  const picture = source?.picture;
  // Without transparency the whole picture is only its rectangle.
  const wholeOffered = useMemo(() => Boolean(picture && pictureHasTransparency(picture)), [picture]);
  const parsed = parseLengthInput(width);
  const widthOk = Number.isFinite(parsed) && parsed >= MIN_ICON_TAG_FINISHED_WIDTH && parsed <= MAX_ICON_TAG_FINISHED_WIDTH;
  const choose = async (file: File) => {
    const run = ++chooseRunRef.current;
    setFileName(file.name);
    setSource(null);
    setPreview(null);
    setError("");
    setBusy(true);
    try {
      const next = await iconSourceFromFile(file);
      if (!mountedRef.current || chooseRunRef.current !== run) return;
      setSource(next);
    } catch (reason) {
      if (!mountedRef.current || chooseRunRef.current !== run) return;
      setError(errorText(reason));
    } finally {
      if (mountedRef.current && chooseRunRef.current === run) setBusy(false);
    }
  };
  const tracePart = (part: IconPart) => {
    if (!source || !picture || source.part === part) return;
    setError("");
    try {
      setSource(tracedIconSource(source.name, picture, part));
    } catch (reason) {
      // Nothing of that part: the switch shows it chosen, the preview is empty and OK waits.
      setSource({ name: source.name, svg: "", picture, part });
      setError(errorText(reason));
    }
  };
  const ready = Boolean(source?.svg) && (widthOk || Boolean(replacing)) && !busy;
  const create = async () => {
    if (!source || !ready || creatingRef.current) return;
    creatingRef.current = true;
    setBusy(true);
    setError("");
    try {
      await onCreate(source, iconWidthForFinishedWidth(parsed));
    } catch (reason) {
      if (mountedRef.current) setError(errorText(reason));
    } finally {
      creatingRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  };
  return (
    <MovableToolPanel className="top-action-panel import-action-panel icon-tag-panel" ariaLabel={t("iconTag.title")}>
      {(handleProps) => (<>
      <header className="movable" title={t("panel.moveHint")} {...handleProps}>
        <div className="top-action-heading">
          <strong>{t("iconTag.title")}</strong>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink chapter="text" section="iconTag" />
          <button type="button" aria-label={t("panel.close", { title: t("iconTag.title") })} onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </header>
      <div className="top-action-body">
        <p>{t(replacing ? "iconTag.partHint" : "iconTag.hint")}</p>
        <input
          ref={inputRef}
          type="file"
          accept={`.svg,image/svg+xml,${PICTURE_FILE_ACCEPT}`}
          hidden
          data-testid="icon-tag-file"
          onChange={(event) => {
            const chosen = event.currentTarget.files?.[0] ?? null;
            event.currentTarget.value = "";
            if (chosen) void choose(chosen);
          }}
        />
        <button className="open-lyl-project-button" type="button" onClick={() => inputRef.current?.click()} disabled={busy}>
          <span className="open-lyl-project-icon"><FolderOpen size={18} /></span>
          <span>
            <strong>{t("iconTag.browse")}</strong>
            <small>{fileName || t("iconTag.noFile")}</small>
          </span>
        </button>
        <div className="icon-tag-preview" aria-label={t("iconTag.preview")}>
          {preview && source?.svg ? <img src={preview} alt={fileName} /> : <span className="icon-tag-preview-empty" aria-hidden="true">SVG</span>}
        </div>
        {source && picture ? (
          <div className="edge-modifier-field shell-openings icon-tag-part" role="radiogroup" aria-label={t("iconTag.part")}>
            <span title={t("iconTag.partHint")} {...settingHintProps(t("iconTag.part"), t("iconTag.partHint"))}>{t("iconTag.part")}</span>
            <div className="shell-opening-options">
              {PARTS.map((part) => (
                <button
                  key={part}
                  type="button"
                  role="radio"
                  aria-checked={source.part === part}
                  className={source.part === part ? "active" : ""}
                  disabled={busy || (part === "whole" && !wholeOffered)}
                  onClick={() => tracePart(part)}
                >
                  {t(`iconTag.part.${part}`)}
                </button>
              ))}
            </div>
            {wholeOffered ? null : <small>{t("iconTag.wholeNeedsTransparent")}</small>}
          </div>
        ) : null}
        {replacing ? null : (
          <label className="icon-tag-width">
            <span {...settingHintProps(t("iconTag.width"), t("iconTag.finishedWidthHint", { min: MIN_ICON_TAG_FINISHED_WIDTH, max: MAX_ICON_TAG_FINISHED_WIDTH }))}>{t("iconTag.width")}</span>
            <input
              type="text"
              inputMode="decimal"
              data-wheel-step="mm"
              data-wheel-min={MIN_ICON_TAG_FINISHED_WIDTH}
              data-wheel-max={MAX_ICON_TAG_FINISHED_WIDTH}
              value={width}
              disabled={busy}
              aria-invalid={!widthOk}
              onChange={(event) => setWidth(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter") void create();
                else if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  markEscapeHandled(event.nativeEvent);
                  event.currentTarget.blur();
                }
              }}
            />
            <small>{t("iconTag.finishedWidthHint", { min: MIN_ICON_TAG_FINISHED_WIDTH, max: MAX_ICON_TAG_FINISHED_WIDTH })}</small>
          </label>
        )}
        {error ? <p className="icon-tag-error" role="alert">{error}</p> : null}
        <button className="icon-tag-ok" type="button" disabled={!ready} onClick={() => void create()}>
          {busy && source ? t("iconTag.building") : t("iconTag.ok")}
        </button>
      </div>
      </>)}
    </MovableToolPanel>
  );
}
