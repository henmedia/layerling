"use client";

import { memo, useEffect, useState, type ComponentType } from "react";
import { RefreshCw, X } from "lucide-react";
import { t } from "@/lib/i18n";
import { PROGRAM_FILE_MISSING_EVENT } from "@/lib/newVersionWatch";
import { loadRepairing } from "@/lib/programFileRepair";

/**
 * Code that loads when it is used (writing SVG, reading model files): asked for once more when the first request
 * fails (a copy damaged on this computer is replaced first), and when that fails too the page hears of it (so it can offer a newer version) and the caller gets the error.
 */
export function loadProgramPart<T>(load: () => Promise<T>): Promise<T> {
  return loadRepairing(load).catch((error: unknown) => {
    window.dispatchEvent(new CustomEvent(PROGRAM_FILE_MISSING_EVENT, { detail: String(error) }));
    throw error;
  });
}

/**
 * A component with a chunk of its own that cannot be drawn without it (the editor): asked for once more when the first
 * request fails. React and Next keep a failed load for good, so each design opened after it stopped with the same error
 * until the page was loaded anew; here the next one put on the page asks again. `make` is the `dynamic(load, ...)` call.
 */
export function reloadableComponent<P extends object>(
  load: () => Promise<ComponentType<P>>,
  make: (load: () => Promise<ComponentType<P>>) => ComponentType<P>,
): ComponentType<P> {
  const fresh = (): ComponentType<P> => make(() => loadProgramPart(load).catch((error: unknown) => {
    current = fresh();
    throw error;
  }));
  let current = fresh();
  return function ReloadableComponent(props: P) {
    const [Shown] = useState(() => current);
    return <Shown {...props} />;
  };
}

/**
 * A window or panel of the editor whose code comes when it is first shown, not with the editor or the 3D view
 * (Antigravity round 22). A failed request is tried once more at once; when that fails too, `Failed` stands in its
 * place with the same props (where the panel needs its own way of saying so, as the second view's window), or else a
 * notice with "Try again" and, for a panel that has `onClose`, `onCancel` or `onExit`, a button that closes it; a window
 * that only gives an answer says with `closeBy` which one closing it is, or whoever waits for it waits for good. The rest of the editor goes
 * on as it is: a failed chunk thrown inside a render would take the whole editor down. The page is told as well, so
 * it can look whether layerling was updated meanwhile and offer to reload. Opened again later, the panel asks anew.
 *
 * Offline the chunks come from the service worker's store, which keeps `/_next/static/`
 * (of the languages only those in use).
 */
export function lazyPanel<P extends object>(
  load: () => Promise<ComponentType<P>>,
  Failed?: ComponentType<P>,
  closeBy?: (props: P) => void,
): ComponentType<P> & { preload: () => Promise<unknown> } {
  let loaded: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;
  const fetchOnce = () => {
    pending ??= loadRepairing(load)
      .then(
        (component) => {
          loaded = component;
          return component;
        },
        (error: unknown) => {
          // The next opening asks again: a connection that came back brings it.
          pending = null;
          throw error;
        },
      );
    return pending;
  };

  function LazyPanel(props: P) {
    const [component, setComponent] = useState<ComponentType<P> | null>(() => loaded);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
      if (component) return;
      let live = true;
      fetchOnce().then(
        (next) => {
          if (live) setComponent(() => next);
        },
        (error: unknown) => {
          if (!live) return;
          setFailed(true);
          window.dispatchEvent(new CustomEvent(PROGRAM_FILE_MISSING_EVENT, { detail: String(error) }));
        },
      );
      return () => {
        live = false;
      };
    }, [component, attempt]);
    if (component) {
      const Panel = component;
      return <Panel {...props} />;
    }
    if (!failed) return null;
    if (Failed) return <Failed {...props} />;
    // Tool panels close by onCancel, the interactive help by onExit: any of them puts the panel away.
    const { onClose: close, onCancel, onExit } = props as { onClose?: unknown; onCancel?: unknown; onExit?: unknown };
    const onClose = closeBy ? () => closeBy(props) : [close, onCancel, onExit].find((handler) => typeof handler === "function");
    return (
      <div className="new-version-notice lazy-panel-failed" role="alert">
        <p>{t("lazyPanel.failed")}</p>
        <div className="new-version-notice-actions">
          {typeof onClose === "function" ? (
            <button type="button" className="secondary" onClick={() => (onClose as () => void)()}>
              <X size={16} aria-hidden="true" />
              {t("lazyPanel.close")}
            </button>
          ) : null}
          <button
            type="button"
            className="primary"
            onClick={() => {
              setFailed(false);
              setAttempt((count) => count + 1);
            }}
          >
            <RefreshCw size={16} aria-hidden="true" />
            {t("lazyPanel.retry")}
          </button>
        </div>
      </div>
    );
  }
  const MemoLazyPanel = memo(LazyPanel) as unknown as ComponentType<P>;
  return Object.assign(MemoLazyPanel, { preload: () => fetchOnce().catch(() => undefined) });
}
