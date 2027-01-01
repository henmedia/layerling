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
  readFavoriteTools,
  setFavoriteTool,
  setFavoritesCollapsed,
  setFavoritesColumns,
  setFavoritesFloating,
  type FavoriteTools,
} from "@/lib/favoriteTools";
import { t } from "@/lib/i18n";
import { editorKeysHeld } from "@/lib/editorKeyTargets";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { moveMenuFocus } from "@/lib/menuKeys";
import { capturePointer, dragHeldByAnotherPointer } from "@/lib/pointerCapture";
import { ribbonLabel } from "@/lib/ribbonLabel";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";
import { endedNearStart, noteDragStart } from "@/lib/wiggleClick";

/** One favourite as the ribbon draws it: its button, made where the tool is known, and the group it comes from. */
export type FavoriteItem = { id: string; label: string; group?: string; node: ReactNode };

const DRAG_TYPE = "application/x-layerling-favorite";
/** How long a finger holds a favourite before it can be moved, and how far it may wander before that. */
export const TOUCH_HOLD_MS = 450;
export const TOUCH_SLOP = 10;

/**
 * The favourites' buttons, each in a slot that can be dragged onto another to change the order. A slot carries the
 * colour of the group its tool comes from, so a favourite looks as it does in its own group.
 */
function FavoriteSlots({ items, vertical }: { items: FavoriteItem[]; vertical: boolean }) {
  const [over, setOver] = useState<string | null>(null);
  const [lifted, setLifted] = useState<string | null>(null);
  /**
   * A touch screen sends no drag events: there a favourite is held for a moment, then moved onto another one. Held and
   * let go without moving, the press opens the favourite's menu instead (the long press of the toolbar).
   */
  const touchRef = useRef<{ pointerId: number; heldBy: Element | null; id: string; x: number; y: number; timer: number; lifted: boolean; moved: boolean } | null>(null);
  const swallowClickRef = useRef(false);
  // The button a mouse drag began on, and whether that drag moved a favourite (#2920).
  const pressedRef = useRef<HTMLButtonElement | null>(null);
  const reorderedRef = useRef(false);
  const swallowTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (touchRef.current) window.clearTimeout(touchRef.current.timer);
    if (swallowTimerRef.current !== null) window.clearTimeout(swallowTimerRef.current);
  }, []);
  // On an iPad a long press on a draggable element starts the system's own drag and cancels the pointer, which ended
  // both the move and the long-press menu: a touch screen moves favourites by holding them instead.
  const [touchScreen] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches);
  const moveTo =(id: string, target: string, x: number, y: number, slot: Element) => {
    if (id === target) return;
    // In the ribbon the slot lays its button out as if it were not there (display: contents) and has no box of its own:
    // the button is measured.
    const rect = (slot.firstElementChild ?? slot).getBoundingClientRect();
    // Dropped on the far half of a button, the favourite goes after it.
    const after = vertical ? y > rect.top + rect.height / 2 : x > rect.left + rect.width / 2;
    // Counted in the whole list: a favourite whose tool is not offered here has no slot but keeps its place in it.
    const without = readFavoriteTools().ids.filter((entry) => entry !== id);
    const at = without.indexOf(target);
    if (at < 0) return;
    moveFavoriteToolTo(id, at + (after ? 1 : 0));
    reorderedRef.current = true;
  };
  const dropOn = (event: DragEvent<HTMLDivElement>, target: string) => {
    const id = event.dataTransfer.getData(DRAG_TYPE);
    setOver(null);
    if (!id || id === target) return;
    event.preventDefault();
    moveTo(id, target, event.clientX, event.clientY, event.currentTarget);
  };
  const slotAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-favorite-slot]") ?? null;
  const endTouch = () => {
    const touch = touchRef.current;
    if (touch) window.clearTimeout(touch.timer);
    touchRef.current = null;
    setLifted(null);
    setOver(null);
  };
  const onTouchDown = (event: ReactPointerEvent<HTMLDivElement>, id: string) => {
    if (event.pointerType !== "touch") return;
    // One being moved by another finger goes on; one only held is let go, with its timer: left running, it lifted that
    // one with nobody to put it down.
    if (dragHeldByAnotherPointer(touchRef.current, event.pointerId)) return;
    if (touchRef.current) endTouch();
    // A move moves the slot in the page, and then the browser often sends no click at all: a new touch starts clean.
    swallowClickRef.current = false;
    const touch = { pointerId: event.pointerId, heldBy: null as Element | null, id, x: event.clientX, y: event.clientY, timer: 0, lifted: false, moved: false };
    touch.timer = window.setTimeout(() => {
      touch.lifted = true;
      setLifted(id);
    }, TOUCH_HOLD_MS);
    touchRef.current = touch;
  };
  const onTouchMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const touch = touchRef.current;
    if (!touch || touch.pointerId !== event.pointerId) return;
    const far = Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > TOUCH_SLOP;
    if (!touch.lifted) {
      // Moved before it was held long enough: not a reorder.
      if (far) endTouch();
      return;
    }
    // Held by the slot itself: a touch on its edge, beside the button, still ends here when it is let go elsewhere.
    if (far) {
      touch.moved = true;
      touch.heldBy = event.currentTarget;
      capturePointer(event.currentTarget, event.pointerId);
    }
    const slot = slotAt(event.clientX, event.clientY);
    const target = slot?.dataset.favoriteSlot ?? null;
    setOver(target && target !== touch.id ? target : null);
  };
  const onTouchUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const touch = touchRef.current;
    if (!touch || touch.pointerId !== event.pointerId) return;
    // Once dragged, it stays a drag: brought back to where it began, the tap is no click on the button either.
    const moved = touch.lifted && touch.moved;
    endTouch();
    if (!moved) return;
    swallowClickRef.current = true;
    // The click of this tap comes at once or not at all; a mouse click later must not be swallowed.
    if (swallowTimerRef.current !== null) window.clearTimeout(swallowTimerRef.current);
    swallowTimerRef.current = window.setTimeout(() => {
      swallowTimerRef.current = null;
      swallowClickRef.current = false;
    }, 400);
    const slot = slotAt(event.clientX, event.clientY);
    const target = slot?.dataset.favoriteSlot;
    if (slot && target) moveTo(touch.id, target, event.clientX, event.clientY, slot);
  };
  return (
    <>
      {items.map((item) => (
        <div
          key={item.id}
          className={`favorite-slot${over === item.id ? " drop-target" : ""}${lifted === item.id ? " lifted" : ""}`}
          data-favorite-slot={item.id}
          data-group={item.group}
          onPointerDown={(event) => {
            pressedRef.current = event.target instanceof Element ? event.target.closest("button") : null;
            onTouchDown(event, item.id);
          }}
          onPointerMove={onTouchMove}
          onPointerUp={onTouchUp}
          onPointerCancel={(event) => { if (touchRef.current?.pointerId === event.pointerId) endTouch(); }}
          onClickCapture={(event) => {
            // The tap that ends a move on a touch screen is not a click on the button.
            if (!swallowClickRef.current) return;
            swallowClickRef.current = false;
            event.preventDefault();
            event.stopPropagation();
          }}
          draggable={!touchScreen}
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData(DRAG_TYPE, item.id);
            reorderedRef.current = false;
            noteDragStart(event);
          }}
          onDragEnd={(event) => {
            setOver(null);
            const pressed = pressedRef.current;
            pressedRef.current = null;
            if (endedNearStart(event) && !reorderedRef.current && pressed && event.currentTarget.contains(pressed)) pressed.click();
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
 * view, the group comes off the ribbon and floats there (the right-click menu does the same).
 */
export function FavoritesRibbonGroup({ items, foldBox, sectionProps }: {
  items: FavoriteItem[];
  /** The one button the group shows while the ribbon has folded it. */
  foldBox: ReactNode;
  sectionProps: Record<string, unknown>;
}) {
  const pressRef = useRef<{ pointerId: number; heldBy: Element | null; x: number; y: number } | null>(null);
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || dragHeldByAnotherPointer(pressRef.current, event.pointerId)) return;
    pressRef.current = { pointerId: event.pointerId, heldBy: event.currentTarget, x: event.clientX, y: event.clientY };
    capturePointer(event.currentTarget, event.pointerId);
  };
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const press = pressRef.current;
    if (!press || press.pointerId !== event.pointerId) return;
    pressRef.current = null;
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
  const dropPress = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pressRef.current?.pointerId === event.pointerId) pressRef.current = null;
  };
  return (
    <div className="toolbar-section favorites-section" data-group="favorites" {...sectionProps}>
      <div
        className="toolbar-section-label favorites-section-grip"
        title={t("favorites.dragOut")}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={dropPress}
        onLostPointerCapture={dropPress}
        {...ribbonLabel(t("favorites.title"))}
      />
      {foldBox}
      <div className="toolbar-section-tools">
        <FavoriteSlots items={items} vertical={false} />
      </div>
    </div>
  );
}

/**
 * The element the floating bar is put into: the 3D view's stage, found again when the view is built anew. The stage is a
 * child of the editor's body, so only that element's own children are watched, not every change in the editor (the
 * object list of a large design changes often); a stage still in the page is kept without looking.
 */
function useStageElement(anchor: HTMLElement | null) {
  const [stage, setStage] = useState<HTMLElement | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const editor = anchor?.closest<HTMLElement>(".layerling-editor") ?? document.querySelector<HTMLElement>(".layerling-editor");
    const find = () => {
      if (stageRef.current?.isConnected) return;
      const next = (editor ?? document).querySelector<HTMLElement>(".workplane-stage");
      stageRef.current = next;
      setStage(next);
    };
    find();
    if (typeof MutationObserver === "undefined" || !editor) return;
    const observer = new MutationObserver(find);
    const body = editor.querySelector<HTMLElement>(".editor-body");
    // Without the body (an editor laid out otherwise) the whole editor is watched, as before.
    observer.observe(body ?? editor, body ? { childList: true } : { childList: true, subtree: true });
    return () => observer.disconnect();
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
const FAVORITES_BAR_PANEL: MovablePanelOptions = { ...CAMERA_BAR_PANEL, floatingStyle: { bottom: "auto" }, watchSize: true };

function FloatingBar({ items, favorites }: { items: FavoriteItem[]; favorites: FavoriteTools }) {
  const move = useMovablePanel<HTMLDivElement>(FAVORITES_BAR_POSITION_KEY, FAVORITES_BAR_PANEL);
  const columns = favoriteColumns(favorites.columns, items.length);
  const vertical = columns === 1 && items.length > 1;
  const name = t("favorites.title");
  const toolsRef = useRef<HTMLDivElement>(null);
  const resizeRef = useRef<{ pointerId: number; heldBy: Element | null; left: number; slot: number } | null>(null);
  const [liveColumns, setLiveColumns] = useState<number | null>(null);
  const shownColumns = liveColumns ?? columns;
  // A bar that grows near an edge (wider, unfolded, larger controls) is put back inside by the panel itself (watchSize).
  // At its usual spot the stylesheet places it from below: tall (upright, many favourites) or on a small window it ran
  // up out of the view under the ribbon, its handle out of reach. Then it is pulled inside, without remembering the spot.
  // When the window has room again the pull is let go, and the bar is back at its usual spot (a bar the user moved stays).
  const { moved, moveTo, release, currentPosition, panelRef } = move;
  // Where the bar's left edge stood at its usual spot, from the view's left, while it is pulled inside; null when not pulled.
  const pulledRef = useRef<number | null>(null);
  // Moved by hand: from now on where the user put it. A click on the handle (folding the bar) leaves it pulled in.
  if (move.dragMoved) pulledRef.current = null;
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const stage = panel?.closest<HTMLElement>(".workplane-stage");
    if (!panel || !stage || (moved && pulledRef.current === null)) return;
    const fit = () => {
      const box = panel.getBoundingClientRect();
      const area = stage.getBoundingClientRect();
      if (moved) {
        // The usual spot stands 56 px above the view's foot (ribbonButtons.css). Let go only when the bar fits there both
        // ways: a bar pulled in from the right edge would otherwise be let go at once and pulled in again, round and round.
        const usualLeft = pulledRef.current;
        if (usualLeft !== null && box.height + 56 <= area.height - 1 && area.left + usualLeft + box.width <= area.right + 1) {
          pulledRef.current = null;
          release();
        }
        return;
      }
      if (box.top >= area.top - 1 && box.bottom <= area.bottom + 1 && box.right <= area.right + 1) return;
      const position = currentPosition();
      if (position && moveTo({ left: position.left, top: position.top })) pulledRef.current = box.left - area.left;
    };
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(fit);
    observer.observe(panel);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [moved, moveTo, release, currentPosition, panelRef]);
  const onResizeDown = (event: ReactPointerEvent<HTMLSpanElement>) => {
    if (event.button !== 0 || dragHeldByAnotherPointer(resizeRef.current, event.pointerId)) return;
    const tools = toolsRef.current;
    const first = tools?.querySelector<HTMLElement>(".favorite-slot");
    if (!tools || !first) return;
    event.preventDefault();
    event.stopPropagation();
    capturePointer(event.currentTarget, event.pointerId);
    resizeRef.current = { pointerId: event.pointerId, heldBy: event.currentTarget, left: tools.getBoundingClientRect().left, slot: first.getBoundingClientRect().width || 40 };
  };
  /**
   * The columns the pointer asks for, counted from where the bar's left edge was when the drag began. Pulled wider near
   * the right edge the bar moves left to stay inside, but counting from its new edge would let each step ask for one
   * more column, and the bar would run on to one row by itself.
   */
  const columnsAt = (clientX: number, resize: { left: number; slot: number }) =>
    Math.max(1, Math.min(items.length, Math.round((clientX - resize.left) / resize.slot)));
  const onResizeMove = (event: ReactPointerEvent<HTMLSpanElement>) => {
    const resize = resizeRef.current;
    if (!resize || resize.pointerId !== event.pointerId) return;
    setLiveColumns(columnsAt(event.clientX, resize));
  };
  const onResizeUp = (event: ReactPointerEvent<HTMLSpanElement>) => {
    const resize = resizeRef.current;
    if (!resize || resize.pointerId !== event.pointerId) return;
    resizeRef.current = null;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    // From the pointer itself, not the last drawn count: a quick swipe ends before the page has drawn its last move.
    const next = columnsAt(event.clientX, resize);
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
      className={`camera-controls measure-bar favorites-bar ${favorites.collapsed ? "collapsed" : ""} ${move.dragging ? "moving" : ""} ${vertical ? "vertical" : ""} ${move.moved ? "moved" : ""}`}
      style={move.style}
      role="toolbar"
      aria-label={name}
      data-help-section="ribbonButtons"
      onContextMenu={(event) => {
        // The bar's own parts (its handle, foot and grip) have no menu of their own; the browser's would only get in the
        // way. A favourite's right click goes on to the toolbar, which opens the favourites menu.
        if (!(event.target as Element).closest("[data-favorite-id]")) event.preventDefault();
      }}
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

/** The box of a right-click menu of the ribbon: placed inside the window, Escape and a press outside close it. */
export function RibbonContextMenu({ x, y, label, onClose, children }: { x: number; y: number; label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState({ left: x, top: y });
  // The button right-clicked (or whatever had the focus) gets it back when Escape closes the menu. Read as the menu is
  // first drawn, before it takes the focus (an effect run twice would read the menu's own entry).
  const [before] = useState(() => (typeof document !== "undefined" && document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null));
  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    setSpot({
      left: Math.max(8, Math.min(x, window.innerWidth - box.width - 8)),
      top: Math.max(8, Math.min(y, window.innerHeight - box.height - 8)),
    });
  }, [x, y]);
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    // Ahead of the editor (capture), which would otherwise take the selection away with the same key (Antigravity, round 21).
    const closeOnKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || escapeWasHandled(event) || editorKeysHeld()) return;
      event.preventDefault();
      markEscapeHandled(event);
      if (before?.isConnected && ref.current?.contains(document.activeElement)) before.focus({ preventScroll: true });
      onClose();
    };
    window.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("keydown", closeOnKey, true);
    window.addEventListener("resize", onClose);
    window.addEventListener("blur", onClose);
    ref.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    return () => {
      window.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("keydown", closeOnKey, true);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("blur", onClose);
    };
  }, [before, onClose]);
  useEffect(() => {
    const menuEl = ref.current;
    return () => {
      const now = document.activeElement;
      if (before?.isConnected && (!now || now === document.body || menuEl?.contains(now))) {
        before.focus({ preventScroll: true });
      }
    };
  }, [before]);
  return createPortal(
    <div
      ref={ref}
      className="favorite-context-menu"
      role="menu"
      aria-label={label}
      style={{ left: spot.left, top: spot.top }}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (moveMenuFocus(ref.current, event)) {
          event.stopPropagation();
          event.nativeEvent.stopPropagation();
        }
      }}
    >
      <div className="favorite-context-menu-title">{label}</div>
      {children}
    </div>,
    document.body,
  );
}

/** What a right click on a button of the ribbon or of the favourites offers. */
export function FavoriteContextMenu({ menu, favorites, onClose }: { menu: FavoriteMenuState; favorites: FavoriteTools; onClose: () => void }) {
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
  const rtl = typeof document !== "undefined" && document.documentElement.dir === "rtl";
  const leftStep: -1 | 1 = !upright && rtl ? 1 : -1;
  const rightStep: -1 | 1 = !upright && rtl ? -1 : 1;
  const leftDisabled = leftStep < 0 ? index <= 0 : index >= favorites.ids.length - 1;
  const rightDisabled = rightStep > 0 ? index >= favorites.ids.length - 1 : index <= 0;
  return (
    <RibbonContextMenu x={menu.x} y={menu.y} label={menu.label} onClose={onClose}>
      {isFavorite
        ? entry(t("favorites.remove"), <StarOff size={16} aria-hidden="true" />, () => setFavoriteTool(menu.id, false))
        : entry(t("favorites.add"), <Star size={16} aria-hidden="true" />, () => setFavoriteTool(menu.id, true), favorites.ids.length >= MAX_FAVORITES)}
      {isFavorite && menu.inBar ? (
        <>
          {entry(upright ? t("favorites.moveUp") : t("favorites.moveLeft"), upright ? <ArrowUp size={16} aria-hidden="true" /> : <ArrowLeft size={16} aria-hidden="true" />, () => moveFavoriteTool(menu.id, leftStep), leftDisabled)}
          {entry(upright ? t("favorites.moveDown") : t("favorites.moveRight"), upright ? <ArrowDown size={16} aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />, () => moveFavoriteTool(menu.id, rightStep), rightDisabled)}
          {favorites.floating
            ? entry(t("favorites.dock"), <PanelTop size={16} aria-hidden="true" />, () => setFavoritesFloating(false))
            : entry(t("favorites.float"), <PictureInPicture2 size={16} aria-hidden="true" />, () => setFavoritesFloating(true))}
        </>
      ) : null}
    </RibbonContextMenu>
  );
}
