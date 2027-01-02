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
    const detail = (event as CustomEvent<{ otherTab?: boolean; folderChanged?: boolean; freed?: boolean } | null>).detail;
    if (detail?.otherTab) return;
    try {
      channel.postMessage({ folderChanged: detail?.folderChanged === true, ...(detail?.freed === true ? { freed: true } : {}) });
    } catch {
      // As without a channel: the other tabs see it when they open the list again.
    }
  };
  channel.onmessage = (message: MessageEvent<{ folderChanged?: boolean; freed?: boolean } | null>) => {
    // Another backup folder, perhaps of the same name: only this tells the other tab, which starts over with it.
    const folderChanged = message.data?.folderChanged === true;
    const freed = message.data?.freed === true;
    target.dispatchEvent(new CustomEvent(FILE_BACKUPS_CHANGED_EVENT, { detail: { otherTab: true, ...(folderChanged ? { folderChanged } : {}), ...(freed ? { freed } : {}) } }));
  };
  target.addEventListener(FILE_BACKUPS_CHANGED_EVENT, passOn);
  return () => {
    target.removeEventListener(FILE_BACKUPS_CHANGED_EVENT, passOn);
    channel.close();
  };
}
