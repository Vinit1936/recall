'use client';

import { useRef } from 'react';
import { motion, useInView } from 'motion/react';
import { Faq, type FaqItem } from '@/components/ui/faq';

const FAQS: FaqItem[] = [
  {
    id: 'intervals',
    question: 'How does Recall calculate when a problem is due for revision?',
    answer:
      'Recall uses a spaced repetition ladder with increasing intervals: 3, 7, 14, and 30 days. Clean advances to the next step, Struggled resets to day 3, and Shaky repeats the current step—so weak patterns return more often while mastered ones stay out of your way.',
  },
  {
    id: 'sheets',
    question: 'Which curated DSA sheets are included in Recall?',
    answer:
      "Recall includes 15 curated sheets with cross-sheet progress sync: Striver's A2Z (2026 & Old), Striver 180, Striver SDE (Old), Striver 150, Striver 75, Blind 75, NeetCode 150, NeetCode 250, Grind 75, Grind 169, LeetCode Top 150, LeetCode 75, Sean Prashad Patterns, and Love Babbar 450.",
  },
  {
    id: 'platforms',
    question: 'Which coding platforms does Recall support?',
    answer:
      'Recall supports LeetCode (3,400+ problems indexed for instant auto-fill), Codeforces, GeeksForGeeks, HackerRank, and CodeChef. On LeetCode you only need the problem number; on other platforms just paste the problem URL.',
  },
  {
    id: 'forgetting-curve',
    question: 'What is spaced repetition and why does it work for DSA?',
    answer:
      'Based on the Ebbinghaus forgetting curve, memory decays rapidly after solving a problem once. Reviewing right before decay sets in (at 3, 7, 14, and 30 days) turns short-term memorization into durable interview pattern recall.',
  },
  {
    id: 'spreadsheet-diff',
    question: 'How is this different from just using a Notion database or spreadsheet?',
    answer:
      'Notion templates and spreadsheets still require manual date math and separate tracking per sheet. Recall deduplicates shared problems across sheets, opens walkthrough videos in-app, and builds your daily revision queue automatically.',
  },
  {
    id: 'free-guest',
    question: 'Is Recall free, and can I use it without creating an account?',
    answer:
      'Yes—Recall is 100% free with no credit card required. You can browse and check off all 15 DSA sheets without signing in, preview Dashboard and Daily Revision, and create a free account anytime to sync everything to the cloud.',
  },
];

export function FAQ() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section
      data-faq-section
      id="faq"
      style={{
        maxWidth: '720px',
        margin: '0 auto',
        padding: '80px 32px',
        scrollMarginTop: '60px',
      }}
    >
      <motion.div
        ref={ref}
        initial={{ opacity: 0, y: 20 }}
        animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      >
        <div
          style={{
            fontFamily: 'var(--font-geist-mono), monospace',
            fontSize: '10px',
            color: 'var(--text-secondary)',
            letterSpacing: '0.15em',
            textTransform: 'uppercase',
            textAlign: 'center',
            marginBottom: '12px',
          }}
        >
          FAQ
        </div>

        <h2
          data-faq-title
          style={{
            fontFamily: 'var(--font-geist-sans), sans-serif',
            fontStyle: 'normal',
            fontWeight: 300,
            fontSize: 'clamp(32px, 3.5vw, 42px)',
            color: 'var(--text-primary)',
            textAlign: 'center',
            margin: '0 0 36px',
            lineHeight: 1.15,
          }}
        >
          Frequently asked questions.
        </h2>

        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Faq
            items={FAQS}
            defaultValue="intervals"
            accent="#e65c00"
          />
        </div>
      </motion.div>

      <style>{`
        @media (max-width: 768px) {
          #faq { padding: 48px 20px !important; }
        }
      `}</style>
    </section>
  );
}
