import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/kingdom-sim/",
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
