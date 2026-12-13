'use client';

import { useEffect, useState } from 'react';

const GITHUB_STARS_CACHE_KEY = 'recall_github_stars';
const DEFAULT_GITHUB_STARS = 4;

export function formatStars(count: number): string {
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return count.toString();
}

export function useGitHubStars(initialStars = DEFAULT_GITHUB_STARS): number {
  // Keep server and initial client render identical to avoid hydration mismatch.
  const [stars, setStars] = useState<number>(initialStars);

  useEffect(() => {
    let mounted = true;
    let cachedStars: number | null = null;

    try {
      const cachedValue = localStorage.getItem(GITHUB_STARS_CACHE_KEY);
      const parsedStars = cachedValue === null ? Number.NaN : Number(cachedValue);
      if (Number.isFinite(parsedStars) && parsedStars >= 0) {
        cachedStars = parsedStars;
      }
    } catch {
      // Fallback count stays active when storage is unavailable.
    }

    fetch('/api/github/stars')
      .then((res) => res.json())
      .then((data) => {
        if (mounted && typeof data?.stars === 'number') {
          setStars(data.stars);
          try {
            localStorage.setItem(GITHUB_STARS_CACHE_KEY, String(data.stars));
          } catch {}
        }
      })
      .catch(() => {
        if (mounted && cachedStars !== null) setStars(cachedStars);
      });

    return () => {
      mounted = false;
    };
  }, []);

  return stars;
}
