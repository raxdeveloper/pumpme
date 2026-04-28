import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: "#9945FF",
        green: "#14F195",
        cyan: "#00C2FF",
        up: "#14F195",
        down: "#FF4444",
        gold: "#FFB800",
        bg0: "#0A0A0A",
        bg1: "#111111",
        bg2: "#1A1A1A",
        bg3: "#222222",
        text1: "#FFFFFF",
        text2: "rgba(255,255,255,0.55)",
        text3: "rgba(255,255,255,0.30)",
        bronze: "#CD7F32",
        silver: "#9945FF",
        platinum: "#00C2FF",
        graduate: "#FFB800",
        border1: "rgba(255,255,255,0.08)",
        borderp: "rgba(153,69,255,0.4)",
      },
      fontFamily: {
        display: ["var(--font-space-grotesk)", "sans-serif"],
        body: ["var(--font-inter)", "sans-serif"],
        mono: ["var(--font-jetbrains)", "monospace"],
      },
      backgroundImage: {
        "brand-gradient":
          "linear-gradient(135deg, #9945FF 0%, #14F195 100%)",
      },
      animation: {
        pulse: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        flash: "flash 800ms ease-out",
      },
      keyframes: {
        flash: {
          "0%": { backgroundColor: "rgba(20, 241, 149, 0.3)" },
          "100%": { backgroundColor: "transparent" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
