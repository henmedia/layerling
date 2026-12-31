"use client";

import { ArrowLeft, ArrowRight, Check, EyeOff, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { RibbonContextMenu } from "@/components/workplane/FavoritesBar";
import { t } from "@/lib/i18n";
import { readRibbonFold, ribbonFoldOf, ribbonGroupFolds, useRibbonFold, withRibbonFold, writeRibbonFold, type RibbonFold } from "@/lib/ribbonFold";
import { ribbonGroupKey, setRibbonEntryShown } from "@/lib/ribbonHidden";
import { moveRibbonGroupPast, readRibbonOrder, RIBBON_GROUP_ORDER, writeRibbonOrder, type RibbonGroupName } from "@/lib/ribbonOrder";
import { requestSettingsSection } from "@/lib/settingsSectionRequest";

/** What a right click on a group's name offers; `left` and `right` are the groups shown beside it. */
export type RibbonGroupMenuState = { group: string; label: string; x: number; y: number; left: string | null; right: string | null };

/** The groups shown in the ribbon on either side of `group`, in the order they stand in; the favourites have no place of their own. */
export function ribbonGroupNeighbours(order: readonly string[], shown: readonly string[], group: string) {
  const visible = order.filter((name) => shown.includes(name));
  const index = visible.indexOf(group);
  return { left: index > 0 ? visible[index - 1]! : null, right: index >= 0 && index < visible.length - 1 ? visible[index + 1]! : null };
}

const FOLDS: readonly { fold: RibbonFold; label: "workspace.ribbonFoldAuto" | "workspace.ribbonFoldAlways" | "workspace.ribbonFoldKeep" }[] = [
  { fold: "auto", label: "workspace.ribbonFoldAuto" },
  { fold: "always", label: "workspace.ribbonFoldAlways" },
  { fold: "keep", label: "workspace.ribbonFoldKeep" },
];

/** Folds, moves or takes out a group of the ribbon where it stands (Discussion #3227); the settings hold the same choices. */
export function RibbonGroupMenu({ menu, onClose }: { menu: RibbonGroupMenuState; onClose: () => void }) {
  const folds = useRibbonFold();
  const inOrder = (RIBBON_GROUP_ORDER as readonly string[]).includes(menu.group);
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
  const move = (other: string | null, step: -1 | 1) => () => {
    if (other) writeRibbonOrder(moveRibbonGroupPast(readRibbonOrder(), menu.group as RibbonGroupName, other as RibbonGroupName, step));
  };
  const rtl = typeof document !== "undefined" && document.documentElement.dir === "rtl";
  const leftTarget = rtl ? menu.right : menu.left;
  const rightTarget = rtl ? menu.left : menu.right;
  const leftStep: -1 | 1 = rtl ? 1 : -1;
  const rightStep: -1 | 1 = rtl ? -1 : 1;
  return (
    <RibbonContextMenu x={menu.x} y={menu.y} label={menu.label} onClose={onClose}>
      {inOrder && ribbonGroupFolds(menu.group) ? (
        <>
          {FOLDS.map(({ fold, label }) => {
            const checked = ribbonFoldOf(folds, menu.group) === fold;
            return (
              <button type="button" role="menuitemradio" aria-checked={checked} key={fold} onClick={run(() => writeRibbonFold(withRibbonFold(readRibbonFold(), menu.group, fold)))}>
                <Check size={16} aria-hidden="true" style={{ visibility: checked ? "visible" : "hidden" }} />
                <span>{t(label)}</span>
              </button>
            );
          })}
          <hr className="favorite-context-menu-separator" />
        </>
      ) : null}
      {inOrder ? (
        <>
          {entry(t("favorites.moveLeft"), <ArrowLeft size={16} aria-hidden="true" />, move(leftTarget, leftStep), !leftTarget)}
          {entry(t("favorites.moveRight"), <ArrowRight size={16} aria-hidden="true" />, move(rightTarget, rightStep), !rightTarget)}
        </>
      ) : null}
      {entry(t("ribbonMenu.remove"), <EyeOff size={16} aria-hidden="true" />, () => setRibbonEntryShown(ribbonGroupKey(menu.group), false))}
      {entry(t("ribbonMenu.settings"), <Settings size={16} aria-hidden="true" />, () => {
        requestSettingsSection("ribbon");
        window.dispatchEvent(new Event("layerling:open-workspace-settings"));
      })}
    </RibbonContextMenu>
  );
}
