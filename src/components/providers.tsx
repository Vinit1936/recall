'use client';

import { useEffect } from 'react';
import { SessionProvider } from 'next-auth/react';
import { SWRConfig, useSWRConfig } from 'swr';
import { localStorageProvider } from '@/lib/swr-cache';
import { registerAppMutate } from '@/lib/problem-actions';
import { GuestSheetSyncBridge } from '@/components/sheets/guest-sheet-sync';

function SwrMutateBridge() {
  const { mutate } = useSWRConfig();
  useEffect(() => {
    registerAppMutate(mutate);
  }, [mutate]);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <SWRConfig
        value={{
          provider: localStorageProvider,
          revalidateOnFocus: false,
          revalidateIfStale: true,
          dedupingInterval: 2000,
          focusThrottleInterval: 30000,
        }}
      >
        <SwrMutateBridge />
        <GuestSheetSyncBridge />
        {children}
      </SWRConfig>
    </SessionProvider>
  );
}
