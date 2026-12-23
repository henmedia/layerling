import { FILE_BACKUPS_CHANGED_EVENT } from "@/lib/fileBackups";

const CHANNEL = "layerling-file-backups";

/**
 * Passes on to the other tabs that the automatic backups changed, and says it here when they changed there: the event
 * reaches its own tab only, so an open list of earlier versions stayed as it was until it was opened again. What comes
 * from another tab is not passed on once more. Returns what ends it.
 */
export function shareFileBackupChanges(target: EventTarget = window): () => void {
  if (typeof BroadcastChannel === "undefined") return () => undefined;
  let channel: BroadcastChannel;
  try {
    channel = new BroadcastChannel(CHANNEL);
  } catch {
    // Without it the other tabs see the change when they open the list again.
    return () => undefined;
  }
  const passOn = (event: Event) => {
    if ((event as CustomEvent<{ otherTab?: boolean } | null>).detail?.otherTab) return;
    channel.postMessage("changed");
  };
  channel.onmessage = () => target.dispatchEvent(new CustomEvent(FILE_BACKUPS_CHANGED_EVENT, { detail: { otherTab: true } }));
  target.addEventListener(FILE_BACKUPS_CHANGED_EVENT, passOn);
  return () => {
    target.removeEventListener(FILE_BACKUPS_CHANGED_EVENT, passOn);
    channel.close();
  };
}
