import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        /* Surface */
        background: "#FAFAFA",
        surface: "#FFFFFF",
        "surface-subtle": "#F5F5F5",
        "surface-hover": "#F0F0F0",

        /* Text */
        foreground: "#1A1A1A",
        "foreground-secondary": "#555555",
        muted: "#888888",
        "muted-subtle": "#AAAAAA",

        /* Border */
        border: "#E5E5E5",
        "border-light": "#F0F0F0",
        "border-strong": "#D0D0D0",

        /* Brand */
        primary: "#2563B0",
        "primary-hover": "#1D4F8D",
        "primary-subtle": "#EBF2FA",

        /* Semantic */
        positive: "#16A34A",
        "positive-subtle": "#EDF7F0",
        negative: "#DC2626",
        "negative-subtle": "#FEF2F2",
        warning: "#D97706",
        "warning-subtle": "#FFF9EB",
        danger: "#DC2626",
        "danger-subtle": "#FEF2F2",

        /* Chart */
        "chart-1": "#2563B0",
        "chart-2": "#16A34A",
        "chart-3": "#D97706",
        "chart-4": "#7C3AED",
        "chart-5": "#DC2626",
        "chart-6": "#0891B2",
        "chart-7": "#EA580C",
        "chart-8": "#4F46E5",
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          '"PingFang SC"',
          '"Microsoft YaHei"',
          '"Helvetica Neue"',
          "Arial",
          "sans-serif",
        ],
        mono: [
          '"JetBrains Mono"',
          '"Fira Code"',
          '"SF Mono"',
          "Menlo",
          "Consolas",
          "monospace",
        ],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
        xs: ["0.75rem", { lineHeight: "1rem" }],
        sm: ["0.8125rem", { lineHeight: "1.25rem" }],
        base: ["0.875rem", { lineHeight: "1.5rem" }],
        lg: ["1rem", { lineHeight: "1.5rem" }],
        xl: ["1.125rem", { lineHeight: "1.75rem" }],
        "2xl": ["1.25rem", { lineHeight: "1.75rem" }],
        "3xl": ["1.5rem", { lineHeight: "2rem" }],
      },
      borderRadius: {
        sm: "6px",
        md: "8px",
        lg: "10px",
        xl: "12px",
      },
      boxShadow: {
        sm: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
        DEFAULT: "0 1px 3px 0 rgba(0, 0, 0, 0.08), 0 1px 2px -1px rgba(0, 0, 0, 0.06)",
        md: "0 4px 6px -1px rgba(0, 0, 0, 0.07), 0 2px 4px -2px rgba(0, 0, 0, 0.05)",
        lg: "0 10px 15px -3px rgba(0, 0, 0, 0.08), 0 4px 6px -4px rgba(0, 0, 0, 0.04)",
        popover: "0 4px 16px rgba(0, 0, 0, 0.12)",
      },
      maxWidth: {
        content: "1360px",
      },
      spacing: {
        sidebar: "232px",
      },
    },
  },
  plugins: [],
};
export default config;
