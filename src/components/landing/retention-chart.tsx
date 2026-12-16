'use client';

import { useRef, useEffect, useState } from 'react';
import { useInView } from 'motion/react';

export function RetentionChart() {
  const containerRef = useRef<HTMLDivElement>(null);
  const decayPathRef = useRef<SVGPathElement>(null);
  const spacedPathRef = useRef<SVGPathElement>(null);
  const isInView = useInView(containerRef, { once: true, margin: '-80px' });

  const [decayLength, setDecayLength] = useState(650);
  const [spacedLength, setSpacedLength] = useState(800);
  const animated = isInView;

  useEffect(() => {
    if (decayPathRef.current) {
      try {
        setDecayLength(decayPathRef.current.getTotalLength());
      } catch {}
    }
    if (spacedPathRef.current) {
      try {
        setSpacedLength(spacedPathRef.current.getTotalLength());
      } catch {}
    }
  }, []);

  const decayD = 'M 40 65 C 200 80, 350 180, 660 260';
  const spacedD = 'M 40 70 C 80 110, 140 160, 185 175 L 185 90 C 220 75, 280 120, 330 150 L 330 75 C 370 65, 430 100, 475 125 L 475 65 C 520 55, 600 70, 660 80';

  const markers = [
    { x: 40, day: 'Day 0', sub: 'Initial Solve', dotY: 70, dotColor: '#e5e5e5', delay: 0.5 },
    { x: 185, day: 'Day 3', sub: '1st Review', dotY: 90, dotColor: '#e5e5e5', delay: 1.0 },
    { x: 330, day: 'Day 7', sub: '2nd Review', dotY: 75, dotColor: '#e5e5e5', delay: 1.5 },
    { x: 475, day: 'Day 14', sub: '3rd Review', dotY: 65, dotColor: '#e5e5e5', delay: 2.0 },
    { x: 660, day: 'Day 30', sub: 'Mastered', dotY: 80, dotColor: '#4ade80', subColor: '#4ade80', delay: 2.5 },
  ];

  const mobileDecayD = 'M 24 52 C 110 62, 190 124, 336 168';
  const mobileSpacedD =
    'M 24 54 C 50 78, 76 112, 102 122 L 102 68 C 125 58, 155 86, 180 104 L 180 58 C 205 50, 235 72, 258 88 L 258 50 C 285 44, 315 54, 336 60';
  const mobileMarkers = [
    { x: 24, anchor: 'start' as const, day: 'D0', sub: 'Solve', dotY: 54, delay: 0.3 },
    { x: 102, anchor: 'middle' as const, day: 'D3', sub: '1st', dotY: 68, delay: 0.6 },
    { x: 180, anchor: 'middle' as const, day: 'D7', sub: '2nd', dotY: 58, delay: 0.9 },
    { x: 258, anchor: 'middle' as const, day: 'D14', sub: '3rd', dotY: 50, delay: 1.2 },
    { x: 336, anchor: 'end' as const, day: 'D30', sub: 'Mastered', dotY: 60, subColor: '#4ade80', delay: 1.5 },
  ];

  return (
    <div
      ref={containerRef}
      className="retention-chart-wrap"
      style={{
        background: 'var(--surface)',
        padding: '24px 16px 16px',
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        transition: 'background 0.2s ease',
      }}
    >
      {/* Desktop SVG */}
      <svg
        className="retention-chart-desktop"
        viewBox="0 0 700 360"
        style={{ width: '100%', height: '100%', display: 'block' }}
        preserveAspectRatio="xMidYMid meet"
        aria-label="Ebbinghaus Forgetting Curve vs Spaced Repetition Chart"
        suppressHydrationWarning
      >
        {/* Legend */}
        <g>
          <line
            x1="40"
            y1="30"
            x2="60"
            y2="30"
            stroke="#f87171"
            strokeWidth="1.5"
            strokeDasharray="4 3"
            opacity="0.6"
          />
          <text
            x="68"
            y="33"
            fill="var(--text-secondary)"
            fontSize="10"
            fontFamily="var(--font-geist-mono), monospace"
          >
            Forgetting curve
          </text>

          <line
            x1="200"
            y1="30"
            x2="220"
            y2="30"
            stroke="var(--text-primary)"
            strokeWidth="2"
          />
          <text
            x="228"
            y="33"
            fill="var(--text-secondary)"
            fontSize="10"
            fontFamily="var(--font-geist-mono), monospace"
          >
            With spaced repetition
          </text>
        </g>

        {/* Horizontal grid lines */}
        {[100, 160, 220, 280].map((y) => (
          <line
            key={y}
            x1="40"
            y1={y}
            x2="660"
            y2={y}
            stroke="var(--border)"
            strokeWidth="1"
          />
        ))}

        {/* Forgetting curve — red dashed */}
        <path
          ref={decayPathRef}
          d={decayD}
          fill="none"
          stroke="#f87171"
          strokeWidth="1.5"
          strokeDasharray={`${decayLength} ${decayLength}`}
          strokeDashoffset={animated ? 0 : decayLength}
          style={{
            transition: animated ? 'stroke-dashoffset 1.5s ease-out 0s' : 'none',
          }}
          opacity="0.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          suppressHydrationWarning
        />

        {/* Spaced repetition curve — white/light */}
        <path
          ref={spacedPathRef}
          d={spacedD}
          fill="none"
          stroke="var(--text-primary)"
          strokeWidth="2"
          strokeDasharray={`${spacedLength} ${spacedLength}`}
          strokeDashoffset={animated ? 0 : spacedLength}
          style={{
            transition: animated ? 'stroke-dashoffset 2s ease-out 0.5s' : 'none',
          }}
          strokeLinecap="round"
          strokeLinejoin="round"
          suppressHydrationWarning
        />

        {/* Review dots */}
        {markers.map((m) => (
          <circle
            key={m.day}
            cx={m.x}
            cy={m.dotY}
            r="5"
            fill={m.subColor || 'var(--text-primary)'}
            opacity={animated ? 1 : 0}
            style={{
              transition: animated ? `opacity 0.2s ease-out ${m.delay}s` : 'none',
            }}
          />
        ))}

        {/* X axis labels */}
        {markers.map((m) => (
          <g key={m.day}>
            <text
              x={m.x}
              y="300"
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize="10"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {m.day}
            </text>
            <text
              x={m.x}
              y="315"
              textAnchor="middle"
              fill={m.subColor || 'var(--text-tertiary)'}
              fontSize="10"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {m.sub}
            </text>
          </g>
        ))}
      </svg>

      {/* Mobile Compact SVG (crisp readable typography at 320px-640px) */}
      <svg
        className="retention-chart-mobile"
        viewBox="0 0 360 220"
        style={{ width: '100%', height: 'auto', display: 'none' }}
        preserveAspectRatio="xMidYMid meet"
        aria-label="Ebbinghaus Forgetting Curve vs Spaced Repetition Chart"
        suppressHydrationWarning
      >
        <g>
          <line
            x1="20"
            y1="20"
            x2="38"
            y2="20"
            stroke="#f87171"
            strokeWidth="2"
            strokeDasharray="4 3"
            opacity="0.75"
          />
          <text
            x="45"
            y="24"
            fill="var(--text-secondary)"
            fontSize="11.5"
            fontFamily="var(--font-geist-mono), monospace"
          >
            Forgetting curve
          </text>

          <line
            x1="176"
            y1="20"
            x2="194"
            y2="20"
            stroke="var(--text-primary)"
            strokeWidth="2.2"
          />
          <text
            x="201"
            y="24"
            fill="var(--text-secondary)"
            fontSize="11.5"
            fontFamily="var(--font-geist-mono), monospace"
          >
            Spaced repetition
          </text>
        </g>

        {[64, 102, 140, 178].map((y) => (
          <line
            key={y}
            x1="20"
            y1={y}
            x2="340"
            y2={y}
            stroke="var(--border)"
            strokeWidth="1"
          />
        ))}

        <path
          d={mobileDecayD}
          fill="none"
          stroke="#f87171"
          strokeWidth="1.8"
          strokeDasharray="5 4"
          opacity="0.75"
          strokeLinecap="round"
        />

        <path
          d={mobileSpacedD}
          fill="none"
          stroke="var(--text-primary)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {mobileMarkers.map((m) => (
          <circle
            key={m.day}
            cx={m.x}
            cy={m.dotY}
            r="4.5"
            fill={m.subColor || 'var(--text-primary)'}
          />
        ))}

        {mobileMarkers.map((m) => (
          <g key={m.day}>
            <text
              x={m.x}
              y="197"
              textAnchor={m.anchor}
              fill="var(--text-secondary)"
              fontSize="11"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {m.day}
            </text>
            <text
              x={m.x}
              y="212"
              textAnchor={m.anchor}
              fill={m.subColor || 'var(--text-secondary)'}
              fontSize="10.5"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {m.sub}
            </text>
          </g>
        ))}
      </svg>

      <style>{`
        @media (max-width: 640px) {
          .retention-chart-wrap {
            padding: 14px 10px 12px !important;
            height: auto !important;
          }
          .retention-chart-desktop {
            display: none !important;
          }
          .retention-chart-mobile {
            display: block !important;
          }
        }
      `}</style>
    </div>
  );
}
