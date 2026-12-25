import { defineConfig } from "vite";
export default defineConfig({
  ssr: { noExternal: true },
  build: {
    target: "node24",
    ssr: "server/api.mjs",
    outDir: "server-build",
    emptyOutDir: true,
    rolldownOptions: {
      external: ["mongodb"],
      output: { entryFileNames: "api.mjs" },
    },
  },
});
