"use client";

import { Check, Download, Eye, FileImage, FileText, Trash2, Upload, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatFileSize } from "@/lib/formatFileSize";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { getLanguage, t, tPlural, type MessageKey } from "@/lib/i18n";
import {
  ATTACHMENT_LIMITS,
  AttachmentError,
  attachmentAcceptList,
  attachmentCountProblem,
  attachmentMaxBytes,
  attachmentNameProblem,
  attachmentTypeForFileName,
  attachmentView,
  cleanAttachmentName,
  findAttachmentByName,
  freeAttachmentName,
  projectAttachmentFromBytes,
  withAttachmentAdded,
  withAttachmentRemoved,
  withAttachmentReplaced,
  type AttachmentProblem,
} from "@/lib/projectAttachments";
import type { ProjectAttachment } from "@/types/layerling";

/** A megabyte, as the limits are given in the texts. */
const MB = 1024 * 1024;

/** The message that says each problem in the user's language; the codes themselves come from `projectAttachments.ts`. */
const PROBLEM_KEYS: Record<AttachmentProblem, MessageKey> = {
  name: "attachments.problem.name",
  type: "attachments.problem.type",
  empty: "attachments.problem.empty",
  tooBig: "attachments.problem.tooBig",
  notText: "attachments.problem.notText",
  content: "attachments.problem.content",
  tooMany: "attachments.problem.tooMany",
  tooMuch: "attachments.problem.tooMuch",
  nameTaken: "attachments.problem.nameTaken",
};

/**
 * Why a file or a name is refused, in the user's language. The same values go into every sentence;
 * each message uses the ones it has a place for ({name}, {kind}, {types}, {size}, {files}, {total}).
 * {size} is the limit of the file's own type.
 */
export function problemText(problem: AttachmentProblem, name = "") {
  const type = attachmentTypeForFileName(name);
  const kind = !type ? "" : type.extension === "txt" && getLanguage() !== "en" ? t("shape.text") : type.label;
  return t(PROBLEM_KEYS[problem], {
    name,
    kind,
    types: attachmentAcceptList(", "),
    // The size a file of this name may have: its type's own limit (`maxBytes`).
    size: attachmentMaxBytes(name) / MB,
    files: ATTACHMENT_LIMITS.files,
    total: ATTACHMENT_LIMITS.totalBytes / MB,
  });
}

/**
 * A file the user chose whose name is already attached, with different content, waiting to be
 * settled. The bytes are kept so that "replace" and "rename" can still make the attachment later.
 */
type WaitingFile = { name: string; bytes: Uint8Array };

/**
 * The files kept with the design (#820).
 *
 * What the user sees, top to bottom:
 *   1. an Upload button (the same button as the Import panel's), which opens the file chooser;
 *   2. a prompt, only while a chosen file has the name of one that is attached already;
 *   3. the list of attached files, each with Download and Remove, and View for the types the viewer
 *      can show (Markdown, text and pictures, `view` in the type table);
 *   4. a line with the limits.
 *
 * A file whose name is already attached is not added silently and not turned away: the user is asked
 * to replace the attached one, to give the new one another name, or to leave it. When several files
 * are chosen at once, those without a clash are added straight away and the others wait in a queue
 * that the prompt works through one by one.
 *
 * What this component keeps for itself is only what belongs to the moment: the queue of files
 * waiting, the name being typed, and which row asks "Remove?". The list of attachments belongs to the
 * editor (it is saved with the design); this component only asks it to change, through `onChange`,
 * and always with a whole new list.
 */
export function AttachmentsPanel({
  attachments,
  currentAttachments,
  locked,
  onChange,
  onDownload,
  onView,
  onNotice,
}: {
  /** The files kept with the design, in the order they are listed. */
  attachments: readonly ProjectAttachment[];
  /**
   * The files as the editor has them this moment. A file added over MCP is in the editor's list before this panel is drawn
   * anew, and a change made here from the list on show would take it out again. Without it the list on show counts.
   */
  currentAttachments?: () => readonly ProjectAttachment[];
  /** Uploading and removing are off while the history view shows an earlier state. */
  locked: boolean;
  /** Asks the editor to keep this list instead; it is saved with the design. */
  onChange: (next: ProjectAttachment[]) => void;
  /** Saves one attachment as a file on the user's computer. */
  onDownload: (attachment: ProjectAttachment) => void;
  /** Opens the attachment viewer on one attachment. Only offered for the types it can show. */
  onView: (attachment: ProjectAttachment) => void;
  /** Says something at the bottom of the editor: what was done, or why a file was refused. */
  onNotice: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pendingFocusRef = useRef<{ kind: "row"; id: string } | { kind: "index"; index: number } | { kind: "clash" } | null>(null);
  /** Files that clash with an attached name, oldest first. The prompt always shows the first. */
  const [waiting, setWaiting] = useState<WaitingFile[]>([]);
  /** The name being typed in the prompt's rename field, or null while the prompt shows its three buttons. */
  const [renameDraft, setRenameDraft] = useState<string | null>(null);
  /** The id of the attachment whose row asks "Remove?", if any. */
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  /** True while a settled file is being made into an attachment: the prompt waits, so the next file sees its change. */
  const [settling, setSettling] = useState(false);
  const settlingRef = useRef(false);
  const mountedRef = useRef(true);
  const attachmentsRef = useRef(attachments);
  attachmentsRef.current = attachments;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onNoticeRef = useRef(onNotice);
  onNoticeRef.current = onNotice;
  const latestAttachments = () => currentAttachments?.() ?? attachmentsRef.current;
  // Sync ref immediately with onChange so overlapping microtasks see committed edits before React re-renders.
  const commitAttachments = (next: ProjectAttachment[]) => {
    attachmentsRef.current = next;
    onChangeRef.current(next);
  };
  // Set here, not only at the start: in the dev server React mounts every panel twice (strict mode), and the flag stayed false.
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);

  /**
   * What happens when files are chosen. Each is read and checked in turn:
   *   - a file that may not be attached is refused with a notice and the others carry on;
   *   - a file whose name is free is added;
   *   - a file whose name is taken and whose content is the same changes nothing, and says so;
   *   - a file whose name is taken and whose content differs joins the queue for the prompt.
   * The files that were added are handed to the editor in one go, so one upload is one change.
   */
  const addFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || lockedRef.current) return;
    const chosen = Array.from(files);
    const built: ProjectAttachment[] = [];
    /** Of two with one name only the first: the other is asked about or unchanged below, and takes no room. */
    const ahead: ProjectAttachment[] = [];
    for (const file of chosen) {
      try {
        // Refuse disallowed types, bad names, empty and oversized files before reading the whole file into RAM.
        const cleanName = cleanAttachmentName(file.name);
        const nameProblem = attachmentNameProblem(cleanName);
        if (nameProblem) throw new AttachmentError(nameProblem, cleanName || file.name);
        if (typeof file.size === "number") {
          if (file.size === 0) throw new AttachmentError("empty", cleanName || file.name);
          if (file.size > attachmentMaxBytes(cleanName)) throw new AttachmentError("tooBig", cleanName || file.name);
          // A file the design has no room for is refused below in any case: a folder of photos chosen at once is not read in for that.
          const attached = latestAttachments();
          const kept = [...attached, ...ahead.filter((entry) => !findAttachmentByName(attached, entry.name))];
          if (!findAttachmentByName(kept, cleanName)) {
            const countProblem = attachmentCountProblem([...kept, { byteLength: file.size }]);
            if (countProblem) throw new AttachmentError(countProblem);
          }
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (!mountedRef.current || lockedRef.current) return;
        const attachment = await projectAttachmentFromBytes(file.name, bytes, undefined, { copyBytes: false });
        if (!mountedRef.current || lockedRef.current) return;
        built.push(attachment);
        if (!findAttachmentByName(ahead, attachment.name)) ahead.push(attachment);
      } catch (error) {
        if (!mountedRef.current || lockedRef.current) return;
        onNoticeRef.current(error instanceof AttachmentError ? problemText(error.problem, error.fileName ?? file.name) : t("attachments.readFailed", { name: file.name }));
      }
    }
    if (!mountedRef.current || lockedRef.current) return;
    // Merge against the latest attachment list so removals or concurrent uploads during await are not overwritten.
    let list: readonly ProjectAttachment[] = latestAttachments();
    const clashes: WaitingFile[] = [];
    let added = 0;
    let lastName = "";
    for (const attachment of built) {
      const attached = findAttachmentByName(list, attachment.name);
      if (attached) {
        // The same file again is nothing to decide.
        if (attached.sha256 === attachment.sha256) onNoticeRef.current(t("attachments.unchanged", { name: attached.name }));
        else clashes.push({ name: attachment.name, bytes: attachment.bytes });
        continue;
      }
      try {
        list = withAttachmentAdded(list, attachment);
        added += 1;
        lastName = attachment.name;
      } catch (error) {
        onNoticeRef.current(error instanceof AttachmentError ? problemText(error.problem, error.fileName ?? attachment.name) : t("attachments.readFailed", { name: attachment.name }));
      }
    }
    if (added > 0) {
      commitAttachments([...list]);
      onNoticeRef.current(added === 1 ? t("attachments.added", { name: lastName }) : tPlural(added, "attachments.added", "attachments.addedMany"));
    }
    if (clashes.length > 0) setWaiting((current) => [...current, ...clashes]);
  };

  /**
   * Settles the file at the front of the queue, as the user chose in the prompt:
   *   - "replace": the attached file of that name gets the new content, keeping its place, id and name;
   *   - "rename": the file is added under `name`, the name typed in the prompt;
   *   - "leave": the file is dropped and the list stays as it is.
   * The attachment is made again here from the kept bytes, so a rename to another extension is
   * checked as the other type it has become.
   */
  const settle = async (action: "replace" | "rename" | "leave", name = "") => {
    const file = waiting[0];
    // One at a time (Antigravity round 30): the next file's prompt showed while this one was still being hashed, and
    // a second answer then made its change from the list without this one, which it overwrote.
    if (!file || settlingRef.current || (action !== "leave" && lockedRef.current)) return;
    const done = () => setWaiting((current) => (current[0] === file ? current.slice(1) : current.filter((each) => each !== file)));
    if (action === "leave") {
      setRenameDraft(null);
      done();
      return;
    }
    settlingRef.current = true;
    setSettling(true);
    try {
      if (action === "rename") {
        const wanted = cleanAttachmentName(name);
        if (findAttachmentByName(latestAttachments(), wanted)) {
          throw new AttachmentError("nameTaken", wanted);
        }
        const attachment = await projectAttachmentFromBytes(wanted, file.bytes);
        if (!mountedRef.current || lockedRef.current) return;
        // Rename must only add under a free name, never silently overwrite a concurrently added same-named file.
        commitAttachments(withAttachmentAdded(latestAttachments(), attachment));
        onNoticeRef.current(t("attachments.added", { name: attachment.name }));
      } else {
        // A replaced file keeps the name it has in the design, whatever case the new one was written in.
        const attached = findAttachmentByName(latestAttachments(), file.name);
        const attachment = await projectAttachmentFromBytes(attached?.name ?? file.name, file.bytes);
        if (!mountedRef.current || lockedRef.current) return;
        const latest = latestAttachments();
        const latestAttached = findAttachmentByName(latest, file.name);
        if (latestAttached) {
          const replacement = latestAttached.name === attachment.name ? attachment : { ...attachment, name: latestAttached.name };
          commitAttachments(withAttachmentReplaced(latest, latestAttached.id, replacement));
          onNoticeRef.current(t("attachments.replaced", { name: replacement.name }));
        } else {
          commitAttachments(withAttachmentAdded(latest, attachment));
          onNoticeRef.current(t("attachments.added", { name: attachment.name }));
        }
      }
      // Clear rename draft and pop the queue only after committing so a failed rename keeps the user's draft intact.
      setRenameDraft(null);
      done();
    } catch (error) {
      // Refused (too large for what is left, too many files, a name of a type not taken): the file stays at the
      // front, so it can be given another name or left.
      if (mountedRef.current) {
        onNoticeRef.current(error instanceof AttachmentError ? problemText(error.problem, error.fileName ?? file.name) : t("attachments.readFailed", { name: file.name }));
      }
    } finally {
      settlingRef.current = false;
      if (mountedRef.current) setSettling(false);
    }
  };

  /** Takes the attachment out of the design. There is no undo for this - attachments are not part of the history - hence the question in the row first. */
  const removeAttachment = (attachment: ProjectAttachment) => {
    if (lockedRef.current) return;
    const index = latestAttachments().findIndex((item) => item.id === attachment.id);
    setConfirmRemove(null);
    if (index < 0) return;
    pendingFocusRef.current = { kind: "index", index };
    commitAttachments(withAttachmentRemoved(latestAttachments(), attachment.id));
    onNoticeRef.current(t("attachments.removed", { name: attachment.name }));
  };

  useEffect(() => {
    const target = pendingFocusRef.current;
    if (!target) return;
    pendingFocusRef.current = null;
    const now = document.activeElement;
    if (now && now !== document.body && panelRef.current?.contains(now)) return;
    if (target.kind === "clash") {
      panelRef.current?.querySelector<HTMLButtonElement>(".attachment-clash-actions button")?.focus({ preventScroll: true });
      return;
    }
    if (target.kind === "row") {
      const row = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(".attachment-row") ?? []).find((el) => el.dataset.attachmentId === target.id);
      const buttons = row?.querySelectorAll<HTMLButtonElement>("button");
      if (buttons && buttons.length > 0) {
        buttons[buttons.length - 1].focus({ preventScroll: true });
        return;
      }
    }
    const rows = panelRef.current?.querySelectorAll<HTMLElement>(".attachment-row");
    if (rows && rows.length > 0) {
      const row = rows[Math.min(target.kind === "index" ? target.index : 0, rows.length - 1)];
      const buttons = row.querySelectorAll<HTMLButtonElement>("button");
      if (buttons.length > 0) {
        buttons[buttons.length - 1].focus({ preventScroll: true });
        return;
      }
    }
    panelRef.current?.querySelector<HTMLButtonElement>('[data-testid="attachments-upload"]')?.focus({ preventScroll: true });
  }, [attachments.length, confirmRemove, renameDraft]);

  // The prompt's rename field: what is typed is cleaned the way a name is kept, and judged against the
  // other names. A problem marks the field and switches the confirm button off; the reason is its tooltip.
  const front = waiting[0];
  const draftName = renameDraft === null ? "" : cleanAttachmentName(renameDraft);
  const renameProblem = renameDraft === null ? null : attachmentNameProblem(draftName, attachments.map((attachment) => attachment.name));
  const submitRename = (event: FormEvent) => {
    event.preventDefault();
    if (renameProblem) return;
    void settle("rename", draftName);
  };

  return (
    <div ref={panelRef} className="top-action-body attachments-panel">
      {/* The upload button looks and sits as the Import panel's; the real file input is hidden and opened by it. */}
      <button className="open-lyl-project-button" type="button" onClick={() => inputRef.current?.click()} disabled={locked} data-testid="attachments-upload">
        <span className="open-lyl-project-icon"><Upload size={18} /></span>
        <span>
          <strong>{t("attachments.upload")}</strong>
          <small>{t("attachments.uploadHint")}</small>
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={attachmentAcceptList()}
        multiple
        hidden
        onChange={(event) => {
          void addFiles(event.currentTarget.files);
          // Emptied, so that choosing the same file again (after fixing it, say) is a change the browser reports.
          event.currentTarget.value = "";
        }}
      />
      {front ? (
        // The name clash. Its buttons are the small ones of the My shapes list; "Replace" is red like the
        // list's "Delete?" because the attached file's content is gone afterwards.
        <div className="attachment-clash" role="group" aria-label={t("attachments.nameTaken", { name: front.name })}>
          <p>
            {t("attachments.nameTaken", { name: front.name })}
            {waiting.length > 1 ? <small>{t("attachments.waitingMore", { count: waiting.length - 1 })}</small> : null}
          </p>
          {renameDraft === null ? (
            <div className="attachment-clash-actions">
              <button type="button" className="my-shape-tile-action danger" disabled={settling || locked} onClick={() => void settle("replace")}>{t("attachments.replace")}</button>
              <button type="button" className="my-shape-tile-action" disabled={settling || locked} onClick={() => setRenameDraft(freeAttachmentName(attachments, front.name))}>{t("common.rename")}</button>
              <button type="button" className="my-shape-tile-action" aria-label={t("common.cancel")} title={t("common.cancel")} disabled={settling} onClick={() => void settle("leave")}>
                <X aria-hidden="true" />
              </button>
            </div>
          ) : (
            <form className="attachment-rename" onSubmit={submitRename}>
              <input
                autoFocus
                value={renameDraft}
                aria-label={t("attachments.fileName")}
                aria-invalid={renameProblem ? true : undefined}
                title={renameProblem ? problemText(renameProblem, draftName) : undefined}
                onChange={(event) => setRenameDraft(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape" && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    event.stopPropagation();
                    markEscapeHandled(event.nativeEvent);
                    if (!settlingRef.current) {
                      pendingFocusRef.current = { kind: "clash" };
                      setRenameDraft(null);
                    }
                  }
                }}
              />
              <button type="submit" className="my-shape-tile-action" aria-label={t("common.rename")} title={t("common.rename")} disabled={settling || locked || Boolean(renameProblem)}>
                <Check aria-hidden="true" />
              </button>
              <button type="button" className="my-shape-tile-action" aria-label={t("common.cancel")} title={t("common.cancel")} disabled={settling} onClick={() => { pendingFocusRef.current = { kind: "clash" }; setRenameDraft(null); }}>
                <X aria-hidden="true" />
              </button>
            </form>
          )}
        </div>
      ) : null}
      {attachments.length === 0 ? (
        <p className="attachments-note">{t("attachments.empty")}</p>
      ) : (
        <ul className="attachments-list" aria-label={t("panel.attachments")}>
          {attachments.map((attachment) => (
            <li key={attachment.id} data-attachment-id={attachment.id} className="attachment-row">
              {/* A picture gets the picture icon; text and PDF the page icon. */}
              {attachment.mediaType.startsWith("image/") ? <FileImage aria-hidden="true" /> : <FileText aria-hidden="true" />}
              {/* translate="no": a file name is not text to be translated by the browser. */}
              <span className="attachment-name" translate="no" title={attachment.name}>{attachment.name}</span>
              <small>{formatFileSize(attachment.byteLength)}</small>
              <span className="attachment-actions">
                {confirmRemove === attachment.id ? (
                  // The row asks before it removes, the way a row of the My shapes list does.
                  <>
                    <button key="remove-confirm" type="button" className="my-shape-tile-action danger" disabled={locked} onClick={() => removeAttachment(attachment)}>{t("attachments.removeConfirm")}</button>
                    <button key="remove-cancel" type="button" className="my-shape-tile-action" autoFocus aria-label={t("common.cancel")} title={t("common.cancel")} onClick={() => { pendingFocusRef.current = { kind: "row", id: attachment.id }; setConfirmRemove(null); }}>
                      <X aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <>
                    {/* View only reads, so it stays on in the History view, like Download. */}
                    {attachmentView(attachment) ? (
                      <button type="button" className="my-shape-tile-action" aria-label={t("attachments.view", { name: attachment.name })} title={t("attachments.view", { name: attachment.name })} onClick={() => onView(attachment)}>
                        <Eye aria-hidden="true" />
                      </button>
                    ) : null}
                    <button type="button" className="my-shape-tile-action" aria-label={t("attachments.download", { name: attachment.name })} title={t("attachments.download", { name: attachment.name })} onClick={() => onDownload(attachment)}>
                      <Download aria-hidden="true" />
                    </button>
                    <button type="button" className="my-shape-tile-action" aria-label={t("attachments.remove", { name: attachment.name })} title={t("attachments.remove", { name: attachment.name })} disabled={locked} onClick={() => setConfirmRemove(attachment.id)}>
                      <Trash2 aria-hidden="true" />
                    </button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="attachments-note">{t("attachments.limits", {
        types: attachmentAcceptList(", "),
        text: ATTACHMENT_LIMITS.textBytes / MB,
        picture: ATTACHMENT_LIMITS.pictureBytes / MB,
        pdf: ATTACHMENT_LIMITS.pdfBytes / MB,
        files: ATTACHMENT_LIMITS.files,
        total: ATTACHMENT_LIMITS.totalBytes / MB,
      })}</p>
    </div>
  );
}
