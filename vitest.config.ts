import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node',
		coverage: { include: ['src/lib/**/*.ts'], exclude: ['src/lib/server/**', 'src/lib/**/*.test.ts'] }
	}
});
