"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

const CORNER = 6;
const DASH =
  "repeating-linear-gradient(to top, transparent 0 2px, currentColor 2px 4px)";

export type HookSidebarItem = string | { label: string; href?: string };

export type HookSidebarProps = Omit<ComponentProps<"nav">, "onChange"> & {
  items: HookSidebarItem[];
  label?: string;
  value?: number;
  defaultValue?: number;
  hoverValue?: number | null;
  hoverActive?: boolean;
  onChange?: (index: number) => void;
  color?: string;
  dashed?: boolean;
};

const hrefOf = (item: HookSidebarItem) =>
  typeof item === "string" ? undefined : item.href;

const labelOf = (item: HookSidebarItem) =>
  typeof item === "string" ? item : item.label;

const Rail = ({
  from = 0,
  y,
  visible,
  color,
  dashed,
  fadeOnMount = false,
  className,
}: {
  from?: number;
  y: number | null;
  visible: boolean;
  color?: string;
  dashed: boolean;
  fadeOnMount?: boolean;
  className?: string;
}) => {
  const reduced = useReducedMotion();
  const travel = reduced
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 280, damping: 30, mass: 0.8 };
  const targetOpacity = visible && y !== null ? 1 : 0;

  return (
    <motion.span
      aria-hidden
      initial={fadeOnMount ? { opacity: 0 } : false}
      style={{ color }}
      animate={{ opacity: targetOpacity }}
      exit={{ opacity: 0 }}
      transition={reduced ? { duration: 0 } : { duration: 0.16, ease: "easeOut" }}
      className={cn("pointer-events-none absolute inset-0", className)}
    >
      <motion.span
        initial={false}
        animate={{ top: from, height: Math.max(0, (y ?? 0) - CORNER - from) }}
        transition={travel}
        style={
          dashed
            ? { backgroundImage: DASH }
            : { backgroundColor: "currentColor" }
        }
        className="absolute left-0.5 w-px"
      />
      <motion.svg
        initial={false}
        style={{ top: 0 }}
        animate={{ y: (y ?? 0) - CORNER }}
        transition={travel}
        width="12"
        height="7"
        viewBox="0 0 12 7"
        fill="none"
        className="absolute left-0.5 will-change-transform"
      >
        <path
          d="M0.5 0a6 6 0 0 0 6 6H12"
          stroke="currentColor"
          strokeDasharray={dashed ? "2 2" : undefined}
        />
      </motion.svg>
    </motion.span>
  );
};

export function HookSidebar({
  items,
  label,
  value,
  defaultValue = 0,
  hoverValue,
  hoverActive = true,
  onChange,
  color = "#FC4C01",
  dashed = true,
  className,
  ...props
}: HookSidebarProps) {
  const pathname = usePathname();
  const listRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const [centers, setCenters] = useState<number[]>([]);
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [ownHoverIndex, setOwnHoverIndex] = useState<number | null>(null);
  const [pointerInside, setPointerInside] = useState(false);
  const [focusInside, setFocusInside] = useState(false);

  const routed = items.some((item) => hrefOf(item));
  const routeIndex = items.findIndex((item) => hrefOf(item) === pathname);
  const activeIndex = value ?? (routed ? routeIndex : internalValue);
  const externalHoverActive = hoverActive && hoverValue != null;
  const internalHoverActive = (pointerInside || focusInside) && ownHoverIndex !== null;
  const hoverBandActive = externalHoverActive || internalHoverActive;
  const hoverIndex = externalHoverActive
    ? hoverValue
    : internalHoverActive
      ? ownHoverIndex
      : null;
  const hoverVisible =
    hoverBandActive && hoverIndex !== null && hoverIndex !== activeIndex;

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const measure = () =>
      setCenters(
        itemRefs.current.slice(0, items.length).map((el) =>
          el ? el.offsetTop + el.offsetHeight / 2 : 0,
        ),
      );

    const frame = requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [items]);

  useEffect(() => {
    const activeEl = itemRefs.current[activeIndex];
    const scrollParent = listRef.current?.parentElement;
    if (!activeEl || !scrollParent) return;
    if (scrollParent.scrollHeight <= scrollParent.clientHeight) return;

    const elTop = activeEl.offsetTop;
    const elBottom = elTop + activeEl.offsetHeight;
    const viewTop = scrollParent.scrollTop;
    const viewBottom = viewTop + scrollParent.clientHeight;
    if (elTop < viewTop + 16) {
      scrollParent.scrollTo({ top: Math.max(0, elTop - 16), behavior: 'smooth' });
    } else if (elBottom > viewBottom - 16) {
      scrollParent.scrollTo({
        top: elBottom - scrollParent.clientHeight + 16,
        behavior: 'smooth',
      });
    }
  }, [activeIndex]);

  const activeY = activeIndex < 0 ? null : (centers[activeIndex] ?? null);
  const hoverY = hoverIndex === null ? null : (centers[hoverIndex] ?? null);
  const hoverFrom = activeY !== null ? Math.max(0, activeY - CORNER) : 0;

  const select = (index: number) => {
    if (value === undefined) setInternalValue(index);
    onChange?.(index);
  };

  return (
    <nav
      data-slot="hook-sidebar"
      aria-label={label}
      className={cn("flex flex-col", className)}
      {...props}
    >
      {label && (
        <span
          data-slot="hook-sidebar-label"
          className="pb-2.5 pl-0.5 pr-2 font-sans text-[11px] font-medium uppercase tracking-wider text-[var(--text-faint)]"
        >
          {label}
        </span>
      )}

      <div
        ref={listRef}
        onMouseLeave={() => setPointerInside(false)}
        className="relative flex flex-col gap-0"
      >
        <AnimatePresence initial={false}>
          {hoverBandActive && hoverY !== null && (
            <Rail
              key="hover-rail"
              from={hoverFrom}
              y={hoverY}
              visible={hoverVisible}
              dashed={dashed}
              fadeOnMount
              className="text-foreground/45"
            />
          )}
        </AnimatePresence>
        <Rail
          y={activeY}
          visible={activeY !== null}
          color={color}
          dashed={dashed}
        />

        {items.map((item, index) => {
          const text = labelOf(item);
          const href = hrefOf(item);
          const isActive = index === activeIndex;
          const isHovered = hoverVisible && hoverIndex === index;
          const setRef = (el: HTMLElement | null) => {
            itemRefs.current[index] = el;
          };
          const rowProps = {
            "data-slot": "hook-sidebar-item",
            "data-active": isActive,
            title: text,
            onMouseEnter: () => {
              setOwnHoverIndex(index);
              setPointerInside(true);
            },
            onFocus: () => {
              setOwnHoverIndex(index);
              setFocusInside(true);
            },
            onBlur: () => setFocusInside(false),
            onClick: () => select(index),
            className: cn(
              "block w-full truncate rounded-lg py-1 pl-5 pr-2 text-left text-[12px] leading-[18px] transition-colors duration-200 motion-reduce:transition-none",
              isActive
                ? "font-medium text-foreground"
                : isHovered
                  ? "text-foreground/90"
                  : "text-foreground/50 hover:text-foreground/85",
            ),
          };

          return href ? (
            <Link
              key={`${index}-${text}`}
              {...rowProps}
              ref={setRef}
              href={href}
              aria-current={isActive ? "page" : undefined}
            >
              {text}
            </Link>
          ) : (
            <button
              key={`${index}-${text}`}
              {...rowProps}
              ref={setRef}
              type="button"
              aria-current={isActive ? "true" : undefined}
            >
              {text}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
