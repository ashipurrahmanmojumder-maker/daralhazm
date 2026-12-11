/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      screens: {
        // This explicitly adds the print media query
        print: { raw: "print" },
        "storefront-nav": "1360px",
        // You can now use className="print:hidden"
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        luxury: {
          50: "#fefdf8",
          100: "#fdf9e7",
          200: "#f9f0c4",
          300: "#f4e397",
          400: "#ecd168",
          500: "#d4af37", // Main gold
          600: "#b8941f",
          700: "#9a7a1a",
          800: "#7f631c",
          900: "#6b521d",
          950: "#3d2e0c",
        },
        charcoal: {
          50: "#f6f6f6",
          100: "#e7e7e7",
          200: "#d1d1d1",
          300: "#b0b0b0",
          400: "#888888",
          500: "#6d6d6d",
          600: "#5d5d5d",
          700: "#4f4f4f",
          800: "#454545",
          900: "#1a1a1a", // Main dark
          950: "#0a0a0a",
        },
        perfume: {
          green: "var(--perfume-green)",
          darkGreen: "var(--perfume-dark-green)",
          gold: "var(--perfume-gold)",
          goldDeep: "var(--perfume-gold-deep)",
          goldLight: "var(--perfume-gold-light)",
          ivory: "var(--perfume-ivory)",
          ivoryDeep: "var(--perfume-ivory-deep)",
          charcoal: "var(--perfume-charcoal)",
          sand: "var(--perfume-sand)",
          sandLight: "var(--perfume-sand-light)",
          sandCard: "var(--perfume-sand-card)",
          greenMuted: "var(--perfume-green-muted)",
          greenMid: "var(--perfume-green-mid)",
        },
        cream: {
          50: "#fefefe",
          100: "#fefcf8",
          200: "#fdf5e6", // Main cream
          300: "#fbefd4",
          400: "#f7e4b8",
          500: "#f1d490",
          600: "#e8c165",
          700: "#dba943",
          800: "#b88a36",
          900: "#956f2e",
        },
      },
      fontFamily: {
        cormorant: ["var(--font-cormorant)", "serif"],
        manrope: ["var(--font-manrope)", "sans-serif"],
        tajawal: ["var(--font-tajawal)", "sans-serif"],
      },
      fontSize: {
        "display-xl": [
          "4.5rem",
          { lineHeight: "1.1", letterSpacing: "-0.02em" },
        ],
        "display-lg": [
          "3.75rem",
          { lineHeight: "1.1", letterSpacing: "-0.02em" },
        ],
        "display-md": ["3rem", { lineHeight: "1.2", letterSpacing: "-0.02em" }],
        "display-sm": [
          "2.25rem",
          { lineHeight: "1.3", letterSpacing: "-0.01em" },
        ],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "slide-up": {
          "0%": { transform: "translateY(30px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        "slide-in-left": {
          "0%": { transform: "translateX(-30px)", opacity: "0" },
          "100%": { transform: "translateX(0)", opacity: "1" },
        },
        "slide-in-right": {
          "0%": { transform: "translateX(30px)", opacity: "0" },
          "100%": { transform: "translateX(0)", opacity: "1" },
        },
        "scale-in": {
          "0%": { transform: "scale(0.95)", opacity: "0" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
        shimmer: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.6s ease-out",
        "slide-up": "slide-up 0.6s ease-out",
        "slide-in-left": "slide-in-left 0.6s ease-out",
        "slide-in-right": "slide-in-right 0.6s ease-out",
        "scale-in": "scale-in 0.4s ease-out",
        float: "float 3s ease-in-out infinite",
        shimmer: "shimmer 2s infinite",
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
        "luxury-gradient": "linear-gradient(135deg, #d4af37 0%, #f4e397 100%)",
        "dark-gradient": "linear-gradient(135deg, #1a1a1a 0%, #454545 100%)",
      },
      boxShadow: {
        luxury: "0 25px 50px -12px rgba(212, 175, 55, 0.25)",
        "luxury-lg": "0 35px 60px -12px rgba(212, 175, 55, 0.35)",
        "dark-luxury": "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
