import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
export default defineConfig({
  plugins: [
    {
      name: "local-ocr",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "assets/eng.traineddata.gz",
          source: readFileSync(
            "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
          ),
        });
      },
      configureServer(server) {
        server.middlewares.use("/assets/eng.traineddata.gz", (_req, res) => {
          res.setHeader("Content-Type", "application/gzip");
          res.end(
            readFileSync(
              "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
            ),
          );
        });
      },
    },
  ],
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
