import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@domain": resolve(__dirname, "src/domain"),
      "@adapters": resolve(__dirname, "src/adapters"),
      "@infrastructure": resolve(__dirname, "src/infrastructure"),
      "@shared": resolve(__dirname, "src/shared"),
      "@popup": resolve(__dirname, "src/popup"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
