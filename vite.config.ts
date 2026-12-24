import { defineConfig } from "vite";
export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "interaction",
              test: /[\\/]node_modules[\\/](?:@animate-ui|motion|framer-motion|motion-dom|motion-utils|class-variance-authority|clsx)[\\/]/,
              includeDependenciesRecursively: false,
            },
            {
              name: "react",
              test: /[\\/]node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
            },
          ],
        },
      },
    },
  },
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
