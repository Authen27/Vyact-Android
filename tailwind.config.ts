import type { Config } from 'tailwindcss';

// FinFlow paper-warm palette (from FinFlow Designs wireframes)
// CSS variables drive the actual values so dark mode swaps cleanly
const config: Config = {
  // api/*.js: the server-rendered Learn pages use the app's classes via /site.css (v10.50.0).
  content: ['./index.html', './src/**/*.{ts,tsx}', './api/**/*.js'],
  darkMode: 'class',
  theme: {
    extend: {
      // v10.148.0 (design-system audit, owner-approved 10 Dec) — the one type scale. Every text size in the app is one
      // of these eight; a one-off `text-[13.5px]` fails the design-system check. rem, so text follows the person's own
      // font-size setting. Font-size only (line-height stays with the element), so swapping a one-off for its step
      // never moves a line.
      fontSize: {
        caption:  '0.6875rem', // 11 — labels, axis text, badges
        meta:     '0.75rem',   // 12 — a row's second line, captions
        small:    '0.8125rem', // 13 — helper text, chips
        body:     '0.875rem',  // 14 — row names, buttons, body copy
        lead:     '1rem',      // 16 — month headers, intros
        title:    '1.25rem',   // 20 — card headings
        headline: '1.5rem',    // 24 — page titles
        display:  '2rem',      // 32 — the one big figure or heading
      },
      spacing: {
        section: 'var(--space-section)',
        'section-content': 'var(--space-section-content)',
        group: 'var(--space-group)',
        field: 'var(--space-field)',
        related: 'var(--space-related)',
        'surface-inset': 'var(--space-surface-inset)',
      },
      colors: {
        bg:        'hsl(var(--bg))',
        bg2:       'hsl(var(--bg2))',
        bg3:       'hsl(var(--bg3))',
        bg4:       'hsl(var(--bg4))',
        ink:       'hsl(var(--ink))',
        'ink-mid': 'hsl(var(--ink-mid))',
        'ink-dim': 'hsl(var(--ink-dim))',
        coral:     'hsl(var(--coral))',
        'coral-tint':'hsl(var(--coral-tint))',
        terra:     'hsl(var(--terra))',
        honey:     'hsl(var(--honey))',
        butter:    'hsl(var(--butter))',
        sage:      'hsl(var(--sage))',
        olive:     'hsl(var(--olive))',
        denim:     'hsl(var(--denim))',
        plum:      'hsl(var(--plum))',
        line:      'hsl(var(--line))',
        line2:     'hsl(var(--line2))',
      },
      fontFamily: {
        display: ['Outfit', '"Inter Tight"', 'sans-serif'],
        ui:      ['Inter', 'system-ui', 'sans-serif'],
        mono:    ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        // Aurora 4.0 X12 — cards and tiles use 12 / 18 / 26 only (26 for the auth card). md and r1
        // were 8px; every tile, row chip and badge on them now lands on 12. sm (6px) is for swatches.
        sm: '6px', md: '12px', lg: '18px', pill: '999px',
        r1: '12px', r2: '12px', r3: '18px', r4: '26px',
      },
      boxShadow: {
        '1': 'var(--neu-sm)',
        '2': 'var(--neu)',
        '3': 'var(--neu-lg)',
        neu: 'var(--neu)',
        'neu-sm': 'var(--neu-sm)',
        'neu-inset': 'var(--neu-inset)',
        'neu-hover': 'var(--neu-hover)',
      },
      transitionTimingFunction: {
        spring: 'cubic-bezier(.34,1.56,.64,1)',
      },
      keyframes: {
        modalIn: {
          '0%': { opacity: '0', transform: 'translateY(12px) scale(0.98)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        toastIn: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        modalIn: 'modalIn 0.22s ease',
        toastIn: 'toastIn 0.28s ease',
      },
    },
  },
  plugins: [],
};

export default config;
