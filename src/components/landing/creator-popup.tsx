'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { CreatorSupportCard } from '@/components/creator-support-card';

export const CREATOR_POPUP_STARRED_KEY = 'recall_creator_popup_starred';
export const CREATOR_POPUP_DISMISSED_KEY = 'recall_creator_popup_dismissed_at';
export const CREATOR_POPUP_DISMISS_MS = 30 * 24 * 60 * 60 * 1000;

const SCROLL_TRIGGER_MAX_PX = 260;
const SCROLL_TRIGGER_VIEWPORT_RATIO = 0.3;
const DELAY_TRIGGER_MS = 4500;

const emptySubscribe = () => () => {};

type StorageLike = Pick<Storage, 'getItem'>;

export function shouldShowCreatorPopup(storage: StorageLike | null, now = Date.now()): boolean {
  if (!storage) return true;
  try {
    if (storage.getItem(CREATOR_POPUP_STARRED_KEY) === 'true') {
      return false;
    }
    const dismissedRaw = storage.getItem(CREATOR_POPUP_DISMISSED_KEY);
    if (dismissedRaw) {
      const dismissedAt = Number(dismissedRaw);
      if (Number.isFinite(dismissedAt) && now - dismissedAt < CREATOR_POPUP_DISMISS_MS) {
        return false;
      }
    }
  } catch {
    return true;
  }
  return true;
}

function getCurrentScrollOffset(eventTarget?: EventTarget | null): number {
  const targetOffset =
    eventTarget && typeof (eventTarget as HTMLElement).scrollTop === 'number'
      ? (eventTarget as HTMLElement).scrollTop
      : 0;
  const lenisOffset = typeof window !== 'undefined' ? window.__lenis?.scroll ?? 0 : 0;

  return Math.max(
    window.scrollY || 0,
    document.documentElement?.scrollTop || 0,
    document.body?.scrollTop || 0,
    lenisOffset,
    targetOffset
  );
}

export function LandingCreatorPopup() {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!mounted) return;

    let storage: StorageLike | null = null;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }

    if (!shouldShowCreatorPopup(storage)) {
      return;
    }

    let settled = false;
    let fallbackTimer: number | undefined;
    let initialScrollTimer: number | undefined;

    const reveal = () => {
      if (settled) return;
      settled = true;
      setVisible(true);
      window.removeEventListener('scroll', onScroll, true);
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
      if (initialScrollTimer !== undefined) window.clearTimeout(initialScrollTimer);
    };

    const pastHeroThreshold = (eventTarget?: EventTarget | null) => {
      const threshold = Math.min(
        SCROLL_TRIGGER_MAX_PX,
        Math.round(window.innerHeight * SCROLL_TRIGGER_VIEWPORT_RATIO)
      );
      return getCurrentScrollOffset(eventTarget) >= threshold;
    };

    const onScroll = (event: Event) => {
      if (pastHeroThreshold(event.target)) {
        reveal();
      }
    };

    if (pastHeroThreshold()) {
      initialScrollTimer = window.setTimeout(reveal, 700);
    } else {
      window.addEventListener('scroll', onScroll, { passive: true, capture: true });
      fallbackTimer = window.setTimeout(reveal, DELAY_TRIGGER_MS);
    }

    return () => {
      window.removeEventListener('scroll', onScroll, true);
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
      if (initialScrollTimer !== undefined) window.clearTimeout(initialScrollTimer);
    };
  }, [mounted]);

  const handleDismiss = useCallback(() => {
    setVisible(false);
    try {
      window.localStorage.setItem(CREATOR_POPUP_DISMISSED_KEY, String(Date.now()));
    } catch {}
  }, []);

  const handleStarClick = useCallback(() => {
    setVisible(false);
    try {
      window.localStorage.setItem(CREATOR_POPUP_STARRED_KEY, 'true');
    } catch {}
  }, []);

  if (!mounted) return null;

  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {visible && (
          <motion.aside
            data-creator-popup
            aria-label="Support Recall and follow Vinit Patil"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: 12,
              scale: 0.96,
              transition: { duration: 0.16, ease: [0.32, 0, 0.67, 0] },
            }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="creator-landing-popup-shell"
            style={{
              position: 'fixed',
              right: 22,
              bottom: 22,
              zIndex: 9990,
            }}
          >
            <CreatorSupportCard
              variant="popup"
              onDismiss={handleDismiss}
              onStarClick={handleStarClick}
            />
          </motion.aside>
        )}
      </AnimatePresence>
    </MotionConfig>,
    document.body
  );
}
