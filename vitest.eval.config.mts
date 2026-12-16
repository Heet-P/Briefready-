import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["eval/**/*.test.ts"], testTimeout: 20 * 60 * 1000, fsModuleCache: false },
});
