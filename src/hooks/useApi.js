import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../utils/api.js';

/** Կրկնվող API բեռնման տրամաբանությունը կենտրոնացնում է մեկ hook-ում։ */
export function useApi(path) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const controllerRef = useRef(null);

  const refetch = useCallback(() => setReloadKey((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError('');

    apiRequest(path, { signal: controller.signal })
      .then(setData)
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [path, reloadKey]);

  return { data, loading, error, refetch };
}
