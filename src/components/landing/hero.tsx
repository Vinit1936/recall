'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import type { ComponentType } from 'react';
import { HeroStage } from './hero-stage';

const itemVariants = {
  hidden: { opacity: 0, y: 18 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] as const, delay: 0.08 + i * 0.08 },
  }),
};

interface HeroProps {
  TableDemo: ComponentType;
  RevisionDemo: ComponentType;
}

export function Hero({ TableDemo, RevisionDemo }: HeroProps) {
  return (
    <section
      style={{
        position: 'relative',
        width: '100%',
        padding: '116px 24px 80px',
      }}
    >
      <div
        style={{
          maxWidth: '1120px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        {/* Announcement pill link to /sheets */}
        <motion.div
          custom={0}
          initial="hidden"
          animate="visible"
          variants={itemVariants}
          style={{ marginBottom: '24px' }}
        >
          <Link
            href="/sheets"
            className="hero-pill-link"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              borderRadius: '999px',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              textDecoration: 'none',
              fontFamily: 'var(--font-geist-sans), sans-serif',
              fontSize: '12.5px',
              color: 'var(--text-secondary)',
              transition: 'border-color 0.16s ease, color 0.16s ease',
            }}
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: '#F7981E',
                flexShrink: 0,
              }}
            />
            <span>15 curated DSA sheets with cross-sheet sync</span>
            <ArrowRight size={12.5} style={{ opacity: 0.7 }} />
          </Link>
        </motion.div>

        {/* Centered Display Headline */}
        <motion.h1
          data-hero-title
          custom={1}
          initial="hidden"
          animate="visible"
          variants={itemVariants}
          style={{
            margin: 0,
            marginBottom: '20px',
            textAlign: 'center',
            fontFamily: 'var(--font-geist-sans), sans-serif',
            fontWeight: 500,
            fontSize: 'clamp(40px, 5.5vw, 66px)',
            lineHeight: 1.06,
            letterSpacing: '-0.035em',
            maxWidth: '820px',
          }}
        >
          <span style={{ color: 'var(--text-primary)', display: 'block' }}>
            Solve once.
          </span>
          <span style={{ color: 'var(--hero-muted-text, #71717a)', display: 'block' }}>
            Remember every pattern.
          </span>
        </motion.h1>

        {/* Lead Subheadline */}
        <motion.p
          custom={2}
          initial="hidden"
          animate="visible"
          variants={itemVariants}
          style={{
            fontFamily: 'var(--font-geist-sans), sans-serif',
            fontSize: 'clamp(15px, 1.35vw, 17px)',
            color: 'var(--text-secondary)',
            lineHeight: 1.6,
            letterSpacing: '-0.01em',
            textAlign: 'center',
            maxWidth: '540px',
            margin: 0,
            marginBottom: '30px',
          }}
        >
          Work through Striver&apos;s A2Z, NeetCode 150, and Blind 75—or log problems from LeetCode and Codeforces. Recall surfaces each review right before you forget it.
        </motion.p>

        {/* Primary CTA Pair */}
        <motion.div
          data-hero-actions
          custom={3}
          initial="hidden"
          animate="visible"
          variants={itemVariants}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '22px',
          }}
        >
          <Link
            data-hero-cta-btn
            href="/auth/login"
            style={{
              background: 'var(--text-primary)',
              color: 'var(--bg)',
              fontSize: '13.5px',
              fontWeight: 600,
              height: '42px',
              padding: '0 22px',
              borderRadius: '9px',
              display: 'inline-flex',
              alignItems: 'center',
              textDecoration: 'none',
              fontFamily: 'var(--font-geist-sans), sans-serif',
              transition: 'opacity 0.15s ease, transform 0.15s ease',
              whiteSpace: 'nowrap',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '0.9';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '1';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            Start tracking free →
          </Link>

          <Link
            data-hero-sheets-btn
            href="/sheets"
            style={{
              background: 'var(--surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border)',
              fontSize: '13.5px',
              fontWeight: 500,
              height: '42px',
              padding: '0 20px',
              borderRadius: '9px',
              display: 'inline-flex',
              alignItems: 'center',
              textDecoration: 'none',
              fontFamily: 'var(--font-geist-sans), sans-serif',
              transition: 'border-color 0.15s ease, transform 0.15s ease',
              whiteSpace: 'nowrap',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--text-secondary)';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--border)';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            Explore 15 DSA sheets
          </Link>
        </motion.div>

        {/* Quiet Trust Line + Product Hunt */}
        <motion.div
          custom={4}
          initial="hidden"
          animate="visible"
          variants={itemVariants}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '16px',
            flexWrap: 'wrap',
            marginBottom: '52px',
          }}
        >
          <span
            style={{
              fontFamily: 'var(--font-geist-mono), monospace',
              fontSize: '11.5px',
              color: 'var(--text-tertiary)',
              letterSpacing: '0.02em',
            }}
          >
            Free · No login needed for sheets · 3, 7, 14, 30d schedule
          </span>
          <a
            href="https://www.producthunt.com/products/recall-27?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-recall-81d0b196-22e4-4d6e-9c06-12f568e670a5"
            target="_blank"
            rel="noopener noreferrer"
            data-hero-producthunt
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              height: '32px',
              borderRadius: '7px',
              opacity: 0.92,
              transition: 'opacity 0.15s ease, transform 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '1';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '0.92';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            <img
              alt="recall. - Never forget your solved DSA questions. | Product Hunt"
              width={250}
              height={54}
              src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1238527&theme=light&t=1789143552040"
              style={{
                height: '32px',
                width: 'auto',
                borderRadius: '7px',
                display: 'block',
              }}
            />
          </a>
        </motion.div>

        {/* Full-Width Interactive App Stage */}
        <motion.div
          data-desktop-demo
          initial={{ opacity: 0, y: 24, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.32 }}
          style={{ width: '100%' }}
        >
          <HeroStage TableDemo={TableDemo} RevisionDemo={RevisionDemo} />
        </motion.div>
      </div>

      <style>{`
        .hero-pill-link:hover {
          border-color: var(--demo-control-border) !important;
          color: var(--text-primary) !important;
        }
      `}</style>
    </section>
  );
}
