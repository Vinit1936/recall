'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useReducedMotion,
} from 'motion/react';
import { playSound, bindAudioUnlock, type SoundName } from '@/lib/sound';

const EVENT = 'recall:toast';
const DISMISS = 'recall:toast-dismiss';

const LIFETIME = 2800;
const DETAIL_LIFETIME = 4200;
const ACTION_LIFETIME = 6500;

const GAP = 8;
const PEEK = 9;
const SHRINK = 0.04;
const DEPTH = 3;
const FADE = 0.18;
const REACH = 10;
const SWIPE = 44;
const FLICK = 350;

const MORPH = { type: 'spring', stiffness: 440, damping: 34 } as const;
const EXIT = { duration: 0.18, ease: [0.32, 0, 0.67, 0] } as const;
const POP = { type: 'spring', stiffness: 520, damping: 30 } as const;
const DRAW = { duration: 0.28, delay: 0.06, ease: 'easeOut' } as const;

export type ToastTone = 'default' | 'success' | 'warning' | 'error' | 'info' | 'loading';

export type ToastAction = {
  label: string;
  onClick: () => void;
};

export type ToastInput = {
  id?: string;
  title: string;
  description?: string;
  tone?: ToastTone;
  sound?: SoundName | false;
  action?: ToastAction;
  duration?: number;
};

export type ToastNote = ToastInput & { id: string; tone: ToastTone };
export type ToastClock = { waits: Map<string, number>; since: number | null };
export type StackSlot = { y: number; scale: number; opacity: number };

let nextId = 0;

function defaultSoundForTone(tone: ToastTone): SoundName | false {
  switch (tone) {
    case 'success':
      return 'success';
    case 'warning':
      return 'warning';
    case 'error':
      return 'error';
    case 'info':
    case 'default':
      return 'info';
    case 'loading':
      return false;
  }
}

function emitToast(input: string | ToastInput, defaultTone: ToastTone = 'default'): string {
  const base: ToastInput = typeof input === 'string' ? { title: input } : input;
  const tone = base.tone ?? defaultTone;
  const id = base.id ?? `recall-toast-${++nextId}`;
  const sound = base.sound !== undefined ? base.sound : defaultSoundForTone(tone);

  if (typeof window !== 'undefined') {
    if (sound) playSound(sound);
    window.dispatchEvent(
      new CustomEvent<ToastNote>(EVENT, {
        detail: { ...base, id, tone },
      })
    );
  }
  return id;
}

type ToastPromiseInput = string | Omit<ToastInput, 'id' | 'tone'>;
type ToastPromiseMessages<T> = {
  id?: string;
  loading: ToastPromiseInput;
  success: ToastPromiseInput | ((value: T) => ToastPromiseInput);
  error: ToastPromiseInput | ((reason: unknown) => ToastPromiseInput);
};

type ToastShortcuts = {
  success: (title: string, opts?: Omit<ToastInput, 'title' | 'tone'>) => string;
  error: (title: string, opts?: Omit<ToastInput, 'title' | 'tone'>) => string;
  warning: (title: string, opts?: Omit<ToastInput, 'title' | 'tone'>) => string;
  info: (title: string, opts?: Omit<ToastInput, 'title' | 'tone'>) => string;
  loading: (title: string, opts?: Omit<ToastInput, 'title' | 'tone'>) => string;
  promise: <T>(work: Promise<T> | (() => Promise<T>), messages: ToastPromiseMessages<T>) => Promise<T>;
  dismiss: (id: string) => void;
};

export const toast: ((input: string | ToastInput) => string) & ToastShortcuts = Object.assign(
  (input: string | ToastInput) => emitToast(input, 'default'),
  {
    success: (title: string, opts?: Omit<ToastInput, 'title' | 'tone'>) =>
      emitToast({ ...opts, title, tone: 'success' }, 'success'),
    error: (title: string, opts?: Omit<ToastInput, 'title' | 'tone'>) =>
      emitToast({ ...opts, title, tone: 'error' }, 'error'),
    warning: (title: string, opts?: Omit<ToastInput, 'title' | 'tone'>) =>
      emitToast({ ...opts, title, tone: 'warning' }, 'warning'),
    info: (title: string, opts?: Omit<ToastInput, 'title' | 'tone'>) =>
      emitToast({ ...opts, title, tone: 'info' }, 'info'),
    loading: (title: string, opts?: Omit<ToastInput, 'title' | 'tone'>) =>
      emitToast({ ...opts, title, tone: 'loading' }, 'loading'),
    promise: <T,>(work: Promise<T> | (() => Promise<T>), messages: ToastPromiseMessages<T>): Promise<T> => {
      const id = messages.id ?? `recall-toast-${++nextId}`;
      const resolveOpts = <V,>(val: ToastPromiseInput | ((v: V) => ToastPromiseInput), arg: V): Omit<ToastInput, 'id' | 'tone'> => {
        const res = typeof val === 'function' ? val(arg) : val;
        return typeof res === 'string' ? { title: res } : res;
      };
      emitToast({ ...resolveOpts(messages.loading, undefined as never), id, tone: 'loading' }, 'loading');
      const running = typeof work === 'function' ? work() : work;
      running.then(
        (val) => emitToast({ ...resolveOpts(messages.success, val), id, tone: 'success' }, 'success'),
        (err) => emitToast({ ...resolveOpts(messages.error, err), id, tone: 'error' }, 'error')
      );
      return running;
    },
    dismiss: (id: string) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(DISMISS, { detail: id }));
      }
    },
  }
);

export function upsertToast(notes: readonly ToastNote[], note: ToastNote): ToastNote[] {
  const index = notes.findIndex((item) => item.id === note.id);
  if (index === -1) return [note, ...notes].slice(0, 6);
  return notes.map((item, at) => (at === index ? note : item));
}

export function dismissDelay(
  tone: ToastTone | undefined,
  hasAction: boolean,
  duration?: number,
  hasDescription = false
): number | null {
  if (tone === 'loading') return null;
  if (duration !== undefined) return duration;
  return hasAction ? ACTION_LIFETIME : hasDescription ? DETAIL_LIFETIME : LIFETIME;
}

export function tickClock(clock: ToastClock, at: number) {
  if (clock.since === null) return;
  const spent = at - clock.since;
  clock.since = at;
  for (const [id, left] of clock.waits) {
    clock.waits.set(id, left - spent);
  }
}

export function pileSlot(index: number): StackSlot {
  const depth = Math.min(index, DEPTH - 1);
  return {
    y: depth === 0 ? 0 : depth * PEEK,
    scale: 1 - depth * SHRINK,
    opacity: index < DEPTH ? 1 - depth * FADE : 0,
  };
}

export function fanSlot(index: number, heights: readonly number[]): StackSlot {
  let y = 0;
  for (let at = 0; at < index; at++) {
    y += (heights[at] ?? 40) + GAP;
  }
  return { y, scale: 1, opacity: 1 };
}

const TILE_STYLES: Record<Exclude<ToastTone, 'default'>, { bg: string; fg: string }> = {
  success: { bg: '#22c55e', fg: '#ffffff' },
  warning: { bg: '#f59e0b', fg: '#ffffff' },
  error: { bg: '#ef4444', fg: '#ffffff' },
  info: { bg: '#3b82f6', fg: '#ffffff' },
  loading: { bg: 'var(--secondary)', fg: 'var(--text-muted)' },
};

function ToastGlyph({ tone, reduced }: { tone: Exclude<ToastTone, 'default'>; reduced: boolean }) {
  const stroke = {
    initial: reduced ? false : { pathLength: 0 },
    animate: { pathLength: 1 },
    transition: reduced ? { duration: 0 } : DRAW,
  } as const;

  if (tone === 'loading') {
    return (
      <svg
        viewBox="0 0 24 24"
        width={14}
        height={14}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        className="animate-spin"
      >
        <circle cx="12" cy="12" r="8" strokeOpacity={0.25} />
        <path d="M12 4a8 8 0 0 1 8 8" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      width={14}
      height={14}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {tone === 'success' && <motion.path d="M6 12.5l4 4 8-9" {...stroke} />}
      {tone === 'error' && (
        <>
          <motion.path d="M7.5 7.5l9 9" {...stroke} />
          <motion.path d="M16.5 7.5l-9 9" {...stroke} />
        </>
      )}
      {tone === 'warning' && (
        <>
          <motion.path d="M12 6.5v6.5" {...stroke} />
          <circle cx="12" cy="17.5" r="1.4" fill="currentColor" stroke="none" />
        </>
      )}
      {tone === 'info' && (
        <>
          <circle cx="12" cy="7" r="1.4" fill="currentColor" stroke="none" />
          <motion.path d="M12 11v6.5" {...stroke} />
        </>
      )}
    </svg>
  );
}

function RevealText({ text, delay = 0.02 }: { text: string; delay?: number }) {
  const reduced = useReducedMotion() ?? false;
  const words = text.split(/(\s+)/).filter(Boolean);
  const step = Math.min(0.02, 0.14 / Math.max(words.length - 1, 1));

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((word, idx) => (
          <motion.span
            key={idx}
            initial={reduced ? false : { opacity: 0, filter: 'blur(4px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            transition={{
              duration: 0.2,
              ease: [0.23, 1, 0.32, 1],
              delay: delay + idx * step,
            }}
          >
            {word}
          </motion.span>
        ))}
      </span>
    </>
  );
}

function ToastCard({
  note,
  behind,
  onAction,
  onDismiss,
}: {
  note: ToastNote;
  behind: boolean;
  onAction: () => void;
  onDismiss: () => void;
}) {
  const reduced = useReducedMotion() ?? false;
  const [hovered, setHovered] = useState(false);

  const toneStyle = note.tone !== 'default' ? TILE_STYLES[note.tone] : null;
  const isCompactSingleLine = !note.description;
  const glyphSize = isCompactSingleLine ? 24 : 30;

  return (
    <motion.div
      layout
      drag={behind ? false : true}
      dragSnapToOrigin
      dragElastic={0.45}
      dragMomentum={false}
      dragTransition={{ bounceStiffness: 520, bounceDamping: 40 }}
      onDragEnd={(_, info) => {
        const far = Math.hypot(info.offset.x, info.offset.y) > SWIPE || info.offset.y < -28;
        const fast = Math.hypot(info.velocity.x, info.velocity.y) > FLICK;
        if (far || fast) {
          onDismiss();
        }
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      transition={MORPH}
      style={{
        position: 'relative',
        width: isCompactSingleLine ? 'fit-content' : 'min(368px, calc(100vw - 24px))',
        minWidth: isCompactSingleLine ? (note.action ? 240 : 140) : 290,
        maxWidth: 'min(420px, calc(100vw - 24px))',
        padding: isCompactSingleLine
          ? `6px ${note.action ? 8 : 14}px 6px ${toneStyle ? 7 : 14}px`
          : `8px ${note.action ? 9 : 14}px 8px ${toneStyle ? 9 : 14}px`,
        borderRadius: isCompactSingleLine ? 9999 : 24,
        background: 'color-mix(in srgb, var(--popover) 88%, transparent)',
        backdropFilter: 'blur(18px) saturate(165%)',
        WebkitBackdropFilter: 'blur(18px) saturate(165%)',
        border: '1px solid var(--border)',
        boxShadow: '0 12px 32px -6px rgba(0, 0, 0, 0.36), 0 2px 6px rgba(0, 0, 0, 0.14)',
        pointerEvents: behind ? 'none' : 'auto',
        cursor: behind ? 'default' : 'grab',
        userSelect: 'none',
      }}
    >
      <motion.div
        animate={{ opacity: behind ? 0.2 : 1 }}
        transition={{ duration: 0.15 }}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: isCompactSingleLine ? 9 : 11,
          minHeight: glyphSize,
        }}
      >
        {toneStyle && note.tone !== 'default' && (
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={note.tone}
              initial={reduced ? false : { scale: 0.6, opacity: 0, filter: 'blur(3px)' }}
              animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
              exit={reduced ? undefined : { scale: 0.6, opacity: 0, filter: 'blur(3px)' }}
              transition={POP}
              style={{
                width: glyphSize,
                height: glyphSize,
                borderRadius: 9999,
                background: toneStyle.bg,
                color: toneStyle.fg,
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22)',
              }}
            >
              <ToastGlyph tone={note.tone} reduced={reduced} />
            </motion.div>
          </AnimatePresence>
        )}

        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              fontSize: 13,
              fontWeight: 550,
              lineHeight: 1.32,
              letterSpacing: '-0.01em',
              color: 'var(--text-strong)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            <RevealText key={note.title} text={note.title} />
          </div>
          {note.description && (
            <div
              style={{
                fontSize: 12,
                lineHeight: 1.35,
                color: 'var(--text-muted)',
                marginTop: 1,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              <RevealText key={note.description} text={note.description} delay={0.05} />
            </div>
          )}
        </div>

        {note.action && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playSound('select');
              onAction();
            }}
            style={{
              height: isCompactSingleLine ? 26 : 30,
              padding: '0 12px',
              borderRadius: 9999,
              background: 'var(--secondary)',
              border: '1px solid var(--border)',
              color: 'var(--foreground)',
              fontSize: 12,
              fontWeight: 550,
              cursor: 'pointer',
              flexShrink: 0,
              transition: 'background 0.12s ease, border-color 0.12s ease, transform 0.1s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'var(--accent)';
              e.currentTarget.style.borderColor = 'var(--muted-foreground)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'var(--secondary)';
              e.currentTarget.style.borderColor = 'var(--border)';
            }}
            onMouseDown={(e) => {
              e.currentTarget.style.transform = 'scale(0.95)';
            }}
            onMouseUp={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            {note.action.label}
          </button>
        )}
      </motion.div>

      {/* Subtle dismiss button on hover (except while loading) */}
      {note.tone !== 'loading' && (
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
          style={{
            position: 'absolute',
            top: -5,
            right: -5,
            width: 19,
            height: 19,
            borderRadius: 9999,
            background: 'var(--popover)',
            border: '1px solid var(--border)',
            color: 'var(--text-muted)',
            display: 'grid',
            placeItems: 'center',
            cursor: 'pointer',
            opacity: hovered && !behind ? 1 : 0,
            pointerEvents: hovered && !behind ? 'auto' : 'none',
            transition: 'opacity 0.14s ease, color 0.12s ease',
            boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--foreground)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
        >
          <svg viewBox="0 0 24 24" width={9} height={9} fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round">
            <path d="M7 7l10 10M17 7L7 17" />
          </svg>
        </button>
      )}
    </motion.div>
  );
}

const subscribeEmpty = () => () => {};

function subscribeVisibility(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

export function RecallToaster() {
  const mounted = useSyncExternalStore(subscribeEmpty, () => true, () => false);
  const hidden = useSyncExternalStore(subscribeVisibility, () => document.hidden, () => false);

  const [notes, setNotes] = useState<ToastNote[]>([]);
  const [pointing, setPointing] = useState(false);
  const [focused, setFocused] = useState(false);
  const [boxes, setBoxes] = useState<Record<string, number>>({});

  const rootRef = useRef<HTMLDivElement>(null);
  const measured = useRef(new Map<string, HTMLElement>());
  const clock = useRef<ToastClock>({ waits: new Map(), since: null });
  const pointerRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    bindAudioUnlock();
  }, []);

  useEffect(() => {
    clock.current.since = performance.now();

    const onToast = (event: Event) => {
      const note = (event as CustomEvent<ToastNote>).detail;
      setNotes((curr) => upsertToast(curr, note));
      tickClock(clock.current, performance.now());
      const delay = dismissDelay(
        note.tone,
        note.action !== undefined,
        note.duration,
        Boolean(note.description)
      );
      if (delay === null) clock.current.waits.delete(note.id);
      else clock.current.waits.set(note.id, delay);
    };

    const onDismiss = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      clock.current.waits.delete(id);
      setNotes((curr) => curr.filter((n) => n.id !== id));
    };

    window.addEventListener(EVENT, onToast);
    window.addEventListener(DISMISS, onDismiss);
    return () => {
      window.removeEventListener(EVENT, onToast);
      window.removeEventListener(DISMISS, onDismiss);
    };
  }, []);

  const paused = pointing || focused || hidden;

  useEffect(() => {
    tickClock(clock.current, performance.now());
    clock.current.since = paused ? null : performance.now();
  }, [paused]);

  useEffect(() => {
    if (paused) return;
    tickClock(clock.current, performance.now());
    const waits = [...clock.current.waits.values()];
    if (waits.length === 0) return;

    const timer = window.setTimeout(() => {
      tickClock(clock.current, performance.now());
      const expired = new Set<string>();
      for (const [id, left] of clock.current.waits) {
        if (left <= 0) expired.add(id);
      }
      for (const id of expired) clock.current.waits.delete(id);
      setNotes((curr) => curr.filter((n) => !expired.has(n.id)));
    }, Math.max(0, Math.min(...waits)));

    return () => window.clearTimeout(timer);
  }, [notes, paused]);

  const overStack = useCallback(() => {
    if (!pointerRef.current) return false;
    const { x, y } = pointerRef.current;
    return [...measured.current.values()].some((el) => {
      const rect = el.getBoundingClientRect();
      return (
        x >= rect.left - REACH &&
        x <= rect.right + REACH &&
        y >= rect.top - REACH &&
        y <= rect.bottom + REACH
      );
    });
  }, []);

  useEffect(() => {
    if (notes.length === 0) {
      setPointing(false);
      return;
    }
    const onMove = (e: PointerEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY };
      setPointing(overStack());
    };
    const onLeave = () => {
      pointerRef.current = null;
      setPointing(false);
    };
    window.addEventListener('pointermove', onMove);
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, [notes.length, overStack]);

  const measure = useCallback(() => {
    const next: Record<string, number> = {};
    for (const [id, el] of measured.current) {
      next[id] = el.offsetHeight;
    }
    setBoxes((curr) => {
      const keys = Object.keys(next);
      if (keys.length === Object.keys(curr).length && keys.every((k) => curr[k] === next[k])) {
        return curr;
      }
      return next;
    });
  }, []);

  useLayoutEffect(measure, [notes, measure]);

  if (!mounted) return null;

  const open = pointing || focused;
  const piled = notes.length > 1 && !open;
  const heights = notes.map((n) => boxes[n.id] ?? 40);

  return createPortal(
    <MotionConfig reducedMotion="user">
      <div
        ref={rootRef}
        data-recall-toast-viewport
        aria-live="polite"
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
        }}
        style={{
          position: 'fixed',
          top: 16,
          left: 0,
          right: 0,
          zIndex: 99999,
          pointerEvents: 'none',
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <AnimatePresence initial={false}>
          {notes.map((note, index) => {
            const slot = piled ? pileSlot(index) : fanSlot(index, heights);
            const drop = piled && index > 0 ? Math.max(0, (heights[0] ?? 40) - (heights[index] ?? 40)) : 0;
            const y = slot.y + drop;

            const dropToast = () => {
              clock.current.waits.delete(note.id);
              setNotes((curr) => curr.filter((item) => item.id !== note.id));
            };

            const handleAction = () => {
              note.action?.onClick();
              dropToast();
            };

            return (
              <motion.div
                key={note.id}
                ref={(el) => {
                  if (el) measured.current.set(note.id, el);
                  else measured.current.delete(note.id);
                }}
                initial={{ opacity: 0, y: y - 10, scale: slot.scale * 0.96 }}
                animate={{ opacity: slot.opacity, y, scale: slot.scale }}
                exit={{ opacity: 0, y: y - 10, scale: slot.scale * 0.95, transition: EXIT }}
                transition={MORPH}
                style={{
                  position: 'absolute',
                  top: 0,
                  zIndex: notes.length - index,
                  transformOrigin: 'top center',
                }}
                aria-hidden={slot.opacity === 0 || undefined}
              >
                <ToastCard
                  note={note}
                  behind={piled && index > 0}
                  onAction={handleAction}
                  onDismiss={dropToast}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </MotionConfig>,
    document.body
  );
}
