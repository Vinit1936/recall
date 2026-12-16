'use client';

import { useSyncExternalStore } from 'react';
import useSWR from 'swr';
import { useSession } from 'next-auth/react';
import { fetcher } from '@/lib/fetcher';
import { useRevisionHold } from '@/hooks/use-revision-hold';

const emptySubscribe = () => () => {};

export function useDueSummary() {
  const { data: session } = useSession();
  const isAuthenticated = Boolean(session?.user);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const dueUrl =
    mounted && isAuthenticated
      ? `/api/problems/due?before=${endOfToday.toISOString()}`
      : null;

  const { data: dueProblems } = useSWR(dueUrl, fetcher);
  const { isOnHold } = useRevisionHold();

  const dueList = Array.isArray(dueProblems) ? dueProblems : [];
  const dueCount = mounted && isAuthenticated && !isOnHold ? dueList.length : 0;

  return { dueCount, isOnHold };
}
