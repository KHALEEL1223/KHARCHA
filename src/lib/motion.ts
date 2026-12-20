// Shared motion tokens. Everything in the app moves with these.
export const ease = [0.22, 1, 0.36, 1] as const; // one easing curve

export const dur = {
  fast: 0.15,
  base: 0.2,
  slow: 0.25,
  hero: 0.8, // big numbers, chart draws
} as const;

export const spring = { type: "spring", stiffness: 420, damping: 34, mass: 0.8 } as const;
export const springSoft = { type: "spring", stiffness: 260, damping: 30, mass: 0.9 } as const;

export const t = {
  fast: { duration: dur.fast, ease },
  base: { duration: dur.base, ease },
  slow: { duration: dur.slow, ease },
  hero: { duration: dur.hero, ease },
} as const;

/** Subtle reveal: fade + 10px rise. */
export const reveal = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: t.slow },
};

export const stagger = (gap = 0.04, delay = 0) => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});
