'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ExternalLink, Check } from 'lucide-react';
import { getDifficultyStyle } from '@/components/problems-table/columns';
import { getTopicColor } from '@/lib/topic-colors';
import { Pill } from '@/components/ui/pill';
import { PlatformLogo } from '@/lib/platforms/logos';
import { getConfidenceIntervalPreviews } from '@/lib/scheduling';
import { reviseProblemWithToast } from '@/lib/problem-actions';

type Confidence = 'CLEAN' | 'SHAKY' | 'STRUGGLED';

type ProblemRowProps = {
  problem: any;
  onRevised: (problem: any, conf: Confidence) => void;
  onToast: (msg: string) => void;
};


const CONF_BUTTONS: Record<
  Confidence,
  {
    label: string;
    hint: string;
    hoverBg: string;
    hoverBorder: string;
    hoverText: string;
    doneBg: string;
    doneText: string;
  }
> = {
  CLEAN: {
    label: 'Clean',
    hint: 'Advance',
    hoverBg: 'rgba(16, 185, 129, 0.12)',
    hoverBorder: '#10b981',
    hoverText: '#34d399',
    doneBg: 'rgba(16, 185, 129, 0.15)',
    doneText: '#34d399',
  },
  SHAKY: {
    label: 'Shaky',
    hint: 'Repeat',
    hoverBg: 'rgba(245, 158, 11, 0.12)',
    hoverBorder: '#f59e0b',
    hoverText: '#fbbf24',
    doneBg: 'rgba(245, 158, 11, 0.15)',
    doneText: '#fbbf24',
  },
  STRUGGLED: {
    label: 'Struggled',
    hint: 'Reset',
    hoverBg: 'rgba(248, 113, 113, 0.12)',
    hoverBorder: '#f87171',
    hoverText: '#f87171',
    doneBg: 'rgba(248, 113, 113, 0.15)',
    doneText: '#f87171',
  },
};

export function ProblemRevisionRow({ problem, onRevised, onToast }: ProblemRowProps) {
  const [done, setDone] = useState(false);
  const [chosenConf, setChosenConf] = useState<Confidence | null>(null);
  const [loadingConf, setLoadingConf] = useState<Confidence | null>(null);
  const [hovered, setHovered] = useState(false);

  const diffStyle = getDifficultyStyle(problem.difficulty);
  const topicColor = getTopicColor(problem.topic);
  const currentStep = Math.min(3, Math.max(0, problem.currentStep ?? 0));
  const previews = getConfidenceIntervalPreviews(currentStep);

  const handleConfidence = async (conf: Confidence) => {
    setLoadingConf(conf);
    try {
      await reviseProblemWithToast(problem, conf, {
        onSuccess: () => {
          setChosenConf(conf);
          setDone(true);
          onRevised(problem, conf);
        },
      });
    } catch {
      // Error toast handled by reviseProblemWithToast
    } finally {
      setLoadingConf(null);
    }
  };

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'grid',
        gridTemplateColumns: '64px minmax(200px, 1fr) 92px minmax(145px, 175px) 252px 32px',
        alignItems: 'center',
        height: 48,
        padding: '0 16px',
        background: done ? 'var(--bottom-bar-bg)' : hovered ? 'var(--input-bg)' : 'var(--daily-card-bg)',
        borderBottom: '1px solid var(--table-border)',
        transition: 'background 0.12s ease',
      }}
    >
      {/* 1. ID / Number */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
        <PlatformLogo platform={problem.platform ?? 'LEETCODE'} size={19} padding={1} />
        {(problem.platform === 'LEETCODE' || problem.platform === 'CODEFORCES') && (problem.problemNumber ?? 0) > 0 && (
          <span style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: 12, color: 'var(--text-dim)' }}>
            {problem.problemNumber}
          </span>
        )}
      </div>

      {/* 2. Title */}
      <div style={{ paddingRight: 14, minWidth: 0, overflow: 'hidden' }}>
        {problem.url ? (
          <a
            href={problem.url}
            target="_blank"
            rel="noopener noreferrer"
            title={problem.title}
            style={{
              fontSize: 13.5,
              fontWeight: done ? 400 : 500,
              color: done ? 'var(--text-subtle)' : 'var(--text-strong)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              display: 'block',
              textDecoration: done ? 'line-through' : hovered ? 'underline' : 'none',
              cursor: 'pointer',
            }}
          >
            {problem.title}
          </a>
        ) : (
          <span
            style={{
              fontSize: 13.5,
              fontWeight: done ? 400 : 500,
              color: done ? 'var(--text-subtle)' : 'var(--text-strong)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              display: 'block',
              textDecoration: done ? 'line-through' : 'none',
            }}
            title={problem.title}
          >
            {problem.title}
          </span>
        )}
      </div>

      {/* 3. Difficulty */}
      <div style={{ minWidth: 0, overflow: 'hidden', paddingRight: 8, display: 'flex', alignItems: 'center' }}>
        <Pill bg={diffStyle.bg} text={diffStyle.text} border={diffStyle.border} maxWidth="100%">
          {problem.difficulty.charAt(0) + problem.difficulty.slice(1).toLowerCase()}
        </Pill>
      </div>

      {/* 4. Topic */}
      <div title={problem.topic} style={{ minWidth: 0, overflow: 'hidden', paddingRight: 12, display: 'flex', alignItems: 'center' }}>
        <Pill bg={topicColor.bg} text={topicColor.text} border={topicColor.border} maxWidth="100%">
          {problem.topic}
        </Pill>
      </div>

      {/* 5. Tactile Action Buttons */}
      <div>
        <AnimatePresence mode="wait">
          {done && chosenConf ? (
            <motion.span
              key="done-badge"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              style={{
                background: CONF_BUTTONS[chosenConf].doneBg,
                color: CONF_BUTTONS[chosenConf].doneText,
                border: `1px solid ${CONF_BUTTONS[chosenConf].doneText}40`,
                borderRadius: 6,
                fontSize: 12,
                fontWeight: 600,
                padding: '3px 10px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Check size={12} /> {CONF_BUTTONS[chosenConf].label}
            </motion.span>
          ) : (
            <motion.div
              key="conf-buttons"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ display: 'flex', gap: 6, alignItems: 'center' }}
            >
              {(['CLEAN', 'SHAKY', 'STRUGGLED'] as Confidence[]).map((conf) => {
                const confCfg = CONF_BUTTONS[conf];
                const preview = previews[conf];
                const isThisLoading = loadingConf === conf;
                const isOtherLoading = loadingConf !== null && !isThisLoading;
                return (
                  <button
                    key={conf}
                    onClick={() => handleConfidence(conf)}
                    disabled={loadingConf !== null}
                    title={preview.description}
                    style={{
                      background: isThisLoading ? confCfg.hoverBg : 'var(--popover)',
                      border: `1px solid ${isThisLoading ? confCfg.hoverBorder : 'var(--input-border)'}`,
                      borderRadius: 6,
                      color: isThisLoading ? confCfg.hoverText : 'var(--text-normal)',
                      opacity: isOtherLoading ? 0.45 : 1,
                      cursor: loadingConf !== null ? 'not-allowed' : 'pointer',
                      fontSize: 12,
                      fontWeight: 500,
                      padding: '4px 8px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      boxShadow: 'var(--shadow-popover)',
                      transition: 'all 0.12s ease-in-out',
                      whiteSpace: 'nowrap',
                    }}
                    onMouseEnter={(e) => {
                      if (loadingConf === null) {
                        e.currentTarget.style.background = confCfg.hoverBg;
                        e.currentTarget.style.borderColor = confCfg.hoverBorder;
                        e.currentTarget.style.color = confCfg.hoverText;
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (loadingConf === null) {
                        e.currentTarget.style.background = 'var(--popover)';
                        e.currentTarget.style.borderColor = 'var(--input-border)';
                        e.currentTarget.style.color = 'var(--text-normal)';
                      }
                    }}
                  >
                    <span>{confCfg.label}</span>
                    <span style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: 10.5, opacity: 0.65 }}>
                      {preview.short}
                    </span>
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 6. Link */}
      <div style={{ textAlign: 'right' }}>
        {problem.url && (
          <a
            href={problem.url}
            target="_blank"
            rel="noopener noreferrer"
            title="Open problem in new tab"
            style={{
              color: 'var(--text-subtle)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 4,
              borderRadius: 4,
              transition: 'color 0.12s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--foreground)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-subtle)')}
          >
            <ExternalLink size={14} />
          </a>
        )}
      </div>
    </div>
  );
}

