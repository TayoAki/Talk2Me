// Settings' sync section: which folder Practice syncs through, when it last
// did and with which devices, and Sync now.
import { useEffect, useState } from "react";
import { FolderSync } from "lucide-react";
import { useHost } from "./host";
import { lastSync, syncPractice, type SyncFolder, type SyncResult } from "./sync";
import { primary, secondary } from "./ui";

const ago = (ms: number) => {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`;
};

export function describeSync(r: SyncResult, now: number) {
  const parts = [
    r.devices.length
      ? `Synced with ${[...new Set(r.devices)].join(" and ")} ${ago(now - r.at)}`
      : `Synced ${ago(now - r.at)}; no other device has synced here yet`,
  ];
  if (r.pulled) parts.push(`${r.pulled} new ${r.pulled === 1 ? "item" : "items"} came in`);
  if (r.waiting) {
    parts.push(
      `${r.waiting} ${r.waiting === 1 ? "recording is" : "recordings are"} still on the way and will come in next time`,
    );
  }
  return `${parts.join(". ")}.`;
}

export function SyncSection({ onSynced }: { onSynced: () => void }) {
  const host = useHost();
  const [folder, setFolder] = useState<SyncFolder | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(lastSync());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!host.syncFolder) return;
    void host
      .syncFolder()
      .then(setFolder)
      .catch(() => setFolder(null));
  }, [host]);

  if (!host.syncFolder || folder === undefined) return null;

  const sync = async (to: SyncFolder) => {
    setBusy(true);
    setError(null);
    try {
      setResult(await syncPractice(host, to));
      onSynced();
    } catch (e) {
      setError((e as Error).message ?? String(e));
    } finally {
      setBusy(false);
    }
  };
  const choose = async () => {
    const picked = await host.chooseSyncFolder?.().catch(() => null);
    if (!picked) return;
    setFolder(picked);
    await sync(picked);
  };

  return (
    <div className="space-y-3 rounded-lg border border-line p-4" data-sync={folder ? "on" : "off"}>
      <h3 className="flex items-center gap-2 font-medium">
        <FolderSync size={15} /> Sync with your other devices
      </h3>
      {folder ? (
        <>
          <p className="text-sm text-ink-2">
            Practice syncs through <span className="font-medium text-text">{folder.label}</span>, by
            itself when you open it. Lessons, recordings, notes and sparks from your other devices
            come in; nothing is replaced.
          </p>
          {result && (
            <p className="text-sm text-ink-3" data-sync-status>
              {describeSync(result, host.now())}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={primary}
              disabled={busy}
              onClick={() => void sync(folder)}
            >
              {busy ? "Syncing…" : "Sync now"}
            </button>
            {host.chooseSyncFolder && (
              <button type="button" className={secondary} onClick={() => void choose()}>
                Choose another folder
              </button>
            )}
          </div>
        </>
      ) : host.chooseSyncFolder ? (
        <>
          <p className="text-sm text-ink-2">
            Choose a folder your other devices can reach too, such as one in iCloud Drive. Each
            device keeps its copy there and takes in the others' lessons, recordings and notes.
          </p>
          <button type="button" className={secondary} onClick={() => void choose()}>
            Choose a folder
          </button>
        </>
      ) : (
        <p className="text-sm text-ink-2">{host.syncFolderHelp}</p>
      )}
      {error && (
        <p className="text-sm text-ink-3" role="status">
          The sync didn't finish ({error}). Nothing on this device was lost.
        </p>
      )}
    </div>
  );
}
