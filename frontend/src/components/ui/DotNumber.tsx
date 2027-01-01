import { motion, useReducedMotion } from "framer-motion";

const EASE = [0.22, 1, 0.36, 1] as const;

// 5x7 dot-matrix glyph map inspired by Signal Matrix Board
const GLYPHS: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  ".": ["00", "00", "00", "00", "00", "00", "01"],
  "%": ["10001", "00010", "00100", "00100", "01000", "10001", "00000"],
};

type Size = "xs" | "sm" | "md" | "lg";

const DOT_CFG: Record<Size, { d: number; gap: number; space: number }> = {
  xs: { d: 2.6, gap: 1.2, space: 4 },
  sm: { d: 3.6, gap: 1.6, space: 5 },
  md: { d: 5, gap: 2, space: 7 },
  lg: { d: 6.5, gap: 2.5, space: 9 },
};

export function DotNumber({
  value,
  size = "sm",
  color = "currentColor",
  delay = 0,
  className = "",
}: {
  value: string;
  size?: Size;
  color?: string;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion() ?? false;
  const { d, gap, space } = DOT_CFG[size];
  let litIndex = 0;

  return (
    <span
      className={`inline-flex items-end ${className}`}
      style={{ gap: space }}
      role="img"
      aria-label={value}
    >
      {[...value].map((ch, gi) => {
        const rows = GLYPHS[ch];
        if (!rows) return null;
        const cols = rows[0].length;
        return (
          <span
            key={`${gi}-${ch}`}
            aria-hidden
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${cols}, ${d}px)`,
              gridTemplateRows: `repeat(7, ${d}px)`,
              gap,
            }}
          >
            {rows.flatMap((row, ri) =>
              [...row].map((cell, ci) => {
                if (cell !== "1") {
                  return <span key={`${ri}-${ci}`} style={{ width: d, height: d }} />;
                }
                const step = litIndex++;
                return (
                  <motion.span
                    key={`${ri}-${ci}`}
                    className="rounded-full"
                    style={{ width: d, height: d, background: color }}
                    initial={reduce ? false : { opacity: 0, scale: 0.25 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                      duration: 0.24,
                      ease: EASE,
                      delay: reduce ? 0 : delay + step * 0.007,
                    }}
                  />
                );
              })
            )}
          </span>
        );
      })}
    </span>
  );
}
