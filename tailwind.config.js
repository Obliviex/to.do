// The values behind these variables come from src/store/settings.ts.
const color = name => `rgb(var(--${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: 'var(--font)',
        mono: ['"JetBrains Mono"', 'monospace'],
        courier: ['"Courier Prime"', 'monospace'],
      },
      fontWeight: {
        normal: 'var(--weight)',
        medium: 'calc(var(--weight) + 100)',
        semibold: 'calc(var(--weight) + 200)',
        bold: 'calc(var(--weight) + 300)',
      },
      colors: {
        background: color('bg'),
        card: color('card'),
        border: color('border'),
        text: color('text'),
        'text-muted': color('muted'),
        accent: color('accent'),
        'on-accent': color('on-accent'),
        'accent-hover': 'color-mix(in srgb, rgb(var(--accent)) 88%, black)',
        'accent-darker': 'color-mix(in srgb, rgb(var(--accent)) 50%, black)',
        turquoise: '#40E0D0',
        'turquoise-darker': '#1A7868',
        blue: '#4A90E2',
        'blue-darker': '#1E4080',
      },
      borderRadius: {
        DEFAULT: 'calc(var(--radius) * .5)',
        lg: 'calc(var(--radius) * .85)',
        card: 'calc(var(--radius) * 1.35)',
      },
    },
  },
  plugins: [],
}
