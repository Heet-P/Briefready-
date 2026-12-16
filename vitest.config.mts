import { defineConfig } from "vitest/config";

export default defineConfig({
  // the on-disk module cache served stale modules on the first run after an edit
  test: { include: ["src/**/*.test.ts"], fsModuleCache: false },
});
