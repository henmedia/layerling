"use client";

import { ChevronDown, ChevronUp, ImageUp, Maximize2, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { drawLit, LithophanePhotoEditor, lithophanePhotoFromFile, type PhotoPlate } from "@/components/workplane/LithophanePhotoCard";
import { t } from "@/lib/i18n";
import { firstShadePhotos, SHADE_MAX_PHOTOS, normalizeShadePhoto, normalizeShadePhotos, shadePhotoProportions, shadePhotosBlocker, shadePhotosFitted, shadePlaces, shadePlate, shadeStretch, type ShadePhoto, type ShadePhotos } from "@/lib/lithophane/shade";
import type { LithophaneSettings } from "@/lib/lithophane/settings";
import { floorLayout, LIMITS as VASE_LIMITS, type VaseLayout } from "@/lib/vase/vase-geometry.mjs";
import type { VaseSettings } from "@/lib/vaseSettings";

/** One photo small, as it looks lit. */
function PhotoThumbnail({ plate }: { plate: PhotoPlate }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height, lithophane } = plate;
  useEffect(() => {
    if (canvas.current) drawLit(canvas.current, { width, height, lithophane });
  }, [width, height, lithophane]);
  return <canvas ref={canvas} aria-hidden="true" />;
}

/**
 * Photos in the wall of a lampshade (Discussion #2976), on a card of their own beside the lamp's: the photos small in a
 * row, the chosen one with everything a lithophane's photo has, and the rows for where they lie (ids "vaseShade." and
 * "vaseShadeMore." of the vase's property list). The sizes come from the shade as it is, so a new photo starts as large
 * as fits well.
 */
export function ShadePhotosCard({
  id,
  vase,
  frame,
  rows,
  photoRows,
  moreRows,
  disabled,
  open,
  onOpenChange,
  onChange,
  onInteractionActiveChange,
  formatLength,
}: {
  id: string;
  /** The vase in its frame: with its real height and diameter, and its photos as they are set. */
  vase: VaseSettings;
  frame: { width: number; depth: number; height: number };
  rows: ReactNode;
  /** The rows of the chosen photo's own settings. */
  photoRows: (photo: ShadePhoto, onChange: (change: LithophaneSettings) => void) => ReactNode;
  moreRows: ReactNode;
  disabled: boolean;
  open: boolean;
  onOpenChange: Dispatch<SetStateAction<boolean>>;
  /** New settings of the photos; null takes them off. */
  onChange: (photos: ShadePhotos | null) => void;
  onInteractionActiveChange: (active: boolean) => void;
  /** A length in the design's unit. */
  formatLength: (millimetres: number) => string;
}) {
  const settings = normalizeShadePhotos(vase.photoWall);
  const blocker = shadePhotosBlocker(vase);
  const [chosen, setChosen] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Goes up when a photo is taken out: another one is then in its place, and one still being read is for none of them. */
  const [taken, setTaken] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  useEffect(() => {
    setChosen(0);
    setFailed(false);
    return () => {
      request.current += 1;
    };
  }, [id]);
  useEffect(() => {
    if (disabled || blocker) request.current += 1;
  }, [disabled, blocker]);

  const layout = useMemo<VaseLayout | null>(() => (open ? floorLayout(vase) : null), [open, vase]);
  const places = useMemo(() => (layout ? shadePlaces(layout) : null), [layout]);
  const stretched = useMemo(() => Boolean(layout && places && shadeStretch(layout, frame)), [layout, places, frame]);
  const at = Math.min(chosen, (settings?.photos.length ?? 1) - 1);
  const width = places?.width ?? settings?.width ?? 0, height = places?.height ?? settings?.height ?? 0;
  const plates = useMemo(() => settings?.photos.map((photo) => shadePlate(settings, photo, { width, height })) ?? [], [settings, width, height]);
  const small = useMemo(() => settings?.photos.map((photo) => shadePlate(settings, photo, { width, height }, 1.5)) ?? [], [settings, width, height]);
  const newest = useRef({ settings, layout, lamp: vase.lamp, onChange });
  newest.current = { settings, layout, lamp: vase.lamp, onChange };

  const change = (patch: Partial<ShadePhotos>) => {
    if (settings) onChange(normalizeShadePhotos({ ...settings, ...patch }));
  };
  /** A photo's own settings changed. Pictures of one size take the first photo's proportions, so none of it is cut off. */
  const changePhoto = (index: number, patch: LithophaneSettings) => {
    if (!settings) return;
    const before = settings.photos[index], after = normalizeShadePhoto({ ...before, ...patch });
    const photos = settings.photos.map((photo, k) => (k === index ? after : photo));
    const was = shadePhotoProportions(before), is = shadePhotoProportions(after);
    const whole = Math.abs(settings.width / settings.height - was) < 0.02 * was;
    change({ photos, ...(index === 0 && settings.layout === "frames" && whole && Math.abs(is - was) > 1e-6 ? { width: settings.height * is } : {}) });
  };
  const load = async (file: File | undefined) => {
    if (!file || disabled) return;
    const token = ++request.current;
    try {
      const photo = normalizeShadePhoto({ photo: await lithophanePhotoFromFile(file) });
      if (request.current !== token) return;
      setFailed(false);
      const { settings: now, layout: wall, lamp, onChange: send } = newest.current;
      if (!now) {
        const first = firstShadePhotos(lamp, { photos: [photo] });
        send(wall ? shadePhotosFitted(wall, first) : first);
      } else if (now.photos.length < SHADE_MAX_PHOTOS) {
        // More photos than places: there is a place for each, as long as there may be more.
        send(normalizeShadePhotos({ ...now, photos: [...now.photos, photo], count: Math.max(now.count, now.photos.length + 1) }));
        setChosen(now.photos.length);
      }
    } catch {
      if (request.current === token) setFailed(true);
    }
  };

  const choose = (
    <input
      ref={input}
      type="file"
      accept="image/*"
      hidden
      data-testid="shade-file"
      onChange={(event) => {
        void load(event.target.files?.[0]);
        event.target.value = "";
      }}
    />
  );
  const problem = failed ? <p className="cylinder-wrap-hint lithophane-warning" role="alert">{t("lithophane.loadFailed")}</p> : null;
  return (
    <div className={`property-card ${open ? "" : "collapsed"}`} data-testid="shade-photos-card">
      <button className="property-card-header" type="button" aria-expanded={open} aria-controls={`shade-photos-${id}`} onClick={() => onOpenChange((current) => !current)}>
        <span>{t("shade.card")}</span>
        <ChevronUp className={open ? "" : "collapsed"} size={25} strokeWidth={2.8} />
      </button>
      {open ? (
        <div className="property-list" id={`shade-photos-${id}`}>
          {blocker ? <p id={`shade-blocked-${id}`} className="cylinder-wrap-hint lithophane-warning" role="alert" data-testid="shade-blocked">{t(`shade.blocked.${blocker}`)}</p> : null}
          {settings && layout && !blocker && !places ? <p className="cylinder-wrap-hint lithophane-warning" role="alert" data-testid="shade-no-room">{t("shade.noRoom")}</p> : null}
          {settings && stretched ? <p className="cylinder-wrap-hint lithophane-warning" role="alert" data-testid="shade-stretched">{t("shade.stretched", { width: formatLength(VASE_LIMITS.diameter![1]), height: formatLength(VASE_LIMITS.height![1]) })}</p> : null}
          {!settings ? (
            <>
              {choose}
              <button className="inspector-action-button" type="button" disabled={disabled || Boolean(blocker)} aria-describedby={blocker ? `shade-blocked-${id}` : undefined} title={blocker ? t(`shade.blocked.${blocker}`) : undefined} data-testid="shade-start" onClick={() => input.current?.click()}>
                <ImageUp size={17} strokeWidth={2.5} />
                <span>{t("shade.start")}</span>
              </button>
              <button className="inspector-action-button" type="button" disabled={disabled || Boolean(blocker)} aria-describedby={blocker ? `shade-blocked-${id}` : undefined} title={blocker ? t(`shade.blocked.${blocker}`) : undefined} data-testid="shade-sample" onClick={() => { request.current += 1; onChange(layout ? shadePhotosFitted(layout, firstShadePhotos(vase.lamp, {})) : firstShadePhotos(vase.lamp, {})); }}>
                <span>{t("shade.sample")}</span>
              </button>
              {problem}
              <p className="cylinder-wrap-hint">{t("shade.startHint")}</p>
            </>
          ) : (
            <>
              <div className="shade-photos" role="group" aria-label={t("shade.card")}>
                {small.map((plate, index) => (
                  <button key={index} type="button" className={index === at ? "selected" : ""} aria-pressed={index === at} aria-label={t("shade.photoNumber", { number: index + 1 })} title={t("shade.photoNumber", { number: index + 1 })} onClick={() => setChosen(index)}>
                    <PhotoThumbnail plate={plate} />
                  </button>
                ))}
                {settings.photos.length < SHADE_MAX_PHOTOS ? (
                  <button type="button" className="shade-photo-add" disabled={disabled} aria-label={t("shade.addPhoto")} title={t("shade.addPhoto")} data-testid="shade-add" onClick={() => input.current?.click()}>
                    <Plus size={20} strokeWidth={2.5} aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              {choose}
              {problem}
              <LithophanePhotoEditor
                // Another photo chosen is another photo edited: one still being read for the one before does not go into it.
                id={`${id}:${taken}:${at}`}
                plate={plates[at]}
                hint={places?.upsideDown ? t("shade.upsideDown") : undefined}
                disabled={disabled}
                onChange={(patch) => changePhoto(at, patch)}
                onInteractionActiveChange={onInteractionActiveChange}
              />
              {photoRows(settings.photos[at], (patch) => changePhoto(at, patch))}
              {settings.photos.length > 1 ? (
                <button
                  className="inspector-action-button"
                  type="button"
                  disabled={disabled}
                  data-testid="shade-remove-photo"
                  onClick={() => {
                    request.current += 1;
                    change({ photos: settings.photos.filter((_, index) => index !== at) });
                    setChosen(Math.max(0, at - 1));
                    setTaken((count) => count + 1);
                  }}
                >
                  <Trash2 size={17} strokeWidth={2.3} />
                  <span>{t("shade.removePhoto")}</span>
                </button>
              ) : null}
              {rows}
              {settings.layout === "frames" && layout && !blocker ? (
                <button className="inspector-action-button" type="button" disabled={disabled} data-testid="shade-fit" onClick={() => onChange(shadePhotosFitted(layout, settings, 1))}>
                  <Maximize2 size={16} strokeWidth={2.4} />
                  <span>{t("shade.fit")}</span>
                </button>
              ) : null}
              <button className="name-tag-more" type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen((current) => !current)}>
                <ChevronDown className={moreOpen ? "open" : ""} size={15} strokeWidth={2.6} />
                <span>{t(moreOpen ? "inspector.less" : "inspector.more")}</span>
              </button>
              {moreOpen ? moreRows : null}
              <button className="inspector-action-button" type="button" disabled={disabled} data-testid="shade-off" onClick={() => { request.current += 1; onChange(null); }}>
                <Trash2 size={17} strokeWidth={2.3} />
                <span>{t("shade.remove")}</span>
              </button>
              <p className="cylinder-wrap-hint" data-testid="shade-print-hint">{`${t("shade.printHint")} ${t("lithophane.ledHint")}`}</p>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
