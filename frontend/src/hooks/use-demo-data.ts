import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

export function useDemoData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const pending = useRef<AbortController | null>(null);

  const reload = useCallback(() => {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setError('');
    void load().then(
      result => { if (!request.signal.aborted) setData(result); },
      () => { if (!request.signal.aborted) setError('Не удалось загрузить данные. Проверьте подключение к API.'); },
    );
  }, [load]);
  useFocusEffect(useCallback(() => {
    reload();
    return () => pending.current?.abort();
  }, [reload]));

  return { data, error, reload };
}
