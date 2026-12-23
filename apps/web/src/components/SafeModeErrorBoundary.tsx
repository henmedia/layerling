"use client";

import { Component, useRef, useState, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, Download, Home, PlusCircle } from "lucide-react";
import { guideHref } from "@/lib/guideLinks";
import { getLanguage, t } from "@/lib/i18n";
import { looksLikeMissingProgramFile } from "@/lib/newVersionWatch";
import { PROJECT_SHAPES_DB_NAME } from "@/lib/storageMigration";
import { useModalDialog } from "@/lib/useModalDialog";
import { useMovablePanel } from "@/lib/useMovablePanel";
import { isWebGLContextError } from "@/lib/webglError";

type ProjectRecord = {
  id: string;
  lylPackage?: ArrayBuffer | Uint8Array;
  skfPackage?: ArrayBuffer | Uint8Array;
};

const SAFE_MODE_DB_OPEN_TIMEOUT_MS = 5000;

type StoredProjectPackageResult =
  | { status: "ok"; bytes: Uint8Array }
  | { status: "missing" }
  | { status: "unanswered" };

/** The design as it was last saved in the browser, as a .lyl file's bytes, or why it could not be read. */
async function storedProjectPackage(projectId: string): Promise<StoredProjectPackageResult> {
  try {
    if (typeof window === "undefined" || !window.indexedDB) return { status: "missing" };
    const opened = await new Promise<IDBDatabase | "unanswered">((resolve, reject) => {
      const request = window.indexedDB.open(PROJECT_SHAPES_DB_NAME);
      let settled = false;
      const finish = (done: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        done();
      };
      const timer = setTimeout(() => {
        finish(() => resolve("unanswered"));
      }, SAFE_MODE_DB_OPEN_TIMEOUT_MS);
      request.onupgradeneeded = () => {
        // Without a version, opening a missing database would create an empty v1 database; abort instead.
        request.transaction?.abort();
      };
      request.onsuccess = () => {
        if (settled) {
          request.result.close();
          return;
        }
        finish(() => resolve(request.result));
      };
      request.onerror = () => {
        finish(() => reject(request.error ?? new Error("Could not open project shape storage")));
      };
      request.onblocked = () => {
        finish(() => resolve("unanswered"));
      };
    });
    if (opened === "unanswered") return { status: "unanswered" };
    const db = opened;
    try {
      if (!db.objectStoreNames.contains("projectShapes")) return { status: "missing" };
      // The database opened, so a read that fails or hangs is storage not answering, not a design never saved (GP25-02 review).
      const record = await new Promise<ProjectRecord | undefined | "unanswered">((resolve) => {
        const timer = setTimeout(() => resolve("unanswered"), SAFE_MODE_DB_OPEN_TIMEOUT_MS);
        const done = (value: ProjectRecord | undefined | "unanswered") => {
          clearTimeout(timer);
          resolve(value);
        };
        try {
          const transaction = db.transaction("projectShapes", "readonly");
          const request = transaction.objectStore("projectShapes").get(projectId);
          request.onsuccess = () => done(request.result as ProjectRecord | undefined);
          request.onerror = () => done("unanswered");
          transaction.onerror = () => done("unanswered");
          transaction.onabort = () => done("unanswered");
        } catch {
          done("unanswered");
        }
      });
      if (record === "unanswered") return { status: "unanswered" };
      const stored = record?.lylPackage ?? record?.skfPackage;
      if (!stored) return { status: "missing" };
      const bytes = stored instanceof Uint8Array ? stored : new Uint8Array(stored);
      return bytes.byteLength > 0 ? { status: "ok", bytes } : { status: "missing" };
    } finally {
      db.close();
    }
  } catch {
    return { status: "missing" };
  }
}

function saveBytes(bytes: Uint8Array, name: string) {
  const blob = new Blob([bytes as BlobPart], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim() || "layerling"}.lyl`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type SafeModeScreenProps = {
  error: Error | null;
  projectId?: string | null;
  projectName?: string | null;
  onGoToDashboard: () => void;
  onNewEmptyProject?: () => void;
};

/**
 * What shows instead of a blank page when something breaks: the error, a way to save the design
 * as it was last stored in the browser, and ways out. Like every window in layerling it can be
 * moved by its title bar. When the browser gave the 3D view no WebGL context, it says so and lists
 * what helps on the computer, and leaves out "Start a new design", which would stop the same way. When a file of the
 * program did not arrive, it names the connection.
 */
export function SafeModeScreen({ error, projectId, projectName, onGoToDashboard, onNewEmptyProject }: SafeModeScreenProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const movable = useMovablePanel<HTMLDivElement>("layerling.safeModePosition", { floatingStyle: { position: "absolute", margin: 0 } });
  const [backup, setBackup] = useState<"idle" | "busy" | "missing" | "unanswered">("idle");
  const noWebGL = isWebGLContextError(error);
  const programFileLost = !noWebGL && error !== null && looksLikeMissingProgramFile(`${error.name} ${error.message}`);
  useModalDialog(dialogRef, { focusOnOpen: movable.panelRef });

  const downloadBackup = async () => {
    if (!projectId) return;
    setBackup("busy");
    try {
      const result = await storedProjectPackage(projectId);
      if (result.status === "ok") {
        saveBytes(result.bytes, projectName || "layerling");
        setBackup("idle");
      } else if (result.status === "unanswered") {
        setBackup("unanswered");
      } else {
        setBackup("missing");
      }
    } catch {
      setBackup("missing");
    }
  };

  return (
    <div ref={dialogRef} className="workspace-modal safe-mode-screen" role="alertdialog" aria-modal="true" aria-labelledby="safe-mode-title" aria-describedby="safe-mode-description">
      <div className="workspace-modal-backdrop" aria-hidden="true" />
      <div
        className={`workspace-modal-card safe-mode-card ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
        ref={movable.panelRef}
        style={movable.style}
        tabIndex={-1}
      >
        <header className="workspace-modal-header movable" title={t("panel.moveHint")} {...movable.handleProps}>
          <strong id="safe-mode-title"><AlertTriangle size={20} aria-hidden="true" />{t(noWebGL ? "crash.webgl.title" : "crash.title")}</strong>
        </header>
        <div className="safe-mode-body">
          <p id="safe-mode-description">{t(noWebGL ? "crash.webgl.description" : programFileLost ? "crash.programFile" : "crash.description")}</p>
          {noWebGL ? (
            <div className="safe-mode-steps">
              <p>{t("crash.webgl.stepsTitle")}</p>
              <ol>
                <li>{t("crash.webgl.stepRestart")}</li>
                <li>{t("crash.webgl.stepAcceleration")}</li>
                <li>{t("crash.webgl.stepPrivacy")}</li>
                <li>{t("crash.webgl.stepUpdate")}</li>
                <li>{t("crash.webgl.stepOtherBrowser")}</li>
              </ol>
              <p>
                <a href={guideHref(getLanguage(), undefined, "faqWebgl")} target="_blank" rel="noreferrer">{t("guide.helpLink")}</a>
              </p>
            </div>
          ) : null}
          {projectName ? <p className="safe-mode-project">{t("crash.projectHint", { name: projectName })}</p> : null}
          {error?.message ? (
            <details className="safe-mode-details">
              <summary>{t("crash.details")}</summary>
              <pre>{error.message}</pre>
            </details>
          ) : null}
          {backup === "missing" ? <p className="safe-mode-note" role="status">{t("crash.backupMissing")}</p> : null}
          {backup === "unanswered" ? <p className="safe-mode-note" role="status">{t("crash.backupUnanswered")}</p> : null}
          <div className="safe-mode-actions">
            {projectId ? (
              <button type="button" className="primary" onClick={downloadBackup} disabled={backup === "busy"}>
                <Download size={16} aria-hidden="true" />
                {t("crash.downloadBackup")}
              </button>
            ) : null}
            <button type="button" onClick={onGoToDashboard}>
              <Home size={16} aria-hidden="true" />
              {t("crash.goToDashboard")}
            </button>
            {onNewEmptyProject && !noWebGL ? (
              <button type="button" onClick={onNewEmptyProject}>
                <PlusCircle size={16} aria-hidden="true" />
                {t("crash.newEmptyProject")}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

type Props = {
  children: ReactNode;
  projectId?: string | null;
  projectName?: string | null;
  /** Called to leave the broken editor; the caller takes the editor down, so it starts afresh next time. */
  onGoToDashboard: () => void;
  onNewEmptyProject?: () => void;
};

type State = { error: Error | null };

/**
 * Catches an error while the editor draws, so a design that cannot be shown does not take the
 * whole page down. Give it a `key` per design: opening another one starts it clean.
 */
export class SafeModeErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("layerling: the editor stopped with an error", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <SafeModeScreen
        error={this.state.error}
        projectId={this.props.projectId}
        projectName={this.props.projectName}
        onGoToDashboard={this.props.onGoToDashboard}
        onNewEmptyProject={this.props.onNewEmptyProject}
      />
    );
  }
}
