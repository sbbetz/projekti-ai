import * as esbuild from "esbuild";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const aliasPlugin = {
  name: "alias",
  setup(build) {
    const aliases = {
      "@domain": resolve(root, "src/domain"),
      "@adapters": resolve(root, "src/adapters"),
      "@infrastructure": resolve(root, "src/infrastructure"),
      "@shared": resolve(root, "src/shared"),
      "@popup": resolve(root, "src/popup"),
    };

    build.onResolve({ filter: /^@/ }, (args) => {
      for (const [prefix, target] of Object.entries(aliases)) {
        if (args.path.startsWith(prefix)) {
          const rest = args.path.slice(prefix.length);
          return { path: resolve(target, rest.replace(/^\//, "")) };
        }
      }
      return undefined;
    });
  },
};

// Build content script as IIFE (self-contained, no imports)
await esbuild.build({
  entryPoints: [resolve(root, "src/content-scripts/main.ts")],
  bundle: true,
  format: "iife",
  outfile: resolve(root, "dist/content.js"),
  target: "chrome110",
  plugins: [aliasPlugin],
});

// Build background service worker as ESM (Chrome supports modules for service workers)
await esbuild.build({
  entryPoints: [resolve(root, "src/background/worker.ts")],
  bundle: true,
  format: "esm",
  outfile: resolve(root, "dist/background.js"),
  target: "chrome110",
  plugins: [aliasPlugin],
});

console.log("Content script and background worker built.");
