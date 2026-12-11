import { useCallback, useEffect, useRef, useState } from 'react';
import { OfflineError } from './api';
import { offline } from './storage';

type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();

/** Tell every screen showing `key` to reload (e.g. after saving a spot). */
export function invalidate(...keys: string[]) {
  for (const k of keys) listeners.get(k)?.forEach((fn) => fn());
}

export interface Query<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  /** Set when the data shown is the saved offline copy; the time it was saved. */
  offlineSince: string | null;
  reload: () => Promise<void>;
}

/**
 * Loads data from the API and keeps the last good copy on the phone.
 * With no connection it returns the saved copy and says when it was saved.
 */
export function useCachedQuery<T>(key: string | null, fetcher: () => Promise<T>): Query<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [offlineSince, setOfflineSince] = useState<string | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const reload = useCallback(async () => {
    if (!key) return;
    setLoading(true);
    try {
      const fresh = await fetcherRef.current();
      setData(fresh);
      setError(null);
      setOfflineSince(null);
      await offline.save(key, fresh);
    } catch (e) {
      const cached = await offline.load<T>(key);
      if (cached) {
        setData(cached.data);
        setOfflineSince(e instanceof OfflineError ? cached.savedAt : null);
      }
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    if (!key) return;
    let alive = true;
    // Show the saved copy at once, then refresh from the server.
    offline.load<T>(key).then((c) => {
      if (alive && c) setData((d) => d ?? c.data);
    });
    reload();
    const set = listeners.get(key) ?? new Set();
    set.add(reload);
    listeners.set(key, set);
    return () => {
      alive = false;
      set.delete(reload);
    };
  }, [key, reload]);

  return { data, loading, error, offlineSince, reload };
}
