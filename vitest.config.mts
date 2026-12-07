import { defineConfig } from "vitest/config";

// Unit tests live next to the code in src/. The database checks in
// supabase/tests are a plain Node script run by `pnpm test:db`, not a
// vitest suite, so keep vitest from picking them up.
export default defineConfig({
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
