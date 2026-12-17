import type { SessionUser } from '#lib/server/auth.ts';
import type { Site } from '#lib/server/sites.ts';

declare global {
	const __APP_VERSION__: string;
	const __BUILD_NUMBER__: string;
	const __GIT_SHA__: string;
	const __BUILD_DATE__: string;

	namespace App {
		interface Locals {
			user: SessionUser | null;
			site: Site | null;
			sites: Site[];
		}
		interface Error {
			message: string;
		}
	}
}

export {};
