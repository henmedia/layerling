"use client";

import { useId } from "react";
import { ChevronDown, ChevronUp, Star, StarOff } from "lucide-react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { ribbonGroupKey, ribbonLayout, setRibbonEntryShown, useRibbonHidden, writeRibbonHidden } from "@/lib/ribbonHidden";
import { useRibbonMore, writeRibbonMore } from "@/lib/ribbonMore";
import { isDefaultRibbonOrder, RIBBON_GROUP_ORDER, moveRibbonGroupPast, readRibbonOrder, type RibbonGroupName, useRibbonOrder, writeRibbonOrder } from "@/lib/ribbonOrder";
import { moveRibbonTool, readRibbonToolOrder, useRibbonToolOrder, withRibbonToolOrder, writeRibbonToolOrder } from "@/lib/ribbonToolOrder";
import { clearFavoriteTools, favoriteToolLabel, MAX_FAVORITES, moveFavoriteTool, setFavoriteTool, setFavoritesFloating, useFavoriteTools } from "@/lib/favoriteTools";
import { allRibbonGroupsFolded, readRibbonFold, ribbonFoldOf, ribbonGroupFolds, type RibbonFold, useRibbonFold, withAllRibbonGroupsFolded, withRibbonFold, writeRibbonFold } from "@/lib/ribbonFold";

/**
 * "Buttons in the ribbon" in the settings window (Discussion #1519, #1087, #1502): every group of the 3D ribbon folds open to
 * a list of its buttons, each with a tick, and two arrows move the group up or down the ribbon. What is taken out leaves
 * the ribbon only; the command search and the keys still run it.
 */
export function RibbonButtonsSetting() {
  const hidden = useRibbonHidden();
  const more = useRibbonMore();
  const order = useRibbonOrder();
  const toolOrder = useRibbonToolOrder();
  const folds = useRibbonFold();
  const favorites = useFavoriteTools();
  // Names each button's box for its label, which else hands a click to its first control, the arrow up (Discussion #2072).
  const boxId = useId();
  const layout = ribbonLayout();
  // The ribbon is drawn only in a design; without one (the start page) the list of its buttons is not known.
  if (layout.length === 0) return <p className="workspace-backup-hint">{t("workspace.ribbonButtonsInDesign")}</p>;
  const groupNames = layout.map((group) => group.group);
  const allFolded = allRibbonGroupsFolded(folds, groupNames);
  return (
    <div className="ribbon-buttons-setting" data-help={t("workspace.ribbonButtons")}>
      <div className="workspace-toggle ribbon-buttons-head">
        <span className="workspace-toggle-copy">
          <span {...settingHintProps(t("workspace.ribbonButtons"), t("workspace.ribbonButtonsHint"))}>
            {t("workspace.ribbonButtons")} <GuideHelpLink section="ribbonButtons" iconSize={14} />
          </span>
          <small>{t("workspace.ribbonButtonsHint")}</small>
        </span>
        <span className="ribbon-buttons-head-actions">
          {/* Every group folded into its one button, which opens under the mouse, or all back as they were (Discussion #2459). */}
          <button
            type="button"
            className="make-default-button"
            title={t(allFolded ? "workspace.ribbonUnfoldAllHint" : "workspace.ribbonFoldAllHint")}
            // Unfolding takes every group, also one the simple mode leaves out of the list, so none stays folded unseen.
            onClick={() => writeRibbonFold(withAllRibbonGroupsFolded(readRibbonFold(), allFolded ? RIBBON_GROUP_ORDER : groupNames, !allFolded))}
          >
            {t(allFolded ? "workspace.ribbonUnfoldAll" : "workspace.ribbonFoldAll")}
          </button>
          <button type="button" className="make-default-button" disabled={hidden.size === 0} onClick={() => writeRibbonHidden([])}>
            {t("workspace.ribbonShowAll")}
          </button>
          <button type="button" className="make-default-button" disabled={isDefaultRibbonOrder(order) && Object.keys(toolOrder).length === 0 && Object.keys(folds).length === 0} onClick={() => { writeRibbonOrder([]); writeRibbonToolOrder({}); writeRibbonFold({}); }}>
            {t("workspace.ribbonResetOrder")}
          </button>
        </span>
      </div>
      {/* The arrow under a group that opens the buttons taken out of it (Discussion #3319). */}
      <label className="workspace-toggle ribbon-buttons-row">
        <span className="workspace-toggle-copy">
          <span {...settingHintProps(t("workspace.ribbonMore"), t("workspace.ribbonMoreHint"))}>{t("workspace.ribbonMore")}</span>
          <small>{t("workspace.ribbonMoreHint")}</small>
        </span>
        <input type="checkbox" checked={more} onChange={(event) => writeRibbonMore(event.currentTarget.checked)} />
      </label>
      {layout.map((group, index) => {
        const groupShown = !hidden.has(ribbonGroupKey(group.group));
        const shown = group.tools.filter((tool) => !hidden.has(tool.id)).length;
        return (
          <details className="ribbon-buttons-group" key={group.group}>
            <summary>
              <span>{group.label}</span>
              <small>
                {groupShown
                  ? t("workspace.ribbonGroupCount", { shown, total: group.tools.length })
                  : t("workspace.ribbonGroupHidden")}
                {groupShown && ribbonFoldOf(folds, group.group) !== "auto"
                  ? ` · ${t(ribbonFoldOf(folds, group.group) === "always" ? "workspace.ribbonFoldAlways" : "workspace.ribbonFoldKeep")}`
                  : null}
              </small>
              {[-1, 1].map((step) => {
                const neighbour = layout[index + step];
                return (
                  <button
                    type="button"
                    key={step}
                    className="ribbon-buttons-move"
                    disabled={!neighbour}
                    aria-label={t(step === -1 ? "workspace.ribbonMoveUp" : "workspace.ribbonMoveDown", { group: group.label })}
                    title={t(step === -1 ? "workspace.ribbonMoveUp" : "workspace.ribbonMoveDown", { group: group.label })}
                    onClick={(event) => {
                      // The arrows sit in the summary: a click on them must not fold the group open or shut.
                      event.preventDefault();
                      event.stopPropagation();
                      if (neighbour) writeRibbonOrder(moveRibbonGroupPast(readRibbonOrder(), group.group as RibbonGroupName, neighbour.group as RibbonGroupName, step as -1 | 1));
                    }}
                  >
                    {step === -1 ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                );
              })}
            </summary>
            <label className="workspace-toggle ribbon-buttons-row">
              <span className="workspace-toggle-copy">
                <span {...settingHintProps(t("workspace.ribbonGroupShown"), t("workspace.ribbonGroupShownHint"))}>{t("workspace.ribbonGroupShown")}</span>
              </span>
              <input
                type="checkbox"
                checked={groupShown}
                onChange={(event) => setRibbonEntryShown(ribbonGroupKey(group.group), event.currentTarget.checked)}
              />
            </label>
            {ribbonGroupFolds(group.group) ? (
              // How the group folds when the window is short of room (Discussion #1551).
              <label className="workspace-select ribbon-fold-row">
                <span {...settingHintProps(t("workspace.ribbonFold"), t("workspace.ribbonFoldHint"))}>{t("workspace.ribbonFold")}</span>
                <select
                  value={ribbonFoldOf(folds, group.group)}
                  disabled={!groupShown}
                  onChange={(event) => writeRibbonFold(withRibbonFold(readRibbonFold(), group.group, event.currentTarget.value as RibbonFold))}
                >
                  <option value="auto">{t("workspace.ribbonFoldAuto")}</option>
                  <option value="always">{t("workspace.ribbonFoldAlways")}</option>
                  <option value="keep">{t("workspace.ribbonFoldKeep")}</option>
                </select>
              </label>
            ) : null}
            <div className="ribbon-buttons-tools" aria-disabled={!groupShown}>
              {group.tools.map((tool, toolIndex) => (
                <label className={`workspace-toggle ribbon-buttons-row${groupShown ? "" : " is-disabled"}`} key={tool.id} htmlFor={`${boxId}-${tool.id}`}>
                  <span className="workspace-toggle-copy">
                    <span>{tool.label}</span>
                  </span>
                  <span className="ribbon-buttons-tool-moves">
                    {(() => {
                      // The star puts the button among the favourites (Discussion #2327), the way a right click on it does in the ribbon.
                      const favorite = favorites.ids.includes(tool.id);
                      const label = t(favorite ? "favorites.remove" : "favorites.add");
                      return (
                        <button
                          type="button"
                          className={`ribbon-buttons-move ribbon-buttons-star${favorite ? " active" : ""}`}
                          aria-label={`${tool.label}: ${label}`}
                          aria-pressed={favorite}
                          title={label}
                          disabled={!favorite && favorites.ids.length >= MAX_FAVORITES}
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            setFavoriteTool(tool.id, !favorite);
                          }}
                        >
                          <Star size={16} fill={favorite ? "currentColor" : "none"} />
                        </button>
                      );
                    })()}
                    {[-1, 1].map((step) => {
                      // A button moves past the next one of its own section (Modify has named sections), never out of it.
                      const candidates = step === -1 ? group.tools.slice(0, toolIndex).reverse() : group.tools.slice(toolIndex + 1);
                      const neighbour = candidates.find((other) => other.section === tool.section);
                      const label = t(step === -1 ? "workspace.ribbonMoveUp" : "workspace.ribbonMoveDown", { group: tool.label });
                      return (
                        <button
                          type="button"
                          key={step}
                          className="ribbon-buttons-move"
                          disabled={!neighbour}
                          aria-label={label}
                          title={label}
                          onClick={(event) => {
                            // The arrows sit in a label: a click on them must not tick the box.
                            event.preventDefault();
                            event.stopPropagation();
                            if (!neighbour) return;
                            const moved = moveRibbonTool(group.tools.map((entry) => entry.id), tool.id, neighbour.id, step as -1 | 1);
                            writeRibbonToolOrder(withRibbonToolOrder(readRibbonToolOrder(), group.group, moved, group.shipped ?? moved));
                          }}
                        >
                          {step === -1 ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                        </button>
                      );
                    })}
                  </span>
                  <input
                    id={`${boxId}-${tool.id}`}
                    type="checkbox"
                    checked={!hidden.has(tool.id)}
                    disabled={!groupShown}
                    onChange={(event) => setRibbonEntryShown(tool.id, event.currentTarget.checked)}
                  />
                </label>
              ))}
            </div>
          </details>
        );
      })}
      <FavoritesSetting />
    </div>
  );
}

/**
 * The favourites in the settings window (Discussion #2327): their order, taking one out, and whether they float over
 * the view or stand in the ribbon. Adding one is the star beside a button above, or a right click in the ribbon.
 */
function FavoritesSetting() {
  const favorites = useFavoriteTools();
  const hidden = useRibbonHidden();
  const groupShown = !hidden.has(ribbonGroupKey("favorites"));
  return (
    <div className="ribbon-favorites-setting" data-help={t("favorites.title")}>
      <div className="workspace-toggle ribbon-buttons-head">
        <span className="workspace-toggle-copy">
          <span {...settingHintProps(t("favorites.title"), t("favorites.settingsHint"))}>
            {t("favorites.title")} <GuideHelpLink section="ribbonButtons" iconSize={14} />
          </span>
          <small>{t("favorites.settingsHint")}</small>
        </span>
        <span className="ribbon-buttons-head-actions">
          <button type="button" className="make-default-button" disabled={favorites.ids.length === 0} onClick={clearFavoriteTools}>
            {t("favorites.clear")}
          </button>
        </span>
      </div>
      <label className="workspace-toggle ribbon-buttons-row">
        <span className="workspace-toggle-copy">
          <span {...settingHintProps(t("workspace.ribbonGroupShown"), t("workspace.ribbonGroupShownHint"))}>{t("workspace.ribbonGroupShown")}</span>
        </span>
        <input type="checkbox" checked={groupShown} onChange={(event) => setRibbonEntryShown(ribbonGroupKey("favorites"), event.currentTarget.checked)} />
      </label>
      <label className={`workspace-toggle ribbon-buttons-row${groupShown ? "" : " is-disabled"}`}>
        <span className="workspace-toggle-copy">
          <span {...settingHintProps(t("favorites.float"), t("favorites.floatHint"))}>{t("favorites.float")}</span>
        </span>
        <input type="checkbox" disabled={!groupShown} checked={favorites.floating} onChange={(event) => setFavoritesFloating(event.currentTarget.checked)} />
      </label>
      {favorites.ids.length === 0 ? (
        <p className="ribbon-favorites-empty">{t("favorites.empty")}</p>
      ) : (
        <ol className="ribbon-buttons-tools ribbon-favorites-list">
          {favorites.ids.map((id, index) => {
            const name = favoriteToolLabel(id) ?? id;
            return (
              <li className="workspace-toggle ribbon-buttons-row" key={id}>
                <span className="workspace-toggle-copy">
                  <span>{name}</span>
                </span>
                <span className="ribbon-buttons-tool-moves">
                  {[-1, 1].map((step) => {
                    const label = t(step === -1 ? "workspace.ribbonMoveUp" : "workspace.ribbonMoveDown", { group: name });
                    return (
                      <button
                        type="button"
                        key={step}
                        className="ribbon-buttons-move"
                        disabled={step === -1 ? index === 0 : index === favorites.ids.length - 1}
                        aria-label={label}
                        title={label}
                        onClick={() => moveFavoriteTool(id, step)}
                      >
                        {step === -1 ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className="ribbon-buttons-move"
                    aria-label={`${name}: ${t("favorites.remove")}`}
                    title={t("favorites.remove")}
                    onClick={() => setFavoriteTool(id, false)}
                  >
                    <StarOff size={16} />
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
