'use client';

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { fetcher } from '@/lib/fetcher';
import { useRevisionHold } from '@/hooks/use-revision-hold';

export function useDueSummary() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const dueUrl = mounted ? `/api/problems/due?before=${endOfToday.toISOString()}` : null;

  const { data: dueProblems } = useSWR(dueUrl, fetcher);
  const { isOnHold } = useRevisionHold();

  const dueList = Array.isArray(dueProblems) ? dueProblems : [];
  const dueCount = mounted && !isOnHold ? dueList.length : 0;

  return { dueCount, isOnHold };
}
