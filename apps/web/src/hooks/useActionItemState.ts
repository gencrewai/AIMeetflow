import { useCallback, useState } from 'react';

const STORAGE_KEY_PREFIX = 'meetflow:action-items:';

interface ActionItemState {
  checked: boolean[];
  toggle: (index: number) => void;
}

export function useActionItemState(summaryId: string | undefined, itemCount: number): ActionItemState {
  const storageKey = summaryId ? `${STORAGE_KEY_PREFIX}${summaryId}` : '';

  const loadState = (): boolean[] => {
    if (!storageKey) return new Array(itemCount).fill(false);
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as boolean[];
        // Pad or trim to match current itemCount
        if (parsed.length < itemCount) return [...parsed, ...new Array(itemCount - parsed.length).fill(false)];
        return parsed.slice(0, itemCount);
      }
    } catch { /* ignore */ }
    return new Array(itemCount).fill(false);
  };

  const [checked, setChecked] = useState<boolean[]>(loadState);

  const toggle = useCallback((index: number) => {
    setChecked((prev) => {
      const next = [...prev];
      next[index] = !next[index];
      if (storageKey) {
        try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* ignore */ }
      }
      return next;
    });
  }, [storageKey]);

  return { checked, toggle };
}
