// vite.config.js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "/",
  server: {
    proxy: {
      "/api": {
        target: "https://nightowl-backend-muo2.onrender.com",
        changeOrigin: true,
      },
    },
  },
});
