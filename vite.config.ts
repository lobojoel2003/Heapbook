import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
	version: string;
};

function git(command: string): string | undefined {
	try {
		return execSync(command, { stdio: ['ignore', 'pipe', 'ignore'] })
			.toString()
			.trim();
	} catch {
		return undefined;
	}
}

/** Build metadata. CI passes these in; local builds fall back to git and the clock. */
const build = {
	version: process.env.APP_VERSION ?? pkg.version,
	number: process.env.BUILD_NUMBER ?? '0',
	sha: (process.env.GIT_SHA ?? git('git rev-parse HEAD') ?? 'unknown').slice(0, 7),
	date: process.env.BUILD_DATE ?? new Date().toISOString()
};

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			adapter: adapter({ precompress: true }),
			version: { name: `${build.version}+${build.number}.${build.sha}` }
		})
	],
	define: {
		__APP_VERSION__: JSON.stringify(build.version),
		__BUILD_NUMBER__: JSON.stringify(build.number),
		__GIT_SHA__: JSON.stringify(build.sha),
		__BUILD_DATE__: JSON.stringify(build.date)
	}
});
