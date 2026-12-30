"use client";

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Archive, ShieldAlert, ShieldCheck } from "lucide-react";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { t, tPlural } from "@/lib/i18n";
import { escapeWasHandled, markEscapeHandled } from "@/lib/escapeHandled";
import { modalHoldsKeys } from "@/lib/editorKeyTargets";
import type { BackupNoteState } from "@/lib/backupState";
import type { BackupUrgency } from "@/lib/fileBackupRules";
import { askToKeepBackups, type BackupFolderState } from "@/lib/fileBackups";

export type DesignTab<Id extends string> = {
  id: Id;
  label: string;
  /** Designs in this place, shown on the heading when it is the only one. */
  count: number;
  /** Something dragged over the tab that it would take, such as a design on its way to the server. */
  dropTarget?: boolean;
  /** Drag handlers, for a tab that takes a dropped design. */
  dropProps?: ButtonHTMLAttributes<HTMLButtonElement>;
};

/**
 * The designs, under one heading, with a tab for each place they are kept: the server and this
 * browser, each with its count. With one place only there are no tabs. The controls that work on
 * the open tab sit on the tabs' line, to the right; they are the same on every tab.
 */
export function DesignTabs<Id extends string>({ tabs, active, onSelect, children }: {
  tabs: DesignTab<Id>[];
  active: Id;
  onSelect: (id: Id) => void;
  children: ReactNode;
}) {
  return (
    <>
      <h1 className="design-tabs-heading">
        {/* One place: its count goes on the heading, there is no tab to carry it. */}
        {tabs.length === 1 ? t("dashboard.designsCount", { count: tabs[0].count }) : t("dashboard.projects")}
      </h1>
      <div className="dashboard-section-header design-tabs-header">
        {tabs.length > 1 ? (
          <div className="design-tabs" role="tablist" aria-label={t("dashboard.projects")}>
            {tabs.map((tab, index) => (
              <button
                key={tab.id}
                className={`design-tab${tab.id === active ? " active" : ""}${tab.dropTarget ? " drop-target" : ""}`}
                type="button"
                role="tab"
                aria-selected={tab.id === active}
                onClick={() => onSelect(tab.id)}
                onKeyDown={(event) => {
                  if (event.defaultPrevented || event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
                  const targetIndex = event.key === "ArrowRight"
                    ? (index + 1) % tabs.length
                    : event.key === "ArrowLeft"
                      ? (index - 1 + tabs.length) % tabs.length
                      : event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? tabs.length - 1
                          : -1;
                  if (targetIndex < 0) return;
                  event.preventDefault();
                  const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
                  buttons?.[targetIndex]?.focus();
                  onSelect(tabs[targetIndex].id);
                }}
                {...tab.dropProps}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : <span />}
        <div className="dashboard-controls">{children}</div>
      </div>
    </>
  );
}

/**
 * Over the browser's designs: they live nowhere else, so a notice says where they stand - not backed up yet, changed
 * since the last backup (both in orange), or all in the last backup, a calm grey line then. `when` is that backup's
 * day and time. The longer the last backup lies back, the louder it gets (`urgency`): with a button to back up now
 * once it is overdue, and in red when there has been none with several designs, or none for a month.
 */
export function BrowserBackupNote({ state, when, urgency = "changed", days = 0, names = "", count = 0, onBackUpNow, folder = "unsupported", automaticWhen = "", folderStale = false, held = "", onChooseFolder, onAllowFolder }: {
  state: BackupNoteState;
  when: string;
  urgency?: BackupUrgency;
  days?: number;
  /** The designs in no backup as they are now (backupMissingNames). */
  names?: string;
  count?: number;
  onBackUpNow?: () => void;
  /**
   * The backup folder: "unsupported" where the browser cannot write into one (everything stays as it is there), "none"
   * before one is chosen - the notice asks for it - or the chosen one. With a folder the page may write to, all designs
   * go into it by themselves, and the notice says so calmly (`automaticWhen`: when that last happened, "" before the
   * first time). A folder the browser wants to be asked about again asks for a click.
   */
  folder?: NonNullable<BackupFolderState> | "none" | "unsupported";
  automaticWhen?: string;
  /** Nothing written into the folder for a day although designs changed since (folderBackupStale). */
  folderStale?: boolean;
  /** Why the folder backup is held back although the folder is fine (a design without content, #2411). */
  held?: string;
  onChooseFolder?: () => void;
  onAllowFolder?: () => void;
}) {
  const button = t("dashboard.backupAll");
  const loud = urgency === "overdue" || urgency === "urgent";
  const folderReady = typeof folder === "object" && folder.permission === "granted";
  const automatic = folderReady && automaticWhen !== "";
  const needsAllow = typeof folder === "object" && folder.permission !== "granted";
  const wantsFolder = folder === "none";
  if (folderReady && held) {
    return (
      <p className="browser-backup-note urgent" role="alert">
        <ShieldAlert size={24} aria-hidden="true" />
        <span>{held}</span>
        <GuideHelpLink chapter="files" section="yourBackup" className="browser-backup-help" iconSize={18} />
      </p>
    );
  }
  if (automatic) {
    // All well: no line on the start page, the shield in the top bar says so (BackupStatusShield, Discussion #2376).
    if (!folderStale) return null;
    // The folder is set but takes no backup any more (a drive gone, full or read-only): in red, with a way out.
    return (
      <p className="browser-backup-note urgent" role="alert">
        <ShieldAlert size={24} aria-hidden="true" />
        <span>{t("storageNotice.folderStale", { when: automaticWhen })}</span>
        {onChooseFolder ? (
          <button type="button" className="browser-backup-now" onClick={onChooseFolder}>
            <Archive size={16} aria-hidden="true" />
            <span>{t("backups.folderChoose")}</span>
          </button>
        ) : null}
        <GuideHelpLink chapter="files" section="yourBackup" className="browser-backup-help" iconSize={18} />
      </p>
    );
  }
  if (needsAllow) {
    return (
      <p className="browser-backup-note">
        <ShieldAlert size={24} aria-hidden="true" />
        <span>{t("backups.folderNeedsPermission", { name: folder.name })}</span>
        {onAllowFolder ? (
          <button type="button" className="browser-backup-now" onClick={onAllowFolder}>
            <Archive size={16} aria-hidden="true" />
            <span>{t("backups.allowFolder")}</span>
          </button>
        ) : null}
        <GuideHelpLink chapter="files" section="yourBackup" className="browser-backup-help" iconSize={18} />
      </p>
    );
  }
  const text = wantsFolder && !loud && state.kind !== "current"
    ? t("storageNotice.chooseFolder")
    : loud
    ? state.kind === "never"
      ? tPlural(count, "storageNotice.urgentNeverOne", "storageNotice.urgentNever")
      : t(urgency === "urgent" ? "storageNotice.urgentDays" : "storageNotice.overdue", { days, names })
    : state.kind === "never"
      ? t("storageNotice.line", { button })
      : state.kind === "changed"
        ? t("storageNotice.changed", { when, count: state.missing.length, names, button })
        : t("storageNotice.current", { when });
  const Icon = state.kind === "current" ? ShieldCheck : ShieldAlert;
  const level = state.kind === "current" ? " backed-up" : loud ? ` ${urgency}` : "";
  return (
    <p className={`browser-backup-note${level}`} role={loud ? "alert" : undefined}>
      <Icon size={24} aria-hidden="true" />
      <span>{text}</span>
      {wantsFolder && onChooseFolder ? (
        <button type="button" className="browser-backup-now" onClick={onChooseFolder}>
          <Archive size={16} aria-hidden="true" />
          <span>{t("backups.folderChoose")}</span>
        </button>
      ) : null}
      {loud && onBackUpNow ? (
        <button type="button" className="browser-backup-now" onClick={onBackUpNow}>
          <Archive size={16} aria-hidden="true" />
          <span>{t("backups.backUpNow")}</span>
        </button>
      ) : null}
      <GuideHelpLink chapter="files" section="yourBackup" className="browser-backup-help" iconSize={18} />
    </p>
  );
}

/**
 * What the shield in the start page's top bar shows (Discussion #2376): "active" while the designs go into the backup
 * folder by themselves, "problem" when a backup needs attention (the folder takes no backup any more, the browser
 * asks for the folder again, or the last backup lies too far back), nothing otherwise - the notice on the page speaks
 * then, as before.
 */
export type BackupStatus = "active" | "problem" | null;

export function backupStatus({ folder, automaticWhen, folderStale, held = "", urgency, restoring = false }: {
  folder: NonNullable<BackupFolderState> | "none" | "unsupported";
  automaticWhen: string;
  folderStale: boolean;
  held?: string;
  urgency: BackupUrgency;
  /** While a restore runs, a "problem" state stays hidden; an "active" backup folder shield may stay (Discussion #3188). */
  restoring?: boolean;
}): BackupStatus {
  const folderReady = typeof folder === "object" && folder.permission === "granted";
  if (folderReady && automaticWhen !== "" && !folderStale && !held) return "active";
  if (restoring) return null;
  if (folderReady && held) return "problem";
  if (folderReady && automaticWhen !== "") return "problem";
  // A folder just chosen, its first backup not written yet, is no problem of its own.
  if (typeof folder === "object" && !folderReady) return "problem";
  return urgency === "overdue" || urgency === "urgent" ? "problem" : null;
}

/**
 * The backup's state as a small shield beside Settings. Active: a green shield whose click shows the line the start
 * page used to show, with the last backup's time, the tip about a safe folder and the guide. Problem: red, with its
 * name beside it, and a click brings the warning on the page into view.
 */
export function BackupStatusShield({ status, when, onProblem }: { status: BackupStatus; when: string; onProblem?: () => void }) {
  const [open, setOpen] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const popoverOpen = open && status === "active";
  useEffect(() => {
    if (status !== "active") setOpen(false);
  }, [status]);
  useEffect(() => {
    if (!popoverOpen) return;
    const away = (event: PointerEvent) => {
      if (!holder.current?.contains(event.target as Node)) setOpen(false);
    };
    // The Escape that closes the note is used up, so the editor behind it keeps its tool and selection (round 35).
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || escapeWasHandled(event) || modalHoldsKeys()) return;
      event.preventDefault();
      setOpen(false);
      markEscapeHandled(event);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [popoverOpen]);
  if (status === null) return null;
  if (status === "problem") {
    const label = t("storageNotice.statusProblem");
    return (
      <button
        type="button"
        className="backup-status-button problem"
        aria-label={label}
        title={label}
        onClick={onProblem}
      >
        <ShieldAlert size={16} aria-hidden="true" />
        <span>{label}</span>
      </button>
    );
  }
  const label = t("storageNotice.statusActive");
  return (
    <div className="backup-status" ref={holder}>
      <button
        type="button"
        className={`backup-status-button active${open ? " open" : ""}`}
        aria-label={label}
        title={label}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <ShieldCheck size={18} aria-hidden="true" />
      </button>
      {open ? (
        <div className="backup-status-popover" role="status">
          <strong>{label}</strong>
          <span>{t("storageNotice.automatic", { when })}</span>
          <GuideHelpLink chapter="files" section="yourBackup" className="browser-backup-help" iconSize={18} />
        </div>
      ) : null}
    </div>
  );
}

const YOUR_BACKUP_SEEN_KEY = "layerling.yourBackupCardSeen";

/**
 * "Your designs, your backup": said once, kindly and plainly - layerling keeps the designs in this browser, and as
 * with all data, only a copy in a second place is safe; looking after that copy is up to the user. Gone with
 * "Understood", and in the guide for good.
 */
export function YourBackupCard({ onBackUpNow }: { onBackUpNow?: () => void }) {
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    try {
      setSeen(window.localStorage.getItem(YOUR_BACKUP_SEEN_KEY) === "1");
    } catch {
      setSeen(false);
    }
  }, []);
  if (seen) return null;
  const close = () => {
    // A click about backups: the moment to ask the browser to keep this site's storage (Firefox asks the user).
    askToKeepBackups();
    setSeen(true);
    try {
      window.localStorage.setItem(YOUR_BACKUP_SEEN_KEY, "1");
    } catch {
      // Without storage it comes again next time, which does no harm.
    }
  };
  return (
    <section className="your-backup-card" aria-label={t("yourBackup.title")}>
      <ShieldAlert size={28} aria-hidden="true" />
      <div>
        <strong>
          {t("yourBackup.title")}
          <GuideHelpLink chapter="files" section="yourBackup" iconSize={16} />
        </strong>
        <p>{t("yourBackup.body", { button: t("dashboard.backupAll") })}</p>
        <div className="your-backup-actions">
          {onBackUpNow ? (
            <button
              type="button"
              className="your-backup-now"
              onClick={() => {
                onBackUpNow();
                close();
              }}
            >
              <Archive size={16} aria-hidden="true" />
              <span>{t("backups.backUpNow")}</span>
            </button>
          ) : null}
          <button type="button" onClick={close}>{t("yourBackup.understood")}</button>
        </div>
      </div>
    </section>
  );
}
