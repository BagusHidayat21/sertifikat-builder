import { defineConfig } from "vitest/config";

// Unit tests for pure modules (src/lib, features/*/service.ts, ...). Browser flows live in e2e/
// (Playwright). See docs/TESTING.md.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/lib/**", "src/features/**/service.ts"],
      reporter: ["text", "html"],
    },
  },
});
