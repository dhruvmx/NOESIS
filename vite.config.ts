import { defineConfig } from "vite";
export default defineConfig({
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/.noesis/**",
        "**/*.sqlite*",
        "**/server/**",
        "**/server-build/**",
        "**/private-reference/**",
        "**/tests/**",
        "**/docs/**",
      ],
    },
  },
});
