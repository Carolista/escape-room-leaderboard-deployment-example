import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  // GitHub Pages serves a project site from /<repo-name>/, not from the root.
  // Must start and end with a slash and exactly match the repo name.
  base: "/escape-room-leaderboard-deployment-example/",
  plugins: [react()],
  server: {
    watch: {
      usePolling: true,
    },
  },
});
