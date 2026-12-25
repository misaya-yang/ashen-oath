import { defineConfig } from 'vitest/config';
export default defineConfig({test:{include:['tests/{v2,v3,v4,v5,v6,v7}/**/*.test.ts'],environment:'node',testTimeout:30000}});
