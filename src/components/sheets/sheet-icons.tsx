import { SheetRoadmapIcon } from '@/components/ui/sheet-roadmap-icon';
import { PlatformLogo } from '@/lib/platforms/logos';

/**
 * Official YouTube brand mark (#FF0000 rounded play rectangle with crisp white triangle).
 */
export function YouTubeIcon({
  size = 16,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"
        fill="#FF0000"
      />
      <path d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="#FFFFFF" />
    </svg>
  );
}

/**
 * Resolves the crispest authentic platform icon key from both the normalized platform enum
 * and the actual practice URL domain (e.g. NeetCode, SPOJ, TUF, GeeksforGeeks).
 */
export function resolveResourcePlatform(platform: string, practiceUrl?: string | null): string {
  if (practiceUrl) {
    try {
      const host = new URL(practiceUrl).hostname.toLowerCase();
      if (host.includes('leetcode.com')) return 'LEETCODE';
      if (host.includes('takeuforward.org')) return 'TUF';
      if (host.includes('geeksforgeeks.org')) return 'GFG';
      if (host.includes('codingninjas.com') || host.includes('naukri.com')) return 'CODINGNINJAS';
      if (host.includes('neetcode.io')) return 'NEETCODE';
      if (host.includes('spoj.com')) return 'SPOJ';
      if (host.includes('hackerrank.com')) return 'HACKERRANK';
      if (host.includes('codechef.com')) return 'CODECHEF';
      if (host.includes('codeforces.com')) return 'CODEFORCES';
    } catch {
      // Fallback to stored platform
    }
  }
  return platform;
}

/**
 * Displays the authentic source/curator brand mark when available,
 * or a clean generic icon for sheets without an official standalone logo.
 */
export function SheetCuratorLogo({
  slug,
  era,
  sourceUrl,
  size = 16,
}: {
  slug: string;
  era?: string;
  sourceUrl?: string;
  size?: number;
}) {
  if (slug.startsWith('striver-') || sourceUrl?.includes('takeuforward.org')) {
    const isOld = era === 'classic' || slug.endsWith('-classic');
    return <PlatformLogo platform={isOld ? 'TUF_OG' : 'TUF'} size={size} borderRadius={3} />;
  }
  if (slug.startsWith('neetcode-') || sourceUrl?.includes('neetcode.io')) {
    return <PlatformLogo platform="NEETCODE" size={size} borderRadius={3} />;
  }
  if (slug.startsWith('leetcode-') || sourceUrl?.includes('leetcode.com')) {
    return <PlatformLogo platform="LEETCODE" size={size} borderRadius={3} />;
  }
  return (
    <SheetRoadmapIcon
      size={Math.max(15, size)}
      strokeWidth={1.85}
      accented
      className="text-[var(--text-normal)]"
    />
  );
}
