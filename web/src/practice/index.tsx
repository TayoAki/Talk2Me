// Practice, ready to drop into an app: the screens with the given host.
import { useEffect, useState } from "react";
import { PracticeHostProvider, type PracticeHost } from "./host";
import { PracticeApp } from "./PracticeApp";

export function Practice({ host }: { host: () => Promise<PracticeHost> }) {
  const [ready, setReady] = useState<PracticeHost | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    host()
      .then(setReady)
      .catch((e) => setError((e as Error).message));
  }, [host]);
  if (error) return <p className="text-sm text-error">Practice didn't start: {error}</p>;
  if (!ready) return null;
  return (
    <PracticeHostProvider host={ready}>
      <PracticeApp />
    </PracticeHostProvider>
  );
}

export type { PracticeHost } from "./host";
