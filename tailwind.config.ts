import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          50: "#FFFBF5",
          100: "#FFF4E6",
          200: "#FFE8CC",
        },
        warm: {
          50: "#FFF8F0",
          100: "#FDEBD0",
          800: "#3D2B1F",
          900: "#2C1810",
        },
      },
      fontFamily: {
        sans: ["Georgia", "Times New Roman", "serif"],
      },
    },
  },
  plugins: [],
};

export default config;
