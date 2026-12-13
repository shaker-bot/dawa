export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export type Space = keyof typeof space;

/** Soft, rounded shapes: controls at `md`, cards and sheets at `lg`, chips and pills fully round. */
export const radius = { xs: 6, sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

/**
 * Sizes that keep the app easy to use with less steady hands. `touch` is the default height for
 * buttons, inputs and rows; `touchSm` is for secondary and inline actions.
 */
export const size = {
  touch: 52,
  touchSm: 44,
  row: 60,
  icon: { sm: 16, md: 20, lg: 24 },
  avatar: { sm: 32, md: 40, lg: 56 },
  iconTile: 48,
  meter: 8,
} as const;

export const layout = {
  /** Content width on tablets and desktop browsers. */
  maxContentWidth: 720,
  /** Window width from which the web app shows a side rail instead of bottom tabs. */
  wideBreakpoint: 900,
  railWidth: 248,
  /** Width of the explanation pane on wide screens. */
  paneWidth: 480,
} as const;

/** Motion tokens. Short, eased-out movements; nothing loops or bounces for show. */
export const motion = {
  fast: 160,
  base: 260,
  slow: 420,
  /** Delay between items revealed in sequence. */
  stagger: 40,
  /** cubic-bezier(0.22, 1, 0.36, 1), an "out-quint". */
  ease: [0.22, 1, 0.36, 1] as const,
  spring: { damping: 22, stiffness: 300, mass: 0.6 },
  slide: { damping: 26, stiffness: 240, mass: 0.8 },
} as const;

/** Text that sits in fixed-size chrome (tabs, badges) stops growing at this system text scale. */
export const chromeFontScaleCap = 1.4;
