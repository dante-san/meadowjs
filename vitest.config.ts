import { defineConfig } from "vitest/config";

// `--mode oldest` runs the same checks with the oldest three.js we say we work with
export default defineConfig(({ mode }) => ({
  resolve: { alias: mode === "oldest" ? { three: "three-oldest" } : {} },
  test: { include: ["tests/*.test.ts"], maxWorkers: 4 },
}));
