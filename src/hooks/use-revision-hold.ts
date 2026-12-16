'use client';

import { useState, useCallback, useSyncExternalStore } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { useSession } from 'next-auth/react';
import { fetcher } from '@/lib/fetcher';

export type ActiveHold = {
  id: string;
  startedAt: string;
  tzOffsetMinutes: number;
  pausedDays: number;
};

type HoldResponse = {
  activeHold: ActiveHold | null;
};

const emptySubscribe = () => () => {};

export function useRevisionHold() {
  const { data: session } = useSession();
  const isAuthenticated = Boolean(session?.user);
  const { mutate: globalMutate } = useSWRConfig();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [mutating, setMutating] = useState(false);

  const tzOffset = mounted ? new Date().getTimezoneOffset() : 0;
  const key = mounted && isAuthenticated ? `/api/revisions/hold?tzOffset=${tzOffset}` : null;

  const { data, isLoading, mutate } = useSWR<HoldResponse>(key, fetcher);

  const revalidateAll = useCallback(async () => {
    await Promise.all([
      mutate(),
      globalMutate((k: unknown) => typeof k === 'string' && k.startsWith('/api/revisions/hold')),
      globalMutate((k: unknown) => typeof k === 'string' && k.startsWith('/api/problems/due')),
      globalMutate('/api/problems'),
      globalMutate('/api/streak'),
      globalMutate('/api/activity'),
    ]);
  }, [mutate, globalMutate]);

  const startHold = useCallback(async (): Promise<ActiveHold> => {
    setMutating(true);
    try {
      const offset = new Date().getTimezoneOffset();
      const res = await fetch('/api/revisions/hold', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tzOffsetMinutes: offset }),
      });
      const json = await res.json();
      if (res.status === 409) {
        await revalidateAll();
        return json.activeHold as ActiveHold;
      }
      if (!res.ok) {
        throw new Error(json.error ?? 'Failed to put revisions on hold');
      }
      await revalidateAll();
      return json.activeHold as ActiveHold;
    } finally {
      setMutating(false);
    }
  }, [revalidateAll]);

  const resumeHold = useCallback(async (): Promise<{
    daysShifted: number;
    problemsUpdated: number;
  }> => {
    setMutating(true);
    try {
      const offset = new Date().getTimezoneOffset();
      const res = await fetch('/api/revisions/resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tzOffsetMinutes: offset }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? 'Failed to resume revisions');
      }
      await revalidateAll();
      return {
        daysShifted: json.daysShifted ?? 0,
        problemsUpdated: json.problemsUpdated ?? 0,
      };
    } finally {
      setMutating(false);
    }
  }, [revalidateAll]);

  const activeHold = mounted ? data?.activeHold ?? null : null;

  return {
    activeHold,
    isOnHold: Boolean(activeHold),
    pausedDays: activeHold?.pausedDays ?? 0,
    isLoading: !mounted || isLoading,
    mutating,
    startHold,
    resumeHold,
  };
}
