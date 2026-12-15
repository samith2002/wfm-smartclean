import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { z } from 'zod';

const storedSchema = z.array(z.string());

function todayKey(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Tracks which tasks are ticked for one area today.
 * State is kept on the device so it survives closing the app and works with no signal;
 * a new day starts with an empty list.
 */
export function useChecklist(areaId: string) {
  const storageKey = `wfm.checklist.v1:${areaId}:${todayKey()}`;
  const [checkedIds, setCheckedIds] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (cancelled || raw === null) return;
        const parsed = storedSchema.safeParse(JSON.parse(raw));
        if (parsed.success) setCheckedIds(new Set(parsed.data));
      })
      .catch(() => {
        // Unreadable saved state: start with nothing ticked.
      });
    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  const toggle = (taskId: string) => {
    setCheckedIds((current) => {
      const next = new Set(current);
      if (!next.delete(taskId)) next.add(taskId);
      AsyncStorage.setItem(storageKey, JSON.stringify([...next])).catch(() => {
        // The tick still shows on screen; it just will not survive a restart.
      });
      return next;
    });
  };

  return { checkedIds, toggle };
}
