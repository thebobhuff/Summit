import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Summit Brand Colors
        black: {
          DEFAULT: "#000000",
          50: "#f6f6f6",
          100: "#e7e7e7",
          200: "#d1d1d1",
          300: "#b0b0b0",
          400: "#888888",
          500: "#6d6d6d",
          600: "#5d5d5d",
          700: "#4f4f4f",
          800: "#454545",
          900: "#3d3d3d",
          950: "#000000",
        },
        prussian_blue: {
          DEFAULT: "#14213d",
          50: "#f4f6fb",
          100: "#e8ecf6",
          200: "#ccd7eb",
          300: "#9fb5da",
          400: "#6c8ec4",
          500: "#4970ae",
          600: "#375792",
          700: "#2e4777",
          800: "#293d63",
          900: "#14213d",
          950: "#0d1526",
        },
        orange: {
          DEFAULT: "#fca311",
          50: "#fffbeb",
          100: "#fef3c7",
          200: "#fde68a",
          300: "#fcd34d",
          400: "#fbbf24",
          500: "#fca311",
          600: "#d97706",
          700: "#b45309",
          800: "#92400e",
          900: "#78350f",
          950: "#451a03",
        },
        alabaster_grey: {
          DEFAULT: "#e5e5e5",
          50: "#fafafa",
          100: "#f5f5f5",
          200: "#e5e5e5",
          300: "#d4d4d4",
          400: "#a3a3a3",
          500: "#737373",
          600: "#525252",
          700: "#404040",
          800: "#262626",
          900: "#171717",
          950: "#0a0a0a",
        },
        white: {
          DEFAULT: "#ffffff",
        },
        // Semantic aliases
        primary: {
          DEFAULT: "#14213d",
          foreground: "#ffffff",
        },
        accent: {
          DEFAULT: "#fca311",
          foreground: "#14213d",
        },
        background: {
          DEFAULT: "#ffffff",
          dark: "#0a0a0a",
        },
        foreground: {
          DEFAULT: "#14213d",
          muted: "#6d6d6d",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)"],
        mono: ["var(--font-geist-mono)"],
      },
    },
  },
  plugins: [],
};

export default config;
