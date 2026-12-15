'use client';

import { useState, useRef } from 'react';
import { motion, AnimatePresence, useInView } from 'motion/react';

const FAQS = [
  {
    q: 'Which curated DSA sheets are included in Recall?',
    a: "Recall hosts 15 complete DSA sheets organized by prep goal: Complete Prep (Striver's A2Z 2026 & Old, Love Babbar 450, NeetCode 250), Interview Prep (Striver 180, Striver SDE Old, Striver 150, NeetCode 150, Grind 169, LeetCode Top 150, Sean Prashad Patterns), and Quick Revision (Blind 75, Grind 75, Striver 75, LeetCode 75)—each paired with YouTube walkthroughs and editorials.",
  },
  {
    q: 'Does solving or bookmarking a problem sync across all sheets?',
    a: 'Yes. Recall matches problems by canonical identity across platforms (for example, Two Sum or LRU Cache across Blind 75, NeetCode 150, Grind 169, and Striver A2Z). Checking off, bookmarking, adding notes, or tracking a problem once automatically syncs everywhere it appears—even in guest mode before you sign in.',
  },
  {
    q: 'How does Recall calculate when a problem is due for revision?',
    a: 'Recall uses a spaced repetition algorithm where problems are reviewed at increasing intervals: 3, 7, 14, and 30 days. When you mark a problem Clean, the interval advances to the next step. Marking Struggled resets it to day 3. Marking Shaky repeats the same interval. This mirrors how human memory consolidates: frequent early reviews, then longer gaps as the concept stabilizes.',
  },
  {
    q: 'Which coding platforms does Recall support?',
    a: 'Recall supports LeetCode (3,400+ problems indexed locally for instant auto-fill), Codeforces, GeeksForGeeks, HackerRank, and CodeChef, alongside takeUforward and Code360 / Coding Ninjas links inside DSA sheets. For LeetCode, you only need the problem number; for other platforms, paste the URL.',
  },
  {
    q: 'Is Recall free to use without creating an account?',
    a: 'Yes. Recall is completely free with no credit card required. You can open any of the 15 DSA sheets immediately without signing in—checkmarks and bookmarks save locally in your browser and automatically sync to PostgreSQL if you create a free account later.',
  },
  {
    q: 'What is spaced repetition and why does it work for DSA?',
    a: 'Spaced repetition is a learning technique based on the Ebbinghaus forgetting curve, the discovery that memory decays exponentially without reinforcement. By reviewing material at increasing intervals (3, 7, 14, 30 days), you intercept the forgetting curve just before a concept is lost. For DSA, this means you don\'t re-solve problems you\'ve already mastered, and weak problems get more repetition until they\'re solid.',
  },
  {
    q: 'How is this different from just using a Notion database or sheet PDF?',
    a: 'Static Notion templates and spreadsheets require you to track overlapping sheets by hand and decide what to revise manually. Recall deduplicates problems across sheets automatically, embeds walkthrough videos and articles, and queues due problems each morning based on your recall confidence.',
  },
  {
    q: 'Can I add problems outside sheets or import an existing CSV?',
    a: 'Yes. Add individual problems from LeetCode, Codeforces, GFG, HackerRank, or CodeChef anytime, or upload a CSV or Excel file from Settings or the dashboard, map its columns to Recall fields, and schedule your entire backlog in one go.',
  },
];

function FAQItem({
  q,
  a,
  index,
  isOpen,
  onToggle,
  isLast,
}: {
  q: string;
  a: string;
  index: number;
  isOpen: boolean;
  onToggle: () => void;
  isLast: boolean;
}) {
  const numStr = (index + 1).toString().padStart(2, '0');

  return (
    <div
      itemScope
      itemType="https://schema.org/Question"
      style={{
        borderTop: '1px solid var(--border)',
        ...(isLast ? { borderBottom: '1px solid var(--border)' } : {}),
      }}
    >
      <button
        onClick={onToggle}
        aria-expanded={isOpen}
        className="faq-button"
        style={{
          width: '100%',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '18px 0',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          textAlign: 'left',
          gap: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1 }}>
          <span
            style={{
              fontFamily: 'var(--font-geist-mono), monospace',
              fontSize: '11px',
              color: isOpen ? '#ff6b00' : 'var(--text-tertiary)',
              flexShrink: 0,
              transition: 'color 0.2s ease',
            }}
          >
            {numStr}
          </span>
          <span
            itemProp="name"
            className="faq-q-text"
            style={{
              fontFamily: 'var(--font-geist-sans), sans-serif',
              fontSize: '15px',
              color: 'var(--text-primary)',
              fontWeight: 400,
              lineHeight: 1.45,
              transition: 'color 0.2s ease',
            }}
          >
            {q}
          </span>
        </div>

        <span
          style={{
            fontFamily: 'var(--font-geist-mono), monospace',
            fontSize: '15px',
            color: isOpen ? 'var(--text-primary)' : 'var(--text-tertiary)',
            flexShrink: 0,
            transform: isOpen ? 'rotate(45deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease, color 0.2s ease',
            display: 'inline-block',
            lineHeight: 1,
          }}
          aria-hidden="true"
        >
          +
        </span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="answer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            style={{ overflow: 'hidden' }}
            itemScope
            itemType="https://schema.org/Answer"
          >
            <p
              itemProp="text"
              style={{
                fontFamily: 'var(--font-geist-sans), sans-serif',
                fontSize: '14px',
                color: 'var(--text-secondary)',
                lineHeight: 1.7,
                paddingTop: '0',
                paddingBottom: '18px',
                paddingLeft: '32px',
                margin: 0,
                maxWidth: '640px',
              }}
            >
              {a}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });

  const handleToggle = (index: number) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  return (
    <article
      data-faq-section
      id="faq"
      itemScope
      itemType="https://schema.org/FAQPage"
      style={{ maxWidth: '720px', margin: '0 auto', padding: '80px 32px', scrollMarginTop: '60px' }}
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

        <div>
          {FAQS.map((item, i) => (
            <FAQItem
              key={i}
              q={item.q}
              a={item.a}
              index={i}
              isOpen={openIndex === i}
              onToggle={() => handleToggle(i)}
              isLast={i === FAQS.length - 1}
            />
          ))}
        </div>
      </motion.div>

      <style>{`
        .faq-button:hover .faq-q-text {
          color: var(--text-primary) !important;
          opacity: 0.8;
        }
        @media (max-width: 768px) {
          #faq { padding: 60px 20px !important; }
        }
      `}</style>
    </article>
  );
}
