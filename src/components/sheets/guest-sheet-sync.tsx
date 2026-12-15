'use client';

import { useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useSWRConfig } from 'swr';
import { clearGuestCompletedKeys, readGuestCompletedKeys } from '@/lib/sheets/client-storage';
import { toast } from '@/components/ui/toast';

let activeSyncPromise: Promise<void> | null = null;

/**
 * Automatically migrates guest localStorage sheet checkmarks into Postgres
 * once the user signs in, regardless of which authenticated page they land on.
 */
export function GuestSheetSyncBridge() {
  const { status } = useSession();
  const { mutate } = useSWRConfig();

  useEffect(() => {
    if (status !== 'authenticated') return;
    const keys = readGuestCompletedKeys();
    if (keys.size === 0 || activeSyncPromise) return;

    const canonicalKeys = [...keys];
    activeSyncPromise = (async () => {
      try {
        const res = await fetch('/api/sheets/progress/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ canonicalKeys }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as { synced?: number };
        clearGuestCompletedKeys();
        mutate((k: unknown) => typeof k === 'string' && k.startsWith('/api/sheets/'));
        if ((json.synced ?? 0) > 0) {
          toast.success(`Synced ${json.synced} sheet item${json.synced === 1 ? '' : 's'} to your account`);
        }
      } catch {
        // Keep localStorage intact on transient failure so next load retries safely
      } finally {
        activeSyncPromise = null;
      }
    })();
  }, [status, mutate]);

  return null;
}
