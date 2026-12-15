import type { SVGProps } from 'react';

type SheetRoadmapIconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & {
  size?: number;
  strokeWidth?: number;
  /** Highlights the roadmap origin node in Recall orange (#F7981E). */
  accented?: boolean;
};

/**
 * Custom hooked-roadmap vector mark for DSA Sheets and navigation links.
 * Pairs a branching HookSidebar spine with structured checklist bars.
 */
export function SheetRoadmapIcon({
  size = 16,
  strokeWidth = 1.75,
  accented = false,
  color = 'currentColor',
  className,
  ...props
}: SheetRoadmapIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Curved roadmap spine echoing HookSidebar */}
      <path d="M5.5 8V15a3 3 0 0 0 3 3H10" />
      <path d="M5.5 12H10" />

      {/* Top origin node */}
      <circle
        cx="5.5"
        cy="5.5"
        r={accented ? 2.2 : 1.75}
        fill={accented ? '#F7981E' : color}
        stroke="none"
      />

      {/* Structured problem rows */}
      <path d="M13 5.5h6.5" />
      <path d="M13 12h6.5" />
      <path d="M13 18h4.5" />
    </svg>
  );
}
