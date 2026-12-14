import { defineConfig } from 'vitest/config';
export default defineConfig({test:{include:['tests/{v2,v3,v4}/**/*.test.ts'],environment:'node',testTimeout:30000}});
