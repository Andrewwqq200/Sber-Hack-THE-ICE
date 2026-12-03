import { useState } from 'react';

export function useClaim<T extends string | number>(send: (id: T) => Promise<unknown>, onDone: () => void) {
  const [claiming, setClaiming] = useState<T | null>(null);
  const [claimError, setClaimError] = useState('');

  async function claim(id: T) {
    setClaiming(id);
    setClaimError('');
    try {
      await send(id);
      onDone();
    } catch (failure) {
      setClaimError(failure instanceof Error ? failure.message : 'Не удалось получить награду');
    } finally {
      setClaiming(null);
    }
  }

  return { claim, claiming, claimError };
}
