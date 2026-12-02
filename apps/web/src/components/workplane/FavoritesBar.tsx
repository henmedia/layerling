"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, PanelTop, PictureInPicture2, Star, StarOff } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CAMERA_BAR_PANEL, CameraBarHandle } from "@/components/workplane/CameraBarHandle";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import {
  FAVORITES_BAR_POSITION_KEY,
  MAX_FAVORITES,
  favoriteColumns,
  moveFavoriteTool,
  moveFavoriteToolTo,
  setFavoriteTool,
  setFavoritesCollapsed,
  setFavoritesColumns,
  setFavoritesFloating,
  type FavoriteTools,
} from "@/lib/favoriteTools";
import { t } from "@/lib/i18n";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";

/** One favourite as the ribbon draws it: its button, made where the tool is known, and the group it comes from. */
export type FavoriteItem = { id: string; label: string; group?: string; node: ReactNode };

const DRAG_TYPE = "application/x-layerling-favorite";

/**
 * The favourites' buttons, each in a slot that can be dragged onto another to change the order. A slot carries the
 * colour of the group its tool comes from, so a favourite looks as it does in its own group.
 */
function FavoriteSlots({ items, vertical }: { items: FavoriteItem[]; vertical: boolean }) {
  const [over, setOver] = useState<string | null>(null);
  const dropOn = (event: DragEvent<HTMLDivElement>, target: string) => {
    const id = event.dataTransfer.getData(DRAG_TYPE);
    setOver(null);
    if (!id || id === target) return;
    event.preventDefault();
    const ids = items.map((item) => item.id);
    // In the ribbon the slot lays its button out as if it were not there (display: contents) and has no box of its own:
    // the button is measured.
    const rect = (event.currentTarget.firstElementChild ?? event.currentTarget).getBoundingClientRect();
    // Dropped on the far half of a button, the favourite goes after it.
    const after = vertical ? event.clientY > rect.top + rect.height / 2 : event.clientX > rect.left + rect.width / 2;
    const without = ids.filter((entry) => entry !== id);
    const index = without.indexOf(target) + (after ? 1 : 0);
    moveFavoriteToolTo(id, index);
  };
  return (
    <>
      {items.map((item) => (
        <div
          key={item.id}
          className={`favorite-slot${over === item.id ? " drop-target" : ""}`}
          data-favorite-slot={item.id}
          data-group={item.group}
          draggable
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData(DRAG_TYPE, item.id);
          }}
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            if (over !== item.id) setOver(item.id);
          }}
          onDragLeave={() => setOver((current) => (current === item.id ? null : current))}
          onDrop={(event) => dropOn(event, item.id)}
        >
          {item.node}
        </div>
      ))}
    </>
  );
}

/**
 * The favourites as a group of the ribbon, beside File (Discussion #2327). Its name is a grip: dragged down into the
 * view, the group comes off the ribbon and floats there; the button at its end does the same with a click.
 */
export function FavoritesRibbonGroup({ items, foldBox, sectionProps }: {
  items: FavoriteItem[];
  /** The one button the group shows while the ribbon has folded it. */
  foldBox: ReactNode;
  sectionProps: Record<string, unknown>;
}) {
  const pressRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    pressRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const press = pressRef.current;
    pressRef.current = null;
    if (!press || press.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < 12) return;
    const stage = document.querySelector<HTMLElement>(".workplane-stage");
    const rect = stage?.getBoundingClientRect();
    if (!stage || !rect || event.clientY < rect.top || event.clientY > rect.bottom || event.clientX < rect.left || event.clientX > rect.right) return;
    // The bar floats where the grip was let go, its handle under the pointer.
    try {
      window.localStorage.setItem(FAVORITES_BAR_POSITION_KEY, JSON.stringify({
        left: Math.round(event.clientX - rect.left - stage.clientLeft - 24),
        top: Math.round(event.clientY - rect.top - stage.clientTop - 12),
      }));
    } catch {
      // Without storage the bar floats at its usual spot.
    }
    setFavoritesFloating(true);
  };
  return (
    <div className="toolbar-section favorites-section" data-group="favorites" {...sectionProps}>
      <div
        className="toolbar-section-label favorites-section-grip"
        title={t("favorites.dragOut")}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { pressRef.current = null; }}
      >
        {t("favorites.title")}
      </div>
      {foldBox}
      <div className="toolbar-section-tools">
        <FavoriteSlots items={items} vertical={false} />
        <button
          className="toolbar-icon favorites-float-button"
          type="button"
          aria-label={t("favorites.float")}
          title={t("favorites.float")}
          onClick={() => setFavoritesFloating(true)}
        >
          <PictureInPicture2 aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/** The element the floating bar is put into: the 3D view's stage, found again when the view is built anew. */
function useStageElement(anchor: HTMLElement | null) {
  const [stage, setStage] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const find = () => {
      const root = anchor?.closest(".layerling-editor") ?? document;
      const next = root.querySelector<HTMLElement>(".workplane-stage");
      setStage((current) => (current === next ? current : next));
    };
    find();
    const observer = typeof MutationObserver === "undefined" ? null : new MutationObserver(find);
    const root = anchor?.closest(".layerling-editor");
    if (root) observer?.observe(root, { childList: true, subtree: true });
    return () => observer?.disconnect();
  }, [anchor]);
  return stage;
}

/**
 * The favourites floating over the 3D view, a bar like the measure bar: its first button folds it, a drag on that button
 * moves it, a double click puts it back at its usual spot. The grip at its corner sets how many buttons stand side by
 * side, from one column to one row. Dropped on the ribbon, it goes back there.
 */
export function FavoritesFloatingBar({ items, favorites, anchor }: { items: FavoriteItem[]; favorites: FavoriteTools; anchor: HTMLElement | null }) {
  const stage = useStageElement(anchor);
  if (!stage) return null;
  return createPortal(<FloatingBar items={items} favorites={favorites} />, stage);
}

/**
 * Moved like the view bar. Its usual spot is low on the left, clear of the status message beside the view cube; moved,
 * it is placed from the top, so its bottom has to let go.
 */
const FAVORITES_BAR_PANEL: MovablePanelOptions = { ...CAMERA_BAR_PANEL, floatingStyle: { bottom: "auto" } };

function FloatingBar({ items, favorites }: { items: FavoriteItem[]; favorites: FavoriteTools }) {
  const move = useMovablePanel<HTMLDivElement>(FAVORITES_BAR_POSITION_KEY, FAVORITES_BAR_PANEL);
  const columns = favoriteColumns(favorites.columns, items.length);
  const vertical = columns === 1 && items.length > 1;
  const name = t("favorites.title");
  const toolsRef = useRef<HTMLDivElement>(null);
  const resizeRef = useRef<{ pointerId: number; left: number; slot: number; columns: number } | null>(null);
  const [liveColumns, setLiveColumns] = useState<number | null>(null);
  const shownColumns = liveColumns ?? columns;
  // A bar pulled wider near the right edge would run out of the view: it is put back inside once it has its new width.
  const { moved, moveTo, currentPosition } = move;
  useLayoutEffect(() => {
    if (!moved) return;
    const position = currentPosition();
    if (position) moveTo({ left: position.left, top: position.top });
    // Only when the width changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownColumns, items.length]);
  const onResizeDown = (event: ReactPointerEvent<HTMLSpanElement>) => {
    if (event.button !== 0) return;
    const tools = toolsRef.current;
    const first = tools?.querySelector<HTMLElement>(".favorite-slot");
    if (!tools || !first) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const slot = first.getBoundingClientRect().width || 40;
    resizeRef.current = { pointerId: event.pointerId, left: tools.getBoundingClientRect().left, slot, columns };
  };
  const onResizeMove = (event: ReactPointerEvent<HTMLSpanElement>) => {
    const resize = resizeRef.current;
    if (!resize || resize.pointerId !== event.pointerId) return;
    const next = Math.max(1, Math.min(items.length, Math.round((event.clientX - resize.left) / resize.slot)));
    setLiveColumns(next);
  };
  const onResizeUp = (event: ReactPointerEvent<HTMLSpanElement>) => {
    const resize = resizeRef.current;
    if (!resize || resize.pointerId !== event.pointerId) return;
    resizeRef.current = null;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    const next = liveColumns ?? resize.columns;
    setLiveColumns(null);
    // As many columns as buttons is "one row", which stays one row when more favourites come.
    setFavoritesColumns(next >= items.length ? 0 : next);
  };
  // Let go over the ribbon, the bar goes back into it. Kept inside the view, the bar itself never reaches the ribbon,
  // so the pointer decides.
  const onHandleUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const toolbar = document.querySelector<HTMLElement>(".secondary-toolbar");
    const rect = toolbar?.getBoundingClientRect();
    if (!rect || event.clientY > rect.bottom || event.clientY < rect.top) return;
    try {
      window.localStorage.removeItem(FAVORITES_BAR_POSITION_KEY);
    } catch {
      // Nothing kept, nothing to forget.
    }
    setFavoritesFloating(false);
  };
  return (
    <div
      ref={move.panelRef}
      className={`camera-controls measure-bar favorites-bar ${favorites.collapsed ? "collapsed" : ""} ${move.dragging ? "moving" : ""} ${vertical ? "vertical" : ""}`}
      style={move.style}
      role="toolbar"
      aria-label={name}
      data-help-section="ribbonButtons"
      onPointerUpCapture={(event) => {
        if (move.dragging && (event.target as Element).closest(".camera-controls-handle")) onHandleUp(event);
      }}
    >
      <CameraBarHandle
        move={move}
        collapsed={favorites.collapsed}
        onToggle={() => setFavoritesCollapsed(!favorites.collapsed)}
        name={name}
        showLabel={`${name}: ${t("camera.showShort")}`}
        hideLabel={`${name}: ${t("camera.hideShort")}`}
      />
      {favorites.collapsed ? null : (
        <>
          <div
            ref={toolsRef}
            className="camera-group favorites-tools"
            style={{ gridTemplateColumns: `repeat(${shownColumns}, auto)` }}
          >
            <FavoriteSlots items={items} vertical={vertical} />
          </div>
          <div className="favorites-bar-foot">
            <button
              className="favorites-dock-button"
              type="button"
              aria-label={t("favorites.dock")}
              title={t("favorites.dock")}
              onClick={() => {
                try {
                  window.localStorage.removeItem(FAVORITES_BAR_POSITION_KEY);
                } catch {
                  // Nothing kept, nothing to forget.
                }
                setFavoritesFloating(false);
              }}
            >
              <PanelTop size={16} aria-hidden="true" />
            </button>
            <GuideHelpLink section="ribbonButtons" iconSize={14} />
            {items.length > 1 ? (
              <span
                className="favorites-resize-grip"
                role="separator"
                aria-orientation="vertical"
                title={t("favorites.resize")}
                onPointerDown={onResizeDown}
                onPointerMove={onResizeMove}
                onPointerUp={onResizeUp}
                onPointerCancel={() => { resizeRef.current = null; setLiveColumns(null); }}
              />
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

/** What a right click on a button of the ribbon or of the favourites offers. */
export type FavoriteMenuState = { id: string; label: string; x: number; y: number; inBar: boolean };

export function FavoriteContextMenu({ menu, favorites, onClose }: { menu: FavoriteMenuState; favorites: FavoriteTools; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState({ left: menu.x, top: menu.y });
  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    setSpot({
      left: Math.max(8, Math.min(menu.x, window.innerWidth - box.width - 8)),
      top: Math.max(8, Math.min(menu.y, window.innerHeight - box.height - 8)),
    });
  }, [menu.x, menu.y]);
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    const closeOnKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("keydown", closeOnKey);
    window.addEventListener("resize", onClose);
    window.addEventListener("blur", onClose);
    ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      window.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("keydown", closeOnKey);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);
  const isFavorite = favorites.ids.includes(menu.id);
  const index = favorites.ids.indexOf(menu.id);
  const upright = favorites.floating && favoriteColumns(favorites.columns, favorites.ids.length) === 1;
  const run = (action: () => void) => () => {
    action();
    onClose();
  };
  const entry = (label: string, icon: ReactNode, action: () => void, disabled = false) => (
    <button type="button" role="menuitem" disabled={disabled} onClick={run(action)}>
      {icon}
      <span>{label}</span>
    </button>
  );
  return createPortal(
    <div ref={ref} className="favorite-context-menu" role="menu" aria-label={menu.label} style={{ left: spot.left, top: spot.top }} onContextMenu={(event) => event.preventDefault()}>
      <div className="favorite-context-menu-title">{menu.label}</div>
      {isFavorite
        ? entry(t("favorites.remove"), <StarOff size={16} aria-hidden="true" />, () => setFavoriteTool(menu.id, false))
        : entry(t("favorites.add"), <Star size={16} aria-hidden="true" />, () => setFavoriteTool(menu.id, true), favorites.ids.length >= MAX_FAVORITES)}
      {isFavorite && menu.inBar ? (
        <>
          {entry(upright ? t("favorites.moveUp") : t("favorites.moveLeft"), upright ? <ArrowUp size={16} aria-hidden="true" /> : <ArrowLeft size={16} aria-hidden="true" />, () => moveFavoriteTool(menu.id, -1), index <= 0)}
          {entry(upright ? t("favorites.moveDown") : t("favorites.moveRight"), upright ? <ArrowDown size={16} aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />, () => moveFavoriteTool(menu.id, 1), index >= favorites.ids.length - 1)}
          {favorites.floating
            ? entry(t("favorites.dock"), <PanelTop size={16} aria-hidden="true" />, () => setFavoritesFloating(false))
            : entry(t("favorites.float"), <PictureInPicture2 size={16} aria-hidden="true" />, () => setFavoritesFloating(true))}
        </>
      ) : null}
    </div>,
    document.body,
  );
}
