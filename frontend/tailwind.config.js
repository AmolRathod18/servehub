/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#172033",
        muted: "#6b7280",
        brand: { DEFAULT: "#6558e8", dark: "#5144d1", light: "#efedff" },
        canvas: "#f5f7fb"
      },
      boxShadow: { card: "0 8px 28px rgba(24, 35, 62, .06)" }
    }
  },
  plugins: []
};
