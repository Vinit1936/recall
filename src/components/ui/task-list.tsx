"use client";

import { useState, type ComponentProps, type CSSProperties, type MouseEvent } from "react";
import { motion, useReducedMotion, type Transition } from "motion/react";
import { cn } from "@/lib/utils";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;

const POP_SCALE = [1, 1.08, 1];
export const TASK_FLICK = [0, 6, -1.5, 0];
const FLICK = [0, 8, -2, 0];
const FLICK_TIMES = [0, 0.35, 0.7, 1];

const FILL: Transition = { duration: 0.24, ease: EASE_OUT };
const POP: Transition = { duration: 0.34, ease: EASE_OUT, times: [0, 0.4, 1] };
const TICK: Transition = { duration: 0.22, ease: EASE_OUT, delay: 0.06 };
export const TASK_STRIKE_TRANSITION: Transition = { duration: 0.36, ease: EASE_IN_OUT };
export const TASK_NUDGE_TRANSITION: Transition = { duration: 0.28, ease: EASE_OUT, times: FLICK_TIMES };
const STRIKE: Transition = { duration: 0.38, ease: EASE_IN_OUT };
const NUDGE: Transition = { duration: 0.3, ease: EASE_OUT, times: FLICK_TIMES };
const REORDER: Transition = { type: "spring", stiffness: 320, damping: 30 };
const INSTANT: Transition = { duration: 0 };

/** Choreographs RareUI's multi-beat tick -> strike -> nudge (and reverse) sequence. */
export function useTaskCheckStage(
  done: boolean,
  callbacks?: { onSettled?: () => void; onReverted?: () => void },
) {
  const [stage, setStage] = useState<Stage>(done ? STAGE.settled : STAGE.idle);
  const [was, setWas] = useState(done);

  if (was !== done) {
    setWas(done);
    setStage(done ? STAGE.tick : STAGE.unstrike);
  }

  return {
    stage,
    filled: FILLED.includes(stage),
    struck: STRUCK.includes(stage),
    nudging: stage === STAGE.nudge,
    onDrawn: () => {
      if (stage === STAGE.tick) setStage(STAGE.strike);
      if (stage === STAGE.untick) {
        setStage(STAGE.idle);
        callbacks?.onReverted?.();
      }
    },
    onStruck: () => {
      if (stage === STAGE.strike) setStage(STAGE.nudge);
      if (stage === STAGE.unstrike) setStage(STAGE.untick);
    },
    onFlicked: () => {
      if (stage !== STAGE.nudge) return;
      setStage(STAGE.settled);
      callbacks?.onSettled?.();
    },
  };
}

// Dashes divide the circumference so the ring closes without a seam
const RING_R = 11;
const RING_DASH = `1 ${(2 * Math.PI * RING_R) / 13 - 1}`;

// Strike rides on the text itself so wrapped labels get a line per row
export const TASK_STRIKE_STYLE: CSSProperties = {
  backgroundImage: "linear-gradient(currentColor, currentColor)",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "0 54%",
  boxDecorationBreak: "clone",
  WebkitBoxDecorationBreak: "clone",
};

const SIZES = {
  sm: {
    row: "gap-2.5 rounded-xl px-3 py-2",
    check: "h-5 w-5",
    text: "text-[13px] leading-5",
    line: "1.5px",
    list: "gap-1.5",
  },
  md: {
    row: "gap-3 rounded-[14px] px-3.5 py-2.5",
    check: "h-6 w-6",
    text: "text-[15px] leading-6",
    line: "2px",
    list: "gap-2",
  },
  lg: {
    row: "gap-3.5 rounded-2xl px-4 py-3",
    check: "h-7 w-7",
    text: "text-[17px] leading-7",
    line: "2.5px",
    list: "gap-2.5",
  },
} as const;

export type TaskSize = keyof typeof SIZES;

const STAGE = {
  idle: "idle",
  tick: "tick",
  strike: "strike",
  nudge: "nudge",
  settled: "settled",
  unstrike: "unstrike",
  untick: "untick",
} as const;
type Stage = (typeof STAGE)[keyof typeof STAGE];

const FILLED: Stage[] = ["tick", "strike", "nudge", "settled", "unstrike"];
const STRUCK: Stage[] = ["strike", "nudge", "settled"];

const ACCENT_VAR = "--task-accent";
const CARD =
  "bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_3px_10px_rgba(0,0,0,0.06)] hover:shadow-[0_1px_2px_rgba(0,0,0,0.05),0_6px_18px_rgba(0,0,0,0.09)] active:brightness-95 dark:bg-[#1F1F1F] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4),0_3px_10px_rgba(0,0,0,0.3)] dark:hover:shadow-[0_1px_2px_rgba(0,0,0,0.45),0_6px_18px_rgba(0,0,0,0.4)] dark:active:brightness-110";
const FOCUS = `outline-none focus-visible:ring-2 focus-visible:ring-[var(${ACCENT_VAR})] focus-visible:ring-offset-2`;

function useTiming() {
  const reduced = useReducedMotion() ?? false;
  return (transition: Transition) => (reduced ? INSTANT : transition);
}

export function TaskCheck({
  filled,
  size = "sm",
  sizePx,
  onDrawn,
  className,
}: {
  filled: boolean;
  size?: TaskSize;
  sizePx?: number;
  onDrawn?: () => void;
  className?: string;
}) {
  const timing = useTiming();

  return (
    <motion.svg
      viewBox="0 0 24 24"
      aria-hidden
      width={sizePx}
      height={sizePx}
      className={cn(
        "shrink-0 overflow-visible text-neutral-400/75 transition-colors duration-150 group-hover/check:text-neutral-600 dark:text-neutral-600 dark:group-hover/check:text-neutral-400",
        sizePx === undefined ? SIZES[size].check : undefined,
        className,
      )}
      initial={false}
      animate={{ scale: filled ? POP_SCALE : 1 }}
      transition={filled ? timing(POP) : INSTANT}
    >
      <motion.circle
        cx="12"
        cy="12"
        r={RING_R}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={RING_DASH}
        initial={false}
        animate={{ opacity: filled ? 0 : 1 }}
        transition={timing(FILL)}
      />
      <motion.circle
        cx="12"
        cy="12"
        r="12"
        fill={`var(${ACCENT_VAR}, #F7981E)`}
        style={{ transformBox: "view-box", transformOrigin: "12px 12px" }}
        initial={false}
        animate={{ scale: filled ? 1 : 0 }}
        transition={timing(FILL)}
      />
      <motion.path
        d="M7.4 12.4 10.6 15.5 16.6 8.9"
        fill="none"
        stroke="white"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={false}
        animate={{ pathLength: filled ? 1 : 0, opacity: filled ? 1 : 0 }}
        transition={timing(TICK)}
        onAnimationComplete={onDrawn}
      />
    </motion.svg>
  );
}

export type TaskCheckboxProps = {
  checked: boolean;
  filled?: boolean;
  onChange: (event: MouseEvent<HTMLButtonElement>) => void;
  onDrawn?: () => void;
  title?: string;
  size?: number;
  accent?: string;
  className?: string;
};

/** Standalone RareUI animated circular checkmark control matching Recall's theme. */
export function TaskCheckbox({
  checked,
  filled,
  onChange,
  onDrawn,
  title,
  size = 20,
  accent = "#F7981E",
  className,
}: TaskCheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={title}
      title={title}
      data-slot="task-checkbox"
      data-state={checked ? "checked" : "unchecked"}
      style={{ [ACCENT_VAR]: accent } as CSSProperties}
      onClick={(e) => {
        e.stopPropagation();
        onChange(e);
      }}
      className={cn(
        "group/check inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full",
        FOCUS,
        className,
      )}
    >
      <TaskCheck filled={filled ?? checked} sizePx={size} onDrawn={onDrawn} />
    </button>
  );
}

function TaskLabel({
  label,
  struck,
  size,
  onStruck,
}: {
  label: string;
  struck: boolean;
  size: TaskSize;
  onStruck: () => void;
}) {
  const timing = useTiming();
  const { text, line } = SIZES[size];

  return (
    <span className="min-w-0 flex-1">
      <motion.span
        style={TASK_STRIKE_STYLE}
        className={cn(
          "font-medium tracking-[-0.01em] transition-colors duration-300",
          text,
          struck
            ? "text-neutral-400 dark:text-neutral-500"
            : "text-neutral-800 dark:text-neutral-100",
        )}
        initial={false}
        animate={{ backgroundSize: `${struck ? 100 : 0}% ${line}` }}
        transition={timing(STRIKE)}
        onAnimationComplete={onStruck}
      >
        {label}
      </motion.span>
    </span>
  );
}

export type TaskItemProps = Omit<
  ComponentProps<"button">,
  "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
> & {
  label: string;
  checked?: boolean;
  defaultChecked?: boolean;
  size?: TaskSize;
  accent?: string;
  onCheckedChange?: (checked: boolean) => void;
  onSettled?: () => void;
  onReverted?: () => void;
};

export function TaskItem({
  label,
  checked,
  defaultChecked = false,
  size = "md",
  accent = "#F7981E",
  onCheckedChange,
  onSettled,
  onReverted,
  className,
  onClick,
  style,
  ...props
}: TaskItemProps) {
  const timing = useTiming();
  const [own, setOwn] = useState(defaultChecked);
  const done = checked ?? own;

  const { filled, struck, nudging, onDrawn, onStruck, onFlicked } =
    useTaskCheckStage(done, { onSettled, onReverted });

  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={done}
      data-slot="task-item"
      data-state={done ? "checked" : "unchecked"}
      style={{ [ACCENT_VAR]: accent, ...style } as CSSProperties}
      onClick={(event) => {
        onClick?.(event);
        if (checked === undefined) setOwn(!done);
        onCheckedChange?.(!done);
      }}
      animate={{ x: nudging ? FLICK : 0 }}
      transition={nudging ? timing(NUDGE) : INSTANT}
      onAnimationComplete={onFlicked}
      className={cn(
        "group/check flex w-fit max-w-full cursor-pointer items-start text-left transition-[filter,box-shadow] duration-300",
        SIZES[size].row,
        CARD,
        FOCUS,
        className,
      )}
      {...props}
    >
      <TaskCheck filled={filled} size={size} onDrawn={onDrawn} />
      <TaskLabel
        label={label}
        struck={struck}
        size={size}
        onStruck={onStruck}
      />
    </motion.button>
  );
}

export type Task = {
  id: string;
  label: string;
  done?: boolean;
};

export type TaskListProps = ComponentProps<"ul"> & {
  tasks?: Task[];
  defaultTasks?: Task[];
  size?: TaskSize;
  accent?: string;
  onTasksChange?: (tasks: Task[]) => void;
};

export function TaskList({
  tasks,
  defaultTasks = [],
  size = "md",
  accent,
  onTasksChange,
  className,
  ...props
}: TaskListProps) {
  const timing = useTiming();
  const [own, setOwn] = useState(defaultTasks);
  const current = tasks ?? own;

  const [parked, setParked] = useState<string[]>(() =>
    (tasks ?? defaultTasks).filter((task) => task.done).map((task) => task.id),
  );
  const [announcement, setAnnouncement] = useState("");

  const toggle = (task: Task, done: boolean) => {
    const next = current.map((item) =>
      item.id === task.id ? { ...item, done } : item,
    );
    if (tasks === undefined) setOwn(next);
    onTasksChange?.(next);
    setAnnouncement(`${task.label} ${done ? "completed" : "reopened"}`);
  };

  const finished = parked
    .map((id) => current.find((task) => task.id === id))
    .filter((task): task is Task => task?.done === true);
  const open = current.filter((task) => !finished.includes(task));

  return (
    <ul
      data-slot="task-list"
      className={cn(
        "flex w-fit max-w-full flex-col items-start",
        SIZES[size].list,
        className,
      )}
      {...props}
    >
      {[...open, ...finished].map((task) => (
        <motion.li
          key={task.id}
          layout
          transition={timing(REORDER)}
          className="max-w-full"
        >
          <TaskItem
            label={task.label}
            checked={!!task.done}
            size={size}
            accent={accent}
            onCheckedChange={(done) => toggle(task, done)}
            onSettled={() =>
              setParked((ids) =>
                ids.includes(task.id) ? ids : [...ids, task.id],
              )
            }
            onReverted={() =>
              setParked((ids) => ids.filter((id) => id !== task.id))
            }
          />
        </motion.li>
      ))}
      <li role="status" aria-live="polite" className="sr-only">
        {announcement}
      </li>
    </ul>
  );
}

export default TaskList;
