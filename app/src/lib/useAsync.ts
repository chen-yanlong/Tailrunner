import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, toApiError } from '../api/client';

export type AsyncState<T> = {
  data: T | null;
  error: ApiError | null;
  loading: boolean; // first load (no data yet)
  refreshing: boolean; // pull-to-refresh with data on screen
  reload: (mode?: 'refresh' | 'hard') => void;
};

export function useAsync<T>(fn: () => Promise<T>, deps: readonly unknown[]): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const seq = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);

  const load = useCallback(
    (mode: 'initial' | 'refresh' | 'hard') => {
      const id = ++seq.current;
      if (mode === 'refresh') setRefreshing(true);
      else {
        setLoading(true);
        if (mode === 'hard') setData(null);
      }
      setError(null);
      run()
        .then((d) => {
          if (id === seq.current) setData(d);
        })
        .catch((e) => {
          if (id === seq.current) setError(toApiError(e));
        })
        .finally(() => {
          if (id === seq.current) {
            setLoading(false);
            setRefreshing(false);
          }
        });
    },
    [run],
  );

  useEffect(() => {
    load('initial');
    return () => {
      seq.current++;
    };
  }, [load]);

  return { data, error, loading, refreshing, reload: (m = 'hard') => load(m) };
}
